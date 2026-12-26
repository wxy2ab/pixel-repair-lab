// The errands and the trials of the keepers: 56, 57, 66 and 67. Most of it happens on an empty stage, without a general, without camps on
// the other side and without anybody who comes with a wave, so that every fact is one the test has set up itself. That the tasks can be
// won, lost and won with three stars against real armies is shown by the stored proofs, see `scripts/interstellar-records.ts`.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { unitIndex } from '../src/web/minigames/interstellar-defense/content'
import type { Escort } from '../src/web/minigames/interstellar-defense/escorts'
import type { Mission } from '../src/web/minigames/interstellar-defense/missions/kit'
import type { Waves } from '../src/web/minigames/interstellar-defense/missions/waves'
import { FAST_SWEEP, SWEEP } from '../src/web/minigames/interstellar-defense/radar'
import { Session } from '../src/web/minigames/interstellar-defense/session'
import { capture, read, restore, write } from '../src/web/minigames/interstellar-defense/snapshot'
import { SCRIPTS } from '../src/web/minigames/interstellar-defense/story'
import { missionOf, planOf } from '../src/web/minigames/interstellar-defense/tasks'

const STEP = 1 / 30
/** A task on an empty stage. With `waves` whoever comes by himself still does. */
function stage<M>(n: number, waves = false) {
  const session = new Session({ ...planOf(n, 1), leads: [] }, 'test'), { battle } = session, mission = session.mission as unknown as M & Pick<Mission, 'goals' | 'spots' | 'third' | 'state'>
  for (const s of battle.structs.filter(s => s.side === 1 && s.def)) battle.clear(s)
  const { waves: list } = mission as unknown as { waves: Waves }
  if (!waves) list.list = list.list.map(wave => ({ ...wave, troops: [] }))
  return { session, battle, mission, crowd: battle.crowd }
}
const run = (session: Session, seconds: number) => { for (const until = session.battle.time + seconds; session.battle.time < until && !session.over;) session.step() }
const until = (session: Session, seconds: number, done: () => boolean) => { while (session.battle.time < seconds && !session.over && !done()) session.step(); assert.ok(done(), 'it has not come about in time') }
/** Moves the hands of the clock and nothing else. */
const leap = ({ battle }: Session, to: number) => { battle.time = to; battle.ticks = Math.round(to * 30) }
/** Half a step before a moment: whatever is set up now is judged together with it. */
const brink = (session: Session, moment: number) => leap(session, moment - STEP / 2)
/** What the task has reported so far. */
const told = ({ ledger }: Session) => ledger.marks.flatMap(mark => mark.k === 'task' ? [mark.id! + mark.n] : [])
const kill = ({ battle: { crowd } }: Session, i: number, by = -1) => crowd.strike(i, 1e6, 0, 0, by < 0 ? 1 - crowd.side[i] : crowd.side[by], by, 1, 0)
/** The own core goes down in the very next step. */
const doom = ({ battle }: Session) => { const { core } = battle.sides[0]; battle.plunge(core.x, core.y, 4, 0, 1e9, 1, 'test', 0) }
const ends = (session: Session, won: boolean, why: string, stars = 0) => { const end = session.end(); assert.ok(end, 'it is not over yet'); assert.deepEqual([end.won, end.why, end.stars], [won, why, stars]) }

// ---- 56 ---------------------------------------------------------------------------------------------
interface Shuttles { cars: { escort: Escort | null; state: string }[] }
/** The next shuttle leaves right now and is at the station at once, or gets lost. */
const next = ({ session, battle, mission }: ReturnType<typeof stage<Shuttles>>, arrives: boolean) => {
  const k = mission.cars.findIndex(car => car.state === 'waiting')
  leap(session, 50 + 50 * k); session.step()
  const { i } = mission.cars[k].escort!
  if (arrives) [battle.crowd.x[i], battle.crowd.y[i]] = battle.field.at(.105, 0); else kill(session, i)
  session.step()
  assert.equal(mission.cars[k].state, arrives ? 'home' : 'lost')
}

