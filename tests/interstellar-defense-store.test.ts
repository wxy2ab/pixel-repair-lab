// What is kept between two visits: parts, battles, tapes, and moving house with all of it.
import assert from 'node:assert/strict'
import test, { beforeEach } from 'node:test'
import { planOf } from '../src/web/minigames/interstellar-defense/tasks'
import { readSave, recordLevel, writeSave } from '../src/web/minigames/interstellar-defense/save'
import { Session } from '../src/web/minigames/interstellar-defense/session'
import { pack, seal, unpack } from '../src/web/minigames/interstellar-defense/snapshot'
import * as store from '../src/web/minigames/interstellar-defense/store'
import { Player, Recorder } from '../src/web/minigames/interstellar-defense/tape'
import { miniGameProgressChanges } from '../src/web/miniGameProgress'

/** As much of localStorage as the game uses, with a lid that can be put on. */
class Drawer {
  readonly all = new Map<string, string>(); full = false
  get length() { return this.all.size }
  key(k: number) { return [...this.all.keys()][k] ?? null }
  getItem(key: string) { return this.all.get(key) ?? null }
  setItem(key: string, value: string) { if (this.full) throw new DOMException('full', 'QuotaExceededError'); this.all.set(key, String(value)) }
  removeItem(key: string) { this.all.delete(key) }
}
let drawer: Drawer
beforeEach(() => { drawer = new Drawer(); Object.defineProperty(globalThis, 'localStorage', { value: drawer, configurable: true }); store.useShelf(store.memoryShelf()) })
const run = (session: Session, steps: number, recorder?: Recorder) => { for (let k = 0; k < steps && !session.over; k++) { session.step(); recorder?.step() } }
const begun = (n = 8, seconds = 20) => { const session = new Session(planOf(n, 7, { base: true, sites: true, tactics: true, crews: true })), recorder = new Recorder(session); run(session, seconds * 30, recorder); return { session, recorder } }

test('parts survive damage, foreign fields and a full device', () => {
  store.tale.write({ scenes: ['prologue'], last: 8 })
  assert.deepEqual(store.tale.read(), { v: 1, scenes: ['prologue'], briefs: [], last: 8 })
  drawer.all.set(store.SPACE + 'tale', '{"scenes": 5, "last": "x", "evil": 1}')
  assert.deepEqual(store.tale.read(), { v: 1, scenes: [], briefs: [], last: 0 })
  drawer.all.set(store.SPACE + 'tale', '{{{')
  assert.equal(store.tale.read().last, 8, 'what this visit still knows is better than nothing')
  assert.equal(store.lasting(), true)
  drawer.full = true
  store.tale.write({ last: 3 })
  assert.equal(store.tale.read().last, 3, 'it lasts for this visit')
  assert.equal(store.lasting(), false, 'and the player can be told that it does not last longer')
  drawer.full = false
  store.tale.write({ last: 4 })
  assert.equal(store.lasting(), true)
  drawer.full = true
  recordLevel(1, 3, 60)
  assert.equal(readSave().levels[1].stars, 3)
  assert.equal(store.lasting(), false)
  drawer.full = false
  writeSave({})
  assert.equal(store.lasting(), true)
  assert.equal(readSave().levels[1].stars, 3, 'what had no room is stored as soon as there is some')
})

test('clearing the progress of mini games takes the new parts along and leaves the switches alone', () => {
  recordLevel(1, 3, 60); store.tale.write({ scenes: ['prologue'] }); store.records.write({ endless: 2 }); store.era(); store.options.write({ music: .2 })
  drawer.all.set('pixel-repair-lab:star-claw', '{"levels":{"1":{"stars":3,"seconds":9}}}')
  const { before, after } = miniGameProgressChanges({ gameIds: new Set(['interstellar-defense']), levelIds: new Set() })
  assert.deepEqual(Object.keys(before).sort(), ['', ':house', ':records', ':tale'].map(end => 'pixel-repair-lab:interstellar-defense' + end))
  assert.ok(!('levels' in JSON.parse(after['pixel-repair-lab:interstellar-defense'] ?? '{}')))
  assert.ok(!Object.keys(before).some(key => key.includes('star-claw') || key.endsWith(':options')))
})

