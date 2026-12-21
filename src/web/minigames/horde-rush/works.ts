// What the defenders have built: towers whose heads follow the enemy, camps, labs, walls, mines and the magic core, together
// with the outline of whatever the player is about to place.
import * as THREE from 'three'
import { Batch } from './batch'
import type { Battle, Building } from './engine'
import { CHIP, DOT, FLAME, GLOW, PLOT, PUFF, RANGE, SPOT, rgb, type Fx } from './fx'
import type { Land } from './land'
import type { ModelLibrary } from './models'
import { clamp } from './rng'
import { PROP, propDepth, propMaterial, stillMaterial } from './style'
import { CAMPS, CAMP_PLANS, MINES, MINE_PLANS, WALLS, isCamp, isTower, planOf, type BuildKind, type Mine } from './tech'
import { UNITS } from './units'

interface View { root: THREE.Group; base: THREE.Mesh; head: THREE.Mesh | null; porch: THREE.Mesh | null; stage: string; grow: number; pop: number; age: number; turn: number; kick: number }
/** What the player holds over the field. */
export interface Ghost { kind: BuildKind; x: number; z: number; state: 'clear' | 'detour' | 'crushed' | 'no'; range: number; turn: number }

const back = (t: number) => { const u = clamp(t, 0, 1) - 1; return 1 + u * u * (2.2 * u + 1.2) }
/** Troops on foot leave by a paved gate; flying ones take off from the roof. */
const WALKERS = new Set<BuildKind>(CAMPS.filter(k => !UNITS[CAMP_PLANS[k].base(1).unit].air))
const STATES = { clear: rgb('#6dff9e'), detour: rgb('#ffd35c'), crushed: rgb('#ff6b4a'), no: rgb('#ff4a5e') }
/** Tints for the pieces of a wall that is still in the player's hand. */
const SHEER = { clear: [.5, 1.35, .9], detour: [1.6, 1.15, .35], no: [1.6, .45, .45] }

