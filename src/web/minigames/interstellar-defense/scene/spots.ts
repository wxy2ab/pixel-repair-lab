// The marks of a task on the field: a ring on the ground around whatever it is about, and a small sign above it. Every kind has a
// shape of its own, so nobody has to tell colours apart, and both say how it stands and how far it has got. The list comes anew eight
// times a second; here everything glides from what was to what is, and whoever walks is followed as smoothly as he walks.
import type { Scene } from '@babylonjs/core/scene'
import { HEIGHT, RADIUS } from '../content'
import { LIVING, type Crowd } from '../crowd'
import type { Spot } from '../missions/kit'
import { Layer, QUAD } from './layer'
import { COMMON, type Light } from './shade'

export type SpotKind = Spot['kind']
/** Colour and outline of every kind, for pages and small maps too: a path on a 24 by 24 grid that wants to be filled. */
export const MARKS: Readonly<Record<SpotKind, { color: string; path: string }>> = {
  guard: { color: '#8fd0e8', path: 'M12 2.500 4.500 5.200v6.300c0 4.800 3.100 8.100 7.500 10 4.400-1.900 7.500-5.200 7.500-10V5.200Z' },
  target: { color: '#f2937f', path: 'M12 1.500 22.500 12 12 22.500 1.500 12Z' },
  take: { color: '#f0cf80', path: 'M4 2h2.600v1.200H21l-3.600 5L21 13.200H6.600V22H4Z' },
  way: { color: '#f0cf80', path: 'M3 5l9 7 9-7v4.500l-9 7-9-7ZM3 12l9 7 9-7v3.500l-9 7-9-7Z' },
  danger: { color: '#f2ae5c', path: 'M12 2 23 21.500H1Z' },
  lamp: { color: '#f8e6b2', path: 'M12 1.500c1 4 6 6.500 6 12a6 6 0 0 1-12 0c0-5.500 5-8 6-12Z' },
}
/** The same for spots that differ only in a shape of their own, by the name of the shape. */
export const FIGURES: Readonly<Record<string, string>> = {
  circle: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 4a5 5 0 1 1 0 10 5 5 0 0 1 0-10Z', triangle: 'M12 2 23 21H1Zm0 7.200L7.600 17h8.800Z', square: 'M3 3h18v18H3Zm4 4v10h10V7Z',
}
/** What has been lost. */
export const LOST_COLOR = '#8d95a8'
const KINDS: readonly SpotKind[] = ['guard', 'target', 'take', 'way', 'danger', 'lamp'], ROUND = Object.keys(FIGURES)
/** The shape a spot has for its sign: whatever the task says, or else that of the tower or the harbour light that stands there. */
export const glyphOf = ({ glyph, look, form }: Spot) => glyph && FIGURES[glyph] ? glyph : form && (look === 'echo' || look === 'marker') ? ROUND[form - 1] : undefined
const linear = (hex: string): [number, number, number] => { const n = parseInt(hex.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => (v / 255) ** 2.2) as [number, number, number] }
const TONES = KINDS.map(kind => linear(MARKS[kind].color)), ASH = linear(LOST_COLOR)

