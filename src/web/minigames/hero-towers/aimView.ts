// What the player is about to do, painted on the ground under the pointer: the circle a skill will cover, the strip a shot will
// sweep from the hero, or the spot where a wall or a flag will stand. It lies on top of the road, and where a tree or a tower
// stands in front of it, it still shines through faintly.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { laid } from './laid'

export interface AimShape {
  x: number; z: number; r: number; ok: boolean
  /** A shot starts here and flies this far through the pointer, `r` wide to either side. */
  line?: { x: number; z: number; len: number }
  /** Golden instead of blue, for the skills that only this hero has. */
  own?: boolean
  /** Small circles where single things will lie. */
  spots?: { x: number; z: number }[]
  /** Chevrons along the road that something will run. */
  way?: { x: number; z: number; heading: number }[]
  /** A second circle, where whoever steps into the first one comes out. */
  exit?: { x: number; z: number }
}
const OK = '#9ff2ff', OWN = '#ffdc7a', BAD = '#ff6a6a'
/** Under the rim, so that it stands out on sand and snow as well. */
const SHADE = '#0b2233'
/** Most marks one skill can ask for: a herd's longest run, and the largest number of mines with an exit. */
const WAY = 24, SPOTS = 12
const flat = (shape: THREE.Shape) => new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2)
const poly = (...pts: [number, number][]) => new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)))
const ring = (from: number, to: number, start = 0, arc = Math.PI * 2) =>
  new THREE.RingGeometry(from, to, Math.max(8, Math.ceil(arc * to * 6)), 1, start, arc).rotateX(-Math.PI / 2)

/** A rim as wide on a small circle as on a large one, with four wedges that point at the middle. */
function rimOf(r: number) {
  const band = .1, parts: THREE.BufferGeometry[] = [ring(r - band, r)]
  const w = Math.min(.24, r * .3), l = Math.min(.55, r * .42)
  for (let i = 0; i < 4; i++) parts.push(flat(poly([-w, -r - .02], [w, -r - .02], [0, -r + l])).rotateY(i * Math.PI / 2))
  return mergeGeometries(parts)!
}
/** Dashes that run round inside the rim. */
function dashesOf(r: number) {
  const n = Math.max(6, Math.round(r * 5)), step = Math.PI * 2 / n
  return mergeGeometries(Array.from({ length: n }, (_, i) => ring(r * .8 - .045, r * .8, i * step, step * .55)))!
}
/** The strip of a shot along -z, from the hero to a head as wide as an arrow's. */
function stripOf(half: number, len: number) {
  const e = .13, neck = len - half * 1.5
  return {
    disc: flat(poly([-half, 0], [half, 0], [half, neck], [half * 1.7, neck], [0, len], [-half * 1.7, neck], [-half, neck])),
    shade: mergeGeometries([-1, 1].map(side => flat(poly([side * half - .17, 0], [side * half + .08, 0], [side * half + .08, neck], [side * half - .17, neck]))))!,
    rim: mergeGeometries([
      flat(poly([-half, 0], [-half + e, 0], [-half + e, neck], [-half, neck])), flat(poly([half - e, 0], [half, 0], [half, neck], [half - e, neck])),
      flat(poly([-half * 1.7, neck], [-half * 1.7 + e * 2, neck], [0, len - e * 2.4], [half * 1.7 - e * 2, neck], [half * 1.7, neck], [0, len])),
    ])!,
    // Chevrons that wander towards the head.
    dashes: mergeGeometries(Array.from({ length: Math.max(1, Math.floor(neck / 1.5)) }, (_, i) => {
      const y = i * 1.5 + .2, w = half * .62
      return flat(poly([-w, y], [0, y + .38], [w, y], [w, y + .2], [0, y + .58], [-w, y + .2]))
    }))!,
  }
}

export class AimView {
  private readonly group = new THREE.Group()
  private readonly disc: THREE.Mesh
  private readonly rim: THREE.Mesh
  private readonly dashes: THREE.Mesh
  private readonly shade: THREE.Mesh
  /** The same rim once more, only where something stands in front of it. */
  private readonly ghost: THREE.Mesh
  private readonly paints: THREE.MeshBasicMaterial[]
  private readonly way: THREE.InstancedMesh
  private readonly spots: THREE.InstancedMesh
  private readonly at = new THREE.Object3D()
  /** Size the shapes were cut for. */
  private cut = ''
  private tone = ''

