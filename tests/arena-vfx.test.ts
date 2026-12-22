import assert from 'node:assert/strict'
import test, { type TestContext } from 'node:test'
import { Mesh, PerspectiveCamera, Texture, TextureLoader, type InstancedBufferGeometry, type Vector3 } from 'three'
import type { ArenaActor, ArenaEvent } from '../src/shared/advanced'
import { arenaShotImpactMs, arenaTurnTiming, type ArenaAttackSpeed, type ArenaTurnMotion } from '../src/web/arenaTurnMotion'
import { createArenaPulses } from '../src/web/station3d/arenaPulses'

const shot: ArenaEvent = {
  action: 'shoot', direction: 'right', actorId: 'player', targetId: 'bell', damage: 1,
  path: [2, 3, 4, 5].map(x => ({ x, y: 1 })),
}

function motion(events: ArenaEvent[], hp = 1, speed: ArenaAttackSpeed = 1): ArenaTurnMotion {
  const from: ArenaActor[] = ['player', 'bell', 'blue'].map((id, i) => ({ id, x: 1 + i * 4, y: 1, score: 0, hp: 2 }))
  const to = from.map(actor => actor.id === 'bell' ? { ...actor, hp } : actor)
  return { from, to, events, turn: 1, startedAt: 0, ...arenaTurnTiming(events, to, speed) }
}

function setup(t: TestContext) {
  // Only the atlas needs a DOM. Exercise the actual arena meshes and particle buffers.
  t.mock.method(TextureLoader.prototype, 'load', () => new Texture())
  const volley = createArenaPulses(new PerspectiveCamera())
  t.after(() => volley.dispose())
  const batch = (name: string) => (volley.group.getObjectByName('arena-' + name) as Mesh<InstancedBufferGeometry>).geometry
  const at = (turn: ArenaTurnMotion, elapsed: number, reduced = false) => volley.draw(turn, elapsed,
    (id: string, out: Vector3) => out.set(id === 'player' ? 1.33 : 8.67, .55, 1.06), reduced)
  return { volley, batch, at }
}

test('pulse follows the wrist, holds on the volley clock and lands only at contact at all three speeds', t => {
  const { volley, batch, at } = setup(t)
  for (const speed of [.5, 1, 2] as const) {
    const turn = motion([shot], 1, speed)
    const before = structuredClone(turn)
    volley.prepare(turn)
    const flash = batch('flash'), trace = batch('trace'), sparks = batch('sparks')
    at(turn, turn.fireAtMs - 1)
    assert.equal(flash.instanceCount + trace.instanceCount, 0)
    at(turn, turn.fireAtMs)
    assert.ok(flash.instanceCount > 0)
    assert.ok(Math.abs(flash.getAttribute('aOffset').getX(0) - 1.33) < .1)
    const halfway = turn.fireAtMs + 750 / speed
    at(turn, halfway)
    assert.ok(trace.instanceCount > 0)
    const wake = trace.getAttribute('aOffset')
    assert.ok(wake.getX(0) > 1.33 && wake.getX(0) < 3.2)
    const held = [trace.instanceCount, wake.getX(0)]
    at({ ...turn, heldAt: halfway }, halfway)
    assert.deepEqual([trace.instanceCount, wake.getX(0)], held)
    const hit = arenaShotImpactMs(turn, shot)
    at(turn, hit - 1)
    assert.equal(sparks.instanceCount, 0)
    at(turn, hit)
    assert.ok(sparks.instanceCount > 0)
    assert.ok(Math.abs(sparks.getAttribute('aOffset').getX(0) - 4.83) < .1)
    at(turn, turn.durationMs - 1)
    assert.equal(trace.instanceCount + sparks.instanceCount + batch('burst').instanceCount, 0)
    assert.deepEqual(turn, before)
  }
})

test('a shield reflects blue sparks, a miss has no hit and rewinding or reducing motion clears particles', t => {
  const { volley, batch, at } = setup(t)
  const turn = motion([{ ...shot, damage: 0, absorbed: 1 }], 2)
  const hit = arenaShotImpactMs(turn, shot)
  volley.prepare(turn)
  at(turn, hit)
  const sparks = batch('sparks')
  const colors = sparks.getAttribute('aColor')
  assert.ok(sparks.instanceCount && colors.getZ(0) > colors.getX(0))
  at(turn, hit, true)
  at(turn, hit)
  assert.equal(sparks.instanceCount, 0)
  at(turn, turn.fireAtMs)
  assert.ok(batch('flash').instanceCount > 0)
  at(turn, 0)
  assert.equal(batch('flash').instanceCount + sparks.instanceCount, 0)
  const miss = motion([{ ...shot, targetId: undefined, damage: undefined }], 2)
  volley.prepare(miss)
  at(miss, hit)
  assert.equal(sparks.instanceCount, 0)
  assert.equal(batch('flash').instanceCount, 0)
})

test('two lethal contacts on one chassis produce one discharge and clear on a board change', t => {
  const { volley, batch, at } = setup(t)
  const other: ArenaEvent = { ...shot, actorId: 'blue', direction: 'left', path: [...shot.path!].reverse().map(p => ({ x: p.x + 3, y: p.y })) }
  const turn = motion([shot, other], 0)
  volley.prepare(turn)
  const hit = arenaShotImpactMs(turn, shot)
  at(turn, hit)
  const burst = batch('burst')
  assert.equal(burst.instanceCount, 0)
  at(turn, hit + turn.shutdownMs * .36)
  const count = burst.instanceCount
  assert.ok(count > 0)
  at(turn, hit + turn.shutdownMs * .37)
  assert.equal(burst.instanceCount, count)
  const single = motion([shot], 0)
  volley.prepare(single)
  at(single, hit + single.shutdownMs * .36)
  assert.equal(batch('burst').instanceCount, count)
  volley.prepare()
  assert.equal(burst.instanceCount, 0)
  assert.equal(volley.group.children.length, 0)
})

test('pickup particles require a successful collection and include each opened gate', t => {
  const { volley, batch, at } = setup(t)
  const take: ArenaEvent = { actorId: 'player', action: 'pick', itemId: 'switch', opened: [{ x: 6, y: 3 }] }
  for (const blocked of [true, false]) {
    const turn = motion([{ ...take, blocked }])
    volley.prepare(turn)
    at(turn, 0)
    const motes = batch('motes')
    assert.equal(motes.instanceCount > 0, !blocked)
    if (!blocked) {
      const x = Array.from({ length: motes.instanceCount }, (_, i) => motes.getAttribute('aOffset').getX(i))
      assert.ok(x.some(v => Math.abs(v - 1) < .55) && x.some(v => Math.abs(v - 6) < .55))
    }
  }
})
