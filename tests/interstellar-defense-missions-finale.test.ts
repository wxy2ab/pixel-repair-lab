// The first night shift, 76 to 80. Most of it happens on an empty stage, without a general, without camps on the other side and without
// anybody who comes by himself, so that every fact is one the test has set up. That the tasks can be won, lost and won with three stars
// against real armies is shown by the stored proofs, see `scripts/interstellar-records.ts`.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import type { Outcome } from '../src/web/minigames/interstellar-defense/engine'
import type { Escort } from '../src/web/minigames/interstellar-defense/escorts'
import type { Mission } from '../src/web/minigames/interstellar-defense/missions/kit'
import type { Drops, Waves } from '../src/web/minigames/interstellar-defense/missions/waves'
import { SWEEP } from '../src/web/minigames/interstellar-defense/radar'
import { Session } from '../src/web/minigames/interstellar-defense/session'
import { capture, read, restore, write } from '../src/web/minigames/interstellar-defense/snapshot'
import { SCRIPTS } from '../src/web/minigames/interstellar-defense/story'
import { missionOf, planOf } from '../src/web/minigames/interstellar-defense/tasks'

const STEP = 1 / 30
type Stage<M> = ReturnType<typeof stage<M>>
/** A task on an empty stage: whoever comes with a wave or out of the ground stays at home, unless it is `busy`. Nobody of ours is there either when we are `alone`; the radar stays. */
function stage<M>(n: number, { busy = false, alone = true, seed = 1 } = {}) {
  const session = new Session({ ...planOf(n, seed), leads: [] }, 'test'), { battle } = session, mission = session.mission as unknown as M & Pick<Mission, 'goals' | 'spots' | 'choices' | 'third' | 'state'>
  for (const s of battle.structs.filter(s => s.def && (s.side === 1 || alone && s.def.role !== 'radar'))) battle.clear(s)
  const { waves, squads, callers = [], ...rest } = mission as unknown as { waves: Waves; squads?: Drops; callers?: Drops[]; stirred?: number }
  if (!busy) {
    waves.list = waves.list.map(wave => ({ ...wave, troops: [] }))
    for (const drops of [...squads ? [squads] : [], ...callers]) drops.list = drops.list.map(drop => ({ ...drop, troops: [] }))
    if (rest.stirred !== undefined) (mission as unknown as { stirred: number }).stirred = 99
  }
  const order = (act: string, a?: number): Outcome => session.give({ k: 'mission', act, a })
  return { session, battle, mission, crowd: battle.crowd, order }
}
const run = (session: Session, seconds: number) => { for (const until = session.battle.time + seconds - STEP / 2; session.battle.time < until && !session.over;) session.step() }
const until = (session: Session, seconds: number, done: () => boolean) => { while (session.battle.time < seconds && !session.over && !done()) session.step(); assert.ok(done(), 'it has not come about in time') }
/** Moves the hands of the clock and nothing else. */
const leap = ({ battle }: Session, to: number) => { battle.time = to; battle.ticks = Math.round(to * 30) }
/** Half a step before a moment: whatever is set up now is judged together with it. */
const brink = (session: Session, moment: number) => leap(session, moment - STEP / 2)
/** What the task has reported so far. */
const told = ({ ledger }: Session) => ledger.marks.flatMap(mark => mark.k === 'task' ? [mark.id! + mark.n] : [])
const kill = ({ battle: { crowd } }: Session, i: number) => crowd.strike(i, 1e6, 0, 0, 1 - crowd.side[i], -1, 1, 0)
/** A building goes down in the very next step. */
const smash = ({ battle }: Session, { x, y, side }: { x: number; y: number; side: number }) => battle.plunge(x, y, 1, 0, 1e9, side ? 0 : 1, 'test', 0, 0)
const doom = (session: Session) => smash(session, session.battle.sides[0].core)
const ends = (session: Session, won: boolean, why: string, stars = 0) => { const end = session.end(); assert.ok(end, 'it is not over yet'); assert.deepEqual([end.won, end.why, end.stars], [won, why, stars]) }
/** Somebody of the others turns up here and stays, because nobody lets him go. */
const intrude = ({ session, crowd }: Stage<unknown>, x: number, y: number) => { const i = crowd.spawn('trooper', 1, x, y); session.battle.skills.freeze(i, 600); return i }

// ---- 76 ---------------------------------------------------------------------------------------------
interface OpensUp { ships: { who: number; state: string; since: number; known: boolean; escort: Escort | null }[]; lit: number; mistakes: number }
const CALLS = ['knock', 'paper', 'snore'], ARRIVE = [40, 125]
/** The next ship lies outside and waits, and the radar has passed it. */
const hail = ({ session, mission }: Stage<OpensUp>) => {
  const k = mission.ships.findIndex(ship => ship.state === 'far'), ship = mission.ships[k]
  leap(session, ARRIVE[k]); session.step(); assert.equal(ship.state, 'waiting')
  ship.known = true
  return ship
}
/** It is at its pier in the next step. */
const moor = ({ battle, crowd }: Stage<OpensUp>, { escort }: OpensUp['ships'][number]) => { [crowd.x[escort!.i], crowd.y[escort!.i]] = battle.field.at(.14, escort!.aside) }

