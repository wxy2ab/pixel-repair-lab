// Both heads are fitted on complete search games. The browser estimates
// the marginal benefit over keeping the old deployment. The job queue
// knows which original games have already been lost and pays for retries.
import assert from 'node:assert/strict'
import {treeRule} from './mistvale-evolution-council-fit.mjs'
import {score,decide} from './mistvale-evolution-compass-policy.mjs'

export const tactics=['march','group']
export function utility(row,arm,objective){
  const a=row.results.keep,b=row.results[arm]
  const net=Number(b.win)-Number(a.win)
  if(objective==='win')return net
  assert.equal(objective,'finish')
  const saved=Math.tanh((a.losses-b.losses)/12)
  const faster=a.win&&b.win?Math.tanh((a.rounds-b.rounds)/4):0
  return .89*net+.08*saved+.03*faster
}
export function predictors(rows){
  const heads={march:'march',group:'group',keep:'keep'}
  for(const objective of ['win','finish']){
    const pair={}
    for(const [i,arm] of tactics.entries()){
      const data=rows.filter(t=>t.decision).map(t=>({key:t.terrain,x:t.decision.offer.x,
        y:utility(t,arm,objective)}))
      pair[arm]=treeRule(data,{min:4,seed:913+33*i})||0
    }
    heads[objective]={...pair,threshold:1e-6}
    heads[objective+'Safe']={...pair,threshold:.055}
  }
  return heads
}
export function observe(row,rule){
  const arm=row.decision?decide(rule,row.decision.offer.x):'keep'
  const a=row.results.keep,b=row.results[arm]
  return {arm,win:b.win,changed:a.hash!==b.hash,lost:a.win&&!b.win,gain:!a.win&&b.win,
    timeout:b.timeout,cost:b.actions,deltaLosses:b.losses-a.losses}
}
export function stats(values){
  const n=k=>values.filter(t=>t[k]).length
  return {n:values.length,wins:n('win'),gained:n('gain'),lost:n('lost'),changed:n('changed'),
    timeout:n('timeout'),orders:values.reduce((s,t)=>s+t.cost,0),
    losses:values.reduce((s,t)=>s+t.deltaLosses,0)}
}
export function evaluate(rows,rules){
  return Object.fromEntries(Object.entries(rules).map(([name,rule])=>[name,stats(rows.map(t=>observe(t,rule)))]))
}
export function folds(rows){
  const summary={},seen=new Set()
  const groups=Map.groupBy(rows,t=>t.index)
  assert.ok(groups.size>=2)
  for(const [index,test] of groups){
    const train=rows.filter(t=>t.index!==index),maps=new Set(train.map(t=>t.terrain))
    assert.ok(test.every(t=>!maps.has(t.terrain)))
    const model=predictors(train)
    for(const [k,rule] of Object.entries(model)){
      summary[k]??=[]
      summary[k].push(...test.map(r=>observe(r,rule)))
    }
    for(const t of test){
      const id=t.i+'/'+t.seat
      assert.ok(!seen.has(id));seen.add(id)
    }
  }
  return Object.fromEntries(Object.entries(summary).map(([k,a])=>[k,stats(a)]))
}
export function select(summary){
  // Freeze an active challenger even if no intervention has yet earned
  // a deployment. Identity stays the reference in every paired panel.
  const names=Object.keys(summary).filter(k=>k!=='keep'&&summary[k].changed>0)
  const value=k=>summary[k]
  names.sort((a,b)=>value(b).wins-value(a).wins||value(a).lost-value(b).lost||
    value(a).timeout-value(b).timeout||value(a).losses-value(b).losses)
  const choice=names[0]??'keep'
  return {choice,better:value(choice).wins>summary.keep.wins}
}
export function opening(row){
  const a=row.results.keep
  if(!row.decision||a.win)return null
  const id=row.i+'/'+row.seat
  const publicX=row.decision.offer.x
  const x={...publicX,baseLength:a.actions,baseLosses:a.losses,baseRounds:a.rounds,
    baseTimeout:+a.timeout}
  return {id,x,publicX}
}
export function sequence(state,arm,other=null){
  const first=other!==null
  return {id:state.id,arm,publicX:state.publicX,x:{...state.x,group:+(arm==='group'),
    retry:+first,priorTimeout:first?+other.timeout:0,priorCost:first?other.actions:0,
    priorLosses:first?other.losses:0,priorRounds:first?other.rounds:0,
    previousChanged:first?+other.changed:0}}
}
export function endOf(row,arm){
  const a=row.results.keep,b=row.results[arm]
  return {win:b.win,actions:b.actions,timeout:b.timeout,losses:b.losses,rounds:b.rounds,changed:b.hash!==a.hash}
}
export function scheduler(rows){
  const data=[]
  for(const row of rows){
    const start=opening(row)
    if(!start)continue
    for(const arm of tactics){
      const b=endOf(row,arm),other=endOf(row,arm==='group'?'march':'group')
      for(const earlier of other.win?[null]:[null,other]){
        const {x}=sequence(start,arm,earlier)
        data.push({key:row.terrain,x,w:+b.win,y:b.actions/(b.actions+2500)})
      }
    }
  }
  const train=(name,seed)=>treeRule(data.map(t=>({...t,y:t[name]})),{min:5,seed})||0
  return {n:data.length,success:train('w',3871),duration:train('y',3792)}
}
export function learn(rows){
  const cross=folds(rows),{choice,better}=select(cross)
  return {choice,better,cross,rule:predictors(rows)[choice],planner:scheduler(rows)}
}
export function priority(model,task,mode){
  if(mode==='queue')return 0
  if(mode==='short')return 1/task.x.baseLength
  const probability=Math.max(0,score(model.planner.success,task.x))
  const time=Math.max(0,score(model.planner.duration,task.x))
  const actions=2500*time/Math.max(.01,1-time)
  if(mode==='rank')return (.015+probability)/Math.max(100,actions)
  assert.equal(mode,'joint')
  const plan=decide(model.rule,task.publicX)
  const boost=plan===task.arm?1.2:1
  return (.015+probability)*boost/Math.max(100,actions)
}
export async function search(model,starts,mode,budget,execute){
  assert.ok(Number.isSafeInteger(budget)&&budget>=0)
  const queue=[],done=new Set(),log=[],began=new Map()
  let used=0,wins=0
  const insert=task=>queue.push({task,value:priority(model,task,mode)})
  for(const start of starts){
    assert.ok(!began.has(start.id))
    began.set(start.id,start)
    for(const arm of tactics)insert(sequence(start,arm))
  }
  while(used<budget&&queue.length){
    queue.sort((a,b)=>b.value-a.value)
    const {task,value}=queue.shift()
    const {id,arm,x}=task
    assert.ok(!done.has(id))
    const left=budget-used
    const reply=await execute(task,left)
    const {actions,finished,win}=reply
    assert.ok(Number.isSafeInteger(actions)&&actions>0&&actions<=left)
    assert.ok(typeof finished==='boolean'&&typeof win==='boolean')
    assert.ok(finished||!win&&actions===left)
    used+=actions
    log.push({id,arm,value,used,actions,finished,win,retry:x.retry})
    const other=queue.findIndex(t=>t.task.id===id)
    assert.equal(other<0,!!x.retry)
    if(other>=0){
      const sibling=queue.splice(other,1)[0].task
      assert.notEqual(sibling.arm,arm)
      if(finished&&!win)insert(sequence(began.get(id),sibling.arm,reply))
    }
    if(win)wins++
    if(win||x.retry)done.add(id)
  }
  return {mode,budget,used,wins,completed:log.filter(t=>t.finished).length,
    retries:log.filter(t=>t.finished&&t.retry).length,log}
}
export function replay(rows){
  const book=new Map(rows.map(t=>[t.i+'/'+t.seat,t]))
  return ({id,arm},left)=>{
    const r=endOf(book.get(id),arm)
    return r.actions>left?{actions:left,finished:false,win:false}:{...r,finished:true}
  }
}
export async function compare(model,rows,initial){
  const starts=rows.map(opening).filter(Boolean)
  const total=starts.reduce((n,t)=>n+t.x.baseLength,0),runs=[]
  for(const share of [.25,.5,1,2]){
    const budget=Math.floor(total*share)
    for(const mode of ['queue','short','rank','joint','fixed']){
      const trial=await search(mode==='fixed'?initial:model,starts,mode==='fixed'?'joint':mode,budget,replay(rows))
      runs.push({...trial,mode,share})
    }
  }
  return runs
}
