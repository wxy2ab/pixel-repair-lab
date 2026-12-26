// The two errands and the two trials of the lenders of light. Most battles here have neither generals nor camps nor gold: whatever happens
// in them is brought about by the task itself and by the test, so every condition can be looked at on its own.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { unitIndex } from '../src/web/minigames/interstellar-defense/content'
import type { Site } from '../src/web/minigames/interstellar-defense/contest'
import { ESCORT, LIVING } from '../src/web/minigames/interstellar-defense/crowd'
import type { Escort } from '../src/web/minigames/interstellar-defense/escorts'
import { RADIANT } from '../src/web/minigames/interstellar-defense/missions/radiant'
import { Session } from '../src/web/minigames/interstellar-defense/session'
import { capture, read, restore, write } from '../src/web/minigames/interstellar-defense/snapshot'
import { RADIANT_SIDE } from '../src/web/minigames/interstellar-defense/story/side/radiant'
import { planOf } from '../src/web/minigames/interstellar-defense/tasks'
import type { Side } from '../src/web/minigames/interstellar-defense/types'
import { Relay, Witness } from '../src/web/minigames/interstellar-defense/witness'

const HALF = 1 / 60
function quiet(n: number) {
  const plan = planOf(n, 1), [own, foe] = plan.config.sides, still = { gold: 0, eco: 0, ready: [] }
  return new Session({ ...plan, leads: [], config: { ...plan.config, sides: [{ ...own, ...still }, { ...foe, ...still }] } }, 'one')
}
/** Lets time pass. Unless it is asked for them, whoever the task sends against us is gone before he can do anything. */
function run(session: Session, seconds: number, foes = false) {
  const { battle, battle: { crowd } } = session
  for (let k = Math.round(seconds * 30); k > 0 && !session.over; k--) {
    session.step()
    if (!foes) for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === LIVING && crowd.side[i] === 1 && crowd.duty[i] !== ESCORT) crowd.remove(i)
  }
  return battle
}
/** Moves the clock. */
const to = ({ battle }: Session, seconds: number) => { battle.time = seconds; battle.ticks = Math.round(seconds * 30) }
/** Gives a place to a side, as if its party had just taken it. */
const take = ({ battle: { contest } }: Session, site: number, side: Side) => (contest as unknown as { capture(site: Site, side: Side): void }).capture(contest.sites[site], side)
/** The own core will break in the next step. */
const crush = ({ battle }: Session) => { const { core } = battle.sides[0]; battle.plunge(core.x, core.y, 3, 0, 1e7, 1, 'strike', 0) }
const told = ({ ledger }: Session) => ledger.marks.filter(mark => mark.k === 'task').map(mark => `${mark.id}${mark.n}`)
const goals = (session: Session) => session.mission!.goals().map(goal => goal.state)
const spot = (session: Session, key: string) => session.mission!.spots().find(o => o.key === key)
const order = (session: Session, act: string, a?: number) => session.give({ k: 'mission', act, a })
/** Puts a body somewhere on the first road. */
const put = ({ battle: { crowd, field } }: Session, i: number, way: number, aside = 0) => { [crowd.x[i], crowd.y[i]] = field.at(way, aside); crowd.px[i] = crowd.x[i]; crowd.py[i] = crowd.y[i] }
/** Stores a battle and takes it up again: both have to be the same now, and after some more seconds as well. */
function twin(session: Session) {
  const text = write(capture(session)), other = restore(read(text) as never)
  assert.equal(write(capture(other)), text)
  return other
}
const same = (a: Session, b: Session) => { assert.equal(write(capture(b)), write(capture(a))); assert.deepEqual(b.end(), a.end()) }
const ended = (session: Session) => { const end = session.end(); assert.ok(end, 'it is not over yet'); return [end.won, end.why, end.stars] }

// ---- 60 --------------------------------------------------------------------------------------------
interface Pilotage { ship: Escort; waits: number; metres: number }
const pilotage = (session: Session) => session.mission as unknown as Pilotage
/** A ship that has just cast off, and is in a hurry. */
function afloat(...lit: number[]) {
  const session = quiet(60)
  for (const site of lit) take(session, site, 0)
  to(session, 59.9); run(session, .3)
  const { ship } = pilotage(session)
  assert.ok(ship)
  ship.pace = 5
  return session
}

