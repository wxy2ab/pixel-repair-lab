// The sky, all the way around: stars, clouds of dust, two worlds above the land and a great one below it, and layers of cloud in the deep that
// one sees past. The feet of the cliffs let it shine through.
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Vector4 } from '@babylonjs/core/Maths/math.vector'
import type { Land } from './land'
import { colorOf, COMMON } from './shade'

export const HEAVEN_UNIFORMS = ['uSpace', 'uCloud', 'uEmbers', 'uWorlds', 'uHues', 'uBelow', 'uStar', 'uStarHot', 'uStarHue', 'uRinged']
/** Wants COMMON in front of it. */
export const HEAVEN = /* glsl */`
uniform vec3 uSpace, uCloud, uEmbers; uniform vec3 uWorlds[2]; uniform vec3 uHues[4]; uniform vec4 uBelow; uniform vec4 uStar; uniform vec3 uStarHot, uStarHue; uniform float uRinged;
float starry(vec2 p) { vec2 i = floor(p), f = fract(p) - .5; float h = hash2(i + 3.7); return step(.93, h) * smoothstep(.09 + .1 * fract(h * 77.), 0., length(f - (vec2(fract(h * 31.), fract(h * 57.)) - .5) * .7)) * (.4 + .6 * fract(h * 19.)); }
/** A ball in the light of a sun, with clouds running around it. */
vec3 globe(vec3 c, vec3 d, vec3 at, float size, vec3 tone, vec3 deep, float ringed) {
  float along = dot(d, at); if (along < .5) return c;
  vec3 off = d / along - at, east = normalize(cross(vec3(0, 1, 0), at)), north = cross(at, east); vec2 p = vec2(dot(off, east), dot(off, north)) / size; float r = length(p), day0 = smoothstep(-.9, 1., dot(p, vec2(-.72, .69)));
  c += tone * exp(-max(0., r - 1.) * 7.) * .3 * day0;
  if (r < 1.) {
    vec3 n = vec3(p, sqrt(1. - r * r)); float day = smoothstep(-.1, .85, dot(n, vec3(-.62, .5, .6))), high = n.y * .92 + n.x * .38;
    float storm = noise(vec3(high * 9., n.x * 1.6 + uTime * .004, 2.) + noise(n * 3.4) * 1.3) * .62 + noise(vec3(high * 26., n.x * 3., 7.)) * .38;
    c = mix(c, mix(deep, tone, smoothstep(.22, .8, storm)) * (day * 1.15 + .02) + tone * pow(1. - n.z, 3.) * day * .9, smoothstep(1., .985, r));
  }
  if (ringed > .5) { vec2 q = vec2(p.x * .93 + p.y * .37, (p.y * .93 - p.x * .37) * 4.6); float w = length(q), band = smoothstep(1.34, 1.42, w) * smoothstep(2.35, 2.24, w) * (.35 + .65 * noise(vec3(w * 15., 1., 5.))) * (1. - .8 * smoothstep(.05, 0., abs(w - 1.86))); c = mix(c, mix(tone, vec3(1), .25) * .8, band * .8 * (1. - step(r, 1.) * step(0., q.y))); }
  return c;
}
/** A sun one can see, whose crown wavers and whose face boils. */
vec3 sunny(vec3 c, vec3 d) {
  float along = dot(d, uSunWay); if (along < .2) return c;
  vec3 off = d / along - uSunWay, east = normalize(cross(vec3(0, 1, 0), uSunWay)); vec2 q = vec2(dot(off, east), dot(off, cross(uSunWay, east))) / max(.02, uStar.x); float r = length(q); if (r > 6.) return c;
  float t = uTime * .05; vec2 way = q / max(r, .001); float ray = noise(vec3(way * 3.1, t)) * .62 + noise(vec3(way * 9., t * 2. + 5.)) * .38, crown = exp(-max(0., r - 1.) * (3.6 - ray * 2.4) / uStar.y);
  c += uStarHue * crown * (.35 + 1.2 * ray) * uStar.y * smoothstep(6., 2., r);
  if (r < 1.) { float z = sqrt(1. - r * r); vec3 n = vec3(q, z); float cells = noise(n * 6.5 + vec3(t, 0, t)) * .55 + noise(n * 17. - vec3(0, t * 2., t)) * .45; c = mix(c, mix(uStarHue, uStarHot, clamp(smoothstep(.3, .8, cells) * .7 + z * .4, 0., 1.)) * (1.8 + z) * uStar.y, smoothstep(1., .96, r)); }
  return c;
}
/** A great world far below, seen from its night side: day breaks along its rim, and lamps of towns lie scattered over the dark. */
vec3 beneath(vec3 c, vec3 d) {
  float b = dot(d, uBelow.xyz); if (b < 0.) return c;
  float m = sqrt(max(0., 1. - b * b)), h = b * b - 1. + uBelow.w * uBelow.w; vec3 low = normalize(vec3(uSunWay.x * 1.1, .16, -.8)), tone = mix(vec3(dot(uHues[0], vec3(.3, .5, .2))), uHues[0], .5) * .7 + uCloud * .9, rim = (d * b - uBelow.xyz) / max(m, 1e-3); float dawn = smoothstep(.1, 1., dot(rim, low));
  c = mix(c, c * .55, smoothstep(.05, 0., m - uBelow.w)) + tone * (exp(-max(0., m - uBelow.w) * 170.) * .42 + exp(-max(0., m - uBelow.w) * 32.) * .09) * (.14 + dawn);
  if (h <= 0.) return c;
  vec3 n = (d * (b - sqrt(h)) - uBelow.xyz) / uBelow.w; float nz = max(0., dot(n, -d)), day = smoothstep(.2, .95, dot(n, low)), land_ = noise(n * 5.2 + noise(n * 11.) * .5), storm = noise(n * vec3(17., 9., 23.) + land_ * 2.);
  vec3 body = mix(uCloud * .5 + uHues[1] * .1, tone * .3, smoothstep(.42, .7, land_) * .5 + smoothstep(.5, .85, storm) * .5) * (.09 + .5 * day);
  body += (uEmbers * .5 + vec3(.3, .24, .16)) * starry(n.xz * 64.) * smoothstep(.5, .72, land_) * (1. - day) * nz * .5; body += tone * (pow(1. - nz, 9.) * .34 + pow(1. - nz, 3.) * .06) * (.1 + dawn);
  return mix(c, body, smoothstep(0., .006, h));
}
vec3 heaven(vec3 d) {
  float bent = noise(d * 2.3 + 4.) * 1.9, veil = smoothstep(.36, .8, noise(d * vec3(2.6, 4.4, 2.6) + bent) * .58 + noise(d * vec3(6.3, 9., 6.3) + bent) * .28 + noise(d * 17. + bent) * .14);
  vec3 a = abs(d); vec2 p = a.x > a.y && a.x > a.z ? d.yz / a.x + 7. * sign(d.x) : a.y > a.z ? d.zx / a.y + 19. * sign(d.y) : d.xy / a.z + 31. * sign(d.z);
  vec3 c = uSpace * 1.4 + uCloud * (veil * 1.5 + .1) + mix(uCloud, uEmbers, .4) * veil * veil * veil * .7 + uCloud * exp(-abs(d.y + .03) * 8.) * 1.1;
  c += vec3(.8, .88, 1.) * (starry(p * 118.) + starry(p * 57. + 9.) * 1.6) * (1. - veil * .7) * 1.2;
  c = globe(globe(c, d, uWorlds[1], .075, uHues[2], uHues[3], 0.), d, uWorlds[0], .2, uHues[0], uHues[1], uRinged);
  return sunny(beneath(c, d), d);
}
/** Clouds far below the land; one sees past it how fast the camera moves. */
vec3 abyss(vec3 c, vec3 d) {
  if (d.y > -.015) return c;
  #ifndef DIRECT
  for (int k = 1; k >= 0; k--) {
  #else
  int k = 0; {
  #endif
    float deep = k == 0 ? -46. : -120., t = (deep - uEye.y) / d.y; vec2 p = (uEye.xz + d.xz * t) * (k == 0 ? .016 : .008) + vec2(uTime * .006, k == 0 ? 3. : 40.); float s = fbm2(p + fbm2(p * 2.1 + uTime * .004) * .8);
    float thick = smoothstep(.42, .74, s) * exp(-t * .0016) * (k == 0 ? .62 : .8); vec3 body = uCloud * (.55 + 2.3 * smoothstep(.45, .85, s)) + uEmbers * .1 * smoothstep(.62, .85, s);
    c = mix(c, body, thick);
  }
  return c;
}
/** What the picture shows of it in the end. */
vec3 shown(vec3 c) {
  #ifdef DIRECT
  return pow(clamp(c * 1.3, 0., 1.), vec3(1. / 2.2));
  #else
  return c;
  #endif
}
`
export const SKY_VERTEX = COMMON + 'in vec3 position; uniform mat4 viewProjection; out vec3 vWay; void main() { vWay = position; vec4 p = viewProjection * vec4(uEye + position, 1.); gl_Position = p.xyww * vec4(1, 1, .99999, 1); }'
export const SKY = COMMON + HEAVEN + 'in vec3 vWay; layout(location = 0) out vec4 outColor; void main() { vec3 d = normalize(vWay); outColor = vec4(shown(abyss(heaven(d), d)), 1.); }'

