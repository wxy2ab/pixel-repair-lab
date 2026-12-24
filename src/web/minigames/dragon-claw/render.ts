// The battlefield on screen: a fixed, tilted camera over real 3D buildings, thousands of cut-out soldiers and all the
// fire in between. It only reads the simulation, never changes it.
import * as THREE from 'three'
import { BREATH, Flyer, Loong } from './dragons'
import { aidById, buildById, resortById, UNITS } from './content'
import { bastionParts, coreParts, crown, dressed, DRIFTS, GROWTH, GUARD_AT, guardParts, HALO, haloParts, LIFE, MUZZLE, ORB, orbHeight, RIDERS, STEP_UP, type Drift } from './buildings'
import { towerX, type Battle, type Fx, type Struct } from './engine'
import { Effects, TEAM } from './fx'
import { buildGround, shore, type Ground } from './ground'
import { Kit, paintMaterial, type Shapes } from './kit'
import { H, W } from './maps'
import { artById } from './paths'
import { SCHOOLS } from './schools'
import { Army, TILT } from './sprites'
import { ELEMENT, Spectacle, type Element, type Tail } from './vfx'
import { readRegalia, regaliaParts } from './wardrobe'

type RGB = readonly [number, number, number]
export interface Insets { top: number; right: number; bottom: number; left: number }
interface Look { id: number; struct: Struct; group: THREE.Group; level: number; born: number; hit: number; heat: { value: number }; material: THREE.MeshLambertMaterial; flyer?: Flyer; loong?: Loong; wing?: Flyer[]; orb?: THREE.Mesh; smoke: number; hp: number
  /** Runs a little differently for every building, so no two move in step. */
  time: { value: number }; phase: number
  /** What rises from it: its own smoke and the lights of its direction. */
  drifts?: readonly Drift[]
  /** How many of the wingmen have been sent out so far. */
  sent?: number
  /** Crystals adrift around a core. */
  halo?: [THREE.Mesh, THREE.Mesh]
  /** How much bigger than a fresh building it stands. */
  size: number
  /** Grade of the tower beside it, 0 for none. */
  tower: number
  /** Counts down after a squad has left or a shot was fired. */
  pop: number }
interface Missile { mesh: THREE.Mesh; from: THREE.Vector3; to: THREE.Vector3; arc: number; born: number; life: number; tone: RGB; look: string; element: Element; tail: Tail | null
  /** Radius of the burst it makes by itself where it lands; 0 when the battle reports the hit. */
  bang: number }
const GOLD: RGB = [1, .8, .3], DUST: RGB = [.55, .5, .44], DARK: RGB = [.2, .18, .2], FIRE: RGB = [1, .5, .12], ICE: RGB = [.7, .93, 1]
/** What buildings of either side are made of, for the pieces that fly when they fall. */
const BRICKS: readonly [readonly RGB[], readonly RGB[]] = [[[.56, .58, .64], [.44, .46, .52], [.42, .32, .22], [.22, .38, .68]], [[.5, .46, .48], [.38, .34, .36], [.34, .25, .2], [.6, .18, .14]]]
/** The element each side calls upon, and the colour of its lightning. */
const OWN: readonly [Element, Element] = ['storm', 'fire'], VOLT: RGB = [.42, .74, 1]
const BARS = 64

/** A shot, a spell or a core reports its own hit; the plain blast at the same spot would only burn it out to white. */
export function shown(events: readonly Fx[]) {
  const told = new Set<string>()
  for (const { k, x, y } of events) if (k === 'impact' || k === 'cast' || k === 'turret' || k === 'tower') told.add(x + ' ' + y)
  return events.filter(({ k, x, y }) => k !== 'blast' || !told.has(x + ' ' + y))
}
/** Where a wrath from `side` comes down. When a general gives the order the battle has moved on before the picture hears of it, so the fallen count too. */
export function struckBy(battle: Battle, side: number) {
  const spots = battle.fx.filter(e => e.k === 'die' && e.side !== side).map((e): readonly [number, number] => [e.x, e.y])
  for (let i = 0; i < battle.top; i++) if (battle.alive[i] && battle.side[i] !== side) spots.push([battle.x[i], battle.y[i]])
  return spots
}

