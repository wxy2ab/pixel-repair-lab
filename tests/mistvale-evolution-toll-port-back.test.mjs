import assert from 'node:assert/strict'
import test from 'node:test'
import {Script} from 'node:vm'
import {back,returnPlan} from '../scripts/mistvale-evolution-toll-back.mjs'
import {weights} from '../scripts/mistvale-evolution-toll-driver.mjs'
import {kernel,moduleJS} from '../scripts/mistvale-evolution-toll-port-back.mjs'
import {adapter} from '../scripts/mistvale-evolution-toll-port-back-browser.mjs'
test('back embeds the actual return controller with checked and Shared intact',()=>{
  const code=kernel()
  for(const f of [back,returnPlan])assert.ok(code.includes(f.toString().replaceAll('\r\n','\n')))
  assert.ok(code.includes('checked(M,ctx,back(M,ctx,spec.intent,spec.player,observe))'))
  assert.ok(code.includes('ctx.fallback('))
  assert.ok(code.includes("e.stage==='toll'&&e.reason==='move'"))
  assert.ok(code.includes('round>departed+4'))
})
test('offline package exposes only two controller methods and its frozen heads',()=>{
  const js=moduleJS(),context={}
  assert.equal(js.split(JSON.stringify(weights)).length,2)
  assert.doesNotMatch(js,/\b(import|export|require|workerData|process|fetch|XMLHttpRequest|sampleIndex|trainingRows|schedule|outlook|winner|traceHash|proof)\b|\.(?:rng|seed)\b/)
  new Script(js).runInNewContext(context)
  assert.deepEqual(Object.keys(context),['MistvaleTollBack'])
  assert.deepEqual(Object.keys(context.MistvaleTollBack),['driver','control'])
  assert.ok(Object.isFrozen(context.MistvaleTollBack))
})
test('historical replay uses back observations and records return commands',()=>{
  const api=adapter()
  assert.ok(api.compare.toString().includes("t.stage==='toll-return'"))
  assert.equal(typeof api.resume,'function')
})
