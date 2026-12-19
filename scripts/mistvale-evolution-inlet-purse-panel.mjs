// Lock the untouched tail of the paired development suite. Planning
// reads configuration and filenames only. No candidate sees panel scores.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,readdirSync,readFileSync} from 'node:fs'
import {get,digest,save,home} from './mistvale-evolution-inlet-purse-data.mjs'
import {frozen,readModel,projected} from './mistvale-evolution-inlet-purse-frozen.mjs'

const previous='25a19a736a36e3bb7216a0e8053da9b71726c97a9a78bb04ef66c9ba83f2a9e2'
export const suite=join(home,'../inlet-grid-match',previous)
export const location=join(home,'../inlet-purse-panel')
const keyGrid='452f475139db29fd8dcdbd18d954a2956363bbc40eb771108f02238349853a2b'
export const indices=Array.from({length:18},(_,j)=>14987+j)
export function validate(maps){
  const terrain=new Set(),seeds=new Set()
  assert.equal(maps.length,648)
  for(const [j,m] of maps.entries()){
    const {seed,sides,races}=m.config
    assert.deepEqual([m.index,m.i,m.players,m.seats],[indices[Math.floor(j/36)],14987*36+j,sides,races.map((v,k)=>k)])
    assert.equal(sides,j%3+2)
    assert.ok(Number.isInteger(seed)&&seed>=0x80000000&&seed<0xc0000000)
    assert.ok(!terrain.has(m.terrain)&&!seeds.has(seed))
    terrain.add(m.terrain);seeds.add(seed)
  }
  for(const index of indices){
    const panel=maps.filter(m=>m.index===index)
    for(const n of [2,3,4]){
      const data=panel.filter(m=>m.players===n)
      assert.equal(data.length,12)
      assert.equal(data.filter(m=>m.config.townLimits?.actions).length,8)
      for(let seat=0;seat<n;seat++)assert.deepEqual(data.map(t=>t.config.races[seat]).sort(),[0,0,1,1,2,2,3,3,4,4,5,5])
    }
  }
}
export function reserve(verify){
  const src=get(suite,'plan'),models=readModel()
  assert.deepEqual([digest(src),src.bundle,src.split,src.names],[previous,keyGrid,'dev',['base','ray','grid']])
  const maps=src.maps.filter(t=>indices.includes(t.index))
  validate(maps)
  const jobs=maps.flatMap(m=>m.seats.map(seat=>({i:m.i,seat,arm:projected(models,m.config,seat)})))
  const policyHash=digest(['policy','frozen','panel'].map(k=>
    readFileSync(new URL('./mistvale-evolution-inlet-purse-'+k+'.mjs',import.meta.url),'utf8')))
  const protocol={frozen,policyHash,previous,split:'dev',indices,models,engine:src.engine,opponent:src.opponent,maps,jobs,
    primary:'Purse vs Grid on limited maps. Paired full-seat results and timeouts vs V13.12, Ray and Grid on all maps.',
    reuse:'Same controller: Grid on unrestricted, V13.12 on ordinary. Other decisions made live without seed or hidden state.'}
  const panel=digest(protocol)
  if(!existsSync(join(location,'protocol.json'))){
    assert.ok(!verify)
    const seen=readdirSync(join(suite,'games')).map(f=>Number(f.split('-')[0]))
    assert.ok(seen.length&&seen.every(i=>Number.isSafeInteger(i)&&i<14987*36))
    assert.ok(indices.every(i=>!existsSync(join(suite,'batch-'+i+'.json'))))
    save(location,'before',{panel,lastStarted:Math.max(...seen),records:seen.length})
  }
  const before=get(location,'before')
  assert.ok(before.lastStarted<14987*36&&before.panel===panel)
  const proof={panel,history:digest(before),maps:maps.length,seats:jobs.length,
    fresh:jobs.filter(t=>t.arm!=='grid'&&t.arm!=='base').length}
  save(location,'protocol',protocol,verify)
  save(location,'verified',proof,verify)
  return {protocol,proof}
}
if(import.meta.main)console.log(reserve(process.argv[2]==='--verify').proof)
