// Achievements about holding the gate and about the places around the battlefield, A36 to A50. Every one of them in a scene that just meets
// it, and in scenes that stop just short.
import assert from 'node:assert/strict'
import { GUARD, RAID } from '../src/web/minigames/interstellar-defense/crowd'
import type { SiteKind } from '../src/web/minigames/interstellar-defense/types'
import { ALL } from '../src/web/minigames/interstellar-defense/plan'
import { Session } from '../src/web/minigames/interstellar-defense/session'
import { planOf } from '../src/web/minigames/interstellar-defense/tasks'
import { summaryOf } from '../src/web/minigames/interstellar-defense/honours/laurels'
import { again, around, pair, stage, STEP, type Setup, type Stage } from './interstellar-defense-honours-stage'

// ---- the gate itself, which is charged after eight seconds here
const gate = (more: Setup = {}) => stage({ ...more, config: { hold: 8, ...more.config } })
/** The step in which it is full, and a battle in which so many steps are missing until then. */
const FULL = gate().run(9).battle.ticks
const until = (steps: number, s = gate()) => s.run((FULL - steps - s.battle.ticks) * STEP)

pair('A36', () => { const s = until(1); assert.ok(!s.session.over && !s.earned('A36')); const t = again(s).run(STEP); assert.equal(t.ledger.ending, 'hold'); assert.ok(t.has('gates', 'human')); return t }, {
  'one step is missing': () => until(1),
  'the enemy core falls one step earlier': () => { const s = until(2).win(); assert.equal(s.ledger.ending, 'core'); return s.run(1) },
  'the own core falls in the very last step': () => { const s = until(1).lose(); assert.equal(s.battle.ticks, FULL); return s },
})

pair('A37', [() => until(0), () => { const s = gate(); return until(0, s.give({ k: 'sell', s: s.built('barracks').id })) }], {
  'a building was lost': () => { const s = gate(); s.battle.batter(s.built('barracks'), 1e9, 1); return until(0, s) },
  'it was lost and put up again': () => { const s = gate(); s.battle.batter(s.built('barracks'), 1e9, 1); s.built('barracks'); return until(0, s) },
  'the enemy core falls before the gate is charged': () => until(2).win(),
})

pair('A38', () => until(1).core(.2).run(STEP), {
  'a little more is left': () => until(1).core(.21).run(STEP),
  'it had been that low, but is whole again': () => until(20).core(.1).run(STEP).core(.5).run(1),
  'nothing is left': () => until(1).core(.2).lose(),
})
pair('A39', () => until(0).has('gates', 'human'), { 'the enemy core was broken instead': () => until(2).win().has('gates', 'human'), 'the own core falls first': () => until(2).lose().has('gates', 'human') })

// ---- places
const ORE = 2, crater = { map: 'crater' }
const place = (s: Stage, kind: SiteKind, nth = 0) => { const site = s.site(kind, nth); assert.ok(site, `there is ${kind} on this map`); return site.index }

pair('A40', () => { const s = stage(), site = s.raiders(place(s, 'ore'), 0); s.run(7.6); assert.ok(!s.earned('A40')); const t = again(s); t.run(1); assert.equal(t.contest.sites[site.index].owner, 0); return t }, {
  'it has been ours from the start': () => stage({ mine: { holds: [{ kind: 'ore' }] } }).run(10),
  'it has been ours from the start, was lost and won back': () => { const s = stage({ mine: { holds: [{ kind: 'ore' }] } }), index = s.contest.held(0)[0].index; s.run(STEP).take(index, 1); s.take(index); return s },
  'the enemy takes it': () => { const s = stage(); s.take(place(s, 'ore'), 1); return s },
  'they are not done yet': () => { const s = stage(); s.raiders(place(s, 'ore'), 0); return s.run(7.6) },
  'a turret still stands': () => { const s = stage(); s.take(place(s, 'ore'), 1); const site = s.contest.sites[place(s, 'ore')]; for (let k = 0; k < 3; k++) s.crowd.spawn('aegis', 0, site.x + 3 + k, site.y, RAID, site.index); site.turrets.forEach(turret => { turret.hp = turret.max = 1e9 }); return s.run(12) },
})

