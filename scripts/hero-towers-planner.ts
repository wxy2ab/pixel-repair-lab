// A player who reads the enemy overview. The autopilot in the game builds a fixed rotation of towers whatever is coming;
// this one works out what each tower, upgrade and specialization would do to the waves ahead and buys the best value.
// The balance scripts use it to prove that a level the autopilot loses can still be won by planning for it. Everything
// it knows is on the start card and in the enemy guide: kinds, numbers, armour, magic resistance and the road each takes,
// which towers a company is trained against, and what the strategist announced for the next wave.
import { ACT_START, actIndex } from '../src/web/minigames/hero-towers/acts'
import { Bot } from '../src/web/minigames/hero-towers/bot'
import type { Engine, EngineOptions, Tower } from '../src/web/minigames/hero-towers/engine'
import { ENEMIES } from '../src/web/minigames/hero-towers/enemies'
import { HERO_MAX_LEVEL, heroXpFor } from '../src/web/minigames/hero-towers/hero'
import { FITTED, HOSTS, standing, type HostKind } from '../src/web/minigames/hero-towers/hosts'
import { isRival, RIVAL_FILES } from '../src/web/minigames/hero-towers/rivals'
import { SCOUTING } from '../src/web/minigames/hero-towers/rivalWaves'
import { applyTech, TECH_COSTS, TECH_MAX, TECH_ORDER, techRank, type TechId, type TechLevels } from '../src/web/minigames/hero-towers/tech'
import { computeTowerStats, TOWERS } from '../src/web/minigames/hero-towers/towers'
import type { Active, Difficulty, TowerKind, TowerStats } from '../src/web/minigames/hero-towers/types'

/** One kind of enemy in the waves ahead: total health, the most of it in a single wave, health of one, and how it takes a hit. */
interface Foe { kind: string; total: number; peak: number; hp: number; armor: number; mr: number; air: boolean; boss: boolean; crowd: number; speed: number; lanes: number[]; host?: HostKind }
const AHEAD = 4
/** What to expect of a tower against a company trained for it. Its crew aims at others while there are any, so a wing that
 * shrugs off its shots gets next to nothing. Those on foot stay in range for longer. */
const blunted = (kind: string) => (ENEMIES[kind].flying ? .04 : .35)
const avg = ([a, b]: [number, number]) => (a + b) / 2
/** What experience teaches about the sums below: the damage a kind really did in battles with acts, against what they promise,
 * on the ground and in the air. A fire tower burns whole columns, and a ballista often fires at someone already dying. */
const PROVEN: Partial<Record<TowerKind, readonly [ground: number, sky: number]>> = {
  rocket: [2, 2], binding: [2.4, 1.5], fire: [1.75, 1.5], bomb: [1.35, 1], archer: [1.35, 1.3], mage: [1.25, .9], lightning: [1.2, 2.4], ratnest: [1.15, 1],
  elves: [1.1, .8], balloon: [.95, 2.4], ballista: [.85, .8], outriders: [.8, .65], elemental: [.8, .8],
}

