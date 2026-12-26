// Where the enemy comes from: portals, caves, burrows, hollow trees, crypts, lakes, landing ships and airships. Everybody comes out of them
// the way they are made: up a ramp, down a rope, out of the dark, out of the water.
import type { Entrance, EntranceKind } from '../../hero-towers/types'
import { Actor } from '../scene/actor'
import { SPIN } from '../scene/domes'
import { ink } from '../scene/fx'
import { POOL, RIPPLE, SPIRAL, VOID } from '../scene/marks'
import { DROP, DUST, EMBER, LEAFLET, WISP } from '../scene/motes'
import { ROPE } from '../scene/strands'
import { breathe } from './breath'
import { COMES_OUT } from './foes'
import { clamp, cos, max, random, sin, some, type World, yawOf } from './world'

export interface Emergence { dx: number; dy: number; dz: number; dark: number; scale: number; wet: boolean }
/** Metres of the road over which a troop comes out, and how far behind its start it begins. */
const REACH: Record<EntranceKind, readonly [reach: number, back: number]> = { portal: [.8, .2], cave: [1.5, 1.3], burrow: [1.4, 1.1], tree: [1.3, .9], crypt: [1.5, 1.3], lake: [1.9, 2], ship: [2.2, 2.3], sky: [1.6, 1.9] }
const MODEL: Partial<Record<EntranceKind, string>> = { portal: 'portal', cave: 'cave', burrow: 'burrow', tree: 'hollowtree', crypt: 'boneyard', ship: 'landingship', sky: 'dropship' }, HATCH = 3.7
interface Way { g: Entrance; dx: number; dz: number; a: Actor | null; busy: number; back: number; y: number }
export class Gates {
  private readonly ways: Way[] = []; private readonly byPath = new Map<number, Way>(); private readonly out: Emergence = { dx: 0, dy: 0, dz: 0, dark: 0, scale: 1, wet: false }
  constructor(private readonly w: World) {
    const { map } = w.engine.level
    for (const g of map.entrances) {
      const dx = sin(g.rot), dz = cos(g.rot), name = MODEL[g.kind], model = name ? w.roster.thing(name) : null, back = g.kind === 'sky' ? (dz < -.7 ? 3.4 : 1.7) : 0
      const way: Way = { g, dx, dz, a: model ? new Actor(w.crowd.form(model), 1, .3) : null, busy: 0, back, y: g.kind === 'sky' ? HATCH - .6 : 0 }; if (way.a) way.a.yaw = yawOf(g.rot) + (g.kind === 'sky' && dz < -.7 ? Math.PI / 2 : 0); this.ways.push(way); for (const p of g.paths) this.byPath.set(p, way)
    }
  }
  /** How somebody who has just set out differs from the spot the rules have him on. */
  emerge(path: number, dist: number, lateral: number, tall: number, flyer: boolean, giant: boolean): Emergence | null {
    const way = this.byPath.get(path); if (!way) return null
    const { g, dx, dz } = way, { out } = this, [reach, back] = REACH[g.kind], long = giant ? COMES_OUT : reach; if (dist >= long) return null
    const k = clamp(dist / long), left = 1 - k; out.dx = -dx * back * left; out.dz = -dz * back * left; out.dy = 0; out.dark = 0; out.scale = 1; out.wet = g.kind === 'lake'
    if (giant) {
      if ((g.kind === 'lake' || g.kind === 'burrow') && !flyer) { out.dy = -(left ** 1.4) * tall * .96; out.dark = left * .45; return out }
      out.scale = .3 + .7 * k * k * (3 - 2 * k); if (g.kind === 'cave' || g.kind === 'tree' || g.kind === 'crypt') out.dark = left * .85; else if (g.kind === 'ship' && !flyer) out.dy = .72 * clamp(left * 1.6); else if (g.kind === 'sky' && !flyer) out.dy = HATCH * .8 * left; return out
    }
    // A rank closes up towards the middle of a narrow mouth.
    const gather = (f: number) => { out.dx += dz * lateral * f * left; out.dz -= dx * lateral * f * left }
    switch (g.kind) {
      case 'portal': out.scale = .25 + .75 * Math.sqrt(k); gather(.5); break
      case 'cave': case 'tree': case 'crypt': out.dark = left * .85; gather(.45); if (!flyer && g.kind === 'crypt') out.dy = .14 * left; break
      case 'burrow': out.dark = left * .8; if (!flyer) out.dy = -left * max(1, tall * .9); gather(.4); break
      case 'lake': if (!flyer) out.dy = -(left ** 1.3) * max(.7, tall * .95); break
      case 'ship': if (!flyer) out.dy = .72 * clamp((back * left - dist + .2) / 1.55); gather(.35); break
      case 'sky': if (!flyer) out.dy = HATCH * .92 * left; gather(.78); break
    }
    return out
  }
  arrive(path: number, big: boolean) {
    const way = this.byPath.get(path); if (!way) return
    const { g, dx, dz } = way, { fx, land, now } = this.w, x = g.x - dx * .3, z = g.z - dz * .3, n = big ? 3 : 1; way.busy = 1
    switch (g.kind) {
      case 'portal': fx.ring(x, z, .3, big ? 4 : 1.5, 0xa98ae0, .5, .8); fx.gather('shadow', x, 1.2, z, big ? 2 : 1, .3); if (big) fx.wave('shadow', x, z, 3.4); break
      case 'lake': land.splash(x, z, now, big ? 1 : .6); fx.spray(DROP, x, .15, z, g.fluid === 'lava' ? 0xffa04a : g.fluid === 'toxic' ? 0xb8b060 : 0xd8ecf6, 9 * n, big ? 5 : 3, { size: .1, end: .04, life: .8, gravity: 9, up: 1 }); break
      case 'burrow': case 'cave': fx.skirt(x, z, big ? 2.6 : .9, 5 * n); if (big) fx.quake(x, z, 2.4); break
      case 'tree': fx.spray(LEAFLET, x, 1.6, z, 0x96a060, 4 * n, 1.3, { size: .11, end: .09, life: 1.6, gravity: 1 }); break
      case 'crypt': for (let k = 0; k < 2 * n; k++) fx.soul(x + some(1.2), .4, z + some(1.2), 0x9fd0b4, .22, random() * .3); break
      default: fx.skirt(x, z, .7 * n, 4 * n)
    }
  }
  frame() {
    const { w } = this, { fx, now, dt } = w, { marks, domes, strands, motes } = fx
    for (const way of this.ways) {
      const { g, a, dx, dz } = way; way.busy = max(0, way.busy - dt * .8); const px = g.x - dx * way.back, pz = g.z - dz * way.back
      if (g.kind === 'burrow') marks.put(VOID, g.x - dx * .95, g.z - dz * .95, 1.25, [.02, .015, .02], 1, { own: 1 })
      if (g.kind === 'lake') { marks.put(RIPPLE, g.x - dx * 1.4, g.z - dz * 1.4, 2.1, [.7, .85, .9], .35, { share: now * .3 % 1 }); marks.put(RIPPLE, g.x - dx * 1.4, g.z - dz * 1.4, 1.5, [.7, .85, .9], .3, { share: (now * .3 + .5) % 1 }); if (w.often(1.5)) motes.add(DROP, g.x - dx * 1.4 + some(1.6), .1, g.z - dz * 1.4 + some(1.6), 0, .9, 0, .5, .05, .03, 4, .1, 0xd8ecf6, .9) }
      if (g.kind === 'portal') {
        // A whirl of light that opens wider when somebody comes through.
        const r = 1.05 + way.busy * .35; marks.put(SPIRAL, g.x, g.z, 2.2 + way.busy, ink(0x8a62d8).l, .75, { own: 1 }); domes.tube(SPIN, px, .15, pz, r * .8, 2.5, ink(0x9a74e8).l, .5 + way.busy * .3, .3); marks.put(POOL, g.x, g.z, 3.2, ink(0x7a52d0).l, .35 + .1 * sin(now * 3)); if (w.often(9 + way.busy * 20)) { const q = random() * 6.28; motes.add(WISP, px + cos(q) * 1.4, .2 + random() * 2.2, pz + sin(q) * 1.4, -cos(q) * 1.6, 0, -sin(q) * 1.6, .8, .16, .04, 0, 0, 0xb494f0, .9) } if (w.often(7)) fx.add(EMBER, px + some(1.6), .1, pz + some(1.6), 0, 1.4, 0, 1.2, .06, .02, 0, .2, 0xc8b0ff, 1.5)
      }
      if (!a) continue
      const hang = g.kind === 'sky' ? sin(now * .8 + g.x) * .1 : g.kind === 'ship' ? sin(now * .9 + g.x) * .05 : 0; a.tick(now, dt, 'idle', .24 + way.busy * .3); a.axisX = dx; a.axisZ = dz; a.tumble = g.kind === 'ship' || g.kind === 'sky' ? sin(now * .7 + g.z) * .025 : 0; if (g.kind === 'cave' && this.quiver > 0) a.jolt(some(1), some(1), .03)
      a.place(px, way.y + hang, pz); a.over(); a.marks(0); w.crowd.put(a.form, a.n); marks.shade(px, pz, a.form.wide * (g.kind === 'sky' ? .7 : .85), g.kind === 'sky' ? .28 : .34); breathe(w, a, { tone: g.kind === 'portal' ? 0xb090ff : 0xffb060, size: 1.2, much: 1 + way.busy })
      // Four ropes hang from the hatch of an airship.
      if (g.kind === 'sky') for (const s of [-1, -.35, .35, 1]) { const x = px + dx * .5 - dz * s * .8, z = pz + dz * .5 + dx * s * .8; strands.span(x, HATCH - .2, z, x + dx * .6 + sin(now * 1.4 + s * 3) * .12, .1, z + dz * .6, .045, [.36, .27, .16], 1, ROPE, .05, .5) }
      if (g.kind === 'cave' && w.often(.6)) motes.add(DUST, px + some(1), .9, pz + some(1), dx * .4, .15, dz * .4, 1.8, .2, .7, 0, .4, 0x9a9084, .3);
    }
  }
  quiver = 0
}
