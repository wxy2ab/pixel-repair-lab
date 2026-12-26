import assert from 'node:assert/strict'
import test from 'node:test'
import { Commander, DOCTRINES } from '../src/web/minigames/star-claw/commander'
import { raceById, unitById, UNITS } from '../src/web/minigames/star-claw/content'
import { Battle } from '../src/web/minigames/star-claw/engine'
import { LAYOUTS, MAPS } from '../src/web/minigames/star-claw/maps'
import type { RaceId } from '../src/web/minigames/star-claw/types'
import { BOOSTS, bondsOf, boostById, boostGains, drawBoosts, open, PAIRS, SCHOOLS, total, type School } from '../games/star-claw/expedition/boosts'
import { EVENTS, eventById, type EventKind } from '../games/star-claw/expedition/events'
import { battleAt, doctrineById, ELITES, eliteById, FINALES, STEPS } from '../games/star-claw/expedition/foes'
import { equip, gather, lines, nearby } from '../games/star-claw/expedition/gains'
import { ahead, FIGHTS, makeRoute, nextStops, stopById } from '../games/star-claw/expedition/route'
import { arrive, belongs, commit, current, decide, enter, fieldOf, forget, goalOf, LEAST, leftWith, logOf, makeRun, orderOf, proceed, reached, settle, standings, take, travel, travelTo, visits, walked, type Book, type Run } from '../games/star-claw/expedition/run'
import { whyOf } from '../games/star-claw/expedition/words'
import { onward } from '../games/star-claw/onward'
import type { Report, SideReport } from '../games/star-claw/chronicle'

const RACES: readonly RaceId[] = ['human', 'swarm', 'radiant', 'dark', 'meteor']
const side = (race: RaceId, core: number): SideReport => ({ race, core, coreLevel: 2, made: 100, lost: 60, peak: 50, razed: 3, ruined: 1, earned: 2000, spent: 1900, tactics: 4, taken: 2, lostSites: 1, built: 5, upgrades: 6, learned: 1, held: 200, mostPlaces: 3, towers: [], units: [{ id: raceById.get(race)!.units[0].id, made: 80, lost: 40, kills: 50, harm: 9000, siege: 3000 }] })
let reports = 0
const outcome = (run: Run, won: boolean, core = won ? .8 : 0, more: Partial<Report> = {}) => { const order = orderOf(run)!; return { id: 'r' + reports++, order, won, time: 300, cause: 'core' as const, chest: false, sides: [side(run.race, core), side('swarm', won ? 0 : .7)] as [SideReport, SideReport], ...more } }
/** Goes on by itself until a voyage is over; `lose` says which battles are lost. */
function drive(run: Run, choose: (n: number, turn: number) => number, lose = (_: Run) => false) {
  const seen: Run[] = []
  for (let turn = 0; run.phase !== 'over'; turn++) {
    assert.ok(turn < 200, 'goes round in circles'); seen.push(run)
    const next = run.phase === 'map' ? (() => { const ways = nextStops(run.route, run.at); return travelTo(run, ways[choose(ways.length, turn)]) })()
      : run.phase === 'event' ? run.choice ? proceed(run) : (() => { const { options } = eventById.get(goalOf(run)!.what!)!, first = choose(options.length, turn); return options.map((_, k) => decide(run, (first + k) % options.length)).find(o => o !== run)! })()
        : run.phase === 'boost' ? take(run, turn % 7 ? run.offer[choose(run.offer.length, turn)] : null) : settle(run, outcome(run, !lose(run)))
    assert.notEqual(next, run, 'stuck in ' + run.phase); run = next
  }
  return { run, seen }
}

