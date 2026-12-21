// Small looping scenes beside the roads: animals, treasure hunters and spirits going about their day. They are only there
// to be looked at and never touch the game. Each scene is laid out in its own metres, front towards the camera, and drawn
// larger or smaller by the size the planner found room for.
import * as THREE from 'three'
import type { Effects } from './fx'
import type { GateParts } from './gates'
import type { Biome, Fluid, MapDef, Vignette, VignetteKind } from './types'

type V3 = [number, number, number]
interface Actor { group: THREE.Group; limb: THREE.Group | null; shade: THREE.Mesh; size: number; width: number }
interface View {
  v: Vignette; root: THREE.Group; actors: Actor[]; props: THREE.Object3D[]; seed: number
  /** The beat each effect was last given off on, so one lasts a single frame of its cycle. */
  beats: Map<string, number>
  /** How far the shore lies from the middle of the scene's pond at an angle. */
  shore?: (angle: number) => number
}
export interface VignetteParts extends GateParts { solid: THREE.Material; water: (fluid: Fluid) => THREE.Material }

const smooth = (k: number) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k) }
const mix = (a: number, b: number, k: number) => a + (b - a) * k
const heading = (dx: number, dz: number) => Math.atan2(dx, dz)
/** A pick or axe stroke over one second: a slow lift, a quick fall that lands at STRUCK, then a rest. */
const STRUCK = .62
const stroke = (c: number) => c < .48 ? -.15 - 2.35 * smooth(c / .48) : c < STRUCK ? -2.5 + 2.35 * ((c - .48) / (STRUCK - .48)) : -.15

// Lily pads first, then spots on the bank.
const FROG_SPOTS: [number, number][] = [[-.62, .4], [.6, -.32], [.18, .74], [1.78, .3], [-1.82, -.4], [.5, -1.42], [-.7, 1.36], [1.35, 1.12]]
const FROG_ROUTES = [[0, 4], [1, 5], [2, 6], [3, 7]]
/** Ledges of the goat crag (its model stands at CRAG_Z): the low one, the middle one and the summit. */
const CRAG_Z = -.55
const LEDGES: V3[] = [[0, .55, .6 + CRAG_Z], [.88, 1.05, -.14 + CRAG_Z], [-.68, 1.6, -.38 + CRAG_Z]]
/** The banyan's low branch, along x: the tree stands at BANYAN_Z. */
const BANYAN_Z = -.35, BRANCH_Y = 1.75, BRANCH_Z = .2 + BANYAN_Z
const HERBS: [number, number, string][] = [[-1.45, .1, '#e86ab0'], [-.7, -.75, '#ffd24a'], [.35, -.35, '#8fb4ff'], [1.35, .35, '#ff8a5a'], [.15, .95, '#c58bff']]

