// Bodies of light: shields, blasts that open like a flower, pillars from the sky, whirlwinds, walls of fire, and the bars above heads.
import { Vector4 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import { ball, type Form, Layer, QUAD } from '../../interstellar-defense/scene/layer'
import { BURN, COMMON, type Daylight, VIVID } from './light'
import type { Rgb } from './strands'

export const SHIELD = 0, BLAST = 1, BUBBLE_ = 2, HUSH = 3, GLOBE = 4, FROSTED = 5, WAVE = 6, FIREBALL = 7
export const PILLAR = 0, TWISTER = 1, FENCE = 2, BLAZE = 3, GATE = 4, SPIN = 5, FALLS_ = 6, HALO = 7
const TUBE: Form = (() => { const position: number[] = [], index: number[] = [], n = 28, m = 8; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; position.push(Math.cos(a), j / m, Math.sin(a)) } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; index.push(a, b, a + 1, a + 1, b, b + 1) } return { position, index } })()
const HEAD = COMMON + /* glsl */`
in vec3 position; in vec4 world0; in vec4 world1; in vec4 world2; in vec4 world3; uniform mat4 viewProjection; out vec3 vP; out vec3 vWorld; out vec3 vN; flat out vec4 vTone; flat out vec4 vMore; flat out vec4 vOwn;
// world0 where, how large; world1 colour, strength; world2 kind, own number, share, height; world3 since when, how long, two numbers of its own
`
const BALL_VERTEX = HEAD + /* glsl */`void main() {
  float t = world2.z; if (world3.y > 0.) { t = (uTime - world3.x) / world3.y; if (t < 0. || t >= 1.) { gl_Position = vec4(0, 0, -2, 1); return; } }
  float kind = world2.x, r = world0.w, high = world2.w; if (kind == 1. || kind == 6. || kind == 7.) r *= 1. - pow(1. - t, 3.); if (kind == 0.) r *= 1. + .02 * sin(uTime * 3. + world2.y * 9.); vP = position; vN = normalize(position / vec3(1., high, 1.)); vWorld = world0.xyz + position * vec3(r, r * high, r); vTone = world1; vMore = vec4(kind, world2.y, t, r); vOwn = world3; gl_Position = viewProjection * vec4(vWorld, 1.);
}`
const BALL = COMMON + BURN + VIVID + /* glsl */`
in vec3 vP; in vec3 vWorld; in vec3 vN; flat in vec4 vTone; flat in vec4 vMore; flat in vec4 vOwn; uniform sampler2D uGrain; uniform sampler2D uCells; layout(location = 0) out vec4 outColor;
void main() {
  float kind = vMore.x, seed = vMore.y, t = vMore.z, a = vTone.a * smoothstep(1., 4.5, distance(uEye, vWorld)), glow = 0., cover = 0.; vec3 c = vTone.rgb, v = normalize(uEye - vWorld), n = normalize(vN); float facing = abs(dot(n, v)), rim = pow(1. - facing, 2.2); vec2 top = vP.xz / (1.25 + abs(vP.y)), uv = top * .9 + seed; vec4 g = texture(uGrain, uv * .55 + vec2(uTime * .02, -uTime * .03)), cell = texture(uCells, uv * .42);
  if (kind < .5) { vec2 p = top * 6.4, q = vec2(p.x * 1.1547, p.y + mod(floor(p.x * 1.1547), 2.) * .5), f = abs(fract(q) - .5); float d = abs(max(f.x * 1.5 + f.y, f.y * 2.) - 1.), lit_ = hash2(floor(q) + floor(uTime * 1.3)); glow = rim * 1.1 + smoothstep(.1, .02, d) * (.2 + rim * .6) + smoothstep(.86, 1., lit_) * .25 + .05 + smoothstep(.1, .0, vP.y) * .4; if (vOwn.z > 0.) { float hit = vOwn.z; glow += smoothstep(.14, .0, abs(vP.y - 1. + (1. - hit) * 1.6)) * hit * 1.4 + hit * .25; } }
  else if (kind < 1.5) { glow = (rim * 1.6 + smoothstep(.5, .75, g.r) * .8) * pow(1. - t, 1.7) * 1.3; c = mix(c, vec3(1.3), pow(1. - t, 6.) * .8); }
  else if (kind < 2.5) { vec3 bow = .5 + .5 * cos(6.283 * (rim * 1.4 + g.r * .6 + vec3(0, .33, .67))); glow = rim * .9 + .04; c = mix(c, bow * 1.2, .55); glow += smoothstep(.2, .05, length(vP.xy - vec2(-.45, .6))) * 1.2; }
  else if (kind < 3.5) { cover = (.34 + .3 * rim + .24 * (g.r - .5)) * a; glow = rim * .5 + smoothstep(.03, .0, abs(fract(vP.y * 3. - uTime * .25) - .5) - .02) * .22; }
  else if (kind < 4.5) { glow = pow(facing, 1.6) * .42 + rim * .5 + smoothstep(.55, .8, g.r) * .4; }
  else if (kind < 5.5) { glow = rim * .9 + smoothstep(.05, .0, cell.g) * .55 + .08; cover = (.12 + .3 * rim) * a; c = mix(c, vec3(.9, 1., 1.15), smoothstep(.08, .0, cell.g)); }
  else if (kind < 6.5) { glow = smoothstep(.55, 1., 1. - facing) * pow(1. - t, 1.5) * 1.5; }
  else { // A ball of fire that is torn to shreds from its rim.
    float s = noise(vP * 2.1 + vec3(seed * 9., -uTime * 1.6, seed * 5.)) * .48 + noise(vP * 5.2 + vec3(seed * 3., -uTime * 2.4, 0.)) * .32 + noise(vP * 12. + vec3(0., -uTime * 3.2, seed * 7.)) * .2, d = facing * .95 + (s - .5) * 1.5 - .12 - t * t * 1.25, k = smoothstep(.02, .3, d); if (k < .01) discard;
    float heat = clamp(d * .7 + (s - .5) * 2. + (1. - t) * .5 - .2, 0., 1.); outColor = vec4(finished(burning(c, heat)) * k * a, k * a * .88); return; }
  glow *= a; if (cover == 0.) cover = min(.5, glow * .3); c = vivid(c); outColor = vec4(finished(c * glow), min(.9, cover * (1. + 1.4 * uAir.z)));
}`
const TUBE_VERTEX = HEAD + /* glsl */`void main() {
  float t = world2.z; if (world3.y > 0.) { t = (uTime - world3.x) / world3.y; if (t < 0. || t >= 1.) { gl_Position = vec4(0, 0, -2, 1); return; } }
  float kind = world2.x, r = world0.w, high = world2.w, y = position.y; vec3 p = position; if (kind == 1.) { r *= .28 + y * y * .9 + .1 * sin(y * 9. - uTime * 7.); p.xz += vec2(sin(y * 5. + uTime * 4. + world2.y * 9.), cos(y * 4.3 + uTime * 3.4)) * .24 * y; } else if (kind == 0.) r *= world3.y > 0. ? smoothstep(0., .12, t) * (1. - .55 * smoothstep(.5, 1., t)) : 1.; else if (kind == 3.) r *= 1. - y * .35 + .08 * sin(y * 8. - uTime * 9.);
  vP = vec3(atan(position.z, position.x), y, 0.); vN = vec3(position.x, 0., position.z); vWorld = world0.xyz + vec3(p.x * r, y * high, p.z * r); vTone = world1; vMore = vec4(kind, world2.y, t, high); vOwn = world3; gl_Position = viewProjection * vec4(vWorld, 1.);
}`
const TUBES = COMMON + BURN + VIVID + /* glsl */`
in vec3 vP; in vec3 vWorld; in vec3 vN; flat in vec4 vTone; flat in vec4 vMore; flat in vec4 vOwn; uniform sampler2D uGrain; uniform sampler2D uCells; layout(location = 0) out vec4 outColor;
void main() {
  float kind = vMore.x, seed = vMore.y, t = vMore.z, y = vP.y, an = vP.x, a = vTone.a * smoothstep(.8, 3.5, distance(uEye, vWorld)), glow = 0., cover = 0.; vec3 c = vTone.rgb, v = normalize(uEye - vWorld); float facing = abs(dot(normalize(vN), normalize(vec3(v.x, 0., v.z) + 1e-4))), last = vOwn.y > 0. ? smoothstep(1., .6, t) : 1.;
  float strand = texture(uCells, vec2(an * .32 + seed, y * .14 - uTime * .22)).a; vec4 g = texture(uGrain, vec2(an * .32 + seed + uTime * .03, y * vMore.w * .1 - uTime * .35));
  if (kind < .5) { glow = (pow(facing, 2.4) * (.4 + .9 * strand) + pow(facing, 9.) * .7) * smoothstep(1., .15, y) * last; c = mix(c, vec3(1.2), pow(facing, 6.) * .5); }
  else if (kind < 1.5) {
    float turn = an * .31831 + y * 1.15 - uTime * 1.25 + seed, tw = texture(uGrain, vec2(turn, y * .32 - uTime * .16)).r * .6 + texture(uGrain, vec2(turn * 2. + .3, y * .9 - uTime * .3)).g * .4, edge = 1. - facing * .55, k = smoothstep(.34, .72, tw + edge * .22) * smoothstep(1., .72, y) * smoothstep(.0, .06, y);
    cover = k * a * .8 * last; outColor = vec4(finished(c * (.45 + .95 * smoothstep(.3, .8, tw)) * (uSkyColor * .75 + uSunColor * .45)) * cover, cover); return; }
  else if (kind < 2.5) { glow = (smoothstep(1., .0, y) * (.25 + .6 * strand) + smoothstep(.06, .0, abs(y - .96)) * .4) * last; }
  else if (kind < 3.5) { float heat = 1.15 - y * 1.25 + (g.r - .5) * 1.5; float k = smoothstep(.1, .3, heat) * last * a * (.4 + .6 * smoothstep(0., .5, facing)); outColor = vec4(finished(burning(c, heat * .85)) * k, k * .8); return; }
  else if (kind < 4.5) { float s = fract(y * 2.4 + an * .3183 - uTime * .6); glow = (smoothstep(.12, .0, abs(s - .5)) * .8 + strand * .3) * smoothstep(1., .5, y) * smoothstep(0., .1, y) * last; }
  else if (kind < 5.5) { float s = abs(fract(an * .4775 + y * .8 - uTime * 2.6) - .5); glow = smoothstep(.2, .0, s) * smoothstep(1., .6, y) * smoothstep(0., .2, y) * last; }
  else if (kind < 6.5) { cover = smoothstep(.4, .75, strand) * smoothstep(.0, .2, y) * smoothstep(1., .85, y) * a * .7 * last; outColor = vec4(finished(c * (uSkyColor + uSunColor * .4)) * cover, cover); return; }
  else { glow = smoothstep(0., .5, y) * smoothstep(1., .5, y) * (.7 + .5 * strand) * last; }
  glow *= a; if (cover == 0.) cover = min(.55, glow * .3); c = vivid(c); outColor = vec4(finished(c * glow), min(.9, cover * (1. + 1.4 * uAir.z)));
}`

