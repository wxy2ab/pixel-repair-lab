import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import test, { beforeEach } from 'node:test'
import { CHAPTERS, freeSetup } from '../src/web/minigames/firefly-glen/chapters'
import { act, bondOf, costOf, createGlen, DAY, dayOf, festive, folkById, glowCap, hallNeeds, hallOpen, HOUR, hourOf, lookOf, nextLevel, run, SEASON_DAYS, seasonOf, starsOf, step, tellEntry, warmth, type Glen } from '../src/web/minigames/firefly-glen/glen'
import { help } from '../src/web/minigames/firefly-glen/helper'
import { looksOf } from '../src/web/minigames/firefly-glen/people'
import { SEATS } from '../src/web/minigames/firefly-glen/places'
import { captionOf } from '../src/web/minigames/firefly-glen/postcard'
import { dropPhoto, dropValley, keep, keepPhoto, keepValley, readAlbum, readKept, readValley, record } from '../src/web/minigames/firefly-glen/save'
import sculpts from '../src/web/minigames/firefly-glen/sculpts.generated.json'
import { hatFor, modelOf, personLimbs } from '../src/web/minigames/firefly-glen/view/folk'
import { Kit, type Shapes } from '../src/web/minigames/firefly-glen/view/kit'
import type { Text } from '../src/web/minigames/firefly-glen/words'
import { BOX, FIELDS, NODES, PLOTS, roadMap, ROOMS, SQUARE } from '../src/web/minigames/firefly-glen/world'
import { stageSections } from '../src/web/minigames/stageSections'

const home = new URL('../src/web/minigames/firefly-glen/', import.meta.url)
/** Plays with the helper until every goal is reached: `pace` is the number of valley minutes between two looks. */
function play(g: Glen, days: number, pace: number, sweep = 6) {
  for (let i = 0; i < DAY * days && !(g.won && g.reached.length === g.goals.length + g.extra.length && g.reached.every(Boolean)); i++) { step(g); g.events.length = 0; if (g.t % pace === 0) help(g, { sweep }) }
  return g
}
const until = (g: Glen, done: (g: Glen) => boolean, limit = DAY * 5) => { for (let i = 0; i < limit && !done(g); i++) step(g); assert.ok(done(g), 'it never happened'); return g }
/** A valley where nothing happens by itself. */
const quiet = (change: Partial<Parameters<typeof createGlen>[0]> = {}) => createGlen({ ...freeSetup(7), calm: true, glow: 60, level: 4, ...change })

beforeEach(() => {
  const kept = new Map<string, string>()
  Object.assign(globalThis, { localStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { if (v.length > 60_000) throw Error('full'); kept.set(k, v) }, removeItem: (k: string) => { kept.delete(k) } } })
})

test('twelve chapters go once around the year and match the level files', () => {
  assert.deepEqual(CHAPTERS.map(c => c.n), Array.from({ length: 12 }, (_, i) => i + 1))
  assert.deepEqual(CHAPTERS.map(c => c.season), [0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3])
  const folder = new URL('../levels/minigames/firefly-glen/', import.meta.url), files = readdirSync(folder).map(name => JSON.parse(readFileSync(new URL(name, folder), 'utf8'))).sort((a, b) => a.scenario - b.scenario)
  assert.deepEqual(files.map(f => [f.game, f.scenario, f.title]), CHAPTERS.map(c => ['firefly-glen', c.n, c.title]))
  for (const c of CHAPTERS) {
    assert.ok(c.setup.goals!.length > 1 && c.setup.extra!.length === 1, c.title.en)
    const g = createGlen(c.setup); assert.equal(seasonOf(g), c.season); assert.ok(!g.reached.some(Boolean) && [...g.goals, ...g.extra].every(goal => goal.n > 0))
  }
  // The level picker groups them by season.
  assert.deepEqual(stageSections['firefly-glen'].map(s => [s.from, s.to, s.name.en]), [[1, 3, 'Spring'], [4, 6, 'Summer'], [7, 9, 'Autumn'], [10, 12, 'Winter']])
})

