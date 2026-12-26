// What the horde does on its own account. Its giants do not wait to be run into: they wind up, the ground where the blow will
// land fills with red, and then everything in that circle suffers, soldiers, hero, walls and buildings alike. What has left the
// hand flies on even when the thrower has fallen. The tricks of the special troops are here as well.
import { blast } from './combat'
import { ALLY, ALLY_AIR, FOE, FOE_AIR, REEL } from './crowd'
import type { Battle, Building } from './engine'
import { layRoute, plankDistance, type Point } from './ground'
import type { Squad } from './squads'
import { isTower } from './tech'
import { FORM_PLANS, TRIO } from './formations'
import { toss } from './melee'
import { shade } from './tactics'
import type { FoeKind } from './types'
import { UNITS } from './units'

export type Blow = 'sweep' | 'butt' | 'slam' | 'stomp' | 'blaze' | 'breath' | 'rock' | 'boulder' | 'stone' | 'pot' | 'bomb' | 'meteor' | 'powder'
interface Strike {
  k: Blow
  /** Seconds the body winds up, and seconds of rest afterwards. */
  wind: number
  rest: number
  /** Radius of the circle that suffers. */
  r: number
  /** Harm to a body as a multiple of the striker's attack, and harm to each building and piece of wall. */
  harm: number
  smash: number
  /** For blows close by: how far ahead of its middle they land, and how many must stand there to be worth one. */
  ahead?: number
  least?: number
  /** For what it throws: how far and how near, seconds in the air, height of the arc, how many at once, and how far they scatter. */
  reach?: number
  near?: number
  fly?: number
  arc?: number
  many?: number
  stray?: number
  /** How hard bodies are flung away, seconds they are stunned, and seconds the ground goes on burning. */
  push?: number
  stun?: number
  fire?: number
  /** Buildings before soldiers. */
  razes?: boolean
  /** Hits flyers instead of whoever stands on the ground. */
  air?: boolean
}

/** What each giant can do, the blow it likes best first. */
export const WRATH: Partial<Record<FoeKind, Strike[]>> = {
  ogre: [{ k: 'sweep', wind: .55, rest: 2.3, r: 2.4, ahead: 1.5, least: 3, harm: .95, smash: 36, push: 4 }],
  golem: [
    { k: 'slam', wind: .85, rest: 3.4, r: 4.3, ahead: 1, least: 4, harm: 1.3, smash: 90, push: 7, stun: .5 },
    { k: 'rock', wind: .8, rest: 4.6, r: 2.7, reach: 17, near: 5, fly: 1.15, arc: 4, harm: .9, smash: 50, push: 5, fire: 3 },
  ],
  titan: [
    { k: 'stomp', wind: 1, rest: 3.6, r: 6.6, ahead: .6, least: 6, harm: 1.5, smash: 160, push: 10, stun: .9 },
    { k: 'boulder', wind: .9, rest: 4.8, r: 3, reach: 23, near: 7, fly: 1.35, arc: 7, many: 3, stray: 4.5, harm: .9, smash: 72, push: 7 },
  ],
  overlord: [
    { k: 'blaze', wind: .8, rest: 3, r: 4.6, ahead: 3.6, least: 4, harm: 1.2, smash: 80, push: 6, fire: 2.4 },
    { k: 'meteor', wind: 1.1, rest: 6, r: 2.4, reach: 19, near: 4, fly: 1.2, arc: 0, many: 7, stray: 7, harm: .9, smash: 60, push: 4, fire: 2 },
  ],
  drake: [
    { k: 'breath', wind: .35, rest: 2.6, r: 3, ahead: 3, least: 1, harm: .8, smash: 0, air: true },
    { k: 'bomb', wind: .3, rest: 4.2, r: 2.3, reach: 11, near: 0, fly: .95, arc: 0, many: 4, harm: .8, smash: 50, push: 4, fire: 2.2 },
  ],
  airship: [{ k: 'bomb', wind: .15, rest: 1.7, r: 2.2, reach: 3, near: 0, fly: 1, arc: 0, harm: .8, smash: 52, push: 4 }],
  ram: [{ k: 'butt', wind: .45, rest: 2.2, r: 1.5, ahead: 3.2, least: 2, harm: .9, smash: 0, push: 6 }],
  wagon: [{ k: 'pot', wind: .4, rest: 4, r: 2, reach: 12.5, near: 3, fly: 1, arc: 3, many: 2, stray: 3, harm: .55, smash: 28, fire: 2.4 }],
  catapult: [{ k: 'stone', wind: 1, rest: 5.4, r: 2.6, reach: 19, near: 7, fly: 1.7, arc: 8, harm: 1, smash: 80, push: 5, razes: true }],
}
/** How far an axe flies, seconds between two of them, and how rarely one is meant for the hero. */
const AXE = { reach: 10, rest: 1.9, hero: .15, harm: .62 }
/** How far a drum is heard, and how much faster those who hear it run. They also hit harder. */
export const DRUM = { reach: 8, haste: 1.2, might: 1.25 }
/** Skeletons raised at a time, seconds between, and how often one necromancer can do it. */
const GRAVE = { many: 7, files: 5, rest: 6.5, times: 6 }

