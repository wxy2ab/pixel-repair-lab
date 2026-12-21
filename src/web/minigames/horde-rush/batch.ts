// Copies of one shape in one draw call. A batch is refilled whenever its contents change, and grows when it runs out of room.
import * as THREE from 'three'

export class Batch {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.Material>
  /** One flat array per instanced attribute, in the order they were declared. */
  data: Float32Array[] = []
  n = 0
  private attrs: THREE.InstancedBufferAttribute[] = []
  private geo = new THREE.InstancedBufferGeometry()
  constructor(base: THREE.BufferGeometry, mat: THREE.Material, private specs: readonly (readonly [string, number])[], private cap = 64) {
    for (const [name, a] of Object.entries(base.attributes)) this.geo.setAttribute(name, a)
    this.geo.setIndex(base.index)
    this.room(cap)
    this.mesh = new THREE.Mesh(this.geo, mat)
    this.mesh.frustumCulled = false
    this.mesh.visible = false
  }
  private room(cap: number) {
    this.geo.dispose()
    this.cap = cap
    this.data = this.specs.map(([name, size], k) => {
      const next = new Float32Array(cap * size)
      if (this.data[k]) next.set(this.data[k])
      const attr = this.attrs[k] = new THREE.InstancedBufferAttribute(next, size)
      attr.setUsage(THREE.DynamicDrawUsage)
      this.geo.setAttribute(name, attr)
      return next
    })
  }
  begin() { this.n = 0 }
  /** The place of one more copy. Read `data` again afterwards: the arrays move when the batch grows. */
  next() {
    if (this.n === this.cap) this.room(this.cap * 2)
    return this.n++
  }
  end() {
    this.geo.instanceCount = this.n
    this.mesh.visible = this.n > 0
    if (!this.n) return
    for (let k = 0; k < this.attrs.length; k++) {
      const a = this.attrs[k]
      a.clearUpdateRanges()
      a.addUpdateRange(0, this.n * a.itemSize)
      a.needsUpdate = true
    }
  }
  dispose() { this.geo.dispose() }
}

/** A flat square from -1 to 1 for sprites, ground marks and ribbons. */
export function square() {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3))
  g.setIndex([0, 1, 2, 0, 2, 3])
  return g
}
