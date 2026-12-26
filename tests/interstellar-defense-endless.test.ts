// The endless watch: who comes and what a rest offers follow from the seed alone, nothing can be drawn again, and only whole waves count.
import assert from 'node:assert/strict'
import test from 'node:test'
import { begin, replay, stored, traceOf, watchOn } from '../scripts/interstellar-endless'
import { MAX_RANK, outputOf, RACES, unitById, unitIndex } from '../src/web/minigames/interstellar-defense/content'
import { LIVING } from '../src/web/minigames/interstellar-defense/crowd'
import { budgetOf, ELITE_IDS, FAMILIES, isElite, kindsOf, mainOf, OFFER_NAMES, offersOf, THEME_IDS, themeById, TUNE, waveOf, waysOf, type Endless, type Wave } from '../src/web/minigames/interstellar-defense/endless'
import { buildField, W } from '../src/web/minigames/interstellar-defense/maps'
import { ALL, hostsOf, planOfFree, POST, RULES_OF_ENDLESS, WATCHES, type EndlessRules } from '../src/web/minigames/interstellar-defense/plan'
import { advise } from '../src/web/minigames/interstellar-defense/radar'
import { Session } from '../src/web/minigames/interstellar-defense/session'
import { capture, read, restore, seal, write } from '../src/web/minigames/interstellar-defense/snapshot'
import type { Klass, RaceId, Text } from '../src/web/minigames/interstellar-defense/types'

const RULES: EndlessRules = { race: 'human', map: 'causeway', layout: 0, band: 'captain', seed: 7 }, PEOPLES = RACES.map(race => race.id), MAPS = ['causeway', 'crater', 'canopy'], HIDDEN = ['shade', 'digger']
const run = (session: Session, seconds: number) => { for (const until = session.battle.time + seconds; session.battle.time < until && !session.over;) session.step() }
const until = (session: Session, done: (watch: Endless) => boolean, seconds: number) => { const watch = watchOn(session), end = session.battle.time + seconds; while (!done(watch) && !session.over && session.battle.time < end) session.step(); assert.ok(done(watch), `not within ${seconds} s`); return watch }
/** Share of the strength of a wave that somebody brings, by class or by unit. */
const shareOf = (wave: Wave, test: (klass: Klass, unit: string) => boolean) => kindsOf(wave).reduce((sum, { unit, power }) => sum + (test(unitById.get(unit)!.klass, unit) ? power : 0), 0) / wave.power
/** Puts a watch in front of one certain wave, which steps out of the rift right away. */
function skipTo(session: Session, n: number) { const watch = watchOn(session); watch.wave = n; watch.held = n - 1; watch.coming = waveOf(watch.rules, n); watch.phase = 'rest'; watch.due = session.battle.time; return watch }
/** Takes everybody who has come through the rift off the field, and whoever is still in it. */
function sweep(session: Session) { const { crowd } = session.battle; (watchOn(session) as unknown as { pending: unknown[] }).pending = []; for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === LIVING && crowd.side[i] === 1) crowd.remove(i) }
const again = (session: Session) => { const text = write(capture(session)), other = restore(read(text) as never); assert.equal(write(capture(other)), text); return other }

test('whoever stands at the gate, a seed brings the same waves and the same offers, and another seed brings others', () => {
  const idle = begin(RULES), busy = begin(RULES)
  busy.give({ k: 'duty', duties: { ...ALL } })
  const one = until(idle, o => o.held === 1, 160)
  for (const k of [0, 1]) busy.give({ k: 'build', id: RACES[0].builds[k].id })
  const two = until(busy, o => o.held === 1, 160)
  // One of them has thrown the dice of the battle many more times than the other.
  assert.notEqual(idle.battle.random(), busy.battle.random())
  assert.deepEqual(one.coming, two.coming)
  assert.deepEqual(one.offers, two.offers)
  assert.deepEqual(one.coming, waveOf(RULES, 2))
  assert.deepEqual(one.offers, offersOf(RULES, 1))
  const list = (rules: EndlessRules) => JSON.stringify(Array.from({ length: 30 }, (_, k) => [waveOf(rules, k + 1), offersOf(rules, k + 1)]))
  assert.equal(list({ ...RULES }), list(RULES))
  assert.notEqual(list({ ...RULES, seed: 8 }), list(RULES))
})

