// The two errands and the two trials of the maintenance machines. Most battles here have neither generals nor camps nor gold: whatever
// happens in them is brought about by the task itself and by the test, so every condition can be looked at on its own.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { buildById, unitIndex } from '../src/web/minigames/interstellar-defense/content'
import type { Site } from '../src/web/minigames/interstellar-defense/contest'
import { ESCORT, LIVING } from '../src/web/minigames/interstellar-defense/crowd'
import type { Escort } from '../src/web/minigames/interstellar-defense/escorts'
import { DARK } from '../src/web/minigames/interstellar-defense/missions/dark'
import { Session } from '../src/web/minigames/interstellar-defense/session'
import { capture, read, restore, write } from '../src/web/minigames/interstellar-defense/snapshot'
import { DARK_SIDE } from '../src/web/minigames/interstellar-defense/story/side/dark'
import { planOf } from '../src/web/minigames/interstellar-defense/tasks'
import type { Side } from '../src/web/minigames/interstellar-defense/types'

const HALF = 1 / 60
function quiet(n: number) {
  const plan = planOf(n, 1), [own, foe] = plan.config.sides, still = { gold: 0, eco: 0, ready: [] }
  return new Session({ ...plan, leads: [], config: { ...plan.config, sides: [{ ...own, ...still }, { ...foe, ...still }] } }, 'one')
}
/** Lets time pass. Unless it is asked for them, whoever the task sends against us is gone before he can do anything. */
function run(session: Session, seconds: number, foes = false) {
  const { battle: { crowd } } = session
  for (let k = Math.round(seconds * 30); k > 0 && !session.over; k--) {
    session.step()
    if (!foes) for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === LIVING && crowd.side[i] === 1 && crowd.duty[i] !== ESCORT) crowd.remove(i)
  }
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
function twin(session: Session) {
  const text = write(capture(session)), other = restore(read(text) as never)
  assert.equal(write(capture(other)), text)
  return other
}
const same = (a: Session, b: Session) => { assert.equal(write(capture(b)), write(capture(a))); assert.deepEqual(b.end(), a.end()) }
const ended = (session: Session) => { const end = session.end(); assert.ok(end, 'it is not over yet'); return [end.won, end.why, end.stars] }

// ---- 62 --------------------------------------------------------------------------------------------
interface Rework { machines: { id: number; done: number }[]; bench: number; loading: number }
const rework = (session: Session) => session.mission as unknown as Rework
const YARD = 0, REPAIR = 1200
/** The yard is ours, and this much of the work has been done. */
function yard(first: number, second: number, at = 50) {
  const session = quiet(62)
  take(session, YARD, 0); to(session, at); run(session, .1)
  const { machines } = rework(session)
  machines[0].done = first; machines[1].done = second
  return session
}
const bump = (session: Session, k: number, amount: number) => session.battle.batter(session.battle.structById(rework(session).machines[k].id), amount, 1, unitIndex.get('roller')!)

