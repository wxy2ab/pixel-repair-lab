// The slab of land: meadow and roads on top, layers of earth with seven halls in the cut face, and all the water.
import * as THREE from 'three'
import { RUN, SEA, SPRING } from '../coast'
import { BOX, BROOK_Y, brook, FALL, noise, river, ROOMS, SPILL, TUNNELS } from '../world'
import { glenMaterial, type Look, HALL_LIGHT } from './look'
import type { Grid, Relief, Ways } from './maps'
import { CLOUD_SEA, type SkyLook } from './sky'

export type GroundTints = { grassA: THREE.Color; grassB: THREE.Color; grassC: THREE.Color; flowers: THREE.Color; soil: THREE.Color; crops: THREE.Color }
/** What makes the ground of one land its own. */
export type Turf = {
  road: Ways; tints: GroundTints
  /** Height of the meadow, level of the water beside it, and how sandy it is. */ base: THREE.Vector3
  /** A hue laid over the grass and how much of it, then how much its flowers glow at night. */ theme: THREE.Vector4; glint: number
  /** Where the land is while it drifts, measured from its own place. */ shift: THREE.Vector3
  /** Runs down into the sea. */ shore?: boolean
  /** The great square with its inlay of brass and light, and how far that has come: 0 to 3. */ square?: { value: number }
}
export const geometry = (xyz: number[], index: number[], extra: Record<string, [number[], number]> = {}, normals?: number[]) => {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3)); g.setIndex(index)
  for (const [name, [data, size]] of Object.entries(extra)) g.setAttribute(name, new THREE.Float32BufferAttribute(data, size))
  if (normals) g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3)); else g.computeVertexNormals()
  return g
}

