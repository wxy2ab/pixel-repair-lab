// The game selector can read the public scenario only. A separate
// postgame ranker sees the already completed parent and the first offer.
// No subsequent adaptive offer is available in either feature vector.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {source,home,train,test,get,commit,loadBlock,build} from './mistvale-evolution-tempo-duel-source.mjs'
const revision=version([import.meta.url,'mistvale-evolution-tempo-duel-source.mjs'])
const count=(xs,f)=>xs.filter(f).length
const sum=(xs,f)=>xs.reduce((n,t)=>n+Number(f(t)),0)
const by=(xs,key,f)=>Object.fromEntries([...Map.groupBy(xs,key)].map(([k,a])=>[k,f(a)]))
const available=['first','program','patch']
const option=(t,k)=>k==='first'?t.edits[0]:t[k]
export function signal({mode,victory,race,fog,size,cap,program,family},root,proposal){
  const kind='wind'in program?'supply':'economy'
  const x={mode,victory,race,fog,size,cap,kind,family}
  if(root){
    x.tempo=root.rounds<=15?'early':root.rounds<32?'mid':'late'
    x.front=root.attacks<8?'low':root.attacks<32?'mid':'high'
    x.decision=proposal.kind
    x.target=proposal.to
    x.delay=root.rounds-proposal.round<=5?'short':'full'
  }
  return x
}
export function features(row){
  return {live:signal(row.ctx),retry:signal(row.ctx,row.root,row.edits[0])}
}
const levels=['rules','action','extended']
function cells(x,k,level){
  const action=k==='program'?x.kind:k==='patch'?x.family:x.decision
  const group=x.mode+'/'+x.victory
  const bins=['all',group]
  if(level!=='rules')bins.push('arm/'+action,'joint/'+action+'/'+group)
  if(level==='extended'){
    bins.push('race/'+x.race,'fog/'+x.fog,'size/'+x.size,'cap/'+x.cap)
    if(x.decision)bins.push('duration/'+x.tempo,'fight/'+x.front,'offer/'+x.target,'left/'+x.delay)
  }
  return bins.map(t=>k+'/'+t)
}
function data(rows,retry,level){
  const acc={}
  for(const t of rows){
    if(retry&&t.base.win)continue
    const x=features(t)[retry?'retry':'live']
    for(const k of retry?available:['program','patch']){
      const gain=Number(option(t,k).win)-Number(t.base.win)
      for(const id of cells(x,k,level)){
        const g=acc[id]??={n:0,sum:0}
        g.n++;g.sum+=gain
      }
    }
  }
  return acc
}
export function recommend(x,{level,table,retry}){
  const options=retry?[...available]:['base','patch','program']
  const scored=options.map(arm=>{
    if(arm==='base')return {arm,score:0}
    const [global,group,a,b,...other]=cells(x,arm,level).map(k=>table[k]??{n:0,sum:0})
    const mean=(t,prior,weight)=>(t.sum+prior*weight)/(t.n+weight)
    const start=mean(global,retry?.2:0,20)
    const grouped=mean(group,start,25)
    if(!a)return {arm,score:grouped}
    const action=mean(a,start,20)
    const combined=mean(b,.55*grouped+.45*action,20)
    const extra=other.length?sum(other,t=>mean(t,start,28)-start)/Math.sqrt(other.length):0
    return {arm,score:combined+.5*extra}
  })
  return scored.sort((a,b)=>b.score-a.score)
}
export function learn(rows,retry){
  const folds=[...new Set(rows.map(t=>t.k))]
  const cv=levels.map(level=>{
    const scores=folds.map(k=>{
      const others=rows.filter(t=>t.k!==k),held=rows.filter(t=>t.k===k&&(!retry||!t.base.win))
      const model={retry,level,table:data(others,retry,level)}
      const outcome=t=>option(t,recommend(features(t)[retry?'retry':'live'],model)[0].arm)
      return {k,n:held.length,wins:count(held,t=>outcome(t).win),cost:sum(held,t=>outcome(t).cost)}
    })
    return {level,scores,wins:sum(scores,t=>t.wins),cost:sum(scores,t=>t.cost)}
  })
  cv.sort((a,b)=>b.wins-a.wins)
  const level=cv[0].level
  return {cv,model:{level,retry,table:data(rows,retry,level)}}
}
export function vote(model,t){
  const x=features(t)
  return {k:t.k,i:t.i,live:recommend(x.live,model.live).map(t=>t.arm),retry:recommend(x.retry,model.retry).map(t=>t.arm)}
}
export function contrast(xs,prior,treat){
  const gain=count(xs,t=>!prior(t).win&&treat(t).win),loss=count(xs,t=>prior(t).win&&!treat(t).win)
  return {n:xs.length,changed:count(xs,t=>prior(t).hash!==treat(t).hash),gain,loss,net:gain-loss,
    wins:count(xs,t=>treat(t).win),commands:sum(xs,t=>treat(t).cost??treat(t).actions)}
}
export function menu(xs,arms){
  const wins=t=>arms.filter(k=>option(t,k).win)
  return {n:xs.length,base:count(xs,t=>t.base.win),any:count(xs,t=>t.base.win||wins(t).length),
    onlyBase:count(xs,t=>t.base.win&&!wins(t).length),
    arms:Object.fromEntries(arms.map(k=>{
      const alone=xs.filter(t=>!t.base.win&&option(t,k).win&&wins(t).length===1)
      return [k,{...contrast(xs,t=>t.base,t=>option(t,k)),unique:alone.length,
        stages:new Set(alone.map(t=>t.k)).size}]
    }))}
}
const actual=(t,k)=>t[k].pivot
export function diagnose(rows){
  const program=rows.filter(t=>actual(t,'program'))
  const root=rows.flatMap(t=>t.edits.filter(e=>e.parent<0).map(e=>({base:t.base,k:t.k,i:t.i,e})))
  const trial=(xs,k)=>({...contrast(xs,t=>t.base,k),stages:new Set(xs.filter(t=>!t.base.win&&k(t).win).map(t=>t.k)).size})
  const overall=t=>t.edits.some(e=>e.win)
  const history=rows.filter(t=>!t.base.win&&overall(t))
  const clean=history.filter(t=>t.edits.some(e=>e.win&&e.parent<0))
  const label=e=>e.kind+'/'+e.to
  const choice=t=>actual(t,'program').from+' -> '+actual(t,'program').to
  const command=e=>e.pivot?e.pivot.old.kind+' -> '+e.pivot.next.kind:'none'
  const unique=rows.flatMap(t=>{
    if(t.base.win)return []
    const offers=[['program',t.program],['patch',t.patch],...t.edits.filter(e=>e.parent<0).map(e=>[label(e),e])]
    const names=[...new Set(offers.filter(([,e])=>e.win).map(([k])=>k))]
    return names.length===1?[{k:t.k,i:t.i,arm:names[0]}]:[]
  })
  return {all:menu(rows,available),rival:by(rows,t=>t.rival,a=>menu(a,available)),
    rules:by(rows,t=>t.ctx.mode+'/'+t.ctx.victory,a=>menu(a,available)),
    family:by(rows,t=>t.ctx.family,a=>trial(a,t=>t.patch)),
    byStage:by(rows,t=>t.k,a=>menu(a,available)),
    byProgram:by(rows,t=>features(t).live.kind,a=>trial(a,t=>t.program)),
    program:by(program,choice,a=>trial(a,t=>t.program)),
    firstDecision:by(rows,t=>label(t.edits[0]),a=>trial(a,t=>t.edits[0])),
    local:by(root,t=>label(t.e),a=>trial(a,t=>t.e)),
    command:by(root,t=>command(t.e),a=>trial(a,t=>t.e)),
    unique:by(unique,t=>t.arm,a=>({n:a.length,stages:new Set(a.map(t=>t.k)).size})),
    history:{wins:history.length,root:clean.length,onlyChained:history.length-clean.length,
      any:count(rows,t=>!t.base.win&&(overall(t)||t.program.win||t.patch.win)),
      samePrefix:count(rows,t=>new Set(t.edits.filter(e=>e.parent<0).map(e=>e.at)).size<t.edits.filter(e=>e.parent<0).length)}}
}
export function spend(rows,choose,cap){
  let wins=0,used=0,n=0,truncated=0
  for(const t of rows){
    const arm=choose(t),r=option(t,arm)
    if(used+r.cost>cap){truncated=1;used=cap;break}
    used+=r.cost;n++;wins+=Number(r.win)
    if(used===cap)break
  }
  return {n,wins,used,truncated}
}
export function evaluate(rows,votes){
  assert.equal(votes.length,rows.length)
  const merged=rows.map((t,j)=>{
    const p=votes[j]
    assert.deepEqual([p.k,p.i],[t.k,t.i])
    return {...t,live:p.live[0],retry:p.retry[0]}
  })
  const report=a=>{
    const losses=a.filter(t=>!t.base.win)
    const retry=Object.fromEntries([...available,'selected'].map(k=>{
      const choice=t=>k==='selected'?t.retry:k
      const full=spend(losses,choice,Infinity)
      const eq=spend(losses,choice,Math.min(...available.map(x=>sum(losses,t=>option(t,x).cost)),sum(losses,t=>option(t,t.retry).cost)))
      return [k,{full,eq}]
    }))
    return {n:a.length,base:count(a,t=>t.base.win),losses:losses.length,live:contrast(a,t=>t.base,t=>option(t,t.live)),
      liveChoices:by(a,t=>t.live,x=>x.length),retryChoices:by(losses,t=>t.retry,x=>x.length),retry}
  }
  return {all:report(merged),byStage:by(merged,t=>t.k,report),rival:by(merged,t=>t.rival,report)}
}
const specification={source,revision,train,test,arms:available,levels,
  live:'scenario rules only, unchanged parent vs full program vs full patch',
  retry:'one committed candidate on completed losses, first pre-result offer or full program or full patch',
  primary:'maximize training leave-one-stage-out wins, ties use simpler level; no refit on forward',
  cost:'full cost; common budget=min full replay costs among all four; original assignment order, unfinished not counted'}
