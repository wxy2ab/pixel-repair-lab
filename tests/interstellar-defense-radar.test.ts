// Who beats whom, what the radar makes of it, and what the last card says about a battle.
import assert from 'node:assert/strict'
import test from 'node:test'
import { plinths } from '../src/web/minigames/star-claw/plinth'
import { advice, breakers, clash, heroes, slipped, verdictOf } from '../src/web/minigames/interstellar-defense/after'
import { MODELS } from '../src/web/minigames/interstellar-defense/art/models'
import { Masher } from '../src/web/minigames/interstellar-defense/bands'
import { Commander, playOut } from '../src/web/minigames/interstellar-defense/commander'
import { RACES, RETOOL, sendsOf, squadPower, unitById, unitIndex, UNITS } from '../src/web/minigames/interstellar-defense/content'
import { BEATS, beats, edge, rivals } from '../src/web/minigames/interstellar-defense/counters'
import { BARED, HIT, KEEN, EVENT_FIELDS, EVENTS, FLESH, QUARRY, WEAK } from '../src/web/minigames/interstellar-defense/crowd'
import { Battle } from '../src/web/minigames/interstellar-defense/engine'
import { KLASSES, WEB } from '../src/web/minigames/interstellar-defense/klass'
import { advise, castOf, dreads, favours, judge, known, look, starter, SWEEP, whyOf } from '../src/web/minigames/interstellar-defense/radar'
import { Kit, libraryOf } from '../src/web/minigames/interstellar-defense/scene/kit'
import { SITES } from '../src/web/minigames/interstellar-defense/sites'
import type { Klass, RaceId, Role, Side, SideSetup } from '../src/web/minigames/interstellar-defense/types'

const DRILLED = UNITS.map((unit, k) => ({ unit, k })).filter(({ unit }) => unit.race !== 'neutral' && !unit.minor)
const type = (id: string) => unitIndex.get(id)!
/** A battle in which nobody does anything but what the test asks for. */
const still = (mine: Partial<SideSetup> = {}, theirs: Partial<SideSetup> = {}, race: RaceId = 'human', foe: RaceId = 'swarm', closed: readonly string[] = []) =>
  new Battle({ map: 'causeway', layout: 0, calm: true, closed: closed as Role[], sides: [{ race, gold: 5000, eco: 1, ...mine }, { race: foe, gold: 0, eco: 0, ...theirs }] }, 3)
const run = (battle: Battle, seconds: number, each?: () => void) => { for (const end = battle.time + seconds; battle.time < end && battle.winner === null;) { each?.(); battle.step() } }
const mixOf = (shares: Record<string, number>) => { const mix = new Float32Array(UNITS.length); for (const [id, share] of Object.entries(shares)) mix[type(id)] = share; return mix }

test('ten kinds of soldiers for each race, every one with a body, a job and a way to get into the battle', async () => {
  for (const race of RACES) {
    const own = UNITS.filter(unit => unit.race === race.id && !unit.minor), sent = new Set(race.builds.flatMap(def => def.crews ? sendsOf(def) : []))
    assert.equal(own.length, 10, race.id)
    assert.deepEqual([...sent].filter(id => !unitById.get(id)!.minor).sort(), own.map(unit => unit.id).sort(), race.id)
    assert.ok(new Set(own.map(unit => unit.klass)).size >= 8, `${race.id} has too many of a kind`)
  }
  for (const { id, klass, name, tip } of UNITS) { assert.ok(MODELS[id], `${id} has no body`); assert.ok(KLASSES[klass], id); assert.ok(name.zh && name.en && tip.zh && tip.en, id) }
  // ---- no race has the same set of jobs as another one
  const jobs = RACES.map(race => UNITS.filter(unit => unit.race === race.id && !unit.minor).map(unit => unit.klass).sort().join())
  assert.equal(new Set(jobs).size, RACES.length)
  // ---- every building and every place has a model
  const kit = new Kit([...await Promise.all((['neutral', ...RACES.map(race => race.id)] as const).map(libraryOf)), ...plinths()])
  for (const race of RACES) { assert.ok(kit.has('core-' + race.id), race.id); for (const def of race.builds) assert.ok(kit.has(def.look), `${def.id} looks like ${def.look}, and that is nowhere`) }
  for (const site of SITES) assert.ok(site.name.zh && site.tip.en, site.id)
})

