// The animals that live beside the battle: hens about the cottages, ducks on the lakes, squirrels at the edge of a wood. Each
// little company keeps to a place of its own, well away from the horde's road. They feed, play and hide; when the fighting comes
// near they run for cover, and creep back once it is quiet. They belong to the picture alone: the battle never asks about them,
// they are in nobody's way, and nothing can hurt them.
import { ALLY, FOE, FOE_AIR, type Crowd } from './crowd'
import { nearestOn, type Box } from './ground'
import { WATER_Y, type Lay } from './land'
import { onDeck, type BattleMap, type Biome } from './maps'
import { clamp, type Rng } from './rng'

export type Beast = 'hen' | 'duck' | 'bird' | 'peacock' | 'sheep' | 'cow' | 'dog' | 'cat' | 'squirrel' | 'rabbit' | 'pig' | 'penguin'
export type Act = 'stand' | 'eat' | 'walk' | 'run' | 'sit' | 'flap' | 'dive' | 'show' | 'slide' | 'fly' | 'hide'

export interface Nature {
  /** Scale of the model, the room it takes, and metres a second at a walk and at a run. */
  size: number; r: number; walk: number; run: number
  /** Metres to one swing of the legs, and how high it leaps if it moves in hops. */
  stride: number; hop?: number
  /** Height the trunk turns about; how far the head sinks and turns, and how far the trunk bows, when it eats. */
  hip: number; drop: number; nod: number; bow: number
  /** Swing of the legs, roll from foot to foot, and how the tail wags: how far and how fast. */
  swing: number; roll: number; wag: number; beat: number
  /** The colour in the model that `coats` replace, and those coats from the palest to the darkest. */
  coat: string; coats: string[]
  /** What it does with its time, and how often. */
  habits: [Act, number][]
}
const FUR = '#fffcf5'
const beast = (o: Partial<Nature> & Pick<Nature, 'size' | 'r' | 'walk' | 'run' | 'stride' | 'habits'>): Nature =>
  ({ hip: .3, drop: 0, nod: 1, bow: 0, swing: .6, roll: 0, wag: .2, beat: 2, coat: FUR, coats: [FUR], ...o })
