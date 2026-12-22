import assert from 'node:assert/strict'
import test from 'node:test'
import { PerspectiveCamera, Vector3 } from 'three'
import { BattleVfx } from '../src/web/minigames/hero-towers/vfx'

const camera = new PerspectiveCamera()
camera.position.set(0, 20, 12)
camera.lookAt(0, 0, 0)
camera.updateMatrixWorld()
const BEAT = 1 / 30
const run = (fx: BattleVfx, seconds: number) => { for (let t = 0; t < seconds; t += BEAT) fx.update(BEAT, camera) }
const alive = (fx: BattleVfx) => [...fx.director.systems.values()].reduce((n, s) => n + s.activeCount, 0)
const count = (fx: BattleVfx, name: string) => fx.director.systems.get(name)!.activeCount
/** Ribbons in the scene, and those drawn right now. The particle batches share one container. */
const ribbons = (fx: BattleVfx) => fx.group.children.filter(o => o !== fx.director.container)
const drawn = (fx: BattleVfx) => ribbons(fx).filter(o => o.visible).length

test('every effect plays, dies away and leaves its fixed pools bounded in the worst crowd', () => {
  const fx = new BattleVfx(), from = { x: 0, y: 2, z: 0 }, to = { x: 3, y: .6, z: 2 }
  for (let i = 0; i < 40; i++) {
    fx.muzzle(from, to, 1.5)
    fx.blast(3, .4, 2, 2.4, { big: true })
    fx.quake(0, 0, 4, 2)
    fx.frost(0, 0, 0, 4)
    fx.shatter(1, 1, 1, 3)
    fx.spell(0, 1, 0, '#a24dff', 3)
    fx.strike(1, 1, 0, 0, 0, 8)
    fx.rise(0, 0, 3, '#59f08a', 20)
    fx.volley(0, 0, 3)
    fx.jet(from, to)
    fx.blaze(0, 0, 2, 12)
    fx.slash(0, 1, 0, 1, 0, 2, '#ffffff', '#ffc23e')
    fx.coil(0, 0, 1, 2, '#ffd95a', '#ff9a2e')
    fx.update(BEAT, camera)
    for (const [name, system] of fx.director.systems) assert.ok(system.activeCount <= system.capacity, name)
    assert.ok(drawn(fx) <= 20, 'no more than twenty light ribbons at once')
  }
  for (const [name, system] of fx.director.systems) assert.ok(system.activeCount > 0, name + ' was used')
  run(fx, 3)
  assert.equal(alive(fx), 0)
  assert.equal(drawn(fx), 0)
  fx.dispose()
})

test('a blast stays where the shell fell and throws nothing below the ground', () => {
  const fx = new BattleVfx()
  fx.blast(12, 0, -7, 2, { big: true })
  fx.update(BEAT, camera)
  run(fx, .1)
  const fire = fx.director.systems.get('fire')!, at = fire.object3D.geometry.getAttribute('aOffset')
  assert.ok(fire.activeCount > 10)
  for (let i = 0; i < fire.activeCount; i++) {
    assert.ok(Math.hypot(at.getX(i) - 12, at.getZ(i) + 7) < 3)
    assert.ok(at.getY(i) > 0)
  }
  fx.dispose()
})

test('a paused battle holds its effects still, and what was due comes after the pause', () => {
  const fx = new BattleVfx()
  fx.blast(0, 0, 0, 2)
  fx.update(BEAT, camera)
  const before = alive(fx), later: number[] = []
  fx.after(.1, () => later.push(1))
  for (let i = 0; i < 200; i++) { fx.update(0, camera); fx.shot(1, 'rocket', new Vector3(1, 1, 1), null, 0) }
  assert.equal(alive(fx), before)
  assert.equal(later.length, 0)
  run(fx, .2)
  assert.equal(later.length, 1)
  fx.dispose()
})

test('ribbons follow the shots, stay within their number and are used again', () => {
  const fx = new BattleVfx()
  const volley = (style: string, size: number) => {
    for (let step = 0; step < 6; step++) {
      for (let i = 0; i < size; i++) fx.shot(i, style, new Vector3(i, 1, step), null, BEAT)
      fx.update(BEAT, camera)
    }
    const seen = drawn(fx)
    for (let i = 0; i < size; i++) fx.landed(i)
    run(fx, .6)
    assert.equal(drawn(fx), 0, 'a landed shot takes its ribbon along')
    return seen
  }
  assert.equal(volley('arrow', 60), 16)
  assert.equal(volley('magic', 60), 32)
  const made = ribbons(fx).length
  for (let i = 0; i < 5; i++) volley('cannon', 60)
  assert.equal(ribbons(fx).length, made)
  // A style without a ribbon of its own and no element to colour it has none.
  assert.equal(volley('rat', 3), 0)
  fx.dispose()
})

test('restarting a level wipes every effect, also the ones still to come', () => {
  const fx = new BattleVfx(), later: number[] = []
  fx.quake(0, 0, 4)
  fx.coil(0, 0, 1, 2, '#ffd95a', '#ff9a2e')
  for (let step = 0; step < 4; step++) { fx.shot(7, 'rocket', new Vector3(step, 1, 0), null, BEAT); fx.update(BEAT, camera) }
  fx.after(.05, () => later.push(1))
  assert.ok(alive(fx) && drawn(fx))
  fx.clear()
  fx.update(BEAT, camera)
  assert.deepEqual([alive(fx), drawn(fx)], [0, 0])
  run(fx, .5)
  assert.deepEqual([alive(fx), later.length], [0, 0])
  // The same shot number starts a new ribbon where the new shot is.
  fx.shot(7, 'rocket', new Vector3(50, 1, 0), null, BEAT)
  assert.equal(drawn(fx), 0)
  fx.dispose()
})

test('reduced motion leaves out flashes, glitter and ribbons and keeps a little dust', () => {
  const full = new BattleVfx(), calm = new BattleVfx()
  calm.reduced = true
  for (const fx of [full, calm]) {
    fx.blast(0, 0, 0, 2, { big: true })
    fx.spell(0, 1, 0, '#a24dff')
    fx.slash(0, 1, 0, 1, 0, 2, '#ffffff', '#ffc23e')
    for (let step = 0; step < 4; step++) { fx.shot(1, 'magic', new Vector3(step, 1, 0), null, BEAT); fx.update(BEAT, camera) }
  }
  for (const name of ['bloom', 'flash', 'spark', 'ray', 'mote', 'fire', 'flame']) assert.equal(count(calm, name), 0, name)
  assert.equal(drawn(calm), 0)
  assert.ok(drawn(full) > 0)
  assert.ok(count(calm, 'dust') > 0 && count(calm, 'dust') < count(full, 'dust'))
  full.dispose()
  calm.dispose()
})
