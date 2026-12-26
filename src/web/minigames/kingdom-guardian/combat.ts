// Everything that hurts from afar: towers, the core, the hero, mines and burning ground. Blows between bodies are in engine.ts.
import { FOE, FOE_AIR } from './crowd'
import type { Battle, Building, MineState } from './engine'
import type { Squad } from './squads'
import { CORE, HERO, MINE_PLANS, type BuildKind, type CampStats, type Mine, type TowerKind, type TowerStats } from './tech'
import { FOCUS, pinned } from './tactics'
import type { CoverKind, DamageType } from './types'
import { ARMS } from './arms'
import { FORM_PLANS } from './formations'
import { toss } from './melee'
import { harry, maul } from './wrath'

/** The axe is the only one of the horde's: whatever its giants throw is in wrath.ts. */
export type ShotKind = 'dart' | 'bolt' | 'arrow' | 'heavy' | 'ball' | 'shell' | 'bomb' | 'quake' | 'pot' | 'shard' | 'spark' | 'axe'
export interface Shot {
  k: ShotKind
  x0: number; y0: number; z0: number
  x1: number; y1: number; z1: number
  t: number
  dur: number
  /** Height of its arc over the straight line. */
  arc: number
  target: number
  gen: number
  dmg: number
  type: DamageType
  s: TowerStats | null
  shards: number
  /** For arrows of our archers: the camp they come from. */
  band?: CampStats
  /** Only a sample of a volley throws sparks, so a packed screen cannot drown out other events. */
  impact?: boolean
}
export interface Pool { kind: 'fire' | 'storm'; source?: string; x: number; z: number; r: number; left: number; total: number; dps: number; type: DamageType; slow: number; slowT: number; tick: number; /** 1 when it burns the defenders. */ against?: 0 | 1 }

/** How well each shelter stands up to each kind of harm. */
const TAKES: Record<CoverKind, Record<DamageType, number>> = {
  shields: { pierce: .4, fire: .6, magic: .8, blast: 1.6, holy: 1, charge: .7 },
  ward: { pierce: .5, fire: .7, magic: 1, blast: 1.25, holy: 1.3, charge: .6 },
  vehicle: { pierce: .45, fire: 1.35, magic: .75, blast: 1.7, holy: .8, charge: .6 },
}
/** Where a tower's shots leave it, above the ground. */
const MUZZLES: Record<TowerKind, readonly number[]> = {
  arrow: [2.9, 3.4, 4.1, 4.9, 4.1, 5.6], flame: [1.9, 2.4, 3.1, 3.7, 3.7, 3.6], magic: [2, 3.3, 4.3, 5.4, 5, 4.9],
  cannon: [1.1, 1.9, 2.7, 3.4, 3.3, 2.6], bomb: [1.7, 2.4, 3.2, 4, 3.6, 4.2], holy: [2.5, 3.6, 4.6, 5.9, 5.8, 4.4],
}
/** How high a tower's shots start: a tower grows with every level, and each calling has a build of its own. */
export const muzzleOf = (t: { kind: BuildKind; level: number; spec: number }) => MUZZLES[t.kind as TowerKind][t.spec ? 3 + t.spec : Math.min(4, t.level) - 1]
const CAUSE: Record<DamageType, string> = { pierce: 'pierce', fire: 'fire', magic: 'magic', blast: 'blast', holy: 'magic', charge: 'charge' }

