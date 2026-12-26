// The errands and the trials of the swarm: 58, 59, 68 and 69. Most of it happens on an empty stage, without a general, without camps on
// the other side and without anybody who comes with a wave, so that every fact is one the test has set up itself. That the tasks can be
// won, lost and won with three stars against real armies is shown by the stored proofs, see `scripts/interstellar-records.ts`.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { drillId } from '../src/web/minigames/interstellar-defense/content'
import type { Mission } from '../src/web/minigames/interstellar-defense/missions/kit'
import type { Waves } from '../src/web/minigames/interstellar-defense/missions/waves'
import { Session } from '../src/web/minigames/interstellar-defense/session'
import { capture, read, restore, write } from '../src/web/minigames/interstellar-defense/snapshot'
import { SCRIPTS } from '../src/web/minigames/interstellar-defense/story'
import { missionOf, planOf } from '../src/web/minigames/interstellar-defense/tasks'

const STEP = 1 / 30
/** A task on an empty stage: only the guns of 68 stay where they are. With `waves` whoever comes by himself still does. */
function stage<M>(n: number, waves = false, seed = 1) {
  const session = new Session({ ...planOf(n, seed), leads: [] }, 'test'), { battle } = session, mission = session.mission as unknown as M & Pick<Mission, 'goals' | 'spots' | 'choices' | 'third'>
  for (const s of battle.structs.filter(s => s.side === 1 && s.def && s.def.id !== 'howitzer')) battle.clear(s)
  const { waves: list } = mission as unknown as { waves?: Waves }
  if (!waves && list) list.list = list.list.map(wave => ({ ...wave, troops: [] }))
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
/** The own core goes down in the very next step. */
const doom = ({ battle }: Session) => { const { core } = battle.sides[0]; battle.plunge(core.x, core.y, 4, 0, 1e9, 1, 'test', 0) }
const ends = (session: Session, won: boolean, why: string, stars = 0) => { const end = session.end(); assert.ok(end, 'it is not over yet'); assert.deepEqual([end.won, end.why, end.stars], [won, why, stars]) }

// ---- 58 ---------------------------------------------------------------------------------------------
interface Nests { nests: { site: number; id: number; lost: boolean }[]; order: number[]; parties: { nest: number; turn: number; then: number; gone: boolean }[]; waves: Waves }
/** With nobody on his way to the eggs. */
const hatchery = () => { const all = stage<Nests>(58); while (all.mission.parties.length < 6) all.mission.parties.push({ nest: 0, turn: -1, then: -1, gone: true }); return all }
const smash = ({ battle, mission }: ReturnType<typeof stage<Nests>>, k: number) => battle.batter(battle.structById(mission.nests[k].id), 1e6, 1)

test('58: three chambers that nobody touches hatch when the time is up', () => {
  const { session, mission } = hatchery()
  assert.equal(new Set(mission.nests.map(({ site }) => session.battle.contest.sites[site].def.id)).size, 3)
  leap(session, 209); run(session, .9); assert.equal(session.over, false)
  run(session, .2); ends(session, true, 'done', 3)
})
test('58: a clutch goes with its chamber or with its place, and with the second one it is over at once', () => {
  const all = hatchery(), { session, battle, mission } = all
  run(session, 1); smash(all, 1); session.step()
  assert.deepEqual([told(session), session.over, mission.goals()[1].done, mission.goals().at(-1)!.state], [['lost1'], false, 2, 'lost'])
  battle.contest.sites[mission.nests[0].site].owner = 1; session.step()
  assert.equal(battle.structById(mission.nests[0].id), undefined)
  ends(session, false, 'nests')
})
test('58: one chamber short is one star short, and in the last step the eggs come before the clock', () => {
  const night = (last: (all: ReturnType<typeof hatchery>) => void) => { const all = hatchery(); run(all.session, 1); smash(all, 0); brink(all.session, 210); last(all); all.session.step(); return all.session }
  ends(night(() => {}), true, 'done', 2)
  ends(night(all => smash(all, 2)), false, 'nests')
  ends(night(({ session }) => doom(session)), false, 'core')
})
test('58: a party thinks better of it on its way and says so, and whoever has nothing left to go for looks for the next nest', () => {
  const all = stage<Nests>(58, true), { session, mission, crowd } = all
  const after = (k: number) => { const own = new Set(mission.waves.sent[k]), sites = new Set<number>(); for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === 1 && own.has(crowd.idOf(i))) sites.add(crowd.post[i]); return [...sites] }
  leap(session, 84); session.step(); assert.equal(mission.parties.length, 3)
  const [, , { nest: first }] = mission.parties
  assert.deepEqual([first, after(2)], [mission.order[0], [mission.nests[first].site]])
  run(session, 1); leap(session, 101.1); session.step()
  const { nest: second } = mission.parties[2]
  assert.deepEqual([second, after(2), told(session).includes('turn1')], [mission.order[2], [mission.nests[second].site], true])
  assert.equal(mission.spots().find(spot => spot.key === 'nest' + second)!.state, 'active')
  smash(all, second); run(session, .2)
  const { nest: third } = mission.parties[2]
  assert.ok(third !== second && !mission.nests[third].lost); assert.deepEqual(after(2), [mission.nests[third].site])
})
test('58: which nest comes first is different from battle to battle', () => {
  assert.ok(new Set(Array.from({ length: 8 }, (_, seed) => stage<Nests>(58, false, seed + 1).mission.order.join())).size > 2)
})