test('a wave costs what it may cost, more and more up to a limit, and there is always room for it', () => {
  for (const race of PEOPLES) for (const { id: band } of WATCHES) for (const map of MAPS) for (const seed of [1, 2, 3]) {
    const rules = { race, map, layout: 0, band, seed }
    let before = 0
    for (let n = 1; n <= 60; n++) {
      // Some are worth more than their strength, so fewer of them come.
      const wave = waveOf(rules, n), full = budgetOf(n, band), worth = wave.themes.map(id => themeById(id).worth ?? 1), budget = full / (worth.length ? worth.reduce((a, b) => a + b) / worth.length : 1), name = `${race} ${map} ${band} #${seed} wave ${n}`, others = new Set<RaceId>(PEOPLES.filter(id => id !== race))
      const cap = TUNE.cap * (isElite(n) ? TUNE.elite : 1)
      assert.ok(budget <= cap && wave.power <= cap * 1.12, name + ' is within the cap')
      // Gear goes no further than everything a workshop can teach, and a little for whoever found no room.
      for (const key of ['damage', 'hp', 'haste', 'shield'] as const) assert.ok((wave.lore[key] ?? 0) <= TUNE.lore.reduce((sum, [, k, v]) => sum + (k === key ? v : 0), 0) + (key === 'damage' || key === 'hp' ? TUNE.finer[1] : 0) + 1e-9, `${name} has ${key} ${wave.lore[key]}`)
      // All of it is spent, or there is no room for any more of these.
      const [few, step, most] = TUNE.heads, room = isElite(n) ? Math.min(most * 1.1, (few + step * n) * 1.5) : Math.min(most, few + step * n)
      assert.ok(wave.power < budget * 1.15 + 12 && (wave.power > budget * .82 || wave.heads > room * .85), `${name} brings ${wave.power.toFixed(0)} of ${budget.toFixed(0)} with ${wave.heads} of ${room.toFixed(0)} heads`)
      if (!isElite(n)) { assert.ok(full >= before, name + ' is no cheaper than the last one'); before = full }
      assert.ok(wave.heads <= room * 1.15 && wave.heads < POST.most, `${name} has ${wave.heads} heads`)
      assert.ok(wave.rank >= 0 && wave.rank <= MAX_RANK && wave.drill >= 0 && wave.drill <= MAX_RANK)
      for (const { unit, count } of kindsOf(wave)) { assert.ok(count > 0); assert.ok(others.has(unitById.get(unit)!.race as RaceId), `${name} sends ${unit}`) }
      const ways = waysOf(buildField(map, 0)).length
      for (const party of wave.parties) assert.ok(party.way >= 0 && party.way < ways && party.troops.length > 0, name)
      assert.ok(wave.rest >= TUNE.hurry.least); assert.equal(wave.last, isElite(n) ? null : TUNE.last)
    }
  }
  for (const band of WATCHES.slice(1)) assert.ok(budgetOf(12, band.id) > budgetOf(12, WATCHES[WATCHES.indexOf(band) - 1].id))
})

test('every elite wave asks the question it is there for, and later ones ask two', () => {
  for (const race of PEOPLES) for (const map of MAPS) for (const seed of [1, 2, 3, 4]) {
    const rules = { ...RULES, race, map, seed }, name = `${race} ${map} #${seed}`, wave = (n: number) => waveOf(rules, n)
    assert.ok(shareOf(wave(5), k => k === 'air') > .4 && shareOf(wave(5), k => k === 'shield') > .15, name + ': wings and shields')
    assert.ok(shareOf(wave(10), k => k === 'armour' || k === 'giant') > .65, name + ': heavy armour')
    assert.ok(shareOf(wave(15), (_, unit) => HIDDEN.includes(unit)) > .3 && shareOf(wave(15), k => k === 'control') > .15, name + ': unseen blades and pullers')
    const flood = wave(20)
    assert.equal(new Set(flood.parties.filter(o => !o.raid).map(o => o.way)).size, waysOf(buildField(map, 0)).length, name + ': every way')
    assert.equal(flood.parties.filter(o => o.raid).length, 2, name + ': and the places')
    for (let n = 1; n <= 45; n++) {
      const { elites, themes, sky } = wave(n)
      assert.equal(elites.length, isElite(n) ? n > 20 ? 2 : 1 : 0); assert.equal(themes.length > 0, !isElite(n))
      if (n % 5 === 0 && n <= 20) assert.equal(elites[0], ELITE_IDS[n / 5 - 1])
      if (elites.length > 1) assert.notEqual(elites[0], elites[1])
      if (n <= 20) assert.equal(sky, null)
      // Whoever leads a common wave really is most of it: an answer to him is an answer to the wave.
      if (themes.length === 1) assert.ok(shareOf(wave(n), (klass, unit) => themes[0] === 'shade' ? HIDDEN.includes(unit) : klass === themeById(themes[0]).main || klass === 'bomber') > .22, `${name} wave ${n} is about ${themes[0]}`)
    }
    assert.ok(Array.from({ length: 25 }, (_, k) => wave(21 + k)).some(o => o.sky), name + ': some weather later on')
    assert.ok(new Set(Array.from({ length: 5 }, (_, k) => wave(25 + k * 5).elites.join())).size > 2, name + ': other pairs')
    assert.ok(['dark', 'radiant'].includes(hostsOf(race, seed, 3)[2]))
  }
})

