// Troops that see a blow coming. A rune on the road or a shadow that grows gives them a moment: whoever marches in rank leaps out
// of the circle, ducks where the way out is too far, and falls in again once it is over. Then he has to catch his breath.
// He only leaves his place for a moment. The place itself marches on with the column, so the ranks close by themselves.
// Recruits early in the campaign often stand and stare; the veterans of the last chapters all know what a rune means.
import type { Enemy, Engine, GameEvent } from './engine'
import type { Difficulty } from './types'

export const EVADE = {
  /** Seconds until they understand what is coming, how far one leap takes them, and how fast. */
  wits: .2, leap: 1.1, pace: 4.4,
  /** What a man who only ducks is spared, and how long he and the others need before they can do it again. */
  duck: .3, breath: 5,
  /** Speed at which they fall in again. */
  close: 1.5,
}
/** The part of the ranks that reacts at all, on this level. */
export const alertness = (n: number, difficulty: Difficulty) =>
  Math.min(1, (.42 + .58 * Math.min(1, (n - 1) / 55)) * { easy: .7, normal: 1, hard: 1.12, expert: 1.25 }[difficulty])
/** Kinds that are quick on their feet without marching in rank. Every other one of them keeps an eye on the sky. */
export const NIMBLE = new Set(['wolf', 'spider', 'boarrider', 'hexhunter', 'vaulter', 'nightwalker', 'swordsaint', 'softfist',
  'hyena', 'strawcloak', 'drunkfist', 'bladetwin', 'phantom', 'ninecat', 'relayrunner', 'coinsnatcher', 'mountebank', 'waxrunner', 'frostskater', 'nullhound', 'forceborrower'])

interface Threat { x: number; z: number; r: number; at: number; seen: number; met: boolean }
/** Where one of them wants to stand beside his place, how fast he goes there, and until when. `way` is how far it is, and `flung`
 * marks one who was thrown there. */
interface Step { aside: number; fore: number; pace: number; until: number; way: number; flung: boolean }
export type EvadeEvent =
  /** So many got out of the circle, so many could only duck. */
  | { t: 'evade'; x: number; z: number; r: number; out: number; ducked: number }

export interface EvadeHands {
  emit(ev: GameEvent): void
  road(path: number, d: number): { x: number; z: number; dx: number; dz: number }
  pace(e: Enemy): number
  slips(e: Enemy): boolean
}

export class Evasion {
  private threats: Threat[] = []
  private readonly steps = new Map<number, Step>()
  private readonly rest = new Map<number, number>()
  private readonly low = new Map<number, number>()
  private readonly keen: number

  constructor(private readonly e: Engine, private readonly act: EvadeHands) { this.keen = alertness(e.n, e.level.difficulty) }

  /** A blow that everybody on the road can see coming. */
  warn(x: number, z: number, r: number, delay: number) {
    // Too quick for anybody to do anything about it.
    if (delay < EVADE.wits + .1) return
    this.threats.push({ x, z, r, at: this.e.time + delay, seen: this.e.time + EVADE.wits, met: false })
  }
  /** Whether he keeps an eye out for such things at all. */
  watches(e: Enemy) {
    if (e.dead || e.def.boss || e.def.flying || e.def.sham) return false
    return (e.ranked || (NIMBLE.has(e.kind) && e.id % 2 === 0)) && e.id * 7 % 10 < this.keen * 10
  }
  /** Whether he is free to move: held, bound, stunned or out of breath he stays where he is. */
  private free(e: Enemy) {
    return e.stunT <= 0 && e.rootT <= 0 && e.blockUnit < 0 && e.blockBarrier < 0 && e.pauseT <= 0 && !this.act.slips(e)
  }
  /** Part of a blow he takes, crouching behind his shield. */
  cover(e: Enemy) { return (this.low.get(e.id) ?? 0) > this.e.time ? 1 - EVADE.duck : 1 }
  ducking(id: number) { return (this.low.get(id) ?? 0) > this.e.time }
  /** How high above the ground a leap or a throw carries him at this moment. */
  height(e: Enemy) {
    const s = this.steps.get(e.id)
    if (!s || s.until <= this.e.time || s.way < .2) return 0
    const left = Math.min(1, Math.hypot(s.aside - e.aside, s.fore - e.fore) / s.way)
    return Math.sin(left * Math.PI) * (s.flung ? .75 : .32)
  }

