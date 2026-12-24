// Turns a compiled Sculta scene into the indexed, flat-colour meshes the games load.
import { Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

const round = n => Math.round(n * 10000) / 10000

// GLB already contains Y-up geometry and linear colours. Fold node transforms
// into the vertex array and weld flat-shaded seams before shipping.
export async function pack(bytes) {
  const { scene } = await new GLTFLoader().parseAsync(bytes.slice().buffer, '')
  scene.updateMatrixWorld()
  const groups = Object.create(null)
  let triangles = 0
  scene.traverse(mesh => {
    if (!mesh.isMesh) return
    const { geometry, material, name, matrixWorld } = mesh
    const match = /^([a-zA-Z][a-zA-Z0-9_]*)__([a-zA-Z0-9_]+)$/.exec(name)
    if (!match) throw Error('Expected joint__part, found ' + name)
    const joint = match[1]
    if (joint === 'preview') return
    if (material.transparent || material.opacity !== 1) throw Error('Opaque surfaces only: ' + name)
    const pos = geometry.attributes.position, indices = geometry.index
    const xyz = [], faces = [], seen = new Map(), vertex = new Vector3()
    const flip = matrixWorld.determinant() < 0
    for (let i = 0; i < (indices?.count ?? pos.count); i++) {
      const j = flip ? i + [0, 1, -1][i % 3] : i
      vertex.fromBufferAttribute(pos, indices ? indices.getX(j) : j).applyMatrix4(matrixWorld)
      const point = vertex.toArray().map(round)
      if (!point.every(Number.isFinite)) throw Error('Invalid vertex in ' + name)
      const key = point.join(',')
      if (!seen.has(key)) { seen.set(key, xyz.length / 3); xyz.push(...point) }
      faces.push(seen.get(key))
      if (i % 3 === 2 && new Set(faces.slice(-3)).size < 3) throw Error('Feature below 0.0001 m in ' + name)
    }
    triangles += faces.length / 3
    const parts = groups[joint] ??= []
    parts.push({ color: material.color.getHex(), metal: material.metalness >= .4, rough: round(material.roughness),
      glow: round(Math.max(...material.emissive.toArray())), xyz, faces })
  })
  if (!triangles || triangles % 1) throw Error('Missing triangle mesh')
  return { groups, triangles }
}
