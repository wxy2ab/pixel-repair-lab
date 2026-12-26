// What the kingdom has built, as it stands at this moment: towers whose heads follow the enemy, camps and labs, walls that lean and
// crack under the blows, mines, and the heart of it all. Buildings grow out of a scaffold, lose pieces when they are torn at, burn
// before they fall, and leave a heap behind.
import { FIRE, SMOKE, SPARK, EMBER, GLOW, DUST, PETAL, type Rgb, type Sparks } from '../../interstellar-defense/scene/sparks'
import { AURA, CHOSEN, REACH, SITE, WARN, type Traces } from '../../interstellar-defense/scene/traces'
import { muzzleOf } from '../combat'
import type { Battle, Building, WallPiece } from '../engine'
import { clamp } from '../rng'
import { planOf, MINES, type BuildKind } from '../tech'
import type { Land } from './land'
import type { Loot } from './loot'
import { shapeOf, stand, type Stand, type Things } from './things'
import { BLUE, EMBER_, FIRE_, GOLD, HOLY, L_BLUE, L_CREAM, L_FIRE, L_FROST, L_GOLD, L_HOLY, L_STORM, rgb, SMOKE_, STEEL, tone, VIOLET, wallTone } from './tones'

interface View { stand: Stand; aim: number; kick: number; look: string; tall: number; rise: number; age: number; reach: number; raising: number }
interface Ruin { model: string; level: number; calling: number; stand: Stand; reach: number; big: boolean }
interface Toppled { stand: Stand; grade: number; side: number; t: number }
const TOWER = 'arrow flame magic cannon bomb holy'.split(' '), HURT = rgb('#e8a04c'), ALARM = rgb('#d95b40'), OWN = rgb('#6fa6e6'), LEARN = rgb('#a68fe0'), GEMS = [rgb('#ffc95e', 1.2), rgb('#8fd0ea', 1.2), rgb('#e79ab4', 1.1), rgb('#c9b98a', 1.2), rgb('#b59be6', 1.2)]
const DROP = .42, LIE = 4.6, unit = (v: number) => clamp(v, 0, 1)
/** Where the smithy smokes, by level. */
const CHIMNEY = [[-1.1, 2.6, -1], [-1.2, 3.6, -1.1], [-1.2, 4.2, -1.1], [-1.2, 4.9, -1.1]] as const
export const MINE_LIGHT = [L_FIRE, L_FROST, L_FIRE, L_STORM]
const turnTo = (from: number, to: number, share: number) => { const d = to - from; return from + (d - Math.round(d / 6.28319) * 6.28319) * share }
/** Which way a model that looks along +x has to be turned to look where the battle says. */
export const yawOf = (turn: number) => Math.PI / 2 - turn

export class Works {
  readonly views = new Map<number, View>(); selected = 0
  private readonly ruins: Ruin[] = []; private readonly toppled: Toppled[] = []; private readonly walls = new Map<number, { age: number; stand: Stand }>()
  private readonly core: Stand; private readonly heart: Stand; private readonly orbit: Stand; private readonly court = new Map<string, number>(); private courtUp = 9; private spin = 0
  constructor(private readonly battle: Battle, private readonly things: Things, private readonly traces: Traces, private readonly sparks: Sparks, private readonly loot: Loot, private readonly land: Land) {
    const { x, z } = battle.map.core; this.core = stand({ x, z, power: 1 }); this.heart = stand({ x, z, power: 1 }); this.orbit = stand({ x, z, power: 1 })
  }
  /** How high a building stands. */
  top(id: number) { return this.views.get(id)?.tall ?? 3 }
  kick(x: number, z: number, power = 1) { for (const b of this.battle.buildings) if (Math.abs(b.x - x) < .1 && Math.abs(b.z - z) < .1) { const v = this.views.get(b.id); if (v) v.kick = power } }
  /** The mouth of a tower in the world. */
  muzzle(x: number, z: number, y: number, turn: number, ahead = .9): [number, number, number] { return [x + Math.sin(turn) * ahead, y, z + Math.cos(turn) * ahead] }

