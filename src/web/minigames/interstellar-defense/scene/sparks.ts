// Fire, smoke, sparks, dust, splinters. Each speck is written down once, when it is born: where, how fast and for how long.
// From then on the graphics card moves it, so ten thousand of them cost the processor nothing.
import type { Scene } from '@babylonjs/core/scene'
import { H, W } from '../maps'
import { Layer, QUAD } from './layer'
import { COMMON, type Light } from './shade'

export type Rgb = readonly [number, number, number]
export const GLOW = 0, SPARK = 1, SMOKE = 2, FIRE = 3, SHARD = 4, CHIP = 5, STAR = 6, DROP = 7, PETAL = 8, PLUS = 9, HOOP = 10, DUST = 11, CRACKLE = 12, BUBBLE = 13, EMBER = 14, CASING = 15
/** Rings that run over a surface (its front points where the speck would fly), tongues of fire that stand on the ground, and long splinters of ice, crystal, horn and steel. */
export const RIPPLE = 16, FLAME = 17, SPLINT = 18
/** A piece of a thread of smoke. Its speed is half its length instead, so piece after piece makes a trail without gaps. */
export const WISP = 19
/** Three shades from 0 to 1 in one number. */
export const pack = ([r, g, b]: Rgb) => Math.round(Math.min(1, r) * 255) * 65536 + Math.round(Math.min(1, g) * 255) * 256 + Math.round(Math.min(1, b) * 255)

