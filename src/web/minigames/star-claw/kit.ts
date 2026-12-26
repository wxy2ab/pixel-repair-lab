// Turns the generated Sculta meshes into geometry for this game. One model is one mesh: moving limbs, gun turrets, lamps and
// army colours are marked on the corners and played by the shader. The names of the joints say what moves and from which
// level on a piece is there; models/star-human/README.md lists them all.
import * as THREE from 'three'

export interface Piece { color: number; metal?: boolean; rough?: number; glow?: number; xyz: number[]; faces: number[] }
export type Shapes = Record<string, Record<string, Piece[]>>
/** One generated file: hulls keep their edges, whatever has grown is round. */
export interface Library { shapes: Shapes; crease: number }

/** How a joint moves. The first group belongs to troops, the second one to buildings. */
export const MOTIONS = ['body', 'legl', 'legr', 'crawla', 'crawlb', 'wingl', 'wingr', 'rotor', 'gun', 'strike', 'tail',
  'turret', 'barrel', 'spin', 'gear', 'bob', 'pulse', 'scan', 'pump', 'sway', 'door', 'blink'] as const
export type Motion = typeof MOTIONS[number]
const NUMBER = new Map(MOTIONS.map((name, i) => [name as string, i]))
/** `a2` is there from level 2 on, `u1` up to level 1, `a2u3` at both of these; whatever moves says so behind it, as in `a3_turret`. */
const NAMED = /^(?:a([1-6]))?(?:u([1-6]))?(?:_?([a-z]+))?$/
function meaning(joint: string): { from: number; to: number; motion: number } {
  const plain = NUMBER.get(joint)
  if (plain !== undefined) return { from: 0, to: 9, motion: plain }
  const found = NAMED.exec(joint), motion = NUMBER.get(found?.[3] ?? 'body')
  if (!found || motion === undefined) throw Error('Unknown joint ' + joint)
  return { from: Number(found[1] ?? 0), to: Number(found[2] ?? 9), motion }
}
/** A green speck marks the point a joint turns about, a blue one where shots leave. Neither is ever drawn. */
const PIVOT = 0x00ff00, MUZZLE = 0x0000ff
/** Pure magenta of any brightness stands for the colour of the army. */
export const teamShare = (color: number) => { const r = color >> 16, g = color >> 8 & 255, b = color & 255; return g === 0 && r > 8 && Math.abs(r - b) < 4 ? r / 255 : 0 }

type Vec = [number, number, number]
interface Box { min: Vec; max: Vec }
function bounds(pieces: readonly Piece[]): Box {
  const min: Vec = [Infinity, Infinity, Infinity], max: Vec = [-Infinity, -Infinity, -Infinity]
  for (const { xyz } of pieces) for (let i = 0; i < xyz.length; i++) { const k = i % 3; if (xyz[i] < min[k]) min[k] = xyz[i]; if (xyz[i] > max[k]) max[k] = xyz[i] }
  return { min, max }
}
const middle = ({ min, max }: Box): Vec => [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2]
/** The point a piece turns about: the closest green speck of its joint, or whatever suits the way it moves. */
function pivotOf(motion: Motion, joint: readonly Piece[], piece: Piece): Vec {
  const own = middle(bounds([piece])), specks = joint.filter(p => p.color === PIVOT).map(p => middle(bounds([p])))
  if (specks.length) return specks.reduce((best, p) => Math.hypot(p[0] - own[0], p[1] - own[1], p[2] - own[2]) < Math.hypot(best[0] - own[0], best[1] - own[1], best[2] - own[2]) ? p : best)
  const all = bounds(joint), at = middle(all)
  if (motion === 'legl' || motion === 'legr') return [at[0], all.max[1], at[2]]
  if (motion === 'wingl' || motion === 'wingr') return [Math.abs(all.min[0]) < Math.abs(all.max[0]) ? all.min[0] : all.max[0], at[1], at[2]]
  if (motion === 'gun' || motion === 'strike') return [0, all.max[1], all.min[2]]
  if (motion === 'crawla' || motion === 'crawlb' || motion === 'turret' || motion === 'barrel') return [0, at[1], 0]
  if (motion === 'pulse' || motion === 'sway') return [own[0], bounds([piece]).min[1], own[2]]
  return own
}

