// Map-only DEV allocation. No policy import for inference, model selection,
// trajectory, or match outcome participates in the draw or its audit.
import assert from 'node:assert/strict'
import {existsSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {constants,setPriority} from 'node:os'
import {lock} from './train-mistvale-v13-auto.mjs'
import {boards} from './mistvale-evolution-rank-boards.mjs'
import {inventory,root as pair,verify as verifyPair} from './mistvale-evolution-inlet-harbor-pair-panel.mjs'
import {root as ladder,validateDraw as validateLadder,separate} from './mistvale-evolution-inlet-ladder-arena-panel.mjs'
import {root as harbor,validateDraw as validateHarbor,newer} from './mistvale-evolution-inlet-lance-harbor-panel.mjs'
import {root as bank,validateBatch} from './mistvale-evolution-inlet-selfplay-bank.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {validate} from './mistvale-evolution-tideline-base.mjs'
import {economy} from './mistvale-evolution-inlet-maps.mjs'
import {environment,version} from './mistvale-evolution-jobs.mjs'
import {M,schedule} from './mistvale-v13-auto-search.mjs'
import {open} from './mistvale-v138-ffa.mjs'

const eq=assert.deepEqual
const seq=(n,first=0)=>Array.from({length:n},(_,i)=>i+first)
const base=join(home,'..'),river=join(base,'river')
export const root=join(base,'rl','options-panel')
export const indices=Object.freeze(seq(10,15121))
const parent='6f74ac38948da811d510cc9f49bb05cebd516039aaab23977615fc80a62bad4f'
const prior='d67041e277465b6e4fa3e616529291425809b6ce13890f6498a384672c424ad3'
const upstream='aa9a6ff86f78ef93c2b89f2e2707e76776bc98ff46c046982ab99da48fd262c0'
const riverKey='a7ae249c68b8d2fbd728b8037ba87a59647a10b8bb20876f2f711f8152d12410'
const revision=version([import.meta.url,'mistvale-evolution-inlet-lance-harbor-panel.mjs',
  'mistvale-evolution-inlet-ladder-arena-panel.mjs','mistvale-evolution-inlet-harbor-pair-panel.mjs',
  'mistvale-evolution-inlet-selfplay-bank.mjs','mistvale-evolution-rank-boards.mjs',
  'mistvale-v138-ffa.mjs','mistvale-v13-auto-search.mjs'])
const claim={revision,split:'dev',sampler:'rank-dev-1',engine:environment(),indices,parent,prior,upstream,riverKey,
  protocol:'Frozen Options vs Shoal. Ten consecutive DEV batches, all seats, no retries or replacements. Map allocation only.'}

export function occupied(exists=existsSync){
  for(const index of indices)for(const suffix of ['','.json'])
    assert.ok(!exists(join(base,'routing','dev','batch-'+index+suffix)),'Occupied DEV batch '+index)
}
function snapshot(){
  const through=Math.max(0,...readdirSync(river).filter(k=>/^stage-\d+$/.test(k)).map(k=>Number(k.slice(6))))
  const pages=readdirSync(bank).filter(k=>/^page-\d+\.json$/.test(k)).map(k=>Number(k.slice(5,-5))).sort((a,b)=>a-b)
  return {through,pages:pages.map(j=>[j,get(bank,'page-'+j).key])}
}
function append(state,maps){
  for(const t of maps){
    state.seeds.add(t.config.seed)
    state.terrain.add(t.terrain)
  }
}
// Expand the original River map schedule, including all unplayed allocations.
// Only config and stage numbers are consulted. No arena result is opened.
function additions(state,from,to){
  const settings=get(river,'config'),p=get(bank,'claim')
  eq([digest(settings),p.split,p.first,p.upstream,p.riverKey],[riverKey,'search',13000,upstream,riverKey])
  const owner=digest(p)
  for(const [j,key] of newer(from,to)){
    const entry=get(bank,'page-'+j),m=entry.manifest
    eq([entry.key,digest(m),m.index,m.owner,m.split],[key,key,j,owner,'search'])
    validate(m.maps,'search')
    validateBatch(j,m.maps)
    append(state,m.maps)
  }
  for(let j=from.through+1;j<=to.through;j++)for(const split of ['search','arena']){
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
function predecessor(dir,key,validateDraw){
  const m=get(dir,'manifest')
  eq([digest(m),get(dir,'verified').key,m.split,m.replaced,m.cut],[key,key,'dev',[],get(dir,'cut')])
  validateDraw(m.maps)
  return m
}
function archive(cut){
  const state=inventory(),m=get(pair,'manifest'),proof=get(pair,'verified')
  eq([verifyPair(m,state),proof.key],[proof,upstream])
  append(state,m.maps)
  let from={through:60,pages:[]}
  for(const old of [predecessor(ladder,prior,validateLadder),predecessor(harbor,parent,validateHarbor)]){
    additions(state,from,old.cut)
    eq(fingerprint(state),old.excluded)
    separate(old.maps,state)
    append(state,old.maps)
    from=old.cut
  }
  additions(state,from,cut)
  return state
}

export function validateDraw(maps){
  validate(maps,'dev')
  eq(maps.length,360)
  for(const [j,m] of maps.entries()){
    const c=m.config,n=j%3+2,index=indices[Math.floor(j/36)]
    eq([m.index,m.i,m.players,m.seats,c.race,c.races.length,new Set(c.races).size],
      [index,index*36+j%36,n,seq(n),c.races[0],n,n])
    assert.match(m.terrain,/^[a-f0-9]{64}$/)
    assert.ok(Number.isSafeInteger(c.seed)&&c.races.every(r=>Number.isInteger(r)&&r>=0&&r<6))
  }
  function balance(group,keys,count){
    const bins=Map.groupBy(group,c=>keys.map(k=>k==='economy'?economy(c):c[k]).join('/'))
    for(const rows of bins.values())eq(rows.length,count)
  }
  for(const index of indices){
    const batch=maps.filter(m=>m.index===index).map(m=>m.config)
    for(const pair of [['economy','fog'],['economy','richness'],['richness','fog']])balance(batch,pair,4)
    for(const n of [2,3,4]){
      const group=batch.filter(c=>c.sides===n)
      for(const seat of seq(n))eq(group.map(c=>c.races[seat]).sort(),seq(6).flatMap(k=>[k,k]))
      eq(new Set(group.map(c=>[...c.races].sort().join('/'))).size,12)
      for(const [key,domain] of Object.entries({mode:['war','city'],victory:['leaders','eliminate'],
        size:[3,4],fog:['off','partial','all'],richness:[1,2,3]}))
        for(const v of domain)eq(group.filter(c=>c[key]===v).length,12/domain.length)
      for(const pair of [['mode','size'],['mode','victory'],['size','victory']])balance(group,pair,3)
      for(const a of ['mode','size','victory'])for(const b of ['economy','fog','richness'])balance(group,[a,b],2)
      for(const kind of ['open','mixed','strict']){
        const rows=group.filter(c=>economy(c)===kind)
        eq([rows.length,rows.filter(c=>c.victory==='leaders').length],[4,2])
        if(kind==='mixed')eq(rows.map(c=>c.townLimits.actions).sort(),[1,2,3,4])
      }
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
      for(const task of tasks.slice(1))eq(b.load(task).row,{...row,seat:task.seat})
      maps.push({index,i,terrain:row.terrain,config:row.config,players:row.config.sides,seats:tasks.map(t=>t.seat)})
    }
    inputs.push([index,b.hash])
  }
  return {claim:digest(claim),split:'dev',indices,cut,excluded,inputs,replaced:[],maps}
}
function inspect(m){
  eq([m.claim,m.split,m.indices,m.inputs.map(x=>x[0]),m.replaced],[digest(claim),'dev',indices,indices,[]])
  for(const [,key] of m.inputs)assert.match(key,/^[a-f0-9]{64}$/)
  validateDraw(m.maps)
  return {key:digest(m),indices,maps:m.maps.length,seats:m.maps.flatMap(t=>t.seats).length,
    byN:[2,3,4].map(players=>({players,maps:120,seats:120*players})),excluded:m.excluded}
}
function recheck(m){
  const live=snapshot(),state={seeds:new Set(),terrain:new Set()}
  additions(state,m.cut,live)
  separate(m.maps,state)
  occupied()
  return live
}
export function queue(){
  occupied()
  eq(get(root,'claim'),claim)
  const m=get(root,'manifest'),proof=inspect(m)
  eq([m.cut,proof],[get(root,'cut'),get(root,'verified')])
  const old=predecessor(harbor,parent,validateHarbor)
  newer(old.cut,m.cut)
  separate(m.maps,{seeds:new Set(old.maps.map(t=>t.config.seed)),terrain:new Set(old.maps.map(t=>t.terrain))})
  return {key:proof.key,maps:m.maps,live:recheck(m)}
}
export function reserve(verify=false){
  assert.equal(typeof verify,'boolean')
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const unlock=verify?()=>{}:lock(root)
  try{
    occupied()
    save(root,'claim',claim,verify)
    const cut=existsSync(join(root,'cut.json'))?get(root,'cut'):snapshot()
    save(root,'cut',cut,verify)
    const state=archive(cut)
    const m=draw(cut,fingerprint(state)),proof=inspect(m)
    separate(m.maps,state)
    recheck(m)
    save(root,'manifest',m,verify)
    save(root,'verified',proof,verify)
    return proof
  }finally{unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  assert.ok(['--reserve','--verify'].includes(process.argv[2]))
  console.log(JSON.stringify(reserve(process.argv[2]==='--verify')))
}
