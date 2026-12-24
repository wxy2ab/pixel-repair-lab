// node --import tsx games/dragon-claw/balance/bastion/pilot-duels.mjs before .local-data/dc-bastion-base
// node --import tsx games/dragon-claw/balance/bastion/pilot-duels.mjs after
// node --import tsx games/dragon-claw/balance/bastion/pilot-duels.mjs report
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const [mode, source = '.'] = process.argv.slice(2)
const read = file => readFileSync(new URL(file, import.meta.url), 'utf8').trim().split('\n').map(JSON.parse)
const maps = { double: '双重王城', meadow: '晨露草原' }
// The two ordinary plans supply one matched pair of side and opponent for each map and seed.
const jobs = read('../flank/matrix-after.jsonl').filter(r => r.band === 'medium' &&
  Object.hasOwn(maps, r.map) && ['wolves','bombers'].includes(r.plan))
assert.equal(jobs.length, 20)
const round = n => Math.round(100 * n) / 100

function monitor() {
  const stats = { gates: [], coreHit: [null, null], level2: [null, null], firstAssault: [null, null],
    musterAt: null, thousandTicks: 0, contestedTicks: 0, snapshots: {} }
  let gates
  function step(_, b) {
    if (!gates) {
      gates = b.structs.filter(s => s.kind === 'gate').sort((a, b) => a.x - b.x || a.y - b.y)
      stats.gates = gates.map(g => ({ x: g.x, y: g.y, hit: null, down: null }))
    }
    const now = round(b.time)
    if (b.mobilizing) stats.musterAt ??= now
    for (const [i, g] of gates.entries()) {
      if (g.hurtAt >= 0) stats.gates[i].hit ??= now
      if (!g.alive) stats.gates[i].down ??= now
    }
    const [blue, red] = b.sides
    if (blue.count + red.count >= 1000) {
      stats.thousandTicks++
      if (Math.min(blue.count, red.count) >= 300) stats.contestedTicks++
    }
    for (const s of b.sides) {
      if (s.core.hurtAt >= 0) stats.coreHit[s.side] ??= now
      if (s.core.level >= 2) stats.level2[s.side] ??= now
      if (b.assault(s.side)) stats.firstAssault[s.side] ??= now
    }
    if (b.ticks % 15 === 0 && [45, 90, 120, 180, 240, 300, 420].includes(b.ticks / 15)) {
      stats.snapshots[now] = { front: round(b.front), sides: b.sides.map(s => ({
        core: round(s.core.hp / s.core.max), level: s.core.level, count: s.count, lost: s.stats.lost,
        earned: round(s.stats.earned), spent: round(s.stats.spent), gold: round(s.gold), points: s.points,
        sites: b.structs.filter(p => p.def && p.side === s.side && p.alive).map(p => p.def.id),
      })) }
    }
    return { failed: false }
  }
  return { step, stats }
}

async function replay() {
  assert.ok(['before', 'after'].includes(mode))
  if (mode === 'before') assert.notEqual(source, '.', 'Supply a copy of the pre-change engine')
  const load = file => import(pathToFileURL(resolve(source, file)))
  const { simulate } = await load('scripts/bench-dragon-claw.mjs')
  const { freeBattle } = await load('src/web/minigames/dragon-claw/levels.ts')
  const rows = []
  for (const { map, side, band, seed, general } of jobs) {
    const spec = freeBattle({ map, side, band, mirror: false, twist: 'none' }, seed)
    const { step, stats } = monitor()
    const row = simulate({ ...spec, general }, 'pilot', step, undefined, true)
    assert.equal(row.commander, general)
    assert.equal(row.manual, 0)
    assert.equal(row.sides[row.won ? 1 - side : side].core, 0)
    rows.push({ ...row, ...stats })
    console.log(map, seed, general, row.won ? 'win' : 'loss', row.time, row.peak, stats.level2)
  }
  writeFileSync(new URL('pilot-' + mode + '.jsonl', import.meta.url), rows.map(r => JSON.stringify(r)).join('\n') + '\n')
}