test('60: the ship waits at a dark buoy, loses nothing by it, and crosses once it is lit; stored in between it goes on the same way', () => {
  const a = afloat(2), { crowd } = a.battle, own = pilotage(a)
  for (let k = 0; k < 40 && own.waits < 0; k++) run(a, 1)
  assert.equal(own.waits, 1)
  run(a, 2)
  const { i } = own.ship, [x, y] = [crowd.x[i], crowd.y[i]]
  run(a, 4)
  assert.ok(Math.hypot(crowd.x[i] - x, crowd.y[i] - y) < .5)
  assert.deepEqual(goals(a), ['paused', 'done', 'open', 'open'])
  assert.deepEqual([spot(a, 'span1')!.state, spot(a, 'buoy1')!.state, spot(a, 'ship')!.state], ['active', 'idle', 'idle'])
  const b = twin(a)
  for (const session of [a, b]) { take(session, 5, 0); run(session, 60) }
  same(a, b)
  assert.deepEqual(ended(a), [true, 'done', 3])
  assert.deepEqual(told(a).filter(id => !id.startsWith('wave')), ['lit1', 'sail1', 'passed1', 'moor2', 'lit2', 'go2', 'passed2', 'home1'])
})
test('60: a buoy that goes out in the middle of a span stops the ship right there', () => {
  const session = afloat(2, 5), own = pilotage(session)
  while (!(session.battle.escorts.way(own.ship) > .28)) run(session, .2)
  take(session, 2, 1); run(session, .2)
  assert.deepEqual([own.waits, own.ship.halt], [0, true])
  assert.ok(told(session).includes('dark1'))
  take(session, 2, 0); run(session, .2)
  assert.deepEqual([own.waits, own.ship.halt], [-1, false])
})
test('60: a sunken ship loses at once, and so does a wait that can no longer be made up', () => {
  const sunk = afloat(2, 5)
  sunk.battle.crowd.strike(pilotage(sunk).ship.i, 1e6, 0, 0, 1, -1, 1, 0); run(sunk, .1)
  assert.deepEqual(ended(sunk), [false, 'ship', 0])
  const late = afloat()
  run(late, 20)
  const spare = 270 - pilotage(late).metres / .9 * .96
  to(late, spare - 30); run(late, 1.2)
  assert.ok(told(late).includes('tight1') && !late.over)
  to(late, spare); run(late, 1.2)
  assert.deepEqual(ended(late), [false, 'late', 0])
  assert.ok(late.battle.time < 270)
})
test('60: the last step still counts, the hull decides on the third star, and a lost core goes before everything', () => {
  const arrive = (hull: number, more?: (session: Session) => void) => {
    const session = afloat(2, 5), { crowd } = session.battle, { i } = pilotage(session).ship
    put(session, i, .705, 6); crowd.hp[i] = crowd.max[i] * hull
    to(session, 270 - HALF); more?.(session); run(session, .1)
    return ended(session)
  }
  assert.deepEqual(arrive(.76), [true, 'done', 3])
  assert.deepEqual(arrive(.74), [true, 'done', 2])
  assert.deepEqual(arrive(1, crush), [false, 'core', 0])
  const short = afloat(2, 5)
  put(short, pilotage(short).ship.i, .66, 6); to(short, 270 - HALF); run(short, .1)
  assert.deepEqual(ended(short), [false, 'late', 0])
})

