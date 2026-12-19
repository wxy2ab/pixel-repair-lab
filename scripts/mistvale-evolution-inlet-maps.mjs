// Inlet preallocation. The synchronous reader imports no game engine.
// Verification reconstructs initial terrain only, without running any player.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {home as previous,sealed as prior,economy,distribution} from './mistvale-evolution-tideline-maps.mjs'
import {sealed as estuary} from './mistvale-evolution-estuary-maps.mjs'
import {sealed as league} from './mistvale-evolution-cairn-league-maps.mjs'
import {sealed as second} from './mistvale-evolution-cairn-next.mjs'
import {sealed as original} from './mistvale-evolution-cairn-maps.mjs'
export {economy,distribution}

export const home=join(previous,'../inlet-maps')
const parent='f28d3222beb33a1dc87f2dfae7373e132bb4044108cc7bd4e2bdbf6e664ca082'
const bankKey='4ac2f9cbd5a0db474d96cf5010e94f81527889b962765626feed7cf18f34d8c4'
const range=(n,k=0)=>Array.from({length:n},(_,j)=>k+j)
export const indices=Object.freeze(range(24,14933))
const digest=t=>createHash('sha256').update(JSON.stringify(t)).digest('hex')
const read=(d,f)=>JSON.parse(readFileSync(join(d,f+'.json'),'utf8'))
function save(name,value,verify){
  const file=join(home,name+'.json')
  if(verify||existsSync(file))assert.equal(digest(read(home,name)),digest(value))
  else{
    mkdirSync(home,{recursive:true})
    writeFileSync(file,JSON.stringify(value)+'\n',{flag:'wx'})
  }
}

// Reserve four future River stages even when the live trainer is still on 46.
async function riverBatch(base,stage){
  const {schedule,M}=await import('./mistvale-v13-auto-search.mjs')
  const {open}=await import('./mistvale-v138-ffa.mjs')
  const config=read(join(base,'river'),'config')
  const digestConfig=digest(config)
  assert.equal(digestConfig,'a7ae249c68b8d2fbd728b8037ba87a59647a10b8bb20876f2f711f8152d12410')
  const out={stage,digestConfig}
  for(const split of ['search','arena']){
    const jobs=schedule(config,8192+out.stage,split)
    assert.equal(jobs.length,split==='search'?128:64)
    out[split]=jobs.map(({config:c})=>{
      assert.ok(c.seed>0&&c.seed<0x80000000)
      const g=open(c)
      try{return digest(M.mapOf(g.view()).tiles)}finally{g.dispose()}
    })
  }
  return out
}

