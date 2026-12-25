// A plain player for tuning the levels and for the tests. It knows no secrets: it sees what a player sees and pays the same
// prices. Its plan is simple on purpose: towers and camps in turn, every soldier charges, and nobody ever gives a command. The
// player's own stand-in in autopilot.ts builds the same way and adds the tactics, which is what the harder levels ask for.
import type { Battle, Building } from './engine'
import { nearestOn, type Point, type Route } from './ground'
import { waveAt } from './levels'
import { SKILL_RANKS, WALLS, isCamp, isHall, isLab, isTower, labNeed, planOf, researchCost, skillCost, topLevel, type BuildKind, type Research } from './tech'
import { UNITS } from './units'
import { escape } from './wrath'

interface Site extends Point { cover: number; mid: number; road: number }
/** A line across the road for a wall, and where it meets the road. */
export interface Dam { a: Point; b: Point; x: number; z: number }
const TOWER_ORDER: BuildKind[] = ['arrow', 'cannon', 'magic', 'arrow', 'flame', 'bomb', 'holy', 'cannon', 'magic', 'arrow', 'bomb', 'holy']
const CAMP_ORDER: BuildKind[] = ['barracks', 'warriors', 'barracks', 'knights', 'spellblades', 'warriors', 'mechs', 'arcknights', 'knights', 'barracks', 'arcknights']
export const STUDY_ORDER = ['weapon', 'armour', 'open-cannon', 'shot', 'open-knights', 'core-hp', 'runes', 'wall-stone', 'open-holy', 'supply', 'core-power', 'open-bomb', 'open-spellblades', 'way-barracks', 'core-guard', 'mine-power', 'gears', 'open-mechs', 'mine-fire', 'masonry', 'open-eagles', 'way-warriors', 'open-arcknights', 'way-knights', 'sights', 'wall-iron', 'hero-power', 'open-griffins', 'way-arcknights', 'hero-life', 'way-spellblades', 'wings', 'mine-count', 'wall-count', 'wall-mithril', 'mine-storm', 'way-mechs', 'way-eagles', 'way-griffins']

export class Bot {
  private sites: Site[] = []
  private yards: Point[] = []
  protected wallAt: Dam | null = null
  protected t = 0
  private wallT = 0
  /** Gold spent on walls, and on labs and studies, so far. */
  private walled = 0
  protected studied = 0
  /** `walls` false plays without the hero's help, `labs` false never studies, `skill` below 1 decides less often, and each `taste` prefers other buildings and callings. */
  constructor(protected b: Battle, private o: { walls?: boolean; skill?: number; labs?: boolean; taste?: number } = {}) { this.survey() }
  private get taste() { return this.o.taste ?? 0 }
  /** Gold it may use, and how many towers and camps it wants at most. */
  protected get purse() { return this.b.gold }
  protected get most() { return 26 }
  /** Learning pays off slowly, so towers and camps come first: once this much gold is spent, a share of all that follows goes into labs and studies. */
  protected get school(): { after: number; share: number; first: 'workshop' | 'university' } { return { after: 600, share: .3, first: 'workshop' } }
  /** Gold still to be spent on learning. */
  protected get tuition() { const { after, share } = this.school; return Math.max(0, this.b.tally.spent - after) * share - this.studied }
  /** Whether a new lab would still have the time to earn its price. */
  protected get inTime() { return true }
  /** Studies in the order in which they are taken up. */
  protected get syllabus() { return STUDY_ORDER }

