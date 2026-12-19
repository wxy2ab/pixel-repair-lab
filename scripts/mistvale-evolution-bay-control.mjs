// Independent development controls. Selection reads only initial boards,
// never an action, score, model prediction, or game result.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {isMainThread,workerData} from 'node:worker_threads'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {root,version,environment,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {boards} from './mistvale-evolution-rank-boards.mjs'
import {trainingBoards} from './mistvale-evolution-routing-boards.mjs'
import {get} from './mistvale-evolution-harbor-eval-maps.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {runtimeFiles} from './mistvale-evolution-runtime.mjs'
import {control,game,check,native,load,sealed as verifySeal,sources} from './mistvale-evolution-toll-eval-control.mjs'
export {control,game,check,native,load}

const evo=join(root,'training/mistvale/evolution'),url=new URL(import.meta.url)
export const home=join(evo,'bay-control')
const previous='cc51f1a19696e067c9c6d433c460ed850497addd4d4d53b14853c249fe835f48'
const source=[
  ['harbor-eval','7547c39ca82db36950702d66514cf581cbec0fe5f10dd84613301eddbb3e2298'],
  ['harbor-eval/duel','122fb8cc474283a44507decde7804bbb3546cfcb87a0a6ffeb8f3ba107b80fe9'],
  ['harbor/development/714213b60bd684f82427ce565b42f8c550595cf008a2979299c3f0ba50c53e35',
    'ff180393cde7a11e2b8bad1cbd5ade45bbbc84f0fc88ef861f2a1921fe6cb1b5']
]
const revision=version([url.href,'mistvale-parallel.mjs','mistvale-v138-ffa.mjs',
  ...['rank-boards','routing-boards','toll-eval-control','harbor-eval-maps','known-forts']
    .map(n=>'mistvale-evolution-'+n+'.mjs')])
const tag='bay-control/'+revision
// 14601..14638 already belong to Harbor. Keep the first twelve unused
// complete batches from 14593. Reject any new collision instead of refilling.
export const indices=Object.freeze(Array.from({length:12},(_,j)=>14593+j+(j>=8?38:0)))
function existing(){
  const prior=source.map(([folder,key])=>{
    const m=get(join(evo,folder),'manifest')
    assert.equal(digest(m),key)
    return m
  })
  const history=get(join(evo,'harbor-eval'),'excluded')
  assert.equal(digest(history),prior[0].history)
  const reserved=prior.flatMap(t=>t.maps)
  const tiles=new Set(history.concat(reserved.map(m=>m.terrain)))
  assert.equal(tiles.size,history.length+reserved.length)
  assert.ok(reserved.every(t=>!indices.includes(t.index)))
  return {tiles,seeds:new Set(reserved.map(t=>t.config.seed))}
}

export function validate(maps,excluded,earlierSeeds=new Set()){
  const tiles=new Set(excluded),seeds=new Set(earlierSeeds)
  assert.equal(tiles.size,excluded.length)
  assert.equal(maps.length,432)
  for(const [j,m] of maps.entries()){
    const {index,i,players,config,seats,terrain}=m
    assert.equal(index,indices[Math.floor(j/36)])
    assert.equal(i,36*index+j%36)
    assert.equal(players,2+j%3)
    assert.equal(config.sides,players)
    assert.equal(config.races.length,players)
    assert.equal(new Set(config.races).size,players)
    assert.deepEqual(seats,config.races.map((_,k)=>k))
    assert.ok(config.seed>=0x80000000&&config.seed<0xc0000000&&!seeds.has(config.seed))
    assert.match(terrain,/^[a-f0-9]{64}$/)
    assert.ok(!tiles.has(terrain),'Overlapping terrain')
    seeds.add(config.seed)
    tiles.add(terrain)
  }
  for(const index of indices)for(const players of [2,3,4]){
    const group=maps.filter(t=>t.index===index&&t.players===players)
    const leaders=group.filter(m=>m.config.victory==='leaders')
    assert.equal(group.length,12)
    assert.equal(leaders.length,6)
    assert.equal(leaders.filter(t=>!t.config.townLimits?.actions).length,2)
    for(const fog of ['off','partial','all'])assert.equal(leaders.filter(t=>t.config.fog===fog).length,2)
  }
}

export function reserve(verify=false){
  const {tiles,seeds}=existing(),training=[],inputs=[],maps=[]
  for(let k=43;k<=100;k++){
    const b=trainingBoards(k)
    training.push([k,b.hash])
    for(const t of b.tasks)if(!t.seat){
      const {row}=b.load(t)
      assert.equal(row.split,'search')
      assert.ok(row.config.seed<0x80000000)
      tiles.add(row.terrain)
    }
  }
  const excluded=[...tiles].sort()
  for(const index of indices){
    assert.ok(!existsSync(join(evo,'routing/dev/batch-'+index)))
    const b=boards(index)
    inputs.push([index,b.hash])
    for(const [i,slots] of Map.groupBy(b.tasks,t=>t.i)){
      const {row}=b.load(slots[0])
      assert.equal(row.split,'dev')
      for(const t of slots)assert.deepEqual(b.load(t).row,{...row,seat:t.seat})
      maps.push({index,i,players:row.config.sides,config:row.config,terrain:row.terrain,seats:slots.map(t=>t.seat)})
    }
  }
  validate(maps,excluded,seeds)
  const manifest={revision,engine:environment(),split:'dev',source,training,inputs,
    count:excluded.length,history:digest(excluded),maps}
  write(home,'excluded',excluded,verify)
  write(home,'manifest',manifest,verify)
  console.log(JSON.stringify({bank:digest(manifest),count:excluded.length,reserved:maps.length,indices}))
  return manifest
}

