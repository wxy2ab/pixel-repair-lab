// What the defenders have built: towers whose heads follow the enemy, camps, labs, walls, mines and the magic core, together
// with the outline of whatever the player is about to place.
import * as THREE from 'three'
import { ACE_PLANS, dugOut } from './aces'
import { Batch, toy } from './batch'
import { armed, muzzleOf } from './combat'
import type { Battle, Building } from './engine'
import { CHEVRON, CHIP, DOT, GLOW, PLOT, PUFF, RANGE, SHOCK, SPOT, rgb, type Fx } from './fx'
import type { Point } from './ground'
import type { Land } from './land'
import { courtOf, partsOf, type ModelLibrary } from './models'
import { clamp } from './rng'
import { PROP, propDepth, propMaterial, stillMaterial } from './style'
import { COMMAND_PLANS, STANCE_PLANS, type Command } from './tactics'
import { CAMPS, CAMP_PLANS, MINES, MINE_PLANS, WALLS, isCamp, isTower, planOf, type BuildKind, type Mine } from './tech'
import { UNITS } from './units'
import { TONES, type Vfx } from './vfx'

interface View {
  root: THREE.Group; base: THREE.Mesh; head: THREE.Mesh | null; porch: THREE.Mesh | null; stage: string; grow: number; pop: number; age: number; turn: number; kick: number
  /** Height of its highest point, and how far a new look has sprung up, from 1 down to 0. */
  top: number; rise: number
}
/** What the player holds over the field. */
export interface Ghost { kind: BuildKind; x: number; z: number; state: 'clear' | 'detour' | 'crushed' | 'no'; range: number; turn: number }

const back = (t: number) => { const u = clamp(t, 0, 1) - 1; return 1 + u * u * (2.2 * u + 1.2) }
/** Troops on foot leave by a paved gate; flying ones take off from the roof. */
const WALKERS = new Set<BuildKind>(CAMPS.filter(k => !UNITS[CAMP_PLANS[k].base(1).unit].air))
const STATES = { clear: rgb('#6dff9e'), detour: rgb('#ffd35c'), crushed: rgb('#ff6b4a'), no: rgb('#ff4a5e') }
/** Tints for the pieces of a wall that is still in the player's hand. */
const SHEER = { clear: [.5, 1.35, .9], detour: [1.6, 1.15, .35], no: [1.6, .45, .45] }

/** Where the forge smokes at each of its levels. */
const CHIMNEYS = [[[-.7, 2.1, -1]], [[-.9, 4.7, -1.5]], [[-1.2, 5.9, -1.7], [1.3, 5.3, -1.8]], [[0, 7.9, -2], [-1.5, 7.1, -2], [1.5, 7.1, -2]]]

export class Works {
  readonly group = new THREE.Group()
  /** Set when something that throws a shadow has moved. */
  moved = true
  selected = 0
  ghost: Ghost | null = null
  /** Pieces of wall about to be ordered, and whether there is gold for each. */
  planned: { x: number; z: number; c: number; s: number; state: 'clear' | 'detour' | 'no' }[] = []
  plannedGrade = 0
  /** Where a mine is about to be laid. */
  trap: { kind: Mine; x: number; z: number; ok: boolean } | null = null
  /** Where a command is about to be given, the flag of a camp to be planted or a pit to be dug. */
  sign: { kind: Command | 'flag' | 'pit'; x: number; z: number; r: number; ok: boolean; from?: Point } | null = null
  private views = new Map<number, View>()
  private trash: { dispose(): void }[] = []
  private solid: THREE.Material
  private struck: THREE.Material
  /** Towers in the golden age, and how golden they are. */
  private gilded: THREE.Material
  private gild = { value: new THREE.Vector2() }
  private walls: Batch[]
  private mines: Batch[]
  /** The heap of earth round a pit, the hole, and the cover that hides it; and the pits that are being filled in. */
  private pits: Batch[]
  private filled: { x: number; z: number; yaw: number; t: number }[] = []
  private soil: readonly number[]
  private wallAge = new Map<number, number>()
  /** Pieces that have just given way: they topple over and lie about for a while. */
  private fallen: { x: number; z: number; yaw: number; side: number; grade: number; t: number }[] = []
  private outline: THREE.Mesh[] = []
  private outlineMat: THREE.MeshLambertMaterial
  private sheer: Batch[]
  private crystal: THREE.Mesh
  private ring: THREE.Mesh
  /** The court round the core, with everything the university has added to it. */
  private court: THREE.Mesh
  private courtStage = ''
  private courtRise = 0
  private coreRoot = new THREE.Group()
  /** Stones that circle a building, one for every rank of a skill. */
  private gems: Batch
  /** Poles, and the cloth that flies from them, one strip behind the other. */
  private poles: Batch
  private cloth: Batch

