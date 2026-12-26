// What can go wrong while battles, tapes and progress are kept: other versions of the game, two windows, a full device, a clock that was
// ahead, damaged fields, one battle that ends in two ways. Each of these has gone wrong once.
import assert from 'node:assert/strict'
import test, { beforeEach } from 'node:test'
import { conclude } from '../src/web/minigames/interstellar-defense/conclude'
import { blankLaurels, isEarned, merge, progressOf, stateOf, unlockOf, type Entry } from '../src/web/minigames/interstellar-defense/honours/laurels'
import { ALL, planOfEndless, planOfFree, planOfWatch, type FreeRules } from '../src/web/minigames/interstellar-defense/plan'
import { handOver } from '../src/web/minigames/interstellar-defense/practice'
import { Projector } from '../src/web/minigames/interstellar-defense/projector'
import { readSave, recordLevel, tellGallery, writeSave } from '../src/web/minigames/interstellar-defense/save'
import { Session } from '../src/web/minigames/interstellar-defense/session'
import { againOf, tried } from '../src/web/minigames/interstellar-defense/shell/again'
import { mainOf } from '../src/web/minigames/interstellar-defense/shell/progress'
import * as store from '../src/web/minigames/interstellar-defense/store'
import { Recorder, type Tape } from '../src/web/minigames/interstellar-defense/tape'
import { FINALE, planOf, TASK_COUNT } from '../src/web/minigames/interstellar-defense/tasks'

class Drawer {
  readonly all = new Map<string, string>(); full = false
  get length() { return this.all.size }
  key(k: number) { return [...this.all.keys()][k] ?? null }
  getItem(key: string) { return this.all.get(key) ?? null }
  setItem(key: string, value: string) { if (this.full) throw new DOMException('full', 'QuotaExceededError'); this.all.set(key, String(value)) }
  removeItem(key: string) { this.all.delete(key) }
}
let drawer: Drawer
/** A shelf that keeps things for good, as far as anybody can tell, and refuses when it is told to. */
const lasting = () => { const own = store.memoryShelf(), shelf = { ...own, lasts: true, refuses: false, put: async (...all: Parameters<store.Shelf['put']>) => { if (shelf.refuses) throw new DOMException('full', 'QuotaExceededError'); return own.put(...all) }, swap: async (...all: Parameters<store.Shelf['swap']>) => { if (shelf.refuses) throw new DOMException('full', 'QuotaExceededError'); return own.swap(...all) } }; store.useShelf(shelf); return shelf }
let shelf: ReturnType<typeof lasting>
const real = Date.now
beforeEach(() => { drawer = new Drawer(); Object.defineProperty(globalThis, 'localStorage', { value: drawer, configurable: true }); shelf = lasting(); Date.now = real })
const run = (session: Session, seconds: number, recorder?: Recorder) => { for (let k = 0; k < seconds * 30 && !session.over; k++) { session.step(); recorder?.step() } }
const begun = (n: number, seconds: number, seed = 7) => { const session = new Session(planOf(n, seed, ALL)), recorder = new Recorder(session); run(session, seconds, recorder); return { session, recorder } }
const HOME: FreeRules = { race: 'human', foe: 'swarm', map: 'causeway', layout: 0, band: 'captain', sky: 'none', doctrine: 'any' }
const played = (film: Projector, to = film.tape.ticks) => { film.jump(to); while (!film.wind(50)); return { tick: film.tick, broken: film.broken } }

test('a battle from another version of the game is shown, and never gone on with', async () => {
  const { session, recorder } = begun(8, 5)
  await store.keepBattle('auto', session, { seals: recorder.seals })
  const [save] = await store.listBattles(), old = { ...save, shot: { ...save.shot, print: 'other' } }
  assert.equal(mainOf([save]).k, 'resume')
  await shelf.put('battles', 'auto', old)
  assert.equal((await store.listBattles()).length, 1, 'it still stands on the page of the saves')
  assert.equal(store.current(old), false); assert.equal(store.troubleOf(old), 'foreign'); assert.throws(() => store.resume(old))
  assert.notEqual(mainOf(await store.listBattles()).k, 'resume', 'the great button leads somewhere else')
})

