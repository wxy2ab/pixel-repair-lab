// The four specialists of the command tent, aces for short. There is only ever one of each, and the tent trains the next one when
// the last has fallen. Left to themselves they go where they are needed, keep out of the charge and use their skill as soon as it
// is worth its long rest; the player may also take one of them by the hand. A skill lasts only as long as its master stands.
import { ALLY, ALLY_AIR, FOE } from './crowd'
import type { Battle, Building } from './engine'
import { nearestOn, type Point, type Route } from './ground'
import type { AceKind, Text } from './types'
import { UNITS } from './units'
import { escape } from './wrath'

const T = (zh: string, en: string): Text => ({ zh, en })

export const ACES = ['sapper', 'tambour', 'sergeant', 'engineer'] as const satisfies readonly AceKind[]
export interface AcePlan {
  /** What they can do. */
  skill: Text
  about: Text
  /** Gold for the first of them. Successors come for nothing, but it takes the tent so many seconds to train one. */
  cost: number
  train: number
  /** Seconds of rest after the skill, and seconds it lasts. */
  wait: number
  last: number
  /** How far it carries, if that matters. */
  reach: number
  tint: string
  /** Whether it is meant for a spot on the ground. */
  aimed: boolean
}
export const ACE_PLANS: Record<AceKind, AcePlan> = {
  sapper: { skill: T('挖陷阱', 'Dig a pit'), about: T('在敌军路上挖坑盖好，小兵踩上去就掉下去，装满为止。巨兽会崴住脚。', 'Digs covered pits in the horde\'s road. Small ones fall in until it is full, a giant gets its foot stuck.'),
    cost: 80, train: 26, wait: 34, last: 0, reach: 2.6, tint: '#d59a52', aimed: true },
  tambour: { skill: T('鼓舞士气', 'Rally'), about: T('鼓声传得到的士兵攻击更高，也更扛打。', 'Soldiers who hear the drum strike harder and take more to bring down.'),
    cost: 100, train: 30, wait: 46, last: 10, reach: 15, tint: '#ffa24a', aimed: false },
  sergeant: { skill: T('加急操练', 'Crash drill'), about: T('所有兵营出兵快得多。', 'Every camp trains its troops much faster.'),
    cost: 100, train: 30, wait: 54, last: 11, reach: 0, tint: '#8fc7ff', aimed: false },
  engineer: { skill: T('黄金时代', 'Golden age'), about: T('所有防御塔射得更远、更快、更狠。', 'Every tower reaches further, fires faster and hits harder.'),
    cost: 140, train: 34, wait: 60, last: 10, reach: 0, tint: '#ffd75a', aimed: false },
}
/** What the drum adds to a soldier's attack and to what it takes to bring him down. */
export const MORALE = { might: .45, grit: .4 }
/** How much faster camps train while they are drilled. */
export const DRILL = 1.9
/** What the engineer gets out of a tower. */
export const GOLDEN = { range: 1.15, pace: 1.3, dmg: 1.25 }
/** Room in a pit, counted in bodies of the weight of a grunt, how many there may be at a time and how long one takes to dig; for how long a giant is stuck in it and what share of its health the fall costs. */
export const PIT = { room: 60, most: 3, dig: 2, snare: 4, bite: .08, /** Metres between two of them. */ apart: 6, /** Room that a giant's leg takes up. */ leg: 24 }
/** Every further level of the tent: a second more, a shorter rest, more room in the pits and tougher people. */
const RISE = { last: 1, wait: .92, room: 15, hp: .25, train: .88 }
export const aceStats = (kind: AceKind, level: number) => {
  const p = ACE_PLANS[kind], k = Math.max(0, level - 1)
  return { last: p.last && p.last + RISE.last * k, wait: p.wait * RISE.wait ** k, train: p.train * RISE.train ** k, room: PIT.room + RISE.room * k, hp: UNITS[kind].hp * (1 + RISE.hp * k), atk: UNITS[kind].atk * (1 + RISE.hp * k), reach: p.reach }
}

