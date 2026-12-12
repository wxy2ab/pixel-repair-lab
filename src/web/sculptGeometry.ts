import * as THREE from 'three'
import shapes from './arcade-sculpts.generated.json'

type Piece = { color: number, xyz: number[], faces: number[] }
const groups: Record<string, Record<string, Piece[]>> = shapes

// Single draw geometry for a batched or instanced arcade prop. Colours are
// baked per face, so callers can still use instanceColor for team / hit tint.
export function sculptGeometry(model: keyof typeof shapes, joint = 'root') {
  const pieces = groups[model][joint]
  if (!pieces) throw new Error(`Unknown Sculta group ${model}/${joint}`)
  const xyz: number[] = [], rgb: number[] = []
  const tint = new THREE.Color()
  for (const part of pieces) {
    tint.setHex(part.color)
    for (const i of part.faces) {
      xyz.push(part.xyz[i * 3], part.xyz[i * 3 + 1], part.xyz[i * 3 + 2])
      rgb.push(tint.r, tint.g, tint.b)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3))
  geometry.computeVertexNormals()
  return geometry
}