  constructor(private battle: Battle, private lib: ModelLibrary, private land: Land, private fx: Fx, private vfx: Vfx, rim: { value: THREE.Color }) {
    this.solid = this.keep(stillMaterial(rim))
    const struck = stillMaterial(rim)
    struck.emissive.set('#ff8a6a'); struck.emissiveIntensity = .55
    this.struck = this.keep(struck)
    this.gilded = this.keep(stillMaterial(rim, this.gild))
    const depth = this.keep(propDepth(land.time))
    const set = (names: string[], cap: number) => names.map(n => {
      const b = new Batch(lib.still(n), this.keep(propMaterial(rim, land.time)), PROP, cap)
      b.mesh.castShadow = b.mesh.receiveShadow = true
      b.mesh.customDepthMaterial = depth
      this.group.add(b.mesh)
      return b
    })
    this.walls = set(WALLS.map(w => 'wall-' + w), 32)
    this.mines = set(MINES.map(m => 'mine-' + m), 8)
    this.pits = ['rim', 'hole', 'cover'].map(joint => { const b = new Batch(lib.still('pit', [joint]), this.keep(propMaterial(rim, land.time)), PROP, 4); b.mesh.receiveShadow = true; this.group.add(b.mesh); return b })
    this.soil = new THREE.Color(land.palette.dirt).toArray()
    const sheer = this.keep(propMaterial(rim, land.time)) as THREE.MeshLambertMaterial
    sheer.transparent = true; sheer.opacity = .6; sheer.depthWrite = false
    this.sheer = WALLS.map(w => { const b = new Batch(lib.still('wall-' + w), sheer, PROP, 16); b.mesh.renderOrder = 4; this.group.add(b.mesh); return b })
    this.outlineMat = this.keep(stillMaterial(rim))
    this.outlineMat.transparent = true; this.outlineMat.opacity = .68; this.outlineMat.depthWrite = false

    const { core } = battle.map
    this.coreRoot.position.set(core.x, 0, core.z)
    const part = (joint: string) => { const m = new THREE.Mesh(lib.still('core', [joint]), this.solid); m.castShadow = m.receiveShadow = true; this.coreRoot.add(m); return m }
    this.court = part('base'); this.crystal = part('crystal'); this.ring = part('ring')
    this.group.add(this.coreRoot)
    this.gems = new Batch(lib.still('gem'), this.keep(propMaterial(rim, land.time)), PROP, 64)
    const prop = this.keep(propMaterial(rim, land.time)), make = (g: THREE.BufferGeometry, cap: number) => { const b = new Batch(this.keep(g), prop, PROP, cap); this.group.add(b.mesh); return b }
    this.poles = make(toy([[new THREE.CylinderGeometry(.07, .1, 3.4, 6).translate(0, 1.7, 0), '#8a5a34'], [new THREE.IcosahedronGeometry(.17, 0).translate(0, 3.5, 0), '#ffd86b', .5], [new THREE.CylinderGeometry(.36, .48, .18, 8).translate(0, .09, 0), '#6b6f80']]), 16)
    this.cloth = make(toy([[new THREE.BoxGeometry(.38, 1.16, .06).translate(.19, 0, 0), '#ffffff', .2]]), 64)
  }
  private keep<T extends { dispose(): void }>(t: T) { this.trash.push(t); return t }

  private mesh(kind: BuildKind | 'porch', parts: string[]) {
    const m = new THREE.Mesh(this.lib.still(kind, parts), this.solid)
    m.castShadow = m.receiveShadow = true
    return m
  }
  /** Gives a building the look of its level. One that has risen a level springs up into it. */
  private dress(v: View, b: Building) {
    const stage = `${b.level}:${b.spec}`
    if (v.stage === stage) return
    if (v.stage && b.raise <= 0) v.rise = 1
    v.stage = stage
    const { lib } = this, { base, head } = partsOf(b.kind, b.level, b.spec, lib)
    v.base.geometry = lib.still(b.kind, base)
    if (v.head) { v.root.remove(v.head); v.head = null }
    if (head) { v.head = this.mesh(b.kind, head); v.root.add(v.head) }
    if (v.porch) v.porch.geometry = lib.still('porch', partsOf('porch', b.level, b.spec, lib).base)
    v.top = Math.max(...[v.base, v.head].map(m => { const g = m?.geometry; if (g && !g.boundingBox) g.computeBoundingBox(); return g?.boundingBox?.max.y ?? 0 }))
    this.moved = true
  }
  /** How high a building stands. */
  top(id: number) { return this.views.get(id)?.top ?? 3 }
  /** A squash when something is added to a building. */
  pop(x: number, z: number) { for (const [id, v] of this.views) { const b = this.battle.byId(id); if (b && Math.abs(b.x - x) < .1 && Math.abs(b.z - z) < .1) v.pop = 1 } }
  kick(x: number, z: number) { for (const [id, v] of this.views) { const b = this.battle.byId(id); if (b && b.x === x && b.z === z) v.kick = 1 } }