function mark(b: Battle, i: number, s: TowerStats | null) {
  const c = b.crowd
  if (!s || !c.alive[i]) return
  const k = c.big[i] ? .5 : 1
  if (s.slow) { const keep = 1 - s.slow * k; c.slowK[i] = c.slowT[i] > 0 ? Math.min(c.slowK[i], keep) : keep; c.slowT[i] = Math.max(c.slowT[i], s.slowT) }
  if (s.burn && s.burnT) {
    if (c.burnT[i] <= 0 || c.burnD[i] <= s.burn) { c.burnSource[i] = s.tower ?? 'other'; c.burnD[i] = s.burn }
    c.burnT[i] = Math.max(c.burnT[i], s.burnT)
  }
  if (s.stun) c.stunT[i] = Math.max(c.stunT[i], s.stun * (c.big[i] ? .25 : 1))
  if (s.weak) c.weakT[i] = Math.max(c.weakT[i], s.weak)
}
/** Whether a spot lies where the signal flag points. */
const flagged = (b: Battle, x: number, z: number) => !!b.focus && Math.hypot(b.focus.x - x, b.focus.z - z) < b.focus.r
/** What a tower makes of a blow at a block that soldiers have pinned down, or at the spot the signal flag points to. */
const aimed = (b: Battle, q: Squad | undefined, x: number, z: number) => (q && b.clock - q.pin < 1.5 ? pinned(b.studies) : 1) * (flagged(b, x, z) ? FOCUS : 1)
/** Harm to one body, or to whatever its block shelters behind. */
export function hurt(b: Battle, i: number, dmg: number, type: DamageType, s: TowerStats | null = null, vx = 0, vz = 0, source: string | undefined = s?.tower) {
  const c = b.crowd
  if (!c.alive[i]) return
  const q = b.squads.byId.get(c.squad[i])
  if (q?.cover && i !== q.vehicle) { shelter(b, q, dmg, 1, type, s, c.x[i], c.z[i], source); return }
  if (s) dmg *= aimed(b, q, c.x[i], c.z[i])
  let d = dmg
  if (q && i === q.vehicle) d *= TAKES.vehicle[type] * (s?.vsCover ?? 1)
  else if (c.big[i]) d *= s?.vsBig ?? 1
  if (c.layer[i] === FOE_AIR) d *= s?.vsAir ?? 1
  if (c.weakT[i] > 0) d *= 1.25
  c.hp[i] -= d
  if (c.hp[i] <= 0) b.slay(i, CAUSE[type], vx, vz, source)
  else mark(b, i, s)
}
/** A blow that lands on many sheltered bodies at once counts for more, but not for each of them. */
function shelter(b: Battle, q: Squad, dmg: number, n: number, type: DamageType, s: TowerStats | null, x: number, z: number, source?: string) {
  // The first blow of a volley may already have broken it.
  if (!q.cover) return
  const { kind } = q.cover
  if (s) dmg *= aimed(b, q, x, z)
  b.batter(q, dmg * n ** .72 * TAKES[kind][type] * (s ? s.vsCover * (kind === 'ward' ? s.vsWard : 1) : 1), x, z, source ?? s?.tower)
}
interface BlastOptions { air?: boolean; ground?: boolean; push?: number; s?: TowerStats | null; flat?: boolean; source?: string }
/** Harm to everyone in a circle. */
export function blast(b: Battle, x: number, z: number, r: number, dmg: number, type: DamageType, o: BlastOptions = {}) {
  const c = b.crowd, hits = new Map<Squad, number>()
  for (const layer of [FOE, FOE_AIR]) {
    if (layer === FOE ? o.ground === false : !o.air) continue
    const n = c.around(layer, x, z, r)
    for (let k = 0; k < n; k++) {
      const i = c.found[k], dx = c.x[i] - x, dz = c.z[i] - z, d = Math.hypot(dx, dz) || .01, near = Math.max(0, 1 - d / (r + .5))
      const q = b.squads.byId.get(c.squad[i])
      const shove = (o.push ?? 0) * (.35 + near) / Math.sqrt(c.def[i].mass)
      if (q?.cover && i !== q.vehicle) { hits.set(q, (hits.get(q) ?? 0) + 1); continue }
      hurt(b, i, dmg * (o.flat ? 1 : .6 + .4 * near), type, o.s ?? null, dx / d * (shove + 1), dz / d * (shove + 1), o.source)
      // Near the middle of a blast bodies fly.
      if (shove > 1.9 && c.alive[i] && layer === FOE && !c.big[i]) toss(b, i, dx / d, dz / d, shove * 1.5)
      else if (shove > 0 && c.alive[i]) { c.vx[i] += dx / d * shove * 1.6; c.vz[i] += dz / d * shove * 1.6; c.stunT[i] = Math.max(c.stunT[i], .16) }
    }
  }
  for (const [q, n] of hits) shelter(b, q, dmg, n, type, o.s ?? null, x, z, o.source)
}