// ---- Meadow, roads and tilled land -----------------------------------------------------------------------------------
export const turfMaterial = (look: Look, turf: Turf, direct: boolean) => glenMaterial(look, {
    direct, defines: { ...(turf.shore ? { SHORE: 1 } : {}), ...(turf.square ? { SQUARE: 1 } : {}) }, extra: { ...(turf.square ? { uSquare: turf.square } : {}), uRoad: { value: turf.road.texture }, uPlace: { value: turf.road.frame }, uBase: { value: turf.base }, uTheme: { value: turf.theme }, uGlint: { value: turf.glint }, uShift: { value: turf.shift }, uGrassA: { value: turf.tints.grassA }, uGrassB: { value: turf.tints.grassB }, uGrassC: { value: turf.tints.grassC }, uFlowers: { value: turf.tints.flowers }, uSoil: { value: turf.tints.soil } },
    vertex: 'void main() { place(modelMatrix * vec4(position, 1.), normal); }',
    fragment: /* glsl */`
      uniform sampler2D uRoad; uniform vec4 uPlace, uTheme; uniform float uGlint; uniform vec3 uGrassA, uGrassB, uGrassC, uFlowers, uSoil, uBase, uShift;
      // Which stone of the paving this is.
      float stone1 = 0.;
      #ifdef SQUARE
        uniform float uSquare;
        float wire(float d, float w, float e) { return smoothstep(w + e, max(0., w - e * .4), abs(d)); }
        /** The inlay of the great square. x: brass, y: coloured glass, z: which of the two colours. */
        vec3 inlay(vec2 q, float r, float a) {
          float e = length(fwidth(q)) * .6 + .012, one = clamp(uSquare, 0., 1.), two = clamp(uSquare - 1., 0., 1.), three = clamp(uSquare - 2., 0., 1.), line = max(wire(r - 4.5, .06, e), max(wire(r - 4.18, .03, e), wire(r - 3., .05, e))), inside = 0.;
          for (int k = 0; k < 8; k++) { float t = float(k) * .7854 + .3927, d = length(q - vec2(cos(t), sin(t)) * 1.5) - 1.5; line = max(line, wire(d, .035, e)); inside += step(d, 0.); }
          float saw = abs(fract(a * 2.5465) - .5) * 2.; line = max(line, wire(r - mix(3.12, 4.06, saw), .04, e * 1.6) * two); line = max(line, wire(r - .62, .05, e) * two);
          float glass = mix(step(r, 3.) * step(.62, r), step(3.05, r) * step(r, 4.15) * step(r, mix(3.12, 4.06, saw)), step(3.02, r)); return vec3(line * one, glass * two * (.55 + .45 * three), mod(inside, 2.));
        }
      #endif
      vec3 cobbles(vec2 p, vec3 base, inout vec3 n, float near) {
        vec2 q = p * 2.1, i = floor(q), f = fract(q); float a = 9., b = 9.; vec2 id = i, to = vec2(0.);
        for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 g = vec2(x, y), h = vec2(rnd(i + g), rnd(i + g + 31.)) * .66 + .17, r = g + h - f; float d = dot(r, r); if (d < a) { b = a; a = d; id = i + g; to = r; } else if (d < b) b = d; }
        float joint = smoothstep(.03, .2, sqrt(b) - sqrt(a)), own = rnd(id + 3.); stone1 = own * step(.35, joint);
        n = normalize(n + vec3(-to.x, 0., -to.y) * .8 * near * joint);
        vec3 stone = mix(vec3(.5, .44, .37), vec3(.66, .6, .52), own); stone = mix(stone, vec3(.52, .5, .53), step(.76, own) * .75);
        return mix(base, stone * (.82 + .2 * joint), mix(.82, joint, near));
      }
      void main() {
        vec3 w = vWorld - uShift; vec2 p = w.xz, uv = (p - uBox.xy) * uBox.zw; vec3 n = normalize(vN), keep = n;
        float px = length(fwidth(p)), near = 1. - smoothstep(.05, .2, px);
        vec4 a = nz(p * .017), b = nz(p * .083), c = nz(p * .39 + .3); vec4 g = texture2D(uAo, uv); vec3 road = texture2D(uRoad, (p - uPlace.xy) * uPlace.zw).rgb;
        // Grass in broad patches: lush by the water, thin on the heights.
        float lush = smoothstep(2.4, .5, w.y - uBase.x) * .35 + a.r * .55 + b.r * .3;
        vec3 col = mix(uGrassC, uGrassA, smoothstep(.12, .5, lush)); col = mix(col, uGrassB, smoothstep(.5, .92, lush));
        col = mix(col, uTheme.rgb * dot(col, vec3(.3, .6, .1)), uTheme.a); vec2 gift = spell(vWorld.xz); if (gift.x > .001) col = mix(col, meadowGift(col), gift.x);
        col *= .8 + .24 * c.r + .2 * mix(.5, c.g, near) - .06 * b.g; n = normalize(n + vec3(c.r - .5, 0., b.g - .5) * .24);
        // Woodland floor under the trees.
        col = mix(col, mix(vec3(.2, .17, .09), uGrassA * .62, c.r), smoothstep(.2, .85, g.b + (b.r - .5) * .5) * .62);
        // Tiny flowers, seen from close by.
        vec2 cell = floor(p * 5.); float bloom = step(.965 - .1 * gift.x * (uGift.x + uGift.y), rnd(cell)) * smoothstep(.5, .72, b.r) * near * (1. - step(.3, road.r + road.b)); vec2 f = fract(p * 5.) - .5;
        col = mix(col, uFlowers * (.7 + .5 * rnd(cell + 9.)), bloom * smoothstep(.3, .16, length(f)));
        // Bare rock where it is steep.
        float steep = smoothstep(.8, .56, keep.y + (b.r - .5) * .22); vec3 rock = mix(vec3(.3, .28, .29), vec3(.52, .47, .42), b.r) * (.62 + .55 * nz(vec2(p.x + p.y, w.y * 1.4) * .13).r + .25 * nz(vec2(p.x - p.y, w.y * 2.2) * .31).a);
        col = mix(col, rock, steep);
        // Sand and pebbles by the river.
        float wade = w.y - uBase.y, bank = max(smoothstep(.62, .16, wade + (b.r - .5) * .5) * step(-3., wade), step(.01, uBase.z) * smoothstep(1. - uBase.z, 1.3 - uBase.z, b.r * .7 + a.g * .6)), pebble = smoothstep(.34, .16, nz(p * .19).b);
        vec3 sand = mix(vec3(.56, .46, .31), vec3(.42, .36, .27), c.r); sand = mix(sand, vec3(.55, .53, .5) * (.7 + .5 * rnd(floor(p * 3.))), pebble * near * .8);
        sand *= mix(.5, 1., smoothstep(-.35, .12, wade)); col = mix(col, sand, bank * (1. - steep));
        #ifdef SHORE
          // Down by the sea grass gives way to dunes, dunes to wet sand; rocks are dark and green where the waves reach.
          float tide = w.y - ${SEA.toFixed(1)}, dry = smoothstep(1.75, .95, tide + (b.r - .5) * 1.5 + (c.r - .5) * .4), wash = smoothstep(.34, .04, tide + sin(uTime * .8 + a.r * 14.) * .05 + (b.r - .5) * .12);
          vec3 dune = mix(vec3(.47, .36, .215), vec3(.58, .46, .29), a.r) * (.9 + .16 * c.r + .1 * mix(.5, c.g, near)) * (1. + .07 * sin((p.x * .7 + p.y) * 5.5 + b.r * 9.) * near); dune = mix(dune, vec3(.8, .74, .64), step(.975, rnd(floor(p * 7.))) * smoothstep(.34, .2, length(fract(p * 7.) - .5)) * near * .8);
          col = mix(col, mix(dune, vec3(.27, .205, .125), wash), dry * (1. - steep)); col = mix(col, mix(vec3(.17, .16, .15), vec3(.13, .2, .09), smoothstep(.45, .6, b.r)), steep * smoothstep(1.1, .3, tide + (c.r - .5) * .8) * .8);
        #endif
        // Trodden earth, then paving in the grown town.
        float path = smoothstep(.3, .62, road.r + (b.r - .5) * .34 + (c.g - .5) * .3);
        vec3 earth = mix(vec3(.43, .315, .2), vec3(.55, .43, .29), b.r) * (.84 + .3 * c.r); earth = mix(earth, vec3(.62, .57, .5), smoothstep(.2, .1, nz(p * .27 + .4).b) * near * .7);
        col = mix(col, earth, path * (1. - steep * .7));
        float paving = smoothstep(.36, .6, road.g + (c.r - .5) * .3) * path; if (paving > .01) col = mix(col, cobbles(p, vec3(.4, .33, .25), n, near), paving);
        // Furrows.
        float till = smoothstep(.35, .65, road.b + (c.r - .5) * .22), furrow = sin(p.y * 7.4 + (b.r - .5) * .9);
        col = mix(col, uSoil * (.72 + .3 * furrow * mix(.4, 1., near) + .3 * c.g), till); n = normalize(n + vec3(0., 0., cos(p.y * 7.4) * -.5) * till * near);
        float shelter = 1.;
        #ifdef SQUARE
          // Brass between the stones, then coloured glass; both begin to glow when it gets dark.
          vec2 sq = p - vec2(4.5, 2.); float sr = length(sq), sa = atan(sq.y, sq.x); vec3 brass = vec3(0.);
          if (uSquare > .01 && sr < 4.8) { brass = inlay(sq, sr, sa); col = mix(col, mix(mix(vec3(.62, .15, .17), uFlowers * .7, .35), vec3(.05, .33, .4), brass.z) * (.62 + .5 * stone1 + .3 * b.r), brass.y * .78); col = mix(col, vec3(.4, .225, .055), brass.x * .94); n = normalize(mix(n, keep, max(brass.x, brass.y * .7))); }
        #endif
        if (gift.x > .001) { vec4 f = fallen(vWorld.xz, gift.x, near); col = mix(col, f.rgb, f.a * step(-.02, w.y - uBase.y)); }
        // Snow settles last on trodden ways. Rain leaves puddles on them.
        float snow = smoothstep(.0, .34, snowAt(gift.x) * 1.32 * smoothstep(.45, .8, keep.y) - b.r * .4 - a.g * .12 - path * (.44 + .3 * c.g) - (1. - g.r) * .5 * step(vWorld.y, 9.));
        #ifdef SHORE
          snow *= smoothstep(.22, .8, tide + (b.r - .5) * .5);
        #endif
        col = mix(col, SNOW * (.86 + .16 * c.r + .1 * a.r), snow * step(-.02, wade)); n = normalize(mix(n, normalize(keep + vec3(b.r - .5, 0., a.r - .5) * .2), snow));
        float puddle = uWet * path * smoothstep(.44, .36, nz(p * .06 + .2).r) * (1. - snow);
        col *= 1. - uWet * .3 * (1. - snow);
        vec3 light = lit(col, n, .12, shelter);
        #ifdef SQUARE
          // The stones of the great square are kept dark at night, or nobody would see what is laid into them.
          light *= 1. - .74 * uNight * min(uSquare, 1.) * smoothstep(5.1, 3.9, sr);
        #endif
        vec3 eye = normalize(cameraPosition - vWorld);
        light = mix(light, uSky * (.55 + .5 * pow(max(1. - eye.y, 0.), 2.)) + uSunCol * .6 * pow(max(dot(reflect(-eye, vec3(0., 1., 0.)), uSun), 0.), 90.), puddle * .75);
        light += snow * uSunCol * step(.985, rnd(floor(p * 22.))) * near * .5 * max(0., dot(n, uSun));
        light += mix(uFlowers, vec3(.5, .8, 1.2), .6) * bloom * smoothstep(.4, .1, length(f)) * uGlint * uNight * (1. - snow) * 1.7;
        // Stones that have drunk in the sun give it back at night, in waves that start from the square.
        if (paving > .01) { float drunk = charm(vWorld.xz).b; if (drunk > .01) light += mix(vec3(.3, 1.15, 1.), vec3(1.5, 1., .38), step(.5, fract(stone1 * 37.))) * step(1. - .16 * drunk, stone1) * paving * near * (.25 + 1.5 * pow(.5 + .5 * sin(distance(p, vec2(4.5, 2.)) * .42 - uTime * 1.05), 3.)) * (.06 + uNight) * (1. - snow * .6); }
        // Moss and tiny caps on the floor of the woods breathe light once somebody looks after them.
        float moss = charm(vWorld.xz).a; if (moss > .01) { vec2 q = p * 2.3, i = floor(q); float own = rnd(i + 31.), slow = .5 + .5 * sin(uTime * .7 + b.r * 12. + p.x * .12); light += (mix(vec3(.05, .5, .34), vec3(.1, .34, .62), b.b) * smoothstep(.42, .7, b.r + (c.g - .5) * .3) * (.25 + .75 * slow) + mix(vec3(.3, 1.3, 1.), vec3(1.3, .9, .4), step(.8, fract(own * 17.))) * step(.8, own) * exp(-dot(fract(q) - .5, fract(q) - .5) * 26.) * (.6 + .9 * slow) * mix(.5, 1., near)) * moss * (.03 + uNight) * (1. - snow * .75); }
        #ifdef SQUARE
          if (brass.x + brass.y > .01) {
            float run = pow(.5 + .5 * sin(sa * 4. - uTime * .95 + sr * 1.7), 6.), ring = exp(-pow(sr - mod(uTime * 1.25, 11.), 2.) * 5.), k = .12 + .88 * uNight; vec3 warm = vec3(1.6, 1.05, .4), hue = mix(vec3(1.7, .62, .42), vec3(.22, 1.15, 1.3), brass.z);
            light += uSunCol * brass.x * pow(max(dot(reflect(-eye, n), uSun), 0.), 14.) * .5 + warm * brass.x * k * (.3 + 1.7 * run + 2. * ring) + hue * brass.y * k * (.16 + .1 * sin(uTime * .8 + brass.z * 3.14) * uNight + .9 * ring + .2 * run) * clamp(uSquare - 1., 0., 2.) * .34;
          }
        #endif
        if (gift.x + gift.y > .001) {
          // Dew of light in the grass, diamond dust on the snow, and the bright seam that runs ahead of a blessing.
          vec2 q = p * 3.4, i = floor(q); float beat = uTime * .8 + rnd(i + 21.) * 30., one = step(.93, rnd(i + floor(beat) * .7)) * sin(3.1416 * fract(beat)), dot1 = exp(-dot(fract(q) - .5, fract(q) - .5) * 30.); light += (uAura + .2) * one * dot1 * gift.x * (uGift.y * 2.2 + uGift.w * 3.2 + uGift.z * .7 + uGift.x * .5) * mix(.5, 1., uNight) * mix(.35, 1., near);
          light += (uAura * .3 + col * uAura * 1.2) * gift.y * (.35 + .9 * c.r);
        }
        finish(light);
      }`,
  })
