// Fixed all-staged parent. Archive once per physical map, never once
// per seat. No outcome statistics are published by the control process.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {isMainThread,workerData} from 'node:worker_threads'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {empty} from './mistvale-v13-auto-search.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {replay} from './mistvale-evolution-relief-eval-engine.mjs'
import {core} from './mistvale-evolution-campaign-trials.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {selectPolicy} from './mistvale-evolution-campaign-gate.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {runtime,runtimeFiles} from './mistvale-evolution-runtime.mjs'
import {home,manifest} from './mistvale-evolution-detach-eval-maps.mjs'
const url=new URL(import.meta.url)
const revision=version([url.href,'mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs','mistvale-v13-auto-search.mjs',
  ...runtimeFiles,...['detach-eval-maps','beacon-orders','maneuver-stage','maneuver-policy','maneuver-intent',
    'maneuver-intent-fit','campaign-trials','campaign-gate','adaptive-driver','reactive-format','known-forts',
    'pressure-hold','march-field','rendezvous-sight','rendezvous-zones','contact-field','relief-eval-engine',
    'rescue'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const tag='detach-control/'+revision+'/'
export function native(){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  return runtime()
}
export function setup(){
  const {key:maps,data}=manifest(),fit=frozen(),{shared:policy}=core()
  assert.equal(digest(policy),'c2fc849fd947d4226c5d89ada5ccdccd9fd7429c9b1b042e12be539fb60ded6f')
  assert.equal(fit.seal.key,'1b7d10543e9adc75ce767fc7915275a89e34bffce6a6f3dbdf9e91e743f52c5e')
  const model={intent:fit.model.x}
  const plan={revision,maps,split:'dev',batches:data.indices,controller:'staged-both-checked',fallback:digest(policy),
    model:digest(model),intent:fit.seal.key,simulator:'native',coverage:'one physical game per map, replay every action',
    tasks:data.maps.map(({index,i,terrain,players,victory})=>({index,i,terrain,players,victory}))}
  const key=digest(plan),dir=join(home,'control',key)
  return {dir,key,plan,maps:data.maps,model,policy}
}
// A separate closure, memory and selector for each controller. Neither
// the map identity nor the prior result is a candidate argument.
export function game(M,{policy,model},{config,terrain},seat=null,driver=null){
  assert.ok(seat===null?driver===null:Number.isInteger(seat)&&seat>=0&&seat<config.sides&&typeof driver==='function')
  const g=open(config)
  try{
    const combat=g.s.rng=g.s.rng>>>0
    assert.equal(digest(M.mapOf(g.view()).tiles),terrain)
    const view=g.view
    g.view=()=>{const v=view();v.config.seed=0;return v}
    const trace=[],repairs=[],orders=config.races.map(()=>[]),calls=orders.map(()=>null),observations=[]
    const players=config.races.map((_,k)=>{
      const brain={memory:{},weights:empty()},select=selectPolicy({gate:true},shared(policy))
      const fallback=v=>adaptiveDriver(M,M.v1313Turn,v,brain,select)
      const ctx={fallback,notify:e=>{
        assert.ok(e&&typeof e.stage==='string'&&e.action)
        orders[k].push({...structuredClone(e),stage:'command/'+e.stage,offset:trace.length})
      }}
      const observe=e=>observations.push({offset:trace.length,value:structuredClone(e)})
      const start=k===seat?driver(M,ctx,structuredClone(model),observe):staged(M,ctx,model.intent,'both')
      return checked(M,ctx,start,e=>{
        repairs.push({...e,seat:k,offset:trace.length})
        const t=orders[k].at(-1)
        if(t?.offset===trace.length){
          assert.deepEqual(t.action,e.prior)
          t.proposed=t.action
          t.action=e.action
        }
      })
    })
    const result=play(g,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    return {data:{terrain,combat,trace,hash:traceHash(trace),result,repairs},orders,calls,observations}
  }finally{g.dispose()}
}
export function check(M,map,one,seat=null){
  assert.ok(one.calls.every(t=>t===null))
  if(seat===null)assert.deepEqual(one.observations,[])
  else for(const {offset} of one.observations)assert.equal(one.data.trace[offset]?.[0],seat)
  // Pass a physical seat to disable the unrelated Sentry probe. The common
  // replay validates all seats, all actions, military orders and repairs.
  return replay(M,null,map,one,seat??0)
}
export function load(db,map){
  const record=packed(join(db.dir,'games',map.i+'.json.gz'))
  assert.equal(record.request,digest([db.key,map]))
  assert.equal(record.link,digest([record.request,record.game,record.receipt]))
  assert.equal(record.game.data.terrain,map.terrain)
  assert.equal(record.game.data.hash,traceHash(record.game.data.trace))
  return record
}
function collect(M,db,map){
  const file=join(db.dir,'games',map.i+'.json.gz')
  assert.ok(!existsSync(file))
  const request=digest([db.key,map]),one=game(M,db,map),receipt=check(M,map,one)
  compress(file,{request,game:one,receipt,link:digest([request,one,receipt])})
  return load(db,map).link
}
if(!isMainThread&&workerData?.startsWith?.(tag)){
  const db=setup(),M=native()
  installKnownForts(M)
  await batch(url,tag+db.key,null,j=>collect(M,db,db.maps[j]))
}
export function sealed(db){
  write(db.dir,'plan',db.plan,true)
  write(db.dir,'weights',{policy:db.policy,model:db.model},true)
  const records=read(join(db.dir,'records.json')),seal=read(join(db.dir,'verified.json'))
  assert.deepEqual(records.map(r=>r.i),db.maps.map(m=>m.i))
  assert.deepEqual(seal,{key:db.key,records:digest(records),maps:db.maps.length,
    seats:db.maps.reduce((n,m)=>n+m.players,0)})
  return {records,seal}
}
export async function run({threads=2,verify=false}={}){
  assert.ok([1,2].includes(threads))
  const db=setup(),{dir,key,maps,plan}=db
  const closed=verify||existsSync(join(dir,'verified.json'))
  const release=closed?()=>{}:lock(dir),M=native(),undo=installKnownForts(M)
  try{
    write(dir,'plan',plan,closed)
    write(dir,'weights',{policy:db.policy,model:db.model},closed)
    const todo=maps.map((m,j)=>j).filter(j=>!existsSync(join(dir,'games',maps[j].i+'.json.gz')))
      .sort((a,b)=>maps[b].players-maps[a].players||maps[b].config.size-maps[a].config.size)
    console.log(JSON.stringify({pid:process.pid,dir,key,remaining:todo.length,threads}))
    const at=Date.now()
    if(todo.length){assert.ok(!closed);await batch(url,tag+key,todo,null,threads)}
    const records=maps.map(map=>{
      const {link,game,receipt}=load(db,map)
      if(closed||!todo.includes(maps.indexOf(map)))assert.deepEqual(check(M,map,game),receipt)
      return {i:map.i,link}
    })
    write(dir,'records',records,closed)
    const seal={key,records:digest(records),maps:maps.length,seats:maps.reduce((n,m)=>n+m.players,0)}
    write(dir,'verified',seal,closed)
    console.log(JSON.stringify({...seal,elapsedSeconds:(Date.now()-at)/1000}))
    return sealed(db).seal
  }finally{undo();release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'},threads:{type:'string'}}})
  await run({...v,threads:Number(v.threads??2)})
}
