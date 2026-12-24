// Regenerate the report without replaying the battles.
// node --import tsx tests/dragon-claw-siege-report.mjs [--muster|--flank|--bastion|--crossing|--harvest]
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { campaignLevel } from '../src/web/minigames/dragon-claw/campaign.ts'
import { aidById, buildById } from '../src/web/minigames/dragon-claw/content.ts'
import * as rules from '../src/web/minigames/dragon-claw/engine.ts'
import { generalFor } from '../src/web/minigames/dragon-claw/generals.ts'
import { mapById } from '../src/web/minigames/dragon-claw/maps.ts'

const baselines = { '--harvest': 'crossing', '--crossing': 'bastion', '--bastion': 'flank', '--flank': 'muster', '--muster': 'siege', '--siege': 'rebalance' }
const modes = Object.keys(baselines).filter(flag => process.argv.includes(flag))
assert.ok(modes.length <= 1, 'Use one replay mode at a time')
const mode = modes[0] ?? '--siege'
const harvest = mode === '--harvest', crossing = mode === '--crossing', bastion = mode === '--bastion'
const muster = mode !== '--siege', flank = muster && mode !== '--muster'
const { STEP } = rules
const dir = new URL('../games/dragon-claw/balance/' + mode.slice(2) + '/', import.meta.url)
const baseline = '../' + baselines[mode] + '/story-replay.jsonl'
const read = name => readFileSync(new URL(name, dir), 'utf8').trim().split('\n').map(JSON.parse)
const old = read(baseline).filter(r => r.won)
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
  if (muster) {
    const { peakTick, peakBySide, thousandTicks, longestThousandTicks } = row.population
    assert.equal(row.time, Math.round(row.endTick * STEP * 100) / 100)
    assert.deepEqual(row.points, spec.config.sides.map(s => s.points))
    assert.ok(Array.isArray(row.pilotShifts))
    assert.equal(peakBySide[0] + peakBySide[1], row.peak)
    assert.ok(peakTick > 0 && peakTick <= row.endTick)
    assert.equal(thousandTicks > 0, row.peak >= 1000)
    assert.equal(longestThousandTicks > 0, row.peak >= 1000)
    assert.ok(longestThousandTicks <= thousandTicks && thousandTicks <= row.endTick)
    const { mobilizedTick, mobilizedPeak, mobilizedThousandTicks } = row.population
    assert.ok(mobilizedTick === null || (mobilizedTick > 0 && mobilizedTick <= row.endTick))
    assert.equal(mobilizedPeak >= 1000, mobilizedThousandTicks > 0)
    assert.ok(mobilizedPeak <= row.peak && mobilizedThousandTicks <= thousandTicks)
    assert.ok(row.checkpoints.every(p => p.sides[0].count + p.sides[1].count <= row.peak))
  }
  if (row.attempt !== 1) continue
  for (const key of ['strategy', 'seed', 'side', 'map', 'twist', 'commander', 'wit']) assert.deepEqual(row[key], before[key])
  assert.equal(row.oldWinSeconds, before.time)
  if (muster) {
    // Income and survival may change when and how far a fixed sequence can be played.
    const commands = (row.orders ?? []).map(o => o.command)
    const plan = (before.orders ?? []).map(o => o.command)
    assert.deepEqual(commands, row.won ? plan : plan.slice(0, commands.length))
    continue
  }
  assert.deepEqual(row.orders, before.orders)
  assert.deepEqual(row.sides.map(s => s.opening), before.sides.map(s => s.opening))
  if (before.time <= 120) {
    for (const key of ['won', 'time', 'peak', 'sides', 'objective']) assert.deepEqual(row[key], before[key])
  }
}

