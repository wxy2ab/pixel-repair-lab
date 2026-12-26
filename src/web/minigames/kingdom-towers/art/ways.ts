// What the roads run over: bridges of stone or wood that are as wide and as long as the place needs, and walkways of planks.
import type { Biome } from '../../hero-towers/types'
import { type Model, thing } from '../scene/cast'
import { iron, metal, pole, shade, type Smith, stones, wood } from './smith'

const STONES: Readonly<Record<Biome, number>> = { meadow: 0xb2a892, desert: 0xd0ac7c, snow: 0xaab6c4, swamp: 0x8c907a, volcano: 0x6c5f5a, shadow: 0x716c8c, crystal: 0xa096c8, storm: 0x989a9c }
const made = new Map<string, Model>()
const once = (key: string, build: (f: Smith) => void) => { let m = made.get(key); if (!m) made.set(key, m = thing(key, build)); return m }
/** `inner` is the half width between the parapets, `long` how far it reaches along the road. The deck lies level with the road. */
export function bridge(inner: number, long: number, biome: Biome) {
  const w = Math.round(inner * 20) / 20, l = Math.round(long * 5) / 5
  return once(`bridge ${w} ${l} ${biome}`, f => {
    const c = STONES[biome], stone = stones(c, .36), light = stones(shade(c, 1.14), .5), half = l / 2, bays = Math.max(1, Math.round(l / 2.6))
    // Piers in the water, and the body of the bridge between them.
    f.block(stone, [0, -.12, 0], [l + .1, .26, w * 2 + .34], { edge: .04 })
    for (let k = 0; k <= bays; k++) { const x = -half + l * k / bays; f.block(stone, [x, -.42, 0], [.52, .7, w * 2 + .62], { edge: .06, taper: [.8, .97] }) }
    // The deck: planks across on wooden bridges of the wild, flags elsewhere.
    const boards = biome === 'swamp' || biome === 'snow', n = Math.round(l / (boards ? .24 : .42))
    if (f.far < 2) for (let k = 0; k < n; k++) { const x = -half + l * (k + .5) / n, t = ((k * 7) % 5) / 5; if (boards) f.block(wood(shade(0x8a6a46, .85 + t * .3)), [x, .025, 0], [l / n * .92, .05, w * 2 + .1], { edge: .012 }); else for (let q = 0; q < 4; q++) { const z = (q - 1.5) * w * .5; f.block(stones(shade(c, .9 + ((k * 3 + q * 5) % 7) / 26), .9), [x, .018, z], [l / n * .95, .05, w * .485], { edge: .016 }) } }
    for (const s of [-1, 1]) {
      const z = s * (w + .14)
      f.block(light, [0, .24, z], [l - .3, .42, .2], { edge: .03 }); f.block(light, [0, .47, z], [l - .24, .07, .29], { edge: .03 })
      for (let k = 0; k <= bays; k++) { const x = -half + .14 + (l - .28) * k / bays; f.block(light, [x, .32, z], [.32, .68, .34], { edge: .04 }); f.block(stones(shade(c, 1.22), .6), [x, .7, z], [.4, .09, .42], { edge: .03 }); if (k === 0 || k === bays) f.ball(stones(shade(c, 1.1), .9), [x, .85, z], [.13, .13, .13], { round: 9 }) }
      // Openings that let the water be seen through the wall.
      f.fine(() => { for (let k = 0; k < bays * 3; k++) { const x = -half + .5 + (l - 1) * (k + .5) / (bays * 3); f.block(stones(shade(c, .42), .8), [x, .25, z + s * .1], [.12, .2, .03], { edge: .01 }) } })
    }
  })
}
/** Two metres of planks on beams, along a marsh or a mountainside. `half` is half the width of the deck. */
export function walkway(half: number) {
  const w = Math.round(half * 20) / 20
  return once(`walkway ${w}`, f => {
    for (const s of [-1, 1]) { f.block(pole(0x5e442c), [0, -.08, s * w * .72], [2.06, .13, .13], { edge: .02 }); for (const x of [-.82, .82]) { f.rod(wood(0x664a30), [x, -1.6, s * (w + .02)], .07, .06, 2.35, { round: 7 }); f.fine(() => f.hoop(iron(0x6a5a4a), [x, .62, s * (w + .02)], .068, .012, { round: 7 })) } f.bent(pole(0xb49a6a), [[-1.02, .6, s * (w + .02)], [-.82, .68, s * (w + .02)], [0, .54, s * (w + .02)], [.82, .68, s * (w + .02)], [1.02, .6, s * (w + .02)]], .022, { round: 5 }) }
    const n = 9; for (let k = 0; k < n; k++) f.block(wood(shade(0x8c6c48, .84 + ((k * 5) % 7) / 20)), [-1 + 2 * (k + .5) / n, .01, ((k * 3) % 5 - 2) * .012], [.205, .055, w * 2 + .08], { edge: .012, turn: [((k * 7) % 5 - 2) * .008, 0, 0] })
    f.fine(() => { for (let k = 0; k < n; k++) for (const s of [-1, 1]) f.ball(metal(0x4a4440), [-1 + 2 * (k + .5) / n, .042, s * w * .72], [.014, .008, .014], { round: 5 }) })
  })
}