test('76: the radar hears who is on board, the light with the same shape brings the ship in, and both of them end the watch', () => {
  const all = stage<OpensUp>(76), { session, mission, order } = all, words: string[] = []
  assert.equal(order('light', 0), 'nobody'); assert.equal(order('light', 7), 'unknown')
  for (const [k, ship] of mission.ships.entries()) {
    until(session, ARRIVE[k] + 1, () => ship.state === 'waiting')
    assert.deepEqual([ship.known, mission.choices().length], [false, 3])
    until(session, ARRIVE[k] + SWEEP + 1, () => ship.known)
    words.push(`ship${k + 1}`, CALLS[ship.who] + (k + 1), `course${k + 1}`, `docked${k + 1}`)
    assert.equal(order('light', ship.who), null)
    until(session, ARRIVE[k] + 74, () => ship.state === 'home')
  }
  assert.deepEqual(told(session).filter(word => !word.startsWith('column')), words)
  ends(session, true, 'done', 3)
})
test('76: two ships never ask for the same light, whatever the number of the night', () => {
  const nights = [1, 2, 3, 4, 5, 6, 7, 8].map(seed => stage<OpensUp>(76, { seed }).mission.ships.map(ship => ship.who))
  assert.ok(nights.every(([one, two]) => one !== two && one < 3 && two < 3) && new Set(nights.map(String)).size > 2, String(nights))
})
test('76: after a wrong light there are twenty-two seconds to think again, and it costs the third star', () => {
  const all = stage<OpensUp>(76), { session, mission, order } = all, one = hail(all), wrong = (one.who + 1) % 3
  assert.equal(order('light', wrong), null)
  assert.deepEqual([one.state, mission.mistakes, mission.lit], ['adrift', 1, wrong])
  // What the radar has heard on board can still be read, on the list and at the ship.
  const heard = ['在敲', '借条', '呼噜'][one.who]
  assert.ok(mission.goals()[1].text.zh.includes(heard) && mission.spots().find(spot => spot.key === 'ship0')!.note!.zh.includes(heard))
  // A second mistake does not buy more time.
  run(session, 20); assert.equal(order('light', wrong), null); run(session, 1.5)
  assert.equal(session.over, false)
  // Out there it lies in the dark, and nobody shoots at it. On its way in everybody can see it.
  const { cloak } = all.crowd, { i } = one.escort!
  assert.equal(cloak[i], 1); assert.equal(order('light', one.who), null); assert.deepEqual([one.state, cloak[i]], ['coming', 0])
  moor(all, one); session.step()
  const two = hail(all); order('light', two.who); moor(all, two); session.step()
  ends(session, true, 'done', 2)
  assert.equal(mission.goals().at(-1)!.state, 'lost')
  const other = stage<OpensUp>(76), ship = hail(other)
  other.order('light', (ship.who + 2) % 3); run(other.session, 22.1)
  ends(other.session, false, 'gone')
})
test('76: a ship waits for seventy-five seconds, and one that goes down ends the watch', () => {
  const all = stage<OpensUp>(76), { session } = all
  hail(all); run(session, 74.8); assert.equal(session.over, false)
  run(session, .3); ends(session, false, 'gone')
  const other = stage<OpensUp>(76), ship = hail(other)
  other.order('light', ship.who); kill(other.session, ship.escort!.i); other.session.step()
  ends(other.session, false, 'sunk')
})
test('76: the second ship may tie up with the very last step, but not together with the end of the core', () => {
  const night = (last: (all: Stage<OpensUp>, ship: OpensUp['ships'][number]) => void) => {
    const all = stage<OpensUp>(76), { session, order } = all, one = hail(all)
    order('light', one.who); moor(all, one); session.step()
    const two = hail(all); order('light', two.who); brink(session, 240)
    last(all, two); session.step()
    return session
  }
  ends(night(() => {}), false, 'late')
  ends(night(moor), true, 'done', 3)
  ends(night((all, ship) => { moor(all, ship); doom(all.session) }), false, 'core')
})

// ---- 77 ---------------------------------------------------------------------------------------------
interface NextBeat { notes: number[][]; caught: boolean[][]; verse: number; from: number; bars: number; clean: number }
/** Waits for the beat to light up, by the echo towers, and answers with their shape, or with another one. */
const answer = ({ session, mission, order }: Stage<NextBeat>, right = true) => {
  const lit = () => mission.spots().find(spot => spot.state === 'active')
  until(session, 240, () => !!lit() && mission.choices().some(choice => choice.ready))
  const { a } = lit()!.act!
  return order('sing', right ? a : (a! + 1) % 3)
}

