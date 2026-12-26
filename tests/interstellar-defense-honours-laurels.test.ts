// Achievements that rest on stars or take several battles (A01 to A20, A35, A39, A50, A87, A91 to A100), and everything about settling a
// battle, joining two histories, collecting a reward and wearing it.
import assert from 'node:assert/strict'
import test, { beforeEach } from 'node:test'
import { RACES, tacticById, UNITS } from '../src/web/minigames/interstellar-defense/content'
import { beats } from '../src/web/minigames/interstellar-defense/counters'
import type { Endless } from '../src/web/minigames/interstellar-defense/endless'
import { claim, COLLECTED, credit, EARLY, has, isEarned, isVeiled, merge, piecesOf, progressOf, readyOf, regaliaOf, rewardOf, settle, soundLaurels, stateOf, summaryOf, takeOff, unlockOf, wear, WORDS, worn, blankLaurels, type Collection, type Laurels, type Summary } from '../src/web/minigames/interstellar-defense/honours/laurels'
import { HONOURS } from '../src/web/minigames/interstellar-defense/honours/list'
import { changeLaurels, honour, laurels as kept, readLaurels } from '../src/web/minigames/interstellar-defense/honours/shelf'
import { KLASSES } from '../src/web/minigames/interstellar-defense/klass'
import { ALL, planOfEndless, planOfFree, planOfWatch, type FreeRules } from '../src/web/minigames/interstellar-defense/plan'
import { readSave, recordLevel } from '../src/web/minigames/interstellar-defense/save'
import { Session } from '../src/web/minigames/interstellar-defense/session'
import { SITES } from '../src/web/minigames/interstellar-defense/sites'
import { SKIES } from '../src/web/minigames/interstellar-defense/sky'
import * as store from '../src/web/minigames/interstellar-defense/store'
import { planOf, type Won } from '../src/web/minigames/interstellar-defense/tasks'
import type { Klass } from '../src/web/minigames/interstellar-defense/types'
import { again, around, kind, pair, stage, STEP, type Stage } from './interstellar-defense-honours-stage'

const range = (from: number, till: number) => Array.from({ length: till - from + 1 }, (_, k) => from + k)
/** All of these tasks have been won, each with so many stars. */
const each = (tasks: readonly number[], stars = 1): Won => Object.fromEntries(tasks.map(n => [n, { stars }]))
/** So many stars in all, three for each task as far as they go. */
const stars = (tasks: readonly number[], n: number): Won => Object.fromEntries(tasks.flatMap((task, k) => n > k * 3 ? [[task, { stars: Math.min(3, n - k * 3) }]] : []))
const EVERY = range(1, 80), but = (tasks: readonly number[]) => EVERY.filter(n => !tasks.includes(n))
const by = (won: Won, id: string) => isEarned(blankLaurels(), won, id)
/** Achievements for winning a number of tasks: one star each is enough. */
const wins = (id: string, tasks: readonly number[]) => pair(id, () => { const { done, of } = progressOf(blankLaurels(), each(tasks), id); assert.equal(of, tasks.length); assert.equal(done, of); return by(each(tasks), id) }, {
  'one of them is missing': () => by(each(tasks.slice(1), 3), id), 'the last of them is missing': () => by(each(tasks.slice(0, -1), 3), id), 'all others have been won instead': () => by(each(but(tasks), 3), id),
})
/** Achievements for so many stars out of these tasks. */
const shines = (id: string, tasks: readonly number[], n: number) => pair(id, () => by(stars(tasks, n), id), {
  'one star is missing': () => { const { done, of } = progressOf(blankLaurels(), stars(tasks, n - 1), id); assert.deepEqual([done, of], [n - 1, n]); return by(stars(tasks, n - 1), id) },
  'the stars come from other tasks': () => by(each(but(tasks), 3), id),
})

// ---- the campaign
wins('A01', [1]); wins('A02', range(1, 5))
wins('A03', range(6, 15)); wins('A04', range(16, 25)); wins('A05', range(26, 35)); wins('A06', range(36, 45)); wins('A07', range(46, 55)); wins('A08', range(6, 55))
wins('A09', range(56, 65)); wins('A10', range(66, 75)); wins('A11', range(76, 80)); wins('A12', EVERY)
shines('A13', range(1, 55), 30); shines('A14', range(1, 55), 90); shines('A15', range(1, 55), 165)
shines('A16', [9, 13, 19, 23, 29, 33, 39, 43, 49, 53], 30); shines('A17', range(56, 65), 30); shines('A18', range(66, 75), 30); shines('A19', range(76, 80), 15); shines('A20', EVERY, 240)

