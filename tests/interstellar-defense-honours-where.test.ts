// The way to every achievement: it is open, and the battle at its end really has what the achievement takes. The battles are asked themselves,
// not the tables from which the ways are taken.
import assert from 'node:assert/strict'
import test from 'node:test'
import { tacticById, unitById, unitIndex } from '../src/web/minigames/interstellar-defense/content'
import { beats } from '../src/web/minigames/interstellar-defense/counters'
import { Battle } from '../src/web/minigames/interstellar-defense/engine'
import { blankLaurels, BY_STARS, COLLECTED, isEarned, WORDS, type Collection, type Laurels } from '../src/web/minigames/interstellar-defense/honours/laurels'
import { honourById, HONOURS, isRace } from '../src/web/minigames/interstellar-defense/honours/list'
import { PLACES, whereTo, type Where } from '../src/web/minigames/interstellar-defense/honours/where'
import { getLevel, LEVEL_COUNT } from '../src/web/minigames/interstellar-defense/levels'
import { planOfEndless, planOfFree, standard } from '../src/web/minigames/interstellar-defense/plan'
import { SITES } from '../src/web/minigames/interstellar-defense/sites'
import { open, storyOf, taskOf, TASKS, type Won } from '../src/web/minigames/interstellar-defense/tasks'
import type { Feature, Klass, SiteKind, UnitDef } from '../src/web/minigames/interstellar-defense/types'

const range = (from: number, till: number) => Array.from({ length: till - from + 1 }, (_, k) => from + k)
const all: Won = Object.fromEntries(TASKS.map(n => [n, { stars: 3 }]))
/** Everything has been earned that does not rest on stars, except for this one, or except for some words of it. */
const but = (id: string, missing?: readonly string[]): Laurels => ({ ...blankLaurels(), entries: { done: { at: 1, from: { purpose: 'task', race: 'human' }, proofs: Object.fromEntries(HONOURS.filter(o => o.id !== id && !BY_STARS[o.id] && !COLLECTED[o.id]).map(o => [o.id, { t: 1 }])),
  words: Object.fromEntries(Object.entries(COLLECTED).map(([o, shelf]) => [shelf, WORDS[shelf].map(word => word.id).filter(word => o !== id || missing && !missing.includes(word))])) as Laurels['entries'][string]['words'] } } })
const taskIn = (way: Where | null) => { assert.equal(way?.at, 'task'); return (way as { task: number }).task }