test('a steady player earns three stars in every chapter, and an unhurried one still finishes', () => {
  for (const c of CHAPTERS) {
    const quick = play(createGlen(c.setup), 8, 30); assert.ok(quick.won, `${c.n} ${c.title.en} was not finished`); assert.equal(starsOf(quick, c.days), 3, `${c.n} ${c.title.en}`)
    const slow = play(createGlen({ ...c.setup, seed: c.setup.seed + 1000 }), 12, 90, 4); assert.ok(slow.won, `${c.n} ${c.title.en} is too hard for an unhurried player`)
  }
})

test('the same valley with the same helping hand always turns out the same, also after saving it half way', () => {
  const live = (g: Glen, minutes: number) => { for (let i = 0; i < minutes; i++) { step(g); g.events.length = 0; if (g.t % 45 === 0) help(g) } return g }
  const a = live(createGlen(freeSetup(99)), DAY * 6), b = live(createGlen(freeSetup(99)), DAY * 3), c = live(JSON.parse(JSON.stringify(b)) as Glen, DAY * 3)
  assert.deepEqual(JSON.parse(JSON.stringify(c)), JSON.parse(JSON.stringify(a)))
  assert.notDeepEqual(live(createGlen(freeSetup(100)), DAY).log, live(createGlen(freeSetup(99)), DAY).log)
})

test('two years go by without anybody getting lost, stuck or hungry below nothing', () => {
  for (const seed of [3, 41]) {
    const g = createGlen(freeSetup(seed)); let most = 0, still = new Map<number, [number, number]>()
    for (let i = 0; i < DAY * SEASON_DAYS * 8; i++) {
      step(g); g.events.length = 0; if (g.t % 60 === 0) help(g)
      if (g.t % 15) continue
      assert.ok(g.food >= 0 && g.wood >= 0 && g.glow >= 0 && g.glow <= glowCap(g), `stores at ${g.t}`)
      for (const f of g.folk) {
        assert.ok([f.x, f.z, f.y, f.deep, f.joy].every(Number.isFinite) && f.x > BOX.x0 && f.x < BOX.x1 && f.z > BOX.z0 && f.z <= BOX.z1 && f.joy >= 0 && f.joy <= 100, `${tellEntry({ key: 'life:begin', who: [] }, 'en')} ${f.id} at ${f.x}, ${f.z}`)
        // Whoever is under way keeps getting somewhere.
        if (f.act === 'walk') { const was = still.get(f.id); assert.ok(!was || was[0] !== f.x || was[1] !== f.z, `${f.id} stands still on the way at ${g.t}`); still.set(f.id, [f.x, f.z]) } else still.delete(f.id)
      }
      most = Math.max(most, g.folk.length)
    }
    assert.ok(most > 14, `only ${most} people came`); assert.equal(new Set(g.folk.map(f => f.id)).size, g.folk.length); assert.equal(new Set(g.folk.map(f => f.name)).size, g.folk.length)
    assert.ok(JSON.stringify(g).length < 180_000, 'the save grows too large')
    assert.ok(warmth(g) > 60)
  }
})

test('roads lead from everywhere to everywhere, and every house stands clear of its neighbours', () => {
  const way = roadMap(() => true)
  for (const a of Object.keys(NODES)) for (const b of Object.keys(NODES)) assert.ok(a === b || way(a, b).length > 0, `${a} to ${b}`)
  PLOTS.forEach((p, i) => { assert.ok(p.x > BOX.x0 + 2 && p.x < BOX.x1 - 2 && p.z > BOX.z0 + 2 && p.z < BOX.z1 - 1, p.id); for (const q of PLOTS.slice(0, i)) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > (Math.min(p.w, p.d) + Math.min(q.w, q.d)) / 2 - .4, `${p.id} and ${q.id}`) })
})