test('56: on an open road three shuttles drive in by themselves, and all three are worth the third star', () => {
  const { session } = stage<Shuttles>(56)
  run(session, 245)
  assert.deepEqual(told(session).filter(what => !what.startsWith('wave')), ['depart1', 'home1', 'depart2', 'home2', 'depart3', 'home3'])
  ends(session, true, 'done', 3)
  assert.ok(session.battle.time > 170 && session.battle.time < 200)
})
test('56: two shuttles are enough, but the last one is waited for', () => {
  const all = stage<Shuttles>(56), { session, mission } = all, station = () => mission.spots().find(spot => spot.key === 'station')!.share
  assert.equal(station(), 0)
  next(all, true); assert.equal(station(), 1 / 3)
  next(all, true); assert.equal(station(), 2 / 3)
  assert.equal(session.over, false)
  next(all, false)
  ends(session, true, 'done', 2)
  assert.deepEqual([mission.third, mission.goals().at(-1)!.state], [false, 'lost'])
})
test('56: with the second one lost it is over at once', () => {
  const all = stage<Shuttles>(56)
  next(all, false); assert.equal(all.session.over, false)
  next(all, false); ends(all.session, false, 'shuttles')
})
test('56: a shuttle that comes in with the last step still counts, unless the core goes with it', () => {
  const night = (last: (all: ReturnType<typeof stage<Shuttles>>, i: number) => void) => {
    const all = stage<Shuttles>(56), { session, mission } = all
    next(all, true); leap(session, 100); session.step(); brink(session, 240)
    last(all, mission.cars[1].escort!.i); session.step()
    return session
  }
  const arrive = ({ battle }: ReturnType<typeof stage<Shuttles>>, i: number) => { [battle.crowd.x[i], battle.crowd.y[i]] = battle.field.at(.105, 0) }
  ends(night(() => {}), false, 'late')
  ends(night(arrive), true, 'done', 2)
  ends(night((all, i) => { arrive(all, i); doom(all.session) }), false, 'core')
})

// ---- 57 ---------------------------------------------------------------------------------------------
interface Relays { masts: { site: number; since: number; through: boolean; chased: boolean }[]; grudge: number; broken: number; cut: boolean }
/** With nobody after the relays, not even after the first answer. */
const relays = () => {
  const all = stage<Relays>(57), { battle, mission } = all, own = (k: number, side: 0 | 1) => { battle.contest.sites[mission.masts[k].site].owner = side }
  for (const mast of mission.masts) mast.chased = true
  return { ...all, own, radar: battle.structs.find(s => s.side === 0 && s.def?.role === 'radar')!, step: (seconds: number) => { const till = battle.time + seconds; while (battle.time < till && !all.session.over) { all.session.step(); mission.grudge = -1 } } }
}

