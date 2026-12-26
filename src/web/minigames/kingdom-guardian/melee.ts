// Hand to hand. Everybody has an opponent, winds up, strikes, and may be stopped by a shield, turned aside by a blade, thrown
// off his feet or knocked through the air. Whoever arrives at a run does harm by that alone, and points held in the way of a
// charge do harm to the charge. Where somebody stands is what decides: two against one win, and a blow in the back counts more.
// Whoever has just missed, been turned aside or swung something heavy is open for a moment, and a stroke that finds him so goes
// home. Bands of three live on that: one holds the shield before the others, one makes the gap, and one waits for it.
import { ARMS, CONTACT, FINISH, MATCH, STROKES, THRUST, WEIGHT, versus } from './arms'
import { ALLY, CAP, DOWN, FLY, FOE_AIR, FREE, GUARD, REEL, RISE, STRIKE } from './crowd'
import type { Battle } from './engine'
import { BLADE, FORM_PLANS, SHADOW, SHIELD, TRIO } from './formations'
import { SHOCK, grieve, shake } from './nerve'
import { BACK, DRUMS, FRONT, PIKES, ROPES, SIDE, drilled, surprise } from './tactics'
import { DRUM } from './wrath'

/** Harm of one stroke, as a share of what somebody deals in a second of his table value. */
export const BITE = .62
/** Struck in the back, or while he is on the ground or cannot see straight. */
const BLIND = 1.4, HELPLESS = 1.5
/** What still gets through a shield. */
const LEAK = .16
/** Many round one get in each other's way: together they do as much harm as so many to this power. Were it 1, nobody worth ten of the others could ever stand among them; at 0 it would not matter how many there are. */
const GANG = .25
/** The same round a giant that has been pulled down: there is room for everybody, and nobody has to look out for its fists. */
const SPRAWL = .72
/** Heavy bodies shrug off some of what lighter ones do to them, but never more than this leaves. */
const HIDE = .7
/** A stroke that finds somebody open: how much harder it hits and throws, and how often one of ours, one of theirs and the hero see the gap in time. Whoever waits for nothing else in his band never misses it, and hits harder still. */
export const HOME = { harm: 1.8, force: 1.7, ours: .16, theirs: .07, hero: .55, shadow: 2.5, rank: .22, hurl: 2.3 }
/** What being wedged in among one's own people takes away: harm done, skill with shield and blade, and how much longer it takes to get another blow in. */
const JAM = { harm: .55, guard: .75, beat: .6 }
/** Seconds somebody stays open after his stroke was turned aside, stopped by a shield, stopped by the shield of a band, after he has swung something heavy, and after the blade of a band has struck him. */
const OPEN = { parry: .55, block: .2, shield: .6, heavy: .5, blade: .95 }
/** How many are at each body right now. The three of a band are never in each other's way and count as one, and in a manoeuvre everybody knows where to stand. */
const pack = new Float32Array(CAP)
const crush = (n: number, gang = GANG) => (n <= 1 ? 1 : n ** (gang - 1))
/** The hero is worth many of them, but only with his own people about him, this many of them within so many metres. A crowd that has him to itself comes at him from every side. */
const ALONE = { gang: .75, ours: 6, reach: 5 }

/** Knocks a body off balance. A stroke that has not landed yet comes to nothing. */
export function reel(b: Battle, i: number, time: number) {
  const c = b.crowd
  if (c.act[i] >= FLY || i === b.hero.i || c.raise[i]) return
  c.act[i] = REEL
  c.actT[i] = 0
  c.actD[i] = time
  c.mom[i] = 0
}
/** Throws a body into the air, away from a blow. Giants and flyers only stagger. */
export function toss(b: Battle, i: number, ux: number, uz: number, hard: number) {
  const c = b.crowd
  if (c.big[i] || c.layer[i] >= FOE_AIR || i === b.hero.i) { if (!c.big[i]) reel(b, i, .3); return }
  if (c.act[i] === FLY) return
  const away = Math.min(7, 1.5 + hard * .85)
  c.act[i] = FLY
  c.actT[i] = 0
  c.actD[i] = 9
  c.y[i] = .03
  c.vy[i] = 2 + Math.min(4.6, hard * .72) + (i % 5) * .12
  c.vx[i] = ux * away
  c.vz[i] = uz * away
  c.mom[i] = 0
  c.foe[i] = -1
}