test('one seed always draws the same route, others look different, and no route is a plain grid', () => {
  for (const step of STEPS) {
    assert.ok(step.columns >= 8 && step.columns <= 15)
    const shapes = new Set<string>()
    for (let seed = 1; seed <= 40; seed++) {
      const race = RACES[seed % 5], route = makeRoute(seed, step.columns, race)
      assert.deepEqual(route, makeRoute(seed, step.columns, race))
      assert.notEqual(route.finale, race)
      const sizes = Array.from({ length: step.columns }, (_, col) => route.stops.filter(o => o.col === col).length)
      shapes.add(sizes.join())
      assert.ok(new Set(sizes).size > 2 || new Set(route.stops.map(o => o.y.toFixed(1))).size > 5, 'a grid')
      for (const stop of route.stops) assert.ok(stop.y > .03 && stop.y < .97, `${seed} ${stop.id} at ${stop.y}`)
      for (let col = 0; col < step.columns; col++) { const ys = route.stops.filter(o => o.col === col).map(o => o.y); ys.slice(1).forEach((y, k) => assert.ok(y - ys[k] > .14, `${seed}: two stops on top of each other`)) }
    }
    assert.ok(shapes.size > 20)
  }
})
test('every stop can be reached, leads to the finale, and lanes never cross', () => {
  for (let seed = 1; seed <= 120; seed++) {
    const step = STEPS[seed % 5], route = makeRoute(seed, step.columns, RACES[seed % 5]), all = ahead(route, null), end = route.stops.filter(o => o.kind === 'finale')
    assert.equal(end.length, 1); assert.equal(end[0].col, step.columns - 1)
    assert.equal(all.size, route.stops.length, 'left out')
    for (const stop of route.stops) {
      if (stop.kind !== 'finale') { assert.ok(ahead(route, stop.id).has(end[0].id), 'dead end at ' + stop.id); assert.ok(stop.to.length) }
      for (const id of stop.to) assert.equal(stopById(route, id)!.col, stop.col + 1)
      if (stop.leap) assert.equal(stopById(route, stop.leap)!.col, stop.col + 2)
      if (!FIGHTS.has(stop.kind) && stop.col < step.columns - 2) for (const id of stop.to) assert.ok(FIGHTS.has(stopById(route, id)!.kind) || stopById(route, id)!.col === step.columns - 2, `${seed}: two quiet stops in a row`)
    }
    for (const a of route.stops) for (const b of route.stops) if (a.col === b.col && a.y < b.y) for (const p of a.to) for (const q of b.to) assert.ok(stopById(route, p)!.y <= stopById(route, q)!.y, 'lanes cross')
    assert.ok(new Set(route.stops.map(o => o.kind)).size >= 5)
  }
})
test('every battle of a route is one the engine can fight', () => {
  const kinds = new Set<string>()
  for (let seed = 1; seed <= 6; seed++) {
    const step = seed % 5, race = RACES[(seed + 1) % 5], run = { ...makeRun(race, step, seed, 1), boosts: drawBoosts(seed, race, [], .5, undefined, 3) }
    for (const stop of run.route.stops) for (const brawl of [undefined, ...eventById.get(stop.what!)?.options.map(o => o.brawl).filter(Boolean) ?? []]) {
      if (!FIGHTS.has(stop.kind) && !brawl) continue
      const field = battleAt(run, stop, brawl), battle = new Battle(field.config, field.seed)
      for (let n = 0; n < 45; n++) battle.step()
      assert.equal(battle.winner, null); assert.equal(battle.sides[0].race.id, race); kinds.add(brawl ? 'brawl' : stop.kind)
      for (const own of battle.sides) assert.equal(own.given, field.config.sides[own.side].ready?.length ?? 0, `${stop.id}: no room for a building`)
      for (const own of battle.sides) assert.ok(battle.contest.held(own.side).length >= (field.config.sides[own.side].holds?.length ?? 0), 'a place is missing on ' + field.config.map)
      assert.equal(!!field.config.colossus, stop.kind === 'finale')
    }
  }
  for (const kind of ['battle', 'elite', 'sky', 'finale', 'brawl']) assert.ok(kinds.has(kind), kind)
})
test('all special formations and finales stand on every step', () => {
  const route = makeRoute(3, 10, 'human'), stop = route.stops.find(o => o.col === 5)!
  for (let step = 0; step < 5; step++) {
    const own = { race: 'human' as const, step, boosts: [], perks: [], cargo: 0, hull: 0, wear: .7, tries: 0 }
    for (const { id, mission } of ELITES) { const { config } = battleAt(own, { ...stop, kind: 'elite', what: id }); new Battle(config, 1); assert.deepEqual(config.mission, mission); assert.equal(config.sides[0].wear, .7) }
    for (const race of RACES) { const { config } = battleAt(own, { ...stop, kind: 'finale', foe: race, what: race }); new Battle(config, 1); assert.equal(config.colossus!.side, 1); assert.ok(FINALES[race].tale.zh && FINALES[race].end.en) }
  }
  assert.equal(new Set(RACES.map(r => FINALES[r].name.zh)).size, 5); assert.ok(eliteById.size >= 8)
})