  draw(dt: number) {
    const { battle: b, fx, views } = this, t = fx.time.value
    for (const [id, v] of views) if (!b.byId(id)) { this.group.remove(v.root); views.delete(id); this.moved = true }
    this.gems.begin(); this.poles.begin(); this.cloth.begin()
    this.gild.value.set(.86 * Math.min(1, b.golden), t * 3.4)
    for (const o of b.buildings) {
      let v = views.get(o.id)
      if (!v) {
        const base = this.mesh(o.kind, partsOf(o.kind, o.level, o.spec, this.lib).base)
        v = { root: new THREE.Group(), base, head: null, porch: null, stage: '', grow: 0, pop: 0, age: 0, turn: o.turn, kick: 0, top: 0, rise: 0 }
        v.root.position.set(o.x, 0, o.z)
        v.root.add(base)
        if (WALKERS.has(o.kind)) v.root.add(v.porch = this.mesh('porch', partsOf('porch', o.level, o.spec, this.lib).base))
        views.set(o.id, v)
        this.group.add(v.root)
      }
      this.dress(v, o)
      if (v.porch && v.porch.rotation.y !== o.turn) { v.porch.rotation.y = o.turn; this.moved = true }
      v.age += dt
      const total = o.raise > .4 || v.age > .5 ? 1.4 : .4
      const grow = o.raise > 0 ? clamp(1 - o.raise / total, .04, 1) : 1
      if (grow !== v.grow || v.pop > 0 || v.rise > 0) { this.moved = true; v.grow = grow }
      if (v.pop > 0) v.pop = Math.max(0, v.pop - dt * 3.2)
      if (v.rise > 0) v.rise = Math.max(0, v.rise - dt * 2.4)
      const squash = 1 + Math.sin(v.pop * Math.PI * 2) * .13 * v.pop, up = (o.raise > 0 ? back(grow) : v.rise > 0 ? .35 + .65 * back(1 - v.rise) : 1) * squash
      v.root.scale.set(1 / Math.sqrt(squash), up, 1 / Math.sqrt(squash))
      const hit = o.hurt < .16
      v.base.material = hit ? this.struck : b.golden > 0 && o.tower && o.raise <= 0 ? this.gilded : this.solid
      v.root.position.x = o.x + (hit ? Math.sin(t * 90) * .05 : 0)
      if (o.raise > 0 && Math.random() < dt * 16) fx.puff(PUFF, o.x + (Math.random() - .5) * o.half * 2.2, .2, o.z + (Math.random() - .5) * o.half * 2.2, rgb(this.land.palette.dirt), { life: .6, size: .22, grow: .5, vy: .9, a: .7 })
      if (v.head) {
        // Heads swing round quickly but not at once, and look about when there is nothing to shoot at.
        const goal = o.fired < 4 ? o.turn : o.turn + Math.sin(t * .5 + o.id) * .5
        let d = goal - v.turn
        d -= Math.round(d / 6.2832) * 6.2832
        v.turn += d * Math.min(1, dt * 14)
        v.head.rotation.y = v.turn
        v.kick = Math.max(0, v.kick - dt * 5)
        v.head.position.set(-Math.sin(v.turn) * v.kick * .24, 0, -Math.cos(v.turn) * v.kick * .24)
        v.head.material = v.base.material
        if (Math.abs(d) > .03) this.moved = true
      }
      if (o.breath && o.fired < .24) this.breathe(o, o.turn, dt)
      if (o.tower?.style === 'aura' && o.raise <= 0) fx.mark(RANGE, o.x, o.z, o.tower.range, TONES.holy.glow, .43)
      if (o.hp < o.max - .5) fx.bar(o.x, v.top + .45, o.z, .9, o.hp / o.max, HURT)
      if (o.hp < o.max * .5 && o.raise <= 0) this.smoulder(o, v.top, 1 - o.hp / (o.max * .5), dt)
      if (o.study) { this.work(o, v.top, dt); if (o.raise <= 0) fx.bar(o.x, v.top + 1, o.z, .9, 1 - o.study.left / o.study.total, VIOLET) }
      if (o.spec) this.adorn(o, v, t)
      if (b.golden > 0 && o.tower && o.raise <= 0) this.gilt(o, v.top, t, Math.min(1, b.golden), dt)
      if (b.drill > 0 && o.camp && o.raise <= 0) this.drilled(o, t, Math.min(1, b.drill))
      if (o.id === this.selected) {
        fx.mark(PLOT, o.x, o.z, o.half + .6, SELECT, 1)
        if (o.tower) fx.mark(RANGE, o.x, o.z, armed(b, o.tower).range, rgb(planOf(o.kind).tint), .9)
        if (o.post && isCamp(o.kind)) { fx.mark(SPOT, o.post.x, o.post.z, 1.1, SELECT, .8); fx.beam(o.x, .3, o.z, o.post.x, .3, o.post.z, .09, SELECT, .7, 0) }
      }
    }
    this.signals(t, dt)
    this.gems.end()
    this.fence(dt)
    this.traps(dt)
    this.holes(dt)
    this.heart(dt)
    this.preview()
    this.poles.end(); this.cloth.end()
  }

