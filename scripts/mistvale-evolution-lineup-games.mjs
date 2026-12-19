// Hard training assignments only. One opponent pool, seat, map, combat RNG
// and controller history per task. Every arm is played to a real terminal.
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
import {hard} from './mistvale-evolution-duty-hard.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {programs,lineup} from './mistvale-evolution-lineup-policy.mjs'

const url=new URL(import.meta.url)
export const previous='714f8388262ba07c1a31284901acf7669e09ad1cb80f0b8888162b6f94765403'
const revision=version([url.href,'mistvale-v138-ffa.mjs',...['lineup-policy','duty-hard','rendezvous-play',
  'adaptive-driver','known-forts','rank-cache','entry-archive'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='lineup/'+revision
export const file=(dir,t)=>join(dir,'games',t.id+'-'+t.mode+'.json.gz')

export function panel(){
  const prior=checkedBook(previous,read(join(home,'recovery',previous,'summary.json')))
  const db=hard()
  assert.deepEqual(db.rows.map(t=>t.id),prior.ids)
  const jobs=db.rows.filter(t=>prior.remaining.includes(t.id))
  assert.deepEqual(jobs.map(t=>t.id),prior.remaining)
  return {jobs,source:db.key,prior}
}
export function pair(){
  return Object.entries(programs).map(([mode,policy])=>({mode,policy}))
}
export function design({source,jobs},choices,training){
  const tasks=jobs.flatMap((job,local)=>{
    const {proof,base,id}=job,{seat,config}=proof.row
    assert.ok(!terminal(base,seat).win)
    return choices(job).map(({mode,policy,expected})=>{
      assert.match(mode,/^[a-z]+$/)
      return {id,local,seat,players:config.races.length,terrain:base.terrain,combat:base.combat,
        victory:config.victory,base:base.hash,proof:digest(proof),mode,policy,expected:expected??null}
    })
  })
  const plan={revision,previous,source,tasks,training}
  const key=digest(plan),dir=join(root,'training/mistvale/evolution/lineup',key)
  assert.equal(new Set(tasks.map(t=>file(dir,t))).size,tasks.length)
  return {plan,key,dir,jobs}
}
export function outcome(data,seat){
  const result=terminal(data,seat)
  const {outAt,winner,rounds}=data.result
  const out=outAt[seat]??null
  const survived=out??rounds
  const behind=outAt.filter((r,i)=>i!==seat&&r!=null&&(out===null||r<out)).length
  const rank=result.win?1:Math.max(2,outAt.length-behind)
  return {result,out,rank,survived}
}
export function verify(job,t,data){
  const result=check(job,data)
  assert.deepEqual([job.id,job.proof.row.seat,digest(job.proof),job.base.hash],[t.id,t.seat,t.proof,t.base])
  const {policy}=t
  let bought=0,turn=0
  for(const [i,e] of data.events.entries()){
    assert.equal(e.stage,'lineup-'+e.role)
    assert.deepEqual(e.context,data.events[0].context)
    assert.ok(e.context.every(Number.isFinite))
    if(t.expected)assert.deepEqual(e.context,t.expected)
    assert.equal(e.gold-e.bill.gold,e.reserve)
    assert.ok(e.reserve>=0)
    for(const [k,n] of Object.entries(e.bill))if(k!=='gold')assert.ok(e.stock[k]>=n)
    assert.ok(e.turn>turn&&e.turn<=policy.horizon)
    if(e.role==='hall'){
      assert.ok(policy.build)
      assert.deepEqual(e.action,{kind:'economy',op:'build',type:'hall'})
    }else{
      assert.ok(['hireHero','recruit'].includes(e.action.kind))
      assert.equal(e.role,policy.goals[bought++])
      turn=e.turn
    }
    if(i)assert.ok(e.round>=data.events[i-1].round)
  }
  return result
}
export function play(M,job,t){
  const data=match(M,job.proof,c=>lineup(M,c,x=>{
    if(t.expected)assert.deepEqual(x,t.expected)
    return t.policy
  }))
  verify(job,t,data)
  return data
}

if(workerData?.startsWith?.(tag)){
  const repeat=workerData.endsWith('/repeat'),M=runtime()
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,({job,t,key,dir})=>{
    const path=file(dir,t),data=play(M,job,t)
    const link=digest([key,t,data])
    if(repeat)assert.equal(link,packed(path).link)
    else{
      assert.ok(!existsSync(path))
      compress(path,{link,data})
    }
    const {result,rank,survived}=outcome(data,t.seat)
    console.log(job.id,t.mode,result.win?'WIN':'lost',rank,survived,
      data.events.map(e=>e.turn+'-'+(e.action.hero??e.action.type)).join('/'))
    return link
  })
}
export function inspect({dir,key,jobs},t){
  const job=jobs[t.local],path=file(dir,t),{link,data}=packed(path)
  assert.equal(link,digest([key,t,data]))
  verify(job,t,data)
  const {seat}=t
  const actual=outcome(data,seat),control=outcome(job.base,seat)
  const orders=data.events.map(({offset,round,stage,role,action,bill,reserve})=>
    ({offset,round,stage,role,action,bill,reserve}))
  const formation=orders.filter(e=>e.role!=='hall')
  const steps=new Set(formation.map(e=>e.round)).size
  const x=data.events[0]?.context??null
  const row={id:t.id,local:t.local,mode:t.mode,seat,players:t.players,victory:t.victory,link,
    ...actual,control,orders,steps,x}
  const win=actual.result.win?{job,mode:'lineup-'+t.mode,data,result:actual.result,
    origin:{key,source:link,local:t.local,program:digest(t.policy)}}:null
  return {row,win}
}
export function summarize(key,rows){
  const byMode=Object.fromEntries([...Map.groupBy(rows,t=>t.mode)].map(([mode,g])=>{
    const count=f=>g.filter(f).length
    return [mode,{count:g.length,changed:count(t=>t.result.hash!==t.control.result.hash),
      multiround:count(t=>t.steps>1),better:count(t=>t.rank<t.control.rank),worse:count(t=>t.rank>t.control.rank),
      wins:g.filter(t=>t.result.win).map(t=>t.id)}]
  }))
  const groups=Map.groupBy(rows,t=>t.id)
  for(const g of groups.values()){
    const observed=g.filter(t=>t.x)
    for(const t of observed)assert.deepEqual(t.x,observed[0].x)
  }
  return {key,hash:digest(rows),attempts:rows.length,count:groups.size,byMode,
    unique:[...groups.values()].reduce((n,g)=>n+new Set(g.map(t=>t.result.hash)).size,0),
    recovered:[...new Set(rows.filter(t=>t.result.win).map(t=>t.id))]}
}
export async function run({threads=2,verify:locked=false,repeat=false,choices=pair,training=null}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=2)
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=design(panel(),choices,training),{plan,key,dir,jobs}=db
  const sealed=locked||repeat||existsSync(join(dir,'summary.json'))
  const release=sealed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,sealed)
    const queue=plan.tasks.flatMap(t=>{
      if(repeat?!inspect(db,t).win:sealed||existsSync(file(dir,t)))return []
      return [{t,job:jobs[t.local],key,dir}]
    })
    console.log(JSON.stringify({dir,todo:queue.length,repeat}))
    if(queue.length)await batch(url,tag+(repeat?'/repeat':'/run'),queue,null,threads)
    const checked=plan.tasks.map(t=>inspect(db,t))
    const rows=checked.map(t=>t.row),wins=checked.map(t=>t.win).filter(Boolean)
    const summary=summarize(key,rows)
    write(dir,'rows',rows,sealed)
    write(dir,'summary',summary,sealed)
    console.log(JSON.stringify(summary))
    return {...db,rows,summary,wins}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},repeat:{type:'boolean'},verify:{type:'boolean'}}})
  await run({...v,threads:Number(v.threads??2)})
}