test('77: three phrases of four beats, each answered in its first bar, and then the nest is held to the end', () => {
  const all = stage<NextBeat>(77), { session, mission, order } = all
  assert.equal(order('sing', 0), 'cooling'); assert.equal(order('sing', 5), 'unknown')
  for (let verse = 1; verse <= 3; verse++) {
    for (let note = 0; note < 4; note++) { assert.equal(answer(all), null); assert.equal(order('sing', 0), note < 3 ? 'done' : 'cooling') }
    assert.equal(mission.verse, verse)
  }
  assert.equal(session.over, false)
  leap(session, 239); run(session, 1.2)
  assert.deepEqual(told(session).filter(word => !word.startsWith('column')), ['verse1', 'sung1', 'verse2', 'sung2', 'verse3', 'sung3'])
  ends(session, true, 'done', 3)
})
test('77: whatever is missed or wrong comes round again in the next bar, and only that', () => {
  const all = stage<NextBeat>(77), { session, mission, order } = all
  answer(all)
  assert.equal(answer(all, false), null); assert.equal(order('sing', 0), 'busy')
  // The third one is missed altogether.
  until(session, 60, () => mission.spots().some(spot => spot.state === 'active') && Math.floor((session.battle.time - mission.from) / 3 + 1e-6) === 3)
  answer(all)
  assert.deepEqual([mission.caught[0], mission.verse], [[true, false, false, true], 0])
  until(session, 60, () => mission.bars === 1)
  answer(all); answer(all)
  assert.deepEqual([mission.verse, mission.clean, told(session).filter(word => /again|sung/.test(word))], [1, 0, ['again1', 'sung1']])
  session.step()
  assert.deepEqual([mission.third, mission.goals().at(-1)!.state], [false, 'lost'])
})
test('77: the projections stand still for some seconds when a phrase has been answered', () => {
  const all = stage<NextBeat>(77), { session, battle, crowd } = all
  for (let note = 0; note < 3; note++) answer(all)
  const [x, y] = battle.field.at(.6, 0), i = crowd.spawn('trooper', 1, x, y)
  run(session, .5); answer(all)
  const before = crowd.x[i]; run(session, 3); assert.ok(Math.abs(crowd.x[i] - before) < .6, `he has moved ${Math.abs(crowd.x[i] - before)} m`)
  run(session, 4); assert.ok(Math.abs(crowd.x[i] - before) > 2, 'he walks on')
})
test('77: nobody has to wait for the end once the song cannot be finished any more', () => {
  const { session, battle } = stage<NextBeat>(77)
  until(session, 239, () => session.over)
  ends(session, false, 'silent')
  assert.ok(battle.time > 180 && battle.time < 215, `it took ${battle.time} s`)
})
test('77: it is over early only when nobody could finish the song any more', () => {
  let seed = 11
  const dice = () => (seed = seed * 16807 % 2147483647) / 2147483647, missed: number[] = []
  // One watch is judged as usual, its twin with the same hands never before the end. From the moment the first one is lost, the other one plays without a fault.
  for (let night = 0; night < 12; night++) {
    const [usual, twin] = [stage<NextBeat>(77, { seed: night + 1 }), stage<NextBeat>(77, { seed: night + 1 })], care = .15 + dice() * .45, late = night % 3
    Object.defineProperty(twin.mission, 'soonest', { get: () => 0 })
    let last = '', sings = false, wrong = false, when = 0
    while (!twin.session.over && twin.session.battle.time < 240.2) {
      const { mission, session: { battle } } = twin, beat = mission.choices().some(choice => choice.ready) ? Math.floor((battle.time - mission.from) / 3 + 1e-6) : -1, note = `${mission.verse} ${mission.from} ${beat}`
      if (note !== last) { last = note; sings = mission.verse < late || dice() < care; wrong = !sings && dice() < .4; when = battle.time + dice() * 2.6 }
      if (usual.session.over) twin.order('sing', mission.notes[mission.verse]?.[beat] ?? 0)
      else if (beat >= 0 && battle.time >= when && (sings || wrong)) { const right = mission.notes[mission.verse][beat]; for (const o of [usual, twin]) o.order('sing', wrong ? (right + 1) % 3 : right); sings = wrong = false }
      // Nothing else goes on in here, so the time may run in larger steps until it matters.
      const both = !usual.session.over
      for (const { session } of both ? [usual, twin] : [twin]) { if (both) leap(session, session.battle.time + .1); session.step() }
    }
    const early = usual.session.end()!, end = twin.session.end()!
    if (early.why === 'silent' && early.seconds < 239.9) { missed.push(early.seconds); assert.equal(end.won, false, `night ${night}: given up at ${early.seconds.toFixed(1)} s, although the song could still be finished`) }
    else assert.equal(early.won, end.won, `night ${night}`)
  }
  assert.ok(missed.length >= 4, `only ${missed.length} of the nights were lost early`)
})
test('77: the last note may be caught in the last second, but not together with the end of the core', () => {
  const night = (sings: boolean, falls = false) => {
    const all = stage<NextBeat>(77), { session, mission } = all
    Object.assign(mission, { verse: 2, clean: 2, from: 230.5 }); mission.caught[2] = [true, true, true, false]
    leap(session, 239.6); session.step()
    if (sings) assert.equal(answer(all), null)
    brink(session, 240); if (falls) doom(session); session.step()
    return session
  }
  ends(night(true), true, 'done', 3)
  ends(night(false), false, 'silent')
  ends(night(true, true), false, 'core')
})

