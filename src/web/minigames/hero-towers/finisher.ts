import * as THREE from 'three'
import { LAID } from './laid'
import type { Reward } from './rewards'
import type { BattleVfx } from './vfx'

const TAU = 2 * Math.PI
type Point = [number, number]
type Style = Pick<Reward, 'variant' | 'colors'>
const polar = (a: number, r: number): Point => [Math.cos(a) * r, Math.sin(a) * r]

// Draw the equipped motif just once, in local XY. The contrasting bevel keeps each stroke legible
// against both snow and grass. No external textures, per-kill canvas uploads or animated lights.
function motif({ variant, colors }: Style, ground: boolean) {
  const positions: number[] = [], shades: number[] = []
  const palette = colors.map(c => new THREE.Color(c))
  function tri(p: Point, q: Point, r: Point, a: number, b = a, c = a) {
    positions.push(...p, 0, ...q, 0, ...r, 0)
    for (const i of [a, b, c]) palette[i].toArray(shades, shades.length)
  }
  // A cut stone with a dark and a bright facet. Sweep its point sideways to form a feather.
  function facet(angle: number, start: number, end: number, width: number, sweep = 0, bright = 2) {
    const root = polar(angle, start), tip = polar(angle + sweep, end)
    const mid = polar(angle + sweep * .35, start + (end - start) * .38)
    const [dx, dy] = polar(angle + Math.PI / 2, width)
    tri(root, [mid[0] - dx, mid[1] - dy], tip, 1, 1, 0)
    tri(root, [mid[0] + dx, mid[1] + dy], tip, 0, bright, bright)
  }
  function arc(r: number, width: number, start = 0, span = TAU, taper = false) {
    const n = Math.ceil(10 * span)
    let a = polar(start, r), b = polar(start, r + (taper ? 0 : width))
    for (let i = 1; i <= n; i++) {
      const t = i / n, angle = start + t * span
      const c = polar(angle, r)
      const d = polar(angle, r + width * (taper ? Math.sin(t * Math.PI) : 1))
      tri(a, b, c, 1, 2, 1)
      tri(b, d, c, 2, 0, 1)
      a = c
      b = d
    }
  }
  function repeat(count: number, make: (angle: number, index: number) => void) {
    for (let i = 0; i < count; i++) make(i * TAU / count + Math.PI / 2, i)
  }
  if (ground) {
    // The original hero ring (r=.82–1.04) remains visible inside the ornament, including in flight.
    arc(1.055, .095)
    switch (variant) {
      case 0: // Windmill sails
        repeat(4, a => {
          facet(a, 1.09, 1.65, .22, .46)
          arc(1.25, .12, a + .53, .82, true)
        })
        break
      case 1: // North star
        repeat(8, (a, i) => {
          facet(a, 1.06, i % 2 ? 1.39 : 1.72, i % 2 ? .08 : .17)
          facet(a + .39, 1.28, 1.47, .07)
        })
        break
      case 2: // Ivy
        repeat(9, a => {
          facet(a, 1.06, 1.52, .155, .28)
          facet(a + .41, 1.11, 1.38, .083, -.16)
        })
        break
      case 3: // Branching snowflake
        repeat(6, a => {
          facet(a, 1.06, 1.72, .086)
          for (const side of [-1, 1]) facet(a, 1.17, 1.46, .07, side * .17)
          arc(1.23, .073, a + .26, .53)
        })
        break
      case 4: // Sun
        repeat(18, (a, i) => facet(a, 1.08, i % 2 ? 1.34 : 1.69, .15, .08))
        break
      case 5: // Compass
        repeat(4, a => {
          facet(a, 1.05, 1.7, .21)
          arc(1.33, .088, a + .19, 1.18)
          for (let j = 1; j <= 5; j++) facet(a + j * Math.PI / 12, 1.12, j === 3 ? 1.57 : 1.31, .055)
        })
        break
      case 6: // Twin crescents
        repeat(2, a => {
          arc(1.2, .34, a + .23, 2.67, true)
          facet(a, 1.13, 1.6, .18)
        })
        break
      case 7: // Cog
        arc(1.21, .18)
        repeat(10, a => arc(1.37, .22, a - .139, .278))
        break
      case 8: // Ears of wheat
        repeat(2, a => {
          for (let j = 1; j <= 7; j++) facet(a + .41 * j, 1.08, 1.53, .112, -.19)
          facet(a, 1.11, 1.66, .17)
        })
        break
      case 9: // Six-pointed seal, kept outside the hero's own status ring
        repeat(6, a => {
          for (const side of [-1, 1]) {
            const p = a + side * TAU / 12
            tri(polar(a, 1.44), polar(a, 1.61), polar(p, 1.21), 1, 0, 2)
            tri(polar(a, 1.44), polar(p, 1.11), polar(p, 1.21), 1, 1, 2)
          }
          facet(a, 1.14, 1.68, .13)
        })
        break
      case 10: // Lotus lantern
        repeat(8, a => {
          facet(a + .39, 1.09, 1.39, .135, 0, 0)
          facet(a, 1.06, 1.57, .273)
          facet(a, 1.26, 1.7, .092)
        })
        break
      case 11: // Scales
        repeat(12, a => {
          tri(polar(a, 1.07), polar(a - .26, 1.32), polar(a, 1.58), 1, 0, 2)
          tri(polar(a, 1.07), polar(a + .26, 1.32), polar(a, 1.58), 0, 1, 2)
        })
        break
    }
  } else {
    switch (variant) {
      case 0: // Gilded Slash
        repeat(2, a => facet(a - .73, -.2, 1.16, .19, -.1))
        arc(.5, .18, -.42, Math.PI, true)
        break
      case 1: // Ice crystals
        repeat(6, a => { facet(a, .18, .99, .18); facet(a + .525, 0, .54, .085) })
        break
      case 2: // Lightning
        tri([.55, 1.08], [-.59, -.09], [.2, -.09], 2, 1, 0)
        tri([-.55, -1.08], [.59, .09], [-.2, .09], 2, 1, 0)
        tri([.26, .82], [-.3, 0], [.08, 0], 0, 2, 2)
        tri([-.26, -.82], [.3, 0], [-.08, 0], 0, 2, 2)
        break
      case 3: // Leaves
        repeat(3, a => facet(a, -.08, .94, .32, .67))
        break
      case 4: // Crescent
        arc(.43, .4, 1.68, 4.5, true)
        facet(1.03, .06, 1.12, .19)
        break
      case 5: // Shooting star
        repeat(5, a => facet(a, -.18, .71, .24))
        for (let j = 0; j < 3; j++) facet(.38 + j * .3, .47, 1.25 - .24 * Math.abs(j - 1), .084)
        break
      case 6: // Phoenix wings
        for (const side of [-1, 1]) {
          for (let i = 0; i < 4; i++) facet(1.57 + side * (1.2 + .32 * i), 0, 1.12 - i * .14, .19, -.34 * side)
        }
        facet(1.57, -.78, .63, .17)
        break
      case 7: // Tongues of dragon fire
        facet(1.57, -.74, 1.24, .42, .13)
        for (const side of [-1, 1]) facet(1.57 + side, -.35, .94, .26, -.25 * side, 0)
        facet(1.57, -.67, .58, .24, -.25)
        break
      case 8: // Narrow pupil with two eyelids
        for (const side of [-1, 1]) {
          tri([-1, 0], [0, .63 * side], [1, 0], 0, 2, 0)
          tri([-.9, 0], [0, .43 * side], [.9, 0], 1)
        }
        facet(1.57, -.59, .59, .22)
        break
      case 9: // Cross
        repeat(4, (a, i) => facet(a, -.1, i === 2 ? 1.2 : .8, .18))
        arc(.41, .09)
        break
      case 10: // Blades
        repeat(8, a => { facet(a, .29, 1.04, .127, .31); facet(a, .18, .42, .05) })
        break
      case 11: // Blossom
        repeat(5, a => { facet(a, .06, .91, .35, .23); facet(a, -.08, .4, .09) })
        break
      case 12: // Curled waves
        repeat(3, a => { arc(.44, .41, a, 1.98, true); facet(a, 0, .67, .17, .55) })
        break
      case 13: // Two opposed arcs
        repeat(2, a => arc(.61, .28, a + .13, 2.87, true))
        repeat(4, a => facet(a, -.12, .51, .1))
        break
      case 14: // Jagged lava plume
        for (let j = -2; j <= 2; j++) facet(1.57 + j * .47, -.35, j % 2 ? .74 : 1.04, .21)
        arc(.34, .21, Math.PI, Math.PI, true)
        break
      case 15: // Spires of a crown
        for (let j = -1; j <= 1; j++) {
          tri([j * .44 - .27, -.21], [j * .44 + .27, -.21], [j * .84, j ? .46 : .84], 1, 0, 2)
        }
        tri([-.72, -.22], [.72, -.22], [-.6, -.52], 2, 0, 1)
        tri([.72, -.22], [-.6, -.52], [.6, -.52], 0, 1, 0)
        break
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new THREE.Float32BufferAttribute(shades, 3))
  if (ground) geo.rotateX(-Math.PI / 2)
  return geo
}

function paint() {
  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true, ...LAID, toneMapped: false, side: THREE.DoubleSide,
  })
  mat.forceSinglePass = true
  return mat
}

