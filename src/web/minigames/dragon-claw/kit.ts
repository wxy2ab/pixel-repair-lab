// Turns the generated Sculta meshes into geometry for this game: several models can be put together into one mesh,
// and every piece can be dyed on the way, so one library serves both armies.
import * as THREE from 'three'

type Piece = { color: number; metal?: boolean; rough?: number; glow?: number; xyz: number[]; faces: number[] }
export type Shapes = Record<string, Record<string, Piece[]>>
export type Dye = 'none' | 'blue' | 'red' | 'bluecloth' | 'bluetroop' | 'redtroop' | 'sapphire' | 'ice' | 'black' | 'bone' | 'crimson' | 'ash' | 'sand' | 'snowy' | 'moss' | 'basalt' | 'ruin'

export interface Part {
  m: string
  /** Joints to use; everything except eyes and seals when left out. */
  j?: readonly string[]
  at?: readonly [x: number, y: number, z: number]
  s?: number | readonly [x: number, y: number, z: number]
  /** Turn about the vertical axis in degrees. */
  r?: number
  /** Turn about the sideways and the forward axis in degrees, before `r`. */
  tilt?: readonly [x: number, z: number]
  dye?: Dye
  /** Hue and saturation for whatever glows, and for the cloth of a banner. */
  hue?: readonly [h: number, s: number]
  /** How it moves while nothing happens; taken from IDLE by model name when left out. */
  idle?: Idle
  /** The point it moves about, when that is not its own place: parts of one figure share theirs. */
  pivot?: readonly [x: number, y: number, z: number]
  /** Level of the building it belongs to. From level 3 on stone and timber turn precious. */
  grade?: number
  /** Whether that finery is the red army's: dark stone instead of pale. */
  crimson?: boolean
}
/** Small movements played by the vertex shader, so a building full of them is still one mesh. */
export type Idle = 'none' | 'flag' | 'scan' | 'float' | 'breathe' | 'billow' | 'heave' | 'pound' | 'flicker' | 'spin' | 'swing' | 'patrol' | 'orbit' | 'hop'
const IDLES: readonly Idle[] = ['none', 'flag', 'scan', 'float', 'breathe', 'billow', 'heave', 'pound', 'flicker', 'spin', 'swing', 'patrol', 'orbit', 'hop']
const IDLE: Readonly<Record<string, Idle>> = { standard: 'flag', crystal: 'float', shard: 'float', tent: 'billow', ram: 'heave', campfire: 'flicker', gear: 'spin',
  wolf: 'breathe', golem: 'breathe', imp: 'breathe', boarrider: 'breathe', drummer: 'breathe', magmabrute: 'breathe' }
/** How strongly one corner of a model takes part, from its height and depth inside the model. */
function share(idle: Idle, model: string, y: number, z: number, lit: boolean) {
  // Only the cloth in front of the pole flies, more towards its lower edge.
  if (idle === 'flag') return z > .06 ? (2.1 - y) / 1.15 : 0
  // Flames grow from their foot; the bowl they burn in stays.
  if (idle === 'flicker') return lit ? model === 'terrace' ? (y - .93) / .5 : y / .8 : 0
  // The rock a crystal grows from stays where it is.
  if (model === 'crystal') return lit ? 1 : 0
  return idle === 'billow' ? y / 1.15 : 1
}