const INSTANCE = 'in vec3 position; in vec4 world0; in vec4 world1; in vec4 world2; in vec4 world3; uniform mat4 viewProjection;\n'
/** The same colours with and without after-effects: neither brighter than paper, so nothing of it glares. */
const OUT = /* glsl */`
layout(location = 0) out vec4 outColor;
void show(vec3 c, float a) {
  #ifdef DIRECT
  c = pow(clamp(c, 0., 1.), vec3(1. / 2.2));
  #endif
  outColor = vec4(c * a, a);
}
`
const RING_VERTEX = COMMON + INSTANCE + /* glsl */`
out vec2 vP; flat out vec4 vTone; flat out vec4 vState; flat out vec4 vMore; flat out float vR;
void main() { float r = world0.w; vP = position.xy * (r * 1.12 + 1.2); vTone = world1; vState = world2; vMore = world3; vR = r; gl_Position = viewProjection * vec4(world0.x + vP.x, world0.y, world0.z + vP.y, 1.); }`
const RING = COMMON + /* glsl */`
in vec2 vP; flat in vec4 vTone; flat in vec4 vState; flat in vec4 vMore; flat in float vR; ${OUT}
float px;
float line(float d, float w) { return smoothstep(w + px, w - px * .3, abs(d)); }
void main() {
  // How wide a line has to be is a matter of the screen, not of the field.
  px = max(fwidth(vP.x), fwidth(vP.y)); float r = length(vP), R = vR; if (r > R * 1.12 + 1.2) discard;
  float kind = vTone.w, on = vState.x, won = vState.y, dead = vState.z, fade = vState.w, share = vMore.x, ready = vMore.y, a = atan(vP.y, vP.x), t = fract((a + 1.5708 - vMore.z) / 6.2832), w = max(.085, px * .95), d = r - R, around = 6.2832 * R;
  if (vMore.w > .5) {
    // A line across the road, hatched on the side they come from, with a post at either end.
    float c = cos(vMore.z), s = sin(vMore.z), along = vP.x * c + vP.y * s, over = abs(vP.y * c - vP.x * s), here = smoothstep(R, R - px * 2., over), stripe = smoothstep(.5 - px * .5, .5 + px * .5, abs(fract((vP.y * c - vP.x * s - along) * .42 + uTime * .05) - .5) * 2.);
    float mark = max(max(line(along, w * 1.4) * here, stripe * smoothstep(-1.9, -.1, along) * step(along, 0.) * here * .5), line(length(vec2(along, over - R)) - .5, w * 1.2)), cover = clamp(mark * (.5 + .5 * on) * (1. - .45 * max(won, dead)), 0., 1.) * fade * .92; if (cover < .004) discard;
    show(vTone.rgb, cover); return;
  }
  float edge = line(d, w), cut = 1., inside = 0., many = max(6., floor(around / 2.6));
  // Dashes creep around while something is going on; whatever is over lies still.
  float dash = smoothstep(.62, .56, abs(fract(a / 6.2832 * many + uTime * .05 * many / 12.) - .5) * 2.);
  if (kind < .5) cut = mix(dash, 1., .0 + .9 * on);
  else if (kind < 1.5) { float q = abs(fract(a / 6.2832 * 4. + uTime * .02) - .5) * 2.; cut = smoothstep(.93, .9, q); inside = smoothstep(.06, .03, 1. - q) * step(R * .74, r) * step(r, R + w) * .9; }
  else if (kind < 2.5) { cut = dash; inside = smoothstep(R * .7, R, r) * step(r, R) * .14; }
  else if (kind < 3.5) {
    // Arrows that point to where one has to go.
    float n = max(8., floor(around / 2.2)), x = (fract(a / 6.2832 * n) - .5) * around / n, y = R - r - .55 + .22 * sin(uTime * 1.3) * on; inside = line(y - abs(x) * .85 - .1, w * 1.15) * step(abs(x), .5); cut = .0;
    edge = max(edge * .55, 0.); cut = 1.;
  }
  else if (kind < 4.5) { float band = clamp(R * .16, .5, 1.3), stripe = smoothstep(.5 - px * .5, .5 + px * .5, abs(fract((vP.x + vP.y) * .5 + uTime * .06) - .5) * 2.); inside = stripe * smoothstep(R - band, R, r) * step(r, R) * .42; }
  else { inside = line(r - R * .82, w * .6) * .6 + smoothstep(R, 0., r) * .1 * on; }
  float glow = edge * cut * (.42 + .5 * on) + inside * (.45 + .55 * on);
  // How far it has got, clockwise from the top of the picture.
  if (share >= 0.) { float track = line(r - R - .42 - w, w * 1.5); glow = max(glow, track * (.16 + .84 * step(t, share)) * (1. - dead)); }
  glow = mix(glow, edge * .62, won); glow = mix(glow, edge * .5 * smoothstep(.62, .56, abs(fract(a / 6.2832 * 4.) - .5) * 2.), dead);
  // An order waits for the player: one wide ring that breathes.
  glow += ready * (1. - dead) * line(r - R - 1. - .12 * sin(uTime * 1.6), w * .8) * (.42 + .25 * sin(uTime * 1.6));
  float cover = clamp(glow, 0., 1.) * fade * .9; if (cover < .004) discard;
  show(vTone.rgb, cover);
}`
const SIGN_VERTEX = COMMON + INSTANCE + /* glsl */`
uniform vec4 uScreen; out vec2 vP; flat out vec4 vTone; flat out vec4 vState; flat out vec4 vMore;
void main() { vec4 p = viewProjection * vec4(world0.xyz, 1.); vP = position.xy * 1.5; vTone = world1; vState = world2; vMore = world3; p.xy += (vP * world3.x + vec2(0., world0.w)) * uScreen.xy * p.w; p.z = -.96 * p.w; gl_Position = p; }`
const SIGN = COMMON + /* glsl */`
in vec2 vP; flat in vec4 vTone; flat in vec4 vState; flat in vec4 vMore; ${OUT}
float box(vec2 p, vec2 b) { vec2 d = abs(p) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
float bar(vec2 p, vec2 a, vec2 b, float w) { vec2 q = p - a, e = b - a; return length(q - e * clamp(dot(q, e) / dot(e, e), 0., 1.)) - w; }
/** How far outside the shape of a kind a point lies. */
float glyph(float kind, vec2 p) {
  float x = abs(p.x);
  if (kind < .5) return max(max(x - .5, p.y - .6 + x * .24), max(length(p - vec2(-.42, .06)), length(p - vec2(.42, .06))) - .92);
  if (kind < 1.5) { float d = x + abs(p.y); return min(max(d - .78, .5 - d) * .7071, d * .7071 - .17); }
  if (kind < 2.5) { float cloth = max(abs(p.y - .27 - .05 * sin(p.x * 5.)) - .33, max(-.4 - p.x, p.x - .62 + .26 * (1. - min(1., abs(p.y - .27) / .33)))); return min(box(p - vec2(-.42, 0.), vec2(.065, .68)), cloth); }
  if (kind < 3.5) { float v = min(abs(p.y - x * .8 + .02), abs(p.y - x * .8 + .46)) - .13; return max(v, x - .56); }
  if (kind < 4.5) { float d = max(-p.y - .5, x * .866 + p.y * .5 - .36); return max(d, -min(box(p - vec2(0., .02), vec2(.075, .2)), length(p - vec2(0., -.34)) - .09)); }
  if (kind > 5.5) {
    if (kind < 6.5) return abs(length(p) - .43) - .15;
    if (kind < 7.5) { float d = max(-p.y - .42, x * .866 + p.y * .5 - .39); return max(d, -d - .27); }
    float d = max(x, abs(p.y)) - .53; return max(d, -d - .27);
  }
  vec2 q = p + vec2(0., .2); float drop = q.y < 0. ? length(q) - .42 : max(length(q - vec2(-.62, -.02)), length(q - vec2(.62, -.02))) - 1.04; return max(drop, -(length((p + vec2(0., .24)) * vec2(1.35, 1.)) - .17));
}
void main() {
  float e = fwidth(vP.x), r = length(vP), kind = vTone.w, on = vState.x, won = vState.y, dead = vState.z, fade = vState.w, share = vMore.y, ready = vMore.z, low = vMore.w, t = fract(atan(vP.x, vP.y) / 6.2832);
  vec3 tone = vTone.rgb, ink = vec3(.006, .009, .02), c = ink; float a = 0.;
  // A small tip leads down to what it is about.
  float tip = max(-vP.y - 1.36, abs(vP.x) * .8 + (-vP.y - 1.36) * .62), foot = smoothstep(e, -e, max(tip, vP.y + .9)); c = mix(c, tone * .8, foot); a = max(a, foot * .95);
  float plate = smoothstep(e, -e, r - 1.04); c = mix(c, ink, plate); a = max(a, plate * .86);
  // Around the plate runs what has been done, or what is left.
  float track = smoothstep(e, -e, abs(r - .92) - .085), full = share < 0. ? .72 : step(t, share); vec3 gauge = mix(tone, vec3(.86, .3, .16), low); c = mix(c, share < 0. ? tone * .72 : mix(tone * .2, gauge, full), track * (1. - dead * .5));
  float shape = smoothstep(e, -e, glyph(kind, vP / .86)); c = mix(c, tone * mix(.62, 1., on), shape * (1. - won * .25));
  // Done and lost have a badge at the lower right.
  float over = max(won, dead); if (over > .02) { vec2 q = (vP - vec2(.72, -.7)) / .46; float disc = smoothstep(e * 2.2, -e * 2.2, length(q) - 1.), sign = dead > won ? min(bar(q, vec2(-.42), vec2(.42), .13), bar(q, vec2(-.42, .42), vec2(.42, -.42), .13)) : min(bar(q, vec2(-.46, .02), vec2(-.12, -.36), .13), bar(q, vec2(-.12, -.36), vec2(.5, .4), .13)); c = mix(c, dead > won ? vec3(.2, .22, .27) : vec3(.78, .74, .58), disc * over); c = mix(c, dead > won ? vec3(.8, .82, .88) : ink, smoothstep(e * 2.2, -e * 2.2, sign) * over); a = max(a, disc * over); }
  float halo = ready * (1. - over) * smoothstep(1.42, 1.02, r) * step(1.02, r) * (.34 + .16 * sin(uTime * 1.6)); c = mix(c, tone, halo * (1. - a)); a = max(a, halo);
  a *= fade * mix(.72, 1., max(on, over)); if (a < .004) discard;
  show(c, a);
}`

