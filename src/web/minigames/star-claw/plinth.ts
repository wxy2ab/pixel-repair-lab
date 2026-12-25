// What a building stands on: a platform that carries power to it. Every level adds to it, so the rank of a building shows from
// far away: a bare slab, a ring of lamps, a second tier with posts, and at last a ring that turns. It is made here instead of
// in Sculta because it has to fit footprints of any size.
import type { Library, Part, Piece, Shapes } from './kit'
import type { RaceId } from './types'

type Vec = readonly [number, number, number]
interface Stuff { color: number; metal?: boolean; rough?: number; glow?: number }
/** How far a platform of the top level reaches beyond the footprint: two neighbours just touch. The drawings below are for a footprint of 2.2 metres. */
export const RIM = .9
/** How much larger a building is at each level; cores have six of them and grow by themselves. */
export const LEVEL_SIZE = [1, 1.04, 1.08, 1.12] as const
const plinthOf = (race: RaceId | 'neutral') => 'plinth-' + race
/** A building the way it looks at a level, on its platform if it has a footprint of its own. */
export function founded(model: string, level: number, race: RaceId | 'neutral', r: number): Part[] {
  const core = model.startsWith('core-'), own: Part = { m: model, s: core ? 1 : LEVEL_SIZE[level - 1], level }
  return r ? [own, { m: plinthOf(race), s: (r + (core ? 1.2 : RIM)) / 3.1, level: core ? Math.ceil(level / 1.5) : level }] : [own]
}

const TEAM: Stuff = { color: 0xff00ff, metal: true, rough: .45 }, LAMP: Stuff = { color: 0xff00ff, glow: 1 }, SPECK: Stuff = { color: 0x00ff00 }
const steel = (color: number, rough = .42): Stuff => ({ color, metal: true, rough }), stone = (color: number, rough = .75): Stuff => ({ color, rough }), light = (color: number, glow = 1): Stuff => ({ color, glow })
const TURN = Math.PI * 2
const at = (r: number, turn: number, y: number): Vec => [Math.sin(turn * TURN) * r, y, Math.cos(turn * TURN) * r]
/** The same irregular numbers every time, so nothing that has grown looks turned on a lathe. */
const rough = (k: number) => { const v = Math.sin(k * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v) }

