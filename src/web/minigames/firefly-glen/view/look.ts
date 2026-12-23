// How everything in the valley is lit: one sun or moon, sky light, pools of lamplight drawn from above, drifting cloud
// shadows, snow, and a blur amount per pixel for the miniature lens.
import * as THREE from 'three'
import { BOX, dice } from '../world'

/** Values every shader reads. They are changed in place, once per frame. */
export function sharedLook() {
  const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1), open = new THREE.DataTexture(new Uint8Array([255, 90, 0, 255]), 1, 1)
  blank.needsUpdate = open.needsUpdate = true
  return {
    uTime: { value: 0 }, uNight: { value: 0 }, uSnow: { value: 0 }, uWet: { value: 0 }, uExposure: { value: 1 },
    uSun: { value: new THREE.Vector3(.4, .8, .45).normalize() }, uSunCol: { value: new THREE.Color(2.6, 2.3, 1.9) },
    uSky: { value: new THREE.Color(.5, .62, .8) }, uBounce: { value: new THREE.Color(.34, .3, .24) }, uHaze: { value: new THREE.Vector4(.7, .8, .9, .3) },
    /** Distance that is sharp, how far around it stays sharp, and how quickly it blurs. */
    uFocus: { value: new THREE.Vector3(70, 14, .02) },
    /** Direction and strength of the wind, then the middle, reach and strength of a gust. */
    uWind: { value: new THREE.Vector3(.8, .6, .35) }, uGust: { value: new THREE.Vector4(0, 0, 1, 0) },
    uCloud: { value: new THREE.Vector4(0, 0, .3, 0) }, uBox: { value: new THREE.Vector4(BOX.x0, BOX.z0, 1 / (BOX.x1 - BOX.x0), 1 / (BOX.z1 - BOX.z0)) },
    /** Leaves in front of somebody the picture is about give way: how much, up to which distance, and how far around. */
    uPeep: { value: new THREE.Vector3(0, 1, 1) },
    /** The house whose roof is off: where its middle is and which way it is turned; then half its width and depth, the height of its eaves and how far the roof is gone. */
    uOpen: { value: new THREE.Vector4(0, 0, 1, 0) }, uRoof: { value: new THREE.Vector4(0, 0, 0, 0) },
    uLamp: { value: blank as THREE.Texture }, uAo: { value: open as THREE.Texture }, uNoise: { value: noiseTexture() as THREE.Texture },
    /** A blessing of the season gods on its way over the land: where it was called, how far its front has come and how strong it is; whose it is, from spring to winter; and its light. */
    uSpell: { value: new THREE.Vector4(0, 0, 0, 0) }, uGift: { value: new THREE.Vector4(0, 0, 0, 0) }, uAura: { value: new THREE.Color(1, 1, 1) }, /** How far the lamps of the town step back for that light. */ uHush: { value: 0 }, /** By how much all trees have outgrown themselves. */ uGrown: { value: 0 },
    /** Centre and radius of the visiting spirit's face. Zero radius when out of sight. */
    uFace: { value: new THREE.Vector4(0, 0, 0, 0) },
    /** What the town has made to shine, seen from above; see `CharmMap`. */
    uCharm: { value: blank as THREE.Texture },
  }
}
export type Look = ReturnType<typeof sharedLook>
/** The ground map keeps heights between -2 and 12 metres in one byte. */
export const HEIGHT = { from: -2, span: 14 } as const