/** White lamps on a cable around somebody in the air: each a small ball with a soft light about it, and under them the ring they hang on. */
const LAMP_VERTEX = COMMON + INSTANCE + /* glsl */`
out vec2 vP; flat out vec4 vMore;
void main() {
  vec3 at = world0.xyz, to = uEye - at; float far = length(to); to /= far; vec3 s = normalize(cross(vec3(0, 1, 0), to)); vP = position.xy; vMore = world1;
  // From far above a lamp is a point of light, and has to stay one.
  float wide = max(world0.w, far * .0052); vec3 p = world1.x > .5 ? at + vec3(position.x, 0., position.y) * world0.w : at + (s * position.x + cross(to, s) * position.y) * wide; gl_Position = viewProjection * vec4(p, 1.);
}`
const LAMPS = COMMON + /* glsl */`
in vec2 vP; flat in vec4 vMore; layout(location = 0) out vec4 outColor;
void main() {
  float r = length(vP), fade = vMore.y, e = fwidth(r); if (r > 1.) discard;
  if (vMore.x > .5) { float cable = smoothstep(.018 + e, .018 - e * .3, abs(r - .93)) * fade; outColor = vec4(whole(uSkyColor * .16) * cable, cable) * .85; return; }
  // A small bulb, brightest in its middle, and a soft light about it that ends before it could smear.
  float ball = smoothstep(.2 + e, .2 - e, r), d = 1. - r, bulb = 1. - min(1., r / .2); outColor = vec4(whole(mix(vec3(.66, .62, .52), vec3(1.02, .99, .92), sqrt(bulb))) * ball * fade + finished(vec3(1., .95, .84) * d * d * d * .3 * fade), ball * fade);
}`

