// The ropes many hands throw over a giant. Each of them swings out in a curve and uncoils on its way, catches a shoulder, an arm or
// the neck, goes taut whenever everybody pulls, and drops into the grass once it is let go. The battle only says who has a rope on
// whom; where it runs follows from the two bodies as they are drawn.
import type { Scene } from '@babylonjs/core/scene'
import type { Vec } from '../../interstellar-defense/art/forge'
import { Layer, RIBBON } from '../../interstellar-defense/scene/layer'
import { COMMON, LIGHT, type Light } from '../../interstellar-defense/scene/shade'
import { ARM_L, ARM_R, CHEST, HAND_L, HAND_R, HEAD, PROP } from '../art/moves'
import { CAP, DOWN } from '../crowd'
import type { Battle } from '../engine'
import { handsFor } from '../maneuvers'
import { ROPES } from '../tactics'
import type { Troops } from './troops'

const VERTEX = COMMON + /* glsl */`
in vec3 position; in vec4 world0; in vec4 world1; in vec4 world2; in vec4 world3; uniform mat4 viewProjection; uniform float uThin; out vec3 vAt, vSide; out vec2 vP; flat out vec4 vLook;
vec3 run(float u) {
  vec3 way = world1.xyz - world0.xyz, aside = normalize(vec3(-way.z, 0., way.x) + 1e-5); float fly = world2.x, loose = 1. - fly, bow = sin(3.1416 * u), a = u * 21. + world2.z * 40.;
  vec3 tip = way * fly + vec3(0, sin(3.1416 * fly) * length(way) * .2, 0);
  // Coils still run along it while it flies. Taut ropes hum.
  return world0.xyz + tip * u + vec3(0, (loose * .12 * length(way) - world1.w) * bow, 0) + (aside * sin(a) + vec3(0, cos(a), 0)) * loose * .24 * bow + aside * bow * sin(uTime * 46. + world2.z * 90.) * world2.w * .012;
}
void main() {
  float u = position.x; vec3 at = run(u), on = run(min(1., u + .02)) - run(max(0., u - .02)), eye = uEye - at; float far = length(eye), whole = distance(world0.xyz, world1.xyz) * max(.05, world2.x), left = (1. - u) * whole, hook = step(left, .34 * world0.w / .03);
  float wide = max(world0.w, far * uThin); vSide = normalize(cross(on, eye)); vAt = at + vSide * position.y * wide * (1. + hook * 2.6); vP = vec2(u * whole, position.y * (1. + hook * 2.6)); vLook = vec4(whole, world2.y, world0.w / wide, world2.z);
  gl_Position = viewProjection * vec4(vAt, 1.);
}`
const FRAGMENT = LIGHT + /* glsl */`
in vec3 vAt, vSide; in vec2 vP; flat in vec4 vLook;
void main() {
  if (hash2(floor(gl_FragCoord.xy)) < vLook.y) discard;
  float left = vLook.x - vP.x, v = vP.y, size = .34; bool iron = left < .2; if (abs(v) > 1.) { float h = left / size; if (h > .75 || abs(v) < 2.2 && h > .22) discard; iron = true; }
  vec3 eye = normalize(uEye - vAt), side = normalize(vSide); float across = clamp(iron ? v / 3.6 : v, -1., 1.); vec3 n = normalize(side * across + eye * sqrt(max(.05, 1. - across * across)));
  // Three strands, laid round one another. From afar only their colour is left.
  float turn = fract(vP.x * 5.5 + v * .55), strand = mix(.75, smoothstep(0., .3, turn) * smoothstep(1., .7, turn), smoothstep(.35, .8, vLook.z));
  vec3 base = iron ? vec3(.2, .22, .26) : mix(vec3(.15, .085, .04), vec3(.62, .45, .235), strand) * (.88 + .24 * hash(vLook.w * 71.));
  outColor = vec4(finished(hazy(lit(base, n, eye, vAt, .9, iron ? .6 : .12, iron ? .8 : 0., shaded(vAt, n)), vAt)), 1.);
}`