// ---- 59 ---------------------------------------------------------------------------------------------
interface Choir { order: number[]; towers: { site: number; lit: boolean; hush: number }[]; wrong: number }
const choir = (seed = 1) => {
  const all = stage<Choir>(59, false, seed), { session, battle, mission } = all
  return { ...all, own: (nth: number, side: 0 | 1 = 0) => { battle.contest.sites[mission.towers[mission.order[nth]].site].owner = side; session.step() }, ring: (nth: number) => session.give({ k: 'mission', act: 'ring', a: mission.order[nth] }) }
}

test('59: three towers in the right order are the whole song', () => {
  const { session, own } = choir()
  own(0); own(1); assert.equal(session.over, false); own(2)
  ends(session, true, 'done', 3)
  assert.deepEqual(told(session), ['right1', 'right2', 'right3'])
})
test('59: a tower that rings too early is silent for a while and can be rung again when its turn comes', () => {
  const { session, battle, mission, own, ring } = choir()
  run(session, 1); own(2)
  assert.deepEqual([mission.wrong, mission.goals().at(-1)!.state, ring(2)], [1, 'lost', 'cooling'])
  own(0); own(1); assert.deepEqual([ring(2), session.over], ['cooling', false])
  run(session, 12); assert.equal(mission.choices()[2].ready, true)
  assert.equal(ring(2), null); assert.equal(ring(2), 'cooling'); session.step()
  ends(session, true, 'done', 2)
  assert.equal(battle.winner, 0)
})
test('59: ringing by hand out of turn is one more wrong beat', () => {
  const { session, mission, own, ring } = choir()
  own(1); run(session, 12.1); assert.equal(ring(1), null); session.step()
  assert.deepEqual([mission.wrong, mission.towers.some(tower => tower.lit)], [2, false])
})
test('59: a tower that sings goes on singing, and one that does not yet rings anew when its place is taken back', () => {
  const { session, own, ring } = choir()
  own(0); own(0, 1); own(2); own(2, 1); own(1); own(2)
  ends(session, true, 'done', 2)
  assert.deepEqual(told(session).map(what => what.replace(/^taken\d/, 'taken')), ['right1', 'wrong1', 'taken', 'right2', 'right3'])
  assert.equal(ring(0), 'over')
})
test('59: orders for towers that are not ours, that sing already or do not exist are refused', () => {
  const { session, own, ring } = choir()
  own(0)
  assert.deepEqual([ring(0), ring(1), session.give({ k: 'mission', act: 'ring', a: 7 }), session.give({ k: 'mission', act: 'whistle' })], ['done', 'foreign', 'unknown', 'unknown'])
})
test('59: the song may end with the last step, unless the core goes with it', () => {
  const night = (last: (all: ReturnType<typeof choir>) => void) => { const all = choir(); all.own(0); all.own(1); brink(all.session, 240); last(all); all.session.step(); return all.session }
  ends(night(() => {}), false, 'late')
  ends(night(({ own }) => own(2)), true, 'done', 3)
  ends(night(({ session, own }) => { doom(session); own(2) }), false, 'core')
})
test('59: the order can be read and seen without any sound, and it is another one in another battle', () => {
  const { mission } = choir(), glyphs = ['circle', 'triangle', 'square'], names = ['圆', '三角', '方']
  assert.deepEqual(mission.choices().map(choice => choice.glyph), mission.order.map(k => glyphs[k]))
  assert.ok(mission.goals()[0].text.zh.includes(mission.order.map(k => names[k]).join('、')))
  assert.deepEqual(mission.spots().map(({ glyph, form }) => [glyph, form]), glyphs.map((glyph, k) => [glyph, k + 1]))
  assert.ok(new Set(Array.from({ length: 8 }, (_, seed) => choir(seed + 1).mission.order.join())).size > 2)
})

