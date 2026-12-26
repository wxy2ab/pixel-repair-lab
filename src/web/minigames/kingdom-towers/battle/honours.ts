// The two rewards that show in battle on nobody's body: the wreath that turns round the hero's feet, and the sign over whoever falls.
import type { GameEvent } from '../../hero-towers/engine'
import { emblem, quiet, wreath } from '../art/honours'
import type { Model } from '../scene/cast'
import { DROP, EMBER, FIRE, FLAKE, LEAFLET, PETAL, SHARD, SPARK, STAR, STONE, WISP } from '../scene/motes'
import { BURNING, LIGHTLINE, WINDY } from '../scene/strands'
import type { Handlers } from './events'
import type { Extra } from './extra'
import { cos, min, random, sin, type World } from './world'

interface Mark { x: number; y: number; z: number; boss: number; t: number }
/** So many signs at a time; the last two places are kept for bosses. */
const MOST = 14
export class Honours implements Extra {
  private sign: Model | null = null; private ring: Model | null = null; private tones: readonly number[] = []; private readonly marks: Mark[] = []; private spin = 0
  constructor(private readonly w: World) { this.redress() }
  redress() {
    const { kill, aura } = this.w.finery; this.sign = kill ? emblem(kill) : null; this.ring = aura ? wreath(aura) : null; this.tones = kill ? kill.colors.map(quiet) : []; this.spin = !kill ? 0 : kill.variant === 10 ? 3.6 : [0, 1, 3, 11, 12, 13].includes(kill.variant) ? 1.24 : 0
  }
  readonly also: Handlers = { kill: ev => this.fell(ev) }
  soon() { return [this.sign, this.ring].flatMap(m => m ? [() => this.w.crowd.warm([m], 1)] : []) }