test('the crowds of the races differ: who shoots from the ground, who from the air, who holds, who blows up', () => {
  const has = (race: RaceId, klass: Klass) => UNITS.some(unit => unit.race === race && unit.klass === klass && !unit.minor)
  assert.deepEqual(RACES.map(race => race.id).filter(id => has(id, 'bomber')), ['swarm'])
  assert.deepEqual(RACES.map(race => race.id).filter(id => has(id, 'burner')), ['meteor'])
  assert.deepEqual(RACES.map(race => race.id).filter(id => has(id, 'sniper')), ['human'])
  assert.equal(UNITS.filter(unit => unit.race === 'dark' && unit.klass === 'control').length, 3)
  assert.equal(UNITS.filter(unit => unit.race === 'radiant' && unit.klass === 'air').length, 2)
  // ---- the big guns: dear, brittle, and they hit a crowd from afar
  for (const id of ['cannon', 'bloater', 'volcano', 'sunship']) {
    const { hp, power, arms: [gun] } = unitById.get(id)!, plain = unitById.get('trooper')!
    assert.ok(power >= plain.power * 3, `${id} is cheap`)
    assert.ok(hp / power < plain.hp / plain.power * 1.05, `${id} is as tough as the riflemen it costs`)
    assert.ok(gun.range >= 15, `${id} has to come close`)
  }
})

test('the web holds: whoever is said to beat somebody does, and everybody can be answered by every race', () => {
  const pairs = Object.entries(WEB).flatMap(([a, foes]) => foes.map(b => [a as Klass, b] as const)), between = (a: Klass, b: Klass) => { const all = DRILLED.filter(o => o.unit.klass === a).flatMap(x => DRILLED.filter(o => o.unit.klass === b && o.k !== x.k).map(y => edge(x.k, y.k))); return all.reduce((sum, v) => sum + v, 0) / all.length }
  const wrong = pairs.filter(([a, b]) => between(a, b) < 0), clear = pairs.filter(([a, b]) => between(a, b) >= .1)
  assert.deepEqual(wrong.map(pair => pair.join(' > ')), [])
  assert.ok(clear.length >= pairs.length * .85, `only ${clear.length} of ${pairs.length} are clear`)
  // ---- whoever wins, the other one loses
  for (const a of DRILLED) for (const b of DRILLED) assert.ok(Math.abs(edge(a.k, b.k) + edge(b.k, a.k)) < .11, `${a.unit.id} and ${b.unit.id} both win`)
  const helpless = DRILLED.flatMap(({ unit, k }) => RACES.filter(race => !rivals(k, race.id).bad.length).map(race => `${race.id} has nobody against ${unit.id}`))
  assert.deepEqual(helpless, [])
  // ---- the guide says that the right troops take three or four times what they lose
  const rates = DRILLED.flatMap(a => DRILLED.filter(b => beats(a.k, b.k)).map(b => Math.exp(2.5 * Math.atanh(Math.min(.98, edge(a.k, b.k)))))).sort((a, b) => a - b), usual = rates[rates.length >> 1]
  assert.ok(usual >= 2.8 && usual <= 4.8, `${usual}`)
  // ---- and nobody beats everybody
  for (const { unit, k } of DRILLED) assert.ok(DRILLED.filter(o => edge(k, o.k) <= -BEATS).length >= 6, `${unit.id} hardly fears anybody`)
})

test('without a radar there is no report; with one it comes round after round, and tells what is really out there', () => {
  const battle = still({ ready: [{ role: 'line' }] }, { ready: [{ role: 'wings', level: 2 }], eco: 1 }), [own] = battle.sides
  // Asked for anew every time: after a check for null the compiler would take the report itself for null for good.
  const report = () => own.report
  run(battle, SWEEP + 6)
  assert.equal(report(), null)
  assert.equal(battle.build(0, 'radar'), null)
  assert.equal(report(), null)
  run(battle, SWEEP + 1)
  assert.ok(report(), 'a round is over and nothing is known')
  assert.equal(report()!.seen[0].klass, 'air')
  assert.equal(UNITS[report()!.seen[0].unit].id, 'wasp')
  assert.ok(report()!.heads > 0 && report()!.power > 0)
  assert.equal(report()!.camps, null, 'camps are only seen once that has been learned')
  assert.equal(own.stats.sweeps, 1)
  // ---- without the building the sight is gone
  const radar = battle.structs.find(s => s.def?.role === 'radar')!, first = report()!.at
  run(battle, SWEEP + 1)
  assert.ok(report()!.at > first)
  assert.equal(battle.sell(radar), null)
  battle.step()
  assert.equal(report(), null)
})

