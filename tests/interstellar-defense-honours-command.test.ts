// Achievements about pushes and falls, drills, tactics and whole battles, A76 to A90. Every one of them in a scene that just meets it, and
// in scenes that stop just short.
import assert from 'node:assert/strict'
import { DOWN, FLY, GUARD, LIVING, PLUNGE } from '../src/web/minigames/interstellar-defense/crowd'
import { ALL } from '../src/web/minigames/interstellar-defense/plan'
import { RACES } from '../src/web/minigames/interstellar-defense/content'
import type { Owner } from '../src/web/minigames/interstellar-defense/types'
import { again, changed, NONE, pair, stage, STEP, type Scene, type Setup, type Stage } from './interstellar-defense-honours-stage'

const DUMMY = { still: true, tough: true } as const
/** A blow that sends somebody off his feet: from whom, how hard, how high, and in which direction. */
const push = (s: Stage, foe: number, by: number, hard = 14, high = .5, dx = 1, dy = 0) => { s.crowd.strike(foe, 1, hard, high, s.crowd.side[by] as Owner, by, dx, dy); return s }

// ---- one blow, and what follows
/** So many in a row, one behind the other. The first is knocked into the second. */
const column = (n: number, side: 0 | 1 = 0, prey: 0 | 1 = 1) => { const s = stage(), row = Array.from({ length: n }, (_, k) => s.put(prey ? 'nailer' : 'trooper', prey, k * 1.15, 0, { tough: true })); push(s, row[0], s.put(side ? 'saw' : 'hammer', side, -1.4, 0, DUMMY), 14, .12); return { s, row } }
pair('A76', () => { const { s } = column(4); s.until(() => s.crowd.feats.bowled, 2); assert.equal(s.best('A76'), 1); assert.ok(!s.earned('A76')); return again(s).run(1.5) }, {
  'there is nobody left for the second one to run into': () => { const { s } = column(2); s.run(2); assert.equal(s.best('A76'), 1); return s },
  'the enemy has knocked them over himself': () => { const { s } = column(4, 1); s.run(2); assert.ok(s.crowd.feats.bowled > 1); return s },
  'the second one has been struck anew before he hits the third': () => { const { s, row } = column(3); s.until(() => s.crowd.feats.bowled, 2); s.strike(row[1], s.army(0)[0], 1); s.run(2); assert.ok(s.crowd.feats.bowled > 1); return s },
  'our own people fall over each other': () => { const { s } = column(4, 1, 0); s.run(2); assert.ok(s.crowd.feats.bowled > 1); return s },
})

/** How far it is from the middle to the edge of the road there. */
const rim = (s: Stage) => { for (let dy = 0; dy < 60; dy += .25) if (s.field.shore(s.cx, s.cy + dy) > .1) return dy; throw new Error('there is no edge') }
const edge = (by: 0 | 1, prey: 0 | 1 = 1, far = 1.6, hard = 7) => { const s = stage(), dy = rim(s) - far, foe = s.put(prey ? 'nailer' : 'trooper', prey, 0, dy, DUMMY); push(s, foe, s.put(by ? 'saw' : 'hammer', by, 0, dy - 1.5, DUMMY), hard, .3, 0, 1); return { s, foe } }
pair('A77', () => { const { s, foe } = edge(0); s.run(.1); assert.ok(!s.earned('A77')); const t = again(s); assert.ok(t.until(() => t.crowd.act[foe] === PLUNGE, 3)); return t }, {
  'he lands before the edge': () => { const { s, foe } = edge(0, 1, 9); s.run(3); assert.equal(s.crowd.alive[foe], LIVING); assert.equal(s.crowd.feats.brink, 0); return s },
  'one of his own has pushed him': () => { const { s, foe } = edge(1); assert.ok(s.until(() => s.crowd.act[foe] === PLUNGE, 3)); return s },
  'one of ours goes over': () => { const { s, foe } = edge(1, 0); assert.ok(s.until(() => s.crowd.act[foe] === PLUNGE, 3)); return s },
  'our push had come long before': () => { const { s, foe } = edge(0, 1, 1.6, 1); s.run(5.2); push(s, foe, s.put('saw', 1, 0, 0, DUMMY), 7, .3, 0, 1); assert.ok(s.until(() => s.crowd.act[foe] === PLUNGE, 3)); return s },
  'he is dead before he gets there': () => { const { s, foe } = edge(0); s.strike(foe, s.army(0)[0], 1e6).run(3); assert.notEqual(s.crowd.alive[foe], LIVING); return s },
})