test('a formation keeps what its name says, and is none of the ways one can choose', () => {
  const made = (what: string, foe: RaceId) => {
    const run = makeRun('human', 2, 5, 5), field = battleAt(run, { ...run.route.stops.find(o => o.col === 5)!, kind: 'elite', foe, what }), battle = new Battle(field.config, field.seed)
    const own = new Commander(battle, 0, { wit: .6 }), other = new Commander(battle, 1, { wit: field.wit, doctrine: doctrineById(field.doctrine), seed: field.seed })
    while (battle.time < 130 && battle.winner === null) { own.update(); other.update(); battle.step() }
    const { builds } = raceById.get(foe)!, wheels = new Set(builds.filter(b => ['vehicles', 'giants'].includes(b.role)).flatMap(b => b.troops!.map(o => o.unit)))
    let all = 0, rolling = 0, air = 0
    UNITS.forEach((u, m) => { if (u.race !== foe) return; const v = battle.crowd.tally.made[UNITS.length + m] * u.power; all += v; if (wheels.has(u.id)) rolling += v; if (u.armor === 'air') air += v })
    return { rolling: rolling / all, air: air / all }
  }
  for (const foe of ['swarm', 'dark'] as const) {
    assert.ok(made('column', foe).rolling > .65, 'column of ' + foe); assert.ok(made('overcast', foe).air > .7, 'overcast of ' + foe); assert.equal(made('thunderhead', foe).air, 0)
  }
  for (const { doctrine } of ELITES) assert.equal(doctrineById(doctrine).id, doctrine)
  for (const id of ['column', 'overcast', 'thunderhead']) assert.ok(!DOCTRINES.some(o => o.id === id), 'levels and free battles draw from that list')
})
test('places held from the start lie on the own half, and the vein is not counted twice', () => {
  for (const { id: map } of MAPS) for (let layout = 0; layout < LAYOUTS; layout++) for (const side of [0, 1] as const) for (const places of [1, 2, 3]) {
    const near = nearby(map, layout, side), veins = near.filter(kind => kind === 'ore').length, holds = equip('human', { vein: 2, places }, { side, map, layout }).holds!
    assert.equal(holds.length, 1 + Math.min(places, near.length - Math.min(1, veins)), `${map} ${layout}`)
    assert.ok(holds.filter(o => o.kind === 'ore').length <= Math.max(1, veins), `${map} ${layout}: more veins than there are on this half`)
  }
})
test('there are boosts enough, some for every race, and every one of them changes the battle', () => {
  assert.ok(BOOSTS.length >= 45); assert.equal(new Set(BOOSTS.map(o => o.id)).size, BOOSTS.length); assert.equal(new Set(BOOSTS.map(o => o.name.zh)).size, BOOSTS.length)
  for (const race of RACES) assert.ok(BOOSTS.filter(o => o.race === race).length >= 4)
  assert.ok(BOOSTS.filter(o => lines(o.gains, 'human').some(l => l.bad)).length >= 12, 'trade-offs')
  const field = { side: 0 as const, map: 'rift', layout: 3 }
  for (const boost of BOOSTS) {
    const race = boost.race ?? 'human', plain = equip(race, {}, field), setup = equip(race, total([boost.id]), field)
    assert.notDeepEqual(setup, plain, boost.id)
    new Battle({ map: 'rift', layout: 3, sides: [setup, { race: 'swarm', gold: 300, eco: 1 }] }, 1)
    const words = lines(gather(boostGains([boost.id])), race)
    assert.ok(words.length, boost.id); for (const { text } of [...words, { text: boost.name }, { text: boost.tip }]) assert.ok(text.zh && text.en && !/undefined|NaN/.test(text.zh + text.en), boost.id)
  }
  for (const { of } of PAIRS) for (const id of of) assert.ok(boostById.has(id), id)
  for (const school of Object.keys(SCHOOLS) as School[]) assert.ok(BOOSTS.filter(o => o.school === school && (!o.race || o.race === 'dark')).length >= 4, school)
})
test('boosts add up: sets, pairs and those that count others', () => {
  assert.equal(total(['hotbarrels']).mods!.haste, .09)
  assert.equal(total(['hotbarrels', 'heavyshot']).mods!.reach, SCHOOLS.fire.two.mods!.reach)
  const pair = PAIRS.find(p => p.of.includes('overheat'))!
  assert.ok(Math.abs(total([...pair.of]).mods!.haste! - (.24 - .06 + .1)) < 1e-9)
  assert.ok(total(['crossfire', 'gunsmith', 'frames']).mods!.tower! > total(['crossfire']).mods!.tower! + .2)
  const bonds = bondsOf('resonance', ['overheat', 'webfield']); assert.ok(bonds.some(o => o.kind === 'pair' && o.with === 'overheat')); assert.ok(bonds.some(o => o.kind === 'school' && o.ready && o.need === 2))
  assert.ok(total(['webfield', 'webfield', 'resonance']).ward! < .27, 'shields do not add up to a wall')
})
test('three boosts at a time: different ones, never more than allowed, none of another race, the same for the same seed', () => {
  let rare = 0
  for (let seed = 1; seed <= 300; seed++) {
    const race = RACES[seed % 5], owned = BOOSTS.filter((o, k) => open(o, race, []) && k % 3 === seed % 3).flatMap(o => Array(o.stack ?? 1).fill(o.id) as string[]), offer = drawBoosts(seed, race, owned, .2)
    assert.equal(offer.length, 3); assert.equal(new Set(offer).size, 3); assert.deepEqual(offer, drawBoosts(seed, race, owned, .2))
    for (const id of offer) assert.ok(open(boostById.get(id)!, race, owned), id)
    const fresh = drawBoosts(seed, race, [], 1); assert.equal(new Set(fresh.map(id => boostById.get(id)!.school)).size, 3); rare += fresh.filter(id => boostById.get(id)!.rare).length
  }
  assert.equal(rare, 900)
})
test('quiet stops: a dozen at least, all with real choices', () => {
  assert.ok(EVENTS.length >= 12)
  for (const kind of ['planet', 'repair', 'ruins', 'neutral'] as EventKind[]) assert.ok(EVENTS.filter(e => e.kind === kind).length >= 3)
  for (const { id, options, tale } of EVENTS) {
    assert.ok(options.length >= 2 && tale.zh && tale.en, id)
    assert.ok(options.some(o => (o.deal?.cargo ?? 0) >= 0), id + ' may leave somebody without a way on')
    for (const o of options) { assert.ok(o.deal || o.brawl, id); assert.ok(o.odds === undefined || o.slip && o.sorry, id) }
  }
})

