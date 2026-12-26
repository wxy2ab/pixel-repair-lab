// Achievements about what each of the five peoples can do, A51 to A75. The skills go off by themselves, as in any battle: the scenes only
// put the right people in front of each other.
import assert from 'node:assert/strict'
import { DIG, GUARD, LIVING, RUSH, STUN } from '../src/web/minigames/interstellar-defense/crowd'
import type { RaceId } from '../src/web/minigames/interstellar-defense/types'
import { again, pair, stage, STEP, type Setup, type Stage } from './interstellar-defense-honours-stage'

const against = (mine: RaceId, theirs: RaceId, more: Setup = {}) => stage({ races: [mine, theirs], ...more })
const DUMMY = { still: true, tough: true } as const
/** Stands around and does not fight, but can be grabbed, turned and lifted like anybody else. */
const idle = (s: Stage, ...who: number[]) => { for (const i of who) s.crowd.cool[i] = 99 }

// ---- the last human garrison
const volley = (far = 8, side: 1 | 2 = 1) => { const s = stage(); s.put('trooper', 0, 0); s.put(side === 1 ? 'nailer' : 'sentry', side, far, 0, side === 1 ? DUMMY : { ...DUMMY, duty: GUARD, post: 0 }); return s.run(8.8) }
pair('A51', () => { const s = volley(); assert.ok(!s.earned('A51')); return again(s).run(1.2) }, {
  'their guns have fired, but not all together yet': () => volley(),
  'nobody stands before them when they do': () => volley(70).run(1.2),
  'it hits somebody who guards a place for nobody': () => volley(8, 2).run(1.2),
  'it is the volley of the enemy': () => { const s = against('human', 'human'); s.put('trooper', 1, 8); s.put('trooper', 0, 0, 0, DUMMY); return s.run(10) },
})

/** So many wounded around one medic, until he has seen to all of them. */
const ward = (n: number) => { const s = stage(); s.put('medic', 0, 0); for (const i of s.row(n, 'trooper', 0, 3, 1, { still: true })) s.crowd.hp[i] = s.crowd.max[i] * .8; rounds(s, n * 1.6 + 1); assert.equal(s.best('A52'), n); return s }
/** The medic stays with them instead of marching on. */
const rounds = (s: Stage, seconds: number) => s.run(seconds, () => { for (const i of s.army(0, 'medic')) { s.crowd.x[i] = s.cx; s.crowd.y[i] = s.cy } })
pair('A52', () => { const s = again(ward(4)), i = s.put('trooper', 0, 4, 0, { still: true }); assert.ok(!s.earned('A52')); s.crowd.hp[i] *= .8; return rounds(s, 3) }, {
  'it is four': () => ward(4),
  'it is the same four again': () => { const s = ward(4); for (const i of s.army(0, 'trooper')) s.crowd.hp[i] = s.crowd.max[i] * .8; return rounds(s, 9) },
  'the fifth one falls before the beam reaches him': () => { const s = ward(4), i = s.put('trooper', 0, 4, 0, { still: true }); s.crowd.hp[i] *= .5; return rounds(s.kill(i, s.put('nailer', 1, 60)), 3) },
  'the fifth one is as good as well': () => { const s = ward(4), i = s.put('trooper', 0, 4, 0, { still: true }); s.crowd.hp[i] *= .95; return rounds(s, 3) },
})

/** One gun, and so many enemies side by side where its first shell comes down. */
const shell = (n: number, guns = 1) => { const s = stage(); for (let k = 0; k < guns; k++) s.put('cannon', 0, -20, k * 3, { tough: true }); s.row(n, 'nailer', 1, 0, .9, DUMMY); assert.ok(s.until(() => s.best('A53'), 6)); return s.run(.3) }
pair('A53', () => shell(5), {
  'it is four': () => { const s = shell(4); assert.equal(s.best('A53'), 4); return s },
  'two shells hit four each': () => { const s = shell(4, 2); assert.equal(s.best('A53'), 4); return s },
  'one of the five belongs to nobody': () => { const s = stage(); s.put('cannon', 0, -20, 0, { tough: true }); s.row(4, 'nailer', 1, 0, .9, DUMMY); s.put('sentry', 2, .8, .4, { ...DUMMY, duty: GUARD, post: 0 }); s.run(5); assert.equal(s.best('A53'), 4); return s },
})

