// Allocate an outcome-blind rank-dev-1 duel panel. Only sampler inputs
// and frozen map manifests are read. No controller or match is started.
import assert from 'node:assert/strict'
import {existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {environment,version} from './mistvale-evolution-jobs.mjs'
import {opponent,validate} from './mistvale-evolution-tideline-base.mjs'
import {boards} from './mistvale-evolution-rank-boards.mjs'
import {get,digest,home} from './mistvale-evolution-inlet-purse-data.mjs'
import {history} from './mistvale-evolution-inlet-continuation-bank.mjs'

const eq=assert.deepEqual
const folder=name=>join(home,'../inlet-'+name)
export const root=folder('advance-panel')
const first=15017,count=64,upper=16384
const range=(n,start=0)=>Array.from({length:n},(_,j)=>j+start)
const hash=/^[0-9a-f]{64}$/
const revision=version(['mistvale-evolution-inlet-advance-panel.mjs',
  'mistvale-evolution-rank-boards.mjs','mistvale-evolution-inlet-continuation-bank.mjs',
  'mistvale-v138-ffa.mjs','mistvale-v138-maps.mjs','mistvale-v13-auto-search.mjs'])
// Fixed manifest hashes avoid loading a newer bank merely because it
// exists on disk. Both cohorts of Advance SEARCH are excluded.
const additions=[
  ['gap-bank','ad8d6f93798efb9495cf9b3062538ed3a2b123c0657eaa58fef376ba3613be00',80],
  ['prospect-bank/d174fad421103204d382d591568de47c1c05712616f71d92e604f2e9334f2d7f',
    '83a09d8d4e49602519069a24eb9f5906963bdc1ee17278d48bdd27ef2743a0e6',95],
  ['pivot-bank/2b47bf8e6a6661fc5dc7fb5a3b1467104b1427a095ffc6eed6dd1495141db9dd',
    'ad5dcba570aba7566eefc7b4f877809f3412f1378d4bf430a4f153d8c47e81b1',48],
  ['ground-bank/872f9076b5948d4094ed1b7f7bd8782fcb57cb1deb02596f6f8c2a33bd0b14ad',
    'd1a36704f16df0d6075be5ed43179919c1f2d5824d04803e3c1c6a8d358bbe01',24],
  ['outlook-bank/2890674e4893ca8c128ed4419a5e90d156e09cb5752a63f556d5424b8e0658fe',
    '1bb7f6a76a89996c9775e61edbb1d0a48d9ccc3facc01ad5f4624214862f34d9',48],
  ['outlook-confirm-bank/34fe7d3d68905fb7fe42a156175a271b290bb57b3e40252af47e2ecabf5b49f3',
    '6ad1cee69784974635e0474c6d5f7d018011474236849ddff3b65b8386b8b2eb',48],
  ['advance-bank/5148ac67d48ed401c6a7d5d2861585e9b3ab1ac57c3a548d1a67b16810a08522',
    '6f907dc3ea00350f61682b952493b21209c0754ef248f9b36352e6c1b5e07a33',96]
]
const supply=['supply-panel/1be806476db614960c50e7c3a2eae62cc02f474f888c3a7e9d547da339f095e3',
  '485a69e2d58ddd030c11ffcf05082a1c8d8611bfef2839afcfb57a8ab6874d9c',432]
function exclusion(){
  const prior=history(),terrain=new Set(prior.excluded),seeds=new Set(prior.seeds)
  eq([terrain.size,seeds.size],[36048,27540])
  const add=maps=>{
    for(const m of maps){
      assert.match(m.terrain,hash)
      assert.ok(!terrain.has(m.terrain)&&!seeds.has(m.config.seed))
      terrain.add(m.terrain);seeds.add(m.config.seed)
    }
  }
  for(const [name,key,n] of additions){
    const d=folder(name),p=get(d,'manifest'),maps=p.maps??[...p.duels,...p.groups]
    eq([p.split,digest(p),get(d,'verified').key,maps.length],['search',key,key,n])
    validate(maps,'search')
    add(maps)
  }
  // The two whitelisted Supply files contain only the pre-play
  // reservation. Nothing is loaded from its match directory.
  const [name,key,n]=supply,d=folder(name),p=get(d,'plan')
  eq([digest(p),p.split,p.indices,p.maps.length,p.engine,p.opponent],
    [key,'dev',range(12,15005),n,environment(),opponent])
  eq(get(d,'seal'),{key,maps:432,seats:1296,limited:288})
  validate(p.maps,'dev')
  add(p.maps)
  eq([terrain.size,seeds.size],[36919,28411])
  const excluded={continuation:prior.key,additions,supply,
    terrain:terrain.size,terrainHash:digest([...terrain].sort()),
    knownSeeds:seeds.size,seedHash:digest([...seeds].sort((a,b)=>a-b))}
  return {terrain,seeds,excluded}
}
function protocol(excluded){
  return {revision,engine:environment(),opponent,split:'dev',sampler:'rank-dev-1',rival:'v1312',
    first,batches:count,perBatch:4,maps:256,seats:512,excluded,
    scope:'Unmodified two-player leaders with positive townLimits.actions. Both original seats.',
    allocation:'Reserve consecutive whole indices from 15017. Retain all four eligible maps per batch in sampler order. If a seed or terrain repeats, log every conflict and replace the entire batch with the next unused index. Never replace on play results.',
    comparison:'V13.12 on every other seat. Pair the candidate with original V13.12 and the frozen Purse baseline on the same maps, both seats, same initial combat stream and public observer. No search retries. Timeouts are not wins. Include every planned seat, even when no intervention fires.',
    statistics:'Use whole-map paired intervals. Freeze the candidate and analysis before the first game. This reservation has no model-selection or training role.'}
}
function eligible(m){
  return m.players===2&&m.config.victory==='leaders'&&m.config.townLimits?.actions>0
}
function sample(index){
  assert.ok(index<upper)
  assert.ok(!existsSync(join(home,'../routing/dev/batch-'+index)),'Already allocated DEV index '+index)
  const b=boards(index,{worker:true}),duels=[]
  for(const [i,ts] of Map.groupBy(b.tasks.filter(t=>t.players===2),t=>t.i)){
    const {row}=b.load(ts[0])
    eq(ts.map(t=>t.seat),[0,1])
    eq([row.split,row.i,row.rival,row.seat,row.config.sides],['dev',i,'v1312',0,2])
    eq(b.load(ts[1]).row,{...row,seat:1})
    duels.push({index,i,terrain:row.terrain,config:row.config,players:2,seats:[0,1]})
  }
  eq(duels.map(m=>m.i),range(12).map(j=>index*36+3*j))
  const maps=duels.filter(eligible)
  eq(maps.length,4)
  return {index,input:b.hash,selection:digest(maps),maps}
}
function generate(state,plan){
  const {terrain,seeds}=state,inputs=[],replaced=[],maps=[],indices=[]
  for(let index=first;indices.length<count;index++){
    const block=sample(index),conflicts=[]
    inputs.push([index,block.input,block.selection])
    for(const t of block.maps){
      const seed=seeds.has(t.config.seed),layout=terrain.has(t.terrain)
      if(seed||layout)conflicts.push({i:t.i,seed,terrain:layout})
      seeds.add(t.config.seed);terrain.add(t.terrain)
    }
    if(conflicts.length){replaced.push({index,conflicts});continue}
    indices.push(index)
    maps.push(...block.maps)
    if(indices.length%16===0)console.log('accepted',indices.length,'through',index)
  }
  return {revision,split:'dev',protocol:digest(plan),indices,inputs,replaced,maps}
}
function receipt(m,plan,{terrain,seeds}){
  const {indices,inputs,replaced,maps}=m
  eq([m.revision,m.split,m.protocol,indices.length,inputs.length,maps.length],
    [revision,'dev',digest(plan),count,count+replaced.length,256])
  const all=range(inputs.length,first),rejected=replaced.map(t=>t.index)
  eq(inputs.map(([i])=>i),all)
  eq(indices,all.filter(i=>!rejected.includes(i)))
  assert.ok(replaced.every(t=>t.conflicts.length))
  validate(maps,'dev')
  for(const [j,index] of indices.entries()){
    const group=maps.slice(4*j,4*j+4)
    const [,input,selection]=inputs[index-first]
    assert.match(input,hash)
    eq(digest(group),selection)
    for(const t of group){
      const c=t.config
      eq([t.index,Math.floor(t.i/36),t.i%3,t.seats,c.race],[index,index,0,[0,1],c.races[0]])
      assert.ok(eligible(t)&&Number.isInteger(c.seed)&&!seeds.has(c.seed)&&!terrain.has(t.terrain))
      assert.match(t.terrain,hash)
    }
  }
  const tally=f=>Object.fromEntries([...Map.groupBy(maps,f)].map(([k,v])=>[k,v.length]))
  return {key:digest(m),protocol:m.protocol,first,last:all.at(-1),batches:indices.length,replaced,
    maps:maps.length,seats:maps.length*2,uniqueSeeds:new Set(maps.map(t=>t.config.seed)).size,
    uniqueTerrain:new Set(maps.map(t=>t.terrain)).size,
    mode:tally(t=>t.config.mode),actions:tally(t=>t.config.townLimits.actions),
    size:tally(t=>t.config.size),fog:tally(t=>t.config.fog),richness:tally(t=>t.config.richness)}
}
function pin(name,value,verify){
  const file=join(root,name+'.json')
  if(!verify&&!existsSync(file)){
    mkdirSync(root,{recursive:true})
    writeFileSync(file,JSON.stringify(value)+'\n',{flag:'wx'})
  }
  eq(get(root,name),value)
}
// Lightweight consumption checks the pinned protocol, input digests,
// exclusions and receipt. --verify also regenerates every sampled batch.
export function queue(){
  const state=exclusion(),plan=protocol(state.excluded),m=get(root,'manifest')
  pin('protocol',plan,true)
  const proof=receipt(m,plan,state)
  pin('verified',proof,true)
  return {maps:m.maps,key:proof.key}
}
export function reserve(verify=false){
  const state=exclusion(),plan=protocol(state.excluded)
  pin('protocol',plan,verify)
  const m=generate({...state,terrain:new Set(state.terrain),seeds:new Set(state.seeds)},plan)
  const proof=receipt(m,plan,state)
  pin('manifest',m,verify)
  pin('verified',proof,verify)
  return proof
}
if(import.meta.main){
  assert.ok(process.argv.length===3&&['--reserve','--verify'].includes(process.argv[2]))
  console.log(JSON.stringify(reserve(process.argv[2]==='--verify')))
}