  /** A flag in the wind: every strip of its cloth swings a little further than the one before it, and is a little shorter. */
  private banner(x: number, z: number, tint: readonly number[], t: number, tall = 1) {
    this.piece(this.poles, x, 0, z, 0, 0, 0, tall, WHITE)
    let px = x + .08, pz = z
    for (let k = 0; k < 6; k++) {
      const a = .35 + Math.sin(t * 5.2 - k * .95 + x) * .09 * (k + 1)
      this.piece(this.cloth, px, 2.78 * tall - k * .03, pz, a, 0, 0, tall * (1 - k * .11), tint, .22)
      px += Math.cos(a) * .36; pz -= Math.sin(a) * .36
    }
  }
  /** A ring with arrowheads that go round it and point at what is inside. */
  private aim(x: number, z: number, r: number, tint: readonly number[], t: number, a = 1) {
    const { fx } = this
    fx.mark(RANGE, x, z, r, tint, a)
    fx.mark(GLOW, x, z, r * 1.15, tint, a * (.22 + .1 * Math.sin(t * 7)), 1)
    for (let k = 0; k < 4; k++) { const v = t * .9 + k * Math.PI / 2, d = r + .75 + .3 * Math.sin(t * 6); fx.mark(CHEVRON, x + Math.sin(v) * d, z + Math.cos(v) * d, .95, tint, a, .3, 0, v + Math.PI, .1) }
  }
  /** What the player has ordered, and what the scouts have seen. */
  private signals(t: number, dt: number) {
    const { battle: b, fx } = this
    for (const o of b.buildings) if (o.flag && o.camp) this.banner(o.flag.x, o.flag.z, rgb(STANCE_PLANS[b.stanceOf(o)].tint), t)
    if (b.focus) { const { x, z, r, left } = b.focus, tint = rgb(COMMAND_PLANS.focus.tint); this.aim(x, z, r, tint, t, Math.min(1, left * 2)); this.banner(x, z, tint, t, 1.35) }
    for (const q of b.squads.list) {
      if (!q.side || q.air || !q.count || !(q.lurks || b.drums > 0)) continue
      const p = b.squads.centre(q), r = Math.max(q.hw, q.len / 2) + 1.3
      if (b.drums > 0) fx.mark(GLOW, p.x, p.z, r, rgb(COMMAND_PLANS.drums.tint), (.3 + .16 * Math.sin(t * 13)) * Math.min(1, b.drums), 1)
      if (q.lurks) { fx.mark(RANGE, p.x, p.z, r, rgb(STANCE_PLANS.ambush.tint), .42); if (Math.random() < dt * 2.5) fx.puff(CHIP, p.x + (Math.random() - .5) * r * 1.6, .7 + Math.random() * .6, p.z + (Math.random() - .5) * r * 1.6, LEAF, { life: .9, size: .12, vy: .9, g: 2.4, spin: 6 }) }
    }
    // The drum goes on beating as long as the rally lasts, and those who hear it glow.
    const drummer = b.morale > 0 ? b.ace('tambour').i : -1
    if (drummer >= 0) {
      const x = b.crowd.x[drummer], z = b.crowd.z[drummer], { reach, tint: hue } = ACE_PLANS.tambour, tint = rgb(hue), left = Math.min(1, b.morale), beat = .62
      if (Math.floor(t / beat) > Math.floor((t - dt) / beat)) { fx.ring(SHOCK, x, z, 1, reach, tint, .95, .6 * left); this.vfx.spray('mote', 3, x, 2, z, TONES.fire, { direction: [0, 1, 0], spread: .7, speed: [2, 5], size: [.3, .55] }) }
      fx.mark(RANGE, x, z, reach, tint, .34 * left)
      for (const q of b.squads.list) {
        if (!q.side || !q.count) continue
        const p = b.squads.centre(q)
        if (Math.hypot(p.x - x, p.z - z) < reach) fx.mark(GLOW, p.x, p.z, Math.max(q.hw, q.len / 2) + 1.4, tint, (.34 + .16 * Math.sin(t / beat * 6.2832)) * left, 1)
      }
    }
    // The way in that a raid will take: red arrows run down it, faster and faster. On a side path they go all the way to the core.
    for (const { gate, left } of b.raids) {
      const r = b.way(gate), marks = gate < b.roads.length ? 9 : Math.floor((r.n - 10) / 2)
      fx.mark(GLOW, r.x[3], r.z[3], 5 + Math.sin(t * 9), ALARM, .5 + .25 * Math.sin(t * 9), 1)
      for (let k = 0; k < marks; k++) {
        const i = 3 + k * 2, j = Math.min(r.n - 1, i + 2)
        if (j > i) fx.mark(CHEVRON, r.x[i], r.z[i], 1.5, ALARM, clamp(.25 + .9 * Math.sin(t * (left < 4 ? 11 : 7) - k * .8), .12, 1), .3, 0, Math.atan2(r.x[j] - r.x[i], r.z[j] - r.z[i]), .1)
      }
    }
  }

  /** A tower in the golden age stands in warm light, and sparks of gold rise from it. */
  private gilt(o: Building, top: number, t: number, left: number, dt: number) {
    const { fx, vfx } = this
    // Yellow light on grass would look a poisonous green, so what lies on the ground is nearer to amber.
    fx.mark(GLOW, o.x, o.z, o.half + 1.9, GILDED, (.62 + .14 * Math.sin(t * 5 + o.id)) * left, .3)
    fx.mark(SPOT, o.x, o.z, o.half + .75 + .06 * Math.sin(t * 5 + o.id), GILDED, .9 * left)
    for (let k = 0; k < 2; k++) { const a = t * 1.6 + o.id + k * 3.1416, x = o.x + Math.sin(a) * (o.half + .45), z = o.z + Math.cos(a) * (o.half + .45); fx.beam(x, .1, z, x, top * .8, z, .13, GILT, .5 * left, .9, .9, .1) }
    if (Math.random() < dt * 2.4) vfx.spray('glint', 1, o.x + (Math.random() - .5) * o.half, top * (.5 + Math.random() * .5), o.z + (Math.random() - .5) * o.half, TONES.holy, { direction: [0, 1, 0], spread: .5, speed: [1.5, 4], size: [.45, .85] })
  }
  /** A camp under drill: arrows run out of its gate, one after the other. */
  private drilled(o: Building, t: number, left: number) {
    const { fx } = this, s = Math.sin(o.turn), c = Math.cos(o.turn), u = (t * 1.9 + o.id * .37) % 1
    fx.mark(GLOW, o.x, o.z, o.half + 1.5, DRILLED, (.34 + .12 * Math.sin(t * 9)) * left, 1)
    if (!WALKERS.has(o.kind)) { fx.mark(SPOT, o.x, o.z, o.half + .4 + u * .9, DRILLED, (1 - u) * left); return }
    for (let k = 0; k < 3; k++) { const d = o.half + .2 + (k + u) * .95, a = Math.min(1, k + u, 3 - k - u) * left; fx.mark(CHEVRON, o.x + s * d, o.z + c * d, .8, DRILLED, .9 * a, .4, 0, o.turn, .1) }
  }
  /** Each skill hangs a string of stones in the air beside the building, one stone for every rank, and the strings go round it together. */
  private adorn(o: Building, v: View, t: number) {
    const known = o.skills.reduce((n, r) => n + (r ? 1 : 0), 0)
    if (!known || o.raise > 0) return
    const reach = o.half + .55, floor = Math.min(v.top * .42, 2.2)
    let k = 0
    o.skills.forEach((rank, i) => {
      if (!rank) return
      const a = t * .45 + o.id + k++ / known * 6.2832, x = o.x + Math.sin(a) * reach, z = o.z + Math.cos(a) * reach
      for (let n = 0; n < rank; n++) this.piece(this.gems, x, floor + n * .58 + Math.sin(t * 1.7 + a * 2 + n * .5) * .1, z, t * 1.4 + n, 0, 0, 1, GEMS[i % GEMS.length], .25)
    })
  }