// ---- 61 --------------------------------------------------------------------------------------------
interface Repayment { filled: number; lamps: number[] }
const repayment = (session: Session) => session.mission as unknown as Repayment
test('61: every twenty seconds at the well fill a load, a loss only pauses that, and each shelter is lit once', () => {
  const a = quiet(61), { crowd, field } = a.battle
  assert.deepEqual([order(a, 'light', 0), order(a, 'light', 7), order(a, 'dance', 0)], ['cooling', 'unknown', 'unknown'])
  take(a, 1, 0); run(a, 21)
  assert.equal(repayment(a).filled, 630)
  // Somebody wounded lies near the first shelter, somebody else farther down the road.
  const hurt = crowd.spawn('archer', 0, ...field.at(.22, -9)), far = crowd.spawn('archer', 0, ...field.at(.5, -9))
  crowd.hp[hurt] = crowd.hp[far] = crowd.max[hurt] * .1; run(a, .04)
  assert.deepEqual([order(a, 'light', 0), order(a, 'light', 0), order(a, 'light', 1)], [null, 'done', 'cooling'])
  assert.ok(Math.abs(crowd.hp[hurt] / crowd.max[hurt] - .6) < .01 && crowd.hp[far] < crowd.max[far] * .11)
  take(a, 1, 1); run(a, 8)
  assert.equal(repayment(a).filled, 631)
  // The list says that it is still there.
  assert.match(a.mission!.goals()[0].text.zh, /21.*还算数/)
  const b = twin(a)
  for (const session of [a, b]) {
    take(session, 1, 0); run(session, 45)
    assert.equal(repayment(session).filled, 1800)
    assert.deepEqual([order(session, 'light', 2), order(session, 'light', 1)], [null, null])
    run(session, .1)
  }
  same(a, b)
  assert.deepEqual(ended(a), [true, 'done', 3])
  assert.deepEqual(told(a), ['well1', 'load1', 'light1', 'cut1', 'well1', 'load2', 'load3', 'light3'].flatMap(id => id === 'light3' ? ['light2', 'light3'] : [id]))
})
test('61: it is lost as soon as the well cannot give enough any more, or when a shelter is still dark at the end', () => {
  const dry = quiet(61)
  to(dry, 179); run(dry, .9)
  assert.equal(dry.over, false)
  run(dry, .3)
  assert.deepEqual(ended(dry), [false, 'late', 0])
  // Two are lit; the third one gets its light at the very last moment, or not at all.
  const last = (at: number, more?: (session: Session) => void) => { const session = quiet(61); take(session, 1, 0); run(session, 60.1); order(session, 'light', 0); order(session, 'light', 1); to(session, at - HALF); more?.(session); run(session, .1); return ended(session) }
  assert.deepEqual(last(240, session => order(session, 'light', 2)), [true, 'done', 2])
  assert.deepEqual(last(240), [false, 'unsent', 0])
  assert.deepEqual(last(240, session => { order(session, 'light', 2); crush(session) }), [false, 'core', 0])
  assert.deepEqual(last(180 - 2 * HALF, session => order(session, 'light', 2)), [true, 'done', 3])
  assert.deepEqual(last(180 + HALF * 2, session => order(session, 'light', 2)), [true, 'done', 2])
})

// ---- 70 --------------------------------------------------------------------------------------------
interface SecondWatch { tower: number; sentBack: number; touched: boolean }
const watch = (session: Session) => session.mission as unknown as SecondWatch
const lighthouse = (session: Session) => session.battle.structById(watch(session).tower)!
/** Lets a mirror guard send so many shots back, as far as the books are concerned. */
function mirrored(session: Session, shots: number) {
  const { battle, battle: { crowd, field } } = session, j = crowd.spawn('mirror', 0, ...field.at(.1))
  for (let n = 0; n < shots; n++) battle.witness!.reflected(j, -1)
}
class Count extends Witness { sent = 0; constructor(private readonly session: Session) { super() } override reflected(j: number) { const { crowd } = this.session.battle; if (crowd.side[j] === 0 && crowd.type[j] === unitIndex.get('mirror')) this.sent++ } }

