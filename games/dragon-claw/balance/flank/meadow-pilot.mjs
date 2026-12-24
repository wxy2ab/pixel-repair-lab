// node --import tsx games/dragon-claw/balance/flank/meadow-pilot.mjs before .local-data/dc-flank-base
// node --import tsx games/dragon-claw/balance/flank/meadow-pilot.mjs after
// node --import tsx games/dragon-claw/balance/flank/meadow-pilot.mjs report
// An update limited to the late muster can use "after --from=260" on an existing set.
// Reuse the five meadow pairs from the fixed-opening matrix, including their seeds.
import assert from 'node:assert/strict'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const [label, ...args] = process.argv.slice(2)
const source = args.find(arg => !arg.startsWith('--')) ?? '.'
const from = args.find(arg => arg.startsWith('--from='))?.slice(7)
const read = path => readFileSync(new URL(path, import.meta.url), 'utf8').trim().split('\n').map(JSON.parse)
const reference = read('../muster/matrix-after.jsonl').filter(r => r.map === 'meadow' && r.band === 'medium')
const jobs = reference.filter(r => r.plan === 'wolves' || r.plan === 'bombers')
assert.equal(jobs.length, 10)
const round = n => Math.round(100 * n) / 100

function observe() {
  let gate, musterAt
  const snapshots = {}, times = { gateHit: null, gateDown: null, coreHit: [null, null],
    firstGun: [null, null], firstAssault: [null, null], firstRaze: [null, null] }
  const spotted = [0, 0], targeted = [0, 0]
  let thousand = 0
  const step = (_, b) => {
    gate ??= b.structs.find(s => s.kind === 'gate')
    const now = round(b.time)
    if (b.mobilizing) musterAt ??= now
    if (gate.hurtAt >= 0) times.gateHit ??= now
    if (!gate.alive) times.gateDown ??= now
    if (b.sides[0].count + b.sides[1].count >= 1000) thousand++
    for (const own of b.sides) {
      const i = own.side
      if (own.core.hurtAt >= 0) times.coreHit[i] ??= now
      if (own.stats.razed) times.firstRaze[i] ??= now
      if (times.firstGun[i] === null && b.structs.some(s => s.def?.id === (i ? 'meteors' : 'storms'))) times.firstGun[i] = now
      const siege = b.assault(i)
      if (siege) times.firstAssault[i] ??= now
      if (siege?.spotted) {
        spotted[i]++
        if (b.structById(siege.target)?.kind === 'camp') targeted[i]++
      }
    }
    if (b.ticks % 15 === 0 && [45, 120, 150, 180, 230, 300, 420, 540].includes(b.ticks / 15)) {
      snapshots[b.ticks / 15] = { front: round(b.front), gate: round(gate.hp / gate.max),
        counts: b.sides.map(s => s.count), lost: b.sides.map(s => s.stats.lost), razed: b.sides.map(s => s.stats.razed),
        core: b.sides.map(s => round(s.core.hp/s.core.max)), earned: b.sides.map(s => round(s.stats.earned)),
        sites: b.sides.map(s => b.structs.filter(p => p.def && p.side === s.side).map(p => p.def.id)) }
    }
    return { failed: false }
  }
  return { step, musterAt: () => musterAt, finish: () => ({ times, snapshots, spotted, targeted, thousand }) }
}