pair('A41', () => { const s = stage(); s.take(ORE); s.take(3); assert.ok(!s.earned('A41')); const t = again(s); t.take(4); return t }, {
  'the third one has been ours from the start': () => { const s = stage({ mine: { holds: [{ kind: 'mercs' }] } }), held = s.contest.held(0)[0].index; for (const index of [2, 3, 4].filter(k => k !== held).slice(0, 2)) s.take(index); assert.equal(s.contest.held(0).length, 3); return s },
  'one is lost before the third is won': () => { const s = stage(); s.take(ORE); s.take(3); s.take(ORE, 1); s.take(4); return s },
})

pair('A42', [
  () => { const s = stage(); s.take(ORE); s.take(ORE, 1); assert.ok(!s.earned('A42')); const t = again(s); t.send(ORE); return t },
  () => { const s = stage({ mine: { holds: [{ kind: 'ore' }] } }), { index } = s.contest.held(0)[0]; s.run(STEP).take(index, 1); s.send(index); return s },
  // His own dedicated camps hunt for it, by his own order.
  () => { const s = stage(); s.take(ORE); s.take(ORE, 1); const camp = s.built('barracks'); s.give({ k: 'dedicate', s: camp.id, on: true }).give({ k: 'hunt', site: ORE }).take(ORE); return s },
], {
  'the aide has sent them': () => { const s = stage(); s.take(ORE); s.take(ORE, 1); s.send(ORE, 'aide'); return s },
  'nobody has sent them': () => { const s = stage(); s.take(ORE); s.take(ORE, 1); s.take(ORE); return s },
  'they had been called up before it was lost': () => { const s = stage(); s.take(ORE); s.give({ k: 'send', site: ORE, force: 9 }).take(ORE, 1); s.storm(ORE); return s },
  'it is another place of the same kind': () => { const s = stage(); s.take(ORE); s.take(ORE, 1); s.send(place(s, 'ore', 1)); return s },
  'it had never been ours': () => { const s = stage(); s.take(ORE, 1); s.send(ORE); return s },
})

/** A place is held for so long, and raiders come close to it for a moment. */
const watch = (seconds: number, raid = 60, leave = true) => {
  const s = stage(), site = s.take(ORE)
  site.turrets.forEach(turret => { turret.gun = -1 })
  s.run(raid)
  const foe = s.crowd.spawn('nailer', 1, site.x + 15, site.y, RAID, ORE); s.crowd.enter(foe, 9, 1e9); s.crowd.hp[foe] = 1e6
  s.run(1); if (leave) s.crowd.remove(foe)
  return { s: s.run(seconds - raid - 1), site }
}
pair('A43', () => { const { s } = watch(118); assert.ok(!s.earned('A43')); return again(s).run(3) }, {
  'nobody has ever come for it': () => { const s = stage(); s.take(ORE); return s.run(125) },
  'they are still there': () => watch(125, 60, false).s,
  'it was lost in between': () => { const { s } = watch(100); s.take(ORE, 1); s.take(ORE); return s.run(100) },
  'they came for another place': () => { const s = stage(); s.take(ORE); const foe = s.crowd.spawn('nailer', 1, s.contest.sites[3].x, s.contest.sites[3].y, RAID, 3); s.run(1); s.crowd.remove(foe); return s.run(124) },
})

pair('A44', () => { const s = stage(); s.take(ORE); s.give({ k: 'fortify', site: ORE }).give({ k: 'fortify', site: ORE }); assert.ok(!s.earned('A44')); return again(s).give({ k: 'fortify', site: ORE }) }, {
  'it is at level three': () => { const s = stage(); s.take(ORE); return s.give({ k: 'fortify', site: ORE }).give({ k: 'fortify', site: ORE }).run(1) },
  'it has been ours from the start': () => { const s = stage({ mine: { holds: [{ kind: 'ore' }] } }).run(STEP), [{ index }] = s.contest.held(0); for (let k = 0; k < 3; k++) s.give({ k: 'fortify', site: index }); return s },
  'it was better than level one when it was won': () => { const s = stage({ config: { sky: 'relics' } }); s.take(ORE); assert.equal(s.contest.sites[ORE].level, 2); return s.give({ k: 'fortify', site: ORE }).give({ k: 'fortify', site: ORE }) },
  'it was lost half way': () => { const s = stage(); s.take(ORE); s.give({ k: 'fortify', site: ORE }).give({ k: 'fortify', site: ORE }).take(ORE, 1); s.take(ORE); return s.give({ k: 'fortify', site: ORE }).run(1) },
})