/** An emergency dome over one of ours, and somebody with a gun outside. */
const dome = (gun: string, theirs: RaceId = 'dark', health = 1e5) => { const s = against('human', theirs), own = s.put('trooper', 0, 0, 0, DUMMY); s.crowd.hp[own] = health; s.cast('bastion', s.cx, s.cy).run(STEP); s.put(gun, 1, gun === 'cannon' ? 26 : 13.4, 0, { tough: true }); return s }
pair('A54', [
  () => { const s = dome('nailer'); assert.ok(s.until(() => s.best('A54') === 2, 6)); assert.ok(!s.earned('A54')); const t = again(s); t.until(() => t.earned('A54'), 4); assert.equal(t.best('A54'), 3); return t },
  // One single blow that would have killed the man below.
  () => { const s = dome('cannon', 'human', 30); s.until(() => s.earned('A54'), 8); assert.equal(s.best('A54'), 1); return s },
], {
  'it has stopped two': () => { const s = dome('nailer'); s.until(() => s.best('A54') === 2, 6); return s },
  'one heavy blow, but nobody below would have died of it': () => { const s = dome('cannon', 'human', 200); assert.ok(s.until(() => s.best('A54') === 1, 8)); return s },
  'nobody shoots at it': () => stage().cast('bastion').run(14),
  'it is the dome of a tower': () => { const s = stage({ mine: { core: 3 } }), tower = s.built('shelter'); s.put('trooper', 0, tower.x - s.cx, tower.y - s.cy, DUMMY); const [shield] = s.run(1).battle.fields.domes; for (let k = 0; k < 5; k++) s.battle.fields.strike(shield, 500); assert.ok(shield.hp < shield.max); return s.run(1) },
  'it is the dome of the enemy': () => { const s = against('human', 'human'); s.battle.sides[1].tactics.find(o => o.def.id === 'bastion')!.charge = 1; assert.equal(s.battle.cast(1, 'bastion', s.cx, s.cy), null); s.put('trooper', 1, 0, 0, DUMMY); s.put('trooper', 0, -13, 0, { tough: true }); s.run(6); assert.ok(s.battle.fields.domes[0].hp < 3400); return s },
})

const barges = (...by: string[]) => { const s = against('human', 'radiant'); for (const unit of by) s.kill(s.put('sunship', 1, 20), s.put(unit, 0, 0)); return s }
pair('A55', () => { const s = barges('rocketeer'); assert.ok(!s.earned('A55')); const t = again(s); return t.kill(t.put('sunship', 1, 20), t.put('rocketeer', 0, 0)) }, {
  'it is one': () => barges('rocketeer'),
  'somebody else brings the second one down': () => barges('rocketeer', 'swift'),
  'he has only shot it to pieces, and somebody else finishes it': () => { const s = barges('rocketeer'), ship = s.put('sunship', 1, 20); return s.strike(ship, s.put('rocketeer', 0, 0), 400).kill(ship, s.put('trooper', 0, 0)) },
  'the second one is another kind of flier': () => { const s = barges('rocketeer'); return s.kill(s.put('seraph', 1, 20), s.put('rocketeer', 0, 0)) },
})

// ---- the swarm under the stars
/** The basket is all but full; one more beetle falls. */
const clutch = (s: Stage, eggs = 45.5) => { const own = s.battle.sides[0]; own.eggs = eggs; s.kill(s.put('rhino', 0, -40), s.put('nailer', 1, 60)).run(1); return s }
pair('A56', () => { const s = clutch(against('swarm', 'dark')); assert.equal(s.best('A56'), 1); assert.ok(!s.earned('A56')); return clutch(again(s)) }, {
  'it is once': () => clutch(against('swarm', 'dark')),
  'the second basket is not quite full': () => clutch(clutch(against('swarm', 'dark')), 45),
  'it is the basket of the enemy': () => { const s = against('swarm', 'swarm'); for (let k = 0; k < 2; k++) { s.battle.sides[1].eggs = 46; s.run(1) } assert.ok(s.army(1).length > 20); return s },
})