// ---- what a battle has
const battles = new Map<number, Battle>()
const battleOf = (n: number) => { let battle = battles.get(n); if (!battle) battles.set(n, battle = new Battle(taskOf(n).config, 7)); return battle }
/** Soldiers a side can send out, or already does. */
const fielded = (n: number, side: 0 | 1, started = false): UnitDef[] => {
  const battle = battleOf(n), standing = battle.structs.filter(s => s.side === side && s.def?.crews).map(s => s.def!.crews![s.crew]), camps = battle.sides[side].race.builds.filter(def => !battle.lacks(def.role)).flatMap(def => battle.lacks('crews') ? (def.crews ?? []).slice(0, 1) : def.crews ?? [])
  return [...standing, ...started ? [] : camps].flatMap(crew => crew.troops.map(o => unitById.get(o.unit)!))
}
const has = (n: number, ...features: Feature[]) => features.every(o => !battleOf(n).lacks(o)), sends = (n: number, unit: string) => fielded(n, 0).some(o => o.id === unit), meets = (n: number, test: (unit: UnitDef) => boolean) => fielded(n, 1, true).some(test)
const kinds = (n: number) => new Set<SiteKind>(battleOf(n).contest.sites.map(o => o.def.id)), holds = (n: number) => !!battleOf(n).config.hold, is = (...list: Klass[]) => (unit: UnitDef) => list.includes(unit.klass)
const radar = (n: number) => has(n, 'radar', 'crews'), trained = (n: number) => has(n, 'drill')
/** What each of them takes, in the words of the battle. */
const ASKS: Record<string, (n: number) => boolean> = {
  A21: radar, A22: radar, A23: radar, A24: n => radar(n) && fielded(n, 0).length > 12, A25: radar, A26: radar, A27: n => radar(n) && meets(n, o => o.id === 'shade'), A28: radar, A29: radar, A30: radar, A31: radar, A32: n => new Set(fielded(n, 0)).size >= 3, A33: n => radar(n) && meets(n, is('air')), A34: radar,
  A36: holds, A37: holds, A38: holds, A40: n => kinds(n).size > 0, A41: n => battleOf(n).contest.sites.length >= 3, A42: n => kinds(n).size > 0, A43: n => kinds(n).size > 0, A44: n => kinds(n).size > 0, A45: n => (['mercs', 'wrecks', 'drones'] as const).some(o => kinds(n).has(o)), A46: n => kinds(n).has('nano'), A47: n => kinds(n).has('gate'), A48: n => kinds(n).size >= 2, A49: n => n === 65,
  A51: n => sends(n, 'aegis'), A52: n => sends(n, 'medic'), A53: n => sends(n, 'cannon'), A54: n => has(n, 'dome') || has(n, 'bastion'), A55: n => sends(n, 'rocketeer') && meets(n, o => o.id === 'sunship'),
  A56: () => true, A57: n => sends(n, 'digger'), A58: n => sends(n, 'popper'), A59: n => sends(n, 'brood'), A60: n => sends(n, 'wasp') && meets(n, o => o.id === 'cannon'),
  A61: n => sends(n, 'mirror') && meets(n, is('shooter')), A62: n => sends(n, 'monk'), A63: () => true, A64: n => sends(n, 'sunship'), A65: n => sends(n, 'kindler'), A66: n => sends(n, 'hacker'), A67: n => sends(n, 'hacker'), A68: n => sends(n, 'stasis') && meets(n, is('giant')), A69: n => sends(n, 'shade'), A70: () => true,
  A71: n => sends(n, 'roller') && trained(n), A72: n => sends(n, 'raiser') && meets(n, is('armour', 'giant')), A73: n => sends(n, 'ember') && meets(n, is('shield')), A74: () => true, A75: n => sends(n, 'splitter'),
  A76: () => true, A77: n => gap(n) < 20, A78: () => true, A79: n => meets(n, is('shield')), A80: n => meets(n, is('diver')), A81: trained, A82: trained, A83: trained, A84: trained, A85: n => battleOf(n).config.sides[0].eco >= 1, A86: () => true, A88: n => n > 5, A89: n => !holds(n) && getLevel(n).grade !== 'easy', A90: n => radar(n) && kinds(n).size > 0,
}
/** Metres from the middle of the road to where somebody falls, at its narrowest. */
const gap = (n: number) => { const { field } = battleOf(n); let least = 99; for (let k = 3; k < 10; k++) { const [x, y] = field.at(k / 12, 0); for (let a = 0; a < 16; a++) for (let r = 4; r < least; r++) if (field.shore(x + Math.cos(a / 8 * Math.PI) * r, y + Math.sin(a / 8 * Math.PI) * r) > .15) { least = r; break } } return least }
/** And what brings each word of a collection. */
const BRINGS: Partial<Record<Collection, (n: number, word: string) => boolean>> = {
  answers: (n, race) => taskOf(n).race === race && radar(n), gates: (n, race) => taskOf(n).race === race && holds(n), places: (n, kind) => kinds(n).has(kind as SiteKind), skies: (n, sky) => battleOf(n).config.sky === sky, units: sends,
  tactics: (n, tactic) => battleOf(n).sides[0].tactics.some(o => o.def.id === tactic) && has(n, tacticById.get(tactic)!.effect),
  classes: (n, id) => fielded(n, 0).some(unit => unit.klass === id && meets(n, foe => beats(unitIndex.get(unit.id)!, unitIndex.get(foe.id)!))),
}