/** Soft noise, fine noise, cells and streaks in the four channels of one tiling picture. */
function noiseTexture() {
  const n = 256, data = new Uint8Array(n * n * 4), roll = dice(977)
  const grid = (size: number, rows = size) => { const v = Float32Array.from({ length: size * rows }, roll); return (x: number, y: number) => {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, w = y - j, a = u * u * (3 - 2 * u), b = w * w * (3 - 2 * w), at = (p: number, q: number) => v[((q % rows + rows) % rows) * size + (p % size + size) % size]
    return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b } }
  const soft = [4, 8, 16, 32, 64].map(n => grid(n)), fine = [32, 64, 128].map(n => grid(n)), streak = [grid(64, 4), grid(128, 8)]
  const cells = 16, dots = Array.from({ length: cells * cells }, () => [roll(), roll()])
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n, v = y / n; let s = 0, amp = .5
    for (const [i, f] of soft.entries()) { s += f(u * (4 << i), v * (4 << i)) * amp; amp *= .5 }
    const f = fine[0](u * 32, v * 32) * .5 + fine[1](u * 64, v * 64) * .3 + fine[2](u * 128, v * 128) * .2
    let near = 9; const cx = Math.floor(u * cells), cy = Math.floor(v * cells)
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const d = dots[((cy + j + cells) % cells) * cells + (cx + i + cells) % cells]; near = Math.min(near, Math.hypot(cx + i + d[0] - u * cells, cy + j + d[1] - v * cells)) }
    const k = (y * n + x) * 4
    data[k] = Math.max(0, Math.min(255, (s / .97 - .5) * 1.5 * 255 + 128)); data[k + 1] = f * 255; data[k + 2] = Math.min(1, near) * 255; data[k + 3] = (streak[0](u * 64, v * 4) * .6 + streak[1](u * 128, v * 8) * .4) * 255
  }
  const texture = new THREE.DataTexture(data, n, n)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.magFilter = THREE.LinearFilter; texture.minFilter = THREE.LinearMipmapLinearFilter; texture.generateMipmaps = true; texture.anisotropy = 4; texture.needsUpdate = true
  return texture
}

/** 1 for whatever would block the view into the open house. */
export const OVER_ROOM = /* glsl */`
  uniform vec4 uOpen, uRoof;
  float overRoom(vec3 p) {
    if (uRoof.w <= 0. || p.y < uRoof.z || p.y > uRoof.z + 7.) return 0.;
    vec2 q = p.xz - uOpen.xy; q = abs(vec2(q.x * uOpen.z - q.y * uOpen.w, q.x * uOpen.w + q.y * uOpen.z)); return q.x < uRoof.x && q.y < uRoof.y ? uRoof.w : 0.;
  }`
export const UNIFORMS = /* glsl */`
  #define SNOW vec3(.56, .63, .74)
  uniform float uTime, uNight, uSnow, uWet, uExposure, uHush, uGrown;
  uniform vec3 uSun, uSunCol, uSky, uBounce, uFocus, uWind;
  uniform vec4 uHaze, uCloud, uBox, uGust;
  uniform sampler2D uLamp, uAo, uNoise, uCharm;
  uniform vec4 uSpell, uGift; uniform vec3 uAura;
  /** How much of a blessing has reached a place, and how bright its front is there. */
  vec2 spell(vec2 p) {
    if (uSpell.w < .001) return vec2(0.);
    float far = uSpell.z - distance(p, uSpell.xy) - (texture2D(uNoise, p * .011).r - .5) * 14.;
    return vec2(smoothstep(0., 8., far), smoothstep(-1., 2.4, far) * smoothstep(15., 2.4, far)) * uSpell.w;
  }
  /** Snow where a blessing has been: three of the gods melt it, the fourth brings it. */
  float snowAt(float s) { return mix(uSnow, max(uSnow, .5) * uGift.w, s); }
  /** How brightly things shine there: houses, trees, roads. */
  vec4 charm(vec2 p) { vec2 uv = (p - uBox.xy) * uBox.zw; return texture2D(uCharm, uv) * step(0., uv.x) * step(uv.x, 1.) * step(0., uv.y) * step(uv.y, 1.); }
  ${OVER_ROOM}`
/** Tone and colour, used by the last pass or, on slow devices, by every material itself. */
export const TONE = /* glsl */`
  vec3 toScreen(vec3 c) {
    c = max(c * uExposure, 0.);
    c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14);
    c = clamp(c, 0., 1.);
    float l = dot(c, vec3(.3, .59, .11));
    c = clamp(mix(vec3(l), c, 1.1), 0., 1.);
    return mix(c * 12.92, 1.055 * pow(c, vec3(.41667)) - .055, step(.0031308, c));
  }`