const burrow = (...prey: string[]) => { const s = against('swarm', 'human'); s.put('digger', 0, -8, 0, { tough: true }); prey.forEach((unit, k) => s.put(unit, 1, 2 + k * 1.5, k % 2 * .8, DUMMY)); return s }
const below = (s: Stage) => s.army(0, 'digger').some(i => s.crowd.act[i] === DIG)
pair('A57', () => { const s = burrow('hammer', 'sniper', 'sniper'); assert.ok(s.until(() => below(s), 3)); s.run(.6); assert.ok(below(s) && !s.earned('A57')); return again(s).run(4) }, {
  'it is still below': () => { const s = burrow('hammer', 'sniper'); s.until(() => below(s), 3); return s.run(.6) },
  'nobody of the back row is there': () => { const s = burrow('hammer', 'aegis', 'hammer'); return s.run(6) },
  'it bites instead': () => { const s = against('swarm', 'human'), digger = s.put('digger', 0, 0, 0, { tough: true }); s.crowd.readyAt[digger] = 1e9; s.put('sniper', 1, 1.6, 0, DUMMY); s.run(4); assert.ok(s.army(1, 'sniper').some(i => s.crowd.hp[i] < 1e5)); return s },
})

const popper = (n: number) => { const s = against('swarm', 'dark'); s.put('popper', 0, -4); s.row(n, 'nailer', 1, 0, .8, DUMMY); assert.ok(s.until(() => !s.army(0, 'popper').length, 6)); return s.run(.2) }
pair('A58', () => popper(3), {
  'it is two': () => { const s = popper(2); assert.equal(s.best('A58'), 2); return s },
  'two of them hit two each': () => { const s = popper(2); s.put('popper', 0, s.crowd.x[s.army(1)[0]] - s.cx - 3); s.run(4); assert.ok(!s.army(0).length); return s },
  'one of the three belongs to nobody': () => { const s = against('swarm', 'dark'); s.put('popper', 0, -4); s.row(2, 'nailer', 1, 0, .8, DUMMY); s.put('sentry', 2, .6, 0, { ...DUMMY, duty: GUARD, post: 0 }); return s.run(5) },
})

/** A mother lays so many eggs and no more: there is no room for others. */
const nest = (heads: number, s = against('swarm', 'dark')) => { const own = s.battle.sides[0]; if (!s.army(0, 'brood').length) { s.put('brood', 0, -10, 0, { tough: true }); s.put('nailer', 1, 0, 0, DUMMY) } s.run(28, () => { own.most = own.count + heads - s.best('A59') }); assert.equal(s.best('A59'), heads); return s }
pair('A59', () => { const s = nest(9); assert.ok(!s.earned('A59')); return nest(10, again(s)) }, {
  'it is nine': () => nest(9),
  'a tactic has brought the others': () => { const s = nest(9); s.battle.sides[0].most = 560; s.army(0, 'brood').forEach(i => { s.crowd.readyAt[i] = 1e9 }); const before = s.army(0).length; s.cast('erupt', s.cx - 30, s.cy).run(1.5); assert.ok(s.army(0).length > before + 9); return s },
  'they are the brood of the enemy': () => { const s = against('swarm', 'swarm'); s.put('brood', 1, 10, 0, { tough: true }); s.put('stinger', 0, 0, 0, DUMMY); s.run(26); return s },
})

const guns = (by: string, prey = 'cannon') => { const s = against('swarm', 'human'); return s.kill(s.put(prey, 1, 20), s.put(by, 0, 0)) }
pair('A60', () => guns('wasp'), {
  'stingers do it': () => guns('stinger'),
  'it is something else': () => guns('wasp', 'sniper'),
  'the wasp has only stung it': () => { const s = against('swarm', 'human'), gun = s.put('cannon', 1, 20); return s.strike(gun, s.put('wasp', 0, 0), 200).kill(gun, s.put('mantis', 0, 18)) },
})