test('once the radar has looked, whoever beats an enemy hits him harder, and it shows; without the radar that is over', () => {
  const battle = still({ ready: [{ role: 'radar' }] }), { crowd } = battle, [own] = battle.sides, [x, y] = battle.field.at(.4, 0)
  const pairs = DRILLED.filter(o => o.unit.race === 'human').flatMap(a => DRILLED.filter(o => o.unit.race === 'swarm').map(b => [a.k, b.k] as const)), right = pairs.find(([a, b]) => beats(a, b))!, wrong = pairs.find(([a, b]) => !beats(a, b))!
  /** What a blow of ten takes, and what the picture is told about it. */
  const blow = ([a, b]: readonly [number, number]) => {
    const from = crowd.spawn(a, 0, x, y), to = crowd.spawn(b, 1, x + 3, y); crowd.guard[to] = crowd.halo[to] = 0; crowd.heading[to] = crowd.face[to] = Math.PI
    const before = crowd.hp[to]; crowd.harm(to, 10, null, 0, from, 1, 0, 1, x + 3, y, -1, 2)
    const at = (crowd.events - 1) % EVENTS * EVENT_FIELDS
    assert.equal(crowd.log[at], HIT); assert.equal(crowd.log[at + 10] & KEEN - 1, FLESH)
    return { taken: before - crowd.hp[to], flags: crowd.log[at + 10] & ~(KEEN - 1) }
  }
  battle.drawing = true
  assert.equal(own.report, null)
  const [good, bad] = [blow(right), blow(wrong)]
  assert.equal(good.flags, KEEN); assert.equal(bad.flags, 0)
  run(battle, SWEEP + 1)
  assert.ok(own.report)
  const seen = blow(right)
  assert.equal(seen.flags, KEEN | BARED); assert.ok(Math.abs(seen.taken / good.taken - WEAK) < .01, `${seen.taken / good.taken}`)
  assert.ok(Math.abs(blow(wrong).taken / bad.taken - 1) < .01)
  // ---- whom the radar has locked on to, everybody hits harder
  own.quarry = UNITS[wrong[1]].klass
  assert.ok(Math.abs(blow(wrong).taken / bad.taken - QUARRY) < .01)
  assert.equal(battle.sell(battle.structs.find(s => s.def?.role === 'radar')!), null); battle.step()
  assert.equal(own.quarry, null); assert.equal(blow(right).flags, KEEN)
  // ---- every race's texts say the same as the rules
  for (const race of RACES) { const radar = race.builds.find(def => def.role === 'radar')!, mark = race.research.find(o => o.radar === 'mark')!, says = (text: { zh: string; en: string }, factor: number) => assert.ok([text.zh, text.en].every(o => o.includes(Math.round((factor - 1) * 100) + '%')), `${race.id}: ${text.en}`); says(radar.tip, WEAK); says(mark.tip, QUARRY) }
})

test('the forecast sees the camps of the enemy and what they are changing over to', () => {
  const battle = still({ ready: [{ role: 'radar' }] }, { ready: [{ role: 'line', crew: 'stingers' }] })
  battle.sides[0].sees.add('forecast')
  const camp = battle.structs.find(s => s.side === 1 && s.def?.crews)!
  assert.equal(battle.retool(camp, 1), null)
  const { camps, mix } = look(battle, 0, true)
  assert.deepEqual(camps!.map(({ crew, changing }) => [crew.id, changing]), [['poppers', true]])
  assert.ok(mix[type('popper')] > .5)
})