export const LIGHT = /* glsl */`
  #include <common>
  #include <packing>
  #include <lights_pars_begin>
  #include <shadowmap_pars_fragment>
  ${UNIFORMS}
  varying vec3 vWorld; varying vec3 vN; varying float vDepth;
  vec4 nz(vec2 p) { return texture2D(uNoise, p); }
  float rnd(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  /** Petals and leaves of gold that have come down with a blessing: their colour, and how much they cover. */
  vec4 fallen(vec2 p, float s, float near) {
    float many = s * (uGift.x + uGift.z) * (.35 + 1.1 * nz(p * .05).r); if (many < .01) return vec4(0.);
    vec2 q = p * 4.6, i = floor(q), f = fract(q) - .5; float own = rnd(i + 11.), a = own * 40., c = cos(a), n = sin(a); f = mat2(c, n, -n, c) * (f + (vec2(rnd(i + 5.), rnd(i + 7.)) - .5) * .42);
    float one = smoothstep(.34, .25, length(f * vec2(1., 1.6))) * step(1. - many * .42, rnd(i + 2.));
    return vec4(mix(mix(vec3(.84, .34, .44), vec3(.98, .72, .76), own), mix(vec3(.9, .5, .05), vec3(1., .78, .2), own), uGift.z), mix(many * .2, one, near));
  }
  /** Grass under a blessing: fresh green among petals, emerald, a field of gold. */
  vec3 meadowGift(vec3 c) { float l = dot(c, vec3(.3, .6, .1)); return c * uGift.w + mix(c, vec3(.5, 1.42, .3) * l * 1.2, .7) * uGift.x + mix(c * vec3(.55, 1.12, .6), vec3(.2, 1.5, .42) * l, .5) * uGift.y + mix(c, vec3(2.3, 1.42, .24) * l * 1.12, .82) * uGift.z; }
  float cloudShade(vec2 p) { return 1. - uCloud.z * smoothstep(.45, .66, nz((p + uCloud.xy) * .0092).r); }
  float sunShade() {
    #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
      if (!receiveShadow) return 1.;
      DirectionalLightShadow s = directionalLightShadows[0];
      return getShadow(directionalShadowMap[0], s.shadowMapSize, s.shadowIntensity, s.shadowBias, s.shadowRadius, vDirectionalShadowCoord[0]);
    #else
      return 1.;
    #endif
  }
  ${TONE}
  /** Light falling on a surface: sun through clouds, sky from above, ground from below, lamps around. */
  vec3 lit(vec3 albedo, vec3 n, float wrap, float occlusion) {
    vec2 uv = (vWorld.xz - uBox.xy) * uBox.zw;
    float inside = step(0., uv.x) * step(uv.x, 1.) * step(0., uv.y) * step(uv.y, 1.);
    vec4 g = texture2D(uAo, uv);
    float above = vWorld.y - (g.g * ${HEIGHT.span.toFixed(1)} + ${HEIGHT.from.toFixed(1)});
    float k = clamp((dot(n, uSun) + wrap) / (1. + wrap), 0., 1.);
    float ao = occlusion * mix(1., mix(g.r, 1., clamp(above * .5, 0., 1.)), inside);
    vec3 sun = uSunCol * k * sunShade() * cloudShade(vWorld.xz + uSun.xz * vWorld.y);
    vec3 sky = mix(uBounce, uSky, n.y * .5 + .5) * ao;
    #ifdef NO_LAMPS
      vec3 lamp = vec3(0.);
    #else
      vec3 lamp = texture2D(uLamp, uv).rgb * inside * exp(-max(above - .3, 0.) * .34) * (.72 + .28 * n.y) * mix(.75, 1., occlusion) * (1. - uHush);
    #endif
    return albedo * (sun + sky + lamp * lamp * vec3(3.9, 3.4, 2.9) + lamp * .4);
  }
  // From far off even an isle that is still on its way keeps an outline.
  float blurFor(float depth) { return clamp((abs(depth - uFocus.x) - uFocus.y) * uFocus.z, 0., mix(1., .5, smoothstep(60., 100., uFocus.x))); }
  vec3 hazed(vec3 c) { return mix(c, uHaze.rgb, clamp((vDepth - uFocus.x + 8.) * min(.013, 1.1 / uFocus.x), 0., 1.) * uHaze.w); }
  // Whatever flies about the town steps aside when it is right before the camera and somebody looks at something near, and always when they look into a house.
  #ifdef SHY
    float inWay() { return smoothstep(mix(.68, .99, uRoof.w), mix(.58, .92, uRoof.w), vDepth / uFocus.x) * smoothstep(36., 32., uFocus.x); }
  #endif
  void finish(vec3 c) {
    #ifdef SHY
      if (inWay() > rnd(floor(gl_FragCoord.xy) + 5.)) discard;
    #endif
    c = hazed(c);
    #ifdef DIRECT
      gl_FragColor = vec4(toScreen(c), 1.);
    #else
      gl_FragColor = vec4(clamp(c, 0., 24.), blurFor(vDepth));
    #endif
  }
  /** The same for something that dissolves into the clouds behind it: 0 all there, 1 all cloud. */
  void dissolve(vec3 c, vec3 cloud, float gone) {
    c = mix(hazed(c), cloud, gone);
    #ifdef DIRECT
      gl_FragColor = vec4(toScreen(c), 1.);
    #else
      gl_FragColor = vec4(clamp(c, 0., 24.), mix(blurFor(vDepth), .4, gone));
    #endif
  }`