/** A blow on its way: the circle on the ground tells everyone where it will land. */
export interface Omen {
  k: Blow
  /** The kind of foe it comes from, and whoever is winding up for it, or -1 once it is on its way by itself. */
  from: FoeKind
  by: number
  gen: number
  x: number
  z: number
  r: number
  /** Seconds until it lands, all of its seconds, and those it spends in the air at the end. */
  left: number
  total: number
  fly: number
  x0: number
  y0: number
  z0: number
  arc: number
  ahead: number
  harm: number
  smash: number
  push: number
  stun: number
  fire: number
  air: boolean
}

/** Harm to one defender from a blow that comes from a point. */
export function harry(b: Battle, i: number, dmg: number, x: number, z: number, push = 0) {
  const c = b.crowd
  if (!c.alive[i]) return
  const dx = c.x[i] - x, dz = c.z[i] - z, d = Math.hypot(dx, dz) || .01, shove = push / Math.sqrt(c.def[i].mass)
  c.hp[i] -= dmg / (1 + b.boonHp[i]) * (b.covered[i] && i !== b.hero.i ? shade(b.studies, b.loose(i)) : 1)
  c.hurt[i] = 0
  if (c.hp[i] <= .01) b.fall(i, c.x[i] - dx / d * (1 + push), c.z[i] - dz / d * (1 + push), push ? 1 : 0, shove)
  else if (shove > 2.2 && i !== b.hero.i && !c.big[i] && c.layer[i] === ALLY) toss(b, i, dx / d, dz / d, shove)
  else if (shove > .2 && i !== b.hero.i) { c.vx[i] += dx / d * shove * 1.6; c.vz[i] += dz / d * shove * 1.6; c.stunT[i] = Math.max(c.stunT[i], .16) }
}
/** Harm to every defender in a circle, on the ground or in the air. */
export function maul(b: Battle, x: number, z: number, r: number, dmg: number, o: { push?: number; stun?: number; air?: boolean } = {}) {
  const c = b.crowd, n = c.around(o.air ? ALLY_AIR : ALLY, x, z, r)
  // Whoever bursts when it falls looks around as well, so the list is kept.
  for (const i of Array.from(c.found.subarray(0, n))) {
    if (!c.alive[i]) continue
    const form = FORM_PLANS[i === b.hero.i ? 'block' : b.squads.byId.get(c.squad[i])?.form ?? 'block']
    harry(b, i, dmg * (Math.hypot(c.x[i] - x, c.z[i] - z) < r * .6 ? 1 : .7) * form.blasts * (c.role[i] ? TRIO.blasts : 1), x, z, o.push)
    if (o.stun && c.alive[i] && i !== b.hero.i) c.stunT[i] = Math.max(c.stunT[i], o.stun)
  }
}
/** Whether somebody lies in ambush where the horde does not see him. */
const hidden = (b: Battle, i: number) => !!b.squads.byId.get(b.crowd.squad[i])?.lurks
/** Defenders in a circle whom the horde can see. */
function seen(b: Battle, layer: number, x: number, z: number, r: number) {
  const c = b.crowd, n = c.around(layer, x, z, r)
  let m = 0
  for (let k = 0; k < n; k++) if (!hidden(b, c.found[k])) m++
  return m
}
const edge = (o: Building, x: number, z: number) => Math.hypot(Math.max(0, Math.abs(o.x - x) - o.half), Math.max(0, Math.abs(o.z - z) - o.half))
/** Harm to every building and every piece of wall in a circle. */
export function smash(b: Battle, x: number, z: number, r: number, dmg: number, from: FoeKind) {
  for (const o of b.buildings) {
    if (edge(o, x, z) >= r) continue
    o.hp -= dmg
    o.hurt = 0
    o.bashed = from
    b.emit({ k: 'crack', x: o.x, z: o.z, r: o.half, kind: o.kind, n: o.hp / o.max })
  }
  for (const w of b.walls) if (plankDistance({ ...w, half: 1, thick: .55 }, x, z) < r) { w.hp -= dmg; w.hurt = Math.min(w.hurt, 1.4) }
}