  /** Thrown aside: he lands beside his place and walks back to it later. */
  fling(e: Enemy, aside: number, t: number) {
    aside = Math.max(-2, Math.min(2, aside))
    this.steps.set(e.id, { aside, fore: e.fore, pace: 5.5, until: this.e.time + t, way: Math.abs(aside - e.aside), flung: true })
  }

  tick(dt: number) {
    const now = this.e.time
    for (const th of this.threats) if (!th.met && th.seen <= now) { th.met = true; this.meet(th) }
    if (this.threats.length) this.threats = this.threats.filter(th => th.at > now)
    if (!this.steps.size) return
    for (const e of this.e.enemies) {
      const step = this.steps.get(e.id)
      if (!step) continue
      if (e.dead) { this.steps.delete(e.id); continue }
      // Whoever is held or stunned stays where he is.
      if (e.blockUnit >= 0 || e.blockBarrier >= 0 || (e.stunT > 0 && !step.flung)) continue
      const home = step.until <= now, pace = (home ? EVADE.close : step.pace) * dt
      const da = (home ? 0 : step.aside) - e.aside, df = (home ? 0 : step.fore) - e.fore, d = Math.hypot(da, df)
      if (d <= pace) {
        e.aside += da; e.fore += df
        if (home) this.steps.delete(e.id)
      } else { e.aside += da / d * pace; e.fore += df / d * pace }
    }
  }

  /** Everybody the blow would find there looks for the nearest way out. */
  private meet(th: Threat) {
    const now = this.e.time, left = th.at - now
    let out = 0, ducked = 0
    for (const e of this.e.enemies) {
      if (!this.watches(e) || (this.rest.get(e.id) ?? 0) > now) continue
      const pace = this.act.pace(e), reach = (th.r + 6) ** 2
      if ((e.x - th.x) ** 2 + (e.z - th.z) ** 2 > reach) continue
      const free = this.free(e), then = e.dist + (free ? pace * left : 0)
      const hit = (aside: number, fore: number) => {
        const s = this.act.road(e.path, Math.max(0, then + fore)), lat = e.lateral + aside
        return (s.x - s.dz * lat - th.x) ** 2 + (s.z + s.dx * lat - th.z) ** 2 <= (th.r + .12) ** 2
      }
      if (!hit(e.aside, e.fore)) continue
      // Chilled legs carry nobody far.
      const speed = EVADE.pace * (e.slowT > 0 ? e.slowF : 1), can = free ? Math.min(EVADE.leap * (e.slowT > 0 ? e.slowF : 1), speed * left) : 0
      let best: { aside: number; fore: number; d: number } | null = null
      const side = Math.sign(e.lateral) || (e.id % 2 ? 1 : -1)
      const offer = (aside: number, fore: number) => {
        const d = Math.hypot(aside - e.aside, fore - e.fore)
        if (d > can || (best && d >= best.d) || hit(aside, fore)) return
        best = { aside, fore, d }
      }
      for (let k = .15; k <= can + .001 && !best; k += .15) {
        offer(e.aside, e.fore - k)
        offer(e.aside, e.fore + k)
        offer(e.aside + side * k, e.fore)
        offer(e.aside - side * k, e.fore)
      }
      this.rest.set(e.id, th.at + EVADE.breath)
      const way = best as { aside: number; fore: number; d: number } | null
      if (way) {
        out++
        this.steps.set(e.id, { aside: way.aside, fore: way.fore, pace: speed, until: th.at + .3, way: way.d, flung: false })
      } else {
        ducked++
        this.low.set(e.id, th.at + .18)
      }
    }
    if (out + ducked > 0) this.act.emit({ t: 'evade', x: th.x, z: th.z, r: th.r, out, ducked })
  }

  sweep() {
    const { enemies } = this.e, live = new Set(enemies.map(e => e.id))
    for (const map of [this.steps, this.rest, this.low]) for (const id of map.keys()) if (!live.has(id)) map.delete(id)
  }
}
