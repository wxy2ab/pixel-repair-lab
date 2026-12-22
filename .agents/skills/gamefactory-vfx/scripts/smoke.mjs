// Use Node's ESM resolver in the consuming project. This is a simulation check, not a GPU test.
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

if (process.argv.length !== 3) throw new Error('Usage: node smoke.mjs <installed-directory>')
const moduleURL = pathToFileURL(resolve(process.argv[2], 'vfx-kit.js'))
const { A3GameVfxPreset: P, createVfxDirector, A3GameTrailRibbon } = await import(moduleURL.href)
const fx = createVfxDirector({ presets: {
  hit: { ...P.BULLET_IMPACT, maxParticles: 12 },
  smoke: P.SMOKE_PLUME,
} })
const ribbon = new A3GameTrailRibbon({ segments: 6 })
const start = fx.container.position.clone().set(-2, 0, 0)
const end = start.clone().set(2, 1, 0)
const anchor = fx.container.clone(false)
const root = fx.container.clone(false)
root.add(fx.container, ribbon.object3D, anchor)

try {
  assert.equal(fx.play('hit', { position: start, count: 8 }), 8)
  fx.update(1 / 60)
  assert.equal(fx.getState().activeParticles, 8)
  fx.play('hit', { position: end, count: 20 })
  fx.update(1 / 60)
  assert.equal(fx.getState().activeParticles, 12, 'particle pool must stay bounded')
  fx.registerBeam('tracer', { count: 2, lifetime: 0.1 })
  assert.ok(fx.fireBeam('tracer', start, end))
  assert.equal(fx.getState().beams.tracer.activeCount, 1)
  const follow = fx.follow('smoke', anchor, { rate: 60 })
  anchor.position.copy(end)
  fx.update(1 / 30)
  assert.ok(fx.get('smoke').emitterPosition.equals(end))
  assert.ok(fx.get('smoke').activeCount > 0)
  follow.stop()
  ribbon.reset(start).push(end)
  assert.ok(ribbon.geometry.boundingSphere.radius > 1)
  for (let i = 0; i < 180; i++) fx.update(1 / 60)
  const state = fx.getState()
  assert.equal(state.activeParticles, 0)
  assert.equal(state.followers, 0)
  assert.equal(state.beams.tracer.activeCount, 0)
} finally {
  fx.dispose()
  ribbon.dispose()
}
assert.deepEqual(root.children, [anchor])
console.log('GameFactory VFX OK: burst, pool, beam, follow, ribbon, expiry and scene cleanup (CPU).')