test('miracles cost light and answer each other: rain waters, wind moves the shower, sun makes a rainbow', () => {
  const g = quiet(), field = FIELDS[0]; g.fields[0].wet = 0; const grew = g.fields[0].grow
  assert.ok(act(g, { type: 'cast', kind: 'rain', x: field.x, z: field.z })); assert.equal(g.glow, 60 - costOf(g, 'rain')); assert.equal(g.fields[0].wet, 1); assert.ok(g.fields[0].grow > grew)
  assert.ok(act(g, { type: 'cast', kind: 'breeze', x: field.x, z: field.z, x2: field.x + 12, z2: field.z }))
  const shower = g.casts.find(c => c.kind === 'rain')!; assert.ok(Math.abs(shower.x - field.x - 12) < .01)
  assert.ok(act(g, { type: 'cast', kind: 'sun', x: shower.x, z: shower.z })); assert.equal(g.tally.rainbow, 1)
  // Two people whose hands were joined know each other better.
  const [a, b] = g.folk, before = bondOf(a, b.id); assert.ok(act(g, { type: 'cast', kind: 'thread', x: 0, z: 0, who: a.id, other: b.id })); assert.ok(bondOf(a, b.id) > before + 10 && bondOf(b, a.id) > 10)
  assert.ok(!act(g, { type: 'cast', kind: 'thread', x: 0, z: 0, who: a.id, other: a.id })); g.glow = 0; assert.ok(!act(g, { type: 'cast', kind: 'rain', x: 0, z: 0 }))
})

test('a wish waits for its miracle, gives light back and is written down', () => {
  const g = quiet({ plan: [{ day: 0, hour: 7.5, wish: 'kite' }], glow: 20, level: 1 }); until(g, q => q.wishes.some(w => w.open)); const w = g.wishes[0], glow = g.glow
  assert.deepEqual(w.needs, ['breeze']); act(g, { type: 'cast', kind: 'rain', x: w.x, z: w.z }); assert.equal(g.tally.grant ?? 0, 0)
  assert.ok(act(g, { type: 'cast', kind: 'breeze', x: w.x, z: w.z })); run(g, 3); assert.equal(g.tally.grant, 1); assert.ok(g.glow > glow - costOf(g, 'rain') - costOf(g, 'breeze')); assert.ok(g.log.some(e => e.key === 'wish:kite')); assert.ok(folkById(g, w.who)!.memories.some(m => m.key === 'wish:kite'))
})

test('fireflies come at night, one long sweep pays more, and the light feeds the tree', () => {
  const g = quiet({ glow: 0, level: 1 }); assert.equal(g.flies.length, 0); until(g, q => q.flies.length > 11); g.glow = 0
  assert.ok(hourOf(g) > 18 || hourOf(g) < 6); const ids = g.flies.slice(0, 12).map(f => f.id), worth = g.flies.slice(0, 12).reduce((n, f) => n + (f.gold ? 3 : 1), 0)
  assert.ok(act(g, { type: 'gather', ids })); assert.equal(g.glow, worth + 2); assert.ok(!act(g, { type: 'gather', ids }), 'nobody gathers a firefly twice')
  g.glow = 20; assert.equal(nextLevel(g), 20); assert.ok(act(g, { type: 'offer' })); assert.equal(g.level, 2); assert.ok(g.known.includes('spark')); assert.equal(g.glow, 0)
})

test('lanterns fly on the last evening of a season only', () => {
  const g = quiet({ day: 3, hour: 17.5 }); assert.ok(!festive(g) && !act(g, { type: 'lantern' })); run(g, HOUR); assert.ok(festive(g) && act(g, { type: 'lantern' })); assert.equal(g.tally.lantern, 1); run(g, HOUR * 5); assert.ok(!act(g, { type: 'lantern' }))
})

test('on the last evening of every season the town comes together, and in autumn it sits down at the long table', () => {
  const away = (g: Glen) => g.folk.filter(f => !f.wish && f.act !== 'wish' && Math.hypot(f.x - SQUARE.x, f.z - SQUARE.z) > 6 && f.next?.gate !== 'plaza')
  for (const c of [CHAPTERS[2], CHAPTERS[4], CHAPTERS[8], CHAPTERS[11]]) {
    const g = until(createGlen(c.setup), q => festive(q) && hourOf(q) >= 19); assert.ok(away(g).length <= g.folk.length * .15, `chapter ${c.n}: ${away(g).map(f => f.act)}`)
    let most = 0; while (festive(g)) {
      step(g); const seats = g.folk.filter(f => f.sit && f.act === 'eat' && !f.next).map(f => SEATS.findIndex(s => Math.hypot(s.x - f.x, s.z - f.z) < .05)); most = Math.max(most, seats.length)
      assert.ok(seats.every(s => s >= 0) && new Set(seats).size === seats.length, 'one seat each')
    }
    assert.ok(c.season === 2 ? most >= 3 : most === 0, `chapter ${c.n}: ${most} at the table`)
    run(g, HOUR * 3); assert.ok(g.folk.every(f => f.act !== 'eat' || f.inside), 'the table is cleared at night')
  }
})