// ---- what takes several battles
const battle = (id: string, words: Summary['words'], more: Partial<Summary> = {}): Summary => ({ id, counts: true, from: { purpose: 'task', race: 'human', task: 8 }, proofs: {}, words, best: {}, ...more })
const after = (...list: Summary[]) => list.reduce((old, o, k) => settle(old, o, {}, 1000 + k).laurels, blankLaurels())
/** Each of these words comes out of a battle of its own. */
const spread = (shelf: Collection, words: readonly string[]) => after(...words.map((word, k) => battle('battle-' + k, { [shelf]: [word] })))
const collects = (id: string, words: readonly string[]) => {
  const shelf = COLLECTED[id], open = (old: Laurels) => isEarned(old, {}, id), short = () => spread(shelf, words.slice(0, -1)), last = words[words.length - 1]
  pair(id, () => { const old = short(); assert.ok(!open(old)); assert.deepEqual(progressOf(old, {}, id), { done: words.length - 1, of: words.length }); const { laurels, fresh } = settle(old, battle('last', { [shelf]: [last] }), {}, 5000); assert.deepEqual(fresh, [id]); assert.equal(unlockOf(laurels, {}, id)!.at, 5000); return open(laurels) }, {
    'one of them is missing': () => open(short()),
    'the last one comes from a battle that does not count': () => open(settle(short(), battle('last', { [shelf]: [last] }, { counts: false }), {}, 5000).laurels),
    'the last one comes from another ending of a battle that has been settled': () => open(settle(short(), battle('battle-0', { [shelf]: [last] }), {}, 5000).laurels),
    'one of them comes again instead': () => open(settle(short(), battle('last', { [shelf]: [words[0]] }), {}, 5000).laurels),
    'something nobody knows comes instead': () => open(settle(short(), battle('last', { [shelf]: ['nothing'] }), {}, 5000).laurels),
  })
}
const PEOPLES = ['human', 'swarm', 'radiant', 'dark', 'meteor'] as const
collects('A35', PEOPLES); collects('A39', PEOPLES); collects('A50', ['ore', 'well', 'salvage', 'arsenal', 'gate', 'aegis', 'pulsar', 'nano', 'skygun', 'mercs', 'wrecks', 'drones'])
collects('A87', [...tacticById.keys()])
collects('A91', ['causeway', 'crater', 'glacier', 'anvil', 'canopy', 'shards']); collects('A92', PEOPLES)
collects('A93', ['belt', 'flare', 'dust', 'ion', 'cargo', 'rich', 'lean', 'nova', 'relics'])
collects('A94', UNITS.filter(unit => unit.race !== 'neutral' && !unit.minor).map(unit => unit.id))
collects('A95', ['shield', 'shooter', 'breaker', 'hunter', 'siege', 'support', 'control', 'giant', 'air', 'diver', 'sniper', 'armour', 'summoner', 'burner', 'bomber'])
collects('A96', ['cadet', 'soldier', 'captain', 'admiral', 'legend']); collects('A100', PEOPLES)

test('the collections hold exactly what the conditions name', () => {
  for (const [id, shelf] of Object.entries(COLLECTED)) assert.equal(WORDS[shelf].length, HONOURS.find(o => o.id === id)!.of, id)
  assert.equal(WORDS.units.length, 50); assert.equal(WORDS.tactics.length, 20); assert.equal(WORDS.places.length, 12); assert.equal(WORDS.skies.length, 9); assert.equal(WORDS.classes.length, 15)
  assert.ok(WORDS.units.every(({ id }) => !UNITS.find(unit => unit.id === id)!.minor)); assert.equal(SITES.length, 12); assert.equal(SKIES.length, 9)
  const pieces = piecesOf(spread('places', ['ore', 'nano']), 'A50')!
  assert.deepEqual(pieces.filter(o => o.done).map(o => o.id), ['ore', 'nano']); assert.equal(piecesOf(blankLaurels(), 'A40'), null)
})