/** A small supporting burst using the existing GameFactory pools. Each family has a different trajectory. */
function scatter(fx: BattleVfx, { variant, colors: [color, shade, edge] }: Style, x: number, y: number, z: number, scale: number) {
  const position = [x, y, z] as const
  const tint = { colorStart: [color, edge], colorEnd: shade, scale }
  switch (variant) {
    case 1:
      fx.play('shard', { ...tint, count: 7, position, speed: [2, 4.1], lifetime: [.38, .6] })
      break
    case 2:
    case 5: {
      const slant = variant === 2 ? .38 : 1
      fx.play('ray', { ...tint, count: 7, position: [x + slant, y + 1.35, z],
        direction: [-slant, -1.35, 0], spread: .24, speed: [8, 13], lifetime: [.17, .31] })
      break
    }
    case 3:
    case 4:
    case 11:
      fx.play('mote', { ...tint, count: 8, position, size: [.14, .29], direction: [0, 1, 0],
        spread: variant === 4 ? .25 : 1.1, speed: [1, 2.65], lifetime: [.4, .78] })
      break
    case 6:
    case 13:
      for (const side of [-1, 1]) fx.play('spark', { ...tint, position, count: 5, speed: [3.2, 5.2],
        direction: [side, variant === 6 ? 1.2 : .35, 0], spread: .36, lifetime: [.24, .47] })
      break
    case 7:
    case 14:
      fx.play('flame', { ...tint, count: 6, position, direction: [0, 1, 0], spread: .36, speed: [2.2, 4.1] })
      if (variant === 14) fx.play('rock', { ...tint, count: 4, position, speed: [3, 4] })
      break
    case 8:
    case 10:
    case 12: {
      const inward = variant === 8, n = variant === 12 ? 6 : 8
      for (let i = 0; i < n; i++) {
        const [dx, dz] = polar(TAU * i / n, inward ? -1 : 1)
        fx.play(variant === 12 ? 'mote' : 'ray', { ...tint, count: 1,
          position: inward ? [x - dx * scale, y, z - dz * scale] : position,
          direction: [dx, .12, dz], spread: .03, speed: inward ? 6 : 3.7, lifetime: [.3, .41] })
      }
      break
    }
    case 0:
    case 9:
    case 15:
      fx.play(variant === 0 ? 'ray' : 'spark', { ...tint, count: variant === 15 ? 12 : 7, position,
        direction: [0, 1, 0], spread: variant === 9 ? .4 : 1.4, speed: [3.2, 6], lifetime: [.22, .48] })
      break
  }
}