export const VERTEX = /* glsl */`
  #include <common>
  #include <shadowmap_pars_vertex>
  ${UNIFORMS}
  varying vec3 vWorld; varying vec3 vN; varying float vDepth;
  /** Bends plants: more towards the tip, more inside a gust. */
  vec3 swayed(vec3 world, float height) {
    float gust = uGust.w * smoothstep(1., .3, distance(world.xz, uGust.xy) / uGust.z);
    float power = uWind.z + gust * 2.2, wave = sin(uTime * (1.1 + power) + world.x * .35 + world.z * .27) * .6 + sin(uTime * 2.7 + world.x * 1.3) * .25 + power * .55;
    return world + vec3(uWind.x, -.12, uWind.y) * height * height * wave * power * .1;
  }
  void place(vec4 worldPosition, vec3 objectNormal) {
    vWorld = worldPosition.xyz; vN = objectNormal;
    vec4 mv = viewMatrix * worldPosition; vDepth = -mv.z;
    vec3 transformedNormal = mat3(viewMatrix) * objectNormal;
    #include <shadowmap_vertex>
    gl_Position = projectionMatrix * mv;
  }`

export type GlenMaterial = THREE.ShaderMaterial
/** A shader that knows the valley's light. `extra` uniforms keep their references, so callers can change them later. */
/** For things in the air, see `finish`. */
export const SHY = { SHY: 1 } as const
export function glenMaterial(look: Look, options: { vertex: string; fragment: string; extra?: Record<string, THREE.IUniform>; defines?: Record<string, string | number>; direct?: boolean; side?: THREE.Side; vertexColors?: boolean }): GlenMaterial {
  const uniforms = THREE.UniformsUtils.clone(THREE.UniformsLib.lights) as Record<string, THREE.IUniform>
  Object.assign(uniforms, look, options.extra)
  return new THREE.ShaderMaterial({ uniforms, lights: true, vertexColors: options.vertexColors ?? false, side: options.side ?? THREE.FrontSide,
    defines: { ...options.defines, ...(options.direct ? { DIRECT: 1 } : {}) }, vertexShader: VERTEX + options.vertex, fragmentShader: LIGHT + options.fragment })
}

export const HALL_LIGHT = /* glsl */`
  uniform vec4 uHalls[7];
  /** Lamplight inside the hill. Nothing from the sky gets further in than a step or two. */
  vec3 halls(vec3 albedo, vec3 n, vec3 at) {
    vec3 sum = vec3(0.);
    for (int i = 0; i < 7; i++) { vec3 to = uHalls[i].xyz - at; float d = length(to); sum += vec3(1.5, .93, .46) * uHalls[i].w * (.35 + .65 * max(dot(n, to / d), 0.)) / (1. + d * d * .16) * smoothstep(9.5, 3.5, d); }
    float mouth = smoothstep(3.2, -.2, ${BOX.z1.toFixed(1)} - at.z);
    return albedo * (sum * 1.5 + (uSky * .38 + uSunCol * .1 * max(uSun.z, 0.)) * mouth + vec3(.05, .075, .13) * (1. - .6 * uNight));
  }`