/** Where a body's blow lands. */
const before = (b: Battle, i: number, ahead: number): Point => ({ x: b.crowd.x[i] + Math.sin(b.crowd.hd[i]) * ahead, z: b.crowd.z[i] + Math.cos(b.crowd.hd[i]) * ahead })
function threaten(b: Battle, i: number, s: Strike, x: number, z: number, late = 0) {
  const c = b.crowd, k = c.atk[i] / c.def[i].atk, total = s.wind + late + (s.fly ?? 0)
  b.omens.push({
    k: s.k, from: c.def[i].kind as FoeKind, by: i, gen: c.gen[i], x, z, r: s.r, left: total, total, fly: s.fly ?? 0, x0: x, y0: 0, z0: z, arc: s.arc ?? 0, ahead: s.ahead ?? 0,
    harm: c.atk[i] * s.harm, smash: s.smash * Math.sqrt(k), push: s.push ?? 0, stun: s.stun ?? 0, fire: s.fire ?? 0, air: !!s.air,
  })
}

/** A blow at whoever stands close by, as long as it is worth the effort. */
function strike(b: Battle, i: number, s: Strike) {
  const c = b.crowd, at = before(b, i, s.ahead!), h = b.hero.i
  const worth = seen(b, s.air ? ALLY_AIR : ALLY, at.x, at.z, s.r) >= s.least! || !s.air && (h >= 0 && Math.hypot(c.x[h] - at.x, c.z[h] - at.z) < s.r
    || s.smash > 0 && (b.buildings.some(o => edge(o, at.x, at.z) < s.r * .8) || b.walls.some(w => w.hurt < 1.4 && Math.hypot(w.x - at.x, w.z - at.z) < s.r)))
  if (worth) threaten(b, i, s, at.x, at.z)
  return worth
}
/** The best thing in reach to throw at: a building, a knot of soldiers, the hero, or a wall that holds the horde up. */
function target(b: Battle, i: number, s: Strike): Point | null {
  const c = b.crowd, x = c.x[i], z = c.z[i], { rng } = b, lead = (s.wind + s.fly!) * .75, { ground } = b.map
  let best: Point | null = null, top = 0
  const weigh = (px: number, pz: number, v: number) => {
    const d = Math.hypot(px - x, pz - z), w = v * rng.range(.6, 1.4)
    if (d >= s.near! && d <= s.reach! && w > top && ground.inside(px, pz)) { top = w; best = { x: px, z: pz } }
  }
  for (const o of b.buildings) if (Math.hypot(o.x - x, o.z - z) < s.reach!) weigh(o.x, o.z, (isTower(o.kind) ? 1.1 : .8) * (s.razes ? 2 : 1))
  const n = c.around(ALLY, x, z, s.reach!)
  if (n) for (const j of Array.from({ length: 8 }, () => c.found[rng.int(0, n - 1)])) if (!hidden(b, j)) weigh(c.x[j] + c.vx[j] * lead, c.z[j] + c.vz[j] * lead, j === b.hero.i ? .5 : c.density(ALLY, c.x[j], c.z[j]) / 12)
  for (const w of b.walls) if (w.hurt < 1.5) weigh(w.x, w.z, .9)
  return best
}
export function volleySize(s: Pick<Strike, 'k' | 'many'>, wounded: boolean) {
  const base = s.many ?? 1
  return s.k === 'bomb' ? base : Math.round(base * (wounded ? 1.6 : 1))
}
/** Something thrown at a target, or a row of bombs let go over whatever is below. */
function hurl(b: Battle, i: number, s: Strike) {
  const c = b.crowd, { rng } = b, many = volleySize(s, c.hp[i] < c.maxHp[i] * .5)
  if (s.k === 'bomb') {
    const dx = Math.sin(c.hd[i]), dz = Math.cos(c.hd[i]), row = s.many ?? 1, step = s.r, mid = 1 + (row - 1) * step / 2, x = c.x[i] + dx * mid, z = c.z[i] + dz * mid
    const prey = c.around(ALLY, x, z, mid + .8) > 4 || b.buildings.some(o => edge(o, x, z) < mid + .4)
    if (prey) for (let k = 0; k < row; k++) threaten(b, i, s, c.x[i] + dx * (1 + k * step), c.z[i] + dz * (1 + k * step), k * .16)
    return prey
  }
  const at = target(b, i, s)
  if (!at) return false
  for (let k = 0; k < many; k++) {
    const a = rng.next() * Math.PI * 2, d = k || s.k === 'meteor' ? rng.range(s.r * .7, s.stray ?? 0) : 0
    threaten(b, i, s, at.x + Math.sin(a) * d, at.z + Math.cos(a) * d, k * .15)
  }
  return true
}