// ---- 68 ---------------------------------------------------------------------------------------------
interface Guns { guns: { id: number; down: boolean }[]; pits: number[] }
const wreck = ({ battle }: ReturnType<typeof stage<Guns>>, id: number) => battle.batter(battle.structById(id), 1e7, battle.structById(id)?.side ? 0 : 1)

test('68: three guns that really fire, and the star for whoever silences them before two minutes are over', () => {
  for (const [at, stars] of [[100, 3], [120.1, 2]] as const) {
    const all = stage<Guns>(68), { session, battle, mission } = all
    run(session, 8); assert.ok(mission.guns.length === 3 && mission.guns.every(({ id }) => battle.structById(id)!.firedAt > 0))
    for (const [k, { id }] of mission.guns.entries()) { leap(session, at - 2 + k); wreck(all, id); session.step(); assert.equal(session.over, k === 2) }
    ends(session, true, 'done', stars)
    assert.deepEqual(told(session).filter(what => what.startsWith('hush')), ['hush1', 'hush2', 'hush3'])
  }
})
test('68: one of the first pits has to survive, and one that has been dug later does not stand in for it', () => {
  const all = stage<Guns>(68), { session, battle, mission } = all
  assert.equal(mission.pits.length, 2)
  battle.chest(0, 9999); assert.equal(session.give({ k: 'build', id: 'pit' }), null)
  wreck(all, mission.pits[0]); session.step(); assert.deepEqual([session.over, told(session)], [false, ['pit1']])
  wreck(all, mission.pits[1]); session.step(); ends(session, false, 'pits')
  assert.equal(battle.structs.filter(s => s.side === 0 && s.def?.id === 'pit').length, 1)
})
test('68: the last gun may fall in the last step, unless the last pit or the core falls with it', () => {
  const night = (last: (all: ReturnType<typeof stage<Guns>>) => void) => {
    const all = stage<Guns>(68), { session, mission } = all
    wreck(all, mission.guns[0].id); wreck(all, mission.guns[1].id); wreck(all, mission.pits[0]); session.step(); brink(session, 180)
    last(all); session.step()
    return session
  }
  const third = (all: ReturnType<typeof stage<Guns>>) => wreck(all, all.mission.guns[2].id)
  ends(night(() => {}), false, 'late')
  ends(night(third), true, 'done', 2)
  ends(night(all => { third(all); wreck(all, all.mission.pits[1]) }), false, 'pits')
  ends(night(all => { third(all); doom(all.session) }), false, 'core')
})

// ---- 69 ---------------------------------------------------------------------------------------------
interface Lessons { shown: boolean[]; waves: Waves }
const PUPILS = [['stinger', 'pit'], ['rhino', 'burrow']] as const
/** Orders every lesson as soon as it can be paid for. */
const teach = ({ session, battle }: ReturnType<typeof stage<Lessons>>, seconds: number) => {
  const { done } = battle.sides[0]
  until(session, seconds, () => {
    for (const [unit, camp] of PUPILS) { const n = [1, 2, 3].find(n => !done.has(drillId(unit, n))); if (n && battle.ticks % 15 === 0) session.give({ k: 'research', s: battle.structs.find(s => s.side === 0 && s.def?.id === camp)!.id, id: drillId(unit, n) }) }
    return PUPILS.every(([unit]) => done.has(drillId(unit, 3)))
  })
}