const HSL = { h: 0, s: 0, l: 0 }
const between = (h: number, from: number, to: number) => from <= to ? h >= from && h <= to : h >= from || h <= to
/** Repaints one colour. `trim` pieces are near white and always take the army colour. */
export function dyed(color: THREE.Color, dye: Dye, joint: string, glowing: boolean): THREE.Color {
  if (dye === 'none') return color
  const { h, s, l } = color.getHSL(HSL, THREE.SRGBColorSpace)
  const set = (nh: number, ns: number, nl: number) => color.setHSL(nh, Math.min(1, ns), Math.min(1, nl), THREE.SRGBColorSpace)
  switch (dye) {
    case 'blue':
      if (joint === 'trim' && s < .3) return set(.605, .74, l * .56)
      if (s > .28 && between(h, .9, .045)) return set(.605, Math.min(.8, s * 1.05), l * 1.08)
      if (s > .28 && between(h, .68, .9)) return set(.58, s, l)
      if (s > .28 && between(h, .5, .68)) return set(.605, Math.max(.6, s), l)
      return color
    case 'red':
      if (joint === 'trim' && s < .3) return set(.998, .72, l * .52)
      if (s > .22 && between(h, .5, .92)) return glowing ? set(.045, .95, Math.max(.55, l)) : set(.996, Math.min(.78, s * .95), l * .94)
      if (glowing && between(h, .3, .5)) return set(.04, .95, l)
      return color
    // Canvas and uniforms: everything that is cloth, leaf or feather becomes the army's.
    case 'bluecloth': return s > .12 && l > .42 && between(h, .04, .2) ? set(.6, .56, l * .82) : color
    case 'bluetroop':
      if (s > .25 && (between(h, .16, .9) || between(h, .92, .035))) return set(.6, .82, Math.min(.72, l * 1.08))
      return s < .22 && l > .5 ? set(.585, .42, l * .94) : color
    case 'redtroop':
      if (s > .25 && (between(h, .5, .92) || between(h, .92, .06))) return set(.998, .72, Math.min(.5, l * .92))
      return s < .22 && l > .5 ? set(.03, .26, l * .86) : color
    // Dragons
    case 'sapphire': return between(h, .28, .55) && s > .2 ? set(.6, .7, l * 1.12) : between(h, .02, .16) && s > .4 && !glowing ? set(.53, .75, l * 1.05) : color
    case 'ice': return glowing ? set(.52, 1, .8) : l > .82 ? color : set(.54, Math.min(.62, s * .7 + .15), Math.min(.92, l * .75 + .34))
    case 'black': return glowing ? set(.95, 1, .6) : l > .82 && s < .5 ? set(.09, .3, .72) : between(h, .7, .9) && l > .74 ? set(.9, .42, .36) : set(.72, .24, l * .42)
    case 'bone': return glowing ? set(.3, 1, .62) : set(.11, .22, .42 + l * .5)
    case 'crimson': return between(h, .28, .7) && s > .3 ? set(.99, .74, l * .96) : glowing ? set(.1, 1, .65) : color
    // Scenery
    case 'ash': return set(.05, .1 + s * .15, l * .5)
    case 'sand': return s < .15 ? set(.09, .34, l * .98 + .04) : color
    case 'snowy': return s < .15 ? set(.58, .12, Math.min(.95, l * .8 + .24)) : color
    case 'moss': return s < .15 ? set(.24, .12, l * .9) : color
    case 'basalt': return s < .2 ? set(.02, .1, l * .5) : color
    case 'ruin': return glowing ? set(.06, .8, .35) : set(h, s * .35, l * .42)
  }
}

/** Pale marble and gold for blue, dark stone and gold for red. */
function precious(color: THREE.Color, grade: number, red: boolean) {
  const { h, s, l } = color.getHSL(HSL, THREE.SRGBColorSpace), set = (nh: number, ns: number, nl: number) => color.setHSL(nh, ns, Math.min(.93, nl), THREE.SRGBColorSpace)
  if (s < .2 && l > .15) { if (red) set(.985, grade > 3 ? .4 : .24, l * (grade > 3 ? .56 : .74)); else set(.6, grade > 3 ? .34 : .2, l * (grade > 3 ? 1.22 : 1.14) + .05) }
  else if (grade > 3 && between(h, .03, .125) && s > .2 && l < .56) set(.112, .68, Math.min(.56, .27 + l * .56))
}

/** Gives light the colour of a direction, and the cloth of its banners too; poles and fittings keep theirs. */
function rehue(color: THREE.Color, [hue, vivid]: readonly [number, number], lit: boolean, cloth: boolean) {
  const { h, s, l } = color.getHSL(HSL, THREE.SRGBColorSpace)
  if (lit) color.setHSL(hue, vivid, Math.min(.78, Math.max(.52, l * .86)), THREE.SRGBColorSpace)
  else if (cloth && s > .35 && !between(h, .05, .15)) color.setHSL(hue, vivid * .85, Math.min(.62, l * 1.1), THREE.SRGBColorSpace)
}

