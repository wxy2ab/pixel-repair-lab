// The autopilot: tests and balance scripts use it to prove that every level can be won with ordinary play (build,
// upgrade, repair pads, raise the hero's walls and use hero skills), and players can hand it the whole game, only
// the towers, or only the hero.
import { actIndex } from './acts'
import { Engine, projectOnPath, samplePath, type EngineOptions, type Tower } from './engine'
import { ENEMIES } from './enemies'
import { BARRIERS, dragonCost, HERO_SKILLS, MAX_BARRIERS, type BarrierKind, type HeroSkillId } from './hero'
import { standing } from './hosts'
import { getLevel } from './levels'
import { TOWERS } from './towers'
import type { Difficulty, LevelDef, TowerKind } from './types'

const ANTI_AIR: TowerKind[] = ['archer', 'mage', 'lightning', 'ballista', 'fire', 'elemental', 'elves', 'rocket', 'balloon', 'outriders']
const ROTATION: TowerKind[] = ['archer', 'barracks', 'mage', 'cannon', 'archer', 'bomb', 'lightning', 'mage', 'ballista', 'fire',
  'ratnest', 'outriders', 'elemental', 'rocket', 'binding', 'quake', 'elves', 'balloon', 'cannon', 'cavalry', 'necro', 'lightning', 'archer', 'bomb']
/** Specialisation picked by the bot for each tower kind (index into the tower's specs). */
const SPEC_PICK: Partial<Record<TowerKind, number>> = {
  archer: 1, mage: 0, cannon: 0, bomb: 2, lightning: 0, ballista: 2, fire: 0, elemental: 0, rocket: 0, balloon: 1,
}

export interface BotResult {
  level: number; won: boolean; lives: number; stars: number; time: number; waves: number; heroLevel: number; towers: number; gold: number
  /** Hero experience and skill ranks at the end, to carry into the next level. */
  heroXp: number; heroRanks: Record<string, number>
}
/** What the autopilot looks after: everything, only towers (with pads and jams), or only the hero (with walls). */
export type BotMode = 'all' | 'towers' | 'hero'
/** Skills worth points first: damage the hero aims, then crowd control, summons, then the rest. */
const SKILL_PRIORITY: Record<string, number> = { strike: 0, chain: 0, line: 1, nova: 1, zone: 2, summon: 3, turret: 3, mark: 4, warp: 4, rally: 4, overclock: 4, dragon: 5,
  charge: 1, stampede: 0, patrol: 0, flash: 0, freeze: 1, gale: 1, mines: 1, lances: 1, fate: 1, detonate: 2, convert: 2, falcon: 2, bulwark: 2, risen: 3, gate: 3, bear: 3, hymn: 3 }

export class Bot {
  mode: BotMode = 'all'
  protected padOrder: number[]
  private plan: TowerKind[] = []
  private thinkT = 0
  /** Gold put aside for the next wall. */
  protected reserve = 0
  /** Seconds between two war orders. Whoever has quick hands beats this easily. */
  protected beat = 4
  /** Most towers it refits for the next host. */
  protected swaps = 4
  private drumT = 0
  private regrouped = -1
  private flyers: boolean
  private airShare: number

  constructor(protected engine: Engine, mode: BotMode = 'all') {
    this.mode = mode
    const level = engine.level
    this.flyers = level.waves.some(w => w.groups.some(g => ENEMIES[g.kind].flying))
    // Share of anti-air towers: half, more where flyers make up much of the level or a flying boss comes.
    let air = 0, all = 0
    for (const w of level.waves) for (const g of w.groups) {
      const hp = ENEMIES[g.kind].hp * g.count
      all += hp
      if (ENEMIES[g.kind].flying) air += hp
    }
    const flyingBoss = level.waves.some(w => w.groups.some(g => ENEMIES[g.kind].flying && ENEMIES[g.kind].boss))
    this.airShare = Math.min(.7, Math.max(flyingBoss ? .6 : .5, .3 + 1.2 * air / Math.max(1, all)))
    this.padOrder = this.rankPads(level)
    this.plan = this.replan()
  }