// ---- 78 ---------------------------------------------------------------------------------------------
interface BorrowedLight { wicks: { id: number; x: number; y: number; light: number; from: number; back: number; broken: number }[]; beams: number[] }

test('78: two beams for three wicks: the third order takes the older one away, and the same order twice takes it back', () => {
  const { mission, order } = stage<BorrowedLight>(78)
  for (const k of [0, 1, 2]) assert.equal(order('link', k), null)
  assert.deepEqual(mission.beams, [1, 2])
  assert.equal(order('link', 1), null); assert.deepEqual(mission.beams, [2])
  assert.equal(order('link', 9), 'unknown')
})
test('78: the light sets in with the song, and a wick takes a breath on every third beat', () => {
  const all = stage<BorrowedLight>(78), { session, mission, order } = all, [near] = mission.wicks
  order('link', 0); run(session, 35.9); assert.equal(near.light, 0)
  leap(session, 48); run(session, 12)
  assert.ok(Math.abs(near.light - 8) < .1, `${near.light} s of light in three beats`)
})
test('78: a projection beside the wick keeps the light out, and what is in it stays', () => {
  const all = stage<BorrowedLight>(78), { session, battle, mission, order } = all, [near] = mission.wicks
  order('link', 0); leap(session, 48); run(session, 2)
  const { light } = near, i = intrude(all, near.x + 6, near.y)
  assert.ok(light > 1.9); run(session, 1)
  assert.deepEqual([near.light, mission.goals()[0].state], [light, 'paused'])
  battle.crowd.remove(i); run(session, 1); assert.ok(near.light > light + .9)
})
test('78: a wick that is trampled out stands again after twenty seconds with all its light, but the third star is gone', () => {
  const all = stage<BorrowedLight>(78), { session, battle, mission, order } = all, [, middle] = mission.wicks
  middle.light = 12; order('link', 1); smash(session, battle.structById(middle.id)!); session.step()
  assert.deepEqual([middle.id, middle.broken, mission.beams, order('link', 1)], [0, 1, [], 'busy'])
  run(session, 20.1)
  assert.deepEqual([middle.id > 0, middle.light, order('link', 1), mission.third], [true, 12, null, false])
  for (const wick of mission.wicks) { wick.light = 30; mission.beams.length = 0 }
  session.step(); ends(session, true, 'done', 2)
})
test('78: the last wick may be full with the very last step; the watch is over as soon as the time that is left cannot do', () => {
  const night = (light: number, falls = false) => {
    const all = stage<BorrowedLight>(78), { session, mission, order } = all
    mission.wicks[0].light = mission.wicks[1].light = 30; mission.wicks[2].light = light
    // The far wick breathes on another beat than the one in which the time is up.
    leap(session, 250); order('link', 2); brink(session, 260); if (falls) doom(session); session.step()
    return session
  }
  ends(night(30 - STEP / 2), true, 'done', 3)
  ends(night(30 - STEP * 1.5), false, 'late')
  ends(night(30 - STEP / 2, true), false, 'core')
  const all = stage<BorrowedLight>(78), { session, mission } = all
  mission.wicks[0].light = 30; leap(session, 229); session.step(); assert.equal(session.over, false)
  run(session, 1.2); ends(session, false, 'short')
})

test('78: the wait for one wick is no reason to give up while both beams can fill the others', () => {
  const night = (light: number) => {
    const { session, battle, mission } = stage<BorrowedLight>(78), [near, middle, far] = mission.wicks
    leap(session, 231); near.light = light; middle.light = far.light = 14; smash(session, battle.structById(near.id)!); session.step()
    return session
  }
  // Twenty seconds until it stands, and then as many as are missing: 27 of 29 are enough, although it comes to 59 for two beams.
  assert.equal(night(23).over, false)
  ends(night(20), false, 'short')
})

// ---- 79 ---------------------------------------------------------------------------------------------
interface LastPage { benches: { id: number; x: number; y: number; stage: number; work: number; held: boolean; done: number; restarts: number }[]; first: number }