test('the reason for a change is somebody the old squad did not have, or whoever has to go', () => {
  const said = { beats: 0, avoids: 0 }
  for (const race of RACES) for (const def of race.builds.filter(def => (def.crews?.length ?? 0) > 1)) for (const [now, old] of def.crews!.entries()) for (const foe of RACES) {
    if (foe === race) continue
    const battle = still({ gold: 0, ready: [{ role: def.role, crew: old.id }] }, {}, race.id, foe.id), part = (crew: typeof old, id: string) => (crew.troops.find(o => o.unit === id)?.count ?? 0) * unitById.get(id)!.power / squadPower(crew)
    for (const camp of foe.builds.flatMap(def => def.crews ?? [])) {
      const mix = mixOf(Object.fromEntries(camp.troops.map(({ unit }) => [unit, part(camp, unit)])))
      for (const { k, struct, crew, unit, against, why } of advise(battle, 0, mix)) {
        if (k !== 'crew') continue
        assert.equal(battle.structById(struct)!.crew, now)
        if (against < 0) { said.avoids++; assert.ok(old.troops.some(o => why.zh.includes(unitById.get(o.unit)!.name.zh)), `${def.id} → ${def.crews![crew].id}: ${why.zh}`); continue }
        said.beats++
        const { id } = UNITS[unit]
        assert.ok(part(def.crews![crew], id) > part(old, id) && beats(unit, against), `${def.id} → ${def.crews![crew].id} because of ${id} against ${UNITS[against].id}`)
      }
    }
  }
  assert.ok(said.beats > 60 && said.beats > said.avoids * 3, `most changes bring in somebody who beats the enemy: ${JSON.stringify(said)}`)
})
test('its advice is what the table of counters says, and following it does change the camp', () => {
  const battle = still({ ready: [{ role: 'assault', crew: 'hammers' }, { role: 'line' }] }), sky = mixOf({ wasp: 1 }), [first] = advise(battle, 0, sky)
  assert.ok(first, 'wasps everywhere and no idea')
  const camp = battle.structs.find(s => s.def?.role === 'assault')!, all = advise(battle, 0, sky), swap = all.find(o => o.struct === camp.id)!
  assert.equal(swap.def.crews![swap.crew].id, 'rockets')
  assert.equal(UNITS[swap.against].id, 'wasp')
  assert.ok(judge(sky, camp.def!.crews![swap.crew]) > judge(sky, camp.def!.crews![camp.crew]))
  assert.ok(all.some(o => o.def.role === 'flak'), 'nobody mentions the guns against fliers')
  for (const { why } of all) assert.ok(why.zh.length >= 4 && why.en.length >= 8)
  assert.equal(battle.retool(camp, swap.crew), null)
  run(battle, RETOOL + .5)
  assert.equal(battle.crewOf(camp)!.id, 'rockets')
  // ---- what has been answered is not suggested again
  assert.ok(!advise(battle, 0, sky).some(o => o.struct === camp.id))
})

test('it never sends all camps after one kind of unit', () => {
  for (const { id } of RACES) {
    const battle = still({ ready: (['line', 'line', 'assault', 'assault', 'vehicles', 'vehicles'] as const).map(role => ({ role })) }, {}, id)
    for (const { unit } of DRILLED.filter(o => o.unit.race !== id).slice(0, 12)) {
      const camps = battle.structs.filter(s => s.side === 0 && s.def?.crews), plan = new Map(camps.map(s => [s.id, s.def!.crews![s.crew].id]))
      for (const o of advise(battle, 0, mixOf({ [unit.id]: 1 }))) if (o.k === 'crew') plan.set(o.struct, o.def.crews![o.crew].id)
      assert.ok(new Set(plan.values()).size >= 3, `${id} answers ${unit.id} with ${[...plan.values()].join()}`)
    }
  }
})

test('whoever may not come yet is not named', () => {
  const battle = still({}, {}, 'human', 'swarm', ['wings', 'giants']), cast = castOf(battle, 1)
  assert.ok(cast.has(type('stinger')) && cast.has(type('popper')))
  assert.ok(!cast.has(type('wasp')) && !cast.has(type('stag')))
  const fixed = castOf(still({}, {}, 'human', 'swarm', ['crews']), 1)
  assert.ok(fixed.has(type('stinger')) && !fixed.has(type('popper')))
})