const HIDDEN = new Set(['eyes', 'seal'])
// The pieces are displayed side by side in the Sculta preview. Restore their actual mounts before scale and tilt.
const REGALIA_MOUNTS: Record<string, [number, number]> = { pike: [-1.9, .5], glaive: [-1.15, .5], sigil: [1, 1.28], corona: [2.5, 1.28] }
export class Kit {
  private cache = new Map<string, THREE.BufferGeometry>()
  constructor(private readonly shapes: Shapes) {}
  has(model: string) { return !!this.shapes[model] }

  /** One mesh out of several parts, with position, normal, colour and a glow flag per corner. */
  build(parts: readonly Part[], key?: string): THREE.BufferGeometry {
    const hit = key ? this.cache.get(key) : undefined
    if (hit) return hit
    const xyz: number[] = [], rgb: number[] = [], glow: number[] = [], idles: number[] = [], corners: number[] = []
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), v = new THREE.Vector3(), c = new THREE.Color()
    for (const part of parts) {
      const model = this.shapes[part.m]
      if (!model) throw Error('Missing model ' + part.m)
      const size = part.s ?? 1, idle = part.idle ?? IDLE[part.m] ?? 'none', kind = IDLES.indexOf(idle)
      e.set(THREE.MathUtils.degToRad(part.tilt?.[0] ?? 0), THREE.MathUtils.degToRad(part.r ?? 0), THREE.MathUtils.degToRad(part.tilt?.[1] ?? 0), 'YXZ')
      p.set(...(part.at ?? [0, 0, 0]))
      if (typeof size === 'number') s.setScalar(size); else s.set(size[0], size[1], size[2])
      m.compose(p, q.setFromEuler(e), s)
      const flip = m.determinant() < 0, [ox, oy, oz] = part.pivot ?? part.at ?? [0, 0, 0]
      for (const [joint, pieces] of Object.entries(model)) {
        if (part.j ? !part.j.includes(joint) : HIDDEN.has(joint)) continue
        const mount = part.m === 'regalia' && REGALIA_MOUNTS[joint]
        m.setPosition(p)
        if (mount) m.setPosition(v.set(-mount[0], -mount[1], 0).applyMatrix4(m))
        for (const piece of pieces) {
          const lit = piece.glow ?? 0
          dyed(c.setHex(piece.color), part.dye ?? 'none', joint, lit > .05)
          if (part.hue) rehue(c, part.hue, lit > .05, part.m === 'standard')
          if ((part.grade ?? 0) > 2 && lit <= .05) precious(c, part.grade!, part.crimson ?? part.dye === 'red')
          // Neighbouring faces share their corners: without a graphics card every corner costs time.
          const first = glow.length
          for (let f = 0; f < piece.faces.length; f += 3) for (const k of flip ? [0, 2, 1] : [0, 1, 2]) corners.push(first + piece.faces[f + k])
          for (let i = 0; i < piece.xyz.length; i += 3) {
            // The whole number is the kind of movement, the fraction its strength.
            const strength = kind ? Math.max(0, Math.min(.99, share(idle, part.m, piece.xyz[i + 1], piece.xyz[i + 2], lit > .05))) : 0
            idles.push(strength ? kind + strength : 0, ox, oy, oz)
            v.set(piece.xyz[i], piece.xyz[i + 1], piece.xyz[i + 2]).applyMatrix4(m)
            xyz.push(v.x, v.y, v.z); rgb.push(c.r, c.g, c.b); glow.push(lit > .05 ? 1 : 0)
          }
        }
      }
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3))
    geometry.setAttribute('glow', new THREE.Float32BufferAttribute(glow, 1))
    if (idles.some(Boolean)) geometry.setAttribute('idle', new THREE.Float32BufferAttribute(idles, 4))
    geometry.setIndex(corners)
    geometry.computeVertexNormals()
    geometry.computeBoundingSphere()
    if (key) this.cache.set(key, geometry)
    return geometry
  }
  dispose() {
    for (const geometry of this.cache.values()) geometry.dispose()
    this.cache.clear()
  }
}

