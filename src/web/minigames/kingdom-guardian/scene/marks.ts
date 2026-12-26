// What the commander sees and his soldiers do not: where a manoeuvre would take everybody, man by man, what each block is drawn
// up in and how much courage it has left, the way the horde will come, and the outline of whatever is about to be built.
import type { Scene } from '@babylonjs/core/scene'
import { Vector4 } from '@babylonjs/core/Maths/math.vector'
import { Layer, QUAD } from '../../interstellar-defense/scene/layer'
import { COMMON, type Light } from '../../interstellar-defense/scene/shade'
import type { Rgb } from '../../interstellar-defense/scene/sparks'
import { AIM, CHOSEN, REACH, type Traces } from '../../interstellar-defense/scene/traces'
import { DOWN } from '../crowd'
import type { Battle } from '../engine'
import { draw, filesOf, FORM_PLANS, type Form } from '../formations'
import type { Point, Route } from '../ground'
import type { Foresight, Spot } from '../maneuvers'
import type { Squad } from '../squads'
import { COMMAND_PLANS, STANCE_PLANS } from '../tactics'
import { MINES, planOf, type BuildKind, type Mine } from '../tech'
import { UNITS } from '../units'
import { stand, type Things } from './things'
import { L_GOLD, rgb } from './tones'
import { Works, yawOf } from './works'

/** Everything the page wants to have shown before it happens. */
export interface Hint {
  ghost: { kind: BuildKind; x: number; z: number; state: 'clear' | 'detour' | 'crushed' | 'no'; range?: number; turn?: number } | null
  planned: { x: number; z: number; c: number; s: number; state: 'clear' | 'detour' | 'no' }[]
  grade: number
  trap: { kind: Mine; x: number; z: number; ok: boolean } | null
  sign: { kind: 'focus' | 'drums' | 'militia' | 'flag'; x: number; z: number; r: number; ok: boolean; from?: Point } | null
  /** A manoeuvre that is about to be called for. */
  plan: Foresight | null
  /** The block of the horde the player is asking about. */
  eye: Squad | null
  /** Shows the way the horde will come. */
  roads: boolean
  /** Badges over every block of the horde as well, and not only over those in formation. */
  all: boolean
}
export const noHint = (): Hint => ({ ghost: null, planned: [], grade: 0, trap: null, sign: null, plan: null, eye: null, roads: false, all: false })