test('79: left in peace both benches go through their three stages, and both lamps come on together', () => {
  const { session, battle } = stage<LastPage>(79)
  until(session, 200, () => session.over)
  assert.deepEqual(told(session).filter(word => /wire|test|bench/.test(word)), ['wire1', 'wire2', 'test1', 'test2', 'bench1', 'bench2'])
  ends(session, true, 'done', 3)
  assert.ok(battle.time > 160 && battle.time < 172, `it took ${battle.time} s`)
})
test('79: most hands go where the player sends them', () => {
  const { session, mission, order } = stage<LastPage>(79), [one, two] = mission.benches
  assert.equal(order('first', -1), 'busy'); assert.equal(order('first', 4), 'unknown')
  assert.equal(order('first', 1), null); run(session, 10)
  assert.ok(Math.abs(one.work - 4) < .1 && Math.abs(two.work - 10) < .1, `${one.work} and ${two.work}`)
})
test('79: whoever holds the bench decides: work waits, but a lamp test starts over', () => {
  const all = stage<LastPage>(79), { session, battle, mission } = all, [one, two] = mission.benches
  run(session, 5); two.stage = 2; two.work = 10
  const foes = [one, two].map(({ x, y }) => intrude(all, x + 6, y))
  run(session, 3)
  const { work } = one
  assert.deepEqual([one.held, two.held, two.work, two.restarts], [true, true, 0, 1])
  run(session, 2); assert.equal(one.work, work)
  assert.deepEqual(told(session).filter(word => /held|flicker/.test(word)), ['held1', 'flicker2'])
  for (const i of foes) battle.crowd.remove(i)
  run(session, 3); assert.ok(!one.held && one.work > work + .5 && two.work > .5)
})
test('79: when a bench is held the closest men of the line turn round, and walk back to it once it is free', () => {
  const all = stage<LastPage>(79), { session, battle, mission } = all, { crowd, field, fight } = battle, [one] = mission.benches, away = (i: number) => Math.hypot(crowd.x[i] - one.x, crowd.y[i] - one.y)
  const men = [.44, .44, .4, .4, .42].map((way, k) => { const [x, y] = field.at(way, k - 2, 0); return crowd.spawn('nailer', 0, x, y) }), [ax, ay] = field.at(.44, 0, 1), other = crowd.spawn('nailer', 0, ax, ay)
  run(session, 3); assert.ok(men.every(i => !fight.homeward[i]))
  const foe = intrude(all, one.x + 6, one.y), far = men.map(away)
  run(session, 3.2)
  const back = men.filter(i => fight.homeward[i])
  assert.ok(one.held && back.length > 0 && back.length < men.length, `${back.length} go`); assert.equal(fight.homeward[other], 0, 'nobody comes from the other road')
  assert.ok(Math.max(...back.map(away)) <= Math.min(...men.filter(i => !back.includes(i)).map(away)) + 2, 'the closest ones go'); assert.ok(back.every(i => away(i) < far[men.indexOf(i)]))
  crowd.remove(foe); run(session, 1); assert.ok(men.every(i => !fight.homeward[i]))
})
test('79: twenty seconds between the lamps are still together, a moment more is not', () => {
  for (const [apart, stars] of [[20, 3], [20.1, 2]] as const) {
    const { session, battle, mission } = stage<LastPage>(79), [one, two] = mission.benches
    leap(session, 100); Object.assign(one, { stage: 3, done: 100 }); Object.assign(two, { stage: 2, work: 18 - STEP / 2 })
    leap(session, 100 + apart - STEP); session.step()
    ends(session, true, 'done', stars); assert.ok(Math.abs(battle.time - 100 - apart) < STEP)
  }
})
test('79: a bench that is taken apart ends the watch, and so does the last step without a lamp', () => {
  const night = (last: (all: Stage<LastPage>) => void) => {
    const all = stage<LastPage>(79), { session, mission } = all, [one, two] = mission.benches
    leap(session, 262); Object.assign(one, { stage: 3, done: 262 }); Object.assign(two, { stage: 2, work: 18 - STEP * 1.5 }); brink(session, 270)
    last(all); session.step()
    return session
  }
  const ready = ({ mission }: Stage<LastPage>) => { mission.benches[1].work += STEP }
  ends(night(() => {}), false, 'late')
  ends(night(ready), true, 'done', 3)
  ends(night(all => { ready(all); smash(all.session, all.battle.structById(all.mission.benches[1].id)!) }), false, 'bench')
  ends(night(all => { ready(all); doom(all.session) }), false, 'core')
  const { session } = stage<LastPage>(79)
  leap(session, 104); session.step(); assert.equal(session.over, false)
  leap(session, 106); session.step(); ends(session, false, 'short')
})

// ---- 80 ---------------------------------------------------------------------------------------------
interface FirstShift {
  seals: number[]; source: number; heard: boolean[]; known: boolean; nest: { id: number }; sign: number; answers: number; knock: number; wicks: { id: number; x: number; y: number }[]; lights: number[]; beam: number
  desk: { id: number; x: number; y: number }; faults: number[]; cured: number; steady: number; feet: number[]; rested: number[]
}
/** Sets so many seals without any work. */
const sealed = ({ mission }: Stage<FirstShift>, n: number, at = (k: number) => k * 60 + 30) => { for (let k = 0; k < n; k++) mission.seals[k] = at(k) }
/** Everything a shift needs is up before its minute begins. */
const begin = ({ session }: Stage<FirstShift>, k: number) => { leap(session, k * 60 - 1); run(session, 1) }
/** Does what the shift asks for as soon as it can be done, and knows nothing but the buttons. */
const attend = ({ mission, order }: Stage<FirstShift>) => {
  const ready = (act: string) => mission.choices().filter(choice => choice.act === act && choice.ready), of = (act: string, fits: (tip: string) => boolean) => ready(act).find(({ tip }) => fits(tip.zh)), note = (key: string) => mission.spots().find(spot => spot.key === key)?.note?.zh ?? ''
  const mast = of('real', tip => tip.includes('先开口')), sign = /在敲 (\S)/.exec(note('nest'))?.[1], egg = sign && of('answer', tip => tip.includes(sign)), code = /代码 (\d)/.exec(note('desk'))?.[1], cure = code && of('work', tip => tip.includes(code)), [wick] = mission.choices().some(choice => choice.act === 'link' && choice.chosen) ? [] : ready('link')
  for (const choice of [mast, egg, cure, wick]) if (choice) order(choice.act, choice.a)
}

