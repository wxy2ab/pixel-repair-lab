import test from 'node:test'
import assert from 'node:assert/strict'
import {Script} from 'node:vm'
import {validate,renderJS,kernel} from '../scripts/mistvale-evolution-toll-port.mjs'
import {heads} from '../scripts/mistvale-evolution-toll-port-browser.mjs'
import {weights} from '../scripts/mistvale-evolution-toll-driver.mjs'

test('ship exactly the two finite 41-weight heads without training schedules',()=>{
  const train={...weights,schedule:[1],outlook:{win:true},sampleIndex:3}
  assert.throws(()=>validate(train))
  assert.deepEqual(heads(train),weights)
  for(const win of [Array(41),weights.win.slice(1),[NaN,...weights.win.slice(1)],[Infinity,...weights.win.slice(1)]])
    assert.throws(()=>renderJS({...weights,win}))
  assert.throws(()=>renderJS({...weights,rows:[]}))
})
test('portable controller starts without Node or browser globals and leaks no sample payload',()=>{
  const js=renderJS()
  assert.doesNotMatch(js,/\b(import|export|process|require|fetch|XMLHttpRequest|WebSocket|workerData|sessionStorage|localStorage|winner|trainingRows|sampleIndex|schedule|outlook|readFileSync|traceHash)\b|\.(?:rng|seed)\b/i)
  const globals={}
  new Script(js).runInNewContext(globals)
  assert.deepEqual(Object.keys(globals),['MistvaleToll'])
  assert.deepEqual(Object.keys(globals.MistvaleToll),['driver','control'])
  assert.ok(Object.isFrozen(globals.MistvaleToll))
  assert.equal(typeof globals.MistvaleToll.driver,'function')
})
test('checked order validation, one-observer history and the Shared fallback remain linked',()=>{
  const s=kernel()
  for(const key of ['checked(M,ctx,control(','sense(P,live,previous)','previous=state','ctx.fallback(',
    'staged(masked(M),ctx,intent','replies(P,q,[lord.id],field)','P.recipients('])
    assert.ok(s.includes(key),key)
  assert.equal(renderJS().split(JSON.stringify(weights)).length,2)
})
