// 用正式关卡的波次和战斗引擎核算资金，再按相同预算对比单座四级塔与若干座一级塔。
// node --import tsx scripts/hero-towers-economy.ts [--all] [--seeds=3]
import assert from 'node:assert/strict'
import { Engine, type Enemy } from '../src/web/minigames/hero-towers/engine'
import { getLevel, LEVEL_COUNT } from '../src/web/minigames/hero-towers/levels'
import { QUESTS, questLevel } from '../src/web/minigames/hero-towers/quests'
import { applyTech, TECH_MAX, TECH_ORDER } from '../src/web/minigames/hero-towers/tech'
import { computeTowerStats, TOWER_ORDER, TOWERS, towerInvestment } from '../src/web/minigames/hero-towers/towers'
import type { LevelDef, TowerKind, TowerStats } from '../src/web/minigames/hero-towers/types'

const all = process.argv.includes('--all')
const seeds = Number(process.argv.find(s => s.startsWith('--seeds='))?.slice(8) ?? 3)
assert.ok(Number.isSafeInteger(seeds) && seeds > 0, '--seeds 需要正整数')
const row = (...cells: (string | number)[]) => console.log(cells.join('\t'))
const pct = (v: number) => v > 0 && v < .0005 ? '<0.05%' : (v * 100).toFixed(1) + '%'
const paid = (bounty: number) => Math.floor(bounty + 1e-9)
const pair = (a: number | string, b: number | string) => a === b ? String(a) : a + '→' + b
type Target = { def: Enemy['def']; hp: number; count: number; shock: number; guard: number }
const previous = (n: number) => getLevel(n, 'normal', false, true, true, true, false)
const tally = () => ({ enemies: 0, hp: 0, bounty: 0, starting: 0, targets: [] as Target[] })
const history = tally(), current = tally()

function maxCosts(kind: TowerKind) {
  return TOWERS[kind].specs.map(spec => towerInvestment(kind, 4, spec.id,
    Object.fromEntries(spec.skills.map(skill => [skill.id, skill.cost.length]))))
}

function budget(level: LevelDef, campaign: ReturnType<typeof tally>) {
  const opening = new Engine(level)
  const free = opening.towers.filter((t, i) => !t && opening.padState[i] === 'open').length
  let count = 0, hp = 0, bounty = 0
  const troops = new Set<string>()
  const bank = [opening.gold]
  for (const [index, wave] of level.waves.entries()) {
    // 让引擎先设置各波生命倍率。每队只生成一个样本，保留军团折价及首领的取整规则。
    const e = new Engine(level)
    e.wave = index
    assert.ok(e.callWave())
    for (const group of wave.groups) {
      const unit = e.spawnEnemy(group.kind, 0, 0, 0, group.horde)
      if (!unit.def.boss) troops.add(group.kind)
      if (!level.questId && !group.horde && !unit.def.boss && unit.def.hp > 26) {
        campaign.targets.push({ def: unit.def, hp: unit.maxHp, count: group.count, shock: unit.combat?.kit.shock ?? 0, guard: unit.openingGuard ?? 0 })
      }
      count += group.count
      hp += group.count * unit.maxHp
      bounty += group.count * unit.bounty
    }
    bank.push(opening.gold + paid(bounty))
  }
  if (!level.questId) {
    campaign.enemies += count
    campaign.starting += opening.gold
    campaign.hp += hp
    campaign.bounty += paid(bounty)
  }
  const beforeLast = bank[level.waves.length - 1]
  const available = level.towers.map(kind => towerInvestment(kind, 4))
  const full = level.towers.flatMap(maxCosts)
  const buys = (costs: number[]) => [Math.max(...costs), Math.min(...costs)]
    .map(cost => Math.floor(beforeLast / cost)).join('–')
  return [level.waves.length, troops.size, count, Math.round(hp), Math.round(hp * 1000 / beforeLast), opening.gold,
    bank[Math.floor(level.waves.length / 2)], beforeLast, paid(bounty), free, buys(available), buys(full)]
}

function compare(before: LevelDef, after: LevelDef, show: boolean) {
  const old = budget(before, history), now = budget(after, current)
  if (show) row(after.questId ?? after.number, ...old.map((value, i) => pair(value, now[i])))
}

