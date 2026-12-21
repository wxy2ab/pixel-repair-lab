// The player's stand-in. It runs everything, only the building or only the hero, and it gives way as soon as the player lends a
// hand. It builds the way the plain player in bot.ts does, whose results the levels were balanced with. The hero is led with more
// care, because people watch what he does: he falls back beside the foremost foes, out of the way of their charge, goes to meet
// the flyers, and puts up walls only where the horde cannot run round them.
import { Bot } from './bot'
import { FOE } from './crowd'
import type { Building, Work } from './engine'
import { nearestOn, type Point, type Route } from './ground'
import { CORE, HERO, LIMITS, MINES, MINE_PLANS, WALLS, isCamp, isLab, isTower, planOf, researchCost, RESEARCH_BY_ID, topLevel, type BuildKind, type Mine } from './tech'
import { UNITS } from './units'

export const AUTO_MODES = ['off', 'all', 'build', 'hero'] as const
export type AutoMode = (typeof AUTO_MODES)[number]
const builds = (mode: AutoMode) => mode === 'all' || mode === 'build'

/** Seconds of battle after the player's last order before the hero is led again. */
const GRACE = 8
/** With this much gold in hand money is no object. */
const RICH = 3000
/** A line across the road, how many of the horde's ways it stops, how good a place for a wall that makes it, and the strongest wall the horde would not rather run around. */
interface Dam { a: Point; b: Point; x: number; z: number; ways: number; worth: number; top: number }

export class Autopilot extends Bot {
  mode: AutoMode = 'off'
  /** Set while the player holds something in hand, so that the gold for it is not spent meanwhile. */
  busy = false
  private hands = 0
  private heroT = 0
  /** Gold the hero is waiting for. The builder leaves it alone. */
  private want = 0
  private mendT = 0
  /** Places for a wall that are still to be looked at, the likeliest first, the best so far, and the one that was settled on. */
  private places: Dam[] = []
  private pick: Dam | null = null
  private dam: Dam | null = null
  private scouted = -1
  /** The block of foes he goes along with. */
  private foe = 0
  private post: Point | null = null
  private goal: Point | null = null
  private postT = 0
  /** Buildings it has put up itself, and a sign of all the others. */
  private own = new Set<number>()
  private others = 7
  /** Places the player has cleared by hand, with half the width of what stood there. Nothing is put up there again. */
  private cleared: (Point & { half: number })[] = []

  /** Hands over the whole battle, a part of it or nothing at all. */
  lead(mode: AutoMode) {
    if (mode === this.mode) return
    if (builds(mode) && !builds(this.mode)) this.studied = Object.entries(this.b.studies).reduce((s, [id, rank]) => { const r = RESEARCH_BY_ID.get(id); for (let k = 1; r && k <= rank; k++) s += researchCost(r, k); return s }, 0)
    // While it only led the hero it had no eye for the ground.
    if (this.mode === 'hero') this.others = -1
    this.mode = mode
    this.t = this.heroT = .4
    this.scouted = -1
    this.places = []
    this.hands = this.want = 0
    this.post = null
  }
  /** The player has just told the hero what to do. */
  yield() { this.hands = GRACE }
  /** The player has just taken something down. The gold that came back is theirs for a moment. */
  clear({ x, z, half = 0 }: Point & { half?: number }) { this.cleared.push({ x, z, half }); this.t = 4 }
  private barred(p: Point, half: number) { return this.cleared.some(c => Math.max(Math.abs(c.x - p.x), Math.abs(c.z - p.z)) < c.half + half) }
  get leadsHero() { return this.mode === 'all' || this.mode === 'hero' }

  // ---- the purse -------------------------------------------------------------------------------------------------------

  /** What the hero has been told to put up is paid for piece by piece, so the builder leaves that gold alone. A hero in the player's own hands gets a small share. */
  protected get purse() {
    const { b } = this, owed = b.hero.work.reduce((s, w) => s + (w.do === 'wall' ? b.wallPrice(w.grade) : MINE_PLANS[w.kind].cost), 0)
    return b.gold - owed - (this.mode === 'build' ? this.pocket : this.mode === 'all' ? this.want : 0)
  }
  private get pocket() {
    const { b } = this, wall = WALLS.reduce((p, k, i) => (b.hasWall(k) ? b.wallPrice(i) : p), 0), mine = MINES.some(k => b.hasMine(k)) ? 50 : 0
    return Math.max(0, Math.min(wall * 5 + mine, 40 + b.tally.spent * .14 - b.tally.field))
  }
  private get rich() { return this.b.gold > RICH }
  /** Gold the hero may still put into walls and mines. A tower earns its price over the rest of the battle and a mine at once, so his share grows as the end comes nearer. */
  private get allowance() {
    const { b } = this, late = b.level.endless ? Math.min(.8, b.wave / 20) : b.wave / b.level.waves.length
    return this.rich ? b.gold : b.tally.spent * Math.max(0, late - .4) * .3 - b.tally.field
  }
  protected get most() { return this.rich ? 60 : super.most }
  protected get learning() { return this.rich ? 9 : super.learning }