test('69: what they start with is enough for both courses in good time, and holding out then is worth two stars', () => {
  const all = stage<Lessons>(69), { session, mission } = all
  teach(all, 120); assert.deepEqual(told(session).filter(what => !what.startsWith('wave')), ['stinger1', 'rhino1', 'stinger2', 'rhino2', 'stinger3', 'rhino3'])
  assert.deepEqual([session.over, mission.goals()[1].state, mission.goals()[2].state], [false, 'done', 'done'])
  leap(session, 239); run(session, .9); assert.equal(session.over, false)
  run(session, .2); ends(session, true, 'done', 2)
})
test('69: the third star asks for a charge and for a cloud of venom that have really happened', () => {
  const all = stage<Lessons>(69), { session, battle, mission } = all
  battle.drill(0, 'stinger', 3); battle.drill(0, 'rhino', 3)
  run(session, 30); assert.deepEqual(mission.shown, [false, false])
  mission.waves.release({ at: 0, troops: [{ unit: 'nailer', count: 60 }], from: .62 })
  until(session, 120, () => mission.shown.every(Boolean))
  assert.deepEqual(told(session).filter(what => /cloud|charge/.test(what)).sort(), ['charge1', 'cloud1'])
  leap(session, 239); run(session, 2); ends(session, true, 'done', 3)
})
test('69: as soon as the lessons do not fit in any more it is over', () => {
  const { session } = stage<Lessons>(69)
  leap(session, 240 - 56 - .5); run(session, .4); assert.equal(session.over, false)
  run(session, .3); ends(session, false, 'short')
})
test('69: the last lesson may end with the last step, unless the camp or the core goes with it', () => {
  const night = (last: (all: ReturnType<typeof stage<Lessons>>, camp: number) => void) => {
    const all = stage<Lessons>(69), { session, battle } = all, camp = battle.structs.find(s => s.side === 0 && s.def?.id === 'burrow')!
    battle.chest(0, 9999); battle.drill(0, 'stinger', 3)
    for (const n of [1, 2, 3]) { assert.equal(session.give({ k: 'research', s: camp.id, id: drillId('rhino', n) }), null); if (n < 3) { camp.project!.left = STEP / 2; session.step() } }
    brink(session, 240); camp.project!.left = STEP / 2
    last(all, camp.id); session.step()
    return session
  }
  ends(night(() => {}), true, 'done', 2)
  ends(night(({ battle }, camp) => battle.batter(battle.structById(camp), 1e6, 1)), false, 'late')
  ends(night(({ session }) => doom(session)), false, 'core')
})

// ---- all of them ------------------------------------------------------------------------------------
test('a battle that is stored in the middle of a task goes on to the last bit', () => {
  const middles: readonly [n: number, set: (all: ReturnType<typeof stage<object>>) => void, more: number][] = [
    // Three parties on their way, one of which is about to change its mind.
    [58, ({ session }) => { leap(session, 84); run(session, 9) }, 14],
    // One tower that has rung too early, and one that sings.
    [59, ({ session, battle, mission }) => { const { order, towers } = mission as unknown as Choir; for (const k of [2, 0]) { run(session, 2); battle.contest.sites[towers[order[k]].site].owner = 0 } run(session, 1) }, 14],
    // Two guns that go on, and whoever has come to look after them.
    [68, ({ session, battle, mission }) => { leap(session, 80); run(session, 6); battle.batter(battle.structById((mission as unknown as Guns).guns[1].id), 1e7, 0); run(session, 1) }, 14],
    // In the middle of a lesson.
    [69, ({ session, battle }) => { for (const [unit, camp] of PUPILS) assert.equal(session.give({ k: 'research', s: battle.structs.find(s => s.side === 0 && s.def?.id === camp)!.id, id: drillId(unit, 1) }), null); leap(session, 34); run(session, 7) }, 14],
  ]
  for (const [n, set, more] of middles) {
    const all = stage<object>(n, true), a = all.session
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
  const source = readFileSync(new URL('../src/web/minigames/interstellar-defense/missions/swarm.ts', import.meta.url), 'utf8'), words = new Set([...source.matchAll(/this\.tell\(([^\n]*)/g)].flatMap(([, rest]) => [...rest.matchAll(/'(\w+)'/g)].map(([, word]) => word)))
  for (const n of [58, 59, 68, 69]) {
    const def = missionOf(n), script = SCRIPTS.get(n)!, { title } = JSON.parse(readFileSync(new URL(`../levels/minigames/interstellar-defense/${n}.json`, import.meta.url), 'utf8')) as { title: object }
    assert.deepEqual(title, def.name)
    for (const why of [...Object.keys(def.ends).filter(why => why !== 'done'), 'core', 'any']) assert.ok(script.lost[why]?.length, `${n} has something to say about ${why}`)
    for (const { id, when } of script.calls) if (when.on === 'task') assert.ok(words.has(when.id), `${n}: nobody ever reports ${when.id} for ${id}`)
    for (const { look } of [...script.brief, ...script.calls.flatMap(call => call.lines)]) if (typeof look === 'object' && 'spot' in look) assert.ok(source.includes(`key: '${look.spot.replace(/\d+$/, '')}'`), `${n}: there is no spot ${look.spot} to look at`)
    assert.ok(script.brief.length >= 3 && script.brief.length <= 7 && script.calls.length >= 3 && !script.won.at(-1)!.heard && !script.won.at(-1)!.stars)
  }
})