async function replay() {
  assert.ok(['before', 'after'].includes(label))
  assert.ok(label !== 'before' || source !== '.', 'Supply the path of the baseline source tree')
  if (from !== undefined) assert.ok(label === 'after' && Number.isFinite(+from) && +from > 0)
  const saved = from ? read('meadow-after.jsonl') : []
  if (from) assert.equal(saved.length, jobs.length)
  const load = file => import(pathToFileURL(resolve(source, file)))
  const { simulate } = await load('scripts/bench-dragon-claw.mjs')
  const { freeBattle } = await load('src/web/minigames/dragon-claw/levels.ts')
  const rows = []
  for (const { map, side, band, seed, general } of jobs) {
    const previous = saved.find(r => r.seed === seed && r.side === side && r.commander === general)
    if (from) assert.ok(previous)
    if (previous && previous.time < +from) {
      rows.push(previous)
      continue
    }
    const spec = freeBattle({ map, side, band, mirror: false, twist: 'none' }, seed)
    const trace = observe()
    const row = simulate({ ...spec, general }, 'pilot', trace.step, undefined, true)
    assert.equal(row.commander, general)
    assert.equal(row.manual, 0)
    assert.equal(row.sides[row.won ? 1-side : side].core, 0)
    rows.push({ ...row, ...trace.finish() })
    console.log(label, seed, general, row.won ? 'win' : 'loss', row.time, row.peak, 'muster', trace.musterAt(), rows.at(-1).times)
  }
  writeFileSync(new URL('meadow-' + label + '.jsonl', import.meta.url), rows.map(r => JSON.stringify(r) + '\n').join(''))
}

