// Instanced drawing for crowds: one draw call per geometry, growing when a wave gets crowded.
import * as THREE from 'three'

const _swap = new THREE.Matrix4(), _tone = new THREE.Color()
/** How an instance holds itself: the phase and strength of its walk, a turn of the shoulders and a lean of the upper body. */
export type Pose = readonly [phase: number, amount: number, turn: number, lean: number]
const REST: Pose = [0, 0, 0, 0]

export class Batch {
  mesh: THREE.InstancedMesh
  count = 0
  private pose: THREE.InstancedBufferAttribute | null = null
  /** With posed set, every instance also carries a Pose for the gait shader. */
  constructor(private geometry: THREE.BufferGeometry, private material: THREE.Material, private scene: THREE.Object3D, capacity = 24, private posed = false) {
    this.mesh = this.make(capacity)
  }
  private make(capacity: number) {
    let geometry = this.geometry
    if (this.posed) {
      // Same vertex buffers, with this batch's own poses beside them.
      geometry = new THREE.BufferGeometry()
      for (const [name, attr] of Object.entries(this.geometry.attributes)) geometry.setAttribute(name, attr)
      const pose = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4)
      pose.setUsage(THREE.DynamicDrawUsage)
      if (this.pose) (pose.array as Float32Array).set(this.pose.array as Float32Array)
      this.pose = pose
      geometry.setAttribute('aPose', pose)
    }
    const mesh = new THREE.InstancedMesh(geometry, this.material, capacity)
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    mesh.setColorAt(0, _tone.setRGB(1, 1, 1))
    mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage)
    mesh.frustumCulled = false
    mesh.count = 0
    this.scene.add(mesh)
    return mesh
  }
  begin() { this.count = 0 }
  push(matrix: THREE.Matrix4, color: THREE.Color, pose: Pose = REST) {
    if (this.count >= this.mesh.instanceMatrix.count) {
      const old = this.mesh
      this.mesh = this.make(old.instanceMatrix.count * 2)
      this.mesh.renderOrder = old.renderOrder
      for (let i = 0; i < this.count; i++) {
        old.getMatrixAt(i, _swap); this.mesh.setMatrixAt(i, _swap)
        old.getColorAt(i, _tone); this.mesh.setColorAt(i, _tone)
      }
      this.scene.remove(old)
      old.dispose()
    }
    this.mesh.setMatrixAt(this.count, matrix)
    this.mesh.setColorAt(this.count, color)
    if (this.pose) this.pose.setXYZW(this.count, pose[0], pose[1], pose[2], pose[3])
    this.count++
  }
  end() {
    this.mesh.count = this.count
    this.mesh.instanceMatrix.needsUpdate = true
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true
    if (this.pose) this.pose.needsUpdate = true
  }
  /** The shape goes along: battles fought again share one canvas, and whatever stays behind would pile up there. */
  dispose() { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.dispose() }
}

/** All instanced geometry pieces of one model joint (solid and glowing faces). */
export class JointBatch {
  private batches: Batch[] = []
  constructor(geos: (THREE.BufferGeometry | null)[], materials: THREE.Material[], scene: THREE.Object3D, capacity?: number, posed = false) {
    geos.forEach((g, i) => { if (g) this.batches.push(new Batch(g, materials[i], scene, capacity, posed)) })
  }
  begin() { for (const b of this.batches) b.begin() }
  push(m: THREE.Matrix4, c: THREE.Color, pose?: Pose) { for (const b of this.batches) b.push(m, c, pose) }
  end() { for (const b of this.batches) b.end() }
  dispose() { for (const b of this.batches) b.dispose() }
}