/** Somebody who goes a way of his own instead of marching in a block: the hero and the specialists. */
export interface Walker {
  /** Its body in the crowd, or -1 while it is away. */
  i: number
  route: Route | null
  ri: number
  /** The ground the way was laid on, where it was a moment ago, and for how long it has not got anywhere. */
  seen: number
  lx: number
  lz: number
  stuck: number
}
export interface Ace extends Walker {
  kind: AceKind
  /** Paid for once, and for good. */
  hired: boolean
  /** Seconds until the next one comes out of the tent, and seconds until the skill can be used again. */
  away: number
  wait: number
  /** Whether the player leads it. */
  manual: boolean
  /** Seconds until it looks round again. */
  cool: number
  /** The spot a pit is to be dug at, and for how long he has been at it. */
  job: Point | null
  dug: number
}
/** `room` is what still fits in, `whole` what did at first. `open` counts the seconds since the cover gave way, `laid` is when it was dug. */
export interface Pit { id: number; x: number; z: number; room: number; whole: number; open: number; laid: number }

export const recruit = (kind: AceKind): Ace => ({ kind, hired: false, i: -1, route: null, ri: 0, seen: 0, lx: 0, lz: 0, stuck: 0, away: 0, wait: 0, manual: false, cool: 0, job: null, dug: 0 })
/** Marks their bodies in the crowd, where soldiers carry the number of their camp and everybody else -1. */
export const badge = (kind: AceKind) => -2 - ACES.indexOf(kind)

/** The turn of a walker towards the next point of his way, or nothing once he is there. */
export function stride(b: Battle, w: Walker, speed: number, dt: number, go: (x: number, z: number, passes?: number) => unknown, lost?: () => void): Point | null {
  if (w.route) detour(b, w, speed, dt, go, lost)
  const r = w.route
  if (!r) return null
  const c = b.crowd, { i } = w, end = r.n - 1
  while (w.ri < end && Math.hypot(r.x[w.ri] - c.x[i], r.z[w.ri] - c.z[i]) < 1.1) w.ri++
  const dx = r.x[w.ri] - c.x[i], dz = r.z[w.ri] - c.z[i], l = Math.hypot(dx, dz)
  if (w.ri >= end && l < .35) { w.route = null; return null }
  return { x: dx / l, z: dz / l }
}
/** Something may have been built across his way since he set out, or he is wedged in: then he looks for another, and gives up what cannot be reached. */
function detour(b: Battle, h: Walker, speed: number, dt: number, go: (x: number, z: number, passes?: number) => unknown, lost?: () => void) {
  const { ground } = b.map, r = h.route!, end = r.n - 1, x = b.crowd.x[h.i], z = b.crowd.z[h.i], was = h.stuck
  h.stuck = Math.hypot(x - h.lx, z - h.lz) < speed * dt * .1 ? was + dt : 0
  h.lx = x; h.lz = z
  // Close enough is as near as he gets.
  if (h.stuck > .25 && Math.hypot(r.x[end] - x, r.z[end] - z) < 1.3) { h.stuck = 0; h.route = null; return }
  if (h.stuck > 4) { h.stuck = 0; h.route = null; lost?.(); return }
  if (Math.floor(h.stuck / .6) > Math.floor(was / .6)) { go(r.x[end], r.z[end], 0); return }
  if (h.seen === ground.version) return
  h.seen = ground.version
  for (let k = h.ri; k <= end; k++) if (ground.occ[ground.cell(r.x[k], r.z[k])]) { go(r.x[end], r.z[end]); return }
}