test('every achievement leads somewhere that is open and has what it takes, for whoever has just begun and for whoever has done everything else', () => {
  for (const { id, series } of HONOURS) if (!BY_STARS[id]) for (const [who, laurels, won] of [['a new player', blankLaurels(), {}], ['an old hand', but(id), all]] as const) {
    const way = whereTo(laurels, won, id), say = `${id}, ${who}: ${JSON.stringify(way)}`
    assert.ok(way, say)
    if (way.at === 'free') { assert.ok(standard({ race: 'human', foe: 'swarm', map: 'crater', band: 'cadet', layout: 1, sky: 'belt', doctrine: 'air', ...way.rules }), say); assert.ok(['A91', 'A92', 'A96'].includes(id), say); continue }
    if (way.at === 'endless') { assert.ok(['A97', 'A98', 'A99', 'A100'].includes(id), say); continue }
    assert.ok(TASKS.includes(way.task) && open(won, way.task), say)
    if (isRace(series)) assert.equal(taskOf(way.task).race, series, say)
    const shelf = COLLECTED[id]
    assert.ok(shelf ? WORDS[shelf].some(word => BRINGS[shelf]!(way.task, word.id)) : ASKS[id](way.task), say)
  }
})
test('of a collection the way leads to what is still missing', () => {
  for (const [id, shelf] of Object.entries(COLLECTED)) for (const { id: word } of WORDS[shelf]) for (const won of [{}, all]) {
    const way = whereTo(but(id, [word]), won, id), say = `${id} ${word}: ${JSON.stringify(way)}`
    if (shelf === 'maps') { assert.equal((way as { rules: { map: string } }).rules.map, word, say); assert.ok(planOfFree({ race: 'human', foe: 'swarm', band: 'cadet', ...(way as { rules: object }).rules } as never, 1).config.map === word) } else if (shelf === 'peoples') assert.equal((way as { rules: { race: string } }).rules.race, word, say)
    else if (shelf === 'bands') assert.equal((way as { rules: { band: string } }).rules.band, word, say)
    else if (shelf === 'watches') { assert.deepEqual(way, { at: 'endless', race: word }); assert.equal(planOfEndless({ race: word as never, map: 'crater', layout: 0, band: 'cadet' }, 1).config.sides[0].race, word) }
    else assert.ok(BRINGS[shelf]!(taskIn(way), word), say)
  }
})
test('stars lead to the first battle that still lacks some, and through every door that is still shut', () => {
  const lead = (won: Won, id: string) => taskIn(whereTo(blankLaurels(), won, id)), without = (list: readonly number[]): Won => ({ ...all, ...Object.fromEntries(list.map(n => [n, undefined])) })
  for (const [id, [what, tasks]] of Object.entries(BY_STARS)) {
    // Nobody can begin with the finale: the way there leads through the story.
    assert.equal(lead({}, id), tasks[0] < 76 ? tasks[0] : 6, id)
    // The last one is missing; where a part of the stars is enough, all of them are.
    const { of = 1 } = honourById.get(id)!, lacking = of === tasks.length * (what === 'won' ? 1 : 3) ? tasks.slice(-1) : tasks
    assert.equal(lead(without(lacking), id), lacking[0], id)
    // Something new comes before a better result, and a better result before nothing at all.
    if (what === 'stars') { const poor = { ...without(tasks), [tasks[0]]: { stars: 1 }, [tasks[1]]: { stars: 1 } }; assert.equal(lead(poor, id), tasks[2], id); if (lacking.length === 1) assert.equal(lead({ ...all, [tasks[3]]: { stars: 2 } }, id), tasks[3], id) }
  }
  const lamps: Won = Object.fromEntries(range(6, 55).map(n => [n, { stars: 1 }]))
  assert.equal(lead({ ...lamps, 40: undefined }, 'A11'), 40, 'one lamp is still dark'); assert.equal(lead(lamps, 'A11'), 76); assert.equal(lead({ ...lamps, 76: { stars: 2 }, 77: { stars: 3 } }, 'A11'), 78)
})
test('whoever has it needs no way to it, and somewhere new comes first', () => {
  const done = but('none'); assert.ok(HONOURS.every(o => isEarned(done, all, o.id) && whereTo(done, all, o.id) === null)); assert.equal(whereTo(blankLaurels(), {}, 'A999'), null)
  assert.equal(taskIn(whereTo(blankLaurels(), {}, 'A36')), 9); assert.equal(taskIn(whereTo(blankLaurels(), { 9: { stars: 1 } }, 'A36')), 13); assert.equal(taskIn(whereTo(blankLaurels(), all, 'A36')), 9)
  for (const race of ['human', 'swarm', 'radiant', 'dark', 'meteor'] as const) assert.ok(storyOf(race).includes(taskIn(whereTo(but('A39', [race]), all, 'A39'))))
})
test('the table of places says what the maps say', () => {
  const found = Object.fromEntries(SITES.map(({ id }) => [id, [] as number[]]))
  for (const n of range(1, LEVEL_COUNT)) for (const kind of kinds(n)) found[kind].push(n)
  assert.deepEqual(PLACES, found)
})