// ---- the travellers with the lamps
/** A bright mirror with six guns before it. */
const mirror = (rank = 3, battleSeed = 7) => { const s = against('radiant', 'human', { battleSeed }); if (rank) s.battle.drill(0, 'mirror', rank); const own = s.put('mirror', 0, 0, 0, DUMMY); s.crowd.act[own] = 0; s.crowd.guard[own] = s.crowd.guardMax[own] = 1e6; idle(s, own); s.row(6, 'trooper', 1, 10, .9, { tough: true }); return s }
const back = (s: Stage) => s.crowd.feats.deflected
pair('A61', () => { const s = mirror(); assert.ok(s.until(() => back(s), 6)); assert.ok(!s.earned('A61')); return again(s).run(4) }, {
  'the shots come back, but nobody is there any more': () => { const s = mirror(); s.until(() => back(s), 6); for (const i of s.army(1)) s.crowd.remove(i); return s.run(2) },
  'the mirror only holds': () => { const s = mirror(0, 8), [own] = s.army(0); assert.ok(s.until(() => s.crowd.guard[own] < 1e6, 6)); assert.equal(back(s), 0); return s },
  'he strikes with his own blade': () => { const s = against('radiant', 'human'), foe = s.put('trooper', 1, 1.6, 0, DUMMY); s.put('mirror', 0, 0, 0, { tough: true }); s.run(4); assert.ok(s.crowd.hp[foe] < 1e5); return s },
  'it is the mirror of the enemy': () => { const s = against('radiant', 'radiant'); s.battle.drill(1, 'mirror', 3); const foe = s.put('mirror', 1, 0, 0, DUMMY); s.crowd.act[foe] = 0; s.crowd.guard[foe] = s.crowd.guardMax[foe] = 1e6; idle(s, foe); s.row(6, 'archer', 0, -10, .9, { tough: true }); s.run(8); assert.ok(back(s)); return s },
})

const tide = (n: number) => { const s = against('radiant', 'human'); s.put('monk', 0, -6, 0, { tough: true }); s.row(n, 'trooper', 1, 0, .8, { tough: true }); assert.ok(s.until(() => s.best('A62'), 5)); return s.run(1) }
pair('A62', () => tide(3), {
  'it is two': () => { const s = tide(2); assert.equal(s.best('A62'), 2); return s },
  'two waves throw two each': () => {
    const s = tide(2), [monk] = s.army(0), first = Math.max(...s.battle.fields.waves.map(wave => wave.id), 0); let last = first
    for (const i of s.army(1)) s.crowd.remove(i)
    s.crowd.readyAt[monk] = 0; for (let k = 0; k < 2; k++) s.put('trooper', 1, s.crowd.x[monk] - s.cx + 6, (k - .5) * .8, { tough: true })
    s.run(4, () => { for (const wave of s.battle.fields.waves) last = Math.max(last, wave.id) })
    assert.ok(last > first && s.army(1).every(i => s.crowd.hp[i] < 1e5), 'another wave has gone over them'); assert.equal(s.best('A62'), 2)
    return s
  },
  'his fist does it': () => { const s = against('radiant', 'human'), monk = s.put('monk', 0, -6, 0, { tough: true }); s.crowd.readyAt[monk] = 1e9; s.row(5, 'trooper', 1, 0, .8, { tough: true }); return s.run(8) },
})

/** An archer whose shield of light is worn down so far, and the time it has to come back. */
const lit = (strike: number, rest: number) => { const s = against('radiant', 'human'), own = s.put('archer', 0, 0, 0, { still: true }), foe = s.put('trooper', 1, 60, 0, DUMMY); s.strike(own, foe, s.crowd.halo[own] * strike).run(rest); return { s, own, foe } }
pair('A63', () => { const { s, own, foe } = lit(1.2, 8); assert.ok(s.crowd.halo[own] > 0); assert.ok(!s.earned('A63')); return again(s).strike(own, foe, 5) }, {
  'it is back, but nobody has struck him since': () => lit(1.2, 8).s,
  'it had not quite run out': () => { const { s, own, foe } = lit(.95, 8); return s.strike(own, foe, 5) },
  'it is not back yet': () => { const { s, own, foe } = lit(1.2, 3); assert.equal(s.crowd.halo[own], 0); return s.strike(own, foe, 5) },
  'it is the shield of an enemy': () => { const s = against('radiant', 'radiant'), foe = s.put('archer', 1, 0, 0, { still: true }), own = s.put('archer', 0, -60, 0, DUMMY); s.strike(foe, own, s.crowd.halo[foe] * 1.2).run(8); return s.strike(foe, own, 5) },
})