const best: number[] = [], score: number[] = []
/** The `n` bodies in range that are nearest to the core and not already as good as dead. */
function leaders(b: Battle, x: number, z: number, s: Pick<TowerStats, 'range' | 'min' | 'ground' | 'air'>, n: number, expect: number) {
  const c = b.crowd
  best.length = score.length = 0
  for (const layer of [FOE, FOE_AIR]) {
    if (layer === FOE ? !s.ground : !s.air) continue
    const m = c.around(layer, x, z, s.range)
    for (let k = 0; k < m; k++) {
      const i = c.found[k]
      if (b.doom[i] >= c.hp[i] && expect) continue
      if (s.min && Math.hypot(c.x[i] - x, c.z[i] - z) < s.min) continue
      // Flyers pass few towers, so they are shot first. Nothing comes before the signal flag.
      const v = b.left(i) - (layer === FOE_AIR ? 14 : 0) - (flagged(b, c.x[i], c.z[i]) ? 500 : 0)
      if (best.length === n && v >= score[n - 1]) continue
      let p = best.length < n ? best.length : n - 1
      if (best.length < n) { best.push(i); score.push(v) }
      while (p > 0 && score[p - 1] > v) { best[p] = best[p - 1]; score[p] = score[p - 1]; p-- }
      best[p] = i; score[p] = v
    }
  }
  return best
}
/** The spot in range where a blast would catch the most. */
function thickest(b: Battle, t: Building, s: TowerStats) {
  const c = b.crowd, n = c.around(FOE, t.x, t.z, s.range)
  // Standalone scenarios define a chief schedule. On a long road even the best
  // legal target can score below -1. Keep the old cutoff in classic replays.
  let at = -1, top = b.level.chief ? -Infinity : -1
  const step = Math.max(1, Math.floor(n / 14)), from = n > 14 ? b.rng.int(0, step - 1) : 0
  for (let k = from; k < n; k += step) {
    const i = c.found[k], d = Math.hypot(c.x[i] - t.x, c.z[i] - t.z)
    if (d < s.min) continue
    const q = b.squads.byId.get(c.squad[i])
    const v = c.density(FOE, c.x[i], c.z[i]) + (q?.cover ? 8 * s.vsCover : 0) + (c.big[i] ? 5 * s.vsBig + c.hp[i] / 90 : 0) - b.left(i) * .12 + (flagged(b, c.x[i], c.z[i]) ? 60 : 0)
    if (v > top) { top = v; at = i }
  }
  return at
}

function shoot(b: Battle, k: ShotKind, t: { x: number; z: number }, y: number, i: number, speed: number, arc: number, dmg: number, type: DamageType, s: TowerStats | null, lead = false) {
  const c = b.crowd, d = Math.hypot(c.x[i] - t.x, c.z[i] - t.z), dur = Math.max(.12, d / speed)
  const x1 = c.x[i] + (lead ? c.vx[i] * dur : 0), z1 = c.z[i] + (lead ? c.vz[i] * dur : 0)
  b.shots.push({ k, x0: t.x, y0: y, z0: t.z, x1, y1: (c.def[i].y ?? 0) + c.def[i].height * .5, z1, t: 0, dur, arc, target: lead ? -1 : i, gen: c.gen[i], dmg, type, s, shards: 0 })
  if (!lead) b.doom[i] += dmg
}

export function fireTowers(b: Battle, dt: number) {
  const c = b.crowd
  if (!c.count[FOE] && !c.count[FOE_AIR]) { for (const t of b.buildings) if (t.tower && t.cool > 0) t.cool -= dt; return }
  for (const t of b.buildings) {
    const s = t.tower
    if (!s || t.raise > 0 || (t.cool -= dt) > 0) continue
    t.cool = fire(b, t, s) ? Math.max(.05, t.cool + s.reload) : .12
  }
}
function face(b: Battle, t: Building, i: number) { t.turn = Math.atan2(b.crowd.x[i] - t.x, b.crowd.z[i] - t.z); t.fired = 0 }
const weapon = (s: TowerStats | null) => ({ tower: s?.tower, level: s?.level, spec: s?.spec })