  // ---- building --------------------------------------------------------------------------------------------------------

  /** The player's buildings change what is free and which way the horde takes. */
  private look() {
    const others = this.b.buildings.reduce((s, o) => (this.own.has(o.id) ? s : (s * 31 + o.id) | 0), 7)
    if (others === this.others) return
    this.others = others
    this.scouted = -1
    if (builds(this.mode)) this.survey()
  }
  /** Looks for a place where a wall stops the horde instead of sending it another way, a few places at a time. Before each wave it looks again, for the towers that stand by then. */
  private scout() {
    const { b } = this, { gates } = b.map, stands = !!this.dam && b.walls.some(p => Math.hypot(p.x - this.dam!.x, p.z - this.dam!.z) < 13)
    if (this.scouted !== b.wave && !stands && !this.places.length) {
      this.scouted = b.wave
      this.pick = null
      const guns = b.buildings.filter(t => t.tower?.ground)
      for (const r of b.roads) for (let i = Math.floor(r.n * .3); i < r.n * .88; i += 3) {
        const x = r.x[i], z = r.z[i]
        if (this.places.some(p => Math.hypot(p.x - x, p.z - z) < 2)) continue
        const [a, c] = b.spanWall(x, z, 12), wide = Math.hypot(a.x - c.x, a.z - c.z)
        if (wide < 4) continue
        // Whoever is held up has to stand where the towers can shoot.
        const cover = guns.reduce((n, t) => n + (Math.hypot(t.x - r.x[i - 4], t.z - r.z[i - 4]) < t.tower!.range ? 1 : 0), 0)
        if (cover < 3 || cover < guns.length / 2) continue
        this.places.push({ a, b: c, x, z, ways: 0, top: 0, worth: cover * 4 - wide * 1.2 - Math.abs(i / r.n - .64) * 22 })
      }
      this.places.sort((p, q) => q.worth - p.worth)
      if (!this.places.length) this.dam = null
    }
    const grade = Math.max(0, WALLS.findIndex(k => b.hasWall(k)))
    for (let k = 0; k < 3 && this.places.length; k++) {
      const p = this.places.shift()!
      p.ways = b.dams(p.a, p.b, grade)
      const total = p.worth + p.ways / gates.length * 34
      if (p.ways && (!this.pick || total > this.pick.worth)) this.pick = { ...p, worth: total }
      // The rest are no better even if they stop everybody.
      if (this.pick && this.places.length && this.places[0].worth + 34 <= this.pick.worth) this.places = []
      if (this.places.length) continue
      this.dam = this.pick
      if (this.dam) for (const [i, k] of WALLS.entries()) if (b.hasWall(k) && (i === grade || b.dams(this.dam.a, this.dam.b, i) >= this.dam.ways)) this.dam.top = i
    }
  }
  protected free(kind: BuildKind, p: Point) { return !this.barred(p, planOf(kind).size / 2 - .1) && super.free(kind, p) }
  private note(o: Building | null) { if (o) this.own.add(o.id); return o }
  protected placeTower(kind: BuildKind) { return this.note(super.placeTower(kind)) }
  protected placeYard(kind: BuildKind) { return this.note(super.placeYard(kind)) }
  protected buy() {
    if (super.buy()) return true
    // More gold than there is to improve: grown labs and a second one of each kind, then more towers and camps wherever there is room.
    const { b } = this
    if (this.purse < RICH) return false
    for (const o of b.buildings) if (isLab(o.kind) && o.raise <= 0 && o.level < topLevel(o.kind) && this.purse >= b.upgradePrice(o) && b.upgrade(o.id, 0)) return true
    for (const lab of ['workshop', 'university'] as const) if (b.has(lab) && this.count(o => o.kind === lab) < LIMITS.labs && this.placeYard(lab)) return true
    const towers = this.count(o => isTower(o.kind)), camps = this.count(o => isCamp(o.kind))
    if (towers + camps >= this.most) return false
    const open = (towers <= camps ? ['holy', 'cannon', 'magic', 'arrow', 'bomb', 'flame'] : ['arcknights', 'mechs', 'spellblades', 'knights', 'warriors', 'barracks']) as BuildKind[], list = open.filter(k => b.has(k) && this.purse >= planOf(k).cost)
    const kind = list[(towers + camps) % Math.max(1, Math.min(3, list.length))]
    return !!kind && !!(towers <= camps ? this.placeTower(kind) : this.placeYard(kind))
  }