const VERTEX = COMMON + /* glsl */`
in vec3 position; in vec4 world0; in vec4 world1; in vec4 world2; in vec4 world3; uniform mat4 viewProjection;
out vec2 vP; out float vAge; out vec3 vTone; flat out vec4 vMore; flat out vec4 vSun;
void main() {
  float t = uTime - world0.w, life = world1.w, k = t / life; vP = position.xy; vSun = vec4(0);
  if (t < 0. || k >= 1.) { gl_Position = vec4(0, 0, -2, 1); return; }
  float shape = world3.z, seed = fract(world3.w), stretch = floor(world3.w) * .25, g = world2.z, drag = world2.w, slow = exp(-drag * t), reach = drag > .01 ? (1. - slow) / drag : t;
  // Clouds are never drawn out; the number tells how hot they still are inside.
  bool puff = shape == 2. || shape == 3. || shape == 11., laid = shape == 16., wisp = shape == 19.; float heat = puff || wisp ? stretch : 0.; if (puff || wisp) stretch = 0.;
  vec3 v = laid || wisp ? vec3(0) : world1.xyz, p = world0.xyz + v * reach, speed = v * slow; float size = mix(world2.x, world2.y, puff ? 1. - (1. - k) * (1. - k) : k);
  p.y -= g * t * t * .5; speed.y -= g * t;
  bool solid = shape == 4. || shape == 5. || shape == 8. || shape == 15. || shape == 18.; float turn = t;
  if (solid && g > .5) {
    // Hits the ground, jumps once more and stays lying there.
    float floor_ = size * .35, fall = max(0., world0.y - floor_), up = v.y, hit = (up + sqrt(max(0., up * up + 2. * g * fall))) / g;
    if (t > hit) { float after = t - hit, jump = sqrt(max(0., up * up + 2. * g * fall)) * .34, rest = 2. * jump / g; p.y = floor_ + max(0., jump * after - g * after * after * .5); turn = hit + min(after, rest) * .6; float far = hit + (1. - exp(-after * 3.)) / 3. * .5; p.xz = world0.xz + v.xz * (drag > .01 ? (1. - exp(-drag * far)) / drag : far); if (after > rest) speed = vec3(0); }
  }
  if (shape == 8.) p.xz += vec2(sin(t * 3. + seed * 40.), cos(t * 2.4 + seed * 60.)) * .25 * min(1., t);
  // Smoke is caught by the wind little by little, all of it by the same one.
  if (shape == 2. || wisp) p.xz += vec2(.7, .28) * t * t / (t + 1.3);
  if (shape == 11.) { p.y = max(p.y, size * .3); p.xz += vec2(.35, .14) * t * t / (t + 1.3); }
  float far = distance(uEye, p); vec3 to = (uEye - p) / max(far, 1e-3), right = normalize(cross(vec3(0, 1, 0), to)), up = cross(to, right), at;
  // Whatever is thin stays wide enough to be seen from afar, and nothing may fill the picture because it happens to float past the eye.
  bool broad = puff || laid || wisp || shape == 0. || shape == 6. || shape == 10. || shape == 17.; float close = broad ? smoothstep(.7, 5., far - size * .7) : smoothstep(.25, 1.6, far);
  size = broad ? min(size, far * (shape == 2. || shape == 11. ? .24 : .18)) : min(max(size, far * (shape == 1. ? .0006 : .0009)), far * .045);
  if (solid) {
    vec3 axis = normalize(vec3(hash(seed * 91.) - .5, hash(seed * 17.) - .5, hash(seed * 53.) - .5) + .01); float a = turn * (4. + hash(seed * 7.) * 14.) + seed * 40.;
    if (shape == 8.) a = turn * 2.4 + seed * 40.;
    vec4 q = vec4(axis * sin(a), cos(a)); vec2 c = position.xy * size * (shape == 15. ? vec2(1., .36) : shape == 8. ? vec2(1., .5) : shape == 18. ? vec2(1.25, .24 + .2 * seed) : vec2(1., .55 + .45 * seed)); at = p + spin(q, vec3(c, 0.));
    vec3 n = spin(q, vec3(0, 0, 1)); vAge = k; vMore = vec4(shape, seed, abs(dot(n, uSunWay)), world3.y * close);
  } else {
    if (laid) { vec3 n = normalize(world1.xyz + vec3(0, 1e-4, 0)), side = normalize(cross(n, abs(n.y) > .9 ? vec3(1, 0, 0) : vec3(0, 1, 0))); at = p + n * .03 + (side * position.x + cross(side, n) * position.y) * size; }
    else if (wisp) {
      // Where two pieces meet both ends are moved in the same way, so the thread curls and stays whole.
      float long_ = max(length(world1.xyz), .01); vec3 way = world1.xyz / long_, side = cross(way, to); float wide = length(side); side = wide > .05 ? side / wide : right; vec3 end = p + way * position.y * long_, spot = end * .55 + t * .22;
      at = end + way * position.y * size * .3 + side * position.x * size + (vec3(noise(spot), noise(spot + 17.), noise(spot + 41.)) - .5) * min(t, 1.6) * size * 2.2; vSun = vec4(dot(side, uSunWay), dot(way, uSunWay), dot(to, uSunWay), long_ / max(size, .01));
    }
    else if (shape == 17.) { vec3 way = normalize(up * .5 + vec3(0, 1, 0)), side = normalize(cross(way, to)); at = p + side * position.x * size * .52 + way * (position.y + .86) * size; }
    else if (stretch > 0.) { vec3 way = normalize(speed + vec3(0, 1e-4, 0)), side = cross(way, to); float wide = length(side); side = wide > .02 ? side / wide : right; vSun = vec4(dot(side, uSunWay), dot(way, uSunWay), dot(to, uSunWay), 0.); float tall = size * (1. + stretch * min(3., length(speed) * .12)); at = p + side * position.x * size + way * position.y * tall * max(.25, wide); }
    else {
      float a = shape == 7. || shape == 9. || shape == 11. ? 0. : seed * 6.283 + (puff ? (seed - .5) * t * .9 : 0.), c = cos(a), s = sin(a); at = p + (right * (c * position.x - s * position.y) + up * (s * position.x + c * position.y)) * size;
      // Where the sun stands, as the cloud sees it.
      if (puff || shape == 7.) { float R = dot(right, uSunWay), U = dot(up, uSunWay); vSun = vec4(c * R + s * U, c * U - s * R, dot(to, uSunWay), 0.); }
    }
    vAge = k; vMore = vec4(shape, seed, heat, world3.y * close);
  }
  float c = world3.x; vTone = real(vec3(floor(c / 65536.), mod(floor(c / 256.), 256.), mod(c, 256.)) / 255.);
  gl_Position = viewProjection * vec4(at, 1.);
  // Round things must not be cut off where they reach into the ground, so they stand a little closer than they are.
  if (!solid && stretch <= 0. && !laid && !wisp) { vec4 n = viewProjection * vec4(at + to * size * (shape == 17. ? .4 : .95), 1.); gl_Position.z = n.z / n.w * gl_Position.w; }
}`
const FRAGMENT = COMMON + /* glsl */`
in vec2 vP; in float vAge; in vec3 vTone; flat in vec4 vMore; flat in vec4 vSun; layout(location = 0) out vec4 outColor;
float jag(float x) { float i = floor(x); return mix(hash(i), hash(i + 1.), x - i) * 2. - 1.; }
void main() {
  float shape = vMore.x, seed = vMore.y, r = length(vP), k = vAge, power = vMore.w, a = 0., glow = 0.; vec3 c = vTone;
  if (shape < .5) { float s = max(0., 1. - r); glow = s * s * (1. - k); }
  else if (shape < 1.5) {
    // A spark: bright at its head, thin at its tail.
    float y = vP.y * .5 + .5, w = abs(vP.x) / mix(.3, 1., y); glow = max(0., 1. - w * w) * smoothstep(0., .5, y) * smoothstep(1., .86, y) * (1. - k * k) * 1.15; c = mix(c, vec3(1), .45 * max(0., 1. - w * 2.4) * y);
  }
  else if (shape < 2.5) {
    // Smoke: lumps in the light of the sun, with a dark side, thinning out. Fresh from a fire it still glows from within.
    vec2 q = vP * 1.3 + seed * 37.; float n1 = noise2(q + k * .9), n2 = noise2(q * 2.4 - k * .8 + n1), n3 = noise2(q * 5.1 + n2 * 1.5), n = n1 * .5 + n2 * .32 + n3 * .18;
    a = smoothstep(1., .42, r + (n - .5) * .95) * smoothstep(0., .09, k) * pow(1. - k, 1.35) * power; if (a < .004) discard;
    vec3 lump = normalize(vec3(vP + (vec2(n2, n3) - .5) * .95, sqrt(max(.06, 1. - r * r)))); float sun = max(0., dot(lump, vSun.xyz) * .6 + .4), ember = max(0., 1. - k * 2.2);
    outColor = vec4(finished(c * (uSkyColor * .5 + uGroundColor * .28 + uSunColor * sun * sun * .42) * (.7 + n * .6) + vec3(1., .42, .12) * vMore.z * ember * ember * (1.1 - n) * smoothstep(1., .2, r)) * a, a); return;
  }
  else if (shape < 3.5) {
    // Fire: white inside for a moment, then yellow, orange and red tongues that tear open and are gone. What stays is smoke, and that comes by itself.
    vec2 q = vP * 1.45 + seed * 37.; float n1 = noise2(q - vec2(0., k * 1.1)), n2 = noise2(q * 2.7 + n1 * 1.7 + k * 1.3), n = n1 * .56 + n2 * .44, heat = clamp(1.3 - k * 1.75 + (n - .5) * 1.2 - r * .4, 0., 1.);
    a = smoothstep(1., .5, r + (n - .5) * 1.05) * smoothstep(0., .03, k) * smoothstep(0., .22, heat); if (a < .004) discard;
    vec3 fire = mix(c * vec3(.6, .22, .12), c, smoothstep(.12, .5, heat)); fire = mix(fire, mix(c, vec3(1, .88, .56), .65), smoothstep(.48, .78, heat)); fire = mix(fire, vec3(1, .96, .86), smoothstep(.8, 1., heat));
    outColor = vec4(finished(fire * (.5 + heat * heat * 1.75) * power) * a, a * (.35 + .4 * heat)); return;
  }
  else if (shape < 4.5) { if (vP.x + abs(vP.y) * 1.2 > .9) discard; glow = (.4 + 1.1 * vMore.z) * smoothstep(1., .6, k); }
  else if (shape < 5.5) {
    // A piece of something hard: no two have the same outline, and of its three faces each takes the light in its own way.
    vec2 q = vP + vP.yx * (vec2(seed, hash(seed * 31.)) - .5) * .8, e = vP - (vec2(hash(seed * 13.), hash(seed * 47.)) - .5) * .7; if (abs(q.x) + abs(q.y) * .7 > .98) discard; float face = e.x * .6 + e.y > 0. ? 1.28 : e.x > 0. ? .9 : .56;
    a = smoothstep(1., .82, k); outColor = vec4(finished(c * (uSkyColor * .7 + uGroundColor * .3 + uSunColor * vMore.z * .8) * face + vTone * max(0., power - 1.) * (1. - k)) * a, a); return;
  }
  else if (shape < 6.5) {
    // A flash: a small heart and a few rays, no two of the same length.
    float ray = noise2(vP / max(r, .001) * 2.6 + seed * 40.), far = .3 + .7 * ray * ray; glow = (pow(max(0., 1. - r / far), 1.4) * 1.1 + pow(max(0., 1. - r * 2.6), 2.) * 1.7) * (1. - k) * (1. - k); c = mix(c, vec3(1), .5 * max(0., 1. - r * 2.2));
  }
  else if (shape < 7.5) {
    // A drop: one looks through its middle, its rim is dark, the light gathers on the far side of it, and one small spot shines.
    float d = length(vec2(vP.x / mix(.5, 1., smoothstep(-1., .3, vP.y)), vP.y)), rim = smoothstep(.3, 1., d); a = smoothstep(1., .86, d) * mix(.55, .95, rim) * smoothstep(1., .82, k); if (a < .01) discard;
    vec2 sun = vSun.xy * .5; outColor = vec4(finished(c * (uSkyColor * .6 + uSunColor * .2 + .12) * (mix(1., .3, rim) + smoothstep(1., .1, length(vP + sun)) * .8) * power + smoothstep(.26, .1, length(vP - sun)) * uSunColor * .24) * a, a); return;
  }
  else if (shape < 8.5) { float d = length(vec2(vP.x, vP.y * (1.1 + vP.x * .5))); if (d > 1.) discard; glow = (.42 + .8 * vMore.z) * (1. - .35 * smoothstep(.12, 0., abs(vP.y))) * smoothstep(1., .7, k) * smoothstep(0., .05, k); }
  else if (shape < 9.5) { vec2 q = abs(vP); float d = max(min(q.x, q.y) - .13, max(q.x, q.y) - .58); glow = (smoothstep(.06, 0., d) + smoothstep(.36, 0., d) * .22) * smoothstep(0., .15, k) * (1. - k); }
  else if (shape < 10.5) { float n = noise2(vP / max(r, .001) * 3.2 + seed * 30.); glow = smoothstep(.025 + .045 * (1. - k), 0., abs(r - .92 + n * .05)) * smoothstep(.25, .55, n + .5 - k * .75) * (1. - k) * 1.1; }
  else if (shape < 11.5) {
    vec2 q = vP * vec2(1.3, 1.7) + seed * 37.; float n1 = noise2(q + k * .7), n2 = noise2(q * 2.7 - k * .9 + n1), n = n1 * .6 + n2 * .4; a = smoothstep(1., .3, length(vP * vec2(1., 1.2)) + n - .5) * smoothstep(0., .1, k) * pow(1. - k, 1.5) * power * smoothstep(-1., -.2, vP.y); if (a < .004) discard;
    float sun = max(0., dot(normalize(vec3(vP + (n2 - .5) * .8, .7)), vSun.xyz) * .55 + .45); outColor = vec4(finished(c * (uSkyColor * .5 + uGroundColor * .25 + uSunColor * sun * sun * .42) * (.75 + n * .5)) * a, a); return;
  }
  else if (shape < 12.5) {
    // Two threads of lightning that keep their shape for as long as they live.
    for (float i = 0.; i < 2.; i++) { float b = seed * 6.283 + i * 1.9, x = cos(b), z = sin(b); vec2 q = vec2(x * vP.x + z * vP.y, x * vP.y - z * vP.x); float y = abs(q.y + jag(q.x * 3.1 + seed * 90. + i * 7.) * .3 + jag(q.x * 8.3 + seed * 50.) * .1); glow += (smoothstep(.055, 0., y) + smoothstep(.3, 0., y) * .14) * smoothstep(1., .3, abs(q.x)); }
    glow *= (1. - k) * (.65 + .35 * cos(k * 9.)); c = mix(c, vec3(1), .4 * smoothstep(.5, 1.2, glow));
  }
  else if (shape < 13.5) { float pop = smoothstep(.86, 1., k), d = r / (.8 + pop * .2); a = smoothstep(1., .9, d) * (.3 + .5 * smoothstep(.5, 1., d)) * (1. - pop); outColor = vec4(finished(c * (uSkyColor * .55 + uSunColor * .22 + .12) + smoothstep(.24, .06, length(vP - vec2(-.3, .34))) * .55) * a, a); return; }
  else if (shape < 14.5) { float flick = .75 + .25 * sin(uTime * (7. + seed * 9.) + seed * 40.); glow = pow(max(0., 1. - r), 1.5) * flick * (1. - k * k) * 1.4; }
  else if (shape < 15.5) { a = smoothstep(1., .85, k); outColor = vec4(finished(vec3(.75, .5, .16) * (uSkyColor * .6 + uSunColor * vMore.z) + vec3(1, .6, .2) * max(0., .4 - k) * .8) * a, a); return; }
  else if (shape < 16.5) {
    float run = 1. - (1. - k) * (1. - k), n = noise2(vP * 3. + seed * 30.); if (r > 1.) discard;
    glow = (smoothstep(.075, 0., abs(r - run * .92)) + smoothstep(.05, 0., abs(r - run * .56)) * .5) * (.5 + .7 * n) * (1. - k) + pow(1. - r, 2.) * (1. - k) * (1. - k) * .7;
  }
  else if (shape < 17.5) {
    float y = vP.y * .5 + .5, n = noise2(vec2(vP.x * 1.5 + seed * 30., y * 2.1 - uTime * 2.6)) * .62 + noise2(vec2(vP.x * 3.7 - seed * 20., y * 4.8 - uTime * 4.4)) * .38, d = abs(vP.x + (n - .5) * 1.1 * y) / mix(.8, .14, y * y), body = smoothstep(1., .3, d) * smoothstep(0., .1, y) * smoothstep(1., .5, y + (n - .5) * .8);
    float heat = clamp(body * (1.25 - y * .75) * (1. - k * .6), 0., 1.); a = body * smoothstep(0., .12, k) * smoothstep(1., .6, k); if (a < .004) discard;
    vec3 fire = mix(c * vec3(.7, .3, .18), c, smoothstep(.1, .5, heat)); fire = mix(fire, mix(c, vec3(1, .92, .68), .7), smoothstep(.55, .95, heat)); outColor = vec4(finished(fire * (.45 + heat * 1.35) * power) * a, a * .5); return;
  }
  else if (shape < 18.5) { float d = abs(vP.x) + abs(vP.y); if (d > 1.) discard; a = smoothstep(1., .8, k); outColor = vec4(finished(c * (uSkyColor * .6 + uGroundColor * .2 + uSunColor * vMore.z * .75) * (.75 + .5 * smoothstep(.45, 1., d)) + vTone * max(0., power - 1.) * (1. - k)) * a, a); return; }
  else {
    float along = vP.y * vSun.w, n = noise2(vec2(vP.x * 1.3 + seed * 30., along * .8)) * .6 + noise2(vec2(vP.x * 2.9 - seed * 30., along * 2.1 - k)) * .4, x = vP.x + (n - .5) * .5, body = max(0., 1. - x * x * 1.5);
    a = body * body * smoothstep(1., .72, abs(vP.y)) * smoothstep(0., .05, k) * pow(1. - k, 1.5) * (.55 + n * .9) * power; if (a < .004) discard; float sun = max(0., dot(normalize(vec3(x, 0., sqrt(max(.05, 1. - x * x)))), vec3(vSun.x, 0., vSun.z)) * .6 + .4), ember = max(0., 1. - k * 5.);
    outColor = vec4(finished(c * (uSkyColor * .5 + uGroundColor * .28 + uSunColor * sun * sun * .42) * (.8 + n * .4) + vec3(1., .45, .14) * vMore.z * ember * ember * body) * a, a); return;
  }
  // Light also outshines what is behind it, or everything would turn pale on bright ground.
  float k_ = glow * power; outColor = vec4(finished(c * k_), min(.75, max(0., k_ - .22) * .5));
}`