export const NATURE: Record<Beast, Nature> = {
  hen: beast({ size: 1.25, r: .34, walk: .9, run: 3.4, stride: .5, hip: .26, drop: .04, nod: 1.15, bow: .62, swing: .7, roll: .05, coats: ['#fffcf5', '#f3cf96', '#c9793f', '#6f4a3a', '#4a4652'], habits: [['eat', 5], ['walk', 4], ['stand', 2], ['flap', .7]] }),
  duck: beast({ size: 1.25, r: .36, walk: .8, run: 2.6, stride: .6, hip: .2, nod: .7, swing: .5, coats: ['#fffcf5', '#ead9b4', '#b58f63'], habits: [['walk', 6], ['stand', 2], ['dive', 2], ['flap', .8]] }),
  bird: beast({ size: 1.2, r: .24, walk: 1.2, run: 5.4, stride: .4, hop: .16, hip: .2, drop: .03, nod: .8, bow: .7, coats: ['#ffe9a8', '#9fd2ff', '#ff9d7a', '#7d86a8', '#4b4658'], habits: [['eat', 5], ['walk', 4], ['stand', 2], ['fly', .9]] }),
  peacock: beast({ size: 1.25, r: .5, walk: .7, run: 2.8, stride: .7, hip: .4, drop: .12, nod: 1.5, bow: .3, swing: .55, roll: .03, wag: .05, habits: [['walk', 4], ['show', 3], ['eat', 3], ['stand', 1]] }),
  sheep: beast({ size: 1.15, r: .62, walk: .6, run: 3, stride: 1, hip: .5, drop: .3, nod: .95, bow: .06, swing: .5, wag: .3, coats: ['#fffcf5', '#fff0d8', '#d9b48a', '#5a4f58'], habits: [['eat', 7], ['walk', 3], ['stand', 2]] }),
  cow: beast({ size: 1.2, r: .9, walk: .55, run: 2.6, stride: 1.5, hip: .8, drop: .42, nod: .95, bow: .05, swing: .42, wag: .4, beat: 1.6, coats: ['#fffcf5', '#f7dcb4', '#d99a63', '#7a5648'], habits: [['eat', 7], ['stand', 4], ['walk', 3]] }),
  dog: beast({ size: 1.2, r: .42, walk: 1.5, run: 4.6, stride: 1.1, hip: .36, drop: .12, nod: .9, bow: .12, swing: .75, wag: .55, beat: 7, coat: '#ffc780', coats: ['#fff1dc', '#ffc780', '#b5774a', '#5c5057'], habits: [['run', 4], ['walk', 3], ['sit', 3], ['eat', 2], ['stand', 1]] }),
  cat: beast({ size: 1.2, r: .36, walk: 1, run: 4.4, stride: .9, hip: .3, drop: .08, nod: .7, bow: .08, swing: .65, wag: .35, beat: 1.8, coat: '#ffdbb3', coats: ['#fff7ec', '#ffc58a', '#c3b6b4', '#5b5560'], habits: [['sit', 4], ['walk', 3], ['hide', 2], ['run', 1.4], ['stand', 1]] }),
  squirrel: beast({ size: 1.2, r: .26, walk: 2.4, run: 4.8, stride: .8, hop: .2, hip: .16, drop: .02, nod: .35, bow: .15, wag: .14, beat: 3, coat: '#eb803d', coats: ['#f3a86b', '#eb803d', '#c2683a', '#9d5a3c'], habits: [['walk', 5], ['eat', 4], ['hide', 3], ['stand', 2]] }),
  rabbit: beast({ size: 1.2, r: .3, walk: 1.7, run: 4.8, stride: .75, hop: .24, hip: .2, drop: .05, nod: .5, bow: .15, coats: ['#fffcf5', '#e8cfae', '#b08c70', '#645a66'], habits: [['walk', 5], ['eat', 4], ['hide', 2.5], ['stand', 2]] }),
  pig: beast({ size: 1.15, r: .5, walk: .8, run: 3, stride: .8, hip: .36, drop: .14, nod: .7, bow: .12, swing: .6, wag: .5, beat: 5, coat: '#ffb8b8', coats: ['#ffcfcb', '#ffb8b8', '#d98f86', '#7a5a62'], habits: [['walk', 4], ['eat', 5], ['stand', 2], ['run', .8]] }),
  penguin: beast({ size: 1.35, r: .36, walk: .7, run: 3.6, stride: .5, hip: .3, drop: 0, nod: .4, bow: .3, swing: .5, roll: .16, habits: [['walk', 5], ['stand', 3], ['slide', 2], ['flap', 1.5]] }),
}
/** How long each of these goes on, in seconds. Walks end when they get there. */
const LASTS: Record<Act, [number, number]> = { stand: [.8, 2.6], eat: [2, 5], walk: [6, 6], run: [2.4, 4.4], sit: [3, 7], flap: [.9, 1.5], dive: [1.5, 2.8], show: [5, 8.5], slide: [1.3, 2.2], fly: [6, 11], hide: [2.6, 5.4] }
/** Those that peck; the others keep their heads down and graze. */
const PECKS = new Set<Beast>(['hen', 'bird', 'peacock', 'penguin'])

// ---- where they live ----------------------------------------------------------------------------------------------------

export type Place = 'yard' | 'pasture' | 'pond' | 'grove'
export interface Home { place: Place; x: number; z: number; r: number }
/** Metres between the edge of a home and any way of the horde. */
export const ASIDE = 5.5

/** Where the village has room for a house. */
export const plots = (map: BattleMap, lay: Lay) => [[-7, map.h - 20], [map.w + 7, map.h - 16], [-9, map.h - 8], [map.w + 9, map.h - 30], [-8, map.h - 33]].map(([x, z], k) => ({ x, z, k })).filter(p => lay.lakeAt(p.x, p.z) > 2.4)