/** A sun one can see: how wide it is, and its colours, the hottest first. */
export type Sun = readonly [wide: number, hot: string, hue: string]
/** Tells a material everything about the sky over this land. `to`: the way from the player's core to the other one. `star` stays the same object, so it can burn brighter later. */
export function heavenly(material: ShaderMaterial, land: Land, to: number, star: Vector4, sun?: Sun) {
  const at = (turn: number, up: number) => [Math.cos(turn) * Math.cos(up), Math.sin(up), Math.sin(turn) * Math.cos(up)] as const
  // The rim of the world below runs across the upper part of what whoever commands sees, whichever way the two cores stand.
  return material.setVector3('uSpace', colorOf(land.space)).setVector3('uCloud', colorOf(land.cloud)).setVector3('uEmbers', colorOf(land.ember)).setArray3('uWorlds', [...at(to + .42, .1), ...at(to - .5, .3)]).setArray3('uHues', land.worlds.flatMap(hex => colorOf(hex).asArray())).setVector4('uBelow', new Vector4(...at(Math.PI / 2, -1.38), .8))
    .setVector4('uStar', star).setVector3('uStarHot', colorOf(sun ? sun[1] : '#ffffff')).setVector3('uStarHue', colorOf(sun ? sun[2] : land.mood.sun)).setFloat('uRinged', land.ringed ? 1 : 0)
}