test('62: repairs pause without the yard and keep what has been done, the order of the two is free, and the carrier comes when it is called', () => {
  const a = quiet(62), own = rework(a)
  run(a, 1)
  assert.deepEqual([own.machines[0].done, goals(a)[0], order(a, 'call')], [0, 'open', 'after'])
  take(a, YARD, 0); run(a, 10)
  const [first] = own.machines, done = first.done
  assert.ok(done > 295 && done <= 300)
  take(a, YARD, 1); run(a, 5)
  assert.equal(first.done, done)
  assert.deepEqual(goals(a), ['open', 'paused', 'open', 'open'])
  take(a, YARD, 0)
  assert.deepEqual([order(a, 'repair', 1), order(a, 'repair', 1), order(a, 'repair', 5)], [null, 'done', 'unknown'])
  run(a, 41)
  assert.deepEqual([own.machines[1].done, own.bench], [REPAIR, 0])
  assert.ok(first.done > done && first.done < REPAIR)
  const b = twin(a)
  for (const session of [a, b]) { run(session, 31); assert.equal(order(session, 'call'), null); assert.equal(order(session, 'call'), 'done'); run(session, 10) }
  assert.equal(a.over, false)
  // The yard is no longer needed once both of them are done.
  for (const session of [a, b]) { take(session, YARD, 1); run(session, 6) }
  same(a, b)
  assert.deepEqual(ended(a), [true, 'done', 3])
  assert.deepEqual(told(a).filter(id => !id.startsWith('claim')), ['yard1', 'cut1', 'yard1', 'fixed1', 'rumble1', 'fixed2', 'loading1'])
})
test('62: the hull is mended along with the repair, and a hit only costs the third star while the carrier is on its way', () => {
  const session = yard(REPAIR, REPAIR - 30), { battle } = session, own = rework(session)
  assert.equal(order(session, 'repair', 1), null)
  const s = battle.structById(own.machines[1].id)!, before = s.hp
  run(session, .5)
  assert.ok(s.hp > before)
  bump(session, 0, 100); run(session, 1)
  assert.equal(session.over, false)
  assert.equal(order(session, 'call'), null)
  run(session, 5); bump(session, 0, 1); run(session, 11)
  assert.deepEqual(ended(session), [true, 'done', 2])
  assert.ok(told(session).includes('hit1'))
})
test('62: a wreck loses at once, also in the last second, and so does work that no longer fits into the shift', () => {
  const wreck = yard(REPAIR, 100)
  bump(wreck, 0, 1e6); run(wreck, .1)
  assert.deepEqual(ended(wreck), [false, 'machine', 0])
  const slow = yard(600, 0)
  to(slow, 270 - 75 + .5); run(slow, .1)
  assert.deepEqual(ended(slow), [false, 'late', 0])
  // Nobody calls the carrier: it sets out by itself after twenty seconds, or sooner when the night is almost over.
  const patient = yard(REPAIR, REPAIR - 1)
  order(patient, 'repair', 1); run(patient, 19.5)
  assert.equal(rework(patient).loading, 0)
  run(patient, 1.5)
  assert.ok(rework(patient).loading > 0)
  const dawn = (more?: (session: Session) => void) => { const session = yard(REPAIR, REPAIR - 1); order(session, 'repair', 1); to(session, 254.7); run(session, 15.1); assert.equal(session.over, false); more?.(session); run(session, .5); return ended(session) }
  assert.deepEqual(dawn(), [true, 'done', 3])
  assert.deepEqual(dawn(session => bump(session, 1, 1e6)), [false, 'machine', 0])
  assert.deepEqual(dawn(crush), [false, 'core', 0])
})