/** Knocks somebody off his feet: he goes down where he stands, and needs a moment to get up again. */
export function trip(b: Battle, i: number, time: number) {
  const c = b.crowd
  if (c.big[i] || c.layer[i] >= FOE_AIR || i === b.hero.i) { if (!c.big[i]) reel(b, i, .3); return }
  if (c.act[i] >= FLY) return
  c.act[i] = DOWN
  c.actT[i] = 0
  c.actD[i] = time
  c.mom[i] = 0
}

/** What a stroke does, before shields and luck: everything both sides have learnt, and where on the block it lands. */
function power(b: Battle, i: number, j: number, from: number) {
  const c = b.crowd, style = ARMS[c.def[i].kind], own = c.layer[i] & 1, v = versus(c.def[i].kind, c.def[j].kind), band = c.role[i], resolve = b.squads.byId.get(c.squad[own ? i : j])?.resolve ?? 0
  let k = BITE * style.beat * style.might * (.78 + b.rng.next() * .44) * (v > 0 ? MATCH.better : v < 0 ? MATCH.worse : 1) * (band === BLADE ? TRIO.harm : 1) * (1 - JAM.harm * c.jam[i])
  if (own) {
    const hero = i === b.hero.i, s = hero ? undefined : b.campOf(i), skill = hero || c.layer[i] !== ALLY ? null : b.edgeAt(i, from)
    k *= c.atk[i] * (1 + b.boonAtk[i]) * (1 + resolve) * (c.big[j] && s ? s.vsBig : 1) * (c.weakT[j] > 0 ? 1.25 : 1) * (b.drums > 0 && !hero ? DRUMS.might : 1) * (skill ? skill.atk : 1)
    if (c.def[j].pikes && from === FRONT) k *= v > 0 ? PIKES.hewn : PIKES.parry
    if (c.mark[i] & 1 && s) { k *= 1 + s.charge; c.mark[i] &= ~1 }
    if (!hero && c.mark[i] & 2) { c.mark[i] &= ~2; k *= surprise(b.studies).might; b.sprung = true }
    return k
  }
  const { def } = c, skill = j === b.hero.i || c.layer[j] !== ALLY ? null : b.edgeAt(j, from)
  k *= c.atk[i] * (c.slowK[i] > 1 ? DRUM.might : 1) * (def[i].cleave && c.hp[i] < c.maxHp[i] * .5 ? 1.4 : 1) * (skill ? skill.taken : 1) / (1 + b.boonHp[j]) / (1 + resolve)
  if (def[i].pikes && from === FRONT) k *= v < 0 ? PIKES.blunt : PIKES.might
  return k
}

/** Takes the harm, and says what becomes of the body: it stands, reels, flies or falls for good. */
function suffer(b: Battle, i: number, j: number, harm: number, ux: number, uz: number, hard: number, from: number, stroke: number) {
  const c = b.crowd, own = c.layer[i] & 1, hero = i === b.hero.i, s = own && !hero ? b.campOf(i) : undefined, fresh = c.hurt[j]
  c.hp[j] -= harm
  c.hurt[j] = 0
  if (s?.slow) { c.slowK[j] = Math.min(c.slowT[j] > 0 ? c.slowK[j] : 1, 1 - s.slow); c.slowT[j] = 1.3 }
  if (c.hp[j] <= .01) {
    const far = hard > 2.6 ? 1.6 + hard * .8 : .9 + hard * .5
    if (own) {
      if (b.covered[i]) b.tally.guarded++
      if (b.sprung) b.tally.sprung++
      if (from === BACK) b.tally.behind++
      else if (from === SIDE) b.tally.flanked++
      const q = b.squads.byId.get(c.squad[j])
      b.slay(j, 'clash', ux * far, uz * far, hero ? 'hero' : 'troops', hard, stroke)
      grieve(b, q, from)
    } else b.fall(j, c.x[i], c.z[i], hard > 2.6 ? 1 : 0, hard, stroke)
    return
  }
  if (hard > 2.3) toss(b, j, ux, uz, hard)
  else {
    const m = Math.min(2.4, hard * 1.1)
    c.vx[j] += ux * m; c.vz[j] += uz * m
    // Nobody is kept reeling by a hail of light blows, and nobody at full tilt is stopped by one.
    if (hard > (c.mom[j] > .35 ? 2 : 1.5) || c.mom[j] <= .35 && fresh > .55 && b.rng.next() < .32 + hard * .3) reel(b, j, .2 + Math.min(.22, hard * .1))
  }
}

