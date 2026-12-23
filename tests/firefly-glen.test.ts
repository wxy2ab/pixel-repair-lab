import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import test, { beforeEach } from 'node:test'
import { createElement, type FunctionComponent } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { AltarCard } from '../src/web/minigames/firefly-glen/altar'
import { Book } from '../src/web/minigames/firefly-glen/book'
import { CHAPTERS, freeSetup } from '../src/web/minigames/firefly-glen/chapters'
import { able, act, ANSWER, askOf, awaited, banquetPrice, blessed, blessRoom, bondOf, boughSum, burning, call, canCall, canCast, canForm, canPaint, canRaise, canPray, carvings, costOf, courtFor, craftsmen, createGlen, crowdOn, DAY, dayOf, decoPrice, FEATURES, festive, folkById, freeSlots, gifted, giftOpen, giftStage, giftSum, glowCap, guestKey, hallNeeds, hallOpen, homeLand, homesIn, HOUR, hourOf, lookOf, mainNeeds, makeWish, measure, nearby, nextLevel, nextStage, offeringFor, omenCalls, opens, priceOf, prosperity, raisePrice, rankOf, reachOf, revive, run, SEASON_DAYS, seasonOf, seasonsOf, starPrice, starsOf, step, storeys, tellEntry, textOf, tierOf, towerLight, uncarved, visited, warmth, YEAR_DAYS, yields, type Glen } from '../src/web/minigames/firefly-glen/glen'
import { coastY, footOf, HEAD, HEAD_PATH, inland, offIsle, QUAY, RUN, SEA, SHORE, SPRING } from '../src/web/minigames/firefly-glen/coast'
import { GIFTS, GODS } from '../src/web/minigames/firefly-glen/gods'
import * as grand from '../src/web/minigames/firefly-glen/grand'
import { help } from '../src/web/minigames/firefly-glen/helper'
import { recall } from '../src/web/minigames/firefly-glen/going'
import { HOPES } from '../src/web/minigames/firefly-glen/hopes'
import isles from '../src/web/minigames/firefly-glen/isles.generated.json'
import { bio, childrenOf, farewell, kin } from '../src/web/minigames/firefly-glen/life'
import { beds, closest, sees, tie } from '../src/web/minigames/firefly-glen/lives'
import { extraGives, extraRoom, extraStage, extrasIn, fitting, GRACES, growsUp, ideas, isLoft, learnBoost, LOFTS, type ExtraId } from '../src/web/minigames/firefly-glen/lofts'
import { looksOf, NAMES } from '../src/web/minigames/firefly-glen/people'
import * as panels from '../src/web/minigames/firefly-glen/panels'
import { SEATS } from '../src/web/minigames/firefly-glen/places'
import { captionOf } from '../src/web/minigames/firefly-glen/postcard'
import { dropPhoto, dropValley, keep, keepPhoto, keepValley, readAlbum, readKept, readValley, record } from '../src/web/minigames/firefly-glen/save'
import sculpts from '../src/web/minigames/firefly-glen/sculpts.generated.json'
import { hz, songOf } from '../src/web/minigames/firefly-glen/songs'
import { facesOf, letGo } from '../src/web/minigames/firefly-glen/view/far'
import { hatFor, modelOf, personLimbs } from '../src/web/minigames/firefly-glen/view/folk'
import { nookFor, nooksOf } from '../src/web/minigames/firefly-glen/view/graces'
import { Kit, type Shapes } from '../src/web/minigames/firefly-glen/view/kit'
import { paintOf, roofOf } from '../src/web/minigames/firefly-glen/view/paints'
import { Route } from '../src/web/minigames/firefly-glen/view/routes'
import { courseAt, layers } from '../src/web/minigames/firefly-glen/view/tower'
import { heightOf } from '../src/web/minigames/firefly-glen/view/worldtree'
import { FORMS, omenById, omenLight, OMENS, omenSum, TOP_FORM, TOP_OMEN } from '../src/web/minigames/firefly-glen/omens'
import { LETTERS, PAIRS, SOLO, storyById } from '../src/web/minigames/firefly-glen/tales'
import { AGAIN, wishById, WISHES } from '../src/web/minigames/firefly-glen/wishes'
import { OmenCard } from '../src/web/minigames/firefly-glen/wonders'
import { fill, UI, type Text } from '../src/web/minigames/firefly-glen/words'
import { BLESSINGS, BOUGHS, CIVIC_IDS, COATS, DECOS, FLOOR, isMain, MAIN_IDS, MAIN_LIGHT, ORDER, PAINT_PRICE, PORTS, ringLight, SPAN_IDS, STAGES, TOP_MAIN, TOP_TIER } from '../src/web/minigames/firefly-glen/works'
import { BOX, BRIDGES, BROOK_Y, COURTS, FIELDS, isleAt, ISLES, landOfPlot, NODES, onHeadland, plotById, PLOTS, roadMap, ROOMS, slotById, SLOTS, SQUARE, valleyY } from '../src/web/minigames/firefly-glen/world'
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

/** The valley, the headland beside it, and the meadows of the isles. */
const dry = (x: number, z: number) => x > BOX.x0 && x < BOX.x1 && z > BOX.z0 && z <= BOX.z1 || !!isleAt(x, z, 1.03) || onHeadland(x, z) && coastY(x, z) > SEA + .5
/** Over the sea there is only the bridge to stand on. */
const onBridge = (x: number, z: number) => BRIDGES.some(({ a, b }) => { const dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a.x - dx * t, z - a.z - dz * t) < 1.2 })
/** Every number in a town has to be a real one, however deep it is hidden. */
const sound = (value: unknown, where = 'town'): void => {
  if (typeof value === 'number') assert.ok(Number.isFinite(value), where); else assert.notEqual(value, undefined, where)
  if (value && typeof value === 'object') for (const [key, item] of Object.entries(value)) sound(item, `${where}.${key}`)
}

test('fifty chapters tell six years and match the level files', () => {
  assert.deepEqual(CHAPTERS.map(c => c.n), Array.from({ length: 50 }, (_, i) => i + 1))
  assert.deepEqual(CHAPTERS.slice(0, 12).map(c => c.season), [0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3])
  const folder = new URL('../levels/minigames/firefly-glen/', import.meta.url), files = readdirSync(folder).map(name => JSON.parse(readFileSync(new URL(name, folder), 'utf8'))).sort((a, b) => a.scenario - b.scenario)
  assert.deepEqual(files.map(f => [f.game, f.scenario, f.title]), CHAPTERS.map(c => ['firefly-glen', c.n, c.title])); assert.equal(new Set(CHAPTERS.map(c => c.title.zh)).size, 50); assert.equal(new Set(CHAPTERS.map(c => c.title.en)).size, 50)
  for (const c of CHAPTERS) {
    assert.ok(c.setup.goals!.length > 1 && c.setup.extra!.length === 1, c.title.en)
    const g = createGlen(c.setup); assert.equal(seasonOf(g), c.season); assert.ok([...g.goals, ...g.extra].every(goal => goal.n > 0)); sound(g); run(g, 10); assert.ok(!g.reached.some(Boolean), `${c.title.en} begins with something already done`)
    // Whatever a chapter starts with can be reached from the square.
    for (const f of g.folk) assert.ok(opens(g, homeLand(f)), `${c.title.en}: nobody can get to ${f.home}`); for (const slot of Object.keys(c.setup.decos ?? {})) assert.ok(slotById.has(slot), slot)
    // It could have come about by playing: floors and gardens where they fit, a tree with enough boughs, omens in a town of their size.
    for (const id in g.lofts) { assert.deepEqual(fitting(id, g.lofts[id]), g.lofts[id], `${c.title.en}: ${id}`); assert.equal(tierOf(g, id), TOP_TIER + g.lofts[id].length); assert.ok(g.stage >= extraStage(g.lofts[id].length), `${c.title.en}: ${id} in a town of stage ${g.stage}`) }
    assert.ok(g.stage >= FORMS[g.form].stage && boughSum(g) >= FORMS[g.form].boughs, `${c.title.en}: the tree`); for (const o of OMENS) assert.ok(!g.omens[o.id] || g.stage >= o.stages[g.omens[o.id]! - 1], `${c.title.en}: ${o.id}`)
  }
  // Seasons only ever move on within a year, and the level picker groups the chapters by year.
  const years = stageSections['firefly-glen']; assert.deepEqual(years.map(s => [s.from, s.to]), [[1, 12], [13, 20], [21, 28], [29, 36], [37, 43], [44, 50]])
  for (const { from, to } of years) { const seasons = CHAPTERS.slice(from - 1, to).map(c => c.season); assert.deepEqual(seasons, [...seasons].sort()); assert.equal(new Set(seasons).size, 4) }
  // Every isle, main building and part of the game has a chapter of its own.
  const asked = new Set(CHAPTERS.flatMap(c => [...c.setup.goals!, ...c.setup.extra!].map(q => q.id))); for (const id of [...SPAN_IDS, ...MAIN_IDS]) assert.ok(asked.has(id), id)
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
      assert.ok(g.food >= 0 && g.wood >= 0 && g.crafts >= 0 && g.glow >= 0 && g.glow <= glowCap(g), `stores at ${g.t}`)
      for (const f of g.folk) {
        assert.ok([f.x, f.z, f.y, f.deep, f.joy].every(Number.isFinite) && f.joy >= 0 && f.joy <= 100 && opens(g, homeLand(f)), `${f.id} at ${f.x}, ${f.z}`)
        // Whoever is under way keeps getting somewhere, and nobody walks on water.
        if (f.act === 'walk') { const was = still.get(f.id); assert.ok(!was || was[0] !== f.x || was[1] !== f.z, `${f.id} stands still on the way at ${g.t}`); still.set(f.id, [f.x, f.z]) } else still.delete(f.id)
        assert.ok(dry(f.x, f.z) || onBridge(f.x, f.z), `${f.act} in the sea at ${f.x}, ${f.z}, on the way to ${f.next?.plot || f.next?.gate}`)
      }
      most = Math.max(most, g.folk.length)
    }
    assert.ok(most > 16, `only ${most} people came`); assert.equal(new Set(g.folk.map(f => f.id)).size, g.folk.length); assert.equal(new Set(g.folk.map(f => f.name)).size, g.folk.length)
    assert.ok(g.stage > 1 && g.works.includes('spanwish'), 'the first isle has been reached'); assert.ok(warmth(g) > 60)
  }
})

