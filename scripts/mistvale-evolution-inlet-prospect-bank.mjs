// Give every singleton search scenario a second terrain and a different
// set of factions. Keep the full original rule configuration. The sampler
// only uses unused training slots and records no outcomes or player data.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {open} from './mistvale-v138-ffa.mjs'
import {M} from './mistvale-v136-forks.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {training as initial} from './mistvale-evolution-inlet-training.mjs'
import {training,history} from './mistvale-evolution-inlet-continuation-bank.mjs'
import {queue as gaps} from './mistvale-evolution-inlet-gap-bank.mjs'
import {economy} from './mistvale-evolution-inlet-maps.mjs'
import {terrain} from './mistvale-evolution-inlet-variety-plan.mjs'
import {trainingBoards} from './mistvale-evolution-routing-boards.mjs'

const revision=digest(readFileSync(new URL(import.meta.url),'utf8'))
export const root=join(home,'..','inlet-prospect-bank',revision)
export const cell=c=>[c.sides,c.victory,economy(c),c.mode,c.size,c.fog,c.richness].join('/')
const team=c=>c.races.slice().sort((a,b)=>a-b).join('/')
function field(config){
  const g=open(config)
  try{
    const leaders=g.s.units.filter(u=>u.type==='leader'&&u.hp>0)
    const seats=config.races.map((_,j)=>j)
    assert.deepEqual(leaders.map(u=>u.side).sort(),seats)
    assert.equal(new Set(leaders.map(u=>u.x+'/'+u.y)).size,config.sides)
    const tiles=M.mapOf(g.view()).tiles
    return {terrain:digest(tiles),shape:terrain(tiles)}
  }finally{g.dispose()}
}
function split(){
  const a=initial(),b=training(),c=gaps()
  const all=[...a.maps,...b.maps,...c.maps]
  const byCell=Map.groupBy(all,m=>cell(m.config))
  const single=[...byCell.values()].filter(ms=>ms.length===1).flat()
  assert.deepEqual([all.length,byCell.size,single.length],[2240,648,95])
  const ordered=single.sort((u,v)=>digest(['pair',u.terrain]).localeCompare(digest(['pair',v.terrain])))
  const groups=[2,3,4].map(n=>ordered.filter(m=>m.players===n))
  const seeds=history()
  return {plans:[a.key,b.key,c.key],all,used:new Set([...seeds.seeds,...c.maps.map(m=>m.config.seed)]),
    seen:new Set([...seeds.excluded,...c.maps.map(m=>m.terrain)]),
    singles:Array.from({length:Math.max(...groups.map(g=>g.length))},(_,j)=>groups.map(g=>g[j]).filter(Boolean)).flat()}
}
function validate(spec,state){
  const {plans,singles,all,used,seen}=state
  const {maps}=spec
  assert.deepEqual([spec.revision,spec.split,spec.parents,maps.length],[revision,'search',plans,singles.length])
  const ids=new Set(all.map(m=>m.i)),newTerrain=new Set()
  for(const [j,t] of maps.entries()){
    const old=singles[j],c=t.config
    assert.deepEqual([t.from,t.cell,cell(c),t.players,t.seats,c.race,c.races.length,new Set(c.races).size],
      [old.i,cell(old.config),cell(old.config),old.players,old.seats,c.races[0],old.players,old.players])
    assert.deepEqual(c,{...old.config,race:c.race,races:c.races,seed:c.seed})
    assert.ok(t.shape!==t.originalShape&&team(c)!==team(old.config))
    assert.equal(Math.floor(t.i/36),t.index)
    assert.ok(spec.inputs.some(([i])=>i===t.index)&&t.index>=12004&&t.index<16384)
    assert.ok(c.seed>0&&c.seed<0x80000000&&!used.has(c.seed))
    assert.ok(!seen.has(t.terrain)&&!ids.has(t.i)&&!newTerrain.has(t.terrain))
    used.add(c.seed);newTerrain.add(t.terrain);ids.add(t.i)
  }
  const after=Map.groupBy([...all,...maps],m=>cell(m.config))
  assert.equal(after.size,648)
  assert.ok([...after.values()].every(g=>g.length>=2))
  return {key:digest(spec),before:all.length,after:all.length+maps.length,cells:after.size,
    singleBefore:singles.length,singleAfter:0,maps:maps.length,seats:maps.reduce((s,m)=>s+m.players,0),
    byPlayers:[2,3,4].map(n=>maps.filter(t=>t.players===n).length),
    first:spec.inputs[0][0],last:spec.inputs.at(-1)[0]}
}
export function queue(){
  const spec=get(root,'manifest'),proof=validate(spec,split())
  assert.deepEqual(proof,get(root,'verified'))
  return {maps:spec.maps,key:proof.key}
}
export function reserve(verify){
  const state=split(),maps=[],inputs=[],pool=[[],[],[],[],[]]
  const used=new Set(state.used),seen=new Set(state.seen)
  for(const old of state.singles){
    const before=field(old.config),n=old.players
    assert.equal(before.terrain,old.terrain)
    for(;;){
      if(!pool[n].length){
        const index=12004+inputs.length
        assert.ok(index<16384&&!existsSync(join(home,'..','routing','search','batch-'+index)))
        const b=trainingBoards(index,{worker:true})
        inputs.push([index,b.hash])
        for(const task of b.tasks)if(!task.seat)pool[task.players].push({b,index,task})
      }
      const {b,index,task}=pool[n].shift(),row=b.load(task).row
      assert.equal(row.split,'search')
      const {seed,races}=row.config
      if(used.has(seed)||team(row.config)===team(old.config))continue
      const config={...old.config,seed,race:races[0],races}
      const fresh=field(config)
      if(fresh.shape===before.shape||seen.has(fresh.terrain))continue
      maps.push({index,i:task.i,players:n,config,seats:old.seats,from:old.i,cell:cell(config),
        originalShape:before.shape,...fresh})
      used.add(seed);seen.add(fresh.terrain)
      break
    }
  }
  const spec={revision,parents:state.plans,split:'search',inputs,maps}
  const proof=validate(spec,state)
  save(root,'manifest',spec,verify)
  save(root,'verified',proof,verify)
  return proof
}
if(import.meta.main)console.log(JSON.stringify(reserve(process.argv.includes('--verify'))))