test('a rest offers three things of three kinds, and says what one gets, for whom and for how long', () => {
  for (const race of PEOPLES) for (const seed of [1, 2, 3]) for (let after = 1; after < 40; after++) {
    const list = offersOf({ ...RULES, race, seed }, after), last = offersOf({ ...RULES, race, seed }, after + 1)
    assert.equal(list.length, 3); assert.equal(new Set(list.map(o => o.family)).size, 3)
    assert.ok(list.every(o => !last.some(p => p.id === o.id)), 'nothing twice in a row')
    for (const { family, name, gain, scope, lasts, waves } of list) { assert.ok(family in FAMILIES); for (const o of [name, gain, scope, lasts]) assert.ok(o.zh && o.en && !/undefined|NaN/.test(o.zh + o.en), JSON.stringify(o)); assert.ok(waves >= 0 && waves <= 4) }
  }
  assert.equal(new Set(Array.from({ length: 40 }, (_, k) => offersOf(RULES, k + 1)).flat().map(o => o.id)).size, Object.keys(OFFER_NAMES).length)
})

test('one of three, once, and loading the battle again neither changes them nor gives a second one', () => {
  const session = begin(RULES)
  assert.equal(session.give({ k: 'mission', act: 'take', a: 0 }), 'cooling')
  const watch = until(session, o => o.held === 1, 160), before = again(session), offers = watch.offers
  assert.deepEqual(watchOn(before).offers, offers)
  assert.equal(session.give({ k: 'mission', act: 'take', a: 3 }), 'unknown')
  assert.equal(session.give({ k: 'mission', act: 'take', a: 1 }), null)
  const gold = session.battle.sides[0].gold, { log, boons, chosen } = watch
  assert.equal(chosen, 1); assert.equal(log[0].took, offers[1].id)
  for (const a of [0, 1, 2]) assert.equal(session.give({ k: 'mission', act: 'take', a }), 'done')
  const after = again(session)
  for (const a of [0, 1, 2]) assert.equal(after.give({ k: 'mission', act: 'take', a }), 'done')
  assert.equal(session.battle.sides[0].gold, gold); assert.equal(watch.boons.length, boons.length)
  assert.ok(watch.choices().filter(o => o.act === 'take').every((o, k) => !o.ready && o.chosen === (k === 1)))
  // The other two are gone with the rest.
  until(session, o => o.phase === 'attack', 60)
  assert.equal(session.give({ k: 'mission', act: 'take', a: 0 }), 'cooling'); assert.deepEqual(watch.offers, [])
})