test('57: a relay answers after a whole sweep that began when the place was held already, one relay after the other', () => {
  const { session, mission, own, step } = relays()
  // Both places are taken in the middle of the first sweep. It does not count, the second one is for the first relay, the third one for the other.
  step(5); own(0, 0); own(1, 0); step(SWEEP - 5 + 1)
  assert.deepEqual([mission.masts[0].through, mission.goals()[0].state], [false, 'open'])
  step(SWEEP); assert.deepEqual(mission.masts.map(mast => mast.through), [true, false])
  step(SWEEP); ends(session, true, 'done', 3)
  assert.deepEqual(told(session), ['taken1', 'taken2', 'answer1', 'answer2'])
  assert.ok(Math.abs(session.battle.time - 3 * SWEEP) < .2)
})
test('57: whoever loses the place in between waits for a sweep from the start again', () => {
  const { session, mission, own, step } = relays()
  own(0, 0); step(9); own(0, 1); step(1)
  assert.deepEqual([mission.broken, mission.goals().some(goal => goal.state === 'paused')], [1, true])
  own(0, 0); step(SWEEP - 10 + 1); assert.equal(mission.masts[0].through, false)
  step(SWEEP); assert.equal(mission.masts[0].through, true)
  assert.deepEqual(told(session), ['taken1', 'cut1', 'taken1', 'answer1'])
})
test('57: the first relay counts for good, but losing it later costs the third star', () => {
  const { session, mission, own, step } = relays()
  own(0, 0); step(2 * SWEEP + .2); assert.equal(mission.masts[0].through, true)
  own(0, 1); own(1, 0); step(2 * SWEEP)
  ends(session, true, 'done', 2)
  assert.deepEqual([mission.cut, told(session).includes('dark1')], [true, true])
})
test('57: without a radar nothing comes through, and when no sweep fits in any more it is over at once', () => {
  const { session, battle, mission, own, radar, step } = relays()
  own(0, 0); battle.clear(radar); step(SWEEP + 1)
  assert.deepEqual([mission.masts[0].through, mission.goals()[0].state], [false, 'paused'])
  leap(session, 210 - 2 * FAST_SWEEP - .5); step(.4); assert.equal(session.over, false)
  step(.2); ends(session, false, 'short')
})
test('57: nobody is told that it is too late while the study of the quick sweep may still come in time', () => {
  const { session, battle, own, radar, step } = relays()
  own(0, 0); own(1, 0); step(2 * SWEEP + .2)
  // The last sweep has been going for 3.5 s, four seconds before the end: a slow one takes 10.5 s more, a quick one 3.5.
  leap(session, 210 - 4); radar.clock = 3.5; step(.2); assert.equal(session.over, false)
  leap(session, 210 - 3); radar.clock = 5; step(.1); assert.equal(session.over, false)
  battle.sides[0].sees.add('sweep'); step(2.1); ends(session, true, 'done', 3)
  const late = relays(); late.own(0, 0); late.own(1, 0); late.step(2 * SWEEP + .2)
  leap(late.session, 210 - 3); late.radar.clock = 2; late.step(.1); ends(late.session, false, 'short')
})
test('57: the last sweep may end with the last step, unless the radar or the core goes in it', () => {
  const night = (last: (all: ReturnType<typeof relays>) => void) => {
    const all = relays(), { session, own, radar, step } = all
    own(0, 0); own(1, 0); step(2 * SWEEP + .2); brink(session, 210); radar.clock = SWEEP - STEP / 2
    last(all); step(STEP / 2)
    return session
  }
  ends(night(() => {}), true, 'done', 3)
  ends(night(({ battle, radar }) => battle.clear(radar)), false, 'late')
  ends(night(({ session }) => doom(session)), false, 'core')
})
test('57: whoever sets out for a relay has a gang after him, and after the first answer comes the last one', () => {
  const { session, battle, mission, crowd } = stage<Relays>(57, true), [{ site }] = mission.masts, gang = () => { let n = 0; for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === 1 && crowd.side[i] === 1 && crowd.post[i] === site) n++; return n }
  const marked = () => mission.spots().filter(spot => spot.key.startsWith('gang')), warned = () => mission.goals().at(-1)!.spot === 'mast0', blind = mission.spots().find(spot => spot.key === 'blind')!
  const sendHome = () => { for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === 1 && crowd.side[i] === 1) crowd.remove(i); session.step() }
  run(session, 1); assert.deepEqual([gang(), marked().length], [0, 0])
  battle.contest.sites[site].by = 0; session.step(); assert.ok(gang() > 5)
  assert.ok(marked().length === 1 && crowd.side[marked()[0].body!] === 1, 'one can see them come')
  assert.ok(Math.hypot(marked()[0].x - blind.x, marked()[0].y - blind.y) < 7, 'they come out of the blind spot')
  sendHome(); assert.equal(marked().length, 0)
  battle.contest.sites[site].owner = 0
  until(session, 30, () => mission.masts[0].through); assert.ok(!told(session).includes('gang3'))
  run(session, 8.1); assert.ok(told(session).includes('gang3') && marked().some(spot => spot.key === 'gang2') && warned())
  sendHome(); assert.deepEqual([marked().length, warned()], [0, false])
})
test('57: a gang takes a relay back that nobody guards, and the sweep has been for nothing', () => {
  const { session, battle, mission, crowd } = stage<Relays>(57, true), { site } = mission.masts[1]
  // The first one works already, and the second place is ours, but empty: not even those who used to live there are about.
  for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === 1 && crowd.side[i] === 2) crowd.remove(i)
  mission.masts[0].through = mission.masts[0].chased = true
  battle.contest.sites[site].by = 0; session.step(); battle.contest.sites[site].owner = 0
  battle.clear(battle.structs.find(s => s.side === 0 && s.def?.role === 'radar')!)
  until(session, 40, () => mission.broken > 0)
  assert.deepEqual([battle.contest.sites[site].owner, told(session)], [1, ['gang2', 'taken2', 'cut2']])
})