/** Collects the pieces of one platform. Joints are named as in the Sculta models: `a3` is there from level 3 on, `a4_spin` turns. */
class Mould {
  readonly joints: Record<string, Piece[]> = {}
  private readonly known = new Map<string, Piece>()
  /** `own` keeps a piece apart from others of its stuff, for whatever moves about its own middle. */
  private piece(joint: string, stuff: Stuff, own: boolean): Piece {
    const key = joint + JSON.stringify(stuff), known = own ? undefined : this.known.get(key)
    if (known) return known
    const piece: Piece = { ...stuff, xyz: [], faces: [] }
    if (!own) this.known.set(key, piece);
    (this.joints[joint] ??= []).push(piece)
    return piece
  }
  /** A convex body between two outlines with as many corners each. Nobody sees its underside, nor the sides left out by `bare`. */
  solid(joint: string, stuff: Stuff, low: readonly Vec[], high: readonly Vec[], { own = false, bare = [] as readonly number[] } = {}) {
    const piece = this.piece(joint, stuff, own), first = piece.xyz.length / 3, n = low.length, all = [...low, ...high], mid = [0, 1, 2].map(k => all.reduce((sum, p) => sum + p[k], 0) / all.length)
    for (const p of all) piece.xyz.push(...p)
    const face = (a: number, b: number, c: number) => {
      const [p, q, r] = [all[a], all[b], all[c]], u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], v = [r[0] - p[0], r[1] - p[1], r[2] - p[2]]
      const out = (u[1] * v[2] - u[2] * v[1]) * (p[0] - mid[0]) + (u[2] * v[0] - u[0] * v[2]) * (p[1] - mid[1]) + (u[0] * v[1] - u[1] * v[0]) * (p[2] - mid[2])
      if (Math.abs(out) < 1e-9) return
      piece.faces.push(first + a, first + (out > 0 ? b : c), first + (out > 0 ? c : b))
    }
    for (let k = 0; k < n; k++) if (!bare.includes(k)) { const next = (k + 1) % n; face(k, next, n + next); face(k, n + next, n + k) }
    for (let k = 1; k + 1 < n; k++) face(n, n + k, n + k + 1)
  }
  /** A post or a slab with `n` sides that may narrow towards its top and lean over. */
  post(joint: string, stuff: Stuff, n: number, [x, y, z]: Vec, r: number, top: number, high: number, { turn = 0, lean = [0, 0] as readonly [number, number], own = false, jag = 0 } = {}) {
    const ring = (size: number, up: number, dx: number, dz: number) => Array.from({ length: n }, (_, k): Vec => { const p = at(size * (1 + jag * (rough(k + n) - .5)), turn + k / n, 0); return [x + p[0] + dx, y + up, z + p[2] + dz] })
    this.solid(joint, stuff, ring(r, 0, 0, 0), ring(top, high, ...lean), { own })
  }
  /** A ring of `n` straight pieces; with a gap between them they become plates. */
  band(joint: string, stuff: Stuff, n: number, inner: number, outer: number, y: number, high: number, { gap = 0, turn = 0, bevel = .02, every = 1 } = {}) {
    for (let k = 0; k < n; k += every) {
      const a = turn + (k + gap / 2) / n, b = turn + (k + 1 - gap / 2) / n
      this.solid(joint, stuff, [at(inner, a, y), at(outer, a, y), at(outer, b, y), at(inner, b, y)], [at(inner + bevel, a, y + high), at(outer - bevel, a, y + high), at(outer - bevel, b, y + high), at(inner + bevel, b, y + high)], { bare: gap ? [] : [0, 2] })
    }
  }
  /** A crystal, a bead or a spore: pointed at both ends. */
  gem(joint: string, stuff: Stuff, [x, y, z]: Vec, r: number, up: number, down: number, { n = 4, own = false, lean = [0, 0] as readonly [number, number] } = {}) {
    const waist = Array.from({ length: n }, (_, k): Vec => { const p = at(r, k / n, 0); return [x + p[0], y, z + p[2]] }), tip = Array.from({ length: n }, (): Vec => [x + lean[0], y + up, z + lean[1]])
    this.solid(joint, stuff, waist, tip, { own }); if (down) this.solid(joint, stuff, waist, Array.from({ length: n }, (): Vec => [x, y - down, z]), { own })
  }
  /** Whatever turns with this joint turns about the middle of the building. */
  axis(joint: string) { this.post(joint, SPECK, 4, [0, 0, 0], .01, .01, .01, { own: true }) }
  /** Something at regular distances around the building. */
  round(n: number, r: number, put: (p: Vec, turn: number, k: number) => void, turn = 0) { for (let k = 0; k < n; k++) put(at(r, turn + k / n, 0), turn + k / n, k) }
}

