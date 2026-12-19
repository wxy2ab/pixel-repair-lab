import {test} from 'node:test'
import assert from 'node:assert/strict'
import {setPriority,constants} from 'node:os'
import {queue,root,verify} from '../scripts/mistvale-evolution-inlet-shoal-panel.mjs'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
const eq=assert.deepEqual,LOCK='0a8f527560654ef47209479912f8e001dae261a445e4c9ed7332f20472e29b16'
const m=get(root,'manifest'),p=get(root,'protocol'),proof=get(root,'verified')
const clear={seeds:new Set(),terrain:new Set()}
test('Shoal freezes complete 36-map batches and every original seat',()=>{
  const {maps,key}=queue()
  eq([key,digest(m),proof.key],[LOCK,LOCK,LOCK])
  eq(maps,m.maps)
  eq([p.first,p.batches,p.maps,p.seats],[15081,10,360,1080])
  eq(proof.indices,Array.from({length:10},(_,k)=>15081+k))
  eq(proof.replaced,[])
  eq(proof.players,{2:120,3:120,4:120})
  eq([proof.uniqueTerrain,proof.uniqueSeeds,proof.seats],[360,360,1080])
  for(const [i,t] of maps.entries()){
    eq(t.i,15081*36+i)
    eq(t.players,2+i%3)
    eq(t.seats,Array.from({length:t.players},(_,j)=>j))
    assert.ok(t.config.seed>=0x80000000&&t.config.seed<0xc0000000)
  }
})
test('Excludes all 2304 Advance layouts and seeds, including unplayed maps',()=>{
  const old=get(root,'advance-64'),pairs=old.flatMap(t=>t[2])
  eq([digest(old),old.length,pairs.length],[p.earlierInputs,64,2304])
  const terrain=new Set(pairs.map(t=>t[1])),seeds=new Set(pairs.map(t=>t[0]))
  eq(verify(m,p,{terrain,seeds}),proof)
  const seed=m.maps[23].config.seed,tile=m.maps[196].terrain
  assert.throws(()=>verify(m,p,{terrain,seeds:new Set([seed])}))
  assert.throws(()=>verify(m,p,{terrain:new Set([tile]),seeds}))
})
test('Rejects reordered maps, truncated seat rotations and changed configs',()=>{
  for(const edit of [maps=>maps.reverse(),maps=>maps[1].seats.pop(),maps=>maps[24].config.size++,
      maps=>maps[1].config.seed=maps[4].config.seed]){
    const copy=structuredClone(m)
    edit(copy.maps)
    assert.throws(()=>verify(copy,p,clear))
  }
})
