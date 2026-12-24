import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { Commander } from '../src/web/minigames/star-claw/commander'
import { UNITS } from '../src/web/minigames/star-claw/content'
import { FRONT, HOLD } from '../src/web/minigames/star-claw/crowd'
import { Battle } from '../src/web/minigames/star-claw/engine'
import { between, depth, distance, FLAT, gaze, lasting, Pilot, plan, position, tallOf, TILT, turned, VIEWS, type Eye } from '../src/web/minigames/star-claw/lens'
import { H, MAPS, W } from '../src/web/minigames/star-claw/maps'

const FLAT_EYE: Eye = { x: W / 2, y: H / 2, high: 0, span: 140, pitch: TILT, yaw: 0, roll: 0, fov: FLAT }
/** A battle that has been going on for a while between two generals. */
function fight(seconds: number, map = 'rift', layout = 0) {
  const battle = new Battle({ map, layout, sides: [{ race: 'human', gold: 320, eco: 1 }, { race: 'swarm', gold: 320, eco: 1 }] }, 5), generals = ([0, 1] as const).map(side => new Commander(battle, side, { wit: 1, seed: side }))
  while (battle.time < seconds && battle.winner === null) { for (const general of generals) general.update(); battle.step() }
  return battle
}
const near = (a: number, b: number, off: number, what: string) => assert.ok(Math.abs(a - b) <= off, `${what}: ${a} instead of ${b}`)

test('the round of the drone starts and ends at home, comes past every place, and never makes anybody dizzy', () => {
  for (const { id } of MAPS) for (const layout of [0, 5, 11]) for (const side of [0, 1] as const) {
    const battle = new Battle({ map: id, layout, sides: [{ race: 'human', gold: 0, eco: 0 }, { race: 'swarm', gold: 0, eco: 0 }] }, 3), round = plan(battle, side), last = round.x.length - 1, where = `${id} ${layout}, side ${side}`
    const closest = (x: number, y: number) => { let best = Infinity; for (let i = 0; i <= last; i++) best = Math.min(best, Math.hypot(round.x[i] - x, round.y[i] - y)); return best }
    const [home, foe] = [battle.field.cores[side], battle.field.cores[1 - side]]
    for (const i of [0, last]) assert.ok(Math.hypot(round.x[i] - home[0], round.y[i] - home[1]) < 32, `${where}: begins and ends at home`)
    assert.ok(closest(foe[0], foe[1]) < 26, `${where}: sees the core of the enemy`)
    for (const site of battle.contest.sites) { assert.ok(closest(site.x, site.y) < 13, `${where}: comes past ${site.def.id}`); assert.ok(round.sights.some(o => o.what === site.index), `${where}: tells of ${site.def.id}`) }
    assert.ok(round.sights.some(o => o.what === 'front'), `${where}: flies over the front`)
    assert.deepEqual([round.sights[0].what, round.sights.at(-1)!.what], ['home', 'home'])
    const seconds = lasting(round)
    assert.ok(seconds > 35 && seconds < 80, `${where}: takes ${seconds.toFixed(0)} s`)
    for (let i = 0; i <= last; i++) {
      assert.ok(round.high[i] > 8, `${where}: ${round.high[i]} m high`)
      assert.ok(round.x[i] > -30 && round.x[i] < W + 30 && round.y[i] > -30 && round.y[i] < H + 30, `${where}: stays near the field`)
      // An entry stands for a metre and a half; more than some 45 degrees in a second would be too much.
      if (i) assert.ok(Math.abs(round.yaw[i] - round.yaw[i - 1]) / 1.5 * round.pace[i] < .8, `${where}: turns too quickly at ${i}`)
    }
  }
})