// ---- 63 --------------------------------------------------------------------------------------------
const tower = (session: Session) => session.battle.structById((session.mission as unknown as { tower: number }).tower)!
/** A listening node stands, and there is gold for whatever it has to find out. */
function listening(at: number) {
  const session = quiet(63), { battle } = session, node = battle.place(0, buildById.get('eavesdrop')!, ...battle.field.at(.06, 8))
  battle.sides[0].gold = 9999; to(session, at)
  return { session, node, study: (id: string) => session.give({ k: 'research', s: node.id, id }) }
}
test('63: two studies and an old lighthouse at the end of the watch; stored in the middle of a study it goes on the same way', () => {
  const { session: a, node, study } = listening(100)
  run(a, .1)
  assert.equal(study('d-forecast'), null); run(a, 5)
  assert.ok(a.mission!.goals()[1].share! > .1)
  const b = twin(a)
  for (const session of [a, b]) {
    run(session, 20)
    assert.equal(session.give({ k: 'research', s: node.id, id: 'd-sweep' }), null)
    run(session, 30)
    assert.deepEqual(goals(session), ['open', 'done', 'open', 'open'])
    to(session, 209.9); run(session, .2)
  }
  same(a, b)
  assert.deepEqual(ended(a), [true, 'done', 3])
  assert.deepEqual(told(a).filter(id => id.startsWith('study')), ['study1', 'study2'])
})
test('63: half of the lighthouse is the limit for the third star, the last step still counts, and only the old one matters', () => {
  const finish = (share: number, more?: (session: Session) => void) => {
    const { session, study } = listening(100)
    run(session, .1); study('d-forecast'); run(session, 30); study('d-sweep'); run(session, 40)
    session.battle.batter(tower(session), tower(session).max * (1 - share), 1)
    to(session, 210 - HALF); more?.(session); run(session, .1)
    return ended(session)
  }
  assert.deepEqual(finish(.51), [true, 'done', 3])
  assert.deepEqual(finish(.49), [true, 'done', 2])
  assert.deepEqual(finish(.9, crush), [false, 'core', 0])
  assert.deepEqual(finish(.9, session => { const { x, y } = tower(session); session.battle.batter(tower(session), 1e6, 1); session.battle.erect(0, 'lighthouse', x, y, 2.8, 9000, { frail: true }) }), [false, 'lighthouse', 0])
})
test('63: it is lost as soon as two studies no longer fit into the watch', () => {
  const none = quiet(63)
  to(none, 170); run(none, 10)
  assert.deepEqual(ended(none), [false, 'studies', 0])
  assert.ok(none.battle.time < 180)
  // One study that ends in the very last step is still in time, and one that would end a second later is not even waited for.
  const last = (left: number) => { const { session, node, study } = listening(100); run(session, .1); study('d-forecast'); run(session, 30); study('d-sweep'); run(session, .1); to(session, 209); node.project!.left = left; run(session, 1.1); return ended(session) }
  assert.deepEqual(last(.95), [true, 'done', 3])
  assert.deepEqual(last(2), [false, 'studies', 0])
})