test('a stored battle goes on as if it had never been put away, twice in the same way', async () => {
  const { session, recorder } = begun()
  assert.equal(await store.keepBattle('auto', session, { seals: recorder.seals }), false, 'the shelf of this test does not last, and says so')
  const [save] = await store.listBattles()
  assert.equal(save.face.task, 8)
  assert.equal(Math.round(save.face.seconds), 20)
  const one = store.resume(save), two = store.resume((await store.battleIn('auto'))!)
  for (const battle of [session, one, two]) run(battle, 600)
  assert.equal(seal(one), seal(session)); assert.equal(seal(two), seal(session))
  await store.dropBattle('auto', 'somebody else')
  assert.equal((await store.listBattles()).length, 1, 'another battle in this place is not touched')
  await store.dropBattle('auto', save.shot.id)
  assert.equal((await store.listBattles()).length, 0)
})

test('battles from before the progress was cleared are not offered any more', async () => {
  const { session } = begun(1, 2)
  await store.keepBattle('manual-1', session)
  const key = store.SPACE + 'house', mark = drawer.getItem(key)!
  drawer.removeItem(key)
  assert.equal((await store.listBattles()).length, 0)
  drawer.setItem(key, mark)
  assert.equal((await store.listBattles()).length, 1, 'and they are back with the progress')
})

test('a damaged battle is refused', async () => {
  const { session } = begun(1, 5)
  await store.keepBattle('manual-1', session)
  const [save] = await store.listBattles()
  assert.equal(store.troubleOf(save), null)
  assert.equal(store.troubleOf({ ...save, seal: 'x' }), 'broken')
  assert.equal(store.troubleOf({ ...save, shot: { ...save.shot, print: 'other' } }), 'foreign')
})

test('a tape goes on the shelf with the books of its end, and old ones make room', async () => {
  const { session, recorder } = begun(8, 70), reel = await store.keepTape(recorder.tape(1000), session)
  assert.ok(reel && reel.bytes > 1000)
  const tape = (await store.tapeOf(session.id))!, player = new Player(tape)
  player.seek(tape.ticks)
  assert.equal(seal(player.session), seal(session), 'the last snapshot holds the whole report')
  player.seek(300)
  while (player.session.battle.ticks < 900) player.step()
  assert.equal(player.true, true)
  assert.equal(await store.holdDear(session.id, true), true)
  const small = begun(1, 1)
  for (let k = 0; k < store.KEPT + 3; k++) await store.keepTape({ ...small.recorder.tape(2000 + k), id: 'b' + k }, small.session)
  const reels = await store.listReels()
  assert.equal(reels.filter(o => !o.dear).length, store.KEPT)
  assert.ok(reels.some(o => o.id === session.id), 'whatever the player holds dear stays')
  assert.equal(await store.tapeOf('b0'), null)
})

test('moving house: nobody loses a star, a battle or a tape', async () => {
  const { session, recorder } = begun(3, 12)
  recordLevel(1, 3, 90); recordLevel(2, 1, 100); store.tale.write({ scenes: ['prologue', 'open-human'] }); store.records.write({ watches: { 'human|cadet': { wave: 7, seconds: 600, at: 5, map: 'delta' } }, met: ['soldier'] })
  await store.keepBattle('auto', session, { seals: recorder.seals }); await store.keepBattle('manual-1', session, { seals: recorder.seals }); await store.keepTape(recorder.tape(), session)
  const text = await store.exportAll()
  // ---- another device with a history of its own
  drawer.all.clear(); store.useShelf(store.memoryShelf())
  recordLevel(1, 2, 80); recordLevel(4, 2, 200); store.tale.write({ scenes: ['open-dark'] }); store.options.write({ music: .1 })
  const { parcel, left } = await store.openParcel(text)
  assert.equal(left, 0)
  assert.equal(readSave().levels[2], undefined, 'looking inside changes nothing')
  assert.deepEqual(await store.importAll(parcel, 'join'), { left: 0 })
  assert.deepEqual(readSave().levels, { 1: { stars: 3, seconds: 80 }, 2: { stars: 1, seconds: 100 }, 4: { stars: 2, seconds: 200 } })
  assert.deepEqual(store.tale.read().scenes, ['open-dark', 'prologue', 'open-human'])
  assert.equal(store.records.read().watches['human|cadet'].wave, 7)
  assert.equal((await store.listBattles()).length, 2)
  assert.equal((await store.listReels()).length, 1)
  assert.equal(store.options.read().music, .1)
  // ---- the same parcel again changes nothing
  const once = JSON.stringify([readSave(), store.tale.read(), store.records.read()])
  assert.deepEqual(await store.importAll((await store.openParcel(text)).parcel, 'join'), { left: 0 })
  assert.equal(JSON.stringify([readSave(), store.tale.read(), store.records.read()]), once)
  assert.equal((await store.listBattles()).length, 2)
  // ---- and what was here before lies in the attic
  const old = (await store.listBackups()).at(-1)!, back = await store.openParcel(old.text)
  assert.deepEqual(await store.importAll(back.parcel, 'replace'), { left: 0 })
  assert.deepEqual(readSave().levels, { 1: { stars: 2, seconds: 80 }, 4: { stars: 2, seconds: 200 } })
  assert.deepEqual(store.tale.read().scenes, ['open-dark'])
})

