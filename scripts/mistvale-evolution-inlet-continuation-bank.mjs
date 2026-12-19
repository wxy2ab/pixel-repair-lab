// Uniform SEARCH extension. Read only map manifests, exclusion sets and
// sampler inputs. No controller is started and no game results are needed.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {home as trainingDir} from './mistvale-evolution-inlet-training.mjs'
import {economy,distribution} from './mistvale-evolution-inlet-maps.mjs'

const base=join(trainingDir,'..')
export const home=join(base,'inlet-continuation-bank')
const parent='8884451f4a48bf892939aa177f5bd0fee0d4cdf5bb1d6a21c3f42ac6a11d6ae9'
const trainingKey='1033ece8b8b4ce777b9b4e234f23221523e3e25439a6a60f9d6b316d5f615c82'
const riverKey='a7ae249c68b8d2fbd728b8037ba87a59647a10b8bb20876f2f711f8152d12410'
const bankKey='42462e46578bbc6564082c4078066185d9d580d5b9ed94848069ff8979bd279c'
const range=(n,k=0)=>Array.from({length:n},(_,i)=>i+k)
export const indices=Object.freeze(range(30,211))
const digest=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex')
const read=(dir,k)=>JSON.parse(readFileSync(join(dir,k+'.json'),'utf8'))
const fingerprint=/^[a-f0-9]{64}$/
const generated=i=>1+((Math.imul(1313,48271)>>>0)+i*104729)%2147483646
const routingSeed=(index,j)=>generated(Math.floor(index/2)*32768+8192+36*(index%2)+j)
const seats=maps=>maps.reduce((s,m)=>s+m.players,0)
const numeric=(a,b)=>a-b