// ---- 72 --------------------------------------------------------------------------------------------
interface Lending { radar: number; kinds: number[]; reached: boolean; victims: Set<number> }
const lending = (session: Session) => session.mission as unknown as Lending
const spawn = ({ battle: { crowd, field } }: Session, unit: string, side: Side, way: number, aside = 0) => crowd.spawn(unit, side, ...field.at(way, aside))
/** A hijacker of ours takes somebody over, as it does in battle. */
function borrow(session: Session, unit: string, seconds = 8, way = .5) {
  const { crowd } = session.battle, by = spawn(session, 'hacker', 0, .1), i = spawn(session, unit, 1, way)
  crowd.defect(i, 0, seconds, by)
  return i
}
test('72: two different kinds have to be borrowed, not the same one twice', () => {
  const session = quiet(72)
  borrow(session, 'dancer'); borrow(session, 'dancer'); run(session, .1)
  assert.deepEqual([lending(session).kinds.length, session.mission!.goals()[0].done, session.over], [1, 1, false])
  borrow(session, 'archer'); run(session, .1)
  assert.deepEqual([lending(session).kinds.length, lending(session).reached], [2, true])
  // They have not lent a hand yet: that may still happen until they go home.
  assert.equal(session.over, false)
  run(session, 9)
  assert.deepEqual(ended(session), [true, 'done', 2])
})
test('72: hijackers do it in a real fight as well, and stored in the middle of a loan the battle goes on the same way', () => {
  const a = quiet(72), { battle } = a
  // A hit breaks the line of a hijacker, so somebody has to stand in front of him.
  battle.deploy(0, [{ unit: 'magnet', count: 8 }], ...battle.field.at(.45), 4); battle.deploy(0, [{ unit: 'hacker', count: 8 }], ...battle.field.at(.4), 3)
  for (let k = 0; k < 10; k++) spawn(a, k % 2 ? 'archer' : 'dancer', 1, .55, k * 2 - 9)
  for (let k = 0; k < 40 && !lending(a).kinds.length; k++) run(a, .5, true)
  assert.ok(lending(a).kinds.length > 0, 'nobody has been taken over')
  assert.ok(a.mission!.spots().some(o => o.key.startsWith('loan')))
  const b = twin(a)
  for (const session of [a, b]) run(session, 20, true)
  same(a, b)
})
test('72: a borrowed one counts as a help once somebody it has hurt falls, whoever strikes the last blow', () => {
  const session = quiet(72), { crowd } = session.battle, i = borrow(session, 'dancer', 30), j = spawn(session, 'archer', 1, .52), k = spawn(session, 'archer', 1, .54)
  // Somebody falls whom it has never touched.
  crowd.strike(k, 1e6, 0, 0, 0, spawn(session, 'nailer', 0, .3), 1, 0); session.step()
  assert.equal(session.mission!.third, false)
  crowd.strike(j, 5, 0, 0, 0, i, 1, 0); session.step()
  assert.equal(session.mission!.third, false)
  crowd.strike(j, 1e6, 0, 0, 0, spawn(session, 'nailer', 0, .3), 1, 0); session.step()
  assert.equal(session.mission!.third, true)
  borrow(session, 'archer'); run(session, .1)
  assert.deepEqual(ended(session), [true, 'done', 3])
})
test('72: without its radar the task is lost, sold or shot, and at the end of the night as well', () => {
  const shot = quiet(72)
  shot.battle.batter(shot.battle.structById(lending(shot).radar), 1e6, 1); run(shot, .1)
  assert.deepEqual(ended(shot), [false, 'radar', 0])
  const sold = quiet(72)
  assert.equal(sold.give({ k: 'sell', s: lending(sold).radar }), null); run(sold, .1)
  assert.deepEqual(ended(sold), [false, 'radar', 0])
  // Another node does not bring the first one back, and the second loan has to be made while it stands.
  const both = quiet(72)
  borrow(both, 'dancer'); run(both, .1); borrow(both, 'archer')
  both.battle.place(0, buildById.get('eavesdrop')!, ...both.battle.field.at(.06, 8)); both.battle.batter(both.battle.structById(lending(both).radar), 1e6, 1); run(both, .1)
  assert.deepEqual(ended(both), [false, 'radar', 0])
  const finish = (more?: (session: Session) => void) => { const session = quiet(72); borrow(session, 'dancer'); run(session, .1); to(session, 210 - HALF); more?.(session); run(session, .1); return ended(session) }
  assert.deepEqual(finish(), [false, 'late', 0])
  assert.deepEqual(finish(session => borrow(session, 'prism')), [true, 'done', 2])
  assert.deepEqual(finish(session => { borrow(session, 'prism'); crush(session) }), [false, 'core', 0])
})

// ---- 73 --------------------------------------------------------------------------------------------
interface Lifting { heavies: { escort: Escort | null; state: string; held: boolean }[] }
const lifting = (session: Session) => session.mission as unknown as Lifting
/** All three are on their way. */
function marching() {
  const session = quiet(73)
  for (const at of [40, 95, 150]) { to(session, at - .02); run(session, .1) }
  assert.deepEqual(lifting(session).heavies.map(heavy => heavy.state), ['coming', 'coming', 'coming'])
  return session
}
const down = (session: Session, k: number) => { session.battle.crowd.strike(lifting(session).heavies[k].escort!.i, 1e7, 0, 0, 0, -1, 1, 0); run(session, .1) }
const cross = (session: Session, k: number) => { const { crowd, field } = session.battle, { i } = lifting(session).heavies[k].escort!; [crowd.x[i], crowd.y[i]] = field.at(.29, -7); run(session, .1) }

