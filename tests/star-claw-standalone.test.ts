import assert from 'node:assert/strict'
import test, { beforeEach } from 'node:test'
import { UNITS } from '../src/web/minigames/star-claw/content'
import { FLY } from '../src/web/minigames/star-claw/crowd'
import { STEP } from '../src/web/minigames/star-claw/engine'
import { position } from '../src/web/minigames/star-claw/lens'
import { getLevel, LEVEL_COUNT } from '../src/web/minigames/star-claw/levels'
import { readSave, recordLevel, writeSave } from '../src/web/minigames/star-claw/save'
import { read, restore, unpack, write, type Snapshot } from '../src/web/minigames/star-claw/snapshot'
import { column, COLUMNS, reportOf } from '../games/star-claw/chronicle'
import { Director, type ShotKind } from '../games/star-claw/director'
import { battleAt } from '../games/star-claw/expedition/foes'
import { nextStops } from '../games/star-claw/expedition/route'
import { begin, commit, forget, makeRun, orderOf, travelTo } from '../games/star-claw/expedition/run'
import { SCENES } from '../games/star-claw/showreel'
import { bestOf, dropSave, exportAll, importAll, join, listSaves, openParcel, part, sealOf, SPACE, trouble, type Save } from '../games/star-claw/store'
import { anyRules, Front, planOf, standard, type Rules } from '../games/star-claw/war'

const kept = new Map<string, string>()
globalThis.localStorage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, String(v)) }, removeItem: (k: string) => { kept.delete(k) }, clear: () => kept.clear(), key: (n: number) => [...kept.keys()][n] ?? null, get length() { return kept.size } } as Storage
beforeEach(() => kept.clear())

const RULES: Rules = { race: 'human', foe: 'swarm', map: 'rift', layout: 3, band: 'cadet', doctrine: 'any', sky: 'none', purse: 'flood', places: true, storm: true }
function play(front: Front, seconds: number) {
  const { battle, general, aide } = front
  for (let n = Math.round(seconds / STEP); n > 0 && battle.winner === null; n--) { general.update(); aide.update(); battle.step(); front.hear(battle.fx); front.stepped(); battle.fx.length = 0 }
}
// Every battle has a name of its own, and only that differs.
const state = (front: Front) => JSON.stringify([front.battle.time, front.battle.sides.map(s => [s.gold, s.count, s.power, s.core.hp, s.stats]), { ...front.chronicle.state, id: '' }])
/** Just enough of a database for one device: every request is answered a moment later, and a transaction is done when no request is left. */
const shelves: Record<string, Map<string, unknown>> = { battles: new Map(), reports: new Map() }
const database = {
  transaction(name: string) {
    let open = 0
    const deed: { objectStore?: unknown; oncomplete?: () => void } = {}, ask = (run: () => unknown) => {
      const request: { result?: unknown; onsuccess?: () => void } = {}
      open++; queueMicrotask(() => { request.result = structuredClone(run()); request.onsuccess?.(); if (!--open) queueMicrotask(() => deed.oncomplete?.()) })
      return request
    }
    const shelf = shelves[name]
    deed.objectStore = () => ({ put: (value: unknown, key: string) => { const copy = structuredClone(value); return ask(() => { shelf.set(key, copy) }) }, get: (key: string) => ask(() => shelf.get(key)), delete: (key: string) => ask(() => { shelf.delete(key) }), getAll: () => ask(() => [...shelf.values()]) })
    return deed
  },
}
Object.assign(globalThis, { indexedDB: { open: () => { const ask: { result: unknown; onsuccess?: () => void } = { result: database }; queueMicrotask(() => ask.onsuccess?.()); return ask } } })
beforeEach(() => { for (const shelf of Object.values(shelves)) shelf.clear() })