// ---- Painted surfaces ------------------------------------------------------------------------------------------------
/** What a sculpted part is made of; the model files write it into the roughness, see models/firefly-glen/README.md. */
export const STUFF = { plain: 0, thatch: 1, tile: 2, timber: 3, stone: 4, plaster: 5, cloth: 6, glass: 7, bark: 8 } as const
const PATTERNS = /* glsl */`
  /** Colour and small relief of thatch, tiles, boards and stones, faded out before it could flicker. */
  vec3 dressed(vec3 c, float stuff, vec3 p, vec3 n, inout vec3 bent) {
    if (stuff < .5) return c * (.95 + .1 * nz(p.xz * .21 + p.y * .13).r);
    // Seen along the axis the face looks at, so round walls get their courses too.
    bool wide = abs(n.x) > abs(n.z); vec3 side = wide ? vec3(0., 0., 1.) : vec3(1., 0., 0.);
    float u = wide ? p.z : p.x, v = p.y, px = length(fwidth(p)) + 1e-5, near = 1. - smoothstep(.035, .16, px);
    if (abs(n.y) > .92) { u = p.x; v = p.z; }
    if (stuff < 1.5) {
      float band = fract(v * 1.55 + nz(vec2(u * .35, 0.)).r * .5), straw = nz(vec2(u * .9, v * .06)).a, wisp = nz(vec2(u * 2.1, v * .16 + 3.)).a;
      c *= mix(1., .62 + .55 * straw + .3 * wisp, .55 + .45 * near); c *= .84 + .2 * band;
      bent = normalize(bent + side * (straw - .5) * .55 * near);
    } else if (stuff < 2.5) {
      float row = v * 3.3, r = floor(row), fv = fract(row), col = u * 2.7 + mod(r, 2.) * .5, k = floor(col), fu = fract(col) * 2. - 1.;
      float lip = .3 * (1. - sqrt(max(0., 1. - fu * fu))), own = rnd(vec2(k, r));
      float edge = smoothstep(lip + .16, lip, fv), gap = smoothstep(.84, 1., abs(fu));
      c *= mix(1., (.86 + .3 * own) * (1. - .5 * edge) * (1. - .22 * gap) * (.92 + .14 * fv), near);
      c = mix(c, c * vec3(1.1, .94, .86), step(.82, own) * .7 * near);
      bent = normalize(bent + (side * fu * .22 + vec3(0., .3 * (fv - .5), 0.)) * near);
    } else if (stuff < 3.5) {
      float row = v * 3.1 + nz(vec2(u * .1, v)).r * .08, r = floor(row), f = fract(row), own = rnd(vec2(r, 7.)), grain = nz(vec2(u * .1 + own, v * 1.9)).a, line = smoothstep(.1, .0, f) + smoothstep(.93, 1., f);
      c *= mix(1., (.84 + .26 * own) * (.8 + .4 * grain) * (1. - .42 * line), near);
      bent = normalize(bent + vec3(0., (smoothstep(.12, 0., f) - smoothstep(.9, 1., f)) * .5, 0.) * near);
    } else if (stuff < 4.5) {
      vec2 q = vec2(u, v) * vec2(2.3, 3.2), i = floor(q), f = fract(q); float a = 9., b = 9.; vec2 id = i, to = vec2(0.);
      for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 g = vec2(x, y), h = vec2(rnd(i + g), rnd(i + g + 19.)) * .74 + .13, r = g + h - f; float d = dot(r, r); if (d < a) { b = a; a = d; id = i + g; to = r; } else if (d < b) b = d; }
      float joint = smoothstep(.02, .16, sqrt(b) - sqrt(a)), own = rnd(id + 5.);
      c *= mix(.96, mix(.56, .84 + .34 * own, joint), near); c = mix(c, c * vec3(.86, 1.02, .8), step(.78, own) * near * .6);
      bent = normalize(bent - (side * to.x + vec3(0., to.y, 0.)) * .55 * near);
    } else if (stuff < 5.5) {
      float blot = nz(vec2(u, v) * .16).r, fine = nz(vec2(u, v) * .6).g;
      c *= .9 + .12 * blot + .08 * fine; c = mix(c, c * vec3(.82, .8, .7), smoothstep(.75, 0., v - .15) * .55 * (.5 + blot));
    } else if (stuff < 6.5) {
      c *= .92 + .14 * nz(vec2(u, v) * .7).g;
    } else if (stuff > 7.5) {
      float ridge = nz(vec2(u * .55, v * .07)).a; c *= .6 + .75 * ridge; bent = normalize(bent + side * (ridge - .5) * .9 * near);
    }
    return c;
  }`