test('a town that is kept going for seven years becomes a city and still has something to look forward to', () => {
  const g = createGlen(freeSetup(14)), grown: number[] = []
  for (let i = 0; i < DAY * YEAR_DAYS * 7; i++) { step(g); g.events.length = 0; if (g.t % 30 === 0) help(g); if (g.t % (DAY * YEAR_DAYS) === 0) { sound(g); grown.push(prosperity(g)) } }
  assert.ok(grown.every((n, i) => !i || n > grown[i - 1]), `it stopped growing: ${grown}`); assert.equal(g.stage, STAGES.length); assert.ok(g.folk.length > 55 && homesIn(g).length > 20 && ISLES.every(i => crowdOn(g, i.id) > 3))
  // Nobody would take it for the village it was: a tree above the clouds, omens in the sky, landmarks with several floors and low houses full of flowers.
  assert.equal(g.form, TOP_FORM); assert.ok(omenSum(g) > OMENS.length, `${omenSum(g)} omens`); const extra = Object.entries(g.lofts); assert.ok(extrasIn(g) > 40, `${extrasIn(g)} floors and gardens`); assert.ok(extra.some(([, list]) => list.length > 2 && isLoft(list[0])) && extra.filter(([, list]) => !isLoft(list[0])).length > 10)
  // Seven years are enough for an altar on the headland and for everything the gods of the seasons have to give.
  assert.ok(g.built.includes('altar')); assert.equal(giftSum(g), GIFTS.length); assert.ok(g.gods.met.every(n => n > 6))
  // People grow up, marry, leave and write home; the wishes hardly ever repeat, and the yearbook has a page for every year.
  assert.ok(g.tally.child > 5 && g.tally.wed > 2 && g.tally.leave > 2 && g.tally.letter > 3 && g.dreamt.length > 6); assert.ok(Object.keys(g.seen).length > 95, `${Object.keys(g.seen).length} kinds of wishes`); assert.ok(Math.max(...Object.values(g.seen)) < 30); assert.equal(g.years.length, 7)
  assert.ok(g.folk.every(f => f.life.length < 34 && f.memories.length < 10 && (f.life.length > 1 || g.t - f.came < DAY * 5)) && g.gone.every(t => t.life.length > 1 && t.letters.length < 13)); assert.ok(g.hopes.length > 1)
  const saved = JSON.stringify(g); assert.ok(saved.length < 480_000, `the save has ${saved.length} characters`); assert.deepEqual(revive(JSON.parse(saved)), JSON.parse(saved))
})