/** Flat shaded, coloured per corner; glowing faces ignore the light. With a running `time` the idle movements play. */
export function paintMaterial(options: { heat?: { value: number }; time?: { value: number } } = {}): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })
  material.onBeforeCompile = shader => {
    shader.uniforms.uHeat = options.heat ?? { value: 0 }
    shader.uniforms.uTime = options.time ?? { value: 0 }
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
        attribute float glow; attribute vec4 idle; varying float vGlow; uniform float uTime;
        vec2 spun(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x + s * p.y, c * p.y - s * p.x); }`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        float idleKind = uTime > 0. ? floor(idle.x) : 0., idleBy = fract(idle.x), idleAt = idle.y * 1.7 + idle.w * 2.3, idleSpin = 0.;
        if (idleKind == 2.) { float k = sin(uTime * .5 + idleAt); idleSpin = .55 * k * (1.5 - .5 * k * k); }
        else if (idleKind == 3.) idleSpin = uTime * .7 + idleAt;
        else if (idleKind == 4.) idleSpin = .16 * sin(uTime * .7 + idleAt);
        else if (idleKind == 11.) idleSpin = uTime * .26;
        else if (idleKind == 12.) idleSpin = uTime * .55;
        else if (idleKind == 13.) idleSpin = .5 * sin(uTime * 1.1 + idleAt);
        if (idleSpin != 0.) objectNormal.xz = spun(objectNormal.xz, idleSpin);`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vGlow = glow;
        if (idleKind > .5) {
          vec3 d = transformed - idle.yzw;
          if (idleSpin != 0.) d.xz = spun(d.xz, idleSpin);
          if (idleKind == 1.) { float k = idleBy * idleBy; d.z += k * (.13 + .13 * sin(uTime * 2.4 + idleAt) + .06 * sin(uTime * 5.3 + d.x * 4. + idleAt)); d.x += k * .07 * sin(uTime * 1.9 + idleAt); }
          else if (idleKind == 3.) d.y += .16 + .13 * sin(uTime * 1.5 + idleAt);
          else if (idleKind == 4.) { float k = sin(uTime * 2.1 + idleAt); d *= vec3(1. - .02 * k, 1. + .045 * k, 1. - .02 * k); }
          else if (idleKind == 5.) d.xz *= 1. + idleBy * (1. - idleBy) * .36 * sin(uTime * 1.6 + idleAt);
          else if (idleKind == 6.) d.xz += vec2(.94, .34) * .11 * sin(uTime * 1.1 + idleAt);
          else if (idleKind == 7.) { float k = fract(uTime * .62 + idleAt); d.y += .42 * (k < .7 ? k / .7 : 1. - pow((k - .7) / .3, 2.)); }
          else if (idleKind == 8.) { float k = idleBy * idleBy; d.y += k * (.2 * sin(uTime * 9. + idleAt) + .12 * sin(uTime * 17.3)); d.xz += k * .07 * vec2(sin(uTime * 7.1 + idleAt), cos(uTime * 8.3)); }
          else if (idleKind == 9.) { float a = uTime * 1.1; d.xy = mat2(cos(a), sin(a), -sin(a), cos(a)) * d.xy; }
          else if (idleKind == 10.) { float k = fract(uTime * .85 + idleAt), a = k < .62 ? -1.9 * smoothstep(0., .62, k) : -1.9 * (1. - pow((k - .62) / .38, .4)) + .25 * sin((k - .62) * 8.); d.yz = mat2(cos(a), sin(a), -sin(a), cos(a)) * d.yz; }
          else if (idleKind == 11.) d.y += .07 * abs(sin(uTime * 5. + idleAt));
          else if (idleKind == 12.) d.y += .16 * sin(uTime * 1.3 + idleAt);
          else if (idleKind == 13.) d.y += .34 * abs(sin(uTime * 2.7 + idleAt));
          vec3 about = idle.yzw;
          // Guards and birds walk and fly around the middle of the whole building.
          if (idleKind == 11. || idleKind == 12.) about.xz = spun(about.xz, idleSpin);
          transformed = about + d;
        }`)
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow;\nuniform float uHeat;\nuniform float uTime;')
      .replace('#include <opaque_fragment>', `outgoingLight = mix(outgoingLight, diffuseColor.rgb * (1.35 + .2 * sin(uTime * 2.3)), vGlow);
        outgoingLight += vec3(1., .72, .5) * uHeat;
        #include <opaque_fragment>`)
  }
  return material
}

/** Smooth, repeatable randomness for scenery. */
export function seeded(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