const LIMIT = 14
interface Mark { x: number; y: number; z: number; boss: number; age: number }

/** One optional hero ornament and one optional batch of floating kill marks for the entire scene. */
export class Finishers {
  private readonly aura?: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
  private readonly marks?: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
  private readonly sprite = new THREE.Object3D()
  private readonly active: Mark[] = []
  private readonly spin: number
  private time = 0

  constructor(private fx: BattleVfx, private kill?: Style, aura?: Style) {
    this.spin = kill?.variant === 10 ? 3.6 : kill && [0, 1, 3, 11, 12, 13].includes(kill.variant) ? 1.24 : 0
    if (aura) {
      const ring = this.aura = new THREE.Mesh(motif(aura, true), paint())
      ring.name = 'hero-aura'
      ring.visible = false
      ring.renderOrder = 2
      fx.group.add(ring)
    }
    if (kill) {
      const marks = this.marks = new THREE.InstancedMesh(motif(kill, false), paint(), LIMIT)
      marks.name = 'kill-marks'
      marks.count = 0
      marks.frustumCulled = false
      marks.renderOrder = 8
      marks.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      fx.group.add(marks)
    }
  }

  auraAt(x: number, z: number, visible: boolean) {
    if (!this.aura) return
    this.aura.position.set(x, .075, z)
    this.aura.visible = visible
  }