/** Shades neighbouring faces as one round surface unless they meet at more than `crease` degrees. */
function unroll({ xyz, faces }: Piece, crease: number, put: (corner: number, nx: number, ny: number, nz: number) => void) {
  const count = faces.length, normals = new Float64Array(count), long = new Float64Array(count / 3), limit = Math.cos(crease * Math.PI / 180)
  // The faces around every corner, one list behind the other: those of corner k begin at first[k].
  const first = new Int32Array(xyz.length / 3 + 1), around = new Int32Array(count)
  for (let f = 0; f < count; f++) first[faces[f]]++
  for (let k = 1; k < first.length; k++) first[k] += first[k - 1]
  for (let f = count - 1; f >= 0; f--) around[--first[faces[f]]] = f - f % 3
  for (let f = 0; f < count; f += 3) {
    const a = faces[f] * 3, b = faces[f + 1] * 3, c = faces[f + 2] * 3
    const ux = xyz[b] - xyz[a], uy = xyz[b + 1] - xyz[a + 1], uz = xyz[b + 2] - xyz[a + 2], vx = xyz[c] - xyz[a], vy = xyz[c + 1] - xyz[a + 1], vz = xyz[c + 2] - xyz[a + 2]
    const x = normals[f] = uy * vz - uz * vy, y = normals[f + 1] = uz * vx - ux * vz, z = normals[f + 2] = ux * vy - uy * vx
    long[f / 3] = Math.sqrt(x * x + y * y + z * z) || 1
  }
  for (let f = 0; f < count; f++) {
    const own = f - f % 3, nx = normals[own], ny = normals[own + 1], nz = normals[own + 2], size = long[own / 3], corner = faces[f]
    let x = 0, y = 0, z = 0
    for (let k = first[corner]; k < first[corner + 1]; k++) {
      const o = around[k], ox = normals[o], oy = normals[o + 1], oz = normals[o + 2]
      if ((nx * ox + ny * oy + nz * oz) / size / long[o / 3] < limit) continue
      x += ox; y += oy; z += oz
    }
    const d = Math.sqrt(x * x + y * y + z * z) || 1
    put(corner, x / d, y / d, z / d)
  }
}

const SLOTS = 8192, NUMBERS = 7
/** Tells corners apart, in whole numbers: place in millimetres, normal in hundredths, and which kind of piece they are on. With words
 * for keys, putting the models together took more than half of the time that a battle needs to load. */
class Corners {
  n = 0
  private readonly heads = new Int32Array(SLOTS).fill(-1); private next = new Int32Array(1024); private keys = new Int32Array(1024 * NUMBERS)
  /** The number of a corner; the next free one if there is none like it yet. */
  find(x: number, y: number, z: number, nx: number, ny: number, nz: number, kind: number): number {
    const slot = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791) ^ Math.imul(nx * 211 + ny, 7349981) ^ Math.imul(nz * 211 + kind, 39916801)) >>> 19, { heads } = this
    for (let at = heads[slot]; at >= 0; at = this.next[at]) {
      const { keys } = this, k = at * NUMBERS
      if (keys[k] === x && keys[k + 1] === y && keys[k + 2] === z && keys[k + 3] === nx && keys[k + 4] === ny && keys[k + 5] === nz && keys[k + 6] === kind) return at
    }
    if (this.n === this.next.length) {
      const { next, keys } = this
      this.next = new Int32Array(next.length * 2); this.next.set(next); this.keys = new Int32Array(keys.length * 2); this.keys.set(keys)
    }
    const at = this.n++, { keys } = this, k = at * NUMBERS
    keys[k] = x; keys[k + 1] = y; keys[k + 2] = z; keys[k + 3] = nx; keys[k + 4] = ny; keys[k + 5] = nz; keys[k + 6] = kind
    this.next[at] = heads[slot]; heads[slot] = at
    return at
  }
}

