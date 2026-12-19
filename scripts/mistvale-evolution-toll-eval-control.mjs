// All seats run the same masked staged + finish controller. One actual
// trajectory covers every control seat. Receipt creation publishes no score.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync,existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {parseArgs} from 'node:util'
import {empty} from './mistvale-v13-auto-search.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {version,environment,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {native,load,check} from './mistvale-evolution-detach-eval-control.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {runtimeFiles} from './mistvale-evolution-runtime.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {truce} from './mistvale-evolution-truce-play.mjs'
import {parameters} from './mistvale-evolution-detach-port.mjs'
import {manifest,get} from './mistvale-evolution-toll-eval-maps.mjs'
export {load,check,native}
const url=new URL(import.meta.url)
export function sources(file,seen=new Set()){
  if(seen.has(file))return seen
  seen.add(file)
  const body=readFileSync(new URL(file,url),'utf8')
  for(const m of body.matchAll(/(?:from\s*|import\s*)['"]\.\/(mistvale-[a-z0-9-]+\.mjs)['"]/g))sources(m[1],seen)
  return seen
}
const files=Array.from(sources('mistvale-evolution-truce-play.mjs')).sort()
const revision=version([url.href,...files,...runtimeFiles,'mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs',
  ...['detach-eval-control','toll-eval-maps','relief-eval-engine','beacon-orders','rescue',
    'known-forts','adaptive-driver','reactive-format','detach-port'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const tag='toll-control/'+revision
export function setup(block=0,verify=true){
  const panel=manifest(block,{verify}),{maps}=panel,dir=join(panel.dir,'control')
  const weights=parameters()
  const plan={revision,files,engine:environment(),block,panel:panel.key,split:'dev',weights:digest(weights),
    stream:0,controller:'truce(base): masked staged both + finish + Shared; native checked on all seats',
    reuse:'Identical controllers with independent state, one physical game per terrain. Score later per seat.',
    maps:maps.map(({index,i,seats,players,terrain})=>({index,i,seats,players,terrain}))}
  const key=digest(plan),tasks=maps.flatMap(({index,i,players,seats})=>seats.map(seat=>({index,i,players,seat})))
  assert.equal(maps.length,72)
  assert.equal(tasks.length,216)
  return {dir,key,maps,plan,weights,tasks}
}
export function control(M,ctx,{intent}){
  return truce(M,ctx,intent,()=>'base')
}
// The controller never receives a map ID, seat, saved action or result.
export function game(M,weights,{config,terrain},seat=null,driver=null){
  assert.ok(seat===null?driver===null:Number.isInteger(seat)&&seat>=0&&seat<config.sides&&typeof driver==='function')
  const g=open(config)
  try{
    const combat=g.s.rng=g.s.rng>>>0
    assert.equal(digest(M.mapOf(g.view()).tiles),terrain)
    const view=g.view
    g.view=()=>{const v=view();v.config.seed=0;return v}
    const trace=[],orders=config.races.map(()=>[]),repairs=[],observations=[]
    const players=config.races.map((_,k)=>{
      const model={memory:{},weights:empty()},select=shared(weights.shared)
      const ctx={fallback:v=>adaptiveDriver(M,M.v1313Turn,v,model,select),notify:e=>{
        assert.ok(e&&typeof e.stage==='string'&&e.action)
        orders[k].push({...structuredClone(e),stage:'command/'+e.stage,offset:trace.length})
      }}
      const record=value=>observations.push({offset:trace.length,value})
      const spec={intent:structuredClone(weights.intent)}
      const turn=k===seat?driver(M,ctx,spec,record):control(M,ctx,spec)
      return checked(M,ctx,turn,e=>{
        repairs.push({...e,seat:k,offset:trace.length})
        const last=orders[k].at(-1)
        if(last?.offset===trace.length){
          assert.deepEqual(last.action,e.prior)
          last.proposed=last.action
          last.action=e.action
        }
      })
    })
    const result=play(g,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    return {data:{terrain,combat,trace,hash:traceHash(trace),result,repairs},orders,calls:orders.map(()=>null),observations}
  }finally{g.dispose()}
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  await batch(url,tag,null,({dir,key,map,verify,repeat})=>{
    const plan=get(dir,'plan'),weights=get(dir,'weights')
    assert.equal(digest(plan),key)
    assert.equal(plan.revision,revision)
    assert.equal(digest(weights),plan.weights)
    const db={dir,key},path=join(dir,'games',map.i+'.json.gz')
    let fresh=false
    if(!existsSync(path)){
      assert.ok(!verify,'Missing sealed control')
      const request=digest([key,map]),one=game(M,weights,map),receipt=check(M,map,one)
      compress(path,{request,game:one,receipt,link:digest([request,one,receipt])})
      fresh=true
    }
    const item=load(db,map)
    if(!fresh)assert.deepEqual(check(M,map,item.game),item.receipt)
    if(repeat)assert.equal(digest(game(M,weights,map)),digest(item.game))
    return {i:map.i,link:item.link}
  })
}
export function sealed(db){
  write(db.dir,'plan',db.plan,true)
  write(db.dir,'weights',db.weights,true)
  const records=get(db.dir,'records'),seal=get(db.dir,'verified')
  assert.deepEqual(records.map(t=>t.i),db.maps.map(m=>m.i))
  assert.deepEqual(seal,{key:db.key,records:digest(records),maps:db.maps.length,seats:db.tasks.length})
  return {records,seal}
}
export async function run({block=0,threads=3,verify=false,repeat=false,prepare=false}={}){
  assert.ok([1,2,3].includes(threads))
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  if(repeat)verify=true
  const db=setup(block,verify),{dir,key,maps,tasks,weights,plan}=db
  const closed=verify||existsSync(join(dir,'verified.json'))
  const release=closed?()=>{}:lock(dir)
  try{
    write(dir,'weights',weights,closed)
    write(dir,'plan',plan,closed)
    console.log(JSON.stringify({key,panel:plan.panel,block,pid:process.pid,maps:maps.length,seats:tasks.length,threads}))
    if(prepare)return
    const jobs=maps.map(map=>({map,key,dir,verify:closed,repeat})).sort((a,b)=>
      b.map.players-a.map.players||b.map.config.size-a.map.config.size)
    const records=await batch(url,tag,jobs,null,threads)
    const order=new Map(maps.map((m,j)=>[m.i,j]))
    records.sort((a,b)=>order.get(a.i)-order.get(b.i))
    assert.deepEqual(records.map(t=>t.i),maps.map(m=>m.i))
    const proof={key,records:digest(records),maps:maps.length,seats:tasks.length}
    write(dir,'records',records,closed)
    write(dir,'verified',proof,closed)
    console.log(JSON.stringify(sealed(db).seal))
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{block:{type:'string'},threads:{type:'string'},verify:{type:'boolean'},
    repeat:{type:'boolean'},prepare:{type:'boolean'}}})
  await run({...v,block:Number(v.block??0),threads:Number(v.threads??3)})
}
