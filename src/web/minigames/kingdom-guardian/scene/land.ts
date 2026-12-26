// The ground: grass, sand, mud, rock and paving as one skin over the lie of the land, with everything that happens to it — paths that
// thousands of feet wear into the grass, soot, craters and frost — and the water, the lava or the ice in its hollows, and the sky.
import '@babylonjs/core/Engines/Extensions/engine.renderTarget'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { Constants } from '@babylonjs/core/Engines/constants'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture'
import { Color4 } from '@babylonjs/core/Maths/math.color'
import { Vector4 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import { lasting } from '../../interstellar-defense/scene/layer'
import { colorOf, COMMON, LIGHT, type Light } from '../../interstellar-defense/scene/shade'
import { KERB, layOf, type Lay, type Palette, PALETTES, WATER_Y } from '../lay'
import type { BattleMap } from '../maps'
import { clamp } from '../rng'

/** The maps of distances and cover reach this far beyond the field; the ground itself reaches further. */
export const MARGIN = 26, BEYOND = 118
/** Texels of those maps on a metre. */
const FINE = 1.5
const STAMPS = 420

const FIELD = /* glsl */`
uniform sampler2D uWhere, uCover, uDetail, uTrod, uScars; uniform vec4 uArea; uniform vec4 uField;
vec2 areaOf(vec2 p) { return (p + uArea.zw) * uArea.xy; }
/** How far it is to the water, the woods and the ridges, and to the middle of the road. */
vec4 whereOf(vec2 p) { vec4 t = texture(uWhere, areaOf(p)); return vec4((t.xyz * 255. - 128.) / 14., t.w * 8.); }
`
const SKIN_VERTEX = COMMON + /* glsl */`
in vec3 position; in vec3 normal; uniform mat4 viewProjection; out vec3 vAt, vNormal;
void main() { vAt = position; vNormal = normal; gl_Position = viewProjection * vec4(position, 1.); }`
const SKIN = LIGHT + FIELD + /* glsl */`
in vec3 vAt, vNormal;
uniform vec3 uGrass, uDry, uShadeGreen, uSand, uRock, uDirt, uWet, uPave, uGlow; uniform vec4 uGates[4]; uniform vec4 uDecks[4]; uniform vec4 uBiome;
/** Tilts a normal along a height that is only known here and next door. */
vec3 rough(vec3 n, vec3 p, float h) { vec3 dx = dFdx(p), dy = dFdy(p); float hx = dFdx(h), hy = dFdy(h); vec3 r1 = cross(dy, n), r2 = cross(n, dx); float det = dot(dx, r1); return normalize(abs(det) * n - sign(det) * (hx * r1 + hy * r2)); }
void main() {
  vec3 n = normalize(vNormal), v = normalize(uEye - vAt); vec2 p = vAt.xz; float far = length(uEye - vAt), near = 1. - smoothstep(18., 70., far);
  vec4 fine = texture(uDetail, p * .21), wide = texture(uDetail, p * .037 + .31), huge = texture(uDetail, p * .0083 + .17); vec4 at = whereOf(p); vec2 q = areaOf(p);
  float inside = smoothstep(0., .03, min(min(q.x, 1. - q.x), min(q.y, 1. - q.y))); vec4 cover = texture(uCover, q) * inside, trod = vec4(0), scar = vec4(0, 0, .5, 0);
  vec2 f = p * uField.xy; if (f.x > 0. && f.y > 0. && f.x < 1. && f.y < 1.) { trod = texture(uTrod, f); scar = texture(uScars, f); }
  float lake = mix(8., at.x, inside), wood = mix(8., at.y, inside), ridge = mix(8., at.z, inside), road = mix(8., at.w, inside), wob = (wide.r - .5) * 1.5 + (fine.r - .5) * .7, slope = 1. - n.y;
  float snowy = uBiome.x, hot = uBiome.y, arid = uBiome.z;
  // Meadow: large patches of richer and drier grass, blades as streaks.
  float patchy = clamp(huge.r * 1.9 - .5 + (wide.g - .5) * .8, 0., 1.), rich = clamp(.5 + (.5 - patchy) * 1.4, 0., 1.);
  vec3 c = mix(uGrass, uDry, patchy * .85); c = mix(c, uShadeGreen, smoothstep(.45, 1., rich) * .55 + smoothstep(.5, -1.2, wood + wob * .5) * .75); c *= .76 + .3 * mix(.5, fine.a, near) + .26 * mix(.5, texture(uDetail, p * .71).g, near) + .2 * (wide.g - .5);
  float high = fine.a * .035 + fine.r * .03, gloss = .04, open = 1.;
  // Leaves and needles under the trees.
  c = mix(c, mix(uShadeGreen, uDirt, .3 + .55 * fine.g) * (.42 + .5 * fine.r), smoothstep(.28, .8, cover.g + (wide.r - .5) * .9 + (fine.r - .5) * .7) * .72);
  // Bare earth: the road, and wherever enough feet have gone.
  float rut = smoothstep(.34, .05, abs(abs(road + (wide.r - .5) * .7) - .72)), worn = smoothstep(2., .55, road + wob * 1.25 + (huge.g - .5) * 1.6) * (.5 + .3 * fine.r) + rut * .34 * smoothstep(1.7, .9, road + wob), feet = trod.r; worn = clamp(worn, 0., .86); worn = max(worn, smoothstep(.12, .62, feet + (fine.r - .5) * .22) * .92) * (1. - cover.b);
  vec3 earth = uDirt * (.7 + .5 * fine.g + .3 * (wide.r - .5)); earth = mix(earth, uDirt * 1.22, smoothstep(.62, .8, fine.b) * .4); earth = mix(earth, uWet, smoothstep(.55, .9, feet) * .5 * (1. - arid));
  c = mix(c, earth, worn); high = mix(high, fine.b * .05 + fine.g * .03 - feet * .03, worn);
  // Rock, in layers, where it is steep or on a ridge.
  float bare = max(smoothstep(.45, -.35, ridge + wob * 1.1) * smoothstep(-2.1, -1.3, ridge + wob), smoothstep(.16, .34, slope + (fine.r - .5) * .1)); float layer = vAt.y * .85 + wide.r * 1.6 + (fine.r - .5) * .35, seam = smoothstep(.0, .12, abs(fract(layer) - .5)), split = smoothstep(.02, .16, texture(uDetail, p * .071 + vec2(vAt.y * .06, .3)).b); vec3 stony = uRock * (.5 + .3 * fine.r + .22 * fine.g + .34 * hash(floor(layer + .5) * 3.1)) * (.66 + .34 * seam) * (.8 + .2 * split);
  c = mix(c, stony, bare); high = mix(high, seam * .1 + split * .12 + fine.r * .08, bare); gloss = mix(gloss, .14, bare);
  // The shore: sand, wet sand, and the bed under water.
  float shore = smoothstep(1.7, .55, lake + wob * 1.1 + (huge.r - .5) * 1.8), wet = smoothstep(.75, .1, lake); vec3 sand = uSand * (.82 + .3 * fine.g + .16 * (wide.r - .5)); sand *= 1. - .1 * sin(vAt.y * 26. + wide.r * 9.) * wet;
  c = mix(c, sand, shore * (1. - bare * .7)); c = mix(c, uWet * (.7 + .5 * fine.g), wet * .7); gloss = mix(gloss, .55, wet * (1. - hot)); high = mix(high, fine.g * .02, shore);
  c = mix(c, c * .42, smoothstep(.2, -2., lake));
  // Paving: in the town, on the causeways, round what has been built.
  float deck = 9.; for (int i = 0; i < 4; i++) if (uDecks[i].z > 0.) { vec2 d = abs(p - uDecks[i].xy) - uDecks[i].zw; d += (vec2(noise2(p * .9), noise2(p * .9 + 40.)) - .5) * vec2(.5, 1.5) + (noise2(p * 3.4 + 9.) - .5) * vec2(.12, .7); deck = min(deck, max(d.x, d.y)); }
  float paved = max(cover.b, smoothstep(.12, -.02, deck)); if (paved > .01) { vec4 stones = texture(uDetail, p * .33 + .5); float joint = smoothstep(.06, .2, stones.b); vec3 slab = uPave * (.62 + .42 * stones.r + .16 * (fine.g - .5)) * (.45 + .55 * joint); float w = smoothstep(.25, .6, paved + (fine.r - .5) * .5); c = mix(c, slab, w); high = mix(high, joint * .05, w); gloss = mix(gloss, .2, w); }
  // Snow lies on everything that is flat, thinner where somebody went.
  if (snowy > 0.) { float lies = snowy * smoothstep(.42, .16, slope + (fine.r - .5) * .1) * (1. - smoothstep(.2, .7, feet) * .75) * (1. - worn * .55) * (1. - wet * .8) * (1. - cover.b * .3); vec3 white = mix(uGrass, uShadeGreen, smoothstep(.4, .8, wide.r) * .5) * (.94 + .1 * fine.r); c = mix(c, white, lies); high = mix(high, fine.r * .03 + trod.r * -.05, lies); gloss = mix(gloss, .3, lies * .7); c += lies * near * step(.985, hash2(floor(p * 34.))) * .5 * pow(max(0., dot(n, normalize(v + uSunWay))), 8.); }
  // The horde's gates have burnt the land about them.
  float burnt = 0., ember = 0.; for (int i = 0; i < 4; i++) if (uGates[i].w > 0.) { float d = length((p - uGates[i].xy) * vec2(1., 1.)) + (wide.r - .5) * 7. + (fine.r - .5) * 2.; burnt = max(burnt, smoothstep(uGates[i].w, uGates[i].w * .35, d)); ember = max(ember, smoothstep(uGates[i].w * .62, 2., d) * uGates[i].z); }
  c = mix(c, vec3(.045, .034, .036) * (.6 + fine.g) + uRock * .12, burnt * .88 * (1. - wet));
  float crack = smoothstep(.1, .0, texture(uDetail, p * .12 + .2).b) * ember; vec3 glow = uGlow * crack * (1.6 + 1.1 * sin(uTime * 1.3 + wide.r * 20.)) * (1. - wet);
  if (hot > 0.) { float near_ = smoothstep(4.6, .4, lake + wob), vein = smoothstep(.06, .0, texture(uDetail, p * .047 + .7).b) * smoothstep(.62, .8, huge.r * .75 + (wide.r - .5) * .5 + near_ * .5) * (1. - worn) * (1. - paved); glow += uGlow * vein * (.7 + .4 * sin(uTime * .9 + p.x)) + uGlow * near_ * near_ * .05; }
  // What the battle leaves: soot, craters with a rim, frost, embers that go out.
  float soot = scar.r, frost = scar.g, pit = scar.b - .5; c = mix(c, vec3(.03, .027, .026) + c * .16, clamp(soot * 1.15 - fine.r * .25, 0., .9)); c = mix(c, earth * .62, smoothstep(.03, .2, abs(pit)) * .7); high += pit * .85; c = mix(c, vec3(.62, .78, .88) * (.8 + .3 * fine.b), smoothstep(.15, .6, frost + (fine.b - .5) * .3) * .85); gloss = mix(gloss, .7, frost);
  glow += vec3(1.4, .36, .06) * smoothstep(.74, 1., soot + (fine.g - .5) * .35) * smoothstep(.5, .75, fine.b) * scar.a * 1.4;
  vec3 m = rough(n, vAt, high * (.35 + .65 * near)); open *= 1. - cover.r * .62; c *= 1. - cover.r * .3;
  // Shadows of clouds wander over the land.
  float cloud = smoothstep(.42, .72, texture(uDetail, p * .0061 + uTime * vec2(.0016, .0009)).r) * uBiome.w;
  vec3 light = lit(c, m, v, vAt, open, gloss, 0., shaded(vAt, n) * (1. - cloud * .42));
  outColor = vec4(finished(hazy(light + glow, vAt)), 1.);
}`
const WATER_VERTEX = COMMON + /* glsl */`
in vec3 position; uniform mat4 viewProjection; out vec3 vAt; void main() { vAt = position; gl_Position = viewProjection * vec4(position, 1.); }`
const WATER = LIGHT + FIELD + /* glsl */`
in vec3 vAt; uniform vec3 uShallow, uDeep, uFoam; uniform vec4 uBiome;
/** Two swells that cross at an angle, so that no line of the pattern can be seen. */
float swell(vec2 p) { return texture(uDetail, mat2(.8, .6, -.6, .8) * p * .061 + uTime * vec2(.011, .007)).r + texture(uDetail, mat2(.42, -.91, .91, .42) * p * .13 - uTime * vec2(.013, -.018)).r * .55; }
void main() {
  vec2 p = vAt.xz; float lake = whereOf(p).x; if (lake > .62) discard;
  vec3 v = normalize(uEye - vAt), n; float deep = clamp(-lake / 3.4, 0., 1.), e = .22, a; vec3 c;
  if (uBiome.y > 0.) {
    // Lava: a crust that breaks up and drifts, bright where it is thin and along the shore.
    vec2 flow = vec2(texture(uDetail, p * .017 + uTime * .002).r, texture(uDetail, p * .017 + .5 - uTime * .0017).r) * .42; vec4 t = texture(uDetail, p * .031 + flow + uTime * vec2(.0016, .0009)), u = texture(uDetail, p * .083 + flow * .6 - uTime * vec2(.0011, .0019)); float open = smoothstep(.5, .74, texture(uDetail, p * .012 + flow * .3 - uTime * .0013).r);
    float crust = smoothstep(.015, .2, t.b) * mix(1., smoothstep(-.12, .12, u.b), .75) * mix(1., .3, open) * (.4 + .6 * smoothstep(-.15, -.9, lake)), beat = .88 + .12 * sin(uTime * .8 + t.r * 11.);
    c = crust < .42 ? mix(uShallow * 1.75, uDeep * .95, crust / .42) : mix(uDeep * .95, vec3(.055, .036, .036) * (.6 + .9 * t.g + .4 * u.r), clamp((crust - .42) / .32, 0., 1.)); c *= beat;
    outColor = vec4(finished(hazy(c, vAt)), smoothstep(.62, .3, lake)); return;
  }
  if (uBiome.x > 0.) {
    vec4 t = texture(uDetail, p * .06), s = texture(uDetail, p * .19 + .4); float crack = smoothstep(.035, .0, t.b) + .5 * smoothstep(.03, .0, s.b), drift = smoothstep(.5, .74, texture(uDetail, p * .031 + .2).r + (s.r - .5) * .3);
    n = normalize(vec3((s.r - .5) * .1, 1., (s.g - .5) * .1)); c = mix(uShallow, uDeep, deep * .8) * (.7 + .3 * t.r); c = mix(c, uFoam, clamp(crack * .55 + drift * .85 + smoothstep(-.7, .1, lake) * .8, 0., 1.)); float g = .82 * (1. - drift * .8);
    outColor = vec4(finished(hazy(lit(c, n, v, vAt, 1., g, 0., shaded(vAt, vec3(0, 1, 0))), vAt)), smoothstep(.62, .25, lake)); return;
  }
  float h = swell(p); n = normalize(vec3((h - swell(p + vec2(e, 0))) * .5, 1., (h - swell(p + vec2(0, e))) * .5));
  c = mix(uShallow, uDeep, smoothstep(.04, .85, deep)) * (.86 + .2 * h); a = mix(.42, .95, smoothstep(.0, .5, deep));
  float lap = sin(lake * 5.2 + uTime * 1.25 + h * 4.) * .5 + .5, rim = smoothstep(-1.15, -.02, lake), foam = rim * smoothstep(.62, .95, lap * .7 + texture(uDetail, p * .23 + uTime * .01).b * .55) + smoothstep(-.18, .06, lake) * .65; foam = clamp(foam, 0., 1.);
  float shade = shaded(vAt, vec3(0, 1, 0)), up = max(0., dot(n, v)), fresnel = .03 + .97 * pow(1. - up, 5.); vec3 seen = mirrored(reflect(-v, n));
  vec3 light = c * (uSunColor * max(0., dot(n, uSunWay)) * mix(.55, 1., shade) * .55 + uSkyColor * .8) + seen * (fresnel * .8 + .05) + uSunColor * pow(max(0., dot(reflect(-v, n), uSunWay)), 240.) * 5. * shade + flashes(vAt, n, c); light = mix(light, uFoam * (uSunColor * .32 * shade + uSkyColor * .55), foam * .85); a = max(a, foam);
  outColor = vec4(finished(hazy(light, vAt)), a * smoothstep(.55, .12, lake));
}`
// ---- what the detail is made of ---------------------------------------------------------------------------------------------------
const TILE_VERTEX = COMMON + `in vec3 position; out vec2 vSpot; void main() { vSpot = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`
/** Patches, grain, cells and blades that repeat without a seam. */
const TILE = COMMON + /* glsl */`
in vec2 vSpot; layout(location = 0) out vec4 outColor;
/** The remainder is taken in whole numbers: a card that rounds 47 / 47 to a hair less than one would leave a seam. */
float h2(vec2 p, vec2 n) { ivec2 m = ivec2(n + .5), q = ivec2(floor(p + .5)); q = ((q % m) + m) % m; return hash2(vec2(q) + n * .37); }
float h2(vec2 p, float n) { return h2(p, vec2(n)); }
float strands(vec2 p, vec2 n) { p *= n; vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i, n), h2(i + vec2(1, 0), n), f.x), mix(h2(i + vec2(0, 1), n), h2(i + vec2(1, 1), n), f.x), f.y); }
float ring(vec2 p, float n) { p *= n; vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i, n), h2(i + vec2(1, 0), n), f.x), mix(h2(i + vec2(0, 1), n), h2(i + vec2(1, 1), n), f.x), f.y); }
void main() {
  vec2 p = vSpot; float soft = ring(p, 5.) * .44 + ring(p, 11.) * .27 + ring(p, 23.) * .17 + ring(p, 47.) * .12, grain = ring(p, 97.) * .5 + ring(p, 211.) * .5, n = 9., one = 9., two = 9.; vec2 c = p * n + (vec2(ring(p, 13.), ring(p + .3, 13.)) - .5) * .5, i = floor(c);
  for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) { vec2 o = i + vec2(a, b), s = o + .15 + .7 * vec2(h2(o, n), h2(o + 31., n)) - c; float d = length(s); if (d < one) { two = one; one = d; } else two = min(two, d); }
  float blades = 0.; for (float k = 0.; k < 3.; k++) { float m = 60. + k * 26., w = ring(p + k * .21, 9.); float s = strands(vec2(p.x + (w - .5) * .05, p.y), vec2(m, 10. + k * 4.)); blades = max(blades, s * (.7 + .3 * ring(p + k, 31.))); }
  outColor = vec4(soft, mix(grain, soft, .2), clamp((two - one) * 1.15, 0., 1.), blades);
}`
// ---- marks ------------------------------------------------------------------------------------------------------------------------------
const STAMP_VERTEX = COMMON + /* glsl */`
in vec3 position; in vec4 world0; in vec4 world1; uniform vec4 uField; out vec2 vAt; flat out vec4 vSort;
void main() { float c = cos(world0.w), s = sin(world0.w); vec2 q = position.xy; vAt = q; q.y *= world1.z; q = vec2(c * q.x - s * q.y, s * q.x + c * q.y) * world0.z; vSort = world1; vec2 at = (world0.xy + q) * uField.xy; gl_Position = vec4(at * 2. - 1., 0., 1.); }`
const FEET = COMMON + /* glsl */`
in vec2 vAt; flat in vec4 vSort; layout(location = 0) out vec4 outColor;
void main() { float r = length(vAt); if (r > 1.) discard; float n = noise2(vAt * 3. + vSort.w); outColor = vec4(vSort.y * (1. - r * r) * (.5 + n), 0, 0, 0); }`
/** Kinds: 0 soot, 1 crater, 2 frost, 3 furrow, 4 mend. */
const SCAR = COMMON + /* glsl */`
in vec2 vAt; flat in vec4 vSort; layout(location = 0) out vec4 outColor;
void main() {
  if (vSort.x > 3.5) { outColor = vec4(0, 0, .5, vSort.y); return; }
  float r = length(vAt), a = atan(vAt.y, vAt.x), seed = vSort.w, w = noise2(vec2(cos(a), sin(a)) * 2.3 + seed) * .34 + noise2(vec2(cos(a), sin(a)) * 6. + seed * 1.7) * .16, e = r + w - .22; if (e > 1.) discard; float body = smoothstep(1., .25, e);
  if (vSort.x < .5) { float rays = smoothstep(.35, .75, noise2(vec2(a * 5. + seed, seed)) - r * .2); outColor = vec4(1., 0., .5, vSort.y * body * mix(.75, 1., rays)); }
  else if (vSort.x < 1.5) { float pit = smoothstep(.62, .1, e), wall = smoothstep(.5, .72, e) * smoothstep(1., .74, e); outColor = vec4(.35 + .5 * pit, 0., .5 - pit * .42 + wall * .3, vSort.y * max(body, wall)); }
  else if (vSort.x < 2.5) { float f = noise2(vAt * 7. + seed); outColor = vec4(0., 1., .5, vSort.y * body * (.45 + .75 * f)); }
  else outColor = vec4(.25, 0., .28, vSort.y * smoothstep(1., .5, abs(vAt.y)) * smoothstep(1., .6, abs(vAt.x)));
}`
export const SOOT = 0, CRATER = 1, FROST = 2, FURROW = 3
class Stamps {
  readonly target: RenderTargetTexture; private readonly mesh: Mesh; private readonly data = new Float32Array(STAMPS * 16); private many = 0; private fresh = true
  constructor(scene: Scene, light: Light, name: string, w: number, h: number, fragment: string, add: boolean, clear: Color4, size: number) {
    const target = this.target = new RenderTargetTexture(name, { width: Math.round(w * size), height: Math.round(h * size) }, scene, { generateMipMaps: false, generateDepthBuffer: false, samplingMode: Constants.TEXTURE_BILINEAR_SAMPLINGMODE, type: Constants.TEXTURETYPE_UNSIGNED_BYTE })
    target.wrapU = target.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE
    const mesh = this.mesh = new Mesh(name + ' stamps', scene), material = light.material(scene, name + ' stamps', STAMP_VERTEX, fragment, { uniforms: ['uField'], blend: !add, add, both: true, lit: false })
    material.setVector4('uField', new Vector4(1 / w, 1 / h, 0, 0)); mesh.setVerticesBuffer(new VertexBuffer(scene.getEngine(), new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 'position', false, undefined, 3)); mesh.setIndices([0, 1, 2, 0, 2, 3], 4)
    material.depthFunction = Constants.ALWAYS; mesh.material = material; mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true; mesh.doNotSyncBoundingInfo = true; mesh.layerMask = 0x10000000
    lasting(mesh, () => ({ matrix: this.data })); mesh.thinInstanceCount = 0
    target.renderList = [mesh]; target.refreshRate = 0; target.noPrePassRenderer = true
    // Whatever is there stays there: the picture is wiped once and never again.
    target.onClearObservable.add(engine => { if (this.fresh) { engine.clear(clear, true, false, false); this.fresh = false } })
    scene.customRenderTargets.push(target); scene.getEngine().onContextRestoredObservable.add(() => { this.fresh = true })
  }
  add(kind: number, x: number, z: number, r: number, strength: number, turn = Math.random() * 6.283, narrow = 1) { if (this.many < STAMPS) { const k = this.many++ * 16; this.data[k] = x; this.data[k + 1] = z; this.data[k + 2] = r; this.data[k + 3] = turn; this.data[k + 4] = kind; this.data[k + 5] = strength; this.data[k + 6] = narrow; this.data[k + 7] = Math.random() * 90 } }
  flush() {
    if (!this.many && !this.fresh) return
    // The shader has to be there, or the first marks would be lost.
    if (!this.mesh.material!.isReady(this.mesh, true)) return
    this.mesh.thinInstanceCount = this.many; if (this.many) this.mesh.thinInstancePartialBufferUpdate('matrix', this.many, 0)
    this.many = 0; this.target.resetRefreshCounter()
  }
}
// ---- the sky --------------------------------------------------------------------------------------------------------------------------------
const SKY_VERTEX = COMMON + /* glsl */`
in vec3 position; uniform mat4 viewProjection; out vec3 vWay; void main() { vWay = position; vec4 at = viewProjection * vec4(uEye + position * 60., 1.); gl_Position = at.xyww * vec4(1., 1., .99999, 1.); }`
const SKY = COMMON + /* glsl */`
in vec3 vWay; layout(location = 0) out vec4 outColor; uniform vec3 uZenith, uHorizon, uCloud, uDusk, uPeaks; uniform vec4 uWeather;
float crest(float a, float k) { float s = 0., m = .5, f = 3. + k * 2.; for (int i = 0; i < 5; i++) { vec2 q = vec2(cos(a), sin(a)) * f + k * 13.; s += m * (1. - abs(noise2(q) * 2. - 1.)); f *= 2.05; m *= .5; } return s; }
void main() {
  vec3 w = normalize(vWay); float up = w.y, sun = max(0., dot(w, uSunWay)); vec3 c = mix(uHorizon, uZenith, pow(clamp(up, 0., 1.), .55)); c = mix(c, uHaze, smoothstep(.1, -.02, up));
  c += uSunColor * (.05 * pow(sun, 6.) + .22 * pow(sun, 60.) + 3. * smoothstep(.99955, .9998, sun));
  if (up > .015) { vec2 q = w.xz / (up + .16) * 1.5 + uTime * vec2(.006, .003); float d = fbm2(q + fbm2(q * 1.7) * .7), body = smoothstep(1. - uWeather.x - .12, 1. - uWeather.x + .3, d), lights = clamp((d - fbm2(q + uSunWay.xz * .16)) * 3.4 + .55, 0., 1.); c = mix(c, mix(uDusk, uCloud, lights) * 1.05 + uSunColor * .12 * pow(sun, 8.), body * smoothstep(.015, .16, up) * .92); }
  // Three ranges, each paler than the one before it.
  float a = atan(w.z, w.x);
  for (int k = 2; k >= 0; k--) { float f = float(k), top = (.035 + .03 * f) * (.35 + 1.25 * crest(a, f)); if (up < top) {
    // Ribs run down from the crests; snow keeps to the heights and to the gullies between them.
    float t = up / top, rib = noise2(vec2(a * 46. + (1. - t) * 1.6 * sin(a * 23. + f), t * 1.5 + f * 7.)) * .65 + noise2(vec2(a * 118. + (1. - t) * 2.2, t * 2.5 + f)) * .35, edge = crest(a + .012, f) - crest(a - .012, f), sunny = clamp(edge * 4. * sign(uSunWay.x * -sin(a) + uSunWay.z * cos(a)) + .5, 0., 1.);
    vec3 m = uPeaks * (.6 + .26 * sunny + .2 * (rib - .5)); m = mix(m, mix(vec3(.86, .9, .96), uHaze, .3) * (.86 + .14 * sunny), smoothstep(uWeather.y, uWeather.y + .22, t + (.5 - rib) * .42) * .8);
    c = mix(mix(m, uHaze, .34 + .2 * f), uHaze, smoothstep(.62, .0, t) * .9);
  } }
  outColor = vec4(finished(c), 1.);
}`

/** What lies where: read by the shaders of the ground and the grass alike. */
export class Land {
  readonly lay: Lay; readonly palette: Palette; readonly cover: Uint8Array; readonly wide: number; readonly deep: number
  readonly trod: Stamps; readonly scars: Stamps; readonly skin: Mesh; readonly where: RawTexture
  private readonly coverMap: RawTexture; private readonly detail: RenderTargetTexture; private readonly gates: number[]
  private readonly distances: Uint8Array; private mended = 0
  constructor(readonly scene: Scene, readonly light: Light, readonly map: BattleMap) {
    const lay = this.lay = layOf(map), land = this.palette = PALETTES[map.biome], { w, h } = map, engine = scene.getEngine(), q = light.quality
    // ---- distances
    const wide = this.wide = Math.round((w + MARGIN * 2) * FINE), deep = this.deep = Math.round((h + MARGIN * 2) * FINE), where = this.distances = new Uint8Array(wide * deep * 4), code = (d: number) => clamp(Math.round(d * 14 + 128), 0, 255); this.cover = new Uint8Array(wide * deep * 4)
    for (let j = 0, k = 0; j < deep; j++) for (let i = 0; i < wide; i++, k += 4) { const x = (i + .5) / FINE - MARGIN, z = (j + .5) / FINE - MARGIN; where[k] = code(lay.lakeAt(x, z)); where[k + 1] = code(lay.woodAt(x, z)); where[k + 2] = code(lay.ridgeAt(x, z)); where[k + 3] = 255 }
    /** A stretch of road: every point learns how far it is to the line, not just to its ends. */
    const worn = (x1: number, z1: number, x2: number, z2: number) => {
      const r = 5, dx = x2 - x1, dz = z2 - z1, l = dx * dx + dz * dz || 1, i0 = Math.max(0, Math.floor((Math.min(x1, x2) - r + MARGIN) * FINE)), i1 = Math.min(wide - 1, Math.ceil((Math.max(x1, x2) + r + MARGIN) * FINE)), j0 = Math.max(0, Math.floor((Math.min(z1, z2) - r + MARGIN) * FINE)), j1 = Math.min(deep - 1, Math.ceil((Math.max(z1, z2) + r + MARGIN) * FINE))
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const px = (i + .5) / FINE - MARGIN - x1, pz = (j + .5) / FINE - MARGIN - z1, u = clamp((px * dx + pz * dz) / l, 0, 1), d = Math.hypot(px - dx * u, pz - dz * u), k = (j * wide + i) * 4 + 3, v = Math.min(255, Math.round(d / 8 * 255)); if (v < where[k]) where[k] = v }
    }
    for (const road of map.roads) for (let k = 0; k + 1 < road.n; k += 3) { const n = Math.min(road.n - 1, k + 3); worn(road.x[k], road.z[k], road.x[n], road.z[n]) }
    for (const g of map.gates) { let x = g.x, z = g.z; for (let u = 1.5; u < MARGIN + 6; u += 1.5) { const bend = Math.sin(u * .055 + g.x) * u * .16, nx = g.x - g.dx * u + g.dz * bend, nz = g.z - g.dz * u - g.dx * bend; worn(x, z, nx, nz); x = nx; z = nz } }
    this.where = this.raw(where); this.coverMap = this.raw(this.cover)
    // ---- detail, drawn once by the graphics card
    const size = q > 1 ? 1024 : 512, detail = this.detail = new RenderTargetTexture('detail', size, scene, { generateMipMaps: true, generateDepthBuffer: false, samplingMode: Constants.TEXTURE_TRILINEAR_SAMPLINGMODE, type: Constants.TEXTURETYPE_UNSIGNED_BYTE }), sheet = new Mesh('detail sheet', scene), once = light.material(scene, 'detail', TILE_VERTEX, TILE, { both: true, lit: false })
    detail.wrapU = detail.wrapV = Constants.TEXTURE_WRAP_ADDRESSMODE; detail.anisotropicFilteringLevel = q > 1 ? 8 : 2; sheet.setVerticesBuffer(new VertexBuffer(engine, new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 'position', false, undefined, 3)); sheet.setIndices([0, 1, 2, 0, 2, 3], 4); once.depthFunction = Constants.ALWAYS; once.disableDepthWrite = true; sheet.material = once; sheet.alwaysSelectAsActiveMesh = true; sheet.doNotSyncBoundingInfo = true; sheet.layerMask = 0x10000000
    detail.renderList = [sheet]; detail.refreshRate = RenderTargetTexture.REFRESHRATE_RENDER_ONCE; detail.noPrePassRenderer = true; scene.customRenderTargets.push(detail); engine.onContextRestoredObservable.add(() => detail.resetRefreshCounter())
    // ---- marks
    const texels = q > 2 ? 11 : q > 1 ? 9 : q ? 7 : 5; this.trod = new Stamps(scene, light, 'trod', w, h, FEET, true, new Color4(0, 0, 0, 0), Math.min(7, texels)); this.scars = new Stamps(scene, light, 'scars', w, h, SCAR, false, new Color4(0, 0, .5, 0), texels)
    // ---- the ground
    const flat = [Math.max(0, +!!land.ice), Math.max(0, +!!land.lava), map.biome === 'desert' ? 1 : map.biome === 'volcano' ? .8 : 0, .3 + land.clouded] as const, biome = new Vector4(...flat)
    this.gates = Array(16).fill(0); map.gates.slice(0, 4).forEach((g, i) => { this.gates[i * 4] = g.x - g.dx * 3; this.gates[i * 4 + 1] = g.z - g.dz * 3; this.gates[i * 4 + 2] = .5; this.gates[i * 4 + 3] = 17 })
    const decks = Array(16).fill(0); map.crossings.slice(0, 4).forEach((c, i) => { decks[i * 4] = c.x; decks[i * 4 + 1] = c.z; decks[i * 4 + 2] = c.w / 2 + KERB * .6; decks[i * 4 + 3] = c.len / 2 + 1.2 })
    const samplers = ['uWhere', 'uCover', 'uDetail', 'uTrod', 'uScars'], ground = light.material(scene, 'ground', SKIN_VERTEX, SKIN, { attributes: ['normal'], samplers, uniforms: ['uArea', 'uField', 'uGrass', 'uDry', 'uShadeGreen', 'uSand', 'uRock', 'uDirt', 'uWet', 'uPave', 'uGlow', 'uGates', 'uDecks', 'uBiome'] })
    this.lend(ground); ground.setVector3('uGrass', colorOf(land.grass)).setVector3('uDry', colorOf(land.dry)).setVector3('uShadeGreen', colorOf(land.shade)).setVector3('uSand', colorOf(land.sand)).setVector3('uRock', colorOf(land.rock)).setVector3('uDirt', colorOf(land.dirt)).setVector3('uWet', colorOf(land.wet)).setVector3('uPave', colorOf(land.ice ? '#a6b0bc' : land.lava ? '#6b6064' : '#a09887')).setVector3('uGlow', colorOf('#ff6a22', 2.2)).setArray4('uGates', this.gates).setArray4('uDecks', decks).setVector4('uBiome', biome)
    this.skin = this.sheet(ground)
    if (lay.lakeAt !== undefined && map.shapes.some(s => s.kind === 'lake') || map.hurdles.some(o => o.kind === 'brook')) {
      const water = light.material(scene, 'water', WATER_VERTEX, WATER, { samplers, uniforms: ['uArea', 'uField', 'uShallow', 'uDeep', 'uFoam', 'uBiome'], blend: true }), mesh = new Mesh('water', scene), a = 14
      this.lend(water); water.setVector3('uShallow', colorOf(land.water)).setVector3('uDeep', colorOf(land.deep)).setVector3('uFoam', colorOf(land.foam)).setVector4('uBiome', biome)
      const y = land.ice ? -.16 : WATER_Y + (land.lava ? .1 : 0); mesh.setVerticesBuffer(new VertexBuffer(engine, new Float32Array([-a, y, -a, w + a, y, -a, w + a, y, h + a, -a, y, h + a]), 'position', false, undefined, 3)); mesh.setIndices([0, 2, 1, 0, 3, 2], 4); water.backFaceCulling = false; mesh.material = water; mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true; mesh.doNotSyncBoundingInfo = true; mesh.alphaIndex = 1
    }
    // ---- the sky
    const sky = light.material(scene, 'sky', SKY_VERTEX, SKY, { uniforms: ['uZenith', 'uHorizon', 'uCloud', 'uDusk', 'uPeaks', 'uWeather'], both: true, lit: false }), dome = new Mesh('sky', scene), points: number[] = [], index: number[] = [], A = 24, B = 12
    for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) { const a = i / A * 6.28319, b = -1.5708 + j / B * 3.14159; points.push(Math.cos(b) * Math.cos(a), Math.sin(b), Math.cos(b) * Math.sin(a)) } for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const k = j * (A + 1) + i; index.push(k, k + 1, k + A + 2, k, k + A + 2, k + A + 1) }
    dome.setVerticesBuffer(new VertexBuffer(engine, new Float32Array(points), 'position', false, undefined, 3)); dome.setIndices(index, points.length / 3); sky.setVector3('uZenith', colorOf(land.zenith)).setVector3('uHorizon', colorOf(land.horizon)).setVector3('uCloud', colorOf(land.cloud)).setVector3('uDusk', colorOf(land.dusk)).setVector3('uPeaks', colorOf(land.peaks)).setVector4('uWeather', new Vector4(land.clouded, land.snowline, 0, 0)); sky.disableDepthWrite = true; dome.material = sky; dome.isPickable = false; dome.alwaysSelectAsActiveMesh = true; dome.doNotSyncBoundingInfo = true; dome.renderingGroupId = 0; dome.alphaIndex = 0
  }
  private raw(data: Uint8Array) { const t = new RawTexture(data, this.wide, this.deep, Constants.TEXTUREFORMAT_RGBA, this.scene, false, false, Constants.TEXTURE_BILINEAR_SAMPLINGMODE); t.wrapU = t.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE; return t }
  /** Gives a material everything the ground knows about itself. */
  lend(material: ShaderMaterial) {
    const { w, h } = this.map
    material.setTexture('uWhere', this.where).setTexture('uCover', this.coverMap).setTexture('uDetail', this.detail).setTexture('uTrod', this.trod.target).setTexture('uScars', this.scars.target)
    material.setVector4('uArea', new Vector4(FINE / this.wide, FINE / this.deep, MARGIN, MARGIN)).setVector4('uField', new Vector4(1 / w, 1 / h, 0, 0)); return material
  }
  /** Lines of the grid: close together on the field, further and further apart in the country around it. */
  private static lines(long: number) { const out: number[] = []; let s = 1, x = -6; const head: number[] = []; while (x > -BEYOND) { x -= s; s *= 1.17; head.push(Math.max(-BEYOND, x)) } out.push(...head.reverse()); for (let v = -6; v < long + 6; v += .75) out.push(v); out.push(long + 6); s = 1; x = long + 6; while (x < long + BEYOND) { x += s; s *= 1.17; out.push(Math.min(long + BEYOND, x)) } return out }
  private sheet(material: ShaderMaterial) {
    const { map: { w, h }, lay, scene } = this, xs = Land.lines(w), zs = Land.lines(h), nx = xs.length, nz = zs.length, high = new Float32Array(nx * nz), at = new Float32Array(nx * nz * 3), normal = new Float32Array(nx * nz * 3), index = new Uint32Array((nx - 1) * (nz - 1) * 6)
    for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++, k++) { high[k] = lay.height(xs[i], zs[j]); at[k * 3] = xs[i]; at[k * 3 + 1] = high[k]; at[k * 3 + 2] = zs[j] }
    for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++, k++) { const i0 = Math.max(0, i - 1), i1 = Math.min(nx - 1, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(nz - 1, j + 1), dx = (high[j * nx + i1] - high[j * nx + i0]) / (xs[i1] - xs[i0]), dz = (high[j1 * nx + i] - high[j0 * nx + i]) / (zs[j1] - zs[j0]), l = Math.hypot(dx, 1, dz); normal[k * 3] = -dx / l; normal[k * 3 + 1] = 1 / l; normal[k * 3 + 2] = -dz / l }
    for (let j = 0, k = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; index[k++] = a; index[k++] = c; index[k++] = b; index[k++] = b; index[k++] = c; index[k++] = d }
    const mesh = new Mesh('ground', scene), engine = scene.getEngine(); mesh.setVerticesBuffer(new VertexBuffer(engine, at, 'position', false, undefined, 3)); mesh.setVerticesBuffer(new VertexBuffer(engine, normal, 'normal', false, undefined, 3)); mesh.setIndices(index, nx * nz)
    mesh.material = material; mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true; mesh.doNotSyncBoundingInfo = true; return mesh
  }
  /** Darkens (0), strews with leaves (1), paves (2) or thins the grass of (3) a round patch. */
  blot(channel: 0 | 1 | 2 | 3, x: number, z: number, r: number, much: number) {
    const { wide, deep, cover } = this, i0 = Math.max(0, Math.floor((x - r + MARGIN) * FINE)), i1 = Math.min(wide - 1, Math.ceil((x + r + MARGIN) * FINE)), j0 = Math.max(0, Math.floor((z - r + MARGIN) * FINE)), j1 = Math.min(deep - 1, Math.ceil((z + r + MARGIN) * FINE))
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot((i + .5) / FINE - MARGIN - x, (j + .5) / FINE - MARGIN - z) / r; if (d >= 1) continue; const k = (j * wide + i) * 4 + channel, t = 1 - d, v = much * Math.min(1, t * 1.8) * 255; cover[k] = Math.max(cover[k], v) }
  }
  /** Hands the changed cover to the graphics card. */
  settle() { this.coverMap.update(this.cover) }
  /** Numbers of the maps at a point, for the grass and for whatever is placed on the ground. */
  private readonly relief = new Map<number, number>()
  /** How high the ground is, with the bed of the lakes and the tops of the ridges. Nobody breaks through ice. */
  high(x: number, z: number) {
    const u = x * 2 + 256, v = z * 2 + 256, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, at = (p: number, q: number) => { const k = q * 1024 + p; let y = this.relief.get(k); if (y === undefined) this.relief.set(k, y = Math.max(this.palette.ice ? -.15 : -1.6, this.lay.height((p - 256) / 2, (q - 256) / 2))); return y }
    return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b
  }
  read(x: number, z: number) { const i = clamp(Math.floor((x + MARGIN) * FINE), 0, this.wide - 1), j = clamp(Math.floor((z + MARGIN) * FINE), 0, this.deep - 1), k = (j * this.wide + i) * 4, d = this.distances, c = this.cover; return { lake: (d[k] - 128) / 14, wood: (d[k + 1] - 128) / 14, ridge: (d[k + 2] - 128) / 14, road: d[k + 3] / 255 * 8, shade: c[k] / 255, litter: c[k + 1] / 255, paved: c[k + 2] / 255, bare: c[k + 3] / 255 } }
  /** How much the ground about a gate glows, from 0 to 1. */
  stir(gate: number, power: number) { this.gates[gate * 4 + 2] = power }
  frame(now: number) {
    // Rain, wind and new grass close the wounds again, very slowly.
    if (now - this.mended > 2.4) { this.mended = now; const { w, h } = this.map; this.scars.add(4, w / 2, h / 2, Math.max(w, h), .014, 0) }
    this.trod.flush(); this.scars.flush()
  }
}
