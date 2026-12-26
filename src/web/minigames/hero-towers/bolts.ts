// Lightning and beams. A bolt of lightning is crooked the way real ones are: its middle is pushed aside, then the middles of both
// halves by half as much, and so on. It throws side branches and jumps to a new shape several times before it fades. A beam runs
// nearly straight and keeps its shape.
// Widths are given in metres and follow the camera, so a bolt never turns into a white bar when the map is seen from far away.
import * as THREE from 'three'
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'

export interface Corner { x: number; y: number; z: number }
/** Bolts at once, and straight pieces in each of them. */
const BOLTS = 20, PIECES = 128
/** Width of halo and core in metres, and the fewest and most pixels either may have. */
const HALO = { wide: .31, least: 4.6, most: 16 }, CORE = { wide: .062, least: 1.3, most: 3.4 }
/** From this much jitter on it is lightning. */
const CROOKED = .2
/** Seconds between two shapes of the same bolt. */
const FLICKER = .055

/** The halo fades towards its rim. With a hard one, two pieces that overlap at a bend would show as a bead there. */
const RIM = 'gl_FragColor = vec4( diffuseColor.rgb, alpha );'
const SOFT = /* glsl */`float past = max( 0.0, abs( vUv.y ) - 1.0 );
			gl_FragColor = vec4( diffuseColor.rgb, alpha * pow( max( 0.0, 1.0 - vUv.x * vUv.x - past * past ), 1.4 ) );`

class Bolt {
  readonly halo = this.line(true)
  readonly core = this.line(false)
  private readonly at = new Float32Array(PIECES * 6)
  private corners: Corner[] = []
  private jitter = 0
  private turns = 0
  private pieces = 0
  readonly middle = new THREE.Vector3()
  t = 0
  dur = 0
  wide = 1

