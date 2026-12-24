// Adapted from SunneV / Eteru-ThreeJS-VFX #577, Regrowth, src/reactions/bloom.js.
// Apache-2.0. See public/licenses/eteru-vfx.txt. The solo garden runs on the GPU
// here, with a summer hold, floating leaves, folded lotus petals and stamens.
import * as THREE from 'three'
import type { Look } from './look'
import { loose, sharp } from './loose'
import { flowerVertex, flowerFragment } from './lotusGrowthShaders'

const TAU = Math.PI * 2
const { sin, cos } = Math

/** One indexed plant instanced at staggered sites. No per-frame geometry or
 * instance uploads. The centre is the pond's surface, even as the island moves. */
function garden(rich: number, calm: boolean) {
  const low = rich < .5, fine = rich > .8
  const xyz: number[] = [], part: number[] = [], index: number[] = []
  function point(x: number, y: number, z: number, kind: number, turn = 0, ring = 0, offset = 0) {
    xyz.push(x, y, z)
    part.push(kind, turn, ring, offset)
  }
  function grid(cols: number, rows: number, emit: (u: number, v: number) => void) {
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
      const k = xyz.length / 3
      emit(i / cols, j / rows)
      if (j && i) index.push(k - cols - 2, k - 1, k, k - cols - 2, k, k - cols - 1)
    }
  }
  // Stem joints and the little green cup holding the flower.
  grid(low ? 6 : 10, low ? 4 : 8, (u, v) => point(cos(u * TAU), v, sin(u * TAU), 0))
  // Raised pads. A seam, scalloped lip and radiating veins make the two
  // faces readable even at water level.
  for (let i = 0; i < (low ? 1 : 2); i++) {
    grid(5, 3, (u, v) => point(cos(u * TAU), v, sin(u * TAU), -1, i * 2.4, i))
    grid(low ? 20 : 48, low ? 3 : 6, (u, v) => {
      const a = u * (TAU - .16) + .08, r = v * (1 + .042 * sin(a * 7) + .025 * sin(a * 13))
      point(cos(a) * r, v, sin(a) * r, 1, i * 2.4, i, a)
    })
  }
  // Preserve the 11 + 7 spiral from Regrowth. The inner petals stand steeper
  // and open last. A smaller grid retains the same silhouette in low detail.
  for (const [n, ring] of [[low ? 8 : 11, 0], [low ? 5 : 7, 1]]) {
    for (let i = 0; i < n; i++) {
      const turn = (i + ring * .39) * TAU / n + .043 * sin(i * 5)
      grid(low ? 4 : fine ? 10 : 6, low ? 6 : fine ? 14 : 9,
        (u, v) => point(u * 2 - 1, v, 0, 2, turn, ring, i / n))
    }
  }
  // Flat-topped receptacle, a ring of fine filaments and the pollen borne on
  // their tips. Use the same local coordinates as the moving stem tip.
  const cup = [[.041, -.08], [.062, .03], [.115, .137], [.108, .151], [0, .16]]
  grid(low ? 10 : 18, cup.length - 1, (u, v) => {
    const [r, y] = cup[Math.round(v * (cup.length - 1))]
    point(cos(u * TAU) * r, y, sin(u * TAU) * r, 3)
  })
  const threads = low ? 12 : fine ? 34 : 22
  for (let i = 0; i < threads; i++) {
    const a = i * 2.399963, d = .125 + .055 * (i % 3) / 2, h = .143 + .04 * cos(i * 4)
    const filament = [[.006, 0], [.007, h], [.016, h + .013], [.012, h + .03], [0, h + .037]]
    grid(low ? 3 : 5, filament.length - 1, (u, v) => {
      const [r, y] = filament[Math.round(v * (filament.length - 1))]
      const reach = .055 + (d - .055) * (y / h)
      point(cos(a) * reach + r * cos(u * TAU), y, sin(a) * reach + r * sin(u * TAU), 4, a, v)
    })
  }
  // The seed and the pollen use Regrowth's octahedra. Deleting the airborne
  // grains in reduced motion has no effect on the plant or the town's dice.
  const crystal = new THREE.OctahedronGeometry(1), p = crystal.attributes.position
  for (let i = -1; i < (calm ? 0 : low ? 4 : 16); i++) {
    for (let j = 0; j < p.count; j++) {
      index.push(xyz.length / 3)
      point(p.getX(j), p.getY(j), p.getZ(j), i < 0 ? 5 : 6, i * 2.399963, (i * .41421) % 1, (i * .7391) % 1)
    }
  }
  crystal.dispose()
  const g = new THREE.InstancedBufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3))
  g.setAttribute('part', new THREE.Float32BufferAttribute(part, 4))
  g.setIndex(index)
  // x, z, scale, arrival. The first seed is near the middle of the pond.
  g.setAttribute('bed', new THREE.InstancedBufferAttribute(new Float32Array([
    .03, -.12, 1, .16, -1.1, .55, .64, .53, 1.11, -.57, .53, .90,
  ]), 4))
  g.instanceCount = rich < .25 ? 2 : 3
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .9, 0), 2.55)
  return g
}

export class LotusGrowth {
  readonly group = new THREE.Group()
  private readonly clock = { value: 0 }
  private readonly share = { value: 0 }
  private readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>
  private playing = false
  private summer = false

  constructor(look: Look, direct: boolean, rich: number, calm: boolean) {
    const material = sharp(loose(look, {
      direct, vertex: flowerVertex, fragment: flowerFragment,
      extra: { uAge: this.clock, uShare: this.share, uMotion: { value: calm ? 0 : 1 } },
    }), direct)
    // A petal must occlude those behind it, including in an overhead view.
    material.depthWrite = true
    material.forceSinglePass = true
    this.mesh = new THREE.Mesh(garden(rich, calm), material)
    this.mesh.name = 'Regrowth · summer lotuses'
    this.mesh.renderOrder = 2
    this.group.add(this.mesh)
    this.group.visible = false
  }

  play() {
    this.clock.value = 0
    this.playing = true
    this.group.visible = true
  }

  update(dt: number, summer: number) {
    const inSeason = summer > 0
    if (inSeason && !this.summer) this.clock.value = 0
    this.summer = inSeason
    if (inSeason) this.playing = false
    if (inSeason || this.playing) this.clock.value += Math.max(0, dt)
    if (this.clock.value >= 5.46) this.playing = false
    this.share.value = inSeason ? Math.min(1, summer) : this.playing ? 1 - THREE.MathUtils.smoothstep(this.clock.value, 4.55, 5.46) : 0
    this.group.visible = this.share.value > .001
  }

  dispose() {
    this.group.removeFromParent()
    this.group.clear()
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
  }
}