// ---- bars over heads -------------------------------------------------------------------------------------
const SIGN_VERTEX = COMMON + /* glsl */`
in vec3 position; in vec4 world0; in vec4 world1; in vec4 world2; in vec4 world3; uniform mat4 viewProjection; uniform vec4 uFrame; out vec2 vP; flat out vec4 vTone; flat out vec4 vMore; flat out vec4 vOwn; flat out vec2 vSize;
void main() { // world0 where, half its width; world1 colour, what is lost; world2 kind, share, shield, how high; world3 rank, marks, fade, own
  vec4 at = viewProjection * vec4(world0.xyz, 1.); vec2 px = vec2(world0.w, world2.w) * uFrame.z / at.w; px = max(px, vec2(uFrame.w * 6., uFrame.w * 1.35)); px.y = min(px.y, uFrame.w * 4.5); vP = position.xy; vSize = px; vTone = world1; vMore = world2; vOwn = world3; gl_Position = vec4(at.xy + (position.xy * px * 2. / uFrame.xy) * at.w, 0., at.w); }`
const SIGNS = COMMON + /* glsl */`
in vec2 vP; flat in vec4 vTone; flat in vec4 vMore; flat in vec4 vOwn; flat in vec2 vSize; layout(location = 0) out vec4 outColor;
float box(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
void main() {
  vec2 p = vP * vSize; float kind = vMore.x, fade = vOwn.z, x = vP.x * .5 + .5, a = 0.; vec3 c = vec3(0);
  if (kind < .5) { float d = box(p, vSize - .5, vSize.y), e = box(p, vSize - 1.7, vSize.y - 1.2); a = smoothstep(.7, -.5, d) * .82; c = vec3(.045, .04, .05); float in_ = smoothstep(.5, -.5, e); vec3 full = vTone.rgb * (1.18 - .5 * smoothstep(1., -1., vP.y)); if (x < vMore.y) c = mix(c, full, in_); else if (x < vMore.y + vTone.a) c = mix(c, vec3(.95, .86, .7), in_ * .9); if (vMore.z > 0. && x < vMore.z && vP.y > .1) c = mix(c, vec3(.55, .8, 1.), in_ * .9); if (vOwn.y > 1.5) { float s = abs(fract(x * vOwn.y) - .5); c = mix(c, vec3(.03), smoothstep(.47, .49, s) * in_ * step(.02, x) * step(x, .98)); } a = max(a, in_); }
  else if (kind < 1.5) { float n = vOwn.x, i = floor(x * n), f = fract(x * n) - .5; vec2 q = vec2(abs(f) * 2., vP.y); float d = abs(q.y - .35 + q.x * .9); a = smoothstep(.42, .28, d) * step(q.x, .82); c = vTone.rgb * (1.1 - .3 * step(vP.y, 0.)); float o = smoothstep(.62, .42, d) * step(q.x, .92); c = mix(vec3(.05), c, a); a = max(a, o * .8); }
  a *= fade; if (a < .01) discard; outColor = vec4(c * a, a);
}`
export interface BallMore { share?: number; high?: number; own?: number; hit?: number }
export class Domes {
  private readonly balls: Layer; private readonly tubes: Layer; private readonly keptBalls: Layer; private readonly keptTubes: Layer; private readonly bars: Layer
  constructor(scene: Scene, light: Daylight) {
    const make = (name: string, form: Form, room: number, vertex: string, fragment: string, order: number) => { const l = new Layer(scene, light, name, form, room, vertex, fragment, { mixed: true, order, samplers: ['uGrain', 'uCells'] }); l.material.setTexture('uGrain', light.grain!).setTexture('uCells', light.cells!); return l }
    const globe = ball(light.quality > 1 ? 12 : 8, light.quality > 1 ? 28 : 18, -Math.PI / 2); this.balls = make('balls', globe, 90, BALL_VERTEX, BALL, 45); this.keptBalls = make('kept balls', globe, 90, BALL_VERTEX, BALL, 46); this.tubes = make('tubes', TUBE, 90, TUBE_VERTEX, TUBES, 47); this.keptTubes = make('kept tubes', TUBE, 110, TUBE_VERTEX, TUBES, 48)
    this.bars = new Layer(scene, light, 'bars', QUAD, 420, SIGN_VERTEX, SIGNS, { mixed: true, order: 90, uniforms: ['uFrame'] }); this.bars.material.disableDepthWrite = true; this.bars.material.depthFunction = 519
  }
  begin() { this.balls.begin(); this.tubes.begin(); this.bars.begin() }
  ball(kind: number, x: number, y: number, z: number, r: number, [cr, cg, cb]: Rgb, a = 1, { share = 0, high = 1, own = 0, hit = 0 }: BallMore = {}) { this.balls.push(x, y, z, r, cr, cg, cb, a, kind, own, share, high, 0, 0, hit, 0) }
  tube(kind: number, x: number, y: number, z: number, r: number, high: number, [cr, cg, cb]: Rgb, a = 1, own = 0) { this.tubes.push(x, y, z, r, cr, cg, cb, a, kind, own, 0, high, 0, 0, 0, 0) }
  keepBall(now: number, seconds: number, kind: number, x: number, y: number, z: number, r: number, [cr, cg, cb]: Rgb, a = 1, high = 1, late = 0) { this.keptBalls.keep(now + late + seconds, x, y, z, r, cr, cg, cb, a, kind, Math.random(), 0, high, now + late, seconds, 0, 0) }
  keepTube(now: number, seconds: number, kind: number, x: number, y: number, z: number, r: number, high: number, [cr, cg, cb]: Rgb, a = 1, late = 0) { this.keptTubes.keep(now + late + seconds, x, y, z, r, cr, cg, cb, a, kind, Math.random(), 0, high, now + late, seconds, 0, 0) }
  /** On the title page nobody counts: no bars, no marks of rank. */
  plain = false
  /** A bar above a head: `wide` half of its width in metres, `lost` the share that has just been lost, `marks` how many parts it has. */
  bar(x: number, y: number, z: number, wide: number, share: number, [cr, cg, cb]: Rgb, { lost = 0, shield = 0, high = .055, marks = 0, fade = 1 }: { lost?: number; shield?: number; high?: number; marks?: number; fade?: number } = {}) { if (!this.plain) this.bars.push(x, y, z, wide, cr, cg, cb, lost, 0, share, shield, high, 0, marks, fade, 0) }
  chevrons(x: number, y: number, z: number, many: number, [cr, cg, cb]: Rgb, size = .1) { this.bars.push(x, y, z, size * many, cr, cg, cb, 0, 1, 1, 0, size, many, 0, 1, 0) }
  /** `scale` is how many pixels a metre is at a distance of one metre, `ratio` how many pixels of the picture make one of the page. */
  end(now: number, width: number, height: number, scale: number, ratio: number) { this.balls.end(); this.tubes.end(); this.keptBalls.flush(now); this.keptTubes.flush(now); this.frame.set(width, height, scale, ratio); this.bars.material.setVector4('uFrame', this.frame); this.bars.end() }
  private readonly frame = new Vector4()
  dispose() { for (const l of [this.balls, this.tubes, this.keptBalls, this.keptTubes, this.bars]) l.dispose() }
}