test('a finale that has not been opened gives nothing, however often it is begun again', () => {
  for (const n of [FINALE, TASK_COUNT]) {
    const first = tried(n)
    assert.equal(first.trial, true); assert.equal(new Session(first).counts, false)
    const again = againOf(againOf(first)); assert.equal(again.trial, true); assert.equal(again.task, n)
    // Not even if somebody passes on a plan that says otherwise.
    assert.equal(againOf(planOf(n, 3, ALL)).trial, true)
  }
  for (let n = 1; n < FINALE; n++) recordLevel(n, 1, 100)
  assert.ok(!againOf(tried(FINALE)).trial, 'and it counts as soon as it is open')
})

test('whoever cannot store a battle says so, and says otherwise as soon as it works again', async () => {
  const { session } = begun(1, 3)
  assert.equal(await store.keepBattle('auto', session), true); assert.equal(store.lasting(), true)
  shelf.refuses = true
  assert.equal(await store.keepBattle('auto', session), false); assert.equal(store.lasting(), false)
  shelf.refuses = false
  assert.equal(await store.keepBattle('auto', session), true); assert.equal(store.lasting(), true)
  // Without room for the mark of this player nobody would find the battle again.
  drawer = new Drawer(); Object.defineProperty(globalThis, 'localStorage', { value: drawer, configurable: true }); drawer.full = true
  store.house.clear()
  assert.equal(await store.keepBattle('auto', session), false)
  drawer.full = false; store.house.clear()
})

test('a clock that was ahead once costs neither the newest backup nor the newest tape', async () => {
  const day = 864e5, { session, recorder } = begun(1, 2)
  recordLevel(1, 3, 60)
  Date.now = () => real() + 400 * day
  for (let k = 0; k < 4; k++) { const now = real() + (400 + k) * day; Date.now = () => now; assert.equal(await store.startOver(), true); recordLevel(1, 1, 60) }
  for (let k = 0; k < store.KEPT + 2; k++) await store.keepTape({ ...recorder.tape(real() + (400 + k) * day), id: 'ahead' + k }, session)
  Date.now = real
  recordLevel(5, 3, 77)
  assert.equal(await store.startOver(), true)
  const backups = await store.listBackups(), stars = await Promise.all(backups.map(async o => (await store.openParcel(o.text)).parcel.shared.levels[5]?.stars))
  assert.equal(backups.length, 3); assert.ok(stars.includes(3), 'what has just been cleared can be brought back')
  await store.keepTape({ ...recorder.tape(), id: 'now' }, session)
  assert.ok(await store.tapeOf('now'), 'the battle that has just been fought can be watched')
  assert.ok((await store.listReels()).length <= store.KEPT)
})

test('replacing everything either works or changes nothing', async () => {
  const there = begun(3, 8)
  recordLevel(9, 3, 90)
  await store.keepBattle('manual-1', there.session); await store.keepTape(there.recorder.tape(), there.session)
  const text = await store.exportAll()
  drawer.all.clear(); shelf = lasting()
  const here = begun(4, 6)
  recordLevel(1, 2, 80); await store.keepBattle('manual-2', here.session); await store.keepBattle('auto', here.session)
  const { parcel } = await store.openParcel(text), state = async () => JSON.stringify([readSave(), store.tale.read(), store.records.read(), (await store.listBattles()).map(o => [o.slot, o.seal]), await store.listReels()]), before = await state(), whole = shelf.swap
  // The backup finds room, the parcel does not.
  let calls = 0
  shelf.swap = async changes => { if (++calls > 1) throw new DOMException('full', 'QuotaExceededError'); return whole(changes) }
  assert.equal(await store.importAll(parcel, 'replace'), null)
  assert.equal(await state(), before)
  shelf.swap = whole
  assert.deepEqual(await store.importAll(parcel, 'replace'), { left: 0 })
  assert.deepEqual(readSave().levels, { 9: { stars: 3, seconds: 90 } })
  assert.deepEqual((await store.listBattles()).map(o => [o.slot, o.shot.id]), [['manual-1', there.session.id]])
})