console.log('对照敌军增援前→增援后，同值只列一次。两组塔的费用和能力相同。')
console.log('主线中等难度，任务按各自难度。只计开局金和波表原队全灭赏金，不计开波、采集、额外召唤及工坊。')
console.log('总血含首领和各波倍率，不计复活、护盾与回复。每千金对应的总血和购买力按末波前的累计资金计算，未扣其他支出和塔位限制。')
row('关卡', '波数', '普通兵种', '敌数', '总血', '血/千金', '开局', '半程', '末波前', '全场赏金', '初始空位', '可买四级', '可买满技能')
for (let n = 1; n <= LEVEL_COUNT; n++) compare(previous(n), getLevel(n), all || [1, 4, 8, 16, 24, 40, 60, 80].includes(n))
console.log(`主线合计 ${pair(history.enemies, current.enemies)} 名敌军，总血 ${pair(Math.round(history.hp), Math.round(current.hp))}，开局金 ${pair(history.starting, current.starting)}，全场赏金 ${pair(history.bounty, current.bounty)}。`)
for (const q of QUESTS) if (all || [2, 8, 34, 40, 74, 80].includes(q.unlock)) {
  compare(questLevel(q, false, true, true, true, true, false), questLevel(q), true)
}

// 两组使用相同的三段混编队列与第 24 关的属性倍率。此处测塔位与预算，不折算控场和辅助的价值。
const road = (base: LevelDef): LevelDef => ({
  ...base, towers: TOWER_ORDER, lives: 9999, events: [], cameos: [], airdrops: false,
  waves: [{ groups: [
    { kind: 'legionary', count: 90, path: 0, ranks: 5, gap: .95, delay: 0 },
    { kind: 'knight', count: 16, path: 0, gap: 1.6, delay: 17 },
    { kind: 'gargoyle', count: 12, path: 0, gap: 1.6, delay: 43 },
  ] }],
  map: {
    ...base.map, width: 44, height: 24, paths: [[{ x: 0, z: 12 }, { x: 44, z: 12 }]], lanes: 1,
    pads: [22, 18, 26, 14, 30, 10, 34, 6, 38].map(x => ({ x, z: 15 })),
    neutral: [], hidden: [], ruined: [], late: [], caves: [], detours: [], nodes: [],
  },
})

class Trial extends Engine {
  spawned: Enemy[] = []
  oneShots = 0
  override damage(...args: Parameters<Engine['damage']>) {
    const target = args[0]
    const full = !target.dead && target.hp === target.maxHp
    const hit = super.damage(...args)
    if (full && target.dead) this.oneShots++
    return hit
  }
  override spawnEnemy(...args: Parameters<Engine['spawnEnemy']>) {
    const enemy = super.spawnEnemy(...args)
    this.spawned.push(enemy)
    return enemy
  }
}

function measure(level: LevelDef, kind: TowerKind, rank: 1 | 4) {
  const gold = towerInvestment(kind, 4), price = towerInvestment(kind, rank)
  const pads = Math.floor(gold / price)
  let net = 0, kills = 0, oneShots = 0
  for (let seed = 1; seed <= seeds; seed++) {
    const e = new Trial({ ...level, gold }, seed)
    e.hero.unit.dead = true
    e.hero.respawnT = 2401
    for (let pad = 0; pad < pads; pad++) {
      assert.ok(e.build(pad, kind))
      const t = e.towers[pad]!
      for (let i = 1; i < rank; i++) assert.ok(e.upgrade(t.id))
    }
    assert.equal(gold - e.gold, pads * price)
    e.callWave()
    while (e.phase === 'play' && e.time < 2400) {
      e.step()
      e.events.length = 0
    }
    assert.equal(e.phase, 'won')
    assert.equal(e.stats.heroKills, 0)
    // 即使目标逃离战场也只计已扣除的生命，避免溢出伤害夸大收益。
    for (const m of e.spawned) net += m.maxHp - Math.max(0, m.hp)
    kills += e.stats.kills
    oneShots += e.oneShots
  }
  return { pads, damage: net / seeds, kills: kills / seeds, oneShots: oneShots / seeds, efficiency: net / seeds / (pads * price) }
}

function efficiency(level: LevelDef, kind: TowerKind) {
  const cheap = measure(level, kind, 1), upgraded = measure(level, kind, 4)
  return [cheap.pads, Math.round(cheap.damage), Math.round(upgraded.damage), cheap.kills.toFixed(1), upgraded.kills.toFixed(1),
    upgraded.oneShots.toFixed(1), pct(upgraded.efficiency / cheap.efficiency)]
}

const beforeRoad = road(previous(24)), afterRoad = road(getLevel(24))
console.log('\n四级塔预算，一级组尽量买满，余款不花。固定直道中间优先放塔，不用英雄、科技、专精及增援。')
console.log(`第 24 关属性，90 方阵步兵、16 铁甲骑士、12 石像鬼，取 ${seeds} 个种子的均值。各等级列累计造价。\n每金比为四级相对一级组的实际削血量/实际花费，高于 100% 代表每金伤害更高。满技能列为各专精全部技能升满后的总价区间。`)
console.log('秒杀只计算一次伤害直接击杀满血敌人的次数，连续两次命中不计。')
row('塔种', '一级', '二级', '三级', '四级', '满技能', '一级座数', '一级组削血', '四级削血', '一级组击杀', '四级击杀', '四级秒杀', '每金比')
for (const kind of TOWER_ORDER) {
  const old = efficiency(beforeRoad, kind), now = efficiency(afterRoad, kind), full = maxCosts(kind)
  row(TOWERS[kind].name.zh, ...[1, 2, 3, 4].map(n => towerInvestment(kind, n)),
    Math.min(...full) + '–' + Math.max(...full), ...old.map((v, i) => pair(v, now[i])))
}