test('what was chosen works as long as it says and leaves nothing behind', () => {
  for (const id of ['shift', 'tune', 'quick', 'mark'] as const) {
    const [seed, after] = Array.from({ length: 80 }, (_, k) => [1 + (k >> 2), 1 + k % 4]).find(([seed, n]) => offersOf({ ...RULES, seed }, n).some(o => o.id === id))!
    const session = begin({ ...RULES, seed }), { battle } = session, [own] = battle.sides, state = (): Record<string, number> => ({ ...own.mods, pace: own.pace }), plain = state(), watch = skipTo(session, after)
    const beat = () => { watch.due = battle.time; until(session, o => o.phase === 'attack', 1); sweep(session); until(session, o => o.phase === 'rest', 1) }
    beat()
    const k = watch.offers.findIndex(o => o.id === id), { waves } = watch.offers[k]
    assert.equal(session.give({ k: 'mission', act: 'take', a: k }), null)
    session.step()
    if (id === 'mark') assert.ok(own.quarry); else assert.notDeepEqual(state(), plain, id)
    for (let n = 1; n <= waves; n++) { assert.equal(watch.running.length, 1, `${id} still works in wave ${after + n}`); beat() }
    assert.equal(watch.running.length, 0, `${id} is over after wave ${after + waves}`)
    session.step()
    const now = state()
    for (const key of Object.keys(plain)) assert.ok(Math.abs(now[key] - plain[key]) < 1e-9, `${id} leaves ${key} as it was`)
    assert.equal(own.quarry, null)
  }
})

test('what comes next is known bit by bit: who leads at first, the numbers once a radar has been all the way round', () => {
  const session = begin(RULES), { battle } = session, watch = skipTo(session, 12)
  watch.due = battle.time + 90
  session.step()
  const far = watch.forecast, wave = watch.coming
  assert.equal(far.seen, false); assert.ok(far.seconds > 80); assert.equal(far.gear, null)
  assert.ok(far.kinds.length && far.kinds.every(o => o.count === null) && far.kinds.filter(o => o.main).length === 1); assert.equal(far.hidden + far.kinds.length, kindsOf(wave).length)
  assert.ok(far.answer && far.roads.length > 0 && far.roads.every(o => o.share === null) && far.risks.length > 0)
  battle.sides[0].gold = 5000
  assert.equal(session.give({ k: 'build', id: battle.sides[0].race.builds.find(b => b.role === 'radar')!.id }), null)
  for (let k = 0; k < 90 * 30 && !watch.forecast.seen && watch.phase !== 'attack'; k++) session.step()
  const near = watch.forecast
  assert.equal(watch.phase, 'rest', 'in good time'); assert.ok(near.seen)
  assert.deepEqual(near.kinds.map(o => [o.unit, o.count]), kindsOf(wave).map(o => [o.unit, o.count])); assert.equal(near.hidden, 0)
  assert.equal(near.gear, wave.rank + 1); assert.ok(Math.abs(near.roads.reduce((sum, o) => sum + o.share!, 0) + wave.parties.filter(o => o.raid).reduce((sum, { troops }) => sum + troops.reduce((s, o) => s + o.count * unitById.get(o.unit)!.power, 0), 0) / wave.power - 1) < 1e-6)
  // Looking changes nothing.
  const text = write(capture(session)); void [watch.forecast, watch.ahead, watch.answers(), watch.goals(), watch.spots(), watch.choices(), watch.fitting, watch.running, watch.summary()]
  assert.equal(write(capture(session)), text)
})

test('a watch saved in a rest and in the thick of a wave goes on to the last bit', () => {
  const session = begin(RULES)
  session.give({ k: 'duty', duties: { ...ALL } })
  const watch = until(session, o => o.held === 2, 260)
  watch.act('take', watch.fitting.k)
  for (const moment of ['rest', 'attack'] as const) {
    if (moment === 'attack') { until(session, o => o.phase === 'attack', 60); run(session, 14) }
    assert.equal(watch.phase, moment)
    const other = again(session)
    for (const o of [session, other]) { run(o, 9); if (moment === 'rest') o.give({ k: 'mission', act: 'ready' }); run(o, 16) }
    assert.equal(write(capture(other)), write(capture(session)), moment)
    assert.deepEqual(watchOn(other).forecast, watch.forecast); assert.deepEqual(other.end(), session.end())
  }
})

