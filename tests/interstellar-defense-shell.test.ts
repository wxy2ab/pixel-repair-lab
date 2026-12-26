// What lies around the battles of Interstellar Defense: codes that name a battle, addresses of pages, the star map, the great button on the
// front page, the settlement of a battle, practice, and the battles behind the menu.
import assert from 'node:assert/strict'
import test, { beforeEach } from 'node:test'
import { BANDS } from '../src/web/minigames/interstellar-defense/bands'
import { codeOf, MOST_SEED, rulesOfCode } from '../src/web/minigames/interstellar-defense/codes'
import { DOCTRINES } from '../src/web/minigames/interstellar-defense/commander'
import { conclude, isPractice } from '../src/web/minigames/interstellar-defense/conclude'
import { RACES, UNITS } from '../src/web/minigames/interstellar-defense/content'
import { LIVING } from '../src/web/minigames/interstellar-defense/crowd'
import { EDITION } from '../src/web/minigames/interstellar-defense/edition'
import { gaze, position } from '../src/web/minigames/interstellar-defense/lens'
import { LAYOUTS, MAPS } from '../src/web/minigames/interstellar-defense/maps'
import { ALL, planOfEndless, planOfFree, type FreeRules } from '../src/web/minigames/interstellar-defense/plan'
import { handOver } from '../src/web/minigames/interstellar-defense/practice'
import { rulesOfShift, shiftsOf } from '../src/web/minigames/interstellar-defense/rota'
import { better, readSave, recordLevel, writeSave } from '../src/web/minigames/interstellar-defense/save'
import { Session } from '../src/web/minigames/interstellar-defense/session'
import { CHART, namesAt, routeOf, TALL, WIDE } from '../src/web/minigames/interstellar-defense/shell/chart'
import { mainOf, progress, suggested } from '../src/web/minigames/interstellar-defense/shell/progress'
import { demoOf, filmOf, REELS } from '../src/web/minigames/interstellar-defense/shell/reel'
import { read, SHELVES, write, type Route } from '../src/web/minigames/interstellar-defense/shell/router'
import { SKIES } from '../src/web/minigames/interstellar-defense/sky'
import { capture, editionOf, fits, restore, seal, unpack } from '../src/web/minigames/interstellar-defense/snapshot'
import * as store from '../src/web/minigames/interstellar-defense/store'
import { Recorder } from '../src/web/minigames/interstellar-defense/tape'
import { FINALE, planOf, storyOf, TASK_COUNT, taskOf, TASKS } from '../src/web/minigames/interstellar-defense/tasks'

const kept = new Map<string, string>()
Object.assign(globalThis, { localStorage: { get length() { return kept.size }, key: (k: number) => [...kept.keys()][k] ?? null, getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, String(value)), removeItem: (key: string) => void kept.delete(key) } })
beforeEach(() => { kept.clear(); store.useShelf(store.memoryShelf()); writeSave({ levels: {} }) })
const HOME: FreeRules = { race: 'human', foe: 'swarm', map: MAPS[0].id, layout: null, band: 'soldier', sky: 'none', doctrine: 'any' }