  /** Build rotation from the towers the level offers, after the player switched any off. */
  replan() {
    const towers = this.engine.level.towers
    const unlocked = ROTATION.filter(k => towers.includes(k))
    this.plan = unlocked.length ? unlocked : towers.length ? [...towers] : ['archer']
    return this.plan
  }

  /** Pads in the order to build on: the ones that see the most road first, but a lane that already has plenty of towers
   * counts for less, so a lane far from the others still gets its share. Caves and detours count for less until they open. */
  private rankPads(level: LevelDef) {
    const map = level.map
    const lanes = this.engine.paths.map(p => p.pts.filter((_, i) => i % 2 === 0))
    const weight = lanes.map((_, l) => (l < map.lanes ? 1 : .4))
    const cover = map.pads.map(pad => lanes.map(pts => pts.filter(s => Math.hypot(s.x - pad.x, s.z - pad.z) < 7).length / Math.max(1, pts.length)))
    const load = lanes.map(() => 0)
    const order: number[] = []
    const left = new Set(map.pads.map((_, i) => i))
    while (left.size) {
      let best = -1, bestScore = -1
      for (const i of left) {
        const score = cover[i].reduce((t, c, l) => t + c * weight[l] / (1 + load[l] * 2), 0)
        if (score > bestScore) { bestScore = score; best = i }
      }
      order.push(best)
      left.delete(best)
      cover[best].forEach((c, l) => { load[l] += c })
    }
    return order
  }

  private nextKind(): TowerKind {
    const e = this.engine, built = e.towers.filter(Boolean) as Tower[]
    // With a host on the road the next tower is the next one in the list that it cannot shrug off.
    const host = e.level.acts?.[actIndex(e.level.acts, Math.min(e.wave, e.waveCount - 1))].host
    if (host) {
      const good = this.plan.filter(k => standing(host, k) === 'answer')
      const many = (kind: TowerKind) => built.filter(t => t.kind === kind).length
      if (good.length) return good.reduce((a, b) => (many(b) < many(a) ? b : a))
    }
    const air = built.filter(t => ANTI_AIR.includes(t.kind)).length
    if (this.flyers && built.length >= 2 && air < Math.ceil(built.length * this.airShare)) {
      const options = this.plan.filter(k => ANTI_AIR.includes(k))
      if (options.length) return options[built.length % options.length]
    }
    return this.plan[built.length % this.plan.length]
  }

  think(dt: number) {
    const e = this.engine
    this.thinkT -= dt
    if (this.thinkT > 0) return
    this.thinkT = .5
    if (e.phase === 'won' || e.phase === 'lost') return
    const towers = this.mode !== 'hero', hero = this.mode !== 'towers'
    if (towers) this.clearJams()
    if (hero) this.fortify()
    else this.reserve = 0
    if (towers) {
      if (e.truce && this.regrouped !== e.wave) { this.regrouped = e.wave; this.regroup() }
      this.spend()
      if (e.drums && (this.drumT -= .5) <= 0) this.drum()
    }
    if (hero) { if (e.wonder) this.tend(); if (!e.wonder?.job) this.heroic() }
    if (this.mode !== 'all') return
    if (e.phase === 'prep' && e.towers.some(Boolean)) e.callWave()
    else if (e.canCallWave() && !e.enemies.length) e.callWave()
  }

  /** Taps rubble and ice away (about six taps a second) and pays for seals. */
  private clearJams() {
    const e = this.engine
    e.level.map.pads.forEach((_, pad) => {
      const jam = e.jamOf(pad)
      if (!jam) return
      if (jam.mode === 'seal') { if (e.gold >= jam.cost) e.clearSeal(pad) }
      else for (let i = 0; i < 3; i++) e.tapPad(pad)
    })
  }