function prior(){
  const folder=join(base,'inlet-grid-bank')
  const top=read(folder,'manifest'),old=read(folder,'excluded')
  assert.deepEqual([digest(top),top.count,top.history,old.length,top.trainingThrough,top.riverThrough],
    [parent,34104,digest(old),34104,210,60])
  const excluded=[...old,...top.maps.map(m=>m.terrain)].sort()
  const terrain=new Set(excluded)
  assert.equal(terrain.size,34968)
  assert.ok(excluded.every(t=>fingerprint.test(t)))
  // Routing and River share a bijection but occupy disjoint slots. Check
  // every previously allocated slot, including future River stages to 60.
  const river=read(join(base,'river'),'config')
  assert.deepEqual([digest(river),river.seed,river.maps,river.evalMaps],[riverKey,1313,128,64])
  const used=new Set()
  for(const batch of range(211))for(const j of range(36))used.add(routingSeed(batch,j))
  for(const stage of range(60))for(const [offset,n] of [[0,128],[16384,64]])
    for(const j of range(n))used.add(generated((8192+stage)*32768+offset+j))
  assert.equal(used.size,211*36+60*192)
  // The development namespace is also excluded in its entirety by the
  // seed range check, including older hash-only records with no seed list.
  const chain=[],panels=['inlet-grid-bank','inlet-ray-bank','inlet-training','inlet-maps',
    'tideline-maps','estuary-maps','cairn-league-maps','cairn-next','cairn-dev']
  let key=parent,until=15004,sampler
  for(const name of panels){
    const dir=join(base,name),p=read(dir,'manifest'),proof=read(dir,'verified')
    const rival=['cairn-dev','cairn-next'].includes(name)?undefined:'v1312'
    assert.deepEqual([digest(p),proof.key,p.engine,p.rival,p.maps.length],[key,key,top.engine,rival,p.indices.length*36])
    const training=name==='inlet-training'
    if(training){
      assert.deepEqual([key,p.split,p.indices],[trainingKey,'search',range(30,181)])
      sampler=p.sampler
    }else{
      assert.deepEqual([p.split,p.indices],['dev',range(p.indices.length,until+1-p.indices.length)])
      until-=p.indices.length
    }
    for(const [j,m] of p.maps.entries()){
      assert.ok(terrain.has(m.terrain))
      const seed=m.config.seed
      if(training)assert.equal(seed,routingSeed(m.index,j%36))
      else{
        assert.ok(Number.isInteger(seed)&&seed>=0x80000000&&seed<0xc0000000&&!used.has(seed))
        used.add(seed)
      }
    }
    chain.push({name,key,split:p.split,first:p.indices[0],last:p.indices.at(-1),maps:p.maps.length})
    key=p.parent
  }
  assert.equal(until,14800)
  assert.equal(used.size,211*36+60*192+204*36)
  return {excluded,seeds:[...used].sort(numeric),chain,engine:top.engine,sampler}
}
function balance(rows,fields,expected){
  const buckets=Map.groupBy(rows,c=>fields.map(f=>f==='limits'?economy(c):c[f]).join('/'))
  assert.equal(buckets.size,rows.length/expected)
  for(const xs of buckets.values())assert.equal(xs.length,expected)
}
export function validate(maps,excluded=[],seeds=[]){
  const terrain=new Set(excluded),used=new Set(seeds)
  assert.equal(terrain.size,excluded.length)
  assert.equal(maps.length,indices.length*36)
  for(const [j,{index,i,config:c,players,seats,terrain:hash}] of maps.entries()){
    assert.deepEqual([index,i,players,c.sides,seats],[indices[Math.floor(j/36)],index*36+j%36,j%3+2,players,range(players)])
    assert.ok(Number.isInteger(c.seed)&&c.seed>0&&c.seed<0x80000000)
    assert.ok(!used.has(c.seed),'Repeated seed')
    assert.equal(c.seed,routingSeed(index,j%36),'Wrong routing seed')
    assert.match(hash,fingerprint)
    assert.ok(!terrain.has(hash),'Repeated terrain')
    terrain.add(hash)
    used.add(c.seed)
    assert.equal(c.races.length,players)
    assert.equal(c.race,c.races[0])
    assert.equal(new Set(c.races).size,players)
    assert.ok(c.races.every(n=>Number.isInteger(n)&&n>=0&&n<6))
    if(economy(c)==='mixed'){
      const {actions,trade,...extra}=c.townLimits
      assert.ok([1,2,3,4].includes(actions)&&[1,2].includes(trade))
      for(const [k,v] of Object.entries(extra))assert.ok(['build','train','craft','project'].includes(k)&&[1,2].includes(v))
    }
    if(c.mode==='city'){
      assert.ok(['off','trade','beacon','either'].includes(c.project))
      assert.ok([2,3,4,5,6].includes(c.buildings))
    }else assert.ok(!('project' in c||'buildings' in c))
  }
  const binary=['mode','size','victory'],ternary=['limits','fog','richness']
  for(const index of indices){
    const block=maps.filter(t=>t.index===index),cfg=block.map(t=>t.config)
    for(const [a,b] of [[0,1],[0,2],[1,2]])balance(cfg,[ternary[a],ternary[b]],4)
    for(const players of [2,3,4]){
      const rows=block.filter(t=>t.players===players).map(t=>t.config)
      assert.equal(rows.length,12)
      assert.equal(new Set(rows.map(c=>[...c.races].sort(numeric).join('/'))).size,12)
      for(const seat of range(players))assert.deepEqual(rows.map(c=>c.races[seat]).sort(numeric),range(6).flatMap(n=>[n,n]))
      for(const [f,values] of Object.entries({mode:['war','city'],size:[3,4],victory:['leaders','eliminate'],
        fog:['off','partial','all'],richness:[1,2,3]}))
        for(const v of values)assert.equal(rows.filter(c=>c[f]===v).length,12/values.length)
      for(const [a,b] of [[0,1],[0,2],[1,2]])balance(rows,[binary[a],binary[b]],3)
      for(const a of binary)for(const b of ternary)balance(rows,[a,b],2)
      const mixed=rows.filter(c=>economy(c)==='mixed')
      assert.deepEqual(mixed.map(c=>c.townLimits.actions).sort(),[1,2,3,4])
    }
  }
}
function proof(p){
  const {maps}=p,open=maps.filter(m=>m.config.victory==='leaders'&&economy(m.config)==='open')
  return {key:digest(p),maps:maps.length,seats:seats(maps),openMaps:open.length,openSeats:seats(open),
    terrain:digest(maps.map(m=>m.terrain)),seeds:digest(maps.map(m=>m.config.seed))}
}
export function training(){
  const p=read(home,'manifest'),receipt=read(home,'verified')
  assert.equal(receipt.key,bankKey)
  assert.deepEqual(proof(p),receipt)
  assert.deepEqual([p.parent,p.split,p.rival,p.indices,p.trainingThrough,p.riverThrough,receipt.maps,receipt.seats],
    [parent,'search','v1312',indices,240,60,1080,3240])
  return {key:receipt.key,maps:p.maps}
}
export function history(){
  const {key,maps}=training(),p=read(home,'manifest')
  const excluded=read(home,'excluded'),seeds=read(home,'seeds')
  assert.deepEqual([digest(excluded),digest(seeds),excluded.length,seeds.length],[p.history,p.seedHistory,p.count,p.seedCount])
  validate(maps,excluded,seeds)
  return {key,excluded:[...excluded,...maps.map(m=>m.terrain)].sort(),
    seeds:[...seeds,...maps.map(m=>m.config.seed)].sort(numeric)}
}