export class Vignettes {
  private views: View[] = []
  private shadeGeo = new THREE.CircleGeometry(.5, 14).rotateX(-Math.PI / 2)
  private shadeMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .22, depthWrite: false })

  constructor(private map: MapDef, private parts: VignetteParts, world: THREE.Object3D, private fx: Effects) {
    map.vignettes.forEach((v, index) => {
      const root = new THREE.Group()
      root.position.set(v.x, 0, v.z)
      root.rotation.y = v.rot
      root.scale.setScalar(v.size)
      const view: View = { v, root, actors: [], props: [], seed: index * 3.7 + v.x * .31, beats: new Map() }
      this.build[v.kind](view)
      // Things that stay put cast real shadows; whatever moves carries a dark spot, since the shadow map is only drawn now and then.
      for (const p of view.props) if (!p.userData.moves) p.traverse(o => { o.castShadow = o.receiveShadow = true })
      root.updateMatrixWorld(true)
      world.add(root)
      this.views.push(view)
    })
  }

  update(dt: number, time: number) {
    for (const view of this.views) this.play[view.v.kind](view, time + view.seed, dt)
  }

  // --------------------------------------------------------------- pieces
  private actor(view: View, model: string, limb: 'arm' | 'head' | null, socket: V3, color: string, size: number, at: V3 = [0, 0, 0], face = 0): Actor {
    const group = new THREE.Group()
    group.rotation.order = 'YXZ'
    let part: THREE.Group | null = null
    if (this.parts.has(model, 'body')) {
      group.add(this.parts.joint(model, 'body'))
      if (limb && this.parts.has(model, limb)) {
        part = this.parts.joint(model, limb)
        part.position.set(...socket)
        group.add(part)
      }
    } else group.add(this.parts.model(model, color))
    group.scale.setScalar(size)
    group.position.set(...at)
    group.rotation.y = face
    const shade = new THREE.Mesh(this.shadeGeo, this.shadeMat)
    const actor = { group, limb: part, shade, size, width: model === 'frog' ? .36 : model === 'penguin' ? .42 : .58 }
    view.actors.push(actor)
    view.root.add(group, shade)
    this.shadow(actor)
    return actor
  }
  /** Moves the dark spot under an actor; it shrinks as the actor rises above whatever it stands on. */
  private shadow(a: Actor, ground = 0) {
    const p = a.group.position, up = Math.max(0, p.y - ground)
    a.shade.position.set(p.x, ground + .05, p.z)
    a.shade.scale.setScalar(a.size * a.width / (1 + up * 1.4))
    a.shade.visible = a.group.visible && up < 1.4 && p.y > ground - .2
  }
  private put(a: Actor, x: number, y: number, z: number, ground = 0) {
    a.group.position.set(x, y, z)
    this.shadow(a, ground)
  }
  private turn(a: Actor, to: number, k: number) {
    const diff = to - a.group.rotation.y
    a.group.rotation.y += Math.atan2(Math.sin(diff), Math.cos(diff)) * Math.min(1, k)
  }
  private arm(a: Actor, angle: number) { if (a.limb) a.limb.rotation.x = angle }
  private prop(view: View, model: string, color: string, x: number, z: number, rot = 0, scale = 1) {
    const g = this.parts.model(model, color)
    g.position.set(x, 0, z)
    g.rotation.y = rot
    g.scale.setScalar(scale)
    return this.keep(view, g)
  }
  private keep<T extends THREE.Object3D>(view: View, o: T, moves = false) {
    if (moves) o.userData.moves = true
    view.props.push(o)
    view.root.add(o)
    return o
  }
  private lump(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation) {
    return new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color, flatShading: true }))
  }
  /** Height of a prop's surface at a spot in the scene. */
  private topOf(o: THREE.Object3D, x: number, z: number) {
    o.updateMatrixWorld(true)
    const ray = new THREE.Raycaster(new THREE.Vector3(x, 9, z), new THREE.Vector3(0, -1, 0))
    // The scene has not been placed in the world yet while it is being built, so its metres are the ray's.
    const parent = o.parent
    o.parent = null
    o.updateMatrixWorld(true)
    const hit = ray.intersectObject(o, true)[0]
    o.parent = parent
    return hit ? hit.point.y : 0
  }
  /** A pond with a wandering outline, its bank and a function giving the distance to its shore. */
  private pond(view: View, rx: number, rz: number, bank: string, width: number, fluid: Fluid) {
    const s = view.seed
    const shore = (a: number) => {
      const oval = 1 / Math.hypot(Math.sin(a) / rx, Math.cos(a) / rz)
      return oval * (1 + .12 * Math.sin(a * 2 + s) + .1 * Math.sin(a * 3 + s * 1.7) + .05 * Math.sin(a * 5 + s * 2.3))
    }
    const N = 40
    const surface: number[] = [0, .045, 0], rim: number[] = [], flow: number[] = [0], fan: number[] = [], strip: number[] = []
    for (let i = 0; i < N; i++) {
      const a = i / N * Math.PI * 2, r = shore(a), out = r + width * (.75 + .45 * Math.sin(a * 4 + s * 3) * Math.sin(a * 7 + s))
      surface.push(Math.sin(a) * r, .045, Math.cos(a) * r)
      flow.push(0)
      rim.push(Math.sin(a) * (r - .06), .075, Math.cos(a) * (r - .06), Math.sin(a) * out, .015, Math.cos(a) * out)
      const n = (i + 1) % N
      fan.push(0, i + 1, n + 1)
      strip.push(i * 2, i * 2 + 1, n * 2, n * 2, i * 2 + 1, n * 2 + 1)
    }
    const water = new THREE.BufferGeometry()
    water.setAttribute('position', new THREE.Float32BufferAttribute(surface, 3))
    water.setAttribute('flow', new THREE.Float32BufferAttribute(flow, 1))
    water.setIndex(fan)
    this.keep(view, new THREE.Mesh(water, this.parts.water(fluid)), true)
    const edge = new THREE.BufferGeometry()
    edge.setAttribute('position', new THREE.Float32BufferAttribute(rim, 3))
    edge.setIndex(strip)
    edge.computeVertexNormals()
    this.keep(view, new THREE.Mesh(edge, new THREE.MeshLambertMaterial({ color: bank })), true)
    view.shore = shore
  }
  private worldOf(view: View, x: number, y: number, z: number) {
    const p = view.root.localToWorld(new THREE.Vector3(x, y, z))
    return p
  }
  /** Whether a beat has just begun, counted under a name of its own. */
  private beat(view: View, name: string, n: number) {
    if (view.beats.get(name) === n) return false
    const first = !view.beats.has(name)
    view.beats.set(name, n)
    return !first
  }
  private spray(view: View, x: number, y: number, z: number, color: string, count: number, speed: number, solid = true) {
    const p = this.worldOf(view, x, y, z)
    this.fx.burst(p.x, p.y, p.z, color, count, speed * view.v.size, { size: .15 * view.v.size, additive: !solid, gravity: 8, life: .5 })
  }
  private splash(view: View, x: number, z: number, big = 1) {
    const p = this.worldOf(view, x, .05, z), s = view.v.size
    this.fx.burst(p.x, p.y + .15, p.z, '#dff4ff', Math.round(9 * big), 2.6 * big, { size: .17 * s, additive: false, gravity: 9, life: .55 })
    this.fx.ring(p.x, p.z, .15 * s, .85 * s * big, '#d8f2ff', .5)
  }

  // --------------------------------------------------------------- layouts
  private build: Record<VignetteKind, (view: View) => void> = {
    woodcutter: view => {
      const trees: Partial<Record<Biome, string>> = { snow: 'snowpine', storm: 'snowpine', meadow: 'oak', swamp: 'oak', crystal: 'mushroom' }
      this.prop(view, trees[this.map.biome] ?? 'deadtree', '#4f8a3c', .85, -.3, .3, 1.05).userData.moves = true
      this.prop(view, 'logs', '#8a5a33', -1.25, -.95, .5)
      this.prop(view, 'stump', '#7a5230', -1.35, .95, 1.2, .9)
      this.actor(view, 'worker', 'arm', [.2, .72, 0], '#c8442e', 1.25, [-.32, 0, .12], heading(1.1, -.4))
    },
    hunter: view => {
      this.actor(view, 'hunter', 'arm', [-.19, .74, 0], '#3f6d3a', 1.22, [-1.75, 0, .35], Math.PI / 2)
      this.actor(view, 'deer', 'head', [0, .62, .32], '#a8743f', 1.3, [1, 0, -.15], -Math.PI / 2)
      const arrow = this.lump(new THREE.BoxGeometry(.045, .045, .6), 0x6b4a2a)
      arrow.rotation.order = 'YXZ'
      arrow.visible = false
      this.keep(view, arrow, true)
      this.prop(view, 'bush', '#4f8a3c', -1.95, -.75, 0, .8)
    },
    penguins: view => {
      this.pond(view, 1.45, 1.1, '#f2f8ff', .3, 'water')
      // A block of ice to dive from, floes to swim between and lumps along the bank.
      const ice = new THREE.MeshLambertMaterial({ color: '#cfe9f8', flatShading: true })
      const ramp = new THREE.BufferGeometry()
      const w = .34
      ramp.setAttribute('position', new THREE.Float32BufferAttribute([
        -w, 0, .62, w, 0, .62, w, .5, 0, -w, .5, 0, -w * .8, .46, -.42, w * .8, .46, -.42, -w, 0, -.3, w, 0, -.3], 3))
      ramp.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 5, 3, 5, 4, 4, 5, 7, 4, 7, 6, 0, 3, 6, 3, 4, 6, 1, 7, 2, 2, 7, 5])
      const flat = ramp.toNonIndexed()
      flat.computeVertexNormals()
      const slab = new THREE.Mesh(flat, ice)
      slab.position.set(...DIVE.block)
      slab.rotation.y = -Math.PI / 2
      this.keep(view, slab)
      for (const [x, z, r] of [[.35, -.45, .3], [-.35, .5, .22], [.75, .3, .17]] as V3[]) {
        const floe = new THREE.Mesh(new THREE.CylinderGeometry(r, r * .92, .1, 6), ice)
        floe.scale.z = .75
        floe.position.set(x, .08, z)
        floe.rotation.y = x * 5
        this.keep(view, floe, true)
      }
      for (const [a, r, h] of [[.5, .24, .3], [1.25, .16, .2], [2.7, .3, .42], [3.3, .18, .22], [5.6, .2, .26]] as V3[]) {
        const d = view.shore!(a) + .22
        const lump = this.keep(view, new THREE.Mesh(new THREE.DodecahedronGeometry(r), ice))
        lump.position.set(Math.sin(a) * d, h * .3, Math.cos(a) * d)
        lump.scale.y = h / r * .7
        lump.rotation.y = a * 3
      }
      for (let i = 0; i < 5; i++) this.actor(view, 'penguin', null, [0, 0, 0], '#26303a', i === 4 ? 1.05 : 1.4)
    },
    goblins: view => {
      this.prop(view, 'crystal', '#a77bff', 0, -.65, .4, 1.25)
      this.prop(view, 'cart', '#6b5a48', 0, 1.15, Math.PI / 2, 1.05).userData.moves = true
      const rail = new THREE.MeshLambertMaterial({ color: 0x5a4a3a })
      for (const dz of [-.2, .2]) this.keep(view, new THREE.Mesh(new THREE.BoxGeometry(3.3, .05, .06), rail)).position.set(0, .03, 1.15 + dz)
      for (let i = -3; i <= 3; i++) this.keep(view, new THREE.Mesh(new THREE.BoxGeometry(.12, .03, .6), rail)).position.set(i * .5, .015, 1.15)
      this.actor(view, 'goblin', 'arm', [.17, .45, 0], '#5f9a3a', 1.25, [-.98, 0, -.2], heading(.95, -.42))
      this.actor(view, 'goblin', 'arm', [.17, .45, 0], '#5f9a3a', 1.25, [.98, 0, -.15], heading(-.95, -.47))
      this.actor(view, 'goblin', 'arm', [.17, .45, 0], '#5f9a3a', 1.2)
    },
    frogs: view => {
      this.pond(view, 1.6, 1.12, '#7f8f55', .24, this.map.biome === 'swamp' ? 'swamp' : 'water')
      const leaf = new THREE.MeshLambertMaterial({ color: '#4f9a3a', side: THREE.DoubleSide })
      const pad = (x: number, z: number, r: number, turn: number) => {
        const mesh = this.keep(view, new THREE.Mesh(new THREE.CircleGeometry(r, 14, turn, Math.PI * 1.82).rotateX(-Math.PI / 2), leaf), true)
        mesh.position.set(x, .062, z)
      }
      for (let i = 0; i < 3; i++) pad(FROG_SPOTS[i][0], FROG_SPOTS[i][1], .34, i * 2.1)
      pad(-.1, -.55, .2, 1)
      pad(-.95, -.18, .16, 4)
      // A water lily between the pads.
      for (let i = 0; i < 6; i++) {
        const petal = this.keep(view, this.lump(new THREE.ConeGeometry(.055, .2, 4), i % 2 ? '#ffd9ea' : '#ff9fc6'), true)
        petal.position.set(-.1 + Math.sin(i * 1.05) * .07, .14, -.55 + Math.cos(i * 1.05) * .07)
        petal.rotation.set(Math.cos(i * 1.05) * .55, 0, -Math.sin(i * 1.05) * .55)
      }
      const reed = new THREE.MeshLambertMaterial({ color: 0x6f8f3a }), tip = new THREE.MeshLambertMaterial({ color: 0x7a4a26 })
      for (let i = 0; i < 9; i++) {
        const a = i * .42 + 2.3 + (i % 2) * .1, h = .75 + (i % 3) * .22, d = view.shore!(a) + .02
        const stalk = new THREE.Group()
        stalk.add(new THREE.Mesh(new THREE.CylinderGeometry(.022, .035, h, 5).translate(0, h / 2, 0), reed))
        if (i % 2) stalk.add(new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, .2, 6).translate(0, h, 0), tip))
        stalk.position.set(Math.sin(a) * d, 0, Math.cos(a) * d)
        stalk.userData.sway = i
        this.keep(view, stalk, true)
      }
      for (let i = 0; i < 4; i++) this.actor(view, 'frog', null, [0, 0, 0], '#5aa83a', i === 3 ? 1.5 : 1.95)
      const fly = this.keep(view, new THREE.Mesh(new THREE.OctahedronGeometry(.05), new THREE.MeshBasicMaterial({ color: '#2c3440' })), true)
      fly.userData.fly = true
      const tongue = this.keep(view, new THREE.Mesh(new THREE.BoxGeometry(.045, .03, 1).translate(0, 0, .5), new THREE.MeshLambertMaterial({ color: '#ff7a9a' })), true)
      tongue.userData.tongue = true
      tongue.visible = false
    },
    goats: view => {
      this.prop(view, 'goatcrag', '#8a857a', 0, CRAG_Z)
      this.actor(view, 'goat', 'head', [0, .56, .26], '#d8d2c4', 1.2)
      this.actor(view, 'goat', 'head', [0, .56, .26], '#d8d2c4', 1.15)
      this.actor(view, 'goat', 'head', [0, .56, .26], '#d8d2c4', 1.15)
      this.actor(view, 'goat', 'head', [0, .56, .26], '#d8d2c4', .72)
    },
    monkeys: view => {
      this.prop(view, 'banyan', '#4f8a3c', 0, BANYAN_Z)
      this.actor(view, 'monkey', 'arm', [.14, .38, 0], '#8a5a3a', 1.2, [1.25, BRANCH_Y - .04, BRANCH_Z], .35)
      this.actor(view, 'monkey', 'arm', [.14, .38, 0], '#8a5a3a', 1.2)
      this.actor(view, 'monkey', 'arm', [.14, .38, 0], '#8a5a3a', 1.3, [-.5, 0, 1.15], heading(1.6, -1))
      const fruit = this.keep(view, new THREE.Group(), true)
      for (const [x, y, r] of [[-.07, 0, .5], [0, -.02, 0], [.07, 0, -.5]]) {
        const banana = this.lump(new THREE.CapsuleGeometry(.045, .16, 2, 5), '#ffd23a')
        banana.position.set(x, y, 0)
        banana.rotation.z = r
        fruit.add(banana)
      }
      fruit.userData.fruit = true
    },
    rockspirits: view => {
      const rock = this.prop(view, 'rock', '#8f8a80', 0, -.35, .4, 1.4)
      this.prop(view, 'rock', '#8f8a80', -1.55, -.6, 2.2, .55)
      this.prop(view, 'rock', '#8f8a80', 1.6, -.35, 4, .5)
      rock.userData.top = this.topOf(rock, 0, -.35)
      this.actor(view, 'rockspirit', 'arm', [.27, .36, 0], '#8f9a86', 1.25, [0, rock.userData.top, -.35])
      this.actor(view, 'rockspirit', 'arm', [.27, .36, 0], '#8f9a86', 1.1, [-1.15, 0, .85], .5)
      this.actor(view, 'rockspirit', 'arm', [.27, .36, 0], '#8f9a86', 1.1, [1.15, 0, .85], -.5)
      for (let i = 0; i < 6; i++) this.keep(view, this.lump(new THREE.DodecahedronGeometry(.09 + (i % 3) * .03), i % 2 ? '#a39d90' : '#7fae8a'), true)
    },
    prospector: view => {
      this.prop(view, 'digsite', '#8a6a44', .6, .1, -.35, 1.15)
      this.prop(view, 'tent', '#b89a62', -1.2, -1.05, .7, .72)
      this.prop(view, 'rock', '#8f8a80', 1.25, -1.05, 1, .8)
      if (this.parts.has('digsite', 'lid')) {
        const lid = this.parts.joint('digsite', 'lid')
        lid.position.set(-.08, .25, -.22)
        view.props[0].add(lid)
        view.root.userData.lid = lid
      }
      this.actor(view, 'prospector', 'arm', [.2, .68, 0], '#b8863a', 1.25, [-.62, 0, .55], heading(1.2, -.5))
    },
    herbalist: view => {
      this.prop(view, 'rock', '#8f8a80', 1.1, -1, .6, .95)
      this.prop(view, 'bush', '#4f8a3c', -1.5, -1, .4, .85)
      const stem = new THREE.MeshLambertMaterial({ color: '#4f8f3c' })
      HERBS.forEach(([x, z, color], i) => {
        const patch = new THREE.Group()
        const bloom = new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: .25, flatShading: true })
        for (let k = 0; k < 5; k++) {
          const a = k * 1.26 + i, r = k ? .2 : 0, h = .34 + (k % 3) * .08
          const stalk = new THREE.Mesh(new THREE.ConeGeometry(.045, h, 4).translate(0, h / 2, 0), stem)
          stalk.position.set(Math.sin(a) * r, 0, Math.cos(a) * r)
          stalk.rotation.set(Math.cos(a) * r, 0, -Math.sin(a) * r)
          const head = new THREE.Mesh(new THREE.OctahedronGeometry(.085), bloom)
          head.position.y = h
          stalk.add(head)
          patch.add(stalk)
        }
        patch.position.set(x, 0, z)
        this.keep(view, patch, true).userData.herb = true
      })
      this.actor(view, 'herbalist', 'arm', [.17, .62, 0], '#6a9a5a', 1.25)
      // A butterfly that has taken a liking to the basket.
      const fly = this.keep(view, new THREE.Group(), true)
      for (const side of [-1, 1]) {
        const wing = new THREE.Mesh(new THREE.CircleGeometry(.1, 5).translate(.09, 0, 0).rotateX(-Math.PI / 2),
          new THREE.MeshBasicMaterial({ color: '#ffb84a', side: THREE.DoubleSide }))
        wing.scale.x = side
        fly.add(wing)
      }
      fly.userData.butterfly = true
    },
  }

  // --------------------------------------------------------------- motion
  private play: Record<VignetteKind, (view: View, time: number, dt: number) => void> = {
    woodcutter: (view, time, dt) => {
      const worker = view.actors[0], tree = view.props[0], u = view.root.userData
      const t = time % 9.2
      let swing = -.15, lean = 0, y = 0
      if (t < 6.6) {
        const c = t % 1.1 / 1.1
        swing = stroke(c)
        lean = c > .5 && c < .74 ? .14 : -.05 * smooth(c / .48)
        if (c >= STRUCK && this.beat(view, 'chop', Math.floor(time / 9.2) * 10 + Math.floor(t / 1.1))) {
          u.shaken = .4
          this.spray(view, .58, .55, -.18, '#c8995a', 6, 2.2)
          // Leaves come down with every blow.
          if (this.map.biome !== 'volcano') this.spray(view, .85 + Math.random() * .6 - .3, 1.7, -.2, this.map.biome === 'snow' ? '#ffffff' : '#7fb84a', 3, .6)
        }
      } else {
        // A breather: he wipes his brow before the next round.
        const r = t - 6.6
        swing = r > .8 && r < 1.7 ? -2.75 + Math.sin(r * 18) * .12 : -.15
        y = Math.abs(Math.sin(r * 3)) * .02
      }
      worker.group.rotation.x = lean
      this.put(worker, -.32, y, .12)
      this.arm(worker, swing)
      u.shaken = Math.max(0, (u.shaken ?? 0) - dt)
      tree.rotation.z = Math.sin(time * 40) * .04 * u.shaken / .4
    },

    hunter: (view, time, dt) => {
      const [hunter, deer] = view.actors, arrow = view.props[0]
      const t = time % 10, round = Math.floor(time / 10)
      const home = { x: 1, z: -.15 }, far = { x: 1.95, z: -1 }
      // The bow hangs along the arm, so aiming is a small raise with a twitch as he draws.
      let aim = -.1
      if (t >= 1.5 && t < 2.4) aim = -.1 - .5 * smooth((t - 1.5) / .9)
      else if (t >= 2.4 && t < 3.05) aim = -.6 + Math.sin(t * 40) * .02
      else if (t >= 3.05 && t < 3.5) aim = -.6 + .5 * smooth((t - 3.05) / .45)
      else if (t >= 4 && t < 5.6) aim = -2.6 + Math.sin(t * 16) * .18
      this.arm(hunter, aim)
      // He sneaks up in a crouch, then hops with vexation at the miss.
      hunter.group.rotation.x = t < 3.05 ? .16 : 0
      this.put(hunter, -1.75, t >= 4 && t < 5.6 ? Math.abs(Math.sin(t * 8)) * .1 : 0, .35)
      // The arrow always lands just past the deer.
      arrow.visible = t >= 3 && t < 7
      if (arrow.visible) {
        const k = Math.min(1, (t - 3) / .38)
        const sx = -1.45, sy = 1.1, sz = .25, ex = 1.75, ez = .5, length = Math.hypot(ex - sx, ez - sz)
        arrow.position.set(mix(sx, ex, k), mix(sy, .12, k) + Math.sin(Math.PI * k) * .5, mix(sz, ez, k))
        const slope = k < 1 ? ((.12 - sy) + .5 * Math.PI * Math.cos(Math.PI * k)) / length : -.45
        arrow.rotation.set(-Math.atan(slope), heading(ex - sx, ez - sz), k >= 1 ? Math.sin(t * 50) * .1 * Math.max(0, 3.9 - t) : 0)
      }
      let x = home.x, z = home.z, y = 0, face = -Math.PI / 2, head = .85, pitch = 0
      if (t < 3.15) head = t > 1.3 && t < 1.9 ? .85 - .95 * Math.sin((t - 1.3) / .6 * Math.PI) : .85 + Math.sin(t * 5) * .06
      else if (t < 3.75) {
        const k = (t - 3.15) / .6
        x = mix(home.x, far.x, k); z = mix(home.z, far.z, k)
        y = Math.abs(Math.sin(k * Math.PI * 2)) * .5
        pitch = -Math.cos(k * Math.PI * 2) * .3
        face = heading(far.x - home.x, far.z - home.z)
        head = -.25
        if (this.beat(view, 'bolt', round)) this.spray(view, home.x, .1, home.z, '#a08a6e', 9, 2)
      } else if (t < 6.5) {
        x = far.x; z = far.z
        face = heading(home.x - far.x - 1, home.z - far.z)
        head = t > 5 && t < 5.6 ? .35 : -.15
      } else if (t < 8.6) {
        const k = (t - 6.5) / 2.1
        x = mix(far.x, home.x, k); z = mix(far.z, home.z, k)
        face = heading(home.x - far.x, home.z - far.z)
        y = Math.abs(Math.sin(k * Math.PI * 6)) * .05
        head = .1
      }
      this.turn(deer, face, dt * 9)
      deer.group.rotation.x = pitch
      this.put(deer, x, y, z)
      if (deer.limb) deer.limb.rotation.x += (head - deer.limb.rotation.x) * Math.min(1, dt * 8)
    },

    penguins: (view, time) => {
      const period = 11
      view.actors.forEach((pen, i) => {
        const clock = time + i * period / view.actors.length, t = clock % period, round = Math.floor(clock / period)
        const g = pen.group
        let [x, y, z] = DIVE.queue, pitch = 0, roll = 0, yaw = 0, sink = false
        const waddle = (a: V3, b: V3, k: number) => {
          x = mix(a[0], b[0], k); y = mix(a[1], b[1], k); z = mix(a[2], b[2], k)
          yaw = heading(b[0] - a[0], b[2] - a[2])
          roll = Math.sin(t * 13) * .2
          y += Math.abs(Math.sin(t * 13)) * .04
        }
        if (t < 1.6) waddle(DIVE.queue, DIVE.foot, t / 1.6)
        else if (t < 2.6) waddle(DIVE.foot, DIVE.top, (t - 1.6) / 1)
        else if (t < 3.3) {
          // A look down, a deep breath, and a small jump to gather courage.
          ;[x, y, z] = DIVE.top
          const k = (t - 2.6) / .7
          yaw = DIVE.face
          pitch = .25 * Math.sin(k * Math.PI)
          y += k > .55 ? Math.sin((k - .55) / .45 * Math.PI) * .12 : 0
        } else if (t < 3.95) {
          const k = (t - 3.3) / .65
          x = mix(DIVE.top[0], DIVE.entry[0], k); z = mix(DIVE.top[2], DIVE.entry[2], k)
          y = mix(DIVE.top[1], -.5, k * k) + Math.sin(Math.PI * k) * .55
          yaw = DIVE.face
          // Every other dive has a somersault in it.
          pitch = (round + i) % 2 ? k * 2.2 : k * (Math.PI * 2 + 2)
        } else if (t < 6.4) {
          const k = (t - 3.95) / 2.45, a = mix(DIVE.swim[0], DIVE.swim[1], k), r = view.shore!(a) * .56
          x = Math.sin(a) * r; z = Math.cos(a) * r
          y = k < .12 ? -.8 : k > .93 ? -.8 : -.4 + Math.sin(t * 5) * .03
          yaw = a + Math.PI / 2 * Math.sign(DIVE.swim[1] - DIVE.swim[0])
          sink = true
          if (this.beat(view, 'dive' + i, round)) this.splash(view, DIVE.entry[0], DIVE.entry[2], 1.2)
          if (this.beat(view, 'wake' + i, Math.floor(clock * 2.2))) {
            const p = this.worldOf(view, x, .06, z)
            this.fx.ring(p.x, p.z, .15, .55, '#d8f2ff', .6, .6)
          }
        } else if (t < 6.9) {
          // Out it pops, straight onto the snow.
          const k = (t - 6.4) / .5, a = DIVE.swim[1], r0 = view.shore!(a) * .56, r1 = view.shore!(a) + .3
          x = Math.sin(a) * mix(r0, r1, k); z = Math.cos(a) * mix(r0, r1, k)
          y = -.7 * (1 - k) + Math.sin(Math.PI * k) * .8
          pitch = -.6 + 2 * k
          yaw = a
          if (this.beat(view, 'pop' + i, round)) this.splash(view, x, z, .9)
        } else {
          // Belly slide, a shake, and round to the back of the line.
          const a = DIVE.swim[1], r1 = view.shore!(a) + .3, sx = Math.sin(a) * r1, sz = Math.cos(a) * r1
          const [ex, , ez] = DIVE.slide
          if (t < 8.1) {
            const k = 1 - (1 - (t - 6.9) / 1.2) ** 2
            x = mix(sx, ex, k); z = mix(sz, ez, k); y = 0
            pitch = 1.4
            yaw = heading(ex - sx, ez - sz) + Math.sin(k * 5) * .3
          } else if (t < 9) {
            const k = (t - 8.1) / .9
            x = ex; z = ez; y = 0
            pitch = 1.4 * (1 - smooth(k / .5))
            yaw = mix(heading(ex - sx, ez - sz), heading(DIVE.queue[0] - ex, DIVE.queue[2] - ez), smooth(k))
            roll = k > .5 ? Math.sin(k * 60) * .14 : 0
            if (k > .55 && this.beat(view, 'shake' + i, round)) this.spray(view, x, .5, z, '#dff4ff', 7, 1.6)
          } else waddle(DIVE.slide, DIVE.queue, (t - 9) / 2)
        }
        g.rotation.set(pitch, yaw, roll)
        this.put(pen, x, y + (pitch > 1 && !sink ? .1 : 0), z)
        if (sink) pen.shade.visible = false
      })
      view.props.forEach((p, i) => { if (p.userData.moves && i > 2) { p.position.y = .08 + Math.sin(time * 1.4 + i) * .015; p.rotation.z = Math.sin(time * 1.1 + i * 2) * .06 } })
    },

    goblins: (view, time) => {
      const [m1, m2, pusher] = view.actors, cart = view.props[1]
      ;[m1, m2].forEach((m, k) => {
        const clock = (time + k * .45) / .9, c = clock % 1
        this.arm(m, stroke(c))
        m.group.rotation.x = c > .48 && c < .74 ? .16 : -.06
        this.shadow(m)
        if (c >= STRUCK && this.beat(view, 'pick' + k, Math.floor(clock))) {
          const p = this.worldOf(view, k ? .34 : -.34, .5, -.48)
          this.fx.burst(p.x, p.y, p.z, Math.random() < .5 ? '#c58bff' : '#9fe8ff', 5, 2.4, { size: .15, gravity: 4, life: .45 })
        }
      })
      // The cart rolls along its rails; its goblin walks round it at each end.
      const t = time % 12
      let cx = -1.15, px = -1.9, pz = 1.15, face = Math.PI / 2, push = false
      if (t >= 1.5 && t < 5) { cx = -1.15 + 2.3 * smooth((t - 1.5) / 3.5); px = cx - .85; push = true }
      else if (t >= 5 && t < 7) {
        cx = 1.15
        const k = smooth((t - 5) / 2), angle = Math.PI * (1 - k)
        px = cx + .85 * Math.cos(angle); pz = 1.15 + .6 * Math.sin(angle)
        face = heading(Math.sin(angle), -Math.cos(angle) * .7)
      } else if (t >= 7 && t < 10.5) { cx = 1.15 - 2.3 * smooth((t - 7) / 3.5); px = cx + .85; face = -Math.PI / 2; push = true }
      else {
        cx = -1.15
        const k = smooth((t >= 10.5 ? t - 10.5 : t + 1.5) / 3), angle = Math.PI * k
        px = cx + .85 * Math.cos(angle); pz = 1.15 - .6 * Math.sin(angle)
        face = heading(-Math.sin(angle), -Math.cos(angle) * .8)
      }
      cart.position.x = cx
      cart.position.y = push ? Math.abs(Math.sin(time * 7)) * .02 : 0
      pusher.group.rotation.set(push ? .22 : 0, face, Math.sin(time * 8) * .08)
      this.put(pusher, px, Math.abs(Math.sin(time * 8)) * .06, pz)
      this.arm(pusher, push ? -1.3 : Math.sin(time * 8) * .5)
    },

    frogs: (view, time) => {
      const rest: { x: number; z: number; face: number; still: boolean }[] = []
      view.actors.forEach((frog, i) => {
        const route = FROG_ROUTES[i], period = 2.8 + i * .55, clock = time + i * 1.3
        const hop = Math.floor(clock / period), local = clock - hop * period
        const from = FROG_SPOTS[route[hop % 2]], toIndex = route[(hop + 1) % 2], to = FROG_SPOTS[toIndex]
        const face = heading(to[0] - from[0], to[1] - from[1]), g = frog.group, s = frog.size
        if (local < .5) {
          const k = local / .5
          this.put(frog, mix(from[0], to[0], k), Math.sin(Math.PI * k) * .75 + .07, mix(from[1], to[1], k))
          g.rotation.set(-.5 * Math.cos(Math.PI * k), face, 0)
          g.scale.set(s, s * 1.15, s * 1.1)
        } else {
          // A squash as it lands; then its throat pumps, and now and then it croaks.
          const land = Math.max(0, 1 - (local - .5) / .2), croak = Math.sin(time * 9 + i * 2) > .9 ? .14 : 0
          this.put(frog, to[0], .07, to[1])
          g.rotation.set(0, face + (local > 1.3 ? Math.PI * .5 * smooth((local - 1.3) / .4) * (i % 2 ? 1 : -1) : 0), 0)
          g.scale.set(s * (1 + land * .18 + croak * .5), s * (1 - land * .3 + croak), s)
          if (this.beat(view, 'land' + i, hop) && toIndex < 3) {
            const p = this.worldOf(view, to[0], .06, to[1])
            this.fx.ring(p.x, p.z, .25, .9, '#d8f2ff', .5)
          }
        }
        rest[i] = { x: to[0], z: to[1], face: g.rotation.y, still: local > 1.8 }
      })
      const fly = view.props.find(p => p.userData.fly)!, tongue = view.props.find(p => p.userData.tongue)!
      const t = time % 7
      const fx = Math.sin(time * 1.3) * 1.1, fz = Math.cos(time * 1.9) * .8, fy = .65 + Math.sin(time * 3.1) * .16
      fly.visible = t < 5.2
      fly.position.set(fx + Math.sin(time * 23) * .03, fy, fz)
      tongue.visible = false
      if (t > 4.95 && t < 5.35) {
        // The nearest frog at rest snaps the fly out of the air.
        const catcher = view.beats.get('catcher') ?? 0
        const r = rest[catcher]
        const k = Math.sin((t - 4.95) / .4 * Math.PI)
        const y = .07 + .13 * view.actors[catcher].size, length = Math.hypot(fx - r.x, fy - y, fz - r.z)
        view.actors[catcher].group.rotation.y = heading(fx - r.x, fz - r.z)
        tongue.visible = true
        tongue.position.set(r.x, y, r.z)
        tongue.rotation.order = 'YXZ'
        tongue.rotation.set(-Math.atan2(fy - y, Math.hypot(fx - r.x, fz - r.z)), heading(fx - r.x, fz - r.z), 0)
        tongue.scale.z = Math.max(.01, length * k)
      } else {
        let best = 0, near = Infinity
        rest.forEach((r, i) => { const d = Math.hypot(r.x - fx, r.z - fz) + (r.still ? 0 : 5); if (d < near) { near = d; best = i } })
        view.beats.set('catcher', best)
      }
      for (const p of view.props) if (p.userData.sway !== undefined) p.rotation.set(0, 0, (p.userData.sway % 2 ? 1 : -1) * .1 + Math.sin(time * 1.2 + p.userData.sway) * .07)
    },

    goats: (view, time, dt) => {
      const [climber, a, b, kid] = view.actors
      // One goat climbs from ledge to ledge, looks out from the summit and comes down again.
      const ground: V3 = [1.55, 0, .3]
      const stops: [V3, number][] = [[ground, 2.6], [LEDGES[0], 1.3], [LEDGES[1], 1.6], [LEDGES[2], 4], [LEDGES[1], 1.2], [LEDGES[0], 1.2]]
      let t = time % stops.reduce((s, [, d]) => s + d, 0), i = 0
      while (t >= stops[i][1]) t -= stops[i++][1]
      const from = stops[(i + stops.length - 1) % stops.length][0], to = stops[i][0]
      const HOP = .55
      let nod = .1
      if (t < HOP) {
        const k = t / HOP, up = Math.max(0, to[1] - from[1])
        climber.group.rotation.x = -Math.cos(k * Math.PI) * .45
        this.turn(climber, heading(to[0] - from[0], to[2] - from[2]), dt * 14)
        this.put(climber, mix(from[0], to[0], k), mix(from[1], to[1], k) + Math.sin(Math.PI * k) * (.35 + up * .4), mix(from[2], to[2], k), k < .5 ? from[1] : to[1])
        nod = -.2
        if (this.beat(view, 'hop', i)) this.spray(view, from[0], from[1] + .08, from[2], '#b0a898', 4, 1.4)
      } else {
        climber.group.rotation.x *= Math.max(0, 1 - dt * 12)
        this.put(climber, to[0], to[1], to[2], to[1])
        if (i === 3) { this.turn(climber, .4 + Math.sin(time * .8) * .7, dt * 4); nod = t > 1.6 && t < 2.8 ? -.3 + Math.sin(t * 22) * .05 : 0 }
        else if (i === 0) { this.turn(climber, -.6, dt * 3); nod = .7 + Math.sin(time * 5) * .07 }
        else this.turn(climber, heading(stops[(i + 1) % stops.length][0][0] - to[0], stops[(i + 1) % stops.length][0][2] - to[2]), dt * 5)
      }
      if (climber.limb) climber.limb.rotation.x += (nod - climber.limb.rotation.x) * Math.min(1, dt * 9)

      // Two rams settle an argument in front: they rear, charge and lock horns, twice in a row.
      const r = time % 8, mid = -.65, z = 1.2
      const duel = r > 2.4 && r < 6.2, c = duel ? (r - 2.4) % 1.9 : 0, n = Math.floor(time / 8) * 2 + Math.floor((r - 2.4) / 1.9)
      ;[a, b].forEach((g, side) => {
        const dir = side ? 1 : -1
        let off = .85, y = 0, pitch = 0, head = .75 + Math.sin(time * 4.4 + side) * .08
        if (duel) {
          if (c < .7) { off = mix(.75, 1.12, smooth(c / .7)); head = .1 }
          else if (c < 1.05) { const k = (c - .7) / .35; off = 1.12; pitch = -.55 * Math.sin(k * Math.PI * .5); y = .1 * k; head = .45 * k }
          else if (c < 1.2) { const k = (c - 1.05) / .15; off = mix(1.12, .68, k); pitch = -.55 * (1 - k); y = .1 * (1 - k); head = .45 }
          else { const k = (c - 1.2) / .7; off = .68 + Math.sin(k * Math.PI) * .06 + Math.sin(c * 60) * .015 * (1 - k); head = .45 }
        }
        this.put(g, mid + dir * off, y, z)
        g.group.rotation.set(pitch, -dir * Math.PI / 2, 0)
        if (g.limb) g.limb.rotation.x += (head - g.limb.rotation.x) * Math.min(1, dt * 14)
      })
      if (duel && c >= 1.2 && this.beat(view, 'clash', n)) {
        this.spray(view, mid, .75, z, '#fff3c4', 6, 2.6, false)
        this.spray(view, mid, .1, z, '#a89a80', 8, 1.8)
      }
      // The kid bounds about for the joy of it.
      const kt = time * .5, angle = kt % (Math.PI * 2), hop = Math.abs(Math.sin(time * 4.6))
      this.put(kid, 1.3 + Math.sin(angle) * .26, hop * .3, 1.3 + Math.cos(angle) * .2)
      kid.group.rotation.set(-Math.cos(time * 9.2) * .2, heading(Math.cos(angle) * .26, -Math.sin(angle) * .2), 0)
    },

    monkeys: (view, time, dt) => {
      const [thrower, swinger, catcher] = view.actors, fruit = view.props.find(p => p.userData.fruit)!
      // One hangs by a hand from the branch and swings.
      const swing = Math.sin(time * 2.3) * (.32 + .14 * Math.sin(time * .37)), s = swinger.size
      const px = .72, hang = .715 * s, hand = .19 * s
      swinger.group.rotation.set(0, .15 * Math.sin(time * 1.1), swing)
      swinger.group.position.set(px + Math.sin(swing) * hang - hand * Math.cos(swing), BRANCH_Y - Math.cos(swing) * hang - hand * Math.sin(swing), BRANCH_Z)
      swinger.shade.visible = false
      this.arm(swinger, Math.PI)
      // Another throws bananas to a friend below, who jumps for them.
      const t = time % 6, ground = catcher.group
      const hx = 1.35, hy = BRANCH_Y + .75, hz = BRANCH_Z + .2, cx = -.5, cz = 1.15
      let armA = -.4 + Math.sin(time * 1.5) * .1, armC = -.3, y = 0, pitch = 0, squash = 1
      fruit.visible = true
      if (t < 1.4) {
        armA = -2.7 + Math.sin(t * 9) * .15
        fruit.position.set(hx, hy, hz)
        // The one below waves its arm: here, here!
        armC = -2.7 + Math.sin(t * 13) * .35
        y = Math.abs(Math.sin(t * 6.5)) * .1
      } else if (t < 2.15) {
        const k = (t - 1.4) / .75
        armA = -2.7 + 2 * smooth(k * 2.4)
        fruit.position.set(mix(hx, cx + .2, k), mix(hy, 1.4, k) + Math.sin(k * Math.PI) * .45, mix(hz, cz, k))
        fruit.rotation.z = k * 9
        armC = -2.8
        y = k > .55 ? Math.sin((k - .55) / .45 * Math.PI * .5) * .42 : 0
        squash = k > .35 && k < .55 ? .88 : 1
      } else if (t < 2.4) {
        const k = (t - 2.15) / .25
        y = .42 * (1 - k * k)
        armC = -2.8
        fruit.position.set(cx + .2, 1.4 - .42 * k * k, cz)
      } else if (t < 4.6) {
        // Lunch, in quick bites.
        armC = -2.1 + Math.sin(t * 15) * .18
        const k = (t - 2.4) / 2.2
        fruit.visible = k < .8
        fruit.position.set(cx + .24, .82, cz + .08)
        fruit.scale.setScalar(1 - k * .7)
        if (fruit.visible && this.beat(view, 'bite', Math.floor(time * 3))) this.spray(view, cx + .15, .85, cz + .15, '#ffe27a', 2, 1)
      } else {
        // A somersault says thank you.
        const k = Math.min(1, (t - 4.6) / .7)
        y = Math.sin(k * Math.PI) * .75
        pitch = -Math.PI * 2 * smooth(k)
        fruit.visible = false
        fruit.scale.setScalar(1)
      }
      this.arm(thrower, armA)
      thrower.group.rotation.set(Math.sin(time * 1.8) * .06, .35 + (t < 2.2 ? -.75 : Math.sin(time * .9) * .5), 0)
      thrower.shade.visible = false
      this.arm(catcher, armC)
      // Turning over happens about the middle of the body, not the feet.
      const half = .38 * catcher.size
      ground.rotation.set(pitch, t < 2.4 ? heading(hx - cx, hz - cz) : .3, 0)
      ground.scale.set(catcher.size / Math.sqrt(squash), catcher.size * squash, catcher.size / Math.sqrt(squash))
      this.put(catcher, cx, y + half - Math.cos(pitch) * half, cz)
      ground.position.z -= Math.sin(pitch) * half
      void dt
    },

    rockspirits: (view, time) => {
      const [chief, ...dancers] = view.actors
      const top = view.props[0].userData.top as number
      const t = time % 10, asleep = t > 6.6 && t < 9.4
      // They dance round their chief while stones float; when they sense a stranger they fold up and are only rocks.
      const fold = t > 6.4 && t < 6.7 ? (t - 6.4) / .3 : asleep ? 1 : t >= 9.4 && t < 9.65 ? 1 - (t - 9.4) / .25 : 0
      const wake = t >= 9.4, awake = 1 - fold
      const hop = Math.abs(Math.sin(time * 3.6))
      this.put(chief, 0, top + awake * Math.abs(Math.sin(time * 1.8)) * .12, -.35, top)
      chief.group.rotation.set(0, Math.sin(time * 1.2) * .5 * awake, Math.sin(time * 1.8) * .12 * awake)
      chief.group.scale.set(chief.size * (1 + fold * .15), chief.size * (1 - fold * .42), chief.size * (1 + fold * .15))
      this.arm(chief, mix(-.1, -2.6 + Math.sin(time * 3.6) * .4, awake))
      dancers.forEach((d, i) => {
        const side = i ? 1 : -1, round = time * .9
        const x = side * 1.15 + Math.sin(round) * .22 * awake, z = .85 + Math.cos(round * 2) * .12 * awake
        this.put(d, x, hop * .26 * awake, z)
        // A whole turn on every fourth hop.
        const beat = time * 3.6 / Math.PI, spin = Math.floor(beat) % 4 === 3 ? smooth(beat % 1) * Math.PI * 2 : 0
        d.group.rotation.set(0, -side * .5 + spin * awake * side, Math.sin(time * 3.6) * .16 * awake)
        d.group.scale.set(d.size * (1 + fold * .15), d.size * (1 - fold * .42), d.size * (1 + fold * .15))
        this.arm(d, mix(-.1, -1.9 - Math.sin(time * 7.2 + i) * .7, awake))
      })
      if (this.beat(view, 'fold', Math.floor(time / 10) * 4 + (asleep ? 1 : wake ? 2 : 0)) && (asleep || wake)) {
        for (const d of view.actors) this.spray(view, d.group.position.x, d.group.position.y + .2, d.group.position.z, '#a39d90', 5, wake ? 2.4 : 1.2)
      }
      view.props.slice(3).forEach((stone, i) => {
        const a = time * 1.1 + i * Math.PI / 3, r = .95 + (i % 2) * .22
        const y = top + .75 + Math.sin(time * 2 + i * 1.3) * .16
        const drop = asleep ? 1 - Math.min(1, (t - 6.6) / .3) ** 2 : wake ? smooth((t - 9.4) / .5) : 1
        stone.position.set(Math.sin(a) * r, Math.max(.08, y * drop), -.35 + Math.cos(a) * r * .8)
        // On the ground they lie where they fell.
        if (asleep) { const b = (time - t + 6.6) * 1.1 + i * Math.PI / 3; stone.position.x = Math.sin(b) * (r + .25); stone.position.z = -.3 + Math.cos(b) * (r + .25) * .8 }
        stone.rotation.set(time * 1.3 + i, time * .9, 0)
      })
    },

    prospector: (view, time) => {
      const digger = view.actors[0], lid = view.root.userData.lid as THREE.Object3D | undefined
      const t = time % 12, round = Math.floor(time / 12)
      const x = -.62, z = .55
      let open = 0, y = 0, lean = 0, swing = -.15, face = heading(1.2, -.5)
      if (t < 6) {
        const c = t % 1
        swing = stroke(c)
        lean = c > .48 && c < .8 ? .2 : -.05
        if (c >= STRUCK && this.beat(view, 'dig', round * 10 + Math.floor(t))) this.spray(view, .15, .15, .25, '#9a7a4e', 8, 2.6)
      } else if (t < 7) {
        // Clunk. Something down there is not a stone.
        lean = .35 * smooth((t - 6) / .4)
        swing = -.5
      } else if (t < 10.6) {
        open = smooth((t - 7) / .45)
        y = Math.abs(Math.sin((t - 7) * 5.2)) * .38
        swing = -2.8 + Math.sin(t * 12) * .3
        face += Math.sin((t - 7) * 2.6) * .8
        if (this.beat(view, 'shine', Math.floor(time * 9))) {
          const p = this.worldOf(view, .52 + (Math.random() - .5) * .4, .55, -.05 + (Math.random() - .5) * .3)
          this.fx.particle({ x: p.x, y: p.y, z: p.z, vx: (Math.random() - .5) * .8, vy: 1.6 + Math.random(), vz: (Math.random() - .5) * .8, life: .9, size: .24, endSize: .04, color: Math.random() < .7 ? '#ffd84a' : '#fff6c8', gravity: 1.6 })
        }
        if (this.beat(view, 'found', round)) {
          const p = this.worldOf(view, .5, .1, 0)
          this.fx.ring(p.x, p.z, .2, 1.5, '#ffd84a', .6, .9)
        }
      } else open = 1 - smooth((t - 10.6) / .5)
      if (lid) lid.rotation.x = -1.83 * open
      digger.group.rotation.set(lean, face, 0)
      this.put(digger, x, y, z)
      this.arm(digger, swing)
    },

    herbalist: (view, time, dt) => {
      const picker = view.actors[0], patches = view.props.filter(p => p.userData.herb), fly = view.props.find(p => p.userData.butterfly)!
      const step = 3.4, n = Math.floor(time / step), t = time - n * step
      const spot = (i: number): [number, number] => { const [x, z] = HERBS[((i % HERBS.length) + HERBS.length) % HERBS.length]; return [x - .42, z + .3] }
      const [fx, fz] = spot(n * 2), [tx, tz] = spot((n + 1) * 2), target = patches[((n + 1) * 2) % HERBS.length]
      let lean = 0, arm = Math.sin(time * 7) * .35, y = 0, x = tx, z = tz
      if (t < 1.5) {
        const k = smooth(t / 1.5)
        x = mix(fx, tx, k); z = mix(fz, tz, k)
        y = Math.abs(Math.sin(time * 7)) * .05
        this.turn(picker, heading(tx - fx, tz - fz), dt * 8)
      } else {
        this.turn(picker, heading(.42, -.3), dt * 9)
        const k = (t - 1.5) / 1.9
        lean = k < .55 ? .55 * smooth(k / .25) : .55 * (1 - smooth((k - .55) / .2))
        // Down to the stems, then over the shoulder into the basket.
        arm = k < .5 ? -.9 : k < .75 ? -.9 - 1.9 * smooth((k - .5) / .25) : -2.8 + 2.6 * smooth((k - .75) / .25)
        if (k > .5 && this.beat(view, 'pick', n)) {
          target.userData.cut = 1
          this.spray(view, target.position.x, .35, target.position.z, HERBS[patches.indexOf(target)][2], 6, 1.6)
        }
      }
      picker.group.rotation.x = lean
      picker.group.rotation.z = t < 1.5 ? Math.sin(time * 7) * .06 : 0
      this.put(picker, x, y, z)
      this.arm(picker, arm)
      patches.forEach((p, i) => {
        p.userData.cut = Math.max(0, (p.userData.cut ?? 0) - dt / 9)
        const grown = 1 - .85 * p.userData.cut ** 2
        p.scale.set(.6 + .4 * grown, grown, .6 + .4 * grown)
        p.rotation.z = Math.sin(time * 1.6 + i) * .05
      })
      fly.position.set(x + Math.sin(time * 1.7) * .5, 1.45 + Math.sin(time * 2.9) * .2, z + Math.cos(time * 1.3) * .45)
      fly.rotation.y = time * 1.7
      fly.children.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * Math.abs(Math.sin(time * 14)) * 1.1 })
    },
  }
}

/** The penguins' round: from the back of the queue up the block of ice, into the pool, out again and home on the belly. */
const DIVE = {
  queue: [-1.15, 0, -1.4] as V3, foot: [-2, 0, -.3] as V3, block: [-1.38, 0, -.02] as V3, top: [-1.12, .5, -.02] as V3,
  face: Math.PI / 2, entry: [-.4, 0, -.02] as V3,
  /** Angles about the pond's middle between which they swim, round by the front. */
  swim: [-Math.PI / 2, 1.9] as [number, number],
  slide: [1.6, 0, -1.3] as V3,
}
