// Puts the battle on the screen: camera, light, the static shadow map and the order in which everything is drawn. The view
// only reads the battle; what the player does goes through the engine's own commands.
import * as THREE from 'three'
import { ACE_PLANS, dugOut } from './aces'
import { Blasts } from './blasts'
import { homesOn } from './critters'
import { CritterView } from './critterview'
import { CrowdView, Eye } from './crowdview'
import type { Battle, Building, WallPiece } from './engine'
import { CHEVRON, Fx, GLOW, SHOCK, SPOT, rgb } from './fx'
import { Land } from './land'
import { ModelLibrary, type Shapes } from './models'
import { portraits, Studio } from './portraits'
import { clamp } from './rng'
import { Scenery } from './scenery'
import type { AceKind } from './types'
import { UNITS } from './units'
import { Vfx } from './vfx'
import { aura, battleLivery, dress, flourish, type Livery } from './wardrobe'
import { Works } from './works'

const FOV = 34, NEAREST = 17, FARTHEST = 96
/** From sharp to thrifty: resolution, distance of the full models, share of the sprites, and how many of the fallen may lie about. */
const GRADES = [{ ratio: 2, fine: 46, thrift: 1, fallen: 1400 }, { ratio: 1.5, fine: 38, thrift: .85, fallen: 1000 }, { ratio: 1.25, fine: 30, thrift: .65, fallen: 650 }, { ratio: 1, fine: 20, thrift: .5, fallen: 380 }, { ratio: .8, fine: 12, thrift: .35, fallen: 200 }]

export class View {
  readonly crowd: CrowdView
  readonly works: Works
  readonly land: Land
  readonly fx = new Fx()
  readonly vfx = new Vfx()
  /** How strongly the horde's road is marked on the ground. */
  showRoads = 0
  /** Where the hero has been sent. */
  goal: { x: number; z: number; t: number } | null = null
  /** The specialist the player has picked. */
  picked: AceKind | null = null
  follow = false
  /** Milliseconds of the last frames, for the on-screen meter and the tests. */
  pace = 16
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(FOV, 1, 1, 260)
  private lib: ModelLibrary
  private readonly outfit: Livery
  private studio: Studio
  private scenery: Scenery
  private critters: CritterView
  private blasts: Blasts
  private eye = new Eye()
  private rim: { value: THREE.Color }
  private sun: THREE.DirectionalLight
  private tx: number
  private tz: number
  private gx: number
  private gz: number
  private dist = 54
  private goalDist = 54
  private width = 1
  private height = 1
  private tremor = 0
  private roads = 0
  private wearT = 0
  private shadowT = 0
  private built = -1
  private grade = 0
  private slowFor = 0
  private tried: { pace: number; at: number } | null = null
  private settled = false
  private ray = new THREE.Raycaster()
  /** Whether the player's system asks for less motion. */
  private still = window.matchMedia('(prefers-reduced-motion: reduce)')

  constructor(readonly canvas: HTMLCanvasElement, readonly battle: Battle, shapes: Shapes, o: { grade?: number } = {}) {
    const renderer = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    renderer.shadowMap.autoUpdate = false
    const { map } = battle
    this.outfit = battle.level.chief ? battleLivery() : {}
    this.lib = new ModelLibrary(dress(shapes, this.outfit))
    this.studio = new Studio(renderer, this.lib)
    this.land = new Land(map)
    const p = this.land.palette
    this.rim = { value: new THREE.Color(p.rim).multiplyScalar(.5) }
    this.scene.background = new THREE.Color(p.fog)
    this.scene.fog = new THREE.Fog(p.fog, 84, 176)
    this.scene.add(new THREE.HemisphereLight(p.sky, p.bounce, p.skyK))
    this.sun = this.light()
    const homes = homesOn(map, this.land)
    this.scenery = new Scenery(map, this.land, this.lib, this.rim, homes)
    this.critters = new CritterView(battle, this.lib, this.land, this.fx, homes, this.scenery.cover, this.rim)
    this.crowd = new CrowdView(battle, this.lib, this.land, this.fx, this.vfx, this.rim, !!renderer.getContext().getContextAttributes()?.antialias)
    this.works = new Works(battle, this.lib, this.land, this.fx, this.vfx, this.rim)
    this.blasts = new Blasts(battle, this.fx, this.vfx, this.crowd, this.works, this.land, this.rim)
    this.blasts.shake = (k, x, z) => { this.tremor = Math.min(1.5, this.tremor + k * clamp(1.25 - Math.hypot(x - this.tx, z - this.tz) / (this.dist * .75), 0, 1)) }
    this.blasts.gaze = () => { const h = Math.tan(this.camera.fov * Math.PI / 360) * this.dist; return { x: this.tx, z: this.tz, w: h * this.camera.aspect, h } }
    this.scene.add(this.land.group, this.scenery.group, this.critters.group, this.crowd.group, this.works.group, this.blasts.group, this.fx.group, this.vfx.group)
    this.vfx.sees = (x, y, z, r) => this.eye.sees(x, y, z, r)
    this.tx = this.gx = map.core.x
    this.tz = this.gz = map.core.z - 13
    this.setGrade(o.grade ?? 0)
    canvas.addEventListener('webglcontextrestored', this.restored)
  }
  /** A phone may take the graphics card away while the page is out of sight. Everything is sent there again but the shadows. */
  private restored = () => { this.works.moved = true }
  /** Readies what has not been on the screen yet, so that the first shot or blast does not make the picture stutter. */
  warm() { this.renderer.compile(this.scene, this.camera); this.vfx.warm(this.renderer, this.camera); this.studio.warm() }