// ---- the same out of real battles
const RULES: FreeRules = { race: 'human', foe: 'dark', map: 'causeway', layout: null, band: 'soldier', sky: 'none', doctrine: 'any' }
const free = (rules: Partial<FreeRules> = {}, id = 'free') => around(new Session(planOfFree({ ...RULES, ...rules }, 3), id))
test('a standard free battle that is won brings its map, its people and its difficulty; any other brings nothing', () => {
  const words = (s: Stage) => summaryOf(s.session).words, won = summaryOf(free().run(STEP).win().session)
  assert.ok(won.counts); assert.deepEqual([won.words.maps, won.words.peoples, won.words.bands], [['causeway'], ['human'], ['soldier']])
  assert.equal(words(free().lose()).maps, undefined, 'a lost one')
  assert.equal(summaryOf(free().run(1).session).counts, false, 'one that is not over')
  for (const rules of [{ sky: 'belt' }, { doctrine: 'air' }, { layout: 2 }, { seed: 9 }] satisfies Partial<FreeRules>[]) { const { counts, words, proofs } = summaryOf(free(rules).run(STEP).win().session); assert.equal(counts, false, JSON.stringify(rules)); assert.equal(words.maps, undefined); assert.deepEqual(proofs, {}) }
  for (const band of ['cadet', 'captain', 'admiral', 'legend']) assert.deepEqual(words(free({ band }).win()).bands, [band])
})
test('nothing counts in a battle that is watched, practised, tried out early, or won with the chest', () => {
  const counts = (s: Stage) => summaryOf(s.run(STEP).win().session).counts
  assert.ok(counts(stage()))
  assert.ok(!counts(around(new Session(planOfWatch(RULES, 3), 'watch')))); assert.ok(!counts(stage({ purpose: 'drill' }))); assert.ok(!counts(stage({ trial: true }))); assert.ok(!counts(stage({ purpose: 'lab' })))
  assert.ok(!counts(stage().give({ k: 'chest' })), 'the chest is open')
  const early = around(new Session(planOf(55, 3, ALL, true), 'trial')); early.run(1); assert.deepEqual(early.deeds.earned, {})
})
test('every sky is written down once it has shown itself and the battle is won', () => {
  for (const { id, beat } of SKIES) {
    const under = (seconds: number) => summaryOf(stage({ config: { sky: id }, id: 'sky-' + id }).run(seconds).win().session).words.skies ?? []
    if (beat) { assert.deepEqual(under(beat[0] - 1), [], `${id} has not come yet`); assert.deepEqual(under(beat[0] + 1), [id]) } else if (id !== 'nova') assert.deepEqual(under(STEP), [id])
    if (id !== 'nova') assert.equal(summaryOf(stage({ config: { sky: id } }).run((beat?.[0] ?? 0) + 1).lose().session).words.skies, undefined)
  }
  // The dying star breaks out late; until then it is an ordinary sky.
  const nova = stage({ config: { sky: 'nova', calm: undefined } }), { battle } = nova; battle.time = battle.sky.storm - 2; nova.run(1.5)
  assert.equal(summaryOf(again(nova).win().session).words.skies, undefined); assert.deepEqual(summaryOf(nova.run(1).win().session).words.skies, ['nova'])
})
test('all fifty kinds of soldiers step out of camps that the player has put up', () => {
  const met = new Set<string>()
  for (const race of RACES) {
    const s = stage({ races: [race.id, 'human'], mine: { core: 6 } }), aided = stage({ races: [race.id, 'human'], mine: { core: 6 } })
    for (const def of race.builds) for (const [crew] of (def.crews ?? []).entries()) { s.built(def.id, crew); if (!crew) aided.built(def.id, crew, 'aide') }
    s.run(16); aided.run(16)
    for (const unit of s.deeds.gathered.units ?? []) { assert.equal(UNITS.find(o => o.id === unit)!.race, race.id); met.add(unit) }
    assert.equal(aided.deeds.gathered.units, undefined, 'the aide does not command for the player')
  }
  assert.deepEqual([...met].sort(), WORDS.units.map(o => o.id).sort())
})
test('every class has somebody who defeats his natural prey, and only that is written down', () => {
  const met = new Set<string>()
  for (const race of RACES) {
    const s = stage({ races: [race.id, race.id === 'human' ? 'dark' : 'human'] })
    for (const unit of race.units) if (!unit.minor && unit.klass !== 'small') {
      const own = kind(unit.id), prey = UNITS.findIndex((foe, k) => foe.race !== 'neutral' && !foe.minor && beats(own, k)), other = UNITS.findIndex((foe, k) => foe.race !== 'neutral' && !foe.minor && !beats(own, k)), had = met.has(unit.klass)
      s.kill(s.put(UNITS[other].id, 1, 20), s.put(unit.id, 0, 0))
      if (!had) assert.ok(!s.has('classes', unit.klass), `${unit.id} is not good against ${UNITS[other].id}`)
      if (prey < 0) continue
      s.kill(s.put(UNITS[prey].id, 1, 20), s.put(unit.id, 0, 0)); assert.ok(s.has('classes', unit.klass), unit.id); met.add(unit.klass)
    }
  }
  assert.deepEqual([...met].sort(), Object.keys(KLASSES).filter(id => id !== 'small').sort() as Klass[])
})

