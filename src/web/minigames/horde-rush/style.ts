// The look every model shares: plain diffuse colour, a pale rim against the sky, glowing faces, and a small vertex shader that
// lets a whole army run with one draw call per kind of runner.
import * as THREE from 'three'
import type { UnitKind } from './types'

const VERT = /* glsl */`
attribute float aGlow;
varying float vGlow;
`
const FRAG = /* glsl */`
varying float vGlow;
uniform vec3 uRim;
`
function finish(shader: THREE.WebGLProgramParametersWithUniforms, rim: { value: THREE.Color }) {
  shader.uniforms.uRim = rim
  shader.vertexShader = VERT + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;')
  shader.fragmentShader = FRAG + shader.fragmentShader
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vGlow * 0.62;')
    .replace('#include <opaque_fragment>', `float rimK = 1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0);
outgoingLight += uRim * rimK * rimK * rimK * (0.4 + 0.6 * clamp(normal.y, 0.0, 1.0)) * (1.0 - vGlow);
#include <opaque_fragment>`)
}
/** Buildings, scenery and everything else that stands still. With `gild` it turns to gold: how far, and where the glint is that runs over it. */
export function stillMaterial(rim: { value: THREE.Color }, gild = { value: new THREE.Vector2() }) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true })
  mat.onBeforeCompile = s => {
    finish(s, rim)
    s.uniforms.uGild = gild
    s.fragmentShader = 'uniform vec2 uGild;\n' + s.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.53, 0.05) * (0.42 + 1.1 * dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11))), uGild.x);')
      .replace('#include <opaque_fragment>', 'outgoingLight += vec3(1.0, 0.7, 0.2) * uGild.x * (0.06 + 0.7 * smoothstep(0.88, 1.0, sin((vViewPosition.x - vViewPosition.y) * 0.5 + uGild.y)));\n#include <opaque_fragment>')
  }
  mat.customProgramCacheKey = () => 'hr-still'
  return mat
}

/** What a copy of a still model carries: place and heading; pitch, roll, size and height; tint and how white-hot it flashes. */
export const PROP = [['iPos', 4], ['iPose', 4], ['iTint', 4]] as const
const PLACED = /* glsl */`
attribute vec4 iPos;
attribute vec4 iPose;
attribute vec4 iTint;
uniform float uTime;
uniform float uSway;
void placed(inout vec3 p, inout vec3 n) {
  p *= iPose.z; p.y *= iPose.w;
  p.x += sin(uTime * 1.4 + iPos.x * 0.35 + iPos.z * 0.22) * uSway * p.y * p.y;
  float c = cos(iPose.y), s = sin(iPose.y);
  p.xy = vec2(c * p.x - s * p.y, s * p.x + c * p.y); n.xy = vec2(c * n.x - s * n.y, s * n.x + c * n.y);
  c = cos(iPose.x); s = sin(iPose.x);
  p.yz = vec2(c * p.y - s * p.z, s * p.y + c * p.z); n.yz = vec2(c * n.y - s * n.z, s * n.y + c * n.z);
  c = cos(iPos.w); s = sin(iPos.w);
  p.xz = vec2(c * p.x + s * p.z, c * p.z - s * p.x); n.xz = vec2(c * n.x + s * n.z, c * n.z - s * n.x);
  p += iPos.xyz;
}
`
/** Puts every copy of a still model in its place, in its own tint. */
function place(s: THREE.WebGLProgramParametersWithUniforms, time: { value: number }, sway: { value: number }) {
  s.uniforms.uTime = time
  s.uniforms.uSway = sway
  s.vertexShader = PLACED + s.vertexShader
    .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normal;\nvec3 posed = position;\nplaced(posed, objectNormal);')
    .replace('#include <begin_vertex>', 'vec3 transformed = posed;')
    .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= iTint.rgb;')
}
/** Many copies of a still model: trees, shields, walls, arrows. `sway` lets the wind move it; `cap` settles on whatever faces the sky, as snow or moss does. */
export function propMaterial(rim: { value: THREE.Color }, time: { value: number }, sway = 0, cap?: { color: string; amount: number }) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true }), uSway = { value: sway }
  const uCap = { value: cap ? new THREE.Vector4(...new THREE.Color(cap.color).toArray(), cap.amount) : new THREE.Vector4(0, 0, 0, 0) }
  mat.onBeforeCompile = s => {
    finish(s, rim)
    place(s, time, uSway)
    s.uniforms.uCap = uCap
    s.fragmentShader = 'uniform vec4 uCap;\nvarying float vUp;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, uCap.rgb, uCap.a * smoothstep(0.5, 0.78, vUp));')
    s.vertexShader = 'varying float vUp;\n' + s.vertexShader.replace('placed(posed, objectNormal);', 'placed(posed, objectNormal);\nvUp = objectNormal.y;').replace('vGlow = aGlow;', 'vGlow = max(aGlow, iTint.a);')
  }
  mat.customProgramCacheKey = () => 'hr-prop'
  return mat
}
/** Lets the copies throw shadows from where they really stand. */
export function propDepth(time: { value: number }) {
  const mat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), uSway = { value: 0 }
  mat.onBeforeCompile = s => {
    s.uniforms.uTime = time
    s.uniforms.uSway = uSway
    s.vertexShader = PLACED + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position, unusedNormal = vec3(0.0, 1.0, 0.0);\nplaced(transformed, unusedNormal);')
  }
  mat.customProgramCacheKey = () => 'hr-prop-depth'
  return mat
}

