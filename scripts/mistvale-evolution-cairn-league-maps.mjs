// V13.12 league development maps. Freeze all 24 batches before any play.
// Load only frozen map metadata. The synchronous reader has no engine imports.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {home as previous,sealed as prior} from './mistvale-evolution-cairn-next.mjs'
import {sealed as original} from './mistvale-evolution-cairn-maps.mjs'

export const home=join(previous,'../cairn-league-maps')
const parent='d96ee241e04b506540e87dfbaa855dfa7650fe6946b54650196cdf5953561540'
const bankKey='5cd56f9a76839994a28c8cf269dc36f7c86de75bdac64f503447ea29fefe0049'
const range=(n,k=0)=>Array.from({length:n},(_,j)=>k+j)
export const indices=Object.freeze(range(24,14837))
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
    assert.equal(group.filter(c=>!c.townLimits?.actions).length,4)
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
    ['dev',parent,indices,23040,864,2592,144,432])
  return {key:proof.key,maps:bank.maps}
}
export async function reserve({verify=false}={}){
  const {boards}=await import('./mistvale-evolution-rank-boards.mjs')
  const {environment,version}=await import('./mistvale-evolution-jobs.mjs')
  const old=prior(),manifest=read(previous,'manifest'),excluded=read(previous,'excluded')
  const engine=environment(),sampler=version(['mistvale-evolution-rank-boards.mjs','mistvale-v138-ffa.mjs','mistvale-v13-auto-search.mjs'])
  assert.deepEqual([old.key,digest(manifest),digest(excluded),excluded.length,engine,sampler],
    [parent,parent,manifest.history,22608,manifest.engine,manifest.sampler])
  const priorMaps=original()
  assert.equal(priorMaps.key,manifest.parent)
  const historical=new Set(excluded)
  assert.ok(priorMaps.maps.every(m=>historical.has(m.terrain)))
  const seeds=new Set([...priorMaps.maps,...old.maps].map(t=>t.config.seed))
  assert.equal(seeds.size,1296)
  excluded.push(...old.maps.map(t=>t.terrain))
  excluded.sort()
  assert.equal(excluded.length,23040)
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
  const bank={schema:1,split:'dev',rival:'v1312',parent,indices,count:excluded.length,history:digest(excluded),engine,sampler,inputs,maps}
  const proof=receipt(bank)
  assert.equal(proof.key,bankKey)
  assert.deepEqual([proof.openMaps,proof.openSeats],[144,432])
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