const FLAT = COMMON + /* glsl */`
in vec3 position; in vec4 world0; in vec4 world1; in vec4 world2; in vec4 world3; uniform mat4 viewProjection; out vec2 vP; flat out vec4 vTone; flat out vec4 vMore; flat out vec2 vHalf;
void main() {
  vP = position.xy; vTone = world1; vHalf = world0.zw; vMore = vec4(world2.zw, world3.yz); vec2 way = world2.xy, at = world0.xy + way * position.y * world0.z + vec2(-way.y, way.x) * position.x * world0.w; vec3 p = vec3(at.x, .06 + world3.x, at.y);
  // Grass must not hide what the commander has to see.
  gl_Position = viewProjection * vec4(p, 1.); vec4 n = viewProjection * vec4(p + normalize(uEye - p) * .9, 1.); gl_Position.z = n.z / n.w * gl_Position.w;
}`
const PAINT = COMMON + /* glsl */`
in vec2 vP; flat in vec4 vTone; flat in vec4 vMore; flat in vec2 vHalf; layout(location = 0) out vec4 outColor;
float seg(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, e = b - a; return length(q - e * clamp(dot(q, e) / dot(e, e), 0., 1.)); }
void main() {
  float kind = vMore.x, t = uTime, a = 0.; vec3 c = vTone.rgb; vec2 m = vP * vHalf.yx;
  if (kind < .5) { // one soldier, and the way he will look
    float r = length(vP * vec2(1., .92) + vec2(0., .12)), body = smoothstep(.62, .5, r), tip = smoothstep(.09, 0., abs(vP.x) * 1.15 + vP.y - .92) * step(.1, vP.y), ring = smoothstep(.13, .04, abs(r - .74)); a = max(body * .8, max(tip * .95, ring * .35)); c *= mix(.72, 1.25, max(tip, 1. - r)); }
  else if (kind < 1.5) { float d = abs(vP.y - (.42 - abs(vP.x) * .85)); a = smoothstep(.27, .12, d) * step(abs(vP.x), .86); }
  else if (kind < 2.5) { float long_ = vHalf.x, u = m.y * 1.1 - t * 2.4, dash = smoothstep(.3, .42, abs(fract(u * .5) - .5)); a = smoothstep(1., .55, abs(vP.x)) * (1. - dash * .85) * smoothstep(1., .9, abs(vP.y)); }
  else if (kind < 3.5) { vec2 q = vHalf.yx - abs(m); float e = min(q.x, q.y), border = smoothstep(0., .05, e) * smoothstep(.2, .1, e), corner = step(max(q.x, q.y), 1.15) * smoothstep(.34, .22, e) * smoothstep(0., .05, e); a = .16 * step(0., e) + border * .55 + corner * .8; a += .12 * smoothstep(.45, .5, fract((m.x + m.y) * .7 - t * .5)) * step(0., e); }
  else if (kind < 4.5) { float row = floor(m.x / .28 + 9.), x = m.y / .62 + mod(row, 2.) * .5, gap = min(abs(fract(x) - .5), 1.); a = (.45 + .4 * smoothstep(.5, .44, gap)) * smoothstep(1., .94, abs(vP.x)) * smoothstep(1., .97, abs(vP.y)); }
  else if (kind < 5.5) { // a broad arrow
    float w = vHalf.y, head = vHalf.x - w * 1.35, y = m.y, x = abs(m.x), shaft = smoothstep(w * .46, w * .38, x) * step(y, head), tip = smoothstep(.06, -.02, x - (vHalf.x - y) * .74) * step(head, y); float run = smoothstep(.35, .6, fract((y + x * .7) * .42 - t * 1.3)) * smoothstep(1., .8, fract((y + x * .7) * .42 - t * 1.3)), body = max(shaft * smoothstep(-1., .4, vP.y), tip), rim = max(shaft * smoothstep(w * .3, w * .38, x) * smoothstep(-1., .2, vP.y), tip * smoothstep(.22, .06, vHalf.x - y - x / .74)); a = body * (.12 + .42 * run) + rim * .7; }
  else { // a ring of so many metres, with scales that wander round it
    float r = length(m), R = vHalf.x - .5, d = r - R, w = atan(m.y, m.x) / 6.2832, many = max(6., floor(R * 2.6)), u = (fract(w * many - t * vMore.z) - .5) * 6.2832 * R / many * (vMore.z < 0. ? -1. : 1.);
    float heads = smoothstep(.12, .05, abs(u + abs(d) * .95 - .14)) * smoothstep(.34, .27, abs(d)), line = smoothstep(.055, .012, abs(d + .42)) + smoothstep(.035, .008, abs(d - .42)) * .6;
    a = max(line * .8, heads * .85) + smoothstep(.46, .1, abs(d)) * .1 + smoothstep(R, R * .55, r) * vMore.y; a *= step(r, vHalf.x) * smoothstep(vMore.w - .02, vMore.w - .03, abs(w) * 2.); }
  a *= vTone.a;
  #ifdef DIRECT
  // Without the after-effects a thin coat shows less, and what these colours lose for the sake of light that is added up they get back here.
  a = min(1., a * 1.25); outColor = vec4(min(vec3(1), finished(c) * 1.6) * a, a * .92);
  #else
  outColor = vec4(finished(c) * a, a * .92);
  #endif
}`
const SIGN = COMMON + /* glsl */`
in vec3 position; in vec4 world0; in vec4 world1; in vec4 world2; in vec4 world3; uniform mat4 viewProjection; uniform vec4 uScreen; out vec2 vP; flat out vec4 vTone; flat out vec4 vMore; flat out vec4 vSize;
void main() { vec4 p = viewProjection * vec4(world0.xyz, 1.); vP = position.xy; vTone = world2; vMore = world3; vSize = world1; p.xy += (position.xy * world1.xy + vec2(0., world0.w)) * uScreen.xy * p.w; p.z -= .0012 * p.w; gl_Position = p; }`
const SIGNS = COMMON + /* glsl */`
in vec2 vP; flat in vec4 vTone; flat in vec4 vMore; flat in vec4 vSize; layout(location = 0) out vec4 outColor;
float box(vec2 p, vec2 b) { vec2 d = abs(p) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
float seg(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, e = b - a; return length(q - e * clamp(dot(q, e) / dot(e, e), 0., 1.)); }
/** The shapes of the formations, seen from above, front side up. */
float shape(int k, vec2 p) {
  if (k == 0) return box(p, vec2(.46, .46)) - .04;
  if (k == 1) return min(box(p - vec2(0, .14), vec2(.62, .11)), box(p + vec2(0, .2), vec2(.62, .11))) - .03;
  if (k == 2) return max(abs(p.x) * .9 + p.y * .52 - .32, -p.y - .52) - .03;
  if (k == 3) { float s = sin(p.y * 5.4) * .34; return abs(p.x - s) * .62 - .13 + max(0., abs(p.y) - .62); }
  if (k == 4) { vec2 q = vec2(abs(p.x), p.y); return seg(q, vec2(0, -.46), vec2(.56, .5)) - .14; }
  if (k == 5) return abs(length(p) - .44) - .13;
  if (k == 6) return min(max(abs(box(p, vec2(.44, .4)) - .02) - .09, -9.), length(p) - .17);
  if (k == 7) { vec2 q = abs(p); return min(length(p), length(q - vec2(.44, .4))) - .15; }
  if (k == 8) { float d = 9.; for (int i = 0; i < 4; i++) { float f = float(i); d = min(d, box(p - vec2(-.48 + f * .32, .36 - f * .24), vec2(.11, .15))); } return d - .02; }
  if (k == 9) return max(length(p + vec2(0, .1)) - .58, -(length(p + vec2(0, .5)) - .56));
  if (k == 10) return min(seg(vec2(abs(p.x), p.y), vec2(0, .3), vec2(.5, -.02)), seg(vec2(abs(p.x), p.y), vec2(0, -.2), vec2(.5, .02))) - .09; // lies in wait
  return min(seg(p, vec2(-.36, -.6), vec2(-.36, .56)) - .07, box(p - vec2(.1, .26), vec2(.42, .27))); // a white flag
}
void main() {
  float kind = vSize.z, a = 0.; vec2 size = vSize.xy, p = vP * size; vec3 c = vTone.rgb, o = vec3(0);
  if (kind < .5) { // a bar
    float d = box(p, size - 1.6) - 1.; a = smoothstep(.6, -.4, d); float share = vMore.x, in_ = smoothstep(.5, -.5, box(p, size - 2.4)); o = mix(vec3(.018, .014, .016), c * (p.y > 0. ? 1.12 : .82) * step(vP.x * .5 + .5, share) + vec3(.05, .045, .05) * step(share, vP.x * .5 + .5), in_); a *= .9; }
  else if (kind < 1.5) { // the badge of a block: its shape on a shield, and its courage as a rim that burns down
    vec2 q = vec2(abs(vP.x), vP.y); float d = max(max(q.x - .8, q.y - .84), q.x * .72 - q.y * .62 - .98 + .28 * q.x * q.x), px = 1. / size.x; a = smoothstep(px, -px, d);
    float turn = atan(vP.x, vP.y) / 6.2832 + .5, nerve = vMore.y, rim = smoothstep(-.2 - px, -.2 + px, d); vec3 field = c * (.8 + .3 * vP.y), gold = nerve > .6 ? vec3(.92, .74, .38) : nerve > .3 ? vec3(.95, .5, .16) : vec3(.86, .2, .12); float lit_ = step(abs(turn - .5) * 2., nerve);
    float s = shape(int(vMore.x + .5), vP / vec2(.72, .72) - vec2(0., .06)), ink = smoothstep(px * 1.6, -px * 1.6, s); o = mix(field, vec3(.98, .95, .86), ink); o = mix(o, mix(vec3(.05, .045, .05), gold, lit_), rim);
    if (vMore.z > .5) { float tick = step(length(vP - vec2(.0, -.62)), .1) + step(length(vP - vec2(-.2, -.52)), .1) + step(length(vP - vec2(.2, -.52)), .1); o = mix(o, vec3(1., .86, .5), min(1., tick)); } }
  else { vec2 q = vec2(abs(vP.x), vP.y); float d = max(q.x * .82 - (q.y + .82) * .52, q.y - .52); a = smoothstep(.04, -.02, d); o = mix(vec3(.02, .015, .02), c, smoothstep(-.08, -.16, d)); }
  a *= vTone.a; outColor = vec4(o * a, a);
}`

