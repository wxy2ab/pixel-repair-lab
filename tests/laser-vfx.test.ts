import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { OrthographicCamera, Scene, type InstancedBufferGeometry, type Mesh } from 'three'
import { runMirrorRace } from '../src/engine/mirrorRace'
import { runProgram } from '../src/engine/run'
import { initialSnapshot } from '../src/engine/snapshot'
import { cardsToPython } from '../src/shared/cards'
import { mirrorGrid } from '../src/shared/laserTrial'
import type { GridLevel, GridSnapshot } from '../src/shared/types'
import { boardDevice } from '../src/web/gridDeviceDisplay'
import { createLaserTimeline, laserPaths } from '../src/web/laserFx'
import { createLaserVfx } from '../src/web/station3d/laserVfx'
import type { StationFrame } from '../src/web/station3d/types'

const level = (file: string): GridLevel => JSON.parse(readFileSync(new URL('../levels/' + file + '.json', import.meta.url), 'utf8'))
const first = level('1978-laser-shortcut'), second = level('1979-laser-turned-mirror')
const race = level('1980-laser-mirror-race')
if (race.laserTrial?.kind !== 'race') throw new Error('Expected a mirror race')
const layout = race.laserTrial.solutionMirrors, edited = mirrorGrid(race, layout)
function frame(room: GridLevel, state: GridSnapshot = initialSnapshot(room)): StationFrame {
  return {
    tiles: room.tiles, exit: room.objectives.find(goal => goal.type === 'exit'),
    playerPosition: state.player, gridTurn: state.turn, items: [], opponents: [],
    devices: room.devices!.map(d => boardDevice(d, state.devices!, state.turn)), hazards: state.devices!.hazards,
    laserTrial: { mode: room.laserTrial?.kind === 'race' ? 'edit' : 'crossing', paused: false },
  }
}

test('light reaches the last cell edge, including a mirror facing an adjacent wall', () => {
  const points = (room: GridLevel) => laserPaths(frame(room))[0].points.map(p => [p.x, p.y])
  assert.deepEqual(points(first), [[2.32, 3], [4, 3], [4, .5]])
  assert.deepEqual(points(second), [[2.32, 3], [4, 3], [4, 5.5]])
  assert.deepEqual(points(race), [[1.32, 4], [2, 4], [2, 4.5]])
  assert.deepEqual(points(edited), [[1.32, 4], [3, 4], [3, 3], [6.5, 3]])
  const timeline = createLaserTimeline(170)
  timeline.prepare(frame(race), 0)
  timeline.prepare(frame(edited), 200)
  const sample = timeline.sample(250)
  assert.ok(sample.bursts.some(b => b.kind === 'mirror'))
  assert.deepEqual(sample.paths, laserPaths(frame(edited)))
})

test('a key lights the gate once on arrival, and seeking skips old pickups and hits', () => {
  const route = 'move("down")\nmove("down")\nmove("right")\nmove("down")\nmove("up")\nmove("right")\nmove("right")'
  const run = runProgram(second, route)
  assert.equal(run.issue?.code, 'laserHit')
  const at = (i: number): StationFrame => {
    const event = run.frames[i - 1]
    return { ...frame(second, event.state), activity: { token: event, action: 'move', failed: !!event.issue },
      laserTrial: { mode: 'crossing', paused: true, hit: event.issue?.code === 'laserHit' } }
  }
  const timeline = createLaserTimeline(200)
  timeline.prepare(at(3), 0)
  timeline.prepare(at(4), 100)
  assert.deepEqual(timeline.sample(180).bursts, [])
  timeline.prepare(at(4), 300)
  assert.deepEqual(timeline.sample(310).bursts.map(b => [b.kind, b.x, b.y]), [['key', 2, 5], ['door', 6, 4]])
  timeline.prepare(at(7), 330)
  assert.deepEqual(timeline.sample(330).bursts, [])
  timeline.prepare(at(6), 400)
  timeline.prepare(at(7), 500)
  assert.deepEqual(timeline.sample(505).bursts.map(b => [b.kind, b.x, b.y]), [['hit', 4, 4]])
  assert.equal(timeline.sample(1100).moving, false)
})

test('the held bot only sparks on its own impact turn and the player celebrates separately', () => {
  const { frames } = runMirrorRace(race, layout, cardsToPython(race.cards, race.solutionCards))
  for (const side of ['player', 'bot'] as const) {
    const timeline = createLaserTimeline(170)
    const events = frames.flatMap(({ turn, ...states }) => {
      const now = turn * 500
      timeline.prepare({ ...frame(edited, states[side]), gridTurn: turn, playerDown: side === 'bot',
        laserTrial: { mode: 'race', paused: true, hit: side === 'bot' && turn >= 2 } }, now)
      assert.equal(timeline.sample(now).seconds, 0)
      return timeline.sample(now).bursts.map(b => [turn, b.kind, b.x, b.y])
    })
    assert.deepEqual(events, side === 'bot' ? [[2, 'hit', 6, 3]] : [[8, 'exit', 6, 5]])
  }
})

test('GameFactory beams freeze, disappear immediately on cutoff and release their batches', t => {
  const scene = new Scene(), fx = createLaserVfx(new OrthographicCamera(), 210)
  scene.add(fx.container)
  t.after(() => { fx.dispose(); assert.equal(scene.children.length, 0) })
  const batch = (name: string) => (fx.container.getObjectByName('laser-' + name) as Mesh<InstancedBufferGeometry>).geometry
  fx.prepare(frame(first), 0)
  assert.equal(fx.draw(350), true)
  assert.ok(batch('bloom').instanceCount > 0)
  fx.prepare({ ...frame(first), laserTrial: { mode: 'crossing', paused: true } }, 420)
  assert.equal(fx.draw(420), false)
  const paused = () => batch('core').getAttribute('aOffset').array.slice(0, batch('core').instanceCount * 3)
  const saved = paused()
  fx.draw(820)
  assert.deepEqual(paused(), saved)
  fx.prepare(frame(first, runProgram(first, 'move("up")').final), 900)
  assert.equal(fx.draw(910), true)
  assert.equal(batch('bloom').instanceCount, 0)
  assert.equal(batch('ring').instanceCount, 2)
  assert.equal(fx.draw(1700), false)
  assert.equal(batch('sparks').instanceCount, 0)
  fx.prepare(frame(first), 1800)
  assert.equal(fx.draw(1800), true)
  fx.clear()
  assert.equal(fx.draw(2000), false)
  assert.equal(batch('core').instanceCount, 0)
})