export function runAces(b: Battle, dt: number) {
  const { tent, aces } = b, c = b.crowd, live = b.phase === 'playing'
  for (const k of ['morale', 'drill', 'golden'] as const) if (b[k] > 0) b[k] = Math.max(0, b[k] - dt)
  for (const a of aces) {
    if (!a.hired) continue
    if (a.i < 0) {
      if (tent && tent.raise <= 0 && (a.away -= dt) <= 0) b.callAce(a)
      continue
    }
    const { i } = a, speed = UNITS[a.kind].speed * (c.slowT[i] > 0 ? Math.min(1, c.slowK[i]) : 1)
    if (a.wait > 0 && live && (a.wait -= dt) <= 0) { a.wait = 0; b.revision++; b.emit({ k: 'rested', x: c.x[i], z: c.z[i], kind: a.kind }) }
    if (c.press[i] <= 0 && c.hp[i] < c.maxHp[i]) c.hp[i] = Math.min(c.maxHp[i], c.hp[i] + c.maxHp[i] * .022 * dt)
    if ((a.cool -= dt) <= 0) { a.cool = .4; if (!a.manual) think(b, a) }
    const at = stride(b, a, speed, dt, (x, z, passes) => b.sendAce(a, x, z, passes), () => { a.job = null }), grip = Math.min(1, dt * 12)
    c.vx[i] += ((at?.x ?? 0) * speed - c.vx[i]) * grip
    c.vz[i] += ((at?.z ?? 0) * speed - c.vz[i]) * grip
    if (a.job) dig(b, a, a.job, dt)
  }
}

/** Seconds of digging, for the screen: from 0 to 1. */
export const dugOut = (a: Ace) => (a.job ? a.dug / PIT.dig : 0)
function dig(b: Battle, a: Ace, job: Point, dt: number) {
  const c = b.crowd, x = c.x[a.i], z = c.z[a.i]
  if (Math.hypot(job.x - x, job.z - z) > 1.7) {
    a.dug = 0
    if (!a.route && !b.sendAce(a, job.x, job.z)) a.job = null
    return
  }
  a.route = null
  // Nobody goes on digging with the horde upon him.
  if (c.around(FOE, job.x, job.z, 5)) { a.job = null; a.dug = 0; a.cool = 0; return }
  c.hd[a.i] = Math.atan2(job.x - x, job.z - z) || c.hd[a.i]
  if (Math.floor(a.dug / .6) < Math.floor((a.dug + dt) / .6)) { c.swing[a.i] = .4; b.emit({ k: 'spade', x: job.x, z: job.z }) }
  if ((a.dug += dt) < PIT.dig) return
  a.job = null
  a.dug = a.cool = 0
  b.openPit(a, job)
}

/** Whoever steps on the cover of a pit falls in, until it is full. A shield is no help against a hole in the ground. */
export function runPits(b: Battle, dt: number) {
  const c = b.crowd
  for (let k = b.pits.length - 1; k >= 0; k--) {
    const p = b.pits[k], r = ACE_PLANS.sapper.reach
    if (p.open > 0) p.open += dt
    const n = c.around(FOE, p.x, p.z, r * .8)
    for (const i of Array.from(c.found.subarray(0, n))) {
      if (p.room <= 0) break
      if (!c.alive[i]) continue
      if (!p.open) { p.open = dt; b.emit({ k: 'pit', x: p.x, z: p.z, r }) }
      const d = c.def[i]
      if (c.big[i]) {
        // One leg is in, and stays in.
        p.room -= PIT.leg
        c.stunT[i] = Math.max(c.stunT[i], PIT.snare)
        c.raise[i] = 0
        c.hp[i] -= c.maxHp[i] * PIT.bite
        b.emit({ k: 'snare', x: c.x[i], z: c.z[i], r: c.r[i], kind: d.kind })
        if (c.hp[i] <= 0) b.slay(i, 'pit', 0, 0, 'pits')
      } else { p.room -= Math.max(.8, d.mass); b.slay(i, 'pit', (p.x - c.x[i]) * 2, (p.z - c.z[i]) * 2, 'pits') }
    }
    if (p.room > 0) continue
    b.emit({ k: 'pitfull', x: p.x, z: p.z, r })
    b.pits.splice(k, 1)
  }
}

// ---- left to themselves ------------------------------------------------------------------------------------------------------