// ---- the endless watch
/** One real night at the gate. Whoever steps out of the rift is gone at once, and nobody rests; so each wave is held as soon as its last men have come. Here and there the core falls. */
let nights: Map<number, Summary> | null = null
const night = (waves: number): Summary => {
  if (nights) return nights.get(waves)!
  nights = new Map()
  const s = around(new Session(planOfEndless({ race: 'human', map: 'causeway', layout: 0, band: 'cadet', seed: 3 }, 1), 'night')), mission = s.session.mission as Endless, { core } = s.battle.sides[0]
  for (const n of [4, 5, 9, 10, 19, 20]) {
    assert.ok(s.until(() => { if (mission.phase !== 'attack') mission.due = 0; for (const i of s.army(1)) s.crowd.remove(i); core.hp = core.max; return mission.held === n }, 3000), `${n} waves`)
    nights.set(n, summaryOf(again(s).lose().session))
  }
  return nights.get(waves)!
}
const held = (id: string, waves: number) => isEarned(settle(blankLaurels(), night(waves), {}, 1).laurels, {}, id)
pair('A97', () => { assert.ok(night(5).counts); return held('A97', 5) }, { 'it is four': () => { assert.equal(night(4).best.A97, 4); return held('A97', 4) } })
pair('A98', () => held('A98', 10), { 'it is nine': () => held('A98', 9), 'nine in one night and nine in another': () => isEarned(settle(settle(blankLaurels(), night(9), {}, 1).laurels, { ...night(9), id: 'next' }, {}, 2).laurels, {}, 'A98') })
pair('A99', () => held('A99', 20), { 'it is nineteen': () => held('A99', 19) })
test('ten waves are one of the five peoples for the last achievement, nine are not', () => {
  assert.deepEqual(night(10).words.watches, ['human']); assert.equal(night(9).words.watches, undefined); assert.deepEqual(night(20).words.watches, ['human'])
})

