// What a wonder does to a stretch of road: it runs with lava, freezes, burns, is wrapped in fumes, falls away into a hole one can look
// down into, or a wave comes along it. All of that follows the bends of the road, so it is one ribbon that is laid out anew in every
// frame. The stretch an act would reach is drawn here as well, always above whoever lies or walks on it.
import { Buffer } from '@babylonjs/core/Buffers/buffer'
import type { Engine } from '@babylonjs/core/Engines/engine'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import { BURN, COMMON, type Daylight, LIGHT, VIVID } from '../scene/light'

export type Rgb = readonly [number, number, number]
/** A step along a road: where it is and which way the road goes there. */
export interface Step { x: number; z: number; dx: number; dz: number }
export const REACH = 0, MOLTEN = 1, STREAM = 2, WET = 3, HOLE = 4, FROZEN = 5, FUMES = 6, BLAZING = 7, SUNLIT = 8, ROOTED = 9, CHARRED = 10
/** The round ones. */
export const ICEHOLE = 20, SPOT = 21, CIRCLE = 22, SWELL = 30
/** What one sees at the bottom of a hole. */
export const DOWN = { water: 0, lava: 1, sky: 2, earth: 3 } as const

const VERTEX = COMMON + /* glsl */`
in vec3 position; in vec4 tone; in vec4 run; in vec4 more; uniform mat4 viewProjection; out vec4 vTone; out vec4 vRun; out vec4 vMore; out vec3 vWorld;
void main() {
  vTone = tone; vRun = run; vMore = more; vWorld = position; gl_Position = viewProjection * vec4(position, 1.);
  // A warning is drawn where it lies, but as deep as if it hung half a metre nearer: nobody who lies on it can hide it.
  if (run.z < .5 || (run.z > 21.5 && run.z < 22.5)) { vec4 near = viewProjection * vec4(position + normalize(uEye - position) * .55, 1.); gl_Position.z = near.z / near.w * gl_Position.w; }
}`
const HEAD = /* glsl */`
in vec4 vTone; in vec4 vRun; in vec4 vMore; in vec3 vWorld;
const vec3 LAVA_DEEP = vec3(.55, .042, .004), LAVA_BRIGHT = vec3(1., .33, .03), LAVA_GLINT = vec3(1., .77, .33);
`
const FRAGMENT = LIGHT + BURN + VIVID + HEAD + /* glsl */`
/** How far inside the ribbon a spot is, in metres: its banks are uneven and its ends are round. */
float inside(float s, float u, vec2 p, float rough) {
  float w = vRun.w, end = vMore.y - abs(s - vMore.x * .5), e = end < w ? w - length(vec2(w - end, u * w)) : w * (1. - abs(u));
  return e + (texture(uGrain, p * .17).r - .5) * rough;
}
/** The same for something round, whose place is told from -1 to 1. */
float within(vec2 q, vec2 p, float rough) { return vRun.w * (1. - length(q)) + (texture(uGrain, p * .23).r - .5) * rough; }
vec3 day(vec3 c) { return c * (uSkyColor * .7 + uSunColor * .32); }
/** Molten rock under a skin that breaks open; the crust is how much of it has gone hard. */
vec4 molten(vec2 q, float way, float e, float crust, vec3 v, float shade) {
  float t = uTime * .5, a0 = fract(t * .42), a1 = fract(t * .42 + .5), turn = abs(a0 * 2. - 1.); vec2 go = vec2(way, 0.) * 1.6;
  vec4 g = mix(texture(uGrain, q * .2 - go * a0 * .3), texture(uGrain, q * .2 + .37 - go * a1 * .3), turn), h = mix(texture(uGrain, q * .55 - go * a0 * .8), texture(uGrain, q * .55 + .61 - go * a1 * .8), turn), cell = mix(texture(uCells, q * .12 - go * a0 * .2), texture(uCells, q * .12 + .4 - go * a1 * .2), turn);
  float heat = smoothstep(.36, .02, cell.g + (h.r - .5) * .3) + smoothstep(.5, .76, g.r) * .9 * (1. - crust) + smoothstep(.4, .0, e) * .6 * (1. - crust * .7); heat = clamp(heat * (1. - crust * .45) + (.35 - crust * .5), 0., 1.4);
  vec3 skin = vec3(.024, .008, .005) * (.6 + .9 * h.r), hot = mix(LAVA_DEEP, LAVA_BRIGHT, smoothstep(.3, .95, heat)); hot = mix(hot, LAVA_GLINT, smoothstep(.95, 1.35, heat));
  return vec4(lit(skin, normalize(vec3((g.g - .5) * .9 + (h.g - .5) * .6, 1., (g.b - .5) * .9 + (h.b - .5) * .6)), v, vWorld, 1., .35, 0., shade, 0.) + hot * smoothstep(.1, .8, heat) * 1.7, heat);
}
vec3 waters(vec2 q, vec3 deep, vec3 shallow, float low, float foam, vec3 v, float shade) {
  vec4 g = texture(uGrain, q * .23), h = texture(uGrain, q * .62 + .3); vec3 n = normalize(vec3((g.g - .5) * .7 + (h.g - .5) * .5, 1., (g.b - .5) * .7 + (h.b - .5) * .5));
  float f = clamp(foam, 0., 1.); vec3 base = mix(mix(shallow, deep, low) * (.86 + .3 * g.r), vec3(.8, .9, .92), f), c = lit(base, n, v, vWorld, 1., .8 - f * .5, 0., shade, 0.), m = normalize(vec3(n.x * 1.6, 1., n.z * 1.6));
  return mix(c, mirrored(reflect(-v, n)) * .9, (.04 + .96 * pow(1. - max(0., v.y), 5.)) * .5) + vec3(1., .97, .88) * smoothstep(.8, .96, h.a * .5 + g.a * .5) * pow(max(0., dot(m, normalize(v + uSunWay))), 18.) * 2.2 * shade;
}
void main() {
  float s = vRun.x, u = vRun.y, kind = floor(vRun.z + .5), w = vRun.w, long_ = vMore.x, share = vMore.z, own = vMore.w, a = vTone.a, t = uTime, glow = 0., dark = 0.; vec3 c = vTone.rgb, over = c; vec2 p = vWorld.xz; vec3 look = uEye - vWorld, v = normalize(look);
  // How the ribbon's own two directions lie on the ground, for whatever is seen through it.
  mat2 inv = inverse(mat2(dFdx(p), dFdy(p)) + mat2(1e-7, 0., 0., 1e-7)); vec2 gs = vec2(dFdx(s), dFdy(s)) * inv, gu = vec2(dFdx(u), dFdy(u)) * inv, h2 = -v.xz / max(.16, v.y); vec2 q = vec2(s, u * w); vec4 g = texture(uGrain, p * .21), h = texture(uGrain, p * .8);
  float way = clamp((s - long_ * .5) / 1.6, -1., 1.), wide = fwidth(u) * w;
  if (kind < .5) {
    // The stretch an act reaches: two clear kerbs, a bar at either end, and arrows that run the way things will go.
    float side = w * abs(abs(u) - 1.), end = min(s, long_ - s), on = step(abs(u), 1.03) * step(0., end), kerb = smoothstep(.075 + wide, .03, side) * on, bar = smoothstep(.09 + wide, .04, end) * on, wash = on * step(abs(u), 1.);
    float f = fract((s * share - t * 1.5 + abs(u) * w * .75 * step(.1, abs(share))) / 2.4), arrow = abs(share) > .1 ? smoothstep(.0, .03, f) * smoothstep(.19, .15, f) * step(abs(u), .62) : smoothstep(.46, .5, abs(fract((s + u * w) * .42 - t * .22) - .5)) * .35 * step(abs(u), .96), ends = smoothstep(0., .8, end);
    glow = ((kerb + bar) * 1.15 + arrow * .72 * ends + wash * (.1 + .05 * sin(t * 4.)) + wash * smoothstep(.55, 1., abs(u)) * .12) * a; dark = (max(kerb, bar) * .42 + arrow * .22 * ends + wash * .12) * a; over = vec3(.02, .02, .03);
  } else if (kind < 1.5) {
    float e = inside(s, u, p, .75), cover = smoothstep(0., .07, e); if (e < -.6) discard; float shade = shaded(vWorld, vec3(0, 1, 0)); vec4 hot = molten(q, way, e, share, v, shade);
    vec3 halo = LAVA_BRIGHT * exp(min(0., e) * 5.) * .55 * (1. - cover) * (1. - share * .8); cover *= a; outColor = vec4(finished(hazy(hot.rgb, vWorld)) * cover + finished(halo * a), cover); return;
  } else if (kind < 2.5) {
    // Water that runs along the road: shallow, with foam at its banks and streaks of it carried along.
    float e = inside(s, u, p, .8); if (e < 0.) discard; vec2 r = vec2(s - own * t * 5., u * w); float streak = texture(uCells, vec2(r.y * .21, r.x * .035)).a, foam = smoothstep(.32, .0, e) * .75 + smoothstep(.6, .85, streak) * .5 * share; float cover = smoothstep(0., .1, e) * (.62 + foam * .35) * a;
    outColor = vec4(finished(hazy(waters(r, vec3(.02, .1, .15), c, smoothstep(.0, 1.2, e), foam, v, shaded(vWorld, vec3(0, 1, 0))), vWorld)) * cover, cover); return;
  } else if (kind < 3.5) {
    float e = inside(s, u, p, 1.1); if (e < 0.) discard; float k = smoothstep(0., .5, e) * a, pool_ = smoothstep(.5, .62, g.r * .65 + h.r * .35) * smoothstep(0., .4, a); vec3 n = normalize(vec3((h.g - .5) * .16, 1., (h.b - .5) * .16)); dark = k * (.4 + pool_ * .32); over = vec3(.018, .02, .024);
    outColor = vec4(finished(over) * dark + finished((mirrored(reflect(-v, n)) * .42 + c * .05) * pool_ * k), dark); return;
  } else if (kind < 4.5) {
    // A hole: the ray goes on below the ground until it meets a wall or the bottom.
    float e = inside(s, u, p, .7); if (e < -.45) discard; if (e < 0.) { dark = smoothstep(-.45, 0., e) * .5 * a; over = vec3(.01); float line = smoothstep(.09, .02, texture(uCells, p * .2).g) * smoothstep(-.45, -.1, e); outColor = vec4(0., 0., 0., max(dark, line * .8 * a)); return; }
    float most = own > 1.5 && own < 2.5 ? 1.5 : 1.15, stepped = most / 9., low = 0.; bool wall = false; for (int i = 0; i < 9; i++) { float y = low + stepped; if (inside(s + dot(gs, h2) * y, u + dot(gu, h2) * y, p + h2 * y, .7) < 0.) { wall = true; break; } low = y; }
    vec2 b = p + h2 * low; vec3 sum; float at = low / most;
    if (wall) { vec4 k = texture(uCells, vec2(dot(b, vec2(.7, .7)) * .3, low * .5)); sum = day(mix(vec3(.2, .13, .08), vec3(.05, .036, .03), smoothstep(0., .5, at)) * (.6 + .7 * k.b) * (1.1 - at * .8)); if (own > .5 && own < 1.5) sum += LAVA_BRIGHT * at * at * .5; }
    else if (own < .5) { vec2 r = b * 1.; float eb = inside(s + dot(gs, h2) * low, u + dot(gu, h2) * low, b, .7) + (texture(uGrain, r * .3 + vec2(t * .05, -t * .04)).r - .5) * .5; sum = waters(r + vec2(t * .16, -t * .12), vec3(.006, .024, .034), vec3(.02, .07, .08), .75, smoothstep(.05, .0, abs(eb - .2 - .07 * sin(t * 1.7 + b.x))) * .6 + smoothstep(.12, .0, eb) * .5, v, .45); }
    else if (own < 1.5) { sum = molten(b, 0., 1., .42, v, .5).rgb * .8; }
    else if (own < 2.5) { float n = texture(uGrain, b * .06 + vec2(t * .012, t * .008)).r, m = texture(uGrain, b * .16 - vec2(t * .02, 0.)).r; vec2 star = floor(b * 3.); sum = mix(vec3(.02, .016, .06), vec3(.24, .22, .42), smoothstep(.4, .8, n * .6 + m * .4)) + vec3(.8, .8, 1.) * step(.985, hash2(star)) * smoothstep(.5, .1, length(fract(b * 3.) - .5)) * (.5 + .5 * sin(t * 2. + hash2(star) * 30.)); }
    else sum = day(vec3(.04, .03, .026)) * (.6 + g.r);
    outColor = vec4(finished(hazy(sum, vWorld)) * a, a); return;
  } else if (kind < 5.5) {
    // Frost that has grown over it: pale, with feathers and cracks, and sparks that come and go.
    float n = g.r * .5 + h.r * .5, e = inside(s, u, p, 1.4), k = smoothstep(0., .6, e), line = smoothstep(.09, .0, texture(uCells, p * .24).g), fine = smoothstep(.07, .0, texture(uCells, p * .61 + .3).g); if (e < 0.) discard; dark = k * a * (.55 + .3 * line + .16 * fine * n); over = day(mix(vec3(.44, .64, .84), vec3(.92, .96, 1.), clamp(line * .7 + fine * .35 + h.a * .35, 0., 1.)));
    glow = k * step(.94, h.a) * (.5 + .5 * sin(t * 4. + h.r * 60.)) * a * .8; c = vec3(.8, .95, 1.2);
  } else if (kind < 6.5) {
    // Fumes: two sheets that drift through each other, the upper one shifted by where one looks from.
    float e = inside(s, u, p, 1.6); if (e < -.2) discard; vec2 r = p - h2 * .45; float n1 = texture(uGrain, p * .13 + vec2(t * .03, t * .018)).r, n2 = texture(uGrain, r * .19 - vec2(t * .042, t * .02)).r, rim = smoothstep(-.2, .9, e), m1 = smoothstep(.34, .72, n1) * rim, m2 = smoothstep(.42, .74, n2) * rim; float cover = (1. - (1. - m1 * .5) * (1. - m2 * .55) * (1. - rim * .22)) * a;
    vec3 sum = day(c * (.55 + .55 * n1 + .5 * m2)) + c * .05; outColor = vec4(finished(hazy(sum, vWorld)) * cover, cover); return;
  } else if (kind < 7.5) {
    float e = inside(s, u, p, 1.1), k = smoothstep(0., .5, e); if (e < 0.) discard; float n = texture(uGrain, p * .42 + vec2(t * .06, -t * .16)).r, m = texture(uGrain, p * .95 - vec2(t * .1, t * .2)).r, heat = (n * .65 + m * .35 - .34) * 2.1 * k; dark = k * a * .62; over = vec3(.02, .014, .01); glow = smoothstep(.1, .5, heat) * a * k * 1.25; c = burning(vTone.rgb, clamp(heat, 0., 1.)); c = mix(c, vec3(dot(c, vec3(.3, .55, .15))) * vec3(.92, 1., 1.08), share); // The dead burn pale.
  } else if (kind < 8.5) {
    // Bundled sunlight: the road is too bright to look at, and the light trembles on it as on the bed of a brook.
    float e = inside(s, u, p, .5), k = smoothstep(0., .55, e); if (e < 0.) discard; float net = smoothstep(.2, .02, texture(uCells, p * .14 + vec2(t * .035, t * .02) + (g.gb - .5) * .05).g) * smoothstep(.16, .02, texture(uCells, p * .11 - vec2(t * .03, -t * .024)).g + .04); glow = k * (.42 + net * 1.5 + .1 * sin(t * 6. + s)) * a; dark = k * .1 * a; over = vec3(.2, .1, .02);
  } else if (kind < 9.5) {
    float e = inside(s, u, p, 1.4), k = smoothstep(0., .5, e); if (e < 0.) discard; float line = smoothstep(.11, .02, texture(uCells, p * .16).g), fine = smoothstep(.07, .01, texture(uCells, p * .37 + .2).g); dark = k * a * clamp(.34 + line * .6 + fine * .3, 0., .94); over = day(mix(vec3(.1, .066, .036), vec3(.17, .13, .06), h.r) * (1. - line * .85));
  } else if (kind < 10.5) {
    // Burnt ground that still glows in its cracks for a while.
    float e = inside(s, u, p, 1.3), n = g.r * .6 + h.r * .4, k = smoothstep(0., .8, e + (n - .5) * .6); if (e < 0.) discard; dark = k * a * .8; over = day(vec3(.03, .024, .021) * (.7 + .8 * h.r)); glow = smoothstep(.07, .0, texture(uCells, p * .19).g) * k * share * a * 1.5; c = burning(vec3(1.2, .4, .08), .35 + .5 * share);
  } else if (kind < 20.5) {
    // A hole in the ice: thick jagged edges, black water that moves, and a thin skin that closes it again.
    vec2 o = vec2(s, u); float an = atan(o.y, o.x), jag = (texture(uCells, vec2(an * .32 + own, .3)).b - .5) * .34 * w, e = within(o, p, .3) + jag, crack = smoothstep(.05, .0, abs(fract(an * 1.2732 + own * 7. + (g.r - .5) * .4) - .5)) * smoothstep(-.95, -.1, e); if (e < 0.) { dark = max(crack * .55, smoothstep(-.3, 0., e) * .35) * a; if (dark < .01) discard; over = vec3(.1, .2, .3); }
    else {
      float low = 0.; bool wall = false; for (int i = 0; i < 6; i++) { float y = low + .075; vec2 oo = o + h2 * y / w, pp = p + h2 * y; float ee = within(oo, pp, .3) + (texture(uCells, vec2(atan(oo.y, oo.x) * .32 + own, .3)).b - .5) * .34 * w; if (ee < 0.) { wall = true; break; } low = y; }
      vec2 b = p + h2 * low; vec3 sum = wall ? day(mix(vec3(.78, .9, .98), vec3(.2, .42, .56), low / .4)) : waters(b + vec2(sin(t * .9) * .12, t * .12), vec3(.004, .026, .045), vec3(.02, .09, .13), .8, smoothstep(.16, .0, abs(e - .28 - .1 * sin(t * 2.2 + an * 3.))) * .5, v, .8);
      float skin = smoothstep(w * share * 1.1, w * share * 1.1 - .25, e) * step(.01, share); sum = mix(sum, day(vec3(.55, .74, .84) * (.8 + .4 * h.r)), skin * .82); outColor = vec4(finished(hazy(sum, vWorld)) * a, a); return;
    }
  } else if (kind < 21.5) {
    // Light that lies round about something, with a rim that runs out like a clock.
    vec2 o = vec2(s, u); float r = length(o); if (r > 1.) discard; float an = fract(atan(o.x, -o.y) / 6.2832 + 1.), on = step(an, share), k = .05 / w + fwidth(r); glow = (.16 + .1 * smoothstep(.2, 1., r) + smoothstep(k, 0., abs(r - 1. + k)) * (.25 + 1.1 * on) + smoothstep(.62, .75, g.r * .6 + texture(uGrain, p * .3 + t * .02).r * .5) * .12) * a; dark = .06 * a; over = c * .1;
  } else if (kind < 22.5) {
    // The circle an act reaches, as clear as the kerbs of a stretch.
    vec2 o = vec2(s, u); float r = length(o); if (r > 1.02) discard; float d = w * abs(r - .985), rim = smoothstep(.08 + wide, .03, d), rays = smoothstep(.42, .5, abs(fract(atan(o.y, o.x) * 3.8197 + t * .12) - .5)) * smoothstep(.9, .97, r); glow = (rim * 1.15 + rays * .4 + .1 + .04 * sin(t * 4.) + smoothstep(.6, 1., r) * .1) * a; dark = (rim * .42 + .1) * a; over = vec3(.02, .02, .03);
  } else discard;
  float cover = min(1., dark + min(.5 + .35 * uAir.z, glow * .26 * (1. + 2. * uAir.z))); outColor = vec4(finished(vivid(c) * glow) + finished(over) * dark, cover);
}`
/** A wave that stands up and curls over: solid water, light where it is thin, white where it breaks. */
const WAVES = LIGHT + HEAD + /* glsl */`
void main() {
  float up = vRun.x, u = vRun.y, foamy = vMore.z, t = uTime; vec3 v = normalize(uEye - vWorld), n = normalize(cross(dFdx(vWorld), dFdy(vWorld))); if (dot(n, v) < 0.) n = -n; vec4 g = texture(uGrain, vec2(vWorld.x + vWorld.z, vWorld.y * 1.4 - t * 1.3) * .3), h = texture(uGrain, vec2(u * vRun.w, up * 2.6 - t * 2.2) * .42 + .3);
  if (abs(u) > .97 - (h.r - .3) * .16) discard; n = normalize(n + vec3((g.g - .5) * .5, (h.g - .5) * .35, (g.b - .5) * .5)); float streak = texture(uCells, vec2(u * vRun.w * .24, up * .26 - t * .22)).a, lip = smoothstep(.66, .95, up + (h.r - .5) * .3), foot = smoothstep(.2, .0, up + (g.r - .5) * .12), foam = clamp(lip * 1.1 + foot * .9 + smoothstep(.56, .8, streak) * .55 * smoothstep(.1, .5, up) + smoothstep(.75, 1., abs(u)) * .5, 0., 1.) * foamy;
  vec3 base = mix(mix(vec3(.012, .085, .13), vec3(.05, .3, .34), smoothstep(.1, .8, up)), vec3(.86, .94, .95), foam); outColor = vec4(finished(hazy(lit(base, n, v, vWorld, .9, .75 - foam * .55, 0., 1., .35 * smoothstep(.3, .85, up) * (1. - foam)), vWorld)), 1.);
}`
const WIDTH = 15
class Sheet {
  private readonly mesh: Mesh; private readonly buffer: Buffer; private readonly data: Float32Array; private readonly index: Uint32Array; private readonly engine: Engine; n = 0; private i = 0
  constructor(scene: Scene, light: Daylight, name: string, fragment: string, readonly room: number, order: number | null) {
    const engine = this.engine = scene.getEngine() as Engine; this.data = new Float32Array(room * WIDTH); this.index = new Uint32Array(room * 6)
    const mesh = this.mesh = new Mesh(name, scene), buffer = this.buffer = new Buffer(engine, this.data, true, WIDTH); mesh.setVerticesBuffer(buffer.createVertexBuffer('position', 0, 3, WIDTH)); for (const [k, at] of [['tone', 3], ['run', 7], ['more', 11]] as const) mesh.setVerticesBuffer(buffer.createVertexBuffer(k, at, 4, WIDTH)); mesh.setIndices(this.index, room, true)
    const material = light.material(scene, name, VERTEX, fragment, { attributes: ['tone', 'run', 'more'], mixed: order !== null, both: true }); mesh.material = material; mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true; mesh.doNotSyncBoundingInfo = true; mesh.useVertexColors = false; if (order !== null) { material.zOffset = -2; mesh.alphaIndex = order } mesh.setEnabled(false)
  }
  begin() { this.n = this.i = 0 }
  point(x: number, y: number, z: number, [r, g, b]: Rgb, a: number, s: number, u: number, kind: number, half: number, m0: number, m1: number, m2: number, m3: number) { const { data } = this, q = this.n++ * WIDTH; data[q] = x; data[q + 1] = y; data[q + 2] = z; data[q + 3] = r; data[q + 4] = g; data[q + 5] = b; data[q + 6] = a; data[q + 7] = s; data[q + 8] = u; data[q + 9] = kind; data[q + 10] = half; data[q + 11] = m0; data[q + 12] = m1; data[q + 13] = m2; data[q + 14] = m3 }
  /** Joins rows of `across` points that lie one behind the other. */
  rows(from: number, rows: number, across: number) { const { index } = this; for (let r = 0; r < rows - 1; r++) for (let k = 0; k < across - 1; k++) { const a = from + r * across + k, b = a + across; index[this.i++] = a; index[this.i++] = a + 1; index[this.i++] = b; index[this.i++] = a + 1; index[this.i++] = b + 1; index[this.i++] = b } }
  end() {
    const { mesh, engine, n, i } = this; if (!i) { mesh.setEnabled(false); return }
    engine.updateDynamicVertexBuffer(this.buffer.getBuffer()!, this.data, 0, n * WIDTH * 4); engine.updateDynamicIndexBuffer((mesh.geometry as unknown as { _indexBuffer: Parameters<Engine['updateDynamicIndexBuffer']>[0] })._indexBuffer, this.index, 0); const sub = mesh.subMeshes[0]; sub.indexCount = i; sub.verticesCount = n; mesh.setEnabled(true)
  }
  dispose() { this.mesh.dispose(false, true) }
}
/** What a wave looks like from the side while it comes: how far ahead, how high. */
const CREST: readonly (readonly [number, number])[] = [[-1.9, 0], [-1.3, .16], [-.8, .4], [-.35, .68], [.02, .9], [.3, 1], [.54, .95], [.68, .8], [.62, .66], [.46, .56], [.36, .4], [.4, .2], [.56, 0]]
export interface Laid { /** 0 to 1: how much of it has gone hard, how far a clock has run, which way arrows go. */ share?: number; /** How much of it lies there already, from its middle. */ front?: number; own?: number; /** How far it goes beyond the first and the last step. */ over?: number; y?: number }
export class Bands {
  private readonly flat: Sheet; private readonly solid: Sheet; private readonly rims: readonly (readonly [number[], number[]])[] = [[[], []], [[], []]]
  constructor(scene: Scene, light: Daylight) { this.flat = new Sheet(scene, light, 'bands', FRAGMENT, 3600, 2.5); this.solid = new Sheet(scene, light, 'swell', WAVES, 700, null) }
  begin() { this.flat.begin(); this.solid.begin() }
  end() { this.flat.end(); this.solid.end() }
  dispose() { this.flat.dispose(); this.solid.dispose() }
  /** A ribbon along these steps, `half` a road wide. */
  strip(kind: number, pts: readonly Step[], half: number, tone: Rgb, power: number, { share = 0, front = 1, own = 0, over = 1, y = .075 }: Laid = {}) {
    const n = pts.length, { flat } = this; if (!n || power <= .004 || flat.n + (n + 2) * 3 > flat.room) return
    let long = over * 2, s = 0; for (let i = 1; i < n; i++) long += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z); const from = flat.n, reach = kind === REACH ? 1.04 : 1.3
    // On the inner side of a bend it goes no further than to the middle of the bend, or it would lie there twice; and it narrows and widens little by little.
    const { rims } = this, at = (i: number) => Math.max(0, Math.min(n - 1, i))
    for (const side of [0, 1]) {
      const [own_, low] = rims[side]; own_.length = low.length = 0
      for (let i = 0; i < n; i++) own_.push(half * reach); for (let i = 1; i < n; i++) { const b = pts[i - 1], e = pts[i], bend = Math.atan2(b.dx * e.dz - b.dz * e.dx, b.dx * e.dx + b.dz * e.dz) / Math.max(.05, Math.hypot(e.x - b.x, e.z - b.z)) * (side ? 1 : -1); if (bend > 0) { own_[i - 1] = Math.min(own_[i - 1], .85 / bend); own_[i] = Math.min(own_[i], .85 / bend) } }
      for (let i = 0; i < n; i++) low.push(Math.min(own_[at(i - 1)], own_[i], own_[at(i + 1)])); for (let i = 0; i < n; i++) own_[i] = (low[at(i - 1)] + low[i] + low[at(i + 1)]) / 3
    }
    for (let i = -1; i <= n; i++) {
      const q = at(i), p = pts[q], b = pts[at(i - 1)], out = i < 0 ? -over : i === n ? over : 0, x = p.x + p.dx * out, z = p.z + p.dz * out; if (i === 0 || i === n) s += over; else if (i > 0) s += Math.hypot(p.x - b.x, p.z - b.z)
      for (const u of [-reach, 0, reach]) { const w = u ? rims[u > 0 ? 1 : 0][0][q] * Math.sign(u) : 0; flat.point(x - p.dz * w, y, z + p.dx * w, tone, power, s, u, kind, half, long, front * long * .5, share, own) }
    }
    flat.rows(from, n + 2, 3)
  }
  /** Something round that lies on the ground. */
  disc(kind: number, x: number, z: number, r: number, tone: Rgb, power: number, { share = 0, own = 0, y = .075 }: Laid = {}) {
    const { flat } = this; if (power <= .004 || flat.n + 4 > flat.room) return; const from = flat.n, k = kind === ICEHOLE ? 1.9 : 1.05
    for (const b of [-k, k]) for (const a of [-k, k]) flat.point(x + a * r, y, z + b * r, tone, power, a, b, kind, r, 0, 0, share, own); flat.rows(from, 2, 2)
  }
  /** A spot on a way at so many metres from its start, also a little before and beyond. */
  along(pts: readonly Step[], s: number): Step {
    let at = 0; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], d = Math.hypot(b.x - a.x, b.z - a.z); if (s < at + d || i === pts.length - 1) { const k = d ? (s - at) / d : 0, l = Math.max(0, Math.min(1, k)), dx = a.dx + (b.dx - a.dx) * l, dz = a.dz + (b.dz - a.dz) * l, h = Math.hypot(dx, dz) || 1; return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, dx: dx / h, dz: dz / h } } at += d }
    return pts[0]
  }
  /** A wave across the road that comes along it, against the march; `s` is how far from the start its crest is. */
  crest(pts: readonly Step[], s: number, high: number, half: number, foam = 1) {
    const { solid } = this, across = 11; if (high < .05 || solid.n + CREST.length * across > solid.room) return; const from = solid.n
    CREST.forEach(([ahead, up], row) => { const p = this.along(pts, s - ahead * high * .92); for (let k = 0; k < across; k++) { const u = k / (across - 1) * 2 - 1, low = 1 - u ** 4 * .42, back = u * u * high * .34, w = u * half; solid.point(p.x - p.dz * w + p.dx * back, Math.max(-.05, up * high * low - .02), p.z + p.dx * w + p.dz * back, [1, 1, 1], 1, row < 5 ? up * .8 : row / (CREST.length - 1) < .75 ? .8 + (row - 5) * .06 : up * .8, u, SWELL, half, 0, 0, foam, 0) } })
    solid.rows(from, CREST.length, across)
  }
}