// ---- battles that have been put away beforehand
test('the edition written down is the one the game is made of', () => {
  assert.equal(EDITION, editionOf(), 'the rules of the battle have changed: run `npx tsx scripts/interstellar-reel.ts`')
})
test('the battles behind the menu can be gone on with, and are what they would be from the start', async () => {
  const DATA: Record<number, string> = { 15: (await import('../src/web/minigames/interstellar-defense/shell/reel-15')).default, 38: (await import('../src/web/minigames/interstellar-defense/shell/reel-38')).default }
  assert.deepEqual(REELS.map(reel => reel.level).sort(), Object.keys(DATA).map(Number).sort())
  await Promise.all(REELS.map(async reel => {
    const shot = await unpack(DATA[reel.level])
    assert.ok(fits(shot), 'it was put away by another edition: run `npx tsx scripts/interstellar-reel.ts`')
    const session = restore(shot), { battle } = session, fresh = new Session(demoOf(reel.level), 'reel-' + reel.level)
    assert.equal(session.plan.purpose, 'demo'); assert.equal(session.counts, false)
    while (fresh.battle.time < reel.from - 1e-6) fresh.step()
    assert.equal(seal(session), seal(fresh), 'the first moment')
    const film = filmOf(reel, battle)
    while (battle.time < reel.till) {
      session.step(); fresh.step()
      if (battle.ticks % 15) continue
      assert.ok(battle.sides.every(side => side.count > 20), 'there is something to look at')
      for (const aspect of [16 / 9, 390 / 844]) {
        const eye = film(aspect, 1), [x, high, y] = position(eye), [gx, gh, gy] = gaze(eye), { crowd } = battle
        for (const n of Object.values(eye)) if (typeof n === 'number') assert.ok(Number.isFinite(n))
        // When the rules change, somebody big may come to stand where the camera flies: then it needs another way in `reel.ts`.
        for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === LIVING) {
          const unit = UNITS[crowd.type[i]], dx = crowd.x[i] - x, dy = crowd.y[i] - y, dh = crowd.z[i] + unit.h / 2 - high, far = Math.hypot(dx, dy, dh)
          assert.ok((dx * gx + dy * gy + dh * gh) / far < .8 || unit.h / Math.max(.1, far - unit.r) < .7, `${unit.id} fills the picture of ${reel.level} at ${battle.time.toFixed(1)} s`)
        }
      }
    }
    assert.equal(battle.winner, null, 'nobody has won before the film is over')
    assert.equal(seal(session), seal(fresh), 'the last moment')
  }))
})

// ---- codes
test('a code names the same battle for good', () => {
  // These have been handed around. Whoever changes the lists in codes.ts makes them name something else: raise the head of the codes then.
  assert.deepEqual(rulesOfCode(codeOf(HOME, 1)), { ...HOME, seed: 1 })
  const all: [FreeRules, number][] = []
  for (const race of RACES) for (const foe of RACES) all.push([{ ...HOME, race: race.id, foe: foe.id }, 77])
  for (const map of MAPS) for (let layout = 0; layout < LAYOUTS; layout++) all.push([{ ...HOME, map: map.id, layout }, 9001])
  for (const band of BANDS) all.push([{ ...HOME, band: band.id }, MOST_SEED])
  for (const sky of SKIES) all.push([{ ...HOME, sky: sky.id }, 123456789])
  for (const doctrine of DOCTRINES) all.push([{ ...HOME, doctrine: doctrine.id }, 5])
  const codes = all.map(([rules, seed]) => { const code = codeOf(rules, seed); assert.match(code, /^5L1-[0-9A-Z]{5}-[0-9A-Z]{4}-[0-9A-Z]{4}$/); assert.deepEqual(rulesOfCode(code), { ...rules, seed }); return code })
  assert.equal(new Set(codes).size, new Set(all.map(one => JSON.stringify(one))).size, 'no two battles share a code')
})
test('codes forgive the hand, not the head', () => {
  const code = codeOf({ ...HOME, race: 'dark', foe: 'meteor', layout: 2 }, 20261226), told = rulesOfCode(code)
  assert.ok(told)
  assert.deepEqual(rulesOfCode(' ' + code.toLowerCase().replaceAll('-', ' ') + '\n'), told)
  assert.deepEqual(rulesOfCode(code.replaceAll('0', 'O').replaceAll('1', 'I')), told, 'letters that look like digits')
  let wrong = 0
  for (let k = 4; k < code.length; k++) if (code[k] !== '-') for (const letter of '0123456789ABCDEFGHJKMNPQRSTVWXYZ') if (letter !== code[k]) { wrong++; assert.equal(rulesOfCode(code.slice(0, k) + letter + code.slice(k + 1)), null, `${letter} at ${k}`) }
  assert.ok(wrong > 350)
  for (const text of ['', '5L1', 'hello', code.slice(0, -1), code + '0', '5L2' + code.slice(3), '💥'.repeat(9)]) assert.equal(rulesOfCode(text), null)
})