  /** The tongue of a flame tower, drawn as long as it keeps firing. */
  private breathe(o: Building, turn: number, dt: number) {
    const s = o.breath!, { vfx, fx } = this, level = s.level ?? 1, rank = level - 1
    const y = muzzleOf({ kind: 'flame', level, spec: s.spec ?? 0 }), x = o.x + Math.sin(turn) * .9, z = o.z + Math.cos(turn) * .9
    const fire = s.spec === 1 ? TONES.core : rank >= 3 ? TONES.holy : TONES.fire
    // Ribbons stay clear even when the game has reduced particle counts. Their
    // endpoints share the actual attack's origin, bearing, range and cone angle.
    const rays = rank === 4 ? 2 : rank >= 2 ? 1 : 0
    for (let i = -rays; i <= rays; i++) {
      const a = turn + i * s.arc / (rays + .8)
      fx.beam(x, y, z, o.x + Math.sin(a) * s.range, .65, o.z + Math.cos(a) * s.range, .18 + .094 * rank, fire.glow, .72, .34, .48, 1)
    }
    for (let n = dt * (45 + 16 * rank) + Math.random(); n >= 1; n--) {
      const a = turn + (Math.random() - .5) * s.arc * 1.7, v = (s.range - .9) / .44 * (.82 + Math.random() * .18)
      vfx.spray('jet', 1, x, y, z, fire, { direction: [Math.sin(a), (.7 - y) / (s.range - .9), Math.cos(a)], spread: .07, speed: [v, v], size: [.6 + .12 * rank, .94 + .17 * rank] })
      if (Math.random() < .09) vfx.spray('smoke', 1, x + Math.sin(a) * s.range * .75, 1, z + Math.cos(a) * s.range * .75, TONES.fire, { size: [.7, 1.2] })
      if (Math.random() < .06) vfx.spray('ember', 1, x + Math.sin(a) * s.range * .6, 1, z + Math.cos(a) * s.range * .6, TONES.fire)
    }
  }
  /** A building in distress: smoke first, and flames as well when it will not stand for much longer. `bad` goes from 0 to 1. */
  private smoulder(o: Building, top: number, bad: number, dt: number) {
    const a = Math.random() * 6.28, d = Math.random() * o.half * .7, x = o.x + Math.sin(a) * d, z = o.z + Math.cos(a) * d + o.half * .3, y = top * (.35 + Math.random() * .5)
    this.vfx.spray('smoke', dt * (3 + bad * 10), x, y, z, TONES.fire, { direction: [.15, 1, 0], spread: .25, speed: [.8, 1.8], size: [.6 + bad * .3, 1 + bad * .6] })
    if (bad > .4) { this.vfx.spray('flame', dt * (bad - .3) * 40, x, y, z, TONES.fire, { size: [.7, 1.2 + bad * .4] }); this.vfx.spray('ember', dt * (bad - .3) * 5, x, y, z, TONES.fire) }
  }
  /** A lab at work: the forge smokes, the observatory glitters. */
  private work(o: Building, top: number, dt: number) {
    const rate = dt * (7 + o.level * 2)
    if (o.kind === 'workshop') {
      const list = CHIMNEYS[Math.min(4, o.level) - 1], [x, y, z] = list[Math.floor(Math.random() * list.length)]
      this.vfx.spray('smoke', rate * .8, o.x + x, y, o.z + z, TONES.fire, { direction: [.25, 1, 0], spread: .16, speed: [1.2, 2.2], size: [.45 + o.level * .05, .8 + o.level * .08] })
      this.vfx.spray('ember', rate * .3, o.x + x, y, o.z + z, TONES.fire, { direction: [.1, 1, 0], spread: .3, speed: [1.5, 3.5] })
    } else this.vfx.spray('mote', rate, o.x + (Math.random() - .5) * 3, top * (.6 + Math.random() * .5), o.z + (Math.random() - .5) * 3, Math.random() < .6 ? TONES.arcane : TONES.core, { direction: [0, 1, 0], spread: .3, speed: [.6, 1.6], size: [.25, .5], lifetime: [.6, 1.1] })
  }