test('joining takes the later moment of a battle, and says what found no place', async () => {
  const { session, recorder } = begun(3, 6)
  await store.keepBattle('manual-1', session, {}, 1000)
  const early = await store.exportAll()
  run(session, 10, recorder)
  await store.keepBattle('manual-1', session, {}, 2000)
  const late = await store.exportAll(), later = Math.round(session.battle.time)
  const at = async () => Math.round((await store.battleIn('manual-1'))!.face.seconds)
  assert.deepEqual(await store.importAll((await store.openParcel(early)).parcel, 'join'), { left: 0 }); assert.equal(await at(), later, 'the earlier one does not take its place')
  drawer.all.clear(); shelf = lasting()
  await store.importAll((await store.openParcel(early)).parcel, 'join')
  assert.deepEqual(await store.importAll((await store.openParcel(late)).parcel, 'join'), { left: 0 }); assert.equal(await at(), later, 'the later one does'); assert.equal((await store.listBattles()).length, 1)
  // Two battles for the same place: both stay, and a second time brings nothing new.
  drawer.all.clear(); shelf = lasting()
  await store.keepBattle('auto', begun(4, 3).session, {}, 3000)
  const theirs = await store.exportAll()
  drawer.all.clear(); shelf = lasting()
  await store.keepBattle('auto', begun(6, 3).session, {}, 4000)
  for (let k = 0; k < 2; k++) { assert.deepEqual(await store.importAll((await store.openParcel(theirs)).parcel, 'join'), { left: 0 }); assert.deepEqual((await store.listBattles()).map(o => [o.slot, o.face.task]), [['auto', 6], ['manual-1', 4]]) }
  // Every slot taken by battles of its own.
  drawer.all.clear(); shelf = lasting()
  for (const [k, slot] of store.MANUAL.entries()) await store.keepBattle(slot, begun(2, 2, 100 + k).session)
  assert.deepEqual(await store.importAll((await store.openParcel(late)).parcel, 'join'), { left: 1 })
  assert.equal((await store.listBattles()).length, store.MANUAL.length)
})

test('of two watches of the same length the quicker one is kept', async () => {
  const watch = (seconds: number) => ({ watches: { 'human|cadet': { wave: 20, seconds, at: 5, map: 'causeway' } } })
  store.records.write(watch(1500))
  const text = await store.exportAll()
  store.records.write(watch(1900))
  await store.importAll((await store.openParcel(text)).parcel, 'join')
  assert.equal(store.records.read().watches['human|cadet'].seconds, 1500)
  store.records.write(watch(1200))
  await store.importAll((await store.openParcel(text)).parcel, 'join')
  assert.equal(store.records.read().watches['human|cadet'].seconds, 1200)
})

test('one battle that ended in two ways counts once, and nobody gives back a reward', () => {
  const entry = (at: number, ...ids: string[]): Entry => ({ at, from: { purpose: 'task', race: 'human', task: 8 }, proofs: Object.fromEntries(ids.map(id => [id, { t: 30 }])), words: {} })
  const here = { ...blankLaurels(), entries: { one: entry(5, 'A90') }, settled: ['one'], claimed: ['A90'] }, there = { ...blankLaurels(), entries: { one: entry(9, 'A40', 'A21') }, settled: ['one'] }
  for (const both of [merge(here, there), merge(there, here)]) {
    assert.deepEqual(Object.keys(both.entries.one.proofs).sort(), ['A21', 'A40'], 'the two endings are not added up')
    assert.equal(stateOf(both, {}, 'A90'), 'claimed'); assert.deepEqual(progressOf(both, {}, 'A90'), { done: 1, of: 1 }); assert.deepEqual(unlockOf(both, {}, 'A90'), { at: null, note: null, from: null })
    assert.equal(stateOf(both, {}, 'A40'), 'ready')
  }
  assert.equal(isEarned(blankLaurels(), {}, 'A90'), false)
  // The same for one that takes several battles.
  assert.deepEqual(unlockOf({ ...blankLaurels(), claimed: ['A91'] }, {}, 'A91'), { at: null, note: null, from: null })
})

test('starting over and replacing take the marks in the hall along', async () => {
  const marks = () => [...drawer.all.keys()].filter(key => key.includes('mini-campaign:won:')).sort()
  drawer.all.set('pixel-repair-lab:mini-campaign:won:mini-star-claw-03', '1')
  recordLevel(1, 3, 60); recordLevel(2, 2, 70); tellGallery()
  assert.equal(marks().length, 3)
  const text = await store.exportAll()
  assert.equal(await store.startOver(), true)
  assert.deepEqual(marks(), ['pixel-repair-lab:mini-campaign:won:mini-star-claw-03'], 'and only those of this game')
  recordLevel(7, 1, 70); tellGallery()
  await store.importAll((await store.openParcel(text)).parcel, 'replace')
  assert.deepEqual(marks().map(key => key.slice(-24)), ['nterstellar-defense-01', 'nterstellar-defense-02', 'on:mini-star-claw-03'].map(end => marks().find(key => key.endsWith(end))!.slice(-24)))
})

