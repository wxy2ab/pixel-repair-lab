// The achievements of Star Claw Legion: what a battle is worth to them, and what may be worn.
import assert from 'node:assert/strict'
import test from 'node:test'
import type { Report, SideReport } from '../games/star-claw/chronicle'
import { askOf, DEEDS, GROUPS, MEDALS, medalOf, metalOf, numberOf, type World } from '../games/star-claw/honours/deeds'
import { EMBLEM_IDS } from '../games/star-claw/honours/emblems'
import { blankLedger, honour, judge, mend, readLedger, refresh, settle, writeLedger } from '../games/star-claw/honours/judge'
import { due, earned, ITEMS, meritOf, RANKS, rankOf, rewardOf, SLOTS, TOP_MERIT, waiting } from '../games/star-claw/honours/wardrobe'
import { claims, honourName } from '../games/star-claw/laurels'
import { lookOf, wear, worn } from '../games/star-claw/regalia'
import { begin, forget, makeRun } from '../games/star-claw/expedition/run'
import { UNITS } from '../src/web/minigames/star-claw/content'
import { getLevel, LEVEL_COUNT } from '../src/web/minigames/star-claw/levels'
import { NO_TIME } from '../src/web/minigames/star-claw/save'

const cell = new Map<string, string>()
Object.assign(globalThis, { localStorage: { getItem: (k: string) => cell.get(k) ?? null, setItem: (k: string, v: string) => { cell.set(k, v) }, removeItem: (k: string) => { cell.delete(k) } } })
const side = (change: Partial<SideReport> = {}): SideReport => ({ race: 'human', core: 1, coreLevel: 4, made: 5000, lost: 3000, peak: 1200, razed: 8, ruined: 0, earned: 9000, spent: 8000, tactics: 6, taken: 6, lostSites: 1, built: 14, upgrades: 20, learned: 4, held: 600, mostPlaces: 5, units: [], towers: [], ...change })
let n = 0
const report = (change: Partial<Report> = {}, own: Partial<SideReport> = {}, foe: Partial<SideReport> = {}): Report => ({ id: 'r' + n++, at: 1000 + n, order: { kind: 'free', seed: 1, rules: { race: 'human', foe: 'swarm', map: 'rift', layout: 0, band: 'captain', doctrine: 'any', sky: 'none', purse: 'plain', places: true, storm: true } }, won: true, cause: 'core', time: 300, chest: false, handed: 0, brink: .4, raised: ['0:barracks', '0:gatling'], sides: [side(own), side({ race: 'swarm', core: 0, made: 4000, earned: 5000, ...foe })], rows: [], moments: [], honours: [], ...change })
const world = (ledger = blankLedger(), change: Partial<World> = {}): World => ({ ledger, levels: {}, book: {}, codex: 0, ...change })
const after = (...reports: Report[]) => settle(world(reports.reduce(judge, blankLedger())), 5).fresh