test('a parcel that is foreign, damaged, too new or full of nonsense is turned away or cleaned', async () => {
  const why = (text: string) => store.openParcel(text).then(() => null, (error: unknown) => error instanceof store.ParcelError ? error.why : 'crash')
  assert.equal(await why('  '), 'empty')
  assert.equal(await why('SCL1.abc'), 'foreign')
  assert.equal(await why('IDL2.abc'), 'newer')
  assert.equal(await why('IDL1.abc'), 'damaged')
  assert.equal(await why('IDL1.' + await pack({ game: 'star-claw', v: 1 })), 'foreign')
  assert.equal(await why('IDL1.' + await pack({ game: 'interstellar-defense', v: 1 })), 'damaged')
  const text = await store.exportAll()
  assert.equal(await why(text.slice(0, text.length >> 1)), 'damaged')
  const raw = await unpack(text.slice(5)) as store.Parcel
  const odd = { ...raw, shared: { ...raw.shared, levels: { 1: { stars: 9, seconds: 5 }, 2: { stars: 3, seconds: -1 }, 3: { stars: 2, seconds: 50 }, 99: { stars: 3, seconds: 5 }, __proto__: { stars: 3 } }, best: { cadet: 'fast', nobody: 3, legend: 400 } }, parts: { ...raw.parts, unknown: {} }, battles: [{ slot: 'auto' }], tapes: [{ reel: { id: 'x', face: {} }, tape: 'zzz' }] }
  const { parcel, left } = await store.openParcel('IDL1.' + await pack(odd))
  assert.deepEqual(parcel.shared.levels, { 3: { stars: 2, seconds: 50 } })
  assert.deepEqual(parcel.shared.best, { legend: 400 })
  assert.equal(parcel.battles.length + parcel.tapes.length, 0)
  assert.equal(left, 3)
})

test('without room for a parcel nothing changes, and nobody claims otherwise', async () => {
  recordLevel(5, 3, 70)
  const text = await store.exportAll()
  drawer.all.clear(); store.useShelf(store.memoryShelf())
  recordLevel(1, 2, 80)
  const { parcel } = await store.openParcel(text)
  drawer.full = true
  assert.equal(await store.importAll(parcel, 'join'), null)
  drawer.full = false
  assert.deepEqual(readSave().levels, { 1: { stars: 2, seconds: 80 } })
})

test('orders from outside are looked at one by one', () => {
  for (const o of [{ k: 'build', id: 'x' }, { k: 'send', site: 1, force: 50 }, { k: 'duty', duties: { base: true } }, { k: 'mission', act: 'open', a: 2 }]) assert.ok(store.soundOrder(o))
  for (const o of [null, {}, { k: 'win' }, { k: 'build', id: 5 }, { k: 'build', id: 'x', x: NaN }, { k: 'send', site: '1', force: 50 }, { k: 'duty', duties: { base: 'yes' } }]) assert.ok(!store.soundOrder(o))
})
