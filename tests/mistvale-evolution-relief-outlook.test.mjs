import test from 'node:test'
import assert from 'node:assert/strict'
import {evaluate} from '../scripts/mistvale-evolution-relief-outlook.mjs'
import {forecast} from '../scripts/mistvale-evolution-relief-reaction.mjs'

test('count unassigned seats but never label them as quiet',()=>{
  const blank=evaluate([{i:12,responses:[]}])
  assert.equal(blank.assigned,0)
  assert.equal(blank.seats,1)
  assert.deepEqual(blank.total,{n:0})
})

test('compare pressure on both opponents for the same low-pressure plan, excluding short windows only in sensitivity check',()=>{
  const stats={'flank/true':{n:4,hits:4},'pressure/false':{n:4,hits:0}}
  const p=forecast(stats,[{press:.75},{press:.25}]).table.flank
  const sample=[{i:4,responses:[
    {role:'pressure',prediction:p.pressure,label:'elsewhere',turnsSeen:4},
    {role:'flank',prediction:p.flank,label:'press',turnsSeen:2}
  ]},{i:4,responses:[]}]
  const result=evaluate(sample)
  assert.equal(result.maps,1)
  assert.equal(result.seats,2)
  assert.equal(result.assigned,1)
  assert.equal(result.total.press,1)
  assert.equal(result.total.n,2)
  assert.equal(result.flank.press,1)
  assert.equal(result.pressure.press,0)
  assert.equal(result.total.pooled,.75**2)
  assert.equal(result.total.conditional,.375**2)
  assert.equal(result.fourFullTurns.n,1)
  assert.equal(result.fourFullTurns.press,0)
})