function fire(b: Battle, t: Building, s: TowerStats): boolean {
  const c = b.crowd, y = muzzleOf(t)
  switch (s.style) {
    case 'volley': {
      const heavy = t.spec === 2, list = leaders(b, t.x, t.z, s, s.shots, s.dmg)
      if (!list.length) return false
      face(b, t, list[0])
      for (const i of list) {
        shoot(b, heavy ? 'heavy' : 'arrow', t, y, i, heavy ? 40 : 30, Math.min(2.2, Math.hypot(c.x[i] - t.x, c.z[i] - t.z) * .09), s.dmg, 'pierce', s)
        if (i === list[0] || i === list[4] || i === list[10]) b.shots[b.shots.length - 1].impact = true
      }
      b.emit({ k: 'shoot', ...weapon(s), x: t.x, z: t.z, y, a: t.turn, kind: heavy ? 'heavy' : 'arrow', n: list.length })
      return true
    }
    case 'cone': case 'grape': {
      const i = leaders(b, t.x, t.z, s, 1, 0)[0]
      if (i === undefined) return false
      face(b, t, i)
      const sx = Math.sin(t.turn), sz = Math.cos(t.turn), edge = Math.cos(s.arc), hits = new Map<Squad, number>()
      let left = s.shots
      for (const layer of s.air ? [FOE, FOE_AIR] : [FOE]) {
        const n = c.around(layer, t.x, t.z, s.range)
        // Start somewhere else each time, so that everyone in the fire gets some.
        const from = n ? b.rng.int(0, n - 1) : 0
        for (let k = 0; k < n && left > 0; k++) {
          const j = c.found[(from + k) % n], dx = c.x[j] - t.x, dz = c.z[j] - t.z, d = Math.hypot(dx, dz) || .01
          if ((dx * sx + dz * sz) / d < edge && d > 1.6) continue
          left--
          const q = b.squads.byId.get(c.squad[j])
          if (q?.cover && j !== q.vehicle) { hits.set(q, (hits.get(q) ?? 0) + 1); continue }
          const shove = s.push / Math.sqrt(c.def[j].mass)
          hurt(b, j, s.dmg, s.type, s, dx / d * (1 + shove), dz / d * (1 + shove))
          if (shove > 0 && c.alive[j]) { c.vx[j] += dx / d * shove * 1.8; c.vz[j] += dz / d * shove * 1.8; c.stunT[j] = Math.max(c.stunT[j], .2) }
        }
      }
      for (const [q, n] of hits) shelter(b, q, s.dmg, n, s.type, s, q.x, q.z)
      if (s.style === 'grape') b.emit({ k: 'grape', ...weapon(s), x: t.x, z: t.z, y, a: t.turn, r: s.range, n: s.arc })
      else {
        t.breath = s
        b.emit({ k: 'jet', ...weapon(s), x: t.x, z: t.z, y, a: t.turn, x2: c.x[i], z2: c.z[i], y2: (c.def[i].y ?? 0) + .6 })
      }
      return true
    }
    case 'chain': {
      const first = leaders(b, t.x, t.z, s, 1, 0)[0]
      if (first === undefined) return false
      face(b, t, first)
      const pts = [t.x, y, t.z], seen = new Set<number>()
      let i = first, dmg = s.dmg
      for (let k = 0; k < s.shots && i >= 0; k++) {
        seen.add(i)
        const x = c.x[i], z = c.z[i], layer = c.layer[i]
        pts.push(x, (c.def[i].y ?? 0) + c.def[i].height * .6, z)
        hurt(b, i, dmg, 'magic', s)
        dmg *= .95
        let near = 3.6
        i = -1
        const n = c.around(layer, x, z, 3)
        for (let m = 0; m < n; m++) {
          const j = c.found[m]
          if (seen.has(j)) continue
          const d = Math.hypot(c.x[j] - x, c.z[j] - z)
          // Leaps of a middling length look like lightning; the very next body does not.
          const v = Math.abs(d - 1.5)
          if (v < near) { near = v; i = j }
        }
      }
      b.emit({ k: 'bolt', ...weapon(s), x: t.x, z: t.z, pts })
      return true
    }
    case 'ball': {
      const i = thickest(b, t, s)
      if (i < 0) return false
      face(b, t, i)
      shoot(b, t.spec === 1 ? 'shell' : 'ball', t, y, i, 24, .9, s.dmg, 'blast', s, true)
      b.emit({ k: 'shoot', ...weapon(s), x: t.x, z: t.z, y, a: t.turn, kind: 'ball' })
      return true
    }
    case 'lob': {
      const i = thickest(b, t, s)
      if (i < 0) return false
      face(b, t, i)
      const pot = t.kind === 'flame', d = Math.hypot(c.x[i] - t.x, c.z[i] - t.z)
      if (pot) t.breath = undefined
      shoot(b, pot ? 'pot' : t.spec === 2 ? 'quake' : 'bomb', t, y, i, 9 + d * .35, 3 + d * .28, s.dmg, s.type, s, true)
      b.shots[b.shots.length - 1].shards = s.shards
      b.emit({ k: 'shoot', ...weapon(s), x: t.x, z: t.z, y, a: t.turn, kind: pot ? 'pot' : 'bomb', n: s.shards })
      return true
    }
    case 'beam': {
      // The strongest body in reach, flyers and giants first.
      const picks: number[] = []
      for (let k = 0; k < s.shots; k++) {
        let at = -1, top = 0
        for (const layer of [FOE_AIR, FOE]) {
          const n = c.around(layer, t.x, t.z, s.range)
          for (let m = 0; m < n; m++) {
            const i = c.found[m]
            if (picks.includes(i)) continue
            const q = b.squads.byId.get(c.squad[i])
            const v = c.hp[i] * (c.big[i] ? 2 : 1) + (q?.cover?.kind === 'ward' ? 500 : 0) + (layer === FOE_AIR ? 30 : 0) - b.left(i) * .1 + (flagged(b, c.x[i], c.z[i]) ? 9000 : 0)
            if (v > top || at < 0) { top = v; at = i }
          }
        }
        if (at < 0) break
        picks.push(at)
      }
      if (!picks.length) return false
      face(b, t, picks[0])
      for (const i of picks) {
        const x = c.x[i], z = c.z[i], h = (c.def[i].y ?? 0) + c.def[i].height * .6
        b.emit({ k: 'beam', ...weapon(s), x: t.x, z: t.z, y, x2: x, z2: z, y2: h })
        const small = !c.big[i], layer = c.layer[i], spill = s.dmg - c.hp[i]
        hurt(b, i, s.dmg, 'holy', s)
        // On a small body most of the light would be wasted, so it washes over its neighbours.
        if (small && spill > 0) blast(b, x, z, 1.5, Math.min(s.dmg * .3, spill), 'holy', { air: layer === FOE_AIR, ground: layer === FOE, s })
      }
      return true
    }
    case 'pulse': case 'aura': {
      if (leaders(b, t.x, t.z, s, 1, 0)[0] === undefined) return false
      t.fired = 0
      blast(b, t.x, t.z, s.range, s.dmg, s.type, { air: s.air, s, flat: true })
      b.emit({ k: 'nova', ...weapon(s), x: t.x, z: t.z, r: s.range, kind: s.style === 'pulse' ? 'frost' : 'light' })
      return true
    }
  }
}