// ---- settling
const PROOF = { t: 90, note: { zh: '0:03，打下晶矿脉', en: '0:03, the ore vein was captured' } }
test('a battle pays once, whatever comes in under its name later', () => {
  const s = stage({ id: 'one' }); s.take(2); s.run(1).win()
  const first = settle(blankLaurels(), s.session, each([8]), 7000)
  assert.ok(first.fresh.includes('A40')); assert.equal(unlockOf(first.laurels, each([8]), 'A40')!.at, 7000)
  const second = settle(first.laurels, s.session, each([8]), 9000)
  assert.deepEqual(second.fresh, []); assert.deepEqual(second.laurels, first.laurels, 'settled again')
  const third = settle(first.laurels, again(s).session, each([8]), 9000)
  assert.deepEqual(third.laurels, first.laurels, 'loaded and settled')
  // Another way out of the same battle.
  const other = settle(first.laurels, battle('one', { places: ['nano'] }, { proofs: { A36: PROOF }, best: { A29: 9 } }), each([8]), 9000)
  assert.deepEqual(other.fresh, []); assert.deepEqual(other.laurels, first.laurels)
  // What is known already belongs to the battle that has proven it first.
  const next = settle(first.laurels, battle('two', {}, { proofs: { A40: PROOF, A46: PROOF } }), each([8]), 9500)
  assert.deepEqual(next.fresh, ['A46']); assert.deepEqual(Object.keys(next.laurels.entries.two.proofs), ['A46']); assert.equal(unlockOf(next.laurels, each([8]), 'A40')!.at, 7000)
})
test('a lost battle keeps what was earned in it, one that was left has nothing to say', () => {
  const s = stage({ id: 'lost' }); s.take(2)
  assert.deepEqual(settle(blankLaurels(), s.session, {}, 1).laurels, blankLaurels())
  assert.ok(settle(blankLaurels(), s.lose().session, {}, 1).fresh.includes('A40'))
})
test('stars are dated when the battle that brings them is settled, and older ones are early records', () => {
  const won = each(range(1, 5)), { laurels, fresh } = settle(blankLaurels(), battle('five', {}, { from: { purpose: 'task', race: 'human', task: 5 } }), won, 8000)
  assert.deepEqual(fresh, ['A02'])
  assert.deepEqual(unlockOf(laurels, won, 'A02'), { at: 8000, note: null, from: null })
  assert.equal(unlockOf(laurels, won, 'A01')!.at, null, EARLY.zh)
  const old = credit(blankLaurels(), each(EVERY, 3))
  assert.deepEqual(Object.keys(old.stars).sort(), HONOURS.slice(0, 20).map(o => o.id)); assert.ok(Object.values(old.stars).every(at => at === 0))
  assert.deepEqual(old.entries, {}, 'and nothing else is given for an old save'); assert.equal(HONOURS.filter(o => isEarned(old, each(EVERY, 3), o.id)).length, 20)
  assert.equal(credit(old, each(EVERY, 3)), old, 'only once')
  // Better stars of a battle that was loaded again still count, as they do in the list of tasks.
  const more = settle(laurels, battle('five', {}, { from: { purpose: 'task', race: 'human', task: 5 } }), stars(range(1, 55), 30), 9000)
  assert.deepEqual(more.fresh, ['A13']); assert.equal(more.laurels.stars.A13, 9000); assert.equal(more.laurels.stars.A02, 8000)
})
test('progress shows the best of a single battle, and never more than one is missing', () => {
  const old = settle(blankLaurels(), battle('nine', {}, { best: { A29: 9, A52: 5 } }), {}, 1).laurels
  assert.deepEqual(progressOf(old, {}, 'A29'), { done: 9, of: 10 })
  assert.deepEqual(progressOf(settle(old, battle('three', {}, { best: { A29: 3 } }), {}, 2).laurels, {}, 'A29'), { done: 9, of: 10 }, 'nine and three are not twelve')
  assert.deepEqual(progressOf(old, {}, 'A52'), { done: 4, of: 5 }, 'five without a proof')
  assert.deepEqual(progressOf(old, {}, 'A40'), { done: 0, of: 1 })
})
test('names that give the story away stay covered until then', () => {
  assert.ok(isVeiled(blankLaurels(), {}, 'A08')); assert.ok(!isVeiled(blankLaurels(), each(range(6, 55)), 'A08')); assert.ok(!isVeiled(blankLaurels(), {}, 'A40'))
  assert.deepEqual(HONOURS.filter(o => isVeiled(blankLaurels(), {}, o.id)).map(o => o.id), ['A03', 'A04', 'A05', 'A06', 'A07', 'A08', 'A11'])
})

