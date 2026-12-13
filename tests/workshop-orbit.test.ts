import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import test from 'node:test'
import { orbitControls, orbitExample, runOrbit } from '../src/shared/workshops/orbit'
import type { WorkshopLevel } from '../src/shared/workshops/types'

const delivery = { wait: 4, station: 9, reach: 9, phase: 196 }

test('one circuit takes 8 ticks at radius 4 and 27 ticks at radius 9', () => {
  for (const [radius, ticks] of [[4, 8], [9, 27]]) {
    const { frames, passed } = runOrbit({ radius, ticks, goal: 359 })
    assert.ok(passed, 'the receiving zone spans the 360° boundary')
    assert.equal(frames[4].angle, 90)
    assert.equal(frames.at(-1)!.angle, 0)
    assert.ok(!runOrbit({ radius, ticks, goal: 358 }).passed)
    assert.match(orbitExample(frames[4], 'zh').code, new RegExp('ticks = ' + ticks / 4))
  }
})

test('outward transfer covers one half ellipse, faster at the inner end', () => {
  const { frames, passed } = runOrbit(delivery)
  assert.ok(passed)
  const leg = frames.filter(f => f.phase !== 'wait')
  assert.equal(leg[0].time, 4)
  assert.equal(leg[0].angle, 180)
  const end = leg.at(-1)!
  assert.equal(end.phase, 'arrival')
  assert.ok(Math.abs(end.time - 4 - 6.5 ** 1.5 / 2) < 1e-10)
  assert.ok(Math.abs(end.ship.x - 9) < 1e-10)
  assert.ok(Math.abs(end.ship.y) < 1e-10)
  const radii = leg.map(f => Math.hypot(f.ship.x, f.ship.y))
  assert.ok(radii.every((r, i) => !i || r > radii[i - 1]))
  const step = (i: number) => Math.hypot(leg[i].ship.x - leg[i - 1].ship.x, leg[i].ship.y - leg[i - 1].ship.y)
  assert.ok(step(1) > step(leg.length - 1))
  assert.ok(!runOrbit({ ...delivery, wait: 3 }).passed)
  assert.ok(!runOrbit({ ...delivery, reach: 8 }).passed)
  assert.match(orbitExample(end, 'en').code, /station = \(196 \+ 360/)
})

test('malformed and mixed flight plans fail before simulation', () => {
  for (const patch of [{ phase: 360 }, { reach: 4 }, { wait: 1.5 }, { station: 10 }]) {
    assert.throws(() => runOrbit({ ...delivery, ...patch }))
  }
  assert.throws(() => runOrbit({ ...delivery, radius: 8 }))
  assert.throws(() => runOrbit({ radius: 0, ticks: 3, goal: 0 }))
  assert.throws(() => runOrbit({ radius: 4, ticks: 3 }))
})

test('orbit lessons offer valid controls and one solution per graded task', () => {
  const dir = new URL('../levels/', import.meta.url)
  const levels: WorkshopLevel[] = readdirSync(dir).filter(f => /^96\d\d-orbit-/.test(f))
    .map(f => JSON.parse(readFileSync(new URL(f, dir), 'utf8'))).filter(l => l.kind === 'workshop')
  assert.equal(levels.length, 7)
  for (const { id, workshop: { initial, controls, solution } } of levels) {
    let rows = [initial]
    for (const { key, options } of controls) {
      assert.ok(orbitControls.includes(key))
      rows = rows.flatMap(row => options.map(option => ({ ...row, [key]: option.value })))
    }
    assert.ok(rows.length <= 256)
    const valid = rows.filter(row => runOrbit(row).passed)
    if (solution) {
      assert.ok(!runOrbit(initial).passed, id)
      assert.deepEqual(valid, [{ ...initial, ...solution }], id)
    }
  }
})