test('the list is whole: names, conditions, goals that rise, and a home for every reward', () => {
  assert.ok(DEEDS.length >= 70 && DEEDS.length <= 95, String(DEEDS.length)); assert.equal(new Set(DEEDS.map(o => o.id)).size, DEEDS.length)
  for (const { id } of GROUPS) assert.ok(DEEDS.some(o => o.group === id), id)
  for (const deed of DEEDS) {
    assert.ok(deed.goals.every((goal, k) => goal > (deed.goals[k - 1] ?? 0)), deed.id); assert.equal(!!deed.hint, deed.group === 'secret')
    for (let tier = 1; tier <= deed.goals.length; tier++) { const ask = askOf(deed, tier); assert.ok(ask.zh && ask.en && !/#|undefined|—|\b1 [a-z]+s\b/.test(ask.zh + ask.en), deed.id + ': ' + ask.zh); assert.ok(numberOf(deed, deed.goals[tier - 1]).zh) }
  }
  assert.equal(new Set(ITEMS.map(o => o.from)).size, ITEMS.length); assert.equal(new Set(ITEMS.map(o => o.id)).size, ITEMS.length)
  for (const { id, from } of ITEMS) assert.ok(from.startsWith('rank:') ? +from.slice(5) < RANKS.length : medalOf(from), id + ' from ' + from)
  for (const slot of SLOTS) assert.ok(ITEMS.some(o => o.slot === slot)); for (const id of EMBLEM_IDS) assert.ok(ITEMS.some(o => o.id === 'emblem/' + id))
  // The highest rank wants most of what there is, never all of it.
  assert.ok(RANKS.at(-1)!.merit < TOP_MERIT * .9 && RANKS.at(-1)!.merit > TOP_MERIT * .6, `${RANKS.at(-1)!.merit} of ${TOP_MERIT}, ${MEDALS} medals`)
})
test('paint is never mistaken for the enemy or for nobody, not even by colour-blind eyes', () => {
  const linear = (hex: string) => [1, 3, 5].map(k => { const v = parseInt(hex.slice(k, k + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 })
  const lab = ([r, g, b]: number[]) => { const f = (v: number) => v > .008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116, x = f((.4124 * r + .3576 * g + .1805 * b) / .9505), y = f(.2126 * r + .7152 * g + .0722 * b), z = f((.0193 * r + .1192 * g + .9505 * b) / 1.089); return [116 * y - 16, 500 * (x - y), 200 * (y - z)] }
  // Viénot's reductions for eyes without red or without green cones.
  const eyes: ((c: number[]) => number[])[] = [c => c, ([r, g, b]) => [.1124 * r + .8876 * g, .1124 * r + .8876 * g, .004 * r - .004 * g + b], ([r, g, b]) => [.2928 * r + .7072 * g, .2928 * r + .7072 * g, -.0223 * r + .0223 * g + b]]
  for (const { id, paint } of ITEMS) if (paint) for (const other of ['#ff4632', '#d9604c', '#e8a53a']) for (const [k, eye] of eyes.entries()) { const [a, b] = [lab(eye(linear(paint))), lab(eye(linear(other)))], far = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); assert.ok(far > 38, `${id} and ${other}, eye ${k}: ${far.toFixed(0)}`) }
})
test('a victory counts once, and what it counts for depends on who gave the orders and on the opponent', () => {
  const first = report(), once = judge(blankLedger(), first)
  assert.equal(once.sum.wins, 1); assert.deepEqual(judge(once, first), once)
  // The same battle, taken up again out of a save: lost at first and won then, it was fought once and won once.
  const lost = report({ battle: 'b', won: false }), won = report({ battle: 'b' }), both = [lost, won, report({ battle: 'b' })].reduce(judge, blankLedger())
  assert.deepEqual([both.sum.battles, both.sum.wins, both.sum.made, both.led.human], [1, 1, 5000, 1])
  const own = after(report({ time: 200 })); for (const id of ['wins:1', 'ground:1', 'called:1', 'step:1', 'band:1', 'blitz:1']) assert.ok(own.includes(id), id)
  const handed = after(report({ time: 200, handed: 199 })); for (const id of ['step:1', 'band:1', 'blitz:1', 'master-human:1']) assert.ok(!handed.includes(id), id); assert.ok(handed.includes('wins:1') && handed.includes('asleep:1'))
  const easy = report({ time: 200 }); if (easy.order.kind === 'free') easy.order.rules.band = 'cadet'
  assert.ok(!after(easy).some(id => /^(blitz|step|band)/.test(id)))
  assert.ok(!after(report({ won: false, time: 200 })).some(id => /^(wins|blitz)/.test(id)))
})
test('gold from the hidden chest counts for the chest and for nothing else', () => {
  assert.deepEqual(after(report({ chest: true })), ['chest:1']); assert.deepEqual(after(report({ chest: true, won: false })), ['chest:1'])
})
test('putting up camp after camp earns nothing that upgrading does not', () => {
  const camps = after(report({ time: 400 }, { built: 90, upgrades: 0, coreLevel: 1, learned: 0 })), care = after(report({ time: 400 }, { built: 9, upgrades: 40, learned: 9 }))
  assert.ok(!camps.some(id => medalOf(id)!.deed.group === 'base'), camps.join()); for (const id of ['refined:1', 'lean:1', 'science:1']) assert.ok(care.includes(id), id)
})
test('turning a battle around is read from its history', () => {
  const row = (t: number, a: number, b: number, front: number, pa: number, pb: number) => [t, a, b, a, b, 1, 1, 0, 0, 9, 9, pa, pb, front], calm = [0, 3, 6, 9, 12].flatMap(t => row(t, 10, 10, .5, 0, 0))
  const got = after(report({ brink: .08, rows: [...calm, ...row(90, 60, 400, .1, 0, 5), ...row(300, 900, 0, .9, 5, 0)], moments: [{ t: 100, k: 'resort', side: 0, id: 'x', n: 0 }, { t: 120, k: 'resort', side: 1, id: 'y', n: 0 }] }, { core: .15, ruined: 12 }))
  for (const id of ['brink:1', 'brink:2', 'ember:1', 'resort:1', 'gate:1', 'double:1', 'landless:1', 'rubble:1', 'duet:1', 'clean:1']) assert.ok(got.includes(id), id)
  assert.ok(!got.includes('brink:3')); assert.ok(!after(report({ rows: calm })).some(id => medalOf(id)!.deed.group === 'brink'))
})
test('a place that was lost and taken back counts, one taken twice in a row does not', () => {
  const m = (k: 'capture' | 'lost', n: number, side = 0) => ({ t: 1, k, side, id: 'ore', n }), three = [2, 5, 7]
  assert.ok(after(report({ moments: three.flatMap(n => [m('capture', n), m('capture', n, 1), m('lost', n), m('capture', n)]) })).includes('retake:1'))
  assert.ok(!after(report({ moments: three.flatMap(n => [m('capture', n), m('capture', n)]) })).includes('retake:1'))
  // Losing one and taking another of the same kind is not taking it back.
  assert.ok(!after(report({ moments: three.flatMap(n => [m('capture', n), m('lost', n), m('capture', n + 20)]) })).includes('retake:1'))
})
test('stars from the mini game count as soon as the page is opened', () => {
  cell.clear(); const levels = Object.fromEntries(Array.from({ length: LEVEL_COUNT }, (_, k) => [k + 1, { stars: 3, seconds: 100 }]))
  cell.set('pixel-repair-lab:star-claw', JSON.stringify({ levels }))
  const before = claims(); assert.ok(before > 10); assert.equal(cell.size, 1)
  const { fresh } = refresh(); for (const id of ['lessons:1', 'tale-meteor:2', 'tales:2', 'summit:2', 'stars:3', 'perfect:3', 'allround:3', 'steep:2', 'wins:3']) assert.ok(fresh.includes(id), id)
  assert.equal(refresh().fresh.length, 0); assert.equal(claims(), waiting(world(readLedger())).length); assert.equal(claims(), before)
  assert.equal(getLevel(LEVEL_COUNT).grade, 'expert')
})
test('a level won with the chest open earns no medal, and a voyage under way has set out', () => {
  cell.clear(); cell.set('pixel-repair-lab:star-claw', JSON.stringify({ levels: Object.fromEntries(Array.from({ length: 5 }, (_, k) => [k + 1, { stars: 1, seconds: NO_TIME }])) }))
  assert.deepEqual(refresh().fresh, [])
  begin('human', 0, 4); assert.deepEqual(refresh().fresh, ['runs:1']); forget()
})
test('a formation is none of the ways of fighting that are collected, and hired hands are four', () => {
  const run = makeRun('human', 2, 8, 8), order = { kind: 'expedition', run: run.id, node: '1-0', title: { zh: '', en: '' }, config: { map: 'rift', layout: 1, sides: [{ race: 'human', gold: 1, eco: 1 }, { race: 'dark', gold: 1, eco: 1 }] }, wit: 1, seed: 1 } as const
  const styles = (doctrine: string) => judge(blankLedger(), report({ order: { ...order, config: { ...order.config, sides: [...order.config.sides] }, doctrine } })).seen.styles
  assert.deepEqual(styles('column'), []); assert.deepEqual(styles('steel'), ['steel'])
  const hired = DEEDS.find(o => o.id === 'hired')!; assert.equal(hired.goals.at(-1), UNITS.filter(u => u.race === 'neutral' && !['sentry', 'warder'].includes(u.id)).length)
})
test('rewards have to be fetched before they can be worn, and only fetched ones go to battle', () => {
  cell.clear(); wear('title', 'title/recruit'); assert.equal(honourName('zh'), undefined); assert.deepEqual(lookOf(worn()), lookOf({}))
  writeLedger({ ...blankLedger(), won: { 'lessons:1': 5, 'tale-human:2': 6 }, got: ['title/recruit', 'paint/glacier'] })
  wear('title', 'title/recruit'); wear('paint', 'paint/glacier'); wear('flag', 'flag/banner')
  assert.equal(honourName('zh'), '星爪新兵'); assert.equal(lookOf(worn()).paint, '#6db3cf'); assert.equal(lookOf(worn()).flag, undefined); assert.equal(claims(), 0)
})
test('the witness adds what is new to the report', () => {
  cell.clear(); const one = report(); honour(one, null as never); assert.ok(one.honours.includes('wins:1') && one.honours.length > 3); assert.ok(claims() > 0)
  const two = report(); honour(two, null as never); assert.ok(!two.honours.includes('wins:1'))
})
test('expedition and codex count, damaged or missing books do not hurt', () => {
  const full = due(world(blankLedger(), { book: { runs: 10, wins: 3, races: { human: 2, dark: 1 }, hardest: 3 }, codex: 70 })); for (const id of ['runs:2', 'voyages:2', 'flags:1', 'depths:2', 'codex:2']) assert.ok(full.includes(id), id)
  assert.deepEqual(mend({ sum: 'x', seen: { raised: [1, 'lab', 'lab'] }, won: { a: 'b' }, got: null } as never), { ...blankLedger(), seen: { ...blankLedger().seen, raised: ['lab'] } }); assert.deepEqual(due(world()), [])
})
test('ranks follow merit', () => {
  const ledger = { ...blankLedger(), won: Object.fromEntries(DEEDS.flatMap(deed => deed.goals.map((_, k) => [`${deed.id}:${k + 1}`, 1]))) }
  assert.equal(meritOf(world(ledger)), TOP_MERIT); assert.equal(rankOf(TOP_MERIT), RANKS.length - 1); assert.equal(waiting(world(ledger)).length, ITEMS.length); assert.ok(!earned(world(), rewardOf('rank:1')!)); assert.equal(metalOf(medalOf('wins:3')!.deed, 3), 3)
})
