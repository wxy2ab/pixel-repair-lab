// Predeclared, outcome-blind samples of the Inlet training panel.
// No search or result ranking. No games generated on demand.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {incumbent} from './mistvale-evolution-tideline-race.mjs'
import {branches} from './mistvale-evolution-inlet-field.mjs'
import {choose} from './mistvale-evolution-inlet-model.mjs'
import {home} from './mistvale-evolution-inlet-port-core.mjs'

export const panel='341c049b7c83f2c574e831cace630700ec433fe560e05f263ba0c6a11e299a7b'
const dir=join(home,'../inlet/panel',panel)
export function samples({weights,receipt},maps,rows){
  const seats=new Map()
  const options=new Map()
  for(const {i,seat,gate} of rows){
    const map=maps.find(m=>m.i===i)
    assert.ok(map.seats.includes(seat))
    const arm=gate?choose(weights.selector,gate.x):'prior'
    const entry={map,seat,gate,arm}
    if(receipt.demo){
      // Every constant selector sees the same first decision.
      if(!gate||seats.size)continue
      seats.set(i+'/'+seat,entry)
      continue
    }
    // Also cover every observed route, fog and player count, including
    // seats which never trigger the gate. Assignment precedes replay.
    for(const k of [map.players+'/'+map.config.fog+'/'+!!gate,gate?'route/'+arm:'none']){
      if(!options.has(k)){
        seats.set(i+'/'+seat,entry)
        options.set(k,entry)
      }
    }
  }
  return [...seats.values()]
}
export function fixtures(artifact){
  const plan=get(dir,'plan'),rows=get(dir,'rows'),summary=get(dir,'summary')
  assert.deepEqual([digest(plan),summary.key,digest(rows)],[panel,panel,summary.hash])
  assert.deepEqual([plan.split,plan.first,plan.last,plan.branches,plan.player],['search',151,162,branches,incumbent()])
  assert.equal(plan.maps.length,72)
  assert.equal(rows.length,216)
  const ids=new Set()
  for(const m of plan.maps){
    assert.ok(m.index>=151&&m.index<=162&&m.config.seed<0x80000000&&m.config.sides===m.players)
    assert.deepEqual(m.seats,Array.from({length:m.players},(_,j)=>j))
    for(const s of m.seats)ids.add(m.i+'/'+s)
  }
  for(const t of rows){
    assert.ok(ids.delete(t.i+'/'+t.seat))
    assert.deepEqual(Object.keys(t.links),t.gate?branches:['prior'])
  }
  assert.equal(ids.size,0)
  const selected=samples(artifact,plan.maps,rows)
  assert.ok(selected.some(x=>x.gate))
  const games=selected.map(({map,seat,arm,gate})=>{
    const {one:game,link,receipt}=verified(dir,panel,map,seat,arm)
    assert.equal(rows.find(t=>t.i===map.i&&t.seat===seat).links[arm],link)
    assert.equal(game.data.hash,receipt.hash)
    assert.deepEqual(game.data.repairs,[])
    const events=game.observations.filter(t=>t.value.stage==='decision')
    if(gate){
      assert.deepEqual(events,[{offset:gate.offset,value:{stage:'decision',arm,round:gate.round,x:gate.x}}])
      assert.equal(gate.prefix,digest(game.data.trace.slice(0,gate.offset)))
    }else assert.deepEqual(events,[])
    return {map,seat,arm,gate,link,game,index:map.index,key:panel}
  })
  return {key:summary.hash,games}
}
