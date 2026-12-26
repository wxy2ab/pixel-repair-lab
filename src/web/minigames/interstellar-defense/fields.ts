// What fills a piece of the battlefield for a while: domes of energy, burning ground, waves that roll over it, and holes
// that drag everybody in.
import { DOME_POWER, DOME_REACH, RADIUS } from './content'
import { DOME_BREAK, DOME_HIT, STEP, VORTEX } from './crowd'
import type { Battle, Struct } from './engine'
import { H, W } from './maps'
import type { Side, Weapon } from './types'
import { hyp } from './vec'
import { PLAINLY, TACTIC, WAVING } from './witness'

export interface Dome {
  id: number; side: number; x: number; y: number; r: number; hp: number; max: number
  /** When it was raised, when it collapses by itself, and when it was struck last. */
  born: number; until: number; hitAt: number
  /** The generator or the body it comes from, or -1. */
  struct: number; body: number
  /** Broken, and when it will be back. */
  back: number
}
export type Ground = 'acid' | 'fire' | 'cloud'
export interface Pool { x: number; y: number; r: number; side: number; duty: number; post: number; dps: number; born: number; until: number; look: Ground; slow: number }
/** A shock that rolls ahead and strikes everybody once. */
export interface Wave {
  id: number; look: 'quake' | 'light' | 'sun'; side: number; duty: number; post: number; by: number
  x: number; y: number; dx: number; dy: number; speed: number; half: number; left: number; far: number
  damage: number; push: number; lift: number
  /** Health it gives to friends it passes. */
  mend: number
  seen: Set<number>
  /** Enemies it has struck so far, and who has sent it, for the books. */
  hits: number; whose: number
  /** What it is struck with, if that matters. A ray from above goes over shields in the hand, but not through domes. */
  weapon?: Weapon
}
/** A column of rock that has shot out of the ground and is in everybody's way for a while. */
export interface Pillar { id: number; side: number; x: number; y: number; r: number; h: number; born: number; until: number }
export interface Hole { id: number; side: number; duty: number; post: number; by: number; x: number; y: number; r: number; born: number; until: number; dps: number; pull: number; damage: number; push: number; /** The cast it comes from, or the one who has opened it, for the books. */ deed?: number; whose?: number }

/** A generator's dome mends itself after this many seconds, this share a second, and is back after so many once broken. */
const DOME_REST = 5, DOME_MEND = .07, DOME_AWAY = 15

export class Fields {
  domes: Dome[] = []
  pools: Pool[] = []
  waves: Wave[] = []
  holes: Hole[] = []
  pillars: Pillar[] = []
  private ids = 1
  constructor(private readonly battle: Battle) {}

  raise(part: Pick<Dome, 'side' | 'x' | 'y' | 'r' | 'hp'> & Partial<Dome>): Dome {
    const dome: Dome = { until: Infinity, struct: -1, body: -1, back: -1, hitAt: -99, max: part.hp, ...part, id: this.ids++, born: this.battle.time }
    this.domes.push(dome)
    return dome
  }
  /** Every generator holds one up; a new level makes it wider and stronger at once. */
  private generate(s: Struct) {
    const side = s.side as Side, hp = DOME_POWER[s.level - 1] * this.battle.sides[side].mods.tower, r = DOME_REACH[s.level - 1], dome = this.domes.find(d => d.struct === s.id)
    if (!dome) this.raise({ side, x: s.x, y: s.y, r, hp, struct: s.id })
    else if (dome.max !== hp || dome.r !== r) { dome.hp += Math.max(0, hp - dome.max); dome.max = hp; dome.r = r }
  }
  strike(dome: Dome, amount: number) {
    const { battle } = this
    battle.witness?.absorbed(dome, Math.min(amount, dome.hp))
    dome.hp -= amount; dome.hitAt = battle.time
    if (dome.hp > 0) return
    dome.hp = 0; dome.back = dome.struct >= 0 ? battle.time + DOME_AWAY : Infinity
    battle.crowd.note(DOME_BREAK, dome.x, dome.y, 0, 0, 0, dome.r, dome.side, -1, -1, 0, dome.id)
  }
  /** A dome of the given side over a spot. */
  over(side: number, x: number, y: number, z: number): Dome | undefined {
    for (const d of this.domes) if (d.side === side && d.hp > 0 && (x - d.x) ** 2 + (y - d.y) ** 2 + z * z < d.r * d.r) return d
    return undefined
  }
  pour(part: Omit<Pool, 'born'>) {
    // Puddles in the same place make one deeper puddle.
    const near = this.pools.find(p => p.side === part.side && p.look === part.look && hyp(p.x - part.x, p.y - part.y) < part.r * .6)
    if (near) { near.until = Math.max(near.until, part.until); near.r = Math.max(near.r, Math.min(part.r * 1.35, near.r + .2)); near.dps = Math.max(near.dps, part.dps); return }
    if (this.pools.length > 110) this.pools.shift()
    this.pools.push({ ...part, born: this.battle.time })
  }
  roll(part: Omit<Wave, 'id' | 'seen' | 'far' | 'hits' | 'whose'>) { this.waves.push({ ...part, far: part.left, id: this.ids++, seen: new Set(), hits: 0, whose: part.by >= 0 ? this.battle.crowd.idOf(part.by) : 0 }) }
  erect(side: number, x: number, y: number, seconds: number) {
    const { time, random } = this.battle
    if (this.pillars.length > 60) this.pillars.shift()
    this.pillars.push({ id: this.ids++, side, x, y, r: .5 + random() * .16, h: 2.3 + random() * .9, born: time, until: time + seconds * (.85 + random() * .3) })
  }
  open(part: Omit<Hole, 'id' | 'born'>) {
    this.holes.push({ ...part, id: this.ids++, born: this.battle.time, whose: part.by >= 0 ? this.battle.crowd.idOf(part.by) : 0 })
    this.battle.crowd.note(VORTEX, part.x, part.y, 1, 0, 0, part.r, part.side, -1, -1, part.until - this.battle.time, part.by)
  }