  private line(soft: boolean) {
    const geometry = new LineSegmentsGeometry()
    geometry.setPositions(new Float32Array(PIECES * 6))
    geometry.instanceCount = 0
    const material = new LineMaterial({ color: 0xffffff, linewidth: 2, transparent: true, depthWrite: false })
    if (soft) material.fragmentShader = material.fragmentShader.replace(RIM, SOFT)
    const line = new LineSegments2(geometry, material)
    line.visible = false
    line.frustumCulled = false
    line.renderOrder = 8
    return line
  }
  start(corners: Corner[], color: THREE.Color, jitter: number, dur: number, wide: number) {
    this.corners = corners.map(p => ({ x: p.x, y: p.y, z: p.z }))
    this.jitter = jitter
    this.dur = dur
    this.wide = wide
    this.t = this.turns = 0
    const a = corners[0], b = corners[corners.length - 1]
    this.middle.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)
    ;(this.halo.material as LineMaterial).color.copy(color)
    // The core is nearly white in lightning; a beam keeps more of its colour.
    ;(this.core.material as LineMaterial).color.copy(color).lerp(WHITE, jitter >= CROOKED ? .82 : .5)
    this.shape()
    this.halo.visible = this.core.visible = true
  }
  stop() { this.dur = 0; this.halo.visible = this.core.visible = false }
  private add(ax: number, ay: number, az: number, bx: number, by: number, bz: number) {
    if (this.pieces >= PIECES) return
    this.at.set([ax, ay, az, bx, by, bz], this.pieces++ * 6)
  }
  /** One leg between two corners, halved `deep` times. */
  private leg(a: Corner, b: Corner, sway: number, deep: number) {
    if (!deep) { this.add(a.x, a.y, a.z, b.x, b.y, b.z); return }
    const m = { x: (a.x + b.x) / 2 + (Math.random() - .5) * sway, y: Math.max(.06, (a.y + b.y) / 2 + (Math.random() - .5) * sway * .8), z: (a.z + b.z) / 2 + (Math.random() - .5) * sway }
    this.leg(a, m, sway * .52, deep - 1)
    this.leg(m, b, sway * .52, deep - 1)
  }
  private shape() {
    this.pieces = 0
    const list = this.corners
    for (let i = 0; i < list.length - 1; i++) {
      const a = list[i], b = list[i + 1], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, long = Math.hypot(dx, dy, dz)
      if (this.jitter < CROOKED) {
        const steps = Math.max(2, Math.min(14, Math.ceil(long / .5)))
        let from = a
        for (let s = 1; s <= steps; s++) {
          const k = s / steps, j = s < steps ? this.jitter : 0
          const to = { x: a.x + dx * k + (Math.random() - .5) * j, y: a.y + dy * k + (Math.random() - .5) * j, z: a.z + dz * k + (Math.random() - .5) * j }
          this.add(from.x, from.y, from.z, to.x, to.y, to.z)
          from = to
        }
        continue
      }
      const first = this.pieces, sway = Math.min(2.6, long * this.jitter * .94)
      this.leg(a, b, sway, long > 5 ? 4 : long > 1.6 ? 3 : 2)
      // Branches leave from somewhere along the leg, run on in its direction and die out.
      const last = this.pieces, twigs = long > 5 ? 3 : long > 2.4 ? 2 : 1
      for (let q = 0; q < twigs; q++) {
        const at = (first + 1 + Math.floor(Math.random() * Math.max(1, last - first - 2))) * 6, reach = long * (.12 + Math.random() * .12)
        const root = { x: this.at[at], y: this.at[at + 1], z: this.at[at + 2] }, side = (Math.random() - .5) * 2.6
        const tip = { x: root.x + (dx / long - dz / long * side) * reach, y: Math.max(.08, root.y + dy / long * reach + (Math.random() - .7) * reach), z: root.z + (dz / long + dx / long * side) * reach }
        this.leg(root, tip, reach * .5, 1)
      }
    }
    for (const line of [this.halo, this.core]) {
      const g = line.geometry, data = (g.getAttribute('instanceStart') as THREE.InterleavedBufferAttribute).data
      ;(data.array as Float32Array).set(this.at)
      data.clearUpdateRanges()
      data.addUpdateRange(0, this.pieces * 6)
      data.needsUpdate = true
      g.instanceCount = this.pieces
    }
  }
  /** `scale`: pixels a metre takes up where the bolt is. */
  update(dt: number, scale: number) {
    this.t += dt
    const k = this.t / this.dur
    if (k >= 1) { this.stop(); return }
    const crooked = this.jitter >= CROOKED
    if (crooked && dt > 0 && Math.floor(this.t / FLICKER) > this.turns) { this.turns = Math.floor(this.t / FLICKER); this.shape() }
    // Lightning goes out in jerks, a beam evenly.
    const live = crooked ? (1 - k * k) * (this.turns % 2 ? .72 : 1) : 1 - k * k
    const halo = this.halo.material as LineMaterial, core = this.core.material as LineMaterial
    halo.linewidth = this.wide * Math.min(HALO.most, Math.max(HALO.least, HALO.wide * scale)) * (1 - k * .3)
    core.linewidth = Math.sqrt(this.wide) * Math.min(CORE.most, Math.max(CORE.least, CORE.wide * scale))
    halo.opacity = .86 * live
    core.opacity = live
  }
}
const WHITE = new THREE.Color(1, 1, 1)

export class Bolts {
  readonly group = new THREE.Group()
  private readonly pool = Array.from({ length: BOLTS }, () => new Bolt())
  private readonly c = new THREE.Color()

  constructor() { for (const b of this.pool) this.group.add(b.halo, b.core) }
  resize(width: number, height: number) {
    for (const b of this.pool) for (const line of [b.halo, b.core]) (line.material as LineMaterial).resolution.set(width, height)
  }
  /** Through all of these places in turn. From a jitter of .2 on it is lightning, below that a beam. */
  add(corners: Corner[], color: THREE.ColorRepresentation, jitter = .28, dur = .22, wide = 1) {
    if (corners.length < 2) return
    // When all are in use the one nearest its end makes room.
    const bolt = this.pool.find(b => !b.dur) ?? this.pool.reduce((a, b) => a.t / a.dur > b.t / b.dur ? a : b)
    bolt.start(corners, this.c.set(color), jitter, dur, wide)
  }
  update(dt: number, camera: THREE.Camera, height: number) {
    const lens = camera as THREE.PerspectiveCamera, tan = Math.tan(THREE.MathUtils.degToRad((lens.fov ?? 42) / 2)) * 2
    for (const b of this.pool) if (b.dur) b.update(dt, height / (tan * Math.max(1, lens.position.distanceTo(b.middle))))
  }
  clear() { for (const b of this.pool) b.stop() }
}