export function validate(maps,excluded,seeds=new Set()){
  const used=new Set(seeds),tiles=new Set(excluded)
  assert.equal(tiles.size,excluded.length)
  assert.equal(maps.length,864)
  for(const [j,{index,i,config,terrain,players,seats}] of maps.entries()){
    assert.deepEqual([index,i,players],[indices[Math.floor(j/36)],36*index+j%36,2+j%3])
    assert.equal(config.sides,players)
    assert.equal(config.races.length,players)
    assert.equal(config.race,config.races[0])
    assert.equal(new Set(config.races).size,players)
    assert.deepEqual(seats,range(players))
    assert.ok(Number.isInteger(config.seed)&&config.seed>=0x80000000&&config.seed<0xc0000000)
    assert.ok(!used.has(config.seed),'Repeated seed')
    assert.match(terrain,/^[a-f0-9]{64}$/)
    assert.ok(!tiles.has(terrain),'Repeated terrain')
    used.add(config.seed)
    tiles.add(terrain)
  }
  for(const index of indices)for(const players of [2,3,4]){
    const group=maps.filter(m=>m.index===index&&m.players===players).map(m=>m.config)
    assert.equal(group.length,12)
    for(const seat of range(players))assert.deepEqual(group.map(c=>c.races[seat]).sort(),range(6).flatMap(n=>[n,n]))
    for(const [key,values] of Object.entries({mode:['war','city'],size:[3,4],victory:['leaders','eliminate'],
      fog:['off','partial','all'],richness:[1,2,3]}))
      for(const v of values)assert.equal(group.filter(c=>c[key]===v).length,12/values.length)
    const leaders=group.filter(c=>c.victory==='leaders')
    for(const fog of ['off','partial','all'])assert.equal(leaders.filter(c=>c.fog===fog).length,2)
    assert.equal(leaders.filter(c=>!c.townLimits?.actions).length,2)
    for(const kind of ['open','mixed','strict']){
      const subset=group.filter(c=>economy(c)===kind)
      assert.equal(subset.length,4)
      assert.equal(subset.filter(c=>c.victory==='leaders').length,2)
    }
    assert.deepEqual(group.filter(c=>economy(c)==='mixed').map(c=>c.townLimits.actions).sort(),[1,2,3,4])
  }
}
function receipt(manifest){
  const {maps}=manifest
  const open=maps.filter(m=>m.config.victory==='leaders'&&!m.config.townLimits?.actions)
  return {key:digest(manifest),openMaps:open.length,openSeats:open.reduce((s,m)=>s+m.players,0),maps:maps.length,seats:maps.reduce((s,m)=>s+m.players,0),
    terrain:digest(maps.map(m=>m.terrain)),seeds:digest(maps.map(m=>m.config.seed))}
}
export function sealed(){
  const proof=read(home,'verified'),bank=read(home,'manifest')
  assert.equal(proof.key,bankKey)
  assert.equal(bank.rival,'v1312')
  assert.equal(bank.trainingThrough,180)
  assert.equal(bank.riverThrough,50)
  assert.deepEqual(proof,receipt(bank))
  assert.deepEqual([bank.split,bank.parent,bank.indices,bank.count,proof.maps,proof.seats,proof.openMaps,proof.openSeats],
    ['dev',parent,indices,29376,864,2592,144,432])
  return {key:proof.key,maps:bank.maps}
}
export async function reserve({verify=false}={}){
  const {boards}=await import('./mistvale-evolution-rank-boards.mjs')
  const {environment,version}=await import('./mistvale-evolution-jobs.mjs')
  const old=prior(),manifest=read(previous,'manifest'),excluded=read(previous,'excluded')
  const engine=environment(),sampler=version(['mistvale-evolution-rank-boards.mjs','mistvale-v138-ffa.mjs','mistvale-v13-auto-search.mjs'])
  assert.deepEqual([old.key,digest(manifest),digest(excluded),excluded.length,engine,sampler,manifest.trainingThrough],
    [parent,parent,manifest.history,27744,manifest.engine,manifest.sampler,180])
  const earlier=[...original().maps,...second().maps,...league().maps,...estuary().maps]
  const priorMaps=[...earlier,...old.maps],history=new Set(excluded)
  assert.ok(earlier.every(m=>history.has(m.terrain)))
  const used=new Set(priorMaps.map(t=>t.index))
  assert.deepEqual([...used],range(132,14801))
  assert.ok(indices.every(i=>!used.has(i)))
  const seeds=new Set(priorMaps.map(t=>t.config.seed))
  assert.equal(seeds.size,4752)
  const training=read(previous,'routing-133-180'),last=read(previous,'river-46')
  assert.equal(digest(training),manifest.training)
  assert.deepEqual(training.map(t=>t.index),range(48,133))
  assert.ok(training.every(t=>t.terrain.length===36&&t.terrain.every(h=>history.has(h))))
  assert.equal(digest(last),manifest.river)
  assert.equal(last.stage,46)
  assert.ok([...last.search,...last.arena].every(t=>history.has(t)))
  const supplement=[]
  for(const stage of range(4,47))supplement.push(await riverBatch(join(previous,'..'),stage))
  excluded.push(...old.maps.map(t=>t.terrain),...supplement.flatMap(t=>[...t.search,...t.arena]))
  excluded.sort()
  assert.equal(excluded.length,29376)
  const maps=[],inputs=[]
  for(const index of indices){
    assert.ok(!existsSync(join(previous,'../routing/dev/batch-'+index)),'Allocated development index')
    const b=boards(index)
    inputs.push([index,b.hash])
    for(const [i,slots] of Map.groupBy(b.tasks,t=>t.i)){
      const {row}=b.load(slots[0])
      assert.equal(row.split,'dev')
      for(const t of slots)assert.deepEqual(b.load(t).row,{...row,seat:t.seat})
      const {config,terrain}=row
      maps.push({index,i,config,terrain,players:config.sides,seats:slots.map(t=>t.seat)})
    }
  }
  validate(maps,excluded,seeds)
  const counts=distribution(maps)
  const bank={schema:1,split:'dev',rival:'v1312',parent,indices,count:excluded.length,
    history:digest(excluded),river:digest(supplement),riverThrough:50,training:manifest.training,trainingThrough:180,
    distribution:digest(counts),engine,sampler,inputs,maps}
  const proof=receipt(bank)
  assert.equal(proof.key,bankKey)
  assert.deepEqual([proof.openMaps,proof.openSeats],[144,432])
  save('river-47-50',supplement,verify)
  save('distribution',counts,verify)
  save('excluded',excluded,verify)
  save('manifest',bank,verify)
  save('verified',proof,verify)
  assert.deepEqual(sealed(),{key:proof.key,maps})
  console.log(JSON.stringify({...proof,excluded:excluded.length,verify}))
}
if(import.meta.main){
  assert.ok(process.argv.length===3&&['--reserve','--verify'].includes(process.argv[2]))
  await reserve({verify:process.argv[2]==='--verify'})
}
