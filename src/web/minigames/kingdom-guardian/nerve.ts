// What holds a block of the horde together, and what breaks it. Numbers alone do not win a battle: a block that is split by a
// wedge, shut in by a snake or struck from behind loses heart long before it loses its last man. Then it throws everything away
// and runs back up the road, right into those who come behind it. That is how a few beat many. The kingdom's own never run.
// Whoever of them stands in formation against a crowd that is stronger fights all the harder for it.
import { FOE, ALLY, FREE, GUARD, STRIKE } from './crowd'
import type { Battle } from './engine'
import { layRoute } from './ground'
import { chain } from './maneuvers'
import { clamp } from './rng'
import type { Squad } from './squads'
import type { FoeKind } from './types'

/** How steady each kind is. Whoever is not listed knows no fear: bones, berserkers, giants and whoever carries a keg. */
export const STEEL: Partial<Record<FoeKind, number>> = { grunt: 1, runner: .8, pikeman: 1.3, hurler: .9, legion: 1.8, acolyte: 1.2, rider: 1.2, brute: 2.2, drummer: 2.4 }
/** What each blow takes out of the heart of a block, which holds 1. */
export const SHOCK = { charge: .18, split: .12, ring: .28, shut: .045, ambush: .34, wings: .22, crit: .014, near: .08, yield: .3, jolt: .12, drum: .25, chief: .4 }
/** The same for losing everybody, struck from the front, from the side, from behind, and from afar. */
export const LOSS = [.9, 1.3, 1.7, .5]
/** Seconds a broken block runs, how much faster than it came, and how much heart it has afterwards. Every time it is less. */
export const ROUT = { last: 5.4, haste: 1.24, back: .62, less: .13 }
/** Seconds after which a block that has broken inside a closed ring lays down its arms, and how often one runs before it has had enough for good. */
const YIELD = 2.8, ENOUGH = 3
/** The least heart that is left in whoever has just been cut in two. For a moment both halves only stand and stare, and that is the time to close in on one of them. */
const NUMB = .16
/** Soldiers who face something stronger than they are: from how much on, what each further share is worth, and the most of it. */
export const RESOLVE = { from: 1.25, each: .15, most: .3, rank: .08 }

const steady = (q: Squad | undefined): q is Squad => !!q && !q.side && !q.air && q.count > 0 && q.vehicle < 0 && !q.chief && STEEL[q.def.kind as FoeKind] !== undefined

/** Something happened that a block does not forget. What it only sees happen to others makes it run once, but not again and again. */
export function shake(b: Battle, q: Squad | undefined, x: number, seen = false) {
  if (!steady(q) || q.rout > b.clock || q.rush) return
  // Behind shields that still hold nobody is easily frightened, and a drum drowns out much of what there is to be afraid of.
  if (q.cover) x *= .4
  if (b.squads.list.some(o => o.def.kind === 'drummer' && !o.side && o.count > 0 && Math.abs(o.x - q.x) < 9 && Math.abs(o.z - q.z) < 9)) x *= .6
  q.nerve = Math.max(q.numb > b.clock ? Math.min(q.nerve, NUMB) : seen && q.broke ? Math.min(q.nerve, .06) : -1, q.nerve - x / STEEL[q.def.kind as FoeKind]!)
  if (q.nerve <= 0) rout(b, q, seen)
}
/** One of a block has fallen, struck from `from`, or by something from afar. */
export function grieve(b: Battle, q: Squad | undefined, from: number) { if (q) shake(b, q, LOSS[from] / Math.max(8, q.muster)) }