/** Damage a second these stats deal to a stream of one kind of enemy that keeps the tower busy. */
export function output(s: TowerStats, foe: Foe): number {
  if (foe.air ? s.targets === 'ground' : s.targets === 'air') return 0
  const through = (type: string, pen = 0) => type === 'physical' ? 1 - Math.max(0, foe.armor - (s.shred?.armor ?? 0)) * (1 - pen)
    : type === 'magic' ? 1 - Math.max(0, foe.mr - (s.mrShred?.mr ?? 0)) : 1
  // A blast catches more of a dense rank; a boss stands alone.
  const caught = (r: number, limit = 99) => foe.boss ? 1 : Math.min(limit, 1 + r * r * foe.crowd)
  const hit = (dmg: number, type: string, pen = 0) => Math.min(foe.hp, dmg * through(type, pen))
  const crit = 1 + (s.crit ? s.crit.chance * (s.crit.mult - 1) : 0)
  const special = (foe.air ? s.airMul : 1) * (foe.boss ? s.bossMul : 1) * (1 + (s.mark?.amp ?? 0))
  let shots = 1 / s.interval
  let dmg = avg(s.dmg) * crit * special
  if (s.style === 'arrow' && foe.armor <= .15) dmg *= 1.25
  let hits = s.style === 'balloon' && foe.air ? 1 : caught(s.splash)
  for (let i = 1, f = 1; i <= s.chains; i++) { f *= s.chainFalloff; hits += foe.boss ? 0 : f * Math.min(1, foe.crowd) }
  hits += (s.targetsCount - 1) * (s.secondaryMul ?? 1) * (foe.boss ? .15 : 1) + (foe.boss ? 0 : Math.min(s.pierce, 4) * .45)
  if (s.balloons) shots *= s.balloons.count
  if (s.runners?.reload) { shots = s.runners.count / s.runners.reload * (s.runners.volley ?? 1) * .6 }
  const pen = foe.air && s.style === 'rocket' ? Math.max(.7, s.armorPen) : s.armorPen
  let out = shots * hits * hit(dmg, s.type, pen)
  if (s.burn) out += Math.min(1, s.burn.t * shots * hits / 3) * s.burn.dps * through('magic') * Math.min(3, hits)
  if (s.poison) out += Math.min(1, s.poison.t * shots) * s.poison.dps * Math.min(3, hits)
  if (s.auraDps) out += s.auraDps.dps * caught(s.auraDps.r, 8) * through(s.auraDps.type)
  if (s.bomblets) out += shots * s.bomblets.count * hit(dmg * s.bomblets.frac, s.type) * caught(s.bomblets.r) * .6
  if (s.zoneOnHit) out += s.zoneOnHit.dps * s.zoneOnHit.dur / Math.max(s.zoneOnHit.cd, s.interval) * caught(s.zoneOnHit.r, 6) * through(s.zoneOnHit.type)
  for (const a of s.actives) out += active(a, foe, hit, caught)
  if (s.soldiers) {
    const u = s.soldiers
    if (!foe.air || u.ranged?.air) out += u.count * hit(avg(u.dmg) * (u.ranged?.dmgMul ?? 1), u.ranged?.type ?? 'physical') / u.interval * .7
  }
  return out
}
function active(a: Active, foe: Foe, hit: (d: number, t: string, p?: number) => number, caught: (r: number, limit?: number) => number): number {
  switch (a.kind) {
    case 'rain': return foe.air && !a.air ? 0 : hit(a.dmg, a.type) * caught(a.r, a.limit) / a.cd
    case 'strike': return hit(a.dmg, a.type) / a.cd
    case 'multiStrike': return hit(a.dmg, a.type) * (foe.boss ? 1 : a.count) / a.cd
    case 'barrage': return hit(a.dmg, a.type) * (foe.boss ? 1 : 5) / a.cd
    case 'zone': return foe.air ? 0 : a.dps * a.dur * caught(a.r, a.limit ?? 8) / a.cd
    case 'line': return foe.air && !a.air ? 0 : hit(a.dmg, a.type) * (foe.boss ? 1 : 3) / a.cd
    case 'nova': return foe.air ? 0 : hit(a.dmg, a.type) * caught(a.r, 8) / a.cd
    case 'chainOrb': return hit(a.dmg, a.type) * (foe.boss ? 1 : Math.min(4, a.chains)) / a.cd
    case 'mines': return foe.air ? 0 : hit(a.dmg, 'physical') * caught(a.r, 8) / a.cd
    default: return 0
  }
}

export class Planner extends Bot {
  /** How much more a flyer counts than its health, since nothing holds it on the road. The usual planner still loses
   * most of its battles to flyers; from about 5 on it buys enough against them. */
  guard = 1.7
  /** Whether it minds which towers a company blunts, and keeps the strategist from finding one kind that stands out. */
  heeds = true
  /** How many towers it refits when a new host comes: as many as somebody at the keyboard gets done in a late change of guard. */
  protected override swaps = 8
  /** The kind it puts at least three fifths of its gold into, come what may. */
  main: TowerKind | null = null
  protected override beat = 1
  private foes: Foe[] = []
  private readFor = -1
  private reach = new Map<string, number[]>()