/** One of ours has been sent flying by so hard a blow, and lies on the ground again. */
const flight = (hard = 12, high = .8, by: 0 | 1 = 1) => { const s = stage(), own = s.put('trooper', 0, 0), foe = s.put(by ? 'saw' : 'cannon', by, 60, 0, DUMMY); push(s, own, foe, hard, high, -1); assert.equal(s.crowd.act[own], FLY); assert.ok(s.until(() => s.crowd.act[own] === DOWN, 4)); s.crowd.hp[own] = s.crowd.max[own]; return { s, own } }
const shot = (s: Stage) => { s.put('nailer', 1, 8, 0, DUMMY); return s.run(5) }
pair('A78', () => { const { s } = flight(); assert.ok(!s.earned('A78')); return shot(again(s)) }, {
  'he gets up, but nobody is there': () => flight().s.run(5),
  'he has only been knocked over': () => shot(flight(8, .05).s),
  'it was one of our own shells': () => shot(flight(12, .8, 0).s),
  'he falls before he has shot at anybody': () => { const { s, own } = flight(); s.kill(own, s.army(1)[0]); return shot(s) },
  'somebody else shoots': () => { const { s, own } = flight(); s.crowd.remove(own); s.put('trooper', 0, 0); return shot(s) },
  'it is a bullet from before the blow': () => { const { s, own } = flight(), foe = s.put('nailer', 1, 60, 0, DUMMY); return s.strike(foe, own, 5) },
})

/** Somebody breaks a shield, and so many seconds later its bearer falls. */
const crack = (seconds: number, by: Owner = 0) => { const s = stage(), foe = s.put('magnet', 1, 0, 0, { still: true }), other = s.put(by ? 'sentry' : 'hammer', by, -20, 0, by ? { ...DUMMY, duty: GUARD, post: 0 } : DUMMY); s.crowd.harm(foe, 1e4, null, by, other, 1, 0, 0, s.crowd.x[foe], s.crowd.y[foe], -1, 1, 0, 0); assert.ok(s.crowd.guard[foe] <= 0); s.crowd.hp[foe] = s.crowd.max[foe]; return { s: s.run(seconds), foe } }
pair('A79', () => { const { s, foe } = crack(4.9); assert.ok(!s.earned('A79')); const t = again(s); return t.kill(foe, t.put('trooper', 0, -10)) }, {
  'it takes a moment longer': () => { const { s, foe } = crack(5.1); return s.kill(foe, s.put('trooper', 0, -10)) },
  'the shield still holds': () => { const s = stage(), foe = s.put('magnet', 1, 0, 0, { still: true }); return s.kill(foe, s.put('trooper', 0, -10)) },
  'somebody of nobody’s side has broken it': () => { const { s, foe } = crack(1, 2); return s.kill(foe, s.put('trooper', 0, -10)) },
  'one of his own finishes him': () => { const { s, foe } = crack(1); return s.kill(foe, s.put('sentry', 2, 10, 0, { duty: GUARD, post: 0 })) },
  'the shield of somebody else was broken': () => { const { s } = crack(1); return s.kill(s.put('magnet', 1, 5, 0, { still: true }), s.put('trooper', 0, -10)) },
})

/** An assassin so many metres in front of our core. */
const guest = (far: number, unit = 'shade') => { const s = stage(), { core } = s.battle.sides[0], [x, y] = [s.cx - core.x, s.cy - core.y], d = Math.hypot(x, y), foe = s.put(unit, 1, -x + x / d * far, -y + y / d * far, { still: true }); return { s: s.run(1), foe, core, own: s.put('trooper', 0, -x, -y + 6) } }
const bite = (s: Stage, unit = 'shade') => s.battle.batter(s.battle.sides[0].core, 50, 1, s.crowd.type[s.army(1, unit)[0]])
pair('A80', [() => { const { s, foe, own } = guest(41); return s.kill(foe, own) }, () => { const { s, foe, own } = guest(10); bite(s); s.kill(foe, own); const next = s.run(1).put('shade', 1, s.battle.sides[0].core.x - s.cx + 9, s.battle.sides[0].core.y - s.cy, { still: true }); assert.ok(!s.earned('A80')); return again(s).kill(next, own) }], {
  'he has not got in yet': () => { const { s, foe, own } = guest(43); return s.kill(foe, own) },
  'he has stabbed the core': () => { const { s, foe, own } = guest(10); bite(s); return s.kill(foe, own) },
  'it is no assassin': () => { const { s, foe, own } = guest(10, 'saw'); return s.kill(foe, own) },
  'he is still in there': () => guest(10).s.run(3),
})