const PLAN = rgb('#ffe3a6', 1.25), PATH_ = rgb('#cfe0f7', 1), TARGET = rgb('#d9583b', 1.35), REFUSED = rgb('#b9523f', 1.1), CLEAR = rgb('#cfe2fb', 1.15), DETOUR = rgb('#eab04e', 1.2), HORDE = rgb('#a4452f'), CROWN = rgb('#2f57a5'), HEALTH = rgb('#d8a24a'), HERO = rgb('#ffd98c', 1.2)
const STATES = { clear: CLEAR, detour: DETOUR, crushed: TARGET, no: REFUSED }
export const ICON: Record<Form, number> = { block: 0, line: 1, wedge: 2, snake: 3, vee: 4, circle: 5, turtle: 6, loose: 7, slant: 8, moon: 9 }

export class Marks {
  hint = noHint(); chosen = 0
  /** Whoever stands among the soldiers sees no arrows on the grass. */
  deep = false
  private readonly flat: Layer; private readonly signs: Layer; private readonly start: number[] = []; private readonly want: number[] = []; private roads = 0; private t = 0; private readonly screen = new Vector4()
  /** Where the hero has been sent, for a moment. */
  private goal: { x: number; z: number; t: number } | null = null
  constructor(scene: Scene, light: Light, private readonly battle: Battle, private readonly things: Things, private readonly traces: Traces) {
    this.flat = new Layer(scene, light, 'hints', QUAD, 1400, FLAT, PAINT, { mixed: true, order: 52 }); this.signs = new Layer(scene, light, 'badges', QUAD, 420, SIGN, SIGNS, { mixed: true, order: 84, uniforms: ['uScreen'] })
  }
  bar(x: number, high: number, z: number, share: number, c: Rgb, half: number, tall = 3.2, up = 0) { this.signs.push(x, high, z, up, half, tall, 0, 0, c[0], c[1], c[2], 1, share, 0, 0, 0) }
  private lay(kind: number, x: number, z: number, long: number, wide: number, dx: number, dz: number, c: Rgb, alpha: number, more = 0, turn = 0, share = 1.1, high = 0) { this.flat.push(x, z, long, wide, c[0], c[1], c[2], alpha, dx, dz, kind, more, high, turn, share, 0) }
  /** A dashed way from one spot to another. */
  private way(x0: number, z0: number, x1: number, z1: number, c: Rgb, alpha: number, wide = .13) { const dx = x1 - x0, dz = z1 - z0, d = Math.hypot(dx, dz); if (d > .6) this.lay(2, (x0 + x1) / 2, (z0 + z1) / 2, d / 2, wide, dx / d, dz / d, c, alpha) }
  ping(x: number, z: number) { this.goal = { x, z, t: 0 } }