/** How a kind of body runs: swing of legs and arms, bounce, roll, forward lean, wing beat, and metres per full cycle. */
export interface Gait { leg: number; arm: number; bob: number; roll: number; lean: number; flap: number; stride: number; gallop?: number; /** Strikes with both arms at once. */ both?: boolean }
const run = (stride: number, o: Partial<Gait> = {}): Gait => ({ leg: .85, arm: .6, bob: .07, roll: .05, lean: .14, flap: 0, stride, ...o })
export const GAITS: Record<UnitKind, Gait> = {
  grunt: run(1.5, { bob: .1, roll: .1 }), runner: run(1.75, { leg: 1.05, arm: .9, bob: .13, roll: .06, lean: .32 }),
  pikeman: run(1.4, { leg: .7, arm: .05, bob: .05, roll: .03, lean: .06 }), bomber: run(1.6, { arm: .12, bob: .12, roll: .1, lean: .16 }), hurler: run(1.6, { arm: .4, bob: .09, roll: .07 }), berserker: run(1.95, { leg: .95, arm: .75, bob: .12, roll: .1, lean: .28 }),
  drummer: run(1.9, { leg: .65, arm: .25, bob: .09, roll: .13, lean: .02 }), necromancer: run(1.7, { leg: .4, arm: .2, bob: .05, roll: .04, lean: .1 }), skeleton: run(1.5, { leg: .9, arm: .7, bob: .1, roll: .13, lean: .16 }),
  overlord: run(5.2, { leg: .46, arm: .28, bob: .15, roll: .07, lean: .05, flap: .16 }), catapult: run(2.8, { leg: 0, arm: 0, bob: .02, roll: .012, lean: 0 }), airship: run(4, { leg: 0, arm: 0, bob: .34, roll: .035, lean: 0 }),
  legion: run(1.35, { leg: .7, arm: 0, bob: .045, roll: .03, lean: .05 }), acolyte: run(1.4, { leg: .6, arm: .25, bob: .06, roll: .05, lean: .08 }),
  rider: run(3.1, { leg: 0, arm: .1, bob: .16, roll: .02, lean: .06, gallop: .75 }), brute: run(1.9, { leg: .7, arm: .5, bob: .07, roll: .12, lean: .1 }),
  ogre: run(3.2, { leg: .62, arm: .5, bob: .12, roll: .13, lean: .08 }), golem: run(4.2, { leg: .5, arm: .4, bob: .14, roll: .12, lean: .06, both: true }),
  titan: run(6.4, { leg: .46, arm: .32, bob: .18, roll: .08, lean: .05, both: true }), ram: run(2.4, { leg: 0, arm: 0, bob: .02, roll: .012, lean: 0 }),
  wagon: run(2.8, { leg: 0, arm: 0, bob: .02, roll: .012, lean: 0 }),
  bat: run(1.7, { leg: .2, arm: .1, bob: .16, roll: .06, lean: .2, flap: .85 }), gargoyle: run(2.2, { leg: .15, arm: .1, bob: .2, roll: .05, lean: .24, flap: .7 }),
  drake: run(5, { leg: .1, arm: .1, bob: .4, roll: .05, lean: .04, flap: .55 }),
  footman: run(1.5, { arm: .3 }), warrior: run(1.55, { bob: .09, roll: .08, arm: .4 }), knight: run(3.2, { leg: 0, arm: .06, bob: .16, roll: .02, lean: .05, gallop: .8 }),
  mech: run(2.9, { leg: .55, arm: .45, bob: .09, roll: .1, lean: .05 }), spellblade: run(1.6, { arm: .35, bob: .06, lean: .2 }),
  arcknight: run(3.4, { leg: 0, arm: .05, bob: .17, roll: .02, lean: .05, gallop: .8 }),
  balloon: run(3, { leg: 0, arm: 0, bob: .22, roll: .07, lean: .05 }), eagle: run(2.4, { leg: 0, arm: 0, bob: .2, roll: .08, lean: .12, flap: .8 }),
  griffin: run(3.6, { leg: 0, arm: 0, bob: .3, roll: .06, lean: .08, flap: .62, gallop: .2 }), hero: run(1.9, { arm: .55, bob: .08, lean: .2 }),
  sapper: run(1.6, { arm: .5, bob: .1, roll: .06, lean: .22 }), tambour: run(1.75, { leg: .7, arm: .3, bob: .09, roll: .1, lean: .02 }), sergeant: run(1.7, { leg: .95, arm: .8, bob: .06, roll: .02, lean: .02 }), engineer: run(1.65, { arm: .45, bob: .08, roll: .05, lean: .1 }),
}