function think(b: Battle, a: Ace) {
  const c = b.crowd, x = c.x[a.i], z = c.z[a.i], out = escape(b, x, z)
  // A red circle under the feet comes before everything else, and then the horde itself.
  if (out) { a.job = null; b.sendAce(a, out.x, out.z); return }
  if (c.around(FOE, x, z, 5) > 0) { a.job = null; const p = refuge(b, x, z); if (p) b.sendAce(a, p.x, p.z); return }
  if (a.job) return
  const ready = b.phase === 'playing' && a.wait <= 0
  if (a.kind === 'sapper') {
    if (ready && (a.job = pitch(b, x, z))) { a.dug = 0; b.sendAce(a, a.job.x, a.job.z); return }
    wander(b, a, front(b, 13) ?? b.tent ?? b.map.core, 5)
    return
  }
  if (ready && worthwhile(b, a.kind, x, z)) b.useAce(a.kind)
  const goal = a.kind === 'tambour' ? front(b) : a.kind === 'sergeant' ? middle(b.buildings.filter(o => o.camp && !UNITS[o.camp.unit].air)) : middle(b.buildings.filter(o => o.tower && o.fired < 3), b.buildings.filter(o => o.tower))
  wander(b, a, goal ?? b.tent ?? b.map.core, a.kind === 'tambour' ? 3.5 : 6)
}
/** Goes to a quiet spot near a place, unless it is close enough already. */
function wander(b: Battle, a: Ace, goal: Point, slack: number) {
  const c = b.crowd, x = c.x[a.i], z = c.z[a.i], r = a.route, end = r ? { x: r.x[r.n - 1], z: r.z[r.n - 1] } : { x, z }
  if (Math.hypot(end.x - goal.x, end.z - goal.z) < slack + 4 && b.crowd.around(FOE, end.x, end.z, 6) === 0) return
  const p = nook(b, goal, x, z)
  if (p && Math.hypot(p.x - end.x, p.z - end.z) > 2) b.sendAce(a, p.x, p.z)
}
/** Open ground near a place, off the road and away from the horde. */
function nook(b: Battle, goal: Point, x: number, z: number): Point | null {
  const { ground } = b.map
  let best: Point | null = null, top = -Infinity
  for (const r of [0, 2.5, 4.5, 6.5]) for (let k = 0; k < (r ? 12 : 1); k++) {
    const px = goal.x + Math.sin(k / 6 * Math.PI) * r, pz = goal.z + Math.cos(k / 6 * Math.PI) * r
    if (!clear(b, px, pz)) continue
    const off = Math.min(...b.roads.map(o => nearestOn(o, px, pz).distance))
    const v = Math.min(off, 6.5) * 1.4 - r * .7 - Math.hypot(px - x, pz - z) * .06 - Math.min(9, b.crowd.around(FOE, px, pz, 6)) * 2 - (ground.roomAt(px, pz) < 1 ? 1 : 0)
    if (v > top) { top = v; best = { x: px, z: pz } }
  }
  return best
}
const clear = (b: Battle, x: number, z: number) => { const { ground } = b.map; return ground.inside(x, z) && ground.clearAt(x, z) > .6 && !ground.occ[ground.cell(x, z)] }
/** Where to run when the horde is upon him: away from it, and rather towards the core than away from that. */
function refuge(b: Battle, x: number, z: number): Point | null {
  const { core } = b.map
  let best: Point | null = null, top = -Infinity
  for (const r of [6, 10]) for (let k = 0; k < 12; k++) {
    const px = x + Math.sin(k / 6 * Math.PI) * r, pz = z + Math.cos(k / 6 * Math.PI) * r
    if (!clear(b, px, pz)) continue
    const v = -Math.min(24, b.crowd.around(FOE, px, pz, 5)) - Math.min(12, b.crowd.around(FOE, (x + px) / 2, (z + pz) / 2, 2.5)) - Math.hypot(px - core.x, pz - core.z) * .12
    if (v > top) { top = v; best = { x: px, z: pz } }
  }
  return best
}
function middle(list: Building[], other: Building[] = []): Point | null {
  const all = list.length ? list : other
  return all.length ? { x: all.reduce((s, o) => s + o.x, 0) / all.length, z: all.reduce((s, o) => s + o.z, 0) / all.length } : null
}
/** A few steps behind the thick of the fighting, or among those who wait for it. */
function front(b: Battle, steps = 7): Point | null {
  const own = b.squads.list.filter(q => q.side && q.count && !q.air), busy = own.filter(q => q.near), { core } = b.map
  let best: Point | null = null, most = 0
  for (const q of busy.length ? busy : own.filter(q => q.mode !== 'charge')) {
    const n = b.crowd.around(ALLY, q.x, q.z, 9)
    if (n > most) { most = n; best = q }
  }
  if (!best) return null
  const l = Math.hypot(core.x - best.x, core.z - best.z) || 1, back = busy.length ? steps : 3
  return { x: best.x + (core.x - best.x) / l * Math.min(back, l - 5), z: best.z + (core.z - best.z) / l * Math.min(back, l - 5) }
}
/** Whether a skill is worth its long rest right now. */
function worthwhile(b: Battle, kind: AceKind, x: number, z: number) {
  const c = b.crowd, near = b.closest < 30
  if (kind === 'tambour') {
    let n = 0
    for (const q of b.squads.list) if (q.side && q.near && Math.hypot(q.x - x, q.z - z) < ACE_PLANS.tambour.reach) n += q.count
    return n >= (near ? 18 : 40) && c.around(ALLY, x, z, ACE_PLANS.tambour.reach) + c.around(ALLY_AIR, x, z, ACE_PLANS.tambour.reach) >= (near ? 24 : 55)
  }
  if (kind === 'sergeant') {
    // A camp whose beds are full has nobody to train.
    const camps = b.buildings.filter(o => o.camp && o.raise <= 0), short = camps.filter(o => o.ready < 1).length
    return short >= Math.max(3, camps.length * (near ? .45 : .7)) && b.squads.list.some(q => q.side && q.near)
  }
  // A mortar takes its time between two shots and is busy all the same.
  const guns = b.buildings.filter(o => o.tower && o.raise <= 0), busy = guns.filter(o => o.fired < Math.max(1.6, o.tower!.reload + .5)).length
  return busy >= Math.max(3, guns.length * (near ? .3 : .45))
}
/**
 * The best spot for the next pit: in the road and far out, better still under the guns, with time to dig before the horde comes by.
 * A pit nobody has stepped on for a long while is given up for a better one.
 */