  private piece(batch: Batch, x: number, y: number, z: number, yaw: number, pitch: number, roll: number, tall: number, tint: readonly number[], hot = 0, wide = 1) {
    const k = batch.next() * 4, [P, O, T] = batch.data
    P[k] = x; P[k + 1] = y; P[k + 2] = z; P[k + 3] = yaw
    O[k] = pitch; O[k + 1] = roll; O[k + 2] = wide; O[k + 3] = tall
    T[k] = tint[0]; T[k + 1] = tint[1]; T[k + 2] = tint[2]; T[k + 3] = hot
  }
  private fence(dt: number) {
    const { battle: b, fx, wallAge } = this
    for (const w of this.walls) w.begin()
    const live = new Set<number>()
    for (const w of b.walls) {
      live.add(w.id)
      const age = (wallAge.get(w.id) ?? 0) + dt, health = w.hp / w.max, hit = w.hurt < .2, beat = (fx.time.value * 2.7 + w.id * .37) % 1, jolt = hit ? Math.exp(-beat * 5) : 0
      wallAge.set(w.id, age)
      if (age < .4) this.moved = true
      // Under the blows a piece jerks back and leans further and further over, away from those who push.
      const lean = (1 - health) * (.24 + (w.id % 3) * .07) + jolt * .07, dark = .6 + .4 * health, shift = w.push * jolt * .09
      this.piece(this.walls[w.grade], w.x + w.s * shift, 0, w.z - w.c * shift, Math.atan2(-w.s, w.c), -w.push * lean, (w.id % 5 - 2) * (1 - health) * .07, age < .35 ? Math.max(.05, back(age / .35)) : .86 + .14 * health, [dark, dark, dark], 0)
      if (hit) for (let n = dt * 9 + Math.random(); n >= 1; n--) this.chip(w.x + (Math.random() - .5) * 1.8 * w.c, w.z + (Math.random() - .5) * 1.8 * w.s, w.push, w.c, w.s, WALL_TONES[w.grade])
      if (health < .97) fx.bar(w.x, 2.55, w.z, .62, health, health > .35 ? HURT : ALARM)
    }
    for (const id of wallAge.keys()) if (!live.has(id)) { wallAge.delete(id); this.moved = true }
    for (let i = this.fallen.length - 1; i >= 0; i--) {
      const f = this.fallen[i], was = f.t
      f.t += dt
      if (f.t > LIE + .6) { this.fallen.splice(i, 1); this.moved = true; continue }
      const down = Math.min(1, (f.t / DROP) ** 2), sunk = Math.max(0, f.t - LIE) / .6
      // The ground it hits first is that behind it.
      if (was < DROP && f.t >= DROP) {
        this.moved = true
        for (let k = 0; k < 9; k++) { const u = (Math.random() - .5) * 2.2, v = -f.side * (.3 + Math.random() * 1.5), s = Math.sin(f.yaw), c = Math.cos(f.yaw); fx.puff(PUFF, f.x + u * c + v * s, .2, f.z - u * s + v * c, rgb(this.land.palette.dirt), { life: .8, size: .28, grow: .8, vx: v * s * 2.4, vy: 1.3, vz: v * c * 2.4, drag: 2.2, a: .85 }) }
      }
      this.piece(this.walls[f.grade], f.x, -SINK[f.grade] * down - sunk * .6, f.z, f.yaw, -f.side * (.35 + 1.16 * down), 0, .86, [.66, .66, .66], 0)
    }
    for (const w of this.walls) w.end()
  }
  /** A splinter that flies off on the side the blows come from. */
  private chip(x: number, z: number, side: number, c: number, s: number, tone: readonly number[]) {
    const v = side * (1.5 + Math.random() * 3), u = (Math.random() - .5) * 4
    this.fx.puff(CHIP, x - s * side * .5, .6 + Math.random() * .9, z + c * side * .5, tone, { life: .7, size: .09 + Math.random() * .1, vx: c * u - s * v, vy: 2.5 + Math.random() * 3.5, vz: s * u + c * v, g: 17, spin: 11 })
  }
  /** A piece of wall gives way and falls over, away from those who pushed. */
  topple(x: number, z: number, a: number, grade: number, side: number) { this.fallen.push({ x, z, yaw: -a, side, grade, t: 0 }) }
  /** A pit has been filled up, or given up for a better one. */
  fill(x: number, z: number) { this.filled.push({ x, z, yaw: x * 3 + z, t: 0 }) }
  /** The pits: a heap of earth that grows while he digs, a cover hardly anybody notices, and after that a hole in the ground. */
  private holes(dt: number) {
    const { battle: b, fx } = this, [rim, hole, cover] = this.pits, t = fx.time.value, tint = rgb(ACE_PLANS.sapper.tint)
    for (const p of this.pits) p.begin()
    for (const a of b.aces) if (a.job && a.dug > 0) { const u = dugOut(a); this.piece(rim, a.job.x, 0, a.job.z, a.job.x * 3 + a.job.z, 0, 0, .3 + .7 * u, this.soil, 0, .35 + .65 * u); fx.mark(SPOT, a.job.x, a.job.z, 2.6 * (.35 + .65 * u), SOOT, .55) }
    for (const p of b.pits) {
      const yaw = p.x * 3 + p.z, young = Math.max(0, 1 - (b.clock - p.laid) * 3)
      this.piece(rim, p.x, 0, p.z, yaw, 0, 0, 1, this.soil)
      if (p.open < .5) { const u = p.open / .5; this.piece(cover, p.x, .02 + young * .5 - u * u * 1.5, p.z, yaw, u * .5, u * -.35, 1, WHITE) }
      if (p.open) {
        this.piece(hole, p.x, 0, p.z, yaw, 0, 0, 1, WHITE)
        fx.bar(p.x, 1.5, p.z, .8, p.room / p.whole, tint)
      } else fx.mark(SPOT, p.x, p.z, 2.75 + .07 * Math.sin(t * 2.4 + p.id), tint, .38)
    }
    // Earth closes over it.
    for (let i = this.filled.length - 1; i >= 0; i--) {
      const f = this.filled[i], u = (f.t += dt) / 4
      if (u >= 1) { this.filled.splice(i, 1); continue }
      this.piece(rim, f.x, -u * .25, f.z, f.yaw, 0, 0, 1 - u, this.soil, 0, 1 - u * .25)
      this.piece(hole, f.x, -u * .7, f.z, f.yaw, 0, 0, 1, WHITE, 0, 1 - u * .5)
    }
    for (const p of this.pits) p.end()
  }
  private traps(dt: number) {
    const { battle: b, fx } = this, t = fx.time.value
    for (const m of this.mines) m.begin()
    for (const m of b.mines) {
      const k = MINES.indexOf(m.kind), lit = m.fuse >= 0 ? .5 + .5 * Math.sin(t * 38) : .12 + .12 * Math.sin(t * 3 + m.id)
      this.piece(this.mines[k], m.x, m.arm > 0 ? m.arm * 1.2 : 0, m.z, m.id, 0, 0, 1, [1, 1, 1], lit * .5)
      if (m.fuse >= 0) fx.mark(GLOW, m.x, m.z, 1.8, MINE_LIGHT[k], .7, 1)
      else if (Math.random() < dt * .8) fx.puff(DOT, m.x, .5, m.z, MINE_LIGHT[k], { life: .5, size: .14, vy: .7, add: 1 })
    }
    for (const m of this.mines) m.end()
    for (const w of b.hero.work) {
      if (w.do === 'mine') fx.mark(SPOT, w.x, w.z, .8, SELECT, .6 + .3 * Math.sin(t * 5))
      else fx.mark(PLOT, w.x, w.z, .95, SELECT, .5 + .3 * Math.sin(t * 5), 0, 0, Math.atan2(-w.s, w.c))
    }
  }

