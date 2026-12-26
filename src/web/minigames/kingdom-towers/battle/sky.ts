// What goes on around the battle by itself: the weather, chimneys and fires, lamps at night, the beam of a lighthouse, birds that circle,
// and lightning in the distance.
import type { Weather } from '../../hero-towers/types'
import { Air } from '../scene/air'
import type { Climate } from '../scene/climate'
import { ink } from '../scene/fx'
import { POOL } from '../scene/marks'
import { BUBBLE, DROP, EMBER, FIRE, GLOW, SMOKE, SPARK } from '../scene/motes'
import { BEAM } from '../scene/strands'
import { cos, max, min, random, sin, some, type World } from './world'

const TAU = Math.PI * 2
export class Sky {
  readonly air: Air; private readonly flock: { x: number; z: number; r: number; y: number; speed: number; from: number; size: number }[] = []; private thunder = 5 + random() * 6; private readonly storm: boolean; private readonly lamp = ink(0xffe2a8).l
  constructor(private readonly w: World, climate: Climate, weather: readonly Weather[]) {
    const { map } = w.engine.level; this.air = new Air(w.stage.scene, w.light, weather, map); this.storm = climate.storm || climate.rain
    if (weather.includes('birds')) for (let f = 0; f < 2; f++) { const x = map.width * (.2 + random() * .6), z = map.height * (.15 + random() * .5), r = 8 + random() * 6, from = random() * TAU, way = random() < .5 ? -1 : 1; for (let k = 0; k < 5; k++) this.flock.push({ x: x + some(3), z: z + some(3), r: r + some(1.6), y: 7 + random() * 2, speed: way * .2, from: from - way * k * .16 + some(.08), size: .5 + random() * .14 }) }
  }
  frame() {
    const { w } = this, { fx, now, dt, eye, country } = w, { motes, marks } = fx, reach = eye.distance * 1.1, seen = (x: number, z: number, r = 2) => Math.abs(x - eye.target.x) < reach * 1.5 && Math.abs(z - eye.target.z) < reach && w.near(x, 1, z, r)
    this.air.tick(eye.target.x, eye.target.z, eye.distance)
    for (const g of country.glows) if (seen(g.x, g.z, g.r)) marks.put(POOL, g.x, g.z, g.r, g.color as [number, number, number], .85)
    for (const b of country.beams) { const a = now * .45 + b.x, l = 13 * b.scale; for (const s of [0, Math.PI]) fx.strands.span(b.x, b.y, b.z, b.x + cos(a + s) * l, b.y - 2.2, b.z + sin(a + s) * l, 1.1, this.lamp, .16, BEAM, 0, .3); motes.add(GLOW, b.x, b.y, b.z, 0, 0, 0, .06, 1.3, 1.3, 0, 0, 0xffe2a8, .8) }
    // The lanterns themselves, a little unsteady as flames are.
    for (const h of country.halos) if (seen(h.x, h.z)) motes.add(GLOW, h.x, h.y, h.z, 0, 0, 0, .06, h.r, h.r, 0, 0, h.pale ? 0xa896ec : 0xffb860, .62 + sin(now * 9 + h.x * 7) * .06 + sin(now * 23 + h.z) * .04)
    const much = min(1, dt * motes.rich)
    for (const e of country.emitters) {
      if (!seen(e.x, e.z)) continue; e.acc += much * e.rate * .8; if (e.acc > 3) e.acc = 3
      while (e.acc >= 1) {
        e.acc--; const s = e.scale, { x, y, z } = e
        switch (e.kind) {
          case 'smoke': motes.add(SMOKE, x + some(.1), y, z + some(.1), .22 + some(.14), .68, some(.2), 3 + random(), .2 * s, .95 * s, -.03, .15, 0xcfcac2, .42); break
          case 'darksmoke': motes.add(SMOKE, x + some(.2), y, z + some(.2), .28 + some(.2), 1, some(.2), 3.2 + random(), .35 * s, 1.5 * s, -.03, .15, 0x4a4340, .6); break
          case 'flame': motes.add(FIRE, x + some(.18) * s, y, z + some(.18) * s, some(.2), 1.1, some(.2), .55 + random() * .2, .3 * s, .1 * s, 0, .4, 0xff9a3a, 1.05); if (random() < .12) motes.add(EMBER, x, y + .2, z, some(.6), 1.4, some(.6), 1.1, .035, .02, -.2, .4, 0xffb050, 1.8); break
          case 'bubbles': motes.add(BUBBLE, x + some(.5) * s, y, z + some(.4) * s, 0, .42, 0, .85, .06 * s, .14 * s, 0, .2, 0xb4c47c, .85); break
          case 'steam': motes.add(SMOKE, x + some(2), .15, z + some(1.6), .12, .5, some(.1), 3, .4, 1.5, -.02, .1, 0xeeebe0, .26); break
          case 'embers': motes.add(EMBER, x + some(2.4), .1, z + some(2), some(.4), .9 + random(), some(.4), 1.9, .05, .02, -.1, .3, 0xff9a40, 1.9); break
          case 'spray': motes.add(DROP, x + some(.6) * s, y, z + some(.6) * s, some(.8), .9 + random() * .8, some(.8), .8, .05 * s, .04 * s, 4, .3, 0xd8ecf6, .9); if (random() < .3) motes.add(SMOKE, x, y + .1, z, some(.3), .4, some(.3), 1.2, .3 * s, .9 * s, 0, .4, 0xe8f2f6, .3); break
          default: if (random() < .4) for (let k = 0; k < 4; k++) motes.add(SPARK, x, y, z, some(3), 1 + random() * 2, some(3), .35, .04, .02, 6, .3, 0xa8c8ff, 1.8, 4)
        }
      }
    }
    // Birds circle high above, beat their wings a few times and glide on.
    const bird = this.flock.length ? w.roster.foe('crow') : null
    for (const b of this.flock) { const a = now * b.speed + b.from, x = b.x + cos(a) * b.r, z = b.z + sin(a) * b.r * .75, y = b.y + sin(now * .7 + b.from) * .4; if (!w.near(x, y, z, 1)) continue; const heading = Math.atan2(cos(a) * .75 * Math.sign(b.speed), -sin(a) * Math.sign(b.speed)); w.piece(bird, x, y, z, { yaw: heading, roll: -.3 * Math.sign(b.speed), size: b.size, clip: 'walk', when: now * (.8 + .4 * max(0, sin(now * .5 + b.from * 3))) + b.from * 3, seed: b.from % 1 }); marks.shade(x - w.light.sun.x / max(.3, w.light.sun.y) * y, z - w.light.sun.z / max(.3, w.light.sun.y) * y, .3, .16) }
    // A storm in the hills: far away, but it lights up the country.
    if (this.storm && !fx.reduced && (this.thunder -= dt) <= 0) {
      this.thunder = 7 + random() * 10; const { map } = w.engine.level, x = random() * map.width, z = -9 - random() * 8, pts = [{ x: x + some(4), y: 24, z: z - 3 }, { x: x + some(3), y: 15, z: z - 1 }, { x: x + some(2), y: 7, z }, { x, y: 0, z }]
      fx.bolt(pts, 0xcfdcff, .34, .3, { forks: 3, jag: 1.6 }); fx.after(.11, () => fx.bolt(pts, 0xf0f4ff, .2, .2, { forks: 1 })); for (const at of [0, .13]) fx.after(at, () => fx.flash(x, 14, z + 8, 46, 0xc8d8ff, .22, .8))
    }
  }
  dispose() { this.air.dispose() }
}