export function moveShots(b: Battle, dt: number) {
  const c = b.crowd, { shots } = b
  for (let k = shots.length - 1; k >= 0; k--) {
    const p = shots[k], homing = p.target >= 0 && !!c.alive[p.target] && c.gen[p.target] === p.gen
    if (homing) { p.x1 = c.x[p.target]; p.z1 = c.z[p.target] }
    if ((p.t += dt) < p.dur) continue
    shots[k] = shots[shots.length - 1]
    shots.pop()
    if (homing) b.doom[p.target] = Math.max(0, b.doom[p.target] - p.dmg)
    land(b, p, homing)
  }
}
function land(b: Battle, p: Shot, homing: boolean) {
  const c = b.crowd, { s } = p
  switch (p.k) {
    case 'arrow': case 'heavy': {
      if (!homing) return
      const dx = p.x1 - p.x0, dz = p.z1 - p.z0, l = Math.hypot(dx, dz) || 1
      const layer = c.layer[p.target]
      hurt(b, p.target, p.dmg, 'pierce', s, dx / l * 2, dz / l * 2)
      if (p.impact) b.emit({ k: 'pin', ...weapon(s), x: p.x1, z: p.z1, y: p.y1, a: Math.atan2(dx, dz), kind: s?.burn ? 'fire' : p.k })
      for (let k = 0, x = p.x1, z = p.z1; k < (s?.pierce ?? 0); k++) {
        x += dx / l * .9; z += dz / l * .9
        const j = c.nearest(layer, x, z, .6)
        if (j < 0) break
        hurt(b, j, p.dmg * .8, 'pierce', s, dx / l * 2, dz / l * 2)
      }
      return
    }
    case 'axe': {
      if (!homing) return
      const q = b.squads.byId.get(c.squad[p.target]), form = FORM_PLANS[q?.form ?? 'block']
      // Whoever has a shield and sees it coming takes most of it on the shield.
      const j = p.target, a = Math.atan2(p.x1 - p.x0, p.z1 - p.z0), seen = -Math.cos(c.hd[j] - a) > .2 && c.act[j] < 3 && j !== b.hero.i, up = seen && b.rng.next() < ARMS[c.def[j].kind].block * 1.4 * form.guard
      if (up || form.missiles < 1) b.emit({ k: 'clang', x: p.x1, z: p.z1, y: p.y1, a, i: j, n: 1, kind: 'axe', side: 0 })
      harry(b, j, p.dmg * form.missiles * (up ? .25 : 1), p.x0, p.z0)
      return
    }
    case 'dart': case 'bolt': {
      const dx = p.x1 - p.x0, dz = p.z1 - p.z0, l = Math.hypot(dx, dz) || 1, s = p.band!
      b.emit({ k: homing ? 'pin' : 'stick', x: p.x1, z: p.z1, y: homing ? p.y1 : 0, a: Math.atan2(dx, dz), i: homing ? p.target : -1, kind: p.k })
      if (!homing) return
      const layer = c.layer[p.target], q = b.squads.byId.get(c.squad[p.target]), vs = q?.cover ? s.vsCover : 1
      if (s.burn) { c.burnD[p.target] = Math.max(c.burnT[p.target] > 0 ? c.burnD[p.target] : 0, s.burn); c.burnT[p.target] = 2; c.burnSource[p.target] = 'troops' }
      hurt(b, p.target, p.dmg * vs, 'pierce', null, dx / l * 1.6, dz / l * 1.6, 'troops')
      for (let k = 0, x = p.x1, z = p.z1; k < s.pierce; k++) {
        x += dx / l * .9; z += dz / l * .9
        const j = c.nearest(layer, x, z, .6)
        if (j < 0) break
        hurt(b, j, p.dmg * .75, 'pierce', null, dx / l * 1.6, dz / l * 1.6, 'troops')
      }
      return
    }
    case 'spark':
      b.emit({ k: 'spark', x: p.x1, z: p.z1, y: p.y1 })
      if (homing) { const layer = c.layer[p.target]; blast(b, p.x1, p.z1, 1.1, p.dmg, 'magic', { air: layer === FOE_AIR, ground: layer === FOE, push: .8, source: 'hero' }) }
      return
    case 'ball': case 'shell': case 'bomb': case 'quake': case 'shard': case 'pot': {
      const r = s?.splash ?? 1.6, small = p.k === 'shard'
      blast(b, p.x1, p.z1, small ? r * .55 : r, p.dmg * (small ? .45 : 1), p.type, { push: s?.push, s })
      b.emit({ k: 'boom', ...weapon(s), x: p.x1, z: p.z1, r: small ? r * .55 : r, kind: p.k, n: p.shards })
      if (s?.pool && !small) b.pools.push({ kind: 'fire', source: s.tower, x: p.x1, z: p.z1, r, left: s.pool, total: s.pool, dps: s.poolDmg, type: 'fire', slow: s.slow, slowT: s.slowT, tick: 0 })
      for (let k = 0; k < p.shards; k++) {
        const a = k / p.shards * Math.PI * 2 + b.rng.next(), d = r * b.rng.range(.8, 1.25)
        b.shots.push({ k: 'shard', x0: p.x1, y0: .4, z0: p.z1, x1: p.x1 + Math.sin(a) * d, y1: .3, z1: p.z1 + Math.cos(a) * d, t: 0, dur: .45 + b.rng.next() * .15, arc: 1.6, target: -1, gen: 0, dmg: p.dmg, type: 'blast', s, shards: 0 })
      }
    }
  }
}