test('an elite wave that has not been beaten does not count, however long one holds out, and a common one does when its time is up', () => {
  const session = begin(RULES), { battle } = session, watch = skipTo(session, 5), core = battle.sides[0].core
  for (let k = 0; k < 30 * 100; k++) { core.hp = core.max; session.step() }
  assert.equal(watch.phase, 'attack'); assert.equal(watch.held, 4); assert.ok(watch.left > TUNE.beaten)
  assert.ok(battle.sides[1].stats.made > waveOf(RULES, 5).heads, 'and more of them come through')
  assert.equal(watch.goals()[0].left, undefined)
  core.hp = 1
  for (let k = 0; k < 30 * 30 && !session.over; k++) session.step()
  assert.ok(session.over); assert.equal(watch.why, 'core'); assert.equal(watch.held, 4)
  const { held, last, hurt, lines, advice, title } = watch.summary()
  assert.equal(held, 4); assert.equal(last?.wave, 5); assert.ok(last!.left > TUNE.beaten); assert.ok(hurt.length && lines.length > 2 && advice.length && title.zh)
  const common = begin(RULES), other = skipTo(common, 4)
  for (let k = 0; k < 30 * 100 && other.held < 4; k++) { common.battle.sides[0].core.hp = common.battle.sides[0].core.max; common.step() }
  assert.equal(other.held, 4); assert.equal(other.log[0].beaten, false)
})

test('when a wave has been held the rift takes back whoever is left, and he looks at nobody any more', () => {
  const session = begin(RULES), { battle } = session, { crowd, fight, field } = battle, watch = skipTo(session, 6), core = battle.sides[0].core
  for (let k = 0; k < 30 * 100 && watch.held < 6; k++) { core.hp = core.max; session.step() }
  const there = () => Array.from({ length: crowd.top }, (_, i) => i).filter(i => crowd.alive[i] === LIVING && crowd.side[i] === 1), left = there(), mean = () => { const all = there(); return all.reduce((sum, i) => sum + field.way[(crowd.y[i] | 0) * W + (crowd.x[i] | 0)], 0) / (all.length || 1) }
  assert.equal(watch.log[0].beaten, false); assert.ok(left.length > 20, `${left.length} are left`)
  const from = mean(), hp = core.hp, made = battle.sides[1].stats.made
  watch.due = battle.time + 90
  run(session, 1)
  assert.ok(there().every(i => fight.homeward[i])); assert.ok(there().every(i => crowd.foe[i] < 0 && crowd.mark[i] < 0))
  run(session, 8)
  assert.ok(!there().length || mean() > from + .05, `from ${from.toFixed(2)} to ${mean().toFixed(2)}`)
  run(session, 60)
  assert.equal(there().length, 0, 'the road is empty'); assert.equal(battle.sides[1].count, 0); assert.equal(battle.sides[1].stats.made, made); assert.ok(core.hp >= hp - core.max * .02, `the core has lost ${hp - core.hp} of ${core.max}`)
})

test('whatever is set up at the gate answers the wave that comes next, not what is left of the last one', () => {
  let seen = 0
  for (const race of PEOPLES) for (const wave of [3, 5, 8]) {
    const session = begin({ ...RULES, race }), { battle, ledger } = session, [own] = battle.sides, watch = skipTo(session, wave)
    own.gold = 5000; run(session, .5)
    assert.equal(session.give({ k: 'build', id: own.race.builds.find(b => b.role === 'line')!.id }), null)
    const camp = battle.structs.find(s => s.side === 0 && s.def?.role === 'line')!, next = camp.def!.crews!.findIndex((_, k) => k !== camp.crew)
    const advised = advise(battle, 0, own.expects!).some(o => o.k === 'crew' && o.struct === camp.id && o.crew === next)
    assert.equal(session.give({ k: 'retool', s: camp.id, crew: next }), null)
    const answer = ledger.answers.at(-1)!, coming = kindsOf(watch.coming!), kinds = new Set(coming.map(({ unit }) => unitIndex.get(unit)!)), powers = new Map<Klass, number>()
    for (const { unit, power } of coming) { const { klass } = unitById.get(unit)!; powers.set(klass, (powers.get(klass) ?? 0) + power) }
    assert.equal(answer.s, camp.id); assert.equal(answer.main, [...powers].sort((a, b) => b[1] - a[1])[0][0], `wave ${wave}: the main force`)
    for (const k of answer.foes) { assert.ok(kinds.has(k), `wave ${wave}: nobody of the kind ${k} is on his way`); seen++ }
    // What the page of the wave recommends counts as recommended, and nothing else.
    assert.equal(answer.advised, advised, `wave ${wave}: recommended`)
  }
  assert.ok(seen > 5, `only ${seen} kinds have been answered`)
})

