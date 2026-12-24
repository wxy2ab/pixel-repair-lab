// Regenerate the report without replaying the battles.
// node --import tsx tests/dragon-claw-siege-report.mjs
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { campaignLevel } from '../src/web/minigames/dragon-claw/campaign.ts'
import { generalFor } from '../src/web/minigames/dragon-claw/generals.ts'

const dir = new URL('../games/dragon-claw/balance/siege/', import.meta.url)
const read = name => readFileSync(new URL(name, dir), 'utf8').trim().split('\n').map(JSON.parse)
const old = read('../rebalance/story-replay.jsonl').filter(r => r.won)
const rows = read('story-replay.jsonl')
const first = rows.filter(r => r.attempt === 1)
const wins = rows.filter(r => r.won)
const levels = Array.from({ length: 75 }, (_, i) => i + 1)
for (const group of [old, first, wins]) assert.deepEqual(group.map(r => r.n), levels)
for (const row of rows) {
  const spec = campaignLevel(row.n), before = old[row.n - 1]
  assert.equal(row.map, spec.config.map)
  assert.equal(row.side, spec.side)
  assert.equal(row.seed, spec.seed)
  assert.equal(row.band, spec.band)
  if (row.n > 5) assert.equal(row.commander, generalFor(spec).id)
  if (row.n > 55) assert.ok(row.objective.zh)
  if (row.won) {
    assert.equal(row.sides[1 - row.side].core, 0)
    assert.ok(!row.failed)
  }
  const samples = Math.max(0, Math.floor(row.time / 60) - 1)
  assert.deepEqual(row.checkpoints.map(p => p.time), Array.from({ length: samples }, (_, i) => 120 + 60 * i))
  for (const [s, setup] of spec.config.sides.entries()) {
    assert.equal(row.sides[s].start, setup.gold)
    assert.equal(row.sides[s].eco, setup.eco)
  }
  if (row.attempt !== 1) continue
  for (const key of ['strategy', 'seed', 'side', 'map', 'twist', 'commander', 'wit', 'orders']) assert.deepEqual(row[key], before[key])
  assert.equal(row.oldWinSeconds, before.time)
  assert.deepEqual(row.sides.map(s => s.opening), before.sides.map(s => s.opening))
  if (before.time <= 120) {
    for (const key of ['won', 'time', 'peak', 'sides', 'objective']) assert.deepEqual(row[key], before[key])
  }
}

