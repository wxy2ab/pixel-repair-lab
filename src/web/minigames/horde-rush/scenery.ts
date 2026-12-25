// What grows and stands on the land. Everything has a reason to be where it is: woods thin out into bushes and stumps, reeds
// and palms keep to the water, boulders tumble off the ridges, dead trees ring the demon gates, and the defenders' village
// sits in the lee of the core. Nothing here blocks anybody; the obstacles themselves are the lakes, woods and ridges.
import * as THREE from 'three'
import { Batch } from './batch'
import { plots, type Cover, type Home } from './critters'
import { rgb } from './fx'
import { nearestOn, type Box } from './ground'
import type { Land } from './land'
import { onDeck, TRAIL, type BattleMap, type Biome } from './maps'
import type { ModelLibrary } from './models'
import { clamp, noise2, Rng } from './rng'
import { PROP, propDepth, propMaterial } from './style'

/** What settles on rocks, logs and bushes in each country. */
const CAPS: Record<Biome, { color: string; amount: number }> = {
  meadow: { color: '#8fc760', amount: .34 }, valley: { color: '#74ad66', amount: .55 }, desert: { color: '#f8dfae', amount: .42 }, snow: { color: '#f7fbff', amount: .96 }, volcano: { color: '#51414a', amount: .5 },
}
interface Item { x: number; y: number; z: number; yaw: number; size: number; tall: number; tint: [number, number, number]; tilt: number; soft: boolean }
interface Kind { model: string; joints?: string[]; items: Item[]; batch?: Batch; low: boolean; sway: number }

/** What an animal can hide behind, and how thick it is. */
const HIDES: [RegExp, number][] = [[/^tree/, .42], [/^bush/, .5], [/^haystack/, .95], [/^cottage/, 2.3], [/^windmill/, 1.5], [/^ruin/, 1.7], [/^rock/, .62], [/^snowman/, .5]]

