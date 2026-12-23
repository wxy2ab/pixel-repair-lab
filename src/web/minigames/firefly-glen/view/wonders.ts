// Good omens that are models: the beckoning cat on its rope, the old turtle with an isle on its back, islets with
// waterfalls high at the back, and the phoenix's nest.
import * as THREE from 'three'
import { dice } from '../maths'
import type { Seen } from './cranes'
import { graded } from './far'
import type { Kit } from './kit'
import { glenMaterial, SHY, solidMaterial, type Look } from './look'
import { D, lightWith } from './pieces'

export type Puff = (x: number, y: number, z: number, size: number, alpha: number, own: number) => void
type Make = { look: Look; kit: Kit; direct: boolean }
/** One model with a few moving parts. A part turns round its hinge, given in the model's own metres. */
class Figure {
  readonly group = new THREE.Group(); readonly parts = new Map<string, THREE.Mesh>()
  constructor(kit: Kit, stuff: THREE.Material, model: string, joints: readonly (readonly [name: string, joints: readonly string[], hinge?: readonly [number, number, number]])[], flame: () => number) {
    for (const [name, j, h] of joints) { const mesh = new THREE.Mesh(kit.build([{ m: model, j, at: h ? [-h[0], -h[1], -h[2]] : [0, 0, 0] }], { split: 3, ground: false, key: `${model}:${name}` }), stuff); if (h) mesh.position.set(...h); mesh.castShadow = false; mesh.receiveShadow = true; lightWith(graded(mesh), flame); this.parts.set(name, mesh); this.group.add(mesh) }
  }
  part(name: string) { return this.parts.get(name)! }
}

// ---- The beckoning cat -----------------------------------------------------------------------------------------------
/** The rope is made fast to a bollard on the quay; the cats float behind the harbour and call its boats home. */
const POST = { x: 39.9, z: 13.6 }, CATS = [{ x: 36.4, y: 11, z: 8.2, s: 1 }, { x: 42.6, y: 6.6, z: 10.8, s: .5 }, { x: 31.6, y: 17, z: 9.8, s: .42 }]
export class Cats {
  readonly group = new THREE.Group(); readonly seen: Seen[] = []; private readonly cats: Figure[] = []; private readonly ropes: THREE.Mesh[] = []; private readonly stuff: THREE.ShaderMaterial; private readonly line: THREE.ShaderMaterial; private level = 0; private flame = 0; private readonly glad = [0, 0, 0]; private readonly ends: { a: THREE.Vector3; b: THREE.Vector3 }[] = []
  constructor(private readonly o: Make) {
    // A paper lantern as large as a house: at night the light inside shines through all of it.
    this.stuff = solidMaterial(o.look, { direct: o.direct, snow: false, inside: true, shy: true }); this.group.visible = false
    this.line = glenMaterial(o.look, { direct: o.direct, side: THREE.DoubleSide, defines: SHY, extra: { uA: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3() } },
      vertex: 'uniform vec3 uA, uB; void main() { vec3 d = uB - uA, p = uA + d * position.x; p.y -= 4. * position.x * (1. - position.x) * 1.1; vec3 s = normalize(cross(d, cameraPosition - p)); place(vec4(p + s * position.y * max(.03, distance(cameraPosition, p) * .0007), 1.), vec3(0., 1., 0.)); }', fragment: 'void main() { finish(lit(vec3(.42, .33, .22), normalize(vN), .5, 1.)); }' })
  }
  sync(level: number) {
    if (level === this.level || !this.o.kit.has('omen-cat')) return; this.level = level; this.group.visible = level > 0; const n = level > 1 ? 3 : level
    while (this.cats.length < n) {
      const cat = new Figure(this.o.kit, this.stuff, 'omen-cat', [['body', ['body', 'rig', 'glow']], ['paw', ['paw'], [1.12, 2.4, .5]]], () => this.flame); this.cats.push(cat); this.group.add(cat.group)
      const p: number[] = [], index: number[] = []; for (let i = 0; i <= 14; i++) { p.push(i / 14, -1, 0, i / 14, 1, 0); if (i) { const k = i * 2; index.push(k - 2, k - 1, k, k, k - 1, k + 1) } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(index); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => i % 3 === 1 ? 1 : 0), 3))
      const mesh = new THREE.Mesh(g, this.line), ends = { a: new THREE.Vector3(), b: new THREE.Vector3() }; mesh.frustumCulled = false; mesh.onBeforeRender = (_r, _s, _c, _g, m) => { const u = (m as THREE.ShaderMaterial).uniforms; u.uA.value = ends.a; u.uB.value = ends.b; (m as THREE.ShaderMaterial).uniformsNeedUpdate = true }; this.ends.push(ends); this.ropes.push(mesh); this.group.add(mesh)
    }
  }
  tickle(i: number) { this.glad[i] = 1 }
  update(now: number, dt: number, dark: number, wind: THREE.Vector3, ground: (x: number, z: number) => number) {
    if (!this.group.visible) return; this.flame = dark * .52; const big = [0, 1.12, 1.24, 1.72][this.level]; this.seen.length = this.cats.length
    for (const [i, cat] of this.cats.entries()) {
      const c = CATS[i], s = c.s * big, g = this.glad[i] = Math.max(0, this.glad[i] - dt * .5), x = c.x + (this.level > 2 ? 1.6 : 0) + wind.x * wind.z * 1.6 + Math.sin(now * .31 + i * 2) * .5, y = c.y + Math.sin(now * .52 + i * 1.9) * .45 + Math.sin(g * Math.PI) * 1.4, z = c.z + Math.cos(now * .27 + i) * .4
      cat.group.position.set(x, y, z); cat.group.scale.setScalar(s); cat.group.rotation.set(2.2 * D * Math.sin(now * .6 + i), (-16 + 9 * Math.sin(now * .22 + i * 1.3)) * D + g * g * 6.283, (2.4 * Math.sin(now * .47 + i) - wind.x * wind.z * 5) * D)
      // It beckons a few times and then holds its paw still for a while.
      const calls = Math.max(0, Math.sin(now * .55 + i * 1.7)) ** .5, wave = Math.sin(now * (3.4 + i * .5) + i) * calls; cat.part('paw').rotation.set((-6 + 24 * wave) * D, 0, (4 * wave) * D)
      const e = this.ends[i]; if (i === 0) e.a.set(POST.x, ground(POST.x, POST.z) + .5, POST.z); else e.a.set(this.seen[0].x + .2, this.seen[0].y - 5.2 * big, this.seen[0].z); e.b.set(x, y - 2.7 * s, z); this.seen[i] = { x, y: y + 2.6 * s, z, r: 2.6 * s }
    }
  }
  dispose() { this.stuff.dispose(); this.line.dispose(); for (const r of this.ropes) r.geometry.dispose() }
}