/** Seconds a rope is on its way, and seconds it lies in the grass before it is gone. */
export const FLIES = .34, LEFT = 1.5
/** Where it can catch: a bone, the point on it, and how thick the giant is there. Arms are taken from the side they are on. */
const CATCHES: readonly (readonly [right: number, left: number, at: Vec, thick: number])[] = [[ARM_R, ARM_L, [0, -.08, 0], .1], [CHEST, CHEST, [0, .27, 0], .24], [HAND_R, HAND_L, [0, -.12, 0], .07], [HEAD, HEAD, [0, .02, 0], .13], [ARM_R, ARM_L, [0, -.02, 0], .13]]

export class Ropes {
  private readonly layer: Layer
  /** The giant somebody has his rope on, when he threw it, when he let it go, and its two ends in the last picture. */
  private readonly on = new Int32Array(CAP).fill(-1); private readonly gen = new Int32Array(CAP); private readonly thrown = new Float32Array(CAP); private readonly dropped = new Float32Array(CAP); private readonly ends = new Float32Array(CAP * 6)
  private live: number[] = []; private readonly a = [0, 0, 0]; private readonly b = [0, 0, 0]; private readonly c = [0, 0, 0]
  /** Told when a rope has caught hold, and wherever feet dig in. */
  onCatch?: (x: number, y: number, z: number, i: number) => void
  onBrace?: (x: number, z: number) => void
  constructor(scene: Scene, light: Light, private readonly battle: Battle, private readonly troops: Troops, private readonly high: (x: number, z: number) => number) {
    this.layer = new Layer(scene, light, 'ropes', RIBBON, 260, VERTEX, FRAGMENT, { lit: true, uniforms: ['uThin'] })
  }
  get count() { return this.live.length }
  /** `thin` is half the least width of a rope at a distance of one metre, so that it does not flicker from afar. */
  frame(dt: number, t: number, thin: number) {
    const { battle: { crowd: c, squads, feats }, troops, on, gen, thrown, dropped, ends, a, b } = this, { strain } = troops
    for (let i = 0; i < c.n; i++) if (c.rope[i] >= 0 && c.alive[i] && (on[i] < 0 || on[i] !== c.rope[i] || gen[i] !== c.gen[i])) {
      if (on[i] < 0) this.live.push(i)
      on[i] = c.rope[i]; gen[i] = c.gen[i]; thrown[i] = t + (i * .618 % 1) * .3; dropped[i] = 0; troops.cast[i] = thrown[i]
    }
    this.layer.begin()
    if (this.live.length) this.layer.material.setFloat('uThin', thin)
    const tugs = this.tugs, pull = beat(t); tugs.clear()
    let kept = 0
    for (const i of this.live) {
      const j = on[i], held = c.alive[i] && gen[i] === c.gen[i] && c.rope[i] === j, k = i * 6
      if (!held && !dropped[i]) dropped[i] = t
      const since = t - thrown[i], loose = dropped[i] ? t - dropped[i] : 0
      if (loose > LEFT) { on[i] = -1; continue }
      this.live[kept++] = i
      if (since < 0) continue
      const offset = held ? (troops.modelOf(c.def[i].kind, troops.callingOf(i))?.rig.arms ?? PROP) - PROP : 0
      if (held && troops.spot(i, HAND_R + offset, PALM, a) && troops.spot(i, HAND_L + offset, PALM, b)) for (let n = 0; n < 3; n++) ends[k + n] = (a[n] + b[n]) / 2
      else if (dropped[i]) { const land = this.high(ends[k], ends[k + 2]) + .04; ends[k + 1] += (land - ends[k + 1]) * Math.min(1, dt * 7) }
      if (c.alive[j] && this.caught(i, j, ends[k], ends[k + 1], ends[k + 2])) for (let n = 0; n < 3; n++) ends[k + 3 + n] = this.c[n]
      else ends[k + 4] += (this.high(ends[k + 3], ends[k + 5]) + .05 - ends[k + 4]) * Math.min(1, dt * 6)
      const fly = Math.min(1, since / FLIES), home = since - FLIES, down = c.act[j] === DOWN, long = Math.hypot(ends[k + 3] - ends[k], ends[k + 4] - ends[k + 1], ends[k + 5] - ends[k + 2]) || 1
      if (held && home >= 0) { if (home < dt * 1.01) this.onCatch?.(ends[k + 3], ends[k + 4], ends[k + 5], i); tugs.set(j, (tugs.get(j) ?? 0) + 1); if (!down && Math.random() < dt * 1.6 * pull) this.onBrace?.(ends[k], ends[k + 2]) }
      // How far it hangs through: much at first, hardly at all while they pull, and all the way to the ground at the end.
      const taut = Math.min(1, Math.max(0, home) / .5) * (down ? .55 : .72 + .28 * pull), slack = dropped[i] ? long * .1 + Math.min(1, loose * 2.6) * Math.max(0, (ends[k + 1] + ends[k + 4]) / 2 - .1) * .9 : long * .15 * (1 - taut) + .02, low = Math.max(0, (ends[k + 1] + ends[k + 4]) / 2 - this.high((ends[k] + ends[k + 3]) / 2, (ends[k + 2] + ends[k + 5]) / 2) - .05)
      this.layer.push(ends[k], ends[k + 1], ends[k + 2], .03, ends[k + 3], ends[k + 4], ends[k + 5], Math.min(slack, low), fly * (2 - fly), dropped[i] ? Math.max(0, (loose - .7) / (LEFT - .7)) : 0, i * .618 % 1, held && home > .3 && !down ? pull : 0, 0, 0, 0, 0)
    }
    this.live.length = kept
    this.layer.end()
    // How hard it is for the giant: as many hands as there are against as many as it takes, and how long they have pulled together.
    for (const [j, hands] of tugs) {
      const q = squads.byId.get(c.squad[j]), need = q ? handsFor(q) : 0, f = feats.find(o => o.target === c.squad[j])
      this.held.add(j); strain[j] += (Math.min(1, hands / Math.max(1, need)) * .6 + Math.min(1, (f?.heave ?? 0) / ROPES.heave) * .8 - strain[j]) * Math.min(1, dt * 6)
    }
    for (const j of this.held) if (!tugs.has(j)) { strain[j] = Math.max(0, strain[j] - dt * 4); if (!strain[j]) this.held.delete(j) }
  }
  private readonly tugs = new Map<number, number>(); private readonly held = new Set<number>()
  /** The point where the rope of `i` is wound round the giant `j`, on the side he stands on. */
  private caught(i: number, j: number, x: number, y: number, z: number): boolean {
    const { troops, b, c } = this, [right, left, at, thick] = CATCHES[(i * 7 + (i >> 3)) % CATCHES.length]
    if (!troops.spot(j, right, at, c)) return false
    if (left !== right && troops.spot(j, left, at, b) && Math.hypot(b[0] - x, b[2] - z) < Math.hypot(c[0] - x, c[2] - z)) for (let n = 0; n < 3; n++) c[n] = b[n]
    const dx = x - c[0], dy = y - c[1], dz = z - c[2], l = Math.hypot(dx, dy, dz) || 1, k = thick * troops.sizeOf(j) / l; c[0] += dx * k; c[1] += dy * k; c[2] += dz * k
    return true
  }
}
const PALM: Vec = [0, -.21, 0]
/** Everybody pulls to the same beat, from 0 to 1. Goes with the motion `haul` in `art/moves.ts`. */
export const HAULS = .82
export function beat(t: number) { const u = t * HAULS % 1; return u < .3 ? u / .3 * (2 - u / .3) : u < .55 ? 1 - (u - .3) * .56 : u < .78 ? .86 - (u - .55) / .23 * .76 : .1 * (1 - (u - .78) / .22) }