// ---- 66 ---------------------------------------------------------------------------------------------
interface Barges { camp: number; ships: { i: number; id: number; down: boolean }[]; scans: number; ours: Set<number>; hit: boolean }
/** Brings the next marked ship on. */
const ship = ({ session, mission }: ReturnType<typeof stage<Barges>>) => { const n = mission.ships.length; leap(session, n ? 150 : 100); until(session, session.battle.time + 1, () => mission.ships.length > n); return mission.ships[n] }
const ROCKETEER = unitIndex.get('rocketeer')!
/** Waits for the first rocketeer out of a camp. */
const rocketeers = ({ session, mission }: ReturnType<typeof stage<Barges>>, from: (i: number) => boolean) => {
  const { battle: { crowd }, ledger } = session, find = () => { for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === 1 && crowd.side[i] === 0 && crowd.type[i] === ROCKETEER && ledger.part[i] && from(i)) return i; return -1 }
  until(session, 90, () => find() >= 0)
  return { i: find(), ours: mission.ours.has(crowd.idOf(find())) }
}

test('66: a rocketeer out of the camp the player has changed himself brings down a marked ship', () => {
  const all = stage<Barges>(66), { session, battle, mission, crowd } = all
  assert.equal(session.give({ k: 'build', id: 'radar' }), null)
  assert.equal(session.give({ k: 'retool', s: mission.camp, crew: 1 }), null)
  const { i, ours } = rocketeers(all, i => session.ledger.from[i] === mission.camp)
  assert.equal(ours, true)
  until(session, 60, () => mission.scans > 0)
  const first = ship(all), { core } = battle.sides[1], plain = crowd.spawn('sunship', 1, core.x, core.y)
  assert.ok(Math.abs(crowd.max[first.i] / crowd.max[plain] - 1.4) < 1e-3 && crowd.hp[first.i] === crowd.max[first.i], 'the marked one takes more than any other')
  assert.equal(mission.spots().find(spot => spot.key === 'ship0')!.body, first.i)
  kill(session, first.i, i); session.step()
  assert.deepEqual([first.down, mission.hit, mission.third], [true, true, true])
  kill(session, ship(all).i); session.step()
  assert.equal(session.over, false)
  leap(session, 209); run(session, 2)
  ends(session, true, 'done', 3)
  assert.deepEqual(told(session).filter(what => !what.startsWith('wave')), ['scan1', 'marked1', 'down1', 'hit1', 'marked2', 'down2'])
})
test('66: rockets out of another camp, or a change the aide has made, win the night but not the third star', () => {
  for (const how of ['another camp', 'the aide'] as const) {
    const all = stage<Barges>(66), { session, battle, mission } = all
    battle.chest(0, 9999); mission.scans = 1
    if (how === 'the aide') assert.equal(session.give({ k: 'retool', s: mission.camp, crew: 1 }, 'aide'), null)
    else assert.equal(session.give({ k: 'build', id: 'armory', crew: 1 }), null)
    const camp = how === 'the aide' ? mission.camp : battle.structs.findLast(s => s.side === 0 && s.def?.id === 'armory')!.id, { i, ours } = rocketeers(all, i => session.ledger.from[i] === camp)
    assert.equal(ours, false)
    for (let k = 0; k < 2; k++) { kill(session, ship(all).i, i); session.step() }
    leap(session, 209); run(session, 2)
    ends(session, true, 'done', 2)
  }
})
test('66: at the end both ships have to be down, and somebody has to have looked at a radar', () => {
  const night = (last: (all: ReturnType<typeof stage<Barges>>) => void, scans = 1) => {
    const all = stage<Barges>(66), { session, mission } = all
    mission.scans = scans
    kill(session, ship(all).i); session.step(); ship(all); brink(session, 210)
    last(all); session.step()
    return session
  }
  ends(night(() => {}), false, 'ships')
  ends(night(({ session, mission }) => kill(session, mission.ships[1].i)), true, 'done', 2)
  ends(night(({ session, mission }) => { kill(session, mission.ships[1].i); doom(session) }), false, 'core')
  ends(night(({ session, mission }) => kill(session, mission.ships[1].i), 0), false, 'blind')
})
test('66: without a radar it is over as soon as no sweep fits in any more, and one that ends with the last step is in time', () => {
  const { session } = stage<Barges>(66)
  leap(session, 210 - FAST_SWEEP - .5); run(session, .4); assert.equal(session.over, false)
  run(session, .3); ends(session, false, 'blind')
  const all = stage<Barges>(66)
  assert.equal(all.session.give({ k: 'build', id: 'radar' }), null)
  for (let k = 0; k < 2; k++) { kill(all.session, ship(all).i); all.session.step() }
  brink(all.session, 210); all.battle.structs.find(s => s.side === 0 && s.def?.role === 'radar')!.clock = SWEEP - STEP / 2; all.session.step()
  ends(all.session, true, 'done', 2)
})
test('66: on a field that is full the marked ship comes as soon as there is room', () => {
  const { session, battle, mission, crowd } = stage<Barges>(66), own = battle.sides[1]
  while (own.count < 560) crowd.spawn('archer', 1, own.core.x, own.core.y)
  leap(session, 100); run(session, .3); assert.equal(mission.ships.length, 0)
  for (let i = 0, n = 0; i < crowd.top && n < 5; i++) if (crowd.alive[i] === 1 && crowd.side[i] === 1) { crowd.remove(i); n++ }
  run(session, .1); assert.equal(mission.ships.length, 1)
})