// ---- two histories
const same = (a: Laurels, b: Laurels, say: string) => assert.deepEqual({ ...a, settled: [...a.settled].sort(), wear: 0 }, { ...b, settled: [...b.settled].sort(), wear: 0 }, say)
test('two histories become one without counting anything twice', () => {
  const start = after(battle('a', { places: ['ore'] }, { proofs: { A40: PROOF } }), battle('b', { maps: ['causeway'] }))
  const here = settle(settle(start, battle('c', { maps: ['crater'] }, { best: { A29: 4 } }), {}, 3000).laurels, battle('fork', { places: ['nano', 'gate'] }, { proofs: { A36: PROOF } }), {}, 4000).laurels
  const there = settle(settle(start, battle('d', { maps: ['crater', 'anvil'] }, { best: { A29: 7 } }), {}, 2000).laurels, battle('fork', { places: ['wrecks'] }, { proofs: { A89: PROOF } }), {}, 3500).laurels
  const one = merge(here, there), two = merge(there, here)
  same(one, two, 'the order does not matter'); same(merge(one, there), one, 'a second time adds nothing'); same(merge(one, here), one, 'nor does this side'); same(merge(here, here), here, 'nor oneself')
  assert.deepEqual(piecesOf(one, 'A91')!.filter(o => o.done).map(o => o.id), ['causeway', 'crater', 'anvil'])
  assert.equal(progressOf(one, {}, 'A29').done, 7, 'four and seven are not eleven')
  // The battle that has gone two ways counts for one of them only.
  assert.ok(isEarned(one, {}, 'A36') && !isEarned(one, {}, 'A89')); assert.deepEqual(piecesOf(one, 'A50')!.filter(o => o.done).map(o => o.id).sort(), ['gate', 'nano', 'ore'])
  assert.deepEqual(settle(one, battle('fork', {}, { proofs: { A89: PROOF } }), {}, 9000), { laurels: one, fresh: [] })
  // The earlier of two dates, and a reward that has been collected on either side.
  const dated = merge({ ...start, stars: { A01: 500 }, claimed: ['A40'] }, { ...start, stars: { A01: 0, A02: 900 }, claimed: ['A40', 'A01'] })
  assert.deepEqual(dated.stars, { A01: 0, A02: 900 }); assert.deepEqual(dated.claimed, ['A01', 'A40'])
})
test('damaged data loses what is damaged and nothing else', () => {
  assert.deepEqual(soundLaurels({}), blankLaurels())
  const good = wear(claim(claim(settle(after(battle('a', { places: ['ore'], maps: ['crater'] }, { proofs: { A40: PROOF, A36: PROOF }, best: { A29: 4 } })), battle('b', {}), each(range(1, 5)), 2000).laurels, {}, 'A40'), {}, 'A36'), 'halo-twelve')
  assert.deepEqual(soundLaurels(JSON.parse(JSON.stringify(good))), good)
  const bad = JSON.parse(JSON.stringify(good))
  Object.assign(bad.entries, { x: 5, y: { at: 'soon', from: { purpose: 'task', race: 'human' }, proofs: { A40: PROOF } }, z: { at: 5, from: { purpose: 'watch', race: 'human' }, proofs: { A41: PROOF } }, w: { at: 5, from: { purpose: 'task', race: 'cats' }, proofs: { A41: PROOF } } })
  Object.assign(bad.entries.a.proofs, { A99999: PROOF, A08: PROOF, A35: PROOF, A41: { t: -1 } }); bad.entries.a.words.places.push('ore', 'home', 7); bad.entries.a.words.toString = ['x']
  Object.assign(bad.stars, { A40: 5, A02: 'x' }); bad.best.A08 = 50; bad.claimed.push('A40', 'nobody', 3); Object.assign(bad.wear, { paint: 'halo-twelve', 'banner|human': 'banner-gate' })
  const sound = soundLaurels(bad)
  assert.deepEqual(sound, { ...good, stars: { A01: good.stars.A01 } }); assert.deepEqual(Object.keys(sound.entries), ['a'])
})