  step() {
    const { battle } = this, { crowd, time } = battle
    // ---- domes
    if (battle.ticks % 6 === 0) {
      for (const s of battle.structs) if (s.def?.role === 'dome' && s.alive) this.generate(s)
      this.domes = this.domes.filter(d => time < d.until && (d.struct >= 0 ? !!battle.structById(d.struct)?.alive : d.hp > 0) && (d.body < 0 || crowd.alive[d.body] === 1))
      for (const d of this.domes) {
        if (d.hp <= 0) { if (time > d.back) { d.hp = d.max * .5; d.born = time } }
        else if (d.struct >= 0 && time > d.hitAt + DOME_REST) d.hp = Math.min(d.max, d.hp + d.max * DOME_MEND * STEP * 6)
      }
    }
    for (const d of this.domes) if (d.body >= 0) { d.x = crowd.x[d.body]; d.y = crowd.y[d.body] }
    // ---- ground that hurts
    if (this.pools.length && battle.ticks % 6 === 0) {
      this.pools = this.pools.filter(p => p.until > time)
      for (const p of this.pools) for (const j of crowd.around(p.side, p.duty, p.post, p.x, p.y, p.r - .2)) {
        if (crowd.z[j] > 1) continue
        crowd.wear(j, p.dps * STEP * 6, p.side)
        if (p.slow) { crowd.slowUntil[j] = time + .5; crowd.slowBy[j] = p.slow }
      }
    }
    if (this.pillars.length && this.pillars.some(p => p.until < time)) this.pillars = this.pillars.filter(p => p.until >= time)
    // ---- waves
    for (const w of this.waves) {
      const ahead = w.speed * STEP, sun = w.look === 'sun'
      battle.cause = WAVING; battle.deed = w.id; battle.author = w.whose
      w.x += w.dx * ahead; w.y += w.dy * ahead; w.left -= ahead
      if (sun) {
        const dome = this.over(1 - w.side, w.x, w.y, 0)
        if (dome) { this.strike(dome, w.damage * 1.6); crowd.note(DOME_HIT, w.x, w.y, Math.sqrt(Math.max(0, dome.r ** 2 - (w.x - dome.x) ** 2 - (w.y - dome.y) ** 2)), 0, 0, 2.4, w.side, -1, -1, dome.id); w.left = 0; continue }
      } else if (battle.field.shore(w.x, w.y) > .5 || crowd.wall[Math.max(0, Math.min(H - 1, w.y | 0)) * W + Math.max(0, Math.min(W - 1, w.x | 0))]) { w.left = 0; continue }
      const force = sun ? 1 : .45 + .55 * w.left / w.far
      for (const j of [...crowd.around(w.side, w.duty, w.post, w.x, w.y, w.half + .4)]) {
        const ox = crowd.x[j] - w.x, oy = crowd.y[j] - w.y
        if (w.seen.has(j) || crowd.z[j] > 1.6 || Math.abs(ox * w.dx + oy * w.dy) > .6 + ahead + RADIUS[crowd.type[j]]) continue
        w.seen.add(j); w.hits++
        const aside = (oy * w.dx - ox * w.dy) / w.half * .35, n = hyp(1, aside)
        crowd.harm(j, w.damage * force, w.weapon ?? null, w.side, w.by, (w.dx - w.dy * aside) / n, (w.dy + w.dx * aside) / n, 1, crowd.x[j], crowd.y[j], -1, sun ? 2 : 0, w.push * force, w.lift)
      }
      if (w.mend && battle.ticks % 3 === 0) for (const j of [...crowd.friends(w.side, w.x, w.y, w.half + .4)]) if (!w.seen.has(j)) { w.seen.add(j); if (crowd.hp[j] < crowd.max[j]) { const before = crowd.hp[j]; crowd.mend(j, w.mend); battle.witness?.mended(j, crowd.hp[j] - before, 'wave', w.by) } }
    }
    battle.cause = PLAINLY; battle.deed = battle.author = 0
    if (battle.witness) for (const w of this.waves) if (w.left <= 0) battle.witness.rolled(w)
    if (this.waves.length) this.waves = this.waves.filter(w => w.left > 0)
    // ---- holes: everybody near is dragged round and in, and thrown out at the end
    for (const h of this.holes) {
      const last = time + STEP >= h.until
      battle.cause = h.by < 0 ? TACTIC : PLAINLY; battle.deed = h.deed ?? 0; battle.author = h.whose ?? 0
      for (const j of [...crowd.around(h.side, h.duty, h.post, h.x, h.y, h.r)]) {
        const dx = h.x - crowd.x[j], dy = h.y - crowd.y[j], d = hyp(dx, dy) || .01, near = 1 - Math.min(1, d / (h.r + 1))
        if (last) crowd.strike(j, h.damage, h.push, .75, h.side, h.by, -dx / d, -dy / d)
        else { crowd.drag(j, dx / d - dy / d * .55, dy / d + dx / d * .55, h.pull * (.4 + near) * STEP, near); if (battle.ticks % 6 === 0) crowd.wear(j, h.dps * STEP * 6, h.side) }
      }
    }
    if (this.holes.length) { battle.cause = PLAINLY; battle.deed = battle.author = 0; this.holes = this.holes.filter(h => h.until > time + STEP) }
  }
}