// ---- 67 ---------------------------------------------------------------------------------------------
interface Positions { posts: { id: number; lost: boolean }[]; kept: number[]; seen: number; begun: number; past: number }

test('67: one dome is ready again for the second shower, and takes both of them', () => {
  const { session, battle, mission } = stage<Positions>(67), strength = () => mission.posts.map(({ id }) => battle.structById(id)!.hp / 5000)
  run(session, 79); assert.equal(session.give({ k: 'cast', id: 'bastion' }), null)
  run(session, 5); assert.ok(mission.kept[0] > 500 && strength().every(share => share > .9), 'the dome holds the shower off')
  run(session, 70); assert.equal(session.give({ k: 'cast', id: 'bastion' }), null)
  run(session, 60); ends(session, true, 'done', 3)
  assert.deepEqual(told(session).filter(what => !what.startsWith('wave')), ['clouds1', 'rain1', 'dry1', 'clouds2', 'rain2', 'dry2'])
})
test('67: a shower that nothing keeps off takes one position and wears down the others for good, and one dome is one star short', () => {
  const { session, battle, mission } = stage<Positions>(67), strength = () => mission.posts.map(({ id }) => battle.structById(id)?.hp ?? 0)
  run(session, 61); assert.ok(mission.spots().some(spot => spot.key === 'shower'))
  run(session, 23); const after = strength(); assert.ok(after[1] === 0 && [after[0], after[2]].every(hp => hp > 500 && hp < 2500), 'three positions have been hit: ' + after)
  assert.deepEqual([mission.kept[0], mission.goals().at(-1)!.state], [0, 'lost'])
  run(session, 60); assert.deepEqual(strength(), after)
  run(session, 9); assert.equal(session.give({ k: 'cast', id: 'bastion' }), null)
  run(session, 60); ends(session, true, 'done', 2)
  assert.deepEqual(told(session).filter(what => /soaked|dry|lost/.test(what)), ['lost1', 'soaked1', 'dry2'])
})
test('67: nobody holds out through both showers without a dome', () => {
  const { session } = stage<Positions>(67)
  leap(session, 79); run(session, 5); leap(session, 154); run(session, 5)
  ends(session, false, 'posts')
})
test('67: a dome that nobody has called for does not count', () => {
  const { session, battle, mission } = stage<Positions>(67), [x, y] = battle.field.at(.33, 0)
  leap(session, 79); battle.fields.raise({ side: 0, x, y, r: 11, hp: 5000, until: 95, struct: mission.posts[0].id })
  run(session, 5); assert.deepEqual([mission.kept[0], told(session).includes('soaked1')], [0, true])
})
test('67: one position may go, with the second one it is over at once, also in the last step', () => {
  const night = (last: (all: ReturnType<typeof stage<Positions>>) => void) => {
    const all = stage<Positions>(67), { session, battle, mission } = all
    // It has rained already.
    mission.seen = mission.begun = mission.past = 2
    battle.batter(battle.structById(mission.posts[0].id), 1e6, 1); session.step()
    assert.deepEqual([session.over, mission.goals()[1].done], [false, 2])
    brink(session, 210)
    last(all); session.step()
    return session
  }
  ends(night(() => {}), true, 'done', 2)
  ends(night(({ battle, mission }) => battle.batter(battle.structById(mission.posts[2].id), 1e6, 1)), false, 'posts')
  ends(night(({ session }) => doom(session)), false, 'core')
})

