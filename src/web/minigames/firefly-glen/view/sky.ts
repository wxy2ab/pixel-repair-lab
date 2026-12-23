// What lies around the valley: a sea of clouds below, far ranges, sun, moon, stars, and northern lights on some nights.
import * as THREE from 'three'
import { TONE, UNIFORMS, type Look } from './look'

export type SkyLook = { uTop: { value: THREE.Color }; uEdge: { value: THREE.Color }; uDisc: { value: THREE.Color }; uCloudLit: { value: THREE.Color }; uCloudDark: { value: THREE.Color }; uStars: { value: number }; uAurora: { value: number }; uMoon: { value: number }; /** How much of the sky belongs to a god of the seasons. */ uShow: { value: number } }
export const skyLook = (): SkyLook => ({ uTop: { value: new THREE.Color(.2, .42, .78) }, uEdge: { value: new THREE.Color(.75, .85, .95) }, uDisc: { value: new THREE.Color(8, 7, 5) }, uCloudLit: { value: new THREE.Color(1, .98, .95) }, uCloudDark: { value: new THREE.Color(.55, .65, .82) }, uStars: { value: 0 }, uAurora: { value: 0 }, uMoon: { value: 0 }, uShow: { value: 0 } })
/** The clouds below everything, as they look along a ray. Whatever ends somewhere fades into this, so nothing in the picture has an edge. */
export const CLOUD_SEA = /* glsl */`
  uniform vec3 uTop, uEdge, uDisc, uCloudLit, uCloudDark;
  float billow(vec2 p) { return nz(p * .0031 + uTime * .00016).r * .58 + nz(p * .0083 - uTime * .0003).r * .28 + nz(p * .027 + uTime * .0006).r * .14; }
  vec3 cloudSea(vec3 r) {
    r.y = min(r.y, -.012);
    // Looking down on the clouds: height from noise, lit from the side of the sun.
    float t = (cameraPosition.y + 17.) / -r.y; vec2 p = cameraPosition.xz + r.xz * t; vec2 l = normalize(uSun.xz + 1e-4) * 9.;
    float h = billow(p), toward = billow(p + l), h2 = billow(p * 1.9 + 50.);
    float lit = clamp(.5 + (h - toward) * 4.2, 0., 1.), body = smoothstep(.28, .66, h);
    vec3 col = mix(uCloudDark * .92, mix(uCloudDark * 1.08, uCloudLit * 1.6, lit), body); col = mix(col, uCloudLit * 1.6, smoothstep(.58, .8, h2 * .5 + h * .5) * .45);
    col += uDisc * .012 * pow(max(dot(r, normalize(vec3(uSun.x, -.35, uSun.z))), 0.), 6.);
    return mix(col, uEdge, 1. - exp(-t * .0021));
  }`
