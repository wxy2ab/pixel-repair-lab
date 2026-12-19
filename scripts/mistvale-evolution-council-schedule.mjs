// Learn which lost games to revisit under a fixed total action count.
// Only a completed first trial can disclose a mid-turn second proposal.
// The scheduler has no access to future lengths or terminal results.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home,blocks} from './mistvale-evolution-council-games.mjs'
import {ledger,setup} from './mistvale-evolution-council-response.mjs'
import {split,treeRule} from './mistvale-evolution-council-fit.mjs'

const revision=version([import.meta.url,...['council-policy','council-response','council-fit','council-games']
  .map(n=>'mistvale-evolution-'+n+'.mjs')])
export const dir=join(home,'schedule',revision)
function request(row,j){
  const {results:r,decisions:d}=row
  const parent=j===0?r.shared:r.staged
  if(!d[j]||parent.win)return null
  const features={...d[j].fields,again:j,parentActions:parent.actions,parentRounds:parent.rounds,
    parentTimeout:+parent.timeout,parentLosses:parent.losses}
  return {i:row.i,seat:row.seat,j,features}
}
export function opening(row){return request(row,0)}
export function learn(rows){
  const victory=[],expense=[]
  for(const t of rows){
    const {shared,staged,response}=t.results
    if(shared.win||!t.decisions.length)continue
    for(const j of [0,1]){
      const a=request(t,j)
      if(!a)continue
      const actual=j?response:staged
      const obs={key:t.terrain,x:a.features}
      victory.push({...obs,y:+actual.win})
      expense.push({...obs,y:actual.actions/(actual.actions+1200)})
    }
  }
  return {victory:treeRule(victory,{seed:581,min:9}),expense:treeRule(expense,{seed:939,min:9}),
    n:victory.length,success:victory.filter(t=>t.y).length}
}
export function estimate(rule,x){
  if(!rule)return .5
  let total=0
  for(let node of rule.trees){
    while(Array.isArray(node)){
      const [key,cut,left,right]=node
      assert.ok(Number.isFinite(x[key]))
      node=x[key]<=cut?left:right
    }
    assert.ok(Number.isFinite(node))
    total+=node
  }
  return Math.max(0,Math.min(1,total/rule.trees.length))
}
export function priority(model,t,strategy){
  if(strategy==='queue')return 0
  const x=t.features
  if(strategy==='short')return 1/Math.max(1,x.parentActions)
  const gain=estimate(model.victory,x)
  const fraction=estimate(model.expense,x)
  const cost=1200*fraction/Math.max(.001,1-fraction)
  if(strategy==='learned')return (.02+gain)/Math.max(1,cost)
  throw Error('Unknown strategy')
}
export async function schedule(model,starts,strategy,limit,complete){
  assert.ok(Number.isSafeInteger(limit)&&limit>=0)
  let used=0
  const attempts=[],queue=[],requested=new Set()
  function insert(t){
    const key=t.i+'/'+t.seat+'/'+t.j
    assert.ok(!requested.has(key))
    requested.add(key)
    queue.push({t,score:priority(model,t,strategy)})
  }
  for(const t of starts)insert(t)
  while(used<limit&&queue.length){
    queue.sort((a,b)=>b.score-a.score)
    const {t,score}=queue.shift(),left=limit-used
    const reply=await complete(t,left)
    assert.ok(Number.isSafeInteger(reply.actions)&&reply.actions>0&&reply.actions<=left)
    used+=reply.actions
    if(!reply.finished){
      assert.equal(used,limit)
      assert.ok(!reply.win&&!reply.child)
    }
    attempts.push({i:t.i,seat:t.seat,j:t.j,actions:reply.actions,score,
      finished:reply.finished,win:!!reply.win,used})
    if(reply.finished&&!reply.win&&reply.child){
      assert.equal(t.j,0)
      assert.deepEqual([reply.child.i,reply.child.seat,reply.child.j],[t.i,t.seat,1])
      insert(reply.child)
    }
  }
  return {used,attempts}
}
// Simulated truncation of recorded commands. Do not score an unfinished
// game. The charge includes the opening, as if starting from turn one.
export function replay(rows){
  const index=new Map(rows.map(t=>[t.i+'/'+t.seat,t]))
  return (q,left)=>{
    const t=index.get(q.i+'/'+q.seat)
    const r=q.j?t.results.response:t.results.staged
    if(r.actions>left)return {actions:left,finished:false}
    return {actions:r.actions,finished:true,win:r.win,child:q.j||r.win?null:request(t,1)}
  }
}
export function tally(record){
  const {used,attempts}=record
  return {used,n:attempts.filter(t=>t.finished).length,retries:attempts.filter(t=>t.j&&t.finished).length,
    wins:attempts.filter(t=>t.win).length}
}
export async function compare(model,hold){
  const starts=hold.map(opening).filter(Boolean)
  const total=starts.reduce((n,t)=>n+t.features.parentActions,0)
  const records=[]
  for(const share of [.25,.5,1]){
    const limit=Math.floor(total*share)
    for(const strategy of ['queue','short','learned']){
      const record=await schedule(model,starts,strategy,limit,replay(hold))
      records.push({strategy,share,limit,...record})
    }
  }
  return records
}
export function summaryOf(records){
  return [...Map.groupBy(records,t=>t.strategy+'/'+t.share)].map(([name,items])=>{
    const total={name,limit:0,used:0,n:0,retries:0,wins:0,byBatch:[]}
    for(const t of items){
      const counts=tally(t)
      total.limit+=t.limit
      for(const k of Object.keys(counts))total[k]+=counts[k]
      total.byBatch.push(counts.wins)
    }
    return total
  })
}
export async function fit(verify=false){
  const db=setup(),{rows,summary}=ledger(db)
  const records=[]
  for(const index of blocks){
    const {fit,hold}=split(rows,index)
    const trained=learn(fit)
    for(const record of await compare(trained,hold))records.push({index,model:digest(trained),...record})
  }
  const model=learn(rows)
  const plan={revision,training:db.key,parent:digest(summary),records:digest(records),model:digest(model),
    n:model.n,success:model.success,comparison:summaryOf(records)}
  const key=digest(plan),sealed=verify||existsSync(join(dir,'summary.json'))
  write(dir,'model',model,sealed)
  write(dir,'records',records,sealed)
  write(dir,'summary',{key,...plan},sealed)
  console.log(JSON.stringify({key,dir,results:plan.comparison}))
  return {key,plan,model}
}
export function frozen(){
  const {key,...plan}=read(join(dir,'summary.json'))
  const model=read(join(dir,'model.json'))
  assert.equal(revision,plan.revision)
  assert.equal(digest(plan),key)
  assert.equal(digest(model),plan.model)
  assert.equal(digest(read(join(dir,'records.json'))),plan.records)
  return {key,plan,model}
}
if(import.meta.main)await fit(process.argv.includes('--verify'))