// ---- all of them ------------------------------------------------------------------------------------
test('a battle that is stored in the middle of a task goes on to the last bit', () => {
  const middles: readonly [n: number, set: (all: ReturnType<typeof stage<object>>) => void, more: number][] = [
    // A shuttle on the road with a wave in front of it.
    [56, ({ session }) => { leap(session, 48); run(session, 5) }, 30],
    // A place in own hands, a sweep that counts, and a gang on its way.
    [57, ({ session, battle }) => { battle.contest.sites[3].by = 0; run(session, 1); battle.contest.sites[3].owner = 0; run(session, 16) }, 22],
    // A camp that has just changed over, and a marked ship in the air.
    [66, ({ session, mission }) => { assert.equal(session.give({ k: 'retool', s: (mission as unknown as Barges).camp, crew: 1 }), null); assert.equal(session.give({ k: 'build', id: 'radar' }), null); run(session, 12); leap(session, 98); run(session, 4) }, 25],
    // In the middle of a shower, under a dome that is about to break.
    [67, ({ session }) => { run(session, 36); leap(session, 79); assert.equal(session.give({ k: 'cast', id: 'bastion' }), null); run(session, 2.2) }, 25],
  ]
  for (const [n, set, more] of middles) {
    const all = stage<object>(n, true), a = all.session
    set(all)
    const text = write(capture(a)), b = restore(read(text) as never)
    assert.equal(write(capture(b)), text, `${n} comes out of the file as it went in`)
    assert.deepEqual(b.mission!.goals(), a.mission!.goals()); assert.deepEqual(b.mission!.spots(), a.mission!.spots())
    run(a, more); run(b, more)
    assert.equal(write(capture(b)), write(capture(a)), `${n} goes on as it would have`)
    assert.ok(told(a).length > 1)
  }
})
test('names, reasons and lines belong together', () => {
  const source = readFileSync(new URL('../src/web/minigames/interstellar-defense/missions/human.ts', import.meta.url), 'utf8'), words = new Set([...source.matchAll(/this\.tell\(([^\n]*)/g)].flatMap(([, rest]) => [...rest.matchAll(/'(\w+)'/g)].map(([, word]) => word)))
  for (const n of [56, 57, 66, 67]) {
    const def = missionOf(n), script = SCRIPTS.get(n)!, { title } = JSON.parse(readFileSync(new URL(`../levels/minigames/interstellar-defense/${n}.json`, import.meta.url), 'utf8')) as { title: object }
    assert.deepEqual(title, def.name)
    for (const why of [...Object.keys(def.ends).filter(why => why !== 'done'), 'core', 'any']) assert.ok(script.lost[why]?.length, `${n} has something to say about ${why}`)
    for (const { id, when } of script.calls) if (when.on === 'task') assert.ok(words.has(when.id), `${n}: nobody ever reports ${when.id} for ${id}`)
    for (const { look } of [...script.brief, ...script.calls.flatMap(call => call.lines)]) if (typeof look === 'object' && 'spot' in look) assert.ok(source.includes(`key: '${look.spot.replace(/\d+$/, '')}'`), `${n}: there is no spot ${look.spot} to look at`)
    assert.ok(script.brief.length >= 3 && script.brief.length <= 7 && script.calls.length >= 3 && !script.won.at(-1)!.heard && !script.won.at(-1)!.stars)
  }
})