export function terrain(look: Look, relief: Relief, turf: Turf, direct: boolean) {
  const { glen } = relief, { nx, nz, y } = glen, xyz: number[] = [], normals: number[] = [], index: number[] = [], all = { at: (x: number, z: number) => relief.shore(x, z) }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = BOX.x0 + i / 2, z = BOX.z0 + j / 2, n = relief.slope(x, z, all); xyz.push(x, y[j * nx + i], z); normals.push(n.x, n.y, n.z)
    if (i && j) { const k = j * nx + i, flip = Math.abs(y[k] - y[k - nx - 1]) > Math.abs(y[k - 1] - y[k - nx]); index.push(...(flip ? [k - nx - 1, k - 1, k - nx, k - nx, k - 1, k] : [k - nx - 1, k - 1, k, k - nx - 1, k, k - nx])) }
  }
  const mesh = new THREE.Mesh(geometry(xyz, index, {}, normals), turfMaterial(look, turf, direct)); mesh.receiveShadow = true
  return mesh
}

// ---- The cut faces ---------------------------------------------------------------------------------------------------
const smin = (a: number, b: number, k: number) => { const h = Math.max(0, Math.min(1, .5 + .5 * (b - a) / k)); return b + (a - b) * h - k * h * (1 - h) }
/** Signed distance to the hollows in the front face; negative inside. */
export function hollow(x: number, y: number) {
  let d = 9
  for (const r of ROOMS) {
    const cy = r.y + r.h / 2, corner = r.h * .46, u = Math.abs(x - r.x) - r.w / 2 + corner, v = Math.abs(y - cy) - r.h / 2 + corner
    const dome = Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0) - corner
    d = Math.min(d, y < cy ? Math.max(Math.abs(x - r.x) - r.w / 2 + .1, r.y - y, dome - .9) : dome)
  }
  for (const t of TUNNELS) for (let i = 1; i < t.via.length; i++) {
    const [ax, ay] = t.via[i - 1], [bx, by] = t.via[i], sy = Math.min(ay, -1.7), dx = bx - ax, dy = by - sy, k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - sy) * dy) / (dx * dx + dy * dy || 1)))
    d = smin(d, Math.hypot(x - ax - dx * k, y - sy - dy * k) - .78, .35)
  }
  return d + (noise(x * .9 + 40, y * .9 + 40) - .5) * .26
}
const roomDepth = (x: number, y: number) => { let m = 0; for (const r of ROOMS) { const u = Math.abs(x - r.x) - r.w / 2, v = Math.abs(y - r.y - r.h / 2) - r.h / 2, d = Math.max(u, v); m = Math.max(m, 1 - Math.max(0, Math.min(1, (d + .2) / 1.2))) } return 1.7 + 2.9 * m * m * (3 - 2 * m) }