const PLINTHS: Record<RaceId | 'neutral', (m: Mould) => void> = {
  // Bolted steel: cables, warning yellow, four pylons that hold up a ring of light.
  human(m) {
    const dark = steel(0x2b3345), plate = steel(0x708099), pale = steel(0xb8c4db), warn = stone(0xfab329, .55), E = 1 / 16
    m.post('body', dark, 8, [0, 0, 0], 2.46, 2.4, .1, { turn: E }); m.band('body', plate, 8, 2.12, 2.34, .1, .05, { gap: .12, turn: E })
    m.band('u1', TEAM, 8, 2.42, 2.52, 0, .09, { turn: E })
    m.band('a2', pale, 8, 2.42, 2.66, 0, .15, { gap: .06, turn: E }); m.round(8, 2.54, (p, turn) => m.post('a2_blink', LAMP, 6, [p[0], .15, p[2]], .1, .07, .1, { turn, own: true }), E)
    m.round(4, 2.2, (p, turn) => { const o = at(2.72, turn, 0), s = at(.09, turn + .25, 0); m.solid('a2', warn, [[p[0] - s[0], .1, p[2] - s[2]], [o[0] - s[0], 0, o[2] - s[2]], [o[0] + s[0], 0, o[2] + s[2]], [p[0] + s[0], .1, p[2] + s[2]]], [[p[0] - s[0], .2, p[2] - s[2]], [o[0] - s[0], .17, o[2] - s[2]], [o[0] + s[0], .17, o[2] + s[2]], [p[0] + s[0], .2, p[2] + s[2]]]) }, .125)
    m.band('a3', dark, 8, 2.66, 2.92, 0, .1, { turn: E }); m.band('a3', TEAM, 8, 2.72, 2.86, .1, .04, { gap: .3, turn: E })
    m.round(4, 2.72, (p, turn) => { const o = at(1, turn, 0); m.post('a3', plate, 4, [p[0], .08, p[2]], .2, .13, .72, { turn: turn + .125, lean: [o[0] * .06, o[2] * .06] }); m.post('a3', LAMP, 4, [p[0] + o[0] * .06, .8, p[2] + o[2] * .06], .13, .05, .16, { turn: turn + .125 }) }, 0)
    m.band('a4', LAMP, 32, 2.74, 2.81, 1.02, .05, { bevel: 0 }); m.round(4, 2.775, (p, turn) => m.post('a4', pale, 4, [p[0], .9, p[2]], .13, .13, .2, { turn: turn + .125 }), 0)
    m.axis('a4_spin'); m.band('a4_spin', pale, 24, 2.97, 3.1, .02, .1, { gap: .16 }); m.band('a4_spin', light(0x9eedff), 24, 2.96, 3.11, .06, .1, { gap: .3, every: 6 })
  },
  // Grown rather than built: roots, glowing sacs, fangs, a wreath of drifting spores.
  swarm(m) {
    const hide = steel(0x5e4c66, .5), flesh = stone(0xae917f, .6), bone = stone(0xebe0c6, .5), acid = light(0xb9bb90), violet = light(0x8b7bbc), gold = steel(0xdfb868, .35)
    m.post('body', hide, 13, [0, 0, 0], 2.6, 2.3, .13, { jag: .12 })
    m.round(9, 2.3, (p, turn, k) => { const far = 2.62 + rough(k) * .22, o = at(far, turn + .012 * (rough(k + 5) - .5), 0), s = at(.17, turn + .25, 0); m.solid('body', TEAM, [[p[0] - s[0], 0, p[2] - s[2]], [o[0], 0, o[2]], [p[0] + s[0], 0, p[2] + s[2]]], [[p[0] - s[0] * .5, .24, p[2] - s[2] * .5], [o[0], .03, o[2]], [p[0] + s[0] * .5, .24, p[2] + s[2] * .5]]) })
    m.round(9, 2.5, (p, _, k) => m.gem('a2_pulse', acid, [p[0], .12, p[2]], .15 + rough(k + 3) * .05, .18, .1, { n: 5, own: true }), 1 / 18)
    m.band('a2', flesh, 18, 2.32, 2.46, .08, .08, { bevel: .05 })
    m.round(9, 2.78, (p, turn, k) => { const o = at(1, turn, 0), high = .72 + rough(k + 7) * .3; m.gem('a3', bone, [p[0], .02, p[2]], .15, high, 0, { n: 4, lean: [-o[0] * .34, -o[2] * .34] }) }, .02)
    m.band('a3', TEAM, 18, 2.62, 2.9, 0, .1, { bevel: .08, gap: .1 })
    m.round(9, 2.94, (p, turn, k) => { const o = at(1, turn, 0); m.gem('a4', gold, [p[0], .02, p[2]], .13, .5 + rough(k) * .2, 0, { n: 4, lean: [o[0] * .16, o[2] * .16] }) }, .075)
    m.band('a4', acid, 27, 2.93, 3.05, 0, .1, { gap: .12, bevel: .04 })
    m.axis('a4_spin'); m.round(9, 2.8, (p, _, k) => m.gem('a4_spin', k % 2 ? violet : LAMP, [p[0], 1.1 + rough(k + 9) * .6, p[2]], .15, .2, .2, { n: 5 }))
  },
  // A sundial of marble and gold: rays, small obelisks, a halo that floats around them.
  radiant(m) {
    const marble = stone(0xede3cc, .35), gold = steel(0xf5b545, .3), honey = light(0xffc247), sun = light(0xfff2bd)
    m.post('body', marble, 24, [0, 0, 0], 2.44, 2.38, .1); m.band('body', gold, 24, 2.16, 2.26, .1, .03, { bevel: 0 }); m.band('u1', TEAM, 24, 2.4, 2.5, 0, .08)
    m.band('a2', TEAM, 24, 2.4, 2.52, 0, .13); m.round(12, 2.5, (p, turn, k) => { const o = at(k % 2 ? 2.68 : 2.84, turn, 0), s = at(.13, turn + .25, 0); m.solid('a2', gold, [[p[0] - s[0], 0, p[2] - s[2]], [o[0], 0, o[2]], [p[0] + s[0], 0, p[2] + s[2]]], [[p[0] - s[0], .14, p[2] - s[2]], [o[0], .05, o[2]], [p[0] + s[0], .14, p[2] + s[2]]]) })
    m.round(12, 2.33, p => m.gem('a2', honey, [p[0], .14, p[2]], .08, .09, .04), 1 / 24)
    m.band('a3', gold, 24, 2.86, 2.95, 0, .09)
    m.round(6, 2.68, (p, turn) => { m.post('a3', marble, 4, [p[0], 0, p[2]], .15, .1, .74, { turn: turn + .125 }); m.post('a3', gold, 4, [p[0], .74, p[2]], .13, .13, .05, { turn: turn + .125 }); m.gem('a3', honey, [p[0], .88, p[2]], .09, .24, .09) }, 1 / 12)
    m.axis('a4_spin'); m.band('a4_spin', sun, 36, 2.62, 2.7, 1.42, .04, { bevel: 0 }); m.round(8, 2.66, (p, _, k) => m.gem('a4_spin', k % 2 ? LAMP : sun, [p[0], 1.44, p[2]], .13, .2, .2))
    m.round(12, 2.94, (p, turn) => { const o = at(3.1, turn, 0), s = at(.1, turn + .25, 0); m.solid('a4', LAMP, [[p[0] - s[0], 0, p[2] - s[2]], [o[0], 0, o[2]], [p[0] + s[0], 0, p[2] + s[2]]], [[p[0] - s[0], .1, p[2] - s[2]], [o[0], .04, o[2]], [p[0] + s[0], .1, p[2] + s[2]]]) }, 1 / 24)
  },
  // Black armour with embers underneath: slits, blades, a broken ring that hovers and turns.
  dark(m) {
    const black = steel(0x21212b, .35), gun = steel(0x454759, .4), edge = steel(0x8f94a8, .3), eye = light(0xff331f), ember = light(0xff7a4d)
    m.post('body', black, 6, [0, 0, 0], 2.62, 2.52, .12); m.band('body', gun, 6, 2.2, 2.42, .12, .05, { gap: .16 }); m.band('u1', TEAM, 6, 2.52, 2.6, 0, .1, { gap: .62 })
    m.band('a2', LAMP, 6, 2.42, 2.54, .1, .06, { gap: .2, bevel: 0 }); m.band('a2', TEAM, 6, 2.58, 2.74, 0, .14, { gap: .3 })
    m.round(6, 2.66, (p, turn) => { m.post('a2', edge, 4, [p[0], 0, p[2]], .24, .15, .3, { turn: turn + .125 }); m.gem('a2', eye, [p[0], .34, p[2]], .13, .34, .06) })
    m.band('a3', black, 12, 2.72, 2.94, 0, .09, { gap: .1 }); m.round(6, 2.74, (p, turn) => {
      const o = at(1, turn, 0), s = at(.1, turn + .25, 0), foot = (d: number, y: number, w: number): Vec => [p[0] + o[0] * d + s[0] * w, y, p[2] + o[2] * d + s[2] * w]
      m.solid('a3', edge, [foot(-.2, 0, -1), foot(.16, 0, -1), foot(.16, 0, 1), foot(-.2, 0, 1)], [foot(.2, 1.2, -.3), foot(.3, 1.1, -.3), foot(.3, 1.1, .3), foot(.2, 1.2, .3)])
      m.solid('a3', eye, [foot(-.24, .1, -.5), foot(-.18, .1, -.5), foot(-.18, .1, .5), foot(-.24, .1, .5)], [foot(.14, 1.1, -.3), foot(.2, 1.1, -.3), foot(.2, 1.1, .3), foot(.14, 1.1, .3)])
    }, 1 / 12)
    m.axis('a4_spin'); m.band('a4_spin', edge, 12, 2.94, 3.12, .34, .1, { gap: .2 }); m.band('a4_spin', ember, 12, 2.97, 3.09, .4, .08, { gap: .36, every: 2 }); m.band('a4_spin', LAMP, 12, 2.97, 3.09, .4, .08, { gap: .36, every: 2, turn: 1 / 12 })
    m.round(6, 2.66, p => m.gem('a4_blink', ember, [p[0], .98, p[2]], .15, .26, .26, { own: true }))
  },
  // Rock that came down from the sky: crystals break out of it, trails of stardust lie around it, shards circle above.
  meteor(m) {
    const rock = stone(0x454585, .8), crust = stone(0x6661ad, .7), pale = stone(0xbdc2f2, .45), crystal = light(0x6be6ff, .8), star = light(0xe0ffff), rose = light(0xff80db)
    m.post('body', rock, 11, [0, 0, 0], 2.62, 2.3, .14, { jag: .16 }); m.round(7, 2.52, (p, turn, k) => m.post('body', k % 3 ? crust : pale, 5, [p[0], 0, p[2]], .16 + rough(k) * .1, .1, .16 + rough(k + 2) * .1, { turn: turn + rough(k), jag: .3 }))
    m.band('u1', TEAM, 11, 2.3, 2.4, .1, .06, { gap: .3 })
    m.band('a2', TEAM, 22, 2.42, 2.58, .02, .12, { gap: .24, bevel: .05 })
    m.round(8, 2.6, (p, turn, k) => { const o = at(1, turn, 0); m.gem('a2', k % 2 ? crystal : rose, [p[0], .06, p[2]], .11, .36 + rough(k + 4) * .18, .06, { n: 5, lean: [o[0] * .12, o[2] * .12] }) }, 1 / 16)
    m.round(5, 0, (_, turn) => { for (let k = 0; k < 7; k++) { const a = turn + k * .021, b = turn + (k + 1) * .021, r = 2.62 + k * .045, q = 2.62 + (k + 1) * .045, w = .09 * (1 - k / 8), v = .09 * (1 - (k + 1) / 8); m.solid('a3', k > 3 ? star : rose, [at(r - w, a, 0), at(r + w, a, 0), at(q + v, b, 0), at(q - v, b, 0)], [at(r - w, a, .07), at(r + w, a, .07), at(q + v, b, .07), at(q - v, b, .07)]) } })
    m.round(5, 2.76, (p, turn, k) => { const o = at(1, turn, 0); m.gem('a3', TEAM, [p[0], .1, p[2]], .2, .82 + rough(k + 8) * .3, .1, { n: 5, lean: [o[0] * .2, o[2] * .2] }); m.gem('a3', crystal, [p[0] + o[2] * .22, .06, p[2] - o[0] * .22], .12, .5, .06, { n: 5, lean: [o[0] * .16, o[2] * .16] }) }, .1)
    m.axis('a4_spin'); m.round(12, 2.9, (p, _, k) => m.gem('a4_spin', k % 3 ? k % 3 > 1 ? star : LAMP : pale, [p[0], .9 + rough(k + 1) * .8, p[2]], .08 + rough(k + 6) * .06, .16, .14, { n: k % 3 ? 4 : 5 })); m.band('a4_spin', star, 36, 2.88, 2.93, 1.2, .03, { gap: .5, bevel: 0 })
  },
  // The places: old sandstone and bronze, lit in the colour of whoever holds them.
  neutral(m) {
    const sand = stone(0xb39c75, .9), old = stone(0x806e52, .9), bronze = steel(0xa37036, .38), jade = light(0x59ffe0)
    m.post('body', old, 16, [0, 0, 0], 2.6, 2.44, .1, { jag: .05 }); m.band('body', sand, 16, 2.2, 2.4, .1, .05, { gap: .08 }); m.band('u1', TEAM, 16, 2.46, 2.56, .04, .08, { gap: .2 })
    m.band('a2', bronze, 16, 2.44, 2.62, 0, .15, { gap: .05 }); m.round(8, 2.53, (p, turn) => m.post('a2_blink', LAMP, 6, [p[0], .15, p[2]], .1, .06, .1, { turn, own: true }))
    m.band('a3', old, 16, 2.62, 2.88, 0, .1, { gap: .04 }); m.round(4, 2.74, (p, turn) => { m.post('a3', sand, 4, [p[0], .05, p[2]], .22, .15, .8, { turn: turn + .125 }); m.post('a3', bronze, 4, [p[0], .85, p[2]], .2, .2, .07, { turn: turn + .125 }); m.gem('a3', LAMP, [p[0], 1.05, p[2]], .12, .22, .12) }, .125)
    m.axis('a4_spin'); m.band('a4_spin', bronze, 24, 2.9, 3.05, .04, .12, { gap: .3 }); m.band('a4_spin', LAMP, 24, 2.92, 3.02, .1, .1, { gap: .5, every: 3 }); m.band('a4', jade, 32, 2.72, 2.77, 1.3, .04, { bevel: 0 })
  },
}

/** Every platform as models for the kit; whatever has grown is shaded round. */
export function plinths(): Library[] {
  const make = (names: readonly (RaceId | 'neutral')[]): Shapes => Object.fromEntries(names.map(name => { const mould = new Mould(); PLINTHS[name](mould); return [plinthOf(name), mould.joints] }))
  return [{ shapes: make(['human', 'radiant', 'dark', 'meteor', 'neutral']), crease: 28 }, { shapes: make(['swarm']), crease: 60 }]
}