const mercs = () => { const s = stage(), site = s.take(place(s, 'mercs')); site.charge = .999; assert.ok(s.until(() => s.army(0, 'merc').length, 2)); return { s, merc: s.army(0, 'merc')[0] } }
pair('A45', () => { const { s, merc } = mercs(); assert.ok(!s.earned('A45')); const t = again(s); return t.kill(t.put('nailer', 1, 20), merc) }, {
  'they have only come': () => mercs().s.run(5),
  'one of our own soldiers does it': () => { const { s } = mercs(); return s.kill(s.put('nailer', 1, 20), s.put('trooper', 0, 0)) },
  'they work for the enemy': () => { const s = stage(), site = s.take(place(s, 'mercs'), 1); site.charge = .999; assert.ok(s.until(() => s.army(1, 'merc').length, 2)); return s.kill(s.put('trooper', 0, 0), s.army(1, 'merc')[0]) },
  'whoever falls has guarded a place for nobody': () => { const { s, merc } = mercs(); return s.kill(s.put('warder', 2, 20, 0, { duty: GUARD, post: 0 }), merc) },
})

/** A nano cloud that is about to come down, and a wounded soldier. */
const cloud = (side: 0 | 1, hurt: boolean) => { const s = stage(), site = s.take(place(s, 'nano'), side), own = s.put('trooper', side, side ? 40 : -40, 0, { still: true }); if (hurt) s.crowd.hp[own] *= .5; for (const i of s.army(side)) if (i !== own) s.crowd.hp[i] = s.crowd.max[i]; site.charge = .999; return s }
pair('A46', () => { const s = cloud(0, true); assert.ok(!s.earned('A46')); return again(s).run(.5) }, {
  'nobody is wounded': () => cloud(0, false).run(.5),
  'it is the cloud of the enemy': () => cloud(1, true).run(.5),
  'the place is lost in time': () => { const s = cloud(0, true); s.contest.sites[place(s, 'nano')].charge = .5; s.take(place(s, 'nano'), 1); return s.run(20) },
})

const front = (own: boolean) => { const s = stage(own ? {} : { mine: { holds: [{ kind: 'gate' }] } }); if (own) s.take(place(s, 'gate')); else s.run(1); return s }
pair('A47', () => { const s = front(true); s.built('barracks'); assert.ok(!s.earned('A47')); return again(s).run(9) }, {
  'the gate has been ours from the start': () => { const s = front(false); s.built('barracks'); return s.run(9) },
  'nobody has come yet': () => { const s = front(true); s.built('barracks'); return s.run(1) },
  'the gate is lost before they come': () => { const s = front(true); s.take(place(s, 'gate'), 1); s.built('barracks'); return s.run(9) },
  'another gate, ours from the start, lies closer to the enemy': () => {
    const s = front(false), given = s.contest.held(0, 'gate')[0], other = s.contest.sites.find(o => o.def.id === 'gate' && o !== given)!
    s.take(other.index); s.built('barracks')
    // Whichever is closer to the enemy sends them out: only the one we have won counts.
    const { far } = s.battle.field, first = far(1, given.index) < far(1, other.index)
    s.run(9); return first ? s : !s.earned('A47')
  },
})