/** Outlines of the hollows, by walking over a grid and joining the crossings. */
function outlines(): THREE.Vector2[][] {
  const s = .3, x0 = -28, y0 = -13.8, nx = Math.ceil(61 / s), ny = Math.ceil(13.2 / s), v = new Float32Array((nx + 1) * (ny + 1))
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) v[j * (nx + 1) + i] = hollow(x0 + i * s, y0 + j * s)
  const next = new Map<string, { to: string; p: THREE.Vector2 }>(), at = (i: number, j: number) => v[j * (nx + 1) + i]
  const cross = (i: number, j: number, k: number, l: number) => { const a = at(i, j), b = at(k, l), t = a / (a - b); return new THREE.Vector2(x0 + (i + (k - i) * t) * s, y0 + (j + (l - j) * t) * s) }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]] as const, inside = c.map(([p, q]) => at(p, q) < 0), edge = (e: number) => { const [a, b] = [c[e], c[(e + 1) % 4]]; return { key: a[0] + a[1] < b[0] + b[1] ? `${a}|${b}` : `${b}|${a}`, p: cross(a[0], a[1], b[0], b[1]) } }
    const outs: number[] = [], ins: number[] = []
    for (let e = 0; e < 4; e++) { if (inside[e] && !inside[(e + 1) % 4]) outs.push(e); if (!inside[e] && inside[(e + 1) % 4]) ins.push(e) }
    for (const [n, e] of outs.entries()) { const a = edge(e), b = edge(ins[n]); next.set(a.key, { to: b.key, p: a.p }) }
  }
  const loops: THREE.Vector2[][] = []
  while (next.size) {
    const [start] = next.keys(), loop: THREE.Vector2[] = []; let key = start
    while (next.has(key)) { const step = next.get(key)!; next.delete(key); loop.push(step.p); key = step.to }
    if (loop.length > 12) loops.push(loop)
  }
  // Two rounds of smoothing keep the floors flat but take out the grid.
  return loops.map(loop => { for (let r = 0; r < 2; r++) loop = loop.map((p, i) => { const a = loop[(i + loop.length - 1) % loop.length], b = loop[(i + 1) % loop.length]; return new THREE.Vector2(p.x * .5 + (a.x + b.x) * .25, p.y * .5 + (a.y + b.y) * .25) }); return loop })
}

/** Light of the seven halls: place of the lamp and how bright it is. */
export const hallLights = () => ({ value: ROOMS.map(r => new THREE.Vector4(r.x, r.y + r.h * .66, BOX.z1 - 1.9, 0)) })
export type HallLights = ReturnType<typeof hallLights>

/** How far down the cut goes. Long before that the rock is gone in the clouds. */
export const ROOT = -36
/** Turf, clay, loam and rock below it, for the cut in front. */
export const earthMaterial = (look: Look, sky: SkyLook, grass: { value: THREE.Color }, direct: boolean) => glenMaterial(look, {
    direct, defines: { NO_LAMPS: 1 }, extra: { ...sky, uGrassA: grass },
    vertex: 'void main() { place(modelMatrix * vec4(position, 1.), normal); }',
    fragment: /* glsl */`
      ${CLOUD_SEA} uniform vec3 uGrassA;
      void main() {
        vec3 at3 = vWorld, n = normalize(vN); bool front = n.z > .5; float s = at3.x + at3.z * .97; vec2 p = vec2(s, at3.y);
        vec2 at = (at3.xz - n.xz * .45 - uBox.xy) * uBox.zw; float topY = texture2D(uAo, at).g * 14. - 2., deep = topY - at3.y;
        float px = length(fwidth(p)), near = 1. - smoothstep(.05, .22, px);
        vec4 a = nz(p * vec2(.018, .05)), b = nz(p * vec2(.09, .13)), c = nz(p * .37);
        float d = deep + (a.r - .5) * 2.4 + (b.r - .5) * .7;
        vec3 turf = vec3(.21, .14, .08), clay = vec3(.52, .33, .19), loam = vec3(.4, .235, .16), rock = vec3(.31, .29, .33), base = vec3(.2, .2, .27);
        vec3 col = mix(turf, clay, smoothstep(.75, 1.25, d)); col = mix(col, loam, smoothstep(3., 3.5, d)); col = mix(col, rock, smoothstep(6., 6.8, d)); col = mix(col, base, smoothstep(10.4, 11.6, d));
        // Thin bands inside every layer.
        float band = sin(d * 5.2 + b.r * 3.); col *= .9 + .1 * band + .26 * (c.r - .5) + .2 * (b.g - .5);
        // Stones held in the earth, cracks in the rock.
        vec4 k = nz(p * vec2(.085, .11) + .2); float pebble = smoothstep(.34, .25, k.b + (c.r - .5) * .22) * (1. - smoothstep(7., 9., d)) * smoothstep(.9, 1.3, d) * smoothstep(.5, .62, nz(p * .037 + .6).r); vec3 stone = mix(vec3(.4, .33, .27), vec3(.36, .34, .36), k.r) * (.72 + .5 * c.r + .3 * k.b);
        col = mix(col, stone, pebble * .55); float crack = smoothstep(.05, .0, abs(nz(p * vec2(.045, .07) + .5).r - .5)) * smoothstep(6., 8., d); col *= 1. - .45 * crack;
        // Fine roots reach down from the turf.
        float roots = smoothstep(.07, .0, abs(nz(vec2(p.x * .16 + b.r * .05, p.y * .035)).r - .5)) * smoothstep(3.4, .6, deep); col = mix(col, vec3(.5, .37, .24), roots * .55 * near);
        // Veins that shimmer once it is dark.
        float vein = smoothstep(.045, .0, abs(nz(p * vec2(.03, .052) + .13).r - .52)) * smoothstep(8.4, 11., d) * smoothstep(.4, .7, a.r);
        col = mix(col, vec3(.2, .56, .62), vein * .6);
        n = normalize(n + (front ? vec3((b.r - .5) * 1.1 + (c.r - .5) * .6 * near, (b.g - .5) * .9 + band * .1, 0.) : vec3((b.g - .5) * .3, (b.r - .5) * .7, 0.)));
        col = mix(col, uGrassA * .75, smoothstep(.34, .2, deep + (c.r - .5) * .4)); 
        col = mix(col, vec3(.16, .24, .1), smoothstep(.6, .85, b.r) * smoothstep(3.6, .5, deep) * .5);
        // Spray keeps the rock by the fall dark.
        if (front) { float wet = smoothstep(4.6, 1.8, abs(vWorld.x - ${SPILL.x.toFixed(1)}) + (c.r - .5) * 1.4); col *= 1. - .45 * wet; col = mix(col, vec3(.12, .2, .12), wet * smoothstep(.55, .7, b.r) * .6); }
        vec3 light = lit(col, n, .35, 1.) * mix(.62, 1., smoothstep(${BOX.floor.toFixed(1)}, -4., vWorld.y));
        light += vec3(.1, .7, .8) * vein * uNight * .9;
        float gone = smoothstep(${(BOX.floor + 1.5).toFixed(1)}, ${(BOX.floor - 10).toFixed(1)}, vWorld.y + (a.r - .5) * 5. + (b.r - .5) * 3.); dissolve(light, gone > 0. ? cloudSea(normalize(vWorld - cameraPosition)) : vec3(0.), gone);
      }`,
  })

