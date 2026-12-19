import test from 'node:test'
import assert from 'node:assert/strict'
import {risk} from '../scripts/mistvale-evolution-frontier-durable.mjs'
import {classify} from '../scripts/mistvale-evolution-frontier-follow-misses.mjs'

test('durability weighs multiple incoming attacks and is independent of roster order',()=>{
  const foes=[{damage:10},{damage:23},{damage:12}]
  assert.equal(risk(40,[]).incoming,0)
  assert.equal(risk(40,[foes[1]]).unsafe,false)
  assert.equal(risk(40,foes).unsafe,true)
  assert.equal(risk(40,foes.toReversed()).incoming,risk(40,foes).incoming)
  assert.equal(risk(40,[{damage:34}]).unsafe,true)
  assert.equal(risk(48,foes).unsafe,false)
})
test('distinguish an absent guard from a hidden shooter and an unexpected angle',()=>{
  const event={intercepted:false,guardAtShot:[2,7],known:true,existed:true,mp:4,reach:2,gap:5}
  assert.equal(classify(event),'otherLine')
  assert.equal(classify({...event,expected:true}),'missedAngle')
  assert.equal(classify({...event,intercepted:true}),'screen')
  assert.equal(classify({...event,known:false}),'notVisible')
  assert.equal(classify({...event,known:false,guardAtShot:null}),'guardDown')
  assert.equal(classify({...event,existed:false}),'newShooter')
  assert.equal(classify({...event,gap:8}),'outsideRange')
})