/** Enemies in a line under the ray of one barge. */
const plough = (n: number, ships = 1) => { const s = against('radiant', 'human'); for (let k = 0; k < ships; k++) s.put('sunship', 0, -16, k * 6 - 3 * (ships - 1), { tough: true }); for (let k = 0; k < n; k++) s.put('trooper', 1, (k - (n - 1) / 2) * 1.1, 0, DUMMY); assert.ok(s.until(() => s.best('A64'), 8)); return s.run(.8) }
pair('A64', () => plough(5), {
  'it is four': () => { const s = plough(4); assert.equal(s.best('A64'), 4); return s },
  'two barges hit four each': () => { const s = plough(4, 2); assert.equal(s.best('A64'), 4); return s },
})

/** Somebody falls next to a lamplighter, who gets him up again. */
const risen = () => { const s = against('radiant', 'human'), own = s.put('archer', 0, -2); s.put('kindler', 0, -6, 0, { tough: true }); s.run(.2); s.strike(own, s.put('trooper', 1, 60, 0, DUMMY), 1e5); assert.ok(s.until(() => s.crowd.alive[own] !== LIVING, 1)); assert.ok(s.until(() => s.crowd.alive[own] === LIVING, 6)); s.crowd.hp[own] = s.crowd.max[own]; return { s, own } }
const weak = (s: Stage, dx = 6) => { const foe = s.put('trooper', 1, dx, 0, { still: true }); s.crowd.hp[foe] = 1; return foe }
pair('A65', () => { const { s, own } = risen(), t = again(s); for (const i of t.army(0, 'kindler')) t.crowd.remove(i); weak(t); assert.ok(!t.earned('A65')); assert.ok(t.until(() => !t.army(1).some(i => t.crowd.hp[i] === 1), 8)); assert.equal(t.crowd.alive[own], LIVING); return t }, {
  'he stands again, but defeats nobody': () => risen().s.run(3),
  'the lamplighter himself defeats somebody': () => { const { s } = risen(); return s.kill(weak(s), s.army(0, 'kindler')[0]) },
  'somebody who had never fallen does it': () => { const { s } = risen(); return s.kill(weak(s), s.put('archer', 0, 0)) },
  'it is an arrow he had shot before he fell': () => { const { s, own } = risen(), foe = weak(s, 60); s.crowd.swingAt[own] = -9; return s.kill(foe, own) },
  'he only falls, and nobody gets him up': () => { const s = against('radiant', 'human'), own = s.put('archer', 0, 0); s.kill(own, s.put('trooper', 1, 60, 0, DUMMY)); return s.run(4) },
})

// ---- the kept machines
/** The hook of a hijacker, until it holds. */
const hook = (prey = 'trooper') => { const s = against('dark', 'human'), man = s.put(prey, 1, 6), hacker = s.put('hacker', 0, -5); const calm = () => idle(s, man, hacker); calm(); return { s, man, hacker, calm } }
const turned = () => { const { s, man, hacker, calm } = hook(); s.run(3, calm); assert.equal(s.crowd.side[man], 0); return { s, man, hacker } }
pair('A66', () => { const { s, calm, man } = hook(); s.run(.7, calm); assert.equal(s.crowd.side[man], 1); assert.ok(!s.earned('A66')); return again(s).run(1.5) }, {
  'the hook has not quite taken hold': () => { const { s, calm } = hook(); return s.run(.7, calm) },
  'somebody hits him hard while he pulls': () => { const { s, calm, hacker } = hook(); s.run(.5, calm); s.crowd.hp[hacker] -= s.crowd.max[hacker] * .25; return s.run(1.2, calm) },
  'the victim falls first': () => { const { s, calm, man } = hook(); s.run(.7, calm).kill(man, s.put('nailer', 0, -30)); return s.run(1.2) },
  'it is the hijacker of the enemy': () => { const s = against('dark', 'dark'), own = s.put('nailer', 0, -6), foe = s.put('hacker', 1, 5); s.run(3, () => idle(s, own, foe)); assert.equal(s.crowd.side[own], 1); return s },
})