  /** Looks for ground that commands the road without standing on it. */
  protected survey() {
    const { b } = this, { map } = b, roads = b.roads
    this.sites = []; this.yards = []; this.wallAt = null
    for (let z = 10; z < map.h - 4; z += 2) for (let x = 3; x < map.w - 2; x += 2) {
      const p = b.snap(x, z)
      const near = Math.min(...roads.map(r => nearestOn(r, p.x, p.z).distance))
      if (b.canPlace('arrow', p.x, p.z).ok && near > 6.4 && near < 11.5) {
        let cover = 0, mid = 0, road = 0
        roads.forEach((r, k) => { let n = 0; for (let i = 8; i < r.n; i++) if (Math.hypot(r.x[i] - p.x, r.z[i] - p.z) < 12.5) { n++; mid += (r.n - i) } if (n > cover) road = k; cover += n })
        this.sites.push({ ...p, cover, mid: mid / Math.max(1, cover), road })
      }
      if (b.canPlace('barracks', p.x, p.z).ok && near > 7.5 && z > map.h * .35) this.yards.push(p)
    }
    // The best place for a wall is a narrow part of the road, within reach of the towers that will stand near it.
    let best = -1e9
    for (const r of roads) for (let i = Math.floor(r.n * .45); i < r.n * .82; i += 2) {
      const [a, c] = b.spanWall(r.x[i], r.z[i], 12), w = Math.hypot(a.x - c.x, a.z - c.z)
      if (w < 4) continue
      const shared = roads.reduce((s, o) => s + (nearestOn(o, r.x[i], r.z[i]).distance < 5 ? 1 : 0), 0)
      const s = shared * 14 - w * 1.4 - Math.abs(i / r.n - .66) * 20
      if (s > best) { best = s; this.wallAt = { a, b: c, x: r.x[i], z: r.z[i] } }
    }
  }
  protected free(kind: BuildKind, p: Point) { return this.b.canPlace(kind, p.x, p.z).ok }
  protected placeTower(kind: BuildKind) {
    const { b } = this, w = this.wallAt, towers = b.buildings.filter(t => isTower(t.kind))
    let best: Site | null = null, bs = -1e9
    for (const s of this.sites) {
      if (!this.free(kind, s)) continue
      const wall = w ? Math.max(0, 13 - Math.hypot(s.x - w.x, s.z - w.z)) : 0
      const same = towers.filter(t => t.kind === kind && Math.hypot(t.x - s.x, t.z - s.z) < 7).length
      const v = s.cover * 1.1 + wall * 1.6 - Math.abs(s.mid - 34) * .35 - same * 3
      if (v > bs) { bs = v; best = s }
    }
    return best ? b.build(kind, best.x, best.z) : null
  }
  /** The free site next to a spot, and no further off than that. */
  protected siteBy(kind: BuildKind, p: Point, within: number) {
    const d = (s: Point) => Math.hypot(s.x - p.x, s.z - p.z)
    return this.sites.filter(s => d(s) < within && this.free(kind, s)).sort((s, t) => d(s) - d(t))[0] as Point | undefined
  }
  protected placeYard(kind: BuildKind) {
    const { b } = this, { core } = b.map, lab = isLab(kind) || isHall(kind)
    let best: Point | null = null, bs = -1e9
    for (const p of this.yards) {
      if (!this.free(kind, p)) continue
      const d = Math.hypot(p.x - core.x, p.z - core.z), ahead = core.z - p.z
      const crowd = b.buildings.filter(o => Math.hypot(o.x - p.x, o.z - p.z) < 8).length
      const v = lab ? -Math.abs(d - 13) * .3 - Math.max(0, ahead) * .5 - crowd * .5 : -Math.abs(ahead - 16) * .35 - Math.abs(d - 18) * .3 - crowd * 1.5
      if (v > bs) { bs = v; best = p }
    }
    if (!best && isHall(kind)) best = this.anywhere(kind)
    return best ? b.build(kind, best.x, best.z) : null
  }
  /** Any free ground at all, off the road and rather near the core: by the time somebody thinks of the command tent the good places are taken. */
  private anywhere(kind: BuildKind) {
    const { b } = this, { map } = b, { core } = map
    let best: Point | null = null, bs = -1e9
    for (let z = 10; z < map.h - 3; z++) for (let x = 3; x < map.w - 3; x++) {
      const p = b.snap(x, z), v = -Math.hypot(p.x - core.x, p.z - core.z) + Math.min(8, ...b.roads.map(r => nearestOn(r, p.x, p.z).distance)) * 2
      if (v > bs && this.free(kind, p) && b.foresee(kind, p.x, p.z) === 'clear') { bs = v; best = p }
    }
    return best
  }
  protected count(f: (b: Building) => boolean) { return this.b.buildings.filter(f).length }
  private skyAhead() {
    for (let w = this.b.wave; w < this.b.wave + 2; w++) if (waveAt(this.b.level, w).some(g => UNITS[g.kind].air)) return true
    return this.b.crowd.count[2] > 0
  }