export async function reserve({verify=false}={}){
  const before=prior()
  const {trainingBoards}=await import('./mistvale-evolution-routing-boards.mjs')
  const {environment,version}=await import('./mistvale-evolution-jobs.mjs')
  const engine=environment(),sampler=version(['mistvale-evolution-routing-boards.mjs','mistvale-evolution-rank-boards.mjs',
    'mistvale-v138-ffa.mjs','mistvale-v138-maps.mjs','mistvale-v13-auto-search.mjs'])
  assert.deepEqual([engine,sampler],[before.engine,before.sampler])
  const maps=[],inputs=[]
  for(const index of indices){
    if(!verify&&!existsSync(join(home,'verified.json')))
      assert.ok(!existsSync(join(base,'routing/search/batch-'+index)),'Training batch already allocated')
    const s=trainingBoards(index,{worker:true})
    assert.equal(s.tasks.length,108)
    inputs.push([index,s.hash])
    for(const [i,tasks] of Map.groupBy(s.tasks,t=>t.i)){
      const {row}=s.load(tasks[0]),{config,terrain}=row
      assert.deepEqual([row.i,row.split,row.rival],[i,'search','v1312'])
      for(const t of tasks){
        assert.equal(t.players,config.sides)
        assert.deepEqual(s.load(t).row,{...row,seat:t.seat})
      }
      maps.push({index,i,config,terrain,players:config.sides,seats:tasks.map(t=>t.seat)})
    }
  }
  const {excluded,seeds,chain}=before
  validate(maps,excluded,seeds)
  const counts=distribution(maps)
  assert.equal(counts.all.cells.filter(t=>t.maps>0).length,108)
  const manifest={schema:1,parent,split:'search',rival:'v1312',indices,inputs,engine,sampler,chain,
    trainingThrough:240,riverThrough:60,river:riverKey,history:digest(excluded),count:excluded.length,
    seedHistory:digest(seeds),seedCount:seeds.length,distribution:digest(counts),maps}
  const verified=proof(manifest)
  assert.deepEqual([verified.maps,verified.seats,verified.openMaps,verified.openSeats],[1080,3240,180,540])
  assert.equal(verified.key,bankKey)
  if(!verify)mkdirSync(home,{recursive:true})
  for(const [name,data] of Object.entries({excluded,seeds,distribution:counts,manifest,verified})){
    const f=join(home,name+'.json')
    if(!verify&&!existsSync(f))writeFileSync(f,JSON.stringify(data)+'\n',{flag:'wx'})
    assert.deepEqual(read(home,name),data)
  }
  return verified
}
if(import.meta.main){
  assert.ok(process.argv.length===3&&['--reserve','--verify'].includes(process.argv[2]))
  console.log(JSON.stringify(await reserve({verify:process.argv[2]==='--verify'})))
}