// ---- drills
const school = (more: Setup = {}) => { const s = stage({ ...more, mine: { core: 6, ...more.mine } }), camp = s.built('barracks'); s.battle.sides[0].pace = 0; return { s, camp } }
const drill = (s: Stage, camp: number, unit: string, rank: number) => { const id = `drill-${unit}-${rank}`; s.give({ k: 'research', s: camp, id }); assert.ok(s.until(() => s.battle.sides[0].done.has(id), 30)); return s }
pair('A81', () => { const { s, camp } = school(); s.give({ k: 'research', s: camp.id, id: 'drill-trooper-1' }).run(11.9); assert.ok(!s.earned('A81')); return again(s).run(.2) }, {
  'it is not over yet': () => { const { s, camp } = school(); return s.give({ k: 'research', s: camp.id, id: 'drill-trooper-1' }).run(11.9) },
  'the camp is sold in the middle of it': () => { const { s, camp } = school(); return s.give({ k: 'research', s: camp.id, id: 'drill-trooper-1' }).run(11).give({ k: 'sell', s: camp.id }).run(3) },
  'they had learned it before the battle': () => school({ mine: { drills: [{ unit: 'trooper', rank: 1 }] } }).s.run(15),
  'the radar has studied something': () => { const { s } = school(); return s.give({ k: 'research', s: s.built('radar').id, id: 'h-forecast' }).run(15) },
})
const top = (unit = 'trooper', upTo = 3) => { const { s, camp } = school(); for (let rank = 1; rank <= upTo; rank++) drill(s, camp.id, unit, rank); return { s, camp } }
pair('A82', () => { const { s, camp } = top('trooper', 2); assert.equal(s.best('A82'), 2); assert.ok(!s.earned('A82')); return drill(again(s), camp.id, 'trooper', 3) }, {
  'it is rank two': () => top('trooper', 2).s,
  'two kinds have got to rank two': () => { const { s, camp } = top('trooper', 2); return drill(drill(s, camp.id, 'aegis', 1), camp.id, 'aegis', 2) },
  'they had learned it before the battle': () => school({ mine: { drills: [{ unit: 'trooper', rank: 3 }] } }).s.run(3),
})

/** A veteran who has been on the field from the start, and somebody to shoot at. */
const veteran = (unit = 'trooper', learns = 'trooper') => { const { s, camp } = school(), own = s.put(unit, 0, 0, 0, { tough: true }); s.crowd.cool[own] = s.crowd.readyAt[own] = 1e9; drill(s, camp.id, learns, 1); for (const dy of [-.8, 0, .8]) s.put('nailer', 1, s.crowd.x[own] - s.cx + 9, s.crowd.y[own] - s.cy + dy, DUMMY); return { s, own } }
// Some drills teach a trick, some make a better weapon of the old one.
pair('A83', (['trooper', 'sniper'] as const).map(unit => () => { const { s, own } = veteran(unit, unit), t = again(s); assert.ok(!t.earned('A83')); t.crowd.cool[own] = t.crowd.readyAt[own] = 0; return t.run(6) }), {
  'he has learned it, but does not shoot': () => veteran().s.run(3),
  'whoever shoots has come after the drill': () => { const { s, own } = veteran(); const [x, y] = [s.crowd.x[own] - s.cx, s.crowd.y[own] - s.cy]; s.crowd.remove(own); s.put('trooper', 0, x, y, { tough: true }); s.run(5); assert.ok(s.army(1).some(i => s.crowd.hp[i] < 1e5)); return s },
  'it is another kind that has been drilled': () => { const { s, own } = veteran('trooper', 'aegis'); s.crowd.cool[own] = s.crowd.readyAt[own] = 0; s.run(4); assert.ok(s.army(1).some(i => s.crowd.hp[i] < 1e5)); return s },
  'the bullet had left before the drill was over': () => { const { s, own } = veteran(); return s.strike(s.army(1)[0], own, 5) },
})
pair('A84', () => { const { s, camp } = top(); drill(drill(s, camp.id, 'aegis', 1), camp.id, 'aegis', 2); assert.equal(s.best('A84'), 1); return drill(again(s), camp.id, 'aegis', 3) }, {
  'the second one is at rank two': () => { const { s, camp } = top(); return drill(drill(s, camp.id, 'aegis', 1), camp.id, 'aegis', 2) },
  'one of them had been drilled before the battle': () => { const s = stage({ mine: { core: 6, drills: [{ unit: 'aegis', rank: 3 }] } }), camp = s.built('barracks'); for (let rank = 1; rank < 4; rank++) drill(s, camp.id, 'trooper', rank); return s },
})