  finish(x: number, y: number, z: number, boss: number) {
    if (!this.kill) return
    const marks = this.active
    // Coalesce nearby simultaneous deaths. Keep the last two slots for bosses.
    const height = y + .64 + .48 * boss
    if (marks.length >= (boss ? LIMIT : LIMIT - 2)) return
    if (!boss && marks.some(m => m.age < .16 && (m.x - x) ** 2 + (m.y - height) ** 2 + (m.z - z) ** 2 < 2.2)) return
    marks.push({ x, y: height, z, age: 0, boss })
    if (!this.fx.reduced && (marks.length <= 7 || boss)) {
      scatter(this.fx, this.kill, x, height, z, 1 + boss * .19)
    }
  }

  update(dt: number, camera: THREE.Camera) {
    const reduced = this.fx.reduced
    if (!reduced) this.time += dt
    if (this.aura?.visible) {
      this.aura.rotation.y = this.time * .35
      this.aura.material.opacity = .87 + .09 * Math.sin(this.time * 2.8)
    }
    const marks = this.marks
    if (!marks || !this.kill || !this.active.length) return
    const sprite = this.sprite
    let n = 0
    for (const m of this.active) {
      m.age += dt
      const k = m.age / (.56 + m.boss * .085)
      if (k >= 1) continue
      const rise = reduced ? 0 : k * (1.25 - .56 * k) * (1 + m.boss * .4)
      const size = reduced ? .8 : Math.min(1, .45 + k * 4, (1 - k) * 2.1)
      sprite.position.set(m.x, m.y + rise, m.z)
      sprite.quaternion.copy(camera.quaternion)
      if (!reduced && this.spin) sprite.rotateZ(this.spin * k)
      sprite.scale.setScalar(size * (1 + m.boss * .38))
      sprite.updateMatrix()
      this.active[n] = m
      marks.setMatrixAt(n++, sprite.matrix)
    }
    marks.count = this.active.length = n
    marks.instanceMatrix.needsUpdate = true
  }

  clear() {
    if (this.aura) this.aura.visible = false
    if (this.marks) this.marks.count = 0
    this.active.length = this.time = 0
  }

  dispose() {
    this.marks?.dispose()
    for (const item of [this.marks, this.aura]) {
      if (!item) continue
      item.removeFromParent()
      item.geometry.dispose()
      item.material.dispose()
    }
  }
}