const seconds = n => (Math.round(n * 100) / 100).toFixed(2)
function middle(values) {
  const t = values.sort((a, b) => a - b)
  return (t[Math.floor(t.length / 2)] + t[Math.floor((t.length - 1) / 2)]) / 2
}
const median = group => seconds(middle(group.map(r => r.time)))
const name = r => r.n + ' 关「' + campaignLevel(r.n).name.zh + '」'
const tactic = r => ({
  pilot: '全托管', dispatch: '手动下令后托管', mixed: '混编突击', raid: '集中突击', handoff: '分段托管',
  flank: '侧翼突击', reserve: '延后封营或夜袭', watch: '爆弹与炮台', bastions: '爆弹配合锻炉', slow: '低频建设',
  drought: '獠骑与爆弹', command: '爆弹与核心升级', wings: '爆弹配合火弩', starve: '断粮突击',
}[r.strategy] ?? r.strategy)
const victory = r => wins[r.n - 1]
const previous = r => old[r.n - 1]
const late = first.filter(r => r.oldWinSeconds > 120)
const paired = late.filter(r => r.won)
const changed = first.filter(r => !r.won)
const faster = paired.filter(r => r.time < r.oldWinSeconds).length
const slower = paired.filter(r => r.time > r.oldWinSeconds).length
const table = [], sizes = []
const groups = [
  ['全部', first], ['原时长超过 120 秒', late], ['其中两版均胜', paired],
  ['蓝方主线', first.filter(r => r.n >= 6 && r.n <= 30)], ['红方主线', first.filter(r => r.n >= 31 && r.n <= 55)],
  ['支线', first.filter(r => r.n >= 56 && r.n <= 65)], ['挑战', first.filter(r => r.n >= 66)],
]
const thousand = r => r.peak >= 1000
const hasReport = phase => r => r.shifts.some(([, kind]) => kind === phase)
for (const [label, group] of groups) {
  const compare = f => f(group.map(previous)) + ' → ' + f(group)
  const over = t => compare(g => g.filter(r => r.time > t).length)
  table.push([label, group.filter(r => r.won).length + '/' + group.length, compare(median), over(300), over(420), over(540)])
}
if (muster) for (const [label, group] of [...groups, ['最终胜局', wins]]) {
  const compare = f => f(group.map(previous)) + ' → ' + f(group)
  const count = predicate => compare(g => g.filter(predicate).length)
  sizes.push([label, compare(g => middle(g.map(r => r.peak))), compare(g => Math.max(...g.map(r => r.peak))),
    count(thousand), count(r => r.peak >= 1500), count(r => r.burning), count(hasReport('siege')), count(hasReport('push'))])
}
const format = data => data.map(cells => '|' + cells.join('|') + '|').join('\n')
const peak = rows.reduce((a, b) => a.peak > b.peak ? a : b)
function flankComparison() {
  const different = first.filter(r => !r.won || r.time !== previous(r).time || r.peak !== previous(r).peak)
  const maps = crossing ? ['bridges', 'fork'] : bastion ? ['meadow', 'double'] : ['meadow']
  const targeted = first.filter(r => maps.includes(r.map))
  const selected = first.filter(r => targeted.includes(r) || different.includes(r))
  const { OPEN_MUSTER: late, MOBILIZE, MUSTER_CAMPS, DECISIVE } = rules
  const replayed = targeted.filter(r => r.time >= late.after)
  const field = map => mapById.get(map).name.zh
  const scope = maps.map(field).join('和')
  const suffix = map => crossing ? ' · ' + field(map) : bastion ? ' · ' + ({ meadow: '草原', double: '王城' }[map] ?? map) : ''
  const count = map => targeted.filter(r => r.map === map).length
  const locations = maps.map(map => field(map) + '有 ' + count(map) + ' 关').join('，')
  const notes = crossing ? '各路调兵和后续攻坚可查看逐场战报中的 `shifts`。'
    : '反制秒数记录首次调兵，后续改守内门等调动可查看逐场战报中的 `shifts`。'
  const radar = phase => [old, first].map(group => group.filter(hasReport(phase)).length).join(' → ')
  const secondsOf = (r, phase) => r.shifts.find(([, p]) => p === phase)?.[0] ?? '—'
  const musterAt = r => r.population.mobilizedTick ? seconds(r.population.mobilizedTick * STEP) : '—'
  return [
    '## ' + scope + (crossing || bastion ? '的反制战况' : '与反制战况'), '',
    crossing || bastion
      ? `战役中${locations}。首次尝试在这两张地图通过 ${targeted.filter(r => r.won).length}/${targeted.length} 关。${notes}`
      : `晨露草原的 ${targeted.length} 关中，${replayed.length} 关打到 ${late.after} 秒（第 ${replayed.map(r => r.n).join('、')} 关）。仅调整后期动员时，用 \`--flank --open-approach-after=${late.after}\` 重跑这部分。${late.after} 秒起至 ${DECISIVE} 秒前，若此前未动员，双方各有至少 ${MUSTER_CAMPS} 座兵营和 ${late.each} 人，合计至少 ${late.total} 人，可触发 ${MOBILIZE.duration} 秒的 ${late.rate} 倍出兵。每局只动员一次。`, '',
    `首次尝试中，${different.length} 关的胜负、耗时或峰值兵力出现变化。敌将报告侦察警报的关数为 ${radar('watch')}，报告采取反制的关数为 ${radar('counter')}。下表列出${scope}所有关卡及其他发生上述变化的关卡。侦察与反制按新版敌军军报首条可见记录计时，横线表示未记录。`, '',
    '|关卡|玩家|首场打法|上版秒数|新版秒数|首场结果|峰值变化|侦察秒数|反制秒数|动员开始秒数|',
    '|---|---|---|---|---|---|---|---|---|---|',
    format(selected.map(r => [name(r) + suffix(r.map), r.side ? '红' : '蓝', r.strategy === 'guided' ? '教学' : tactic(r),
      previous(r).time, r.time, r.won ? '胜' : '负', previous(r).peak + ' → ' + r.peak,
      secondsOf(r, 'watch'), secondsOf(r, 'counter'), musterAt(r)])), '',
  ]
}
function harvestComparison() {
  const trade = r => r.commander === 'red-trade'
  const meadow = r => r.map === 'meadow'
  const exposed = first.filter(r => trade(r) || meadow(r))
  const affected = first.filter(r => !r.won || r.endTick !== previous(r).endTick || r.peak !== previous(r).peak)
  const listed = first.filter(r => exposed.includes(r) || affected.includes(r))
  const event = (r, phase) => r.shifts.find(([, p]) => p === phase)?.[0] ?? '—'
  return [
    '## 金穗的守备与晨露草原的攻坚', '',
    `金穗担任敌将的关卡有 ${first.filter(trade).length} 关，晨露草原有 ${first.filter(meadow).length} 关。两组共 ${exposed.length} 关，首场通过 ${exposed.filter(r => r.won).length} 关。与上版胜局相比，全部 75 关中有 ${affected.length} 关的胜负、时长或峰值发生变化。`, '',
    '下表包括两组关卡和其他有上述变化的关卡。调兵与撤防取敌军军报首条可见记录，可能针对不同兵种。横线表示没有记录。', '',
    '|关卡|地图|敌将|首场打法|上版秒数|新版秒数|新版结果|峰值变化|首次调兵秒数|首次撤防秒数|',
    '|---|---|---|---|---|---|---|---|---|---|',
    format(listed.map(r => [name(r), mapById.get(r.map).name.zh, r.commander ? generalFor(campaignLevel(r.n)).name.zh : '教学',
      r.strategy === 'guided' ? '教学' : tactic(r), previous(r).time, r.time, r.won ? '胜' : '负',
      previous(r).peak + ' → ' + r.peak, event(r, 'counter'), event(r, 'release')])), '',
  ]
}
function overrunComparison() {
  const { after, lead, multiplier } = rules.OVERRUN
  const sample = first.filter(r => Math.max(previous(r).time, r.time) >= after)
  if (!sample.length) return []
  const since = r => Math.max(0, r.time - after)
  const compare = (r, f) => [previous(r), r].map(f).join(' → ')
  const disruptions = sample.flatMap(r => (r.population.disruptions ?? []).map(([tick, side, id, count]) => {
    assert.ok(tick * STEP >= after && tick <= r.endTick && count > 0)
    return [name(r), seconds(tick * STEP), side ? '红' : '蓝', buildById.get(id)?.name.zh ?? id, count]
  }))
  return [
    `## ${after} 秒后的攻坚`, '',
    `从第 ${after} 秒起，若进攻方战线越过中线至少 ${lead} 格，或攻坚时有前哨指引，命中非核心建筑时伤害乘以 ${multiplier}。表中列出任一版首次尝试打到该时点的关卡。统计的是剩余战斗时间，未统计具体强化命中次数。`, '',
    ...(harvest ? [
      `在新版晨露草原这样的单路直道上，上述命中摧毁兵营或炮台时，同阵营 ${rules.DISRUPTION.radius} 格内的其他兵营和炮台会停运 ${rules.DISRUPTION.duration} 秒。雾沼栈道作为长局对照。`, '',
    ] : []),
    '|关卡|玩家|新版结果|剩余秒数|千人累计秒数|核心燃烧|',
    '|---|---|---|---|---|---|',
    format(sample.map(r => [name(r), r.side ? '红' : '蓝', r.won ? '胜' : '负', compare(r, t => seconds(since(t))),
      compare(r, t => seconds(t.population.thousandTicks * STEP)), compare(r, t => t.burning ? '有' : '无')])), '',
    ...(disruptions.length ? [
      '每行记录新版一次摧毁导致的新增或延长停工，同一建筑可能被多次影响。', '',
      '|关卡|秒数|受损阵营|被摧毁建筑|受影响的其他建筑数|',
      '|---|---|---|---|---|', format(disruptions), '',
    ] : []),
  ]
}
function musterComparison() {
  const sample = first.filter(thousand)
  const longest = sample.toSorted((a, b) => b.population.longestThousandTicks - a.population.longestThousandTicks)[0]
  const leaders = first.toSorted((a, b) => b.peak - a.peak).slice(0, 5)
  const pilot = phase => first.filter(r => r.pilotShifts.some(([, kind]) => kind === phase)).length
  const burn = rows.filter(r => r.burning)
  const burnSummary = burn.length
    ? `计入重试后，${burn.length} 场进入核心燃烧，其中 ${burn.filter(r => r.reason === 'burn').length} 场因燃烧结束。`
    : flank && !changed.length ? '所有对局都在核心燃烧前结束。' : '所有对局都在核心燃烧前结束，含重试。'
  const mobilized = first.filter(r => r.population.mobilizedTick !== null)
  const during = mobilized.filter(r => r.population.mobilizedThousandTicks > 0)
  return [
    '## 在场兵力与攻坚', '',
    '峰值按同一模拟步内两军在场人数之和计算。千人会战指峰值达到 1,000 人。表中燃烧、发令和推进按场次统计。发令与推进只统计敌方指挥官，方便与上版军报对照。末行比较每关最终取得胜利的打法，其余行只统计首次尝试。', '',
    '|范围|峰值中位数|最高峰|千人会战|至少 1,500 人|核心燃烧|攻坚发令|攻坚推进|',
    '|---|---|---|---|---|---|---|---|', format(sizes), '',
    `75 场首次尝试中，${mobilized.length} 场触发双方动员，其中 ${during.length} 场在动员期间达到千人。己方托管在 ${pilot('siege')} 关下达攻坚令，${pilot('push')} 关记录到推进。${burnSummary}`, '',
    '### 首次尝试中兵力峰值最高的五关', '',
    '|关卡|上版峰值|新版峰值|首次达到峰值的秒数|峰值时蓝军|峰值时红军|千人累计秒数|最长连续千人秒数|结果|',
    '|---|---|---|---|---|---|---|---|---|',
    format(leaders.map(r => [name(r), previous(r).peak, r.peak, seconds(r.population.peakTick * STEP),
      ...r.population.peakBySide, seconds(r.population.thousandTicks * STEP), seconds(r.population.longestThousandTicks * STEP),
      r.won ? '胜' : '负'])), '',
    ...(longest ? [
      `第 ${name(longest)}的千人会战持续最久，连续 ${seconds(longest.population.longestThousandTicks * STEP)} 秒。` +
        (flank ? `上版同关最长连续 ${seconds(previous(longest).population.longestThousandTicks * STEP)} 秒。`
          : '新版逐步统计兵力，上版只保留了峰值和每分钟的采样，无法据此还原上版千人会战的持续时间。'), '',
    ] : []),
  ]
}
const matchingOpenings = first.filter(r => isDeepStrictEqual(r.sides.map(s => s.opening), previous(r).sides.map(s => s.opening)))
const matchingEarly = first.filter(r => r.oldWinSeconds <= 120 && r.time === r.oldWinSeconds && r.won)
const long = first.filter(r => Math.max(r.time, r.oldWinSeconds, victory(r).time) > 540)
const changedRoad = r => new Set(r.shifts.filter(([, phase]) => phase === 'siege').map(([, , lane]) => lane)).size > 1
const reports = [0, 1].map(foe => {
  const group = first.filter(r => r.side !== foe && r.shifts.length > 0)
  const observed = type => group.filter(r => r.shifts.some(([, phase]) => phase === type)).length
  return [foe ? '红方' : '蓝方', group.length, observed('refit'), observed('siege'), observed('push'), group.filter(changedRoad).length]
})
const example = first.findLast(r => r.won && changedRoad(r) && r.shifts.some(([, phase]) => phase === 'refit'))
const phases = { siege: '下达攻坚令', push: '发动进攻', refit: '改建' }
const lines = [
  harvest ? '# 双线战役的护车拦截与草原攻坚复测' : crossing ? '# 双线战役的多路拦截复测' : bastion ? '# 双线战役的守城与拦截复测' : flank ? '# 双线战役的反制与攻城复测' : muster ? '# 双线战役的千人会战与攻坚' : '# 攻坚调整后的双线战役', '',
  flank && !changed.length
    ? `沿用[上版胜局](${baseline})的打法，5 场教学、50 场主线、10 场支线和 10 场挑战全部一次通过。[本次战报](story-replay.jsonl)记录了全部 75 场。`
    : `5 场教学、50 场主线、10 场支线和 10 场挑战都取得胜局。沿用[上版胜局](${baseline})的打法直接通过 ${75 - changed.length} 关，${changed.length} 关更换打法。[本次战报](story-replay.jsonl)共 ${rows.length} 场，保留了 ${rows.length - 75} 次失败。`, '',
  '## 同一开局的对照', '',
  muster ? `每关首次尝试都复用上版的开局打法、正式种子、阵营、地图和难度。${matchingOpenings.length} 关的双方前 45 秒建造记录完全一致。上版在 120 秒内决胜的 ${75 - late.length} 关中，${matchingEarly.length === 75 - late.length ? '全部' : matchingEarly.length + ' 关'}仍以相同耗时获胜。`
    : `两版使用相同的正式种子、阵营、地图、难度和起始资源。75 组双方前 45 秒建造记录一致。上版在 120 秒内决胜的 ${75 - late.length} 关，胜负、耗时、同屏峰值和双方军情也全部一致。`, '',
  '表中每关只计首次尝试，箭头从上版指向新版。时长统计包含败局。两版均胜的一行从原时长超过 120 秒的关卡中排除了新版首次尝试失败的场次。', '',
  '|范围|新版首次通过／关数|中位秒数|超过 300 秒|超过 420 秒|超过 540 秒|',
  '|---|---|---|---|---|---|', format(table), '',
  `原时长超过 120 秒且两版均胜的 ${paired.length} 关中，${faster} 关更快，${slower} 关更慢，${paired.length - faster - slower} 关耗时相同。样本由上版已知胜局组成，不能据此推算玩家整体胜率。`, '',
  ...(harvest ? harvestComparison() : flank ? flankComparison() : []),
  ...(harvest || crossing ? overrunComparison() : []),
  ...(muster ? musterComparison() : []),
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
]
if (long.length) lines.push(
  '## 至少一版超过九分钟的战役', '',
  '|关卡|上版秒数|新版首次尝试|新版通关秒数|通关时己方核心耐久|',
  '|---|---|---|---|---|',
  format(long.map(r => [
    name(r), r.oldWinSeconds, r.time + (r.won ? ' 秒胜' : ' 秒负'), victory(r).time, Math.round(victory(r).sides[r.side].core * 100) + '%',
  ])), '',
)
if (changed.length) lines.push(
  '## 更换战术的关卡', '',
  '|关卡|失利战术（依次）|首场失利原因|获胜战术|获胜秒数|',
  '|---|---|---|---|---|',
  format(changed.map(r => [name(r), rows.filter(t => t.n === r.n && !t.won).map(tactic).join('、'),
    r.failed?.reason ?? '己方核心被摧毁', tactic(victory(r)), victory(r).time])), '',
)
if (harvest || crossing) for (const mission of changed) {
  const attempts = [['上版', previous(mission)], ...rows.filter(r => r.n === mission.n).map(r => ['新版', r])]
  const order = id => aidById.get(id)?.name.zh ?? buildById.get(id)?.name.zh ?? id
  const both = (r, f) => r.checkpoints[0]?.sides.map(f).join(' / ') ?? '—'
  const response = r => ['watch', 'counter', 'release'].map(k => r.shifts.find(([, phase]) => phase === k)?.[0] ?? '—').join(' / ')
  lines.push(
    `### 第 ${name(mission)}的不同开局`, '',
    `种子 ${mission.seed}，玩家选择${mission.side ? '红' : '蓝'}方。敌军三项时间依次为预警、调兵和撤防，120 秒时的两项快照均为蓝方在前、红方在后。横线表示没有对应记录。`, '',
    '|版本|打法|手动指令|敌军反制时间（秒）|120 秒兵力|120 秒核心耐久|耗时（秒）|结果|',
    '|---|---|---|---|---|---|---|---|',
    format(attempts.map(([label, r]) => [label, tactic(r), r.orders?.map(o => order(o.command)).join('、') || '—',
      response(r), both(r, s => s.count), both(r, s => Math.round(s.core * 100) + '%'), r.time, r.won ? '胜' : '负'])), '',
  )
}
if (bastion) {
  const trials = read('story-28-trial.jsonl')
  const mission = first.find(r => r.n === 28)
  for (const r of trials) {
    for (const key of ['n','seed','map','side','band','commander','twist']) assert.equal(r[key], mission[key])
  }
  const attempts = [...trials.map(r => ['试验版', r]), ...rows.filter(r => r.n === 28).map(r => ['本版', r])]
  lines.push(
    '## 双重王城第 28 关的变阵试验', '',
    '种子 ' + mission.seed + '，蓝方对石垒。[试验版三场](story-28-trial.jsonl)不计入本版通关率。试验版允许已有三座兵营的红军在开局抢修城门，本版将抢修时机收窄到侦察到破城车队时。表中列出玩家前 45 秒的建筑及军报里敌军调兵的时点。', '',
    '|版本|尝试|玩家战术|开局建筑|敌军调兵秒数|时长（秒）|结果|',
    '|---|---|---|---|---|---|---|',
    format(attempts.map(([label, r]) => [label, r.attempt, tactic(r),
      r.sides[r.side].opening.map(([, id]) => buildById.get(id).name.zh).join('、') || '—',
      r.shifts.filter(([, phase]) => phase === 'counter').map(([time]) => time).join('、') || '—',
      r.time, r.won ? '胜' : '负'])), '',
    '试验版的混编突击把龙爪兵营放在首位，配合苍狼骑、风弩和飞龙。兵营选择第一路，封营令推迟约 16 秒，85 秒后由官方托管接手。建筑、路线和出兵节奏都发生了变化，无法把胜负差异归给某一种兵。', '',
  )
}
lines.push(
  '## 支线和挑战的附加条件', '',
  '每个模拟步都检查任务，包含敌方核心归零的最后一步。下表列出每关胜局的任务进度。', '',
  '|关卡|战术|秒数|任务进度|', '|---|---|---|---|',
  format(wins.filter(r => r.n >= 56).map(r => [name(r), tactic(r), r.time, r.objective.zh])), '',
  '## 复测', '',
  '在仓库根目录执行第一条命令可重新模拟并生成战报和报告。只需从现有战报核对数据、重建报告时执行第二条。', '',
  '```sh', 'node --import tsx tests/dragon-claw-rebalance-story.mjs ' + mode,
  'node --import tsx tests/dragon-claw-siege-report.mjs' + (muster ? ' ' + mode : ''), '```', '',
  '战报中的 `attempt` 从 1 开始，`oldWinSeconds` 是相同打法的上版胜局耗时。手动开局在 `orders` 中记录每次购买和模拟步。每局从 120 秒起每分钟保存一次 `checkpoints`，包括战线横坐标、双方在场人数、累计摧毁建筑和城防数、阵亡数、核心耐久比例。`sides` 中蓝方在前，红方在后。', '',
  ...(muster ? ['`population` 保存首次达到峰值的模拟步、当时两军人数、达到千人的累计步数与最长连续步数，也记录动员开始步数、动员期间峰值和千人步数。每秒 15 步。`pilotShifts` 保存己方托管军报。', ''] : []),
)
writeFileSync(new URL('story-report.md', dir), lines.join('\n'))
console.log(format(table))
if (muster) console.log(format(sizes))
