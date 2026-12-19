import test from 'node:test'
import assert from 'node:assert/strict'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {queue,inventory,root,verify,fresh} from '../scripts/mistvale-evolution-inlet-harbor-pair-panel.mjs'

const eq=assert.deepEqual
const key='aa9a6ff86f78ef93c2b89f2e2707e76776bc98ff46c046982ab99da48fd262c0'
const state=inventory(),m=get(root,'manifest')
test('fixed consecutive development allocation retains every map and physical seat',()=>{
  const data=queue(),receipt=get(root,'verified')
  eq([data.key,digest(m),data.maps],[key,key,m.maps])
  eq(receipt,verify(m,state))
  eq(m.indices,Array.from({length:10},(_,k)=>15091+k))
  eq([receipt.replaced,receipt.maps,receipt.seats,receipt.uniqueSeeds,receipt.uniqueTerrain],[[],360,1080,360,360])
  for(const [j,map] of m.maps.entries()){
    eq(map.i,15091*36+j)
    eq(map.seats,Array.from({length:2+j%3},(_,k)=>k))
    assert.ok(map.config.seed>=0x80000000&&map.config.seed<0xc0000000)
    assert.ok(!state.seeds.has(map.config.seed)&&!state.terrain.has(map.terrain))
  }
  eq(receipt.players,{2:120,3:120,4:120})
  eq(receipt.fog,{off:120,partial:120,all:120})
  eq(receipt.victory,{leaders:180,eliminate:180})
  eq(receipt.mode,{war:180,city:180})
})
test('pre-generation claim and historical exclusions have not moved',()=>{
  const original=get(root,'initial-protocol'),now=get(root,'protocol')
  eq({...original,revision:now.revision},now)
  eq([state.terrain.size,state.seeds.size],[39679,31171])
  const s=now.successors
  eq([s.shoalNet,s.harborPair,s.ford.maps,s.crown.maps,s.ferry.maps],[s.shoal,s.shoal,120,180,120])
  eq(get(root,'claim').indices,m.indices)
})
test('occupied batches and indices outside this allocation are refused',()=>{
  for(const i of [15090,15101,16384,-1,NaN])assert.throws(()=>fresh(i,()=>false))
  assert.throws(()=>fresh(15091,path=>path.endsWith('batch-15091')))
  assert.throws(()=>fresh(15100,path=>path.endsWith('.json')))
  for(const i of m.indices)fresh(i,()=>false)
})
test('even a recomputed block digest cannot authorize a collision, reordered seats or outcome data',()=>{
  for(const edit of [
    row=>{row.terrain=state.terrain.values().next().value},
    row=>{row.config.seed=[...state.seeds].find(n=>n>=0x80000000)},
    row=>{row.config.seed=37},row=>{row.seats.reverse()},
    row=>{row.winner=0},row=>{row.config.decision='shoot'}]){
    const copy=structuredClone(m)
    edit(copy.maps[0])
    copy.inputs[0][2]=digest(copy.maps.slice(0,36))
    assert.throws(()=>verify(copy,state))
  }
  const changed=structuredClone(m)
  changed.maps.shift()
  assert.throws(()=>verify(changed,state))
})