export function skyDome(look: Look, sky: SkyLook, direct: boolean) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
  const material = new THREE.ShaderMaterial({
    uniforms: { ...look, ...sky }, depthWrite: false, defines: direct ? { DIRECT: 1 } : {},
    vertexShader: /* glsl */`varying vec3 vRay; void main() { vec4 v = inverse(projectionMatrix) * vec4(position.xy, 1., 1.); vRay = (vec4(v.xyz / v.w, 0.) * viewMatrix).xyz; gl_Position = vec4(position.xy, 1., 1.); }`,
    fragmentShader: /* glsl */`
      varying vec3 vRay; ${UNIFORMS} ${TONE}
      uniform float uStars, uAurora, uMoon, uShow;
      vec4 nz(vec2 p) { return texture2D(uNoise, p); }
      float rnd(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      ${CLOUD_SEA}
      float heap(vec2 p) { return nz(p * .021).r * .5 + abs(nz(p * .053 + .3).r - .5) * .62 + abs(nz(p * .131 + .6).g - .5) * .34 + nz(p * .33).r * .09; }
      /** What the gods paint into the sky: heaps of cotton in spring, a river of stars in summer, rows of small golden clouds in autumn. */
      vec3 heaven(vec3 col, vec3 r, float az) {
        float y = r.y, t = uTime;
        if (uGift.x > .001) {
          // The higher the heap, the rarer. Its light comes from the side of the sun, its foot fades into the haze.
          for (int k = 0; k < 2; k++) {
            float q = float(k); vec2 p = vec2((az * (1. + q * .5) + q * 2.3) * 13. + t * (.02 + .015 * q), y * (46. + q * 22.)), toSun = normalize(vec2(uSun.x, uSun.y + .25)) * 1.7; float top = .045 + (.115 - q * .035) * (.5 + .5 * sin(az * (6.4 + q * 2.1) + 2.1 + q * 2.6 + t * .004)) * (.62 + .38 * sin(az * 17. + q * 4.)), d = heap(p) + (top - y) * 3.4 - .5, near = heap(p + toSun) + (top - y - toSun.y / (46. + q * 22.)) * 3.4 - .5;
            float body = smoothstep(.0, .09, d) * smoothstep(-.005, .05, y), lit = clamp(.55 + (d - near) * 4.6, 0., 1.); vec3 c = mix(uCloudDark, uCloudLit * 1.08, lit) + uCloudLit * .5 * smoothstep(.1, .0, d) * lit; c = mix(c, uEdge, .3 + .45 * smoothstep(.12, .0, y)); col = mix(col, c, body * (.9 - .25 * q) * uGift.x * uShow);
          }
        }
        if (uGift.y > .001) {
          vec3 axis = normalize(vec3(.52, -.72, .46)); float b = dot(r, axis), along = atan(r.y, r.x), dust = nz(vec2(along * .5, b * .9)).r, fine = nz(vec2(along * 1.7 + .2, b * 3.)).r, river = exp(-b * b * 26.) * smoothstep(.0, .12, y); vec3 c = mix(vec3(.07, .34, .3), vec3(.3, .26, .5), smoothstep(.35, .7, dust)) * (.35 + 1.1 * smoothstep(.3, .75, fine)) + vec3(.5, .56, .42) * pow(river, 4.) * smoothstep(.35, .7, fine) * .8; c *= 1. - .75 * smoothstep(.06, .0, abs(b + (dust - .5) * .16)) * smoothstep(.4, .62, fine);
          vec2 s = vec2(along * 150., b * 150.), i = floor(s), f = fract(s) - .5; float own = rnd(i + 17.); c += vec3(.8, 1., .85) * step(.8, own) * smoothstep(.3, .0, length(f)) * (.5 + .5 * sin(t * (1. + own * 2.) + own * 80.)) * .9; col += c * 1.7 * river * uGift.y * uShow;
        }
        if (uGift.z > .001) {
          // Fish scales: small clouds in rows, thicker here and thinner there, lit from below.
          vec2 p = r.xz / (max(y, 0.) + .07) * 3.1 + vec2(t * .012, 0.); p += (nz(p * .05).rg - .5) * 5.; float field = smoothstep(.42, .72, nz(p * .022 + .2).r * .72 + nz(p * .07).g * .34), cell = nz(p * vec2(.26, .4)).r * .62 + nz(p * vec2(.6, .85) + .5).g * .4, d = smoothstep(.5 - .16 * field, .68, cell) * field, up = nz(p * vec2(.26, .4) + vec2(0., .012)).r - nz(p * vec2(.26, .4)).r;
          vec3 c = mix(vec3(1.12, .5, .3), uCloudLit * 1.12, clamp(.6 + up * 9., 0., 1.)); c = mix(c, uEdge, smoothstep(.16, .03, y) * .7); col = mix(col, c, d * .82 * smoothstep(.015, .1, y) * uGift.z * uShow);
        }
        return col;
      }
      /** Curtains of light with a sharp hem below, long rays above, and folds that wander along them. */
      vec3 curtains(float az, float y) {
        vec3 sum = vec3(0.); for (int k = 0; k < 3; k++) {
          float q = float(k), way = az * (1.1 + q * .35) + q * 1.9, fold = (nz(vec2(way * .11 + uTime * .0016 * (1. + q), .2 + q * .27)).r - .5) * .34 + (nz(vec2(way * .42 - uTime * .004, .6 + q * .1)).r - .5) * .07, h = y - (.115 + q * .075 + fold), ray = nz(vec2(way * 2.7 + fold * 5. + uTime * .006, .1 + q * .3)).r * .7 + nz(vec2(way * 7.3 - uTime * .01, .5)).g * .3, here = smoothstep(.32, .6, nz(vec2(way * .16 - uTime * .0022, .85 - q * .2)).r);
          float glow = smoothstep(-.016, .006, h) * (exp(-max(h, 0.) * (9. + 16. * (1. - ray))) * (.1 + 1.5 * smoothstep(.36, .74, ray)) + .55 * exp(-h * h * 9000.) * smoothstep(.3, .6, ray)) * here; sum += glow * mix(mix(vec3(.16, 1.15, .62), vec3(.12, .82, .95), smoothstep(.02, .1, h)), vec3(.62, .28, 1.05), smoothstep(.05, .22, h)) * (1. - q * .2);
        } return sum * smoothstep(.02, .09, y);
      }
      void main() {
        vec3 r = normalize(vRay); vec3 col;
        float toSun = max(dot(r, uSun), 0.);
        if (r.y > -.012) {
          float up = max(r.y, 0.); col = mix(uEdge, uTop, 1. - exp(-up * mix(3.4, 6.8, uShow)));
          col += uDisc * (.012 * pow(toSun, 8.) + .05 * pow(toSun, 60.)) * (1. - uMoon * .5);
          float disc = smoothstep(.99945, .99965, toSun); if (uMoon > .5) { vec2 m = r.xy * 60.; disc *= .75 + .4 * nz(m * .06).r; } col += uDisc * disc * mix(1., .35, uMoon);
          vec2 s = vec2(atan(r.x, -r.z) * 60., r.y * 70.), i = floor(s), f = fract(s) - .5; float own = rnd(i); vec2 o = vec2(rnd(i + 3.), rnd(i + 8.)) - .5;
          col += uStars * step(.9, own) * smoothstep(mix(.16, .05 + .09 * rnd(i + 11.), uShow), .0, length(f - o * .6)) * (.4 + .9 * rnd(i + 5.)) * (.7 + .3 * sin(uTime * 2. + own * 90.)) * smoothstep(.03, .2, r.y);
          vec2 s2 = s * 2.7 + 9., i2 = floor(s2), f2 = fract(s2) - .5; float own2 = rnd(i2 + 41.); col += uStars * mix(vec3(.7, .85, 1.1), vec3(1.1, .95, .8), rnd(i2 + 7.)) * step(.78, own2) * smoothstep(.2, .0, length(f2 - (vec2(rnd(i2 + 3.), rnd(i2 + 8.)) - .5) * .6)) * .5 * uShow * smoothstep(.02, .14, r.y);
          col += uStars * vec3(.16, .15, .26) * smoothstep(.45, .75, nz(vec2(r.x * .5 + r.y * .9, r.z * .5 - r.y * .3)).r) * .5;
          float az = atan(r.x, -r.z); if (uAurora > .003) col += uAurora * curtains(az, r.y) * .62;
          if (uShow > .003) col = heaven(col, r, az);
          // Ranges fading into the distance.
          // One ridge behind the other, each with mist at its foot.
          for (int k = 0; k < 4; k++) {
            float q = float(k), w = az * (1. + q * .22) + q * 1.7, peak = 1. - abs(nz(vec2(w * .17 + q * .37, .13 + q * .21)).r * 2. - 1.), small = 1. - abs(nz(vec2(w * .61 + q * .7, .4 + q * .17)).g * 2. - 1.), h = .012 + (.062 - q * .011) * smoothstep(.45, 1., peak) + .017 * small * (.4 + peak) + (nz(vec2(w * 3.1, q)).r - .5) * .006, in_ = smoothstep(.0022, -.0022, r.y - h);
            vec3 rock = mix(mix(uCloudDark, uTop, .5) * .74, uEdge, .74 - q * .15); rock = mix(rock, uEdge * .98, smoothstep(h, h - .034 - .01 * q, r.y) * .85); col = mix(col, rock, in_);
          }
          vec2 cp = r.xz / (max(r.y, 0.) + .12); float cirrus = smoothstep(.5, .85, nz(cp * .06 + uTime * .0004).r * .7 + nz(cp * vec2(.24, .1)).r * .36); col = mix(col, uCloudLit * .95, cirrus * .55 * smoothstep(.02, .3, r.y) * (1. - uShow));
          col = mix(col, uEdge, smoothstep(.03, -.01, r.y) * .8);
        } else col = cloudSea(r);
        #ifdef DIRECT
          gl_FragColor = vec4(toScreen(col), 1.);
        #else
          // While a god is here the sky is worth a sharp look.
          gl_FragColor = vec4(col, .8 * (1. - uShow * smoothstep(-.01, .05, r.y)));
        #endif
      }`,
  })
  const mesh = new THREE.Mesh(g, material); mesh.frustumCulled = false; mesh.renderOrder = 50
  return mesh
}
