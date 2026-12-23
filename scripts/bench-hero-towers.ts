// 英雄塔防单塔与同预算实战对比。默认跑 18 座四级塔、55 条满技能专精，逐个迎战以下六种队伍。
// 各塔使用相同直道、塔位顺序和种子序列。禁用英雄、中立塔、科技、增援和地图事件。
// 单塔只用正中一个塔位。同预算组用剩余金币继续建造同类塔，最后一座可能只升到较低等级。
// 金币在开战前结算，开战后不再消费。伤害只计实际扣除的生命值，阻拦含减速、击退、禁锢和近战。
// 这是单一路段的压力测试。英雄或支援塔参与时，控制塔和兵营的收益会随阵容变化。
import assert from 'node:assert/strict'
import { Engine, STEP, type Enemy } from '../src/web/minigames/hero-towers/engine'
import { ENEMIES } from '../src/web/minigames/hero-towers/enemies'
import { getLevel } from '../src/web/minigames/hero-towers/levels'
import { TOWER_ORDER, TOWERS } from '../src/web/minigames/hero-towers/towers'
import type { LevelDef, SpecDef, TowerKind } from '../src/web/minigames/hero-towers/types'

const help = `node --import tsx scripts/bench-hero-towers.ts [seeds=3] [hp=4] [single|budget|both] [filter] [enemy]
Run all 18 towers at level four and all 55 specializations at max rank
  node --import tsx scripts/bench-hero-towers.ts
Compare all level-four towers on one pad with one seed and double enemy HP
  node --import tsx scripts/bench-hero-towers.ts 1 2 single L4
Compare the Mage Tower and all its specializations with Siege Mortar
  node --import tsx scripts/bench-hero-towers.ts 3 4 both "mage/*,cannon/siege"
Sweep the time between 48 single-file grunts, at a shared budget
  node --import tsx scripts/bench-hero-towers.ts 3 8 budget mage,archer,cannon grunt

The default waves cover dense infantry, armoured knights, high-HP golems,
magic-resistant wraiths, light flyers and armoured flyers. All trials use
the same straight road, pad order and starting seeds, without a hero, tech,
neutral towers, ambient events or purchases after combat begins.
Each cell gives percentage killed / net damage per 1,000 gold spent /
percentage of enemy HP removed / extra travel time per enemy in seconds.
An asterisk flags incomplete trials at the simulation time limit.`

type Column = [kind: string, count: number, gap: number, ranks: number]
const columns: Column[] = [
  ['legionary', 120, .95, 5], // 密集方阵，每排五名步兵
  ['knight', 24, 2.5, 1],     // 铁甲骑士，60% 护甲，无魔抗
  ['golem', 12, 5, 1],        // 岩石魔像，620 基础生命，45% 护甲、20% 魔抗
  ['wraith', 40, 1.6, 1],     // 幽影，50% 魔抗，无法被拦截
  ['bat', 56, 1, 1],          // 高速轻型空军
  ['gargoyle', 24, 2.5, 1],   // 重甲空军，50% 护甲
]
const cap = 2400
const args = process.argv.slice(2)
if (args.includes('--help') || args.includes('-h')) {
  console.log(help)
  process.exit(0)
}
const [runs = '3', scale = '4', mode = 'both', filter, spacing] = args
const seeds = Number(runs), hpMul = Number(scale)
if (!Number.isSafeInteger(seeds) || seeds < 1 || !Number.isFinite(hpMul) || hpMul <= 0 ||
    !['single', 'budget', 'both'].includes(mode) || args.length > 5) throw Error(help)
if (spacing) {
  const d = ENEMIES[spacing]
  if (!d || d.boss || d.summon || d.hurl || d.spawnOnDeath || d.dismount) throw Error('Use a regular enemy that does not spawn additional units')
}
const waves: Column[] = spacing ? [.2, .4, .6, .8, 1, 1.25, 1.5, 2, 3].map(gap => [spacing, 48, gap, 1]) : columns
const base = getLevel(1)
const level: LevelDef = {
  ...base, towers: [...TOWER_ORDER], hpMul, lives: 9999, events: [], cameos: [], airdrops: false,
  map: {
    ...base.map, width: 44, height: 24, paths: [[{ x: 0, z: 12 }, { x: 44, z: 12 }]], lanes: 1,
    pads: [22, 18, 26, 14, 30, 10].map(x => ({ x, z: 15 })),
    neutral: [], hidden: [], ruined: [], late: [], caves: [], detours: [], nodes: [],
  },
}

