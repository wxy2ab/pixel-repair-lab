// Fully observed training outcomes for calibrating short search horizons.
// All opponents act from their own views. The search is free to choose a
// turn, but the order generator sees only its public board and a plan name.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {root,version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {load} from './mistvale-evolution-bastion-garrison.mjs'
import {hard} from './mistvale-evolution-duty-hard.mjs'
import {simulator} from './mistvale-evolution-joint-sim.mjs'
import {check} from './mistvale-evolution-rendezvous-play.mjs'
import {outcome} from './mistvale-evolution-lineup-games.mjs'
import {measure} from './mistvale-evolution-race-view.mjs'
import {maneuver,plans} from './mistvale-evolution-maneuver-policy.mjs'
const url=new URL(import.meta.url)
export const revision=version([url.href,'mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs','mistvale-v136-forks.mjs',
  ...['maneuver-policy','contact-field','joint-sim','race-view','rendezvous-sight','rendezvous-play',
    'runtime','known-forts','rank-cache','lineup-games','duty-hard','bastion-garrison','rescue'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const tag='maneuver/'+revision
export const home=join(root,'training/mistvale/evolution')
export const previous='ccce602da66d103c8bea1f6b6dc6311e11a9fbce756385d133f4a790f6ae7efe'
const input='3e468e9423475d608415d01f92abd77d5f5927e24e178dfb4f8c53857a667532'
export function setup(){
  const prior=load(previous),source=hard()
  assert.deepEqual(prior.ids,source.rows.map(t=>t.id))
  const folder=join(home,'frontier-autopsy',input),rows=read(join(folder,'rows.json'))
  assert.equal(digest(rows),read(join(folder,'summary.json')).hash)
  const games=source.rows.filter(t=>prior.remaining.includes(t.id)&&t.proof.row.config.victory==='eliminate')
  const roots=games.map(job=>{
    const {id,proof,base}=job,record=rows.find(t=>t.id===id)
    assert.equal(record.hash,base.hash)
    assert.equal(record.seat,proof.row.seat)
    const start=Math.max(1,record.first.round-1)
    return {id,proof:digest(proof),base:base.hash,start,seat:proof.row.seat}
  })
  assert.equal(roots.length,27)
  const plan={revision,input,previous,source:source.key,roots,plans,depth:5}
  const key=digest(plan),dir=join(home,'maneuver',key)
  const tasks=roots.map(({id,start},i)=>({job:games[i],start,items:Object.keys(plans).map(arm=>{
    const script=Array(plan.depth).fill(arm)
    return {arm,script,key:digest([key,id,script]),file:join(dir,arm,id+'.json.gz')}
  })}))
  return {key,dir,plan,tasks}
}
export function status(env,M){
  const {g,seat}=env,r=g.result(),out=g.s.phase!=='playing'||r.outAt[seat]!=null
  const x=out?null:measure(M,env.view())
  if(x)assert.ok(Object.values(x).every(Number.isFinite))
  return {round:g.s.round,out,win:r.winner===seat,x,hp:r.hp,chief:r.lordHP,units:r.survivors,losses:r.losses}
}
export function step(M,env,parent,name){
  const point=env.cycle(parent,name==='base'?null:(v,ctx)=>maneuver(M,v,ctx,name))
  const cut=point.trace.length
  return {point,state:{...status(env,M),cut,hash:traceHash(point.trace)}}
}
export function simulate(M,env,parent,script){
  let point=parent
  const log=[]
  for(const name of script){
    const next=step(M,env,point,name)
    point=next.point
    log.push(next.state)
    if(next.state.out)break
  }
  return {data:env.finish(point),log}
}
export function inspect(job,t){
  const {link,data,log}=packed(t.file)
  assert.equal(link,digest([t.key,data,log]))
  assert.equal(traceHash(data.trace),data.hash)
  const {seat}=job.proof.row
  const actual=outcome(data,seat)
  assert.deepEqual(check(job,data),actual.result)
  assert.ok(log.length>0&&log.length<=t.script.length)
  let cut=0
  for(const [i,r] of log.entries()){
    assert.ok(r.cut>cut&&r.cut<=data.trace.length)
    assert.equal(traceHash(data.trace.slice(0,r.cut)),r.hash)
    if(i<log.length-1)assert.ok(!r.out)
    if(!r.out){
      assert.equal(data.trace[r.cut][0],seat)
      assert.equal(data.trace[r.cut][1],r.round)
      assert.equal(r.round,r.x.round)
    }
    cut=r.cut
  }
  assert.ok(log.at(-1).out||log.length===t.script.length)
  const changed=data.hash!==job.base.hash
  const first=changed?data.trace.findIndex((r,i)=>JSON.stringify(r)!==JSON.stringify(job.base.trace[i])):-1
  if(changed){
    assert.ok(first>=data.events[0].offset)
    assert.equal(data.trace[first][0],seat)
  }
  return {id:job.id,arm:t.arm,script:t.script,key:t.key,link,actual,changed,first,
    opening:first<0?null:data.trace[first][1],orders:data.events.length,log}
}
export function playSet(M,{job,items,start},repeat){
  const env=simulator(M,job)
  const moves=M.moves
  try{
    const point=env.seek(start)
    for(const t of items){
      const {data,log}=simulate(M,env,point,t.script),link=digest([t.key,data,log])
      assert.equal(M.moves,moves)
      if(repeat)assert.equal(packed(t.file).link,link)
      else{assert.ok(!existsSync(t.file));compress(t.file,{link,data,log})}
      inspect(job,t)
    }
    return env.counters
  }finally{env.dispose()}
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),repeat=workerData.endsWith('/repeat')
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,t=>playSet(M,t,repeat))
}
export async function run({threads=3,verify=false,repeat=false}={}){
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  assert.ok([1,2,3,4,5].includes(threads))
  const db=setup(),{dir,key,tasks,plan}=db
  const sealed=verify||repeat||existsSync(join(dir,'summary.json'))
  const release=sealed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,sealed)
    const todo=tasks.map(t=>({...t,items:t.items.filter(r=>{
      if(sealed)assert.ok(existsSync(r.file))
      return !existsSync(r.file)||repeat&&inspect(t.job,r).actual.result.win
    })})).filter(t=>t.items.length)
    console.log(JSON.stringify({dir,remaining:todo.length}))
    if(todo.length)await batch(url,tag+(repeat?'/repeat':'/run'),todo,null,threads)
    const all=tasks.flatMap(t=>t.items.map(r=>({...r,job:t.job,start:t.start})))
    const rows=all.map(t=>inspect(t.job,t))
    const wins=rows.filter(t=>t.actual.result.win)
    const summary={key,hash:digest(rows),n:rows.length,unique:new Set(rows.map(t=>t.actual.result.hash)).size,
      changed:rows.filter(t=>t.changed).length,wins:wins.map(t=>[t.id,t.arm,t.actual.result.rounds,t.actual.result.losses])}
    write(dir,'rows',rows,sealed)
    write(dir,'summary',summary,sealed)
    const parent=digest(summary)
    if(repeat)write(dir,'verified',{parent,wins:wins.map(t=>t.link)},existsSync(join(dir,'verified.json')))
    console.log(JSON.stringify(summary))
    return {db,all,rows,summary,parent}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  await run({...v,threads:Number(v.threads??3)})
}