  private heart(dt: number) {
    const { battle: b, fx, crystal, ring } = this, { core } = b, t = fx.time.value, share = core.hp / core.max, hit = core.hurt < .3, { x, z } = b.map.core
    crystal.rotation.y += dt * (.6 + (core.fired < .4 ? 7 : 0))
    crystal.position.y = Math.sin(t * 1.3) * .12
    crystal.material = hit ? this.struck : this.solid
    crystal.scale.setScalar(1 + (hit ? Math.sin(t * 60) * .03 : 0))
    ring.rotation.y -= dt * .45
    ring.position.y = Math.sin(t * 1.3 + 1) * .08
    // The court is rebuilt with every step the core has gained, and jumps up a little when it does.
    const parts = courtOf(b.studies), stage = parts.join()
    if (stage !== this.courtStage) { if (this.courtStage) this.courtRise = 1; this.courtStage = stage; this.court.geometry = this.lib.still('core', parts); this.moved = true }
    if (this.courtRise > 0) { this.courtRise = Math.max(0, this.courtRise - dt * 2); this.court.scale.y = .6 + .4 * back(1 - this.courtRise); this.moved = true }
    if (b.phase === 'lost') { crystal.visible = ring.visible = false; return }
    crystal.rotation.z = core.cracks * .09
    if (core.cracks) this.flaws(core.cracks, x, z, crystal.rotation.y, crystal.position.y, t, dt)
    const tone = share > .5 ? CORE_LIGHT : share > .25 ? YOLK : ALARM
    fx.mark(GLOW, x, z, 5.6 + Math.sin(t * 1.7) * .3, tone, .34 + (core.fired < .3 ? .35 : 0), 1)
    if (Math.random() < dt * 7) { const a = Math.random() * 6.28, r = .8 + Math.random() * 1.8; fx.puff(DOT, x + Math.sin(a) * r, .8 + Math.random() * 2, z + Math.cos(a) * r, tone, { life: 1.3, size: .13, vy: 1.4, add: 1, a: .8 }) }
    if (share < .5) {
      const bad = 1 - share * 2, a = Math.random() * 6.28, r = 1 + Math.random() * 1.6, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r
      this.vfx.spray('smoke', dt * (3 + bad * 9), px, .8 + Math.random() * 2, pz, TONES.fire, { direction: [.1, 1, 0], spread: .3, speed: [1, 2.2], size: [.8, 1.5] })
      if (bad > .3) { this.vfx.spray('flame', dt * (bad - .2) * 34, px, .5, pz, TONES.wrath, { size: [.9, 1.7] }); this.vfx.spray('spark', dt * bad * 12, x, 2.4, z, TONES.core, { direction: [0, .6, 0], spread: 1.2, speed: [3, 8] }) }
    }
  }

  /** Light breaks out of the cracks in the crystal, and sparks with it. */
  private flaws(n: number, x: number, z: number, turn: number, lift: number, t: number, dt: number) {
    const hot = .75 + .25 * Math.sin(t * 9)
    for (const line of FLAWS.slice(0, n * 2)) for (let k = 1; k < line.length; k++) {
      const [a0, y0] = line[k - 1], [a1, y1] = line[k], r0 = girth(y0) * 1.04, r1 = girth(y1) * 1.04
      this.fx.beam(x + Math.sin(turn + a0) * r0, y0 + lift, z + Math.cos(turn + a0) * r0, x + Math.sin(turn + a1) * r1, y1 + lift, z + Math.cos(turn + a1) * r1, .13, n > 1 ? ALARM : YOLK, hot, 1)
    }
    this.vfx.spray('spark', dt * 5 * n, x, 4.2, z, n > 1 ? TONES.wrath : TONES.core, { direction: [0, .4, 0], spread: 1.3, speed: [3, 7] })
  }