  /** Called once for every engine step. */
  step(dt: number) {
    if ((this.t -= dt) > 0) return
    this.t = .5 / (this.o.skill ?? 1)
    this.hero()
    this.labs()
    for (let k = 0; k < 3; k++) if (!this.buy()) break
  }
  protected buy() {
    const { b } = this, towers = this.count(x => isTower(x.kind)), camps = this.count(x => isCamp(x.kind) && !UNITS[x.camp!.unit].air), wings = this.count(x => isCamp(x.kind) && !!UNITS[x.camp!.unit].air)
    const tier = b.level.tier, late = b.unlimited ? Math.min(.8, b.wave / 20) : b.wave / b.level.waves.length
    // Something that must be there comes before anything that would be nice.
    if ((this.o.labs ?? true) && this.inTime) for (const lab of this.school.first === 'workshop' ? ['workshop', 'university'] as const : ['university', 'workshop'] as const) {
      const { cost } = planOf(lab)
      if (!b.has(lab) || this.count(x => x.kind === lab)) continue
      if (this.tuition < cost) break
      if (this.purse < cost || !this.placeYard(lab)) return false
      this.studied += cost
      return true
    }
    // Flyers that got through are answered with another camp of flyers.
    const { leaks } = b.tally, fromAbove = (leaks.bat ?? 0) * 2.4 + (leaks.gargoyle ?? 0) * 12 + (leaks.drake ?? 0) * 190
    if (this.skyAhead() && wings < 1 + Math.floor(late * tier * .8) + Math.min(2, Math.floor(fromAbove / 120))) {
      const kind = (['griffins', 'eagles', 'balloons'] as BuildKind[]).find(k => b.has(k) && this.purse >= planOf(k).cost)
      if (kind) return !!this.placeYard(kind)
    }
    const slots = 3 + Math.floor((b.wave + 1) * [1.6, 1.1, .85, .75, .7][tier])
    if (towers + camps < Math.min(slots, this.most)) {
      // More camps than the fortress can feed would only slow down all the others.
      const shoot = towers <= camps || b.mouths >= b.fed, list = shoot ? TOWER_ORDER : CAMP_ORDER, from = (shoot ? towers : camps) + this.taste * 2
      for (let k = 0; k < list.length; k++) {
        const kind = list[(from + k) % list.length]
        if (!b.has(kind)) continue
        if (this.purse < planOf(kind).cost) return false
        const made = isTower(kind) ? this.placeTower(kind) : this.placeYard(kind)
        if (made) return true
      }
    }
    // Otherwise improve what stands: cheapest worthwhile step first.
    let best: (() => boolean) | null = null, price = Infinity
    for (const x of b.buildings) {
      if (x.raise > 0) continue
      const up = b.upgradePrice(x)
      if (x.level < topLevel(x.kind) && up < price && (!isLab(x.kind) || x.level < 1 + Math.floor(late * 4) && this.tuition >= up)) { price = up; const calling = 1 + ((x.id + b.level.id + this.taste) % 2); best = () => b.upgrade(x.id, calling) && (isLab(x.kind) && (this.studied += up), true) }
      x.skills.forEach((r, i) => { if (r < SKILL_RANKS) { const c = skillCost(x.kind, r + 1) * 1.05; if (c < price) { price = c; best = () => b.train(x.id, i) } } })
    }
    return !!best && this.purse >= price && (best as () => boolean)()
  }
  /** Tactics are lost on those who only charge, and the specialists on somebody who never looks after them. */
  protected useful(r: Research) { return r.doctrine ? this.count(x => x.kind === r.doctrine) > 0 : !r.id.startsWith('tac-') && r.unlocks !== 'tent' }
  protected labs() {
    const { b } = this
    if (this.purse < 50 || this.tuition <= 0) return
    for (const lab of b.buildings) {
      if (!isLab(lab.kind) || lab.study || lab.raise > 0) continue
      const list = b.studiesFor(lab.kind as 'workshop' | 'university')
      const open = (r: Research) => { const rank = (b.studies[r.id] ?? 0) + 1; return rank <= r.max && lab.level >= labNeed(r, rank) && this.purse >= researchCost(r, rank) * 1.1 }
      const need = (r: Research) => this.useful(r)
      let best: Research | null = null, bs = Infinity
      for (const r of list) {
        if (!open(r) || !need(r)) continue
        const at = this.syllabus.indexOf(r.id), s = (at < 0 ? 40 : at) + (b.studies[r.id] ?? 0) * 9
        if (s < bs) { bs = s; best = r }
      }
      if (best && b.study(lab.id, best.id)) this.studied += researchCost(best, (b.studies[best.id] ?? 0) + 1)
    }
  }
  private hero() {
    const { b } = this, w = this.wallAt
    if (this.o.walls === false || !w || b.hero.i < 0) return
    const grade = WALLS.reduce((g, k, i) => (b.hasWall(k) && b.gold > b.wallPrice(i) * 14 ? i : g), 0)
    const c = b.crowd, x = c.x[b.hero.i], z = c.z[b.hero.i], out = escape(b, x, z)
    if (out) { b.moveHero(out.x, out.z); return }
    // Stand behind the wall, towards the core and a little off the road.
    const road = b.roads.reduce<Route>((m, r) => (nearestOn(r, w.x, w.z).distance < nearestOn(m, w.x, w.z).distance ? r : m), b.roads[0]), at = nearestOn(road, w.x, w.z).index
    const i = Math.min(road.n - 1, at + 7)
    if (!b.hero.work.length && Math.hypot(road.x[i] - x, road.z[i] - z) > 3 && !b.hero.route) b.moveHero(road.x[i], road.z[i])
    if (!b.level.walls.length) return
    this.wallT -= this.o.skill ? .5 / this.o.skill : .5
    if (this.wallT > 0 || b.gold < b.wallPrice(grade) * 5 + 60 || b.hero.work.length) return
    this.wallT = 6
    // Every wall is torn down sooner or later, so it only ever gets a small share of the purse.
    if (this.walled < b.tally.spent * .14 + 60) this.walled += b.orderWall(w.a, w.b, grade) * b.wallPrice(grade)
    if (b.level.mines.length && b.mines.length < b.mineLimit && b.gold > 160) {
      const k = Math.max(4, at - 6 - b.mines.length * 4)
      const kind = (['fire', 'frost', 'blast'] as const).find(m => b.hasMine(m)) ?? 'blast'
      if (!b.mines.some(m => Math.hypot(m.x - road.x[k], m.z - road.z[k]) < 3)) b.orderMine(road.x[k], road.z[k], kind)
    }
  }
}
