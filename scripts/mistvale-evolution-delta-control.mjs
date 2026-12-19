// Fresh development maps. Before controllers run, reserve complete batches
// and reject reused terrains, including all unused boards of the prior bank.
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
import {home as previous,setup as reference,control,game,check,native,load,sealed} from './mistvale-evolution-bay-control.mjs'
export {control,game,check,native,load,sealed}

const url=new URL(import.meta.url),evo=join(root,'training/mistvale/evolution')
export const home=join(evo,'delta-control')
export const indices=Object.freeze(Array.from({length:12},(_,j)=>14643+j))
const extra=Array.from({length:32},(_,j)=>101+j)
const prior='3d5122b93c992236ee15f90c1ae203816bae9cc388e74ba91a0cc29a48896c6d'
const source='f434a70e975bc2fd30da021a0c3ae1d948c9b667d201c1716d17b46bb2e17325'
const revision=version([url.href,'mistvale-parallel.mjs','mistvale-v138-ffa.mjs',
  ...['rank-boards','routing-boards','bay-control','toll-eval-control','harbor-eval-maps','known-forts']
    .map(n=>'mistvale-evolution-'+n+'.mjs')])
const tag='delta-control/'+revision

function history(){
  const parent=get(previous,'manifest'),older=get(previous,'excluded')
  assert.equal(digest(parent),source)
  assert.equal(digest(older),parent.history)
  assert.equal(older.length,parent.count)
  const inherited=parent.source.flatMap(([name,key])=>{
    const manifest=get(join(evo,name),'manifest')
    assert.equal(digest(manifest),key)
    return manifest.maps
  })
  const reserved=[...inherited,...parent.maps]
  assert.ok(reserved.every(m=>!indices.includes(m.index)))
  const seeds=new Set(reserved.map(m=>m.config.seed))
  const tiles=new Set([...older,...parent.maps.map(m=>m.terrain)])
  assert.equal(tiles.size,older.length+432)
  return {tiles,seeds}
}
export function validate(maps,excluded,earlierSeeds=new Set()){
  const tiles=new Set(excluded),seeds=new Set(earlierSeeds)
  assert.equal(tiles.size,excluded.length)
  assert.equal(maps.length,36*indices.length)
  for(const [j,{index,i,players,seats,config,terrain}] of maps.entries()){
    assert.deepEqual([index,i,players],[indices[Math.floor(j/36)],36*index+j%36,2+j%3])
    assert.equal(config.sides,players)
    assert.equal(config.races.length,players)
    assert.equal(new Set(config.races).size,players)
    assert.deepEqual(seats,config.races.map((_,k)=>k))
    assert.ok(Number.isInteger(config.seed)&&config.seed>=0x80000000&&config.seed<0xc0000000)
    assert.ok(!seeds.has(config.seed),'Overlapping seed')
    assert.match(terrain,/^[a-f0-9]{64}$/)
    assert.ok(!tiles.has(terrain),'Overlapping terrain')
    seeds.add(config.seed)
    tiles.add(terrain)
  }
  for(const index of indices)for(const n of [2,3,4]){
    const group=maps.filter(t=>t.index===index&&t.players===n)
    const leaders=group.filter(t=>t.config.victory==='leaders')
    assert.equal(group.length,12)
    assert.equal(leaders.length,6)
    assert.equal(leaders.filter(t=>!t.config.townLimits?.actions).length,2)
    for(const fog of ['off','partial','all'])assert.equal(leaders.filter(t=>t.config.fog===fog).length,2)
  }
}
export function reserve(verify=false){
  const {tiles,seeds}=history(),training=[],inputs=[],maps=[]
  for(const index of extra){
    const b=trainingBoards(index),keys=[]
    for(const t of b.tasks)if(!t.seat){
      const {row}=b.load(t)
      assert.equal(row.split,'search')
      assert.ok(row.config.seed<0x80000000)
      keys.push(row.terrain)
      tiles.add(row.terrain)
    }
    assert.equal(keys.length,36)
    training.push({index,key:b.hash,terrain:keys})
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
  const manifest={revision,engine:environment(),source,split:'dev',training,inputs,
    count:excluded.length,history:digest(excluded),maps}
  write(home,'excluded',excluded,verify)
  write(home,'manifest',manifest,verify)
  console.log(JSON.stringify({bank:digest(manifest),count:excluded.length,reserved:maps.length,indices}))
  return manifest
}
export function setup(group='open'){
  assert.equal(group,'open')
  const manifest=get(home,'manifest'),excluded=get(home,'excluded'),{tiles,seeds}=history()
  assert.deepEqual([manifest.revision,manifest.engine,manifest.source,manifest.split],[revision,environment(),source,'dev'])
  assert.equal(excluded.length,manifest.count)
  assert.equal(digest(excluded),manifest.history)
  assert.deepEqual(manifest.training.map(t=>t.index),extra)
  for(const {index,key,terrain} of manifest.training){
    assert.equal(trainingBoards(index,{worker:true}).hash,key)
    assert.equal(terrain.length,36)
    for(const t of terrain)tiles.add(t)
  }
  assert.deepEqual([...tiles].sort(),excluded)
  assert.deepEqual(manifest.inputs,indices.map(i=>[i,boards(i,{worker:true}).hash]))
  validate(manifest.maps,excluded,seeds)
  const maps=manifest.maps.filter(t=>t.config.victory==='leaders'&&!t.config.townLimits?.actions)
  const tasks=maps.flatMap(({index,i,players,seats})=>seats.map(seat=>({index,i,players,seat})))
  assert.deepEqual([maps.length,tasks.length],[72,216])
  // The parent setup checks the native controller closure and model weights.
  // It never opens a control game, observations, receipts, or scores.
  const ref=reference(),{weights}=ref
  assert.deepEqual([ref.key,ref.plan.bank],[prior,source])
  const plan={revision,engine:manifest.engine,prior,bank:digest(manifest),split:'dev',group,stream:0,
    batches:indices,controller:ref.plan.controller,weights:digest(weights),maps:maps.map(m=>m.i),tasks}
  return {key:digest(plan),dir:join(home,group),plan,maps,tasks,weights}
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  let db
  await batch(url,tag,null,({key,k,closed,repeat})=>{
    db??=setup()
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
    const jobs=maps.map((_,k)=>({key,k,closed,repeat})).sort((a,b)=>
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
  if(v.reserve||!existsSync(join(home,'manifest.json')))reserve(v.verify||v.repeat)
  if(!v.reserve)await run({...v,threads:Number(v.threads??2)})
}