test('one view turns smoothly into another, the short way round', () => {
  const a: Eye = { x: 10, y: 20, high: 0, span: 140, pitch: TILT, yaw: 3, roll: 0, fov: FLAT }, b: Eye = { x: 90, y: 60, high: 3, span: 20, pitch: .5, yaw: -3, roll: .1, fov: 1 }
  for (const [t, end] of [[0, a], [1, b]] as const) { const seen = between(a, b, t); for (const key of ['x', 'y', 'high', 'span', 'pitch', 'roll', 'fov'] as const) near(seen[key], end[key], 1e-6, key); near(turned(seen.yaw, end.yaw), 0, 1e-6, 'yaw') }
  assert.equal(depth(a), 0)
  let before = a
  for (let k = 1; k <= 60; k++) {
    const now = between(a, b, k / 60)
    assert.ok(Math.abs(now.yaw - before.yaw) < .02, 'never the long way round')
    assert.ok(now.span < before.span && now.fov > before.fov, 'closer and deeper all the time')
    before = now
  }
  // The camera itself, wherever it hangs, looks at the spot in the middle of the picture.
  for (const eye of [a, b, between(a, b, .4)]) { const [px, ph, py] = position(eye), [gx, gh, gy] = gaze(eye), d = distance(eye); near(px + gx * d, eye.x, 1e-3, 'x'); near(ph + gh * d, eye.high, 1e-3, 'high'); near(py + gy * d, eye.y, 1e-3, 'y') }
})

test('the drone flies the whole round by itself and brings back the view it came from', () => {
  const battle = fight(60)
  for (const start of VIEWS) {
    const pilot = new Pilot(battle, 0)
    if (start !== 'chief') pilot.choose(start, FLAT_EYE)
    for (let i = 0; i < 180; i++) pilot.update(1 / 60, FLAT_EYE, 1.6, 1)
    assert.equal(pilot.deep, start !== 'chief')
    pilot.launch(FLAT_EYE)
    let seconds = 0, lowest = Infinity, told = new Set<unknown>()
    while (pilot.flight && seconds < 120) { const eye = pilot.update(1 / 30, FLAT_EYE, 1.6, 1)!; if (seconds > 3) lowest = Math.min(lowest, position(eye)[1]); told.add(pilot.sight); assert.ok(pilot.done >= 0 && pilot.done <= 1); seconds += 1 / 30 }
    assert.ok(seconds > 35 && seconds < 90, `${start}: home after ${seconds.toFixed(0)} s`)
    assert.ok(lowest > 7, `${start}: ${lowest.toFixed(1)} m above the ground`)
    for (const site of battle.contest.sites) assert.ok(told.has(site.index), `${start}: tells of ${site.def.id}`)
    for (let i = 0; i < 240; i++) pilot.update(1 / 60, FLAT_EYE, 1.6, 1)
    assert.equal(pilot.view, start)
    // The commander's picture has no depth and is drawn the usual way.
    assert.equal(pilot.now === null, start === 'chief')
  }
})

test('on the flight one looks around, steers a little and goes home early', () => {
  const battle = fight(30), pilot = new Pilot(battle, 0), step = (n: number) => { let eye: Eye | null = null; for (let i = 0; i < n; i++) eye = pilot.update(1 / 60, FLAT_EYE, 1.6, 1); return eye! }
  pilot.launch(FLAT_EYE); step(200)
  const ahead = step(1).yaw
  pilot.drag(.6, 0, FLAT_EYE)
  assert.ok(Math.abs(turned(ahead, step(1).yaw)) > .5, 'looks to the side')
  step(60); assert.ok(Math.abs(pilot.flight!.turn) > .5, 'and stays that way while the finger is down')
  pilot.release(); step(500); assert.ok(Math.abs(pilot.flight!.turn) < .05, 'then looks ahead again')
  pilot.steer(1, 1); step(120); assert.ok(pilot.flight!.aside > 10 && pilot.flight!.lift > 8); step(600); assert.ok(pilot.flight!.aside <= 24 && pilot.flight!.lift <= 18, 'never leaves the field')
  for (let i = 0; i < 20; i++) pilot.hurry(1.5); assert.equal(pilot.flight!.swift, 3)
  for (let i = 0; i < 20; i++) pilot.zoom(.5); assert.equal(pilot.flight!.swift, .4)
  pilot.land(FLAT_EYE); assert.equal(pilot.flight, null); assert.ok(pilot.deep, 'still on the way down')
  step(240); assert.equal(pilot.now, null); assert.equal(pilot.deep, false)
})

