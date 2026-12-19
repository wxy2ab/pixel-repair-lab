// Outcome-blind Harbor Pair DEV reservation. Read map manifests and hashes only.
// No agent, game command, model choice, or match result is used here.
import assert from 'node:assert/strict'
import {existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {queue as prior,root as shoalRoot} from './mistvale-evolution-inlet-shoal-panel.mjs'
import {join} from 'node:path'
import {setPriority,constants} from 'node:os'
import {boards} from './mistvale-evolution-rank-boards.mjs'
import {history} from './mistvale-evolution-inlet-continuation-bank.mjs'
import {environment,version} from './mistvale-evolution-jobs.mjs'
import {opponent,validate} from './mistvale-evolution-tideline-base.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'

const eq=assert.deepEqual,first=15091,count=10
const seq=(n,start=0)=>Array.from({length:n},(_,j)=>j+start)
const folder=name=>join(home,'../inlet-'+name)
export const root=folder('harbor-pair-panel')
const revision=version(['mistvale-evolution-inlet-harbor-pair-panel.mjs','mistvale-evolution-inlet-shoal-panel.mjs','mistvale-evolution-rank-boards.mjs',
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
  return {terrain,seeds,fingerprint,previous:m,put}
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
const shoal='0a8f527560654ef47209479912f8e001dae261a445e4c9ed7332f20472e29b16'
const indices=seq(count,first)
const sampler='rank-dev-1'
const claim={revision,sampler,split:'dev',parent:shoal,first,indices,limit:16384}

// Reconstruct the exact historical sets from map metadata. The signature of
// Shoal's exclusions includes every unplayed Advance map as well.
export function inventory(){
  const state=exclusions(),{terrain,seeds,previous,fingerprint,put}=state
  const parent=prior(),p=get(shoalRoot,'protocol'),archive=get(shoalRoot,'advance-64')
  eq([parent.key,p.earlierInputs,p.advance,p.corridor,p.engine,p.opponent,p.sampler],
    [shoal,digest(archive),advance,corridor,environment(),opponent,sampler])
  eq(archive.length,64)
  for(const [j,[index,key,inputs]] of archive.entries()){
    eq([index,key,inputs.length],[previous.indices[j],previous.inputs[j][1],36])
    for(const [seed,tile] of inputs){
      assert.match(tile,hash)
      assert.ok(Number.isInteger(seed)&&seed>=0x80000000&&seed<0xc0000000)
      seeds.add(seed);terrain.add(tile)
    }
  }
  eq(fingerprint(),p.excluded)
  const m=get(shoalRoot,'manifest')
  eq([m.indices,m.replaced,digest(m),m.maps],[seq(10,15081),[],shoal,parent.maps])
  put(parent.maps,'dev')
  // Successors reuse the whole Shoal panel or a strict subset. Project
  // each allocation directly from the frozen map manifest, without reading
  // match directories, player weights, decisions, or post-game receipts.
  const full=parent.maps,leaders=full.filter(t=>t.config.victory==='leaders')
  const allocations={shoal:full,shoalNet:full,ford:leaders.filter(t=>t.config.townLimits?.actions),
    crown:leaders,ferry:full.filter(t=>t.players===2),harborPair:full}
  const successors=Object.fromEntries(Object.entries(allocations).map(([k,rows])=>
    [k,{maps:rows.length,seats:rows.flatMap(t=>t.seats).length,ids:digest(rows.map(t=>t.i))}]))
  eq(Object.values(successors).map(t=>t.maps),[360,360,120,180,120,360])
  const ferry=get(join(home,'ferry-panel','725cfde93f8430c39d321e5aba18d84747cfd45bccd29583611d5088e6a2b419'),'plan')
  eq([ferry.split,ferry.maps.length],['search',84])
  for(const t of ferry.maps)assert.ok(terrain.has(t.terrain)&&seeds.has(t.config.seed))
  const protocol={...claim,engine:environment(),opponent,rival:'v1312',advance,corridor,advanceInputs:p.earlierInputs,
    successors,searchFerry:digest(ferry.maps),excluded:fingerprint(),batches:count,perBatch:36,maps:360,seats:1080,
    allocation:'Exactly ten consecutive unused development batches after Shoal. Keep every map and seat in sampler order. Any occupancy or collision aborts this reservation. Never replace on game results.',
    comparison:'Freeze before play. Same map, physical seat, initial combat stream and V13.12 opponents. Keep inactive decisions and timeouts. Report by player count and use whole-map uncertainty intervals.'}
  return {terrain,seeds,protocol}
}
export function fresh(index,occupied=existsSync){
  assert.ok(indices.includes(index)&&index<16384,'Outside the reserved development range')
  for(const suffix of ['','.json']){
    const key=join(home,'../routing/dev/batch-'+index+suffix)
    assert.ok(!occupied(key),'Occupied routing index '+index)
  }
}
function register(verify){
  const path=join(root,'claim.json')
  if(!verify&&!existsSync(path)){
    mkdirSync(root,{recursive:true})
    writeFileSync(path,JSON.stringify(claim)+'\n',{flag:'wx'})
  }
  eq(get(root,'claim'),claim)
}
function generate(protocol){
  const inputs=[],maps=[]
  for(const index of indices){
    fresh(index)
    const data=batch(index)
    inputs.push([index,data.input,digest(data.maps)])
    maps.push(...data.maps)
    console.log('sampled',index,maps.length)
  }
  return {revision,split:'dev',protocol:digest(protocol),inputs,replaced:[],indices,maps}
}
export function verify(m,state){
  const {maps,inputs,replaced}=m
  eq(Object.keys(m),['revision','split','protocol','inputs','replaced','indices','maps'])
  eq([m.revision,m.split,m.protocol,m.indices,m.replaced,inputs.length,maps.length],
    [revision,'dev',digest(state.protocol),indices,[],count,360])
  eq(inputs.map(t=>t[0]),indices)
  validate(maps,'dev')
  for(const [j,index] of indices.entries()){
    const block=maps.slice(j*36,j*36+36),[,input,selection]=inputs[index-first]
    assert.match(input,hash)
    eq(digest(block),selection)
    for(const [k,t] of block.entries()){
      const c=t.config,n=2+k%3
      eq(Object.keys(t),['index','i','terrain','config','players','seats'])
      assert.ok(Object.keys(c).every(k=>['seed','sides','races','race','mode','size','victory','fog',
        'richness','project','buildings','townLimits'].includes(k)))
      eq([t.i,t.index,t.players,c.sides,c.races.length,c.race,t.seats],
        [36*index+k,index,n,n,n,c.races[0],seq(n)])
      assert.match(t.terrain,hash)
      assert.ok(Number.isInteger(c.seed)&&c.seed>=0x80000000&&c.seed<0xc0000000&&!state.seeds.has(c.seed)&&!state.terrain.has(t.terrain))
    }
  }
  const tally=f=>Object.fromEntries([...Map.groupBy(maps,f)].map(([k,v])=>[k,v.length]))
  return {key:digest(m),protocol:m.protocol,indices,replaced,maps:maps.length,seats:maps.flatMap(t=>t.seats).length,
    uniqueTerrain:new Set(maps.map(t=>t.terrain)).size,uniqueSeeds:new Set(maps.map(t=>t.config.seed)).size,
    players:tally(t=>t.players),mode:tally(t=>t.config.mode),victory:tally(t=>t.config.victory),
    fog:tally(t=>t.config.fog),actions:tally(t=>t.config.townLimits?.actions??0)}
}
export function queue(){
  register(true)
  const state=inventory(),m=get(root,'manifest')
  eq(state.protocol,get(root,'protocol'))
  const proof=verify(m,state)
  eq(proof,get(root,'verified'))
  return {key:proof.key,maps:m.maps}
}
export function reserve(check=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  indices.forEach(i=>fresh(i))
  const state=inventory()
  // The original claim preceded a receipt-formatting failure. Require the
  // same allocation and exclusions when sealing with the corrected code.
  if(existsSync(join(root,'initial-claim.json'))){
    const initial=get(root,'initial-claim'),old=get(root,'initial-protocol')
    eq({...initial,revision},claim)
    eq({...old,revision},state.protocol)
  }
  register(check)
  save(root,'protocol',state.protocol,check)
  const m=generate(state.protocol),receipt=verify(m,state)
  indices.forEach(i=>fresh(i))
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