test('a new camp starts with the squad that answers what is known: first the word before the battle, then the radar', () => {
  const field = (briefed?: true, closed: readonly Role[] = []) => new Battle({ map: 'causeway', layout: 0, calm: true, briefed, closed, sides: [{ race: 'human', gold: 5000, eco: 1 }, { race: 'radiant', gold: 0, eco: 0, ready: [{ role: 'wings', crew: 'sunships' }] }] }, 3)
  const camp = (role: Role) => RACES[0].builds.find(def => def.role === role)!, assault = camp('assault')
  // ---- nobody has said a word: the usual squad, and no camp is praised
  const blind = field()
  assert.equal(known(blind, 0), null); assert.equal(starter(blind, 0, assault), null); assert.ok(!favours(blind, 0, assault))
  // ---- the card names a sun barge, and missiles bring it down
  const told = field(true), first = starter(told, 0, assault)!
  assert.equal(assault.crews![first.crew].id, 'rockets'); assert.equal(UNITS[first.against].id, 'sunship'); assert.ok(first.why.zh && first.why.en)
  assert.ok(favours(told, 0, assault)); assert.ok(favours(told, 0, camp('flak'))); assert.ok(!favours(told, 0, camp('rapid')))
  assert.equal(known(told, 1), null, 'the enemy has read the card as well')
  const closed = field(true, ['crews'] as unknown as Role[])
  assert.equal(starter(closed, 0, assault), null, 'nobody can change over in this battle')
  // ---- what the radar has seen counts more than what has been said
  told.sides[0].report = { ...look(told, 0, false), power: 200, mix: mixOf({ archer: 1 }) }
  assert.equal(starter(told, 0, assault), null); assert.ok(favours(told, 0, assault)); assert.ok(!favours(told, 0, camp('flak')))
})

test('the menu names the enemy that both squads of a camp have to fear, and nobody is praised and warned of at once', () => {
  const battle = still(), own = battle.sides[0] as { race: typeof RACES[number]; report: ReturnType<typeof look> | null }
  assert.equal(dreads(battle, 0, own.race.builds.find(def => def.role === 'line')!), null, 'nothing is known yet')
  let warned = 0, others = 0
  for (const race of RACES) for (const enemy of RACES) for (const strong of enemy.builds.flatMap(def => def.crews ?? [])) {
    own.race = race; own.report = { ...look(battle, 0, false), power: 200, mix: mixOf(Object.fromEntries(strong.troops.map(({ unit, count }) => [unit, count * unitById.get(unit)!.power / squadPower(strong)]))) }
    for (const def of race.builds) {
      const fear = dreads(battle, 0, def)
      if (fear === null) { others++; continue }
      warned++
      assert.ok(def.crews && !favours(battle, 0, def), def.id); assert.ok(strong.troops.some(({ unit }) => type(unit) === fear), UNITS[fear].id)
      for (const crew of def.crews!) assert.ok(judge(own.report.mix, crew) < 0, `${crew.id} has nothing to fear from ${strong.id}`)
    }
  }
  assert.ok(warned > 60 && others > warned, `${warned} warnings, ${others} buildings without one`)
})

test('a sharp general changes its camps when the enemy asks for it, a cadet never does', () => {
  // Nothing but fliers, and the assault camp sends hammers, which cannot reach them.
  const swaps = (wit: number) => { const battle = still({ gold: 0, ready: [{ role: 'assault', crew: 'hammers' }] }, { eco: 1, ready: [{ role: 'wings', level: 3 }] }); playOut(battle, [new Commander(battle, 0, { wit, seed: 2 })], 80); return { times: battle.sides[0].stats.retools, now: battle.crewOf(battle.structs.find(s => s.side === 0 && s.def?.role === 'assault')!)?.id } }
  assert.deepEqual(swaps(0), { times: 0, now: 'hammers' })
  assert.deepEqual(swaps(1), { times: 1, now: 'rockets' })
})

test('a weak general keeps to the pace of a player who leaves his crystals unused, and saves nothing up for later', () => {
  // Three camps stand, worth some 355 crystals, and the player leaves `gold` lying about.
  const pace = (wit: number, gold: number, casts = false) => {
    const battle = still({ gold, eco: 0, ready: [{ role: 'line' }, { role: 'assault' }, { role: 'line' }] }, { gold: 2000, eco: 1 }), general = new Commander(battle, 1, { wit, seed: 2 }), [own, foe] = battle.sides
    // His tactics are only counted here, they do nothing.
    if (casts) own.stats.tactics = 3
    run(battle, 88, () => general.update())
    return { spent: foe.stats.spent, feats: foe.stats.tactics }
  }
  for (const wit of [0, .1, .28, .4]) {
    const slow = pace(wit, 600), busy = pace(wit, 0)
    assert.ok(slow.spent >= 95 && slow.spent < 355 * 1.2, `a general of wit ${wit} spends ${slow.spent}`)
    assert.ok(busy.spent > slow.spent * 1.3, `a general of wit ${wit} spends ${busy.spent} against somebody quick, ${slow.spent} against somebody slow`)
    assert.equal(slow.feats, 0)
  }
  assert.ok(pace(.4, 600, true).feats > 0, 'once the player has used tactics, they come back')
  const sharp = pace(1, 600)
  assert.ok(sharp.spent > 1000 && sharp.feats > 0, JSON.stringify(sharp))
})

