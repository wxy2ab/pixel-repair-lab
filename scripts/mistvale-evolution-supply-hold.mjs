// One follow-up per owner who repurchased the original choice on the
// same turn. Take the first eligible branch in menu order, without knowing
// its outcome. Permit every other action and restore the full menu next turn.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {root,packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {dir as home} from './mistvale-evolution-duty-games.mjs'
import {checkedBook} from './mistvale-evolution-entry-archive.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {panel,reviewed} from './mistvale-evolution-supply-games.mjs'
import {audit,after,purchase} from './mistvale-evolution-supply-audit.mjs'

const url=new URL(import.meta.url)
export const previous='bf64b1a198b3ed647762c0bda58e28ff6df7ecaa1308a22d7c843211b0a5a1b3'
const revision=version([url.href,'mistvale-v138-ffa.mjs',...['supply-games','supply-audit','rendezvous-play',
  'adaptive-driver','known-forts','rank-cache','entry-archive'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='supply-hold/'+revision
export const file=(dir,j)=>join(dir,'games',j+'.json.gz')

export function choose(items){
  const groups=Map.groupBy(items.filter(t=>t.returned===t.round),t=>t.id)
  return [...groups.values()].map(list=>list.reduce((a,b)=>a.arm<b.arm?a:b))
}

export function blocked(original,a){
  if(original.kind==='hireHero'||original.kind==='recruit')return original.kind===a.kind
  assert.ok(original.kind==='economy'&&['upgrade','build'].includes(original.op))
  return a.kind==='economy'&&original.op===a.op
}
// Filter only the controller's menu during a synchronous decision in its
// own worker. Do not alter the simulation, live state, or other players.
export function restrict(M,original,choose){
  const [owner,k]=original.kind==='recruit'?[M,'recruitTypes']:
    original.kind==='hireHero'?[M,'heroOffers']:[M.economy,'quote']
  const fn=owner[k]
  owner[k]=k==='quote'?function(s,a,...args){
    return a.op===original.op?null:fn.call(this,s,a,...args)
  }:()=>[]
  try{return choose()}finally{owner[k]=fn}
}
export function controller(M,{fallback,notify},point,arm,ordinal){
  const {round,original,context,picks}=point,choice=picks[arm]
  return v=>{
    if(v.round!==round)return fallback(v)
    let current=fallback(v),step=0,restricted=false
    const next=live=>{current??=fallback(live);return current.next(live)}
    return {next(live=v){
      const n=step++
      if(n===ordinal){
        assert.deepEqual(next(live),original)
        assert.equal(live.gold[0],context.gold)
        const action=choice.action
        assert.ok(!blocked(original,action))
        notify({opening:true,round,action,stage:'supply-'+choice.mode,original,
          budget:{gold:context.gold,bill:choice.bill,reserve:choice.reserve}})
        current=null
        return action
      }
      if(restricted){
        const a=restrict(M,original,()=>next(live))
        assert.ok(!blocked(original,a))
        return a
      }
      const before=next(live)
      if(n<ordinal||!blocked(original,before))return before
      restricted=true
      current=null
      const action=restrict(M,original,()=>next(live))
      assert.ok(!blocked(original,action),'Order escaped restricted menu: '+JSON.stringify(action))
      notify({opening:false,round,stage:'supply-hold',action,before})
      return action
    }}
  }
}

export function study(){
  const prior=checkedBook(previous,read(join(home,'recovery',previous,'summary.json')))
  const db=panel(),{summary,items}=audit({verify:true})
  assert.equal(summary.source,prior.receipts.supply.hash)
  assert.equal(db.key,prior.receipts.supply.key)
  const selected=choose(items)
  const tasks=selected.map(({j,arm,offset,round,id,seat,mode,hash})=>{
    const job=db.records[j]
    const {point}=read(join(db.dir,'menus',j+'.json'))
    const {data:once,link}=packed(join(db.dir,'games',j+'-'+arm+'.json.gz'))
    assert.equal(job.id,id)
    assert.equal(job.proof.row.seat,seat)
    assert.equal(hash,once.hash)
    const source=prior.attempts.find(t=>t.link===link)
    assert.deepEqual([source.id,source.local,source.arm,source.base],[id,j,arm,job.base.hash])
    assert.deepEqual(reviewed(job,point,arm,once),source.result)
    assert.equal(source.mode,'supply-'+mode)
    assert.deepEqual([point.offset,point.round],[offset,round])
    const ordinal=once.trace.slice(0,offset).filter(([k,r])=>k===seat&&r===round).length
    const refusal=once.trace.findIndex(([k,r,a],i)=>i>offset&&k===seat&&r===round&&blocked(point.original,a))
    assert.ok(refusal>offset)
    return {job,once,point,task:{id,j,arm,seat,round,offset,mode,ordinal,refusal,source:link,
      control:source.result,menu:digest(point),proof:digest(job.proof)}}
  })
  const plan={revision,previous,source:db.key,audit:summary.hash,tasks:tasks.map(t=>t.task)}
  const key=digest(plan),dir=join(root,'training/mistvale/evolution/supply-hold',key)
  return {tasks,plan,key,dir}
}

export function verifyPair({once,task,point},data){
  const {seat,round,refusal,offset}=task
  assert.equal(data.events.length,2)
  assert.deepEqual(data.events[0],once.events[0])
  assert.deepEqual(data.trace.slice(0,refusal),once.trace.slice(0,refusal))
  const event=data.events[1]
  assert.deepEqual([event.offset,event.round,event.stage,event.opening],[refusal,round,'supply-hold',false])
  assert.deepEqual(once.trace[refusal],[seat,round,event.before])
  assert.deepEqual(data.trace[refusal],[seat,round,event.action])
  assert.ok(blocked(point.original,event.before))
  for(const trail of [once,data]){
    for(const [k,r,a] of trail.trace.slice(offset+1,refusal))
      if(k===seat&&r===round)assert.ok(!blocked(point.original,a))
  }
  for(const [k,r,a] of data.trace.slice(refusal))
    if(k===seat&&r===round)assert.ok(!blocked(point.original,a))
}
export function describe(trace,{seat,round,refusal,offset},original){
  const own=trace.slice(refusal).filter(([k,r])=>k===seat&&r===round).map(t=>t[2])
  const trades=own.filter(t=>t.kind==='economy'&&['buy','sell'].includes(t.op))
  const afterFork=after(trace,seat,offset,round)
  const old=digest(purchase(original))
  const rebuys=trace.slice(offset+1).filter(([k,r,a])=>k===seat&&digest(purchase(a))===old)
  const count=kind=>own.filter(t=>t.kind===kind).length
  const reversed=own.filter((t,i)=>{
    const prev=own[i-1]
    return t.kind==='economy'&&prev?.kind==='economy'&&t.type===prev.type&&t.amount===prev.amount&&
      (prev.op==='sell'&&t.op==='buy'||prev.op==='buy'&&t.op==='sell')
  }).length
  return {orders:own.length,moves:count('move'),attacks:count('attack'),trades:trades.length,
    reversed,returned:rebuys[0]?.[1]??null,afterFork}
}
export function inspect({key,dir},{task,job,point,once}){
  const {seat,mode,j,arm}=task
  const {data,link}=packed(file(dir,j))
  assert.equal(link,digest([key,task,data]))
  verifyPair({task,point,once},data)
  const result=check(job,data)
  assert.deepEqual(result,terminal(data,seat))
  const row={...task,base:job.base.hash,original:point.original,category:purchase(point.original)[0],
    link,result,change:data.events[1],prior:describe(once.trace,task,point.original),
    held:describe(data.trace,task,point.original)}
  const win=result.win?{job,data,result,mode:'supply-hold-'+mode,origin:{
    key,j,arm,source:link,control:task.source,refusal:task.refusal}}:null
  return {row,win}
}

if(workerData?.startsWith?.(tag)){
  const repeat=workerData.endsWith('/repeat'),M=runtime()
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,({task,job,point,dir,key})=>{
    const {ordinal,arm,j}=task
    const data=match(M,job.proof,c=>controller(M,c,point,arm,ordinal))
    const path=file(dir,j),link=digest([key,task,data])
    assert.equal(data.events[1]?.offset,task.refusal)
    const result=check(job,data)
    if(repeat)assert.equal(link,packed(path).link)
    else{
      assert.ok(!existsSync(path))
      compress(path,{link,data})
    }
    console.log(job.id,'control',task.control.win,'held',result.win,result.rounds,result.losses)
    return j
  })
}

export function summarize(key,rows){
  const wins=items=>items.map(t=>t.id)
  function stats(which){
    const sum=metric=>rows.reduce((n,t)=>n+t[which][metric],0)
    const ids=fn=>wins(rows.filter(t=>fn(t[which],t)))
    return {moves:sum('moves'),attacks:sum('attacks'),trades:sum('trades'),
      moved:ids(u=>u.moves),reversed:ids(u=>u.reversed>2),
      resumed:ids((u,t)=>u.returned===t.round+1),never:ids(u=>u.returned===null)}
  }
  return {key,hash:digest(rows),count:rows.length,
    held:wins(rows.filter(t=>t.result.win)),control:wins(rows.filter(t=>t.control.win)),
    gained:wins(rows.filter(t=>t.result.win&&!t.control.win)),lost:wins(rows.filter(t=>!t.result.win&&t.control.win)),
    retained:wins(rows.filter(t=>t.result.win&&t.control.win)),
    byCategory:Object.fromEntries([...Map.groupBy(rows,t=>t.category)].map(([k,g])=>[k,g.length])),
    afterRefusal:{control:stats('prior'),held:stats('held')}}
}

export async function run({threads=3,verify=false,repeat=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=3)
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=study(),{plan,tasks,key,dir}=db
  const sealed=verify||repeat||existsSync(join(dir,'summary.json'))
  const unlock=sealed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,sealed)
    const jobs=tasks.flatMap(({task,job,point})=>{
      if(!repeat&&(sealed||existsSync(file(dir,task.j))))return []
      return [{task,job,point,dir,key}]
    })
    console.log(JSON.stringify({dir,todo:jobs.length,repeat}))
    if(jobs.length)await batch(url,tag+(repeat?'/repeat':'/run'),jobs,null,threads)
    const checked=tasks.map(t=>inspect(db,t))
    const rows=checked.map(t=>t.row),wins=checked.map(t=>t.win).filter(Boolean)
    const summary=summarize(key,rows)
    write(dir,'rows',rows,sealed)
    write(dir,'summary',summary,sealed)
    console.log(JSON.stringify(summary))
    return {...db,rows,summary,wins}
  }finally{unlock()}
}
if(import.meta.main&&isMainThread){
  const {values}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  await run({...values,threads:Number(values.threads??3)})
}
