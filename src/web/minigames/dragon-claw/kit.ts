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

const HIDDEN = new Set(['eyes', 'seal'])
export class Kit {
  private cache = new Map<string, THREE.BufferGeometry>()
  constructor(private readonly shapes: Shapes) {}
  has(model: string) { return !!this.shapes[model] }

  /** One mesh out of several parts, with position, normal, colour and a glow flag per corner. */
  build(parts: readonly Part[], key?: string): THREE.BufferGeometry {
    const hit = key ? this.cache.get(key) : undefined
    if (hit) return hit
    const xyz: number[] = [], rgb: number[] = [], glow: number[] = []
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), v = new THREE.Vector3(), c = new THREE.Color()
    for (const part of parts) {
      const model = this.shapes[part.m]
      if (!model) throw Error('Missing model ' + part.m)
      const size = part.s ?? 1
      e.set(THREE.MathUtils.degToRad(part.tilt?.[0] ?? 0), THREE.MathUtils.degToRad(part.r ?? 0), THREE.MathUtils.degToRad(part.tilt?.[1] ?? 0), 'YXZ')
      p.set(...(part.at ?? [0, 0, 0]))
      if (typeof size === 'number') s.setScalar(size); else s.set(size[0], size[1], size[2])
      m.compose(p, q.setFromEuler(e), s)
      const flip = m.determinant() < 0
      for (const [joint, pieces] of Object.entries(model)) {
        if (part.j ? !part.j.includes(joint) : HIDDEN.has(joint)) continue
        for (const piece of pieces) {
          const lit = piece.glow ?? 0
          dyed(c.setHex(piece.color), part.dye ?? 'none', joint, lit > .05)
          for (let f = 0; f < piece.faces.length; f += 3) for (const k of flip ? [0, 2, 1] : [0, 1, 2]) {
            const i = piece.faces[f + k] * 3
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

/** Flat shaded, coloured per corner; glowing faces ignore the light. */
export function paintMaterial(options: { heat?: { value: number } } = {}): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true })
  material.onBeforeCompile = shader => {
    shader.uniforms.uHeat = options.heat ?? { value: 0 }
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float glow;\nvarying float vGlow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow;\nuniform float uHeat;')
      .replace('#include <opaque_fragment>', `outgoingLight = mix(outgoingLight, diffuseColor.rgb * 1.35, vGlow);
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
