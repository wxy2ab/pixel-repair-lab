// Reserve complete development batches. Do not load a game result or an AI.
// The cheap sealed() path imports no simulator and needs no sampler or old bank.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'

const evo=fileURLToPath(new URL('../training/mistvale/evolution/',import.meta.url))
export const home=join(evo,'cairn-dev')
const parent='0a7d53839ec546f66a683fa8231dc3ac971c82ea208e49f08e0a4794d9d152b0'
const duels='48605de9f7fc96a72b9085da1302cf55dd6767c9e61334b58c64dd2512586039'
const sequence='44a243fca03adbe605cb9240ac127adf93194f7cf9313fe1dc1c2acab06549a6'
const river='a7ae249c68b8d2fbd728b8037ba87a59647a10b8bb20876f2f711f8152d12410'
const supplement='22c26ccbb0783231a3d3830eef179d57db3a344c293666f9feb2ae47bf9ef56a'
const bankKey='2a5ded69dee5bc585a9d50dc6e3be5f59bdc7aeb18c74c48029aa47f64a7b138'
const range=(n,start=0)=>Array.from({length:n},(_,j)=>start+j)
export const indices=Object.freeze(range(24,14801))
const digest=t=>createHash('sha256').update(JSON.stringify(t)).digest('hex')
function read(path,key){
  const data=JSON.parse(readFileSync(path+'.json','utf8'))
  if(key)assert.equal(digest(data),key,'Changed source '+path)
  return data
}
function save(name,data,verify){
  const path=join(home,name)
  if(verify||existsSync(path+'.json'))read(path,digest(data))
  else {
    mkdirSync(home,{recursive:true})
    writeFileSync(path+'.json',JSON.stringify(data)+'\n',{flag:'wx'})
  }
}

// Include even the 34 unused maps per historical two-player batch.
async function priorMaps(){
  const {boards}=await import('./mistvale-evolution-rank-boards.mjs')
  const {schedule,M}=await import('./mistvale-v13-auto-search.mjs')
  const {open}=await import('./mistvale-v138-ffa.mjs')
  const d=read(join(evo,'delta/duels',duels,'plan'),duels)
  assert.equal(d.parent,parent)
  assert.deepEqual(d.inputs.map(([index])=>index),range(60,14655))
  const played=new Map(d.maps.map(t=>[t.i,t]))
  const batches=d.inputs.map(([index,key])=>{
    const b=boards(index)
    assert.equal(b.hash,key)
    const maps=b.tasks.filter(t=>!t.seat).map(t=>{
      const {row}=b.load(t)
      assert.equal(row.split,'dev')
      const {config,terrain,i}=row
      if(played.has(i)){
        const m=played.get(i)
        assert.deepEqual([m.config,m.terrain],[config,terrain])
        played.delete(i)
      }
      return [config.seed,terrain]
    })
    assert.equal(maps.length,36)
    return {index,key,maps}
  })
  assert.equal(played.size,0)
  const config=read(join(evo,'river/config'),river)
  const stages=[43,44].flatMap(stage=>['search','arena'].map(split=>{
    const tasks=schedule(config,8192+stage,split)
    const tiles=tasks.map(({config:c})=>{
      assert.ok(c.seed>0&&c.seed<0x80000000)
      const g=open(c)
      try{return digest(M.mapOf(g.view()).tiles)}finally{g.dispose()}
    })
    assert.equal(tiles.length,split==='search'?128:64)
    return {stage,split,tiles}
  }))
  return {duels,river,batches,stages}
}

async function historyOnly(verify=false){
  const data=await priorMaps()
  assert.equal(digest(data),supplement)
  save('history',data,verify)
  console.log(JSON.stringify({history:digest(data)}))
}

function exclusions(history){
  const delta=read(join(evo,'delta-control/manifest'),parent)
  const bay=read(join(evo,'bay-control/manifest'),delta.source)
  const harbor=bay.source.flatMap(([name,key])=>read(join(evo,name,'manifest'),key).maps)
  const extra=read(join(evo,'sequence-river',sequence,'plan'),sequence)
  const prior=read(join(evo,'delta-control/excluded'),delta.history)
  assert.equal(prior.length,18660)
  const seen=new Set(prior),seeds=new Set()
  for(const m of [...harbor,...bay.maps]){
    assert.ok(seen.has(m.terrain))
    seeds.add(m.config.seed)
  }
  for(const m of [...delta.maps,...extra.maps]){
    seen.add(m.terrain)
    seeds.add(m.config.seed)
  }
  assert.deepEqual([history.duels,history.river],[duels,river])
  assert.deepEqual(history.batches.map(t=>t.index),range(60,14655))
  for(const {maps} of history.batches){
    assert.equal(maps.length,36)
    for(const [seed,terrain] of maps){
      seeds.add(seed)
      seen.add(terrain)
    }
  }
  for(const {tiles} of history.stages)for(const t of tiles)seen.add(t)
  return {excluded:[...seen].sort(),seeds,engine:delta.engine}
}