/** One stroke, or a share of it, meets one body. Tells how much of that is spent: what is left goes on into the next one. */
function strike(b: Battle, i: number, j: number, share: number, first: boolean): number {
  const c = b.crowd, { x, z, hd, act, stunT, def } = c
  if (!c.alive[j]) return 0
  // The shield of a band steps before the other two.
  if (c.role[j] > SHIELD) { const g = c.lead[j]; if (g >= 0 && c.alive[g] && act[g] < REEL && Math.hypot(x[g] - x[j], z[g] - z[j]) < TRIO.reach && b.rng.next() < TRIO.steal) j = g }
  const own = c.layer[i] & 1, f = own ? j : i, a = own ? i : j, A = ARMS[def[i].kind], D = ARMS[def[j].kind], stroke = c.move_[i], w = WEIGHT[stroke]
  const q = b.squads.byId.get(c.squad[f]), mine = b.squads.byId.get(c.squad[a]), hero = a === b.hero.i
  const dx = x[j] - x[i], dz = z[j] - z[i], d = Math.hypot(dx, dz) || .01, ux = dx / d, uz = dz / d, y = (def[j].y ?? 0) + def[j].height * .62
  const from = q && !q.air ? b.bearing(q, a, f) : FRONT, mould = FORM_PLANS[(own ? mine : q)?.form ?? 'block'], heavy = A.force >= 3 && !c.big[j]
  if (q) { q.fray = b.clock; if (hero || q.air || !b.loose(a)) q.pin = b.clock }
  if (mine) mine.fray = b.clock
  b.sprung = false
  let harm = power(b, i, j, from) * share * w.harm * mould.bite * crush(pack[j], j === b.hero.i && c.around(ALLY, x[j], z[j], ALONE.reach) < ALONE.ours ? ALONE.gang : c.big[j] && act[j] >= DOWN ? SPRAWL : GANG) * Math.max(HIDE, Math.min(1, (def[i].mass / def[j].mass) ** .22))
  // Shields, wards and vehicles shelter a block of the horde. A shield wall looks one way only.
  const cover = own ? q?.cover : null, s = own && !hero ? b.campOf(i) : undefined
  if (cover && j !== q!.vehicle && !(cover.kind === 'shields' && from !== FRONT)) {
    b.batter(q!, harm * (s ? s.vsCover : 1) * .7, x[j], z[j], hero ? 'hero' : 'troops')
    if (first) b.emit({ k: 'clang', x: x[j] - ux * def[j].r, z: z[j] - uz * def[j].r, y, a: Math.atan2(ux, uz), n: 1, kind: cover.kind === 'ward' ? 'ward' : A.arm })
    if (act[j] === FREE) { act[j] = GUARD; c.actT[j] = 0; c.actD[j] = .34 }
    return 1
  }
  if (own && q && j === q.vehicle) harm *= (s ? s.vsCover : 1) * .7
  const face = -(Math.sin(hd[j]) * ux + Math.cos(hd[j]) * uz), form = FORM_PLANS[(own ? q : mine)?.form ?? 'block'], runs = own === 1 && !!q?.flee, helpless = act[j] >= REEL || stunT[j] > .1 || runs
  // Is his guard down, and does the striker see it?
  if (!own && mine?.drive && mine.form === 'snake' && !A.mounted && def[i].kind !== 'berserker') harm *= PASSING
  // In a block that is shut in or has just been cut in two nobody knows where the next blow will come from.
  const lost = own === 1 && !!q && q.upset > b.clock && !c.big[j]
  const shadow = c.role[i] === SHADOW, seen = (helpless || c.open[j] > 0) && b.rng.next() < (shadow ? 1 : hero ? HOME.hero : own ? HOME.ours : HOME.theirs)
  if (helpless) harm *= HELPLESS
  else if (lost || face < -.25 && !c.big[j]) harm *= BLIND
  else if (face > .15 && !seen) {
    // No wall of shields stops a tree trunk.
    if (!heavy) harm *= form.front
    const luck = b.rng.next() / (1 - JAM.guard * c.jam[j]), wall = c.role[j] === SHIELD, match = versus(def[i].kind, def[j].kind), block = Math.min(wall ? .84 : .72, D.block * form.guard + (wall ? TRIO.block : 0)) * (heavy ? c.big[i] ? .3 : .55 : 1) * (match > 0 && A.arm === 'hammer' ? .45 : 1), at = { x: x[j] - ux * def[j].r, z: z[j] - uz * def[j].r, y, a: Math.atan2(ux, uz), side: own }
    if (luck < block) {
      harm *= LEAK
      if (act[j] !== STRIKE || c.actT[j] < c.actD[j] * .2) { act[j] = GUARD; c.actT[j] = 0; c.actD[j] = .32 }
      const m = Math.min(2.6, A.force * w.force * .9 / def[j].mass)
      c.vx[j] += ux * m; c.vz[j] += uz * m
      b.emit({ k: 'clang', ...at, n: Math.min(3, A.force * w.force), kind: A.arm })
      if (!c.big[i]) c.open[i] = Math.max(c.open[i], wall ? OPEN.shield : OPEN.block)
      if (c.role[i] === BLADE) c.open[j] = Math.max(c.open[j], OPEN.blade)
      c.hp[j] -= harm
      if (c.hp[j] <= .01) suffer(b, i, j, 0, ux, uz, .4, from, stroke)
      return 1
    }
    if (luck < block + D.parry * (match > 0 ? MATCH.parry : match < 0 ? 1.6 : 1) && !c.big[i]) {
      // Turned aside: the striker stumbles past, and the answer comes at once.
      reel(b, i, .3)
      c.open[i] = OPEN.parry
      c.cool[j] = Math.min(c.cool[j], .04)
      if (act[j] === FREE) { act[j] = GUARD; c.actT[j] = 0; c.actD[j] = .2 }
      b.emit({ k: 'parry', ...at, n: 1, kind: A.arm })
      return 1
    }
  }
  let hard = A.force * w.force * (first ? 1 : .75) / Math.max(.8, def[j].mass)
  if (seen) {
    harm *= shadow ? HOME.shadow * (1 + HOME.rank * Math.max(0, (own ? b.studies['tac-trio'] ?? 0 : 1) - 1)) : HOME.harm
    hard = hard * HOME.force + (shadow ? HOME.hurl : .5) / Math.sqrt(Math.max(.8, def[j].mass))
    b.emit({ k: 'crit', x: x[j] - ux * def[j].r * .5, z: z[j] - uz * def[j].r * .5, y, a: Math.atan2(ux, uz), n: shadow ? 2 : hero ? 1.6 : 1, kind: A.arm, side: own, r: def[j].r, i: j })
    if (own) { b.tally.crits++; if (q) shake(b, q, SHOCK.crit) }
    c.open[j] = 0
  } else if (c.role[i] === BLADE) c.open[j] = Math.max(c.open[j], OPEN.blade)
  const spent = Math.min(1, c.hp[j] / harm)
  if (!seen && (first || c.big[i])) b.emit({ k: 'hit', x: x[j] - ux * def[j].r * .6, z: z[j] - uz * def[j].r * .6, y, a: Math.atan2(ux, uz), n: Math.min(6, hard), kind: A.arm, side: own, r: def[j].r })
  suffer(b, i, j, harm, ux, uz, hard, from, stroke)
  return spent
}

