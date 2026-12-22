import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { OrthographicCamera, Scene, type InstancedBufferGeometry, type Mesh } from 'three'
import { runFerryRace } from '../src/engine/ferryRace'
import { runProgram } from '../src/engine/run'
import { cardsToPython } from '../src/shared/cards'
import { initialFerryLayout } from '../src/shared/ferry'
import type { GridLevel } from '../src/shared/types'
import { createFerryTimeline, crossingOutcome, type FerryFrame } from '../src/web/ferryFx'
import { createFerryVfx } from '../src/web/station3d/ferryVfx'

const level = (file: string): GridLevel => JSON.parse(readFileSync(new URL('../levels/' + file + '.json', import.meta.url), 'utf8'))
const first = level('1975-ferry-crossing'), second = level('1976-ferry-early-pulse')
const race = level('1977-ferry-robot-race')
if (race.ferry?.kind !== 'race') throw new Error('Expected a ferry race')
const layout = race.ferry.solutionLayout
const dock = (room: GridLevel) => room.objectives.find(goal => goal.type === 'exit')!
const solution = (room: GridLevel) => cardsToPython(room.cards, room.solutionCards)

function crossing(room: GridLevel, source: string): FerryFrame[] {
  const run = runProgram(room, source)
  const start: FerryFrame = { mode: 'crossing', dock: dock(room), paused: true, turn: 0, player: room.start }
  return [start, ...run.frames.map(({ action, state }, i) => ({
    ...start, player: state.player, turn: state.turn, hazards: state.devices?.hazards,
    waiting: action === 'wait', outcome: crossingOutcome(run, i),
  }))]
}

test('waiting reveals only the live bridge cells on each firing turn and ends with a missed ferry', () => {
  for (const room of [first, second]) {
    const timeline = createFerryTimeline(210)
    const turns = []
    for (const frame of crossing(room, 'for i in range(8):\n    wait()')) {
      const now = frame.turn * 500
      timeline.prepare(frame, now)
      const { pulses, bursts, departed } = timeline.sample(now)
      if (pulses.length) {
        turns.push(frame.turn)
        assert.deepEqual(pulses, [{ from: { x: 4.68, y: 1 }, to: { x: 1.62, y: 1 }, progress: 0 }])
        assert.equal(timeline.sample(now + 300).pulses[0].progress, 1)
      }
      assert.equal(departed, frame.turn === 8)
      assert.deepEqual(bursts.map(b => b.kind), !frame.turn ? [] : departed ? ['miss'] : ['wait'])
    }
    assert.deepEqual(turns, room === first ? [2, 6] : [1, 5])
  }
})

test('the carried route boards after the last step on the first bridge but is hit on the second', () => {
  const timeline = createFerryTimeline(210)
  const route = solution(first)
  const safe = crossing(first, route), unsafe = crossing(second, route)
  timeline.prepare(safe[6], 0)
  timeline.prepare(safe[7], 500)
  assert.deepEqual(timeline.sample(600).bursts.map(b => b.kind), ['step'])
  assert.deepEqual(timeline.sample(800).bursts.map(b => [b.kind, b.x, b.y]), [['board', 5, 2]])
  timeline.prepare(unsafe[4], 900)
  assert.deepEqual(timeline.sample(900).bursts, [])
  timeline.prepare(unsafe[5], 1000)
  assert.deepEqual(timeline.sample(1010).bursts, [])
  timeline.prepare(unsafe[5], 1050)
  assert.deepEqual(timeline.sample(1100).bursts.map(b => [b.kind, b.x, b.y]), [['hit', 4, 1]])
  assert.equal(timeline.sample(1600).moving, false)
  assert.equal(timeline.sample(1600).seconds, 0)
})

test('resetting a failed first move clears the collision even though the turn stays zero', () => {
  const timeline = createFerryTimeline(210)
  const [start, blocked] = crossing(first, 'move("left")')
  timeline.prepare(start, 0)
  timeline.prepare(blocked, 100)
  assert.deepEqual(timeline.sample(120).bursts.map(b => b.kind), ['blocked'])
  timeline.prepare(start, 140)
  assert.deepEqual(timeline.sample(140).bursts, [])
})

test('each racer picks up the batteries in its own order and sees its own result at departure', () => {
  const result = runFerryRace(race, layout, solution(race))
  const edit: FerryFrame = { mode: 'edit', dock: dock(race), player: race.start, paused: true, turn: 0, layout }
  for (const side of ['player', 'bot'] as const) {
    const timeline = createFerryTimeline(0)
    timeline.prepare({ ...edit, layout: initialFerryLayout(race) }, 0)
    timeline.prepare(edit, 10)
    const placed = timeline.sample(20).bursts
    assert.deepEqual(placed.map(b => [b.kind, b.x, b.y]), [['wall', 4, 2], ['place', 2, 1], ['place', 1, 3]])
    const arrival = side === 'player' ? result.playerArrival : result.botArrival
    const events = result.frames.flatMap(frame => {
      const { turn } = frame, { player, items } = frame[side]
      const now = 30 + turn * 500
      timeline.prepare({ ...edit, mode: 'race', turn, player, items, rival: side === 'bot',
        outcome: arrival !== undefined && turn >= arrival ? 'board' : turn === result.deadline ? 'miss' : undefined }, now)
      return timeline.sample(now).bursts.filter(b => b.kind !== 'step').map(b => [turn, b.kind, b.x, b.y])
    })
    assert.deepEqual(events, side === 'player'
      ? [[3, 'pick', 1, 3], [7, 'pick', 2, 1], [11, 'board', 5, 2]]
      : [[2, 'pick', 2, 1], [6, 'pick', 1, 3], [11, 'miss', 5, 2]])
  }
})

test('GameFactory freezes the landing, clears impact sparks on rewind and disposes the geometry', t => {
  const scene = new Scene(), fx = createFerryVfx(new OrthographicCamera(), 210)
  scene.add(fx.container)
  const batch = (name: string) => (fx.container.getObjectByName('ferry-' + name) as Mesh<InstancedBufferGeometry>).geometry
  const foam = batch('foam'), sparks = batch('sparks')
  let disposed = false
  foam.addEventListener('dispose', () => { disposed = true })
  t.after(() => { fx.dispose(); assert.ok(disposed); assert.equal(scene.children.length, 0) })
  const [start, step, hit] = crossing(first, 'move("right")\nmove("up")')
  function show(ferry: FerryFrame, now: number) {
    fx.prepare({ ferry, tiles: first.tiles, playerPosition: ferry.player, opponents: [], items: [] }, now)
    return fx.draw(now)
  }
  assert.equal(show({ ...start, paused: false }, 0), true)
  assert.equal(show(start, 200), false)
  assert.ok(foam.instanceCount > 0)
  const positions = () => foam.getAttribute('aOffset').array.slice(0, foam.instanceCount * 3)
  const saved = positions()
  fx.draw(600)
  assert.deepEqual(positions(), saved)
  show(step, 700)
  show(hit, 1200)
  assert.equal(batch('ring').instanceCount, 0)
  fx.draw(1450)
  assert.ok(batch('ring').instanceCount > 0)
  assert.ok(sparks.instanceCount > 0)
  assert.equal(show(start, 1500), false)
  assert.equal(sparks.instanceCount, 0)
  fx.clear()
  assert.equal(fx.draw(1600), false)
  assert.equal(foam.instanceCount, 0)
})