test('roads lead from everywhere to everywhere, and every house stands clear of its neighbours', () => {
  const way = roadMap(() => true)
  for (const a of Object.keys(NODES)) for (const b of Object.keys(NODES)) assert.ok(a === b || way(a, b).length > 0, `${a} to ${b}`)
  // Without its bridge an isle cannot be reached, and nothing else depends on one.
  for (const span of SPAN_IDS) { const cut = roadMap(w => w !== span), isle = STAGES.find(q => q.span === span)!.land, to = Object.keys(NODES).find(n => landOfPlot(PLOTS.find(p => landOfPlot(p.id) === isle)!.id) === isle && PLOTS.some(p => p.gate === n && landOfPlot(p.id) === isle))!; assert.throws(() => cut('plaza', to), /No way/, span) }
  PLOTS.forEach((p, i) => { assert.ok(p.x > BOX.x0 + 2 && p.x < BOX.x1 - 2 && p.z > BOX.z0 + 2 && p.z < BOX.z1 - 1 || isleAt(p.x, p.z, .93) || p.id === 'altar', p.id); for (const q of PLOTS.slice(0, i)) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > (Math.min(p.w, p.d) + Math.min(q.w, q.d)) / 2 - .4, `${p.id} and ${q.id}`) })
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

test('the same wish comes back with other words and another ending, and a guest remembers what was said last time', () => {
  const g = quiet({ plan: [{ day: 0, hour: 7.5, wish: 'kite' }, { day: 1, hour: 7.5, wish: 'kite' }], level: 1 }), asks: Text[] = []
  for (let day = 0; day < 2; day++) { until(g, q => q.wishes.some(w => w.open)); const w = g.wishes[0]; asks.push(askOf(w)); g.glow = 30; assert.ok(act(g, { type: 'cast', kind: 'breeze', x: w.x, z: w.z })); run(g, 3) }
  assert.notEqual(asks[0].zh, asks[1].zh); assert.deepEqual(g.log.map(e => e.key).filter(k => k.startsWith('wish:')).sort(), ['wish:kite', 'wish:kite:1']); assert.notEqual(textOf('wish:kite').zh, textOf('wish:kite:1').zh)
  const said: string[] = [], hear = () => said.push(textOf(guestKey(g.guest!)).zh)
  for (let visit = 0; visit < 3; visit++) { call(g, 'stag'); hear(); assert.ok(act(g, { type: 'answer', pick: 'a' })); hear(); until(g, q => !q.guest) }
  assert.equal(new Set(said.slice(0, 4)).size, 4, 'a second visit goes another way'); assert.equal(said[4], said[2]); assert.equal(said[5], said[1])
  call(g, 'stag'); act(g, { type: 'answer', pick: 'b' }); until(g, q => !q.guest); call(g, 'stag'); hear(); assert.ok(!said.slice(0, 6).includes(said[6]), 'and it remembers the latest answer')
})

test('whoever is still on the way to a shared wish gets there first, and nobody waits for a wish that is gone', () => {
  let met = 0
  for (const seed of [1, 2, 3, 4, 5]) {
    const g = quiet({ seed, plan: [{ day: 0, hour: 8, story: 'postbox' }] }); until(g, q => q.wishes.some(w => w.story && w.open)); const w = g.wishes.find(q => q.story)!, late = [w.who, w.other].map(id => folkById(g, id)!).find(f => f.way.length); if (!late) continue
    for (const kind of w.needs) { g.glow = 60; assert.ok(act(g, { type: 'cast', kind, x: w.x, z: w.z, who: w.who, other: w.other })) } run(g, 2); assert.ok(!g.wishes.includes(w)); assert.equal(late.wish, 0); if (late.way.length) { met++; assert.equal(late.act, 'walk') }
    until(g, () => !late.way.length, HOUR * 6); assert.equal(late.act, storyById.get('postbox')!.steps[0].act); until(g, () => late.act === 'walk', HOUR * 6)
    // Valleys saved by an older version may still have somebody standing there.
    g.wishes = []; late.way = []; late.next = null; late.act = 'wish'; late.wish = 0; late.until = 1e9; const back = revive(JSON.parse(JSON.stringify(g)))!; run(back, 5); assert.notEqual(folkById(back, late.id)!.act, 'wish'); sound(back)
  }
  assert.ok(met > 2, `only ${met} came late`)
})

test('fireflies come at night, one long sweep pays more, and the light feeds the tree', () => {
  const g = quiet({ glow: 0, level: 1 }); assert.equal(g.flies.length, 0); until(g, q => q.flies.length > 11); g.glow = 0
  assert.ok(hourOf(g) > 18 || hourOf(g) < 6); const ids = g.flies.slice(0, 12).map(f => f.id), worth = g.flies.slice(0, 12).reduce((n, f) => n + (f.gold ? 3 : 1), 0)
  assert.ok(act(g, { type: 'gather', ids })); assert.equal(g.glow, worth + 2); assert.ok(!act(g, { type: 'gather', ids }), 'nobody gathers a firefly twice')
  g.glow = 20; assert.equal(nextLevel(g), 20); assert.ok(act(g, { type: 'offer' })); assert.equal(g.level, 2); assert.ok(g.known.includes('spark')); assert.equal(g.glow, 0)
})

/** A big, well-stocked town in which every part of the game is open. */
const city = (change: Partial<Parameters<typeof createGlen>[0]> = {}) => createGlen({ ...CHAPTERS[49].setup, chapter: 0, goals: [], extra: [], allow: undefined, plan: [], can: FEATURES, calm: true, season: 1, day: 0, hour: 9, food: 900, wood: 900, crafts: 900, glow: 90, ...change })

test('homes and workshops are made better twice, and a new home goes to the isle it was asked for', () => {
  const g = city({ tiers: {}, lofts: {} }), wood = g.wood; assert.equal(tierOf(g, 'h1'), 1); assert.ok(act(g, { type: 'raise', id: 'h1' })); assert.equal(g.wood, wood - priceOf('home', 2).wood); assert.ok(!act(g, { type: 'raise', id: 'h1' }), 'not twice at the same time')
  until(g, q => tierOf(q, 'h1') === 2, DAY * 4); assert.ok(act(g, { type: 'raise', id: 'h1' })); until(g, q => tierOf(q, 'h1') === 3, DAY * 4); g.stage = 2; assert.ok(!act(g, { type: 'raise', id: 'h1' }), 'a small town has other things to do first'); g.stage = STAGES.length; assert.ok(canRaise(g, 'h1'))
  assert.ok(!act(g, { type: 'raise', id: 'spanwish' }) && !act(g, { type: 'raise', id: 'shrine' })); const small = createGlen(freeSetup(4)); small.wood = small.food = small.crafts = 900; assert.ok(!act(small, { type: 'raise', id: 'mill' }), 'what has not been built cannot be improved')
  const before = crowdOn(g, 'star'); assert.ok(act(g, { type: 'build', work: 'cottage', land: 'star' })); const plot = g.sites.at(-1)!.plot; assert.equal(landOfPlot(plot), 'star'); until(g, q => q.built.includes(plot), DAY * 4); until(g, q => crowdOn(q, 'star') > before, DAY * 2)
})

test('a few landmarks rise high, some neighbours put on a floor or two, and most houses stay low and grow pretty', () => {
  // Every land has a front row of low houses, a middle, and something tall behind.
  for (const land of ['glen', ...ISLES.map(i => i.id)]) {
    const ids = PLOTS.filter(p => landOfPlot(p.id) === land && extraRoom(p.id)).map(p => p.id), many = (test: (id: string) => boolean) => ids.filter(test).length, tall = many(id => growsUp(id) && extraRoom(id) > 2), middle = many(id => growsUp(id) && extraRoom(id) < 3)
    assert.ok(tall > 0 && tall < 3 && middle > 1 && ids.length - tall - middle >= ids.length * .48, `${land}: ${tall} tall, ${middle} in between, ${ids.length} in all`)
  }
  const g = city({ lofts: {}, tiers: { library: 3, h1: 3, h6: 3 } }), rich = () => { g.wood = g.food = g.crafts = 900 }, add = (id: string, i: number) => {
    const list = ideas(g, id), n = g.lofts[id]?.length ?? 0, { wood, food, crafts } = raisePrice(g, id); assert.equal(new Set(list).size, 3, id); rich(); assert.ok(act(g, { type: 'raise', id, extra: list[i] }), id); assert.deepEqual([g.wood, g.food, g.crafts], [900 - wood, 900 - food, 900 - crafts]); assert.deepEqual(ideas(g, id), list, 'nobody changes their mind')
    until(g, q => (q.lofts[id]?.length ?? 0) > n, DAY * 6); assert.equal(g.lofts[id][n], list[i], id); assert.equal(tierOf(g, id), 4 + n); assert.ok(g.log.some(e => e.key.startsWith('life:x' + list[i])), 'and it is written down')
  }
  // Somebody who asks for something that was not on the list gets the first thing on it.
  const other = GRACES.find(e => !ideas(g, 'h1').includes(e.id))!.id, first = ideas(g, 'h1')[0]; assert.ok(act(g, { type: 'raise', id: 'h1', extra: other })); until(g, q => !!q.lofts.h1, DAY * 6); assert.deepEqual(g.lofts.h1, [first]); for (const i of [2, 1]) add('h1', i)
  for (let n = 0; n < extraRoom('library'); n++) add('library', n % 3); assert.ok(g.lofts.library.every(isLoft) && !g.lofts.h1.some(isLoft)); assert.equal(new Set(g.lofts.h1).size, 3, 'one pond is enough'); assert.ok(g.lofts.library.every((e, i, all) => e !== all[i - 1]), 'no two floors on top of each other are the same')
  rich(); for (const id of ['h1', 'library']) assert.ok(!canRaise(g, id) && !act(g, { type: 'raise', id }), `${id} is finished`)
  // The town has to grow along with its houses.
  g.stage = 3; assert.equal(nextStage(g, 'h6'), 3); assert.ok(canRaise(g, 'h6')); g.lofts.h6 = ['room']; g.tiers.h6 = 4; assert.ok(!canRaise(g, 'h6')); g.stage = 4; assert.ok(canRaise(g, 'h6'))
  // Everything that is added is good for something, and nothing without a limit.
  const bed = beds(g, 'h6'); g.lofts.h6 = ['garden']; assert.equal(bed, beds(g, 'h6') + 1); for (const e of [...LOFTS, ...GRACES]) assert.ok(e.gives || e.bed || e.learn || e.bond || e.glad, e.id)
  const food = yields(g).food; g.lofts.h2 = ['arbor']; assert.ok(Math.abs(yields(g).food - food - 1) < 1e-9); assert.equal(extraGives({ lofts: { library: ['stars'], h2: ['lamps'] } }).glow, 2); assert.equal(learnBoost({ lofts: Object.fromEntries(PLOTS.map(p => [p.id, ['books']])) }), 1.45)
  // No list ever offers a floor for a low house, or something its yard has no corner for.
  for (const p of PLOTS) if (extraRoom(p.id)) for (let have: ExtraId[] = [], n = 0; n < extraRoom(p.id); n++) { const list = ideas({ lofts: { [p.id]: have }, seed: n }, p.id); assert.ok(list.length > 1 && list.length < 4, `${p.id}: ${list}`); for (const e of list) assert.deepEqual(fitting(p.id, [...have, e]), [...have, e], `${p.id}: ${e}`); have = [...have, list[n % list.length]] }
})

test('every pond, arbour and dovecote has a corner of its own', () => {
  const low = PLOTS.filter(p => extraRoom(p.id) && !growsUp(p.id)), all = low.flatMap(p => { const { big, small } = nooksOf(p.id); return [...big, ...small].map(q => ({ ...q, id: p.id })) }); assert.ok(low.length > 30)
  for (const [i, a] of all.entries()) for (const b of all.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > a.room + b.room - .01, `${a.id} and ${b.id}`)
  for (const p of low) { const can = (['pond', 'arbor', 'doves'] as const).filter(e => fitting(p.id, [e]).length); for (const e of can) assert.ok(nookFor(p.id, e, can), `${p.id} has no room for ${e}`); assert.ok(can.length > 1, p.id) }
})

test('the great tree outgrows itself three times, and good omens come to a town that has earned them', () => {
  const g = city({ form: 0, omens: {}, boughs: {}, given: {}, tally: {}, stage: 2 }), pour = (a: Parameters<typeof act>[1], done: () => boolean) => { let light = 0; for (let i = 0; i < 60 && !done(); i++) { const had = g.glow = Math.min(90, glowCap(g)); assert.ok(act(g, a)); light += had - g.glow } assert.ok(done()); return light }
  // It wants boughs and a town of a certain size round its foot.
  for (const b of BOUGHS.slice(0, 4)) g.boughs[b.id] = 1; g.glow = 90; assert.ok(!canForm(g) && !act(g, { type: 'form' })); g.stage = 3; g.boughs = {}; assert.ok(!canForm(g)); for (const b of BOUGHS) g.boughs[b.id] = 1; assert.ok(canForm(g))
  for (const form of FORMS.slice(1)) {
    if (form.n > 1) assert.ok(!canForm(g), `form ${form.n} came too soon`); g.stage = form.stage; if (form.n === TOP_FORM) for (const b of BOUGHS) g.boughs[b.id] = 2
    const room = glowCap(g) - FORMS[form.n - 1].jar, dawn = yields(g).glow - FORMS[form.n - 1].glow; assert.equal(pour({ type: 'form' }, () => g.form === form.n), form.light); assert.equal(glowCap(g), room + form.jar); assert.equal(yields(g).glow, dawn + form.glow); assert.ok(g.log.some(e => e.key.startsWith('life:form' + form.n)))
  }
  g.glow = 90; assert.ok(!canForm(g) && !act(g, { type: 'form' })); for (let n = 1; n <= TOP_FORM; n++) assert.ok(heightOf(n) > heightOf(n - 1) * 1.25, 'anybody can see the difference')
  // Each omen waits for something the town does anyway. It asks for light before it stays, and grows twice more.
  const give = (kind: string, n: number) => { if (kind === 'dawns') g.tally.dawns = n; else if (kind === 'form') { g.form = Math.min(3, n); g.told.ringed3 = 0; g.rings = Math.max(0, n - 3) } else g.tally[kind] = n }
  for (const o of OMENS) for (let level = 1; level <= TOP_OMEN; level++) {
    const need = o.needs[level - 1]; assert.ok(level < 2 || need > o.needs[level - 2] && o.gives[level - 1] > o.gives[level - 2] && o.stages[level - 1] >= o.stages[level - 2], o.id)
    give(o.kind, need - 1); assert.equal(measure(g, o.kind), need - 1, o.kind); assert.ok(!canCall(g, o.id) && !act(g, { type: 'call', id: o.id }), `${o.id} came too soon`); give(o.kind, need); assert.deepEqual(omenCalls(g, o.id), { have: need, need, stage: o.stages[level - 1] })
    g.stage = o.stages[level - 1] - 1; assert.ok(!canCall(g, o.id), `${o.id} in a small town`); g.stage = 6; assert.equal(pour({ type: 'call', id: o.id }, () => g.omens[o.id] === level), omenLight(o.id, level)); assert.ok(g.log.some(e => e.key.startsWith(`life:o${o.id}${level}`)), `${o.id} ${level}`)
  }
  assert.equal(omenSum(g), OMENS.length * TOP_OMEN); assert.ok(OMENS.every(o => !omenCalls(g, o.id) && !act(g, { type: 'call', id: o.id })) && g.log.some(e => e.key.startsWith('life:omens'))); assert.ok(!act(g, { type: 'call', id: 'unicorn' as never }))
  const plain = { ...g, omens: {} } as Glen; assert.equal(yields(g).food - yields(plain).food, omenById.get('goldfish')!.gives[2]); assert.equal(yields(g).wood - yields(plain).wood, omenById.get('islets')!.gives[2]); assert.equal(glowCap(g) - glowCap(plain), omenById.get('lotus')!.gives[2]); sound(g)
  // Nobody talks about goldfish in the sky before there are any.
  const small = createGlen(freeSetup(3)), sights = [...SOLO, ...PAIRS].filter(h => h.omen || h.form || h.loft || h.own || h.boon); assert.ok(sights.length > 40); for (const h of sights) { assert.ok(!sees(small, h, small.folk[0]), h.id); assert.ok(sees({ ...g, gods: { ...g.gods, gifts: [3, 3, 3, 3] }, lofts: { [g.folk[0].home]: [h.own ?? h.loft ?? 'roses'] } } as Glen, h, g.folk[0]), h.id) } for (const o of OMENS) assert.ok(sights.some(h => h.omen === o.id), o.id); for (const q of GIFTS) assert.ok(sights.some(h => h.boon === q.id), q.id)
})

test('pretty corners can be filled, changed and cleared, and half the makings come back', () => {
  const g = city({ decos: {} }), small = freeSlots(g, false)[0], big = freeSlots(g, true)[0], charm = prosperity(g), wood = g.wood
  assert.ok(!act(g, { type: 'deco', slot: small.id, id: 'fountain' }), 'too large for that corner'); assert.ok(act(g, { type: 'deco', slot: small.id, id: 'seat' })); assert.equal(g.wood, wood - decoPrice(g, 'seat').wood); assert.ok(act(g, { type: 'deco', slot: big.id, id: 'fountain' })); assert.ok(prosperity(g) > charm)
  assert.ok(act(g, { type: 'deco', slot: small.id, id: 'lamppost' })); assert.equal(g.decos[small.id], 'lamppost'); const crafts = g.crafts; assert.ok(act(g, { type: 'deco', slot: big.id, id: '' })); assert.equal(g.crafts, crafts + Math.floor(decoPrice(g, 'fountain').crafts / 2)); assert.ok(!(big.id in g.decos))
  assert.ok(!act(g, { type: 'deco', slot: small.id, id: 'whalebell' }), 'nobody has brought one yet'); g.gifts.push('whalebell'); assert.ok(act(g, { type: 'deco', slot: big.id, id: 'whalebell' })); assert.equal(new Set(SLOTS.map(s => s.id)).size, SLOTS.length)
})

test('light makes main buildings, boughs and rings grow without end', () => {
  const g = city({ mains: { shrine: 1, healtree: 4, temple: 4, beacon: 4, dome: 4 }, boughs: {} }); g.glow = 30; assert.equal(mainNeeds(g, 'shrine'), 50); assert.ok(act(g, { type: 'lift', id: 'shrine' })); assert.equal(g.glow, 0); assert.equal(mainNeeds(g, 'shrine'), 50); assert.equal(g.given.shrine, 30); g.glow = 60; act(g, { type: 'lift', id: 'shrine' }); assert.equal(g.mains.shrine, 2); assert.equal(g.glow, 40)
  const levels: number[] = []; while (g.mains.dome! < TOP_MAIN) { levels.push(mainNeeds(g, 'dome')); const was = g.mains.dome; for (let i = 0; i < 20 && g.mains.dome === was; i++) { g.glow = 60; assert.ok(act(g, { type: 'lift', id: 'dome' })) } } assert.deepEqual(levels, MAIN_LIGHT.slice(3)); assert.ok(!act(g, { type: 'lift', id: 'dome' }), 'seven is the top'); assert.ok(!act(g, { type: 'ring' }), 'rings come after the boughs')
  for (let i = 0; i < 2; i++) for (const b of BOUGHS) for (let n = 0; n < 9 && (g.boughs[b.id] ?? 0) <= i; n++) { g.glow = 60; assert.ok(act(g, { type: 'grow', id: b.id }), b.id) }
  assert.ok(!act(g, { type: 'grow', id: 'nest' })); const cap = glowCap(g); for (let n = 0; n < 40 && g.rings < 3; n++) { g.glow = 90; assert.ok(act(g, { type: 'ring' })) } assert.equal(g.rings, 3); assert.equal(glowCap(g), cap + 9)
  // Every ring makes room for more light, and asks for more than the one before.
  g.rings = 80; assert.equal(glowCap(g), cap + 240); for (let n = 0; n < 80; n++) assert.ok(ringLight(n + 1) > ringLight(n)); g.rings = 3
  // The Wishing House and the Healing Tree each teach a miracle, and only they do.
  assert.ok(canCast({ ...g, glow: 90 }, 'song') && canCast({ ...g, glow: 90 }, 'bloom')); assert.ok(!createGlen(CHAPTERS[12].setup).known.includes('song') && !createGlen(CHAPTERS[20].setup).known.includes('bloom'))
})

test('the temple blesses each season once, later twice, and the dome lights star after star', () => {
  const g = city({ mains: { shrine: 4, healtree: 4, temple: 2, beacon: 4, dome: 1 }, stars: 0 }), [one, two] = BLESSINGS.filter(b => b.season === 1); assert.equal(blessRoom(g), 1); assert.ok(!act(g, { type: 'bless', id: BLESSINGS.find(b => b.season === 3)!.id }), 'wrong season')
  assert.ok(act(g, { type: 'bless', id: one.id }) && blessed(g, one.id)); assert.ok(!act(g, { type: 'bless', id: two.id })); g.mains.temple = 4; assert.ok(act(g, { type: 'bless', id: two.id })); until(g, q => seasonOf(q) === 2, DAY * 5); assert.ok(!blessed(g, one.id)); assert.equal(blessRoom(g), 2)
  while (g.stars < 7) { g.glow = 200; const price = starPrice(g), glow = g.glow; assert.ok(act(g, { type: 'star' })); assert.equal(g.glow, glow - price) } assert.equal(g.tally.sign, 1)
  // After the constellations everybody knows, new ones are named after people of the town.
  while (g.stars < 7 * 10) { g.glow = 200; act(g, { type: 'star' }) } assert.equal(g.signs.length, 2); assert.equal(new Set(g.signs).size, 2)
})

test('skyboats trade fairly, bring rare things and carry stars; the long table is set once in a season', () => {
  const g = city({ stars: 3, plan: [{ day: 0, hour: 9.1, boat: true }] }); until(g, q => !!q.boat); const star = g.boat!.deals.findIndex(d => d.get.k === 'star'); assert.ok(star >= 0); const { give, get } = g.boat!.deals[star], had = g[give.k]; assert.ok(act(g, { type: 'deal', i: star })); assert.equal(g[give.k], had - give.n); assert.equal(g.stars, 3 + get.n); assert.ok(!act(g, { type: 'deal', i: star }), 'once only')
  const poor = city({ food: 0, wood: 0, crafts: 0, plan: [{ day: 0, hour: 9.1, boat: true }] }); until(poor, q => !!q.boat); assert.ok(poor.boat!.deals.length > 1 && poor.boat!.deals.every((d, i) => d.give.n > 0 && (poor[d.give.k] >= d.give.n || !act(poor, { type: 'deal', i })))); until(poor, q => !q.boat, DAY)
  const food = g.food, price = banquetPrice(g); assert.ok(act(g, { type: 'banquet' })); assert.equal(g.food, food - price); assert.ok(!act(g, { type: 'banquet' })); until(g, q => hourOf(q) > 19); const free = g.folk.filter(f => !f.wish), there = free.filter(f => { const court = COURTS[courtFor(g, f)]; return f.next?.gate === court.node || Math.hypot(f.x - court.x, f.z - court.z) < 7 }); assert.ok(there.length > free.length * .85, `only ${there.length} of ${free.length} spend the evening together`); let most = 0; until(g, q => { most = Math.max(most, q.folk.filter(f => f.sit && f.act === 'eat').length); return hourOf(q) > 20 }); assert.ok(most > 4, 'and at the long table'); run(g, DAY * 4); if (seasonOf(g) < 4) { while (hourOf(g) < 9 || hourOf(g) > 15) step(g); g.food = 900; assert.ok(act(g, { type: 'banquet' })) }
})

test('the coast joins the valley without a step, and every isle keeps open water around it', () => {
  for (let x = BOX.x0; x <= BOX.x1; x += .5) assert.ok(Math.abs(coastY(x, BOX.z0) - valleyY(x, BOX.z0)) < .02, `${x}, ${BOX.z0}`); for (const x of [BOX.x0, BOX.x1]) for (let z = BOX.z0; z <= BOX.z1; z += .5) assert.ok(Math.abs(coastY(x, z) - valleyY(x, z)) < .02, `${x}, ${z}`)
  let land = 0; for (let x = SHORE.x0 - 40; x <= SHORE.x1 + 40; x++) for (let z = SHORE.z0 - 20; z <= SHORE.z1; z++) {
    const y = coastY(x, z), l = inland(x, z), out = x < BOX.x0 || x > BOX.x1 || z < BOX.z0; assert.ok(Number.isFinite(y) && Number.isFinite(l), `${x}, ${z}`); if (!out) continue
    if (l > 0) land++; if (l < -1) assert.ok(y < SEA, `an island nobody knows of at ${x}, ${z}`); if (x < SHORE.x0 || x > SHORE.x1 || z < SHORE.z0) assert.ok(l < 0, `the coast ends at ${x}, ${z}`)
    for (const i of ISLES) { const off = offIsle(i, x, z); if (off > footOf(i) && off < footOf(i) + 1) assert.ok(l < .4, `${i.id} has grown together with the coast at ${x}, ${z}`) }
  }
  assert.ok(land > 1200, `${land} square metres to look at`)
  // The brook runs down from the mountain, the way up to the headland stays dry, and the altar stands on level ground.
  assert.ok(coastY(SPRING.tarn.x, SPRING.tarn.z) < SPRING.top); for (const p of [SPRING.pool, ...RUN]) assert.ok(coastY(p.x, p.z) < BROOK_Y - .3 && coastY(p.x, p.z) > BROOK_Y - 1.2, `the brook at ${p.x}, ${p.z}`)
  const bank = (x: number, z: number) => assert.ok((z > BOX.z0 ? valleyY(x, z) : coastY(x, z)) > BROOK_Y, `the brook runs over at ${x}, ${z}`); for (let a = 0; a < 6.3; a += .1) { const x = SPRING.pool.x + Math.cos(a) * 3, z = SPRING.pool.z + Math.sin(a) * 3; if (RUN.every(p => Math.hypot(p.x - x, p.z - z) > 1.6)) bank(x, z) } for (let i = 1; i < RUN.length; i++) for (const side of [-1.7, 1.7]) { const p = RUN[i], q = RUN[i - 1], dx = p.x - q.x, dz = p.z - q.z, l = Math.hypot(dx, dz); bank(p.x - dz / l * side, p.z + dx / l * side) }
  for (let i = 1; i < HEAD_PATH.length; i++) for (let t = 0; t <= 1; t += .1) { const a = HEAD_PATH[i - 1], b = HEAD_PATH[i], x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t; assert.ok((x > BOX.x0 ? valleyY(x, z) : coastY(x, z)) > SEA + 1, `wet feet at ${x}, ${z}`) }
  const altar = plotById.get('altar')!; assert.ok(Math.hypot(altar.x - HEAD.x, altar.z - HEAD.z) < 1); for (let a = 0; a < 6.3; a += .4) assert.ok(Math.abs(coastY(altar.x + Math.cos(a) * 2.6, altar.z + Math.sin(a) * 2.6) - HEAD.y) < .3); assert.ok(coastY((QUAY.x0 + QUAY.x1) / 2, QUAY.z0 + 4) > SEA + 1)
})

test('whoever is called away on the road takes the next bridge instead of walking over the sea', () => {
  const g = city(); let turned = 0; run(g, HOUR * 2)
  for (let i = 0; i < DAY * 3; i++) {
    step(g); g.events.length = 0; if (g.t % 60 === 0) help(g)
    // Every hour the whole town changes its mind, on whatever bridge or meadow people happen to be.
    if (g.t % 60 === 30) for (const f of g.folk) if (f.next && f.way.length && f.act === 'walk') { recall(g, f); turned++ }
    if (g.t % 3 === 0) for (const f of g.folk) assert.ok(f.deep > -99 || dry(f.x, f.z) || onBridge(f.x, f.z), `${f.act} in the sea at ${f.x}, ${f.z}, on the way to ${f.next?.plot || f.next?.gate}`)
  }
  assert.ok(turned > 60, `only ${turned} were called away`)
})

test('on the second day of every season its god comes by, and never in a chapter', () => {
  const g = createGlen({ ...freeSetup(6), glow: 0 }), seen: string[] = [], near: number[] = []
  for (let i = 0; i < DAY * YEAR_DAYS; i++) { step(g); for (const e of g.events) if (e.type === 'god' && !e.called) { if (e.state === 'near') near.push(g.t); if (e.state === 'here') { seen.push(`${e.god} ${seasonOf(g)} ${Math.floor(g.t / DAY - g.late) % SEASON_DAYS}`); assert.equal(e.gift, '', 'nobody leaves anything for good without being asked'); assert.equal(g.t - near.at(-1)!, HOUR, 'people have an hour to come outside'); assert.equal(g.sky.now, 'clear'); assert.ok(Math.abs(hourOf(g) - GODS[e.god].hour) < .1) } } g.events.length = 0; if (g.t % 60 === 0) help(g) }
  assert.deepEqual(seen, ['0 0 1', '1 1 1', '2 2 1', '3 3 1']); assert.ok(g.gods.met.every(n => n > 0)); assert.equal(near.length, 4)
  // The first one shows people the place on the headland, and only then does anybody think of an altar.
  assert.ok(g.log.some(e => e.key === 'life:headland')); const early = createGlen(freeSetup(6)); assert.ok(!able(early, 'altar') && able(g, 'altar') !== g.built.includes('altar'))
  const page = createGlen({ ...CHAPTERS[1].setup, day: 1, hour: 6 }); for (let i = 0; i < DAY; i++) { step(page); assert.ok(!page.events.some(e => e.type === 'god')); page.events.length = 0 } assert.ok(!able(page, 'altar') && !act(page, { type: 'pray', god: 0 }))
  // Everybody who can comes to the square to see it, and goes back to work afterwards.
  const town = city({ day: 1, hour: 18, calm: true }); until(town, q => visited(q)?.god === 1 && q.t > q.gods.visit!.from + 25); const out = town.folk.filter(f => !f.wish && f.act !== 'wish'), there = out.filter(f => { const court = COURTS[courtFor(town, f)]; return f.next?.gate === court.node || Math.hypot(f.x - court.x, f.z - court.z) < 8 }); assert.ok(there.length > out.length * .7, `${there.length} of ${out.length} came to look`)
})

/** A town with an altar and full stores, in which no god is about to come by itself. */
const shrineTown = (change: Partial<Parameters<typeof createGlen>[0]> = {}) => { const g = city({ built: [...CHAPTERS[49].setup.built!, 'altar'], boughs: { lantern: 3 }, level: 5, day: 2, ...change }); g.glow = glowCap(g); g.gods.came = Math.floor(g.t / DAY / SEASON_DAYS); return g }
/** Lays down an offering and waits until the god has gone and the fire is out. */
const callGod = (g: Glen, god: number) => { g.wood = g.food = g.crafts = 900; g.glow = 400; assert.ok(act(g, { type: 'pray', god }), `nobody hears ${GODS[god].name.en}`); const gifts: string[] = []; for (let i = 0; i < ANSWER + 60; i++) { step(g); for (const e of g.events) if (e.type === 'god' && e.state === 'here') gifts.push(e.gift); g.events.length = 0 } assert.ok(!visited(g)); g.gods.flame = 0; g.gods.came = Math.floor((g.t / DAY - g.late) / SEASON_DAYS); return gifts }

test('an offering on the altar calls any god at any time, and each leaves three gifts, one after the other', () => {
  const g = shrineTown({ divine: [0, 0, 0, 0] }), cost = offeringFor(g, 3), had = [g.wood, g.food, g.crafts, g.glow]; assert.equal(seasonOf(g), 1, 'winter answers in summer too'); assert.ok(cost.wood > cost.food && cost.glow > 0)
  g.wood = cost.wood - 1; assert.ok(!act(g, { type: 'pray', god: 3 }), 'not with half an armful'); g.wood = had[0]; assert.ok(act(g, { type: 'pray', god: 3 })); assert.deepEqual([g.wood, g.food, g.crafts, g.glow], [had[0] - cost.wood, had[1] - cost.food, had[2] - cost.crafts, had[3] - cost.glow]); assert.equal(measure(g, 'pray'), 1)
  assert.ok(!canPray(g, 0) && !act(g, { type: 'pray', god: 0 }), 'one after the other'); until(g, q => visited(q)?.god === 3, HOUR); assert.deepEqual(g.gods.gifts, [0, 0, 0, 1]); assert.ok(gifted(g, 'icelotus') && !gifted(g, 'crystal')); assert.ok(g.log.some(e => e.key.startsWith('life:godgift')))
  until(g, q => !visited(q), HOUR * 3); assert.ok(burning(g) > HOUR * 24 && !canPray(g, 0), 'the fire has to burn down first'); until(g, q => canPray(q, 0) || !!awaited(q), DAY * 2)
  // What a god gives it gives once, in its own order, and asks for a little more each time.
  const town = shrineTown({ divine: [0, 0, 0, 0] }); let light = 0; for (const [i, { gifts }] of GODS.entries()) for (const q of gifts) { const { glow } = offeringFor(town, i); assert.ok(glow > (gifts.indexOf(q) ? light : 0), q.id); light = glow; assert.ok(!gifted(town, q.id)); assert.deepEqual(callGod(town, i), [q.id]); assert.ok(gifted(town, q.id)) }
  assert.equal(giftSum(town), GIFTS.length); assert.deepEqual(callGod(town, 2), [''], 'after that it is a visit among friends'); assert.equal(giftSum(town), GIFTS.length); sound(town)
  // A small town gets small gifts, and on its own day a god does with half.
  const small = shrineTown({ stage: 2, divine: [1, 0, 0, 0] }); assert.ok(!giftOpen(small, 0) && giftOpen(small, 1)); assert.equal(giftStage(2), 3); assert.deepEqual(callGod(small, 0), ['']); assert.equal(small.gods.gifts[0], 1); small.stage = 3; assert.deepEqual(callGod(small, 0), ['peaches']); const own = shrineTown({ day: 1, hour: 9, divine: [0, 0, 0, 0] }), other = shrineTown({ divine: [0, 0, 0, 0] }); assert.ok(nearby(own, 1) && !nearby(own, 0) && !nearby(other, 1)); assert.equal(offeringFor(own, 1).glow, Math.round(offeringFor(other, 1).glow / 2)); assert.deepEqual(offeringFor(own, 0), offeringFor(other, 0))
  assert.ok(!act(city({ built: CHAPTERS[49].setup.built }), { type: 'pray', god: 1 }), 'without an altar nobody hears it'); assert.ok(!act(town, { type: 'pray', god: 4 }) && !act(town, { type: 'pray', god: -1 }))
})

test('every gift of the four gods is good for something', () => {
  const plain = shrineTown({ divine: [0, 0, 0, 0] }), rich = shrineTown({ divine: [3, 3, 3, 3] }); assert.equal(glowCap(rich) - glowCap(plain), 20); for (const kind of ['rain', 'lamp', 'song'] as const) assert.equal(reachOf(rich, kind) - reachOf(plain, kind), 1.5)
  const a = yields(plain), b = yields(rich); const alike = (x: number, y: number) => assert.ok(Math.abs(x - y) < 1e-9, `${x} is not ${y}`); alike(b.food - a.food, 2 + 2 * plain.stage); alike(b.wood - a.wood, 2 + plain.stage); assert.ok(b.crafts > a.crafts * 1.08); assert.ok(craftsmen(rich) > craftsmen(plain) * 1.1); assert.equal(prosperity(rich) - prosperity(plain), 36)
  // One gift at a time, the same hour in two towns that are otherwise alike.
  const both = (gifts: readonly number[], measureIt: (g: Glen) => number) => [[0, 0, 0, 0], gifts].map(divine => measureIt(shrineTown({ divine }))), more = (name: string, gifts: readonly number[], measureIt: (g: Glen) => number) => { const [without, withIt] = both(gifts, measureIt); assert.ok(withIt > without, `${name}: ${without} and ${withIt}`) }
  more('peaches', [2, 0, 0, 0], g => { for (const f of g.fields) { f.grow = .1; f.wet = 1 } run(g, HOUR); return g.fields[0].grow }); more('sprites', [3, 0, 0, 0], g => { const [p, q] = g.folk, was = bondOf(p, q.id); tie(g, p, q, 8); return bondOf(p, q.id) - was })
  more('starfall', [0, 1, 0, 0], g => { let n = 0; until(g, q => hourOf(q) > 21); for (let i = 0; i < DAY * 4; i++) { const had = g.flies.length; step(g); n += Math.max(0, g.flies.length - had); g.flies = g.flies.slice(-20) } return n }); more('petals', [1, 0, 0, 0], g => { until(g, q => hourOf(q) < 5); for (const f of g.folk) f.joy = 40; until(g, q => hourOf(q) > 8, DAY); return g.folk.reduce((n, f) => n + f.joy, 0) })
  more('ginkgo', [0, 0, 2, 0], g => { const n = g.tally.harvest ?? 0; for (const f of g.fields) { f.grow = 1; f.wet = 1 } until(g, q => (q.tally.harvest ?? 0) > n, DAY * 2); return g.tally.harvest - n })
})

test('each god has a song of its own, and nobody has to wait for its end', () => {
  const tunes = GODS.map((_, god) => songOf(god)); for (const { beats, long } of tunes) { assert.ok(beats.length > 40 && long > 18 && long < 45, `${beats.length} notes in ${long} s`); assert.ok(beats.every((b, i) => b.at >= 0 && b.at < long && (!i || b.at >= beats[i - 1].at))) }
  assert.equal(new Set(tunes.map(t => t.beats.length + ':' + t.long)).size, 4); assert.equal(hz(0, 440), 440); assert.equal(hz(5, 440), 880); assert.equal(hz(-5, 440), 220); assert.ok(hz(1, 440) < hz(2, 440))
})

test('whoever swims through the air bends round towers and rises over roofs and mountains', () => {
  const loop = Array.from({ length: 10 }, (_, i) => ({ x: Math.cos(i * .6283) * 20, z: Math.sin(i * .6283) * 20 })), hill = (x: number, z: number) => Math.max(0, 14 - Math.hypot(x - 20, z) * 1.6), tower = { x: -20, z: 0, r: 2, top: 30 }, house = { x: 0, z: 20, r: 2, top: 4 }, at = { set(x: number, y: number, z: number) { Object.assign(at, { x, y, z }); return at }, x: 0, y: 0, z: 0 }
  for (const high of [undefined, () => 6]) { const way = new Route(loop, [tower, house], hill, { low: 3, room: 2, over: 12, high }); assert.ok(way.long > 100 && way.long < 190); for (let m = 0; m < way.long; m += .5) { way.spot(m, at as never); assert.ok(at.y > hill(at.x, at.z) + 1.5, `into the hill at ${m}`); assert.ok(Math.hypot(at.x - tower.x, at.z - tower.z) > tower.r + .8, `into the tower at ${m}`); if (Math.hypot(at.x - house.x, at.z - house.z) < house.r) assert.ok(at.y > house.top + .5, `into the roof at ${m}`) } }
})

test('some wishes are granted from the stores or with something pretty, and some people set out and write home', () => {
  const g = city({ decos: {}, elders: 6.5 }), wish = (id: string, one?: Glen['folk'][number]) => { for (let i = 0; i < 40; i++) { const w = makeWish(g, wishById.get(id)!, one); if (w) return w; run(g, 10) } throw Error(id) }
  let w = wish('fence'); assert.ok(!act(g, { type: 'give', id: w.id }), 'the bubble is not up yet'); until(g, () => w.open, DAY); const wood = g.wood; assert.ok(act(g, { type: 'give', id: w.id })); assert.equal(g.wood, wood - 4); assert.equal(g.tally.gift, 1); assert.ok(g.log.some(e => e.key === 'wish:fence'))
  w = wish('wantseat'); until(g, () => w.open, DAY); assert.ok(w.slot); assert.ok(act(g, { type: 'deco', slot: w.slot, id: 'seat' })); assert.ok(g.log.some(e => e.key === 'wish:wantseat'))
  const elder = g.folk.find(f => f.age === 'old' && !f.wish)!, name = elder.name; w = wish('travel', elder); until(g, () => w.open, DAY); for (const kind of w.needs) { g.glow = 60; act(g, { type: 'cast', kind, x: w.x, z: w.z }) } assert.ok(!g.folk.some(f => f.id === elder.id)); assert.ok(g.gone.some(t => t.name === name)); assert.ok(g.folk.every(f => !(elder.id in f.bonds) && f.love !== elder.id))
  until(g, q => q.gone.some(t => t.letters.length > 0), DAY * 4); sound(g)
})

test('a valley saved before the isles were found is brought up to date and grows on', () => {
  const fresh = createGlen(freeSetup(21)); run(fresh, DAY * 2); const old = JSON.parse(JSON.stringify(fresh))
  for (const key of ['sites', 'crafts', 'can', 'stage', 'tiers', 'mains', 'given', 'boughs', 'rings', 'decos', 'gifts', 'bless', 'boat', 'boatDay', 'stars', 'signs', 'hopes', 'hopeDay', 'years', 'dream', 'dreamDay', 'dreamt', 'gone', 'near', 'seen', 'tower', 'coats', 'gods']) delete old[key]
  for (const f of old.folk) for (const key of ['task', 'born', 'came', 'skill', 'up', 'life', 'granted', 'title']) delete f[key]; for (const w of old.wishes) { delete w.dream; delete w.slot }
  Object.assign(old, { v: 1, site: { work: 'cottage', plot: 'h9', done: 3, need: 13 } }); const g = revive(old)!; assert.equal(g.v, 2); assert.deepEqual(Object.keys(g).sort(), [...Object.keys(fresh), 'events'].filter((k, i, all) => all.indexOf(k) === i).sort()); assert.deepEqual(Object.keys(g.folk[0]).sort(), Object.keys(fresh.folk[0]).sort()); assert.deepEqual(g.sites, [{ work: 'cottage', plot: 'h9', done: 3, need: 13, tier: 1 }]); assert.deepEqual(g.can, FEATURES); sound(g)
  const spring = JSON.parse(JSON.stringify(fresh)); delete spring.tower; delete spring.coats; assert.deepEqual(revive(spring), { ...JSON.parse(JSON.stringify(fresh)), events: [] }, 'a valley from before the tower')
  // A city that was finished before trees and houses could outgrow themselves makes up for it at once, a village has it all before it, and a chapter stays as it was.
  const before = (change: Parameters<typeof city>[0], chapter = 0) => { const town = JSON.parse(JSON.stringify(city({ lofts: {}, form: 0, omens: {}, ...change }))); town.chapter = chapter; town.can = town.can.filter((c: string) => c !== 'omen'); for (const key of ['lofts', 'form', 'omens', 'gods']) delete town[key]; return revive(town)! }
  const late = before({ tiers: { library: 3, teahouse: 3, h1: 3, h6: 2 } }); assert.ok(late.form > 0 && late.form < TOP_FORM && late.can.includes('omen')); assert.deepEqual(Object.keys(late.lofts).sort(), ['library', 'teahouse']); assert.ok(Object.entries(late.lofts).every(([id, list]) => list.length === 1 && tierOf(late, id) === 4 && fitting(id, list).length === 1)); assert.ok(late.log.some(e => e.key.startsWith('life:grew'))); sound(late); assert.deepEqual(revive(JSON.parse(JSON.stringify(late))), JSON.parse(JSON.stringify({ ...late, events: [] })), 'only once')
  const page = before({ tiers: { library: 3 } }, 20); assert.deepEqual([page.form, page.lofts, page.omens, page.can.includes('omen')], [0, {}, {}, false]); sound(page); play(page, 1, 30)
  // Whatever cannot stand there is taken off again, and the house counts one state less.
  const odd = JSON.parse(JSON.stringify(late)); odd.lofts = { library: ['books', 'roses', 'spire'], h1: ['room', 'pond', 'pond'], h2: ['stars'] }; odd.tiers = { library: 6, h1: 6, h2: 4 }; const fixed = revive(odd)!; assert.deepEqual([fixed.lofts, fixed.tiers], [{ library: ['books'], h1: ['pond'] }, { library: 4, h1: 4, h2: 3 }])
  play(g, 20, 30); assert.ok(g.built.includes('h9') && g.folk.length > 8); sound(g); assert.equal(revive({ v: 3, folk: [1] }), null); assert.equal(revive(null), null); assert.equal(revive('nonsense'), null)
})

/** A free town in which everything that can be finished is finished. */
const grownTown = () => city({ works: [...CIVIC_IDS, ...SPAN_IDS], tiers: {} })

test('the Tower of Years grows course by course, keeps a season and a memory in each, and never gets a last one', () => {
  const g = grownTown(), lay = (season: number) => { g.wood = g.food = g.crafts = 900; const n = g.tower.length; if (n) assert.ok(act(g, { type: 'raise', id: 'tower' })); else assert.ok(act(g, { type: 'build', work: 'tower' })); until(g, q => q.tower.length > n, DAY * 6); g.tower[n].s = season }
  g.told.tower = 0; lay(0); assert.equal(tierOf(g, 'tower'), 1); assert.ok(uncarved(g)); const list = carvings(g); assert.ok(list.length > 0 && list.length < 5)
  const pick = list.at(-1)!; assert.ok(!act(g, { type: 'carve', id: -5 })); assert.ok(act(g, { type: 'carve', id: pick.id })); assert.equal(g.tower[0].note.key, pick.key); assert.ok(!uncarved(g) && !act(g, { type: 'carve', id: pick.id }), 'carved is carved')
  // If nobody chooses, the town does, and work goes on all the same.
  lay(1); run(g, DAY * 2 + HOUR); assert.ok(!uncarved(g)); lay(2); assert.ok(uncarved(g)); lay(3); assert.equal(g.told.carved, 3); assert.equal(seasonsOf(g), '0123')
  assert.deepEqual(storeys(g), [{ n: 1, year: true }]); assert.equal(towerLight(g), 3); for (let i = 0; i < FLOOR; i++) lay(0); assert.deepEqual(storeys(g).map(f => f.year), [true, false]); assert.equal(towerLight(g), 4)
  assert.ok(canRaise(g, 'tower')); const price = (n: number) => { const { wood, food, crafts, hours } = priceOf('tower', n); return wood + food + crafts + hours }; assert.ok(price(5) > price(2) && price(61) - price(60) < 6 && price(200) < price(20) * 4, 'it gets dearer, but never out of reach')
  // The model: every course sits above the one before, every fourth has a gallery, and a floor with a whole year in it a garland.
  for (let i = 1; i < 400; i++) assert.ok(courseAt(i).y > courseAt(i - 1).y && courseAt(i).s <= courseAt(i - 1).s); assert.ok(courseAt(4000).y < heightOf(TOP_FORM) + 1.5 && courseAt(67).y > 18, 'it goes on growing, and never far above the great tree')
  const parts = (s: string, j: string) => layers(s).filter(l => l.j === j).length; assert.deepEqual([parts('0123', 'deck'), parts('0123', 'gala'), parts('00000123', 'gala'), parts('012', 'deck')], [1, 1, 1, 0]); sound(layers('0123012301'))
})

test('houses can be painted again and again, and a wish for a colour is granted by painting', () => {
  const g = city(), wood = g.wood, crafts = g.crafts; assert.ok(canPaint(g, 'h1') && !canPaint(g, 'tower') && !canPaint(g, 'shrine') && !canPaint(g, 'nowhere'))
  assert.ok(act(g, { type: 'paint', id: 'h1', coat: 3 })); assert.equal(g.coats.h1, 3); assert.deepEqual([g.wood, g.crafts], [wood - PAINT_PRICE.wood, crafts - PAINT_PRICE.crafts])
  for (const coat of [3, -1, 1.5, COATS.length + 1]) assert.ok(!act(g, { type: 'paint', id: 'h1', coat }), `coat ${coat}`); assert.ok(act(g, { type: 'paint', id: 'h1', coat: 0 })); assert.ok(!g.coats.h1, 'as it was built'); g.crafts = 0; assert.ok(!act(g, { type: 'paint', id: 'h1', coat: 2 }))
  const wanted = wishById.get('pinkhouse')!; g.crafts = 90; let w = makeWish(g, wanted); for (let i = 0; i < 40 && !w; i++) { run(g, 10); w = makeWish(g, wanted) } until(g, () => w!.open, DAY); const at = folkById(g, w!.who)!.home; assert.ok(act(g, { type: 'paint', id: at, coat: wanted.coat! })); assert.ok(!g.wishes.includes(w!) && g.log.some(e => e.key === 'wish:pinkhouse'))
  // Every coat looks different on every kind of building.
  for (const id of ['h1', 'market', 'bazaar', 'apiary', 'greenhouse', 'bakery']) assert.equal(new Set(COATS.map((_, i) => JSON.stringify(paintOf(id, i + 1)))).size, COATS.length, id); assert.equal(new Set(COATS.map((_, i) => roofOf('h1', i + 1).roof)).size, COATS.length)
})

test('everybody has a page of their own: a childhood, a trade, a family, and the way so far', () => {
  const g = createGlen(freeSetup(27)); for (let i = 0; i < DAY * 75; i++) { step(g); for (const e of g.events) if (e.type === 'log') assert.ok(!/^life:(word|steps|school|count|tooth|helper|taller|trade|mentor|anniversary|elder)/.test(e.entry.key), 'the small steps stay out of the chronicle'); g.events.length = 0; if (g.t % 30 === 0) help(g) }
  const has = (life: Glen['folk'][number]['life'], id: string) => life.some(m => m.key.startsWith('life:' + id)), born = g.folk.filter(f => f.came === f.born && g.t - f.born > DAY * 12); assert.ok(born.length > 5)
  for (const f of born) assert.ok(has(f.life, 'child') && has(f.life, 'steps') && (has(f.life, 'school') || has(f.life, 'count')) && has(f.life, 'tooth'), `${NAMES[f.name].en}: ${f.life.map(m => m.key)}`)
  const pupils = g.folk.filter(f => has(f.life, 'mentor')); assert.ok(pupils.length > 2); for (const f of g.folk) { assert.ok(f.life.every((m, i) => !i || m.t >= f.life[i - 1].t), 'in the right order'); assert.ok(f.life.filter(m => /^life:(trade|mentor)/.test(m.key)).length < 2) }
  for (const f of g.folk) for (const locale of ['zh', 'en'] as const) for (const line of [...bio(g, f, locale), ...f.life.map(m => tellEntry(m, locale))]) assert.ok(line.length > 1 && !/[{}]|undefined|NaN/.test(line), line)
  // Families know each other from both sides, and whoever has left still has a page.
  const child = born.find(f => f.up.some(id => folkById(g, id)))!, parent = folkById(g, child.up.find(id => folkById(g, id))!)!; assert.ok(childrenOf(g, parent.id).includes(child.id)); assert.equal(kin(g, child).find(q => q.f === parent)!.tie, 'parent'); assert.equal(kin(g, parent).find(q => q.f === child)!.tie, 'child'); assert.ok(g.folk.some(f => closest(g, f)))
  assert.ok(g.gone.length > 3); for (const t of g.gone) for (const locale of ['zh', 'en'] as const) assert.ok(!/[{}]|undefined/.test(farewell(g, t, locale)))
})

test('a town with every home built keeps its children, its elders and its size, year after year', () => {
  const g = grownTown(), share = (age: string) => g.folk.filter(f => f.age === age).length / g.folk.length; for (const id of ORDER) if (id !== 'cottage' && !g.built.includes(id) && !g.works.includes(id) && PLOTS.some(p => p.id === id) && id !== 'tower') g.built.push(id)
  for (const p of PLOTS) if (p.work === 'home' && !g.built.includes(p.id)) g.built.push(p.id); g.calm = false
  // In a town like that a wish does not come up again before many others have had their turn.
  const asked = new Map<string, number>(); let soon = 0, count = 0, ids = new Set<number>()
  for (let day = 1; day <= YEAR_DAYS * 9; day++) { for (let i = 0; i < DAY; i++) { step(g); g.events.length = 0; if (g.t % 60 === 0) help(g); if (g.t % 10) continue; for (const w of g.wishes) if (w.def && w.def !== 'travel' && !ids.has(w.id)) { if (day > YEAR_DAYS) { count++; if (g.t - (asked.get(w.def) ?? -1e9) < DAY * 5) soon++ } asked.set(w.def, g.t) } ids = new Set(g.wishes.map(w => w.id)) } if (day > YEAR_DAYS * 4 && day % 8 === 0) { assert.ok(g.folk.length > 70 && g.folk.length < 112, `day ${day}: ${g.folk.length} people`); assert.ok(share('kid') > .05 && share('kid') < .25 && share('old') < .36, `day ${day}: ${share('kid')} children, ${share('old')} elders`) } }
  assert.ok(g.folk.some(f => rankOf(f.skill) > 2)); assert.ok(g.gone.slice(0, -60).every(t => t.life.length < 9 && t.letters.length < 5)); assert.ok(JSON.stringify(g).length < 640_000); assert.ok(count > YEAR_DAYS * 8 * 6 && asked.size > 110, `${count} wishes of ${asked.size} kinds`); assert.ok(soon < count * .02, `${soon} of ${count} came back within five days`)
})

test('the chronicle of a free town seldom tells the same thing twice within four days', () => {
  const g = createGlen(freeSetup(8)), last = new Map<string, number>(), repeat: string[] = []; let lines = 0
  for (let i = 0; i < DAY * 48; i++) { step(g); for (const e of g.events) if (e.type === 'log') { const { key, t } = e.entry; lines++; if (t - (last.get(key) ?? -1e9) < DAY * 4) repeat.push(key); last.set(key, t) } g.events.length = 0; if (g.t % 30 === 0) help(g) }
  assert.ok(lines > 600, `${lines} lines`); assert.ok(repeat.length < lines * .05, `${repeat.length} of ${lines}: ${repeat.join(' ')}`)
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
  assert.equal(g.scout, null); assert.equal(g.halls.well, 2); until(g, q => q.halls.well === 3, DAY); assert.ok(g.log.some(e => e.key.startsWith('life:hallFound')))
  // Somebody who is called away on the way there is replaced.
  g.glow = 60; act(g, { type: 'cast', kind: 'lamp', x: 0, z: 21, hall: 'seeds' }); g.glow = 60; act(g, { type: 'cast', kind: 'sun', x: 0, z: 21, hall: 'seeds' }); until(g, q => !!q.scout, DAY)
  const lost = folkById(g, g.scout!.who)!; lost.next = null; lost.way = []; lost.act = 'rest'; until(g, q => q.halls.seeds === 3, DAY * 2)
})

test('no card and no page of the town book leaves out a name or a number', () => {
  const no = () => {}, bad = new Set<string>(), late = createGlen({ ...CHAPTERS[49].setup, chapter: 0, goals: [], extra: [], allow: undefined, plan: [], can: FEATURES, built: [...CHAPTERS[49].setup.built!, 'altar'], divine: [3, 2, 1, 0] }); let shown = 0
  for (let i = 0; i < DAY * 3 && !(late.guest && late.boat && late.wishes.some(w => w.open)); i++) step(late)
  for (const g of [createGlen(freeSetup(7)), createGlen(CHAPTERS[24].setup), late]) for (const locale of ['zh', 'en'] as const) {
    const desk: panels.Desk = { g, locale, face: () => '', picture: () => '', open: no, cast: no, ask: no, tryCoat: no, offer: no, answer: no, follow: no, followed: 0, visit: no, lands: ['glen', ...ISLES.map(i => i.id)], land: 'glen', go: no, see: no, read: no, book: no }
    const show = <P extends object>(part: FunctionComponent<P>, props: P) => { shown++; const html = renderToStaticMarkup(createElement(part, props)); for (const [text] of html.matchAll(/[^<>"]*(?:\{\w+\}|\[\w+\|\w+\]|\bundefined\b|\bNaN\b|Infinity)[^<>"]*/g)) bad.add(`${part.name}: ${text}`) }
    for (const card of [grand.TreeCard, grand.BoardCard, grand.TownCard, grand.LandsCard, panels.SkyCard]) show(card, { desk })
    for (const id of [...g.built, ...g.works]) if (id === 'altar') { for (const flame of [0, g.t + HOUR]) show(AltarCard, { desk: { ...desk, g: { ...g, gods: { ...g.gods, flame, asked: 2 } } } }); show(AltarCard, { desk: { ...desk, g: { ...g, gods: { ...g.gods, visit: { god: 1, from: g.t + 5, until: g.t + 90, called: true } } } } }) } else if (id === 'tower') show(grand.TowerCard, { desk }); else if (isMain(id)) show(grand.MainCard, { desk, id }); else show(grand.HouseCard, { desk, id })
    for (const o of OMENS) show(OmenCard, { desk, id: o.id }); for (const r of ROOMS) show(panels.HallCard, { desk, id: r.id }); for (const f of FIELDS) show(panels.FieldCard, { desk, id: f.id }); for (const s of SLOTS) show(grand.SlotCard, { desk, id: s.id }); for (const id of SPAN_IDS) show(grand.SpanCard, { desk, id })
    for (const w of g.wishes) if (w.open) show(panels.WishCard, { desk, w }); for (const f of g.folk) show(panels.FolkCard, { desk, f }); if (g.guest) show(panels.GuestCard, { desk, guest: g.guest }); if (g.boat) show(grand.BoatCard, { desk })
    const page = (tab: panels.Tab, who = 0) => show(Book, { desk, tab, who, onTab: no, onClose: no, onWho: no, photos: [], onSave: no, onRemove: no, finish: 'auto', onFinish: no, autoVisits: true, onAutoVisits: no, onReplay: no, onMusic: no, music: null, sound: true, onSound: no, onRestart: no })
    for (const tab of ['story', 'people', 'works', 'below', 'album', 'settings'] as const) page(tab); for (const f of g.folk) page('people', f.id)
  }
  assert.deepEqual([...bad], []); assert.ok(shown > 900, String(shown))
})

test('every line exists in both languages, fills all its gaps and never guesses who somebody is', async () => {
  const seen = new Set<Text>(), walk = (value: unknown, where: string) => {
    if (!value || typeof value !== 'object' || seen.has(value as Text)) return
    seen.add(value as Text); const { zh, en } = value as Partial<Text>
    if (typeof zh === 'string' && typeof en === 'string') {
      const gaps = (s: string) => [...new Set([...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]))].sort().join()
      assert.ok(zh.trim() && en.trim(), where); assert.equal(gaps(zh), gaps(en), `${where}: ${zh} / ${en}`); assert.ok(!/[a-z]{3}/i.test(zh.replace(/\{\w+\}/g, '')) || /3D/.test(zh), zh); assert.ok(!/[\u4e00-\u9fff，。！？；：「」]/.test(en), en)
      assert.ok(!/[他她]/.test(zh), zh); assert.ok(!/\b(he|she|him|her|his|hers)\b/i.test(en), en)
    } else for (const [key, item] of Object.entries(value)) walk(item, `${where}.${key}`)
  }
  for (const name of ['words', 'people', 'tales', 'world', 'chapters', 'places', 'wishes', 'dreams', 'hopes', 'works', 'isles', 'lofts', 'omens', 'gods']) for (const [key, value] of Object.entries(await import(new URL(name + '.ts', home).href))) walk(value instanceof Map ? [...value.values()] : value, `${name}.${key}`)
  assert.ok(seen.size > 500)
  // One day, two days: the word after a number suits it.
  assert.deepEqual([1, 2].map(n => fill(UI.larder, 'en', { n })), ['Food for 1 day', 'Food for 2 days']); const young = createGlen(freeSetup(5))
  for (const line of [...Object.values(UI).map(text => fill(text, 'en', { n: 1, d: 1, homes: 1 })), ...HOPES.map(h => fill(h.text, 'en', { n: h.n(young) }))]) assert.ok(!/\b1 (more |new )?(?!is\b)[a-z]+s\b|[[\]|]/.test(line), line)
  // Every wish has a second version, and only shared ones speak of somebody else.
  for (const w of WISHES) for (const text of [w.ask, w.done, ...AGAIN[w.id] ?? []]) assert.ok(w.pair || !text.zh.includes('{b}'), w.id); assert.deepEqual(WISHES.map(w => w.id).filter(id => !AGAIN[id]), ['travel']); assert.equal(Object.keys(AGAIN).length, WISHES.length - 1)
  for (const list of [SOLO, PAIRS]) assert.equal(new Set(list.map(h => h.id)).size, list.length); for (let port = 0; port < PORTS.length; port++) assert.ok(LETTERS.some(l => l.port === port))
  const g = createGlen(freeSetup(5)); for (let i = 0; i < DAY * 40; i++) { step(g); for (const e of g.events) if (e.type === 'log') for (const locale of ['zh', 'en'] as const) { const line = tellEntry(e.entry, locale); assert.ok(line.length > 1 && !/[{}]|undefined|\bThe [Tt]he\b/.test(line), line) } g.events.length = 0; if (g.t % 40 === 0) help(g) }
  const late = city(); for (let i = 0; i < DAY * 12; i++) { step(late); for (const e of late.events) if (e.type === 'log') for (const locale of ['zh', 'en'] as const) { const line = tellEntry(e.entry, locale); assert.ok(line.length > 1 && !/[{}]|undefined|\bThe [Tt]he\b/.test(line), line) } late.events.length = 0; if (late.t % 30 === 0) help(late) }
})