// ---- addresses
test('every page has an address, and every address a page', () => {
  const routes: Route[] = [{ at: 'home' }, { at: 'free' }, { at: 'watch' }, { at: 'endless' }, { at: 'options' }, { at: 'saves' }, { at: 'battle' }, { at: 'map' }, { at: 'map', chapter: 'swarm' }, { at: 'map', chapter: 'gate' }, { at: 'map', task: 80 }, { at: 'scene', id: 'prologue' },
    ...SHELVES.map(shelf => ({ at: 'archive', shelf }) as Route), { at: 'archive', shelf: 'codex', id: 'met.swarm.human.3' }, { at: 'archive', shelf: 'lab', id: '五/lights?#' }]
  for (const route of routes) assert.deepEqual(read(write(route)), route)
  assert.equal(new Set(routes.map(write)).size, routes.length)
  for (const bad of ['#', '#nothing', '#archive', '#archive/nothing', '#minigames/interstellar-defense', '#map/']) assert.ok(['home', 'archive', 'map'].includes(read(bad).at))
  for (const bad of ['#map/nothing', '#map/0', '#map/81', '#map/1e1x', '#map/-3']) assert.deepEqual(read(bad), { at: 'map' }, bad)
  assert.deepEqual(read('#archive/codex/%E0%A4%A'), { at: 'archive', shelf: 'codex' }, 'an address that has been cut short on its way')
})

// ---- the star map
test('all eighty tasks have a place of their own on the star map', () => {
  assert.deepEqual([...CHART.keys()].sort((a, b) => a - b), [...TASKS]); assert.equal(CHART.size, TASK_COUNT)
  const all = [...CHART.values()]
  for (const a of all) {
    assert.ok(a.x > 24 && a.x < WIDE - 24 && a.y > 24 && a.y < TALL - 24, `task ${a.n} lies on the map`)
    for (const b of all) if (a.n < b.n) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= 38, `tasks ${a.n} and ${b.n} lie on top of each other`)
    const { kind, race, index } = taskOf(a.n)
    if (kind === 'side' || kind === 'trial') assert.equal(a.from, storyOf(race)[index - 1], 'an errand hangs on the battle it follows')
    else assert.equal(a.from, kind === 'finale' ? a.n > FINALE ? a.n - 1 : undefined : index > 1 ? a.n - 1 : undefined, `the thread of task ${a.n}`)
  }
  for (const race of RACES) assert.match(routeOf(race.id), /^M[\d.]+ [\d.]+(L[\d.]+ [\d.]+){41}$/)
})

// ---- the great button
test('the great button always knows the next thing to do', () => {
  const win = (list: readonly number[], stars: number) => { for (const n of list) recordLevel(n, stars, 60) }
  assert.deepEqual(mainOf([]), { k: 'first' }); assert.deepEqual(mainOf(null), { k: 'first' })
  win([1, 2, 3, 4, 5], 3)
  const next = suggested(readSave().levels)
  assert.equal(next, 6); assert.deepEqual(mainOf([]), { k: 'on', n: 6 })
  // Whoever has begun with another people stays with it.
  win([26], 2); store.tale.write({ last: 26 })
  assert.deepEqual(mainOf([]), { k: 'on', n: 27 })
  win(storyOf(taskOf(26).race), 3)
  assert.ok((suggested(readSave().levels) ?? 0) > 0); assert.equal(progress().lamps.size, 1); assert.ok(progress().lamps.has(taskOf(26).race))
  // A battle that waits comes before everything else.
  const save = { slot: 'auto', shot: capture(new Session(planOf(8, 1))) } as store.Save
  assert.deepEqual(mainOf([save]), { k: 'resume', save }); assert.notEqual(mainOf([{ slot: 'manual-1' } as store.Save]).k, 'resume')
  win(TASKS, 2)
  assert.equal(progress().finished, true); assert.equal(progress().lamps.size, 5); assert.equal(mainOf([]).k, 'polish')
  win(TASKS, 3)
  assert.equal(progress().stars, 240); assert.deepEqual(mainOf([]), { k: 'endless' })
})