export class BattleView {
  readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 260)
  private readonly kit: Kit
  private readonly army: Army
  private readonly wear = readRegalia()
  readonly fx = new Effects()
  readonly vfx: Spectacle
  private readonly ground: Ground
  private readonly sun: THREE.DirectionalLight; private readonly sky: THREE.HemisphereLight
  private readonly paint = paintMaterial()
  private readonly looks = new Map<number, Look>()
  private readonly ruins = new Map<string, THREE.Mesh>()
  private readonly missiles: Missile[] = []
  private readonly crossings: Loong[] = []
  private readonly trash: { dispose(): void }[] = []
  private readonly bars: { mesh: THREE.InstancedMesh; info: THREE.InstancedBufferAttribute; tone: THREE.InstancedBufferAttribute }
  private readonly reach: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>; private readonly target: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>; private readonly chosen: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>
  private width = 1; private height = 1; private insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 }
  /** CSS pixels per metre, and the middle of the picture in screen metres. */
  private scale = 10; private base = 10; private cx = 0; private cy = 0
  private readonly right = new THREE.Vector3(1, 0, 0); private readonly up = new THREE.Vector3()
  private turn = 0
  private zoom = 1; private panX = 0; private panY = 0
  private shake = 0; private night = 0
  private pending = true; private frames = 0
  /** How far the crystals of each core have turned. */
  private readonly halo = [0, 1]
  private shadowsDirty = true
  private slowFrames = 0; private ratio: number
  /** Changes whenever the projection does, so overlays know when to move. */
  revision = 0
  /** The field stands upright, own core at the bottom. */
  tall = false
  get calm() { return this.vfx.calm }
  set calm(on: boolean) { this.vfx.calm = this.fx.still = on }

  constructor(readonly canvas: HTMLCanvasElement, private readonly battle: Battle, shapes: Shapes, private readonly side: number, seed: number, lowQuality = false) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowQuality, powerPreference: 'high-performance' })
    this.ratio = Math.min(lowQuality ? 1 : 2, window.devicePixelRatio || 1)
    this.renderer.setPixelRatio(this.ratio)
    this.renderer.shadowMap.enabled = !lowQuality; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap; this.renderer.shadowMap.autoUpdate = false
    this.kit = new Kit(shapes)
    this.ground = buildGround(battle.field, this.kit, this.paint, seed)
    const { land } = this.ground
    this.scene.background = new THREE.Color(land.sky)
    this.sun = new THREE.DirectionalLight(land.sun, land.sunPower)
    this.sun.position.set(W / 2 - 34, 62, H / 2 + 26); this.sun.target.position.set(W / 2, 0, H / 2)
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -.0012; this.sun.shadow.normalBias = .05
    Object.assign(this.sun.shadow.camera, { left: -52, right: 52, top: 42, bottom: -42, near: 5, far: 160 })
    this.sky = new THREE.HemisphereLight(land.day, land.night, land.dayPower)
    this.scene.add(this.sun, this.sun.target, this.sky, this.ground.group, this.fx.group)
    this.vfx = new Spectacle(this.scene, this.camera)
    if (lowQuality) this.fx.richness = this.vfx.richness = .45
    this.army = new Army(this.renderer, this.kit, side, this.wear.armor)
    this.scene.add(this.army.group)
    // ---- health bars and level marks
    const info = new THREE.InstancedBufferAttribute(new Float32Array(BARS * 4), 4), tone = new THREE.InstancedBufferAttribute(new Float32Array(BARS * 4), 4)
    const plate = new THREE.PlaneGeometry(1, 1)
    plate.setAttribute('info', info); plate.setAttribute('tone', tone)
    const barPaint = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false,
      vertexShader: `attribute vec4 info; attribute vec4 tone; varying vec2 vUv; varying vec4 vTone; varying float vFill; varying float vLevel;
        void main() { vUv = uv; vTone = tone; vFill = info.w; vLevel = tone.a;
          vec4 at = viewMatrix * vec4(info.xyz, 1.); at.xy += position.xy * vec2(instanceMatrix[0][0], instanceMatrix[1][1]); gl_Position = projectionMatrix * at; }`,
      fragmentShader: `varying vec2 vUv; varying vec4 vTone; varying float vFill; varying float vLevel;
        void main() {
          if (vUv.y > .45) {
            float level = vLevel; if (level < 1.5) discard;
            float x = vUv.x * 9. - 4.5 + level * .5, k = floor(x); if (k < 0. || k >= level) discard;
            vec2 p = abs(vec2(fract(x) - .5, (vUv.y - .74) / .26 * .5)); if (p.x + p.y > .44) discard;
            gl_FragColor = vec4(p.x + p.y > .3 ? vec3(.35, .2, .05) : vec3(1., .82, .35), 1.); return;
          }
          vec2 p = vec2(vUv.x, vUv.y / .45);
          bool rim = p.x < .025 || p.x > .975 || p.y < .16 || p.y > .84;
          if (rim) { gl_FragColor = vec4(.05, .05, .09, .85); return; }
          float x = (p.x - .025) / .95; vec3 c = x < vFill ? vTone.rgb * (p.y > .5 ? 1.12 : .9) : vec3(.16, .14, .18);
          gl_FragColor = vec4(c, 1.);
        }` })
    const barMesh = new THREE.InstancedMesh(plate, barPaint, BARS)
    barMesh.frustumCulled = false; barMesh.renderOrder = 9; barMesh.count = 0
    this.bars = { mesh: barMesh, info, tone }
    this.scene.add(barMesh)
    const ring = (inner: number, color: string, opacity: number) => {
      const mesh = new THREE.Mesh(new THREE.RingGeometry(inner, 1, 72).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide }))
      mesh.visible = false; mesh.renderOrder = 5; mesh.position.y = .1
      this.scene.add(mesh); this.trash.push(mesh.geometry, mesh.material)
      return mesh
    }
    this.reach = ring(.985, '#ffffff', .5); this.target = ring(.9, '#ffdf6b', .9); this.chosen = ring(.86, '#ffe9a0', .95)
    this.trash.push(plate, barPaint, barMesh, this.paint)
    canvas.addEventListener('webglcontextrestored', () => { this.army.rebake(); this.shadowsDirty = true })
    battle.drawing = true
    this.furnish()
    this.army.sync(battle)
  }

  // ---- camera ---------------------------------------------------------------------------
  resize(width: number, height: number, insets: Insets) {
    this.width = Math.max(1, width); this.height = Math.max(1, height); this.insets = insets
    this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(this.width, this.height, false)
    // On a tall screen the field stands upright with the player's own core at the bottom.
    const tall = this.width - insets.left - insets.right < (this.height - insets.top - insets.bottom) * .95
    this.tall = tall; this.turn = tall ? this.side ? -Math.PI / 2 : Math.PI / 2 : 0
    this.army.turn = this.turn
    const s = Math.sin(this.turn), c = Math.cos(this.turn), look = new THREE.Vector3(s * Math.cos(TILT), -Math.sin(TILT), -c * Math.cos(TILT))
    this.right.set(c, 0, s); this.up.crossVectors(this.right, look).normalize()
    this.camera.position.set(W / 2, 0, H / 2).addScaledVector(look, -110)
    this.camera.up.set(0, 1, 0); this.camera.lookAt(W / 2, 0, H / 2); this.camera.updateMatrixWorld()
    const across = tall ? H + 3 : W + 4, deep = (tall ? W + 3 : H + 2) * Math.sin(TILT) + 2.2
    this.base = Math.min((this.width - insets.left - insets.right) / across, (this.height - insets.top - insets.bottom) / deep)
    this.army.enlarge = this.base < 9.5 ? 1.22 : this.base < 13 ? 1.1 : 1
    this.frameUp()
  }
  private frameUp() {
    const { insets } = this
    this.scale = this.base * this.zoom
    const reachX = Math.max(0, (this.zoom - 1) * (this.width - insets.left - insets.right) / 2 / this.scale + (this.zoom > 1 ? 3 : 0)), reachY = Math.max(0, (this.zoom - 1) * (this.height - insets.top - insets.bottom) / 2 / this.scale + (this.zoom > 1 ? 3 : 0))
    this.panX = Math.max(-reachX, Math.min(reachX, this.panX)); this.panY = Math.max(-reachY, Math.min(reachY, this.panY))
    // The middle of the free area shows the middle of the field.
    this.cx = this.panX - (insets.left - insets.right) / 2 / this.scale
    this.cy = this.panY + (insets.top - insets.bottom) / 2 / this.scale + .8
    this.revision++
  }
  zoomTo(zoom: number, atX = this.width / 2, atY = this.height / 2) {
    const before = [(atX - this.width / 2) / this.scale, -(atY - this.height / 2) / this.scale]
    this.zoom = Math.max(1, Math.min(3.2, zoom))
    const scale = this.base * this.zoom
    this.panX += before[0] - (atX - this.width / 2) / scale; this.panY += before[1] + (atY - this.height / 2) / scale
    this.frameUp()
  }
  get zoomed() { return this.zoom }
  pan(dx: number, dy: number) { this.panX -= dx / this.scale; this.panY += dy / this.scale; this.frameUp() }
  /** Screen position of a point in CSS pixels. */
  project(x: number, y: number, high = 0): [number, number] {
    const dx = x - W / 2, dz = y - H / 2
    const u = dx * this.right.x + dz * this.right.z, v = dx * this.up.x + high * this.up.y + dz * this.up.z
    return [this.width / 2 + (u - this.cx) * this.scale, this.height / 2 - (v - this.cy) * this.scale]
  }
  /** Ground position under a screen point. */
  unproject(sx: number, sy: number): [number, number] {
    const u = (sx - this.width / 2) / this.scale + this.cx, v = -(sy - this.height / 2) / this.scale + this.cy
    // `up` flattened onto the ground is foreshortened by the tilt.
    const fx = this.up.x / Math.sin(TILT) ** 2, fz = this.up.z / Math.sin(TILT) ** 2
    return [W / 2 + u * this.right.x + v * fx, H / 2 + u * this.right.z + v * fz]
  }
  get metre() { return this.scale }

  showReach(at: { x: number; y: number; r: number } | null) { this.reach.visible = !!at && at.r < 40; if (at) { this.reach.position.set(at.x, .1, at.y); this.reach.scale.setScalar(at.r) } }
  showTarget(at: { x: number; y: number; r: number } | null) { this.target.visible = !!at; if (at) { this.target.position.set(at.x, .12, at.y); this.target.scale.setScalar(at.r) } }
  showChosen(at: { x: number; y: number; r: number } | null) { this.chosen.visible = !!at; if (at) { this.chosen.position.set(at.x, .11, at.y); this.chosen.scale.setScalar(at.r) } }

  // ---- buildings ------------------------------------------------------------------------
  private furnish() {
    const { battle } = this, seen = new Set<number>()
    for (const struct of battle.structs) {
      seen.add(struct.id)
      const look = this.looks.get(struct.id)
      if (!look) this.erect(struct)
      else if (look.level !== struct.level || look.tower !== this.towerOf(struct)) { this.shape(look); look.born = this.fx.now - .18 }
    }
    for (const [id, look] of this.looks) if (!seen.has(id) || !look.struct.alive) this.clear(look)
    for (const side of [0, 1] as const) for (const slot of battle.slots[side]) {
      const key = side + ':' + slot.index, ruin = this.ruins.get(key)
      if (slot.ruin && !slot.struct && !ruin) {
        const mesh = new THREE.Mesh(this.kit.build([{ m: 'wallbreach', s: .8, r: 20, dye: 'ruin', at: [0, 0, -.5] }, { m: 'rock', s: 1, dye: 'ruin', at: [1, 0, .8] }, { m: 'logs', s: 1.5, dye: 'ruin', at: [-.7, 0, 1], r: 50 }], 'ruin'), this.paint)
        mesh.position.set(slot.x, 0, slot.y); mesh.castShadow = true; mesh.receiveShadow = true
        this.scene.add(mesh); this.ruins.set(key, mesh); this.shadowsDirty = true
      } else if (ruin && (slot.struct || !slot.ruin)) { this.scene.remove(ruin); this.ruins.delete(key); this.shadowsDirty = true }
    }
  }
  private erect(struct: Struct) {
    const heat = { value: 0 }, time = { value: 0 }, look: Look = { id: struct.id, struct, group: new THREE.Group(), level: struct.level, born: this.fx.now - (this.battle.time < .2 ? 9 : 0), hit: 0, heat, material: paintMaterial({ heat, time }), smoke: 0, hp: struct.hp,
      time, phase: 5 + struct.id * 2.39 % 9, size: 1, tower: 0, pop: 0 }
    look.group.position.set(struct.x, 0, struct.y)
    this.looks.set(struct.id, look); this.scene.add(look.group)
    const rider = struct.def && RIDERS[struct.def.id], weapon = struct.def?.weapon
    const livery = struct.side === this.side ? this.wear.dragon : undefined
    if (rider) { look.flyer = new Flyer(this.kit, rider, struct.x, struct.y, struct.side, weapon!.look, this.paint, livery); this.scene.add(look.flyer.group) }
    if (weapon?.look === 'loong' || weapon?.look === 'emperor') { look.loong = new Loong(this.kit, struct.side ? 'crimson' : 'none', .95, { x: struct.x, z: struct.y }, weapon.look, this.paint, livery); this.scene.add(look.loong.group) }
    this.shape(look)
  }
  private towerOf(struct: Struct) {
    const own = this.battle.sides[struct.side]
    return struct.def && own.towers ? own.mods.guard > 2.3 ? 3 : own.mods.guard > 1.5 ? 2 : 1 : 0
  }
  /** Builds or rebuilds the mesh for the current level. */
  private shape(look: Look) {
    const { struct, group } = look
    look.level = struct.level
    group.clear()
    const add = (geometry: THREE.BufferGeometry) => {
      const mesh = new THREE.Mesh(geometry, look.material)
      mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh)
      return mesh
    }
    // Shadows are only drawn anew when something is built, so whoever walks about casts none.
    const enliven = (id: string) => {
      const parts = LIFE[id]?.(struct.level)
      if (parts?.length) add(this.kit.build(parts, 'life' + id + struct.level)).castShadow = false
    }
    if (struct.wall) {
      const { ax, ay, bx, by, kind } = struct.wall, dx = bx - ax, dy = by - ay, length = Math.hypot(dx, dy)
      const mesh = kind === 'gate' ? add(this.kit.build([{ m: 'greatgate', s: [1, .66, .72], dye: 'red' }], 'gate')) : add(this.kit.build([{ m: 'citywall', s: [1, 1.05, 1.25], dye: 'red' }, { m: 'citywalltower', s: [.78, .95, .95], dye: 'red', at: [-2, 0, 0] }], 'wall'))
      mesh.scale.x = length / (kind === 'gate' ? 6 : 4); group.rotation.y = Math.atan2(-dy, dx)
    } else if (struct.kind === 'core') {
      const parts = coreParts(struct.side, struct.level)
      if (struct.side === this.side) parts.push(...regaliaParts(this.wear, struct.side, true))
      add(this.kit.build(parts, 'core' + struct.side + struct.level))
      look.orb = new THREE.Mesh(this.kit.build(ORB(struct.side, struct.level), 'orb' + struct.side + struct.level), look.material)
      look.orb.position.y = orbHeight(struct.level); group.add(look.orb)
      const crystals = (name: 'ring' | 'crown') => {
        const spec = HALO[name](struct.level), mesh = new THREE.Mesh(this.kit.build(haloParts(struct.side, spec), name + struct.side + struct.level), look.material)
        mesh.position.y = spec.y; group.add(mesh)
        return mesh
      }
      look.halo = [crystals('ring'), crystals('crown')]
      enliven('core' + struct.side)
    } else if (struct.kind === 'bastion') {
      look.size = GROWTH[struct.level - 1]
      add(this.kit.build(bastionParts(struct.side, struct.level), 'bastion' + struct.side + struct.level))
    } else {
      look.size = GROWTH[struct.level - 1]
      const lift = STEP_UP(struct.level), school = struct.path?.school
      const parts = dressed(struct.def!.id, struct.side, struct.level, school)
      if (struct.side === this.side) parts.push(...regaliaParts(this.wear, struct.side, false))
      add(this.kit.build(parts, struct.def!.id + struct.level + (school ?? '')))
      enliven(struct.def!.id)
      if (school) add(this.kit.build(crown(school), 'crown' + school)).castShadow = false
      look.flyer?.grow(look.size, lift * look.size, this.kit, struct.level, school)
      look.loong?.grow(this.kit, struct.level, school)
      this.muster(look)
      look.drifts = undefined
      if (struct.def!.id === 'guild') { const sails = add(this.kit.build([{ m: 'windmill', j: ['sails'], dye: 'blue', s: .82 }], 'sails')); sails.position.set(Math.sin(.35) * .86, 3.03, Math.cos(.35) * .86); sails.rotation.y = .35; look.orb = sails }
      look.tower = this.towerOf(struct)
      if (look.tower) {
        const guard = add(this.kit.build(guardParts(struct.side, look.tower), 'guard' + struct.side + look.tower))
        // It keeps its own size and stands clear of the base.
        guard.position.set((towerX(struct) - struct.x) / look.size, 0, GUARD_AT.z / look.size); guard.scale.setScalar(1 / look.size)
      }
    }
    this.shadowsDirty = true
  }
  /** A nest that sends several dragons at once shows them all. */
  private muster(look: Look) {
    const { struct } = look, want = Math.round(struct.arms?.twin ?? 0), rider = RIDERS[struct.def!.id]
    if (!look.flyer || !rider) return
    look.wing ??= []
    for (let n = look.wing.length; n < want; n++) {
      const flyer = new Flyer(this.kit, { ...rider, s: rider.s * .62, seat: [n % 2 ? -2.1 : 2.1, 1.9 + n * .5, -.9 - n * .3] }, struct.x, struct.y, struct.side, struct.def!.weapon!.look, this.paint, struct.side === this.side ? this.wear.dragon : undefined)
      flyer.grow(look.size, STEP_UP(struct.level) * look.size, this.kit, struct.level, struct.path?.school)
      look.wing.push(flyer); this.scene.add(flyer.group)
    }
  }
  private clear(look: Look) {
    for (const flyer of look.wing ?? []) { this.scene.remove(flyer.group); flyer.dispose() }
    this.scene.remove(look.group); look.material.dispose()
    if (look.flyer) { this.scene.remove(look.flyer.group); look.flyer.dispose() }
    if (look.loong) { this.scene.remove(look.loong.group); look.loong.dispose() }
    this.looks.delete(look.id); this.shadowsDirty = true
  }
  private throwRock(look: string, x: number, y: number, z: number, tx: number, tz: number, seconds: number, arc: number, size: number, tone: RGB, bang = 0) {
    const spear = look === 'bolt', key = spear ? 'spear' : 'boulder'
    let missile = this.missiles.find(m => !m.mesh.visible && m.look === key)
    if (!missile) {
      const geometry = spear ? this.kit.build([{ m: 'standard', j: ['root'], s: [.8, 1.1, .8], tilt: [90, 0] }], 'spear') : this.kit.build([{ m: 'lavarock', s: 1, at: [0, -.4, 0] }], 'boulder')
      missile = { mesh: new THREE.Mesh(geometry, this.paint), from: new THREE.Vector3(), to: new THREE.Vector3(), arc: 0, born: 0, life: 1, tone, look: key, element: 'fire', tail: null, bang }
      this.scene.add(missile.mesh); this.missiles.push(missile)
    }
    missile.mesh.visible = true; missile.mesh.scale.setScalar(size); missile.from.set(x, y, z); missile.to.set(tx, .4, tz)
    missile.mesh.position.copy(missile.from); missile.tail?.end()
    const element: Element = spear ? 'storm' : 'fire'
    Object.assign(missile, { arc, born: this.fx.now, life: seconds, tone, element, bang, tail: this.vfx.tail(x, y, z, element, spear ? .75 : 1.25 * size) })
  }

  // ---- what just happened -----------------------------------------------------------------
  /** Call after every step of the simulation. */
  stepped() {
    const { battle, fx, vfx } = this, { calm } = this
    const crowded = battle.fx.length > 90 ? .5 : 1
    let marks = crowded < 1 ? 1 : 3
    for (const event of shown(battle.fx)) {
      const { k, x, y, side, a, b, id, n } = event
      const team = TEAM[side === 1 ? 1 : 0], own = OWN[side === 1 ? 1 : 0]
      const award = side !== this.side && k === 'die' ? this.wear.kill
        : side === this.side && (k === 'impact' || k === 'slam' || k === 'turret') ? this.wear.strike : undefined
      if (!calm && award && marks-- > 0) {
        vfx.embers(x, .8, y, award.element, award.cut ? 10 : 5, 1)
        if (k === 'die') vfx.pillar(x, y, .6, award.element, 4, .5)
        else vfx.gather(x, y, 2.2, award.element, 7)
      }
      if (k === 'die') {
        const def = UNITS[a], big = def.r > .7, high = def.armor === 'air' ? 3 : .7
        if (big) {
          fx.shards(x, 1.4, y, 10, side ? [.75, .35, .2] : [.62, .66, .75], 4.5, .5, .8); fx.smoke(x, .6, y, 5, DUST, 1.6, 2.2); this.scar('splat', x, y, 1.4, [.12, .1, .12], 9)
          fx.chunks(x, 1.4, y, 9, side ? [[.3, .2, .18], [.6, .26, .1]] : [[.62, .66, .75], [.48, .52, .62]], 5, .45, 2, .5); vfx.puff(x, y, 6, 1.4)
        } else {
          fx.shards(x, high, y, 3.4 * crowded, team, 2.6, .27, .5); fx.glow(x, high, y, .9 * crowded, team, .5, 1.15, .32)
          if (Math.random() < .18) this.scar('splat', x, y, .5 + Math.random() * .4, side ? [.24, .07, .06] : [.07, .11, .22], 7)
        }
      } else if (k === 'shot') {
        const from = UNITS[n], air = from.armor === 'air' ? 3 : .85, d = Math.hypot(a - x, b - y)
        fx.dart(x, air, y, a + Math.random() * .5 - .25, .6, b + Math.random() * .5 - .25, side ? [1, .62, .3] : [.62, .86, 1], .1 + d * .035, d * .1)
      } else if (k === 'blast') this.explode(x, y, a, side ? FIRE : [.45, .75, 1], a > 3 ? 1 : .55, own)
      else if (k === 'launch') this.launch(event)
      else if (k === 'twin') {
        const look = this.looks.get(n), wing = look?.wing, weapon = look?.struct.arms
        if (wing?.length) { look!.sent = (look!.sent ?? 0) + 1; wing[look!.sent % wing.length].launch(fx.now, a, b, weapon!.flight, weapon!.cooldown) } else this.launch(event)
      } else if (k === 'impact') this.impact(event)
      else if (k === 'art') {
        const style = SCHOOLS[artById.get(id)!.path.school], { tone, element } = style
        fx.mark('rune', x, y, 4, tone, 1.4); fx.motes(x, y, 2.6, 36, tone, .8, 1.5); fx.column(x, y, 2.9, 7, tone, 1.3); vfx.pillar(x, y, 2.5, element, 12); vfx.embers(x, 2.2, y, element, 18, 2.2)
      } else if (k === 'arc') { fx.lightning(x, .9, y, a, .9, b, .3, .1, VOLT, 0, 1); fx.glow(a, .9, b, 2, VOLT, .6, .9, .3) }
      else if (k === 'screen') {
        // Shot down before it lands: a flash high over the spot and splinters raining down.
        const tone: RGB = side ? FIRE : GOLD, high = (MUZZLE[side ? 'meteors' : 'storms'] ?? 3) * 1.26
        for (let i = 0; i < 5; i++) fx.dart(a, high, b, x + Math.random() * 1.6 - .8, 3.6, y + Math.random() * 1.6 - .8, tone, .12 + i * .03, .8)
        fx.mark('ring', x, y, 4, tone, .45); fx.shards(x, 3.6, y, 14, tone, 5, .32, .7); fx.smoke(x, 3.4, y, 4, [.5, .47, .46], 1, 1.6, .9); vfx.burst(x, y, 1.5, 'gold', .7, 3.4)
      } else if (k === 'raise') { const { tone } = SCHOOLS.soul; fx.mark('rune', x, y, 1.6, tone, 1); fx.smoke(x, .3, y, 3, [.28, .42, .3], .6, 1.5, 1); vfx.embers(x, .5, y, 'soul', 6, .7) }
      else if (k === 'rise') { if (Math.random() < crowded) { fx.column(x, y, .7, 2.6, GOLD, .6); fx.glow(x, .8, y, 2, GOLD, .6, 1.1, .4) } }
      else if (k === 'gust') { fx.mark('ring', x, y, a * 2, SCHOOLS.wind.tone, .5); fx.smoke(x, .4, y, 7, DUST, a * .8, 2, .9); vfx.puff(x, y, 12, a) }
      else if (k === 'rain') { const { tone } = SCHOOLS.life; fx.mark('rune', x, y, a, tone, 1.2); fx.motes(x, y, a * .8, 40, tone, .7, 1.5); vfx.embers(x, 1.4, y, 'soul', 24, a * .7) }
      else if (k === 'turret') {
        // A core that makes its stand strikes harder.
        const high = orbHeight(battle.sides[side].core.level), tone: RGB = side ? FIRE : VOLT
        if (n) { fx.mark('ring', x, y, 3.6, tone, .35); fx.shards(x, .5, y, 6, tone, 4, .3) }
        fx.mark('flash', x, y, 2.4, tone, .3); vfx.muzzle(a, high + .4, b, x, y, own, n ? 1.1 : .8); vfx.burst(x, y, n ? 2 : 1.5, own, n ? .8 : .55)
        if (side) this.spout(a, high + .3, b, x, y, n ? 9 : 6, .14, 1, .06); else fx.lightning(a, high + .4, b, x, .3, y, .24, n ? .15 : .11)
      } else if (k === 'tower') {
        const tone: RGB = side ? FIRE : [.62, .86, 1], z = b + GUARD_AT.z
        if (side) this.spout(a, GUARD_AT.y, z, x, y, 4, .14, .6, .06)
        else for (let i = 0; i < 3; i++) fx.dart(a, GUARD_AT.y, z, x + Math.random() - .5, .5, y + Math.random() - .5, tone, .2 + i * .04, .4)
        fx.mark('flash', x, y, 1.4, tone, .24); vfx.burst(x, y, .8, own, .35)
      } else if (k === 'slam') {
        const tone: RGB = side ? [1, .66, .3] : [.62, .86, 1], big = a > 2
        if (big || Math.random() < crowded) {
          fx.mark('ring', x, y, a * 1.7, tone, .34); fx.mark('flash', x, y, a * 1.1, tone, .18)
          fx.shards(x, .5, y, (big ? 16 : 5) * crowded, DUST, big ? 6 : 4.4, .3, .55); fx.smoke(x, .3, y, big ? 7 : 1.6, DUST, a * .8, 1.7, .7)
          vfx.puff(x, y, big ? 14 : 4, a); vfx.clash(x, .8, y); if (big) { vfx.clash(x, 1, y); vfx.clash(x, 1.2, y); fx.chunks(x, .5, y, 7, [DUST, [.4, .36, .3]], 5.5, .3, 1.4, a * .4) }
        }
        if (big) this.shake = Math.max(this.shake, .16)
      } else if (k === 'bastion') { fx.smoke(x, .3, y, 9, DUST, 2.2, 2, 1); fx.motes(x, y, 2, 30, GOLD, .8, 1.4); fx.mark('rune', x, y, 3, GOLD, 1.6); fx.mark('ring', x, y, 4, team, .6); fx.column(x, y, 1.9, 6, GOLD, 1.2); vfx.pillar(x, y, 1.8, 'gold', 10); vfx.puff(x, y, 10, 1.6) }
      else if (k === 'resort') this.resort(event)
      else if (k === 'squad') { const look = this.looks.get(n); if (look) look.pop = 1; vfx.puff(x + (side ? -2.4 : 2.4), y, 1.6, .55) }
      else if (k === 'relief') { fx.mark('rune', x, y, 6, team, 1.6); fx.mark('ring', x, y, 9, team, .7); fx.motes(x, y, 4.5, 60, team, 1, 1.5); fx.glow(x, orbHeight(battle.sides[side].core.level), y, calm ? 20 : 6, team, 5, 2.4, .8); fx.column(x, y, 5, 5, team, 1.4); vfx.pillar(x, y, 4.6, own, 20, 1.2) }
      else if (k === 'gift') { fx.mark('rune', x, y, 6, GOLD, 2); for (let i = 0; i < 4; i++) fx.mark('ring', x, y, 7 + i * 5, GOLD, .7 + i * .25); fx.motes(x, y, 5, 160, GOLD, 1, 2); fx.shards(x, orbHeight(battle.sides[side].core.level), y, 60, GOLD, 8, .4, 1.4); fx.column(x, y, 5, 13, GOLD, 2.2); fx.column(x, y, 2.6, 17, GOLD, 2, .15); vfx.pillar(x, y, 5, 'gold', 30, 1.5); vfx.embers(x, 2, y, 'gold', 50, 5) }
      else if (k === 'raze' || k === 'ruin') this.fall(event)
      else if (k === 'build') { fx.smoke(x, .3, y, 10, DUST, 2.6, 2.2, 1); fx.mark('ring', x, y, 3.6, team, .5); vfx.puff(x, y, 14, 2); fx.chunks(x, .6, y, 5, BRICKS[side === 1 ? 1 : 0], 4, .3, 1.2, 1.6) }
      else if (k === 'upgrade' && this.looks.get(n)?.struct.path) {
        // The last level: light in the colour of the direction runs up the whole building.
        const { tone, element } = SCHOOLS[this.looks.get(n)!.struct.path!.school]
        fx.mark('rune', x, y, 6, tone, 1.8); for (let i = 0; i < 3; i++) fx.mark('ring', x, y, 5 + i * 3, i % 2 ? GOLD : tone, .5 + i * .22)
        fx.motes(x, y, 3.2, 70, tone, .9, 1.7); fx.shards(x, 4.5, y, 26, GOLD, 6, .34, 1); fx.column(x, y, 3.6, 12, tone, 1.8); fx.column(x, y, 1.9, 15, GOLD, 1.6, .12)
        vfx.gather(x, y, 5, element, 26); vfx.after(.22, () => { vfx.burst(x, y, 3, element, 1.1, 3); vfx.pillar(x, y, 3, element, 26, 1.4); vfx.embers(x, 3, y, 'gold', 26, 3) })
        this.shake = Math.max(this.shake, .2)
      } else if (k === 'upgrade') { const r = id === 'core' ? 4.6 : 2.7; fx.motes(x, y, 2.4, 26, GOLD, .7); fx.mark('rune', x, y, id === 'core' ? 5 : 3.4, GOLD, 1.1); fx.mark('ring', x, y, 4.4, GOLD, .5); fx.column(x, y, r * 1.12, id === 'core' ? 10 : 5.5, GOLD, 1.2); vfx.pillar(x, y, r, 'gold', id === 'core' ? 24 : 12, id === 'core' ? 1.3 : 1); vfx.embers(x, 1.6, y, 'gold', 14, r) }
      else if (k === 'research') { fx.motes(x, y, 2.4, 34, side ? [1, .6, .3] : [.5, .85, 1], .8, 1.5); fx.mark('rune', x, y, 3.6, team, 1.5); fx.column(x, y, 2.9, 6, team, 1.4); vfx.pillar(x, y, 2.4, own, 10); vfx.embers(x, 2, y, own, 16, 2) }
      else if (k === 'mend') { if (id === 'demolish') { fx.smoke(x, .5, y, 14, DUST, 2.8, 2.6, 1.2); fx.shards(x, 1.5, y, 12, [.6, .5, .38], 4, .4); vfx.collapse(x, y, 2, own, false); fx.chunks(x, 1.4, y, 12, BRICKS[side === 1 ? 1 : 0], 4.5, .4, 1.8, 1.4) } else { fx.motes(x, y, 2, 16, [.6, 1, .55], .6, .9); fx.shards(x, 1.6, y, 6, GOLD, 2.6, .22, .5); for (let i = 0; i < 4; i++) vfx.after(i * .12, () => vfx.clash(x + Math.random() * 2.4 - 1.2, 1.4 + Math.random(), y + .8)) } }
      else if (k === 'zone') fx.mark('burn', x, y, a, side ? [1, .42, .08] : [.4, .7, 1], b)
      else if (k === 'heal') fx.glow(x, .9, y, 1.4, [.45, 1, .75], .5, .6, .5)
      else if (k === 'gold') { fx.motes(x, y, 1.6, 12, GOLD, .6, 1); vfx.embers(x, 1.4, y, 'gold', 8, 1.6) }
      else if (k === 'meteor') { fx.mark('rune', x, y, a, [1, .6, .3], 1.4); this.throwRock('meteor', x + 12, 26, y - 14, x, y, 1.4, 0, 1.6, FIRE) }
      else if (k === 'cast') this.cast(event)
      else if (k === 'aid') this.aid(event)
    }
    if (!calm) this.glint()
    this.furnish()
    this.army.sync(battle)
    // Slow burning trouble: smoke from damaged buildings, frost and fire looks follow the state itself.
    for (const look of this.looks.values()) {
      const { struct } = look
      if (struct.hp < look.hp - struct.max * .004) look.hit = 1
      look.hp = struct.hp
      const share = struct.hp / struct.max
      if (share > .62 || struct.wall && share > .5) continue
      look.smoke += share < .3 ? .32 : .12
      if (look.smoke < 1) continue
      look.smoke = Math.random() * .4
      const px = struct.x + Math.random() * 2 - 1, pz = struct.y + Math.random() * 2 - 1
      fx.smoke(px, 2.2, pz, 1.2, share < .3 ? DARK : [.42, .4, .42], .5, 2, 1.8)
      if (share < .3) { if (calm) fx.glow(px, 1.4, pz, 3, FIRE, .8, .9, .6); else { vfx.flames(px, 1.3, pz, 'fire', 4, .8); vfx.embers(px, 1.6, pz, 'fire', 1, .8) } }
    }
    battle.fx.length = 0
  }
  /** A stain on the ground; water keeps none. */
  private scar(kind: 'scorch' | 'splat', x: number, y: number, r: number, tone: RGB, seconds: number) {
    if (shore(this.battle.field, x, y) > 0) this.fx.mark(kind, x, y, r, tone, seconds)
  }
  /** Here and there along the lines a blade catches the light. */
  private glint() {
    const { battle, vfx } = this
    for (let k = 0, hoofs = 0; k < Math.min(battle.top, 24) && hoofs < 3; k++) {
      const i = (battle.ticks * 29 + k) % battle.top
      if (!battle.alive[i] || battle.fighting[i] || battle.flung[i] > battle.time) continue
      const dx = battle.x[i] - battle.px[i], dy = battle.y[i] - battle.py[i]
      if (dx * dx + dy * dy < .075) continue
      const x = battle.px[i] - dx, z = battle.py[i] - dy
      if (UNITS[battle.type[i]].armor === 'air') {
        this.fx.dart(x - dx * 2, 3.1, z - dy * 2, x, 3.1, z, TEAM[battle.side[i]], .15, 0)
      } else if (shore(battle.field, x, z) > 0) {
        this.fx.tracks(x, z, Math.atan2(dy, dx))
        vfx.puff(x, z, 1, .32)
      }
      hoofs++
    }
    for (let k = 0, n = 0; k < 20 && n < 3; k++) {
      const i = Math.floor(Math.random() * battle.top), way = battle.heading[i]
      if (!battle.alive[i] || !battle.fighting[i] || UNITS[battle.type[i]].range > 1.2) continue
      vfx.clash(battle.x[i] + Math.cos(way) * .5, UNITS[battle.type[i]].armor === 'air' ? 3 : .8, battle.y[i] + Math.sin(way) * .5); n++
    }
  }
  /** A breath that lasts a moment, from a fixed mouth to a spot on the ground. */
  private spout(x: number, y: number, z: number, tx: number, tz: number, n: number, seconds: number, size: number, wide: number) {
    if (this.calm) { this.fx.stream(x, y, z, tx, .4, tz, n * 2, FIRE, 1.1, .16, .5); return }
    for (let t = 0; t < seconds; t += .034) this.vfx.after(t, () => this.vfx.breath(x, y, z, tx, .4, tz, 'fire', n, size, wide))
  }
  private explode(x: number, y: number, r: number, tone: RGB, force: number, element: Element) {
    const { fx } = this
    fx.mark('flash', x, y, r * 1.25, tone, .28); fx.mark('ring', x, y, r * 1.15, tone, .38)
    if (this.calm) fx.glow(x, .7, y, 7 * force + r * 1.5, tone, r * 1.3, 1.5 + r * .3, .42); else this.vfx.burst(x, y, r, element, force)
    fx.shards(x, .4, y, 5 * force, DUST, 3.4, .28, .6); fx.smoke(x, .4, y, 2.4 * force, [.36, .34, .36], r * .5, 1.8, 1.1)
    if (Math.random() < .5 * force) this.scar('scorch', x, y, r * .9, [.07, .06, .07], 14)
  }
  /** A building, a wall or a core comes down. */
  private fall({ k, x, y, side, a: r, id }: Fx) {
    const { fx, vfx } = this, heavy = k === 'raze', team = TEAM[side], bricks = BRICKS[side]
    fx.shards(x, 1.8, y, heavy ? 16 : 8, [.6, .55, .52], 6, .4, 1); fx.shards(x, 1.8, y, 12, team, 5, .36, .9); fx.smoke(x, .8, y, heavy ? 16 : 10, DUST, 3, 3.4, 2)
    fx.chunks(x, 1.8, y, heavy ? 30 : 12, bricks, heavy ? 7.5 : 4, .46, 2.4, r * .7); vfx.collapse(x, y, r, OWN[side], heavy)
    if (heavy) { if (this.calm) fx.glow(x, 1.4, y, 18, FIRE, 4, 2.4, .6); fx.mark('flash', x, y, r * 1.9, [1, .7, .35], .3); fx.mark('ring', x, y, r * 2.6, [1, .8, .5], .6) }
    this.scar('scorch', x, y, r * 1.5, [.06, .05, .06], 26)
    if (id !== 'core') { this.shake = Math.max(this.shake, heavy ? .3 : .12); return }
    // The heart of a side bursts: all its light runs together, then outwards over the field.
    const high = orbHeight(this.battle.sides[side].core.level)
    vfx.gather(x, y, 8, OWN[side], 40)
    if (this.calm) for (let i = 0; i < 6; i++) fx.glow(x + Math.random() * 6 - 3, 1 + Math.random() * 4, y + Math.random() * 6 - 3, 12, team, 7, 3.6, 1.2, .8)
    for (let i = 0; i < 2; i++) fx.mark('ring', x, y, 13 + i * 12, [team[0] * .7, team[1] * .7, team[2] * .7], 1 + i * .35, .06, .16 + i * .12)
    fx.column(x, y, 3.4, 20, team, 1.3, .14); fx.column(x, y, 1.6, 26, [1, .9, .7], 1, .18)
    vfx.after(.18, () => {
      vfx.burst(x, y, 5, OWN[side], 2.2, high); vfx.pillar(x, y, 2.6, OWN[side], 40, 1.7); vfx.embers(x, high, y, OWN[side], 60, 5)
      fx.chunks(x, high, y, 54, bricks, 12, .55, 3, 2.6); fx.mark('flash', x, y, 11, team, .5)
    })
    for (let i = 0; i < 5; i++) vfx.after(.34 + i * .16, () => { const t = i * 2.4; vfx.burst(x + Math.cos(t) * 3.4, y + Math.sin(t) * 3, 2.2, i % 2 ? OWN[side] : 'fire', .9, 1) })
    this.shake = 1
  }
  private launch({ x, y, a, b, id, n, side }: Fx) {
    const look = this.looks.get(n), { fx, vfx } = this, weapon = look?.struct.arms ?? look?.struct.def?.weapon
    if (!look || !weapon) return
    const k = look.size
    if (look.flyer) { look.flyer.launch(fx.now, a, b, weapon.flight, weapon.cooldown); vfx.puff(x, y, 7, 1.5) }
    else if (look.loong) look.loong.launch(fx.now, a, b, weapon.flight)
    else if (id === 'flame') { if (this.calm) fx.stream(x, MUZZLE.flames * k, y, a, .4, b, 34, FIRE, 1.35, weapon.flight * .8, .8); else { vfx.muzzle(x, MUZZLE.flames * k, y, a, b, 'fire'); this.spout(x, MUZZLE.flames * k, y, a, b, 8, weapon.flight * .8, 1.25, .1) } }
    else if (id === 'spark') { fx.glow(x, MUZZLE.bastion * k, y, this.calm ? 12 : 4, BREATH.spark, 1.4, 1.7, weapon.flight); fx.motes(x, y, 1.2, 8, BREATH.spark, .6, .7); vfx.embers(x, MUZZLE.bastion * k, y, 'storm', 6, .8) }
    else if (id === 'ember') { this.throwRock('meteor', x, MUZZLE.bastion * k, y, a, b, weapon.flight, 6, .5, FIRE); vfx.muzzle(x, MUZZLE.bastion * k, y, a, b, 'fire', .8); if (this.calm) fx.glow(x, MUZZLE.bastion * k, y, 9, FIRE, 1.8, 1.4, .3) }
    else if (id === 'bolt') { this.throwRock('bolt', x, MUZZLE.storms, y, a, b, weapon.flight, 7, 1.2, BREATH.bolt); vfx.muzzle(x, MUZZLE.storms, y, a, b, 'storm'); if (this.calm) fx.glow(x, MUZZLE.storms, y, 9, BREATH.bolt, 2, 1.2, .3) }
    else { this.throwRock('meteor', x, MUZZLE.meteors, y, a, b, weapon.flight, 13, 1.1, FIRE); fx.smoke(x, MUZZLE.meteors, y, 6, [.5, .46, .46], 1.6, 1.7, 1); vfx.muzzle(x, MUZZLE.meteors, y, a, b, 'fire', 1.25); if (this.calm) fx.glow(x, MUZZLE.meteors, y, 10, FIRE, 2.4, 1.4, .3) }
    if (!look.flyer && !look.loong) { look.hit = Math.max(look.hit, side >= 0 ? .35 : 0); look.pop = 1 }
  }
  private impact({ x, y, a: r, b: sweep, id, n }: Fx) {
    const { fx, vfx } = this, tone = BREATH[id] ?? FIRE, element = ELEMENT[id] ?? 'fire'
    this.explode(x, y, r, tone, id === 'flame' ? .4 : id === 'spark' || id === 'ember' ? .7 : 1.2, element)
    const school = this.looks.get(n)?.struct.path?.school
    if (school) { const { tone } = SCHOOLS[school]; fx.mark('ring', x, y, r * 1.7, tone, .5); fx.motes(x, y, r, id === 'flame' ? 3 : 12, tone, .7, 1) }
    if (id === 'spark') {
      // The arc jumps straight from the spire, or from the sky once the spire has fallen.
      const from = this.looks.get(n)
      if (from) fx.lightning(from.struct.x, MUZZLE.bastion * from.size, from.struct.y, x, .3, y, .24, .07, VOLT, 0, 1); else fx.lightning(x + 1, 10, y - 2, x, .3, y, .28, .1)
    }
    if (id === 'frost') { fx.mark('frost', x, y, r * 1.15, ICE, 4); fx.chunks(x, .5, y, 16, [ICE, [.86, .97, 1], [.55, .8, .95]], 6.5, .36, 1.8, r * .4); vfx.embers(x, .8, y, 'frost', 14, r) }
    else if (id === 'bolt' || id === 'wyvern') { fx.lightning(x + 1.5, 13, y - 3, x, .2, y, .34, id === 'bolt' ? .2 : .13); fx.shards(x, .8, y, 8, [.6, .85, 1], 5, .24); this.crackle(x, y, r, 3) }
    else if (id === 'meteor') { fx.shards(x, .6, y, 10, [.42, .34, .33], 6, .4, .9); fx.chunks(x, .8, y, 12, [[.27, .22, .22], [.38, .31, .3]], 8, .38, 1.6, .8); this.scar('scorch', x, y, r * 1.3, [.05, .04, .05], 20); this.shake = Math.max(this.shake, .1) }
    else if (id === 'loong' || sweep) { if (id === 'loong') { for (let i = 0; i < 3; i++) fx.lightning(x + Math.random() * r - r / 2, 10, y - 3, x + Math.random() * r - r / 2, .2, y + Math.random() * r - r / 2, .3, .18, VOLT, i * .06); this.crackle(x, y, r, 4) } this.shake = Math.max(this.shake, .14) }
    if (id === 'emperor' || id === 'drake') { if (this.calm) fx.glow(x, .5, y, 14, FIRE, r, 1.8, .8); else vfx.embers(x, .6, y, 'fire', 14, r) }
    if (id === 'black' || id === 'bone') { fx.smoke(x, .8, y, 7, id === 'black' ? [.3, .16, .4] : [.3, .42, .26], r, 2.4, 1.5); vfx.embers(x, .8, y, element, 20, r); vfx.after(.1, () => vfx.gather(x, y, r * 1.7, element, 16)) }
  }
  /** Small arcs running over the ground after a strike. */
  private crackle(x: number, y: number, r: number, n: number) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, d = r * (.7 + Math.random() * .7); this.fx.lightning(x, .3, y, x + Math.cos(a) * d, .15, y + Math.sin(a) * d, .22, .055, VOLT, .05 + Math.random() * .16, 0) }
  }
  private cast({ x, y, side, a, b, id }: Fx) {
    const { fx, battle, vfx } = this, team = TEAM[side]
    if (id === 'thunder') {
      fx.mark('rune', x, y, a * 1.1, [.45, .78, 1], 1); this.explode(x, y, a * .85, [.45, .78, 1], 1.5, 'storm')
      // The first bolt falls where the player pointed, the rest close the circle right after it.
      for (let i = 0; i < 8; i++) {
        const r = i ? a * (.45 + .5 * (i % 2)) : 0, t = i * 2.4, tx = x + Math.cos(t) * r, ty = y + Math.sin(t) * r, at = i * .045
        fx.lightning(tx + 1.8, 16, ty - 4, tx, .2, ty, .36, i ? .18 : .32, VOLT, at, 3); if (i) vfx.after(at, () => vfx.burst(tx, ty, 1.3, 'storm', .7))
      }
      this.crackle(x, y, a, 9); this.scar('scorch', x, y, a * .7, [.05, .06, .09], 14); this.shake = Math.max(this.shake, .35)
    } else if (id === 'firestorm') {
      fx.mark('rune', x, y, a * 1.1, FIRE, 1.2); vfx.burst(x, y, a * .6, 'fire', .9)
      for (let i = 0; i < 9; i++) { const r = a * Math.sqrt((i + .5) / 9), t = i * 2.4, tx = x + Math.cos(t) * r, ty = y + Math.sin(t) * r; this.throwRock('meteor', tx + 5, 15 + i, ty - 7, tx, ty, .35 + i * .16, 0, .6, FIRE, 1.7) }
      this.shake = Math.max(this.shake, .3)
    } else {
      const tone: RGB = id === 'renewal' ? [.4, 1, .8] : id === 'bulwark' ? GOLD : team, element: Element = id === 'renewal' ? 'soul' : id === 'bulwark' ? 'gold' : OWN[side]
      fx.mark('rune', x, y, 7, tone, 1.6); for (let i = 0; i < 3; i++) fx.mark('ring', x, y, 9 + i * 7, tone, .7 + i * .25)
      fx.column(x, y, 5.6, 9, tone, 1.5); vfx.pillar(x, y, 5.4, element, 22, 1.3); vfx.embers(x, 2, y, element, 24, 5)
      for (const own of battle.structs) if (own.side === side && own.kind === 'camp' && (id === 'muster' || id === 'drumroll')) { fx.motes(own.x, own.y, 2.4, 20, tone, .8, 1.4); fx.mark('rune', own.x, own.y, 3.2, tone, Math.min(3, b)); fx.column(own.x, own.y, 2.9, 4.5, tone, 1.3); vfx.pillar(own.x, own.y, 2.6, element, 6) }
      let left = 260
      if (id !== 'muster' && id !== 'drumroll') for (let i = 0; i < battle.top && left > 0; i++) if (battle.alive[i] && battle.side[i] === side) { left--; fx.glow(battle.x[i], .8, battle.y[i], 1, tone, .8, 1, .7); if (left % 8 === 0) vfx.pillar(battle.x[i], battle.y[i], .5, element, 2, .6) }
    }
  }
  private resort({ x, y, side, a: seconds, id }: Fx) {
    const { fx, battle, vfx } = this, { effect } = resortById.get(id)!, team = TEAM[side], wrath = effect === 'wrath'
    // Wide rings are drawn faint: they may not hide the battle they are meant to turn.
    const faint = (tone: RGB, k: number): RGB => [tone[0] * k, tone[1] * k, tone[2] * k]
    fx.mark('rune', x, y, 7, faint(GOLD, .8), 2)
    for (let i = 0; i < 3; i++) fx.mark('ring', x, y, 9 + i * 9, faint(i % 2 ? GOLD : team, .34 - i * .08), .7 + i * .25)
    fx.motes(x, y, 7, 130, GOLD, 1, 2); fx.column(x, y, 6, 12, GOLD, 1.9); vfx.pillar(x, y, 6, 'gold', 26, 1.6); this.shake = Math.max(this.shake, wrath ? .8 : .35)
    const struck = wrath ? struckBy(battle, side) : []
    if (!wrath) for (let i = 0; i < battle.top; i++) if (battle.alive[i] && battle.side[i] === side) struck.push([battle.x[i], battle.y[i]])
    const some = (most: number) => struck.filter((_, k) => k % Math.max(1, Math.ceil(struck.length / most)) === 0)
    if (wrath) for (const [ex, ey] of some(this.calm ? 16 : side ? 28 : 60)) {
      const at = Math.random() * .5, tone: RGB = side ? FIRE : [.5, .8, 1]
      if (side) this.throwRock('meteor', ex + 6, 17 + Math.random() * 5, ey - 8, ex, ey, .22 + at, 0, .5, FIRE, 1.5)
      else { fx.lightning(ex + Math.random() * 3 - 1, 16, ey - 4, ex, .2, ey, .36, .2, VOLT, at, 1); vfx.after(at, () => vfx.burst(ex, ey, 1.4, 'storm', .55)); if (this.calm) fx.glow(ex, .6, ey, 3, tone, 1.4, 1.5, .5) }
      fx.mark('flash', ex, ey, 2.4, tone, .34, .06, side ? .22 + at : at)
      if (Math.random() < .4) this.scar('scorch', ex, ey, 1.4, [.07, .06, .08], 12)
    } else if (effect === 'soul') some(240).forEach(([ox, oy], i) => { fx.glow(ox, .9, oy, 2, i % 2 ? GOLD : team, 1, 1.2, 1); if (i % 5 === 0) fx.mark('ring', ox, oy, 1.4, GOLD, Math.min(1, seconds)); if (i % 4 === 0) vfx.pillar(ox, oy, .5, 'gold', 2, .7) })
    else { fx.smoke(x, .4, y, 26, DUST, 6, 2.6, 1.3); for (let i = 0; i < 5; i++) vfx.puff(x + (side ? -5 : 5) + Math.random() * 4 - 2, y + Math.random() * 12 - 6, 6, 1.6) }
  }
  private aid({ x, y, side, id }: Fx) {
    const { fx, battle, vfx } = this, def = aidById.get(id), team = TEAM[side]
    if (!def) return
    const foe = 1 - side
    if (def.effect === 'troops') { fx.mark('rune', x, y, 5, team, 1.8); fx.motes(x, y, 4, 60, team, 1, 1.5); fx.mark('ring', x, y, 8, team, .7); fx.column(x, y, 4.4, 7, team, 1.5); vfx.pillar(x, y, 4, OWN[side], 16, 1.3); vfx.puff(x, y, 16, 2.6) }
    else if (def.effect === 'gold') { fx.motes(x, y, 4, 70, GOLD, .9, 1.6); fx.mark('rune', x, y, 5.5, GOLD, 1.6); fx.column(x, y, 4.8, 9, GOLD, 1.5); vfx.pillar(x, y, 4.4, 'gold', 16); vfx.embers(x, 2, y, 'gold', 30, 4) }
    else if (def.effect === 'shield') { for (const s of battle.structs) if (s.side === side && !s.wall) { const r = s.kind === 'core' ? 5.4 : 3.5; fx.mark('rune', s.x, s.y, r, GOLD, def.seconds!); fx.column(s.x, s.y, r * .9, s.kind === 'core' ? 4.6 : 3, GOLD, def.seconds!) } for (let i = 0; i < 3; i++) fx.mark('ring', x, y, 14 + i * 12, GOLD, 1 + i * .3) }
    else if (def.effect === 'jam') { for (const s of battle.structs) if (s.side === foe && s.kind === 'camp') { fx.mark('rune', s.x, s.y, 3.4, [.7, .35, 1], def.seconds!); fx.smoke(s.x, 1.4, s.y, 16, [.34, .2, .44], 1.8, 2.8, 3); vfx.gather(s.x, s.y, 4.4, 'dark', 14); vfx.embers(s.x, 1.4, s.y, 'dark', 9, 2) } }
    else if (def.effect === 'starve') { fx.mark('rune', x, y, 5.6, [.7, .35, 1], def.seconds!); fx.smoke(x, 2, y, 30, [.3, .2, .4], 3, 3.4, 3.4); vfx.gather(x, y, 7.5, 'dark', 34); vfx.embers(x, 2, y, 'dark', 26, 4) }
    else if (def.effect === 'mend') for (const s of battle.structs) { if (s.side === side && s.kind !== 'core') { fx.motes(s.x, s.y, 2, 18, [.6, 1, .55], .7, 1.2); vfx.embers(s.x, 1.4, s.y, 'soul', 5, 2) } }
    else if (def.effect === 'strike') {
      const loong = Loong.crossing(this.kit, side ? 'crimson' : 'none', side ? 'emperor' : 'loong', this.paint, fx.now, x, y, side === this.side ? this.wear.dragon : undefined)
      this.crossings.push(loong); this.scene.add(loong.group); this.shake = Math.max(this.shake, .4)
    }
  }

  // ---- every frame ------------------------------------------------------------------------
  frame(dt: number, mix: number) {
    const { fx, battle } = this, step = Math.min(dt, .1)
    fx.update(step, this.scale * this.ratio)
    const now = fx.now
    this.ground.tick(now)
    this.army.blend(mix)
    // The upgraded soldiers are photographed behind the briefing, one look at a time.
    if (this.pending && ++this.frames % 6 === 0) this.pending = this.army.prepare()
    // Buildings pop up, flinch, darken and flicker.
    for (const look of this.looks.values()) {
      const { struct } = look, age = now - look.born, share = struct.hp / struct.max
      const grow = age > .45 ? 1 : 1 - Math.pow(1 - age / .45, 3) * .7 + Math.sin(age / .45 * Math.PI) * .12
      // A squad marching out or a shot squashes the building for a moment.
      look.pop = Math.max(0, look.pop - step * 3.4)
      const squash = this.calm ? 0 : Math.sin(look.pop * Math.PI * 2) * look.pop * .055
      const k = grow * look.size
      look.group.scale.set(k * (1 - squash * .6), k * (1 + squash), k * (1 - squash * .6))
      look.time.value = this.calm ? 0 : now + look.phase
      look.hit = Math.max(0, look.hit - step * 5)
      look.heat.value = look.hit * .05
      const worn = Math.max(0, .62 - share) / .62
      look.material.color.setRGB(1 - worn * .42, 1 - worn * .5, 1 - worn * .52)
      if (look.orb) {
        if (struct.kind === 'core') { look.orb.rotation.y = now * .8; look.orb.position.y = orbHeight(struct.level) + Math.sin(now * 1.6) * .1; look.orb.scale.setScalar(.8 + .2 * Math.max(.2, share) + Math.sin(now * 3) * .02) }
        else look.orb.rotation.z = now * .9 * (struct.queue.length ? 2.4 : 1)
      }
      if (look.halo) this.adrift(look, now, step)
      if (struct.def) for (const drift of look.drifts ??= [...DRIFTS[struct.def.id] ?? [], ...(struct.path ? SCHOOLS[struct.path.school].drifts : [])]) {
        const [dx, dy, dz] = drift.at.map(v => v * look.size), { tone, size } = drift, n = step * drift.rate * (this.calm ? .4 : 1)
        if (drift.k === 'smoke') fx.smoke(struct.x + dx, dy, struct.y + dz, n, tone, .35, size, 1.9)
        else if (drift.k === 'glow') fx.glow(struct.x + dx, dy, struct.y + dz, n, tone, .9, size, .9)
        else fx.motes(struct.x + dx, struct.y + dz, drift.r!, n, tone, size, 1.6)
      }
      if (look.flyer && struct.path && (look.wing?.length ?? 0) < Math.round(struct.arms?.twin ?? 0)) this.muster(look)
      for (const flyer of look.wing ?? []) flyer.update(now, step, fx, this.vfx)
      look.flyer?.update(now, step, fx, this.vfx); look.loong?.update(now, step, fx, this.vfx)
      if (struct.queue.length && Math.random() < step * 7) fx.motes(struct.x, struct.y, 1.6, 1, struct.side ? [1, .7, .35] : [.5, .85, 1], .6, 1.2)
    }
    for (let i = this.crossings.length - 1; i >= 0; i--) {
      this.crossings[i].update(now, step, fx, this.vfx)
      if (this.crossings[i].over) { this.scene.remove(this.crossings[i].group); this.crossings[i].dispose(); this.crossings.splice(i, 1) }
    }
    for (const m of this.missiles) if (m.mesh.visible) {
      const t = (now - m.born) / m.life, { mesh, from, to, element, tail } = m, rock = m.look === 'boulder', { vfx } = this
      if (t >= 1) {
        mesh.visible = false; tail?.to(to.x, to.y, to.z, step); tail?.end(); m.tail = null
        if (m.bang) { if (this.calm) fx.glow(to.x, .5, to.z, 6, FIRE, 2, 1.5, .4); else { vfx.burst(to.x, to.z, m.bang, element, .7); fx.mark('ring', to.x, to.z, m.bang * 1.4, m.tone, .3); fx.chunks(to.x, .5, to.z, 2, [[.27, .22, .22]], 6, .28, 1, .3) } }
        continue
      }
      const before = mesh.position.clone(), { x, y, z } = mesh.position.lerpVectors(from, to, t); mesh.position.y = y + m.arc * 4 * t * (1 - t)
      if (rock) { mesh.rotation.x = now * 7; mesh.rotation.z = now * 5 } else if (t > .01) mesh.lookAt(mesh.position.clone().multiplyScalar(2).sub(before))
      const high = mesh.position.y, size = mesh.scale.x
      tail?.to(x, high, z, step)
      if (this.calm) fx.glow(x, high, z, step * 90, m.tone, .5, 1.3 * size, .34); else vfx.shed(x, high, z, element, step * (rock ? 46 : 12), rock ? 1.15 * size : .6)
      if (rock) fx.smoke(x, high, z, step * 24, [.4, .36, .36], .4, 1.3, .9)
      else if (Math.random() < step * 11) fx.lightning(x + Math.random() * 2 - 1, high + Math.random() - .5, z + Math.random() * 2 - 1, x, high, z, .14, .045, VOLT, 0, 0)
    }
    // Ground that burns, and what it lights up.
    if (!this.calm) for (const zone of battle.zones) {
      const a = Math.random() * 6.283, d = zone.r * .62 * Math.sqrt(Math.random()), x = zone.x + Math.cos(a) * d, z = zone.y + Math.sin(a) * d
      this.vfx.flames(x, .25, z, OWN[zone.side], step * (8 + zone.r * zone.r * 1.5), .85); this.vfx.embers(x, .6, z, OWN[zone.side], step * zone.r * 2.2, 1)
    }
    this.drawBars()
    // The blood moon washes the field in red.
    this.night += ((battle.moonlit() ? 1 : 0) - this.night) * Math.min(1, step * 1.6)
    const { land } = this.ground
    this.sun.color.set(land.sun).lerp(RED_SUN, this.night * .75); this.sky.color.set(land.day).lerp(RED_SKY, this.night * .7)
    if (this.target.visible) this.target.rotation.y = now
    this.chosen.material.opacity = .7 + .25 * Math.sin(now * 5)

    this.shake = Math.max(0, this.shake - step * 1.6)
    const jolt = this.calm ? 0 : this.shake * this.shake * .8, halfW = this.width / 2 / this.scale, halfH = this.height / 2 / this.scale
    const jx = Math.sin(now * 71) * jolt, jy = Math.cos(now * 57) * jolt, { camera } = this
    camera.left = this.cx - halfW + jx; camera.right = this.cx + halfW + jx; camera.top = this.cy + halfH + jy; camera.bottom = this.cy - halfH + jy
    camera.updateProjectionMatrix()
    if (this.shadowsDirty) { this.renderer.shadowMap.needsUpdate = true; this.shadowsDirty = [...this.looks.values()].some(l => now - l.born < .5) }
    this.vfx.update(step)
    this.renderer.render(this.scene, camera)
    // Give way when the machine cannot keep up.
    this.slowFrames = Math.max(0, this.slowFrames + (dt > .03 && dt < .5 ? 1 : -.5))
    if (this.slowFrames > 90 && fx.richness > .5) {
      this.slowFrames = 0; fx.richness = this.vfx.richness = this.ratio > 1.5 ? .6 : .5
      if (this.ratio > 1) { this.ratio = Math.max(1, this.ratio - .5); this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(this.width, this.height, false) }
    }
  }
  /** Crystals circle the orb and shed light; around a core that makes its stand they race. */
  private adrift({ struct, halo }: Look, now: number, step: number) {
    const { fx } = this, stand = this.battle.stands(struct.side), turn = this.calm ? 0 : this.halo[struct.side] += step * (stand ? 1.9 : .5)
    const tone: RGB = struct.side ? [1, .5, .2] : [.45, .82, 1]
    halo!.forEach((mesh, i) => {
      const { n, r, y } = HALO[i ? 'crown' : 'ring'](struct.level), spin = i ? -turn * 1.5 : turn
      mesh.rotation.y = -spin
      mesh.position.y = y + (this.calm ? 0 : Math.sin(now * (i ? 1.3 : .9)) * .14)
      const k = Math.floor(Math.random() * n), a = spin + k / n * Math.PI * 2
      fx.glow(struct.x + Math.cos(a) * r, mesh.position.y, struct.y + Math.sin(a) * r, step * (stand ? 26 : 13), tone, .5, i ? .7 : 1, .8)
    })
    fx.motes(struct.x, struct.y, 2.6, step * 6, tone, .5, 1.7)
    // A slow pulse runs out from the plinth.
    const beat = stand ? 1.6 : 3.4
    if (step && Math.floor(now / beat) !== Math.floor((now - step) / beat)) fx.mark('ring', struct.x, struct.y, stand ? 6.4 : 5, [tone[0] * .6, tone[1] * .6, tone[2] * .6], 1.5)
  }
  private drawBars() {
    const { mesh, info, tone } = this.bars, matrix = new THREE.Matrix4()
    let n = 0
    for (const { struct, size } of this.looks.values()) {
      const share = struct.hp / struct.max, core = struct.kind === 'core', bastion = struct.kind === 'bastion'
      if (n >= BARS || !struct.alive || (struct.wall && share > .97)) continue
      if (!core && share > .97 && (struct.level < 2 || bastion)) continue
      const wide = (core ? 6.4 : struct.wall || bastion ? 2.8 : 3.4) * Math.max(1, 9 / this.scale), tall = Math.max(core ? 1.3 : 1, 11 / this.scale)
      const high = core ? orbHeight(struct.level) + 3.7 : struct.wall ? 4 : bastion ? 5.2 : 4.9 * size
      info.setXYZW(n, struct.x, high, struct.y, share)
      const c = share < .3 ? [1, .3, .2] : share < .7 ? [1, .74, .25] : struct.side ? [1, .42, .34] : [.38, .72, 1]
      tone.setXYZW(n, c[0], c[1], c[2], core || struct.wall || bastion ? 0 : struct.level)
      mesh.setMatrixAt(n, matrix.makeScale(wide, tall, 1)); n++
    }
    mesh.count = n; info.needsUpdate = tone.needsUpdate = true; mesh.instanceMatrix.needsUpdate = true
  }
  dispose() {
    for (const look of [...this.looks.values()]) this.clear(look)
    this.crossings.forEach(c => c.dispose())
    this.army.dispose(); this.fx.dispose(); this.vfx.dispose(); this.ground.dispose(); this.kit.dispose()
    this.trash.forEach(item => item.dispose())
    this.sun.shadow.dispose()
    this.renderer.dispose()
  }
}
const RED_SUN = new THREE.Color('#ff5a4a'), RED_SKY = new THREE.Color('#8a3a5a')
export const weaponReach = (id: string) => buildById.get(id)?.weapon?.range ?? 0