export function cutFaces(look: Look, sky: SkyLook, relief: Grid, lights: HallLights, grass: { value: THREE.Color }, direct: boolean) {
  const group = new THREE.Group(), loops = outlines(), area = (l: THREE.Vector2[]) => THREE.ShapeUtils.area(l)
  // Hollows wind one way, islands of rock between two tunnels the other way.
  const big = loops.filter(l => Math.sign(area(l)) === Math.sign(area(loops.reduce((a, b) => Math.abs(area(a)) > Math.abs(area(b)) ? a : b)))), islands = loops.filter(l => !big.includes(l))
  const z1 = BOX.z1, top: THREE.Vector2[] = []
  for (let i = 0; i <= 136; i++) top.push(new THREE.Vector2(BOX.x0 + i / 2, relief.y[(relief.nz - 1) * relief.nx + i]))
  const face = [...top.toReversed(), new THREE.Vector2(BOX.x0, ROOT), new THREE.Vector2(BOX.x1, ROOT)]
  const xyz: number[] = [], normals: number[] = [], index: number[] = []
  const fill = (outer: THREE.Vector2[], holes: THREE.Vector2[][]) => {
    const all = [outer, ...holes].flat(), first = xyz.length / 3
    for (const p of all) { xyz.push(p.x, p.y, z1); normals.push(0, 0, 1) }
    for (const t of THREE.ShapeUtils.triangulateShape(outer, holes)) { const [a, b, c] = t.map(k => all[k]), cw = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) < 0; index.push(...(cw ? [t[0], t[2], t[1]] : t).map(k => k + first)) }
  }
  fill(face, big); for (const island of islands) fill(island, [])
  const earth = earthMaterial(look, sky, grass, direct)
  const slab = new THREE.Mesh(geometry(xyz, index, {}, normals), earth); slab.receiveShadow = true; group.add(slab)

  // Walls, floors and ceilings of the hollows: rings that lean in a little, then an uneven back wall.
  const cave: number[] = [], caveIndex: number[] = [], rings: readonly (readonly [number, number])[] = [[0, 0], [.03, .12], [.07, .4], [.12, .8], [.22, 1.02]]
  for (const loop of loops) {
    const n = loop.length, first = cave.length / 3
    const inward = loop.map(p => { const e = .12, g = new THREE.Vector2(hollow(p.x - e, p.y) - hollow(p.x + e, p.y), hollow(p.x, p.y - e) - hollow(p.x, p.y + e)); return g.normalize() })
    for (const [inset, part] of rings) for (let i = 0; i < n; i++) { const p = loop[i], q = inward[i], d = roomDepth(p.x, p.y) * part, floor = q.y > .8 ? .25 : 1; cave.push(p.x + q.x * inset * 2.2, p.y + q.y * inset * 1.6 * floor + (part ? (noise(p.x * 1.4, d * 1.4 + p.y) - .5) * .12 * (q.y > .8 ? .4 : 1.6) : 0), z1 - d) }
    for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < n; i++) { const a = first + r * n + i, b = first + r * n + (i + 1) % n; caveIndex.push(a, a + n, b, b, a + n, b + n) }
  }
  const s = .5, base = cave.length / 3, cols = Math.ceil(61 / s), rowsN = Math.ceil(13.4 / s), id = new Int32Array((cols + 1) * (rowsN + 1)).fill(-1); let count = base
  for (let j = 0; j <= rowsN; j++) for (let i = 0; i <= cols; i++) { const x = -28 + i * s, y = -13.9 + j * s; if (hollow(x, y) < .75) { cave.push(x, y, z1 - roomDepth(x, y) - (noise(x * .7, y * .7 + 9) - .5) * .9 + .1); id[j * (cols + 1) + i] = count++ } }
  for (let j = 0; j < rowsN; j++) for (let i = 0; i < cols; i++) { const q = [id[j * (cols + 1) + i], id[j * (cols + 1) + i + 1], id[(j + 1) * (cols + 1) + i + 1], id[(j + 1) * (cols + 1) + i]]; if (q.every(k => k >= 0)) caveIndex.push(q[0], q[1], q[2], q[0], q[2], q[3]) }
  const walls = glenMaterial(look, {
    direct, side: THREE.DoubleSide, extra: { uHalls: lights },
    vertex: 'void main() { place(modelMatrix * vec4(position, 1.), normal); }',
    fragment: /* glsl */`
      ${HALL_LIGHT}
      void main() {
        vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; if (n.z < -.05) n = -n;
        vec2 p = abs(n.y) > .6 ? vWorld.xz : vec2(vWorld.x + vWorld.z, vWorld.y); vec4 a = nz(p * .06), b = nz(p * .23), c = nz(p * .7);
        vec3 col = mix(vec3(.36, .25, .2), vec3(.3, .27, .33), smoothstep(-5., -9., vWorld.y)); col *= .68 + .5 * a.r + .35 * (b.r - .5) + .2 * (c.g - .5);
        col = mix(col, vec3(.2, .3, .14), smoothstep(.52, .75, a.r + b.r * .3 - .1) * max(n.y, 0.) * .8);
        n = normalize(n + (vec3(b.r, b.g, c.r) - .5) * .7);
        finish(halls(col, n, vWorld));
      }`,
  })
  const caves = new THREE.Mesh(geometry(cave, caveIndex), walls); group.add(caves)
  return group
}