test('voyages end, whatever one chooses, and survive being written down at any point', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const start = makeRun(RACES[seed % 5], seed % 5, seed, seed), { run, seen } = drive(start, (n, turn) => (turn * 7 + seed) % n)
    assert.equal(run.result, 'won'); assert.equal(reached(run), run.route.columns)
    for (const at of seen) { assert.deepEqual(JSON.parse(JSON.stringify(at)), at); assert.ok(at.wear >= LEAST && at.wear <= 1); assert.ok(at.cargo >= 0) }
    for (const id of run.boosts) assert.ok(run.boosts.filter(o => o === id).length <= (boostById.get(id)!.stack ?? 1))
    const again = drive(JSON.parse(JSON.stringify(start)), (n, turn) => (turn * 7 + seed) % n).run
    assert.deepEqual(again.boosts, run.boosts); assert.deepEqual(again.path, run.path)
  }
})
const toBattle = (seed = 5, step = 1) => { const run = makeRun('human', step, seed, seed); return travelTo(run, nextStops(run.route, null)[0]) }
test('a battle is settled once, and only by its own voyage and stop', () => {
  const run = toBattle(), report = outcome(run, true, .8), after = settle(run, report)
  assert.equal(run.phase, 'fight'); assert.equal(after.phase, 'boost'); assert.equal(after.offer.length, 3); assert.equal(after.wear, .8)
  assert.equal(settle(after, report), after); assert.equal(settle(take(after, after.offer[0]), report).tally.battles, 1)
  assert.equal(settle(run, { ...report, order: { ...report.order, run: 'other' } as Report['order'] }), run); assert.equal(settle(run, { ...report, order: { ...report.order, node: '3-1' } as Report['order'] }), run)
  assert.equal(settle(run, { ...report, order: { kind: 'level', n: 1, seed: 1 } }), run)
  assert.equal(take(after, 'nothing'), after)
})
test('the battle under way is the same one after a reload, and its save is recognised', () => {
  const run = toBattle(9), order = orderOf(run)!, copy = JSON.parse(JSON.stringify(run)) as Run
  assert.deepEqual(orderOf(copy), order); assert.ok(belongs(copy, { order, slot: 'auto:expedition' })); assert.ok(!belongs(toBattle(10), { order, slot: 'auto:expedition' }))
})
test('the core keeps its wear, every jump costs some, and field repairs stay behind', () => {
  const fresh = makeRun('human', 2, 5, 5), first = travelTo(fresh, nextStops(fresh.route, null)[0])
  assert.equal(first.wear, 1 - STEPS[2].jump); assert.equal(orderOf(first)!.kind === 'expedition' && fieldOf(first, goalOf(first)!).config.sides[0].wear, first.wear)
  assert.equal(settle(first, outcome(first, true, 1)).wear, first.wear)
  assert.equal(settle(first, outcome(first, true, .3)).wear, .3); assert.equal(settle(first, outcome(first, true, .01)).wear, LEAST)
  assert.ok(arrive(first, goalOf(first)!) < 1)
})
test('a lost battle costs a spare core and opens the ways again; without one it is over', () => {
  const run = toBattle(5, 1), once = settle(run, outcome(run, false))
  assert.equal(once.phase, 'map'); assert.equal(once.spare, 0); assert.equal(once.at, null); assert.equal(once.news, 'spare'); assert.equal(once.boosts.length, 0)
  const retry = travelTo(once, run.goal!), a = orderOf(run)!, b = orderOf(retry)!
  assert.notEqual(a.seed, b.seed, 'another try is another battle')
  const end = settle(retry, outcome(retry, false)); assert.equal(end.phase, 'over'); assert.equal(end.result, 'lost'); assert.equal(end.last!.won, false)
})
test('the chest makes a voyage unofficial, and the book counts each voyage once', () => {
  const empty: Book = { runs: 0, wins: 0, bestNode: 0, races: { human: 0, swarm: 0, radiant: 0, dark: 0, meteor: 0 }, hardest: 0, log: [] }
  const { run } = drive(makeRun('dark', 3, 12, 12), n => n - 1), log = logOf(run), once = enter(empty, log)
  assert.deepEqual([once.runs, once.wins, once.races.dark, once.hardest, once.bestNode], [1, 1, 1, 4, STEPS[3].columns]); assert.equal(enter(once, log), once)
  const start = toBattle(), marked = settle(start, outcome(start, true, .9, { chest: true })); assert.equal(marked.official, false)
  const cheat = enter(once, { ...logOf({ ...run, official: false }), id: 'x' }); assert.deepEqual([cheat.runs, cheat.wins, cheat.log.length], [2, 1, 2])
  let many = empty; for (let k = 0; k < 30; k++) many = enter(many, { ...log, id: 'n' + k, at: k }); assert.equal(many.log.length, 20); assert.equal(many.runs, 30); assert.equal(many.log[0].at, 29)
  for (const id of Object.keys(run.tally.units)) assert.ok(unitById.has(id))
})
test('a stop where a battle was lost stays within reach, and counts as passed only once it is won', () => {
  const run = toBattle(5, 1), lost = run.goal!, once = settle(run, outcome(run, false)), how = standings(once)
  assert.equal(how(lost), 'next', 'it can be tried again'); assert.equal(reached(once), 0); assert.deepEqual(walked(once.path), [])
  for (const id of nextStops(once.route, null)) assert.equal(how(id), 'next', 'the other ways are open too')
  const again = travelTo(once, lost); assert.equal(standings(again)(lost), 'next'); for (const id of nextStops(once.route, null)) assert.notEqual(standings(again)(id), 'lost', 'another loss would lead back to them')
  const won = settle(again, outcome(again, true)), on = take(won, null)
  assert.equal(on.phase, 'map'); assert.equal(standings(on)(lost), 'passed'); assert.equal(reached(on), 1); assert.equal(on.path.length, 2)
  assert.deepEqual(visits(on.path).map(o => [o.id, o.won, o.losses]), [[lost, true, 1]], 'shown once, as it ended')
  for (const id of nextStops(once.route, null)) if (id !== lost) assert.equal(standings(on)(id), 'lost')
  assert.equal(standings(on)(on.route.finale && on.route.stops[on.route.stops.length - 1].id), 'open')
})
test('a lost friendly costs nothing and the voyage goes on from there', () => {
  const kinds = EVENTS.filter(o => o.options.some(v => v.brawl?.gentle)); assert.ok(kinds.length)
  let met = 0
  for (let seed = 1; seed < 400 && met < 3; seed++) {
    const fresh = makeRun('human', 2, seed, seed), stop = fresh.route.stops.find(o => kinds.some(v => v.id === o.what) && o.col > 0); if (!stop) continue
    const before = fresh.route.stops.find(o => o.to.includes(stop.id))!, event = eventById.get(stop.what!)!, there = travelTo({ ...fresh, at: before.id }, stop.id), fight = proceed(decide(there, event.options.findIndex(o => o.brawl?.gentle)))
    assert.equal(fight.phase, 'fight'); const after = settle(fight, outcome(fight, false)); met++
    assert.deepEqual([after.phase, after.at, after.spare, after.wear, after.news], ['map', stop.id, fight.spare, fight.wear, 'friendly'])
    assert.equal(reached(after), stop.col + 1); assert.equal(walked(after.path).pop()!.id, stop.id); assert.equal(standings(after)(stop.id), 'passed')
  }
  assert.equal(met, 3)
})
test('why it ended is told with the damage to troops and buildings together, towers included', () => {
  const run = toBattle(5, 4), foe = goalOf(run)!.foe, report = outcome(run, false), units = raceById.get(foe)!.units, tower = raceById.get(foe)!.builds.find(o => o.role === 'rapid')!
  const told = (score: Partial<SideReport>) => { const end = settle(run, { ...report, sides: [report.sides[0], { ...side(foe, .7), ...score }] }); assert.equal(end.phase, 'over'); return whyOf(logOf(end)) }
  const mark = { made: 9, lost: 0, kills: 0 }, razed = told({ units: [{ id: units[0].id, ...mark, harm: 0, siege: 5200 }], towers: [] })
  assert.match(razed.zh, /5\.20?k/); assert.doesNotMatch(razed.zh, /打出 0 /); assert.match(razed.en, /5\.20?k/)
  const mixed = told({ units: [{ id: units[1].id, ...mark, harm: 900, siege: 700 }], towers: [{ id: tower.id, ...mark, harm: 7000, siege: 0 }] })
  assert.ok(mixed.zh.includes(tower.name.zh) && mixed.zh.includes(unitById.get(units[1].id)!.name.zh), mixed.zh)
  assert.doesNotMatch(told({ units: [], towers: [] }).zh, /伤害/)
})
test('the words of a formation name the numbers of its battle, and guards stand at every core that is said to have them', () => {
  for (const elite of ELITES) if (elite.mission?.kind === 'places') for (const text of [elite.tip.zh, elite.tip.en]) { assert.ok(text.includes(String(elite.mission.count))); assert.ok(text.includes(String(elite.mission.seconds))) }
  STEPS.forEach((step, n) => { const run = makeRun('human', n, 21, 21); for (const stop of run.route.stops.filter(o => FIGHTS.has(o.kind))) { const foe = fieldOf({ ...run, goal: stop.id, phase: 'fight' }, stop).config.sides[1], at = stop.col / (step.columns - 1), own = stop.kind === 'elite' && eliteById.get(stop.what!)!.foe.ready?.some(o => o.role === 'rapid'), due = own ? 1 : Math.round(step.guard[0] + (step.guard[1] - step.guard[0]) * at) + Number(stop.kind === 'finale'); assert.ok((foe.ready ?? []).filter(o => o.role === 'rapid').length >= due, `${step.id} ${stop.id}`) } })
})
test('after a battle the way leads back to the voyage, and an old save says that it no longer counts', () => {
  const shelf = new Map<string, string>(); (globalThis as { localStorage?: unknown }).localStorage ??= { getItem: (k: string) => shelf.get(k) ?? null, setItem: (k: string, v: string) => { shelf.set(k, v) }, removeItem: (k: string) => { shelf.delete(k) } }
  const run = toBattle(9), report = { ...outcome(run, true) } as unknown as Report
  const watch = (o: Report) => travel(o, undefined as never)
  commit(run); watch(report); const after = current()!
  assert.equal(after.phase, 'boost'); assert.deepEqual([onward(report)!.to, onward(report)!.name.en], [{ page: 'expedition' }, 'Choose a boost'])
  watch(report); assert.deepEqual(current(), after, 'settling twice does nothing')
  const old = { ...report, id: 'again' } as Report; watch(old); assert.deepEqual(current(), after); assert.match(onward(old)!.name.zh, /不计入/)
  assert.equal(leftWith(old), null, 'an old save has nothing to say about the core')
  forget(); assert.equal(onward(report)!.name.en, 'To the expedition'); assert.equal(leftWith(report), null)
  // The report shows the core as the battle ended. Where the voyage goes on with another one, it has to say so.
  for (const [end, leaves] of [[1, run.wear], [.3, .3], [.01, LEAST]]) { const told = { ...outcome(run, true, end) } as unknown as Report; commit(run); watch(told); assert.equal(leftWith(told), leaves); assert.equal(leftWith({ ...told, won: false }), null) }
  assert.ok(run.wear < 1); forget()
})