function pitch(b: Battle, x: number, z: number): Point | null {
  const guns = b.buildings.filter(o => o.tower?.ground && o.raise <= 0), foes = b.squads.list.filter(q => !q.side && !q.air && q.count), speed = UNITS.sapper.speed
  // A road nobody comes along at the moment is worth less.
  const used = new Set([...foes.map(q => q.entry), ...b.queue.map(g => (g.raid ? g.gate : g.gate % b.map.gates.length))])
  const worth = (p: Point, k: number, share: number) => 6 + Math.min(4, guns.reduce((n, t) => n + (Math.hypot(t.x - p.x, t.z - p.z) < t.tower!.range ? 1 : 0), 0)) * 1.2 + (1 - share) * 14 + (!used.size || used.has(k) ? 6 : 0)
  let best: Point | null = null, top = 0
  const old = b.pits.length < PIT.most ? undefined : b.pits.find(p => !p.open) ?? b.pits[0]
  if (old) b.roads.forEach((r, k) => { const n = nearestOn(r, old.x, old.z); if (n.distance < 3) top = Math.max(top, worth(old, k, n.index / r.n) - (b.clock - old.laid) / 12) })
  b.roads.forEach((r, k) => {
    for (let i = Math.floor(r.n * .25); i < r.n * .95; i += 2) {
      const p = { x: r.x[i], z: r.z[i] }
      if (!b.pitGround(p.x, p.z)) continue
      const way = Math.hypot(p.x - x, p.z - z), v = worth(p, k, i / r.n) - way * .06
      if (v <= top) continue
      // Whoever is locked in a fight gets no nearer for the moment.
      const left = b.toCore.at(p.x, p.z), time = way * 1.15 / speed + PIT.dig + .6
      if (foes.some(q => q.rem > left - 4 && q.rem - left < Math.max(q.near ? .8 : 2, q.v) * time + 4.5 || q.rem <= left && Math.hypot(q.x - p.x, q.z - p.z) < q.len + 7)) continue
      top = v; best = p
    }
  })
  return best
}
