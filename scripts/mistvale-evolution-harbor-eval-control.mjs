// Fixed native all-seat control. Only publish opaque receipts and counts.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {version,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {game,check,load,sealed,native,setup as prior,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {panel,get} from './mistvale-evolution-harbor-eval-maps.mjs'
export {game,check,load,sealed,native,sources}
const url=new URL(import.meta.url)
const revision=version([url.href,'mistvale-evolution-toll-eval-control.mjs',
  'mistvale-evolution-harbor-eval-maps.mjs','mistvale-parallel.mjs'])
const tag='harbor-control/'+revision
const bank='7547c39ca82db36950702d66514cf581cbec0fe5f10dd84613301eddbb3e2298'
const frozen='cc51f1a19696e067c9c6d433c460ed850497addd4d4d53b14853c249fe835f48'
export function setup(block=0){
  const selection=panel(block),{maps,tasks}=selection
  assert.equal(selection.key,bank)
  const parent=prior(1),{weights}=parent
  // Pin every original controller dependency. Never access its games.
  assert.equal(parent.key,frozen)
  const plan={revision,bank,block,batches:selection.batches,split:'dev',stream:0,
    controller:parent.plan.controller,prior:frozen,weights:digest(weights),
    opponent:'truce(base) + checked Shared on every other seat',
    rule:'All leader maps, every physical seat. One symmetric control per map. Native action replay.',
    maps:maps.map(m=>m.i),tasks}
  return {dir:join(selection.dir,'control'),key:digest(plan),plan,maps,tasks,weights}
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  let env
  await batch(url,tag,null,({dir,key,map,closed,repeat})=>{
    if(!env){
      const plan=get(dir,'plan'),weights=get(dir,'weights')
      assert.deepEqual([plan.revision,plan.bank,plan.prior,plan.weights],[revision,bank,frozen,digest(weights)])
      env={key:digest(plan),dir,weights,plan}
    }
    assert.equal(key,env.key)
    assert.ok(env.plan.maps.includes(map.i))
    const file=join(dir,'games',map.i+'.json.gz')
    if(!existsSync(file)){
      assert.ok(!closed,'Missing control')
      const request=digest([key,map]),one=game(M,env.weights,map),receipt=check(M,map,one)
      compress(file,{request,game:one,receipt,link:digest([request,one,receipt])})
    }
    const entry=load(env,map)
    assert.deepEqual(check(M,map,entry.game),entry.receipt)
    if(repeat)assert.equal(digest(game(M,env.weights,map)),digest(entry.game))
    return {i:map.i,link:entry.link}
  })
}
export async function run({block=0,threads=3,verify=false,repeat=false,prepare=false}={}){
  assert.ok([1,2,3].includes(threads))
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=setup(block),{dir,key,maps,tasks,weights,plan}=db
  const closed=verify||repeat||existsSync(join(dir,'verified.json'))
  const release=closed?()=>{}:lock(dir)
  try{
    write(dir,'weights',weights,closed)
    write(dir,'plan',plan,closed)
    console.log(JSON.stringify({key,bank,block,pid:process.pid,maps:maps.length,seats:tasks.length,threads}))
    if(prepare)return
    const jobs=maps.map(map=>({map,key,dir,closed,repeat})).sort((a,b)=>
      b.map.players-a.map.players||b.map.config.size-a.map.config.size)
    const records=await batch(url,tag,jobs,null,threads)
    records.sort((a,b)=>plan.maps.indexOf(a.i)-plan.maps.indexOf(b.i))
    assert.deepEqual(records.map(t=>t.i),plan.maps)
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
