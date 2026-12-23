// The far shore: wooded hills and a few peaks in a wide half circle behind the bay, with their feet in the mist. They close
// the picture; nobody ever gets there.
import * as THREE from 'three'
import { dice, noise } from '../world'
import type { SeasonLook } from './daylight'
import { geometry } from './ground'
import { glenMaterial, type Look } from './look'
import { CLOUD_SEA, type SkyLook } from './sky'

const MID = { x: 2, z: -14 }, NEAR = 94, WIDE = 132
/** Where the higher ones stand: direction in degrees from straight ahead, distance, height and reach. */
const TOPS: readonly (readonly [number, number, number, number])[] = [[-60, 158, 38, 36], [-33, 170, 52, 42], [-15, 146, 29, 27], [8, 172, 46, 38], [25, 150, 32, 29], [46, 168, 56, 44], [71, 152, 32, 34], [-84, 154, 27, 34], [-103, 150, 21, 32], [97, 154, 24, 34]]
const smooth = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
function height(x: number, z: number, r: number) {
  let h = 0; for (const [a, d, high, reach] of TOPS) { const px = MID.x + Math.sin(a * Math.PI / 180) * d, pz = MID.z - Math.cos(a * Math.PI / 180) * d, q = Math.hypot(x - px, z - pz) / reach; if (q < 1.6) { const t = Math.atan2(z - pz, x - px), rib = 1 + .1 * Math.sin(t * 6 + high) + .16 * (noise(x * .06 + high, z * .06) - .5); h = Math.max(h, high * Math.exp(-((q / rib) ** 1.7) * 2.1)) } }
  // Lower wooded hills in front of and between the peaks.
  h = Math.max(h, 26 * smooth(.42, .8, noise(x * .021 + 3, z * .021 + 11)) * smooth(NEAR, NEAR + 26, r)); h += (noise(x * .05, z * .05 + 5) - .5) * 7 + (noise(x * .13 + 8, z * .13) - .5) * 3
  return h * smooth(NEAR - 4, NEAR + 20, r) * smooth(NEAR + WIDE, NEAR + WIDE - 34, r) - 9
}
export function hills(look: Look, sky: SkyLook, tints: SeasonLook, options: { direct: boolean; rich: number }) {
  const around = options.rich > .5 ? 210 : 120, rings = options.rich > .5 ? 30 : 18, turn = 118 * Math.PI / 180, xyz: number[] = [], index: number[] = [], y: number[] = []
  for (let j = 0; j <= rings; j++) for (let i = 0; i <= around; i++) {
    const a = (i / around * 2 - 1) * turn, r = NEAR + WIDE * j / rings, x = MID.x + Math.sin(a) * r, z = MID.z - Math.cos(a) * r, h = height(x, z, r) - 26 * smooth(96, 118, Math.abs(a) * 180 / Math.PI); xyz.push(x, h, z); y.push(h)
    if (i && j) { const k = j * (around + 1) + i; if (Math.max(y[k], y[k - 1], y[k - around - 1], y[k - around - 2]) > -7) index.push(k - around - 2, k - around - 1, k, k - around - 2, k, k - 1) }
  }
  const leaves = tints.leaves, mesh = new THREE.Mesh(geometry(xyz, index), glenMaterial(look, {
    direct: options.direct, defines: { NO_LAMPS: 1 }, extra: { ...sky, uOak: { value: leaves.oak[0] }, uBirch: { value: leaves.birch[0] }, uMaple: { value: leaves.maple[0] }, uPine: { value: leaves.pine[0] }, uOak2: { value: tints.blessed.oak[1] }, uBirch2: { value: tints.blessed.birch[0] }, uPine2: { value: tints.blessed.pine[1] }, uMeadow: { value: tints.grassA } },
    vertex: 'void main() { place(modelMatrix * vec4(position, 1.), normal); }',
    fragment: /* glsl */`
      ${CLOUD_SEA} uniform vec3 uOak, uBirch, uMaple, uPine, uMeadow, uOak2, uBirch2, uPine2;
      void main() {
        vec2 p = vWorld.xz; vec3 keep = normalize(vN), n = keep; vec4 a = nz(p * .0043), b = nz(p * .017 + .3), c = nz(p * .047), d = nz(p * .061 + .4);
        // From so far away a wood is a coat of rounded crowns.
        float crown = smoothstep(.62, .12, c.b), wood = smoothstep(.34, .52, a.r + (b.r - .5) * .5); vec3 leaf = mix(mix(uOak, uPine, smoothstep(.45, .62, b.r + (vWorld.y - 12.) * .012)), mix(uBirch, uMaple, step(.62, d.b)), smoothstep(.5, .66, d.r) * .7);
        vec2 gift = spell(p); if (gift.x > .001) leaf = mix(leaf, mix(mix(uOak2, uPine2, smoothstep(.45, .62, b.r)), uBirch2, smoothstep(.5, .66, d.r) * .7) * 1.1, gift.x * .9);
        vec3 col = mix(uMeadow * .95, leaf * (.55 + .75 * crown), wood); n = normalize(n + (vec3(c.r, .5, d.r) - .5) * wood * 1.1);
        float bare = smoothstep(.78, .62, keep.y + (b.r - .5) * .2 - smoothstep(26., 44., vWorld.y) * .16); col = mix(col, vec3(.4, .38, .39) * (.7 + .5 * b.r + .25 * d.g), bare);
        float white = max(smoothstep(.1, .5, snowAt(gift.x) * 1.2 * smoothstep(.4, .8, keep.y) - (1. - crown) * wood * .35), smoothstep(33., 40., vWorld.y + (b.r - .5) * 14.) * smoothstep(.5, .75, keep.y)); col = mix(col, SNOW * 1.05, white);
        vec3 ray = normalize(vWorld - cameraPosition), light = lit(col, n, .3, 1.) + col * uAura * gift.y * 1.6; light = mix(light, mix(uEdge, uTop, .3), .2 + .3 * smoothstep(140., 460., vDepth));
        dissolve(light, cloudSea(ray), smoothstep(3., -7., vWorld.y + (nz(p * .0085 + uTime * .0004).r - .5) * 11.));
        #ifndef DIRECT
          gl_FragColor.a = min(gl_FragColor.a, .24);
        #endif
      }`,
  }))
  mesh.frustumCulled = false; return mesh
}
/** A few larks' worth of distance: single trees along the crests, so that the far woods have an outline. */
export function crests(look: Look, tints: SeasonLook, options: { direct: boolean; rich: number }) {
  const roll = dice(808), at: THREE.Matrix4[] = [], q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), want = Math.round(900 * options.rich)
  for (let i = 0; i < 9000 && at.length < want; i++) {
    const a = (roll() * 2 - 1) * 104 * Math.PI / 180, r = NEAR + 14 + roll() * 74, x = MID.x + Math.sin(a) * r, z = MID.z - Math.cos(a) * r, h = height(x, z, r); if (h < 9 || h > 36 || noise(x * .04, z * .04) < .42) continue
    const s = 2.3 + roll() * 1.9; at.push(new THREE.Matrix4().compose(new THREE.Vector3(x, h - .5, z), q.setFromAxisAngle(up, roll() * 6.3), new THREE.Vector3(s, s * (1.1 + roll() * .7), s)))
  }
  const xyz: number[] = [], index: number[] = []; for (const [y0, y1, r] of [[.1, 1.1, .62], [.75, 1.75, .44], [1.35, 2.3, .27]] as const) { const f = xyz.length / 3; xyz.push(0, y1, 0); for (let k = 0; k <= 5; k++) xyz.push(Math.cos(k * 1.2566) * r, y0, Math.sin(k * 1.2566) * r); for (let k = 1; k <= 5; k++) index.push(f, f + k + 1, f + k) }
  const mesh = new THREE.InstancedMesh(geometry(xyz, index), glenMaterial(look, { direct: options.direct, defines: { NO_LAMPS: 1 }, extra: { uPine: { value: tints.leaves.pine[1] }, uPine2: { value: tints.blessed.pine[1] } }, vertex: 'varying float vUp; void main() { vUp = position.y; place(modelMatrix * instanceMatrix * vec4(position, 1.), normalize(mat3(instanceMatrix) * normal)); }', fragment: 'uniform vec3 uPine, uPine2; varying float vUp; void main() { vec3 n = normalize(vN); vec2 gift = spell(vWorld.xz); vec3 c = mix(mix(uPine, uPine2, gift.x) * (.7 + .4 * vUp), SNOW, smoothstep(.2, .7, snowAt(gift.x) * (.5 + n.y))); finish(mix(lit(c, n, .4, 1.), uSky * .9, .3) + c * uAura * gift.y * 1.4);\n#ifndef DIRECT\n gl_FragColor.a = min(gl_FragColor.a, .24);\n#endif\n }' }), at.length)
  for (const [i, m] of at.entries()) mesh.setMatrixAt(i, m); mesh.frustumCulled = false; return mesh
}