export function runPools(b: Battle, dt: number) {
  const c = b.crowd
  for (let k = b.pools.length - 1; k >= 0; k--) {
    const p = b.pools[k]
    p.left -= dt
    p.tick -= dt
    if (p.tick <= 0) {
      if (p.against) { p.tick = .25; maul(b, p.x, p.z, p.r, p.dps * .25) }
      else if (p.kind === 'storm') {
        p.tick = .16
        const n = c.around(FOE, p.x, p.z, p.r)
        if (n) {
          // Lightning looks for something big first.
          let i = c.found[b.rng.int(0, n - 1)]
          for (let m = 0; m < n; m++) if (c.big[c.found[m]] && b.rng.next() < .6) { i = c.found[m]; break }
          const x = c.x[i], z = c.z[i]
          b.emit({ k: 'strike', x, z })
          blast(b, x, z, 1.7, p.dps, 'magic', { push: 1.6, source: 'mines' })
        }
      } else {
        p.tick = .25
        const s = p.slow ? { slow: p.slow, slowT: p.slowT } as TowerStats : null
        const n = c.around(FOE, p.x, p.z, p.r), hits = new Map<Squad, number>()
        for (let m = 0; m < n; m++) {
          const i = c.found[m], q = b.squads.byId.get(c.squad[i])
          if (q?.cover && i !== q.vehicle) hits.set(q, (hits.get(q) ?? 0) + 1)
          else { hurt(b, i, p.dps * .25, p.type, null, 0, 0, p.source); if (s) mark(b, i, s) }
        }
        for (const [q, m] of hits) shelter(b, q, p.dps * .25, m, p.type, null, p.x, p.z, p.source)
      }
    }
    if (p.left <= 0) b.pools.splice(k, 1)
  }
}