  private preview() {
    const { ghost, fx, outline, lib } = this
    // Not every building has a head or a porch, so there may be gaps, which forEach passes over.
    outline.forEach(m => { m.visible = false })
    if (ghost) {
      const { base, head } = partsOf(ghost.kind, 1, 0, lib), tint = STATES[ghost.state]
      ;[lib.still(ghost.kind, base), head && lib.still(ghost.kind, head), WALKERS.has(ghost.kind) && lib.still('porch', partsOf('porch', 1, 0, lib).base)].forEach((g, i) => {
        if (!g) return
        const m = outline[i] ??= new THREE.Mesh(g, this.outlineMat)
        if (!m.parent) { m.renderOrder = 4; this.group.add(m) }
        m.geometry = g; m.visible = true; m.position.set(ghost.x, .05, ghost.z); m.rotation.y = i === 2 ? ghost.turn : 0
      })
      this.outlineMat.color.setRGB(.4 + tint[0] * .8, .4 + tint[1] * .8, .4 + tint[2] * .8)
      fx.hint(PLOT, ghost.x, ghost.z, planOf(ghost.kind).size / 2 + .25, tint, 1)
      if (ghost.range) fx.mark(RANGE, ghost.x, ghost.z, ghost.range, ghost.state === 'clear' || ghost.state === 'detour' ? rgb(planOf(ghost.kind).tint) : tint, .95)
    }
    if (this.trap) {
      const { kind, x, z, ok } = this.trap, tint = ok ? MINE_LIGHT[MINES.indexOf(kind)] : STATES.no
      fx.mark(RANGE, x, z, MINE_PLANS[kind].radius, tint, .95)
      fx.mark(SPOT, x, z, .8, tint, .9)
    }
    if (this.sign) {
      const { kind, x, z, r, ok, from } = this.sign, t = fx.time.value, tint = ok ? rgb(kind === 'flag' ? '#a9f0ff' : kind === 'pit' ? ACE_PLANS.sapper.tint : COMMAND_PLANS[kind].tint) : STATES.no
      if (kind === 'flag') { fx.hint(SPOT, x, z, r, tint, .8); if (ok) this.banner(x, z, tint, t); if (from) fx.beam(from.x, .3, from.z, x, .3, z, .09, tint, .7, 0) }
      else this.aim(x, z, r, tint, t)
      // Whoever will turn on that spot shows it.
      if (kind === 'focus') for (const o of this.battle.buildings) if (o.tower && o.raise <= 0 && Math.hypot(o.x - x, o.z - z) < o.tower.range) { fx.mark(PLOT, o.x, o.z, o.half + .5, tint, .9); fx.beam(o.x, this.top(o.id) * .8, o.z, x, .3, z, .07, tint, .55, 0) }
    }
    this.sheer.forEach((s, i) => {
      s.begin()
      if (i === this.plannedGrade) for (const p of this.planned) {
        this.piece(s, p.x, .02, p.z, Math.atan2(-p.s, p.c), 0, 0, 1, SHEER[p.state], .15)
        fx.hint(PLOT, p.x, p.z, .98, STATES[p.state], .8, 0, Math.atan2(-p.s, p.c))
      }
      s.end()
    })
  }
  /** Bits of a wall or building thrown about. */
  rubble(x: number, z: number, r: number, c: readonly number[], n: number) {
    for (let k = 0; k < n; k++) this.fx.puff(CHIP, x + (Math.random() - .5) * r * 2, .5 + Math.random() * 1.5, z + (Math.random() - .5) * r * 2, c, { life: 1, size: .14 + Math.random() * .16, vx: (Math.random() - .5) * 9, vy: 3 + Math.random() * 6, vz: (Math.random() - .5) * 9, g: 18, spin: 9 })
  }

  dispose() {
    for (const b of [...this.walls, ...this.mines, ...this.pits, ...this.sheer, this.gems, this.poles, this.cloth]) b.dispose()
    for (const t of this.trash) t.dispose()
  }
}
/** How long a piece takes to fall over, and how long it lies there before the ground takes it; and how deep the thick ones lie, so that nobody wades through them. */
const DROP = .42, LIE = 3.2, SINK = [.06, .34, .2, .3]
/** Splinters of wood, stone, iron and mithril. */
export const WALL_TONES = [rgb('#c98a4e'), rgb('#c9ccd6'), rgb('#93a1b8'), rgb('#a6fff2')]
/** The outline of the crystal from its foot to its tip, as in core.sculta, and where it cracks: how far round it, and how high up. The second blow adds to the first. */
const HEART = [[.03, 2.7], [.78, 3.9], [.66, 4.7], [.03, 5.9]]
const girth = (y: number) => { for (let k = 1; k < HEART.length; k++) { const [r0, y0] = HEART[k - 1], [r1, y1] = HEART[k]; if (y <= y1) return r0 + (r1 - r0) * clamp((y - y0) / (y1 - y0), 0, 1) } return .03 }
const FLAWS = [[[0, 5.5], [.42, 4.9], [.1, 4.45], [.55, 3.95], [.2, 3.3]], [[3.1, 5.2], [2.75, 4.65], [3.25, 4.2], [2.8, 3.6]], [[1.6, 5.4], [1.95, 4.8], [1.5, 4.3], [1.9, 3.8], [1.6, 3.2]], [[4.7, 5.3], [4.35, 4.7], [4.9, 4.2], [4.5, 3.7], [4.8, 3.1]]]
const WHITE = [1, 1, 1], LEAF = rgb('#7fbf4d'), SOOT = rgb('#4a3526'), GILT = rgb(ACE_PLANS.engineer.tint), GILDED = rgb('#ffa92b'), DRILLED = rgb(ACE_PLANS.sergeant.tint)
const HURT = rgb('#ffb347'), ALARM = rgb('#ff5a5a'), SELECT = rgb('#a9f0ff'), YOLK = rgb('#ffd257'), VIOLET = rgb('#c79bff'), CORE_LIGHT = rgb('#59d7ff')
/** One colour for each skill of a calling. */
const GEMS = [[1, .82, .28], [.4, .95, 1], [1, .5, .72], [.6, 1, .5], [.8, .66, 1]]
const MINE_LIGHT = [rgb('#ff6a4a'), rgb('#8fe4ff'), rgb('#ffa53d'), rgb('#c48bff')]