/** What the marks have to know about the picture they stand in. */
export interface Scenery {
  crowd: Crowd
  /** From 0 to 1 between the last two steps, and the seconds since the last picture. */
  share: number; real: number; now: number
  /** How much larger than life bodies are drawn, so that they can be made out from far above. */
  grow: number
  /** Which way the picture is turned, and how it looks: signs are for the commander and for the drone, not for a flight. */
  yaw: number; deep: boolean; hidden: boolean
  /** Pixels a metre covers at a spot, 0 behind the camera. */
  metreAt(x: number, y: number, high: number): number
  /** How high whatever stands there reaches. */
  heightOf(spot: Spot): number
}
interface Mark { spot: Spot; x: number; y: number; high: number; on: number; won: number; dead: number; share: number; ready: number; fade: number; leaving: boolean; tone: [number, number, number]; low: number; size: number }
/** Signs are this wide to either side, in pixels: smaller where the whole field is in the picture. */
const SMALL = 13, LARGE = 19
const glide = (from: number, to: number, by: number) => { const v = from + (to - from) * (1 - Math.exp(-by)); return Math.abs(to - v) < .003 ? to : v }

export class Spots {
  private rings: Layer | null = null; private signs: Layer | null = null; private lamps: Layer | null = null
  private readonly marks = new Map<string, Mark>()
  /** The list as it came last. */
  list: readonly Spot[] = []
  constructor(private readonly scene: Scene, private readonly light: Light) {}
  set(spots: readonly Spot[]) {
    this.list = spots
    for (const mark of this.marks.values()) mark.leaving = true
    for (const spot of spots) {
      const mark = this.marks.get(spot.key)
      // A place that jumps far away is another place: it does not fly over the field.
      if (mark && Math.hypot(mark.spot.x - spot.x, mark.spot.y - spot.y) < 14) { mark.spot = spot; mark.leaving = false; continue }
      const state = spot.state ?? 'active'
      this.marks.set(spot.key, { spot, x: spot.x, y: spot.y, high: -1, on: Number(state === 'active'), won: Number(state === 'done'), dead: Number(state === 'lost'), share: spot.share ?? 0, ready: 0, fade: 0, leaving: false, tone: [...TONES[KINDS.indexOf(spot.kind)]], low: 0, size: LARGE })
    }
  }
  draw({ crowd, share, real, now, grow, yaw, deep, hidden, metreAt, heightOf }: Scenery) {
    const { marks } = this; this.lamps?.begin()
    if (!marks.size) { this.rings?.begin(); this.rings?.end(); this.signs?.begin(); this.signs?.end(); this.lamps?.end(); return }
    // Made with the first list, so battles without a task know nothing of them.
    const rings = this.rings ??= new Layer(this.scene, this.light, 'rings of a task', QUAD, 48, RING_VERTEX, RING, { mixed: true, order: 9 }), signs = this.signs ??= new Layer(this.scene, this.light, 'signs of a task', QUAD, 48, SIGN_VERTEX, SIGN, { mixed: true, order: 78, uniforms: ['uScreen'] })
    rings.begin(); signs.begin()
    for (const [key, mark] of marks) {
      const { spot } = mark, state = spot.state ?? 'active', kind = KINDS.indexOf(spot.kind)
      mark.fade = glide(mark.fade, mark.leaving ? 0 : 1, real * (mark.leaving ? 5 : 4)); if (mark.leaving && mark.fade < .01) { marks.delete(key); continue }
      mark.on = glide(mark.on, Number(state === 'active'), real * 4); mark.won = glide(mark.won, Number(state === 'done'), real * 4); mark.dead = glide(mark.dead, Number(state === 'lost'), real * 4)
      mark.ready = glide(mark.ready, Number(!!spot.act?.ready), real * 4); if (spot.share !== undefined) mark.share = glide(mark.share, Math.max(0, Math.min(1, spot.share)), real * 6)
      const own = spot.kind === 'guard', hurt = Number(own && spot.share !== undefined && spot.share < .35), goal = state === 'lost' ? ASH : TONES[kind]; mark.low = glide(mark.low, hurt, real * 4); for (let k = 0; k < 3; k++) mark.tone[k] = glide(mark.tone[k], goal[k], real * 4)
      let tall: number
      const i = spot.body ?? -1, near = i >= 0 && crowd.alive[i] === LIVING && Math.hypot(crowd.x[i] - spot.x, crowd.y[i] - spot.y) < 5
      if (near) { mark.x = crowd.px[i] + (crowd.x[i] - crowd.px[i]) * share; mark.y = crowd.py[i] + (crowd.y[i] - crowd.py[i]) * share; tall = crowd.pz[i] + (crowd.z[i] - crowd.pz[i]) * share + HEIGHT[crowd.type[i]]; if (spot.lamps) this.garland(mark.x, tall - HEIGHT[crowd.type[i]] * .62, mark.y, RADIUS[crowd.type[i]] * 1.3 * grow, spot.lamps, mark.fade, now) }
      else { mark.x = glide(mark.x, spot.x, real * 8); mark.y = glide(mark.y, spot.y, real * 8); tall = heightOf(spot) || 1.6 }
      mark.high = mark.high < 0 ? tall : glide(mark.high, tall, real * 6)
      const metre = metreAt(mark.x, mark.y, 0); if (!metre) continue
      const [r, g, b] = mark.tone, gauge = spot.share === undefined || state === 'done' || state === 'lost' ? -1 : mark.share, R = Math.max(1.2, spot.r + .35)
      rings.push(mark.x, .045, mark.y, R, r, g, b, kind, mark.on, mark.won, mark.dead, mark.fade, gauge, mark.ready, spot.line ?? yaw, Number(spot.line !== undefined))
      if (hidden) continue
      const over = metreAt(mark.x, mark.y, mark.high); if (!over || deep && over < 3.2) continue
      const size = mark.size = Math.max(deep ? 9 : SMALL, Math.min(LARGE, deep ? over * 1.1 : 10 + over * .55))
      signs.push(mark.x, mark.high + .5, mark.y, size * 1.5 + 2, r, g, b, glyphOf(spot) ? 6 + ROUND.indexOf(glyphOf(spot)!) : kind, mark.on, mark.won, mark.dead, mark.fade, size, gauge, mark.ready, mark.low)
    }
    rings.end(); signs.end(); this.lamps?.end()
  }
  /** A ring of lamps that turns slowly around whoever carries it. */
  private garland(x: number, high: number, y: number, r: number, many: number, fade: number, now: number) {
    const lamps = this.lamps ??= new Layer(this.scene, this.light, 'white lamps', QUAD, 48, LAMP_VERTEX, LAMPS, { mixed: true, order: 46 })
    lamps.push(x, high, y, r / .93, 1, fade, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0)
    for (let k = 0; k < many; k++) { const a = k / many * Math.PI * 2 + now * .16; lamps.push(x + Math.cos(a) * r, high - .06, y + Math.sin(a) * r, .56, 0, fade, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0) }
  }
  /** Sizes of the screen, for signs that stay as large as they are however close one comes. */
  set screen(value: import('@babylonjs/core/Maths/math.vector').Vector4) { this.signs?.material.setVector4('uScreen', value) }
  /** The task's place whose sign lies under a point of the screen. */
  at(sx: number, sy: number, project: (x: number, y: number, high: number) => readonly [number, number], spare = 5): Spot | null {
    let best: Spot | null = null, far = Infinity
    for (const { spot, x, y, high, size, leaving } of this.marks.values()) { if (leaving) continue; const [px, py] = project(x, y, high + .5), d = Math.hypot(px - sx, py - size * 1.5 - 2 - sy); if (d < size + spare && d < far) { far = d; best = spot } }
    return best
  }
  /** Where the sign of a place ends at the top of the screen, for a name that has to stand above it. */
  top(key: string, project: (x: number, y: number, high: number) => readonly [number, number]) { const mark = this.marks.get(key); return mark && mark.high >= 0 ? project(mark.x, mark.y, mark.high + .5)[1] - mark.size * 2.5 - 2 : null }
  dispose() { this.rings?.dispose(); this.signs?.dispose(); this.lamps?.dispose() }
}
