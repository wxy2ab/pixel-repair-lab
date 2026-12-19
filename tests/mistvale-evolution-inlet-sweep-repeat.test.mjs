import {test} from 'node:test'
import assert from 'node:assert/strict'
import {panel} from '../scripts/mistvale-evolution-inlet-sweep-repeat.mjs'
import {boards} from '../scripts/mistvale-evolution-inlet-sweep.mjs'
import {options} from '../scripts/mistvale-evolution-inlet-sweep-policy.mjs'
import {raid} from '../scripts/mistvale-evolution-inlet-sweep-raid.mjs'
import {results} from '../scripts/mistvale-evolution-inlet-sweep-repeat-index.mjs'

test('the repeat changes no parameter and shares no maps or seeds with the first 18',async()=>{
  assert.deepEqual(raid,{...options.needle,stop:6})
  const maps=await panel()
  assert.equal(maps.length,36)
  assert.deepEqual([2,3,4].map(k=>maps.filter(m=>m.players===k).flatMap(m=>m.seats).length),[24,36,48])
  const all=[...boards(),...maps]
  for(const f of [t=>t.i,t=>t.config.seed,t=>t.terrain])assert.equal(new Set(all.map(f)).size,54)
})
test('track wins and losses per seat and map, including seat reversals on the same map',()=>{
  const row=(i,a,b)=>({i,results:{base:{win:!!a},raid:{win:!!b}}})
  const t=results([row(1,1,0),row(1,0,1),row(2,0,1),row(2,1,1),row(3,1,0),row(3,0,0)])
  assert.deepEqual(t,{n:6,base:3,raid:3,gained:2,lost:2,net:0,maps:3,better:1,equal:1,worse:1})
})