function collection(indices,known=[]){
  const data=indices.map(loadBlock),rows=data.flatMap(t=>t.rows)
  assert.ok(rows.every(t=>t.edits.length>0&&t.edits[0].parent===-1))
  const maps=rows.map(t=>t.terrain)
  assert.equal(new Set([...known,...maps]).size,known.length+maps.length)
  return {rows,maps,proof:data.map(t=>t.receipt)}
}
export function fit(verify=false){
  const {rows,maps,proof}=collection(train)
  const a=learn(rows,false),b=learn(rows,true),model={live:a.model,retry:b.model}
  const plan={specification,maps,proof,cv:{live:a.cv,retry:b.cv}}
  const key=digest([plan,model]),dir=join(home,key),locked=verify||existsSync(join(dir,'seal.json'))
  const diagnosis=diagnose(rows)
  for(const [k,v] of Object.entries({plan,model,diagnosis,seal:{key,diagnosis:digest(diagnosis)}}))commit(dir,k,v,locked)
  return {dir,key,model,diagnosis,plan}
}
export function frozen(key){
  assert.match(key,/^[a-f0-9]{64}$/)
  const dir=join(home,key),plan=get(dir,'plan'),model=get(dir,'model')
  assert.equal(digest([plan,model]),key)
  assert.equal(get(dir,'seal').key,key)
  assert.deepEqual(plan.specification,specification)
  return {dir,key,plan,model}
}
export function forward(key,verify=false){
  const fit=frozen(key)
  const {rows,maps,proof}=collection(test,fit.plan.maps)
  const votes=rows.map(t=>vote(fit.model,t))
  const plan={key,maps,proof,votes:digest(votes)}
  const id=digest(plan),dir=join(fit.dir,'forward',id),locked=verify||existsSync(join(dir,'seal.json'))
  commit(dir,'plan',plan,locked)
  commit(dir,'votes',votes,locked)
  const diagnosis=diagnose(rows),results=evaluate(rows,votes)
  for(const [k,v] of Object.entries({diagnosis,results,seal:{id,diagnosis:digest(diagnosis),results:digest(results)}}))commit(dir,k,v,locked)
  return {dir,id,diagnosis,results}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'},forward:{type:'string'},extract:{type:'boolean'}}})
  if(v.extract){frozen(v.forward);build(test,v.verify)}
  const result=v.forward?forward(v.forward,v.verify):fit(v.verify)
  console.log(JSON.stringify({dir:result.dir,key:result.key,id:result.id,cv:result.plan&&
    Object.values(result.plan.cv).map(a=>a.map(t=>[t.level,t.wins])),all:result.diagnosis.all,results:result.results?.all}))
}