/** The animals' homes on a map: yards before the cottages, ponds, the edges of woods and open grass, the first of each near the core. */
export function homesOn(map: BattleMap, lay: Lay): Home[] {
  const { w, h, core } = map, homes: Home[] = []
  const road = (x: number, z: number) => Math.min(...map.roads.map(r => nearestOn(r, x, z).distance), ...map.gates.map(g => Math.hypot(x - g.x, z - g.z) - 14))
  const apart = (x: number, z: number, r: number) => homes.every(o => Math.hypot(o.x - x, o.z - z) > o.r + r + 5)
  for (const p of plots(map, lay)) {
    if (homes.length === 2 || homes.some(o => o.x < core.x === p.x < core.x)) continue
    // Half on the field if there is room, so that they can be seen without going there.
    const reach = [7, 4].find(d => { const x = p.x + (p.x < 0 ? d : -d); return Math.min(lay.lakeAt(x, p.z + 3.2), lay.ridgeAt(x, p.z + 3.2), lay.woodAt(x, p.z + 3.2)) > 2.4 && road(x, p.z + 3.2) > 3.6 + ASIDE })
    if (reach) homes.push({ place: 'yard', x: p.x + (p.x < 0 ? reach : -reach), z: p.z + 3.2, r: 3.6 })
  }
  const spots: { x: number; z: number; far: number; lake: number; wood: number; ridge: number; off: number }[] = []
  for (let z = 9; z <= h + 2; z += 2.2) for (let x = -9; x <= w + 9; x += 2.2) {
    const far = road(x, z)
    if (far > ASIDE + 2 && onDeck(map.crossings, x, z) < -3.5) spots.push({ x, z, far, lake: lay.lakeAt(x, z), wood: lay.woodAt(x, z), ridge: lay.ridgeAt(x, z), off: Math.hypot(x - core.x, z - core.z) })
  }
  const settle = (place: Place, r: number, suits: (s: typeof spots[number]) => boolean) => {
    const second = homes.some(o => o.place === place)
    let best: Home | null = null, least = Infinity
    for (const s of spots) {
      if (s.far < r + ASIDE || !suits(s) || !apart(s.x, s.z, r)) continue
      const v = second ? Math.abs(s.off - 48) : s.off
      if (v < least) { least = v; best = { place, x: s.x, z: s.z, r } }
    }
    if (best) homes.push(best)
  }
  for (const again of [false, true]) {
    if (map.biome !== 'volcano') settle('pond', 3.4, s => s.lake < -2.2)
    settle('grove', 3.4, s => s.wood > .5 && s.wood < 2.8 && s.lake > 1.6 && s.ridge > 1.2)
    settle('pasture', again ? 3.6 : 4.2, s => Math.min(s.lake, s.wood, s.ridge) > (again ? 2.2 : 2.8))
  }
  return homes
}

/** Who lives where: kind, grown-ups, young. The second home of a sort has other tenants than the first. */
type Herd = [Beast, number, number?][]
const HERDS: Record<Biome, Partial<Record<Place, Herd[]>>> = (() => {
  const green: Record<Place, Herd[]> = {
    yard: [[['hen', 3, 4], ['dog', 1], ['cat', 1]], [['pig', 1, 3], ['peacock', 1], ['hen', 2]]],
    pasture: [[['sheep', 3, 2], ['bird', 2]], [['cow', 2, 1]]], pond: [[['duck', 2, 4]], [['duck', 3]]], grove: [[['squirrel', 3], ['bird', 3]], [['rabbit', 3, 1]]],
  }
  return {
    meadow: green, valley: { ...green, pasture: [[['cow', 2, 1], ['bird', 2]], [['sheep', 3, 2]]] },
    desert: { yard: [[['hen', 3, 3], ['dog', 1], ['cat', 1]], [['cow', 1, 1], ['hen', 2]]], pasture: [[['peacock', 2], ['bird', 2]], [['sheep', 3, 2]]], pond: [[['duck', 2, 3]], [['duck', 3]]], grove: [[['rabbit', 3], ['bird', 3]], [['squirrel', 2]]] },
    snow: { yard: [[['dog', 2], ['cat', 1]], [['hen', 3], ['pig', 1, 2]]], pasture: [[['sheep', 3, 2], ['bird', 2]], [['cow', 2]]], pond: [[['penguin', 4, 2]], [['penguin', 3]]], grove: [[['squirrel', 3], ['bird', 2]], [['rabbit', 3, 1]]] },
    volcano: { yard: [[['hen', 3, 2], ['dog', 1], ['cat', 1]], [['pig', 1, 2], ['cat', 1]]], pasture: [[['sheep', 3, 1]], [['cow', 2]]], grove: [[['bird', 4], ['squirrel', 2]], [['rabbit', 3]]] },
  }
})()

