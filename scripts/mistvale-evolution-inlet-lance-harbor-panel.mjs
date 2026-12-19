// Independent Lance Harbor draw. No controller, decision or match receipt is read.
import assert from 'node:assert/strict'
import {existsSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {setPriority,constants} from 'node:os'
import {lock} from './train-mistvale-v13-auto.mjs'
import {boards} from './mistvale-evolution-rank-boards.mjs'
import {inventory,root as previous,verify as verifyPrevious} from './mistvale-evolution-inlet-harbor-pair-panel.mjs'
import {root as ladder,validateDraw as validateLadder,separate} from './mistvale-evolution-inlet-ladder-arena-panel.mjs'
import {root as bank,validateBatch} from './mistvale-evolution-inlet-selfplay-bank.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {economy} from './mistvale-evolution-inlet-maps.mjs'
import {environment,version} from './mistvale-evolution-jobs.mjs'
import {validate} from './mistvale-evolution-tideline-base.mjs'
import {M,schedule} from './mistvale-v13-auto-search.mjs'
import {open} from './mistvale-v138-ffa.mjs'

const seq=(n,first=0)=>Array.from({length:n},(_,j)=>j+first)
const eq=assert.deepEqual
const river=join(home,'..','river')
export const root=join(home,'..','inlet-lance-harbor-panel')
export const indices=Object.freeze(seq(10,15111))
const parent='d67041e277465b6e4fa3e616529291425809b6ce13890f6498a384672c424ad3'
const upstream='aa9a6ff86f78ef93c2b89f2e2707e76776bc98ff46c046982ab99da48fd262c0'
const riverKey='a7ae249c68b8d2fbd728b8037ba87a59647a10b8bb20876f2f711f8152d12410'
const revision=version([import.meta.url,'mistvale-evolution-inlet-ladder-arena-panel.mjs',
  'mistvale-evolution-inlet-selfplay-bank.mjs','mistvale-evolution-inlet-harbor-pair-panel.mjs',
  'mistvale-evolution-rank-boards.mjs','mistvale-v138-ffa.mjs','mistvale-v13-auto-search.mjs'])
const claim={revision,split:'dev',sampler:'rank-dev-1',indices,engine:environment(),parent,upstream,riverKey,
  protocol:'All consecutive batches, all seats. No replacements. Abort on overlap. No controller choices or outcomes.'}

export function occupied(exists=existsSync){
  for(const i of indices)for(const suffix of ['','.json'])
    assert.ok(!exists(join(home,'..','routing','dev','batch-'+i+suffix)),'Occupied DEV batch '+i)
}
function snapshot(){
  const through=Math.max(63,...readdirSync(river).filter(k=>/^stage-\d+$/.test(k)).map(k=>+k.slice(6)))
  const pages=readdirSync(bank).filter(k=>/^page-\d+\.json$/.test(k)).map(k=>+k.slice(5,-5)).sort((a,b)=>a-b)
  assert.ok(pages.includes(0))
  return {through,pages:pages.map(j=>[j,get(bank,'page-'+j).key])}
}
function addBank(state,pages){
  const p=get(bank,'claim'),owner=digest(p)
  eq([p.split,p.first,p.upstream,p.riverKey],['search',13000,upstream,riverKey])
  for(const [j,key] of pages){
    const p=get(bank,'page-'+j),m=p.manifest
    eq([p.key,digest(m),m.index,m.owner,m.split,m.maps.length],[key,key,j,owner,'search',36])
    validate(m.maps,'search')
    validateBatch(j,m.maps)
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
function fingerprint({seeds,terrain}){
  return {seeds:seeds.size,terrain:terrain.size,seedHash:digest([...seeds].sort((a,b)=>a-b)),
    terrainHash:digest([...terrain].sort())}
}
function checkLadder(){
  const m=get(ladder,'manifest')
  eq([digest(m),get(ladder,'verified').key,m.indices,m.replaced],[parent,parent,seq(10,15101),[]])
  validateLadder(m.maps)
  return m
}
function include(state,maps){
  separate(maps,state)
  for(const t of maps){state.seeds.add(t.config.seed);state.terrain.add(t.terrain)}
}
export function newer(cut,live){
  assert.ok(Number.isSafeInteger(cut.through)&&live.through>=cut.through)
  const known=new Map(live.pages),original=new Map(cut.pages)
  eq([known.size,original.size],[live.pages.length,cut.pages.length])
  for(const [j,key] of original)eq(known.get(j),key)
  return live.pages.filter(([j])=>!original.has(j))
}
function archive(s){
  const state=inventory(),m=get(previous,'manifest'),proof=get(previous,'verified')
  eq([verifyPrevious(m,state),proof.key],[proof,upstream])
  include(state,m.maps)
  const prior=checkLadder()
  addRiver(state,61,prior.cut.through)
  addBank(state,prior.cut.pages)
  eq(fingerprint(state),prior.excluded)
  include(state,prior.maps)
  addBank(state,newer(prior.cut,s))
  addRiver(state,prior.cut.through+1,s.through)
  return {state,excluded:fingerprint(state)}
}
// Recheck newly allocated SEARCH maps before issuing a queue and at seal.
// Their presence never changes the original draw or its identifier.
function additions(maps,cut){
  const live=snapshot()
  const state={seeds:new Set(),terrain:new Set()}
  addBank(state,newer(cut,live))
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
    assert.ok(Number.isSafeInteger(c.seed)&&c.races.every(k=>Number.isInteger(k)&&k>=0&&k<6))
    assert.match(t.terrain,/^[0-9a-f]{64}$/)
  }
  const balanced=(rows,fields,count)=>{
    const groups=Map.groupBy(rows,c=>fields.map(k=>k==='economy'?economy(c):c[k]).join('/'))
    for(const group of groups.values())eq(group.length,count)
  }
  for(const index of indices){
    const batch=maps.filter(t=>t.index===index).map(t=>t.config)
    for(const keys of [['economy','fog'],['economy','richness'],['richness','fog']])balanced(batch,keys,4)
  }
  for(const index of indices)for(const n of [2,3,4]){
    const group=maps.filter(t=>t.index===index&&t.players===n).map(t=>t.config)
    for(const seat of seq(n))eq(group.map(c=>c.races[seat]).sort(),seq(6).flatMap(k=>[k,k]))
    eq(new Set(group.map(c=>[...c.races].sort().join('/'))).size,12)
    for(const [key,values] of Object.entries({mode:['war','city'],victory:['leaders','eliminate'],
      size:[3,4],fog:['off','partial','all'],richness:[1,2,3]}))
      for(const value of values)eq(group.filter(c=>c[key]===value).length,12/values.length)
    for(const keys of [['mode','size'],['mode','victory'],['size','victory']])balanced(group,keys,3)
    for(const a of ['mode','size','victory'])for(const b of ['economy','fog','richness'])balanced(group,[a,b],2)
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
  for(const [,key] of m.inputs)assert.match(key,/^[0-9a-f]{64}$/)
  validateDraw(m.maps)
  const byN=[2,3,4].map(n=>({players:n,maps:120,seats:120*n}))
  return {key:digest(m),indices,maps:m.maps.length,seats:m.maps.flatMap(t=>t.seats).length,byN,excluded:m.excluded}
}
export function queue(){
  occupied()
  eq(get(root,'claim'),claim)
  const m=get(root,'manifest'),proof=inspect(m)
  eq(m.cut,get(root,'cut'))
  const prior=checkLadder()
  separate(m.maps,{seeds:new Set(prior.maps.map(t=>t.config.seed)),terrain:new Set(prior.maps.map(t=>t.terrain))})
  eq(proof,get(root,'verified'))
  const live=additions(m.maps,m.cut)
  return {key:proof.key,maps:m.maps,live}
}
export function reserve(verify=false){
  assert.equal(typeof verify,'boolean')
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
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  assert.ok(['--reserve','--verify'].includes(process.argv[2]))
  console.log(reserve(process.argv[2]==='--verify'))
}