/** The stroke lands: on its opponent if he is still there, on whoever has taken his place, and on others beside him. */
function connect(b: Battle, i: number) {
  const c = b.crowd, { x, z, r, def } = c, style = ARMS[def[i].kind], other = c.layer[i] ^ 1
  let j = c.foe[i]
  if (j < 0 || !c.alive[j] || Math.hypot(x[j] - x[i], z[j] - z[i]) - r[i] - r[j] > style.reach + .35) j = c.nearest(other, x[i], z[i], r[i] + style.reach)
  if (j < 0) return
  const s = c.layer[i] & 1 && i !== b.hero.i ? b.campOf(i) : undefined, extra = s?.sweep ?? c.def[i].cleave ?? 0, most = style.wide + extra, marks = [j]
  if (most) {
    const hx = x[j] - x[i], hz = z[j] - z[i], l = Math.hypot(hx, hz) || 1, n = c.around(other, x[i], z[i], r[i] + style.reach + .15)
    for (let k = 0; k < n && marks.length <= most; k++) { const o = c.found[(k + i) % n]; if (o !== j && ((x[o] - x[i]) * hx + (z[o] - z[i]) * hz) / l > -.1 * r[i]) marks.push(o) }
  }
  // A strong arm is not wasted on a weak body: the swing goes on into the next one. Giants catch everybody in reach at once.
  const arc = Math.min(marks.length, style.wide + 1)
  let left = 1
  for (let k = 0; k < arc && left > .12 && c.alive[i]; k++) {
    const give = c.big[i] ? left / (arc - k) : left
    left -= give * strike(b, i, marks[k], give, !k)
  }
  for (let k = arc; k < marks.length && c.alive[i]; k++) strike(b, i, marks[k], .6, false)
  // Whoever has just swung a tree trunk needs a moment to get it back.
  if (style.force >= 3 && c.alive[i] && i !== b.hero.i) c.open[i] = OPEN.heavy
}