// ---- how they live ------------------------------------------------------------------------------------------------------

/** Something to hide behind. */
export interface Cover { x: number; z: number; r: number }
export interface Critter {
  kind: Beast; young: boolean; size: number; coat: string
  x: number; y: number; z: number; yaw: number
  act: Act
  /** Seconds left of what it is doing, where it is heading and how fast. */
  left: number; tx: number; tz: number; pace: number
  /** Whom it follows and how far back in the line, or whom it chases. */
  mum: Critter | null; rank: number; prey: Critter | null
  /** Seconds until it dares to come out again, and whether it has just been given a fright. */
  fear: number; fright: boolean
  /** The pose: place in the stride, swing of the legs, head, trunk, whole body, wings, fan and crouch. */
  phase: number; on: number; nod: number; bow: number; tilt: number; spread: number; fan: number; low: number
}
interface Company extends Home { all: Critter[]; hides: Cover[]; boxes: Box[]; watch: number; from: { x: number; z: number } | null }

export class Critters {
  readonly companies: Company[]
  private built = -1
  private time = 0

  constructor(private map: BattleMap, private lay: Lay, homes: readonly Home[], cover: readonly Cover[], private rng: Rng) {
    const seen = new Map<Place, number>(), dusky = map.biome === 'volcano', pale = map.biome === 'snow'
    this.companies = homes.map(home => {
      const n = seen.get(home.place) ?? 0, herd = HERDS[map.biome][home.place]?.[n] ?? []
      seen.set(home.place, n + 1)
      const c: Company = { ...home, all: [], hides: cover.filter(o => Math.hypot(o.x - home.x, o.z - home.z) < home.r + 4.5), boxes: [], watch: rng.next(), from: null }
      for (const [kind, grown, young = 0] of herd) {
        const { coats, size } = NATURE[kind], half = coats.length / 2
        let mum: Critter | null = null
        for (let k = 0; k < grown + young; k++) {
          const small = k >= grown, i = Math.floor(dusky ? half + rng.next() * half : pale ? rng.next() * half : rng.next() * coats.length), at = this.spot(c, kind) ?? home
          const a: Critter = {
            kind, young: small, size: size * (small ? .52 : .92 + rng.next() * .16), coat: small && (kind === 'hen' || kind === 'duck') ? '#ffe27a' : coats[clamp(i, 0, coats.length - 1)],
            x: at.x, y: 0, z: at.z, yaw: rng.next() * 6.28, act: 'stand', left: rng.next() * 3, tx: at.x, tz: at.z, pace: 0, mum: small ? mum : null, rank: small ? k - grown : 0, prey: null, fear: 0, fright: false,
            phase: rng.next() * 6.28, on: 0, nod: 0, bow: 0, tilt: 0, spread: 0, fan: 0, low: 0,
          }
          if (!small) mum ??= a
          a.y = this.ground(a)
          c.all.push(a)
        }
      }
      return c
    }).filter(c => c.all.length)
  }
  get all() { return this.companies.flatMap(c => c.all) }

  /** Something burst or came down here: whoever is near runs for it. */
  scare(x: number, z: number, r: number) {
    for (const c of this.companies) if (Math.hypot(c.x - x, c.z - z) < c.r + r + 3) for (const a of c.all) if (Math.hypot(a.x - x, a.z - z) < r + 3) {
      if (a.fear > 0) a.fear = Math.max(a.fear, 3)
      else this.flee(c, a, x, z)
    }
  }