test('whatever stands in the main save, it can be read', () => {
  const read = (raw: unknown) => { drawer.all.set('pixel-repair-lab:interstellar-defense', typeof raw === 'string' ? raw : JSON.stringify(raw)); return readSave() }
  for (const raw of ['5', '[]', 'null', '"x"', '{', { free: null }, { free: 7, levels: 3, best: [], duties: 4 }, { speed: 0 }, { speed: 'fast' }, { quality: 9 }]) {
    const save = read(raw)
    assert.ok([1, 2, 3].includes(save.speed)); assert.ok(save.quality === undefined || [0, 1, 2, 3].includes(save.quality)); assert.deepEqual(save.levels, {})
    assert.doesNotThrow(() => { mainOf([]); new Session(planOfFree({ ...HOME, ...save.free, layout: null, sky: 'none', doctrine: 'any' }, 1, save.duties)) })
  }
  const save = read({ speed: 3, quality: 1, taught: true, free: { race: 'dragon', foe: 'dark', map: 'nowhere', band: 'legend', layout: 5 }, levels: { 1: { stars: 3, seconds: 60 }, 2: { stars: 9, seconds: 5 }, 3: null, 99: { stars: 1, seconds: 5 } }, best: { legend: 400, nobody: 2 }, duties: { base: true } })
  assert.equal(save.speed, 3); assert.equal(save.quality, 1); assert.equal(save.taught, true); assert.equal(save.duties.base, true)
  assert.deepEqual([save.free.foe, save.free.band], ['dark', 'legend']); assert.notEqual(save.free.race as string, 'dragon'); assert.notEqual(save.free.map, 'nowhere')
  assert.deepEqual(save.levels, { 1: { stars: 3, seconds: 60 } }); assert.deepEqual(save.best, { legend: 400 })
  writeSave({})
})

test('the replay of a watch that was handed over comes to its end', () => {
  const session = new Session(planOfEndless({ race: 'human', map: 'causeway', band: 'cadet', layout: 0, seed: 12 }, 3, ALL)), recorder = new Recorder(session)
  run(session, 47, recorder)
  assert.equal(session.give({ k: 'mission', act: 'leave' }), null); assert.equal(session.end()?.why, 'left')
  const tape = recorder.tape(1)
  for (const keys of [tape.keys, tape.keys.slice(0, 1)]) for (const from of [0, tape.ticks]) { const film = new Projector({ ...tape, keys }); film.jump(from); assert.deepEqual(played(film), { tick: tape.ticks, broken: -1 }); assert.equal(film.over, true); assert.equal(film.session.end()?.why, 'left') }
})

test('the replay of a practice battle goes the way the battle went', () => {
  const watched = new Session(planOfWatch(HOME, 4, {}))
  run(watched, 40)
  for (const duties of [{ base: false, sites: false, tactics: false, crews: false }, ALL]) {
    const mine = handOver(watched, duties)(), recorder = new Recorder(mine)
    assert.equal(mine.helped, duties.base, 'what the aide did before is not the player’s doing')
    run(mine, 45, recorder)
    const tape: Tape = recorder.tape(1)
    assert.deepEqual(played(new Projector(tape)), { tick: tape.ticks, broken: -1 }); assert.ok(tape.seals.filter(Boolean).length > 3)
  }
})

test('a tape that is held dear stays what it was when the same battle ends once more', async () => {
  const { session, recorder } = begun(1, 12), shot = JSON.stringify(recorder.seals), save = async () => (await store.battleIn('manual-1'))!
  await store.keepBattle('manual-1', session, { seals: recorder.seals })
  const end = async (seconds: number, winner: 0 | 1, at: number) => { const next = store.resume(await save()), tape = new Recorder(next, { keys: [], seals: JSON.parse(shot) as string[] }); run(next, seconds, tape); next.battle.decide(winner); return (await conclude(next, tape, at).reel)! }
  const won = await end(5, 0, 1000)
  assert.equal(won.end?.won, true); assert.equal(await store.holdDear(won.id, true), true)
  const lost = await end(9, 1, 2000), reels = await store.listReels()
  assert.notEqual(lost.id, won.id)
  assert.deepEqual(reels.map(o => [o.id, o.dear, o.end?.won]).sort(), [[won.id, true, true], [lost.id, false, false]].sort())
  for (const { id, end } of reels) { const tape = (await store.tapeOf(id))!; assert.equal(tape.id, id); assert.equal(tape.end?.won, end?.won) }
  assert.equal(store.records.read().task.fought, 1, 'it is still one battle')
})