async function report() {
  const { GENERALS } = await import('../../../../src/web/minigames/dragon-claw/generals.ts')
  const { OPEN_MUSTER } = await import('../../../../src/web/minigames/dragon-claw/engine.ts')
  const before = read('meadow-before.jsonl'), after = read('meadow-after.jsonl')
  for (const rows of [before, after]) {
    assert.equal(rows.length, 10)
    for (const [index, { seed, side, map, band, general }] of jobs.entries()) {
      const r = rows[index]
      assert.deepEqual([r.seed, r.side, r.map, r.band, r.commander], [seed, side, map, band, general])
      assert.deepEqual([r.strategy, r.manual, r.wit, r.points], ['pilot', 0, 0.6, [10, 10]])
      assert.deepEqual(r.sides.map(s => [s.start, s.eco]), side ? [[300, .9], [360, 1]] : [[360, 1], [300, .9]])
      assert.equal(r.sides[r.won ? 1-side : side].core, 0)
      assert.equal(r.thousand > 0, r.peak >= 1000)
    }
  }
  const stats = (rows, side) => {
    const group = rows.filter(r => r.side === side)
    const count = f => group.filter(f).length
    const times = group.map(r => r.time).sort((a,b) => a-b)
    const has = id => r => r.snapshots[120]?.sites[0].includes(id)
    return [side ? '红' : '蓝', count(r => r.won) + '/5', times[2], count(r => r.peak >= 1000), count(r => r.burning),
      count(has('wyverns')), count(r => (r.times.firstGun[0] ?? Infinity) < 230), count(r => r.times.gateDown !== null)]
  }
  const cells = row => '|' + row.join('|') + '|'
  const fixed = [], wolves = [], findings = []
  if (existsSync(new URL('matrix-after.jsonl', import.meta.url))) {
    const matrix = read('matrix-after.jsonl').filter(r => r.map === 'meadow' && r.band === 'medium')
    const key = r => [r.seed, r.side, r.general, r.plan].join('/')
    assert.deepEqual(matrix.map(key).sort(), reference.map(key).sort())
    const plans = [['wolves', '蓝方双狼骑'], ['infantry', '蓝方步兵断粮'], ['infantry-pack', '蓝方步兵召狼'], ['bombers', '红方四爆弹坊']]
    for (const [plan, title] of plans) {
      const wins = rows => rows.filter(r => r.plan === plan && r.won).length + '/5'
      const side = plan === 'bombers' ? 1 : 0
      const opponents = won => matrix.filter(r => r.plan === plan && r.won === won &&
        after.some(p => p.seed === r.seed && p.commander === r.general && p.side === side && p.won !== won))
        .map(r => GENERALS.find(g => g.id === r.general).name.zh).sort().join('、') || '—'
      fixed.push(cells([title, wins(reference), wins(matrix), opponents(true), opponents(false)]))
    }
    let trailing = 0
    for (const p of after.filter(row => row.side === 0)) {
      const r = matrix.find(r => r.plan === 'wolves' && r.seed === p.seed && r.general === p.commander)
      assert.ok(r)
      if (r.at45.front < p.snapshots[45]?.front) trailing++
      wolves.push(cells([GENERALS.find(g => g.id === r.general).name.zh, r.signals.find(s => s[1] === 'counter')?.[0] ?? '—',
        r.at45.front, p.snapshots[45]?.front ?? '—', r.frames[120]?.core.join(' / ') ?? '—',
        r.frames[120]?.armies.map(a => a.level).join(' / ') ?? '—',
        r.frames[240]?.armies.map(a => Math.round(a.earned)).join(' / ') ?? '—', r.time, r.won ? '胜' : '负']))
    }
    const rush = matrix.filter(r => r.plan === 'wolves')
    if (rush.every(r => r.frames[240] && r.frames[120].core.every(hp => hp === 100))) {
      const behind = rush.filter(r => r.frames[240].armies[0].earned > r.frames[240].armies[1].earned).length
      findings.push(`双狼骑开局有 ${trailing} 场在第 45 秒的战线落后于全托管。5 场到第 120 秒双方核心耐久都显示为 100%。最早一场在 ${Math.min(...rush.map(r => r.time))} 秒决胜。到第 240 秒，红方累计收入落后的有 ${behind} 场。后续可对照红方结束拦截后升级核心的时机，检查能否守住中期收入。`, '')
    }
  }
  const blueWins = rows => rows.filter(r => r.won === (r.side === 0)).length
  const blue = after.filter(r => r.side === 0)
  const nests = blue.map(r => r.orders.find(o => o[1] === 'build' && o[3] === 'wyverns'))
    .filter(Boolean).map(([tick]) => round(tick / 15))
  const gates = blue.filter(r => r.times.gateDown !== null)
  const details = [], openings = []
  const countSites = (r, side, id) => r.snapshots[120]?.sites[side].filter(site => site === id).length
  for (const [i, r] of after.entries()) {
    const pair = f => [before[i], r].map(s => f(s) ?? '—').join(' → ')
    const name = GENERALS.find(g => g.id === r.commander).name.zh
    const status = s => s.won ? '胜' : '负'
    details.push(cells([r.side ? '红' : '蓝', r.seed, name,
      pair(status), pair(s => s.time), pair(s => s.snapshots[120]?.front), pair(s => s.times.gateDown),
      pair(s => s.times.firstGun[0]), pair(s => s.peak)]))
    if (r.side === 0) openings.push(cells([name, pair(s => countSites(s, 0, 'talons')),
      pair(s => countSites(s, 0, 'wyverns')), pair(s => countSites(s, 1, 'bombers')),
      pair(s => s.snapshots[120]?.lost[0]), pair(s => s.snapshots[120]?.lost[1]),
      pair(s => round(s.targeted[0] / 15))]))
  }
  const lines = [
    '# 晨露草原的双阵营全托管对照', '',
    `合计十场，蓝军胜场从 ${blueWins(before)} 变为 ${blueWins(after)}，红军从 ${10 - blueWins(before)} 变为 ${10 - blueWins(after)}。其中新版玩家选择蓝方的五场里，蓝军攻破城门 ${gates.length} 场，破门后获胜 ${gates.filter(r => r.won).length} 场。`, '',
    '取[上版固定开局测试](../muster/matrix-after.jsonl)中晨露草原的五个普通难度种子。每个种子各打两场，分别由蓝方和红方玩家从开局启用官方托管，对阵同风格的另一阵营将领。双方各出过五名将领，地图不翻转，无天气。', '',
    '玩家有 360 龙晶，收入倍率 1，托管智略 1。敌将有 300 龙晶，收入倍率 0.9，智略 0.6。双方各 10 战略点，全部兵种解锁。每组只测一次，适合观察具体开局与对手的相互影响，无法估计等资源胜率。', '',
    '下表两版都从第一秒开始托管，后五列按场次统计。', '',
    '|版本|玩家|胜场|时长中位数（秒）|千人会战|核心燃烧|120 秒时蓝方有飞龙巢|230 秒前蓝方建巨弩|蓝方破门|',
    '|---|---|---|---|---|---|---|---|---|',
    ...[0,1].flatMap(side => [cells(['上版', ...stats(before, side)]), cells(['新版', ...stats(after, side)])]), '',
    ...(fixed.length ? [
      '## 同一敌将下更换开局', '',
      '[固定开局测试](matrix-after.jsonl)在第 85 秒交给托管。末两列比较新版在相同地图、种子和敌将下的两种打法，列出只有其中一种取胜的敌将。两种打法也会改变援军和科技支出，胜负差异不能单独归因于兵种强度。', '',
      '|固定开局|上版胜场|新版胜场|仅固定开局胜|仅全托管胜|',
      '|---|---|---|---|---|', ...fixed, '',
      '下表把双狼骑的前线推进和最终胜负分开记录。除全托管战线列外，均为双狼骑开局。反制取敌将首次报告的秒数，核心剩余耐久以百分比表示，累计收入取整。双阵营数据均为蓝方在前。', '',
      '|敌将|反制秒数|45 秒战线|全托管 45 秒战线|120 秒核心耐久|120 秒核心等级|240 秒累计收入|用时（秒）|胜负|',
      '|---|---|---|---|---|---|---|---|---|', ...wolves, '', ...findings,
    ] : []),
    '## 单路战线与破门时间', '',
    '蓝方核心在横坐标 7，红方核心在 77。中场为 42，红方城门在 57，南北两片树林都在中路之外。红军可以穿门，蓝军地面部队需要攻破防线。战线用两军前排位置的平滑中点估计，读数越大越靠近红方。', '',
    '箭头从上版指向新版。胜负按玩家阵营计算，城门与巨弩两列均从蓝方角度观察，时间单位为秒。横线表示未发生或该时点已结束。', '',
    '|玩家|种子|敌将|胜负|时长|120 秒战线|破门|首座巨弩|峰值兵力|',
    '|---|---|---|---|---|---|---|---|---|', ...details, '',
    '## 蓝方托管的兵种选择', '',
    ...(nests.length ? [`蓝方玩家的托管在 ${nests.length} 场建造了飞龙巢，首次购买最早在 ${Math.min(...nests)} 秒，最晚在 ${Math.max(...nests)} 秒。`, ''] : []),
    '除末列外，均取第 120 秒的战场快照。末列统计整场攻坚令生效时，蓝方有侦察兵并标记了敌军兵营的累计秒数。成功标记仍需有武器完成装填和射击，才能造成伤害。', '',
    '|红方敌将|爪兵营|飞龙巢|敌方爆弹坊|蓝军累计阵亡|红军累计阵亡|蓝方标记秒数|',
    '|---|---|---|---|---|---|---|', ...openings, '',
    '## 复测', '',
    '用 [meadow-pilot.mjs](meadow-pilot.mjs) 可重跑新版，核对[上版](meadow-before.jsonl)和[新版](meadow-after.jsonl)后重新生成本表。若要重跑上版，需另备上版源码并以 `before 源码目录` 调用。', '',
    `如果只调整 ${OPEN_MUSTER.after} 秒后的动员，可在第一条命令末尾加 \`--from=${OPEN_MUSTER.after}\`，从已有新版记录中筛选达到这一时点的 ${after.filter(r => r.time >= OPEN_MUSTER.after).length} 场重跑，更早结束的战报原样保留。`, '',
    '```sh', 'node --import tsx games/dragon-claw/balance/flank/meadow-pilot.mjs after',
    'node --import tsx games/dragon-claw/balance/flank/meadow-pilot.mjs report', '```', '',
    '战报中 `times` 为首次发生时间，`snapshots` 为对应秒数的战况。`spotted`、`targeted` 和 `thousand` 分别累计攻坚有侦察、侦察标记兵营和两军合计至少千人的模拟步数，每秒 15 步。双阵营数组中蓝方在前。', '',
  ]
  writeFileSync(new URL('meadow-report.md', import.meta.url), lines.join('\n'))
}

if (label === 'report') await report()
else await replay()