/** Everything the horde does by itself in one step: blows that land, and those that begin. */
export function rage(b: Battle, dt: number) {
  const c = b.crowd, { omens } = b, { ground } = b.map
  for (let k = omens.length - 1; k >= 0; k--) {
    const o = omens[k]
    if (o.by >= 0) {
      const i = o.by, gone = !c.alive[i] || c.gen[i] !== o.gen
      // Whoever is struck down or stunned while winding up does not get to strike.
      if (gone || c.stunT[i] > .25 || c.act[i] >= REEL) { if (!gone) { c.raise[i] = 0; c.rest[i] = Math.max(c.rest[i], 1.2) } omens.splice(k, 1); continue }
      if (!o.fly) { const at = before(b, i, o.ahead); o.x = at.x; o.z = at.z }
      c.raise[i] = Math.max(.02, Math.min(1, 1 - (o.left - o.fly) / Math.max(.05, o.total - o.fly)))
      if (o.fly && o.left <= o.fly) launch(b, o)
    }
    if ((o.left -= dt) > 0) continue
    omens.splice(k, 1)
    land(b, o)
  }
  for (let i = 0; i < c.n; i++) {
    if (!c.wild[i] || !c.alive[i]) continue
    if (c.raise[i] < 0) c.raise[i] = Math.min(0, c.raise[i] + dt * 2.6)
    if ((c.rest[i] -= dt) > 0 || c.stunT[i] > .1 || c.act[i] >= REEL || !ground.inside(c.x[i], c.z[i]) || c.z[i] < 1.5) continue
    const { kind } = c.def[i]
    if (kind === 'hurler') axe(b, i)
    else if (kind === 'drummer') drum(b, i)
    else if (kind === 'necromancer') exhume(b, i)
    else fume(b, i, WRATH[kind as FoeKind]!)
  }
}
function fume(b: Battle, i: number, list: Strike[]) {
  const c = b.crowd
  // Even in the thick of it a giant that can throw does so every third time.
  for (const s of list.length > 1 && c.mark[i] % 3 === 2 ? [list[1], list[0]] : list) {
    if (!(s.reach ? hurl(b, i, s) : strike(b, i, s))) continue
    c.mark[i]++
    c.rest[i] = s.wind + ((s.many ?? 1) - 1) * .15 + s.rest * b.rng.range(.85, 1.2)
    b.emit({ k: 'windup', i, x: c.x[i], z: c.z[i], y: c.def[i].y ?? 0, r: c.r[i], kind: s.k })
    return
  }
  c.rest[i] = .25
}
/** It leaves the hand: from here on it needs nobody. */
function launch(b: Battle, o: Omen) {
  const c = b.crowd, i = o.by, d = c.def[i]
  c.raise[i] = -1
  o.by = -1
  if (o.k === 'meteor') { o.x0 = o.x - 5; o.y0 = 18; o.z0 = o.z - 7 }
  else { const at = before(b, i, d.r * .5); o.x0 = at.x; o.y0 = d.air ? d.y! - .3 : d.height * .85; o.z0 = at.z }
  b.emit({ k: 'hurl', x: o.x0, z: o.z0, y: o.y0, kind: o.k })
}
function land(b: Battle, o: Omen) {
  const c = b.crowd
  // The trunk of a ram just swings; arms come down and take a moment to recover.
  if (o.by >= 0) { if (o.k === 'butt') { c.raise[o.by] = 0; c.swing[o.by] = .3 } else c.raise[o.by] = -1 }
  b.emit({ k: 'blow', x: o.x, z: o.z, r: o.r, kind: o.k, y: o.air ? 5.6 : 0 })
  maul(b, o.x, o.z, o.r, o.harm, o)
  if (o.smash) smash(b, o.x, o.z, o.r, o.smash, o.from)
  if (o.fire) b.pools.push({ kind: 'fire', x: o.x, z: o.z, r: o.r * .85, left: o.fire, total: o.fire, dps: o.harm * .3, type: 'fire', slow: 0, slowT: 0, tick: .2, against: 1 })
  // Powder does not ask whose side anyone is on, but it takes a few kegs at once to set off the next.
  if (o.k === 'powder') blast(b, o.x, o.z, o.r, o.harm * .2, 'blast', { push: 2 })
}
/** The keg of a powder imp goes off a moment after its bearer has fallen, so a whole row of them goes up like a fuse. */
export function ignite(b: Battle, i: number) {
  const c = b.crowd, p = c.def[i].powder!, k = c.atk[i] / c.def[i].atk
  b.omens.push({
    k: 'powder', from: c.def[i].kind as FoeKind, by: -1, gen: 0, x: c.x[i], z: c.z[i], r: p.r, left: .1, total: .1, fly: 0, x0: 0, y0: 0, z0: 0, arc: 0, ahead: 0,
    harm: p.harm * k, smash: p.smash * k, push: 4, stun: 0, fire: 0, air: false,
  })
}