export function validate(maps,excluded,seeds=new Set()){
  const seen=new Set(excluded),used=new Set(seeds)
  assert.equal(seen.size,excluded.length)
  assert.equal(maps.length,indices.length*36)
  for(const [j,{index,i,config,terrain,players,seats}] of maps.entries()){
    assert.deepEqual([index,i,players],[indices[Math.floor(j/36)],36*index+j%36,2+j%3])
    assert.equal(config.sides,players)
    assert.equal(config.races.length,players)
    assert.equal(config.race,config.races[0])
    assert.equal(new Set(config.races).size,players)
    assert.deepEqual(seats,range(players))
    assert.ok(Number.isInteger(config.seed)&&config.seed>=0x80000000&&config.seed<0xc0000000)
    assert.ok(!used.has(config.seed),'Repeated map seed')
    assert.match(terrain,/^[a-f0-9]{64}$/)
    assert.ok(!seen.has(terrain),'Repeated terrain')
    used.add(config.seed)
    seen.add(terrain)
  }
  for(const index of indices)for(const players of [2,3,4]){
    const group=maps.filter(m=>m.index===index&&m.players===players).map(m=>m.config)
    assert.equal(group.length,12)
    for(const seat of range(players))assert.deepEqual(group.map(c=>c.races[seat]).sort(),range(6).flatMap(n=>[n,n]))
    const leaders=group.filter(c=>c.victory==='leaders')
    for(const [key,values] of Object.entries({mode:['war','city'],size:[3,4],victory:['leaders','eliminate'],
      fog:['off','partial','all'],richness:[1,2,3]})){
      for(const x of values)assert.equal(group.filter(c=>c[key]===x).length,12/values.length)
    }
    for(const fog of ['off','partial','all'])assert.equal(leaders.filter(c=>c.fog===fog).length,2)
    assert.equal(leaders.filter(c=>!c.townLimits?.actions).length,2)
    assert.equal(group.filter(c=>!c.townLimits?.actions).length,4)
  }
}

async function generate(){
  const {boards}=await import('./mistvale-evolution-rank-boards.mjs')
  const {environment,version}=await import('./mistvale-evolution-jobs.mjs')
  const inputs=[],maps=[]
  for(const index of indices){
    assert.ok(!existsSync(join(evo,'routing/dev/batch-'+index)),'Previously assigned development batch')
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
  const sampler=version(['mistvale-evolution-rank-boards.mjs','mistvale-v138-ffa.mjs','mistvale-v13-auto-search.mjs'])
  return {engine:environment(),sampler,inputs,maps}
}

function receipt(manifest){
  const {maps}=manifest
  return {key:digest(manifest),maps:maps.length,seats:maps.reduce((s,m)=>s+m.players,0),
    terrain:digest(maps.map(m=>m.terrain)),seeds:digest(maps.map(m=>m.config.seed))}
}

export function sealed(){
  const proof=read(join(home,'verified'))
  assert.equal(proof.key,bankKey)
  const manifest=read(join(home,'manifest'),proof.key)
  assert.equal(manifest.split,'dev')
  assert.deepEqual(manifest.indices,indices)
  assert.deepEqual(proof,receipt(manifest))
  assert.deepEqual([proof.maps,proof.seats],[864,2592])
  return {key:proof.key,maps:manifest.maps}
}

export async function reserve({verify=false}={}){
  const bank=await generate()
  if(verify||!existsSync(join(home,'history.json')))await historyOnly(verify)
  const history=read(join(home,'history'),supplement)
  const {excluded,seeds,engine}=exclusions(history)
  assert.equal(bank.engine,engine)
  validate(bank.maps,excluded,seeds)
  const manifest={schema:1,split:'dev',parent,duels,river,sequence,indices,
    supplement:digest(history),count:excluded.length,history:digest(excluded),...bank}
  const proof=receipt(manifest)
  assert.equal(proof.key,bankKey)
  save('excluded',excluded,verify)
  save('manifest',manifest,verify)
  save('verified',proof,verify)
  assert.deepEqual(sealed(),{key:proof.key,maps:bank.maps})
  console.log(JSON.stringify({...proof,excluded:excluded.length,verified:verify}))
}
if(import.meta.main){
  assert.ok(process.argv.length===3&&['--reserve','--verify'].includes(process.argv[2]))
  await reserve({verify:process.argv[2]==='--verify'})
}