test('a camp that changes over in a rest changes its men on the field as well, and nobody is lost on the way', () => {
  const session = begin(RULES), { battle } = session, [own] = battle.sides, { crowd } = battle, watch = skipTo(session, 4)
  own.gold = 5000; watch.due = battle.time + 200
  assert.equal(session.give({ k: 'build', id: own.race.builds.find(b => b.role === 'assault')!.id }), null)
  run(session, 90)
  const camp = battle.structs.find(s => s.side === 0 && s.def?.crews)!, crews = camp.def!.crews!, kinds = (k: number) => crews[k].troops.map(o => o.unit), there = (units: string[]) => units.reduce((sum, unit) => sum + crowd.census[0][unitIndex.get(unit)!], 0)
  const next = crews.findIndex((_, k) => k !== camp.crew && !kinds(k).some(unit => kinds(camp.crew).includes(unit))), before = kinds(camp.crew), strength = battle.mouths(0)
  assert.ok(next >= 0 && there(before) > 8, `${there(before)} of them are out`)
  assert.equal(session.give({ k: 'retool', s: camp.id, crew: next }), null)
  run(session, 3)
  assert.ok(watch.changing > 0, 'they are on their way home')
  run(session, 32)
  assert.equal(there(before), 0); assert.equal(watch.changing, 0); assert.ok(there(kinds(next)) > 0)
  assert.ok(battle.mouths(0) > strength * .8, `${battle.mouths(0).toFixed(0)} of ${strength.toFixed(0)} stand there again`)
  // Once they come, everybody stays where he is.
  watch.due = battle.time; until(session, o => o.phase === 'attack', 1)
  assert.equal(session.give({ k: 'retool', s: camp.id, crew: camp.def!.crews!.findIndex((_, k) => k !== camp.crew) }), null)
  run(session, 3)
  assert.equal(watch.changing, 0)
})

test('camps share the hands there are, and whoever answers the wave gets them first', () => {
  const session = begin(RULES), { battle } = session, [own] = battle.sides, watch = skipTo(session, 1)
  own.gold = 9000; watch.due = battle.time + 200
  while (own.core.level < 3) assert.equal(session.give({ k: 'upgrade', s: own.core.id }), null)
  const role = (name: string) => own.race.builds.find(b => b.role === name)!, crew = role('assault').crews!.findIndex(o => o.troops.some(p => p.unit === 'rocketeer'))
  for (const [name, k] of [['assault', crew], ['line', 0], ['vehicles', 0]] as const) assert.equal(session.give({ k: 'build', id: role(name).id, crew: k }), null)
  // The first wave from the sixth on that armour leads.
  watch.wave = Array.from({ length: 30 }, (_, k) => 6 + k).find(n => mainOf(waveOf(RULES, n)).klass === 'armour')!
  watch.coming = waveOf(RULES, watch.wave)
  run(session, 1)
  const camps = battle.structs.filter(s => s.side === 0 && s.def?.crews), out = (hands: boolean) => camps.reduce((sum, s) => sum + outputOf(s.def!, s.level) * (hands ? s.hands : 1), 0), [assault, line] = camps
  assert.ok(assault.hands > 1.3 && assault.hands > line.hands * 2, `rocketeers ${assault.hands.toFixed(2)}, the line ${line.hands.toFixed(2)}`)
  assert.ok(Math.abs(out(true) - out(false)) < 1e-6, 'nobody works more than before')
  // Whoever builds camp after camp gets a choice, but no more men.
  for (let k = 0; k < 6; k++) session.give({ k: 'build', id: role('line').id })
  for (const camp of battle.structs.filter(s => s.side === 0 && s.def?.crews)) for (let k = 0; k < 2; k++) session.give({ k: 'upgrade', s: camp.id })
  run(session, 1)
  assert.ok(watch.hands.wanted > watch.hands.there); assert.ok(Math.abs(battle.structs.reduce((sum, s) => sum + (s.side === 0 && s.def?.crews ? outputOf(s.def, s.level) * s.hands : 0), 0) * own.pace - watch.hands.there) < 1e-6)
})