/** What a mine does once its upgrades are counted in. */
export function mineStats(kind: Mine, power: number) {
  const m = MINE_PLANS[kind]
  return { dmg: m.dmg * (1 + .3 * power), radius: m.radius * (1 + .06 * power) }
}
export function runMines(b: Battle, dt: number) {
  const c = b.crowd
  for (let k = b.mines.length - 1; k >= 0; k--) {
    const m = b.mines[k]
    if (m.arm > 0) { m.arm -= dt; continue }
    const { dmg, radius } = mineStats(m.kind, b.studies['mine-power'] ?? 0)
    if (m.fuse < 0) { if (c.around(FOE, m.x, m.z, .8)) m.fuse = .7; else continue }
    m.fuse -= dt
    // It waits for a crowd, but not for long.
    const n = c.around(FOE, m.x, m.z, radius * .75)
    if (m.fuse > 0 && n < 14 && !bigNear(b, n)) continue
    b.mines.splice(k, 1)
    explode(b, m, dmg, radius)
    b.revision++
  }
}
function bigNear(b: Battle, n: number) { for (let k = 0; k < n; k++) if (b.crowd.big[b.crowd.found[k]]) return true; return false }
function explode(b: Battle, m: MineState, dmg: number, r: number) {
  const c = b.crowd
  b.emit({ k: 'boom', x: m.x, z: m.z, r, kind: `mine-${m.kind}` })
  if (m.kind === 'blast') blast(b, m.x, m.z, r, dmg, 'blast', { push: 5, source: 'mines' })
  else if (m.kind === 'frost') {
    blast(b, m.x, m.z, r, dmg, 'magic', { source: 'mines' })
    const n = c.around(FOE, m.x, m.z, r)
    for (let k = 0; k < n; k++) { const i = c.found[k]; c.stunT[i] = Math.max(c.stunT[i], c.big[i] ? 1 : 2.6); c.slowT[i] = 5; c.slowK[i] = .5; c.weakT[i] = Math.max(c.weakT[i], 2.6) }
  } else if (m.kind === 'fire') {
    blast(b, m.x, m.z, r, dmg, 'fire', { push: 1.5, source: 'mines' })
    b.pools.push({ kind: 'fire', source: 'mines', x: m.x, z: m.z, r, left: 10, total: 10, dps: dmg * .8, type: 'fire', slow: 0, slowT: 0, tick: 0 })
  } else b.pools.push({ kind: 'storm', x: m.x, z: m.z, r, left: 1.9, total: 1.9, dps: dmg, type: 'magic', slow: 0, slowT: 0, tick: 0 })
}

/** Range, harm and number of bolts of the magic core. */
export function coreStats(rank: number) { return { range: CORE.range + .6 * rank, dmg: CORE.dmg * (1 + .5 * rank), targets: CORE.targets + rank, reload: CORE.reload * .95 ** rank } }
export function runCore(b: Battle, dt: number) {
  const { core } = b, { x, z } = b.map.core
  core.cool -= dt
  if (core.cool > 0) return
  const s = coreStats(b.studies['core-power'] ?? 0)
  const list = leaders(b, x, z, { range: s.range, min: 0, ground: true, air: true }, s.targets, 0)
  if (!list.length) { core.cool = .15; return }
  core.cool = s.reload
  core.fired = 0
  const c = b.crowd
  for (const i of [...list]) {
    const tx = c.x[i], tz = c.z[i], layer = c.layer[i]
    b.emit({ k: 'bolt', x, z, kind: 'core', pts: [x, 4.4, z, (x + tx) / 2 + b.rng.range(-.8, .8), 4.2, (z + tz) / 2 + b.rng.range(-.8, .8), tx, (c.def[i].y ?? 0) + .6, tz] })
    blast(b, tx, tz, 1.3, s.dmg, 'magic', { air: layer === FOE_AIR, ground: layer === FOE, push: 1.2, source: 'core' })
  }
}