test('people come in all looks, and every house, hat and tool has its model', () => {
  const shapes = { ...sculpts, ...isles } as unknown as Shapes, kit = new Kit(shapes), code = readdirSync(new URL('view/', home)).map(name => readFileSync(new URL('view/' + name, home), 'utf8')).join('\n')
  for (const p of PLOTS) assert.ok(kit.has(modelOf(p.id), 'root') && kit.has(modelOf(p.id), 'roof') || p.work === 'greenhouse' || p.work === 'market' || p.work === 'tower' && ['foot', 'spring', 'summer', 'autumn', 'winter', 'deck', 'gala', 'cap'].every(j => kit.has('tower', j)), p.id)
  for (const [, name] of code.matchAll(/\bm: '([a-z0-9-]*[a-z0-9])'/g)) assert.ok(kit.has(name), name)
  for (const d of DECOS) assert.ok(kit.has(d.id === 'balloon' ? 'patchwork' : d.id), d.id); for (const b of BOUGHS) assert.ok(kit.has('bough-' + b.id), b.id)
  assert.deepEqual(Object.keys(sculpts).filter(name => name in isles), [], 'every model is loaded once')
  const looks = Array.from({ length: 90 }, (_, i) => looksOf(i * 7919, (['kid', 'grown', 'old'] as const)[i % 3])); assert.ok(new Set(looks.map(l => l.hair + l.hat + l.wear)).size > 20)
  for (const [i, look] of looks.entries()) { const limbs = personLimbs(kit, look, hatFor(look, i % 4 ? '' : 'bakery', i % 5 === 0), i % 5 === 0); assert.equal(limbs.length, 6); assert.ok(limbs.every(l => l.g.attributes.position.count > 8)) }
  const g = createGlen(freeSetup(1)); assert.deepEqual(lookOf(g.folk[0]), lookOf(g.folk[0]))
})