  // ---- the hero --------------------------------------------------------------------------------------------------------

  /** Called once for every engine step. */
  step(dt: number) {
    if (this.mode === 'off') return
    const { b } = this, h = b.hero
    if (h.px || h.pz) this.hands = GRACE
    else if (this.hands > 0 && !h.route && !h.work.length) this.hands -= dt
    this.mendT -= dt
    this.postT -= dt
    if (this.leadsHero && (this.heroT -= dt) <= 0) { this.heroT = .3; this.scout(); if (this.hands <= 0) this.guide() }
    if ((this.t -= dt) > 0) return
    this.t = .5
    this.look()
    if (!builds(this.mode) || this.busy) return
    this.labs()
    for (let k = 0; k < 3; k++) if (!this.buy()) break
  }

  private guide() {
    const { b } = this, h = b.hero, c = b.crowd, w = this.dam ?? this.wallAt
    this.want = 0
    if (h.i < 0) { this.post = null; return }
    const x = c.x[h.i], z = c.z[h.i], road = w && b.roads.reduce<Route>((m, r) => (nearestOn(r, w.x, w.z).distance < nearestOn(m, w.x, w.z).distance ? r : m), b.roads[0])
    const near = c.around(FOE, x, z, 3) > 0, sky = this.flyers()
    // In the way of the charge nothing is worth finishing.
    if (h.work.length && !near) return
    if (w && road && !near) {
      const at = nearestOn(road, w.x, w.z).index, gap = this.gap(road, at)
      if (!this.busy && (this.dam && this.wall(this.dam, gap, x, z) || !sky && !this.want && this.lay(road, at, gap))) return
    }
    const front = sky ? null : this.front(), goal = sky ?? front?.at ?? w ?? this.home()
    if (!this.post || !this.goal || near || this.postT <= 0 || Math.hypot(goal.x - this.goal.x, goal.z - this.goal.z) > (front ? 3 : 5)) { this.post = this.stand(goal, sky ? null : front?.road ?? road, x, z); this.goal = goal; this.postT = 5 }
    const p = this.post
    if (!p || Math.hypot(p.x - x, p.z - z) < 1.3) return
    const r = h.route, end = r ? r.n - 1 : 0
    if (!r || Math.hypot(r.x[end] - p.x, r.z[end] - p.z) > 1.5) b.moveHero(p.x, p.z)
  }
  /** A place by the core, on the side the horde comes from. */
  private home(): Point { const { core } = this.b.map, r = this.b.roads[0], i = Math.max(0, r.n - 9); return this.b.roads.length ? { x: r.x[i], z: r.z[i] } : core }
  /** Where the foremost foes on the ground are, once they come near the towers. He stays with them until somebody else is well ahead. */
  private front(): { at: Point; road: Route } | null {
    const { b } = this, on = b.squads.list.filter(q => !q.side && !q.air && q.count)
    let first = on[0]
    for (const q of on) if (q.rem < first.rem) first = q
    const last = on.find(q => q.id === this.foe)
    if (last && last.rem < first.rem + 14) first = last
    this.foe = first?.id ?? 0
    if (!first) return null
    const road = b.roads.reduce<Route>((m, r) => (nearestOn(r, first.x, first.z).distance < nearestOn(m, first.x, first.z).distance ? r : m), b.roads[0]), i = nearestOn(road, first.x, first.z).index
    if (i < road.n * .4) return null
    const k = Math.max(0, Math.min(i + 3, road.n - 8))
    return { at: { x: road.x[k], z: road.z[k] }, road }
  }
  /** Between the core and the flyers that are closest to it, once they are near enough to worry about. */
  private flyers(): Point | null {
    const { b } = this, { core } = b.map
    let best: Point | null = null, bd = 48
    for (const q of b.squads.list) if (q.air && !q.side && q.count) { const d = Math.hypot(q.x - core.x, q.z - core.z); if (d < bd) { bd = d; best = q } }
    const k = 6 / Math.max(6, bd)
    return best && { x: core.x + (best.x - core.x) * k, z: core.z + (best.z - core.z) * k }
  }
  /** Metres of empty road before a place, as far as he cares to look. */
  private gap(road: Route, at: number) {
    for (let d = 0; d <= 30; d += 5) { const i = at - d; if (i < 0) break; if (this.b.crowd.around(FOE, road.x[i], road.z[i], 5) > 0) return d }
    return 99
  }
  /** Keeps the wall whole: all of it while the road is empty, and in the thick of it only what he can reach from where he stands. */
  private wall(w: Dam, gap: number, x: number, z: number) {
    const { b } = this
    if (this.mendT > 0 || !WALLS.some(k => b.hasWall(k))) return false
    const grade = WALLS.reduce((g, k, i) => (b.hasWall(k) && (g < 0 || i <= w.top && b.gold > b.wallPrice(i) * 14) ? i : g), -1), price = b.wallPrice(grade), all = b.planWall(w.a, w.b, grade).filter(p => !this.barred(p, 1.2))
    const work = gap > 12 ? all : all.filter(p => Math.hypot(p.x - x, p.z - z) < HERO.build - .5), whole = Math.round(Math.hypot(w.a.x - w.b.x, w.a.z - w.b.z) / 2)
    // Half a wall holds nobody up, so a new one waits until all of it can be paid.
    const least = price * (all.length >= whole ? work.length : Math.min(5, work.length))
    if (!work.length || this.allowance < least) return false
    if (b.gold < least + this.spare) { this.want = least; return false }
    this.mendT = gap > 12 ? 1.5 : 5
    return b.orderWork(work.slice(0, Math.floor(Math.min(this.allowance, b.gold - this.spare) / price)) as Work[]) > 0
  }
  /** Gold he does not touch while the player is the one who builds. */
  private get spare() { return this.mode === 'hero' && !this.rich ? 110 : 0 }
  /** Lays mines before the wall while nobody is about. */
  private lay(road: Route, at: number, gap: number) {
    const { b } = this, kinds = MINES.filter(k => b.hasMine(k))
    if (!kinds.length || gap < 30 || b.mines.length >= b.mineLimit) return false
    const giants = b.coming().some(k => UNITS[k.kind].big) || b.squads.list.some(q => !q.side && q.def.big)
    for (let n = 0, d = 3; n < b.mineLimit; n++, d += 5) {
      const i = at - d, x = road.x[i], z = road.z[i]
      if (i < 5) break
      if (b.mines.some(m => Math.hypot(m.x - x, m.z - z) < 3.5)) continue
      // Whoever is held up by the wall stands in the fire; further out come bolts for the giants, ice and plain powder.
      const want: Mine[] = n ? [...(giants ? ['storm'] as Mine[] : []), n % 2 ? 'frost' : 'blast', 'blast', 'frost', 'fire'] : ['fire', 'blast', 'frost', 'storm'], kind = want.find(k => kinds.includes(k))!
      const { cost } = MINE_PLANS[kind]
      if (this.allowance < cost) return false
      if (b.gold < cost + this.spare) { this.want = cost; return false }
      if (b.orderMine(x, z, kind)) return true
    }
    return false
  }
  /** The best place to stand: within reach of where he is needed, clear of the charge, and behind the wall rather than before it. */
  private stand(goal: Point, road: Route | null, x: number, z: number): Point | null {
    const { b } = this, { ground, core } = b.map, c = b.crowd
    const at = road ? nearestOn(road, goal.x, goal.z).index : 0, i = Math.max(0, at - 2), j = road ? Math.min(road.n - 1, at + 2) : 0
    const dx = road ? road.x[j] - road.x[i] : 0, dz = road ? road.z[j] - road.z[i] : 0, l = Math.hypot(dx, dz) || 1
    // If nothing there is safe, he falls back along the road.
    const spots: Point[] = [goal, ...(road ? [8, 16, 26].map(d => Math.min(road.n - 1, at + d)).map(k => ({ x: road.x[k], z: road.z[k] })) : [])]
    let best: Point | null = null, bs = -1e9
    spots.forEach((g, n) => {
      for (const r of [3.5, 5.5, 7.5]) for (let a = 0; a < 16; a++) {
        const px = g.x + Math.sin(a / 8 * Math.PI) * r, pz = g.z + Math.cos(a / 8 * Math.PI) * r
        if (!ground.inside(px, pz) || ground.clearAt(px, pz) < .7 || ground.roomAt(px, pz) < .7 || Math.hypot(px - core.x, pz - core.z) < CORE.radius + 1.6) continue
        const off = Math.min(...b.roads.map(o => nearestOn(o, px, pz).distance)), before = road && !n ? ((px - goal.x) * dx + (pz - goal.z) * dz) / l : 0
        const s = Math.min(off, 7.5) * 1.5 - Math.max(0, 5.5 - off) * 2 - r * .5 - n * 7 - Math.max(0, 1.5 - before) * 1.6 * (road && !n ? 1 : 0) - Math.hypot(px - x, pz - z) * .1 - Math.min(9, c.around(FOE, px, pz, 4.5)) * 2.5
        if (s > bs) { bs = s; best = { x: px, z: pz } }
      }
    })
    return best
  }
}
