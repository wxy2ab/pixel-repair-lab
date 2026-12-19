// Outcome-blind Shoal DEV reservation. Read map manifests and hashes only.
// No agent, game command, model choice, or match result is used here.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setPriority,constants} from 'node:os'
import {boards} from './mistvale-evolution-rank-boards.mjs'
import {history} from './mistvale-evolution-inlet-continuation-bank.mjs'
import {environment,version} from './mistvale-evolution-jobs.mjs'
import {opponent,validate} from './mistvale-evolution-tideline-base.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'

const eq=assert.deepEqual,first=15081,count=10
const seq=(n,start=0)=>Array.from({length:n},(_,j)=>j+start)
const folder=name=>join(home,'../inlet-'+name)
export const root=folder('shoal-panel')
const revision=version(['mistvale-evolution-inlet-shoal-panel.mjs','mistvale-evolution-rank-boards.mjs',
  'mistvale-evolution-inlet-continuation-bank.mjs','mistvale-v138-ffa.mjs','mistvale-v138-maps.mjs',
  'mistvale-v13-auto-search.mjs'])
const advance='fb6d6a9d65c6765b2c39d1d5f9efb9a80209b3225b319c1dd5fffb3ac65ef891'
const corridor='4950f8e3eb4e83c126d5675143aaa2b21564c1501c519b162fccb32d7ffba811'
const hash=/^[a-f0-9]{64}$/
function exclusions(){
  const d=folder('advance-panel'),p=get(d,'protocol'),m=get(d,'manifest'),proof=get(d,'verified')
  eq([digest(m),proof.key,digest(p),p.engine,p.opponent,p.split,m.indices,m.replaced],
    [advance,advance,m.protocol,environment(),opponent,'dev',seq(64,15017),[]])
  validate(m.maps,'dev')
  const past=history(),terrain=new Set(past.excluded),seeds=new Set(past.seeds)
  eq(past.key,p.excluded.continuation)
  function put(maps,split){
    validate(maps,split)
    for(const t of maps){
      assert.ok(!terrain.has(t.terrain)&&!seeds.has(t.config.seed))
      terrain.add(t.terrain);seeds.add(t.config.seed)
    }
  }
  for(const [name,key,n] of p.excluded.additions){
    const dir=folder(name),source=get(dir,'manifest'),maps=source.maps??[...source.duels,...source.groups]
    eq([digest(source),get(dir,'verified').key,source.split,maps.length],[key,key,'search',n])
    put(maps,'search')
  }
  const [name,key,n]=p.excluded.supply,dir=folder(name),s=get(dir,'plan')
  eq([digest(s),get(dir,'seal').key,s.split,s.maps.length,s.indices],[key,key,'dev',n,seq(12,15005)])
  put(s.maps,'dev')
  const fingerprint=()=>({terrain:terrain.size,knownSeeds:seeds.size,
    terrainHash:digest([...terrain].sort()),seedHash:digest([...seeds].sort((a,b)=>a-b))})
  for(const [k,value] of Object.entries(fingerprint()))eq(value,p.excluded[k])
  const cdir=folder('corridor-bank/fc164b3eeef8c6f0f56b63748de556609ab87e96828b894749df8d11545c4cf3')
  const c=get(cdir,'manifest'),maps=c.blocks.flat()
  eq([digest(c),get(cdir,'verified').key,c.split,maps.length],[corridor,corridor,'search',96])
  put(maps,'search')
  return {terrain,seeds,fingerprint,previous:m}
}
function batch(index){
  const b=boards(index,{worker:true}),maps=[]
  for(const [i,tasks] of Map.groupBy(b.tasks,t=>t.i)){
    const {row}=b.load(tasks[0]),players=row.config.sides,seats=tasks.map(t=>t.seat)
    eq([row.i,row.split,row.rival,row.seat,i,players,seats],[i,'dev','v1312',0,36*index+maps.length,2+i%3,seq(players)])
    for(const t of tasks.slice(1))eq(b.load(t).row,{...row,seat:t.seat})
    maps.push({index,i,terrain:row.terrain,config:row.config,players,seats})
  }
  eq([maps.length,b.tasks.length],[36,108])
  return {input:b.hash,maps}
}
// Advance played 256 duels from these 64 indices. Exclude even the
// other 2,048 generated configurations, pinning their original input hash.
function expand(m){
  return m.inputs.map(([index,key],j)=>{
    const {input,maps}=batch(index)
    eq(input,key)
    for(const t of m.maps.slice(4*j,4*j+4))eq(maps[t.i%36],t)
    if((j+1)%16===0)console.log('excluded',j+1)
    return [index,input,maps.map(t=>[t.config.seed,t.terrain])]
  })
}
function protocol(state,archive){
  const {terrain,seeds,previous}=state
  eq(archive.length,64)
  for(const [j,[index,key,inputs]] of archive.entries()){
    eq([index,key,inputs.length],[previous.indices[j],previous.inputs[j][1],36])
    for(const [seed,tile] of inputs){
      assert.match(tile,hash)
      assert.ok(Number.isInteger(seed)&&seed>=0x80000000&&seed<0xc0000000)
      seeds.add(seed);terrain.add(tile)
    }
    for(const t of previous.maps.slice(4*j,4*j+4))eq(inputs[t.i%36],[t.config.seed,t.terrain])
  }
  return {revision,engine:environment(),opponent,split:'dev',sampler:'rank-dev-1',rival:'v1312',
    advance,corridor,earlierIndices:[15017,15080],earlierInputs:digest(archive),excluded:state.fingerprint(),
    first,batches:count,perBatch:36,maps:360,seats:1080,
    scope:'All rules, native map order and every physical seat. No training or outcome-based filtering.',
    allocation:'Take the next ten whole consecutive available batches. Replace a batch only for a recorded terrain or seed collision. Reject any occupied routing index.',
    comparison:'Freeze controllers before games. Pair on the same map and seat with V13.12 in every other seat. Count timeouts as non-wins. Keep inactive decisions. Report by player count with paired whole-map intervals.'}
}
function fresh(index){
  assert.ok(index>=first&&index<16384)
  assert.ok(!existsSync(join(home,'../routing/dev/batch-'+index)),'Occupied routing index '+index)
}
function generate(plan,state){
  const terrain=new Set(state.terrain),seeds=new Set(state.seeds),maps=[],indices=[],inputs=[],replaced=[]
  for(let index=first;indices.length<count;index++){
    fresh(index)
    const b=batch(index),conflicts=[]
    inputs.push([index,b.input,digest(b.maps)])
    for(const t of b.maps){
      const seed=seeds.has(t.config.seed),layout=terrain.has(t.terrain)
      if(seed||layout)conflicts.push({i:t.i,seed,terrain:layout})
      seeds.add(t.config.seed);terrain.add(t.terrain)
    }
    if(conflicts.length){replaced.push({index,conflicts});continue}
    indices.push(index)
    maps.push(...b.maps)
  }
  return {revision,split:'dev',protocol:digest(plan),inputs,replaced,indices,maps}
}
export function verify(m,plan,state){
  const {maps,indices,replaced,inputs}=m,all=seq(inputs.length,first)
  const rejected=replaced.map(t=>t.index)
  eq([m.revision,m.split,m.protocol,indices.length,inputs.length,maps.length],
    [revision,'dev',digest(plan),count,count+replaced.length,360])
  eq(inputs.map(t=>t[0]),all)
  eq(indices,all.filter(i=>!rejected.includes(i)))
  for(const r of replaced)assert.ok(r.conflicts.length&&all.includes(r.index))
  validate(maps,'dev')
  for(const [j,index] of indices.entries()){
    const block=maps.slice(j*36,j*36+36),[,input,selection]=inputs[index-first]
    assert.match(input,hash)
    eq(digest(block),selection)
    for(const [k,t] of block.entries()){
      const c=t.config,n=2+k%3
      eq([t.i,t.index,t.players,c.sides,c.races.length,c.race,t.seats],
        [36*index+k,index,n,n,n,c.races[0],seq(n)])
      assert.match(t.terrain,hash)
      assert.ok(Number.isInteger(c.seed)&&!state.seeds.has(c.seed)&&!state.terrain.has(t.terrain))
    }
  }
  const tally=f=>Object.fromEntries([...Map.groupBy(maps,f)].map(([k,v])=>[k,v.length]))
  return {key:digest(m),protocol:m.protocol,indices,replaced,maps:maps.length,seats:maps.flatMap(t=>t.seats).length,
    uniqueTerrain:new Set(maps.map(t=>t.terrain)).size,uniqueSeeds:new Set(maps.map(t=>t.config.seed)).size,
    players:tally(t=>t.players),mode:tally(t=>t.config.mode),victory:tally(t=>t.config.victory),
    fog:tally(t=>t.config.fog),actions:tally(t=>t.config.townLimits?.actions??0)}
}
export function queue(){
  const state=exclusions(),plan=protocol(state,get(root,'advance-64')),m=get(root,'manifest')
  eq(plan,get(root,'protocol'))
  const check=verify(m,plan,state)
  eq(check,get(root,'verified'))
  return {maps:m.maps,key:check.key}
}
export function reserve(check=false){
  const state=exclusions(),archive=expand(state.previous),plan=protocol(state,archive)
  save(root,'advance-64',archive,check)
  save(root,'protocol',plan,check)
  const m=generate(plan,state),receipt=verify(m,plan,state)
  save(root,'manifest',m,check)
  save(root,'verified',receipt,check)
  eq(queue().key,receipt.key)
  return receipt
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  const mode=process.argv[2]
  assert.ok(['--reserve','--verify','--status'].includes(mode))
  console.log(JSON.stringify(mode==='--status'?{key:queue().key}:reserve(mode==='--verify')))
}