// ---- the settlement
/** A battle that is over at once. */
const settled = (plan: ConstructorParameters<typeof Session>[0], id: string, winner: 0 | 1 = 0, at = 1000) => { const session = new Session(plan, id), recorder = new Recorder(session); for (let k = 0; k < 45; k++) { session.step(); recorder.step() } session.battle.decide(winner); return { session, out: conclude(session, recorder, at) } }
test('a battle is settled once: stars, lamps and the next door', () => {
  const [first] = storyOf('human'), last = storyOf('human').at(-1)!
  const { session, out } = settled(planOf(first, 3), 'won-1')
  assert.equal(session.end()!.stars, 3); assert.deepEqual([out.counted, out.gained, out.before, out.lamp, out.opened, out.finished], [true, 3, undefined, null, null, false])
  assert.equal(readSave().levels[first].stars, 3); assert.deepEqual(store.records.read().task, { fought: 1, won: 1 }); assert.deepEqual(store.records.read().settled, ['won-1'])
  const again = settled(planOf(first, 3), 'won-1').out
  assert.equal(again.gained, 0); assert.deepEqual(store.records.read().task, { fought: 1, won: 1 }, 'the same battle, loaded once more, is not counted once more')
  const lost = settled(planOf(first, 3), 'lost-1', 1).out
  assert.deepEqual([lost.gained, lost.end.stars, lost.before?.stars], [0, 0, 3]); assert.deepEqual(store.records.read().task, { fought: 2, won: 1 }); assert.equal(readSave().levels[first].stars, 3, 'a defeat takes nothing away')
  for (const n of storyOf('human')) if (n !== last) recordLevel(n, 1, 90)
  const lamp = settled(planOf(last, 3), 'lamp').out
  assert.deepEqual([lamp.lamp, lamp.opened], ['human', null])
  assert.equal(settled(planOf(last, 3), 'lamp-again').out.lamp, null, 'a lamp is lit once')
  for (const race of RACES) for (const n of storyOf(race.id)) if (n !== 55) recordLevel(n, 1, 90)
  const gate = settled(planOf(55, 3), 'gate').out
  assert.deepEqual([gate.lamp, gate.opened], ['meteor', FINALE])
  assert.equal(settled(planOf(FINALE, 3), 'watch-1').out.opened, FINALE + 1)
  const end = settled(planOf(TASK_COUNT, 3), 'watch-5').out
  assert.deepEqual([end.opened, end.finished], [null, true]); assert.equal(settled(planOf(TASK_COUNT, 3), 'watch-6').out.finished, false)
})
test('trials, demos and practice leave nothing behind but a tape', async () => {
  const before = JSON.stringify([...kept])
  for (const plan of [planOf(80, 1, undefined, true), demoOf(15), { ...planOf(6, 1), purpose: 'watch' as const }, { ...planOf(6, 1), purpose: 'drill' as const }]) {
    const { out } = settled(plan, 'nothing-' + plan.purpose + plan.task)
    assert.deepEqual([out.counted, out.gained, out.honours.length, out.lamp, out.opened, out.finished], [false, 0, 0, null, null, false])
    await out.reel
  }
  assert.equal(JSON.stringify([...kept].filter(([key]) => !key.endsWith(':house'))), before)
})
test('only a free battle by the usual rules sets a record', () => {
  const usual = settled(planOfFree(HOME, 5), 'free-1').out
  assert.equal(usual.quickest, undefined); assert.ok(readSave().best && Object.keys(readSave().best!).length === 1); assert.deepEqual(store.records.read().free, { fought: 1, won: 1 })
  assert.ok((settled(planOfFree(HOME, 6), 'free-2').out.quickest ?? 0) > 0, 'the time to beat')
  settled(planOfFree({ ...HOME, seed: 9 }, 5), 'free-3')
  const { free, custom } = store.records.read()
  assert.deepEqual([free.fought, custom.fought], [2, 1])
})
/** A battle that is won after so many seconds, by honest means or with the chest behind the core. */
const timed = (plan: ConstructorParameters<typeof Session>[0], id: string, seconds: number, chest: boolean, before?: (session: Session) => void) => {
  const session = new Session(plan, id), recorder = new Recorder(session)
  if (chest) session.give({ k: 'chest' })
  session.step(); recorder.step(); before?.(session); session.battle.time = seconds; session.battle.decide(0)
  return { session, out: conclude(session, recorder, 1000) }
}
test('whoever opens the chest gets on with the story, but sets no record of any kind', () => {
  const [first] = storyOf('human'), level = () => readSave().levels[first], { session, out } = timed(planOf(first, 3), 'rich-1', 5, true)
  assert.deepEqual([out.counted, out.gained, out.honours], [true, 3, []]); assert.deepEqual(level(), { stars: 3, seconds: 5, chest: true })
  assert.equal(store.faceOf(session).chest, true); assert.equal('chest' in store.faceOf(new Session(planOf(first, 3))), false)
  // An honest time replaces it, however long it took, and is not replaced again.
  timed(planOf(first, 3), 'poor-1', 90, false); assert.deepEqual(level(), { stars: 3, seconds: 90 })
  timed(planOf(first, 3), 'rich-2', 4, true); assert.deepEqual(level(), { stars: 3, seconds: 90 })
  timed(planOf(first, 3), 'poor-2', 80, false); assert.deepEqual(level(), { stars: 3, seconds: 80 })
  assert.deepEqual(better({ stars: 1, seconds: 50 }, { stars: 3, seconds: 5, chest: true }), { stars: 3, seconds: 50 }); assert.deepEqual(better({ stars: 2, seconds: 9, chest: true }, { stars: 1, seconds: 5, chest: true }), { stars: 2, seconds: 5, chest: true })
  writeSave({ levels: { [first]: { stars: 2, seconds: 7, chest: true } } }); assert.deepEqual(level(), { stars: 2, seconds: 7, chest: true }, 'the mark is kept with the save')
  // A free battle by the usual rules turns into one of one's own.
  const free = timed(planOfFree(HOME, 5), 'rich-free', 5, true).out
  assert.deepEqual([free.counted, free.quickest, free.honours, readSave().best], [false, undefined, [], {}]); assert.deepEqual([store.records.read().free.fought, store.records.read().custom.fought], [0, 1])
  // And a watch at the gate brings neither a longest night nor a stamp.
  const shift = shiftsOf(1)[0], watch = (id: string, chest: boolean) => timed(planOfEndless(rulesOfShift(shift), 1, ALL), id, 600, chest, ({ mission }) => Object.defineProperty(mission, 'held', { get: () => shift.goal })).out, rich = watch('rich-watch', true)
  assert.deepEqual([rich.counted, rich.held, rich.shift!.done, rich.shift!.stamps], [false, shift.goal, false, 0]); assert.deepEqual([store.records.read().watches, store.records.read().rota], [{}, {}])
  const honest = watch('honest-watch', false)
  assert.deepEqual([honest.counted, honest.shift!.done, honest.shift!.fresh, honest.shift!.stamps], [true, true, true, 1]); assert.equal(Object.values(store.records.read().watches)[0].wave, shift.goal)
})
test('whom one has met is written down, on both sides', () => {
  const { session } = settled(planOf(12, 4, ALL), 'met-1')
  assert.deepEqual(store.records.read().met, [])
  const longer = new Session(planOf(12, 4, ALL), 'met-2'), recorder = new Recorder(longer)
  while (longer.battle.time < 40) { longer.step(); recorder.step() }
  longer.battle.decide(0); conclude(longer, recorder, 5)
  const { met } = store.records.read(), [own, foe] = longer.battle.sides.map(side => new Set(side.race.units.map(u => u.id)))
  assert.ok(met.some(id => own.has(id)) && met.some(id => foe.has(id))); assert.ok(session.over)
})