const TURNS = /* glsl */`
void rx(inout vec3 p, inout vec3 n, float a) { float c = cos(a), s = sin(a); p.yz = vec2(c * p.y - s * p.z, s * p.y + c * p.z); n.yz = vec2(c * n.y - s * n.z, s * n.y + c * n.z); }
void ry(inout vec3 p, inout vec3 n, float a) { float c = cos(a), s = sin(a); p.xz = vec2(c * p.x + s * p.z, c * p.z - s * p.x); n.xz = vec2(c * n.x + s * n.z, c * n.z - s * n.x); }
void rz(inout vec3 p, inout vec3 n, float a) { float c = cos(a), s = sin(a); p.xy = vec2(c * p.x - s * p.y, s * p.x + c * p.y); n.xy = vec2(c * n.x - s * n.y, s * n.x + c * n.y); }
`
const LIMBS = /* glsl */`
attribute vec4 aLimb;
attribute vec4 iPos;
attribute vec4 iAct;
attribute vec4 iLook;
uniform vec4 uGait;
uniform vec4 uGait2;
uniform float uBoth;
` + TURNS + /* glsl */`
// iAct: phase of the run, how hard it runs, swing of a blow (below zero while a giant raises its arms for one), tumble: how far it has fallen over backwards or forwards, or to one side when a hundred is added. iLook: tint, and size plus eight times the level whose kit it wears. uGait: legs, arms, bounce, roll. uGait2: lean, wings, gallop, height.
void runner(inout vec3 p, inout vec3 n) {
  float kit = floor(aLimb.w / 32.0), level = floor(iLook.w / 8.0), size = iLook.w - level * 8.0;
  float ph = iAct.x, on = iAct.y, hit = iAct.z, code = aLimb.w - kit * 32.0, side = aLimb.x < 0.0 ? -1.0 : 1.0;
  p -= aLimb.xyz;
  // Kit it has not earned yet shrinks to a point.
  if (kit > level) p = vec3(0.0);
  if (code > 1.5) {
    if (code < 2.5) rx(p, n, sin(ph + (side < 0.0 ? 3.14159 : 0.0)) * uGait.x * on);
    else if (code < 3.5) rx(p, n, sin(ph) * uGait.y * on * (1.0 + min(hit, 0.0) * 0.5 * uBoth) + min(hit, 0.0) * 1.5 * uBoth);
    else if (code < 4.5) rx(p, n, -sin(ph) * uGait.y * on * (1.0 + clamp(hit, -1.8, 0.0) * 0.5) + hit * 1.5);
    else if (code < 5.5) rz(p, n, (sin(ph) * uGait2.y + 0.12) * side);
    else if (code < 6.5) rx(p, n, sin(ph + (side < 0.0 ? 0.7 : 0.0)) * uGait2.z * on);
    else if (code < 7.5) rx(p, n, sin(ph + 2.5 + (side < 0.0 ? 0.6 : 0.0)) * uGait2.z * on);
    else if (code < 8.5) { ry(p, n, sin(ph * 0.5) * 0.35); rx(p, n, sin(ph) * 0.12); }
    else if (code < 9.5) rx(p, n, ph);
    else if (code < 10.5) rx(p, n, 0.18 + 0.42 * on + sin(ph * 2.0) * 0.12 * on);
    else if (code < 11.5) p.z += hit * 0.9 + sin(ph * 0.5) * 0.06;
    else if (code < 12.5) ry(p, n, ph * 0.6);
  }
  p += aLimb.xyz;
  // The whole body leans into the run, rolls from foot to foot and gives a little under its own weight.
  float beat = uGait2.z > 0.4 ? sin(ph) : abs(sin(ph));
  float give = (beat - 0.5) * 0.06 * on;
  p.y *= 1.0 + give; p.xz *= 1.0 - give * 0.5;
  rx(p, n, uGait2.x * on + (hit < 0.0 ? hit * 0.13 : -hit * 0.18) + (uGait2.z > 0.4 ? cos(ph) * 0.1 * on : 0.0));
  rz(p, n, sin(ph) * uGait.w * on);
  p.y += beat * uGait.z * on;
  if (iAct.w != 0.0) { p.y -= uGait2.w * 0.5; if (iAct.w > 60.0) rz(p, n, iAct.w - 100.0); else rx(p, n, iAct.w); p.y += uGait2.w * 0.5; }
  ry(p, n, iPos.w);
  p = p * size + iPos.xyz;
}
`
/** What tells the fallen from the living: up to 1 their colours go, and from there to 2 they fade away. They cover fewer and fewer of the samples of each pixel, or fewer pixels where there is only one sample to each, so that nobody has to be sorted by distance. */
const GONE = /* glsl */`
float ash = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.96, 0.98, 1.03) * (0.1 + ash * 0.46), min(vGone, 1.0));
if (vGone > 1.0) {
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
#ifdef ALPHA_TO_COVERAGE
  diffuseColor.a = 2.0 - vGone + (grain - 0.5) * 0.24;
  if (diffuseColor.a < 0.01) discard;
#else
  if (grain < vGone - 1.0) discard;
#endif
}
`
/** `smooth` tells whether each pixel has several samples. */
function fading(mat: THREE.MeshLambertMaterial, smooth: boolean) {
  mat.alphaToCoverage = smooth
  // How much of a pixel they cover says it all. The picture itself stays opaque, or the page behind it would shine through.
  return Object.assign(mat, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor })
}
function fade(s: THREE.WebGLProgramParametersWithUniforms) {
  s.vertexShader = 'attribute float iGone;\nvarying float vGone;\n' + s.vertexShader.replace('vGlow = aGlow;', 'vGlow = aGlow * (1.0 - min(iGone, 1.0));\nvGone = iGone;')
  s.fragmentShader = 'varying float vGone;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>' + GONE)
}
/** The rough trace that is left of somebody, and shields lying about: placed and tinted like any other still model. */
export const TRACE = [...PROP, ['iGone', 1]] as const
export function traceMaterial(rim: { value: THREE.Color }, smooth: boolean) {
  const mat = fading(new THREE.MeshLambertMaterial({ vertexColors: true }), smooth), still = { value: 0 }
  mat.onBeforeCompile = s => { finish(s, rim); fade(s); place(s, still, still) }
  mat.customProgramCacheKey = () => 'hr-trace'
  return mat
}
/** A copy of the look for one kind of runner. Every kind shares one program, and the fallen another; only the gait numbers differ. `smooth` tells whether each pixel has several samples. */
export function crowdMaterial(gait: Gait, height: number, rim: { value: THREE.Color }, fallen = false, smooth = false) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true })
  if (fallen) fading(mat, smooth)
  const uGait = { value: new THREE.Vector4(gait.leg, gait.arm, gait.bob, gait.roll) }, uGait2 = { value: new THREE.Vector4(gait.lean, gait.flap, gait.gallop ?? 0, height) }, uBoth = { value: gait.both ? 1 : 0 }
  mat.onBeforeCompile = s => {
    finish(s, rim)
    if (fallen) fade(s)
    s.uniforms.uGait = uGait
    s.uniforms.uGait2 = uGait2
    s.uniforms.uBoth = uBoth
    s.vertexShader = LIMBS + s.vertexShader
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normal;\nvec3 posed = position;\nrunner(posed, objectNormal);')
      .replace('#include <begin_vertex>', 'vec3 transformed = posed;')
      .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= iLook.rgb;')
  }
  mat.customProgramCacheKey = () => (fallen ? 'hr-fallen' : 'hr-crowd')
  return mat
}