export function heroStats(b: Battle) { const r = b.studies['hero-power'] ?? 0; return { dmg: HERO.dmg * (1 + .35 * r), targets: HERO.targets + r, range: HERO.range } }
export function runHero(b: Battle, dt: number) {
  const h = b.hero, c = b.crowd
  h.fired += dt
  if (h.i < 0) { if ((h.away -= dt) <= 0) b.callHero(); return }
  const i = h.i, speed = HERO_SPEED * (c.slowT[i] > 0 ? .7 : 1)
  h.hp = c.hp[i]
  if (c.press[i] <= 0 && h.hp < h.max) c.hp[i] = Math.min(h.max, h.hp + h.max * .022 * dt)
  let wx = 0, wz = 0
  if (h.px || h.pz) {
    const l = Math.hypot(h.px, h.pz)
    wx = h.px / l; wz = h.pz / l
    h.route = null
  } else if (h.route) detour(b, dt)
  if (h.route) {
    const r = h.route, end = r.n - 1
    while (h.ri < end && Math.hypot(r.x[h.ri] - c.x[i], r.z[h.ri] - c.z[i]) < 1.1) h.ri++
    const dx = r.x[h.ri] - c.x[i], dz = r.z[h.ri] - c.z[i], l = Math.hypot(dx, dz)
    if (h.ri >= end && l < .35) h.route = null
    else { wx = dx / l; wz = dz / l }
  }
  const grip = Math.min(1, dt * 12)
  c.vx[i] += (wx * speed - c.vx[i]) * grip
  c.vz[i] += (wz * speed - c.vz[i]) * grip
  if (h.work.length) work(b, dt)

  h.cool -= dt
  if (h.cool > 0) return
  const s = heroStats(b)
  // Flyers are the hero's first concern: few others can reach them.
  best.length = 0
  for (const layer of [FOE_AIR, FOE]) {
    const n = c.around(layer, c.x[i], c.z[i], s.range), near: [number, number][] = []
    for (let k = 0; k < n; k++) { const j = c.found[k]; if (b.doom[j] < c.hp[j]) near.push([Math.hypot(c.x[j] - c.x[i], c.z[j] - c.z[i]) - (c.big[j] ? 3 : 0), j]) }
    near.sort((a, d) => a[0] - d[0])
    for (const [, j] of near) if (best.length < s.targets) best.push(j)
  }
  if (!best.length) { h.cool = .1; return }
  h.cool = HERO.reload
  h.fired = 0
  const at = { x: c.x[i], z: c.z[i] }
  if (Math.hypot(c.vx[i], c.vz[i]) < .7) c.hd[i] = Math.atan2(c.x[best[0]] - at.x, c.z[best[0]] - at.z)
  for (const j of [...best]) shoot(b, 'spark', at, 1.2, j, 22, .4, s.dmg, 'magic', null)
  b.emit({ k: 'shoot', x: at.x, z: at.z, y: 1.2, kind: 'spark' })
}
const HERO_SPEED = 6.4
/** Something may have been built across his way since he set out, or he is wedged in: then he looks for another, and gives up what cannot be reached. */
function detour(b: Battle, dt: number) {
  const h = b.hero, { ground } = b.map, r = h.route!, end = r.n - 1, x = b.crowd.x[h.i], z = b.crowd.z[h.i], was = h.stuck
  h.stuck = Math.hypot(x - h.lx, z - h.lz) < HERO_SPEED * dt * .1 ? was + dt : 0
  h.lx = x; h.lz = z
  // Close enough is as near as he gets.
  if (h.stuck > .25 && Math.hypot(r.x[end] - x, r.z[end] - z) < 1.3) { h.stuck = 0; h.route = null; return }
  if (h.stuck > 4) { h.stuck = 0; h.route = null; h.work.shift(); return }
  if (Math.floor(h.stuck / .6) > Math.floor(was / .6)) { b.walkHero(r.x[end], r.z[end], 0); return }
  if (h.seen === ground.version) return
  h.seen = ground.version
  for (let k = h.ri; k <= end; k++) if (ground.occ[ground.cell(r.x[k], r.z[k])]) { b.walkHero(r.x[end], r.z[end]); return }
}
/** Walls and mines go up one after another, wherever the hero can reach. */
function work(b: Battle, dt: number) {
  const h = b.hero, c = b.crowd, w = h.work[0], d = Math.hypot(w.x - c.x[h.i], w.z - c.z[h.i])
  if (d > HERO.build) {
    if (!h.route && !h.px && !h.pz) { if (!b.walkHero(w.x, w.z)) h.work.shift() }
    return
  }
  if (h.route && !h.px && !h.pz && d < HERO.build * .7) h.route = null
  h.workT += dt
  if (h.workT < .2) return
  h.workT = 0
  h.work.shift()
  if (w.do === 'wall' && b.crowded(w.x, w.z, .7)) return
  if (!b.finish(w)) { h.work = []; b.emit({ k: 'poor', x: w.x, z: w.z }) }
}