export interface Muzzle { at: Vec; turns: boolean }
/** Where a model is put when several are joined into one mesh. */
export interface Part { m: string; at?: readonly [number, number, number]; s?: number; r?: number; level?: number }
export class Kit {
  private readonly cache = new Map<string, THREE.BufferGeometry>()
  private readonly mouths = new Map<string, Muzzle[]>()
  constructor(private readonly libraries: readonly Library[]) {}
  private find(model: string) { return this.libraries.find(library => library.shapes[model]) }
  has(model: string) { return !!this.find(model) }
  /** The lowest level at which a model already looks the way it does at this one. */
  stageAt(name: string, level: number) {
    let stage = 1
    for (const joint of Object.keys(this.find(name)?.shapes[name] ?? {})) {
      const { from, to } = meaning(joint)
      if (from <= level) stage = Math.max(stage, from)
      if (to < level) stage = Math.max(stage, to + 1)
    }
    return stage
  }

  /** One mesh out of one or several models. Corners carry colour, `skin` (glow, share of the army colour, metal, motion) and `pivot`. */
  build(what: string | readonly Part[], level = 9): THREE.BufferGeometry {
    const key = JSON.stringify([what, level]), known = this.cache.get(key)
    if (known) return known
    const position: number[] = [], normal: number[] = [], color: number[] = [], skin: number[] = [], pivots: number[] = [], index: number[] = [], corners = new Corners(), kinds = new Map<string, number>(), tint = new THREE.Color(), { round } = Math
    for (const part of typeof what === 'string' ? [{ m: what }] as Part[] : what) {
      const library = this.find(part.m)
      if (!library) throw Error('Missing model ' + part.m)
      const model = library.shapes[part.m], stage = part.level ?? level, s = part.s ?? 1, a = (part.r ?? 0) * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a), [ox, oy, oz] = part.at ?? [0, 0, 0]
      const place = (x: number, y: number, z: number): Vec => [ox + (x * cos + z * sin) * s, oy + y * s, oz + (z * cos - x * sin) * s]
      for (const [joint, pieces] of Object.entries(model)) {
        const { from, to, motion } = meaning(joint)
        if (stage < from || stage > to) continue
        for (const piece of pieces) {
          if (piece.color === PIVOT || piece.color === MUZZLE) continue
          const share = teamShare(piece.color), glow = piece.glow ? Math.min(1, .35 + piece.glow * .65) : 0, pivot = motion ? place(...pivotOf(MOTIONS[motion], pieces, piece)) : [0, 0, 0]
          tint.setHex(share ? 0xffffff : piece.color)
          const metal = piece.metal ? 1 - Math.min(.75, piece.rough ?? .5) : 0, { xyz } = piece, name = `${piece.color}|${glow},${metal},${motion}|${pivot[0].toFixed(2)}`
          const kind = kinds.get(name) ?? kinds.size
          kinds.set(name, kind)
          unroll(piece, library.crease, (corner, nx, ny, nz) => {
            const px = xyz[corner * 3], pz = xyz[corner * 3 + 2], x = ox + (px * cos + pz * sin) * s, y = oy + xyz[corner * 3 + 1] * s, z = oz + (pz * cos - px * sin) * s, rx = nx * cos + nz * sin, rz = nz * cos - nx * sin
            const known = corners.n, at = corners.find(round(x * 1000), round(y * 1000), round(z * 1000), round(rx * 100), round(ny * 100), round(rz * 100), kind)
            if (at === known) { position.push(x, y, z); normal.push(rx, ny, rz); color.push(tint.r, tint.g, tint.b); skin.push(glow, share, metal, motion); pivots.push(pivot[0], pivot[1], pivot[2]) }
            index.push(at)
          })
        }
      }
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3)); geometry.setAttribute('skin', new THREE.Float32BufferAttribute(skin, 4)); geometry.setAttribute('pivot', new THREE.Float32BufferAttribute(pivots, 3))
    geometry.setIndex(index); geometry.computeBoundingSphere(); geometry.computeBoundingBox()
    this.cache.set(key, geometry)
    return geometry
  }
  /** Where shots leave a model of this level, as x, height and depth of the model facing forwards, and whether that spot turns with the gun. */
  muzzles(name: string, level = 9): Muzzle[] {
    const key = name + '@' + level, known = this.mouths.get(key)
    if (known) return known
    const model = this.find(name)?.shapes[name], out: Muzzle[] = []
    this.mouths.set(key, out)
    for (const [joint, pieces] of Object.entries(model ?? {})) {
      const { from, to, motion } = meaning(joint), turns = MOTIONS[motion] === 'turret' || MOTIONS[motion] === 'barrel'
      if (level >= from && level <= to) for (const piece of pieces) if (piece.color === MUZZLE) for (const at of islands(piece)) out.push({ at, turns })
    }
    return out
  }
  dispose() { for (const geometry of this.cache.values()) geometry.dispose(); this.cache.clear() }
}
/** Several specks may come as one piece: eight corners make one of them. */
function islands({ xyz }: Piece): Vec[] {
  const out: Vec[] = []
  for (let i = 0; i + 23 < xyz.length; i += 24) out.push(middle(bounds([{ color: 0, faces: [], xyz: xyz.slice(i, i + 24) }])))
  return out
}