/** The gates are wide enough for two blocks abreast. */
const GATE = 1.55
const VEIL_VERT = /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`
const VEIL_FRAG = /* glsl */`
uniform float uTime; uniform float uRush; varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); }
float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
void main() {
  vec2 p = (vUv - vec2(0.5, 0.42)) * vec2(2.0, 1.5);
  float r = length(p), a = atan(p.y, p.x) + 2.6 * r - uTime * (0.7 + uRush);
  float n = soft(vec2(cos(a), sin(a)) * 2.4 + r * 3.0 - uTime * 0.6) * 0.6 + soft(p * 6.0 + uTime) * 0.4;
  float edge = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x) * smoothstep(1.0, 0.72, vUv.y) * smoothstep(-0.05, 0.12, vUv.y);
  vec3 c = mix(vec3(0.42, 0.06, 0.55), vec3(1.0, 0.32, 0.34), smoothstep(0.35, 0.75, n));
  c = mix(c, vec3(1.0, 0.86, 0.7), smoothstep(0.72, 0.9, n + uRush * 0.15) );
  float al = edge * (0.3 + 0.45 * n + 0.25 * uRush);
  gl_FragColor = vec4(c * al, al * 0.55);
}`

export class Scenery {
  readonly group = new THREE.Group()
  /** 0 when the gates are quiet, 1 while a wave pours out. */
  rush = 0
  /** Trees, bushes, hay and houses, for whoever wants to hide behind them. */
  readonly cover: Cover[] = []
  private kinds = new Map<string, Kind>()
  private trash: { dispose(): void }[] = []
  private rushU = { value: 0 }
  private sails: THREE.Object3D[] = []

  constructor(private map: BattleMap, private land: Land, private lib: ModelLibrary, rim: { value: THREE.Color }, private homes: readonly Home[] = []) {
    const rng = new Rng(map.spec.seed * 31 + 7)
    this.woods(rng)
    this.ridges(rng)
    this.shores(rng)
    this.crossings(rng)
    this.hurdles(rng)
    this.meadows(rng)
    this.outskirts(rng)
    this.farms(new Rng(map.spec.seed * 37 + 3))
    this.gates()
    const depth = this.keep(propDepth(land.time))
    for (const k of this.kinds.values()) {
      const settles = /^(rock|log|fence|rail|bush|cottage|ruin|haystack|windmill)/.test(k.model) && !(k.model === 'bush' && map.biome !== 'snow')
      const b = k.batch = new Batch(lib.still(k.model, k.joints), this.keep(propMaterial(rim, land.time, k.sway, settles ? CAPS[map.biome] : undefined)), PROP, Math.max(4, k.items.length))
      b.mesh.receiveShadow = true
      b.mesh.castShadow = !k.low
      b.mesh.customDepthMaterial = depth
      this.fill(k, [])
      this.group.add(b.mesh)
    }
  }
  private keep<T extends { dispose(): void }>(t: T) { this.trash.push(t); return t }
  private add(model: string, x: number, z: number, o: { yaw?: number; size?: number; tall?: number; tint?: [number, number, number]; y?: number; tilt?: number; joints?: string[]; low?: boolean; sway?: number; soft?: boolean } = {}) {
    if (!this.lib.has(model)) return
    const thick = HIDES.find(([name]) => name.test(model))?.[1]
    if (thick) this.cover.push({ x, z, r: thick * (o.size ?? 1) })
    // A trunk and a piece of fence are long and thin.
    else if (model === 'log' || model === 'fence') for (const u of [-.7, 0, .7]) this.cover.push({ x: x + Math.cos(o.yaw ?? 0) * u * (o.size ?? 1), z: z - Math.sin(o.yaw ?? 0) * u * (o.size ?? 1), r: .34 })
    const key = model + (o.joints ?? []).join()
    let k = this.kinds.get(key)
    if (!k) this.kinds.set(key, k = { model, joints: o.joints, items: [], low: !!o.low, sway: o.sway ?? 0 })
    k.items.push({ x, y: o.y ?? this.land.height(x, z), z, yaw: o.yaw ?? 0, size: o.size ?? 1, tall: o.tall ?? 1, tint: o.tint ?? [1, 1, 1], tilt: o.tilt ?? 0, soft: !!(o.low || o.soft) })
  }
  private fill(k: Kind, boxes: readonly Box[]) {
    const b = k.batch!
    b.begin()
    for (const i of k.items) {
      if (i.soft && boxes.some(o => Math.abs(i.x - o.x) < o.hx + .35 && Math.abs(i.z - o.z) < o.hz + .35)) continue
      const n = b.next() * 4, [P, O, T] = b.data
      P[n] = i.x; P[n + 1] = i.y; P[n + 2] = i.z; P[n + 3] = i.yaw
      O[n] = i.tilt; O[n + 1] = 0; O[n + 2] = i.size; O[n + 3] = i.tall
      T[n] = i.tint[0]; T[n + 1] = i.tint[1]; T[n + 2] = i.tint[2]; T[n + 3] = 0
    }
    b.end()
  }
  /** Grass, hay and bushes make way for whatever has been built. */
  clear(boxes: readonly Box[]) { for (const k of this.kinds.values()) if (k.items.some(i => i.soft)) this.fill(k, boxes) }

  /** A tree that suits the place: palms by the water in the desert, bare trunks where the ground burns. */
  private tree(x: number, z: number, rng: Rng, size: number) {
    const { biome } = this.map, wet = this.land.lakeAt(x, z), dry = clamp((wet - 2) / 6, 0, 1), grown = noise2(x * .13 + 3, z * .13 + 8, this.map.spec.seed)
    const scorched = this.map.gates.some(g => Math.hypot(x - g.x, z - g.z + 4) < 13)
    const k = .92 + rng.next() * .16, tint: [number, number, number] = [k * (1 + dry * .1), k, k * (1 - dry * .12)]
    const at = { yaw: rng.next() * 6.28, size: size * (.8 + grown * .45), tall: .92 + rng.next() * .2, tint, sway: .006 }
    if (scorched) { this.add('tree-dead', x, z, at); return }
    if (biome === 'meadow') this.add(grown > .52 ? 'tree-round' : 'tree-tall', x, z, at)
    else if (biome === 'valley') this.add(wet < 3 ? 'tree-round' : grown > .38 ? 'tree-pine' : 'tree-tall', x, z, { ...at, joints: wet >= 3 && grown > .38 ? ['root'] : undefined })
    else if (biome === 'desert') this.add(wet < 4.5 ? 'tree-palm' : 'tree-cactus', x, z, at)
    else if (biome === 'snow') this.add('tree-pine', x, z, at)
    else this.add(grown > .5 ? 'tree-ember' : 'tree-dead', x, z, at)
  }
  private rock(x: number, z: number, rng: Rng, size: number, sink = .12) {
    const t = this.stone(rng)
    this.add(rng.pick(['rock-a', 'rock-b', 'rock-c']), x, z, { yaw: rng.next() * 6.28, size, tall: .8 + rng.next() * .45, tint: t, y: this.land.height(x, z) - size * sink })
  }
  private stone(rng: Rng) {
    const [r, g, b] = rgb(this.land.palette.stone), k = (.92 + rng.next() * .2) * 1.12
    return [r * r * k, g * g * k, b * b * k] as [number, number, number]
  }

  private woods(rng: Rng) {
    const { map, land } = this
    const palms = map.biome === 'desert'
    scatter(map, rng, palms ? 2.9 : 2.25, -2, (x, z) => {
      const d = land.woodAt(x, z)
      if (d > .1 || d < -20) return
      if (d < -.65) this.tree(x, z, rng, 1.12)
      else if (rng.next() < .75) this.add(map.biome === 'desert' ? 'rock-c' : 'bush', x, z, { yaw: rng.next() * 6.28, size: .75 + rng.next() * .5, tint: map.biome === 'desert' ? this.stone(rng) : this.leaf(rng) })
    })
    // Stumps of trees felled for the camps, on the side of each wood that looks at the core.
    for (const s of map.shapes) if (s.kind === 'wood' && s.pts.length === 2 && rng.next() < .7) {
      const x = s.pts[0][0] + rng.range(-1, 1), z = s.pts[0][1] + s.r + .2
      if (map.ground.inside(x, z) && Math.abs(map.ground.clearAt(x, z)) < .5) this.add('log', x, z, { yaw: rng.range(-.3, .3), size: .8 })
    }
  }
  private leaf(rng: Rng): [number, number, number] {
    const { biome } = this.map, k = .9 + rng.next() * .2
    return biome === 'snow' ? [k * .75, k * .72, k * 1.1] : biome === 'volcano' ? [k * 3.4, k * .42, k * .8] : biome === 'valley' ? [k * .8, k * .98, k * .95] : [k, k, k]
  }

  private ridges(rng: Rng) {
    const { map, land } = this
    scatter(map, rng, 1.75, -3, (x, z) => {
      const d = land.ridgeAt(x, z)
      if (d > .1) return
      // The spine of the ridge carries the tallest blocks, and the outermost are small enough to keep out of the runners' way.
      this.rock(x, z, rng, d < -2.6 ? rng.range(1.9, 2.7) : d < -1 ? rng.range(1.2, 1.8) : Math.min(rng.range(.55, .95), .45 - d), .2)
      if (d < -1.6 && d > -3 && map.biome !== 'desert' && map.biome !== 'volcano' && rng.next() < .16) this.tree(x + 1, z, rng, .72)
    })
  }

  private shores(rng: Rng) {
    const { map, land } = this, ice = map.biome === 'snow', hot = map.biome === 'volcano'
    scatter(map, rng, 1.35, 0, (x, z) => {
      const d = land.lakeAt(x, z)
      if (d > .7 || d < -5 || onDeck(map.crossings, x, z) > -1.1) return
      // Runners leap over a stream: nothing hard stands in it, and nothing at all where a road crosses it.
      const stream = map.ground.clearAt(x, z) > .8
      if (stream && Math.min(...map.roads.map(r => nearestOn(r, x, z).distance)) < 3.6) return
      const still = noise2(x * .16, z * .16, map.spec.seed + 21), near = d > -.55
      if (near && !hot && !ice && still > .5) this.add('reeds', x, z, { yaw: rng.next() * 6.28, size: .75 + rng.next() * .5, y: -.42 + Math.max(0, d) * .3, low: true, sway: .05 })
      else if (near && !stream && d < .2 && (still < .32 || (hot && still < .55)) && rng.next() < .7) this.rock(x, z, rng, Math.min(rng.range(.35, .75), .55 - d))
      else if (!near && !hot && !ice && still > .62 && d > -3 && rng.next() < .42) this.add('lily', x, z, { yaw: rng.next() * 6.28, size: .8 + rng.next() * .5, y: -.4, low: true })
      else if (hot && d < -1.4 && rng.next() < .12) this.rock(x, z, rng, rng.range(.5, 1), .3)
    })
  }

  private crossings(rng: Rng) {
    // Kerb stones where a paved causeway carries the road over the water.
    for (const c of this.map.crossings) for (const side of [-1, 1]) for (let k = 0; k <= 5; k++) {
      const x = c.x + side * (c.w / 2 + .35), z = c.z + (k / 5 - .5) * c.len
      if (this.land.lakeAt(x + side * .8, z) > 1.2) continue
      this.add('rail', x, z, { yaw: Math.PI / 2 + rng.range(-.04, .04), y: 0 })
    }
  }
  private hurdles(rng: Rng) {
    for (const o of this.map.hurdles) {
      const dx = o.x2 - o.x1, dz = o.z2 - o.z1, l = Math.hypot(dx, dz), yaw = Math.atan2(-dz, dx)
      if (o.kind === 'brook') {
        for (let u = .4; u < l; u += 1.1) for (const s of [-1, 1]) if (rng.next() < .34) {
          const x = o.x1 + dx / l * u - dz / l * s * 1, z = o.z1 + dz / l * u + dx / l * s * 1
          this.add(this.map.biome === 'snow' || this.map.biome === 'volcano' ? 'rock-c' : 'tuft', x, z, { yaw: rng.next() * 6, size: this.map.biome === 'snow' || this.map.biome === 'volcano' ? .3 : .8, y: -.05, low: true, tint: this.map.biome === 'snow' || this.map.biome === 'volcano' ? this.stone(rng) : this.grass(rng) })
        }
        continue
      }
      const span = 2.02, n = Math.max(1, Math.round(l / span))
      for (let k = 0; k < n; k++) {
        const u = (k + .5) / n * l
        this.add(o.kind === 'log' ? 'log' : 'fence', o.x1 + dx / l * u, o.z1 + dz / l * u, { yaw: yaw + rng.range(-.05, .05), size: o.kind === 'log' ? .95 : 1, y: 0 })
      }
    }
  }
  private grass(rng: Rng) { const [r, g, b] = rgb(this.land.palette.tuft), k = .95 + rng.next() * .25; return [r * r * k, g * g * k, b * b * k] as [number, number, number] }

  /** Tufts and flowers on the open ground, away from the ways the horde takes. */
  private meadows(rng: Rng) {
    const { map, land } = this, { biome } = map
    scatter(map, rng, 1.6, -.5, (x, z) => {
      if (map.ground.clearAt(x, z) < .7 || Math.hypot(x - map.core.x, z - map.core.z) < 5) return
      if (map.gates.some(g => Math.hypot(x - g.x, z - g.z) < 13) || onDeck(map.crossings, x, z) > -.7) return
      const road = Math.min(...map.roads.map(r => nearestOn(r, x, z).distance), ...map.trails.map(t => nearestOn(t.road, x, z, 0, TRAIL).distance + 2)), wet = land.lakeAt(x, z)
      const lush = clamp(1.15 - wet / 9, .12, 1) * clamp((road - 3.4) / 4, 0, 1), patch = noise2(x * .19, z * .19, map.spec.seed + 40)
      if (rng.next() > lush * (.2 + patch * 1.25)) return
      const bloom = patch > .56 && wet < 7
      if (biome === 'desert' || biome === 'volcano') this.add(rng.next() < .3 ? 'rock-c' : 'tuft', x, z, { yaw: rng.next() * 6, size: rng.next() < .3 ? .32 : .8, low: true, tint: rng.next() < .3 ? this.stone(rng) : this.grass(rng), sway: .05 })
      else if (biome === 'meadow' && bloom && rng.next() < .62) this.add('flowers', x, z, { yaw: rng.next() * 6, size: .85 + rng.next() * .3, low: true, sway: .05 })
      else if (biome === 'valley' && bloom && rng.next() < .24) this.add('flowers', x, z, { yaw: rng.next() * 6, size: .8, low: true, sway: .05 })
      else this.add('tuft', x, z, { yaw: rng.next() * 6, size: .75 + rng.next() * .55, low: true, tint: this.grass(rng), sway: .06 })
    })
  }

  /** The country beyond the field: hills with their woods to the sides, the village to the south. */
  private outskirts(rng: Rng) {
    const { map, land } = this, { w, h, biome } = map
    for (let z = -44; z < h + 15; z += 4.1) for (let x = -44; x < w + 44; x += 4.1) {
      const px = x + rng.range(-1.7, 1.7), pz = z + rng.range(-1.7, 1.7), out = Math.max(-px, px - w, -pz, pz - h)
      if (out < 1.3) continue
      const lane = Math.min(...map.gates.map(g => { const u = clamp(-(px - g.x) * g.dx - (pz - g.z) * g.dz, 0, 60); return Math.hypot(px - g.x + g.dx * u, pz - g.z + g.dz * u) }))
      if (lane < 15 || map.trails.some(t => (px < 0) === (t.x === 0) && Math.abs(pz - t.z) < 4.6) || land.lakeAt(px, pz) < 1.2 || this.homes.some(o => o.place !== 'grove' && Math.hypot(px - o.x, pz - o.z) < o.r + .8)) continue
      const n = noise2(px * .06 + 20, pz * .06 + 20, map.spec.seed), south = pz > h - 2
      if (south) { if (rng.next() < .16) this.add(biome === 'desert' ? 'rock-c' : 'bush', px, pz, { yaw: rng.next() * 6, size: .9, tint: biome === 'desert' ? this.stone(rng) : this.leaf(rng) }); continue }
      if (n > .62) { if (rng.next() < .5) this.rock(px, pz, rng, rng.range(1, 2.6), .22) }
      else if (n > .24 && rng.next() < (biome === 'desert' ? .36 : biome === 'volcano' ? .5 : .86)) this.tree(px, pz, rng, 1.2)
    }
    // Two bushes mark the spot where a side path comes out of the woods.
    for (const t of map.trails) for (const k of [-1, 1]) this.add(biome === 'desert' || biome === 'volcano' ? 'rock-c' : 'bush', t.x - t.dx * 1.6, t.z + k * 4.6, { yaw: rng.next() * 6, size: 1.25, tint: biome === 'desert' || biome === 'volcano' ? this.stone(rng) : this.leaf(rng) })
    this.village(rng)
  }
  /** Homes the core shelters. Each country builds with what it has. */
  private village(rng: Rng) {
    const { biome } = this.map
    const free = (x: number, z: number) => this.land.lakeAt(x, z) > 2.4
    for (const { x, z, k } of plots(this.map, this.land)) {
      const face = x < 0 ? .7 : -.7
      if (biome === 'desert' || biome === 'volcano') this.add('ruin', x, z, { yaw: face + rng.range(-.4, .4), size: 1.15, tint: biome === 'volcano' ? [.55, .45, .5] : [1.1, .95, .75] })
      else if (k === 1 && biome === 'meadow') {
        this.add('windmill', x, z, { yaw: face, joints: ['root'], size: 1.1 })
        const sails = new THREE.Mesh(this.lib.still('windmill', ['sails']), this.keep(new THREE.MeshLambertMaterial({ vertexColors: true })))
        const hub = this.lib.pivot('windmill', 'sails'), root = new THREE.Group()
        root.position.set(x, this.land.height(x, z), z); root.rotation.y = face; root.scale.setScalar(1.1)
        // The sails turn about their hub, so their shape is moved there once.
        const g = this.keep(sails.geometry.clone().translate(-hub[0], -4.3, -1.3))
        sails.geometry = g; sails.position.set(0, 4.3, 1.3)
        root.add(sails); this.group.add(root); this.sails.push(sails)
      } else this.add('cottage', x, z, { yaw: face + rng.range(-.25, .25), size: 1.1, tint: biome === 'snow' ? [1.06, 1.08, 1.15] : [1, 1, 1] })
      if (biome === 'meadow' || biome === 'valley') for (let i = 0; i < 2; i++) { const px = x + rng.range(-4, 4), pz = z + 4 + rng.range(0, 2); if (free(px, pz)) this.add('haystack', px, pz, { yaw: rng.next() * 6, size: .9 + rng.next() * .3 }) }
      if (biome === 'snow' && k < 3) this.add('snowman', x + (x < 0 ? 3.4 : -3.4), z + 3, { yaw: face, size: 1.1 })
    }
  }
  /** What the animals' homes are furnished with: a bit of fence and a haystack for a pasture, bushes and a stump for a grove. All of it
   * stands on the side away from the road, and gives way to buildings. */
  private farms(rng: Rng) {
    const { map, land } = this, { biome } = map, green = biome === 'meadow' || biome === 'valley' || biome === 'snow'
    const free = (x: number, z: number) => land.lakeAt(x, z) > 1.2 && land.ridgeAt(x, z) > .8 && land.woodAt(x, z) > .4
    for (const o of this.homes) {
      if (o.place === 'pond') continue
      // The side that lies farthest from the horde's way.
      let back = 0, far = -1
      for (let k = 0; k < 12; k++) { const t = k / 12 * Math.PI * 2, d = Math.min(...map.roads.map(r => nearestOn(r, o.x + Math.cos(t) * 5, o.z + Math.sin(t) * 5).distance)); if (d > far) { far = d; back = t } }
      const at = (turn: number, d: number) => [o.x + Math.cos(back + turn) * d, o.z + Math.sin(back + turn) * d] as const
      if (o.place !== 'grove' && green) for (let k = 0; k < 4; k++) {
        const turn = (k - 1.5) * 2.06 / (o.r + .5), [x, z] = at(turn, o.r + .5)
        if (free(x, z)) this.add('fence', x, z, { yaw: Math.PI / 2 - back - turn + rng.range(-.06, .06), soft: true })
      }
      const props = o.place === 'grove' ? ['bush', 'log', 'bush'] : !green ? ['rock-a', 'rock-c', 'rock-b'] : o.place === 'pasture' ? ['haystack', 'bush', 'bush'] : ['bush', 'log']
      props.forEach((model, k) => {
        const [x, z] = at([-.95, 1, -.1][k] + rng.range(-.2, .2), o.r * [.82, .86, .7][k])
        if (!free(x, z)) return
        const rock = model.startsWith('rock')
        this.add(rock || model !== 'bush' || green ? model : 'rock-c', x, z, { yaw: rng.next() * 6.28, size: model === 'haystack' ? 1 : rock ? .9 : model === 'log' ? .75 : 1.05, tint: rock || (model === 'bush' && !green) ? this.stone(rng) : model === 'bush' ? this.leaf(rng) : undefined, soft: true })
      })
    }
  }

  private gates() {
    const mat = this.keep(new THREE.ShaderMaterial({ vertexShader: VEIL_VERT, fragmentShader: VEIL_FRAG, uniforms: { uTime: this.land.time, uRush: this.rushU }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }))
    const geo = this.keep(new THREE.PlaneGeometry(10.2 * GATE, 6 * GATE).translate(0, 3 * GATE, 0))
    for (const g of this.map.gates) {
      const yaw = Math.atan2(g.dx, g.dz), x = g.x - g.dx * 1.2, z = g.z - g.dz * 1.2
      this.add('gate', x, z, { yaw, y: 0, size: GATE, tall: .86 })
      const veil = new THREE.Mesh(geo, mat)
      veil.position.set(x, 0, z); veil.rotation.y = yaw; veil.renderOrder = 4
      this.group.add(veil)
    }
  }

  frame(dt: number) {
    this.rushU.value += (this.rush - this.rushU.value) * Math.min(1, dt * 3)
    for (const s of this.sails) s.rotation.z -= dt * .8
  }
  dispose() { for (const k of this.kinds.values()) k.batch?.dispose(); for (const t of this.trash) t.dispose() }
}

/** Visits points strewn evenly over the field and a little beyond it. */
function scatter(map: BattleMap, rng: Rng, step: number, over: number, visit: (x: number, z: number) => void) {
  for (let z = over; z < map.h - over; z += step) for (let x = over; x < map.w - over; x += step) visit(x + rng.range(-.42, .42) * step, z + rng.range(-.42, .42) * step)
}