/** Who comes in hard enough to run somebody over: riders, giants, birds of prey, and everybody in a wedge that has broken into a run. */
const charging = (b: Battle, i: number) => { const d = b.crowd.def[i], A = ARMS[d.kind]; if (A.mounted || d.big || A.arm === 'claw') return true
  const q = b.squads.byId.get(b.crowd.squad[i])
  return !!q && q.drive && q.form !== 'snake'
}
/** The most of his health that running onto somebody's points costs a man. */
const IMPALE = .55
/** Foot soldiers in a wedge want to get through: they run each man over once, with all they have, and jump over whoever lies there. Horses and giants trample on. */
const SHOULDER = 1.3
/** What still lands on somebody who winds round the block at full speed: he is out of reach again before most blows come down. Horses and madmen are quicker than that, which is why they break a snake. */
const PASSING = .5
/** Somebody arrives at a run. Whoever is lighter goes down; set points turn it round. True when that was all there was to it. */
function crash(b: Battle, i: number, j: number) {
  const c = b.crowd, { x, z, vx, vz, def, mom } = c, dx = x[j] - x[i], dz = z[j] - z[i], d = Math.hypot(dx, dz) || .01, ux = dx / d, uz = dz / d
  const speed = (vx[i] - vx[j] * .5) * ux + (vz[i] - vz[j] * .5) * uz
  if (speed < 1.7 || d - c.r[i] - c.r[j] > .5) return false
  const own = c.layer[i] & 1, f = own ? j : i, a = own ? i : j, q = b.squads.byId.get(c.squad[f]), mine = b.squads.byId.get(c.squad[a]), A = ARMS[def[i].kind], D = ARMS[def[j].kind]
  const run = FORM_PLANS[(own ? mine : q)?.form ?? 'block'], stand = FORM_PLANS[(own ? q : mine)?.form ?? 'block'], drill = drilled(b.studies), from = q && !q.air ? b.bearing(q, a, f) : FRONT
  const face = -(Math.sin(c.hd[j]) * ux + Math.cos(c.hd[j]) * uz), ready = c.act[j] < REEL && c.stunT[j] <= 0 && face > .3, y = (def[j].y ?? 0) + def[j].height * .55
  if (q) { q.fray = b.clock; if (!b.loose(a)) q.pin = b.clock }
  if (mine) mine.fray = b.clock
  b.sprung = false
  const at = { x: x[i] + ux * c.r[i], z: z[i] + uz * c.r[i], y, a: Math.atan2(ux, uz), side: own }
  const push = def[i].mass * speed * mom[i] * A.shock * run.shock * (own ? drill : 1), hold = def[j].mass * 3.3 * (ready ? D.brace : .8) * stand.brace * (c.role[j] ? TRIO.brace : 1) * (own ? 1 : drill), k = push / hold
  if (ready && D.brace * stand.brace * (own ? 1 : drill) > 3 && !D.mounted && !c.big[j] && j !== b.hero.i && from === FRONT && !c.big[i]) {
    // It runs onto the points. That stops the best of them, but one spear does not kill him.
    mom[i] = 0
    b.emit({ k: 'crash', ...at, n: 1, kind: 'pike' })
    suffer(b, j, i, Math.min(c.maxHp[i] * IMPALE, power(b, j, i, from) * (A.mounted ? 1.9 : 1.25)), -ux, -uz, A.mounted ? .9 : 1.6, from, 3)
    return true
  }
  const cover = own ? q?.cover : null, s = own && i !== b.hero.i ? b.campOf(i) : undefined
  const jolt = power(b, i, j, from) * Math.min(1.2, .35 + k * .13), harm = jolt * (A.mounted || c.big[i] || c.layer[i] >= FOE_AIR ? 1 : SHOULDER)
  // The first shock of a wedge goes through the whole block, even when it is much bigger than the wedge.
  if (own && q && mine?.drive && mine.form === 'wedge' && mine.struck !== q.id) { mine.struck = q.id; shake(b, q, SHOCK.charge * Math.min(1.2, .6 + mine.count * def[i].mass / Math.max(1, q.count * def[j].mass) * .6)) }
  b.emit({ k: 'crash', ...at, n: Math.min(6, k), kind: A.arm })
  if (cover && j !== q!.vehicle && !(cover.kind === 'shields' && from !== FRONT)) {
    // A wedge bursts open what single blows only dent.
    b.batter(q!, jolt * (s ? s.vsCover : 1) * run.breach, x[j], z[j], 'troops')
    mom[i] *= run.breach > 1 ? .6 : .1
    if (k > 1.6) toss(b, j, ux, uz, Math.min(3, k * .7))
    return true
  }
  mom[i] = k > 1.35 ? Math.max(0, mom[i] - Math.min(.6, .5 / k)) : 0
  suffer(b, i, j, harm, ux, uz, k > 2.3 ? 2.4 + Math.min(4, k * .5) : k > .7 ? 1.6 : .8, from, 3)
  if (k > 1.25 && k <= 2.3 && c.alive[j]) trip(b, j, .3 + k * .12)
  if (k <= .8 && c.alive[i]) reel(b, i, .18)
  return true
}