// ---- practice
test('whoever takes over a battle practises, and the battle it was taken from does not notice', () => {
  const from = new Session(planOf(8, 7, ALL), 'aided')
  while (from.battle.time < 20) from.step()
  const before = seal(from), begin = handOver(from, { base: false, sites: false, tactics: false, crews: false }), one = begin(), two = begin()
  assert.equal(seal(one), before); assert.notEqual(one.id, from.id); assert.notEqual(one.id, two.id)
  assert.equal(one.plan.trial, true); assert.equal(one.plan.purpose, 'task', 'the people of the task go on talking'); assert.equal(one.counts, false); assert.equal(isPractice(one), true); assert.equal(isPractice(from), false)
  assert.equal(one.aided, false); assert.equal(one.helped, false, 'from here on it is the own hand'); assert.equal(from.aided, true)
  one.give({ k: 'chest' }); for (let k = 0; k < 90; k++) one.step()
  assert.equal(seal(from), before, 'the first battle stays where it was'); assert.equal(seal(two), before)
  for (let k = 0; k < 90; k++) { from.step(); two.step() }
  assert.notEqual(seal(one), seal(two))
  const free = handOver(capture(new Session(planOfFree(HOME, 5), 'free')))()
  assert.equal(free.plan.purpose, 'drill'); assert.equal(free.counts, false)
})

