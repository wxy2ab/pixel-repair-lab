// What buildings do by themselves: torches burn, chimneys smoke, crystals glimmer, cauldrons bubble. A model only has to mark the spots:
// `flame`, `smoke`, `glow`, `spark`, `steam`, `leaf`, `ghost`, each as often as it likes (`flame2`, `flame3` ...).
import type { Actor } from '../scene/actor'
import type { Form } from '../scene/cast'
import { ink, type Paint } from '../scene/fx'
import { POOL } from '../scene/marks'
import { CRACKLE, DUST, EMBER, FIRE, GLOW, LEAFLET, SMOKE, STAR, WISP } from '../scene/motes'
import { random, some, type World } from './world'

type Kind = 'flame' | 'smoke' | 'glow' | 'spark' | 'steam' | 'leaf' | 'ghost'
const KINDS: readonly Kind[] = ['flame', 'smoke', 'glow', 'spark', 'steam', 'leaf', 'ghost'], spots = new WeakMap<Form, readonly { kind: Kind; name: string }[]>()
const at = [0, 0, 0]
const of = (form: Form) => { let list = spots.get(form); if (!list) spots.set(form, list = Object.keys(form.points).flatMap(name => { const kind = KINDS.find(k => name === k || name.startsWith(k) && /^\d+$/.test(name.slice(k.length))); return kind ? [{ kind, name }] : [] })); return list }
/** `tone` colours what glows, `size` is how large the building's fires are, `much` how lively it is just now. */
export function breathe(w: World, a: Actor, { tone = 0xffb060, size = 1, much = 1 }: { tone?: Paint; size?: number; much?: number } = {}) {
  const { fx } = w, { motes } = fx, dark = w.light.weather.w
  for (const { kind, name } of of(a.form)) {
    if (much <= 0) continue; const rate = much * size; a.point(w.crowd, name, at); const [x, y, z] = at
    switch (kind) {
      case 'flame': if (w.often(15 * rate)) motes.add(FIRE, x + some(.1 * size), y, z + some(.1 * size), some(.15), .8 + random() * .6, some(.15), .3 + random() * .25, .08 * size, .25 * size, -.6, .6, 0xff9038, 1.25); if (w.often(1.6 * rate)) motes.add(EMBER, x, y + .1, z, some(.5), 1.4, some(.5), .9, .04, .015, -.3, .6, 0xffb254, 1.6)
        fx.marks.put(POOL, x, z, 1.1 * size + y * .35, ink(0xff9a48).l, (.12 + dark * .34) * (.9 + .1 * Math.sin(w.now * 11 + x))); break
      case 'smoke': if (w.often(2.2 * rate)) motes.add(SMOKE, x + some(.06), y, z + some(.06), .16 + some(.1), .55 + random() * .25, .05 + some(.1), 2 + random(), .1 * size, .5 * size, -.05, .4, 0x9a9288, .34); break
      case 'steam': if (w.often(2 * rate)) motes.add(DUST, x, y, z, some(.2), .7, some(.2), 1.2, .1 * size, .4 * size, -.1, .6, 0xe6ecee, .4); break
      case 'glow': motes.add(GLOW, x, y, z, 0, 0, 0, .04, (.26 + .03 * Math.sin(w.now * 3.1 + x * 3)) * size, .26 * size, 0, 0, ink(tone).p, .5 * Math.min(1.4, much)); if (w.often(1.4 * rate)) motes.add(EMBER, x + some(.2), y + some(.2), z + some(.2), 0, .35, 0, 1.1, .05, .015, 0, .3, ink(tone).p, 1.3); break
      case 'spark': if (w.often(1.5 * rate)) motes.add(random() < .5 ? CRACKLE : STAR, x + some(.16), y + some(.16), z + some(.16), 0, 0, 0, .15, .2 * size, .28 * size, 0, 0, ink(tone).p, 1.2); break
      case 'leaf': if (w.often(.7 * rate)) motes.add(LEAFLET, x + some(.8), y, z + some(.8), .2 + some(.3), -.3, some(.3), 2.6, .09, .08, .12, .5, random() < .3 ? 0xb8a458 : 0x84a05a, 1); break
      case 'ghost': if (w.often(.9 * rate)) motes.add(WISP, x + some(.5), y, z + some(.5), some(.2), .4, some(.2), 1.5, .16, .05, -.1, .4, 0x8fd0b8, .75); break
    }
  }
}