test('73: the marked heavies walk on without stopping for anybody, except in a stasis field', () => {
  const a = quiet(73), { battle } = a, { crowd } = battle
  to(a, 39.98); run(a, 1)
  const [heavy] = lifting(a).heavies, { i } = heavy.escort!, from = battle.escorts.way(heavy.escort!)
  run(a, 8)
  assert.ok(battle.escorts.way(heavy.escort!) < from - .03)
  battle.deploy(0, [{ unit: 'stasis', count: 3 }], ...battle.field.at(battle.escorts.way(heavy.escort!) - .1, -7), 3)
  for (let k = 0; k < 60 && !heavy.held; k++) run(a, .5)
  assert.ok(heavy.held && told(a).includes('held1'))
  // The field keeps it where it is.
  const [x, y] = [crowd.x[i], crowd.y[i]]
  run(a, 1)
  assert.ok(Math.hypot(crowd.x[i] - x, crowd.y[i] - y) < .2)
  const b = twin(a)
  for (const session of [a, b]) run(session, 12)
  same(a, b)
})
test('73: two of three have to go down before the line, and two that cross it lose at once', () => {
  const finish = (beaten: number, over: number, held = false, more?: (session: Session) => void) => {
    const session = marching()
    if (held) lifting(session).heavies[2].held = true
    for (let k = 0; k < over; k++) cross(session, k)
    for (let k = over; k < over + beaten; k++) down(session, k)
    if (session.over) return ended(session)
    to(session, 240 - HALF); more?.(session); run(session, .1)
    return ended(session)
  }
  assert.deepEqual(finish(3, 0, true), [true, 'done', 3])
  assert.deepEqual(finish(3, 0), [true, 'done', 2])
  assert.deepEqual(finish(2, 0, true), [true, 'done', 3])
  assert.deepEqual(finish(2, 1, true), [true, 'done', 2])
  assert.deepEqual(finish(1, 0, true), [false, 'heavy', 0])
  assert.deepEqual(finish(1, 1), [false, 'heavy', 0])
  assert.deepEqual(finish(0, 2), [false, 'line', 0])
  assert.deepEqual(finish(3, 0, true, crush), [false, 'core', 0])
})
test('73: whoever goes down behind the line does not count, and whoever goes down in the last step does', () => {
  const session = marching()
  cross(session, 0)
  assert.equal(spot(session, 'heavy0')!.state, 'lost')
  down(session, 0); down(session, 1)
  assert.equal(session.mission!.goals()[0].done, 1)
  to(session, 240 - HALF); session.battle.crowd.strike(lifting(session).heavies[2].escort!.i, 1e7, 0, 0, 0, -1, 1, 0); run(session, .1)
  assert.deepEqual(ended(session), [true, 'done', 2])
})

// ---- all four --------------------------------------------------------------------------------------
test('the names are those of the levels, and the story speaks of nothing the tasks do not know', () => {
  const source = readFileSync('src/web/minigames/interstellar-defense/missions/dark.ts', 'utf8')
  assert.deepEqual(DARK.map(def => def.n), [62, 63, 72, 73])
  for (const def of DARK) {
    const level = JSON.parse(readFileSync(`levels/minigames/interstellar-defense/${def.n}.json`, 'utf8')) as { title: { zh: string; en: string } }, script = DARK_SIDE.find(o => o.n === def.n)!
    assert.deepEqual({ ...def.name }, level.title)
    const session = quiet(def.n), keys = new Set(session.mission!.spots().map(o => o.key))
    run(session, .1)
    for (const line of script.brief) if (typeof line.look === 'object' && 'spot' in line.look) assert.ok(keys.has(line.look.spot), `${def.n}: ${line.look.spot}`)
    for (const call of script.calls) if (call.when.on === 'task') assert.ok(source.includes(`tell('${call.when.id}'`) || source.includes(`'${call.when.id}'`), `${def.n}: ${call.when.id}`)
    for (const why of Object.keys(def.ends)) if (why !== 'done') assert.ok(script.lost[why], `${def.n} says nothing about ${why}`)
    assert.ok(script.lost.core && script.lost.any)
    assert.ok(session.mission!.goals().length <= 4)
  }
})
