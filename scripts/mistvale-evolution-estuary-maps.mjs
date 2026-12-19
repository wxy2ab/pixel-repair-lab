// Estuary development reservation. No subsampling by outcome or opponent.
// Load only frozen map metadata. The synchronous reader has no engine imports.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {home as previous,sealed as prior} from './mistvale-evolution-cairn-league-maps.mjs'
import {sealed as second} from './mistvale-evolution-cairn-next.mjs'
import {sealed as original} from './mistvale-evolution-cairn-maps.mjs'

export const home=join(previous,'../estuary-maps')
const parent='5cd56f9a76839994a28c8cf269dc36f7c86de75bdac64f503447ea29fefe0049'
const bankKey='c937bed99edd56d121e2b6d97aa47686ad68f7708a6b1a00ec5dcd1b48d05837'
const range=(n,k=0)=>Array.from({length:n},(_,j)=>k+j)
export const indices=Object.freeze(range(48,14861))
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

// Stage 45 was allocated after the last bank. Build only the initial terrain.
async function river45(base){
  const {schedule,M}=await import('./mistvale-v13-auto-search.mjs')
  const {open}=await import('./mistvale-v138-ffa.mjs')
  const config=read(join(base,'river'),'config')
  const digestConfig=digest(config)
  assert.equal(digestConfig,'a7ae249c68b8d2fbd728b8037ba87a59647a10b8bb20876f2f711f8152d12410')
  const out={stage:45,digestConfig}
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

export function economy(c){
  if(!c.townLimits)return 'open'
  const keys=Object.keys(c.townLimits)
  if(keys.length===6){
    assert.ok(['actions','trade','build','train','craft','project'].every(k=>c.townLimits[k]===1))
    return 'strict'
  }
  assert.equal(keys.length,4)
  assert.ok(keys.includes('actions')&&keys.includes('trade'))
  return 'mixed'
}
const openLeader=m=>m.config.victory==='leaders'&&economy(m.config)==='open'
const tally=rows=>({maps:rows.length,seats:rows.reduce((s,t)=>s+t.players,0)})
const slots={mode:['war','city'],limits:['open','mixed','strict'],victory:['leaders','eliminate'],
  players:[2,3,4],fog:['off','partial','all']}
function counts(maps){
  const result=tally(maps)
  const attrs=maps.map(({config:c,players})=>({mode:c.mode,limits:economy(c),victory:c.victory,players,fog:c.fog}))
  for(const [k,values] of Object.entries(slots)){
    result[k]=Object.fromEntries(values.map(v=>[v,tally(attrs.filter(t=>t[k]===v))]))
  }
  result.capped=tally(attrs.filter(t=>t.limits!=='open'))
  result.byPlayers=Object.fromEntries(slots.players.map(p=>[p,Object.fromEntries(slots.fog.map(fog=>
    [fog,tally(attrs.filter(t=>t.players===p&&t.fog===fog))]))]))
  // Retain even empty cells so a downstream report can check coverage.
  result.cells=[{}]
  for(const [key,values] of Object.entries(slots))
    result.cells=result.cells.flatMap(t=>values.map(v=>({...t,[key]:v})))
  result.cells=result.cells.map(cell=>({...cell,...tally(attrs.filter(t=>Object.keys(cell).every(k=>t[k]===cell[k])))}))
  return result
}
export function distribution(maps){
  const open=maps.filter(openLeader)
  return {all:counts(maps),openLeaders:counts(open)}
}

export function validate(maps,excluded,seeds=new Set()){
  const used=new Set(seeds),tiles=new Set(excluded)
  assert.equal(tiles.size,excluded.length)
  assert.equal(maps.length,1728)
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
  assert.deepEqual(proof,receipt(bank))
  assert.deepEqual([bank.split,bank.parent,bank.indices,bank.count,proof.maps,proof.seats,proof.openMaps,proof.openSeats],
    ['dev',parent,indices,24096,1728,5184,288,864])
  return {key:proof.key,maps:bank.maps}
}
export async function reserve({verify=false}={}){
  const {boards}=await import('./mistvale-evolution-rank-boards.mjs')
  const {environment,version}=await import('./mistvale-evolution-jobs.mjs')
  const old=prior(),manifest=read(previous,'manifest'),excluded=read(previous,'excluded')
  const engine=environment(),sampler=version(['mistvale-evolution-rank-boards.mjs','mistvale-v138-ffa.mjs','mistvale-v13-auto-search.mjs'])
  assert.deepEqual([old.key,digest(manifest),digest(excluded),excluded.length,engine,sampler],
    [parent,parent,manifest.history,23040,manifest.engine,manifest.sampler])
  const cairn=original(),next=second()
  assert.equal(next.key,manifest.parent)
  const historical=new Set(excluded),base=join(previous,'..')
  const used=new Set([...cairn.maps,...next.maps,...old.maps].map(t=>t.index))
  assert.deepEqual([...used],range(60,14801))
  assert.ok(indices.every(i=>!used.has(i)))
  assert.ok([...cairn.maps,...next.maps].every(m=>historical.has(m.terrain)))
  const seeds=new Set([...cairn.maps,...next.maps,...old.maps].map(t=>t.config.seed))
  assert.equal(seeds.size,2160)
  // Delta's inherited terrain reservation includes all training through #132.
  const delta=read(join(base,'delta-control'),'manifest')
  assert.equal(digest(delta),'0a7d53839ec546f66a683fa8231dc3ac971c82ea208e49f08e0a4794d9d152b0')
  const training=read(join(base,'delta-control'),'excluded')
  assert.equal(digest(training),delta.history)
  assert.ok(training.every(t=>historical.has(t)))
  assert.deepEqual(delta.training.map(t=>t.index),range(32,101))
  assert.ok(delta.training.every(t=>t.terrain.length===36&&t.terrain.every(k=>historical.has(k))))
  const bay=read(join(base,'bay-control'),'manifest')
  assert.equal(digest(bay),delta.source)
  assert.deepEqual(bay.training.map(([i])=>i),range(58,43))
  const supplement=await river45(base)
  excluded.push(...old.maps.map(t=>t.terrain),...supplement.search,...supplement.arena)
  excluded.sort()
  assert.equal(excluded.length,24096)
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
    history:digest(excluded),river:digest(supplement),trainingThrough:132,
    distribution:digest(counts),engine,sampler,inputs,maps}
  const proof=receipt(bank)
  assert.equal(proof.key,bankKey)
  assert.deepEqual([proof.openMaps,proof.openSeats],[288,864])
  save('river-45',supplement,verify)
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