const seconds = n => (Math.round(n * 100) / 100).toFixed(2)
function median(rows) {
  const t = rows.map(r => r.time).sort((a, b) => a - b)
  return seconds((t[Math.floor(t.length / 2)] + t[Math.floor((t.length - 1) / 2)]) / 2)
}
const name = r => r.n + ' 关「' + campaignLevel(r.n).name.zh + '」'
const tactic = r => ({
  pilot: '全托管', dispatch: '手动下令后托管', mixed: '混编突击', raid: '集中突击', handoff: '分段托管',
}[r.strategy] ?? r.strategy)
const victory = r => wins[r.n - 1]
const previous = r => old[r.n - 1]
const late = first.filter(r => r.oldWinSeconds > 120)
const paired = late.filter(r => r.won)
const changed = first.filter(r => !r.won)
const faster = paired.filter(r => r.time < r.oldWinSeconds).length
const slower = paired.filter(r => r.time > r.oldWinSeconds).length
const table = []
for (const [label, group] of [
  ['全部', first], ['原时长超过 120 秒', late], ['其中两版均胜', paired],
  ['蓝方主线', first.filter(r => r.n >= 6 && r.n <= 30)], ['红方主线', first.filter(r => r.n >= 31 && r.n <= 55)],
  ['支线', first.filter(r => r.n >= 56 && r.n <= 65)], ['挑战', first.filter(r => r.n >= 66)],
]) {
  const compare = f => f(group.map(previous)) + ' → ' + f(group)
  const over = t => compare(g => g.filter(r => r.time > t).length)
  table.push([label, group.filter(r => r.won).length + '/' + group.length, compare(median), over(300), over(420), over(540)])
}
const format = data => data.map(cells => '|' + cells.join('|') + '|').join('\n')
const peak = rows.reduce((a, b) => a.peak > b.peak ? a : b)
const changedRoad = r => new Set(r.shifts.filter(([, phase]) => phase === 'siege').map(([, , lane]) => lane)).size > 1
const reports = [0, 1].map(foe => {
  const group = first.filter(r => r.side !== foe && r.shifts.length > 0)
  const observed = type => group.filter(r => r.shifts.some(([, phase]) => phase === type)).length
  return [foe ? '红方' : '蓝方', group.length, observed('refit'), observed('siege'), observed('push'), group.filter(changedRoad).length]
})
const example = first.findLast(r => r.won && changedRoad(r) && r.shifts.some(([, phase]) => phase === 'refit'))
const phases = { siege: '下达攻坚令', push: '发动进攻', refit: '改建' }
const lines = [
  '# 攻坚调整后的双线战役', '',
  `5 场教学、50 场主线、10 场支线和 10 场挑战都取得胜局。沿用[上版胜局](../rebalance/story-replay.jsonl)的打法直接通过 ${75 - changed.length} 关，${changed.length} 关更换打法。[本次战报](story-replay.jsonl)共 ${rows.length} 场，保留了 ${rows.length - 75} 次失败。`, '',
  '## 同一开局的对照', '',
  `两版使用相同的正式种子、阵营、地图、难度和起始资源。75 组双方前 45 秒建造记录一致。上版在 120 秒内决胜的 ${75 - late.length} 关，胜负、耗时、同屏峰值和双方军情也全部一致。`, '',
  '表中每关只计首次尝试，箭头从上版指向新版。时长统计包含败局。两版均胜的一行从原时长超过 120 秒的关卡中排除了新版首次尝试失败的场次。', '',
  '|范围|新版首次通过／关数|中位秒数|超过 300 秒|超过 420 秒|超过 540 秒|',
  '|---|---|---|---|---|---|', format(table), '',
  `原时长超过 120 秒且两版均胜的 ${paired.length} 关中，${faster} 关更快，${slower} 关更慢，${paired.length - faster - slower} 关耗时相同。样本由上版已知胜局组成，不能据此推算玩家整体胜率。`, '',
  '## 敌军如何破局', '',
  '按每关首次尝试的敌方指挥官军报统计。每列按关计数，同一关可以既改建又发令。换路指至少两道攻坚令指向不同路线。每局的 `shifts` 只保留最近 16 条军报，表中仅统计可见记录。', '',
  '|敌军|有军报|改建|发出攻坚令|发动攻坚|换路攻坚|',
  '|---|---|---|---|---|---|', format(reports), '',
  `全场兵力峰值出现在第 ${name(peak)}，双方同时在场 ${peak.peak} 个单位。`, '',
  ...(example ? [
    `第 ${name(example)}，${example.side ? '蓝' : '红'}方指挥官的调度如下。玩家最终在 ${example.time} 秒攻破敌方核心。`, '',
    '|秒数|敌军行动|路线（从 1 计起）|', '|---|---|---|',
    format(example.shifts.filter(([, phase]) => phase in phases).map(([t, phase, lane]) => [t, phases[phase], lane + 1])), '',
  ] : []),
  '## 至少一版超过九分钟的战役', '',
  '|关卡|上版秒数|新版首次尝试|新版通关秒数|通关时己方核心耐久|',
  '|---|---|---|---|---|',
  format(first.filter(r => Math.max(r.time, r.oldWinSeconds, victory(r).time) > 540).map(r => [
    name(r), r.oldWinSeconds, r.time + (r.won ? ' 秒胜' : ' 秒负'), victory(r).time, Math.round(victory(r).sides[r.side].core * 100) + '%',
  ])), '',
]
if (changed.length) lines.push(
  '## 更换战术的关卡', '',
  '|关卡|失利战术（依次）|首场失利原因|获胜战术|获胜秒数|',
  '|---|---|---|---|---|',
  format(changed.map(r => [name(r), rows.filter(t => t.n === r.n && !t.won).map(tactic).join('、'),
    r.failed?.reason ?? '己方核心被摧毁', tactic(victory(r)), victory(r).time])), '',
)
lines.push(
  '## 支线和挑战的附加条件', '',
  '每个模拟步都检查任务，包含敌方核心归零的最后一步。下表列出每关胜局的任务进度。', '',
  '|关卡|战术|秒数|任务进度|', '|---|---|---|---|',
  format(wins.filter(r => r.n >= 56).map(r => [name(r), tactic(r), r.time, r.objective.zh])), '',
  '## 复测', '',
  '在仓库根目录执行第一条命令可重新模拟并生成战报和报告。只需从现有战报核对数据、重建报告时执行第二条。', '',
  '```sh', 'node --import tsx tests/dragon-claw-rebalance-story.mjs --siege',
  'node --import tsx tests/dragon-claw-siege-report.mjs', '```', '',
  '战报中的 `attempt` 从 1 开始，`oldWinSeconds` 是相同打法的上版胜局耗时。手动开局在 `orders` 中记录每次购买和模拟步。每局从 120 秒起每分钟保存一次 `checkpoints`，包括战线横坐标、双方在场人数、累计摧毁建筑和城防数、阵亡数、核心耐久比例。`sides` 中蓝方在前，红方在后。', '',
)
writeFileSync(new URL('story-report.md', dir), lines.join('\n'))
console.log(format(table))