// Pin the same model, script closure and engine as Toll's frozen reference.
// Only its plan and weights are consulted. No previous trajectory is opened.
function reference(){
  const dir=join(evo,'toll-eval/panel-1/control')
  const plan=get(dir,'plan'),weights=get(dir,'weights')
  assert.equal(digest(plan),previous)
  assert.equal(plan.weights,digest(weights))
  assert.equal(plan.engine,environment())
  const files=[...sources('mistvale-evolution-truce-play.mjs')].sort()
  assert.deepEqual(files,plan.files)
  assert.equal(plan.revision,version(['mistvale-evolution-toll-eval-control.mjs',...files,...runtimeFiles,
    'mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs',
    ...['detach-eval-control','toll-eval-maps','relief-eval-engine','beacon-orders','rescue',
      'known-forts','adaptive-driver','reactive-format','detach-port'].map(n=>'mistvale-evolution-'+n+'.mjs')]))
  return {weights,controller:plan.controller}
}
export function setup(group='open'){
  assert.ok(['open','limited'].includes(group))
  const manifest=get(home,'manifest'),excluded=get(home,'excluded'),{tiles,seeds}=existing()
  assert.deepEqual([manifest.revision,manifest.engine,manifest.source,manifest.split],[revision,environment(),source,'dev'])
  assert.equal(excluded.length,manifest.count)
  assert.equal(digest(excluded),manifest.history)
  for(const terrain of excluded)tiles.delete(terrain)
  assert.equal(tiles.size,0)
  assert.deepEqual(manifest.training.map(t=>t[0]),Array.from({length:58},(_,k)=>43+k))
  assert.deepEqual(manifest.inputs.map(t=>t[0]),indices)
  validate(manifest.maps,excluded,seeds)
  const maps=manifest.maps.filter(m=>m.config.victory==='leaders'&&(!m.config.townLimits?.actions)===(group==='open'))
  const tasks=maps.flatMap(({index,i,players,seats})=>seats.map(seat=>({index,i,players,seat})))
  assert.equal(maps.length,group==='open'?72:144)
  assert.equal(tasks.length,maps.length*3)
  const {controller,weights}=reference()
  const plan={revision,engine:manifest.engine,prior:previous,bank:digest(manifest),split:'dev',group,stream:0,
    batches:indices,controller,weights:digest(weights),maps:maps.map(m=>m.i),tasks}
  return {key:digest(plan),dir:join(home,group),plan,maps,tasks,weights}
}

export function sealed(db){
  const archive=verifySeal(db)
  for(const [k,map] of db.maps.entries())assert.equal(load(db,map).link,archive.records[k].link)
  return archive
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  let db
  await batch(url,tag,null,({group,key,k,closed,repeat})=>{
    db??=setup(group)
    assert.equal(db.key,key)
    const map=db.maps[k],file=join(db.dir,'games',map.i+'.json.gz')
    if(!existsSync(file)){
      assert.ok(!closed,'Missing control')
      const request=digest([key,map]),one=game(M,db.weights,map),receipt=check(M,map,one)
      compress(file,{request,game:one,receipt,link:digest([request,one,receipt])})
    }
    const entry=load(db,map)
    assert.deepEqual(check(M,map,entry.game),entry.receipt)
    if(repeat)assert.equal(digest(game(M,db.weights,map)),digest(entry.game))
    return {i:map.i,link:entry.link}
  })
}
export async function run({group='open',threads=2,prepare=false,verify=false,repeat=false}={}){
  assert.ok([1,2].includes(threads))
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=setup(group),{key,dir,maps,plan,tasks,weights}=db
  const closed=verify||repeat||existsSync(join(dir,'verified.json'))
  const release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    write(dir,'weights',weights,closed)
    console.log(JSON.stringify({group,key,pid:process.pid,threads,maps:maps.length,seats:tasks.length}))
    if(prepare)return
    const jobs=maps.map((_,k)=>({group,key,k,closed,repeat})).sort((a,b)=>
      maps[b.k].players-maps[a.k].players||maps[b.k].config.size-maps[a.k].config.size)
    const records=await batch(url,tag,jobs,null,threads)
    records.sort((a,b)=>plan.maps.indexOf(a.i)-plan.maps.indexOf(b.i))
    assert.deepEqual(records.map(t=>t.i),plan.maps)
    write(dir,'records',records,closed)
    write(dir,'verified',{key,records:digest(records),maps:maps.length,seats:tasks.length},closed)
    const {seal}=sealed(db)
    console.log(JSON.stringify(seal))
    return seal
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},group:{type:'string'},reserve:{type:'boolean'},
    verify:{type:'boolean'},prepare:{type:'boolean'},repeat:{type:'boolean'}}})
  if(v.reserve)reserve(v.verify||v.repeat)
  else{
    if(!existsSync(join(home,'manifest.json')))reserve(v.verify||v.repeat)
    for(const group of v.group==='both'?['open','limited']:[v.group??'open'])
      await run({...v,group,threads:Number(v.threads??2)})
  }
}