test('whoever has wheels or weighs tons turns round before he sets off, so no giant stays behind at the rift', () => {
  const session = begin(RULES), { battle } = session, { crowd, field } = battle, [x, y] = field.at(.8)
  skipTo(session, 12)
  // While a wave is on the field, or the tide would take them back.
  until(session, o => o.phase === 'attack', 1)
  for (const unit of ['crane', 'thorn', 'cannon']) {
    const i = crowd.spawn(unit, 1, x, y), way = () => field.way[(crowd.y[i] | 0) * W + (crowd.x[i] | 0)], from = way()
    crowd.heading[i] = crowd.face[i] = Math.atan2(-field.ahead[1][1], -field.ahead[1][0])
    run(session, 6)
    assert.ok(from - way() > .04, `${unit} has gone from ${from.toFixed(2)} to ${way().toFixed(2)}`)
    crowd.remove(i)
  }
})

test('one may hand over at any time, and that is settled properly', () => {
  for (const seconds of [10, 80, 140]) {
    const session = begin(RULES), watch = watchOn(session)
    session.give({ k: 'duty', duties: { ...ALL } })
    run(session, seconds)
    const { held, phase } = watch
    assert.equal(session.give({ k: 'mission', act: 'leave' }), null)
    assert.ok(session.over); assert.equal(watch.why, 'left')
    assert.equal(session.give({ k: 'mission', act: 'take', a: 0 }), 'over')
    const end = session.end(), all = watch.summary()
    assert.equal(all.held, held); assert.equal(all.why, 'left'); assert.equal(all.last !== null, phase === 'attack'); assert.ok(all.lines.length > 1); assert.equal(end?.why, 'left'); assert.ok(Math.abs(end!.seconds - seconds) < 1)
  }
})

test('nothing of a watch gets into another battle', () => {
  const free = () => { const session = new Session(planOfFree({ race: 'swarm', foe: 'human', map: 'causeway', layout: 0, band: 'soldier', sky: 'none', doctrine: 'any', seed: 5 }, 1, { ...ALL }), 'x'); run(session, 50); return seal(session) }, tables = () => JSON.stringify([RACES, POST, TUNE, WATCHES])
  const before = free(), text = tables(), session = begin({ ...RULES, seed: 3 })
  session.give({ k: 'duty', duties: { ...ALL } })
  const watch = until(session, o => o.held === 1, 160)
  watch.act('take', 0); run(session, 60); session.give({ k: 'mission', act: 'leave' })
  assert.equal(tables(), text)
  assert.equal(free(), before)
  const fresh = begin({ ...RULES, seed: 3 }), other = begin({ ...RULES, seed: 3 })
  run(fresh, 20); run(other, 20)
  assert.equal(write(capture(fresh)), write(capture(other)))
  assert.equal(watchOn(fresh).boons.length + watchOn(fresh).taken.length + watchOn(fresh).held, 0)
})

test('the stored watch got past the twentieth wave with orders alone, and its first waves go the same way again', () => {
  const proof = stored()
  assert.ok(proof, 'there is one')
  assert.ok(proof.held >= 20 && proof.rules.band === 'captain'); assert.equal(proof.log.length, proof.held)
  assert.ok(proof.log.every((o, k) => o.wave === k + 1) && proof.log.filter(o => o.elite).every(o => o.beaten))
  assert.ok(proof.given.every(({ by }) => by !== 'mission'))
  const { log } = watchOn(replay(proof, 3))
  assert.deepEqual(traceOf(log), traceOf(proof.log.slice(0, 3)))
  // Wave and rest together, on the average.
  const cycle = (proof.seconds - TUNE.start) / proof.held
  assert.ok(cycle > 40 && cycle < 80, `${cycle.toFixed(0)} s`)
})

test('all texts are there in both languages, short and plain', () => {
  const all: Text[] = [...RULES_OF_ENDLESS, ...WATCHES.map(o => o.tip), ...Object.values(OFFER_NAMES), ...THEME_IDS.flatMap(id => [themeById(id).name, themeById(id).tip])]
  for (const race of PEOPLES) for (let n = 1; n < 30; n++) all.push(...offersOf({ ...RULES, race }, n).flatMap(o => [o.name, o.gain, o.scope, o.lasts]))
  for (const { zh, en } of all) { assert.ok(zh && en, zh + en); assert.ok(!/undefined|NaN|玩具|！|不是.*而是/.test(zh + en), zh); assert.ok(!/[一-鿿]/.test(en), en) }
  assert.equal(RULES_OF_ENDLESS.length, 5)
  for (const { zh } of all.filter(o => !RULES_OF_ENDLESS.includes(o))) assert.ok(zh.length <= 26, `${zh} is ${zh.length} long`)
})