  begin() { this.flat.begin(); this.signs.begin() }
  end(width: number, height: number) { this.signs.material.setVector4('uScreen', this.screen.set(2 / width, 2 / height, 0, 0) as Vector4); this.flat.end(); this.signs.end() }

  /** `metre` is how many pixels a metre covers, `share` runs from 0 to 1 between two steps of the battle. */
  frame(dt: number, t: number, metre: number, share: number) {
    const { battle: b, hint } = this; this.t = t; this.roads += ((hint.roads || b.phase === 'ready' ? 1 : 0) - this.roads) * Math.min(1, dt * 6 + .02)
    if (this.roads > .02) for (const r of b.roads) this.road(r, this.roads, false)
    for (const { gate } of b.raids) this.road(b.way(gate), .55 + .45 * Math.sin(t * 7), true, gate >= b.roads.length ? 99 : 9)
    this.orders(); if (!this.deep) this.feats(); this.blocks(metre); this.hero(dt, share)
    if (hint.ghost) this.ghost(hint.ghost); if (hint.trap) this.trap(hint.trap); if (hint.sign) this.sign(hint.sign); if (hint.plan) this.plan(hint.plan); else if (hint.eye?.count) this.frameOf(hint.eye)
    for (const p of hint.planned) { this.things.put('wall', hint.grade + 1, 0, stand({ x: p.x, z: p.z, yaw: Works.turn(p), flash: p.state === 'no' ? 0 : .12, wear: p.state === 'no' ? .7 : 0, rise: 1.1 }), 1.9); this.lay(4, p.x, p.z, 1.02, .52, p.c, p.s, STATES[p.state], .85) }
  }
  private road(r: Route, alpha: number, hot: boolean, most = 999) { for (let i = 2, n = 0; i < r.n - 3 && n < most; i += 3, n++) { const k = Math.min(r.n - 1, i + 2), dx = r.x[k] - r.x[i], dz = r.z[k] - r.z[i], d = Math.hypot(dx, dz) || 1, wave = .5 + .5 * Math.sin(i * .42 - this.t * 5); this.lay(1, r.x[i], r.z[i], .62, .74, dx / d, dz / d, hot ? TARGET : HERO, alpha * (.24 + .62 * wave)) } }