  /** While both sides change their guard: the towers the next host shrugs off make way for some it cannot, best for those
   * that also serve against whoever comes later. */
  protected regroup() {
    const e = this.engine, [act, ...later] = e.level.acts!.slice(e.truce!.act), { host } = act
    const built = () => e.towers.filter(t => t && !t.neutral) as Tower[]
    const weak = built().filter(t => standing(host, t.kind) === 'blunt').sort((a, b) => b.paid - a.paid)
    const lasts = (kind: TowerKind) => later.filter(next => standing(next.host, kind) === 'answer').length
    for (const t of weak.slice(0, this.swaps)) {
      // One team of soldiers stays on the road, and no sort of tower takes over.
      if (t.stats.soldiers && built().filter(o => o.stats.soldiers).length < 2) continue
      const many = (kind: TowerKind) => built().filter(o => o.kind === kind).length
      const [kind] = this.engine.level.towers.filter(k => standing(host, k) === 'answer' && many(k) < 3).sort((a, b) => many(a) - many(b) || lasts(b) - lasts(a))
      if (kind) e.refit(t.id, kind)
    }
  }
  /** Gives the war order that catches most enemies, as long as it is worth the breath. */
  private drum() {
    const e = this.engine
    let best: TowerKind | null = null, most = 3.5
    for (const [kind, left] of e.drums!) {
      const load = left > 0 ? 0 : e.captain(kind)?.load ?? 0
      if (load > most) { best = kind; most = load }
    }
    if (best && e.warOrder(best)) this.drumT = this.beat
  }

  protected spend() {
    const e = this.engine
    const gold = () => e.gold - this.reserve
    for (let guard = 0; guard < 6; guard++) {
      const built = e.towers.filter(Boolean) as Tower[]
      const free = this.padOrder.filter(i => !e.towers[i] && e.padState[i] === 'open')
      const usable = e.padState.filter(st => st === 'open' || st === 'ruined').length
      // A battle in acts starts with a full purse, so there the gold decides how many towers go up.
      const wealth = e.level.acts ? (e.gold + built.reduce((n, t) => n + t.paid, 0)) / 360 : 0
      const wantTowers = Math.min(usable, Math.max(3 + Math.ceil(e.wave * .75), Math.floor(wealth)))
      // Rebuild a ruined pad once the open ones are taken, or when it is one of the best spots and gold allows.
      const ruined = this.padOrder.find(i => e.padState[i] === 'ruined')
      if (ruined !== undefined && (free.length === 0 || this.padOrder.indexOf(ruined) < 4) && built.length >= Math.min(3, wantTowers)
        && gold() >= e.level.repairCost + 60) { e.repairPad(ruined); continue }
      if (free.length && built.length < wantTowers) {
        const kind = this.nextKind()
        if (gold() >= e.buildCost(kind)) { e.build(free[0], kind); continue }
        return
      }
      // Cheapest improvement first keeps the defence balanced.
      let best: { cost: number; act: () => boolean } | null = null
      for (const t of built) {
        const up = e.upgradeCost(t)
        if (up !== null) { if (!best || up < best.cost) best = { cost: up, act: () => e.upgrade(t.id) }; continue }
        const specs = TOWERS[t.kind].specs
        if (!specs.length) continue
        if (!t.spec) {
          const spec = specs[(SPEC_PICK[t.kind] ?? 0) % specs.length]
          const cost = e.specCost(t.kind, spec.id) ?? spec.cost
          if (!best || cost < best.cost) best = { cost, act: () => e.chooseSpec(t.id, spec.id) }
          continue
        }
        const spec = specs.find(s => s.id === t.spec)!
        for (const sk of spec.skills) {
          const cost = e.skillCost(t, sk.id)
          if (cost !== null && (!best || cost < best.cost)) best = { cost, act: () => e.upgradeSkill(t.id, sk.id) }
        }
      }
      if (free.length && (!best || best.cost > e.buildCost(this.nextKind()) * 1.6)) {
        const kind = this.nextKind()
        if (gold() >= e.buildCost(kind)) { e.build(free[0], kind); continue }
        return
      }
      if (best && gold() >= best.cost) { best.act(); continue }
      if (!best && e.level.formations && !free.length && e.upgradeCastle()) continue
      return
    }
  }

