// Prints of everybody who has come this way before the battle began: chains and boots, claws and wheels, pressed into ash, sand, snow and
// earth, or rubbed off as dark streaks on a deck of steel. They follow the roads and the trails, wander a little and run out again.
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import { seeded } from '../../star-claw/dice'
import { H, W, type Field, type Theme } from '../maps'
import type { RaceId } from '../types'
import { COMMON, LIGHT, type Light } from './shade'

const CHAINS = 0, BOOTS = 1, CLAWS = 2, WHEELS = 3
/** Half of what a print takes up across the way, in metres. */
const WIDE = [1.12, .42, .95, .85] as const
/** What each people leaves behind, the more often the more there is of it. */
const LEAVES: Record<RaceId, readonly number[]> = { human: [CHAINS, CHAINS, BOOTS, BOOTS, WHEELS], swarm: [CLAWS, CLAWS, CLAWS], radiant: [BOOTS, WHEELS, BOOTS], dark: [BOOTS, CLAWS, BOOTS], meteor: [CHAINS, BOOTS, CHAINS, BOOTS] }
/** How deep a print is, how dark it is down there, how its edges catch the light, and how white the ground has been crushed. */
const PRESSED: Record<Theme, readonly [number, number, number, number]> = { rift: [1, .42, .5, 0], reef: [.8, .4, .42, 0], dune: [1.25, .3, .6, 0], ice: [.7, .16, .5, .3], grove: [1.1, .5, .34, 0], port: [0, .46, 0, 0] }