test('names on the star map find a place of their own, and the two that matter are always there', () => {
  const near = (a: number[], b: number[]) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 2 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 2
  for (const locale of ['zh', 'en'] as const) for (const scale of [1.2, .95, .7]) {
    const size = Math.max(13.5, 12.5 / scale), name = (n: number) => taskOf(n).name[locale], long = (text: string) => [...text].reduce((sum, c) => sum + (c > '\u2e7f' ? 1 : c === ' ' ? .3 : .58), 0) * size
    const places = namesAt(TASKS.filter(n => taskOf(n).kind !== 'finale'), [10, 24], name, size, 1, []), boxes = [...places].map(([n, { x, y, anchor }]) => { const star = CHART.get(n)!, w = long(name(n)), left = star.x + x - (anchor === 'start' ? 0 : anchor === 'end' ? w : w / 2); return { n, box: [left, star.y + y - size * .8, left + w, star.y + y + size * .1] } })
    assert.ok(places.has(10) && places.has(24)); assert.ok(places.size >= (locale === 'zh' ? scale > .9 ? 60 : 50 : scale > .9 ? 40 : 34), `${locale} at ${scale}: ${places.size} names`)
    // Nobody takes one for the name of the battle next door.
    for (const { n, box: [left, top, right, bottom] } of boxes) if (n !== 10 && n !== 24) { const gap = (m: number) => { const { x, y } = CHART.get(m)!; return Math.hypot(Math.max(left - x, 0, x - right), Math.max(top - y, 0, y - bottom)) }; for (const m of TASKS) if (m !== n) assert.ok(gap(m) > gap(n) + 2, `${name(n)} might be the name of ${name(m)}`) }
    for (const [k, a] of boxes.entries()) for (const b of boxes.slice(k + 1)) assert.ok(!near(a.box, b.box) || [a.n, b.n].some(n => n === 10 || n === 24), `${name(a.n)} lies over ${name(b.n)}`)
  }
})