pair('A67', () => { const { s, man } = turned(); assert.ok(!s.earned('A67')); const t = again(s); t.crowd.cool[man] = 0; const foe = t.put('trooper', 1, 14, 0, { still: true }); t.crowd.hp[foe] = 1; t.until(() => t.crowd.alive[foe] !== LIVING, 5); assert.equal(t.ledger.who[foe], t.crowd.idOf(man)); return t }, {
  'he has only changed sides': () => turned().s.run(2),
  'he remembers who he is before he does it': () => { const { s, man } = turned(); assert.ok(s.until(() => (idle(s, man), s.crowd.side[man] === 1), 12)); const own = s.put('nailer', 0, 0); return s.kill(own, man) },
  'one of our own does it': () => { const { s } = turned(); return s.kill(s.put('trooper', 1, 14, 0, DUMMY), s.put('nailer', 0, 0)) },
  'whoever falls guards a place for nobody': () => { const { s, man } = turned(); return s.kill(s.put('sentry', 2, 14, 0, { ...DUMMY, duty: GUARD, post: 0 }), man) },
  'whoever falls had been one of ours': () => { const s = against('dark', 'dark'), man = s.put('nailer', 1, 6), lost = s.put('nailer', 0, 40), one = s.put('hacker', 0, -5), two = s.put('hacker', 1, 51); s.run(3, () => idle(s, man, lost, one, two)); assert.ok(s.crowd.side[man] === 0 && s.crowd.side[lost] === 1); return s.kill(lost, man) },
})

const field = (...prey: string[]) => { const s = against('dark', 'human'); s.put('stasis', 0, -6, 0, { tough: true }); const men = prey.map((unit, k) => s.put(unit, 1, 6, (k - (prey.length - 1) / 2) * .9, { tough: true })); return { s, men } }
pair('A68', () => { const { s, men: [giant] } = field('titan'); s.run(3); assert.ok(s.crowd.frozen[giant] > 0); return s }, {
  'it holds a whole squad, but nobody big': () => { const { s, men } = field('trooper', 'trooper', 'trooper', 'trooper', 'trooper'); s.run(3); assert.ok(men.some(i => s.crowd.frozen[i] > 0)); return s },
  'the giant is out of its reach': () => { const s = against('dark', 'human'); s.put('stasis', 0, -40, 0, { still: true }); s.put('titan', 1, 20, 0, DUMMY); return s.run(3) },
  'it is one of ours whom the enemy holds': () => { const s = against('dark', 'dark'); s.put('stasis', 1, 6, 0, { tough: true }); s.put('crane', 0, -6, 0, { tough: true }); s.run(3); assert.ok(s.army(0).some(i => s.crowd.frozen[i] > 0)); return s },
})

const shade = (prey = 'sniper', by = 'shade') => { const s = against('dark', 'human'), own = s.put(by, 0, -40, 0, { still: true }); return { s: s.kill(s.put(prey, 1, 20, 0, { still: true }), own), own } }
pair('A69', () => { const { s } = shade(); s.run(4.9); assert.ok(!s.earned('A69')); return again(s).run(.2) }, {
  'he falls shortly before the five seconds are over': () => { const { s, own } = shade(); s.run(4.8).kill(own, s.put('trooper', 1, 60, 0, DUMMY)); return s.run(1) },
  'it was somebody of the front row': () => shade('hammer').s.run(6),
  'it was somebody who fights hand to hand behind the others': () => { const s = against('dark', 'meteor'), own = s.put('shade', 0, -40, 0, { still: true }); return s.kill(s.put('splitter', 1, 20, 0, { still: true }), own).run(6) },
  'it was a flier': () => shade('swift').s.run(6),
  'a nailer did it': () => shade('sniper', 'nailer').s.run(6),
  'the enemy has turned him in the meantime': () => { const s = against('dark', 'dark'), own = s.put('shade', 0, -40, 0, { still: true }); s.kill(s.put('hacker', 1, 20, 0, { still: true }), own); s.crowd.defect(own, 1, 9, s.put('hacker', 1, 60, 0, DUMMY)); return s.run(6) },
})