/** Moves the corners of a mesh the way its joints ask for. `walk` runs through one stride per whole number, `kick` falls from
 * 1 to 0 after a shot, `aim` turns turrets, `sweep` is how far legs and wings go. Expects `skin` and `pivot`. */
export const RIG = /* glsl */`
  vec2 rigSpin(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x + s * p.y, c * p.y - s * p.x); }
  void rig(inout vec3 p, inout vec3 n, float kind, vec3 pivot, float time, float walk, float kick, float aim, float sweep) {
    if (kind < .5) { p.y += abs(sin(walk * 6.2832)) * .03 * sweep; return; }
    vec3 d = p - pivot; float seed = pivot.x * 1.7 + pivot.z * 2.3, stride = sin(walk * 6.2832);
    if (kind < 2.5) { float a = (kind < 1.5 ? stride : -stride) * .55 * sweep; d.yz = rigSpin(d.yz, a); n.yz = rigSpin(n.yz, a); d.y += max(0., (kind < 1.5 ? 1. : -1.) * cos(walk * 6.2832)) * .06 * sweep; }
    else if (kind < 4.5) { float a = (kind < 3.5 ? stride : -stride) * .2 * sweep; d.xz = rigSpin(d.xz, a); n.xz = rigSpin(n.xz, a); d.y += max(0., (kind < 3.5 ? 1. : -1.) * cos(walk * 6.2832)) * .08 * sweep; }
    else if (kind < 6.5) { float a = (kind < 5.5 ? 1. : -1.) * (stride * .5 - .05) * max(.35, sweep); d.xy = rigSpin(d.xy, a); n.xy = rigSpin(n.xy, a); }
    else if (kind < 7.5) { float a = time * 21.; d.xz = rigSpin(d.xz, a); n.xz = rigSpin(n.xz, a); }
    else if (kind < 8.5) { float a = -.26 * sweep; d.yz = rigSpin(d.yz, a); n.yz = rigSpin(n.yz, a); d.z -= kick * .16; }
    else if (kind < 9.5) { float a = .3 - kick * 1.05; d.yz = rigSpin(d.yz, a); n.yz = rigSpin(n.yz, a); }
    else if (kind < 10.5) { float a = sin(time * 3.1 + seed) * .18; d.xz = rigSpin(d.xz, a); n.xz = rigSpin(n.xz, a); }
    else if (kind < 12.5) { if (kind > 11.5) d.z -= kick * .34; d.xz = rigSpin(d.xz, aim); n.xz = rigSpin(n.xz, aim); }
    else if (kind < 13.5) { float a = time * 1.1; d.xz = rigSpin(d.xz, a); n.xz = rigSpin(n.xz, a); }
    else if (kind < 14.5) { float a = time * 1.6; d.xy = rigSpin(d.xy, a); n.xy = rigSpin(n.xy, a); }
    else if (kind < 15.5) d.y += .13 * sin(time * 1.5 + seed);
    else if (kind < 16.5) { float k = sin(time * 2.1 + seed) + kick * 2.4; d *= vec3(1. + .035 * k, 1. - .03 * k, 1. + .035 * k); }
    else if (kind < 17.5) { float k = sin(time * .6 + seed), a = .75 * k * (1.5 - .5 * k * k); d.xz = rigSpin(d.xz, a); n.xz = rigSpin(n.xz, a); }
    else if (kind < 18.5) d.y -= .22 * (.5 - .5 * cos(time * 2.6 + seed * 3.)) + kick * .1;
    else if (kind < 19.5) { float high = max(0., d.y); d.xz += vec2(sin(time * 1.3 + seed), cos(time * 1.05 + seed * 1.6)) * .075 * high * high / (1. + high * .4); }
    else if (kind < 20.5) d.y += kick * .82;
    p = pivot + d;
  }`