test('80: helpers come when somebody calls, also while projections are falling off the map', () => {
  const all = stage<FirstShift>(80), { session, battle, mission, crowd, order } = all
  sealed(all, 4); leap(session, 200); session.step()
  // Two have been thrown over the upper rim of the map, one over the lower one and one to the side.
  for (const [x, y] of [[60, -2.6], [64, -1.2], [70, 133], [-3, 40]] as const) { const i = crowd.spawn('trooper', 1, 60, 60); crowd.x[i] = x; crowd.y[i] = y }
  for (const a of [0, 1, 2, 3]) { mission.goals(); mission.spots(); mission.choices(); assert.equal(order('ally', a), null, `helper ${a}`) }
  assert.equal(order('ally', 0), 'cooling'); assert.equal(order('ally', 4), 'unknown')
  const { made } = battle.sides[0].stats
  run(session, 2); assert.ok(battle.sides[0].count > 40, `${battle.sides[0].count} have come, ${made} before`)
  assert.deepEqual(told(session).filter(word => word.startsWith('ally')), ['ally-guard1', 'ally-swarm1', 'ally-light1', 'ally-crew1'])
  // Whoever is falling is behind no line, and goes out with all the others.
  leap(session, 250); session.step(); assert.equal(mission.spots().filter(spot => spot.key.startsWith('rail')).every(spot => /线后 0\s/.test(spot.note!.zh)), true)
})
test('80: with every sweep the radar hears one mast, a wrong one moves the voice, and then one sweep is enough', () => {
  const all = stage<FirstShift>(80), { session, mission, order } = all
  assert.equal(order('real', 0), 'cooling')
  const count = () => mission.heard.filter(Boolean).length
  run(session, SWEEP); assert.equal(count(), 1)
  run(session, SWEEP); assert.equal(count(), 2); assert.equal(order('real', mission.source), 'cooling')
  run(session, SWEEP); assert.equal(count(), 3)
  const { source } = mission
  assert.equal(order('real', (source + 1) % 3), null)
  assert.deepEqual([count(), mission.source !== source, mission.seals[0]], [0, true, -1])
  run(session, SWEEP + .2); assert.equal(count(), 3)
  assert.equal(order('real', mission.source), null); assert.ok(mission.seals[0] > 0)
  assert.deepEqual(told(session).filter(word => /heard|echo|scan/.test(word)), ['scan1', 'heard1', 'echo1', 'heard1', 'scan-done1'])
  assert.equal(order('real', mission.source), 'done')
})
test('80: the eggs want three knocks, a missed or a wrong one comes again, and a nest that goes down counts from the start', () => {
  const all = stage<FirstShift>(80), { session, battle, mission, order } = all
  sealed(all, 1); begin(all, 1)
  assert.equal(order('answer', mission.sign), 'cooling')
  run(session, 3.1); assert.equal(order('answer', mission.sign), null)
  assert.deepEqual([mission.answers, order('answer', mission.sign)], [1, 'cooling'])
  run(session, 8.1); assert.equal(order('answer', (mission.sign + 1) % 3), null); assert.equal(order('answer', mission.sign), 'busy')
  until(session, 100, () => session.battle.time >= mission.knock && mission.knock > 75); assert.equal(order('answer', mission.sign), null); assert.equal(mission.answers, 2)
  smash(session, battle.structById(mission.nest.id)!); session.step()
  assert.deepEqual([mission.nest.id, mission.answers, order('answer', mission.sign)], [0, 0, 'cooling'])
  run(session, 12.2); assert.ok(mission.nest.id > 0)
  for (let k = 0; k < 3; k++) { until(session, 150, () => session.battle.time >= mission.knock); assert.equal(order('answer', mission.sign), null) }
  assert.ok(mission.seals[1] > 0)
})
test('80: one beam for two wicks, three faults one after the other, and a wrong repair costs four seconds', () => {
  const all = stage<FirstShift>(80), { session, mission, order } = all
  sealed(all, 2); begin(all, 2)
  assert.equal(order('link', 0), null); assert.equal(order('link', 0), 'busy'); run(session, 5)
  assert.ok(Math.abs(mission.lights[0] - 3) < .1, 'two seconds to swing over')
  assert.equal(order('link', 1), null); run(session, 5)
  assert.ok(Math.abs(mission.lights[0] - 3) < .1 && Math.abs(mission.lights[1] - 3) < .1)
  run(session, 11.2); assert.equal(mission.beam, -1); order('link', 0); run(session, 13.2)
  assert.ok(mission.seals[2] > 0)
  begin(all, 3)
  assert.equal(order('work', (mission.faults[0] + 1) % 3), null); assert.equal(order('work', mission.faults[0]), 'busy'); run(session, 4.1)
  for (let k = 0; k < 3; k++) { assert.equal(order('work', mission.faults[k]), null); run(session, 10.1); assert.equal(mission.cured, k + 1) }
  assert.ok(mission.seals[3] > 0)
  assert.deepEqual(told(session).filter(word => /glow|slip|cured|done/.test(word)), ['glow1', 'light-done3', 'slip1', 'cured1', 'cured2', 'bench-done4'])
})
test('80: the last line holds with up to ten behind it, and a foot throws them back', () => {
  const all = stage<FirstShift>(80), { session, battle, mission, crowd, order } = all
  sealed(all, 4); assert.equal(order('stomp', 0), 'cooling')
  begin(all, 4); run(session, 1); const { steady } = mission
  assert.ok(steady > .9)
  const crowdOf = Array.from({ length: 11 }, (_, k) => { const [x, y] = battle.field.at(.24, (k - 5) * 1.3, 0); return crowd.spawn('trooper', 1, x, y) }), odd = crowdOf.pop()!
  session.step(); assert.equal(mission.goals()[0].state, 'paused')
  crowd.remove(odd); session.step(); assert.equal(mission.goals()[0].state, 'open')
  const before = mission.steady, ways = crowdOf.map(i => crowd.x[i])
  assert.equal(order('stomp', 0), null); assert.equal(order('stomp', 0), 'cooling')
  run(session, 1.5)
  assert.ok(crowdOf.some((i, k) => crowd.alive[i] !== 1 || crowd.x[i] > ways[k] + 3), 'nobody has been thrown back')
  assert.ok(mission.steady >= before)
})
test('80: a whole night in peace: five shifts, each in its own minute, and quiet at the end', () => {
  const all = stage<FirstShift>(80), { session, battle, crowd } = all
  while (!session.over && battle.time < 288) { if (battle.ticks % 30 === 0) attend(all); session.step() }
  assert.deepEqual(told(session).filter(word => /done|unfinished/.test(word)), ['scan-done1', 'nest-done2', 'light-done3', 'bench-done4', 'line-done5'])
  // Whoever is still on the road when the time is nearly up goes out, one after the other.
  for (let k = 0; k < 30; k++) { const [x, y] = battle.field.at(.6 + k * .008, 0, k % 2); crowd.spawn('trooper', 1, x, y) }
  const left = () => [...crowd.alive.keys()].filter(i => crowd.alive[i] === 1 && crowd.side[i] === 1).length
  until(session, 291, () => battle.time > 290.1); assert.ok(told(session).includes('quiet5') || told(session).includes('quiet1')); assert.ok(left() > 25)
  until(session, 296, () => battle.time > 295); assert.ok(left() > 2 && left() < 25, `${left()} are left`)
  until(session, 299.5, () => battle.time > 298.6); assert.equal(left(), 0)
  assert.equal(session.over, false); run(session, 2)
  ends(session, true, 'done', 3)
})
test('80: a shift that is left over can be made up for until the end, but not for the third star', () => {
  const night = (missing: number, last: (all: Stage<FirstShift>) => void = () => {}) => {
    const all = stage<FirstShift>(80), { session } = all
    sealed(all, 5); all.mission.seals[missing] = -1; all.mission.heard = [true, true, true]
    leap(session, 299.5); session.step(); last(all); brink(session, 300); session.step()
    return session
  }
  ends(night(0), false, 'seals')
  ends(night(0, ({ order, mission }) => assert.equal(order('real', mission.source), null)), true, 'done', 2)
  ends(night(0, all => { all.order('real', all.mission.source); doom(all.session) }), false, 'core')
  // Twenty seconds of a steady line do not fit into the last nineteen any more.
  const all = stage<FirstShift>(80), { session, mission } = all
  sealed(all, 4); leap(session, 279); mission.steady = 0; session.step(); assert.equal(session.over, false)
  mission.steady = 0; leap(session, 281); session.step(); ends(session, false, 'short')
})
test('80: what is left over gets its buttons back whenever it waits for a hand, in a row of its own', () => {
  const all = stage<FirstShift>(80), { session, mission, order } = all, acts = (late: boolean) => [...new Set(mission.choices().filter(choice => !!choice.late === late).map(choice => choice.act))]
  sealed(all, 1); begin(all, 2)
  // The third shift is on, and the eggs of the second one are not satisfied yet.
  for (let k = 0; k < 3; k++) {
    until(session, 170, () => session.battle.time >= mission.knock)
    assert.deepEqual([acts(true), acts(false)], [['answer'], ['link', 'ally']]); assert.match(mission.goals()[1].text.zh, /^卵在敲/)
    assert.equal(order('answer', mission.sign), null); assert.deepEqual([acts(true), acts(false)], [[], ['link', 'ally']], 'between two knocks there is nothing to press')
  }
  assert.ok(mission.seals[1] > 120)
  // In the last shift both the wicks and the workbench are left over. As soon as the beam is on its way, the bench has its turn.
  begin(all, 4); assert.deepEqual([acts(true), acts(false)], [['link'], ['stomp', 'ally']])
  assert.equal(order('link', 0), null); assert.deepEqual(acts(true), ['work']); assert.match(mission.goals()[1].text.zh, /^代码/)
  assert.equal(order('work', mission.faults[0]), null); assert.deepEqual(acts(true), [], 'both are busy')
})
test('80: the third star wants every seal within its own minute, and the core never below half', () => {
  for (const [at, low, stars] of [[60, 1, 3], [60.1, 1, 2], [30, .49, 2]] as const) {
    const all = stage<FirstShift>(80), { session, battle, mission } = all
    sealed(all, 5); mission.seals[0] = at
    if (low < 1) battle.sides[0].core.hp = battle.sides[0].core.max * low
    leap(session, 270); session.step(); battle.sides[0].core.hp = battle.sides[0].core.max
    brink(session, 300); session.step()
    ends(session, true, 'done', stars)
  }
})

