// SEARCH allocation only. Opens initial maps, never a controller or result.
import assert from 'node:assert/strict'
import {existsSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {setPriority,constants} from 'node:os'
import {lock} from './train-mistvale-v13-auto.mjs'
import {trainingBoards} from './mistvale-evolution-routing-boards.mjs'
import {inventory,root as panel,verify as verifyPanel} from './mistvale-evolution-inlet-harbor-pair-panel.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {economy} from './mistvale-evolution-inlet-maps.mjs'
import {M,schedule} from './mistvale-v13-auto-search.mjs'
import {open} from './mistvale-v138-ffa.mjs'

export const root=join(home,'..','inlet-selfplay-bank')
const first=13000,count=1000
const eq=assert.deepEqual
const seq=n=>Array.from({length:n},(_,j)=>j)
const river=join(home,'..','river')
const upstream='aa9a6ff86f78ef93c2b89f2e2707e76776bc98ff46c046982ab99da48fd262c0'
const riverKey='a7ae249c68b8d2fbd728b8037ba87a59647a10b8bb20876f2f711f8152d12410'
const claim={schema:1,split:'search',sampler:'routing-training-1',first,count,upstream,riverKey,
  protocol:'One complete balanced batch per index. Reject any occupied index or duplicate seed or terrain.'}
const owner=digest(claim)
let cached

function include(state,seed,terrain){
  assert.ok(Number.isSafeInteger(seed)&&seed>0&&!state.seeds.has(seed),'Repeated map seed')
  assert.match(terrain,/^[a-f0-9]{64}$/)
  assert.ok(!state.terrain.has(terrain),'Repeated terrain')
  state.seeds.add(seed)
  state.terrain.add(terrain)
}

// inventory() covers old routing batches, River through 60, the special
// SEARCH banks and older held-out terrain. Only inspect map manifests.
function excluded(){
  if(!cached){
    const db=inventory(),manifest=get(panel,'manifest'),proof=get(panel,'verified')
    eq([verifyPanel(manifest,db),proof.key],[proof,upstream])
    for(const m of manifest.maps)include(db,m.config.seed,m.terrain)
    const config=get(river,'config')
    eq(digest(config),riverKey)
    cached={terrain:db.terrain,seeds:db.seeds,config,through:60}
  }
  // Cover all later River allocations (including unplayed arena maps)
  // using the sampler and the stage numbers, without consulting games.
  const last=Math.max(63,...readdirSync(river).filter(k=>/^stage-\d+$/.test(k)).map(k=>Number(k.slice(6))))
  while(cached.through<last){
    const stage=cached.through+1
    for(const split of ['search','arena'])for(const {config} of schedule(cached.config,8192+stage,split)){
      const g=open(config)
      try{
        cached.seeds.add(config.seed)
        cached.terrain.add(digest(M.mapOf(g.view()).tiles))
      }finally{g.dispose()}
    }
    cached.through=stage
  }
  return {terrain:new Set(cached.terrain),seeds:new Set(cached.seeds)}
}

function vacant(batch){
  for(const suffix of ['','.json']){
    const path=join(home,'..','routing','search','batch-'+batch+suffix)
    assert.ok(!existsSync(path),'Already allocated in routing SEARCH: '+batch)
  }
}

export function validateBatch(index,maps){
  eq(maps.length,36)
  const used={terrain:new Set(),seeds:new Set()}
  for(const [j,m] of maps.entries()){
    const n=j%3+2,c=m.config
    eq([m.index,m.i,m.players,m.seats,c.sides,c.race,c.races.length,new Set(c.races).size],
      [first+index,36*(first+index)+j,n,seq(n),n,c.races[0],n,n])
    assert.ok(c.seed<0x80000000)
    include(used,c.seed,m.terrain)
  }
  for(const n of [2,3,4]){
    const group=maps.filter(m=>m.players===n).map(m=>m.config)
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

function reservePage(index,verify){
  const batch=first+index
  vacant(batch)
  save(root,'claim',claim,verify)
  const db=excluded()
  // Each page is atomically published as one content-addressed record.
  // Sparse indices and retries are allowed. No overwrite or result-based retry.
  for(const f of readdirSync(root)){
    const m=/^page-(\d+)\.json$/.exec(f)
    if(!m||Number(m[1])===index)continue
    const {key,manifest}=get(root,f.slice(0,-5))
    eq([digest(manifest),manifest.owner,manifest.index],[key,owner,Number(m[1])])
    for(const t of manifest.maps)include(db,t.config.seed,t.terrain)
  }
  const b=trainingBoards(batch,{worker:true}),maps=[]
  eq(b.tasks.length,108)
  for(const [i,tasks] of Map.groupBy(b.tasks,t=>t.i)){
    const {row}=b.load(tasks[0])
    eq([row.split,row.rival,row.i,row.seat],['search','v1312',i,0])
    for(const t of tasks.slice(1))eq(b.load(t).row,{...row,seat:t.seat})
    const {config,terrain}=row
    include(db,config.seed,terrain)
    maps.push({index:batch,i,terrain,config,players:config.sides,seats:tasks.map(t=>t.seat)})
  }
  validateBatch(index,maps)
  const manifest={owner,index,batch,split:'search',input:b.hash,maps}
  const key=digest(manifest)
  vacant(batch)
  save(root,'page-'+index,{key,manifest},verify)
  return {key,maps}
}

export async function reserve(index,verify=false){
  assert.ok(Number.isSafeInteger(index)&&index>=0&&index<count,'Outside self-play SEARCH range')
  assert.equal(typeof verify,'boolean')
  if(verify)return reservePage(index,true)
  const unlock=lock(root)
  try{return reservePage(index,false)}finally{unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  const {key,maps}=await reserve(Number(process.argv[2]),process.argv.includes('--verify'))
  console.log({key,batch:maps[0].index,maps:maps.length,seats:maps.flatMap(t=>t.seats).length})
}