// ---- The turtle ------------------------------------------------------------------------------------------------------
export class Turtle {
  readonly group = new THREE.Group(); readonly seen: Seen[] = []; private figure: Figure | null = null; private readonly stuff: THREE.ShaderMaterial; private level = 0; private flame = 0; private s = 0; private nod = 0; private readonly way = new THREE.CatmullRomCurve3([[-39, 32], [-46, 35], [-57, 36.4], [-68, 35], [-72, 32], [-64, 30.4], [-52, 30], [-43, 29.6]].map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal')
  private readonly a = new THREE.Vector3(); private readonly b = new THREE.Vector3(); private readonly own = Array.from({ length: 20 }, (_, i) => { const r = dice(70 + i); return [r(), r(), r()] as const })
  constructor(private readonly o: Make) { this.stuff = solidMaterial(o.look, { direct: o.direct, snow: true }); this.group.visible = false }
  sync(level: number) {
    if (level === this.level || !this.o.kit.has('omen-turtle')) return; this.level = level; this.group.visible = level > 0
    if (!this.figure && level) { this.figure = new Figure(this.o.kit, this.stuff, 'omen-turtle', [['body', ['body']], ['head', ['head'], [0, .5, 4]], ['finFL', ['finFL'], [-3.2, .15, 3]], ['finFR', ['finFR'], [3.2, .15, 3]], ['finBL', ['finBL'], [-2.7, .05, -3.6]], ['finBR', ['finBR'], [2.7, .05, -3.6]], ['leafy', ['leafy']], ['bloom', ['bloom']], ['hut', ['hut', 'glow']]], () => this.flame); this.group.add(this.figure.group) }
    if (this.figure) { this.figure.part('leafy').visible = level < 2; this.figure.part('bloom').visible = level > 1; this.figure.part('hut').visible = level > 2 }
  }
  tickle() { this.nod = 1 }
  update(now: number, dt: number, dark: number, puff: Puff) {
    const f = this.figure; if (!f || !this.level) return; const size = [0, .86, 1.04, 1.26][this.level], long = this.way.getLength(), { a, b } = this; this.flame = .1 + dark * 1.1; this.nod = Math.max(0, this.nod - dt * .28)
    // It swims with long pauses between two strokes.
    const beat = now * .52, stroke = Math.sin(beat), pull = Math.max(0, Math.cos(beat)); this.s = (this.s + dt * (.32 + .75 * pull)) % long; this.way.getPointAt(this.s / long, a); this.way.getPointAt((this.s + 1.5) % long / long, b)
    const yaw = Math.atan2(b.x - a.x, b.z - a.z), y = -4.6 + .5 * Math.sin(now * .37) + .25 * stroke; f.group.position.set(a.x, y, a.z); f.group.rotation.set((-3 + 2.6 * Math.cos(beat - .5)) * D, yaw, 2 * Math.sin(now * .29) * D); f.group.scale.setScalar(size)
    f.part('finFL').rotation.set(14 * pull * D, 16 * stroke * D, (4 + 21 * stroke) * D); f.part('finFR').rotation.set(14 * pull * D, -16 * stroke * D, (-4 - 21 * stroke) * D); f.part('finBL').rotation.set(0, 13 * Math.sin(beat - .8) * D, 8 * Math.sin(beat - .8) * D); f.part('finBR').rotation.set(0, -13 * Math.sin(beat - .8) * D, -8 * Math.sin(beat - .8) * D)
    const hello = Math.sin(this.nod * Math.PI); f.part('head').rotation.set((-4 + 5 * Math.sin(beat - .9) - 16 * hello) * D, 16 * Math.sin(now * .21) * (1 - hello) * D, (3 * Math.sin(now * .33) + 10 * Math.sin(this.nod * 12) * hello) * D)
    // It brings its own bank of clouds.
    const c = Math.cos(yaw), s = Math.sin(yaw); for (const [i, r] of this.own.entries()) { const t = i / this.own.length * 6.283 + r[0] * .3, far = 1 + .18 * r[1], u = Math.sin(t) * 5.6 * far * size, v = Math.cos(t) * 7.2 * far * size - .4; puff(a.x + u * c + v * s, y - .75 * size + .3 * Math.sin(now * .5 + i * 2) + (r[2] - .5) * .5, a.z - u * s + v * c, (1.7 + 1.3 * r[2]) * size, .72, r[0]) }
    this.seen.length = 2; this.seen[0] = { x: a.x, y: y + 2 * size, z: a.z, r: 4.6 * size }; this.seen[1] = { x: a.x + s * 7 * size, y: y + 1.8 * size, z: a.z + c * 7 * size, r: 1.6 * size }
  }
  dispose() { this.stuff.dispose() }
}

// ---- Floating islets -------------------------------------------------------------------------------------------------
/** Which rock, where, how large, and from which level on. */
const ISLETS: readonly (readonly [model: 'a' | 'b' | 'c', x: number, y: number, z: number, size: number, turn: number, level: number])[] = [
  ['a', -30, 18.5, -61, 1.12, 12, 1], ['b', 36.5, 17.5, -59, 1.12, -8, 1], ['c', -45.5, 24, -66, 1.15, 30, 2], ['a', 62, 23.5, -68, .95, -24, 2], ['c', 25, 23.6, -67, 1, -20, 2],
  ['b', -61, 22, -64, 1.25, 16, 3], ['c', 47.5, 28.4, -71, 1.05, 10, 3], ['b', -18, 27.6, -70, .82, 4, 3], ['a', 82, 18, -60, 1.1, -30, 3],
]
export class Islets {
  readonly group = new THREE.Group(); readonly seen: Seen[] = []; private readonly stuff: THREE.ShaderMaterial; private readonly fall: THREE.ShaderMaterial; private readonly all: { o: THREE.Group; from: number }[] = []; private level = 0; private flame = 0; private readonly glad: number[] = []; private readonly sheet: THREE.BufferGeometry
  constructor(private readonly o: Make) {
    this.stuff = solidMaterial(o.look, { direct: o.direct, snow: true }); this.group.visible = false
    const p: number[] = [], n: number[] = [], index: number[] = [], rows = 22; for (let i = 0; i <= rows; i++) for (let k = 0; k <= 4; k++) { const t = i / rows, u = k / 4 * 2 - 1, out = 1 - Math.exp(-t * 7); p.push(u * (.45 + t * .5), .2 - .12 * t * 8 * t - t * t * 9.4, 4.05 + .75 * out + .12 * (1 - u * u)); n.push(u * .3, .2, 1); if (i && k) { const q = i * 5 + k; index.push(q - 6, q - 1, q - 5, q - 5, q - 1, q) } }
    this.sheet = new THREE.BufferGeometry(); this.sheet.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); this.sheet.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); this.sheet.setIndex(index)
    this.fall = glenMaterial(o.look, { direct: o.direct, side: THREE.DoubleSide, vertex: 'varying vec3 vP; void main() { vP = position; vec3 p = position; float t = clamp((.2 - p.y) / 9.6, 0., 1.); p.x += t * t * .35 * sin(uTime * 1.3 + p.y); place(modelMatrix * vec4(p, 1.), normalize(mat3(modelMatrix) * normal)); }',
      fragment: 'varying vec3 vP; void main() { float t = clamp((.2 - vP.y) / 9.6, 0., 1.), run = vP.y * .16 + uTime * (.34 + .2 * t); vec4 a = nz(vec2(vP.x * .55, run)), b = nz(vec2(vP.x * 1.3 + 3., run * 1.7)); float foam = smoothstep(.34, .72, a.r * .6 + b.g * .4 + t * .26); if (a.g * .55 + b.r * .45 < smoothstep(.42, 1.02, t) * .92) discard; vec3 c = mix(vec3(.16, .4, .52), vec3(.68, .74, .78), foam); vec3 light = lit(c, normalize(vN), .6, 1.); light += c * vec3(.35, .55, .8) * uNight * .5; finish(light); }' })
  }
  sync(level: number) {
    if (level === this.level || !this.o.kit.has('omen-islet-a')) return; this.level = level; this.group.visible = level > 0; const { kit } = this.o
    if (!this.all.length) for (const [m, x, y, z, size, turn, from] of ISLETS) {
      const o = new THREE.Group(), model = 'omen-islet-' + m, mesh = new THREE.Mesh(kit.build([{ m: model }], { split: 3, ground: false, key: model }), this.stuff); mesh.castShadow = false; mesh.receiveShadow = false; lightWith(graded(mesh), () => this.flame); o.add(mesh); if (m === 'b') o.add(new THREE.Mesh(this.sheet, this.fall)); o.position.set(x, y, z); o.scale.setScalar(size); o.rotation.y = turn * D; this.all.push({ o, from }); this.group.add(o)
    }
    for (const a of this.all) a.o.visible = a.from <= level
  }
  tickle(i: number) { this.glad[i] = 1 }
  update(now: number, dt: number, dark: number) {
    if (!this.group.visible) return; this.flame = .1 + dark * 1.1; this.seen.length = 0
    for (const [i, a] of this.all.entries()) { const [, x, y, z, size, turn] = ISLETS[i], g = this.glad[i] = Math.max(0, (this.glad[i] ?? 0) - dt * .4); a.o.position.set(x + .5 * Math.sin(now * .09 + i * 2), y + .65 * Math.sin(now * .23 + i * 1.7) - Math.sin(g * Math.PI) * 1.1, z); a.o.rotation.set(1.2 * D * Math.sin(now * .19 + i), (turn + 4 * Math.sin(now * .07 + i)) * D, 1.4 * D * Math.sin(now * .16 + i * 1.3)); this.seen.push({ x: a.o.position.x, y: a.o.visible ? a.o.position.y : -999, z, r: 5.2 * size }) }
  }
  dispose() { this.stuff.dispose(); this.fall.dispose(); this.sheet.dispose() }
}

// ---- The nest --------------------------------------------------------------------------------------------------------
export class Nest {
  readonly group = new THREE.Group(); private mesh: THREE.Mesh | null = null; private readonly stuff: THREE.ShaderMaterial; private flame = 0
  constructor(private readonly o: Make) { this.stuff = solidMaterial(o.look, { direct: o.direct, snow: false }) }
  sync(on: boolean, at: THREE.Vector3Like) { if (on && !this.mesh && this.o.kit.has('omen-nest')) { this.mesh = new THREE.Mesh(this.o.kit.build([{ m: 'omen-nest' }], { split: 3, ground: false, key: 'omen-nest' }), this.stuff); this.mesh.scale.setScalar(1.35); lightWith(graded(this.mesh), () => this.flame); this.group.add(this.mesh) } this.group.visible = on; this.group.position.copy(at) }
  update(now: number, dark: number) { this.flame = .3 + dark * .8 + .12 * Math.sin(now * 1.6) }
  dispose() { this.stuff.dispose() }
}