/** Whoever was thrown comes down on somebody else, and takes him off his feet as well. */
function land(b: Battle, i: number) {
  const c = b.crowd, v = Math.hypot(c.vx[i], c.vz[i])
  b.emit({ k: 'thud', x: c.x[i], z: c.z[i], n: c.def[i].mass, r: v })
  c.vy[i] = 0
  if (v < .7) return
  const n = c.around(c.layer[i], c.x[i], c.z[i], c.r[i] + .3)
  let m = 0
  for (let k = 0; k < n && m < 2; k++) { const j = c.found[k]; if (j !== i && c.act[j] < FLY && !c.big[j] && b.rng.next() < .55) { trip(b, j, .35); c.vx[j] += c.vx[i] * .5; c.vz[j] += c.vz[i] * .5; m++ } }
}

/** One step of every fight on the field. */
export function brawl(b: Battle, dt: number) {
  const c = b.crowd, { n, alive, act, actT, actD, foe, press, cool, mom, pace, speed, hurt, spent, swing, stunT, def, raise, layer } = c
  let fights = 0
  pack.fill(0, 0, n)
  for (let i = 0; i < n; i++) if (alive[i] && foe[i] >= 0 && act[i] < REEL) pack[foe[i]] += c.role[i] ? .34 : b.squads.byId.get(c.squad[i])?.feat ? .4 : 1
  for (let i = 0; i < n; i++) {
    if (!alive[i]) continue
    hurt[i] += dt
    if (cool[i] > 0) cool[i] -= dt
    if (swing[i] > 0) swing[i] -= dt
    if (c.open[i] > 0) c.open[i] -= dt
    if (act[i] === DOWN && c.vy[i] < 0) land(b, i)
    if (act[i] !== FREE) {
      actT[i] += dt
      if (act[i] === STRIKE && !spent[i] && actT[i] >= actD[i] * CONTACT) { spent[i] = 1; connect(b, i); if (!alive[i]) continue }
      if (act[i] !== FLY && actT[i] >= actD[i]) {
        if (act[i] === DOWN) { act[i] = RISE; actT[i] = 0; actD[i] = c.big[i] ? ROPES.rises : .46 } else act[i] = FREE
      }
    }
    mom[i] = act[i] >= REEL ? 0 : pace[i] > speed[i] * .68 ? Math.min(1, mom[i] + dt * 1.15) : Math.max(0, mom[i] - dt * 2.2)
    let j = foe[i]
    if (j < 0 || !alive[j]) { press[i] = 0; foe[i] = -1; continue }
    // A band goes for one victim together, as long as all of it can reach him.
    const part = c.role[i], g = part > SHIELD ? c.lead[i] : -1
    if (g >= 0 && alive[g] && foe[g] >= 0 && foe[g] !== j) { const o = foe[g]; if (alive[o] && Math.hypot(c.x[o] - c.x[i], c.z[o] - c.z[i]) < c.r[i] + c.r[o] + c.reach[i]) j = foe[i] = o }
    press[i] += dt
    if (act[i] >= REEL || act[i] === STRIKE || stunT[i] > 0) continue
    // Whoever carries a keg goes off at the first touch.
    if (def[i].powder) { b.slay(i, 'clash', 0, 0, 'troops'); continue }
    fights++
    // On foot nobody stops to strike while the wedge is running, and whoever is down already is jumped over.
    const rush = charging(b, i), bold = rush && mom[i] > .3 && !c.big[i] && !ARMS[def[i].kind].mounted && layer[i] < FOE_AIR
    if (mom[i] > .4 && rush && !(bold && act[j] >= DOWN) && crash(b, i, j) || bold) continue
    // Whoever hangs on to a rope has no hand free.
    if (cool[i] > 0 || raise[i] > 0 || c.rope[i] >= 0) continue
    // Nobody who runs for his life strikes back, and the third of a band waits until there is a gap.
    if (!(c.layer[i] & 1) && b.squads.byId.get(c.squad[i])?.flee) continue
    if (part === SHADOW && g >= 0 && c.open[j] <= 0 && act[j] < REEL && press[i] < TRIO.wait) continue
    if (part === SHADOW) press[i] = 0
    const style = ARMS[def[i].kind], quick = c.slowT[i] > 0 && c.slowK[i] < 1 ? .55 + c.slowK[i] * .45 : 1
    act[i] = STRIKE
    actT[i] = 0
    actD[i] = style.time * (.92 + b.rng.next() * .16) / quick
    spent[i] = 0
    c.move_[i] = part === SHADOW && act[j] < DOWN ? THRUST : act[j] === DOWN && !c.big[i] && style.arm !== 'claw' && style.arm !== 'fist' ? FINISH : style.moves[c.combo[i] % style.moves.length]
    c.combo[i]++
    cool[i] = style.beat * (.86 + b.rng.next() * .28) / quick * (1 + JAM.beat * c.jam[i])
  }
  b.fights = fights
}
export { STROKES }