// ---- Water -----------------------------------------------------------------------------------------------------------
const WATER = /* glsl */`
  varying vec2 vFlow; varying float vHalf; uniform vec2 uRain; uniform float uIce, uStream;
  /** What shines in the water once the town has seen to its river: pebbles on the bed, ribbons of light in the current, and at last a river of stars. */
  vec3 stream(float much, float deep, vec3 n, float soft) {
    float t = uTime, dusk = .16 + .84 * uNight, one = min(much, 1.), two = clamp(much - 1., 0., 1.), three = clamp(much - 2., 0., 1.); vec3 sum = vec3(0.);
    vec2 g = vWorld.xz * 1.7 + n.xz * .5, id = floor(g); float own = rnd(id); vec2 r = fract(g) - .5 - (vec2(rnd(id + 3.), rnd(id + 7.)) - .5) * .6;
    sum += mix(vec3(.16, 1.25, 1.05), vec3(1.5, .95, .32), step(.82, own)) * exp(-dot(r, r) * 34.) * step(.5, own) * smoothstep(.03, .2, deep) * (.55 + .45 * sin(t * 1.3 + own * 40.)) * one * 1.5;
    if (two > 0.) { float along = vFlow.y * .2 - t * .34, a = exp(-pow((vFlow.x - .5 * sin(vFlow.y * .27 + t * .22)) * 3.4, 2.)), c = exp(-pow((vFlow.x + .45 * sin(vFlow.y * .21 - t * .17 + 1.)) * 4.4, 2.)); vec3 hue = .55 + .5 * cos(6.283 * (vec3(0., .3, .6) + vFlow.y * .016 - t * .018)); sum += (hue * a * pow(.5 + .5 * sin(along * 3.1), 2.) + hue.zxy * c * pow(.5 + .5 * sin(along * 2.3 + 2.), 2.)) * soft * two * .62; }
    if (three > 0.) { vec2 h = (vWorld.xz + vec2(0., -t * .35) + n.xz * .25) * 2.9, k = floor(h); float q = rnd(k + 41.), wide = 1. / (.0035 + .0075 * q * q + dot(fwidth(h), fwidth(h)) * .22); vec2 e = fract(h) - .5 - (vec2(rnd(k + 5.), rnd(k + 9.)) - .5) * .6; float band = smoothstep(.34, .7, nz(vec2(vFlow.x * .16 + .2, vFlow.y * .022 - t * .008)).r); sum += (mix(vec3(1., 1.1, 1.5), vec3(1.5, 1.1, .7), step(.93, q)) * (exp(-dot(e, e) * wide) + .5 * exp(-abs(e.x * e.y) * wide * 5. - dot(e, e) * 42.) * step(.9, q)) * step(.6, q) * (.35 + .65 * pow(.5 + .5 * sin(t * 2.4 + q * 90.), 3.)) * 5. + mix(vec3(.16, .24, .95), vec3(.85, .3, .8), nz(vFlow * vec2(.12, .03)).g) * band * .5 * uNight) * three; }
    return sum * dusk;
  }
  void main() {
    vec2 at = (vWorld.xz - uBox.xy) * uBox.zw; float bed = texture2D(uAo, at).g * 14. - 2., deep = max(0., vWorld.y - bed);
    // Two layers of ripples slide downstream, a slow one and a quick one.
    vec2 f = vec2(vFlow.x * vHalf, vFlow.y); float t = uTime;
    vec4 a = nz(f * vec2(.12, .05) - vec2(0., t * .035)), b = nz(f * vec2(.3, .13) - vec2(t * .006, t * .085)), c = nz(vWorld.xz * .21 + t * .012);
    vec3 n = normalize(vec3((a.r - .5) * .42 + (b.r - .5) * .4, 1., (a.g - .5) * .34 + (b.g - .5) * .4 + (c.g - .5) * .2));
    // Rings of rain.
    if (uRain.x > .01) { vec2 q = vWorld.xz * 1.7, i = floor(q), r = fract(q) - .5; float age = fract(t * 1.1 + rnd(i)), d = length(r); float ring = smoothstep(.07, 0., abs(d - age * .5)) * (1. - age) * step(rnd(i + floor(t * 1.1 + rnd(i))), uRain.x); n = normalize(n + vec3(r.x, 0., r.y) * ring * 6.); }
    vec3 eye = normalize(cameraPosition - vWorld), h = reflect(-eye, n); float fres = .045 + .955 * pow(1. - clamp(dot(eye, n), 0., 1.), 5.);
    float shade = sunShade() * cloudShade(vWorld.xz);
    vec3 body = mix(vec3(.14, .5, .47), vec3(.018, .17, .235), smoothstep(.1, 1.05, deep)); body = mix(vec3(.5, .47, .33), body, smoothstep(0., .32, deep));
    vec3 light = body * (uSunCol * (.22 + .6 * max(uSun.y, 0.)) * mix(.5, 1., shade) + uSky * .75);
    light = mix(light, mix(uSky * 1.35, uHaze.rgb, .35), clamp(fres * 1.5 + .05, 0., 1.));
    light += uSunCol * pow(max(dot(h, uSun), 0.), 260.) * 3.2 * shade + uSunCol * pow(max(dot(h, uSun), 0.), 26.) * .09 * shade;
    // Lamps smear towards the viewer.
    vec2 down = normalize(eye.xz) * uBox.zw; vec3 lamps = vec3(0.); for (int i = 0; i < 4; i++) { vec2 q = at - down * (float(i) * .95 + .35) + n.xz * uBox.zw * 1.6; vec3 l = texture2D(uLamp, q).rgb; lamps += l * l * (1. - float(i) * .2); }
    light += lamps * vec3(1.2, 1., .8) * (.5 + .9 * smoothstep(.42, .75, b.r)) * .8;
    // Foam along the banks and in quick water.
    float line = smoothstep(.2, .03, deep + (b.r - .5) * .16 + sin(t * .9 + vFlow.y * 1.3) * .02), quick = smoothstep(.71, .8, b.r * .72 + a.g * .34) * .7;
    float foam = clamp(line * smoothstep(.3, .62, c.r + b.g * .3) + quick * .55, 0., 1.); light = mix(light, (uSunCol * .34 * shade + uSky * .8) * vec3(.93, .98, 1.), foam * .72);
    if (uIce > .01) { float sheet = smoothstep(.0, .12, uIce * 1.1 - smoothstep(.1, 1.3, deep) * .75 - (c.r - .4) * .35); vec4 k = nz(vWorld.xz * .07); vec3 ice = lit(mix(vec3(.24, .39, .48), vec3(.46, .56, .66), smoothstep(.25, .8, c.r * .5 + k.g * .3 + a.r * .3)) * (1. + .5 * smoothstep(.022, 0., abs(k.r - .5))), vec3(0., 1., 0.), .2, 1.); light = mix(light, ice + uSunCol * pow(max(dot(reflect(-eye, vec3(0., 1., 0.)), uSun), 0.), 120.) * .8, sheet * (1. - spell(vWorld.xz).x * (1. - uGift.w))); }
    if (uStream > .01) light = light * (1. - .5 * uNight * clamp(uStream - 1., 0., 2.) * .5) + stream(uStream, deep, n, .5 + .8 * b.r);
    vec2 gift = spell(vWorld.xz);
    if (gift.x + gift.y > .001) { vec4 f = fallen(vec2(vFlow.x * vHalf, vFlow.y - t * .8), gift.x * .9, 1. - smoothstep(.05, .2, length(fwidth(vWorld.xz)))); light = mix(light, lit(f.rgb, vec3(0., 1., 0.), .3, 1.), f.a * .9); light += stream(3., deep, n, .5 + .8 * b.r) * vec3(.8, 1.2, .8) * gift.x * uGift.y + uAura * (gift.x * uGift.w * (.1 + .5 * smoothstep(.03, 0., abs(nz(vWorld.xz * .07).r - .5))) + gift.y * (.3 + b.r)); }
    finish(light);
  }`