/** What every kind of place does for whoever holds it: on which map there is one, and how it comes about. */
const HELP: Readonly<Record<Exclude<SiteKind, 'ore'>, readonly [setup: Setup, act: (s: Stage, index: number) => unknown]>> = {
  well: [crater, s => s.run(5.1)], salvage: [{}, s => s.kill(s.put('nailer', 1, 20), s.put('trooper', 0, 0))], arsenal: [{ map: 'glacier' }, s => s.strike(s.put('nailer', 1, 20), s.put('trooper', 0, 0), 5)],
  gate: [{}, s => { s.built('barracks'); s.run(9) }], aegis: [crater, s => s.strike(s.put('trooper', 0, 0), s.put('nailer', 1, 20), 5)],
  pulsar: [{ map: 'anvil' }, (s, index) => { s.contest.sites[index].charge = .999; s.run(.2).strike(s.put('nailer', 1, 20), s.put('trooper', 0, 0), 5) }],
  nano: [{}, (s, index) => { s.crowd.hp[s.put('trooper', 0, 0)] = 5; s.contest.sites[index].charge = .999; s.run(.2) }],
  skygun: [{ map: 'canopy', layout: 4 }, (s, index) => { s.row(8, 'nailer', 1, 0, 1, { still: true, tough: true }); s.contest.sites[index].charge = .999; s.run(3) }],
  mercs: [{}, (s, index) => { s.contest.sites[index].charge = .999; s.run(.2) }], drones: [{}, (s, index) => { s.contest.sites[index].charge = .999; s.run(.2) }], wrecks: [{ map: 'anvil' }, (s, index) => { s.contest.sites[index].charge = .999; s.run(.2) }],
}
const both = (kind: Exclude<SiteKind, 'ore'>, act: boolean) => { const [setup, work] = HELP[kind], s = stage(setup), index = place(s, kind); s.take(index); s.contest.sites[index].charge = 0; if (kind !== 'well') { s.take(place(s, 'ore')); s.run(5.5); assert.ok(!s.earned('A48'), `${kind} has done nothing yet`) } if (act) work(s, index); if (act && kind === 'well') { s.take(place(s, 'ore')); s.run(5.5) } return s }
pair('A48', (Object.keys(HELP) as Exclude<SiteKind, 'ore'>[]).map(kind => () => { const s = both(kind, true); assert.ok(s.earned('A48'), kind); return s }), {
  ...Object.fromEntries((['salvage', 'arsenal', 'aegis', 'pulsar', 'skygun', 'mercs'] as const).map(kind => [`${kind} is held, but has done nothing`, () => both(kind, false)])),
  'both are of the same kind': () => { const s = stage(); s.take(place(s, 'ore')); s.take(place(s, 'ore', 1)); return s.run(8) },
  'the mine has been ours for a moment only': () => { const s = stage(); s.take(place(s, 'mercs')); s.contest.sites[place(s, 'mercs')].charge = .999; s.run(.2); s.take(place(s, 'ore')); return s.run(3) },
  'the second one has been ours from the start': () => { const s = stage({ mine: { holds: [{ kind: 'mercs' }] } }); s.contest.held(0)[0].charge = .999; s.run(1); s.take(place(s, 'ore')); return s.run(8) },
})

/** Mission 65 with so many children walking home; the others are taken for ordinary meteorites. */
const children = (home: number) => {
  const s = around(new Session(planOf(65, 5), 'children'))
  const { battle, crowd, field } = s, [gx, gy] = field.rallyAt(0, -1), core = battle.sides[0].core
  type Child = { state: string; x: number; y: number; escort: { i: number } | null }
  const stars = (s.session.mission as unknown as { children: Child[] }).children
  s.run(280, () => {
    core.hp = core.max
    stars.forEach((child, k) => {
      if (k < home && child.state === 'down') for (let n = 0; n < 3; n++) crowd.spawn('slab', 0, child.x + 2, child.y + n)
      if (child.state === 'walking' && child.escort) { crowd.x[child.escort.i] = gx; crowd.y[child.escort.i] = gy }
    })
    // Nobody is to get in their way here.
    for (const i of s.army(1)) crowd.remove(i)
  })
  return s
}
const saved = (s: Stage) => 'A49' in summaryOf(s.session).proofs
pair('A49', () => { const s = children(3); assert.equal(s.battle.winner, 0); assert.equal(summaryOf(s.session).best.A49, 3); return saved(s) }, {
  'the third one is lost, and the mission is won all the same': () => { const s = children(2); assert.equal(s.battle.winner, 0); assert.equal(summaryOf(s.session).best.A49, 2); return saved(s) },
  'it is another mission': () => { const s = stage(); return saved(s.win()) },
})

pair('A50', [() => { const s = stage(); s.send(ORE); return s.has('places', 'ore') }, () => { const s = stage({ duties: ALL }); s.give({ k: 'duty', duties: { base: false, sites: false, tactics: false, crews: false } }).send(ORE); return s.has('places', 'ore') }], {
  'the aide has sent them': () => { const s = stage(); s.send(ORE, 'aide'); return s.has('places', 'ore') },
  'nobody has sent them': () => { const s = stage(); s.take(ORE); return s.has('places', 'ore') },
  'they were beaten': () => { const s = stage(); s.give({ k: 'send', site: ORE, force: 9 }).run(10); return s.has('places', 'ore') },
})
