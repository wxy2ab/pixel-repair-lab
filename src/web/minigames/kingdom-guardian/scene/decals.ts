// What a blow leaves on the ground for a few seconds: earth broken into slabs with fire or dust in the cracks, flowers of ice, and
// the branching burn of a lightning bolt. The lasting marks, soot and craters, belong to `land.ts`; these glow, cool down and go.
import type { Scene } from '@babylonjs/core/scene'
import { Layer, QUAD } from '../../interstellar-defense/scene/layer'
import { COMMON, type Light } from '../../interstellar-defense/scene/shade'

type Rgb = readonly [number, number, number]

export const BROKEN = 0, RIME = 1, BRANCHED = 2
const VERTEX = COMMON + /* glsl */`
in vec3 position; in vec4 world0; in vec4 world1; in vec4 world2; in vec4 world3; uniform mat4 viewProjection; out vec2 vP; flat out vec4 vTone; flat out vec4 vMore; flat out float vSize;
void main() { float c = cos(world2.z), s = sin(world2.z); vP = position.xy; vTone = world1; vMore = vec4(world2.xyw, world3.x); vSize = world0.w; vec2 at = mat2(c, s, -s, c) * position.xy * world0.w; vec3 p = world0.xyz + vec3(at.x, 0., at.y); gl_Position = viewProjection * vec4(p, 1.); vec4 n = viewProjection * vec4(p + normalize(uEye - p) * .16, 1.); gl_Position.z = n.z / n.w * gl_Position.w; }`
const FRAGMENT = COMMON + /* glsl */`
in vec2 vP; flat in vec4 vTone; flat in vec4 vMore; flat in float vSize; layout(location = 0) out vec4 outColor;
vec2 luck(vec2 c, float many, float seed) { c.x = mod(c.x + many * 4., many); return vec2(hash2(c + seed * 17.), hash2(c * 1.7 + seed * 31. + 5.)); }
void main() {
  float kind = vMore.x, u = vMore.y, seed = vMore.z, power = vTone.a, r = length(vP), a = atan(vP.y, vP.x), px = fwidth(r) * 1.4; if (r > 1.) discard;
  float shape = 0., heat = 0., lip = 0., slab = 0.; vec3 c = vTone.rgb;
  if (kind < .5) {
    // Slabs in rings that grow outwards: a net of cells in the angle and in the logarithm of the distance.
    float many = 11., open = smoothstep(0., .035, u); vec2 q = vec2((a / 6.2832 + .5) * many, log(max(r, .02)) * many / 6.2832 * 1.15); q += (vec2(noise(vec3(vP * 5., seed)), noise(vec3(vP * 5., seed + 4.))) - .5) * .5;
    vec2 cell = floor(q), f = fract(q), near, away; float best = 9.;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), o = g + luck(cell + g, many, seed) - f; float d = dot(o, o); if (d < best) { best = d; near = o; away = g; } }
    float edge = 9.; for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { vec2 g = away + vec2(x, y), o = g + luck(cell + g, many, seed) - f; if (dot(near - o, near - o) > .0001) edge = min(edge, dot(.5 * (near + o), normalize(o - near))); }
    float reach = open * (.62 + .36 * noise(vec3(cos(a) * 3., sin(a) * 3., seed * 9.))), fade = smoothstep(reach, reach * .3, r) * smoothstep(.05, .17, r), wide = (.012 + .15 * fade * fade) * (.6 + .8 * noise(vec3(vP * 9., seed + 9.))), blur = px / max(r, .05) * 1.75;
    shape = smoothstep(wide + blur, wide - blur, edge) * step(.001, fade); heat = smoothstep(wide, wide * .1, edge) * fade; vec2 g = vec2(dFdx(edge), dFdy(edge)); lip = smoothstep(wide * 3.4, wide, edge) * (1. - shape) * fade * clamp(dot(normalize(g + 1e-6), vec2(-.6, .8)), -1., 1.);
    slab = fade * (.12 + .2 * hash2(mod(cell + away, many) + seed));
    float cool = exp(-u * 5.5), left = smoothstep(1., .72, u); vec3 crack = mix(vec3(.035, .026, .022), c * (1.4 + heat * 2.6), cool * power * (.35 + .65 * heat)); float alpha = max(shape, max(slab * .7, abs(lip) * .55)) * left; vec3 body = lip > 0. ? vec3(1., .95, .85) * .5 : vec3(.05, .04, .035);
    outColor = vec4(finished(mix(body, crack, shape)) * alpha, alpha);
  } else if (kind < 1.5) {
    // Six arms and their side branches, once more between them, and a bloom of frost over it all.
    float grow = smoothstep(0., .12, u), left = smoothstep(1., .6, u), arms = 0.;
    for (int k = 0; k < 2; k++) { float s = float(k), w = mod(a + seed * 6. + s * .5236 + (noise(vec3(vP * 4., seed)) - .5) * .25, 1.0472) - .5236, x = cos(w) * r, y = abs(sin(w) * r), lng = (.98 - s * .3) * grow; float stem = smoothstep(.018 + px, .004, y) * smoothstep(lng, lng * .8, x), rib = abs(fract((x - y * .75) * (9. + s * 3.)) - .5) / 9., wing = smoothstep(.012 + px, .002, rib) * smoothstep(.34 * (lng - x) + .02, .0, y) * step(x, lng) * step(.1, x); arms = max(arms, max(stem, wing * .8)); }
    float haze = smoothstep(grow, grow * .2, r) * (.18 + .34 * fbm2(vP * 7. + seed * 9.)), glint = step(.985, hash2(floor(vP * 46.) + seed)) * (.5 + .5 * sin(uTime * 9. + hash2(floor(vP * 46.)) * 40.)); float alpha = max(arms * .92, haze) * left;
    outColor = vec4(finished(mix(c * .75, vec3(1.25, 1.4, 1.55), arms) + glint * grow * .9) * alpha, alpha);
  } else {
    // Where the bolt ran along the ground.
    float grow = smoothstep(0., .04, u), left = smoothstep(1., .5, u), cool = exp(-u * 9.), twigs = 0.;
    for (int k = 0; k < 7; k++) { float s = float(k), w = s * .8976 + hash(seed * 7. + s) * .7, l = (.45 + .5 * hash(seed * 3. + s * 1.7)) * grow; vec2 way = vec2(cos(w), sin(w)); float x = dot(vP, way), y = dot(vP, vec2(-way.y, way.x)); y += (noise(vec3(x * 9., s, seed * 5.)) - .5) * .16 * smoothstep(0., .3, x) + (noise(vec3(x * 26., s, seed)) - .5) * .04; float thin = .02 * (1. - x / max(l, .01)); twigs = max(twigs, smoothstep(thin + .006 + px, thin * .4, abs(y)) * smoothstep(l, l * .9, x) * step(0., x)); float b = x - l * .45, z = y - b * (s - 3. < 0. ? .8 : -.8); twigs = max(twigs, smoothstep(.012 + px, .003, abs(z) * .8) * step(0., b) * smoothstep(l * .32, l * .26, b) * .85); }
    float core = smoothstep(.16, .0, r) * grow; twigs = max(twigs, core * .8); float alpha = twigs * left * (.55 + .45 * cool);
    outColor = vec4(finished(mix(vec3(.05, .035, .055), c * 3.2, cool * power)) * alpha, alpha);
  }
}`

interface Decal { kind: number; x: number; z: number; r: number; tone: Rgb; life: number; power: number; turn: number; at: number; seed: number }
export class Decals {
  private readonly layer: Layer; private readonly list: Decal[] = []
  constructor(scene: Scene, light: Light, private readonly most: number) { this.layer = new Layer(scene, light, 'decals', QUAD, most, VERTEX, FRAGMENT, { mixed: true, order: 12 }) }
  add(kind: number, x: number, z: number, r: number, tone: Rgb, life: number, power = 1) { if (this.list.length >= this.most) this.list.shift(); this.list.push({ kind, x, z, r, tone, life, power, turn: Math.random() * 6.283, at: 0, seed: Math.random() }) }
  frame(dt: number) {
    const { layer, list } = this; let kept = 0; layer.begin()
    for (const d of list) { d.at += dt; const u = d.at / d.life; if (u >= 1) continue; list[kept++] = d; layer.push(d.x, .035, d.z, d.r, d.tone[0], d.tone[1], d.tone[2], d.power, d.kind, u, d.turn, d.seed, 0, 0, 0, 0) }
    list.length = kept; layer.end()
  }
  dispose() { this.layer.dispose() }
}
