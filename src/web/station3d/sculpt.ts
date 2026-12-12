import * as THREE from 'three'
import sculpts from './sculpts.generated.json'
import type { ModelParts } from './models'
import type { Kit } from './workshop'

type XYZ = [number, number, number]
type Piece = { color: number, glow: number, xyz: number[], faces: number[] }
const groups: Record<string, Record<string, Piece[]>> = sculpts

// Feed the existing shell/light batches, including their shared disposal path.
export function addStationSculpt(parts: ModelParts | Kit, model: keyof typeof sculpts, joint = 'root',
  position: XYZ = [0, 0, 0], rotation: XYZ = [0, 0, 0], scale = 1, tint?: string) {
  const pieces = groups[model][joint]
  if (!pieces) throw new Error(`Unknown Sculta group ${model}/${joint}`)
  for (const { color, glow, xyz, faces } of pieces) {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3))
    geometry.setIndex(faces)
    const flat = geometry.toNonIndexed()
    geometry.dispose()
    flat.scale(scale, scale, scale)
    flat.computeVertexNormals()
    const paint = tint ?? '#' + color.toString(16).padStart(6, '0')
    if ('geometry' in parts) parts.geometry(flat, position, paint, rotation, glow > 0 ? 'glow' : 'metal')
    else parts.add(flat, paint, position, rotation, glow > 0 ? 'light' : 'shell')
  }
}