// ---- all five -----------------------------------------------------------------------------------------
test('a watch that is stored in the middle goes on as if nothing had happened', () => {
  const middles: [n: number, set: (all: Stage<object>) => void, more: number][] = [
    // One ship on its way in, the other one adrift.
    [76, all => { const of = all as Stage<OpensUp>, one = hail(of); of.order('light', one.who); const two = hail(of); of.order('light', (two.who + 1) % 3); run(all.session, 2) }, 20],
    // In the middle of a phrase, with one wrong note in it.
    [77, all => { leap(all.session, 26); answer(all as Stage<NextBeat>); answer(all as Stage<NextBeat>, false); run(all.session, 1) }, 20],
    // Two beams, one of them on a wick that has just been put up again, and the ground is trembling.
    [78, all => { const of = all as Stage<BorrowedLight>; leap(all.session, 28); run(all.session, 1); smash(all.session, all.battle.structById(of.mission.wicks[2].id)!); run(all.session, 20.5); of.order('link', 2); of.order('link', 0) }, 20],
    // A bench that somebody stands around, the other one in its lamp test, and a squad about to step out of the light.
    [79, all => { const { mission } = all as Stage<LastPage>, [one, two] = mission.benches; leap(all.session, 28); intrude(all, one.x + 5, one.y); two.stage = 2; run(all.session, 6); all.order('first', 1) }, 20],
    // Between two shifts: the eggs have not been calmed yet, the light has been announced, a helper is in the air.
    [80, all => { const of = all as Stage<FirstShift>; sealed(of, 1); leap(all.session, 108); run(all.session, 11.8); of.order('ally', 0); of.order('answer', of.mission.sign) }, 25],
  ]
  for (const [n, set, more] of middles) {
    const all = stage<object>(n, { busy: true, alone: false }), a = all.session
    set(all)
    const text = write(capture(a)), b = restore(read(text) as never)
    assert.equal(write(capture(b)), text, `${n} comes out of the file as it went in`)
    assert.deepEqual(b.mission!.goals(), a.mission!.goals()); assert.deepEqual(b.mission!.spots(), a.mission!.spots()); assert.deepEqual(b.mission!.choices(), a.mission!.choices())
    run(a, more); run(b, more)
    assert.equal(write(capture(b)), write(capture(a)), `${n} goes on as it would have`)
    assert.ok(told(a).length > 1)
  }
})
test('names, reasons and lines belong together', () => {
  const source = readFileSync(new URL('../src/web/minigames/interstellar-defense/missions/finale.ts', import.meta.url), 'utf8')
  assert.ok(!/process|globalThis|Math\.random|Date\.now/.test(source))
  for (const n of [76, 77, 78, 79, 80]) {
    const def = missionOf(n), script = SCRIPTS.get(n)!, { title } = JSON.parse(readFileSync(new URL(`../levels/minigames/interstellar-defense/${n}.json`, import.meta.url), 'utf8')) as { title: object }
    assert.deepEqual(title, def.name)
    for (const why of [...Object.keys(def.ends).filter(why => why !== 'done'), 'core', 'any']) assert.ok(script.lost[why]?.length, `${n} has something to say about ${why}`)
    for (const { id, when } of script.calls) if (when.on === 'task') assert.ok(source.includes(`'${when.id}'`), `${n}: nobody ever reports ${when.id} for ${id}`)
    for (const { look } of [...script.brief, ...script.calls.flatMap(call => call.lines)]) if (typeof look === 'object' && 'spot' in look) assert.ok(source.includes(`key: '${look.spot.replace(/\d+$/, '')}'`), `${n}: there is no spot ${look.spot} to look at`)
  }
})