test('70: only shots that mirror guards have really sent back are counted', () => {
  const session = quiet(70), { battle } = session, count = new Count(session)
  ;(battle.witness as Relay).ears = [...(battle.witness as Relay).ears, count]
  const [ax, ay] = battle.field.at(.4), [bx, by] = battle.field.at(.5)
  battle.deploy(0, [{ unit: 'mirror', count: 8 }], ax, ay, 3); battle.deploy(1, [{ unit: 'nailer', count: 8 }], bx, by, 3)
  run(session, 14, true)
  assert.ok(count.sent > 0, 'nothing has been sent back')
  assert.equal(watch(session).sentBack, count.sent)
})
test('70: the brink flickers seven seconds before the shades land right there; stored among them it goes on the same way', () => {
  const a = quiet(70), { crowd } = a.battle
  to(a, 42.9); run(a, .05)
  assert.equal(spot(a, 'flank'), undefined)
  run(a, .2)
  const flank = spot(a, 'flank')!
  assert.ok(flank && flank.share! < .1)
  run(a, 6.9, true)
  const shades = Array.from({ length: crowd.top }, (_, i) => i).filter(i => crowd.alive[i] === LIVING && crowd.side[i] === 1 && crowd.type[i] === unitIndex.get('shade'))
  assert.equal(shades.length, 5)
  for (const i of shades) assert.ok(Math.hypot(crowd.x[i] - flank.x, crowd.y[i] - flank.y) < 4)
  run(a, 3, true)
  const b = twin(a)
  for (const session of [a, b]) run(session, 10, true)
  same(a, b)
  assert.ok(watch(a).touched && lighthouse(a).hp < lighthouse(a).max)
  assert.equal(goals(a).at(-1), 'lost')
})
test('70: the watch is won with ten shots and lost with nine, a blow at close quarters costs the third star, and no other lighthouse counts', () => {
  const finish = (shots: number, more?: (session: Session) => void) => { const session = quiet(70); mirrored(session, shots); more?.(session); to(session, 210 - HALF); run(session, .1); return ended(session) }
  const hit = (unit: string, amount: number) => (session: Session) => session.battle.batter(lighthouse(session), amount, 1, unitIndex.get(unit)!)
  assert.deepEqual(finish(10), [true, 'done', 3])
  assert.deepEqual(finish(9), [false, 'mirrors', 0])
  assert.deepEqual(finish(10, hit('nailer', 5000)), [true, 'done', 3])
  assert.deepEqual(finish(10, hit('shade', 5)), [true, 'done', 2])
  assert.deepEqual(finish(10, session => { const { x, y } = lighthouse(session); hit('nailer', 1e6)(session); session.battle.erect(0, 'lighthouse', x, y, 2.8, 9000, { frail: true }) }), [false, 'lighthouse', 0])
  assert.deepEqual(finish(10, crush), [false, 'core', 0])
  const early = quiet(70)
  mirrored(early, 12); run(early, .1); hit('nailer', 1e6)(early); run(early, .1)
  assert.deepEqual(ended(early), [false, 'lighthouse', 0])
})

// ---- 71 --------------------------------------------------------------------------------------------
interface Homecoming { racks: number[]; ships: { i: number; id: number; state: string }[] }
const homecoming = (session: Session) => session.mission as unknown as Homecoming
const silence = (session: Session, k: number) => session.battle.batter(session.battle.structById(homecoming(session).racks[k]), 1e6, 0)
/** Both racks stand, or have been destroyed, and both ships are in the air. */
function convoy(down: number, at = 100) {
  const session = quiet(71)
  run(session, .1); to(session, 85); run(session, .1)
  for (let k = 0; k < down; k++) silence(session, k)
  assert.deepEqual([order(session, 'launch', 0), order(session, 'launch', 1)], [null, null])
  to(session, at); run(session, .1)
  return session
}
const land = (session: Session, k: number) => put(session, homecoming(session).ships[k].i, .63), sink = (session: Session, k: number) => session.battle.crowd.strike(homecoming(session).ships[k].i, 1e6, 0, 0, 1, -1, 1, 0)