  live(dt: number, crowd: Crowd | null) {
    if (dt <= 0) return
    const { map, rng } = this
    this.time += dt
    if (this.built !== map.ground.version) {
      this.built = map.ground.version
      for (const c of this.companies) c.boxes = [...map.ground.boxes.values()].filter(b => Math.hypot(b.x - c.x, b.z - c.z) < c.r + 9)
    }
    for (const c of this.companies) {
      if (crowd && (c.watch -= dt) <= 0) { c.watch = .22 + rng.next() * .1; this.look(c, crowd) }
      for (const a of c.all) this.step(c, a, dt)
      // Nobody stands in anybody else, in a tree or in a haystack.
      for (let i = 0; i < c.all.length; i++) {
        const a = c.all[i]
        if (a.act === 'fly') continue
        for (let k = i + 1; k < c.all.length; k++) {
          const o = c.all[k], dx = o.x - a.x, dz = o.z - a.z, d = Math.hypot(dx, dz) || .01, m = (NATURE[a.kind].r * (a.young ? .5 : 1) + NATURE[o.kind].r * (o.young ? .5 : 1)) - d
          if (m > 0 && o.act !== 'fly') { const p = Math.min(m, 2 * dt) / 2 / d; this.shift(c, a, -dx * p, -dz * p); this.shift(c, o, dx * p, dz * p) }
        }
        for (const o of c.hides) { const dx = a.x - o.x, dz = a.z - o.z, d = Math.hypot(dx, dz) || .01, m = o.r + NATURE[a.kind].r * .5 - d; if (m > 0) this.shift(c, a, dx / d * Math.min(m, 5 * dt), dz / d * Math.min(m, 5 * dt)) }
      }
    }
  }

  /** Watches for the horde, and steps aside for the player's own soldiers. */
  private look(c: Company, crowd: Crowd) {
    for (const layer of [FOE, FOE_AIR]) {
      const n = crowd.around(layer, c.x, c.z, c.r + 6)
      for (const a of n ? c.all : []) {
        let near = 7.5, at = -1
        for (let k = 0; k < n; k++) { const i = crowd.found[k], d = Math.hypot(crowd.x[i] - a.x, crowd.z[i] - a.z) - crowd.r[i]; if (d < near) { near = d; at = i } }
        if (at < 0) continue
        if (a.fear <= 0 || (a.act === 'hide' && near < 2.4)) this.flee(c, a, crowd.x[at], crowd.z[at])
        else a.fear = Math.max(a.fear, 3)
      }
    }
    const n = crowd.around(ALLY, c.x, c.z, c.r + 1)
    for (const a of n ? c.all : []) for (let k = 0; k < n && a.act !== 'fly'; k++) {
      const i = crowd.found[k], dx = a.x - crowd.x[i], dz = a.z - crowd.z[i], d = Math.hypot(dx, dz) || .01
      if (d < 1.5 && a.act !== 'run') { this.go(a, 'run', a.x + dx / d * 2.4, a.z + dz / d * 2.4, NATURE[a.kind].run); a.left = 1.2; break }
    }
  }

  private flee(c: Company, a: Critter, x: number, z: number) {
    const { rng } = this, { run, size } = NATURE[a.kind], dx = a.x - x, dz = a.z - z, d = Math.hypot(dx, dz) || 1
    a.fear = 4 + rng.next() * 3
    a.prey = null
    a.fright = true
    c.from = { x, z }
    if (a.kind === 'bird') { this.fly(a); return }
    if (a.kind === 'duck') {
      // The far side of the pond is the safest place a duck knows.
      let best: { x: number; z: number } | null = null, far = -1
      for (let k = 0; k < 10; k++) { const p = this.spot(c, a.kind), q = p ? Math.hypot(p.x - x, p.z - z) : -1; if (p && q > far) { far = q; best = p } }
      if (best) this.go(a, 'run', best.x, best.z, run)
      return
    }
    let best: Cover | null = null, least = Infinity
    for (const o of c.hides) {
      const own = Math.hypot(o.x - a.x, o.z - a.z), away = Math.hypot(o.x - x, o.z - z)
      if (away < Math.max(d * .7, 3.4)) continue
      const v = own - away * .6 + rng.next() * 1.5
      if (v < least) { least = v; best = o }
    }
    if (best) {
      const ex = best.x - x, ez = best.z - z, e = Math.hypot(ex, ez) || 1, gap = best.r + NATURE[a.kind].r * (a.size / size) * .8, side = (rng.next() - .5) * gap
      this.go(a, 'run', best.x + ex / e * gap - ez / e * side, best.z + ez / e * gap + ex / e * side, run * (.9 + rng.next() * .2))
      return
    }
    // Nothing to hide behind: straight away from it, or as nearly so as the water and the rocks allow.
    const free = [0, .5, -.5, 1, -1, 1.5, -1.5].find(t => [2, 4, 6].every(m => this.firm(c, a.kind, a.x + (dx * Math.cos(t) - dz * Math.sin(t)) / d * m, a.z + (dz * Math.cos(t) + dx * Math.sin(t)) / d * m))) ?? 0
    this.go(a, a.kind === 'penguin' ? 'slide' : 'run', a.x + (dx * Math.cos(free) - dz * Math.sin(free)) / d * 6, a.z + (dz * Math.cos(free) + dx * Math.sin(free)) / d * 6, run)
  }
  private go(a: Critter, act: Act, x: number, z: number, pace: number) { a.act = act; a.tx = x; a.tz = z; a.pace = pace; a.left = LASTS.walk[0] }
  private fly(a: Critter) { const [lo, hi] = LASTS.fly; a.act = 'fly'; a.left = lo + this.rng.next() * (hi - lo) }