test('the halls open one after the other, and the heart waits for all the rest', () => {
  const g = quiet({ gate: true }), light = (id: typeof ROOMS[number]['id']) => { for (const kind of ['lamp', ...hallNeeds(g, id)] as const) { g.glow = 60; act(g, { type: 'cast', kind, x: 0, z: 21, hall: id }) } }
  g.level = 5; g.known = ['rain', 'sun', 'breeze', 'spark', 'thread', 'lamp']
  assert.ok(hallOpen(g, 'well') && !hallOpen(g, 'heart')); light('heart'); assert.equal(g.halls.heart, 0)
  for (const { id } of ROOMS.filter(r => r.id !== 'heart')) { light(id); until(g, q => q.halls[id] === 3) }
  light('heart'); until(g, q => q.halls.heart === 3); assert.equal(g.keep.length, 7)
})

test('a hall that wakes in the middle of the night is explored once somebody is up', () => {
  const g = quiet({ gate: true }); until(g, q => hourOf(q) === 3 && q.folk.every(f => f.act === 'sleep'))
  for (const kind of ['lamp', 'rain'] as const) { g.glow = 60; assert.ok(act(g, { type: 'cast', kind, x: 0, z: 21, hall: 'well' })) }
  assert.equal(g.scout, null); assert.equal(g.halls.well, 2); until(g, q => q.halls.well === 3, DAY); assert.ok(g.log.some(e => e.key === 'life:hallFound'))
  // Somebody who is called away on the way there is replaced.
  g.glow = 60; act(g, { type: 'cast', kind: 'lamp', x: 0, z: 21, hall: 'seeds' }); g.glow = 60; act(g, { type: 'cast', kind: 'sun', x: 0, z: 21, hall: 'seeds' }); until(g, q => !!q.scout, DAY)
  const lost = folkById(g, g.scout!.who)!; lost.next = null; lost.way = []; lost.act = 'rest'; until(g, q => q.halls.seeds === 3, DAY * 2)
})

test('every line exists in both languages, fills all its gaps and never guesses who somebody is', async () => {
  const seen = new Set<Text>(), walk = (value: unknown, where: string) => {
    if (!value || typeof value !== 'object' || seen.has(value as Text)) return
    seen.add(value as Text); const { zh, en } = value as Partial<Text>
    if (typeof zh === 'string' && typeof en === 'string') {
      const gaps = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join()
      assert.ok(zh.trim() && en.trim(), where); assert.equal(gaps(zh), gaps(en), `${where}: ${zh} / ${en}`); assert.ok(!/[a-z]{3}/i.test(zh.replace(/\{\w+\}/g, '')) || /3D/.test(zh), zh); assert.ok(!/[\u4e00-\u9fff，。！？；：「」]/.test(en), en)
      assert.ok(!/[他她]/.test(zh), zh); assert.ok(!/\b(he|she|him|her|his|hers)\b/i.test(en), en)
    } else for (const [key, item] of Object.entries(value)) walk(item, `${where}.${key}`)
  }
  for (const name of ['words', 'people', 'tales', 'world', 'chapters', 'places']) for (const [key, value] of Object.entries(await import(new URL(name + '.ts', home).href))) walk(value instanceof Map ? [...value.values()] : value, `${name}.${key}`)
  assert.ok(seen.size > 500)
  const g = createGlen(freeSetup(5)); for (let i = 0; i < DAY * 24; i++) { step(g); for (const e of g.events) if (e.type === 'log') for (const locale of ['zh', 'en'] as const) { const line = tellEntry(e.entry, locale); assert.ok(line.length > 1 && !/[{}]|undefined|\bThe [Tt]he\b/.test(line), line) } g.events.length = 0; if (g.t % 40 === 0) help(g) }
})