const VERTEX = COMMON + `in vec3 position; in vec4 way; in vec2 course; uniform mat4 viewProjection; out vec3 vWorld; out vec4 vWay; out vec2 vCourse;
void main() { vWorld = position; vWay = way; vCourse = course; gl_Position = viewProjection * vec4(position, 1.); }`
const FRAGMENT = LIGHT + /* glsl */`
in vec3 vWorld; in vec4 vWay; in vec2 vCourse; uniform vec3 uDust; uniform vec4 uPress;
float box(vec2 p, vec2 half_, float round_) { vec2 d = abs(p) - half_ + round_; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - round_; }
/** How deep the ground lies here, in centimetres or so; what has been pushed up beside it lies above zero. */
float pressed(vec2 q, int kind, float fine) {
  if (kind == ${CHAINS}) { float a = abs(abs(q.y) - .8), in_ = smoothstep(.215, .175, a), bar = smoothstep(.14, .24, abs(fract(q.x / .19 + a * .9) - .5)); return in_ * mix(-.75, -.35 - .75 * bar, fine) + smoothstep(.3, .235, a) * (1. - in_) * .4; }
  if (kind == ${WHEELS}) { float a = abs(abs(q.y) - .62), in_ = smoothstep(.085, .06, a), bar = smoothstep(.1, .3, abs(fract(q.x / .09 + abs(q.y) * 9.) - .5)); return in_ * mix(-.7, -.45 - .45 * bar, fine) + smoothstep(.14, .095, a) * (1. - in_) * .3; }
  if (kind == ${BOOTS}) {
    float n = floor(q.x / .38), h = hash(n * 1.7 + 3.), foot = mod(n, 2.) * 2. - 1.; vec2 p = vec2(q.x - (n + .5) * .38 + (h - .5) * .07, q.y - foot * .15 + (fract(h * 9.) - .5) * .05); p.y -= foot * p.x * .16;
    float sole = box(p - vec2(.045, 0), vec2(.1, .055), .05), heel = box(p + vec2(.098, 0), vec2(.036, .046), .03), d = min(sole, heel), in_ = smoothstep(.006, -.012, d); return in_ * mix(-.7, -.55 - .4 * smoothstep(-.2, .5, sin(p.x * 230.)), fine) + smoothstep(.035, .006, d) * (1. - in_) * .3;
  }
  // Three toes that dig in deepest at their tips, and now and then a scratch where a leg was dragged along.
  float n = floor(q.x / .55), side = q.y > 0. ? 1. : -1., h = hash(n * 2.3 + side * 5.); vec2 p = vec2(q.x - (n + .5) * .55 + (h - .5) * .16 - side * .1, abs(q.y) - .58 + (fract(h * 7.) - .5) * .1); float d = 9., along = 0.;
  for (int k = -1; k <= 1; k++) { float a = float(k) * .5; vec2 r = vec2(p.x * cos(a) + p.y * sin(a), p.y * cos(a) - p.x * sin(a)); float t = clamp((r.x + .05) / .26, 0., 1.), own = length(vec2(r.x - clamp(r.x, -.05, .21), r.y)) - mix(.034, .012, t); if (own < d) { d = own; along = t; } }
  float in_ = smoothstep(.008, -.012, d), drag = step(.62, fract(h * 13.)) * smoothstep(.02, .006, abs(p.y - .09 - .03 * sin(q.x * 6.))) * smoothstep(.27, .1, abs(p.x)); return -max(in_ * (.45 + .75 * along), drag * .5) + smoothstep(.045, .008, d) * (1. - in_) * .22;
}
void main() {
  float foot = length(fwidth(vWorld.xz)), fine = smoothstep(.05, .018, foot), near = smoothstep(.17, .05, foot), hard = noise2(vWorld.xz * .31 + vWay.z * 7.) * .6 + noise2(vWorld.xz * 1.3) * .4, there = clamp(vWay.w, 0., 1.) * smoothstep(.3, .56, hard) * near;
  if (there < .01) discard;
  int kind = int(vWay.z + .01) & 3; vec2 q = vWay.xy; float e = max(.008, foot * .6), high = pressed(q, kind, fine), deep = max(0., -high); vec3 up = vec3(0, 1, 0);
  // Its slopes lie in the light or turn away from it.
  float relief = 0.; if (uPress.x > 0.) { vec2 g = vec2(pressed(q + vec2(e, 0), kind, fine), pressed(q + vec2(0, e), kind, fine)) - high; g *= .045 * uPress.x / e; vec2 lean = vCourse * g.x + vec2(-vCourse.y, vCourse.x) * g.y; vec3 n = normalize(vec3(-lean.x, 1., -lean.y)); relief = dot(n, uSunWay) / max(.2, uSunWay.y) - 1.; }
  float shade = shaded(vWorld, up), haze = 1. - exp(-pow(max(0., length(vWorld - uEye) - uAir.x) * uAir.y, 1.5)), cover = there * (1. - haze), dark = min(.8, deep * uPress.y + max(0., -relief) * .62 * shade) * cover;
  vec3 light = uSunColor * max(0., uSunWay.y) * shade + uSkyColor * .6, glint = uDust * light * (max(0., relief) * uPress.z * shade + min(1., deep) * uPress.w) * cover;
  outColor = vec4(finished(glint), dark);
}`