test('71: the racks come in two batches, the ships leave on the word or by themselves, and nobody can call them twice', () => {
  const a = quiet(71)
  run(a, .1)
  assert.equal(a.battle.structs.filter(s => s.side === 1 && s.def?.id === 'flak').length, 1)
  assert.equal(spot(a, 'rack1')!.struct, undefined)
  to(a, 85); run(a, .1)
  assert.equal(a.battle.structs.filter(s => s.side === 1 && s.def?.id === 'flak').length, 2)
  assert.deepEqual([order(a, 'launch', 1), order(a, 'launch', 1), order(a, 'launch', 2), order(a, 'leave')], [null, 'done', 'unknown', 'after'])
  run(a, .5)
  const b = twin(a)
  for (const session of [a, b]) { silence(session, 0); silence(session, 1); run(session, 4); to(session, 130); run(session, 1); land(session, 0); land(session, 1); run(session, .2) }
  same(a, b)
  assert.deepEqual(ended(a), [true, 'done', 3])
  assert.deepEqual(told(a).filter(id => !id.startsWith('crews')), ['rack1', 'rack2', 'launch2', 'silent1', 'silent2', 'launch1', 'home1', 'home2'])
})
test('71: the ships lie at the pier from the start, stay there until they are sent, and can be lost there', () => {
  const session = quiet(71), { crowd } = session.battle, [{ i }] = homecoming(session).ships, [x, y] = [crowd.x[i], crowd.y[i]]
  assert.deepEqual([spot(session, 'ship0')!.body, spot(session, 'ship0')!.state, spot(session, 'ship0')!.act!.ready], [i, 'idle', true])
  run(session, 5)
  assert.ok(Math.hypot(crowd.x[i] - x, crowd.y[i] - y) < .5)
  assert.equal(order(session, 'launch', 0), null)
  run(session, 5)
  assert.ok(Math.hypot(crowd.x[i] - x, crowd.y[i] - y) > 3)
  sink(session, 1); run(session, .1)
  assert.deepEqual([homecoming(session).ships[1].state, order(session, 'launch', 1), goals(session).at(-1), spot(session, 'ship1')], ['lost', 'done', 'lost', undefined])
})
test('71: one ship is enough, but the other one is waited for until it is home, lost, late or left behind', () => {
  const lost = convoy(2)
  land(lost, 0); run(lost, 1)
  assert.equal(lost.over, false)
  sink(lost, 1); run(lost, .1)
  assert.deepEqual(ended(lost), [true, 'done', 2])
  const late = convoy(2)
  land(late, 1); run(late, .1); to(late, 240 - HALF); run(late, .1)
  assert.deepEqual(ended(late), [true, 'done', 2])
  const left = convoy(2)
  land(left, 1); run(left, .1)
  assert.equal(order(left, 'leave'), null)
  run(left, .1)
  assert.deepEqual(ended(left), [true, 'done', 2])
})
test('71: both ships down, a rack that still stands and nobody at home by the curfew are three ways to lose', () => {
  const sunk = convoy(2)
  sink(sunk, 0); run(sunk, .1); sink(sunk, 1); run(sunk, .1)
  assert.deepEqual(ended(sunk), [false, 'ships', 0])
  const standing = convoy(1)
  land(standing, 0); land(standing, 1); run(standing, .1)
  assert.equal(standing.over, false)
  to(standing, 240 - HALF); run(standing, .1)
  assert.deepEqual(ended(standing), [false, 'racks', 0])
  const nobody = convoy(2, 240 - HALF)
  assert.deepEqual(ended(nobody), [false, 'late', 0])
  // In the very last step: the last rack falls and a ship comes home, and in the same one the core breaks.
  const finish = (more?: (session: Session) => void) => { const session = convoy(1, 200); land(session, 0); to(session, 240 - HALF); silence(session, 1); more?.(session); run(session, .1); return ended(session) }
  assert.deepEqual(finish(), [true, 'done', 2])
  assert.deepEqual(finish(crush), [false, 'core', 0])
})

// ---- all four --------------------------------------------------------------------------------------
test('the names are those of the levels, and the story speaks of nothing the tasks do not know', () => {
  const source = readFileSync('src/web/minigames/interstellar-defense/missions/radiant.ts', 'utf8')
  assert.deepEqual(RADIANT.map(def => def.n), [60, 61, 70, 71])
  for (const def of RADIANT) {
    const level = JSON.parse(readFileSync(`levels/minigames/interstellar-defense/${def.n}.json`, 'utf8')) as { title: { zh: string; en: string } }, script = RADIANT_SIDE.find(o => o.n === def.n)!
    assert.deepEqual({ ...def.name }, level.title)
    const session = quiet(def.n), keys = new Set(session.mission!.spots().map(o => o.key))
    run(session, .1)
    for (const line of script.brief) if (typeof line.look === 'object' && 'spot' in line.look) assert.ok(keys.has(line.look.spot) || line.look.spot === 'ship', `${def.n}: ${line.look.spot}`)
    for (const call of script.calls) if (call.when.on === 'task') assert.ok(source.includes(`tell('${call.when.id}'`) || source.includes(`'${call.when.id}'`), `${def.n}: ${call.when.id}`)
    for (const why of Object.keys(def.ends)) if (why !== 'done') assert.ok(script.lost[why], `${def.n} says nothing about ${why}`)
    assert.ok(script.lost.core && script.lost.any)
    assert.ok(session.mission!.goals().length <= 4)
  }
})