// ---- levels
const core = (upTo: number, from = 1) => { const s = stage({ mine: { core: from } }), { id } = s.battle.sides[0].core; for (let level = from; level < upTo; level++) s.give({ k: 'upgrade', s: id }); return s.run(STEP) }
pair('A85', () => { const s = core(5); assert.equal(s.best('A85'), 5); assert.ok(!s.earned('A85')); return again(s).give({ k: 'upgrade', s: s.battle.sides[0].core.id }) }, {
  'it is level five': () => core(5),
  'it has been level six from the start': () => core(6, 6).run(3),
  'it is a camp that goes up': () => { const s = core(6, 6), camp = s.built('barracks'); for (let k = 0; k < 3; k++) s.give({ k: 'upgrade', s: camp.id }); return s },
})
const raise = (upTo: number, by: 'player' | 'aide' = 'player') => { const s = stage({ mine: { core: 6 } }), camp = s.built('barracks'); for (let level = 1; level < upTo; level++) s.give({ k: 'upgrade', s: camp.id }, by); return { s, camp } }
pair('A86', () => { const { s } = raise(4); s.run(.2); assert.ok(!s.army(0).length && !s.earned('A86')); return again(s).run(9) }, {
  'it is level three': () => { const { s } = raise(3); s.run(10); assert.ok(s.army(0).length); return s },
  'nobody has come out yet': () => { const { s } = raise(4); s.run(.2); assert.ok(!s.army(0).length); return s },
  'it is sold before anybody comes out': () => { const { s, camp } = raise(4); return s.give({ k: 'sell', s: camp.id }).run(9) },
  'it has been level four from the start': () => { const s = stage({ mine: { core: 6, ready: [{ role: 'line', level: 4 }] } }).run(10); assert.ok(s.army(0).length); return s },
  'another camp sends somebody out': () => { const { s, camp } = raise(4); s.battle.batter(camp, 1e9, 1); s.built('barracks'); s.run(9); assert.ok(s.army(0).length); return s },
})

