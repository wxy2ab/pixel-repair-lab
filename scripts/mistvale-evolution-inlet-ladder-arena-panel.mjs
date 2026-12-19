// Freeze initial positions only. This module never requests a game decision.
import assert from 'node:assert/strict'
import {existsSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {setPriority,constants} from 'node:os'
import {lock} from './train-mistvale-v13-auto.mjs'
import {boards} from './mistvale-evolution-rank-boards.mjs'
import {inventory,root as previous,verify as verifyPrevious} from './mistvale-evolution-inlet-harbor-pair-panel.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {economy} from './mistvale-evolution-inlet-maps.mjs'
import {environment,version} from './mistvale-evolution-jobs.mjs'
import {validate} from './mistvale-evolution-tideline-base.mjs'
import {M,schedule} from './mistvale-v13-auto-search.mjs'
import {open} from './mistvale-v138-ffa.mjs'

const seq=(n,first=0)=>Array.from({length:n},(_,j)=>j+first)
const eq=assert.deepEqual
const river=join(home,'..','river'),bank=join(home,'..','inlet-selfplay-bank')
export const root=join(home,'..','inlet-ladder-arena-panel')
const indices=seq(10,15101)
const upstream='aa9a6ff86f78ef93c2b89f2e2707e76776bc98ff46c046982ab99da48fd262c0'
const riverKey='a7ae249c68b8d2fbd728b8037ba87a59647a10b8bb20876f2f711f8152d12410'
const revision=version([import.meta.url,'mistvale-evolution-inlet-harbor-pair-panel.mjs',
  'mistvale-evolution-rank-boards.mjs','mistvale-v138-ffa.mjs','mistvale-v13-auto-search.mjs'])
const claim={revision,split:'dev',sampler:'rank-dev-1',indices,engine:environment(),upstream,riverKey,
  protocol:'All consecutive batches, all seats. No replacements. Abort on overlap. No controller choices or outcomes.'}

function occupied(){
  for(const i of indices)for(const suffix of ['','.json'])
    assert.ok(!existsSync(join(home,'..','routing','dev','batch-'+i+suffix)),'Occupied DEV batch '+i)
}
function snapshot(){
  const through=Math.max(63,...readdirSync(river).filter(k=>/^stage-\d+$/.test(k)).map(k=>+k.slice(6)))
  const pages=readdirSync(bank).filter(k=>/^page-\d+\.json$/.test(k)).map(k=>+k.slice(5,-5)).sort((a,b)=>a-b)
  assert.ok(pages.includes(0))
  return {through,pages:pages.map(j=>[j,get(bank,'page-'+j).key])}
}
function addBank(state,pages){
  const owner=digest(get(bank,'claim'))
  for(const [j,key] of pages){
    const p=get(bank,'page-'+j),m=p.manifest
    eq([p.key,digest(m),m.index,m.owner,m.split,m.maps.length],[key,key,j,owner,'search',36])
    validate(m.maps,'search')
    for(const t of m.maps){state.seeds.add(t.config.seed);state.terrain.add(t.terrain)}
  }
}
function addRiver(state,start,end){
  const settings=get(river,'config')
  eq(digest(settings),riverKey)
  for(let j=start;j<=end;j++)for(const split of ['search','arena']){
    for(const {config} of schedule(settings,8192+j,split)){
      const g=open(config)
      try{
        state.seeds.add(config.seed)
        state.terrain.add(digest(M.mapOf(g.view()).tiles))
      }finally{g.dispose()}
    }
  }
}
function archive(s){
  const state=inventory(),m=get(previous,'manifest'),proof=get(previous,'verified')
  eq([verifyPrevious(m,state),proof.key],[proof,upstream])
  for(const t of m.maps){state.seeds.add(t.config.seed);state.terrain.add(t.terrain)}
  addRiver(state,61,s.through)
  addBank(state,s.pages)
  const {seeds,terrain}=state
  const excluded={seeds:seeds.size,terrain:terrain.size,seedHash:digest([...seeds].sort((a,b)=>a-b)),
    terrainHash:digest([...terrain].sort())}
  return {state,excluded}
}
export function separate(maps,{seeds,terrain}){
  for(const t of maps){
    assert.ok(!seeds.has(t.config.seed),'Repeated map seed')
    assert.ok(!terrain.has(t.terrain),'Repeated terrain')
  }
}
// Recheck newly allocated SEARCH maps before issuing a queue and at seal.
// Their presence never changes the original draw or its identifier.
function additions(maps,cut){
  const live=snapshot(),known=new Map(live.pages),original=new Map(cut.pages)
  assert.ok(live.through>=cut.through)
  for(const [j,key] of original)eq(known.get(j),key)
  const state={seeds:new Set(),terrain:new Set()}
  addBank(state,live.pages.filter(([j])=>!original.has(j)))
  addRiver(state,cut.through+1,live.through)
  separate(maps,state)
  return live
}
export function validateDraw(maps){
  validate(maps,'dev')
  eq(maps.length,360)
  for(const [j,t] of maps.entries()){
    const c=t.config,n=j%3+2,index=indices[Math.floor(j/36)]
    eq([t.index,t.i,t.players,t.seats,c.race,c.races.length,new Set(c.races).size],
       [index,index*36+j%36,n,seq(n),c.races[0],n,n])
    assert.match(t.terrain,/^[0-9a-f]{64}$/)
  }
  for(const index of indices)for(const n of [2,3,4]){
    const group=maps.filter(t=>t.index===index&&t.players===n).map(t=>t.config)
    for(const seat of seq(n))eq(group.map(c=>c.races[seat]).sort(),seq(6).flatMap(k=>[k,k]))
    eq(new Set(group.map(c=>[...c.races].sort().join('/'))).size,12)
    for(const [key,values] of Object.entries({mode:['war','city'],victory:['leaders','eliminate'],
      size:[3,4],fog:['off','partial','all'],richness:[1,2,3]}))
      for(const value of values)eq(group.filter(c=>c[key]===value).length,12/values.length)
    for(const kind of ['open','mixed','strict']){
      const rows=group.filter(c=>economy(c)===kind)
      eq([rows.length,rows.filter(c=>c.victory==='leaders').length],[4,2])
      if(kind==='mixed')eq(rows.map(c=>c.townLimits.actions).sort(),[1,2,3,4])
    }
  }
}
function draw(cut,excluded){
  const maps=[],inputs=[]
  for(const index of indices){
    const b=boards(index,{worker:true})
    eq(b.tasks.length,108)
    for(const [i,tasks] of Map.groupBy(b.tasks,t=>t.i)){
      const {row}=b.load(tasks[0])
      eq([row.split,row.rival,row.i,row.seat],['dev','v1312',i,0])
      for(const t of tasks.slice(1))eq(b.load(t).row,{...row,seat:t.seat})
      maps.push({index,i,terrain:row.terrain,config:row.config,players:row.config.sides,seats:tasks.map(t=>t.seat)})
    }
    inputs.push([index,b.hash])
  }
  return {claim:digest(claim),split:'dev',indices,cut,excluded,inputs,replaced:[],maps}
}
function inspect(m){
  eq([m.claim,m.split,m.indices,m.inputs.map(t=>t[0]),m.replaced],[digest(claim),'dev',indices,indices,[]])
  validateDraw(m.maps)
  const byN=[2,3,4].map(n=>({players:n,maps:120,seats:120*n}))
  return {key:digest(m),indices,maps:m.maps.length,seats:m.maps.flatMap(t=>t.seats).length,byN,excluded:m.excluded}
}
export function queue(){
  occupied()
  eq(get(root,'claim'),claim)
  const m=get(root,'manifest'),proof=inspect(m)
  eq(proof,get(root,'verified'))
  const live=additions(m.maps,m.cut)
  return {key:proof.key,maps:m.maps,live}
}
export function reserve(verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const release=verify?()=>{}:lock(root)
  try{
    occupied()
    save(root,'claim',claim,verify)
    const cut=existsSync(join(root,'cut.json'))?get(root,'cut'):snapshot()
    save(root,'cut',cut,verify)
    const {state,excluded}=archive(cut),m=draw(cut,excluded),proof=inspect(m)
    separate(m.maps,state)
    additions(m.maps,cut)
    occupied()
    save(root,'manifest',m,verify)
    save(root,'verified',proof,verify)
    return proof
  }finally{release()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  assert.ok(['--reserve','--verify'].includes(process.argv[2]))
  console.log(reserve(process.argv[2]==='--verify'))
}