  /** May this kind of animal stand here? */
  private firm(c: Company, kind: Beast, x: number, z: number) {
    const lake = this.lay.lakeAt(x, z)
    if (kind === 'duck') return lake < -.8 && onDeck(this.map.crossings, x, z) < -1.2
    if (kind === 'penguin') return Math.abs(lake) > .5 && this.lay.ridgeAt(x, z) > .4
    return lake > .55 && this.lay.ridgeAt(x, z) > .4 && !c.boxes.some(b => Math.abs(x - b.x) < b.hx + .4 && Math.abs(z - b.z) < b.hz + .4)
  }
  private shift(c: Company, a: Critter, dx: number, dz: number) { if (this.firm(c, a.kind, a.x + dx, a.z + dz)) { a.x += dx; a.z += dz } }
  /** A place at home, within reach in a straight line if somebody asks for one. */
  private spot(c: Company, kind: Beast, from?: Critter) {
    for (let k = 0; k < 12; k++) {
      const t = this.rng.next() * 6.28, d = Math.sqrt(this.rng.next()) * c.r, x = c.x + Math.cos(t) * d, z = c.z + Math.sin(t) * d
      if (!this.firm(c, kind, x, z)) continue
      if (from && this.firm(c, kind, from.x, from.z) && [.25, .5, .75].some(u => !this.firm(c, kind, from.x + (x - from.x) * u, from.z + (z - from.z) * u))) continue
      return { x, z }
    }
    return null
  }
  private ground(a: Critter) {
    if (a.kind === 'duck') return WATER_Y - .05 * a.size
    const y = this.lay.height(a.x, a.z)
    return a.kind === 'penguin' && this.lay.lakeAt(a.x, a.z) < 0 ? Math.max(y, WATER_Y) : y
  }

  /** Chooses what to do next. */
  private think(c: Company, a: Critter) {
    const { rng } = this, n = NATURE[a.kind]
    a.prey = null
    if (a.mum && rng.next() < .72) { a.act = 'walk'; a.pace = n.walk; a.left = 2 + rng.next() * 3; return }
    const total = n.habits.reduce((s, [, w]) => s + w, 0)
    let pick = rng.next() * total, act: Act = 'stand'
    for (const [what, w] of n.habits) if ((pick -= w) <= 0) { act = what; break }
    if (a.young && act !== 'walk' && act !== 'eat') act = 'run'
    const [lo, hi] = LASTS[act], lasts = lo + rng.next() * (hi - lo)
    if (act === 'walk' || act === 'slide') {
      const p = this.spot(c, a.kind, a)
      if (p) { this.go(a, act, p.x, p.z, act === 'slide' ? n.run * .8 : n.walk * (.85 + rng.next() * .3)); if (act === 'slide') a.left = lasts; return }
      act = 'stand'
    }
    if (act === 'run') {
      // A dog, a cat or a lamb picks a playmate, who runs for the fun of it.
      const mates = c.all.filter(o => o !== a && o.fear <= 0 && o.act !== 'fly' && o.kind !== 'cow' && o.kind !== 'bird' && o.act !== 'show')
      if (mates.length) {
        a.prey = rng.pick(mates)
        this.go(a, 'run', a.prey.x, a.prey.z, n.run * .72); a.left = lasts
        const p = this.spot(c, a.prey.kind, a.prey)
        if (p) { this.go(a.prey, 'run', p.x, p.z, NATURE[a.prey.kind].run * .75); a.prey.left = lasts }
        return
      }
      act = 'stand'
    }
    if (act === 'hide') {
      const o = c.hides.length ? rng.pick(c.hides) : null, t = rng.next() * 6.28, gap = o ? o.r + n.r * .8 : 0
      if (o && this.firm(c, a.kind, o.x + Math.cos(t) * gap, o.z + Math.sin(t) * gap)) { this.go(a, 'run', o.x + Math.cos(t) * gap, o.z + Math.sin(t) * gap, n.run * .8); a.fear = 2.6 + rng.next() * 2; return }
      act = 'stand'
    }
    // When one bird leaves, the others go with it.
    if (act === 'fly') { for (const o of c.all) if (o.kind === 'bird' && o.act !== 'fly') this.fly(o); return }
    a.act = act; a.left = lasts
  }