// ---- special troops ------------------------------------------------------------------------------------------------------

function axe(b: Battle, i: number) {
  const c = b.crowd, n = c.around(ALLY, c.x[i], c.z[i], AXE.reach), j = n ? c.found[b.rng.int(0, n - 1)] : -1
  if (j < 0 || hidden(b, j) || j === b.hero.i && b.rng.next() > AXE.hero) { c.rest[i] = b.rng.range(.3, .6); return }
  const d = Math.hypot(c.x[j] - c.x[i], c.z[j] - c.z[i])
  c.rest[i] = AXE.rest * b.rng.range(.8, 1.25)
  c.swing[i] = .24
  b.shots.push({ k: 'axe', x0: c.x[i], y0: 1.1, z0: c.z[i], x1: c.x[j], y1: .7, z1: c.z[j], t: 0, dur: Math.max(.15, d / 13), arc: .5 + d * .1, target: j, gen: c.gen[j], dmg: c.atk[i] * AXE.harm, type: 'charge', s: null, shards: 0 })
}
function drum(b: Battle, i: number) {
  const c = b.crowd, n = c.around(FOE, c.x[i], c.z[i], DRUM.reach)
  c.rest[i] = .5
  // Whoever has just been slowed down hears nothing but his own teeth chattering.
  for (let k = 0; k < n; k++) { const j = c.found[k]; if (c.slowT[j] <= 0 || c.slowK[j] >= 1) { c.slowK[j] = DRUM.haste; c.slowT[j] = .65 } }
  c.swing[i] = .2
  if (c.mark[i]++ % 3 === 0) b.emit({ k: 'drum', x: c.x[i], z: c.z[i], r: DRUM.reach })
}
function exhume(b: Battle, i: number) {
  const c = b.crowd, q = b.squads.byId.get(c.squad[i])
  c.rest[i] = GRAVE.rest * b.rng.range(.85, 1.15)
  // In the independent game airborne foes share the field limit and the chief's reserve.
  const foes = c.count[FOE] + (b.level.chief ? c.count[FOE_AIR] : 0)
  if (!q || c.mark[i] >= GRAVE.times || foes > 2400) return
  c.mark[i]++
  c.swing[i] = .3
  const bones = UNITS.skeleton, k = c.maxHp[i] / c.def[i].hp, x = c.x[i], z = c.z[i]
  // They fall in as a block of their own; what several of a group call up at about the same time marches together.
  const block = b.squads.list.find(o => o.def === bones && o.home === q.id && o.age < 3)
    ?? b.squads.make(bones, q.x + q.dx, q.z + q.dz, q.dx, q.dz, layRoute(b.map.ground, b.toCore, q.x, q.z, 0, { end: b.map.core }), GRAVE.files, { home: q.id, entry: q.entry, wave: q.wave, lane: q.lane, off: q.off, rem: q.rem })
  for (let m = 0; m < GRAVE.many; m++) {
    const a = m / GRAVE.many * Math.PI * 2, j = c.add(bones, x + Math.sin(a) * 1.1, z + Math.cos(a) * 1.1, c.hd[i], block.id, bones.hp * k, bones.atk * k)
    if (j < 0) break
    b.doom[j] = 0
    b.squads.join(block, j)
  }
  b.squads.measure(block)
  b.emit({ k: 'exhume', x: c.x[i], z: c.z[i], r: 2 })
}
/** Where an airship heads next: over the nearest building that is not far behind it, and otherwise for the core. */
export function prowl(b: Battle, q: Squad): Point {
  const { core } = b.map, dx = core.x - q.x, dz = core.z - q.z, l = Math.hypot(dx, dz) || 1
  let best: Point = core, bd = 15
  if (l > 11) for (const o of b.buildings) {
    const ox = o.x - q.x, oz = o.z - q.z, d = Math.hypot(ox, oz)
    if (d < bd && (ox * dx + oz * dz) / l > -4) { bd = d; best = o }
  }
  return best
}

// ---- keeping out of the way ----------------------------------------------------------------------------------------------

/** Whether something is about to land on a spot, or it burns there. */
export const doomed = (b: Battle, x: number, z: number, room = .8) => b.omens.some(o => !o.air && o.k !== 'powder' && Math.hypot(o.x - x, o.z - z) < o.r + room) || b.pools.some(p => p.against && Math.hypot(p.x - x, p.z - z) < p.r + .3)
/** The nearest safe spot for somebody who stands where a blow is about to land, or null when there is nothing to run from. */
export function escape(b: Battle, x: number, z: number): Point | null {
  if (!doomed(b, x, z)) return null
  const { ground } = b.map
  for (let d = 1.5; d < 9; d += 1.5) for (let k = 0; k < 12; k++) {
    const px = x + Math.sin(k / 6 * Math.PI) * d, pz = z + Math.cos(k / 6 * Math.PI) * d
    if (ground.inside(px, pz) && ground.clearAt(px, pz) > .5 && !ground.occ[ground.cell(px, pz)] && !doomed(b, px, pz, 1) && !b.crowd.around(FOE, px, pz, 1.5)) return { x: px, z: pz }
  }
  return null
}