  /** Once the towers stand, spare gold goes into the best wall the hero can raise, on the main road short of the castle. */
  private fortify() {
    const e = this.engine
    const h = e.hero
    this.reserve = 0
    // One wall once archer walls unlock, two with cannon walls, three with the fort.
    const want = h.level >= 12 ? 3 : h.level >= 8 ? 2 : 1
    if (e.wave < 3 || h.build || h.unit.dead || e.wonder?.job || e.barrierCount() >= Math.min(MAX_BARRIERS, want)) return
    const built = e.towers.filter(Boolean).length
    const usable = e.padState.filter(st => st === 'open').length
    if (this.mode === 'all' && built < Math.min(usable, 6)) return
    const kind = (['fortress', 'cannonwall', 'archwall'] as BarrierKind[]).find(k => {
      const def = BARRIERS[k]
      return h.level >= def.unlock && !(def.limit && e.barriers.filter(b => b.kind === k && !b.wonder).length >= def.limit)
    })
    if (!kind) return
    if (e.gold < e.barrierCost(kind)) { this.reserve = this.mode === 'all' ? e.barrierCost(kind) : 0; return }
    // Raise it where the most towers can shoot whatever it holds up, nearer the castle when that is a tie.
    const towers = e.towers.filter(Boolean) as Tower[]
    let best: { x: number; z: number; score: number } | null = null
    for (const lane of new Set(e.lane)) {
      const path = e.paths[lane]
      if (!path) continue
      for (let frac = .3; frac <= .9; frac += .02) {
        const p = samplePath(path, path.length * frac)
        if (e.barrierProblem(kind, p.x, p.z)) continue
        const score = towers.filter(t => Math.hypot(t.x - p.x, t.z - p.z) < 6.5).length + frac
        if (!best || score > best.score) best = { x: p.x, z: p.z, score }
      }
    }
    if (best) e.orderBarrier(kind, best.x, best.z)
  }

  /** Uses what only this map has, when it pays. Playing the hero alone, it leaves the player's gold where it is. */
  private tend() {
    const e = this.engine, tip = e.wonder!.advice()
    if (!tip || (this.mode === 'hero' && e.wonder!.price(e.wonder!.spots[tip[0]], tip[1]) > 0)) return
    e.useWonder(tip[0], tip[1])
  }

