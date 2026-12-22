// What lies around the valley: a sea of clouds below, far ranges, sun, moon, stars, and northern lights on some nights.
import * as THREE from 'three'
import { TONE, UNIFORMS, type Look } from './look'

export type SkyLook = { uTop: { value: THREE.Color }; uEdge: { value: THREE.Color }; uDisc: { value: THREE.Color }; uCloudLit: { value: THREE.Color }; uCloudDark: { value: THREE.Color }; uStars: { value: number }; uAurora: { value: number }; uMoon: { value: number } }
export const skyLook = (): SkyLook => ({ uTop: { value: new THREE.Color(.2, .42, .78) }, uEdge: { value: new THREE.Color(.75, .85, .95) }, uDisc: { value: new THREE.Color(8, 7, 5) }, uCloudLit: { value: new THREE.Color(1, .98, .95) }, uCloudDark: { value: new THREE.Color(.55, .65, .82) }, uStars: { value: 0 }, uAurora: { value: 0 }, uMoon: { value: 0 } })
export function skyDome(look: Look, sky: SkyLook, direct: boolean) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
  const material = new THREE.ShaderMaterial({
    uniforms: { ...look, ...sky }, depthWrite: false, defines: direct ? { DIRECT: 1 } : {},
    vertexShader: /* glsl */`varying vec3 vRay; void main() { vec4 v = inverse(projectionMatrix) * vec4(position.xy, 1., 1.); vRay = (vec4(v.xyz / v.w, 0.) * viewMatrix).xyz; gl_Position = vec4(position.xy, 1., 1.); }`,
    fragmentShader: /* glsl */`
      varying vec3 vRay; ${UNIFORMS} ${TONE}
      uniform vec3 uTop, uEdge, uDisc, uCloudLit, uCloudDark; uniform float uStars, uAurora, uMoon;
      vec4 nz(vec2 p) { return texture2D(uNoise, p); }
      float rnd(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float billow(vec2 p) { return nz(p * .0031 + uTime * .00016).r * .58 + nz(p * .0083 - uTime * .0003).r * .28 + nz(p * .027 + uTime * .0006).r * .14; }
      void main() {
        vec3 r = normalize(vRay); vec3 col;
        float toSun = max(dot(r, uSun), 0.);
        if (r.y > -.012) {
          float up = max(r.y, 0.); col = mix(uEdge, uTop, 1. - exp(-up * 3.4));
          col += uDisc * (.012 * pow(toSun, 8.) + .05 * pow(toSun, 60.)) * (1. - uMoon * .5);
          float disc = smoothstep(.99945, .99965, toSun); if (uMoon > .5) { vec2 m = r.xy * 60.; disc *= .75 + .4 * nz(m * .06).r; } col += uDisc * disc * mix(1., .35, uMoon);
          vec2 s = vec2(atan(r.x, -r.z) * 60., r.y * 70.), i = floor(s), f = fract(s) - .5; float own = rnd(i); vec2 o = vec2(rnd(i + 3.), rnd(i + 8.)) - .5;
          col += uStars * step(.9, own) * smoothstep(.16, .0, length(f - o * .6)) * (.4 + .9 * rnd(i + 5.)) * (.7 + .3 * sin(uTime * 2. + own * 90.)) * smoothstep(.03, .2, r.y);
          col += uStars * vec3(.16, .15, .26) * smoothstep(.45, .75, nz(vec2(r.x * .5 + r.y * .9, r.z * .5 - r.y * .3)).r) * .5;
          float band = 0.; for (int k = 0; k < 3; k++) { float q = float(k), w = nz(vec2(r.x * .35 + q * .3, uTime * .004 + q * .2)).r; band += smoothstep(.12, 0., abs(r.y - .22 - q * .09 - (w - .5) * .3)) * (.4 + .8 * nz(vec2(r.x * 2.4 + uTime * .02, q)).a); }
          col += uAurora * band * mix(vec3(.1, .9, .55), vec3(.45, .25, .9), smoothstep(.2, .5, r.y)) * .55;
          // Ranges fading into the distance.
          float az = atan(r.x, -r.z);
          for (int k = 0; k < 3; k++) { float q = float(k), h = .1 - q * .03 + (nz(vec2(az * (.09 + q * .05) + q * .37, q * .21)).r - .5) * (.17 - q * .02) + (nz(vec2(az * .6 + q, .5)).r - .5) * .025; col = mix(col, mix(mix(uCloudDark, uTop, .45) * .78, uEdge, .74 - q * .2), smoothstep(.0035, -.0035, r.y - h) * (.86 + q * .05)); }
          vec2 cp = r.xz / (max(r.y, 0.) + .12); float cirrus = smoothstep(.5, .85, nz(cp * .06 + uTime * .0004).r * .7 + nz(cp * vec2(.24, .1)).r * .36); col = mix(col, uCloudLit * .95, cirrus * .55 * smoothstep(.02, .3, r.y));
          col = mix(col, uEdge, smoothstep(.09, -.01, r.y) * .8);
        } else {
          // Looking down on the clouds: height from noise, lit from the side of the sun.
          float t = (cameraPosition.y + 17.) / -r.y; vec2 p = cameraPosition.xz + r.xz * t; vec2 l = normalize(uSun.xz + 1e-4) * 9.;
          float h = billow(p), toward = billow(p + l), h2 = billow(p * 1.9 + 50.);
          float lit = clamp(.5 + (h - toward) * 4.2, 0., 1.), body = smoothstep(.28, .66, h);
          col = mix(uCloudDark * .74, mix(uCloudDark, uCloudLit, lit), body); col = mix(col, uCloudLit, smoothstep(.62, .82, h2 * .5 + h * .5) * .35);
          col += uDisc * .012 * pow(max(dot(r, normalize(vec3(uSun.x, -.35, uSun.z))), 0.), 6.);
          col = mix(col, uEdge, 1. - exp(-t * .0021));
        }
        #ifdef DIRECT
          gl_FragColor = vec4(toScreen(col), 1.);
        #else
          gl_FragColor = vec4(col, .8);
        #endif
      }`,
  })
  const mesh = new THREE.Mesh(g, material); mesh.frustumCulled = false; mesh.renderOrder = 50
  return mesh
}