test('every level of the campaign is fought exactly as the mini game does it', () => {
  for (let n = 1; n <= LEVEL_COUNT; n++) {
    const spec = getLevel(n), plan = planOf({ kind: 'level', n, seed: 7 })
    assert.deepEqual([plan.config, plan.wit, plan.doctrine, plan.battleSeed], [spec.config, spec.wit, spec.doctrine, spec.seed * 1000 + 7])
  }
})
test('behind the title real battles go on: its shots come in their order, and nobody stands in front of the camera for long', async () => {
  for (const { level, seconds, shots, load } of SCENES) {
    const { battle, generals } = restore(await unpack((await load()).default.shot) as Snapshot), { crowd } = battle, director = new Director(battle, shots), shown: ShotKind[] = [], heads = battle.sides[0].count + battle.sides[1].count
    battle.drawing = true
    let hidden = 0, n = 0
    for (; n < seconds / STEP; n++) {
      for (const general of generals) general.update()
      battle.step(); director.hear(battle.fx); battle.fx.length = 0
      const eye = director.look(STEP, 16 / 9, 1), [x, high, y] = position(eye), dx = eye.x - x, dy = eye.y - y, long = Math.hypot(dx, dy)
      assert.ok(high > 3 && high < 90 && long > 1, `level ${level}: the camera hovers ${high} m up`)
      if (shown.at(-1) !== director.kind) shown.push(director.kind!)
      // Somebody within nine metres whom the line from the camera to what it shows goes through.
      for (let i = 0; i < crowd.top; i++) {
        if (!crowd.alive[i]) continue
        const ahead = ((crowd.x[i] - x) * dx + (crowd.y[i] - y) * dy) / long, aside = Math.abs((crowd.x[i] - x) * dy - (crowd.y[i] - y) * dx) / long, { r, armor } = UNITS[crowd.type[i]]
        if (ahead < .3 || ahead > 9 || aside > r) continue
        const line = high + (eye.high - high) * ahead / long, middle = armor === 'air' ? FLY : .5 + r * .8
        if (Math.abs(line - middle) < (armor === 'air' ? r : middle)) { hidden++; break }
      }
    }
    const kept = shots.filter(kind => shown.includes(kind))
    assert.equal(battle.winner, null, `level ${level} is not over before its scene is`); assert.ok(heads > 600, `${heads} troops`)
    assert.ok(kept.length >= shots.length - 1, `level ${level} shows ${shown}`); assert.deepEqual(shown.slice(0, kept.length), kept)
    assert.ok(hidden / n < .12, `level ${level}: hidden for ${(hidden / n * 100).toFixed(0)}% of the time`)
  }
})
test('a battle put away and taken out again goes on exactly as if it had never been away', () => {
  writeSave({ duties: { base: true, sites: true, tactics: true } })
  const order = { kind: 'free', rules: RULES, seed: 4242 } as const, straight = new Front(order), there = new Front(order)
  straight.battle.drawing = there.battle.drawing = true
  play(straight, 50); play(there, 50)
  // The way through the database and through an export is a copy.
  const save = read(write(there.save())) as Save
  assert.equal(trouble(save), null)
  const back = new Front(save.order, save)
  back.battle.drawing = true
  assert.equal(back.resumed, true)
  play(straight, 40); play(back, 40)
  assert.equal(state(back), state(straight))
})
test('a formation of an expedition builds on in its own way after its battle was put away', () => {
  writeSave({ duties: { base: true, sites: true, tactics: true } })
  for (const what of ['column', 'overcast', 'thunderhead']) {
    const run = makeRun('human', 2, 8, 8), stop = { ...run.route.stops.find(o => o.col === 5)!, kind: 'elite' as const, foe: 'swarm' as const, what }, { title, config, wit, doctrine, seed } = battleAt(run, stop)
    const order = { kind: 'expedition', run: run.id, node: stop.id, title, config, wit, doctrine, seed } as const, straight = new Front(order), there = new Front(order)
    assert.equal(straight.general.doctrine.id, what)
    play(straight, 40); play(there, 40)
    const back = new Front(order, read(write(there.save())) as Save)
    assert.equal(back.general.doctrine, straight.general.doctrine)
    play(straight, 40); play(back, 40)
    assert.equal(state(back), state(straight), what)
  }
})
test('the automatic save goes to the battle that went on last, and is taken away by nobody else', async () => {
  const slot = 'auto:level', kept = async () => (await listSaves()).find(o => o.slot === slot)
  const first = new Front({ kind: 'level', n: 6, seed: 3 }), second = new Front({ kind: 'level', n: 6, seed: 4 })
  assert.equal(await first.store(), false, 'there is nothing to keep before the first second'); assert.equal(await kept(), undefined)
  play(first, 12); play(second, 6)
  assert.equal(await first.store(), true); assert.equal(await second.store('manual-1'), true)
  // Taking out another battle and looking at it does no harm to the one that is kept.
  const [again] = (await listSaves()).filter(o => o.slot === 'manual-1'), looked = new Front(again.order, again)
  assert.equal(await looked.store(), false); assert.equal((await kept())!.chronicle.id, first.chronicle.state.id)
  await dropSave(slot, second.chronicle.state.id); assert.ok(await kept(), 'another battle is over, this one is not')
  play(looked, 1); assert.equal(await looked.store(), true); assert.equal((await kept())!.chronicle.id, second.chronicle.state.id)
  await dropSave(slot, second.chronicle.state.id); assert.equal(await kept(), undefined)
})
test('a battle of an earlier voyage does not save itself over the one under way', async () => {
  const run = begin('human', 0, 12), there = travelTo(run, nextStops(run.route, run.at)[0]); commit(there)
  const order = orderOf(there)!, front = new Front(order); play(front, 3)
  assert.equal(front.loose(), false); assert.equal(await front.store(), true)
  const old = await front.store('manual-2') && (await listSaves()).find(o => o.slot === 'manual-2')!
  commit(travelTo(begin('swarm', 0, 13), '0-0'))
  const late = new Front(order, old as Save); play(late, 2)
  assert.equal(late.loose(), true); assert.equal(await late.store(), false); assert.equal(await late.store('manual-3'), true)
  forget()
})
test('what does not fit on the device any more lasts for the visit', () => {
  const own = part('test', () => ({ n: 0, list: [] as number[] })), { setItem } = localStorage
  own.write({ n: 1 })
  localStorage.setItem = () => { throw Error('full') }
  own.write({ n: 2, list: [4] }); assert.deepEqual(own.read(), { n: 2, list: [4] })
  own.read().list.push(5); assert.deepEqual(own.read().list, [4], 'nobody gets hold of the thing itself')
  localStorage.setItem = setItem
  own.write({ list: [] }); assert.deepEqual(own.read(), { n: 2, list: [] }); assert.deepEqual(JSON.parse(kept.get(SPACE + 'test')!), { n: 2, list: [] })
})
test('a save with a single changed number is not loaded', () => {
  const front = new Front({ kind: 'level', n: 6, seed: 3 })
  play(front, 12)
  const save = front.save(), copy = read(write(save)) as Save
  copy.snapshot.rows[Object.keys(copy.snapshot.rows)[0]][3] += 1
  assert.equal(trouble(copy), 'broken')
  assert.equal(trouble({ ...save, snapshot: undefined } as unknown as Save), 'broken')
  assert.equal(sealOf(save), save.seal)
})
test('the report adds up to what the engine counted', () => {
  writeSave({ duties: { base: true, sites: true, tactics: true } })
  const order = { kind: 'free', rules: RULES, seed: 11 } as const, front = new Front(order)
  // Without anybody watching the engine does not say what happens.
  front.battle.drawing = true
  play(front, 600)
  assert.notEqual(front.battle.winner, null)
  const report = reportOf(front.battle, front.chronicle, order), [own, foe] = report.sides, { sides } = front.battle
  assert.equal(report.rows.length % COLUMNS.length, 0)
  assert.equal(column(report.rows, 'time').at(-1), Math.round(front.battle.time * 1000) / 1000)
  assert.deepEqual([own.made, own.lost, foe.made, foe.lost], [sides[0].stats.made, sides[0].stats.lost, sides[1].stats.made, sides[1].stats.lost])
  assert.equal(own.units.reduce((sum, u) => sum + u.made, 0) >= own.made * .95, true)
  assert.ok(Math.max(...column(report.rows, 'heads0')) <= own.peak)
  assert.deepEqual(['fire', 'coreDown'].filter(k => !report.moments.some(m => m.k === k)), [], JSON.stringify([report.cause, report.time, report.moments.length, report.moments.slice(-3)]))
  assert.ok(report.raised.some(id => id.startsWith('0:')))
})
test('rules of a free battle reach the engine, and only the plain ones count for records', () => {
  assert.equal(standard({ ...RULES, purse: 'plain' }), true)
  for (const change of [{ places: false }, { storm: false }, { sky: 'ion' }, { purse: 'rich' }, { doctrine: 'steady' }] as Partial<Rules>[]) assert.equal(standard({ ...RULES, purse: 'plain', ...change }), false)
  const { battle } = new Front({ kind: 'free', rules: { ...RULES, places: false, storm: false, sky: 'ion' }, seed: 5 })
  assert.equal(battle.contest.sites.length, 0); assert.equal(battle.sky.def?.id, 'ion'); assert.ok(battle.sky.storm > 1e6)
  for (let n = 0; n < 40; n++) { const front = new Front({ kind: 'free', rules: anyRules(), seed: n + 1 }); play(front, 1) }
})
test('moving house keeps the better half of every record and refuses strange files', async () => {
  recordLevel(3, 3, 100); recordLevel(4, 1, 300)
  part('honours', () => ({ won: 0, done: {} as Record<string, number> })).write({ won: 5, done: { first: 10 } })
  const text = await exportAll()
  kept.clear()
  recordLevel(3, 1, 60); recordLevel(9, 2, 200)
  part('honours', () => ({ won: 0, done: {} as Record<string, number> })).write({ won: 7, done: { second: 20 } })
  await importAll(await openParcel(text))
  assert.deepEqual(readSave().levels, { 3: { stars: 3, seconds: 60 }, 4: { stars: 1, seconds: 300 }, 9: { stars: 2, seconds: 200 } })
  assert.deepEqual(JSON.parse(kept.get(SPACE + 'honours')!), { won: 7, done: { first: 10, second: 20 } })
  await assert.rejects(openParcel('hello')); await assert.rejects(openParcel(text.slice(0, -40)))
  assert.deepEqual(bestOf({}, { 1: { stars: NaN, seconds: 0 } } as never), {}); assert.deepEqual(join([1, 2], [2, 3]), [1, 2, 3])
})