export class Tracks {
  private readonly mesh: Mesh | null = null
  constructor(scene: Scene, light: Light, field: Field, dust: Vector3, races: readonly [RaceId, RaceId], seed: number) {
    const random = seeded(seed + 501), some = (a: number, b: number) => a + (b - a) * random(), pick = <T,>(list: readonly T[]) => list[Math.floor(random() * list.length)]
    const position: number[] = [], way: number[] = [], course: number[] = [], index: number[] = []
    const free = (x: number, y: number) => x > 1 && y > 1 && x < W - 1 && y < H - 1 && !field.rock[(y | 0) * W + (x | 0)] && field.shore(x, y) < -1.7
    /** One strip along a line. Where it would run over the brink or into a wall it ends, and may begin anew behind it. */
    const lay = (line: readonly (readonly [number, number])[], kind: number, strength: number) => {
      const wide = WIDE[kind], code = kind + 4 * Math.floor(random() * 60); let from = 0
      for (let k = 0; k <= line.length; k++) {
        if (k < line.length && free(line[k][0], line[k][1])) continue
        const many = k - from
        if (many > 5) {
          const first = position.length / 3; let gone = random() * 40
          for (let i = 0; i < many; i++) {
            const [x, y] = line[from + i], [ax, ay] = line[from + Math.max(0, i - 1)], [bx, by] = line[from + Math.min(many - 1, i + 1)], d = Math.hypot(bx - ax, by - ay) || 1, c = (bx - ax) / d, s = (by - ay) / d, end = Math.min(1, Math.min(i, many - 1 - i) / 3)
            if (i) gone += Math.hypot(x - ax, y - ay)
            for (const side of [-1, 1]) { position.push(x - s * wide * side, .014, y + c * wide * side); way.push(gone, wide * side, code, end * strength); course.push(c, s) }
            if (i) { const a = first + i * 2; index.push(a - 2, a - 1, a, a, a - 1, a + 1) }
          }
        }
        from = k + 1
      }
    }
    // ---- the roads: whoever set out from one end has left more behind near that end
    field.half.forEach((half, road) => {
      const long = (() => { let sum = 0, [px, py] = field.at(0, 0, road); for (let k = 1; k <= 80; k++) { const [x, y] = field.at(k / 80, 0, road); sum += Math.hypot(x - px, y - py); px = x; py = y } return sum })(), many = Math.round(long * half / 78)
      for (let n = 0; n < many; n++) {
        const side = n & 1, metres = some(16, 46), mid = side ? some(.36, .97) : some(.03, .64), off = some(-.86, .86) * half, a = random() * 7, b = random() * 7, sway = some(.4, 1.5), kind = pick(LEAVES[races[side]]), line: [number, number][] = []
        for (let m = -metres / 2; m <= metres / 2; m += 1.1) { const t = mid + m / long; if (t < .02 || t > .98) continue; line.push(field.at(t, off + Math.sin(m * .11 + a) * sway + Math.sin(m * .043 + b) * sway * 1.6, road)) }
        lay(line, kind, some(.6, 1))
      }
    })
    // ---- the trails: one squad after the other
    field.trails.forEach((trail, k) => {
      for (const off of [some(-1.6, -.5), some(.5, 1.6)]) {
        const line: [number, number][] = [], a = random() * 7, kind = pick(LEAVES[races[k & 1]])
        for (let i = 6; i < trail.length - 2; i++) { const [px, py] = trail[i - 1], [x, y] = trail[i], d = Math.hypot(x - px, y - py) || 1, o = off + Math.sin(i * .13 + a) * .5; line.push([x - (y - py) / d * o, y + (x - px) / d * o]) }
        lay(line, kind === CHAINS && field.trails.length > 1 && random() < .5 ? BOOTS : kind, some(.45, .85))
      }
    })
    if (!index.length) return
    const mesh = this.mesh = new Mesh('tracks', scene), engine = scene.getEngine()
    for (const [name, list, size] of [['position', position, 3], ['way', way, 4], ['course', course, 2]] as const) mesh.setVerticesBuffer(new VertexBuffer(engine, new Float32Array(list), name, false, undefined, size))
    mesh.setIndices(new Uint32Array(index), position.length / 3)
    const material = light.material(scene, 'tracks', VERTEX, FRAGMENT, { attributes: ['way', 'course'], uniforms: ['uDust', 'uPress'], mixed: true, both: true })
    material.setVector3('uDust', dust).setVector4('uPress', new Vector4(...PRESSED[field.theme])); material.zOffset = -1
    mesh.material = material; mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true; mesh.doNotSyncBoundingInfo = true; mesh.alphaIndex = 1; mesh.freezeWorldMatrix()
  }
  /** From where they would be a blur they are not drawn at all. */
  tick(metre: number) { const on = metre > 6; if (this.mesh && this.mesh.isEnabled(false) !== on) this.mesh.setEnabled(on) }
}