  private heroic() {
    const e = this.engine
    const h = e.hero
    const skills = [...e.kit].sort((a, b) => SKILL_PRIORITY[HERO_SKILLS[a].effect.kind] - SKILL_PRIORITY[HERO_SKILLS[b].effect.kind])
    for (const id of skills) {
      while (h.points > 0 && (h.ranks[id] ?? 0) < HERO_SKILLS[id].maxRank && e.upgradeHeroSkill(id)) { /* spend */ }
    }
    const alive = e.enemies.filter(x => !x.dead)
    if (!alive.length) {
      // Stand near the castle side of the busiest road.
      const path = e.paths[e.lane[0]]
      const spot = samplePath(path, path.length * .72)
      if (!h.order && !h.build && Math.hypot(h.unit.x - spot.x, h.unit.z - spot.z) > 2.5) e.moveHero(spot.x, spot.z)
      return
    }
    const front = alive.reduce((best, x) => (x.dist / e.paths[x.path].length > best.dist / e.paths[best.path].length ? x : best), alive[0])
    const progress = front.dist / e.paths[front.path].length
    // A boss past the first third of its road comes first: the hero holds it up or, if it flies, shoots it on the way.
    // Otherwise guard the most advanced ground enemy once it gets close to the castle.
    const bosses = alive.filter(x => x.def.boss && x.dist / e.paths[x.path].length > .3)
    const lead = bosses.length ? bosses.reduce((a, b) => (b.dist / e.paths[b.path].length > a.dist / e.paths[a.path].length ? b : a)) : null
    const guard = lead ?? (progress > .55 && !front.def.flying ? front : null)
    if (guard && !h.unit.dead && !h.build) {
      const d = Math.hypot(h.unit.x - guard.x, h.unit.z - guard.z)
      if (d > (guard.def.flying ? 2 : 3) && (!h.unit.engaged.length || guard !== front)) e.moveHero(guard.x, guard.z)
    }
    // Where they stand closest together. Every pair is looked at once, for there may be three hundred on the road.
    const near = new Uint16Array(alive.length)
    for (let i = 0; i < alive.length; i++) {
      const { x, z } = alive[i]
      for (let k = i + 1; k < alive.length; k++) if ((alive[k].x - x) ** 2 + (alive[k].z - z) ** 2 < 2.4 ** 2) { near[i]++; near[k]++ }
    }
    let cluster = alive[0], count = 0
    alive.forEach((a, i) => {
      const c = near[i] + 1 + (a.def.boss ? 4 : 0)
      if (c > count) { cluster = a; count = c }
    })
    const boss = !!e.boss()
    const ahead = () => {
      const road = projectOnPath(e.paths[front.path], front.x, front.z)
      return samplePath(e.paths[front.path], Math.min(e.paths[front.path].length - 1, road.along + 2))
    }
    const close = (r: number) => alive.filter(x => Math.hypot(x.x - h.unit.x, x.z - h.unit.z) < r)
    for (const id of e.kit) {
      if (!e.skillReady(id)) continue
      const fx = HERO_SKILLS[id].effect
      switch (fx.kind) {
        case 'nova': {
          const around = alive.filter(x => Math.hypot(x.x - h.unit.x, x.z - h.unit.z) < fx.r - .1).length
          if (around >= 3 || (around >= 1 && boss)) e.castSkill(id)
          break
        }
        case 'strike': case 'zone': case 'mark':
          if (count >= 4) e.castSkill(id, cluster.x, cluster.z)
          break
        case 'chain':
          if (alive.length >= 3 || boss) e.castSkill(id)
          break
        case 'line':
          if (count >= 3 && Math.hypot(cluster.x - h.unit.x, cluster.z - h.unit.z) < fx.len - 1) e.castSkill(id, cluster.x, cluster.z)
          break
        case 'summon':
          if (progress > .5) { const p = ahead(); e.castSkill(id, p.x, p.z) }
          break
        case 'turret':
          if (progress > .4) { const p = ahead(); e.castSkill(id, p.x + 1.5, p.z + 1.5) }
          break
        case 'overclock': {
          if (!(boss || alive.length >= 10)) break
          // The towers nearest the front gain the most from the boost.
          const towers = e.towers.filter(Boolean) as Tower[]
          const near = towers.sort((a, b) => Math.hypot(a.x - front.x, a.z - front.z) - Math.hypot(b.x - front.x, b.z - front.z))[0]
          if (near) e.castSkill(id, near.x, near.z)
          break
        }
        case 'rally':
          if (boss || alive.length >= 14) e.castSkill(id)
          break
        case 'warp':
          if (boss || alive.length >= 20) e.castSkill(id)
          break
        case 'charge':
          // It ends in the middle of them, so not with one foot in the grave.
          if (count >= 3 && !cluster.def.flying && h.unit.hp > h.unit.maxHp * .35 && Math.hypot(cluster.x - h.unit.x, cluster.z - h.unit.z) < fx.len + .5) e.castSkill(id, cluster.x, cluster.z)
          break
        case 'bulwark':
          if (close(fx.r + 2).filter(x => !x.def.flying).length >= 5 || (h.unit.hp < h.unit.maxHp * .4 && close(2.5).length)) e.castSkill(id)
          break
        case 'flash':
          if (close(fx.reach).length >= 4 || (lead && close(fx.reach).includes(lead))) e.castSkill(id)
          break
        case 'detonate':
          if (alive.filter(x => x.burnT > .5).length >= 5 || (lead && lead.burnT > .5)) e.castSkill(id)
          break
        case 'gale':
          if (close(7).length >= 4 || (lead && close(7).includes(lead))) e.castSkill(id)
          break
        case 'falcon':
          if (boss || alive.filter(x => x.def.flying).length >= 3 || alive.length >= 12) e.castSkill(id)
          break
        case 'freeze':
          if (count >= 4) e.castSkill(id, cluster.x, cluster.z)
          break
        case 'gate':
          if (progress > .6 && !front.def.flying && alive.length >= 4) { const p = ahead(); e.castSkill(id, p.x, p.z) }
          break
        case 'mines':
          if (progress > .35 && !front.def.flying) { const p = ahead(); e.castSkill(id, p.x, p.z) }
          break
        case 'convert': case 'risen':
          if (count >= 4 && !cluster.def.flying) e.castSkill(id, cluster.x, cluster.z)
          break
        case 'hymn':
          if (e.units.filter(a => !a.dead && Math.hypot(a.x - h.unit.x, a.z - h.unit.z) < fx.r).length >= 3 && close(fx.r + 1).length >= 4) e.castSkill(id, h.unit.x, h.unit.z)
          break
        case 'stampede': case 'patrol':
          if (count >= 4 || (lead && fx.kind === 'patrol')) {
            const road = projectOnPath(e.paths[cluster.path], cluster.x, cluster.z), p = samplePath(e.paths[cluster.path], Math.min(e.paths[cluster.path].length - 1, road.along + 3))
            e.castSkill(id, p.x, p.z)
          }
          break
        case 'bear':
          if (h.unit.engaged.length && (alive.length >= 8 || boss)) e.castSkill(id)
          break
        case 'lances':
          if (boss || alive.length >= 6) e.castSkill(id)
          break
        case 'fate':
          if (count >= 4) e.castSkill(id, cluster.x, cluster.z)
          break
        case 'dragon':
          if ((boss || alive.length >= 12) && e.gold >= dragonCost(h.ranks.dragon ?? 1) + (this.mode === 'all' ? 120 : 0)) e.castSkill(id)
          break
      }
    }
  }
}