/** The lights of the current battlefield, shared by everything that is built from the kit. */
export interface Mood { sky: { value: THREE.Color }; earth: { value: THREE.Color }; sun: { value: THREE.Vector3 }; up: { value: THREE.Vector3 }; rim: { value: THREE.Color } }
export const mood = (): Mood => ({ sky: { value: new THREE.Color('#9fc4ff') }, earth: { value: new THREE.Color('#2a2440') }, sun: { value: new THREE.Vector3(-.43, .72, .55).normalize() }, up: { value: new THREE.Vector3(0, .6, .8) }, rim: { value: new THREE.Color('#7fb2ff') } })
export interface Life { burn: { value: THREE.Color }; time: { value: number }; heat: { value: number }; wear: { value: number }; aim: { value: number }; kick: { value: number }; rise: { value: number }; team: { value: THREE.Color }; glow: { value: THREE.Color } }
export const life = (team: THREE.Color, glow: THREE.Color): Life => ({ burn: { value: new THREE.Color(1, .32, .06) }, time: { value: 0 }, heat: { value: 0 }, wear: { value: 0 }, aim: { value: 0 }, kick: { value: 0 }, rise: { value: 99 }, team: { value: team }, glow: { value: glow } })

/** What metal, lamps and the outline of a body add to the plain light. */
export const SHEEN = /* glsl */`
  vec3 sheen(vec3 lit, vec3 base, vec3 n, float glow, float metal, float time) {
    vec3 r = reflect(vec3(0., 0., -1.), n); float h = dot(r, uUp);
    vec3 around = mix(uEarth, uSky, smoothstep(-.25, .55, h)) + uSky * smoothstep(.12, 0., abs(h - .12)) * .5;
    lit = lit * (1. - metal * .42) + metal * (around * (base + .06) * .82 + pow(max(0., dot(r, uSunV)), 26.) * .8);
    lit += uRim * pow(1. - max(0., n.z), 3.) * .2;
    return mix(lit, base * (1.45 + .22 * sin(time * 2.4)), glow);
  }`
const LIGHTS = 'uniform vec3 uSky; uniform vec3 uEarth; uniform vec3 uSunV; uniform vec3 uUp; uniform vec3 uRim;'

/** The paint of buildings: army colour, metal and lamps, soot when damaged, and a bright edge while it is being put up. */
export function buildPaint(state: Life, light: Mood): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true })
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { uBurn: state.burn, uTime: state.time, uHeat: state.heat, uWear: state.wear, uAim: state.aim, uKick: state.kick, uRise: state.rise, uTeam: state.team, uGlow: state.glow, uSky: light.sky, uEarth: light.earth, uSunV: light.sun, uUp: light.up, uRim: light.rim })
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
        attribute vec4 skin; attribute vec3 pivot; varying vec4 vSkin; varying vec3 vRaw; uniform float uTime; uniform float uAim; uniform float uKick; ${RIG}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        vec3 rigged = position; rig(rigged, objectNormal, skin.w, pivot, uTime, 0., uKick, uAim, 0.);`)
      .replace('#include <begin_vertex>', 'vec3 transformed = rigged; vSkin = skin; vRaw = rigged;')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
        varying vec4 vSkin; varying vec3 vRaw; uniform float uTime; uniform float uHeat; uniform float uWear; uniform float uRise; uniform vec3 uTeam; uniform vec3 uGlow; ${LIGHTS} ${SHEEN}
        uniform vec3 uBurn;
        float speck(vec3 i) { return fract(sin(dot(i, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float grain(vec3 p) {
          vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 e = vec2(0., 1.);
          return mix(mix(mix(speck(i), speck(i + e.yxx), f.x), mix(speck(i + e.xyx), speck(i + e.yyx), f.x), f.y), mix(mix(speck(i + e.xxy), speck(i + e.yxy), f.x), mix(speck(i + e.xyy), speck(i + e.yyy), f.x), f.y), f.z);
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (vRaw.y > uRise) discard;
        if (vSkin.y > .01) diffuseColor.rgb = (vSkin.x > .05 ? uGlow : uTeam) * vSkin.y;
        diffuseColor.rgb *= .74 + .26 * smoothstep(0., 1.1, vRaw.y);
        // Soot spreads from below in blotches; what is badly hit glows through its cracks.
        float soot = 0., crack = 0.;
        if (uWear > .02) {
          float fine = grain(vRaw * 5.2), wide = grain(vRaw * 1.7);
          soot = uWear * smoothstep(.2, .8, wide * .75 + fine * .3 + uWear * .55 - .12 - vRaw.y * .05); diffuseColor.rgb *= 1. - soot * .78;
          float vein = abs(grain(vRaw * 2.3 + 7.) + fine * .16 - .58); crack = smoothstep(.5, 1., uWear) * (smoothstep(.055, .012, vein) + smoothstep(.2, .02, vein) * .22) * smoothstep(.25, .6, wide);
        }`)
      .replace('#include <opaque_fragment>', `outgoingLight = sheen(outgoingLight, diffuseColor.rgb, normal, vSkin.x * (vSkin.w > 20.5 ? .35 + .65 * step(.5, fract(uTime * .8 + vRaw.x * .37)) : 1.) * (1. - uWear * .55), vSkin.z * (1. - soot), uTime);
        outgoingLight += vec3(1., .86, .72) * uHeat + uBurn * crack * (1.05 + .35 * sin(uTime * 5. + vRaw.x * 3. + vRaw.z * 2.));
        outgoingLight += uGlow * 2.4 * smoothstep(.34, 0., uRise - vRaw.y);
        #include <opaque_fragment>`)
  }
  return material
}