  private view(b: Building): View {
    let v = this.views.get(b.id)
    if (!v) { v = { stand: stand({ x: b.x, z: b.z }), aim: b.turn, kick: 0, look: '', tall: 3, rise: 1, age: 0, reach: 3, raising: b.raise }; this.views.set(b.id, v); const r = b.half + .8; this.land.blot(3, b.x, b.z, r * 1.25, 1); this.land.blot(0, b.x, b.z, r * 1.2, .5); this.land.settle(); this.clear(b.x, b.z, b.half + .7) }
    return v
  }
  /** Whatever grows where something is built has to go. */
  private clear(x: number, z: number, r: number) { for (const p of this.things.places) if (p.soft && !p.hidden && Math.abs(p.x - x) < r + .3 && Math.abs(p.z - z) < r + .3) p.hidden = true }

  frame(dt: number, t: number) {
    const { battle: b, things, traces, sparks, views } = this
    for (const id of views.keys()) if (!b.byId(id)) views.delete(id)
    for (const o of b.buildings) {
      const v = this.view(o), s = v.stand, level = Math.min(5, o.level), calling = level === 5 ? o.spec : 0, look = level + ':' + calling, tower = TOWER.includes(o.kind)
      if (look !== v.look) { const shape = shapeOf(o.kind, level, calling, 1); if (v.look && o.raise <= 0) v.rise = 0; v.look = look; v.tall = shape.tall; v.reach = Math.max(shape.wide, shape.tall * .6) }
      v.age += dt; v.rise = Math.min(1, v.rise + dt * 1.5); v.kick = Math.max(0, v.kick - dt * 5.5)
      const share = o.max ? o.hp / o.max : 1, hit = o.hurt < .16
      if (o.raise > 0) {
        v.raising = Math.max(v.raising, o.raise, .4); const done = clamp(1 - o.raise / v.raising, .02, 1); s.rise = v.tall * done
        things.put('scaffold', tower ? 1 : 2, 0, { ...s, rise: Math.min(99, 3.4 * Math.min(1, done * 2.2)), yaw: 0, aim: 0, kick: 0, wear: 0 }, 3.2)
        if (Math.random() < dt * 22) { const a = Math.random() * 6.28, r = o.half * (.6 + Math.random() * .6); sparks.add(DUST, o.x + Math.cos(a) * r, .2, o.z + Math.sin(a) * r, Math.cos(a) * .7, .5, Math.sin(a) * .7, .8, .25, .8, -.1, 1.8, this.dirt, .4) }
        if (Math.random() < dt * 9) sparks.add(SPARK, o.x + (Math.random() - .5) * o.half * 1.6, s.rise, o.z + (Math.random() - .5) * o.half * 1.6, (Math.random() - .5) * 4, 1 + Math.random() * 2, (Math.random() - .5) * 4, .35, .05, .02, 9, .5, STEEL, 1, 2)
      } else s.rise = v.rise < 1 ? v.tall * (.3 + .72 * v.rise) : 99
      // Heads swing round quickly but not at once, and look about when there is nothing to shoot at.
      const goal = o.fired < 4 ? o.turn : o.turn + Math.sin(t * .5 + o.id) * .55; v.aim = turnTo(v.aim, goal, Math.min(1, dt * 14))
      if (tower) { s.yaw = 0; s.aim = yawOf(v.aim) } else { s.yaw = yawOf(o.turn); s.aim = o.kind === 'university' ? Math.sin(t * .13 + o.id) * 1.4 : 0 }
      s.x = o.x + (hit ? Math.sin(t * 90) * .045 : 0); s.kick = v.kick; s.wear = unit((1 - share) * 1.05); s.flash = hit ? 1 - o.hurt / .16 : 0; s.power = o.study ? 1 : .62 + .1 * Math.sin(t * 7 + o.id)
      things.put(o.kind, level, calling, s, v.reach)
      if (o.breath && o.fired < .24 && o.raise <= 0) this.breathe(o, dt)
      if (o.tower?.style === 'aura' && o.raise <= 0) { traces.ring(REACH, o.x, o.z, o.tower.range, L_HOLY, .45, 0, 0, .3); if (Math.random() < dt * 5) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * o.tower.range; sparks.add(GLOW, o.x + Math.cos(a) * r, .2, o.z + Math.sin(a) * r, 0, .9, 0, 1.6, .1, .05, 0, 0, HOLY, .9) } }
      if (o.hp < o.max - .5) this.bar(o.x, v.tall + .5, o.z, share, share > .35 ? HURT : ALARM, tower ? 17 : 24)
      if (share < .55 && o.raise <= 0) this.smoulder(o.x, o.z, o.half, v.tall, 1 - share / .55, dt)
      if (o.study && o.raise <= 0) { this.labour(o, v.tall, dt); this.bar(o.x, v.tall + .5, o.z, 1 - o.study.left / o.study.total, LEARN, 24, o.hp < o.max - .5 ? 9 : 0) }
      if (o.spec && o.raise <= 0) this.adorn(o, v, t)
      if (o.id === this.selected) {
        traces.ring(CHOSEN, o.x, o.z, o.half * 1.42 + .3, L_CREAM, 1); if (o.tower) traces.ring(REACH, o.x, o.z, o.tower.range, rgb(planOf(o.kind).tint, 1.1), 1)
      }
    }
    this.fence(dt, t); this.traps(dt, t); this.middle(dt, t)
    for (let i = this.ruins.length - 1; i >= 0; i--) { const r = this.ruins[i]; r.stand.gone += dt; if (r.stand.gone > (r.big ? 27 : 12)) { this.ruins.splice(i, 1); continue } things.put(r.model, r.level, r.calling, r.stand, r.reach); if (r.big && r.stand.gone < 9 && Math.random() < dt * 14 * (1 - r.stand.gone / 9)) this.smoulder(r.stand.x, r.stand.z, 1.6, 1, .8, dt * 3) }
  }
  private get dirt() { return tone(this.land.palette.dust) }
  private bar(x: number, y: number, z: number, share: number, c: Rgb, wide: number, up = 0) { this.onBar?.(x, y, z, unit(share), c, wide, 3.2, up) }
  onBar: ((x: number, y: number, z: number, share: number, c: Rgb, half: number, tall: number, up: number) => void) | null = null

  /** The tongue of a flame tower, as long as it keeps firing. */
  private breathe(o: Building, dt: number) {
    const s = o.breath!, { sparks } = this, level = s.level ?? 1, spec = s.spec ?? 0, y = muzzleOf({ kind: 'flame', level, spec }), [x, , z] = this.muzzle(o.x, o.z, y, o.turn), blue = spec === 1, holy = !blue && level > 3, hot = blue ? 0x7fb4ff : holy ? 0xffd98a : FIRE_, reach = s.range - .7
    for (let n = sparks.some(dt * (70 + 20 * level)); n > 0; n--) {
      const a = o.turn + (Math.random() - .5) * s.arc * 1.75, v = reach / .46 * (.8 + Math.random() * .25), sx = Math.sin(a), cz = Math.cos(a)
      sparks.add(FIRE, x, y, z, sx * v, (.55 - y) / .46 + 1.1, cz * v, .5 + Math.random() * .12, .16, .72 + level * .09, 0, .5, hot, 1.2)
      if (Math.random() < .2) sparks.add(EMBER, x + sx * reach * .5, 1, z + cz * reach * .5, sx * 3, 1.5 + Math.random() * 2, cz * 3, .9, .06, .03, 1.5, .8, EMBER_, 1.4)
      if (Math.random() < .09) sparks.add(SMOKE, x + sx * reach * .7, .9, z + cz * reach * .7, sx, 1.4, cz, 1.3, .4, 1.2, -.3, .8, SMOKE_, .5)
    }
    if (Math.random() < dt * 20) { const a = o.turn + (Math.random() - .5) * s.arc, d = reach * (.45 + Math.random() * .55); this.land.scars.add(0, o.x + Math.sin(a) * d, o.z + Math.cos(a) * d, .7 + Math.random() * .6, .16) }
    this.glow?.(x + Math.sin(o.turn) * reach * .5, 1.4, z + Math.cos(o.turn) * reach * .5, 5, .12, blue ? L_BLUE : L_FIRE)
  }
  glow: ((x: number, y: number, z: number, size: number, seconds: number, c: readonly number[]) => void) | null = null
  /** A building in distress: smoke first, then flames as well. `bad` goes from 0 to 1. */
  private smoulder(x: number, z: number, half: number, top: number, bad: number, dt: number) {
    const { sparks } = this, a = Math.random() * 6.28, d = Math.random() * half * .7, px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d, y = top * (.3 + Math.random() * .5)
    if (Math.random() < dt * (3 + bad * 9)) sparks.add(SMOKE, px, y, pz, .5, 1.3 + Math.random(), .2, 2.2, .45, 1.6 + bad * .8, -.25, .4, SMOKE_, .55 + bad * .25)
    if (bad > .35) { if (Math.random() < dt * bad * 30) sparks.add(FIRE, px, y * .8, pz, 0, 1.6 + Math.random(), 0, .7, .35 + bad * .3, .15, -.6, .4, FIRE_, 1.1); if (Math.random() < dt * bad * 7) sparks.add(EMBER, px, y, pz, (Math.random() - .5) * 2, 2, (Math.random() - .5) * 2, 1.4, .06, .03, -.4, .6, EMBER_, 1.4) }
  }
  /** A lab at work: the smithy smokes and throws sparks, the university glitters. */
  private labour(o: Building, top: number, dt: number) {
    const { sparks } = this
    if (o.kind === 'workshop') {
      const [cx, y, cz] = CHIMNEY[Math.min(4, o.level) - 1], a = yawOf(o.turn), x = o.x + Math.cos(a) * cx - Math.sin(a) * cz, z = o.z + Math.sin(a) * cx + Math.cos(a) * cz
      if (Math.random() < dt * 7) sparks.add(SMOKE, x, y, z, .4, 1.6, .1, 2.4, .3, 1.3, -.2, .3, SMOKE_, .5)
      if (Math.random() < dt * 5) sparks.add(EMBER, x, y, z, (Math.random() - .5), 2.4, (Math.random() - .5), 1, .05, .02, 0, .5, EMBER_, 1.3)
      if (Math.random() < dt * 9) { const hx = o.x + Math.cos(a) * 1.4 - Math.sin(a) * 1.2, hz = o.z + Math.sin(a) * 1.4 + Math.cos(a) * 1.2; for (let k = 0; k < 3; k++) sparks.add(SPARK, hx, .75, hz, (Math.random() - .5) * 5, 2 + Math.random() * 2, (Math.random() - .5) * 5, .35, .04, .02, 9, .4, STEEL, 1.2, 2) }
    } else if (Math.random() < dt * 10) sparks.add(GLOW, o.x + (Math.random() - .5) * 3, top * (.5 + Math.random() * .5), o.z + (Math.random() - .5) * 3, 0, .8 + Math.random(), 0, 1.4, .12, .04, 0, .2, Math.random() < .6 ? VIOLET : BLUE, 1.1)
  }
  /** Each skill hangs a string of lights in the air beside the building, one for every rank, and the strings go round it together. */
  private adorn(o: Building, v: View, t: number) {
    const known = o.skills.reduce((n, r) => n + (r ? 1 : 0), 0); if (!known) return
    const reach = o.half + .55, floor = Math.min(v.tall * .42, 2.2); let k = 0
    o.skills.forEach((rank, i) => { if (!rank) return; const a = t * .45 + o.id + k++ / known * 6.2832, x = o.x + Math.sin(a) * reach, z = o.z + Math.cos(a) * reach, [r, g, b] = GEMS[i % GEMS.length]; for (let n = 0; n < rank; n++) this.traces.bolts.push(x, floor + n * .5 + Math.sin(t * 1.7 + a * 2 + n * .5) * .08, z, 0, 0, 1, 0, .2, r, g, b, 1, .5, (i * .37 + n * .11) % 1, 0, .9) })
  }

  // ---- walls -----------------------------------------------------------------------------------------------------------
  /** Along a wall piece from +x to +z of its model. */
  static turn(w: Pick<WallPiece, 'c' | 's'>) { return Math.atan2(-w.c, w.s) }
  private fence(dt: number, t: number) {
    const { battle: b, things, sparks } = this
    for (const w of b.walls) {
      let v = this.walls.get(w.id); if (!v) { v = { age: b.clock < .5 ? 9 : 0, stand: stand({ x: w.x, z: w.z, yaw: Works.turn(w) + (w.id % 2 ? Math.PI : 0) }) }; this.walls.set(w.id, v); this.land.blot(3, w.x, w.z, 1.6, 1); this.dirty = true }
      v.age += dt; const { stand: s } = v, health = w.hp / w.max, hit = w.hurt < .2, beat = (t * 2.7 + w.id * .37) % 1, jolt = hit ? Math.exp(-beat * 5) : 0, side = w.push * (w.id % 2 ? -1 : 1), lean = (1 - health) * (.2 + (w.id % 3) * .06) + jolt * .07
      // Under the blows a piece jerks back and leans further and further over, away from those who push.
      s.x = w.x + w.s * w.push * jolt * .09; s.z = w.z - w.c * w.push * jolt * .09; s.pitch = -side * lean; s.roll = (w.id % 5 - 2) * (1 - health) * .05; s.wear = unit(1 - health); s.flash = hit ? jolt * .7 : 0; s.rise = v.age < .45 ? Math.max(.1, v.age / .45 * 2.6) : 99
      things.put('wall', w.grade + 1, 0, s, 1.9)
      if (hit) for (let n = sparks.some(dt * 13); n > 0; n--) { const u = (Math.random() - .5) * 1.8, out = 1.2 + Math.random() * 3; sparks.add(5, w.x + u * w.c, .5 + Math.random(), w.z + u * w.s, w.s * w.push * out + (Math.random() - .5) * 2, 2 + Math.random() * 3, -w.c * w.push * out + (Math.random() - .5) * 2, .8, .06 + Math.random() * .07, .05, 13, .2, wallTone(w.grade), 1, 0) }
      if (health < .97) this.bar(w.x, 2.6, w.z, health, health > .35 ? HURT : ALARM, 11)
    }
    if (this.walls.size > b.walls.length) { const live = new Set(b.walls.map(w => w.id)); for (const id of this.walls.keys()) if (!live.has(id)) this.walls.delete(id) }
    if (this.dirty) { this.dirty = false; this.land.settle() }
    for (let i = this.toppled.length - 1; i >= 0; i--) {
      const f = this.toppled[i], was = f.t, s = f.stand; f.t += dt; if (f.t > LIE + 1.2) { this.toppled.splice(i, 1); continue }
      const down = Math.min(1, (f.t / DROP) ** 2), sunk = Math.max(0, f.t - LIE) / 1.2
      if (was < DROP && f.t >= DROP) { for (let k = 0; k < 8; k++) sparks.add(DUST, s.x + (Math.random() - .5) * 2.4, .15, s.z + (Math.random() - .5) * 2.4, (Math.random() - .5) * 3, .6, (Math.random() - .5) * 3, 1, .4, 1.3, -.1, 1.6, this.dirt, .36); this.onCrash?.(s.x, s.z) }
      s.pitch = -f.side * (.3 + 1.2 * down); s.y = down * .1 - sunk * .7; things.put('wall', f.grade + 1, 0, s, 1.9)
    }
  }
  private dirty = false
  onCrash: ((x: number, z: number) => void) | null = null
  /** A piece of wall gives way and falls over, away from those who pushed. `a` is the way it runs, as the event tells it. */
  topple(x: number, z: number, a: number, grade: number, side: number) {
    const c = Math.cos(a), s = Math.sin(a); this.toppled.push({ stand: stand({ x, z, yaw: Works.turn({ c, s }), wear: .55 }), grade, side: side || 1, t: 0 })
    const wood = grade === 0; for (let k = 0; k < (wood ? 4 : 5); k++) this.loot.toss(wood ? 'plank' : grade === 1 ? 'brick' : 'plate', 1, x + (Math.random() - .5) * 1.6 * c, .5 + Math.random(), z + (Math.random() - .5) * 1.6 * s, s * side * (2 + Math.random() * 3), 2 + Math.random() * 3.5, -c * side * (2 + Math.random() * 3), { lies: 7, size: .85 })
  }
  /** A building has come down. */
  ruin(x: number, z: number, kind: BuildKind, view: View | undefined, level: number, calling: number) {
    const shape = shapeOf(kind, level, calling, 1), s = view?.stand ?? stand({ x, z }); this.ruins.push({ model: kind, level, calling, stand: { ...s, x, z, gone: .001, rise: 99, flash: 0, wear: Math.max(.6, s.wear) }, reach: Math.max(shape.wide, shape.tall * .6), big: true })
    const stony = level > 2; for (let k = 0; k < 14; k++) { const a = Math.random() * 6.28, v = 2 + Math.random() * 5; this.loot.toss(k % 3 ? stony ? 'brick' : 'plank' : k % 2 ? 'slate' : 'beam', 1, x + Math.cos(a) * 1.2, .6 + Math.random() * shape.tall * .6, z + Math.sin(a) * 1.2, Math.cos(a) * v, 3 + Math.random() * 5, Math.sin(a) * v, { lies: 14 }) }
  }

  private traps(dt: number, t: number) {
    const { battle: b, things, traces, sparks } = this
    for (const m of b.mines) {
      const k = MINES.indexOf(m.kind), lit = m.fuse >= 0; things.put('mine', k + 1, 0, stand({ x: m.x, z: m.z, y: m.arm > 0 ? m.arm * 1.2 : 0, yaw: m.id, power: lit ? .5 + .5 * Math.sin(t * 38) : .35 + .2 * Math.sin(t * 3 + m.id), flash: lit ? .3 + .3 * Math.sin(t * 38) : 0 }), .8)
      if (lit) traces.ring(WARN, m.x, m.z, 1.7, MINE_LIGHT[k], .8); else if (Math.random() < dt * .8) sparks.add(GLOW, m.x, .4, m.z, 0, .6, 0, .6, .12, .03, 0, 0, k === 1 || k === 3 ? BLUE : FIRE_, 1)
    }
    for (const w of b.hero.work) traces.ring(SITE, w.x, w.z, w.do === 'mine' ? .8 : 1.1, L_CREAM, .7 + .3 * Math.sin(t * 5))
  }

  // ---- the heart --------------------------------------------------------------------------------------------------------
  private middle(dt: number, t: number) {
    const { battle: b, things, sparks, traces } = this, { core } = b, share = core.hp / core.max, hit = core.hurt < .3, { x, z } = b.map.core, lost = b.phase === 'lost', { core: base, heart, orbit } = this
    base.flash = hit ? .25 * (1 - core.hurt / .3) : 0; base.wear = unit((1 - share) * .8); things.put('core', 1, 0, base, 4)
    let steps = 0
    for (const [id, model] of [['core-hp', 'courtHp'], ['core-guard', 'courtGuard'], ['core-power', 'courtPower']] as const) { const rank = b.studies[id] ?? 0, k = rank >= 5 ? 3 : rank >= 3 ? 2 : rank ? 1 : 0; steps += k * 10 ** (model.length % 3 + 1); if (k !== (this.court.get(model) ?? 0)) { this.court.set(model, k); this.courtUp = 0 } if (k) things.put(model, k, 0, { ...base, rise: this.courtUp < 1 ? this.courtUp * 5 : 99, wear: base.wear * .6 }, 4.4) }
    this.courtUp += dt * 1.2
    if (lost) return
    this.spin += dt * (.5 + (core.fired < .4 ? 7 : 0)); heart.yaw = this.spin; heart.y = Math.sin(t * 1.3) * .1; heart.flash = hit ? .5 + .4 * Math.sin(t * 50) : core.fired < .2 ? .5 : 0; heart.roll = core.cracks * .06; heart.power = .7 + .3 * share
    things.put('heart', Math.min(4, core.cracks + 1), 0, heart, 3.4); orbit.yaw = -t * .3; orbit.y = Math.sin(t * 1.3 + 1) * .07; things.put('orbit', 1, 0, orbit, 3.4)
    const light = share > .5 ? L_BLUE : share > .25 ? L_GOLD : rgb('#e2683c', 1.5)
    traces.ring(AURA, x, z, 4.6, light, .5 + (core.fired < .3 ? .6 : 0), 1)
    if (Math.random() < dt * 9) { const a = Math.random() * 6.28, r = .7 + Math.random() * 1.7; sparks.add(GLOW, x + Math.sin(a) * r, .9 + Math.random() * 2, z + Math.cos(a) * r, 0, 1 + Math.random(), 0, 1.5, .1, .03, 0, 0, share > .5 ? BLUE : share > .25 ? GOLD : EMBER_, 1) }
    if (core.cracks && Math.random() < dt * 9 * core.cracks) for (let k = 0; k < 2; k++) sparks.add(SPARK, x, 2.6 + Math.random() * 1.5, z, (Math.random() - .5) * 7, 1 + Math.random() * 4, (Math.random() - .5) * 7, .5, .05, .02, 8, .4, core.cracks > 1 ? EMBER_ : BLUE, 1.4, 2)
    if (share < .5) this.smoulder(x, z, 2.4, 2.6, 1 - share * 2, dt * 1.4)
    if (core.hp < core.max - .5) this.bar(x, 5.6, z, share, share > .5 ? OWN : share > .25 ? HURT : ALARM, 34)
  }
  /** Petals and light when something has been finished. */
  cheer(x: number, z: number, high: number) { for (let k = 0; k < 22; k++) { const a = Math.random() * 6.28; this.sparks.add(k % 2 ? PETAL : GLOW, x + Math.cos(a) * 1.4, .4 + Math.random() * high, z + Math.sin(a) * 1.4, Math.cos(a) * 1.5, 2 + Math.random() * 2, Math.sin(a) * 1.5, 1.3, .1, .06, 1.2, .8, k % 3 ? GOLD : HOLY, 1) } }
}
