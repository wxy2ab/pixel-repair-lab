import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import test from 'node:test'
import { runTraffic } from '../src/shared/workshops/traffic'
import type { Settings, WorkshopLevel } from '../src/shared/workshops/types'

test('traffic serves the oldest van first and charges only those left in line', () => {
  const { frames } = runTraffic({ scenario: 1, cycle: 4, green: 3, offset: 0 })
  assert.deepEqual(frames[0].a.main, ['M1', 'M2'])
  assert.deepEqual(frames.slice(1, 5).map(frame => frame.a.crossing), ['M1', 'M2', 'M3', 'A1'])
  assert.deepEqual(frames.slice(0, 5).map(frame => frame.wait), [0, 2, 4, 5, 5])
  assert.deepEqual(frames[1].a.side, ['A1'])
  assert.deepEqual(frames[4].a.side, [])
  assert.equal(frames.at(-1)?.delivered, 8)
})

test('offsetting the second light by travel time keeps the convoy moving', () => {
  const options = { scenario: 4, cycle: 4, green: 2, offset: 0 }
  const sync = runTraffic(options).frames
  const wave = runTraffic({ ...options, offset: 2 }).frames
  assert.equal(wave[1].a.crossing, 'M1')
  assert.equal(wave[1].delivered, 0)
  assert.deepEqual(wave[2].road, [{ van: 'M1', arrives: 3 }, { van: 'M2', arrives: 4 }])
  assert.equal(wave[3].b.crossing, 'M1')
  assert.deepEqual(sync[3].b.main, ['M1'])
  assert.equal(sync.at(-1)?.b.mainWait, 8)
  assert.equal(wave.at(-1)?.b.mainWait, 0)
})

test('night shift rewards lower total waiting even when vans could all arrive on time', () => {
  const options = { scenario: 7, cycle: 4, green: 2, offset: 3 }
  const wave = runTraffic(options)
  const balanced = runTraffic({ ...options, offset: 2 })
  assert.equal(wave.frames.at(-1)?.delivered, 17)
  assert.equal(wave.frames.at(-1)?.b.mainWait, 0)
  assert.equal(wave.frames.at(-1)?.wait, 34)
  assert.equal(wave.passed, false)
  assert.equal(balanced.frames.at(-1)?.wait, 32)
  assert.equal(balanced.passed, true)
})

test('every traffic configuration accounts for each van and preserves cumulative waits', () => {
  const levels = readdirSync('levels').filter(name => /^94\d\d-traffic-.*\.json$/.test(name))
  const labs = levels.map(name => JSON.parse(readFileSync('levels/' + name, 'utf8')) as WorkshopLevel)
    .filter(level => level.kind === 'workshop')
  assert.equal(labs.length, 7)
  for (const { workshop: { initial, controls, solution } } of labs) {
    if (solution) {
      assert.equal(runTraffic(initial).passed, false)
      assert.ok(runTraffic({ ...initial, ...solution }).passed)
    }
    const settings = controls.reduce((items, control) => items.flatMap(values =>
      control.options.map(option => ({ ...values, [control.key]: option.value }))), [initial])
    for (const input of settings) {
      let cumulative = 0
      for (const frame of runTraffic(input).frames.slice(1)) {
        const { a, b, tick, wait, shift, road, delivered } = frame
        const queued = [...a.main, ...a.side, ...b.main, ...b.side]
        const arrived = [...shift.main, ...shift.sideA, ...shift.sideB].filter(time => time <= tick)
        assert.equal(queued.length + road.length + delivered, arrived.length)
        assert.equal(new Set([...queued, ...road.map(trip => trip.van)]).size, queued.length + road.length)
        cumulative += queued.length
        assert.equal(wait, cumulative)
      }
    }
  }
})

test('invalid traffic settings cannot remove all green ticks or invent a junction', () => {
  const input = { scenario: 1, cycle: 4, green: 2, offset: 0 }
  const invalid: Settings[] = [{ cycle: 0 }, { cycle: 3.5 }, { green: 0 }, { green: 4 }, { offset: 1 },
    { scenario: 4, offset: 4 }, { scenario: 8 }, { scenario: 0 }, { limit: 100 }]
  for (const change of invalid) assert.throws(() => runTraffic({ ...input, ...change }))
  assert.throws(() => runTraffic({}))
})