  private fell({ x, z, y, boss }: Extract<GameEvent, { t: 'kill' }>) {
    const { marks, w } = this, high = y + .75 + .5 * boss; if (!this.sign || marks.length >= (boss ? MOST : MOST - 2)) return
    if (!boss && marks.some(m => m.t < .16 && (m.x - x) ** 2 + (m.z - z) ** 2 < 2.2)) return
    marks.push({ x, y: high, z, boss, t: 0 }); if (!w.fx.reduced && (marks.length <= 7 || boss)) this.burst(x, high, z, 1 + boss * .2)
  }
  /** Each kind of sign comes with something of its own. */
  private burst(x: number, y: number, z: number, size: number) {
    const { fx } = this.w, [main, deep, edge] = this.tones, away = (n: number, far: number, kind: number, tone: number, wide = .07) => { for (let k = 0; k < n; k++) { const a = k / n * 6.283 + .3; fx.streak(tone, wide, .3, (u, o) => { o.x = x + cos(a) * far * u; o.y = y + .1 * u; o.z = z + sin(a) * far * u }, { kind, tail: .35 }) } }
    switch (this.w.finery.kill!.variant) {
      case 0: fx.slash(x, y, z, 1.1 * size, random() * 6.28, 2.6, main, { seconds: .26 }); fx.spray(SPARK, x, y, z, edge, 7, 4, { size: .05, life: .4, gravity: 6, stretch: 4, power: 1.6 }); break
      case 1: fx.spray(SHARD, x, y, z, main, 7, 3.4, { size: .14, end: .08, life: .7, gravity: 8, up: .7 }); fx.spray(FLAKE, x, y, z, edge, 6, 1.2, { size: .1, end: .08, life: 1.1, gravity: .8 }); break
      case 2: fx.bolt([{ x: x + .5, y: y + 3.6, z: z - .3 }, { x, y, z }], main, .13, .24, { forks: 2 }); fx.spray(SPARK, x, y, z, edge, 6, 4, { size: .05, life: .3, gravity: 5, stretch: 4, power: 1.8 }); break
      case 3: fx.spray(LEAFLET, x, y, z, main, 9, 1.9, { size: .13, end: .1, life: 1.5, gravity: .9, up: .9 }); break
      case 4: fx.soul(x, y, z, main, .36); fx.spray(WISP, x, y, z, edge, 5, .8, { size: .16, end: .05, life: 1.1, gravity: -1.4 }); break
      case 5: fx.streak(edge, .13, .26, (u, o) => { o.x = x + (1 - u) * 1.8; o.y = y + (1 - u) * 3.8; o.z = z - (1 - u) }, { tail: .4 }); fx.after(.24, () => fx.spray(STAR, x, y, z, main, 7, 2.6, { size: .16, end: .05, life: .6, gravity: 3 })); break
      case 6: for (const s of [-1, 1]) fx.streak(main, .22, .42, (u, o) => { o.x = x + s * sin(u * 2) * 1.2; o.y = y + u * 1.9; o.z = z }, { kind: BURNING, tail: .5 }); fx.spray(FIRE, x, y, z, edge, 6, 1.4, { size: .2, end: .05, life: .5, gravity: -3, up: .9 }); break
      case 7: fx.jet(x, y - .5, z, x, y + 2.4, z, 10, main, .9); break
      case 8: fx.gather('shadow', x, y, z, 1 * size, .4); fx.ring(x, z, 1.3, .2, deep, .4, .8); break
      case 9: fx.pillar(x, z, .5 * size, 4.4, main, .5, .5); fx.star(x, y, z, 1.1, edge, .3); break
      case 10: away(8, 1.7 * size, LIGHTLINE, main); break
      case 11: fx.spray(PETAL, x, y, z, main, 12, 1.9, { size: .13, end: .1, life: 1.7, gravity: .8, up: .9 }); break
      case 12: fx.ring(x, z, .2, 1.9 * size, main, .6, .9); fx.after(.1, () => fx.ring(x, z, .2, 1.5 * size, edge, .5, .6)); fx.spray(DROP, x, y, z, edge, 9, 3, { size: .08, end: .05, life: .7, gravity: 8, up: 1 }); break
      case 13: for (const s of [0, Math.PI]) fx.streak(s ? deep : main, .14, .4, (u, o) => { const a = s + u * 5, d = 1.2 * (1 - u * .6); o.x = x + cos(a) * d; o.y = y + u * .5; o.z = z + sin(a) * d }, { kind: WINDY, tail: .5 }); break
      case 14: fx.spray(EMBER, x, y, z, edge, 10, 3.4, { size: .1, end: .02, life: .9, gravity: 4, up: 1.4, power: 1.6 }); fx.spray(STONE, x, y, z, 0x5a4840, 5, 3.4, { size: .15, end: .13, life: .9, gravity: 10, up: 1.2 }); fx.spray(FIRE, x, y - .3, z, main, 6, 1.5, { size: .24, end: .05, life: .5, gravity: -2, up: 1 }); break
      default: fx.ring(x, z, .2, 1.6 * size, main, .45, .9); fx.spray(STAR, x, y, z, edge, 10, 3.2, { size: .13, end: .05, life: .9, gravity: 4, up: 1.1, power: 1.3 })
    }
  }
  frame() {
    const { w, marks, sign, ring } = this, { now, dt, eye, engine: { hero } } = w
    if (ring && !hero.unit.dead) { const { x, z } = w.allies.hero, beat = .5 + .5 * sin(now * 2.8); w.piece(ring, x, .05, z, { yaw: now * .35, size: 1, flash: beat * .05 }); if (w.often(1.6)) { const a = random() * 6.283; w.fx.add(STAR, x + cos(a) * 1.4, .12, z + sin(a) * 1.4, 0, .6, 0, .9, .09, .02, 0, .4, quiet(w.finery.aura!.colors[2]), .9) } }
    if (!sign) return
    for (let k = marks.length - 1; k >= 0; k--) {
      const m = marks[k]; m.t += dt; const u = m.t / (.62 + m.boss * .1); if (u >= 1) { marks.splice(k, 1); continue }
      const rise = u * (1.25 - .56 * u) * (1 + m.boss * .4), y = m.y + rise, size = min(1, .4 + u * 4, (1 - u) * 2.1) * (1 + m.boss * .38) * .92, dx = eye.at.x - m.x, dy = eye.at.y - y, dz = eye.at.z - m.z
      w.piece(sign, m.x, y, m.z, { yaw: Math.atan2(dz, dx), pitch: Math.atan2(dy, Math.hypot(dx, dz)), roll: this.spin * u, size, flash: (1 - u) * .22 })
    }
  }
}