  /** What the next waves bring, and from the middle of the level also the last one. */
  private read() {
    const e = this.engine
    if (this.readFor === e.wave) return this.foes
    this.readFor = e.wave
    const table = new Map<string, Foe>()
    const last = e.waveCount === Infinity ? -1 : e.waveCount - 1
    let waves = Array.from({ length: AHEAD }, (_, i) => e.wave + i)
    if (last >= 0 && e.wave > last / 2) waves.push(last)
    // Whoever refits their towers for each host buys for the one on the road.
    if (this.swaps && e.level.acts) {
      const act = e.level.acts[actIndex(e.level.acts, Math.min(e.wave, last))]
      waves = Array.from({ length: act.to - act.from + 1 }, (_, i) => act.from + i).filter(w => w >= e.wave)
    }
    for (const [i, index] of [...new Set(waves)].entries()) {
      const wave = index > last && last >= 0 ? undefined : this.heeds && i === 0 ? e.waveAt(index) : e.level.waves[index]
      if (!wave) continue
      const load = new Map<Foe, number>()
      for (const g of wave.groups) {
        const d = ENEMIES[g.kind]
        const hp = e.healthIn(index, g.kind) * (g.horde ? .4 : 1)
        const host = this.heeds ? d.boss ? wave.host : g.host : undefined, key = g.kind + ':' + (host ?? '')
        const foe = table.get(key) ?? { host, kind: g.kind, total: 0, peak: 0, hp, armor: d.armor, mr: d.mr, air: !!d.flying, boss: !!d.boss, crowd: d.hp <= 26 ? 1.5 : d.hp <= 60 ? .7 : .35, speed: d.speed, lanes: [] }
        // Whoever has got through before is taken more seriously the next time.
        const scare = this.heeds && e.level.rivals ? 1 + Math.min(3, (e.leaks.get(g.kind)?.count ?? 0) * .6) : 1
        const weight = (i === 0 ? 1.2 : 1 - i * .12) * (d.flying ? this.guard : 1) * scare
        foe.total += hp * g.count * weight
        load.set(foe, (load.get(foe) ?? 0) + hp * g.count)
        foe.lanes[g.path] = (foe.lanes[g.path] ?? 0) + hp * g.count
        table.set(key, foe)
      }
      for (const [foe, hp] of load) foe.peak = Math.max(foe.peak, hp)
    }
    return this.foes = [...table.values()]
  }
  /** Metres of each road within range of a pad. */
  private road(pad: number, range: number) {
    const key = pad + ':' + Math.round(range * 2)
    let row = this.reach.get(key)
    if (!row) {
      const p = this.engine.level.map.pads[pad]
      row = this.engine.paths.map(path => {
        let n = 0
        for (let d = 0; d < path.length; d += .75) {
          let i = 1
          while (i < path.cum.length - 1 && path.cum[i] < d) i++
          const t = (d - path.cum[i - 1]) / Math.max(1e-6, path.cum[i] - path.cum[i - 1])
          const a = path.pts[i - 1], b = path.pts[i]
          if (Math.hypot(a.x + (b.x - a.x) * t - p.x, a.z + (b.z - a.z) * t - p.z) <= range) n += .75
        }
        return n
      })
      this.reach.set(key, row)
    }
    return row
  }
  /** Damage a tower deals to one passing stream of each kind of enemy. */
  private power(kind: TowerKind, pad: number, s: TowerStats, fitted = false) {
    const everywhere = !!(s.balloons || s.runners)
    const proven = this.heeds && this.engine.level.acts ? PROVEN[kind] : undefined
    return this.read().map(foe => {
      const all = foe.lanes.reduce((t, v) => t + (v ?? 0), 0) || 1
      const metres = this.road(pad, s.range).reduce((t, m, lane) => t + (everywhere ? this.engine.paths[lane].length * .45 : m) * (foe.lanes[lane] ?? 0) / all, 0)
      return output(s, foe) * metres / foe.speed * (proven?.[foe.air ? 1 : 0] ?? 1) * (this.heeds && isRival(foe.kind) && RIVAL_FILES[foe.kind].blunts.includes(kind) ? blunted(foe.kind) : this.drill(foe, kind, fitted))
    })
  }
  /** What a host's drill leaves of a tower's work. */
  private drill(foe: Foe, kind: TowerKind, fitted: boolean) {
    if (!foe.host) return 1
    const { blunt, answer } = this.engine.drills, how = standing(foe.host, kind)
    if (how === 'plain') return 1
    // Plate and drill do not add up, so a tower that hardly scratched them before loses less.
    const left = how === 'answer' ? answer * (fitted ? FITTED : 1) : HOSTS[foe.host].way === 'hide' ? Math.min(1, blunt / Math.max(.05, 1 - foe.armor)) : blunt
    return foe.boss ? (1 + left) / 2 : left
  }
  private stats(t: { kind: TowerKind; level: number; spec: string | null; ranks: Record<string, number> }) {
    return applyTech(t.kind, computeTowerStats(t.kind, t.level, t.spec, t.ranks), this.engine.tech)
  }