/** A soldier of the enemy falls so many metres from one of our machines. */
const scrap = (share: number, far = 4) => { const s = against('dark', 'human'), own = s.put('saw', 0, 0, 0, { still: true }); s.crowd.hp[own] = s.crowd.max[own] * share; return s.kill(s.put('trooper', 1, far, 0, { still: true }), s.put('nailer', 0, -50, 0, { still: true })) }
pair('A70', () => scrap(.5), {
  'nobody nearby is damaged': () => scrap(1),
  'the damaged one is too far away': () => scrap(.5, 12),
  'it is one of ours who falls': () => { const s = against('dark', 'human'), own = s.put('saw', 0, 0, 0, { still: true }); s.crowd.hp[own] *= .5; return s.kill(s.put('nailer', 0, 4, 0, { still: true }), s.put('trooper', 1, 50, 0, DUMMY)) },
  'the enemy mends his own machines': () => { const s = against('dark', 'dark'), foe = s.put('saw', 1, 0, 0, { still: true }); s.crowd.hp[foe] *= .5; s.kill(s.put('nailer', 0, 4, 0, { still: true }), s.put('nailer', 1, 50, 0, { still: true })); assert.ok(s.crowd.hp[foe] > s.crowd.max[foe] * .5); return s },
})

// ---- the hearts under the stone
/** A drilled boulder rolls through so many in a row. */
const boulder = (n: number, rank = 1, gap = 1.25) => { const s = against('meteor', 'human'); if (rank) s.battle.drill(0, 'roller', rank); s.put('roller', 0, -6.5, 0, { tough: true }); for (let k = 0; k < n; k++) s.put('trooper', 1, k * gap, (k % 2 - .5) * .5, DUMMY); assert.ok(s.until(() => s.army(0).some(i => s.crowd.act[i] === RUSH), 3)); return s.run(2.6) }
pair('A71', () => boulder(5), {
  'it is four': () => { const s = boulder(4); assert.equal(s.best('A71'), 4); return s },
  'it has not been drilled and stops after the fourth': () => { const s = boulder(5, 0); assert.equal(s.best('A71'), 4); return s },
  'two runs together hit five and more': () => { const s = boulder(3), own = s.army(0)[0]; for (const i of s.army(1)) s.crowd.remove(i); for (let k = 0; k < 3; k++) s.put('trooper', 1, s.crowd.x[own] - s.cx + 6.5 + k * 1.25, s.crowd.y[own] - s.cy, DUMMY); s.crowd.readyAt[own] = 0; assert.ok(s.until(() => s.crowd.act[own] === RUSH, 3)); s.run(2.6); assert.ok(s.army(1).filter(i => s.crowd.hp[i] < 1e5).length > 1); assert.equal(s.best('A71'), 3); return s },
})

const pillars = (prey: string, more: { tough?: boolean } = { tough: true }) => { const s = against('meteor', 'human'), foe = s.put(prey, 1, 5, 0, more); s.put('raiser', 0, -7, 0, { tough: true }); return { s, foe, calm: () => idle(s, foe) } }
pair('A72', [() => { const { s, foe } = pillars('lynx'); assert.ok(s.until(() => s.crowd.act[foe] === STUN, 4)); return s.run(STEP) }, () => { const { s, foe } = pillars('titan'); assert.ok(s.until(() => s.crowd.act[foe] === STUN, 4)); return s.run(STEP) }], {
  'the pillars rise in front of soldiers on foot': () => { const s = against('meteor', 'human'); s.put('raiser', 0, -8, 0, { tough: true }); s.row(6, 'hammer', 1, 4, 1.1, { tough: true }); s.run(5); assert.ok(s.battle.fields.pillars.length); return s },
  'the tank breaks apart instead of hanging in the air': () => { const { s, foe } = pillars('lynx'); s.crowd.hp[foe] = 10; s.run(3, () => idle(s, foe)); return s },
  'nobody is near enough': () => { const s = against('meteor', 'human'); s.put('raiser', 0, -30, 0, DUMMY); s.put('lynx', 1, 5, 0, DUMMY); return s.run(4) },
})