function rout(b: Battle, q: Squad, caught: boolean) {
  const { crowd: c, squads: S } = b, p = S.centre(q), worked = !caught && (q.upset > b.clock || q.trapped > b.clock || q.dazed > b.clock)
  q.nerve = 0
  q.broke++
  q.rout = b.clock + ROUT.last
  q.flee = true
  q.feat = 0; q.drive = false; q.stuck = 0
  if (q.cover && q.cover.kind !== 'vehicle') { b.emit({ k: q.cover.kind === 'ward' ? 'wardbreak' : 'shieldbreak', x: p.x, z: p.z, r: Math.max(q.hw, q.len / 2) + 1 }); q.cover = null }
  for (const i of q.slots) if (i >= 0) { c.aim[i] = -1; c.mom[i] = 0; if (c.act[i] === STRIKE || c.act[i] === GUARD) c.act[i] = FREE }
  b.tally.routs++
  b.tally.routed += q.count
  b.emit({ k: 'rout', x: p.x, z: p.z, r: Math.max(q.hw, q.len / 2) + 1, n: q.count, kind: q.def.kind, id: q.id })
  // Only what a manoeuvre has brought about is a link in the chain, not every fright that spreads.
  if (worked) chain(b, 'rout', p.x, p.z)
  // Fear is catching.
  for (const o of [...S.list]) if (o !== q && steady(o)) { const s = S.centre(o); if (Math.hypot(s.x - p.x, s.z - p.z) < 13) shake(b, o, SHOCK.near, true) }
}
/** Those who run away run right through the ranks of whoever comes behind them, and for a moment nobody there knows where the front is. */
function jolt(b: Battle, q: Squad) {
  const { squads: S } = b, p = S.centre(q)
  for (const o of [...S.list]) {
    if (o === q || o.side || o.flee || o.air || !o.count || o.def.big || o.vehicle >= 0 || o.jolted === q.id * 8 + q.broke) continue
    const s = S.centre(o)
    if (Math.abs((p.x - s.x) * o.dz - (p.z - s.z) * o.dx) > o.hw + 1.5 || Math.abs((p.x - s.x) * o.dx + (p.z - s.z) * o.dz) > o.len / 2 + 1.5) continue
    o.jolted = q.id * 8 + q.broke
    o.upset = Math.max(o.upset, b.clock + 2.6)
    b.emit({ k: 'jolt', x: s.x, z: s.z, r: Math.max(o.hw, o.len / 2) + 1, n: o.count, kind: o.def.kind })
    shake(b, o, SHOCK.jolt, true)
  }
}
/** Shut in on every side, or broken for the third time, they lay down their arms, and nobody has to fight them any more. */
function surrender(b: Battle, q: Squad) {
  const p = b.squads.centre(q), all = q.slots.filter(i => i >= 0)
  b.tally.yielded += all.length
  b.emit({ k: 'yield', x: p.x, z: p.z, r: Math.max(q.hw, q.len / 2) + 1, n: all.length, kind: q.def.kind })
  for (const i of all) b.slay(i, 'yield', 0, 0, 'troops')
  // A whole block that lays down its arms is a far worse sight than one that runs.
  for (const o of [...b.squads.list]) if (o !== q && steady(o)) { const s = b.squads.centre(o); if (Math.hypot(s.x - p.x, s.z - p.z) < 16) shake(b, o, SHOCK.yield, true) }
}
/** Somebody everybody looked up to has fallen: the drummer, or a leader. */
export function dismay(b: Battle, x: number, z: number, much: number) {
  for (const o of [...b.squads.list]) if (steady(o) && Math.hypot(o.x - x, o.z - z) < 11 + o.len) shake(b, o, much)
}

/** Fear passes, those who ran come to their senses, and our own take the measure of what they are up against. */
export function hearten(b: Battle, dt: number) {
  const { squads: S, crowd: c } = b
  for (const q of S.list) {
    if (!q.count) continue
    if (q.side) {
      if (q.air || (b.tick + q.id) % 9) continue
      const p = S.centre(q)
      let us = 0, them = 0
      if (q.form !== 'block' && b.clock - q.fray < 2.5) {
        for (let k = 0, n = c.around(ALLY, p.x, p.z, 7.5); k < n; k++) { const i = c.found[k]; us += c.hp[i] * c.atk[i] }
        for (let k = 0, n = c.around(FOE, p.x, p.z, 7.5); k < n; k++) { const i = c.found[k]; them += c.hp[i] * c.atk[i] }
      }
      const rank = b.studies['tac-stand'] ?? 0, to = us ? clamp((them / us - RESOLVE.from) * RESOLVE.each * (q.form === 'moon' ? 1.8 : 1), 0, RESOLVE.most + RESOLVE.rank * rank + (q.form === 'moon' ? .15 : 0)) : 0
      q.resolve += clamp(to - q.resolve, -.06, .09)
      continue
    }
    if (q.flee) {
      if ((q.trapped > b.clock || q.broke >= ENOUGH) && b.clock > q.rout - ROUT.last + YIELD) { surrender(b, q); continue }
      if (q.trapped > b.clock) continue
      if (b.tick % 6 === 0) jolt(b, q)
      if (b.clock < q.rout) continue
      q.flee = false
      q.nerve = Math.max(.25, ROUT.back - ROUT.less * (q.broke - 1))
      S.rally(q, -q.dx, -q.dz)
      S.rally(q, q.dx, q.dz)
      S.setRoute(q, layRoute(b.map.ground, b.toCore, q.x, q.z, 0, { end: b.map.core }))
      S.rally(q, q.route.x[Math.min(q.route.n - 1, 4)] - q.x, q.route.z[Math.min(q.route.n - 1, 4)] - q.z)
      q.back = q.stuck = 0
      b.emit({ k: 'rally', x: q.x, z: q.z, n: q.count, kind: q.def.kind })
    } else if (q.nerve < 1 && b.clock - q.fray > 3) q.nerve = Math.min(1, q.nerve + dt * .05)
  }
}