// ---- all twenty tactics
/** What has to be there for a tactic to do anything, by its effect. */
const WORK: Readonly<Record<string, (s: Stage, id: string, there: boolean) => Stage>> = {
  strike: (s, id, there) => { if (there) s.row(9, 'trooper', 1, 0, 1, DUMMY); return s.cast(id, s.cx, s.cy).run(3) },
  vortex: (s, id, there) => { if (there) s.row(9, 'trooper', 1, 0, 1, DUMMY); return s.cast(id, s.cx, s.cy).run(3.4) },
  drop: (s, id, there) => { s.cast(id); s.run(.8); assert.ok(!s.has('tactics', id)); if (!there) s.battle.sides[0].most = 0; return s.run(.3) },
  bastion: (s, id, there) => { const own = s.battle.sides[0].race.units[1].id; s.put(own, 0, 0, 0, DUMMY); s.cast(id).run(STEP); const [dome] = s.battle.fields.domes; if (there) s.put('trooper', 1, dome.x - s.cx + dome.r + 2.5, dome.y - s.cy, { tough: true }); return s.run(6) },
  frenzy: (s, id, there) => { const { id: own } = s.battle.sides[0].race.units.find(unit => unit.klass === 'shooter')!; s.put(own, 0, 0, 0, { tough: true }); s.put('trooper', 1, 8, 0, DUMMY); s.run(3); s.cast(id); if (!there) for (const i of s.army(1)) s.crowd.remove(i); return s.run(3) },
  mend: (s, id, there) => { const own = s.put(s.battle.sides[0].race.units[0].id, 0, 0, 0, { still: true }); if (there) s.crowd.hp[own] *= .5; return s.cast(id) },
}
const every = RACES.flatMap(({ id: race, tactics }) => tactics.map(def => ({ def, race })))
const shows = (k: number, there: boolean): Scene => () => { const { def, race } = every[k], s = WORK[def.effect](stage({ races: [race, 'human'] }), def.id, there); if (there) assert.ok(s.has('tactics', def.id), `${def.id} has shown what it does`); return s.has('tactics', def.id) }
assert.equal(every.length, 20)
pair('A87', every.map((_, k) => shows(k, true)), {
  ...Object.fromEntries(every.map(({ def }, k) => [`${def.id} finds nothing to do`, shows(k, false)])),
  'its charge is not there yet': () => { const s = stage(); s.row(9, 'nailer', 1, 0, 1, DUMMY); assert.notEqual(s.session.give({ k: 'cast', id: 'orbital', x: s.cx, y: s.cy }), null); return s.run(3).has('tactics', 'orbital') },
  'the enemy uses it': () => { const s = stage({ races: ['human', 'human'] }); s.row(9, 'trooper', 0, 0, 1, DUMMY); s.battle.sides[1].tactics.find(o => o.def.id === 'orbital')!.charge = 1; assert.equal(s.battle.cast(1, 'orbital', s.cx, s.cy), null); return s.run(3).has('tactics', 'orbital') },
})

// ---- whole battles
pair('A88', () => again(stage().run(1)).win(), {
  'the aide had the base from the start': () => stage({ duties: { ...NONE, base: true } }).win(),
  'the aide had everything for one second': () => stage().give({ k: 'duty', duties: ALL }).run(1).give({ k: 'duty', duties: NONE }).win(),
  'it is one of the lessons': () => stage({ task: 5 }).win(),
  'the battle is lost': () => stage().lose(),
  'it is a drill of its own': () => stage({ trial: true }).win(),
  'it is a free battle': () => stage({ purpose: 'free', task: undefined, free: { race: 'human', foe: 'dark', map: 'causeway', layout: null, band: 'soldier', sky: 'none', doctrine: 'any' } }).win(),
})
pair('A89', () => { const s = stage().core(.299).run(STEP).core(1); return again(s).win() }, {
  'it was exactly three tenths': () => stage().core(.3).run(STEP).core(1).win(),
  'only the enemy core was that low': () => { const s = stage(), foe = s.battle.sides[1].core; foe.hp = foe.max * .1; return s.run(1).win() },
  'the gate was charged instead': () => stage({ config: { hold: 3 } }).core(.2).run(4),
  'the battle is lost': () => stage().core(.2).run(STEP).lose(),
})

/** A right change of squads, a tactic that lands, and a place, each by whoever gives the order. */
const whole = ({ squads = 'player' as 'player' | 'advice' | 'aide', tactic = 'player' as 'player' | 'advice' | 'aide', lands = true, place = 'player' as 'player' | 'aide', struck = true } = {}) => {
  const { s, crane, sniper } = changed(squads)
  if (struck) s.kill(crane, sniper); else s.crowd.remove(crane)
  if (lands) s.row(5, 'nailer', 1, 0, 1, DUMMY)
  s.cast('orbital', s.cx, s.cy, tactic).run(3)
  for (const i of s.army(1)) s.crowd.remove(i)
  s.send(2, place)
  return s
}
pair('A90', [() => { const s = whole(); assert.ok(!s.earned('A90')); return again(s).win() }, () => whole({ squads: 'advice', tactic: 'advice' }).win()], {
  'the aide has changed the squad': () => whole({ squads: 'aide' }).win(),
  'the new squad has not struck anybody it was meant for': () => whole({ struck: false }).win(),
  'the aide has used the tactic': () => whole({ tactic: 'aide' }).win(),
  'the tactic has hit nobody': () => whole({ lands: false }).win(),
  'the aide has sent them to the place': () => whole({ place: 'aide' }).win(),
  'the battle is lost': () => whole().lose(),
  'it is not over yet': () => whole(),
})