const fire = (prey: string, by = 'ember') => { const s = against('meteor', 'human'); s.put(by, 0, -3, 0, { tough: true }); const foe = s.put(prey, 1, 1, 0, { tough: true }); s.crowd.face[foe] = s.crowd.heading[foe] = Math.PI; if (prey === 'aegis') s.crowd.guard[foe] = s.crowd.guardMax[foe] = 1e6; s.run(3, () => idle(s, foe)); assert.ok(s.crowd.hp[foe] < 1e5 || by !== 'ember'); return s }
pair('A73', () => fire('aegis'), {
  'he carries no shield': () => fire('hammer'),
  'a stone hits the shield': () => fire('aegis', 'slinger'),
  'the fire belongs to the enemy': () => { const s = against('meteor', 'meteor'); s.put('ember', 1, 3, 0, { tough: true }); s.put('slab', 0, -1, 0, DUMMY); return s.run(3) },
})

/** One of ours falls next to an enemy with so much health. */
const burst = (health: number, far = 1.4) => { const s = against('meteor', 'human'), foe = s.put('trooper', 1, far, 0, { still: true }); s.crowd.hp[foe] = health; const own = s.put('hill', 0, 0, 0, { still: true }); return { s: s.kill(own, s.put('sniper', 1, 60, 0, DUMMY)).run(.5), foe } }
pair('A74', () => { const { s, foe } = burst(5, 2.2); assert.notEqual(s.crowd.alive[foe], LIVING); return s }, {
  'it is wounded, but stands': () => { const { s, foe } = burst(219, 2.2); assert.ok(s.crowd.alive[foe] === LIVING && s.crowd.hp[foe] < 219); return s },
  'nobody is near': () => burst(5, 30).s,
  'the bursting hearts are those of the enemy': () => { const s = against('meteor', 'meteor'), own = s.put('slinger', 0, 2.2, 0, { still: true }); s.crowd.hp[own] = 5; s.kill(s.put('hill', 1, 0, 0, { still: true }), s.put('slinger', 0, -60, 0, DUMMY)).run(.5); assert.notEqual(s.crowd.alive[own], LIVING); return s },
  'a stone finishes him': () => { const { s, foe } = burst(219, 2.2); return s.kill(foe, s.put('slinger', 0, -20)) },
})

/** One of our crystals breaks in two next to an enemy. */
const pieces = (near = true) => { const s = against('meteor', 'human'); s.put('trooper', 1, near ? 2 : 80, 0, DUMMY); s.kill(s.put('splitter', 0, 0, 0, { still: true }), s.put('sniper', 1, 60, 0, DUMMY)); assert.equal(s.army(0, 'shard').length, 2); return s }
pair('A75', () => { const s = pieces(); assert.ok(!s.earned('A75')); return again(s).run(4) }, {
  'they have only got up': () => pieces(false).run(1),
  'the big one does it before it breaks': () => { const s = against('meteor', 'human'), foe = s.put('trooper', 1, 1.8, 0, DUMMY); s.put('splitter', 0, 0, 0, { tough: true }); s.run(4); assert.ok(s.crowd.hp[foe] < 1e5); return s },
  'a little one that comes from elsewhere does it': () => { const s = against('meteor', 'human'), foe = s.put('trooper', 1, 1.5, 0, DUMMY); s.put('shard', 0, 0, 0, { tough: true }); s.run(4); assert.ok(s.crowd.hp[foe] < 1e5); return s },
  'they are pieces of an enemy': () => { const s = against('meteor', 'meteor'), own = s.put('slinger', 0, 2, 0, DUMMY); s.kill(s.put('splitter', 1, 0, 0, { still: true }), s.put('slinger', 0, -60, 0, DUMMY)).run(4); assert.ok(s.crowd.hp[own] < 1e5); return s },
})
