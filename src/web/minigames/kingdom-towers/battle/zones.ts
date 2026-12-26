// Stretches of ground on which something goes on for a while, and the mines that lie in it.
import type { Zone } from '../../hero-towers/engine'
import { ARMS } from '../art/arms'
import { HALO, HUSH, TWISTER } from '../scene/domes'
import { ink, SCHOOLS } from '../scene/fx'
import { CIRCLE, FLAMES, FROST, POOL, RIPPLE, ROOTS, SPIRAL, SUNBURST, VENOM, VOID } from '../scene/marks'
import { BUBBLE, EMBER, FIRE, FLAKE, GLOW, LEAFLET, PLUS, RISE, SMOKE, WISP } from '../scene/motes'
import { clamp, cos, min, random, sin, some, springy, type World } from './world'

const TAU = Math.PI * 2
export class Zones {
  private readonly laid = new Map<number, number>(); private turn = 0
  constructor(private readonly w: World) {}
  /** Drawn from what the rules know, so that a battle that is resumed shows all of it. */
  frame() { this.turn++; for (const z of this.w.engine.zones) this.ground(z); this.mines() }
  private ground(z: Zone) {
    const { w } = this, { fx, now, dt } = w, { marks, domes, motes } = fx, k = min(1, z.t * 4) * clamp((1 - z.t / z.dur) * 5), { x, z: y, r } = z, seed = (z.id * .618) % 1
    if (k <= 0 || !w.near(x, 0, y, r)) return
    /** So many a second for every square metre, at a random spot within. */
    const strew = (much: number, put: (px: number, pz: number) => void) => { for (let n = much * r * r * dt * motes.rich * k; n > 0; n--) if (n >= 1 || random() < n) { const a = random() * TAU, d = Math.sqrt(random()) * r * .92; put(x + cos(a) * d, y + sin(a) * d) } }
    const inward = (tone: number) => { if (z.pull) strew(9, () => { const a = random() * TAU, d = r * (.6 + random() * .5); motes.add(WISP, x + cos(a) * d, .25, y + sin(a) * d, -cos(a) * 2.6 - sin(a) * 1.4, .1, -sin(a) * 2.6 + cos(a) * 1.4, .7, .2, .05, 0, 0, tone, .9) }) }
    switch (z.fx) {
      case 'poison':
        marks.put(VENOM, x, y, r * (.7 + .3 * k), [.36, .35, .1], .92 * k, { turn: seed * TAU }); marks.put(RIPPLE, x + sin(seed * 9) * r * .4, y + cos(seed * 9) * r * .4, r * .4, [.7, .68, .3], .4 * k, { share: (now * .6 + seed) % 1 })
        strew(3.2, (px, pz) => motes.add(BUBBLE, px, .06, pz, 0, .55, 0, .9, .05, .14, -.5, .4, 0xb4ac5c, .95)); strew(1.5, (px, pz) => motes.add(SMOKE, px, .15, pz, some(.2), .4, some(.2), 1.5, .24, .8, -.05, .5, 0x8f8a3c, .34)); break
      case 'frostnova':
        marks.put(FROST, x, y, r, [.72, .87, .97], .9 * k, { turn: seed * TAU }); strew(2, (px, pz) => motes.add(FLAKE, px, .9 + random() * .8, pz, some(.6), -.25, some(.6), 1.4, .1, .06, 0, .4, 0xf0f8ff, .95)); strew(.8, (px, pz) => motes.add(SMOKE, px, .12, pz, some(.6), .12, some(.6), 1.8, .3, 1, 0, .6, 0xd4e8f4, .3)); break
      case 'darkblast': case 'eclipse':
        marks.put(VOID, x, y, r * .97, [.05, .02, .09], .9 * k, { own: 1 }); marks.put(SPIRAL, x, y, r, ink(0x7a4ec4).l, .75 * k, { own: -1 }); domes.ball(HUSH, x, 0, y, r * .98, ink(0x6a42b0).l, .34 * k, { high: .5, own: 1 }); inward(0x9a78dc); strew(1.1, (px, pz) => motes.add(SMOKE, px, .1, pz, 0, .9, 0, 1.2, .16, .5, -.1, .4, 0x2c1e40, .6)); break
      case 'roots':
        marks.put(ROOTS, x, y, r, [.25, .19, .08], .95 * k, { turn: seed * TAU }); marks.put(CIRCLE, x, y, r, ink(0xa8ac64).l, .5 * k, { own: 6, own2: .3 }); this.briar(x, y, r, k, seed); strew(1.1, (px, pz) => motes.add(LEAFLET, px, .5 + random() * .7, pz, some(.5), .4, some(.5), 1.5, .11, .08, .7, .7, 0x98a060)); break
      case 'sanctuary':
        marks.put(SUNBURST, x, y, r, ink(0xffe08a).l, .5 * k, { turn: now * .1 }); marks.put(CIRCLE, x, y, r, ink(0xffe08a).l, .85 * k, { own: 8, own2: .35 }); domes.tube(HALO, x, .05, y, r * .98, 1.5, ink(0xffe49a).l, .42 * k); strew(1.4, (px, pz) => motes.add(PLUS, px, .2, pz, 0, .8, 0, 1.2, .1, .14, -.1, .2, 0xf2e2a0, 1.1)); strew(2.2, (px, pz) => motes.add(EMBER, px, .1, pz, 0, 1.2, 0, 1.3, .055, .015, -.1, .2, 0xffe6a0, 1.5)); break
      case 'firestorm': domes.tube(TWISTER, x, 0, y, r * .8, 3.4, ink(0xff8a34).l, .5 * k, .9)
      // falls through: a storm of fire burns like any other fire, only harder.
      default: {
        const wild = z.fx === 'firestorm' ? 1.7 : 1; marks.put(FLAMES, x, y, r, [1, .4, .09], .95 * k, { turn: seed * TAU }); marks.put(POOL, x, y, r * 1.7, [1, .42, .12], (.22 + .05 * sin(now * 9 + seed * 9)) * k)
        strew(5.4 * wild, (px, pz) => motes.add(FIRE, px, .05, pz, some(.25), .9 + random() * 1.1 * wild, some(.25), .45 + random() * .3, .14, .44, -.7, .6, 0xff8a34, 1.2)); strew(1.7 * wild, (px, pz) => motes.add(EMBER, px, .3, pz, some(.8), 1.6 + random(), some(.8), 1, .055, .015, -.3, .6, 0xffb050, 1.8)); strew(.5 * wild, (px, pz) => motes.add(SMOKE, px, .7, pz, some(.2), 1, some(.2), 1.7, .3, 1.1, -.1, .4, 0x5a504a, .36))
      }
    }
    if (z.pull && z.fx !== 'eclipse' && z.fx !== 'darkblast') { marks.put(SPIRAL, x, y, r, ink(SCHOOLS.wind[1]).l, .4 * k, { own: 1 }); inward(0xd8dcc8) }
    if (z.heal && z.fx !== 'sanctuary') strew(1, (px, pz) => motes.add(PLUS, px, .2, pz, 0, .8, 0, 1.1, .1, .14, -.1, .2, 0xb8d890, 1))
    if (z.slow && z.fx !== 'frostnova' && z.fx !== 'roots') strew(.35, (px, pz) => motes.add(RISE + 1, px, .7, pz, 0, -.6, 0, .8, .1, .12, 0, .3, 0xc8d4e4, .7))
  }
  /** A thicket that stands as long as the ground holds them. */
  private briar(x: number, z: number, r: number, k: number, seed: number) {
    const { strands } = this.w.fx, { now } = this.w, many = min(18, Math.round(6 + r * 3.5)); for (let i = 0; i < many; i++) { const a = i * 2.4 + seed * 6, d = r * (.3 + .66 * ((i * .618 + seed) % 1)), px = x + cos(a) * d, pz = z + sin(a) * d, t = a + 1.4 + sin(now * .8 + i) * .12, long = (.5 + .5 * ((i * .37) % 1)) * k; strands.span(px, -.03, pz, px + cos(t) * long * .7, .1, pz + sin(t) * long * .7, .1, [.24, .19, .09], 1, 9, -.42 * long, i * .13) }
  }
  private mines() {
    const { w } = this, { engine, fx, now, dt } = w, live = new Set<number>(), blink = (id: number, x: number, z: number, rate: number, tone: number) => { const p = (id * .37) % 1; if (Math.floor(now * rate + p) !== Math.floor((now - dt) * rate + p)) { fx.motes.add(GLOW, x, .3, z, 0, 0, 0, .3, .34, .1, 0, 0, tone, 1.9); fx.marks.keep(now, .32, POOL, x, z, .7, ink(tone).l, .4) } }
    for (const m of engine.mines) { live.add(m.id); const from = this.laid.get(m.id) ?? now; if (from === now) { this.laid.set(m.id, now); fx.skirt(m.x, m.z, .5, 4) } w.piece(ARMS.mine, m.x, 0, m.z, { yaw: m.id * 1.7, size: 1.5 * springy((now - from) / .3), seed: (m.id * .37) % 1 }); fx.marks.shade(m.x, m.z, .4, .3); blink(m.id, m.x, m.z, 1.1, 0xff6a3a) }
    for (const m of engine.heroArts?.mines ?? []) {
      const key = -1 - m.id; live.add(key); if (!this.laid.has(key)) { this.laid.set(key, now); fx.after(Math.max(0, m.arm - .3), () => fx.skirt(m.x, m.z, .6, 4)) } const down = clamp(1 - (m.arm - .15) / .2), last = m.life < 3 && sin(now * 14) > 0 ? .5 : 0
      if (down > 0) w.piece(ARMS.mine, m.x, (1 - down) * 1.1, m.z, { yaw: m.id, roll: (1 - down) * 2, size: 1.75, seed: .3, flash: last }); fx.marks.shade(m.x, m.z, .45, .3 * down); if (m.arm > 0) fx.motes.add(GLOW, m.x, .3, m.z, 0, 0, 0, .05, .3, .3, 0, 0, 0xffb050, 1.2); else blink(m.id, m.x, m.z, m.life < 3 ? 5 : 1.1, 0xff6a3a)
    }
    if (this.turn % 60 === 0) for (const id of this.laid.keys()) if (!live.has(id)) this.laid.delete(id)
  }
}