  /** Where the camps' troops are meant to stand, and what has been called for. */
  private orders() {
    const { battle: b, things, traces, t } = this
    for (const o of b.buildings) {
      if (!o.camp || o.id !== this.chosen) continue
      const at = o.flag ?? o.post; if (!at) continue
      const c = rgb(STANCE_PLANS[b.stanceOf(o)].tint, 1.1); this.way(o.x, o.z, at.x, at.z, c, .75); traces.ring(CHOSEN, at.x, at.z, 2.6, c, .9); things.put('post', 1, 0, stand({ x: at.x, z: at.z, yaw: -.3 }), 2)
      if (o.post) { const { gapF, gapR, r } = UNITS[o.camp.unit]; this.dots(o.post, 'block', o.post.files * o.post.rows, gapF, gapR, r, c, .4, false, o.post.files) }
    }
    const f = b.focus; if (f) { const c = rgb(COMMAND_PLANS.focus.tint, 1.25); traces.ring(AIM, f.x, f.z, f.r, c, .75 + .25 * Math.sin(t * 9)); things.put('post', 1, 0, stand({ x: f.x, z: f.z, size: 1.2, yaw: t * .5 }), 2.4) }
  }
  /** What a manoeuvre under way is drawing on the field. */
  private feats() {
    const { t } = this
    for (const f of this.battle.feats) {
      const own = f.side === 1, c = own ? f.kind === 'moon' ? rgb('#8fbdf5', 1.2) : L_GOLD : rgb('#d0603f', 1.1), a = own ? 1 : .8, d = Math.hypot(f.dx, f.dz) || 1, dx = f.dx / d, dz = f.dz / d
      if (f.kind === 'snake') { const x = f.cx || f.x, z = f.cz || f.z; if (f.r > 1) this.lay(6, x, z, f.r + .5, f.r + .5, 1, 0, c, a * (f.phase === 2 ? .95 : .6), f.phase === 2 ? .1 : 0, own ? 1.6 : -1.6) }
      else if (f.kind === 'wedge') { if (f.phase < 2) { const l = f.phase ? 4.5 : 3.4 + Math.sin(t * 6) * .4; this.lay(5, f.x + dx * (l + 1), f.z + dz * (l + 1), l, 1.5, dx, dz, c, a * .7) } }
      else if (f.kind === 'vee') { const open = f.phase === 2 ? .45 : .85; for (const s of [-1, 1]) { const u = Math.cos(open), v = Math.sin(open) * s, wx = dx * u - dz * v, wz = dz * u + dx * v; this.lay(5, f.x + wx * 6.5, f.z + wz * 6.5, 4.2, .9, wx, wz, c, a * .55) } }
      else this.lay(6, f.x, f.z, f.r > 2 ? f.r + 1 : 6.5, f.r > 2 ? f.r + 1 : 6.5, dx, dz, c, a * .75, .05, .3, .42)
    }
  }
  private readonly at = { x: 0, z: 0 }
  private blocks(metre: number) {
    const { battle: b, hint, signs, at } = this, big = Math.max(8.5, Math.min(14, 6 + metre * .36))
    for (const q of b.squads.list) {
      if (!q.count || q.enter) continue
      const { def } = q, own = q.side === 1, many = q.count >= 5 || def.big, fancy = q.form !== 'block' && q.form !== 'line' && q.form !== 'loose'
      if (def.kind === 'hero' || !many || !own && !hint.all && !fancy && !q.flee && q !== hint.eye || !own && !b.entered(q) || !own && q.flee && q.count < 9) continue
      const c = b.squads.centre(q); at.x = c.x; at.z = c.z
      const icon = q.flee ? 11 : q.lurks ? 10 : ICON[q.form], tone = own ? CROWN : HORDE, y = (def.y ?? 0) + def.height + (def.big ? 1.6 : 1.5)
      signs.push(at.x, y, at.z, big, big, big * 1.12, 1, 0, tone[0], tone[1], tone[2], own ? .96 : .86, icon, Math.max(0, Math.min(1, q.nerve)), q.trio ? 1 : 0, 0)
    }
    const { crowd: c } = b
    for (let i = 0; i < c.n; i++) if (c.alive[i] && c.def[i].big && c.hp[i] < c.maxHp[i] - .5) { const d = c.def[i]; this.bar(c.x[i], (d.y ?? 0) + d.height * (c.act[i] === DOWN && !d.air ? .4 : 1) + .7, c.z[i], c.hp[i] / c.maxHp[i], c.layer[i] & 1 ? rgb('#6d9fe6') : rgb('#d0683f'), Math.max(12, Math.min(34, d.r * metre * .95)), 3.4) }
  }
  private hero(dt: number, share: number) {
    const { battle: { hero: h, crowd: c }, traces, t } = this; if (h.i < 0) { this.goal = null; return }
    const x = c.px[h.i] + (c.x[h.i] - c.px[h.i]) * share, z = c.pz[h.i] + (c.z[h.i] - c.pz[h.i]) * share; traces.ring(CHOSEN, x, z, .95 + .05 * Math.sin(t * 4), HERO, .95); if (h.hp < h.max - 1) this.bar(x, 2.3, z, h.hp / h.max, HEALTH, 17, 3.4)
    const g = this.goal; if (!g) return
    if (h.route) { this.way(x, z, g.x, g.z, HERO, .5, .1); traces.ring(CHOSEN, g.x, g.z, .55 + .1 * Math.sin(t * 7), HERO, .9); g.t = 0 } else if ((g.t += dt) > .5) this.goal = null
  }