/** What a copy of an animal carries: place and heading; place in the stride, swing of the legs, head and wings; trunk, whole body, fan and crouch; coat and size. */
export const CREATURE = [['iPos', 4], ['iAct', 4], ['iMood', 4], ['iLook', 4]] as const
const BEASTLY = /* glsl */`
attribute vec4 aLimb;
attribute vec4 iPos;
attribute vec4 iAct;
attribute vec4 iMood;
attribute vec4 iLook;
uniform float uTime;
uniform vec4 uBeast;
uniform vec3 uTail;
uniform vec3 uCoat;
` + TURNS + /* glsl */`
// uBeast: height the trunk turns about, how far the head sinks and turns when it eats, swing of the legs. uTail: roll of the walk, wag and beat of the tail.
void creature(inout vec3 p, inout vec3 n) {
  float ph = iAct.x, on = iAct.y, code = aLimb.w, side = aLimb.x < 0.0 ? -1.0 : 1.0;
  vec3 at = aLimb.xyz;
  bool leg = false;
  p -= at;
  // A peacock's train folds away while the fan opens.
  if (code > 14.5) p *= iMood.z;
  else if (code > 13.5) p *= 1.0 - iMood.z;
  else if (code > 7.5) ry(p, n, sin(uTime * uTail.z + iLook.w * 40.0) * uTail.y);
  else if (code > 5.5) {
    // Four legs go in pairs across at a walk; at a run the fore and the hind ones go together.
    float hind = code > 6.5 ? 1.0 : 0.0, left = side < 0.0 ? 1.0 : 0.0;
    leg = true;
    rx(p, n, sin(ph + mix(3.14159 * abs(hind - left), 2.6 * hind + 0.4 * left, smoothstep(1.0, 1.5, on))) * uBeast.w * on);
  } else if (code > 4.5) {
    // Wings lie along the flanks until they are spread.
    float f = 1.0 - iAct.w;
    p.x *= 1.0 - 0.36 * f;
    rz(p, n, side * sin(ph) * 0.8 * iAct.w);
    ry(p, n, side * 1.45 * f);
    rz(p, n, side * 1.3 * f);
    at += vec3(side * 0.035, 0.0, 0.08) * f;
  } else if (code > 1.5) { leg = true; rx(p, n, sin(ph + (side < 0.0 ? 3.14159 : 0.0)) * uBeast.w * on); }
  else if (code > 0.5) { rx(p, n, iAct.z * uBeast.z); at.yz += vec2(-1.0, 0.35) * max(iAct.z, 0.0) * uBeast.y; }
  p += at;
  if (!leg) { p.y -= uBeast.x; rx(p, n, iMood.x); p.y += uBeast.x; }
  p.y *= 1.0 - 0.32 * iMood.w;
  rx(p, n, iMood.y);
  rz(p, n, sin(ph) * uTail.x * on);
  ry(p, n, iPos.w);
  p = p * iLook.w + iPos.xyz;
}
`
/** The look of one kind of animal. Faces in the colour of its coat take the coat of each copy. */
export function creatureMaterial(o: { hip: number; drop: number; nod: number; swing: number; roll: number; wag: number; beat: number; coat: string }, rim: { value: THREE.Color }, time: { value: number }) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true })
  const uBeast = { value: new THREE.Vector4(o.hip, o.drop, o.nod, o.swing) }, uTail = { value: new THREE.Vector3(o.roll, o.wag, o.beat) }, uCoat = { value: new THREE.Color(o.coat) }
  mat.onBeforeCompile = s => {
    finish(s, rim)
    Object.assign(s.uniforms, { uBeast, uTail, uCoat, uTime: time })
    s.vertexShader = BEASTLY + s.vertexShader
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normal;\nvec3 posed = position;\ncreature(posed, objectNormal);')
      .replace('#include <begin_vertex>', 'vec3 transformed = posed;')
      .replace('#include <color_vertex>', '#include <color_vertex>\nif (distance(vColor.rgb, uCoat) < 0.02) vColor.rgb = iLook.rgb;')
  }
  mat.customProgramCacheKey = () => 'hr-creature'
  return mat
}
