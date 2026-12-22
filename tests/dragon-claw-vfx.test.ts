import assert from 'node:assert/strict'
import test from 'node:test'
import { InstancedBufferGeometry, Mesh, OrthographicCamera, Scene } from 'three'
import { Battle } from '../src/web/minigames/dragon-claw/engine'
import { getLevel } from '../src/web/minigames/dragon-claw/levels'
import { shown, struckBy } from '../src/web/minigames/dragon-claw/render'
import { ELEMENT, Spectacle } from '../src/web/minigames/dragon-claw/vfx'

function stage() {
  const scene = new Scene(), camera = new OrthographicCamera()
  camera.position.set(0, 40, 24)
  const vfx = new Spectacle(scene, camera)
  const batches = () => { const found: InstancedBufferGeometry[] = []; scene.traverse(o => { if (o instanceof Mesh && o.geometry instanceof InstancedBufferGeometry) found.push(o.geometry) }); return found }
  const count = () => batches().reduce((n, g) => n + g.instanceCount, 0)
  const spots = () => batches().flatMap(g => Array.from({ length: g.instanceCount }, (_, i) => { const at = g.getAttribute('aOffset'); return [at.getX(i), at.getY(i), at.getZ(i)] as const }))
  const run = (seconds: number) => { for (let t = 0; t < seconds; t += 1 / 60) vfx.update(1 / 60) }
  return { scene, vfx, count, spots, run }
}

function field() {
  const battle = new Battle(getLevel(30)!.config, 5)
  battle.drawing = true
  return battle
}

test('a burst shows once, where the hit was, stands still on pause and dies away', () => {
  const { vfx, count, spots, run } = stage()
  vfx.burst(12, -7, 2, 'fire')
  vfx.update(1 / 60)
  const first = count()
  assert.ok(first > 20)
  for (const [x, y, z] of spots()) assert.ok(Math.hypot(x - 12, y, z + 7) < 3.5, [x, y, z].join())
  const frozen = spots()
  vfx.update(0)
  assert.deepEqual(spots(), frozen)
  vfx.update(1 / 60)
  assert.ok(count() <= first, 'nothing may be emitted a second time')
  run(3)
  assert.equal(count(), 0)
  vfx.dispose()
})

test('a slow frame still shows the shortest flash', () => {
  const { vfx, count } = stage()
  vfx.muzzle(0, 4, 0, 10, 0, 'storm')
  vfx.update(.4)
  assert.ok(count() > 5)
  vfx.dispose()
})

test('every weapon breathes and lands in its own element', () => {
  for (const [look, element] of Object.entries(ELEMENT)) {
    const { vfx, count, spots } = stage()
    vfx.breath(0, 6, 0, 10, .4, 0, element, 6)
    for (let i = 0; i < 9; i++) vfx.update(1 / 60)
    assert.ok(count() > 0, look)
    // It travels from the mouth towards the ground at the aim, not back or past it.
    for (const [x, y] of spots()) assert.ok(x > -2 && x < 12 && y > -1 && y < 8, look)
    vfx.dispose()
  }
})

test('reduced motion clears the layer, planned bursts included, and hands out no trails', () => {
  const { vfx, count, run } = stage()
  let late = 0
  vfx.collapse(0, 0, 3, 'fire', true); vfx.after(.2, () => late++)
  const tail = vfx.tail(0, 5, 0, 'fire', 1)!
  tail.to(3, 5, 0, .1); vfx.update(1 / 60)
  assert.ok(count() > 0)
  vfx.calm = true
  assert.equal(count(), 0)
  assert.equal(vfx.tail(0, 5, 0, 'fire', 1), null)
  vfx.burst(0, 0, 3, 'fire'); run(1)
  assert.equal(count() + late, 0)
  vfx.calm = false
  run(1)
  assert.equal(count() + late, 0, 'what was left out is not made up for')
  vfx.dispose()
})

test('trails are pooled, given back after the shot, and everything leaves the scene', () => {
  const { scene, vfx, run } = stage()
  const tails = Array.from({ length: 60 }, () => vfx.tail(0, 9, 0, 'storm', .7))
  const given = tails.filter(t => !!t)
  assert.ok(given.length > 8 && given.length < 40, 'a volley of rocks falls back to particles')
  for (const t of given) { t.to(4, 8, 0, .1); t.end() }
  assert.equal(vfx.tail(0, 9, 0, 'fire', 1), null)
  run(1)
  assert.ok(vfx.tail(0, 9, 0, 'fire', 1))
  vfx.dispose()
  assert.equal(scene.children.length, 0)
})

test('the picture spends nothing of the battle', () => {
  const battle = field()
  for (let i = 0; i < 200; i++) battle.step()
  battle.fx.push({ k: 'impact', x: 3, y: 4, side: 0, a: 2, b: 0, id: 'bolt', n: 1 }, { k: 'blast', x: 3, y: 4, side: 0, a: 2, b: 0, id: '', n: 0 }, { k: 'blast', x: 9, y: 4, side: 0, a: 2, b: 0, id: '', n: 0 })
  const before = structuredClone(battle.fx), blasts = shown(battle.fx).filter(e => e.k === 'blast' && e.y === 4)
  // The bolt tells of its own hit, so only the blast elsewhere is drawn as well.
  assert.deepEqual(blasts.map(e => e.x), [9])
  assert.equal(shown(battle.fx).filter(e => e.k === 'impact').length, before.filter(e => e.k === 'impact').length)
  assert.deepEqual(battle.fx, before)
})

test('a wrath is seen where its victims stood, even after the battle has moved on', () => {
  const battle = field()
  for (let i = 0; i < 40; i++) battle.spawn('talon', 0, 40 + i % 8, 20 + Math.floor(i / 8), -1, 0)
  const own = battle.sides[1]
  own.points = 99; own.gold = 1e6; own.perilUntil = 1e9
  battle.fx.length = 0
  assert.ok(!battle.resort(1, 'doomsday'))
  battle.step()
  const near = struckBy(battle, 1).filter(([x, y]) => Math.abs(x - 43) < 6 && Math.abs(y - 22) < 6)
  assert.ok(near.length >= 40, 'struck ' + near.length)
})