// ---- rewards
test('a reward has to be earned, is collected once, and is worn, changed and taken off', () => {
  const won = each(range(6, 15)); let old = after(battle('a', {}, { proofs: { A36: PROOF, A40: PROOF } }))
  assert.equal(stateOf(old, won, 'A37'), 'open'); assert.equal(claim(old, won, 'A37'), old, 'not earned yet')
  assert.deepEqual(readyOf(old, won), ['A03', 'A36', 'A40'])
  assert.equal(wear(old, 'halo-twelve'), old, 'not collected yet')
  old = claim(old, won, 'A36'); assert.equal(stateOf(old, won, 'A36'), 'claimed'); assert.equal(claim(old, won, 'A36'), old, 'collected already'); assert.deepEqual(readyOf(old, won), ['A03', 'A40'])
  assert.equal(rewardOf('A36').id, 'halo-twelve'); assert.ok(has(old, 'halo-twelve')); assert.equal(worn(old, 'halo'), null)
  old = wear(old, 'halo-twelve'); assert.equal(worn(old, 'halo')!.id, 'halo-twelve'); assert.equal(worn(old, 'halo', 'swarm')!.id, 'halo-twelve', 'everybody wears it')
  assert.deepEqual(regaliaOf(old, 'dark'), { halo: rewardOf('A36').look })
  old = wear(claim(old, won, 'A03'), 'banner-gate'); assert.equal(worn(old, 'banner', 'human')!.id, 'banner-gate'); assert.equal(worn(old, 'banner', 'swarm'), null, 'only the Ring Guard wears its banner')
  assert.deepEqual(Object.keys(regaliaOf(old, 'human')).sort(), ['banner', 'halo'])
  // Trying something on changes nothing, and does not ask whether it has been earned.
  const paint = HONOURS.map(o => rewardOf(o.id)).find(o => o.slot === 'paint' && o.race === 'human')!, before = JSON.stringify(old)
  assert.deepEqual(regaliaOf(old, 'human', paint.id).paint, paint.look); assert.equal(regaliaOf(old, 'dark', paint.id).paint, undefined); assert.equal(JSON.stringify(old), before)
  old = takeOff(old, 'halo-twelve'); assert.equal(worn(old, 'halo'), null); assert.ok(has(old, 'halo-twelve'), 'it is still there'); assert.equal(takeOff(old, 'halo-twelve'), old)
})
test('everything that can be worn can be put on, one thing in each place', () => {
  const won = each(EVERY, 3); let old: Laurels = { ...credit(blankLaurels(), won), claimed: HONOURS.map(o => o.id) }
  for (const { id } of HONOURS) { const thing = rewardOf(id); old = wear(old, thing.id); assert.equal(worn(old, thing.slot, thing.race)?.id, thing.id); if (thing.race) for (const race of PEOPLES) if (race !== thing.race) assert.notEqual(worn(old, thing.slot, race)?.id, thing.id) }
  assert.ok(Object.keys(old.wear).length >= 9)
  for (const race of PEOPLES) assert.ok(Object.keys(regaliaOf(old, race)).length >= 4, race)
})

// ---- on this device
class Drawer { readonly all = new Map<string, string>(); get length() { return this.all.size } key(k: number) { return [...this.all.keys()][k] ?? null } getItem(key: string) { return this.all.get(key) ?? null } setItem(key: string, value: string) { this.all.set(key, String(value)) } removeItem(key: string) { this.all.delete(key) } }
beforeEach(() => { Object.defineProperty(globalThis, 'localStorage', { value: new Drawer(), configurable: true }); store.useShelf(store.memoryShelf()) })
test('a battle is settled on this device, stays there, and travels with everything else', async () => {
  recordLevel(1, 3, 60)
  assert.equal(readLaurels().stars.A01, 0, 'the old save proves the first lesson')
  const s = stage({ id: 'home' }); s.take(2); s.win()
  const before = readSave().levels; recordLevel(8, 2, 90)
  assert.ok(honour(s.session, before, 5000).includes('A40')); assert.deepEqual(honour(s.session, readSave().levels, 6000), [])
  changeLaurels(old => claim(old, readSave().levels, 'A40')); assert.deepEqual(kept.read().claimed, ['A40'])
  const text = await store.exportAll(), { parcel } = await store.openParcel(text), was = kept.read()
  assert.ok(await store.importAll(parcel, 'join')); assert.deepEqual(kept.read(), was, 'one’s own parcel adds nothing')
  // Another device, on which something else has happened.
  Object.defineProperty(globalThis, 'localStorage', { value: new Drawer(), configurable: true }); store.useShelf(store.memoryShelf())
  const other = stage({ id: 'away', config: { hold: 1 } }).run(2); recordLevel(8, 3, 80); assert.ok(honour(other.session, {}, 7000).includes('A36'))
  for (let k = 0; k < 2; k++) { assert.ok(await store.importAll(parcel, 'join')); assert.deepEqual(['A01', 'A36', 'A40'].map(id => stateOf(readLaurels(), readSave().levels, id)), ['ready', 'ready', 'claimed']); assert.equal(Object.keys(readLaurels().entries).length, 2) }
  assert.ok(await store.importAll(parcel, 'replace')); assert.deepEqual(readLaurels(), was)
  assert.ok(await store.startOver()); assert.deepEqual(readLaurels(), blankLaurels())
})