test('what stands far away is drawn with fewer faces and keeps its shape', () => {
  const kit = new Kit({ ...sculpts, ...isles } as unknown as Shapes), sum = [0, 0, 0]
  for (const m of ['cottage-a', 'library', 'teahouse', 'bakery', 'main-pagoda', 'loft-stars', 'yard-pond', 'omen-cat', 'omen-turtle', 'tree-door', 'sheep']) {
    const g = kit.build([{ m }], { split: 2, key: 'test:' + m }), P = g.attributes.position, reach = (step: number) => { const [at, count] = facesOf(g, step), low = [9e9, 9e9, 9e9], high = [-9e9, -9e9, -9e9]; for (let i = at; i < at + count; i++) for (let k = 0; k < 3; k++) { const v = P.array[g.index!.getX(i) * 3 + k]; low[k] = Math.min(low[k], v); high[k] = Math.max(high[k], v) } return [...low, ...high] }
    const full = reach(0), counts = [0, 1, 2].map(step => facesOf(g, step)[1]); assert.ok(counts[0] >= counts[1] && counts[1] >= counts[2] && counts[2] > 0 && counts.every(n => n % 3 === 0), `${m}: ${counts}`); assert.deepEqual([g.drawRange.start, g.drawRange.count], [0, counts[0]], 'all of it is drawn until somebody asks for less')
    for (const step of [1, 2]) for (const [i, v] of reach(step).entries()) assert.ok(Math.abs(v - full[i]) < (step > 1 ? .4 : .1), `${m} changes its outline by ${Math.abs(v - full[i])}`); for (const [i, n] of counts.entries()) sum[i] += n
  }
  assert.ok(sum[1] < sum[0] * .75 && sum[2] < sum[0] * .5, `${sum}`)
  // The page may forget its own copy once the graphics card has one, but not where the thing is.
  const g = letGo(kit.build([{ m: 'bakery' }], { split: 2, key: 'gone' }).clone()), n = g.attributes.position.count; for (const a of [...Object.values(g.attributes), g.index!]) (a as unknown as { onUploadCallback: () => void }).onUploadCallback(); assert.equal(g.attributes.position.array.length, 0); assert.equal(g.attributes.position.count, n); assert.ok(g.boundingSphere!.radius > 1)
})

test('stars, valleys and pictures survive a visit, and the album makes room instead of failing', () => {
  assert.deepEqual(readKept(), { levels: {}, speed: 1, autoVisits: true, autoWatch: true, finish: 'auto', settled: '', seen: [] })
  localStorage.setItem('pixel-repair-lab:firefly-glen', '{"speed":2,"seen":["tree"]}')
  assert.equal(readKept().autoVisits, true); assert.equal(readKept().autoWatch, true)
  keep({ autoVisits: false, autoWatch: false }); assert.equal(readKept().autoVisits, false); assert.equal(readKept().autoWatch, false); assert.deepEqual(readKept().seen, ['tree'])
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