export interface RunOptions extends EngineOptions { seed?: number; maxTime?: number; difficulty?: Difficulty
  /** Who plays: the autopilot unless a script brings its own. */
  player?: (engine: Engine) => Bot }
export function runLevel(levelOrNumber: LevelDef | number, opts: RunOptions = {}): BotResult {
  const level = typeof levelOrNumber === 'number' ? getLevel(levelOrNumber, opts.difficulty) : levelOrNumber
  const engine = new Engine(level, opts.seed ?? 1, { hero: opts.hero, tech: opts.tech, towersOff: opts.towersOff })
  const bot = opts.player?.(engine) ?? new Bot(engine)
  const maxTime = opts.maxTime ?? 2400
  while (engine.phase !== 'won' && engine.phase !== 'lost' && engine.time < maxTime) {
    bot.think(1 / 30)
    engine.step()
    engine.events.length = 0
  }
  return {
    level: level.number, won: engine.phase === 'won', lives: engine.lives, stars: engine.phase === 'won' ? (engine.lives >= engine.maxLives - 2 ? 3 : engine.lives >= engine.maxLives / 2 ? 2 : 1) : 0,
    time: Math.round(engine.time), waves: engine.wave, heroLevel: engine.hero.level, towers: engine.towers.filter(Boolean).length, gold: engine.gold,
    heroXp: engine.hero.xp, heroRanks: { ...engine.hero.ranks },
  }
}