/** The same paint for one body in one pose, for the photographs of the troops and the sample sheets. Writes display colours.
 * `cell` holds the middle of the picture and half its width in screen units, `span` half the metres it covers and how high its middle lies. */
export function figurePaint(light: Mood): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { cell: { value: new THREE.Vector4(0, 0, 1, 1) }, span: { value: new THREE.Vector2(1, 0) }, walk: { value: 0 }, kick: { value: 0 }, sweep: { value: 1 }, spun: { value: 0 }, uTeam: { value: new THREE.Color('#3d8bff') }, uGlow: { value: new THREE.Color('#8fd0ff') },
      uSky: light.sky, uEarth: light.earth, uSunV: light.sun, uUp: light.up, uRim: light.rim },
    vertexShader: `attribute vec3 color; attribute vec4 skin; attribute vec3 pivot; uniform vec4 cell; uniform vec2 span; uniform float walk; uniform float kick; uniform float sweep; uniform float spun;
      varying vec3 vBase; varying vec4 vSkin; varying vec3 vN; varying vec2 vAt; varying float vHigh; ${RIG}
      void main() {
        vec3 p = position, n = normal; rig(p, n, skin.w, pivot, spun, walk, kick, 0., sweep);
        vBase = color; vSkin = skin; vHigh = p.y; vN = normalMatrix * n;
        vec4 at = projectionMatrix * viewMatrix * (modelMatrix * vec4(p, 1.) - vec4(0., span.y, 0., 0.));
        vAt = at.xy / span.x; gl_Position = vec4(cell.xy + vAt * cell.zw, at.zw);
      }`,
    fragmentShader: `varying vec3 vBase; varying vec4 vSkin; varying vec3 vN; varying vec2 vAt; varying float vHigh; uniform vec3 uTeam; uniform vec3 uGlow; ${LIGHTS} ${SHEEN}
      void main() {
        if (max(abs(vAt.x), abs(vAt.y)) > 1.) discard;
        vec3 n = normalize(vN), base = vSkin.y > .01 ? (vSkin.x > .05 ? uGlow : uTeam) * vSkin.y : vBase;
        base *= .7 + .3 * smoothstep(0., .5, vHigh);
        float sun = max(0., dot(n, uSunV)), sky = .5 + .5 * dot(n, uUp);
        vec3 lit = base * (sun * 1.15 + mix(uEarth * 1.4, vec3(.52, .58, .72), sky));
        gl_FragColor = vec4(pow(clamp(sheen(lit, base, n, vSkin.x, vSkin.z, 0.), 0., 1.), vec3(1. / 2.2)), 1.);
      }` })
}