test('the other views stay with the fighting or with one soldier, and any drag gives a free one', () => {
  const battle = fight(100), pilot = new Pilot(battle, 0), step = (n: number) => { let eye: Eye | null = null; for (let i = 0; i < n; i++) eye = pilot.update(1 / 60, FLAT_EYE, 1.6, 1); return eye! }
  pilot.choose('front', FLAT_EYE)
  const front = step(240), way = battle.field.way[(Math.max(0, Math.min(H - 1, front.y | 0))) * W + Math.max(0, Math.min(W - 1, front.x | 0))]
  near(way, battle.front, .2, 'looks at the front')
  pilot.choose('follow', FLAT_EYE); step(120)
  const { crowd } = battle, star = pilot.star
  assert.ok(pilot.following && crowd.side[star] === 0 && crowd.duty[star] !== HOLD)
  assert.ok(UNITS[crowd.type[star]].power >= 1)
  pilot.choose('follow', FLAT_EYE); step(120); assert.notEqual(pilot.star, star, 'choosing it again takes another one')
  // Whoever it follows may fall; it finds another one by itself.
  const lost = pilot.star; crowd.remove(lost); battle.step(); step(200)
  assert.ok(pilot.following, 'follows somebody again')
  pilot.drag(.2, .1, FLAT_EYE); assert.equal(pilot.view, 'free')
  const held = step(60); step(60); near(step(1).x, held.x, 1e-6, 'stays where it was left')
  pilot.swing(.5, .2, FLAT_EYE); near(turned(held.yaw, step(1).yaw), .5, 1e-6, 'turns')
  for (let i = 0; i < 30; i++) pilot.swing(0, .3, FLAT_EYE); assert.ok(step(1).pitch <= 1.35); for (let i = 0; i < 30; i++) pilot.drag(3, 3, FLAT_EYE); const far = step(1); assert.ok(far.x >= -4 && far.x <= W + 4 && far.y >= -4 && far.y <= H + 4, 'and never leaves the field')
  pilot.choose('chief', FLAT_EYE); step(200); assert.equal(pilot.now, null)
})

test('a building in the way: the drone climbs until it can look over the roof, and comes down again', () => {
  const battle = fight(0), pilot = new Pilot(battle, 0), { crowd } = battle, { core } = battle.sides[0]
  for (let i = 0; i < crowd.top; i++) if (crowd.alive[i]) crowd.remove(i)
  const [ax, ay] = battle.field.at(.02), d = Math.hypot(ax - core.x, ay - core.y) || 1, there = (far: number) => [core.x + (ax - core.x) / d * far, core.y + (ay - core.y) / d * far] as const
  const star = crowd.spawn('rifle', 0, ...there(core.r + 2), FRONT, -1)
  crowd.heading[star] = Math.atan2(ay - core.y, ax - core.x); crowd.px[star] = crowd.x[star]; crowd.py[star] = crowd.y[star]
  const step = (n: number) => { let eye: Eye | null = null; for (let i = 0; i < n; i++) eye = pilot.update(1 / 60, FLAT_EYE, 1.6, 1); return eye! }
  pilot.choose('follow', FLAT_EYE)
  const eye = step(200), [x, high, y] = position(eye), share = Math.hypot(core.x - eye.x, core.y - eye.y) / Math.hypot(x - eye.x, y - eye.y)
  assert.equal(pilot.star, star)
  assert.ok(share < 1.3, 'the core really is in the way')
  assert.ok(eye.high + (high - eye.high) * Math.min(1, share) > tallOf(core), `sees over the core: ${high.toFixed(1)} m up`)
  const [fx, fy] = there(60); crowd.x[star] = crowd.px[star] = fx; crowd.y[star] = crowd.py[star] = fy
  assert.ok(position(step(400))[1] < high - 3, 'comes down where nothing is in the way')
})

test('for whoever asked for less motion there are no long moves', () => {
  const pilot = new Pilot(fight(20), 0); pilot.calm = true
  pilot.choose('front', FLAT_EYE); const first = pilot.update(1 / 60, FLAT_EYE, 1.6, 1)!, later = (() => { let eye = first; for (let i = 0; i < 60; i++) eye = pilot.update(1 / 60, FLAT_EYE, 1.6, 1)!; return eye })()
  near(first.span, later.span, 1e-6, 'is there at once'); near(first.pitch, later.pitch, 1e-6, 'and does not sway')
  pilot.choose('chief', FLAT_EYE); assert.equal(pilot.update(1 / 60, FLAT_EYE, 1.6, 1), null)
})

test('sparks shrink with the distance: the line of the shared effects that is replaced for it still exists', () => {
  const render = readFileSync(new URL('../src/web/minigames/star-claw/render.ts', import.meta.url), 'utf8'), phrase = render.match(/export const SPECK = \['([^']+)'/)![1]
  assert.ok(readFileSync(new URL('../src/web/minigames/dragon-claw/fx.ts', import.meta.url), 'utf8').includes(phrase), phrase)
})