  /** Before a new host arrives: turns the towers it blunts most into what it cannot stand, one after the other, as long as
   * that does more for the act to come than the gold lost on the way would do. */
  protected override regroup() {
    const e = this.engine, foes = this.read()
    // How much of the act the towers get through in the time they have, everybody taking a share of it.
    const holds = (total: number[]) => 1 / foes.reduce((t, f, i) => t + f.total / (total[i] + f.total * .02), 0)
    for (let round = 0; round < this.swaps; round++) {
      const all = e.towers.filter(Boolean) as Tower[], built = all.filter(t => !t.neutral && !e.jammed(t))
      const own = new Map(all.map(t => [t.id, this.power(t.kind, t.pad, this.stats(t), t.fitted === e.act())]))
      const have = foes.map((_, i) => [...own.values()].reduce((n, p) => n + p[i], 0)), now = holds(have)
      let best: { gain: number; act: () => boolean } | null = null
      const blockers = built.filter(t => t.stats.soldiers).length, invested = built.reduce((n, t) => n + t.paid, 1)
      for (const t of built) for (const kind of e.level.towers) {
        const plan = e.refitPlan(t, kind)
        if (!plan || plan.short > e.gold * .3) continue
        const next = this.stats({ kind, level: plan.level, spec: plan.spec, ranks: plan.ranks })
        // One team of soldiers stays to hold the road.
        if (t.stats.soldiers && !next.soldiers && blockers < 2) continue
        const p = this.power(kind, t.pad, next, plan.fits), was = own.get(t.id)!
        // What is left over goes into the towers again, and what is lost is gone for the rest of the battle.
        const gain = Math.log(holds(have.map((v, i) => v - was[i] + p[i])) / now) + (plan.back - plan.fee * 1.2) / invested - .004
        if (gain > 0 && (!best || gain > best.gain)) best = { gain, act: () => e.refit(t.id, kind) }
      }
      if (!best?.act()) return
    }
  }

  protected override spend() {
    const e = this.engine
    for (let guard = 0; guard < 8; guard++) {
      const gold = e.gold - this.reserve
      const foes = this.read()
      const built = e.towers.filter(Boolean) as Tower[]
      const have = foes.map(() => 0)
      const own = new Map(built.map(t => [t.id, this.power(t.kind, t.pad, this.stats(t), t.fitted === e.act())]))
      for (const p of own.values()) p.forEach((v, i) => { have[i] += v })
      // The point of balance: what already falls easily gains little from more of the same.
      // Nothing holds a flyer on the road, so a wing the towers cannot bring down on its way in comes before all else.
      const alarm = foes.map((f, i) => (this.heeds && e.level.rivals && f.air ? 1 + 5 * Math.max(0, 1 - have[i] / (f.peak * 1.5)) : 1))
      const gain = (add: number[]) => foes.reduce((t, f, i) => t + f.total * alarm[i] * Math.log(1 + add[i] / (f.total * .15 + have[i])), 0)
      let best: { value: number; cost: number; act: () => boolean } | null = null
      const offer = (value: number, cost: number, act: () => boolean) => {
        if (value > 0 && (!best || value / cost > best.value / best.cost)) best = { value, cost, act }
      }
      // More of the kind that already stands out only brings its nemesis, so it takes a very good reason.
      const paid = (kind?: TowerKind) => built.reduce((n, t) => n + (!kind || t.kind === kind ? t.paid : 0), 0)
      const mind = (kind: TowerKind, cost: number) => this.main ? (kind === this.main ? 1 : paid(this.main) < .6 * (paid() + cost) ? 0 : 1) : this.heeds && e.level.rivals && paid() + cost >= SCOUTING.worth
        && (paid(kind) + cost) / (paid() + cost) > SCOUTING.heavy ? .1 : 1
      const free = this.padOrder.filter(i => !e.towers[i] && e.padState[i] === 'open')
      const blockers = built.filter(t => t.stats.soldiers).length
      // Soldiers hold the column under everyone's guns. One team for every six towers does it.
      const hold = foes.reduce((t, f, i) => t + (f.air ? 0 : have[i] * .22 * f.total / (f.total * .15 + have[i])), 0)
      for (const kind of e.level.towers) for (const pad of free.slice(0, 5)) {
        const s = this.stats({ kind, level: 1, spec: null, ranks: {} })
        const later = this.stats({ kind, level: 4, spec: null, ranks: {} })
        const cost = e.buildCost(kind)
        // A pad is worth what grows on it: count part of what the tower becomes.
        let value = gain(this.power(kind, pad, s)) + .12 * gain(this.power(kind, pad, later))
        if (s.soldiers && built.length >= 2 && blockers < 1 + Math.floor(built.length / 6)) value += hold
        if (kind === 'binding' && built.length >= 5 && !built.some(t => t.kind === 'binding')) value += hold * .6
        offer(value * mind(kind, cost), cost, () => e.build(pad, kind))
      }
      const ruined = this.padOrder.find(i => e.padState[i] === 'ruined')
      if (ruined !== undefined && !free.length) offer(Infinity, e.level.repairCost, () => e.repairPad(ruined))
      for (const t of built) {
        const now = own.get(t.id)!
        const better = (next: Parameters<Planner['stats']>[0]) => this.power(t.kind, t.pad, this.stats(next), t.fitted === e.act()).map((v, i) => Math.max(0, v - now[i]))
        const up = e.upgradeCost(t)
        if (up !== null) { offer(gain(better({ ...t, level: t.level + 1 })) * mind(t.kind, up), up, () => e.upgrade(t.id)); continue }
        const def = TOWERS[t.kind]
        if (!t.spec) {
          for (const sp of def.specs) {
            const cost = e.specCost(t.kind, sp.id) ?? sp.cost
            offer(gain(better({ ...t, spec: sp.id })) * 1.25 * mind(t.kind, cost), cost, () => e.chooseSpec(t.id, sp.id))
          }
          continue
        }
        for (const sk of def.specs.find(sp => sp.id === t.spec)?.skills ?? []) {
          const cost = e.skillCost(t, sk.id)
          if (cost !== null) offer(gain(better({ ...t, ranks: { ...t.ranks, [sk.id]: (t.ranks[sk.id] ?? 0) + 1 } })) * mind(t.kind, cost) + 1e-6, cost, () => e.upgradeSkill(t.id, sk.id))
        }
      }
      const pick = best as { value: number; cost: number; act: () => boolean } | null
      if (!pick) { if (gold > 3500) e.upgradeCastle(); return }
      if (gold < pick.cost || !pick.act()) return
    }
  }
}
export const planner = (engine: Engine) => new Planner(engine)
/** The same player after losing to flyers a few times. */
export const flak = (engine: Engine) => Object.assign(new Planner(engine), { guard: 6 })
/** The same player who takes no notice of the companies or the strategist, and stacks up the tower that looks strongest. */
export const stubborn = (engine: Engine) => Object.assign(new Planner(engine), { heeds: false, swaps: 0 })
/** Someone who plans a mixed defence for all that is coming but leaves every tower as it was built. */
export const settled = (engine: Engine) => Object.assign(new Planner(engine), { swaps: 0 })
/** Someone in love with one tower: three fifths of the gold go into it, and the planner spends the rest around it. */
export const devoted = (main: TowerKind) => (engine: Engine) => Object.assign(new Planner(engine), { swaps: 0, main })
/** The planner with slow hands: it refits two towers for each new host, and gives six war orders a minute. */
export const slow = (engine: Engine) => Object.assign(new Planner(engine), { swaps: 2, beat: 10 })