async function report() {
  const { GENERALS } = await import('../../../../src/web/minigames/dragon-claw/generals.ts')
  const { STEP } = await import('../../../../src/web/minigames/dragon-claw/engine.ts')
  const before = read('pilot-before.jsonl'), after = read('pilot-after.jsonl')
  // Check the pre-change build against the previous phase's full meadow replays.
  const prior = read('../flank/meadow-after.jsonl')
  for (const r of before.filter(row => row.map === 'meadow')) {
    const p = prior.find(t => t.seed === r.seed && t.side === r.side)
    assert.ok(p)
    for (const key of ['commander','orders','shifts','sides','endTick','won','peak']) assert.deepEqual(r[key], p[key])
    assert.equal(r.thousandTicks, p.thousand)
  }
  for (const group of [before, after]) {
    assert.equal(group.length, jobs.length)
    for (const [i, { seed, side, map, band, general }] of jobs.entries()) {
      const r = group[i]
      assert.deepEqual([r.seed, r.side, r.map, r.band, r.commander], [seed, side, map, band, general])
      assert.deepEqual([r.strategy, r.manual, r.wit, r.points], ['pilot', 0, .6, [10, 10]])
      assert.deepEqual(r.sides.map(s => [s.start, s.eco]), side ? [[300, .9], [360, 1]] : [[360, 1], [300, .9]])
      assert.equal(r.sides[r.won ? 1 - side : side].core, 0)
      assert.equal(r.time, round(r.endTick * STEP))
      assert.equal(r.thousandTicks > 0, r.peak >= 1000)
      assert.ok(r.contestedTicks <= r.thousandTicks && r.thousandTicks <= r.endTick)
      assert.equal(r.gates.length, r.map === 'double' ? 3 : 1)
    }
  }
  const cells = row => '|' + row.join('|') + '|'
  const army = ['蓝', '红']
  const totals = [], players = [], details = [], responses = []
  const win = r => r.won ? '胜' : '负'
  const inner = r => r.gates.slice(1).map(g => g.down).filter(t => t !== null).sort((a, b) => a - b)[0]
  for (const [map, title] of Object.entries(maps)) {
    const pairs = [before, after].map(g => g.filter(r => r.map === map))
    const compare = f => pairs.map(f).join(' → ')
    const count = f => compare(g => g.filter(f).length)
    totals.push(cells([title, count(r => r.won === (r.side === 0)), count(r => r.time < 120),
      count(r => r.peak >= 1000), count(r => r.contestedTicks > 0), count(r => r.burning)]))
    for (const side of [0, 1]) {
      const pair = f => compare(g => {
        const selected = g.filter(r => r.side === side)
        assert.equal(selected.length, 5)
        return f(selected)
      })
      const n = f => pair(g => g.filter(f).length)
      players.push(cells([title, army[side], n(r => r.won), pair(g => g.map(r => r.time).sort((a, b) => a - b)[2]),
        n(r => r.gates[0].down !== null), map === 'double' ? n(r => inner(r) !== undefined) : '—',
        n(r => r.coreHit[1] !== null && r.coreHit[1] < 120), n(r => r.level2[1] !== null && r.level2[1] < 120)]))
    }
    for (const [i, r] of pairs[1].entries()) {
      const pair = f => {
        const [x, y] = [pairs[0][i], r].map(t => f(t) ?? '—')
        return x === y ? x : x + ' → ' + y
      }
      const opponent = GENERALS.find(g => g.id === r.commander).name.zh
      details.push(cells([title, r.seed, army[r.side], opponent, pair(win),
        pair(t => t.time), pair(t => t.gates[0].down), map === 'double' ? pair(inner) : '—',
        pair(t => t.level2[1]), pair(t => t.coreHit[1]), pair(t => t.peak)]))
      if (!r.side) {
        const event = phase => pair(t => t.shifts.find(([, p]) => p === phase)?.[0])
        const armyAt = stat => pair(t => t.snapshots[240]?.sides.map(s => Math.round(s[stat])).join(' / '))
        responses.push(cells([title, r.seed, opponent, event('watch'), event('counter'), event('siege'),
          armyAt('count'), armyAt('earned')]))
      }
    }
  }
  const changed = after.filter((r, i) => r.won !== before[i].won)
  const lines = [
    '# 双重王城与晨露草原的全托管对照', '',
    '沿用[上一轮五图对照](../flank/matrix-after.jsonl)的普通难度种子与指挥官。每张图取五种指挥风格各一个种子，每个种子分别选择蓝方和红方各打一局。开局启用游戏内置托管，全程不手动下令。两版均为普通自由对战，不镜像，无天气。', '',
    '玩家开局 360 龙晶、收入倍率 1、托管智略 1，敌将 300 龙晶、收入倍率 0.9、智略 0.6，双方各 10 战略点。统计只说明这些对局的结果，不用于推断等资源胜率。', '',
    '箭头从[上版](pilot-before.jsonl)指向[新版](pilot-after.jsonl)。每张地图共 10 场。草原旧版从头复跑的订单、军报、双方战绩、结束帧和峰值与[原始对局](../flank/meadow-after.jsonl)一致。千人指同一帧两军合计至少 1,000 人，下一列再要求双方各有至少 300 人。两项均按局统计。', '',
    '|地图|蓝方获胜|不足 120 秒决胜|千人会战|千人且双方各 ≥300|进入燃烧|',
    '|---|---|---|---|---|---|', ...totals, '',
    '## 按玩家阵营拆分', '',
    '每行各 5 场。破门按蓝军攻破的红方城门统计。双重王城的两座内门只要攻破其中一座就算破内门。', '',
    '|地图|玩家|玩家胜场|中位秒数|破外门|破内门|120 秒前红核心受击|120 秒前红核心升二级|',
    '|---|---|---|---|---|---|---|---|', ...players, '',
    '## 红方指挥官的应对', '',
    '以下只取玩家选择蓝方的十场。军报时间按上版 → 新版列出首次可见记录，时间相同则只列一个值。兵力和累计收入取 240 秒快照，蓝方在前，红方在后。提前决胜的对局没有该快照。', '',
    '|地图|种子|敌将|预警秒数|调兵秒数|攻坚发令秒数|双方兵力|双方累计收入|',
    '|---|---|---|---|---|---|---|---|', ...responses, '',
    '## 逐局核对', '',
    (changed.length ? '有 ' + changed.length + ' 场胜负改变' : '两版 20 场的胜负全部相同') + '，结果按玩家阵营记录。两版相同的值只列一次。破门、升级、受击均取首次发生秒数，横线表示未发生或不适用。', '',
    '|地图|种子|玩家|敌将|结果|耗时|破外门|破内门|红核心二级|红核心受击|峰值兵力|',
    '|---|---|---|---|---|---|---|---|---|---|---|', ...details, '',
    '## 复测', '',
    '在仓库根目录运行下列命令。若需重跑上版，将第一条命令末尾改为 `before 上版源码路径`。战报中的 `snapshots` 保存前线和双方兵力、收入、支出、科技建筑等，双阵营数组均按蓝、红排序。', '',
    '```sh',
    'node --import tsx games/dragon-claw/balance/bastion/pilot-duels.mjs after',
    'node --import tsx games/dragon-claw/balance/bastion/pilot-duels.mjs report',
    '```', '',
  ]
  writeFileSync(new URL('pilot-report.md', import.meta.url), lines.join('\n'))
  console.log([...totals, ...players].join('\n'))
}

if (mode === 'report') await report()
else await replay()