// 引擎的攻击区间按连续均匀分布抽样。
function lethalChance(low: number, high: number, needed: number) {
  return low >= needed ? 1 : high <= needed ? 0 : (high - needed) / (high - low)
}

function openingHits(kind: TowerKind, spec: string, stats: TowerStats, targets: Target[]) {
  // 普攻暴击与概率斩杀在引擎中独立判定，倍率相乘。
  let cases = [{ chance: 1, mult: 1 }]
  for (const proc of [stats.crit, stats.execute]) if (proc) {
    cases = cases.flatMap(({ chance, mult }) => [
      { chance: chance * (1 - proc.chance), mult },
      { chance: chance * proc.chance, mult: mult * proc.mult },
    ])
  }
  const shock = kind === 'lightning' || (kind === 'elemental' && spec === 'tempest') || (kind === 'balloon' && spec === 'storm')
  let hits = 0, total = 0, heavyHits = 0, heavy = 0
  for (const { def, hp, count, shock: resistance, guard } of targets) {
    if (def.flying ? stats.targets === 'ground' : stats.targets === 'air') continue
    const bonus = (def.flying ? stats.airMul : 1) * (kind === 'archer' && def.armor <= .15 ? 1.25 : 1)
    const pen = kind === 'rocket' && def.flying ? .7 : stats.armorPen
    const through = stats.type === 'physical' ? (1 - guard) * (1 - def.armor * (1 - pen)) : stats.type === 'magic' ? 1 - def.mr : 1
    const needed = hp / (through * (shock ? 1 - resistance : 1))
    let probability = 0
    for (const { mult, chance } of cases) probability += chance * lethalChance(
      stats.dmg[0] * bonus * mult, stats.dmg[1] * bonus * mult, needed)
    hits += count * probability
    total += count
    if (def.hp >= 70) {
      heavyHits += count * probability
      heavy += count
    }
  }
  assert.ok(total && heavy)
  return { total, heavy, rate: hits / total, heavyRate: heavyHits / heavy }
}

const workshop = Object.fromEntries(TECH_ORDER.map(key => [key, TECH_MAX]))
const ranking = TOWER_ORDER.flatMap(kind => TOWERS[kind].specs.flatMap(spec => {
  const ranks = Object.fromEntries(spec.skills.map(skill => [skill.id, skill.cost.length]))
  const stats = applyTech(kind, computeTowerStats(kind, 4, spec.id, ranks), workshop)
  if (stats.soldiers) return []
  return [{
    name: TOWERS[kind].name.zh + '·' + spec.name.zh, kind, spec: spec.id,
    before: openingHits(kind, spec.id, stats, history.targets), after: openingHits(kind, spec.id, stats, current.targets),
  }]
})).sort((a, b) => b.before.rate - a.before.rate)

console.log('\n满工坊、四级满技能专精普攻首击秒杀概率，按旧版排序。统计主线普通难度全部波表中可命中的非首领，按计划人数加权。')
console.log('排除人海增援和基础生命 ≤26 的微型兵，另列基础生命 ≥70 的子集。假设已解锁、满血无临时状态、正中主目标。')
console.log('计前锋格挡、护甲、穿透、魔抗、电抗、对空、轻甲加成、暴击和概率斩杀。忽略士兵塔、主动技能、持续伤害、协同、弹射、溅射和后续命中。')
const best = ranking.reduce((max, entry) => entry.after.rate > max.after.rate ? entry : max)
console.log(`新版 ${ranking.length} 种直接攻击专精中，首击秒杀率最高的是${best.name}（${pct(best.after.rate)}）。基础生命 ≥70 子集的最高秒杀率为 ${pct(Math.max(...ranking.map(entry => entry.after.heavyRate)))}。`)
row('专精', '敌数', '秒杀率', '≥70 敌数', '≥70 秒杀率')
for (const [i, entry] of ranking.entries()) {
  const { name, kind, spec, before, after } = entry
  if (!all && i >= 8 && kind !== 'rocket' && spec !== 'arcane' && spec !== 'sniper') continue
  row(name, pair(before.total, after.total), pair(pct(before.rate), pct(after.rate)), pair(before.heavy, after.heavy),
    pair(pct(before.heavyRate), pct(after.heavyRate)))
}