  private light() {
    const { w, h } = this.battle.map, p = this.land.palette, sun = new THREE.DirectionalLight(p.sun, p.sunK)
    const mid = new THREE.Vector3(w / 2, 0, h / 2), dir = new THREE.Vector3(-.52, 1, .46).normalize()
    sun.position.copy(mid).addScaledVector(dir, 90)
    sun.target.position.copy(mid)
    sun.castShadow = true
    const s = sun.shadow, cam = s.camera
    const size = Math.min(4096, this.renderer.capabilities.maxTextureSize)
    s.mapSize.set(size, size)
    s.bias = -.0004; s.normalBias = .045; s.radius = 2.2
    // Fit the light's view to the field exactly, so that no texel is wasted.
    sun.updateMatrixWorld(); sun.target.updateMatrixWorld()
    cam.position.copy(sun.position); cam.lookAt(mid); cam.updateMatrixWorld()
    const box = new THREE.Box3(), inv = cam.matrixWorldInverse.copy(cam.matrixWorld).invert()
    for (const x of [-7, w + 7]) for (const y of [-1, 8]) for (const z of [-9, h + 5]) box.expandByPoint(new THREE.Vector3(x, y, z).applyMatrix4(inv))
    cam.left = box.min.x; cam.right = box.max.x; cam.bottom = box.min.y; cam.top = box.max.y; cam.near = Math.max(1, -box.max.z - 6); cam.far = -box.min.z + 6
    cam.updateProjectionMatrix()
    this.scene.add(sun, sun.target)
    return sun
  }
  private setGrade(n: number) {
    this.grade = clamp(n, 0, GRADES.length - 1)
    const g = GRADES[this.grade]
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, g.ratio))
    this.renderer.setSize(this.width, this.height, false)
    this.eye.fine = g.fine
    this.fx.thrift = this.vfx.thrift = g.thrift
    this.crowd.fallen.most = g.fallen
  }
  /** The sheet of small pictures for the buttons. Drawn on this canvas, so it has to be asked for before the first frame. */
  portraits() {
    const sheet = portraits(this.studio)
    this.setGrade(this.grade)
    return sheet
  }

  resize(w: number, h: number) {
    if (!w || !h || (w === this.width && h === this.height)) return
    this.width = w; this.height = h
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, GRADES[this.grade].ratio))
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.aim()
  }

  // ---- camera ----------------------------------------------------------------------------------------------------------

  /** Screen height, in metres of ground, at the middle of the picture. */
  private get metres() { return 2 * this.dist * Math.tan(FOV * Math.PI / 360) / this.height }
  private get pitch() { return (46 + 10 * clamp((this.dist - NEAREST) / 50, 0, 1)) * Math.PI / 180 }
  private confine() {
    const { w, h } = this.battle.map, m = 4, wide = Math.min(w / 2, this.metres * this.width / 2 * .62)
    this.gx = clamp(this.gx, wide - m, w - wide + m)
    this.gz = clamp(this.gz, Math.min(h / 2, this.dist * .12), h - Math.min(h / 2, this.dist * .16))
  }
  pan(dx: number, dy: number) {
    this.gx -= dx * this.metres
    this.gz -= dy * this.metres / Math.sin(this.pitch)
    this.confine()
    this.tx = this.gx; this.tz = this.gz
    this.follow = false
  }
  /** Zooms about a point of the screen. */
  zoom(factor: number, px = this.width / 2, py = this.height / 2) {
    const before = this.ground(px, py), next = clamp(this.goalDist * factor, NEAREST, FARTHEST), k = 1 - next / this.goalDist
    if (before && k > 0) { this.gx += (before.x - this.gx) * k; this.gz += (before.z - this.gz) * k }
    this.goalDist = next
    this.confine()
  }
  focus(x: number, z: number, dist = this.goalDist) { this.gx = x; this.gz = z; this.goalDist = clamp(dist, NEAREST, FARTHEST); this.confine() }
  /** Jumps to a place without gliding there. */
  jump(x: number, z: number, dist = this.goalDist) { this.focus(x, z, dist); this.tx = this.gx; this.tz = this.gz; this.dist = this.goalDist; this.aim() }
  get centre() { return { x: this.tx, z: this.tz, dist: this.dist } }

  private aim() {
    const a = this.pitch, c = this.camera, d = this.dist
    c.position.set(this.tx, Math.sin(a) * d, this.tz + Math.cos(a) * d)
    if (this.tremor > .01) { const k = this.tremor ** 1.4 * .42 * Math.min(1.4, d / 40); c.position.x += (Math.random() - .5) * k; c.position.y += (Math.random() - .5) * k; c.position.z += (Math.random() - .5) * k }
    c.lookAt(this.tx, 0, this.tz)
    c.updateMatrixWorld()
    this.eye.look(c)
    this.fx.sin = Math.sin(a); this.fx.cos = Math.cos(a)
  }

  // ---- what lies under the pointer ---------------------------------------------------------------------------------------

  private cast(px: number, py: number) { this.ray.setFromCamera(new THREE.Vector2(px / this.width * 2 - 1, 1 - py / this.height * 2), this.camera); return this.ray.ray }
  ground(px: number, py: number) {
    const { origin: o, direction: d } = this.cast(px, py)
    if (d.y > -.02) return null
    const t = -o.y / d.y
    return { x: o.x + d.x * t, z: o.z + d.z * t }
  }
  /** The building under the pointer, tall ones included. */
  building(px: number, py: number): Building | null {
    const ray = this.cast(px, py), box = new THREE.Box3(), hit = new THREE.Vector3()
    let best: Building | null = null, near = Infinity
    for (const b of this.battle.buildings) {
      box.min.set(b.x - b.half, 0, b.z - b.half); box.max.set(b.x + b.half, this.works.top(b.id) * .82, b.z + b.half)
      if (!ray.intersectBox(box, hit)) continue
      const d = hit.distanceTo(ray.origin)
      if (d < near) { near = d; best = b }
    }
    return best
  }
  /** The piece of wall under the pointer. */
  wall(px: number, py: number) {
    const ray = this.cast(px, py), box = new THREE.Box3(), hit = new THREE.Vector3()
    let best: WallPiece | null = null, near = Infinity
    for (const w of this.battle.walls) {
      const hx = Math.abs(w.c) + Math.abs(w.s) * .5, hz = Math.abs(w.s) + Math.abs(w.c) * .5
      box.min.set(w.x - hx, 0, w.z - hz); box.max.set(w.x + hx, 2.1, w.z + hz)
      const d = ray.intersectBox(box, hit) ? hit.distanceTo(ray.origin) : Infinity
      if (d < near) { near = d; best = w }
    }
    return best
  }
  /** The corners of the picture on the ground, for the small map. */
  get frameOnGround() { return [[0, 0], [this.width, 0], [this.width, this.height], [0, this.height]].map(([x, y]) => this.ground(x, y) ?? { x: this.tx, z: this.tz }) }
  hero(px: number, py: number) {
    const { hero, crowd } = this.battle
    if (hero.i < 0) return false
    return this.cast(px, py).distanceToPoint(new THREE.Vector3(crowd.x[hero.i], .8, crowd.z[hero.i])) < 1.1
  }
  /** The specialist under the pointer, whom a finger need not hit so exactly. */
  ace(px: number, py: number, ease = 1): AceKind | null {
    const { aces, crowd } = this.battle, ray = this.cast(px, py), reach = Math.max(1, this.metres * 20) * ease
    let best: AceKind | null = null, near = reach
    for (const a of aces) if (a.i >= 0) { const d = ray.distanceToPoint(new THREE.Vector3(crowd.x[a.i], .8, crowd.z[a.i])); if (d < near) { near = d; best = a.kind } }
    return best
  }
  /** Where a point of the field is on the screen, in CSS pixels. */
  spot(x: number, y: number, z: number) {
    const v = new THREE.Vector3(x, y, z).project(this.camera)
    return { x: (v.x + 1) / 2 * this.width, y: (1 - v.y) / 2 * this.height, seen: v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1 }
  }

  // ---- one frame -------------------------------------------------------------------------------------------------------

  /** `dt` is real time, `speed` how fast the battle runs (0 while paused), `alpha` how far it is between two steps. */
  frame(dt: number, speed: number, alpha: number, step: number) {
    const { battle: b, fx, vfx } = this, game = dt * speed, live = speed > 0 || b.phase === 'won' || b.phase === 'lost' ? Math.max(game, b.phase === 'playing' || b.phase === 'ready' ? game : dt) : 0
    this.land.time.value += live || dt * .4
    fx.open()
    vfx.calm = this.still.matches
    vfx.age(live, this.camera)
    if (b.fx.length) {
      let decorations = vfx.calm ? 1 : fx.thrift < .6 ? 2 : 5
      for (const e of b.fx) {
        this.blasts.event(e); this.critters.hear(e)
        if (this.outfit.kill && decorations && e.k === 'die' && e.side === 0 && this.eye.sees(e.x, e.y ?? 0, e.z, 1)) {
          flourish(fx, this.outfit.kill, e.x, e.y ?? 0, e.z, vfx.calm)
          decorations--
        }
      }
      b.fx.length = 0
    }
    if (this.follow && b.hero.i >= 0) { const i = b.hero.i; this.gx += (b.crowd.x[i] - this.gx) * Math.min(1, dt * 4); this.gz += (b.crowd.z[i] - 2 - this.gz) * Math.min(1, dt * 4); this.confine() }
    const glide = 1 - Math.exp(-dt * 11)
    this.tx += (this.gx - this.tx) * glide; this.tz += (this.gz - this.tz) * glide; this.dist += (this.goalDist - this.dist) * glide
    this.tremor = vfx.calm ? 0 : Math.max(0, this.tremor - dt * (1.6 + this.tremor * 2.4))
    this.aim()

    this.scenery.rush = b.phase === 'playing' && b.queue.length ? 1 : 0
    this.scenery.frame(live)
    this.critters.draw(live, this.eye)
    this.crowd.draw(alpha, live, this.eye)
    this.works.draw(live)
    this.blasts.draw(alpha, live, step)
    this.roads += (this.showRoads - this.roads) * Math.min(1, dt * 6)
    if (this.roads > .02) this.signs()
    this.heroMarks(dt)
    this.aceMarks()
    fx.close(live)
    vfx.frame(live, this.camera)

    if ((this.wearT += live) > .2) { this.land.settle(this.wearT); this.wearT = 0 }
    if (b.map.ground.version !== this.built) { this.built = b.map.ground.version; this.scenery.clear([...b.map.ground.boxes.values()]); this.works.moved = true }
    this.studio.develop()
    // Shadows of buildings and trees change rarely; turning towers get by with a few updates a second.
    if (this.works.moved && (this.shadowT -= dt) <= 0) { this.renderer.shadowMap.needsUpdate = true; this.works.moved = false; this.shadowT = .1 }
    this.renderer.render(this.scene, this.camera)
    vfx.drawn()
    this.watch(dt)
  }

  /** Arrows along the way the horde will take. */
  private signs() {
    const t = this.land.time.value
    for (const r of this.battle.roads) for (let i = 2; i < r.n - 4; i += 3) {
      const k = Math.min(r.n - 1, i + 2), dx = r.x[k] - r.x[i], dz = r.z[k] - r.z[i]
      const wave = .5 + .5 * Math.sin(i * .2 - t * 4.2)
      this.fx.mark(CHEVRON, r.x[i], r.z[i], .95, wave > .6 ? HOT : WARN, this.roads * (.3 + .6 * wave), .25, 0, Math.atan2(dx, dz), .09)
    }
  }
  private heroMarks(dt: number) {
    const { hero, crowd } = this.battle, { fx } = this, t = this.land.time.value
    if (hero.i >= 0) {
      const x = crowd.x[hero.i], z = crowd.z[hero.i]
      if (this.outfit.aura) aura(fx, this.outfit.aura, x, z, this.vfx.calm)
      fx.mark(SPOT, x, z, .92 + Math.sin(t * 4) * .05, HERO, .85)
      if (hero.hp < hero.max - 1) fx.bar(x, 2.2, z, .75, hero.hp / hero.max, HEALTH)
      if (hero.route && this.goal) { fx.mark(SPOT, this.goal.x, this.goal.z, .5 + .1 * Math.sin(t * 7), HERO, .8); fx.beam(x, .15, z, this.goal.x, .15, this.goal.z, .05, HERO, .25, 0) }
      else if (this.goal && (this.goal.t += dt) > .4) this.goal = null
    } else this.goal = null
  }
  /** Rings under the specialists in their own colours, so that they are found in the crowd, and where the one that is picked is going. */
  private aceMarks() {
    const { aces, crowd } = this.battle, { fx } = this, t = this.land.time.value
    for (const a of aces) {
      if (a.i < 0) continue
      const x = crowd.x[a.i], z = crowd.z[a.i], tint = rgb(ACE_PLANS[a.kind].tint), own = a.kind === this.picked
      fx.mark(SPOT, x, z, (own ? 1.05 : .82) + Math.sin(t * 4 + a.i) * .05, tint, own ? 1 : .7)
      if (own) fx.mark(GLOW, x, z, 1.9, tint, .45 + .15 * Math.sin(t * 6), 1)
      if (crowd.hp[a.i] < crowd.maxHp[a.i] - 1) fx.bar(x, UNITS[a.kind].height + .75, z, .62, crowd.hp[a.i] / crowd.maxHp[a.i], HEALTH)
      // Somebody digging shows how far it has got.
      if (a.dug > 0) fx.bar(x, UNITS[a.kind].height + 1.05, z, .62, dugOut(a), tint)
      if (a.route && (own || a.job)) { const gx = a.route.x[a.route.n - 1], gz = a.route.z[a.route.n - 1]; fx.mark(SPOT, gx, gz, .5 + .1 * Math.sin(t * 7), tint, .8); fx.beam(x, .15, z, gx, .15, gz, .05, tint, .25, 0) }
    }
  }
  /** A ripple where the player tapped. `own` if it is the hero who is sent there. */
  ping(x: number, z: number, good = true, own = true) { if (good && own) this.goal = { x, z, t: 0 }; this.fx.ring(SHOCK, x, z, .2, 1.5, good ? HERO : BAD, .4, 1) }
  jolt(k: number) { this.tremor = Math.min(1.5, this.tremor + k) }

  /** Trades sharpness for speed on slow machines, unless that turns out not to help. */
  private watch(dt: number) {
    const ms = dt * 1000
    if (ms <= 0 || ms > 250) return
    this.pace += (ms - this.pace) * .05
    if (this.settled || document.hidden) return
    this.slowFor = this.pace > 23 ? this.slowFor + dt : 0
    if (this.slowFor < 1.6) return
    this.slowFor = 0
    if (this.tried && this.pace > this.tried.pace * .93 && this.grade - this.tried.at >= 2) { this.setGrade(this.tried.at); this.settled = true; return }
    if (!this.tried) this.tried = { pace: this.pace, at: this.grade }
    if (this.grade === GRADES.length - 1) this.settled = true
    else this.setGrade(this.grade + 1)
  }
  get stats() { return { calls: this.renderer.info.render.calls, triangles: this.renderer.info.render.triangles, seen: this.crowd.seen, sprites: this.fx.count + this.vfx.count, grade: this.grade, ms: this.pace } }

  dispose() {
    this.blasts.dispose(); this.works.dispose(); this.crowd.dispose(); this.critters.dispose(); this.scenery.dispose(); this.land.dispose(); this.fx.dispose(); this.vfx.dispose(); this.studio.dispose(); this.lib.dispose()
    this.sun.shadow.dispose()
    this.canvas.removeEventListener('webglcontextrestored', this.restored)
    // Every battle gets a canvas of its own, so the old one gives its memory back at once.
    this.renderer.dispose()
    // Browsers allow only a few contexts at once. One whose canvas stays on the page will be wanted again, as after a hot update.
    if (!this.canvas.isConnected) this.renderer.forceContextLoss()
  }
}
const HOT = rgb('#ff5a3c'), WARN = rgb('#ffb03b'), HERO = rgb('#ffe27a'), BAD = rgb('#ff5a5a'), HEALTH = rgb('#6dff9e')
