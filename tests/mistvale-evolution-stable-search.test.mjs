import assert from 'node:assert/strict'
import test from 'node:test'
import {score} from '../scripts/mistvale-evolution-stable-search.mjs'

const start=[
  {stream:0,combat:12,hash:'a',win:true},
  {stream:51,combat:14,hash:'b',win:false},
  {stream:52,combat:16,hash:'c',win:true}
]
test('reward only additional wins, keeping all earlier commands intact',()=>{
  assert.equal(score(start,start),0)
  const trial=structuredClone(start)
  trial[1].win=true
  trial[1].hash='new'
  assert.equal(score(start,trial),1)
  trial[2].hash='changed'
  assert.throws(()=>score(start,trial),/protected/)
  trial[2]=start[2]
  trial[0].win=false
  assert.throws(()=>score(start,trial),/protected/)
})
test('never compare different combat draws, changed order or missing attempts',()=>{
  assert.throws(()=>score(start,start.slice(1)))
  assert.throws(()=>score(start,start.toReversed()))
  const change=structuredClone(start)
  change[1].combat++
  assert.throws(()=>score(start,change))
})