test('people come in all looks, and every house, hat and tool has its model', () => {
  const shapes = sculpts as unknown as Shapes, kit = new Kit(shapes), code = readdirSync(new URL('view/', home)).map(name => readFileSync(new URL('view/' + name, home), 'utf8')).join('\n')
  for (const p of PLOTS) assert.ok(kit.has(modelOf(p.id), 'root') && kit.has(modelOf(p.id), 'roof') || p.work === 'greenhouse' || p.work === 'market', p.id)
  for (const [, name] of code.matchAll(/\bm: '([a-z0-9-]*[a-z0-9])'/g)) assert.ok(kit.has(name), name)
  const looks = Array.from({ length: 90 }, (_, i) => looksOf(i * 7919, (['kid', 'grown', 'old'] as const)[i % 3])); assert.ok(new Set(looks.map(l => l.hair + l.hat + l.wear)).size > 20)
  for (const [i, look] of looks.entries()) { const limbs = personLimbs(kit, look, hatFor(look, i % 4 ? '' : 'bakery', i % 5 === 0), i % 5 === 0); assert.equal(limbs.length, 6); assert.ok(limbs.every(l => l.g.attributes.position.count > 8)) }
  const g = createGlen(freeSetup(1)); assert.deepEqual(lookOf(g.folk[0]), lookOf(g.folk[0]))
})

test('stars, valleys and pictures survive a visit, and the album makes room instead of failing', () => {
  assert.deepEqual(readKept(), { levels: {}, speed: 1, finish: 'auto', settled: '', seen: [] })
  record(2, 2, 4); record(2, 3, 5); record(2, 1, 9); keep({ speed: 4 }); assert.deepEqual(readKept().levels, { 2: { stars: 3, days: 4 } }); assert.equal(readKept().speed, 4)
  localStorage.setItem('pixel-repair-lab:firefly-glen', '{"levels":'); assert.equal(readKept().speed, 1)
  const chapter = createGlen(CHAPTERS[1].setup), free = createGlen(freeSetup(8)); run(free, 400); keepValley(chapter); keepValley(free)
  assert.equal(readValley(2)!.t, chapter.t); assert.equal(readValley(0)!.t, free.t); assert.equal(readValley(3), null, 'another chapter starts fresh'); dropValley(0); assert.equal(readValley(0), null)
  const picture = (n: number, mine: boolean) => ({ day: n, season: n % 4, hour: 21, words: mine ? null : { key: 'life:tree', who: [] }, src: 'data:image/jpeg;base64,' + 'A'.repeat(7000) })
  keepPhoto(picture(1, true)); for (let i = 2; i < 12; i++) keepPhoto(picture(i, false))
  // About eight fit into this small storage; the player's own picture is still there.
  const album = readAlbum(); assert.ok(album.length > 5 && album.length < 11); assert.equal(album[0].day, 1); assert.equal(album[album.length - 1].day, 11)
  assert.equal(captionOf(album[0], 'en'), 'The fireflies lit up before the stars did.'); assert.ok(captionOf(album[1], 'zh').length > 3)
  assert.equal(dropPhoto(album[0].id).length, album.length - 1)
})

test('a chapter keeps its festival evening until it is finished, and days are counted from one', () => {
  const c = CHAPTERS[2], g = createGlen(c.setup); assert.equal(dayOf(g), 1); run(g, DAY * 6); assert.ok(!g.won); assert.equal(seasonOf(g), 0); assert.equal(dayOf(g), 7)
  until(g, festive); for (let i = 0; i < DAY && !g.won; i++) { act(g, { type: 'lantern' }); act(g, { type: 'gather', ids: g.flies.map(f => f.id) }); step(g) }
  assert.ok(g.won); assert.equal(starsOf(g, c.days), 1, 'finished late and without the extra goal'); run(g, DAY * 2); assert.equal(seasonOf(g), 1, 'then summer comes')
})