/** Which parts of a model belong to a building of this level and calling. */
export function partsOf(kind: BuildKind, level: number, spec: number, lib: ModelLibrary) {
  const parts = ['base', 'l2', 'l3', 'l4'].slice(0, Math.min(4, level))
  if (spec) parts.push(spec === 1 ? 'a' : 'b')
  const head = isTower(kind) ? (spec === 1 ? 'heada' : spec === 2 ? 'headb' : 'head') : null
  return { base: parts.filter(p => lib.has(kind, p)), head: head && lib.has(kind, head) ? [head] : null }
}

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
  private views = new Map<number, View>()
  private trash: { dispose(): void }[] = []
  private solid: THREE.Material
  private struck: THREE.Material
  private walls: Batch[]
  private mines: Batch[]
  private wallAge = new Map<number, number>()
  private outline: THREE.Mesh[] = []
  private outlineMat: THREE.MeshLambertMaterial
  private sheer: Batch[]
  private crystal: THREE.Mesh
  private ring: THREE.Mesh
  private extras: { mesh: THREE.Mesh; study: string }[] = []
  private coreRoot = new THREE.Group()
  private fire = 0
  private smoke = 0

  constructor(private battle: Battle, private lib: ModelLibrary, private land: Land, private fx: Fx, rim: { value: THREE.Color }) {
    this.solid = this.keep(stillMaterial(rim))
    const struck = stillMaterial(rim)
    struck.emissive.set('#ff8a6a'); struck.emissiveIntensity = .55
    this.struck = this.keep(struck)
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
    const sheer = this.keep(propMaterial(rim, land.time)) as THREE.MeshLambertMaterial
    sheer.transparent = true; sheer.opacity = .6; sheer.depthWrite = false
    this.sheer = WALLS.map(w => { const b = new Batch(lib.still('wall-' + w), sheer, PROP, 16); b.mesh.renderOrder = 4; this.group.add(b.mesh); return b })
    this.outlineMat = this.keep(stillMaterial(rim))
    this.outlineMat.transparent = true; this.outlineMat.opacity = .68; this.outlineMat.depthWrite = false

    const { core } = battle.map
    this.coreRoot.position.set(core.x, 0, core.z)
    const part = (joint: string) => { const m = new THREE.Mesh(lib.still('core', [joint]), this.solid); m.castShadow = m.receiveShadow = true; this.coreRoot.add(m); return m }
    part('base')
    this.crystal = part('crystal'); this.ring = part('ring')
    for (const [joint, study] of [['hp', 'core-hp'], ['guard', 'core-guard'], ['power', 'core-power']]) if (lib.has('core', joint)) { const mesh = part(joint); mesh.visible = false; this.extras.push({ mesh, study }) }
    this.group.add(this.coreRoot)
  }
  private keep<T extends { dispose(): void }>(t: T) { this.trash.push(t); return t }

  private mesh(kind: BuildKind | 'porch', parts: string[]) {
    const m = new THREE.Mesh(this.lib.still(kind, parts), this.solid)
    m.castShadow = m.receiveShadow = true
    return m
  }
  private dress(v: View, b: Building) {
    const stage = `${b.level}:${b.spec}`
    if (v.stage === stage) return
    v.stage = stage
    const { base, head } = partsOf(b.kind, b.level, b.spec, this.lib)
    v.base.geometry = this.lib.still(b.kind, base)
    if (v.head) { v.root.remove(v.head); v.head = null }
    if (head) { v.head = this.mesh(b.kind, head); v.root.add(v.head) }
    this.moved = true
  }
  /** A squash when something is added to a building. */
  pop(x: number, z: number) { for (const [id, v] of this.views) { const b = this.battle.byId(id); if (b && Math.abs(b.x - x) < .1 && Math.abs(b.z - z) < .1) v.pop = 1 } }
  kick(x: number, z: number) { for (const [id, v] of this.views) { const b = this.battle.byId(id); if (b && b.x === x && b.z === z) v.kick = 1 } }

  draw(dt: number) {
    const { battle: b, fx, views } = this, t = fx.time.value
    for (const [id, v] of views) if (!b.byId(id)) { this.group.remove(v.root); views.delete(id); this.moved = true }
    this.fire += dt
    for (const o of b.buildings) {
      let v = views.get(o.id)
      if (!v) {
        const base = this.mesh(o.kind, ['base'])
        v = { root: new THREE.Group(), base, head: null, porch: null, stage: '', grow: 0, pop: 0, age: 0, turn: o.turn, kick: 0 }
        v.root.position.set(o.x, 0, o.z)
        v.root.add(base)
        if (WALKERS.has(o.kind)) v.root.add(v.porch = this.mesh('porch', ['root']))
        views.set(o.id, v)
        this.group.add(v.root)
      }
      this.dress(v, o)
      if (v.porch && v.porch.rotation.y !== o.turn) { v.porch.rotation.y = o.turn; this.moved = true }
      v.age += dt
      const total = o.raise > .4 || v.age > .5 ? 1.4 : .4
      const grow = o.raise > 0 ? clamp(1 - o.raise / total, .04, 1) : 1
      if (grow !== v.grow || v.pop > 0) { this.moved = true; v.grow = grow }
      if (v.pop > 0) v.pop = Math.max(0, v.pop - dt * 3.2)
      const squash = 1 + Math.sin(v.pop * Math.PI * 2) * .13 * v.pop, up = (o.raise > 0 ? back(grow) : 1) * squash
      v.root.scale.set(1 / Math.sqrt(squash), up, 1 / Math.sqrt(squash))
      const hit = o.hurt < .16
      v.base.material = hit ? this.struck : this.solid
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
        if (o.tower?.style === 'cone' && o.fired < .3) this.breathe(o, v.turn, dt)
      }
      if (o.hp < o.max - .5) fx.bar(o.x, 1.2 + o.half * 1.7, o.z, .9, o.hp / o.max, HURT)
      if (o.study) this.work(o, dt)
      if (o.id === this.selected) {
        fx.hint(PLOT, o.x, o.z, o.half + .3, SELECT, .95)
        if (o.tower) fx.mark(RANGE, o.x, o.z, o.tower.range, rgb(planOf(o.kind).tint), .9)
        if (o.post && isCamp(o.kind)) { fx.mark(SPOT, o.post.x, o.post.z, 1.1, SELECT, .8); fx.beam(o.x, .3, o.z, o.post.x, .3, o.post.z, .09, SELECT, .7, 0) }
      }
    }
    this.fence(dt)
    this.traps(dt)
    this.heart(dt)
    this.preview()
  }

  /** The tongue of a flame tower, drawn as long as it keeps firing. */
  private breathe(o: Building, turn: number, dt: number) {
    const s = o.tower!, { fx } = this
    for (let n = dt * (46 + s.range * 5) + Math.random(); n >= 1; n--) {
      const a = turn + (Math.random() - .5) * s.arc * 1.7, v = s.range / .52 * (.75 + Math.random() * .35), x = o.x + Math.sin(turn) * .9, z = o.z + Math.cos(turn) * .9
      fx.puff(FLAME, x, 2.5, z, Math.random() < .3 ? YOLK : BLAZE, { life: .5, size: .2, grow: .95, vx: Math.sin(a) * v, vy: -3.4 + Math.random() * 1.6, vz: Math.cos(a) * v, drag: .9, add: 1, a: .75, rot: (Math.random() - .5) * 1.2 })
      if (Math.random() < .1) fx.puff(PUFF, x + Math.sin(a) * s.range * .7, .8, z + Math.cos(a) * s.range * .7, SOOT, { life: .8, size: .3, grow: .6, vy: 1.8, a: .35 })
    }
  }
  /** A lab at work: the forge smokes, the observatory glitters. */
  private work(o: Building, dt: number) {
    if (Math.random() > dt * 9) return
    if (o.kind === 'workshop') this.fx.puff(PUFF, o.x + 1.1, 4.1, o.z - .9, Math.random() < .3 ? BLAZE : SOOT, { life: 1.3, size: .2, grow: .6, vx: .4, vy: 1.7, a: .55 })
    else this.fx.puff(DOT, o.x + (Math.random() - .5) * 3, 3 + Math.random() * 2, o.z + (Math.random() - .5) * 3, Math.random() < .5 ? VIOLET : SELECT, { life: .9, size: .13, grow: .06, vy: .8, add: 1 })
  }

  private piece(batch: Batch, x: number, y: number, z: number, yaw: number, pitch: number, roll: number, tall: number, tint: readonly number[], hot = 0) {
    const k = batch.next() * 4, [P, O, T] = batch.data
    P[k] = x; P[k + 1] = y; P[k + 2] = z; P[k + 3] = yaw
    O[k] = pitch; O[k + 1] = roll; O[k + 2] = 1; O[k + 3] = tall
    T[k] = tint[0]; T[k + 1] = tint[1]; T[k + 2] = tint[2]; T[k + 3] = hot
  }
  private fence(dt: number) {
    const { battle: b, fx, wallAge } = this
    for (const w of this.walls) w.begin()
    const live = new Set<number>()
    for (const w of b.walls) {
      live.add(w.id)
      const age = (wallAge.get(w.id) ?? 0) + dt, health = w.hp / w.max, shake = w.hurt < .22 ? Math.sin(fx.time.value * 70 + w.id) * .05 : 0
      wallAge.set(w.id, age)
      if (age < .4) this.moved = true
      // Battered pieces lean over and darken.
      const lean = (1 - health) * .2 * (w.id & 1 ? 1 : -1), dark = .62 + .38 * health
      this.piece(this.walls[w.grade], w.x - w.s * shake, 0, w.z + w.c * shake, Math.atan2(-w.s, w.c), lean + shake * .6, (w.id % 3 - 1) * (1 - health) * .08, age < .35 ? Math.max(.05, back(age / .35)) : 1, [dark, dark, dark], 0)
      if (health < .97) fx.bar(w.x, 2.55, w.z, .62, health, health > .35 ? HURT : ALARM)
    }
    for (const id of wallAge.keys()) if (!live.has(id)) { wallAge.delete(id); this.moved = true }
    for (const w of this.walls) w.end()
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
    for (const e of this.extras) {
      const on = (b.studies[e.study] ?? 0) > 0
      if (e.mesh.visible !== on) { e.mesh.visible = on; this.moved = true }
    }
    if (b.phase === 'lost') { crystal.visible = ring.visible = false; return }
    const tone = share > .5 ? CORE_LIGHT : share > .25 ? YOLK : ALARM
    fx.mark(GLOW, x, z, 5.6 + Math.sin(t * 1.7) * .3, tone, .34 + (core.fired < .3 ? .35 : 0), 1)
    if (Math.random() < dt * 7) { const a = Math.random() * 6.28, r = .8 + Math.random() * 1.8; fx.puff(DOT, x + Math.sin(a) * r, .8 + Math.random() * 2, z + Math.cos(a) * r, tone, { life: 1.3, size: .13, vy: 1.4, add: 1, a: .8 }) }
    if (share < .4) { this.smoke += dt * (3 + (1 - share) * 9); for (; this.smoke > 1; this.smoke--) fx.puff(PUFF, x + (Math.random() - .5) * 2, 2 + Math.random() * 2, z + (Math.random() - .5) * 2, SOOT, { life: 1.4, size: .3, grow: .8, vy: 1.7, a: .5 }) }
  }

  private preview() {
    const { ghost, fx, outline, lib } = this
    // Not every building has a head or a porch, so there may be gaps, which forEach passes over.
    outline.forEach(m => { m.visible = false })
    if (ghost) {
      const { base, head } = partsOf(ghost.kind, 1, 0, lib), tint = STATES[ghost.state]
      ;[lib.still(ghost.kind, base), head && lib.still(ghost.kind, head), WALKERS.has(ghost.kind) && lib.still('porch')].forEach((g, i) => {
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
    for (const b of [...this.walls, ...this.mines, ...this.sheer]) b.dispose()
    for (const t of this.trash) t.dispose()
  }
}
const HURT = rgb('#ffb347'), ALARM = rgb('#ff5a5a'), SELECT = rgb('#a9f0ff'), BLAZE = rgb('#ff8a2b'), YOLK = rgb('#ffd257'), SOOT = rgb('#5a525c'), VIOLET = rgb('#c79bff'), CORE_LIGHT = rgb('#59d7ff')
const MINE_LIGHT = [rgb('#ff6a4a'), rgb('#8fe4ff'), rgb('#ffa53d'), rgb('#c48bff')]