  private step(c: Company, a: Critter, dt: number) {
    const { rng } = this, n = NATURE[a.kind], small = a.size / n.size, firm = this.firm(c, a.kind, a.x, a.z)
    let pace = 0
    a.left -= dt
    if (a.fear > 0) a.fear -= dt
    // A house has gone up where it stood: off to the nearest free ground.
    if (!firm && a.act !== 'fly' && a.act !== 'run') { const p = this.spot(c, a.kind); this.go(a, 'run', p?.x ?? c.x + (rng.next() - .5) * 12, p?.z ?? c.z + (rng.next() - .5) * 12, n.run) }
    if (a.act === 'fly') this.soar(c, a, dt)
    else if (a.act === 'walk' || a.act === 'run' || a.act === 'slide') {
      if (a.act === 'walk' && a.mum) {
        // The young trot after their mother in a line.
        const m = a.mum, back = NATURE[m.kind].r * 1.35 + n.r * (.75 + a.rank * 1.25)
        a.tx = m.x - Math.sin(m.yaw) * back; a.tz = m.z - Math.cos(m.yaw) * back
        a.pace = clamp(Math.hypot(a.tx - a.x, a.tz - a.z) * 1.6, n.walk * .6, n.run)
      } else if (a.prey) { a.tx = a.prey.x; a.tz = a.prey.z }
      const dx = a.tx - a.x, dz = a.tz - a.z, d = Math.hypot(dx, dz), close = a.prey ? 1 : a.mum && a.act === 'walk' ? .2 : .16
      if (d > close) {
        let turn = Math.atan2(dx, dz) - a.yaw
        turn -= Math.round(turn / 6.2832) * 6.2832
        a.yaw += clamp(turn, -7 * dt, 7 * dt)
        pace = a.pace * clamp(Math.cos(turn), .12, 1) * Math.min(1, .35 + d)
        const nx = a.x + Math.sin(a.yaw) * pace * dt, nz = a.z + Math.cos(a.yaw) * pace * dt
        if (!firm || this.firm(c, a.kind, nx, nz)) { a.x = nx; a.z = nz } else { pace = 0; a.left = Math.min(a.left, .2) }
      } else if (!a.mum && !a.prey) a.left = 0
      if (a.left <= 0) {
        if (a.act === 'run' && !a.prey && a.fear > 0) { a.act = 'hide'; a.left = a.fear }
        else if (a.act !== 'walk' && rng.next() < .5) { a.act = 'stand'; a.left = .6 + rng.next() }
        else this.think(c, a)
      }
    } else if (a.act === 'hide') { if (a.fear <= 0) { a.act = 'stand'; a.left = .4 + rng.next() * 1.6 } }
    else if (a.left <= 0) this.think(c, a)

    // The pose follows what it does, a little behind.
    const t = this.time, seed = a.size * 40, w = Math.sin(t * 2.1 + seed), moving = pace > .05
    let on = moving ? clamp(pace / n.walk, .55, 1.6) : 0, nod = 0, bow = 0, tilt = 0, spread = 0, fan = 0, low = 0
    if (a.act === 'eat') {
      if (PECKS.has(a.kind)) { const k = Math.max(0, Math.sin(t * 6.4 + seed)) * (Math.sin(t * 1.3 + seed) > -.4 ? 1 : 0); nod = .35 + .65 * k; bow = n.bow * (.55 + .45 * k) }
      else { nod = 1 + .07 * Math.sin(t * 7 + seed); bow = n.bow }
    } else if (a.act === 'sit') { bow = -.5; nod = .12 * w; low = .12 }
    else if (a.act === 'flap') { spread = 1; bow = -.42 }
    else if (a.act === 'dive') tilt = 1.45 + .12 * Math.sin(t * 5 + seed)
    else if (a.act === 'show') { fan = 1; a.yaw += .5 * Math.cos(t * .8 + seed) * dt }
    else if (a.act === 'slide') { tilt = 1.4; spread = .35; on = 0 }
    else if (a.act === 'fly') { spread = 1; tilt = .12; on = 0 }
    // It peeps out now and then to see whether the coast is clear.
    else if (a.act === 'hide') { low = Math.sin(t * 1.5 + seed) > .72 ? .1 : 1; nod = -.15 }
    else if (!moving) nod = .1 * w
    if (a.act === 'run' && a.fear > 0 && (a.kind === 'hen' || a.kind === 'duck' || a.kind === 'peacock' || a.kind === 'penguin')) spread = .9
    const k = 1 - Math.exp(-dt * 9), quick = 1 - Math.exp(-dt * 20)
    a.on += (on - a.on) * k; a.nod += (nod - a.nod) * (PECKS.has(a.kind) ? quick : k); a.bow += (bow - a.bow) * k; a.tilt += (tilt - a.tilt) * k
    a.spread += (spread - a.spread) * k; a.fan += (fan - a.fan) * (1 - Math.exp(-dt * 5)); a.low += (low - a.low) * k
    a.phase += dt * (a.act === 'fly' || spread > .5 ? 16 : moving ? pace / (n.stride * small) * (n.hop ? Math.PI : 6.2832) : 0)
    if (a.act !== 'fly') {
      const y = this.ground(a), hop = n.hop && moving ? Math.abs(Math.sin(a.phase)) * n.hop * a.size * Math.min(1.3, a.on) : a.act === 'slide' ? .16 * a.size : a.kind === 'duck' ? .025 * Math.sin(t * 2.4 + seed) : 0
      a.y += (y + hop - a.y) * (1 - Math.exp(-dt * (a.y > y + 1 ? 6 : 26)))
    }
  }

