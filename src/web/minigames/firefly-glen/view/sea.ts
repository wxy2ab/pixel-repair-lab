// The bay around the valley: shallows and surf, the open water, and the long edge in front where the sea runs over into the
// clouds. Where no land has been reached yet the clouds still lie on the water.
import * as THREE from 'three'
import { footOf, inland, offIsle, SEA, steepness } from '../coast'
import { ISLES } from '../isles'
import { BOX, mix } from '../world'
import { geometry } from './ground'
import { glenMaterial, type Look } from './look'
import type { Area } from './maps'
import { CLOUD_SEA, type SkyLook } from './sky'

/** The part of the sea that has shores. */
const BAY: Area = { x0: -102, z0: -86, x1: 106, z1: 24 }, PER = 2
/** Metres to the coast of the valley (land is positive) and how softly it runs out, then the same for the nearest isle. */
export class Shores {
  readonly w = (BAY.x1 - BAY.x0) * PER; readonly h = (BAY.z1 - BAY.z0) * PER; readonly texture: THREE.DataTexture; private readonly data = new Uint16Array(this.w * this.h * 4); private readonly near = new Float32Array(this.w * this.h)
  constructor() { this.texture = new THREE.DataTexture(this.data, this.w, this.h, THREE.RGBAFormat, THREE.HalfFloatType); this.texture.magFilter = this.texture.minFilter = THREE.LinearFilter }
  get frame() { return new THREE.Vector4(BAY.x0, BAY.z0, 1 / (BAY.x1 - BAY.x0), 1 / (BAY.z1 - BAY.z0)) }
  /** Measured in a few strips, so that the page stays alive. */
  slices(): (() => void)[] {
    const strips = 6, list: (() => void)[] = []
    for (let s = 0; s < strips; s++) list.push(() => {
      for (let j = Math.floor(this.h * s / strips); j < Math.floor(this.h * (s + 1) / strips); j++) for (let i = 0; i < this.w; i++) {
        const x = BAY.x0 + (i + .5) / PER, z = BAY.z0 + (j + .5) / PER, home = x > BOX.x0 && x < BOX.x1 && z > BOX.z0
        // Also far out at sea it has to be exact: the clouds on the water go by it, and every step would be a straight edge in them.
        const l = home ? 3 : inland(x, z), k = (j * this.w + i) * 4, half = THREE.DataUtils.toHalfFloat; let isle = -90, soft = 0, sum = 0
        for (const i of ISLES) if (Math.abs(x - i.x) < i.rx + 24 && Math.abs(z - i.z) < i.rz + 24) { const d = footOf(i) - .5 - offIsle(i, x, z), w = Math.max(.05, -d) ** -4; isle = Math.max(isle, d); sum += w; if (i.y <= 3) soft += .75 * w }
        this.near[k >> 2] = l; this.data[k] = half(Math.max(-90, Math.min(12, l))); this.data[k + 1] = half(home ? 0 : 1 - steepness(x, z)); this.data[k + 2] = half(Math.min(12, isle)); this.data[k + 3] = half(sum ? soft / sum : 0)
      }
    })
    return [...list, () => { this.texture.needsUpdate = true }]
  }
  /** Metres to the coast of the valley, negative out at sea. */
  at(x: number, z: number) {
    const u = Math.max(0, Math.min(this.w - 1.001, (x - BAY.x0) * PER - .5)), v = Math.max(0, Math.min(this.h - 1.001, (z - BAY.z0) * PER - .5)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * this.w + i
    return mix(mix(this.near[k], this.near[k + 1], a), mix(this.near[k + this.w], this.near[k + this.w + 1], a), b) - Math.hypot(Math.max(BAY.x0 - x, x - BAY.x1, 0), Math.max(BAY.z0 - z, 0))
  }
}

/** Where the clouds lie on the water: 0 open, 1 closed. `uShown` tells for every isle how far its clouds have parted. */
const VEIL = /* glsl */`
  uniform sampler2D uShore; uniform vec4 uShoreAt, uIsles[5]; uniform vec2 uHome[5]; uniform float uShown[5];
  /** Metres out from the nearest shore there is by now, and how softly it runs out; half way between two shores the one
   *  becomes the other. Then where that is: 0 half way over, 1 at either side. An isle takes its surf along. */
  vec3 shoreAt(vec2 p, out float coast) {
    vec4 s = texture2D(uShore, (p - uShoreAt.xy) * uShoreAt.zw); coast = -s.r; vec3 best = vec3(-s.r, s.g, 1.); vec2 at = p; float least = 2.6;
    for (int i = 0; i < 5; i++) { float q = length((p - uIsles[i].xy) / uIsles[i].zw); if (q < least && uShown[i] > .001) { least = q; at = p - uIsles[i].xy + uHome[i]; } }
    if (least < 2.5) { vec4 i = texture2D(uShore, (at - uShoreAt.xy) * uShoreAt.zw); float own = max(best.x, 0.), over = own / (own + max(-i.b, 0.) + .01); best = vec3(min(best.x, -i.b), mix(best.y, i.a, smoothstep(.2, .8, over)), abs(over * 2. - 1.)); } return best;
  }
  float veilAt(vec2 p, float coast) {
    float clear = smoothstep(35., 13., coast), over = 0.;
    for (int i = 0; i < 5; i++) { float q = length((p - uIsles[i].xy) / uIsles[i].zw), s = uShown[i]; clear = max(clear, s * smoothstep(2.15, 1.5, q)); over = max(over, (1. - s) * smoothstep(1.5, 1.1, q)); }
    float wisp = nz(p * .009 + uTime * .0007).r * .62 + nz(p * .031 - uTime * .0011).r * .38;
    return smoothstep(.26, .74, 1. - clear * (1. - over) + (wisp - .5) * .62);
  }`
/** Pale over sand, green over the shelf, blue where it drops away; then daylight in the water and the sky on it. */
const WATER = /* glsl */`
  vec3 depths(float deep) { vec3 body = mix(vec3(.17, .56, .5), vec3(.032, .31, .39), smoothstep(.15, 1.25, deep)); body = mix(body, vec3(.012, .135, .25), smoothstep(1., 3.2, deep)); return mix(vec3(.42, .37, .24), body, smoothstep(0., .34, deep + .06)); }
  vec3 mirrored(vec3 body, vec3 n, vec3 eye, float shade) {
    vec3 light = body * (uSunCol * (.24 + .62 * max(uSun.y, 0.)) * mix(.5, 1., shade) + uSky * .78), h = reflect(-eye, n); float fres = .035 + .965 * pow(1. - clamp(dot(eye, n), 0., 1.), 5.);
    return mix(light, mix(uEdge, uTop, 1. - exp(-max(h.y, 0.) * 3.)), clamp(fres * 1.25 + .05, 0., 1.));
  }`
/** `places`: where every isle is by now and how large it is. `shown`: 0 hidden in the clouds, 1 in the open bay. */
export type Sea = { group: THREE.Group; shores: Shores; places: { value: THREE.Vector4[] }; shown: { value: number[] }; slices: (() => void)[] }

export function sea(look: Look, sky: SkyLook, rain: { value: THREE.Vector2 }, direct: boolean): Sea {
  const group = new THREE.Group(), shores = new Shores(), shown = { value: ISLES.map(() => 0) }, places = { value: ISLES.map(i => new THREE.Vector4(i.x, i.z, i.rx, i.rz)) }
  const extra = { ...sky, uShore: { value: shores.texture as THREE.Texture }, uShoreAt: { value: shores.frame }, uIsles: places, uHome: { value: ISLES.map(i => new THREE.Vector2(i.x, i.z)) }, uShown: shown, uRain: rain }
  const water = glenMaterial(look, {
    direct, extra, vertex: 'void main() { place(modelMatrix * vec4(position, 1.), vec3(0., 1., 0.)); }',
    fragment: /* glsl */`
      ${CLOUD_SEA} ${VEIL} ${WATER} uniform vec2 uRain;
      void main() {
        vec2 p = vWorld.xz; float coast; vec3 s = shoreAt(p, coast); float off = max(s.x, 0.), veil = veilAt(p, coast); vec3 eye = normalize(cameraPosition - vWorld), cloud = vec3(0.);
        if (veil > .003) cloud = cloudSea(-eye); if (veil > .997) { dissolve(cloud, cloud, 1.); return; }
        float t = uTime, px = length(fwidth(p)), near = 1. - smoothstep(.08, .5, px);
        vec4 a = nz(p * .0105 + vec2(t * .0019, t * .0011)), b = nz(p * .034 + vec2(-t * .0034, t * .0021)), c = nz(p.yx * .036 + vec2(t * .0029, t * .0033)), d = nz(p * .115 + vec2(t * .009, -t * .006));
        vec3 n = normalize(vec3((a.r - .5) * .2 + (b.r - .5) * .3 + (d.r - .5) * .34 * near, 1., (c.r - .5) * .38 + (d.g - .5) * .1 * near));
        if (uRain.x > .01) { vec2 q = p * 1.7, i = floor(q), r = fract(q) - .5; float age = fract(t * 1.1 + rnd(i)), l = length(r); n = normalize(n + vec3(r.x, 0., r.y) * smoothstep(.07, 0., abs(l - age * .5)) * (1. - age) * step(rnd(i + floor(t * 1.1 + rnd(i))), uRain.x) * 6. * near); }
        float deep = off / mix(2.6, 7.6, s.y) + (a.r - .5) * .5 * smoothstep(1., 6., off), shade = sunShade() * cloudShade(p);
        vec3 body = depths(deep);
        // Sunlight drawn into nets on the ground of the shallows.
        vec4 e = nz(p * .06 + vec2(t * .004, 0.)), f = nz(p * .071 - vec2(0., t * .005)); body *= 1. + 1.1 * pow(clamp(1. - abs(e.b - f.b) * 3., 0., 1.), 6.) * smoothstep(1.4, .2, deep) * near;
        vec3 light = mirrored(body, n, eye, shade); float toSun = max(dot(reflect(-eye, n), uSun), 0.);
        // A road of light towards the sun or the moon, broken into sparks.
        float glint = smoothstep(.6, .82, nz(p * .21 + vec2(t * .021, t * .013)).r * .5 + nz(p * .17 - vec2(t * .017, t * .006)).r * .5 + .12);
        light += uSunCol * shade * (pow(toSun, 220.) * 2.6 + pow(toSun, 22.) * (.07 + glint * .95));
        vec2 at = (p - uBox.xy) * uBox.zw; if (uNight > .04 && at.x > 0. && at.x < 1. && at.y > 0. && at.y < 1.) { vec2 down = normalize(eye.xz) * uBox.zw; vec3 lamps = vec3(0.); for (int i = 0; i < 4; i++) { vec3 l = texture2D(uLamp, at - down * (float(i) * 1.2 + .3) + n.xz * uBox.zw * 2.2).rgb; lamps += l * l * (1. - float(i) * .2); } light += min(lamps, vec3(.9)) * vec3(1., .8, .55) * (.07 + .85 * smoothstep(.5, .8, d.r * .55 + b.r * .5)); }
        // Waves come in over the sand one after the other; rocks are washed white all the time.
        float roll = off * .3 + t * .13 + (a.r - .5) * 2.2, crest = fract(roll), wave = smoothstep(0., .07, crest) * smoothstep(.44, .1, crest) * smoothstep(8.5, 1.2, off) * smoothstep(.25, .8, s.y) * smoothstep(.08, .5, s.z);
        float hem = smoothstep(.75, .1, off + (b.r - .5) * 1.1 + sin(t * .8 + a.r * 14.) * .22), rock = smoothstep(2.1, .2, off + (d.r - .5) * 2.4) * (1. - s.y);
        float foam = clamp(max(hem * .95, max(wave * .85, rock * .8)) * smoothstep(.25, .62, d.r * .6 + c.r * .5) * 1.25, 0., 1.); light = mix(light, (uSunCol * .36 * shade + uSky * .85) * vec3(.93, .98, 1.), foam * .85);
        // Under a blessing: petals and gold leaves drift along the coast, the surf of a summer night glows, and in winter floes with bright seams swim on it.
        vec2 gift = spell(p);
        if (gift.x + gift.y > .001) {
          vec4 g = fallen(p + vec2(t * .16, t * .05) + n.xz * .3, gift.x * smoothstep(24., 2., off), near); light = mix(light, lit(g.rgb, vec3(0., 1., 0.), .3, 1.), g.a * .8);
          float floe = smoothstep(.3, .52, nz(p * .043 + vec2(t * .0006, 0.)).b) * smoothstep(-.3, .3, nz(p * .012 + .4).r - .42) * smoothstep(.3, 1.6, off); light = mix(light, vec3(.5, .62, .82) * (uSunCol * .5 * shade + uSky * 1.1), floe * uGift.w * gift.x * .72);
          light += vec3(.12, 1.05, .85) * (foam * .9 + wave * .35 + .1 * smoothstep(5., 0., off)) * uGift.y * gift.x;
          vec2 q = p * 1.25, i = floor(q), r = fract(q) - .5; float beat = t * .7 + rnd(i + 3.) * 30., one = step(.88, rnd(i + floor(beat) * .7)) * sin(3.1416 * fract(beat)) * exp(-dot(r, r) * 24.);
          light += (uAura + .15) * (one * (uGift.x * .6 + uGift.y * 1.7 + uGift.z * 1.5 + uGift.w * 2.1) * gift.x * mix(.45, 1., uNight) * mix(.2, 1., near) + gift.y * (.2 + .8 * c.r) * .7);
        }
        dissolve(light, cloud, veil);
      }`,
  })
  const lay = () => {
    const xyz: number[] = [], index: number[] = [], ids = new Map<string, number>(), id = (x: number, z: number) => { const key = `${x},${z}`; let n = ids.get(key); if (n === undefined) { n = xyz.length / 3; ids.set(key, n); xyz.push(x, SEA, z) } return n }
    const square = (x0: number, z0: number, x1: number, z1: number) => { const a = id(x0, z0), b = id(x1, z0), c = id(x1, z1), d = id(x0, z1); index.push(a, d, c, a, c, b) }
    // Nothing is drawn where there is only land above.
    const xs = Array.from({ length: 53 }, (_, i) => BAY.x0 + i * 4), zs = [...Array.from({ length: 27 }, (_, i) => BAY.z0 + i * 4), BOX.z1]
    for (let j = 1; j < zs.length; j++) for (let i = 1; i < xs.length; i++) { let land = true; for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1], [.5, .5]]) if (shores.at(mix(xs[i - 1], xs[i], u), mix(zs[j - 1], zs[j], v)) < 1.4) land = false; if (!land) square(xs[i - 1], zs[j - 1], xs[i], zs[j]) }
    const far = 460; square(-far, -far, far, BAY.z0); square(-far, BAY.z0, BAY.x0, BOX.z1); square(BAY.x1, BAY.z0, far, BOX.z1)
    const mesh = new THREE.Mesh(geometry(xyz, index, {}, new Array(xyz.length).fill(0).map((_, i) => i % 3 === 1 ? 1 : 0)), water); mesh.receiveShadow = true; mesh.frustumCulled = false; group.add(mesh)
  }
  // The edge in front: a smooth lip, then a curtain that goes to pieces on its way down.
  const spill = () => {
    const xyz: number[] = [], flow: number[] = [], index: number[] = [], rows = 22, deep = 34
    for (const [from, to] of [[-150, -34], [34, 150]] as const) {
      const n = to - from, first = xyz.length / 3
      for (let i = 0; i <= n; i++) for (let j = 0; j <= rows; j++) { const t = j / rows, fall = t < .1 ? 0 : (t - .1) / .9, x = from + i; xyz.push(x, SEA - deep * (fall * .5 + fall * fall * .5), BOX.z1 - .02 + 2.4 * (t < .1 ? t * 3 : .3 + .7 * Math.sqrt(fall))); flow.push(x, deep * fall, -shores.at(x, BOX.z1 - .3)); if (i && j) { const k = first + i * (rows + 1) + j; index.push(k - rows - 2, k - rows - 1, k - 1, k - 1, k - rows - 1, k) } }
    }
    const mesh = new THREE.Mesh(geometry(xyz, index, { flow: [flow, 3] }), glenMaterial(look, {
      direct, extra, side: THREE.DoubleSide, vertex: 'attribute vec3 flow; varying vec3 vFlow; void main() { vFlow = flow; place(modelMatrix * vec4(position, 1.), normal); }',
      fragment: /* glsl */`
        ${CLOUD_SEA} ${VEIL} ${WATER} varying vec3 vFlow;
        void main() {
          float t = uTime, x = vFlow.x, down = vFlow.y, off = vFlow.z, coast; vec3 s = shoreAt(vec2(x, 22.8), coast); vec4 a = nz(vec2(x * .043, down * .012 - t * .05)), b = nz(vec2(x * .11 + .3, down * .03 - t * .11)), big = nz(vec2(x * .009 + .2, t * .002));
          // Near the shore only a thin sheet comes over the edge.
          if (off < .05 + down * .035 + (b.r - .5) * .5) discard;
          vec3 cloud = cloudSea(normalize(vWorld - cameraPosition)); float gone = max(veilAt(vWorld.xz, abs(x) - 44.), smoothstep(-6., -25., vWorld.y + (a.r - .5) * 9. + (big.r - .5) * 9.));
          // It leaves the bay with the colour it had there and turns white on the way down.
          float streak = smoothstep(.34, .74, a.a * .6 + b.a * .5), quick = smoothstep(.2, 7., down), bend = smoothstep(0., 2.2, down), sun = cloudShade(vWorld.xz); vec3 eye = normalize(cameraPosition - vWorld), n = normalize(vec3((a.r - .5) * .7 * bend, 1. - .8 * bend, .1 + bend));
          vec3 light = mirrored(depths(max(s.x, 0.) / mix(2.6, 7.6, s.y) + (a.r - .5) * .4), n, eye, sun), white = vec3(.8, .92, .96) * (uSunCol * (.3 + .22 * max(uSun.z, 0.)) * sun + uSky * .85);
          light = mix(light, white, clamp(streak * quick * .95 + quick * .14 + smoothstep(9., 24., down) * .4 + smoothstep(1.6, .2, off) * .4 * bend, 0., 1.));
          dissolve(light, cloud, clamp(gone, 0., 1.));
        }` }))
    mesh.frustumCulled = false; group.add(mesh)
  }
  return { group, shores, places, shown, slices: [...shores.slices(), lay, spill] }
}