export type WaterWays = { group: THREE.Group; /** The surface of river, brook and pond. */ surface: THREE.Material; rain: { value: THREE.Vector2 }; ice: { value: number }; /** How far the lower fall has parted to show what lies behind it. */ part: { value: number }; /** How brightly river, pools and falls shine: 0 to 3. */ stream: { value: number } }
export function water(look: Look, direct: boolean): WaterWays {
  const group = new THREE.Group(), rain = { value: new THREE.Vector2() }, ice = { value: 0 }, part = { value: 0 }, stream = { value: 0 }
  const ribbon = (line: readonly { x: number; z: number; half: number }[], y: (i: number) => number, spread: number, shape: (x: number, z: number) => readonly [number, number]) => {
    const xyz: number[] = [], flow: number[] = [], half: number[] = [], index: number[] = [], normals: number[] = []; let along = 0
    const n = 8
    for (const [i, p] of line.entries()) {
      const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz) || 1; if (i) along += Math.hypot(p.x - line[i - 1].x, p.z - line[i - 1].z)
      for (let k = 0; k <= n; k++) { const u = k / n * 2 - 1, w = u * (p.half + spread), [x, z] = shape(p.x - dz / len * w, p.z + dx / len * w); xyz.push(x, y(i), z); flow.push(u, along); half.push(p.half + spread); normals.push(0, 1, 0); if (i && k) { const q = i * (n + 1) + k; index.push(q - n - 2, q - 1, q - n - 1, q - n - 1, q - 1, q) } }
    }
    return geometry(xyz, index, { flow: [flow, 2], half: [half, 1] }, normals)
  }
  const pool = (c: { x: number; z: number; r: number }, y: number, spread: number) => {
    const n = 26, xyz: number[] = [], flow: number[] = [], half: number[] = [], index: number[] = [], normals: number[] = []
    for (let j = 0; j <= 4; j++) for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, r = j / 4 * c.r * spread; xyz.push(c.x + Math.cos(a) * r, y, c.z + Math.sin(a) * r); flow.push(Math.cos(a) * r / 3, Math.sin(a) * r); half.push(3); normals.push(0, 1, 0); if (i && j) { const k = j * (n + 1) + i; index.push(k - n - 2, k, k - 1, k - n - 2, k - n - 1, k) } }
    return geometry(xyz, index, { flow: [flow, 2], half: [half, 1] }, normals)
  }
  const material = glenMaterial(look, { direct, side: THREE.DoubleSide, extra: { uRain: rain, uIce: ice, uStream: stream }, vertex: 'attribute vec2 flow; attribute float half_; varying vec2 vFlow; varying float vHalf; void main() { vFlow = flow; vHalf = half_; place(modelMatrix * vec4(position, 1.), normal); }', fragment: WATER })
  for (const g of [ribbon(river.filter(p => p.z < BOX.z1 + .2), () => 0, 1.25, (x, z) => [x, Math.min(BOX.z1 - .01, z)]), ribbon([...RUN.map(p => ({ ...p, half: .95 })), ...brook.filter(p => p.z > BOX.z0 + .4 && p.z < FALL.z - 1.1), ...[-1, -.75, -.5].map(z => ({ x: FALL.x - .15, z: FALL.z + z, half: FALL.half - .5 }))], () => BROOK_Y, .5, (x, z) => { const end = FALL.z - .5, at = Math.min(z, end); return [Math.max(x, FALL.x - .15 - FALL.half - (end - at) * 1.1), at] }), pool(SPRING.pool, BROOK_Y - .004, 1.35), pool(SPRING.tarn, SPRING.top, 1.3)]) { g.setAttribute('half_', g.attributes.half); g.deleteAttribute('half'); const m = new THREE.Mesh(g, material); m.receiveShadow = true; group.add(m) }

  // Falling water: a sheet over the lip, streaked with foam.
  const fall = glenMaterial(look, {
    direct, side: THREE.DoubleSide, extra: { uIce: ice, uPart: part, uStream: stream }, vertex: `attribute vec2 flow; varying vec2 vFlow; uniform float uPart; void main() { vFlow = flow; vec3 p = position; float k = uPart * smoothstep(-5.6, -9.2, p.y), side = flow.x < 0. ? -1. : 1.; p.x = mix(p.x, ${SPILL.x.toFixed(1)} + side * (3.5 + abs(flow.x) * .32), k); place(modelMatrix * vec4(p, 1.), normal); }`,
    fragment: /* glsl */`
      varying vec2 vFlow; uniform float uIce, uPart, uStream;
      void main() {
        float fast = uTime * (1. - uIce * .92), speed = 2.4 + vFlow.y * .16; vec4 a = nz(vec2(vFlow.x * .085, vFlow.y * .02 - fast * .075 * 1.0)), b = nz(vec2(vFlow.x * .21 + .3, vFlow.y * .045 - fast * .16));
        float split = uPart * smoothstep(-5.6, -8.2, vWorld.y); if (split > 0. && abs(vFlow.x) < .16 * split * vN.z) discard;
        float streak = smoothstep(.36, .72, a.a * .6 + b.a * .5), lip = smoothstep(1.2, 0., vFlow.y), edge = smoothstep(1., .72, abs(vFlow.x) / vN.z);
        vec3 col = mix(vec3(.1, .42, .47), vec3(.78, .92, .96), clamp(streak + lip * .1 + smoothstep(4., 14., vFlow.y) * .25, 0., 1.));
        vec3 light = col * (uSunCol * (.3 + .2 * max(uSun.z, 0.)) * cloudShade(vWorld.xz) + uSky * .85 + .02) + vec3(1.2, .7, .35) * texture2D(uLamp, (vWorld.xz - uBox.xy) * uBox.zw).r * .3;
        // The sheet tears into strands at its sides and far below.
        float body = edge + (a.a * .5 + b.a * .5 - .5) * .9 - 1.5 * smoothstep(${(BOX.floor + 6).toFixed(1)}, ${(BOX.floor - .5).toFixed(1)}, vWorld.y);
        if (body < .3) discard;
        // Sparks come down with the water, and by day a trace of the rainbow.
        vec2 gift = spell(vWorld.xz); float much = max(uStream, gift.x * 3. * (uGift.y + uGift.w)); if (much > .01) { vec2 q = vec2(vFlow.x * 3.2, vFlow.y * 1.3 - fast * 3.4), i = floor(q); vec2 e = fract(q) - .5; float own = rnd(i + 3.); light += mix(vec3(.5, 1.2, 1.4), vec3(1.5, 1.1, .5), step(.7, own)) * step(1. - .06 * much, own) * exp(-dot(e, e) * vec2(22.).x) * (.5 + 2.6 * uNight) + (.5 + .5 * cos(6.283 * (vec3(0., .33, .66) + vFlow.y * .06 + vFlow.x * .05))) * .09 * much * streak * (1. - .4 * uNight); }
        light += uAura * gift.y * .7;
        finish(light);
      }`,
  })
  const sheet = (path: (t: number) => readonly [number, number, number], half: (t: number) => number, side: readonly [number, number], n = 26) => {
    const xyz: number[] = [], flow: number[] = [], normals: number[] = [], index: number[] = []; let along = 0, last = path(0); const m = 8
    for (let i = 0; i <= n; i++) { const t = i / n, p = path(t), h = half(t); along += Math.hypot(p[0] - last[0], p[1] - last[1], p[2] - last[2]); last = p
      for (let k = 0; k <= m; k++) { const u = k / m * 2 - 1, bulge = (1 - u * u) * .22 * Math.min(1, t * 4); xyz.push(p[0] + side[0] * u * h - side[1] * bulge, p[1], p[2] + side[1] * u * h + side[0] * bulge); flow.push(u * h, along); normals.push(0, 0, h); if (i && k) { const q = i * (m + 1) + k; index.push(q - m - 2, q - 1, q - m - 1, q - m - 1, q - 1, q) } } }
    return geometry(xyz, index, { flow: [flow, 2] }, normals)
  }
  const drop = (y0: number, y1: number, reach: number) => (t: number): readonly [number, number] => { const s = Math.max(0, t - .1) / .9; return [t < .1 ? y0 : y0 - (y0 - y1) * s * s * .35 - (y0 - y1) * s * .65, reach * (t < .1 ? t * 2 : .2 + .8 * Math.sqrt(s))] }
  const a = drop(BROOK_Y + .02, -.1, 1.5), b = drop(0.02, BOX.floor - 6, 1.5), c = drop(SPRING.top + .02, BROOK_Y - .1, 1.7)
  const far = new THREE.Mesh(sheet(t => { const [y, r] = a(t); return [FALL.x - .15 + r * .1, y, FALL.z - .7 + r] }, t => FALL.half + t * .35, [1, 0]), fall)
  const near = new THREE.Mesh(sheet(t => { const [y, r] = b(t); return [SPILL.x, y, BOX.z1 - .1 + r] }, t => SPILL.half + .1 + t * .5, [1, 0], 34), fall)
  const high = new THREE.Mesh(sheet(t => { const [y, r] = c(t); return [SPRING.x, y, SPRING.z - .5 + r] }, t => SPRING.half + t * .4, [1, 0]), fall)
  group.add(far, near, high)
  return { group, surface: material, rain, ice, part, stream }
}