  /** Round and round above their home, and down again when it is quiet. */
  private soar(c: Company, a: Critter, dt: number) {
    const k = c.all.indexOf(a), turn = this.time * .85 + k * .5, down = a.left <= 0 && a.fear <= 0
    if (down && Math.hypot(a.tx - c.x, a.tz - c.z) > c.r) { const p = this.spot(c, a.kind); if (p) { a.tx = p.x; a.tz = p.z } }
    // Away from whatever startled them.
    const f = c.from, away = f && a.fear > 0 ? 4 / (Math.hypot(c.x - f.x, c.z - f.z) || 1) : 0, r = c.r + 2.4 + k * .35
    if (!down) { a.tx = c.x + (f ? (c.x - f.x) * away : 0) + Math.cos(turn) * r; a.tz = c.z + (f ? (c.z - f.z) * away : 0) + Math.sin(turn) * r }
    const dx = a.tx - a.x, dz = a.tz - a.z, d = Math.hypot(dx, dz), high = this.lay.height(a.x, a.z) + (down ? Math.min(5, d * .8) : 4.6 + k * .4 + Math.sin(this.time * 1.7 + k) * .4)
    let bend = Math.atan2(dx, dz) - a.yaw
    bend -= Math.round(bend / 6.2832) * 6.2832
    a.yaw += clamp(bend, -4.5 * dt, 4.5 * dt)
    const v = Math.min(NATURE[a.kind].run, 1.2 + d * 2)
    a.x += Math.sin(a.yaw) * v * dt; a.z += Math.cos(a.yaw) * v * dt
    a.y += clamp(high - a.y, -3.4 * dt, 4.6 * dt)
    if (down && d < .5 && a.y < this.lay.height(a.x, a.z) + .7) { a.act = 'stand'; a.left = .5 + this.rng.next() * 2; c.from = null }
  }
}
