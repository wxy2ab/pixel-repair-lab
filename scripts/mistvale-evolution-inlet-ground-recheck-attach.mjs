// Read-through SEARCH supplement. The running paired-ground watcher keeps
// its own lock, immutable snapshots and progress chain. No producer import.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {resume,snapshot,initial,continuity} from './mistvale-evolution-inlet-ground-index-follow.mjs'

const eq=assert.deepEqual
const revision=digest(readFileSync(new URL(import.meta.url),'utf8').replaceAll('\r\n','\n'))
const root=join(home,'../inlet-ground-recheck')
export const patch='7832a4b5367d80bc6883e187076aa214e624b7ff98ada2d65875a9ebe221cd93'
export const index=join(root,'index')
function supplement(){
  const dir=join(root,'catalogue',patch)
  const plan=get(dir,'plan'),records=get(dir,'records'),frames=get(dir,'frames'),summary=get(dir,'summary')
  eq([digest(plan),plan.prior,plan.split,plan.usage,summary.key],[patch,initial,'search','offline-only',patch])
  eq([plan.records,plan.frames,plan.report],[digest(records),digest(frames),
    digest({seats:summary.seats,stats:summary.stats})])
  return {records,frames}
}

// Weights are local to (map, physical seat, full command hash). Preserve
// aliases, but never return them twice to a learner using examples().
export function examples(record){
  const ys=new Map(record.traces.map(y=>[y.hash,y])),seen=new Set(),out=[]
  eq(ys.size,record.traces.length)
  for(const t of record.attempts){
    eq(t.weight,+!seen.has(t.hash))
    assert.ok(ys.has(t.hash))
    if(t.weight)out.push({...t,y:ys.get(t.hash)})
    seen.add(t.hash)
  }
  eq(ys.size,seen.size)
  return out
}

function enrich(before,after){
  const {prior,priorUnique,traces,frontier}=after
  eq([before.map,before.attempts,before.traces,before.frontier],
    [after.map,after.attempts.slice(0,prior),traces.slice(0,priorUnique),[]])
  const attempts=after.attempts.slice(prior).map(t=>({...t,strategy:t.stream,variant:t.arm,notified:t.commands}))
  const coverage={...before.coverage}
  for(const [strategy,group] of Map.groupBy(attempts,t=>t.strategy)){
    coverage[strategy]={attempts:group.length,variants:new Set(group.map(t=>t.variant)).size,
      trajectories:new Set(group.map(t=>t.hash)).size,changed:new Set(group.filter(t=>t.diff).map(t=>t.hash)).size,
      reached:group.filter(t=>t.frames.entry).length,notified:group.filter(t=>t.commands.length).length}
  }
  return {...before,attempts:[...before.attempts,...attempts],traces,frontier,coverage,
    rescued:!before.original&&!!frontier.length,curves:after.curves}
}

export function project(key){
  const base=key?snapshot(key):resume().data
  if(base.summary.key!==initial)continuity(snapshot(initial),base)
  const {records:more,frames}=supplement(),solved=[]
  const positions=new Map(base.signals.map(f=>[f.id,f]))
  for(const f of frames){
    if(positions.has(f.id))eq(positions.get(f.id),f)
    else positions.set(f.id,f)
  }
  const records=base.records.map(r=>{
    const branch=more.find(t=>t.i===r.i&&t.seat===r.seat)
    if(!branch)return r
    const row=enrich(r,branch),wins=examples(row).filter(t=>t.y.win)
    solved.push({i:r.i,seat:r.seat,wins:wins.map(({arm,y,link})=>({arm,link,...y,best:row.frontier.includes(y.hash)}))})
    return row
  })
  eq(solved.length,more.length)
  const signals=[...positions.values()],unresolved=[],totals={
    designated:records.length,attempts:0,unique:0,wins:0,timeouts:0,frontier:0,original:0,rescued:0,improved:0}
  for(const r of records){
    const chosen=examples(r)
    for(const a of r.attempts)for(const id of Object.values(a.frames))if(id)assert.ok(positions.has(id))
    totals.attempts+=r.attempts.length
    totals.unique+=chosen.length
    totals.wins+=chosen.filter(t=>t.y.win).length
    totals.timeouts+=chosen.filter(t=>t.y.timeout).length
    totals.frontier+=r.frontier.length
    for(const k of ['original','rescued','improved'])totals[k]+=Number(r[k])
    if(!r.frontier.length)unresolved.push([r.i,r.seat])
  }
  eq(totals.original+totals.rescued+unresolved.length,totals.designated)
  const old=base.summary.totals
  eq(['attempts','unique','wins','rescued'].map(k=>totals[k]-old[k]),[34,34,7,3])
  const plan={revision,split:'search',scope:'designated-seat-only',usage:'offline-only',base:base.summary.key,
    cut:base.plan.cut,patch,records:digest(records),signals:digest(signals),report:digest({solved,unresolved,totals})}
  const summary={key:digest(plan),base:plan.base,cut:plan.cut,patch,solved,unresolved,totals}
  return {plan,records,signals,summary}
}
export function build(check){
  if(check!==undefined)assert.match(check,/^[a-f0-9]{64}$/)
  const data=project(check?get(join(index,check),'plan').base:undefined),{key}=data.summary
  if(check)eq(key,check)
  for(const [name,x] of Object.entries(data))save(join(index,key),name,x,!!check)
  return data.summary
}
if(import.meta.main){
  const args=process.argv.slice(2)
  let summary
  if(!args.length)summary=project().summary
  else if(args.length===1&&args[0]==='--snapshot')summary=build()
  else if(args.length===2&&args[0]==='--verify')summary=build(args[1])
  else throw Error('Expected --snapshot or --verify <key>')
  const {key,base,cut,totals,solved,unresolved}=summary
  console.log(JSON.stringify({key,base,cut,totals,solved:solved.map(t=>[t.i,t.seat,t.wins.length]),unresolved}))
}