// Keep references after a kill or leak so overkill cannot inflate the damage score.
class Trial extends Engine {
  spawned: Enemy[] = []
  override spawnEnemy(...args: Parameters<Engine['spawnEnemy']>) {
    const unit = super.spawnEnemy(...args)
    this.spawned.push(unit)
    return unit
  }
}

function fight(kind: TowerKind, spec: SpecDef | null, [target, count, gap, ranks]: Column, seed: number, bank: number) {
  const gold = bank || 20000
  const groups = [{ kind: target, count, gap, ranks, delay: 0, path: 0 }]
  const e = new Trial({ ...level, gold, waves: [{ groups }] }, seed)
  e.hero.unit.dead = true
  e.hero.respawnT = cap + 1
  let built = 0
  for (let pad = 0; pad < (bank ? level.map.pads.length : 1); pad++) {
    if (!e.build(pad, kind)) break
    const tower = e.towers[pad]!
    while (tower.level < 4 && e.upgrade(tower.id)) { /* Buy each level at its actual price. */ }
    if (spec && e.chooseSpec(tower.id, spec.id)) {
      for (let rank = 1; rank <= 3; rank++) for (const skill of spec.skills) e.upgradeSkill(tower.id, skill.id)
    }
    if (!pad) {
      assert.equal(tower.level, 4)
      assert.equal(tower.spec, spec?.id ?? null)
      if (spec) for (const skill of spec.skills) assert.equal(tower.ranks[skill.id], 3, skill.id)
    }
    built++
  }
  assert.ok(built)
  const cost = gold - e.gold
  e.callWave()
  let exposure = 0
  while (e.phase === 'play' && e.time < cap) {
    e.step()
    exposure += e.enemies.length * STEP
    e.events.length = 0
  }
  const unfinished = e.phase !== 'won'
  if (unfinished) console.error('Unfinished at', cap, 'seconds', kind, spec?.id, target, seed, e.enemies.length)
  assert.equal(e.spawned.length, count)
  assert.equal(e.stats.heroKills, 0)
  assert.ok(e.hero.unit.dead)
  const net = e.spawned.reduce((sum, m) => sum + m.maxHp - Math.max(0, m.hp), 0)
  const pool = e.spawned.reduce((sum, m) => sum + m.maxHp, 0)
  const delay = Math.max(0, exposure - e.spawned.reduce((sum, m) => sum + m.dist / m.def.speed, 0))
  return { cost, built, killed: e.stats.kills, net, pool, delay, unfinished }
}

const entries = TOWER_ORDER.flatMap(kind => [null, ...TOWERS[kind].specs].map(spec => ({
  id: spec ? kind + '/' + spec.id : kind, kind, spec,
})))
const patterns = filter?.split(',')
const selected = entries.filter(({ id, kind, spec }) => !patterns || patterns.some(
  key => key === id || key === kind + '/*' || (key === 'L4' && !spec),
))
if (!selected.length) throw Error('No matching tower or specialization.\n' + help)
for (const budget of mode === 'both' ? [false, true] : [mode === 'budget']) {
  console.log(budget ? 'Shared budget of 2100 gold at L4 or 8300 with skills' : 'One tower on the same pad')
  console.log(`Seeds 1–${seeds}, HP ×${hpMul}. Cells show kills % / net HP per 1k spent / HP removed % / delay (s)`)
  console.log(['tower', 'spent', 'pads', ...waves.map(([target, , gap]) => spacing ? target + '@' + gap : target)].join('\t'))
  for (const { id, kind, spec } of selected) {
    const bank = budget ? (spec ? 8300 : 2100) : 0
    let cost = 0, built = 0
    const cells = waves.map(wave => {
      let killed = 0, net = 0, pool = 0, delay = 0, unfinished = false
      for (let seed = 1; seed <= seeds; seed++) {
        const result = fight(kind, spec, wave, seed, bank)
        cost = result.cost
        built = result.built
        killed += result.killed
        net += result.net
        pool += result.pool
        delay += result.delay
        unfinished ||= result.unfinished
      }
      const count = seeds * wave[1]
      const performance = [100 * killed / count, 1000 * net / seeds / cost, 100 * net / pool].map(Math.round)
      return performance.join('/') + '/' + (delay / count).toFixed(1) + (unfinished ? '*' : '')
    })
    console.log([id, cost, built, ...cells].join('\t'))
  }
}