/** Reads the matrix of one limb, and `own`: where the figure is (0 outside, 1 in a room, 2 in a hall), and how much of it is faded out. */
export const BONES = /* glsl */`
  attribute float bone; uniform highp sampler2D uBones; varying vec4 vOwn;
  mat4 limb() {
    int i = int(bone + .5); ivec2 p = ivec2((i % 128) * 4, i / 128);
    vec4 a = texelFetch(uBones, p, 0), b = texelFetch(uBones, p + ivec2(1, 0), 0), c = texelFetch(uBones, p + ivec2(2, 0), 0); vOwn = texelFetch(uBones, p + ivec2(3, 0), 0);
    return mat4(a.x, b.x, c.x, 0., a.y, b.y, c.y, 0., a.z, b.z, c.z, 0., a.w, b.w, c.w, 1.);
  }`
/** Sculpted things. Per corner: colour, and `kind` = what it is made of, how much it glows (2 is a moon or a star, which is pale by day), how sheltered it is. */
export function solidMaterial(look: Look, options: { direct?: boolean; snow?: boolean; sway?: boolean; ghost?: boolean; cut?: boolean; bones?: THREE.IUniform; halls?: THREE.IUniform; lamp?: THREE.IUniform; /** Gives way when somebody looks into the house below. */ yields?: boolean; /** Something large in the air that never blocks a close look at the town. */ shy?: boolean; extra?: Record<string, THREE.IUniform>; inside?: boolean; /** A trunk; it grows along with its leaves. */ grows?: boolean; side?: THREE.Side } = {}) {
  return glenMaterial(look, {
    direct: options.direct, vertexColors: true, side: options.side, extra: { uFlame: options.lamp ?? { value: 1 }, uGhost: { value: 0 }, uCut: { value: 99 }, uTint: { value: new THREE.Color(1, 1, 1) }, ...(options.bones ? { uBones: options.bones } : {}), ...(options.halls ? { uHalls: options.halls } : {}), ...options.extra },
    defines: { ...(options.snow === false ? {} : { SNOWY: 1 }), ...(options.sway ? { SWAY: 1 } : {}), ...(options.ghost ? { GHOST: 1 } : {}), ...(options.inside ? { INSIDE: 1 } : {}), ...(options.cut ? { CUT: 1 } : {}), ...(options.bones ? { WITH_BONES: 1 } : {}), ...(options.halls ? { HALLS: 1 } : {}), ...(options.yields ? { YIELDS: 1 } : {}), ...(options.shy ? SHY : {}), ...(options.grows ? { GROWS: 1 } : {}) },
    vertex: /* glsl */`
      #ifdef WITH_BONES
        ${BONES}
      #endif
      attribute vec3 kind; varying vec3 vKind, vCol, vAt, vAtN;
      void main() {
        vec3 p = position, n = normal; vCol = color; vKind = kind; vAt = p; vAtN = n;
        #ifdef USE_INSTANCING
          p = (instanceMatrix * vec4(p, 1.)).xyz; n = normalize(mat3(instanceMatrix) * n); vAt += instanceMatrix[3].xyz;
          #ifdef GROWS
            p = mix(instanceMatrix[3].xyz, p, 1. + uGrown);
          #endif
        #endif
        #ifdef USE_INSTANCING_COLOR
          vCol *= instanceColor;
        #endif
        vec4 w = modelMatrix * vec4(p, 1.);
        #ifdef WITH_BONES
          mat4 l = limb(); w = l * vec4(p, 1.); n = normalize(mat3(l) * n);
        #endif
        #ifdef SWAY
          w.xyz = swayed(w.xyz, max(0., position.y));
        #endif
        place(w, normalize(mat3(modelMatrix) * n));
      }`,
    fragment: /* glsl */`
      varying vec3 vKind, vCol, vAt, vAtN; uniform float uFlame, uGhost, uCut; uniform vec3 uTint;
      #ifdef WITH_BONES
        varying vec4 vOwn;
      #endif
      #ifdef HALLS
        ${HALL_LIGHT}
      #endif
      ${PATTERNS}
      void main() {
        #ifdef GHOST
          if (uGhost > 0. && rnd(floor(gl_FragCoord.xy)) < uGhost) discard;
        #endif
        #ifdef YIELDS
          if (overRoom(vWorld) > rnd(floor(gl_FragCoord.xy)) * .5) discard;
        #endif
        #ifdef CUT
          if (vWorld.y > uCut + (nz(vWorld.xz * .3).g - .5) * .5) discard;
        #endif
        #ifdef WITH_BONES
          if (vOwn.y > 0. && rnd(floor(gl_FragCoord.xy)) < vOwn.y) discard;
        #endif
        vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
        vec3 keep = n, c = dressed(vCol * uTint, floor(vKind.x + .5), vAt, normalize(vAtN), n);
        float ao = vKind.z;
        vec2 gift = spell(vWorld.xz);
        #ifdef SNOWY
          float lies = snowAt(gift.x), s = smoothstep(.02, .3, lies * 1.2 * smoothstep(.25, .75, keep.y) - nz(vWorld.xz * .13).r * .42 * (1.3 - lies)) * step(.3, ao);
          if (gift.x > .01 && vKind.y < .4) { vec4 f = fallen(vWorld.xz + vWorld.y, gift.x, 1. - smoothstep(.05, .2, length(fwidth(vWorld.xz)))); c = mix(c, f.rgb, f.a * smoothstep(.3, .7, keep.y) * .85); }
          // Nothing that shines keeps snow, and winter greens keep only a little.
          s *= vKind.y > .5 ? 0. : 1. - 2.4 * vKind.y; c = mix(c, SNOW, s); n = normalize(mix(n, keep, s));
        #endif
        c *= 1. - .28 * uWet * smoothstep(-.2, .7, keep.y);
        vec3 light = lit(c, n, .22, ao);
        #ifdef HALLS
          #ifdef WITH_BONES
            if (vOwn.x > 1.5) light = halls(c, n, vWorld) * (.4 + .6 * ao);
          #else
            light = halls(c, n, vWorld) * (.4 + .6 * ao);
          #endif
        #endif
        #ifdef WITH_BONES
          if (vOwn.x > .5 && vOwn.x < 1.5) light = light * .6 + c * vec3(1.25, .74, .38) * (.35 + .65 * ao);
        #endif
        #ifdef INSIDE
          light += c * vec3(1.25, .72, .34) * uFlame * 1.25 * (.35 + .65 * ao);
        #endif
        // A soft rim from the sky keeps small shapes readable.
        vec3 eye = normalize(cameraPosition - vWorld); float rim = pow(1. - clamp(dot(eye, keep), 0., 1.), 3.);
        light += uSky * rim * .22 * ao * (.4 + .6 * keep.y);
        if (vKind.x > 6.5 && vKind.x < 7.5) light += (uSky * .5 + uSunCol * .5 * pow(max(dot(reflect(-eye, n), uSun), 0.), 60.)) * (.3 + .7 * rim);
        #ifdef SNOWY
          // Roofs of houses that have been done up gleam tile by tile, in waves from the ridge down to the eaves.
          float gleam = charm(vWorld.xz).r * smoothstep(1.2, 2., vWorld.y - texture2D(uAo, (vWorld.xz - uBox.xy) * uBox.zw).g * 14. + 2.);
          if (gleam > .02 && vKind.x > .5 && vKind.x < 2.5) {
            bool wide = abs(vAtN.x) > abs(vAtN.z); vec2 tile = vec2((wide ? vAt.z : vAt.x) * 2.7, vAt.y * 3.3); tile.x += mod(floor(tile.y), 2.) * .5; vec2 id = floor(tile), in2 = fract(tile) - vec2(.5, .1); float own = rnd(id + 13.);
            float run = pow(.5 + .5 * sin(id.y * .55 + uTime * 1.15 + own * 2.2 + (vWorld.x - vWorld.z) * .11), 10.), dot2 = exp(-in2.x * in2.x * 12. - in2.y * in2.y * 26.), glitter = step(.965, fract(own * 91. + floor(uTime * .8 + own * 7.) * .37));
            vec3 hue = mix(vec3(1.5, .92, .34), vCol * 2.6 + vec3(.5, .4, .3), .45); light += hue * gleam * (dot2 * run * (.08 + .6 * uNight) + exp(-dot(in2, in2) * 70.) * glitter * (1.2 + 2.2 * uNight));
          }
        #endif
        // The front of a blessing runs over everything as a seam of light.
        light += (uAura * (.24 + .7 * rim) + c * uAura) * gift.y * .7 * ao;
        vec3 shine = vCol * (.34 + 3.1 * uFlame); light = vKind.y > 1.5 ? max(light, max(shine, (vCol * .63 + .27) * (1. - uNight))) : mix(light, shine, step(.5, vKind.y) * vKind.y);
        finish(light);
      }`,
  })
}