/** Metres a patch of the field is wide, and how many of them there are. */
export const PATCH = 8
const PW = Math.ceil(W / PATCH), PH = Math.ceil(H / PATCH), CELL = PATCH * PATCH
/** Whatever lies over the field hides the soldiers under it, so there is only so much of it: every patch of the field takes its share, and so does the picture as a
 *  whole, however close the camera is. Whoever comes when it gets full is drawn smaller, and not at all if that would be too small. Whoever weighs little may not take the last of it. */
export class Cover {
  private readonly patches = new Float32Array(PW * PH); private readonly bills: { patch: number; area: number; seen: number; until: number }[] = []
  /** The share of the picture that is covered at this moment. */
  total = 0
  /** The share of a patch and of the picture that may be covered. */
  constructor(readonly patch: number, readonly whole: number) {}
  /** Asks for a round spot that covers the share `seen` of the picture. The answer is how much of its width it may have. */
  take(now: number, x: number, y: number, r: number, seconds: number, weight: number, seen: number) {
    const { patches } = this, share = .35 + .65 * Math.min(1, weight), at = (v: number, most: number) => Math.max(0, Math.min(most - 1, Math.floor(v / PATCH)))
    const i0 = at(x - r, PW), i1 = at(x + r, PW), j0 = at(y - r, PH), j1 = at(y + r, PH), wish = Math.PI * r * r / ((i1 - i0 + 1) * (j1 - j0 + 1))
    let part = Math.min(1, (this.whole * share - this.total) / Math.max(seen, 1e-6))
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) part = Math.min(part, (this.patch * CELL * share - patches[j * PW + i]) / wish)
    const k = part > 0 ? Math.sqrt(part) : 0
    if (k < .6 - .35 * Math.min(1, weight)) return 0
    const area = wish * part; this.total += seen * part; this.bills.push({ patch: -1, area: 0, seen: seen * part, until: now + seconds })
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { patches[j * PW + i] += area; this.bills.push({ patch: j * PW + i, area, seen: 0, until: now + seconds }) }
    return k
  }
  /** Everything that is over makes room again. */
  turn(now: number) {
    const { bills, patches } = this
    for (let k = bills.length - 1; k >= 0; k--) if (bills[k].until <= now) { const { patch, area, seen } = bills[k], last = bills.pop()!; if (k < bills.length) bills[k] = last; if (patch >= 0) patches[patch] -= area; this.total -= seen }
    if (!bills.length) { patches.fill(0); this.total = 0 }
  }
}