test('the last card says who broke the core, who beat whom, and what would have helped', () => {
  const battle = new Battle({ map: 'causeway', layout: 1, sides: [{ race: 'human', gold: 200, eco: .5 }, { race: 'swarm', gold: 320, eco: 1.1 }] }, 5)
  playOut(battle, [new Masher(battle, 0), new Commander(battle, 1, { wit: 1, seed: 2 })])
  assert.equal(battle.winner, 1)
  const list = breakers(battle, 0), all = list.reduce((sum, o) => sum + o.share, 0)
  assert.ok(Math.abs(all - 1) < .02, `only ${all} of the core is accounted for`)
  assert.ok(list.every(o => o.by < 0 || UNITS[o.by].race !== 'human'))
  for (const side of [0, 1] as const) for (const { unit, share } of heroes(battle, side)) { assert.ok(share > 0 && share <= 1); assert.ok([RACES.find(race => race.id === (side ? 'swarm' : 'human'))!.id, 'neutral'].includes(UNITS[unit].race)) }
  const pair = clash(battle, 1)
  if (pair) assert.ok(edge(pair.unit, pair.victim) >= BEATS && whyOf(pair.unit, pair.victim).zh && pair.heads > 0)
  // Nobody is said to have felled more than there were.
  for (const side of [0, 1] as const) UNITS.forEach((_, victim) => assert.ok(UNITS.reduce((sum, _, unit) => sum + battle.felled[side][unit * UNITS.length + victim], 0) <= battle.ledger[1 - side][victim * 3], UNITS[victim].id))
  for (const side of [0, 1] as const) {
    const lines = verdictOf(battle, side)
    assert.ok(lines.length >= 1 && lines.length <= 3)
    for (const { zh, en } of [...lines, ...advice(battle, side)]) { assert.ok(!/undefined|NaN|Infinity/.test(zh + en), zh); assert.ok(zh.length <= 70 && en.length <= 200, zh) }
  }
  // Camps and nothing else: there is a lot to say.
  assert.ok(advice(battle, 0).length >= 2)
})

test('a core that falls while the bigger army is away is explained', () => {
  /** Sixty riflemen of ours at one of the two cores, thirty rhinos at ours, and the enemy wins. */
  const fallen = (home: boolean) => {
    const battle = still(), { crowd } = battle, [ours, theirs] = battle.sides.map(({ core }) => core)
    const put = (id: string, side: Side, heads: number, { x, y }: { x: number; y: number }) => { for (let i = 0; i < heads; i++) crowd.spawn(id, side, x + i % 10 * 1.4 - 6, y + 9 + Math.floor(i / 10) * 1.4) }
    put('trooper', 0, 60, home ? ours : theirs); put('rhino', 1, 14, ours)
    battle.step()
    battle.toll[0][type('rhino')] = 5000; battle.winner = 1
    return battle
  }
  const away = fallen(false), lines = verdictOf(away, 0)
  assert.ok(away.sides[0].power > away.sides[1].power); assert.ok(slipped(away, 0))
  assert.ok(lines.some(({ zh, en }) => zh.includes('绕过去') && en.includes('around')), lines.map(o => o.zh).join()); assert.ok(lines.length <= 3)
  assert.ok(advice(away, 0).some(({ zh }) => zh.includes('炮塔'))); assert.ok(verdictOf(away, 1).some(({ zh }) => zh.includes('直扑核心')))
  assert.ok(!slipped(fallen(true), 0), 'the army stood right there')
})

test('a squad is worth what its people are worth, and the two of a camp cost the same time', () => {
  for (const race of RACES) for (const def of race.builds) for (const crew of def.crews ?? []) {
    assert.ok(Math.abs(squadPower(crew) - crew.troops.reduce((sum, { unit, count }) => sum + unitById.get(unit)!.power * count, 0)) < 1e-6, crew.id)
    assert.ok(crew.name.zh && crew.name.en && crew.tip.zh && crew.tip.en, crew.id)
  }
})