  constructor(parent: THREE.Object3D) {
    const bright = { toneMapped: false }, behind = { toneMapped: false, depthFunc: THREE.GreaterDepth }
    this.paints = [laid(OK, .2, bright), laid(OK, .95, bright), laid(OK, .7, bright), laid(OK, .34, behind)]
    const none = new THREE.BufferGeometry()
    const mesh = (paint: THREE.Material, order: number) => {
      const m = new THREE.Mesh(none, paint)
      m.renderOrder = order
      m.frustumCulled = false
      this.group.add(m)
      return m
    }
    this.disc = mesh(this.paints[0], 3)
    this.shade = mesh(laid(SHADE, .4, bright), 3)
    this.rim = mesh(this.paints[1], 4)
    this.dashes = mesh(this.paints[2], 4)
    this.ghost = mesh(this.paints[3], 4)
    this.group.visible = false
    const marks = (g: THREE.BufferGeometry, n: number) => {
      const m = new THREE.InstancedMesh(g, this.paints[1], n)
      m.renderOrder = 4
      m.frustumCulled = false
      m.count = 0
      return m
    }
    this.way = marks(flat(poly([-.62, -.3], [0, .32], [.62, -.3], [.62, .02], [0, .64], [-.62, .02])), WAY)
    this.spots = marks(mergeGeometries([ring(.4, .5), new THREE.CircleGeometry(.14, 12).rotateX(-Math.PI / 2)])!, SPOTS)
    parent.add(this.group, this.way, this.spots)
  }

  show(aim: AimShape | null, time: number) {
    this.group.visible = !!aim
    this.mark(aim, time)
    if (!aim) return
    const key = `${aim.r} ${aim.line?.len ?? 0}`
    if (key !== this.cut) {
      this.cut = key
      this.clear()
      const cut = aim.line ? stripOf(aim.r, aim.line.len)
        : { disc: new THREE.CircleGeometry(aim.r, 48).rotateX(-Math.PI / 2), shade: ring(aim.r - .17, aim.r + .07), rim: rimOf(aim.r), dashes: dashesOf(aim.r) }
      this.disc.geometry = cut.disc
      this.shade.geometry = cut.shade
      this.rim.geometry = this.ghost.geometry = cut.rim
      this.dashes.geometry = cut.dashes
    }
    const tone = !aim.ok ? BAD : aim.own ? OWN : OK
    if (tone !== this.tone) { this.tone = tone; for (const p of this.paints) p.color.set(tone) }
    this.paints[0].opacity = (aim.line ? .27 : .19) + Math.sin(time * 5) * .04
    if (aim.line) {
      const dx = aim.x - aim.line.x, dz = aim.z - aim.line.z
      this.group.position.set(aim.line.x, .09, aim.line.z)
      if (dx || dz) this.group.rotation.y = Math.atan2(-dx, -dz)
      this.dashes.rotation.y = 0
      this.dashes.position.z = -(time * 1.8 % 1.5)
    } else {
      this.group.position.set(aim.x, .09, aim.z)
      this.group.rotation.y = 0
      this.dashes.position.z = 0
      this.dashes.rotation.y = time * .9
    }
  }

  /** What lies along the road: it does not move with the pointer's own circle. */
  private mark(aim: AimShape | null, time: number) {
    const { at, way, spots } = this, ways = aim?.way ?? [], lie = aim?.spots ?? []
    way.count = Math.min(WAY, ways.length)
    for (let i = 0; i < way.count; i++) {
      const w = ways[i]
      at.position.set(w.x, .1, w.z)
      at.rotation.set(0, w.heading + Math.PI, 0)
      // A wave of light runs along with where the herd will go.
      at.scale.setScalar(.72 + .28 * Math.max(0, Math.sin(time * 7 - i * .9)))
      at.updateMatrix()
      way.setMatrixAt(i, at.matrix)
    }
    spots.count = Math.min(SPOTS, lie.length + (aim?.exit ? 1 : 0))
    for (let i = 0; i < spots.count; i++) {
      const exit = i >= lie.length, p = exit ? aim!.exit! : lie[i]
      at.position.set(p.x, .1, p.z)
      at.rotation.set(0, 0, 0)
      at.scale.setScalar(exit ? 2.1 + .25 * Math.sin(time * 5) : 1)
      at.updateMatrix()
      spots.setMatrixAt(i, at.matrix)
    }
    way.instanceMatrix.needsUpdate = spots.instanceMatrix.needsUpdate = true
  }

  private clear() { for (const m of [this.disc, this.shade, this.rim, this.dashes]) m.geometry.dispose() }
}