/** How far out each shape is bright or thick enough to hide what is behind it, as a share of its size. */
export const HIDES: readonly number[] = [.42, 0, .7, .66, 0, 0, .3, 0, 0, 0, 0, .55, 0, 0, 0, 0, .2, .3, 0, 0]
const SOLID = new Set([SMOKE, FIRE, CHIP, DROP, DUST, BUBBLE, CASING, FLAME, SPLINT, WISP]), BODY = Uint8Array.from({ length: 20 }, (_, shape) => Number(SOLID.has(shape))), LIGHTS = Uint8Array.from({ length: 20 }, (_, shape) => Number(shape === GLOW || shape === STAR || shape === FIRE || shape === RIPPLE))
/** Specks a second the picture takes before the small things hold back, by quality. */
export const PACE = [1100, 2600, 4600, 8000] as const

/** Everything that flies about. `rich` says how much of it there may be, from 0 to 1. */
export class Sparks {
  readonly body: Layer; readonly shine: Layer
  now = 0; rich = 1
  /** Light that dazzles, and smoke that lies over things. */
  readonly glare = new Cover(.32, .09); readonly haze = new Cover(.6, .2)
  /** How much whatever is being drawn matters, from 0 to 1: in a thick fight the small things hold back first. */
  weight = .3
  /** Whoever has asked for the whole of a fire at once does not ask again for each of its flames. */
  paid = false
  private rate = 0; private fresh = 0; private last = 0; private owed = 0
  /** How large something one metre wide and one metre away is in the picture. */
  private lens = 3.8
  private readonly pace: number
  constructor(private readonly scene: Scene, private readonly light: Light) {
    const room = [900, 2400, 5200, 9000][light.quality]; this.pace = PACE[light.quality]
    this.body = new Layer(scene, light, 'smoke', QUAD, room, VERTEX, FRAGMENT, { mixed: true, order: 40 })
    this.shine = new Layer(scene, light, 'sparks', QUAD, room * 2, VERTEX, FRAGMENT, { mixed: true, order: 60 })
  }
  /** One speck. `stretch` draws it out along its way (for smoke: how much it still glows inside), `late` is how many seconds it waits. */
  add(shape: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, from: number, to: number, gravity: number, drag: number, tone: number, power = 1, stretch = 0, late = 0) {
    const wide = Math.max(from, to) * HIDES[shape]
    if (wide > .3 && !this.paid) { const veil = shape === SMOKE || shape === DUST, k = veil ? this.veil(x, y, z, wide, late + life * .6) : LIGHTS[shape] ? this.shines(x, y, z, wide, late + life * .7) : 1; if (!k) return; from *= k; to *= k }
    const born = this.now + late; this.fresh++;
    (BODY[shape] ? this.body : this.shine).keep(born + life, x, y, z, born, vx, vy, vz, life, from, to, gravity, drag, tone, power, shape, Math.min(200, Math.floor(stretch * 4)) + Math.random() * .998)
  }
  /** The share of the picture that a round spot covers there. */
  seen(x: number, y: number, z: number, r: number) { const { eye } = this.light, d2 = (eye.x - x) ** 2 + (eye.y - y) ** 2 + (eye.z - z) ** 2, size = Math.min(r, Math.sqrt(d2) * .18); return size * size * this.lens / Math.max(d2, .5) }
  /** Asks for light, or for smoke, over a round spot; the answer is how much of its width it gets, from 0 to 1. */
  shines(x: number, y: number, z: number, r: number, seconds: number, weight = this.weight) { return this.glare.take(this.now, x, z, r, seconds, weight, this.seen(x, y, z, r)) }
  veil(x: number, y: number, z: number, r: number, seconds: number, weight = this.weight) { return this.haze.take(this.now, x, z, r, seconds, weight, this.seen(x, y, z, r)) }
  /** From 0 to 1: how crowded the air is. */
  get load() { return this.rate / this.pace }
  /** What is left for something of this weight. */
  spare(weight: number) { const { load } = this; return load < .45 ? 1 : Math.max(weight > .75 ? .5 : 0, Math.min(1, (.85 + weight * 1.3 - load) / .4)) }
  /** How many of `n` there are to be. What is cut off here is made good next time, so nothing is left to chance. */
  some(n: number, weight = this.weight) { this.owed += n * this.rich * this.spare(weight); const v = Math.floor(this.owed); this.owed -= v; return v }
  flush() {
    const step = this.now - this.last; if (!this.last) for (const layer of [this.body, this.shine]) layer.keep(this.now + 1, 0, -9, 0, this.now, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0)
    this.last = this.now
    if (step > 0) { const k = Math.exp(-step / .4); this.rate = this.rate * k + this.fresh / step * (1 - k); this.fresh = 0 }
    const { activeCamera: camera } = this.scene; if (camera) { const f = 1 / Math.tan(camera.fov / 2); this.lens = Math.PI / 4 * f * f / Math.max(.3, this.scene.getEngine().getAspectRatio(camera)) }
    this.glare.turn(this.now); this.haze.turn(this.now)
    this.body.flush(this.now); this.shine.flush(this.now)
  }
  dispose() { this.body.dispose(); this.shine.dispose() }
}