  // ---- plans ------------------------------------------------------------------------------------------------------------
  private ghost(g: NonNullable<Hint['ghost']>) {
    const { things, traces } = this, plan = planOf(g.kind), c = STATES[g.state], half = plan.size / 2, ok = g.state === 'clear' || g.state === 'detour', turn = g.turn ?? 0, tower = plan.size === 3
    things.put(g.kind, 1, 0, stand({ x: g.x, z: g.z, yaw: tower ? 0 : yawOf(turn), aim: tower ? yawOf(turn) : 0, flash: ok ? .1 : 0, wear: ok ? 0 : .8, power: .6 }), 4)
    this.lay(3, g.x, g.z, half + .25, half + .25, 0, 1, c, 1); if (g.range) traces.ring(REACH, g.x, g.z, g.range, ok ? rgb(plan.tint, 1.15) : c, 1)
  }
  private trap(m: NonNullable<Hint['trap']>) { const k = MINES.indexOf(m.kind); this.things.put('mine', k + 1, 0, stand({ x: m.x, z: m.z, y: .15 + .1 * Math.sin(this.t * 4), power: 1, wear: m.ok ? 0 : .7 }), .8); this.lay(3, m.x, m.z, .8, .8, 0, 1, m.ok ? CLEAR : REFUSED, .9) }
  private sign(s: NonNullable<Hint['sign']>) {
    const { battle: b, things, traces } = this, c = s.ok ? s.kind === 'flag' ? CLEAR : rgb(COMMAND_PLANS[s.kind].tint, 1.2) : REFUSED
    if (s.kind !== 'drums') { traces.ring(AIM, s.x, s.z, Math.max(1.4, s.r), c, .95); things.put('post', 1, 0, stand({ x: s.x, z: s.z, size: 1.1, yaw: -.3 }), 2.4) }
    if (s.from) this.way(s.from.x, s.from.z, s.x, s.z, c, .8)
    if (s.kind === 'focus') for (const o of b.buildings) if (o.tower && o.raise <= 0 && Math.hypot(o.x - s.x, o.z - s.z) < o.tower.range + s.r) this.way(o.x, o.z, s.x, s.z, c, .5, .1)
  }
  /** Every single soldier of a block, where he would stand. */
  private dots(at: { x: number; z: number; dx: number; dz: number }, form: Form, n: number, gapF: number, gapR: number, r: number, c: Rgb, alpha: number, trio: boolean, files: number) {
    const { start, want } = this, plan = FORM_PLANS[form], gf = gapF * plan.gapF, gr = gapR * plan.gapR, rx = -at.dz, rz = at.dx, size = Math.max(.3, r * 1.12); draw(form, files, n, gf, gr, 1, start, want, trio)
    const depth = new Array<number>(files).fill(0); for (let k = 0; k < n; k++) { let lo = 0; for (let f = 1; f < files; f++) if (depth[f] - want[f] < depth[lo] - want[lo] - 1e-6) lo = f; const d = depth[lo]++, u = (lo - (files - 1) / 2) * gf, back = start[lo] + d * gr; this.lay(0, at.x + rx * u - at.dx * back, at.z + rz * u - at.dz * back, size, size, at.dx, at.dz, c, alpha) }
  }
  private frameOf(o: Squad) { const m = this.battle.squads.centre(o), l = Math.hypot(o.dx, o.dz) || 1; this.lay(3, m.x, m.z, o.len / 2 + .8, o.hw + .8, o.dx / l, o.dz / l, TARGET, 1) }
  private troop(s: Spot, q: Squad, c: Rgb, alpha: number) { this.dots(s, s.form, q.count, q.def.gapF, q.def.gapR, q.def.r, c, alpha, q.trio, s.form === 'block' ? q.files : filesOf(s.form, q.count, q.def, 24, q.trio)) }
  private plan(p: Foresight) {
    const { battle: b, traces } = this, ok = !p.why, c = ok ? PLAN : REFUSED, S = b.squads
    if (p.target) this.frameOf(p.target)
    if (p.why) { traces.ring(AIM, p.x, p.z, 3, REFUSED, .9); return }
    p.squads.forEach((q, k) => { const from = S.centre(q), s = p.spots[k]; if (s) { this.way(from.x, from.z, s.x, s.z, PATH_, .55, .11); this.troop(s, q, c, .95) } else this.way(from.x, from.z, p.x, p.z, PATH_, .55, .11); traces.ring(CHOSEN, from.x, from.z, Math.max(1.2, q.hw * .8), PATH_, .6) })
    if (p.kind === 'snake') {
      // The snake lies round its prey in as many coils as it is long.
      let left = p.heads, r = p.r, coil = 0; while (left > 0 && coil < 4) { const n = Math.min(left, Math.floor(r * Math.PI * 2 / .92)), all = Math.max(n, Math.floor(r * Math.PI * 2 / .92)); for (let k = 0; k < n; k++) { const a = k / all * Math.PI * 2 + this.t * .16 * (coil % 2 ? -1 : 1), x = Math.cos(a), z = Math.sin(a); this.lay(0, p.x + x * r, p.z + z * r, .36, .36, -x, -z, c, .95) } left -= n; r += .95; coil++ }
      this.lay(6, p.x, p.z, p.r + coil * .95 + .6, p.r + coil * .95 + .6, 1, 0, L_GOLD, .7, .04, 1.4)
    } else if (p.kind === 'wedge') this.lay(5, p.x + p.dx * 6, p.z + p.dz * 6, 4.4, 1.5, p.dx, p.dz, L_GOLD, .85)
    else if (p.kind === 'vee') for (const s of [-1, 1]) { const u = Math.cos(.8), v = Math.sin(.8) * s, wx = p.dx * u - p.dz * v, wz = p.dz * u + p.dx * v; this.lay(5, p.x + wx * 8, p.z + wz * 8, 3.4, .95, wx, wz, L_GOLD, .7) }
    else this.lay(6, p.x, p.z, 8, 8, p.dx, p.dz, rgb('#9fc6f7', 1.2), .8, .04, .3, .42)
  }
  dispose() { this.flat.dispose(); this.signs.dispose() }
}
