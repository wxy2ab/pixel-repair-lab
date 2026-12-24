// Adapted from SunneV / Eteru-ThreeJS-VFX, Burnt Paper (#118), Dungeon Draft (#146)
// and Petal Step (#855). Apache-2.0, see public/licenses/eteru-vfx.txt for provenance and changes.
import * as THREE from 'three'
import { seasonOf, type Glen, type GlenEvent } from '../glen'
import { dice } from '../maths'
import type { Air } from './air'
import type { Look } from './look'
import { loose } from './loose'
import { draft, dust, fire, petals, type BreezeShader } from './breezeShaders'

type Layer = THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>

// A fixed number of simultaneous casts per recipe. Only the origins, paths and ages
// are sent to the GPU. A new cast can displace the oldest, never allocate another mesh.
class Bursts {
  private readonly origins: THREE.Vector4[]
  private readonly routes: THREE.Vector4[]
  private readonly layers: { mesh: Layer; count: number }[] = []
  private active = 0
  constructor(capacity: number, private readonly duration: number) {
    this.origins = Array.from({ length: capacity }, () => new THREE.Vector4())
    this.routes = Array.from({ length: capacity }, () => new THREE.Vector4())
  }
  // All bands share a strip. A strip with one segment is a camera-facing sprite.
  layer(group: THREE.Group, look: Look, direct: boolean, calm: boolean, shader: BreezeShader, bands: number[], segments = 1) {
    const positions = [], indices = []
    for (let i = 0; i <= segments; i++) {
      const x = 2 * i / segments - 1, k = 2 * i
      positions.push(x, -1, 0, x, 1, 0)
      if (i < segments) indices.push(k, k + 2, k + 1, k + 1, k + 2, k + 3)
    }
    const count = bands.reduce((sum, n) => sum + n, 0), slots = this.origins.length
    const first = new Float32Array(count * slots * 4), second = new Float32Array(first.length)
    // Stable seeds per cast when an older one expires and the survivors move up a slot.
    let k = 0
    for (let slot = 0; slot < slots; slot++) {
      const roll = dice(shader.seed)
      for (let band = 0; band < bands.length; band++) for (let i = 0; i < bands[band]; i++) {
        first.set([roll(), roll(), roll(), roll()], k * 4)
        second.set([roll(), roll(), slot, band], k++ * 4)
      }
    }
    const geo = new THREE.InstancedBufferGeometry()
    geo.setIndex(indices)
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geo.setAttribute('seeds', new THREE.InstancedBufferAttribute(first, 4))
    geo.setAttribute('offsets', new THREE.InstancedBufferAttribute(second, 4))
    geo.instanceCount = 0
    const mat = loose(look, {
      direct, defines: { SLOTS: slots, COUNT: count, MOTION: calm ? '0.32' : '1.0' },
      extra: { origins: { value: this.origins }, routes: { value: this.routes } },
      vertex: shader.vertex, fragment: shader.fragment,
    })
    mat.forceSinglePass = true
    const mesh = new THREE.Mesh(geo, mat)
    mesh.name = shader.name
    // The lamp halo and flower burst are in Air's pass at 60. Keep the wick and
    // petals in front of that light so their shape survives even in daylight.
    mesh.renderOrder = shader === fire || shader === petals ? 64 : 59
    mesh.frustumCulled = mesh.visible = false
    group.add(mesh)
    this.layers.push({ mesh, count })
  }
  add(x: number, y: number, z: number, dx: number, dz: number, length: number, variant: number) {
    if (this.active === this.origins.length) this.removeFirst()
    this.origins[this.active].set(x, y, z, 0)
    this.routes[this.active++].set(dx, dz, length, variant)
  }
  private removeFirst() {
    this.active--
    for (let i = 0; i < this.active; i++) {
      this.origins[i].copy(this.origins[i + 1])
      this.routes[i].copy(this.routes[i + 1])
    }
  }
  update(dt: number) {
    for (let i = 0; i < this.active; i++) this.origins[i].w += dt
    while (this.active && this.origins[0].w >= this.duration) this.removeFirst()
    for (const { mesh, count } of this.layers) {
      mesh.visible = this.active > 0
      mesh.geometry.instanceCount = this.active * count
    }
    return this.active
  }
  dispose() {
    this.active = 0
    for (const { mesh } of this.layers) {
      mesh.geometry.dispose()
      mesh.material.dispose()
    }
    this.layers.length = 0
  }
}

export class ValleyBreezes {
  readonly group = new THREE.Group()
  private readonly flames = new Bursts(4, 4.6)
  private readonly flowers = new Bursts(2, 3.2)
  private readonly wind = new Bursts(2, 2.7)

  constructor(private readonly look: Look, direct: boolean, rich: number, private readonly calm: boolean, private readonly air: Pick<Air, 'spark'>) {
    this.group.visible = false
    const density = (.15 + .85 * rich) * (calm ? .36 : 1)
    const n = (count: number) => Math.max(1, Math.round(count * density))
    const draw = (field: Bursts, shader: BreezeShader, bands: number[], segments?: number) =>
      field.layer(this.group, look, direct, calm, shader, bands, segments)
    draw(this.flames, fire, [Math.max(3, n(9)), n(19), n(54)])
    draw(this.flowers, petals, [n(78), n(24)])
    draw(this.wind, draft, [calm ? 1 : rich < .5 ? 2 : 4], rich < .5 ? 26 : 54)
    draw(this.wind, dust, [n(148)])
  }

  /** The festival lantern lifts off. Its flame follows the same ascent as Air.lantern. */
  lantern(x: number, y: number, z: number) {
    this.flames.add(x, y, z, 0, 0, 0, 1)
    if (!this.calm) this.air.spark(x, y, z, .38)
  }

  tell(e: GlenEvent, g: Glen, up: (x: number, z: number) => number) {
    if (e.type === 'cast' && !e.cast.hall && e.cast.kind === 'lamp') {
      const { x, z } = e.cast
      this.flames.add(x, up(x, z) + 2.35, z, 0, 0, 0, 0)
    } else if (e.type === 'bloom') {
      this.flowers.add(e.x, up(e.x, e.z), e.z, 0, 0, 0, 0)
    } else if (e.type === 'petals' || (e.type === 'cast' && !e.cast.hall && e.cast.kind === 'breeze')) {
      // Match Air's start and end even when a tap has no drag direction.
      const { x, z, x2, z2 } = e.type === 'petals' ? e : e.cast
      const far = Math.hypot(x2 - x, z2 - z), wind = this.look.uWind.value
      const dx = far > .5 ? (x2 - x) / far : wind.x, dz = far > .5 ? (z2 - z) / far : wind.y
      const x0 = far > .5 ? x : x - dx * 3.5, z0 = far > .5 ? z : z - dz * 3.5
      const field = e.type === 'petals' ? this.flowers : this.wind
      field.add(x0, up(x0, z0), z0, dx, dz, Math.max(7, far), e.type === 'petals' && seasonOf(g) === 2 ? 1 : 0)
    }
  }

  update(dt: number, hidden: boolean) {
    const active = this.flames.update(dt) + this.flowers.update(dt) + this.wind.update(dt)
    this.group.visible = !hidden && active > 0
  }

  dispose() {
    this.flames.dispose()
    this.flowers.dispose()
    this.wind.dispose()
    this.group.clear()
    this.group.removeFromParent()
  }
}