/** The player who has come as far as level n: a knight with the experience of the battles behind them, and a workshop
 * paid for with a good but not perfect record. Measured by playing the campaign through from the first level. */
const GROWTH = [[1, 1], [5, 6], [10, 10], [24, 14], [44, 17], [62, 20]]
export function seasoned(n: number, difficulty: Difficulty = 'normal'): Required<Pick<EngineOptions, 'hero' | 'tech'>> {
  const i = GROWTH.findIndex(p => p[0] >= n)
  const [a, b] = i < 0 ? [GROWTH.at(-1)!, GROWTH.at(-1)!] : [GROWTH[Math.max(0, i - 1)], GROWTH[i]]
  const level = b[0] === a[0] ? b[1] : a[1] + (b[1] - a[1]) * (n - a[0]) / (b[0] - a[0])
  const low = Math.floor(level)
  const xp = Math.round(heroXpFor(low) + (level < HERO_MAX_LEVEL ? (heroXpFor(low + 1) - heroXpFor(low)) * (level - low) : 0))
  // Three stars a level at first, about two later on, and the extra ones a hard or expert clear earns.
  const extra = { easy: 0, normal: 0, hard: 1, expert: 2 }[difficulty]
  let stars = 0
  for (let k = 1; k < n; k++) stars += (k <= 20 ? 3 : k <= 40 ? 2.6 : 2.1) + extra
  const tech: TechLevels = {}
  for (;;) {
    // Whoever has read what a refit costs buys that back first, once towers have to be refitted.
    const wish = (id: TechId) => techRank(tech, id) - (id === 'salvage' && n >= ACT_START ? 3 : 0)
    const next = TECH_ORDER.filter(id => techRank(tech, id) < TECH_MAX).sort((x, y) => wish(x) - wish(y))[0]
    if (!next || stars < TECH_COSTS[techRank(tech, next)]) break
    stars -= TECH_COSTS[techRank(tech, next)]
    tech[next] = techRank(tech, next) + 1
  }
  return { hero: { id: 'knight', xp, ranks: {} }, tech }
}
