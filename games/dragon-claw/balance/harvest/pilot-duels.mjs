// node --import tsx games/dragon-claw/balance/harvest/pilot-duels.mjs before .local-data/dc-harvest-base
// node --import tsx games/dragon-claw/balance/harvest/pilot-duels.mjs after
// After a change to late grassland disruption alone, add --late-meadow to after.
// node --import tsx games/dragon-claw/balance/harvest/pilot-duels.mjs report
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const lateMeadow = process.argv.includes('--late-meadow')
const [mode, source = '.'] = process.argv.slice(2).filter(arg => arg !== '--late-meadow')
if (lateMeadow) assert.equal(mode, 'after')
const read = path => readFileSync(new URL(path, import.meta.url), 'utf8').trim().split('\n').map(JSON.parse)
const round = n => Math.round(100 * n) / 100
const routes = read('../crossing/pilot-after.jsonl').filter(r => !r.side)
const plains = read('../bastion/pilot-after.jsonl').filter(r => !r.side)
// Use the old trade duels as controls. Include seeds where the blue pilot
// previously drew a response, this time facing the same defending general.
const jobs = [
  ...[8549, 8275, 8316].map(seed => ['bridges', seed, 'red-trade']),
  ...[8453, 8179, 8316].map(seed => ['fork', seed, 'red-trade']),
  ...plains.filter(r => r.map === 'meadow' && [8165, 8302, 8439, 8576].includes(r.seed))
    .map(r => [r.map, r.seed, r.commander]),
]
assert.equal(jobs.length, 10)

async function replay() {
  assert.ok(['before', 'after'].includes(mode))
  if (mode === 'before') assert.notEqual(source, '.', 'Supply a copy of the pre-change engine')
  const load = file => import(pathToFileURL(resolve(source, file)))
  const { simulate } = await load('scripts/bench-dragon-claw.mjs')
  const { freeBattle } = await load('src/web/minigames/dragon-claw/levels.ts')
  const { STEP, OVERRUN } = await load('src/web/minigames/dragon-claw/engine.ts')
  const saved = lateMeadow ? read('pilot-after.jsonl') : []
  const rows = []
  for (const [map, seed, general] of jobs) {
    if (lateMeadow) {
      const r = saved[rows.length]
      assert.deepEqual([r.map, r.seed, r.commander], [map, seed, general])
      if (map !== 'meadow' || r.endTick * STEP < OVERRUN.after) {
        rows.push(r)
        continue
      }
    }
    const spec = freeBattle({ map, side: 0, band: 'medium', mirror: false, twist: 'none' }, seed)
    const stats = { aids: [], coreHit: [null, null], level2: [null, null], thousandTicks: 0, contestedTicks: 0, snapshots: {} }
    const pilot = (_, battle, spec, aide) => {
      const summon = battle.summon.bind(battle)
      battle.summon = (side, id) => {
        const result = summon(side, id)
        if (side && result === null) stats.aids.push([round(battle.time), id])
        return result
      }
      return aide
    }
    const sample = (_, battle) => {
      const now = round(battle.time), [blue, red] = battle.sides
      if (battle.time >= OVERRUN.after - 1 && battle.openApproach) {
        battle.drawing = true
        for (const e of battle.fx) if (e.k === 'raze' && e.b > 0) {
          (stats.disruptions ??= []).push([now, e.side, e.id, e.b])
        }
        battle.fx.length = 0
      }
      if (blue.count + red.count >= 1000) {
        stats.thousandTicks++
        if (Math.min(blue.count, red.count) >= 300) stats.contestedTicks++
      }
      for (const s of battle.sides) {
        if (s.core.hurtAt >= 0) stats.coreHit[s.side] ??= now
        if (s.core.level >= 2) stats.level2[s.side] ??= now
      }
      if (battle.ticks % Math.round(30 / STEP) === 0 || battle.ticks === Math.round(45 / STEP)) {
        stats.snapshots[now] = { front: round(battle.front), sides: battle.sides.map(s => ({
          core: round(s.core.hp / s.core.max), count: s.count, lost: s.stats.lost, razed: s.stats.razed,
          gold: round(s.gold), points: s.points, earned: round(s.stats.earned), spent: round(s.stats.spent),
          sites: battle.structs.filter(p => p.def && p.side === s.side && p.alive).map(p => [p.def.id, p.lane]),
        })) }
      }
      return { failed: false }
    }
    const row = simulate({ ...spec, general }, 'pilot', sample, pilot, true)
    assert.equal(row.commander, general)
    assert.equal(row.manual, 0)
    assert.equal(row.sides[row.won ? 1 : 0].core, 0)
    assert.equal(stats.aids.length, row.sides[1].aids)
    rows.push({ ...row, ...stats })
    console.log(map, seed, general, row.won ? 'win' : 'loss', row.time, row.peak, row.shifts.filter(([, k]) => k === 'counter'))
  }
  writeFileSync(new URL('pilot-' + mode + '.jsonl', import.meta.url), rows.map(r => JSON.stringify(r)).join('\n') + '\n')
}

async function report() {
  const { STEP, DISRUPTION } = await import('../../../../src/web/minigames/dragon-claw/engine.ts')
  const { GENERALS } = await import('../../../../src/web/minigames/dragon-claw/generals.ts')
  const { mapById } = await import('../../../../src/web/minigames/dragon-claw/maps.ts')
  const { aidById, buildById } = await import('../../../../src/web/minigames/dragon-claw/content.ts')
  const jin = GENERALS.find(g => g.id === 'red-trade')
  const old = read('pilot-before.jsonl'), fresh = read('pilot-after.jsonl')
  for (const sample of [old, fresh]) {
    assert.equal(sample.length, jobs.length)
    for (const [i, [map, seed, general]] of jobs.entries()) {
      const r = sample[i]
      assert.deepEqual([r.map, r.seed, r.commander, r.side, r.band, r.wit], [map, seed, general, 0, 'medium', .6])
      assert.deepEqual([r.strategy, r.manual, r.points], ['pilot', 0, [10, 10]])
      assert.deepEqual(r.sides.map(s => [s.start, s.eco]), [[360, 1], [300, .9]])
      assert.equal(r.time, round(r.endTick * STEP))
      assert.equal(r.sides[r.won ? 1 : 0].core, 0)
      assert.equal(r.aids.length, r.sides[1].aids)
      assert.equal(r.thousandTicks > 0, r.peak >= 1000)
      assert.ok(r.contestedTicks <= r.thousandTicks && r.thousandTicks <= r.endTick)
      if (r.time >= 390) assert.ok(r.snapshots[390])
    }
  }
  const previous = routes.filter(r => r.commander === 'red-trade')
  assert.equal(previous.length, 2)
  for (const control of previous) {
    const r = old.find(t => t.map === control.map && t.seed === control.seed)
    for (const key of ['orders', 'shifts', 'sides', 'endTick', 'peak', 'won']) assert.deepEqual(r[key], control[key])
  }
  const table = rows => rows.map(cells => '|' + cells.join('|') + '|').join('\n')
  const totals = [], details = [], trade = [], finance = [], late = [], disruptions = []
  for (const map of ['bridges', 'fork', 'meadow']) {
    const group = [old, fresh].map(set => set.filter(r => r.map === map))
    const compare = fn => group.map(fn).join(' → ')
    const count = fn => compare(g => g.filter(fn).length)
    const title = mapById.get(map).name.zh
    totals.push([title, group[0].length, count(r => r.won), count(r => r.peak >= 1000),
      count(r => r.contestedTicks > 0), count(r => r.time > 420), count(r => r.burning)])
    for (const [i, r] of group[1].entries()) {
      const pair = fn => {
        const [before, after] = [group[0][i], r].map(t => fn(t) ?? '—')
        return before === after ? before : before + ' → ' + after
      }
      const opponent = GENERALS.find(g => g.id === r.commander).name.zh
      const event = phase => pair(t => t.shifts.find(([, k]) => k === phase)?.[0])
      const both = (at, fn) => pair(t => t.snapshots[at]?.sides.map(fn).join(' / '))
      details.push([title, r.seed, opponent, pair(t => t.won ? '胜' : '负'), pair(t => t.time), pair(t => t.peak),
        pair(t => round(t.thousandTicks * STEP)), pair(t => t.coreHit[0]), pair(t => t.coreHit[1])])
      if (r.commander === 'red-trade') {
        const yard = pair(t => {
          const first = t.orders.find(([, action, , id]) => action === 'build' && id === 'rams')
          return first && round(first[0] * STEP)
        })
        const aid = pair(t => t.aids.filter(([time]) => time < 90)
          .map(([time, id]) => time + ' ' + aidById.get(id).name.zh).join('、') || '—')
        trade.push([title, r.seed, yard, event('watch'), event('counter'), event('release'), aid, both(120, s => s.count)])
        const seen = id => pair(t => Object.keys(t.snapshots).find(at => t.snapshots[at].sides[1].sites.some(site => site[0] === id)))
        finance.push([title, r.seed, pair(t => t.level2[1]), pair(t => t.sides[1].coreLevel),
          seen('bureau'), seen('magmas'), pair(t => t.sides[1].army.magma ?? 0), event('siege')])
      }
      if (map === 'meadow') {
        for (const [time, side, building, count] of r.disruptions ?? []) {
          assert.ok(time >= 390 && count > 0)
          disruptions.push([r.seed, time, side ? '红' : '蓝', buildById.get(building)?.name.zh ?? building, count])
        }
        late.push([r.seed, opponent, pair(t => t.snapshots[390]?.front), both(390, s => s.count),
          both(390, s => Math.round(s.core * 100) + '%'), both(420, s => s.razed),
          pair(t => t.time >= 390 ? round(t.time - 390) : null)])
      }
    }
  }
  const changed = fresh.filter((r, i) => r.won !== old[i].won).length
  const compare = fn => [old, fresh].map(fn).join(' → ')
  const mean = compare(set => round(set.reduce((total, r) => total + r.endTick, 0) * STEP / set.length))
  const crowded = compare(set => round(set.reduce((total, r) => total + r.thousandTicks, 0) * STEP))
  const furnace = compare(set => set.filter(r => r.map !== 'meadow' &&
    Object.values(r.snapshots).some(s => s.sides[1].sites.some(([id]) => id === 'magmas'))).length)
  const lines = [
    '# 金穗防守和晨露草原长局的全托管对照', '',
    '两版都用蓝方玩家，普通自由对战，无镜像和天气。全程由游戏内置托管下令。蓝方初始龙晶 360、收入倍率 1、智略 1，红方初始龙晶 300、收入倍率 0.9、智略 0.6，双方各 10 战略点。', '',
    '双桥和三岔各取三场，让金穗担任红方指挥官。保留了[上版对照](../crossing/pilot-after.jsonl)中对金穗的两场，另取此前蓝方曾建攻城坊的种子，8316 在两图各跑一次。晨露草原沿用[早期托管记录](../bastion/pilot-after.jsonl)中的四场，含两场曾超过 390 秒的长局。样本按场景挑选，无法推算全图胜率。', '',
    '各组均在[上版](pilot-before.jsonl)和[新版](pilot-after.jsonl)实跑，箭头指向新版。双桥 8549、三岔 8453 的上版重跑与原记录在操作顺序、军报、战绩、结束帧和峰值上完全一致。千人会战指同一模拟步双方合计至少 1,000 人，下一列再要求双方各至少 300 人。', '',
    '|地图|各版场数|蓝方胜场|千人会战|千人且双方各 ≥300|超过 420 秒|进入核心燃烧|',
    '|---|---|---|---|---|---|---|', table(totals), '',
    `十场平均耗时为 ${mean} 秒，千人会战累计时长为 ${crowded} 秒。两项时长均由实际模拟步数换算。`, '',
    '## 每局结果', '',
    `胜负变化共 ${changed} 场。两版相同的值只列一次。受击记录首次发生的秒数，横线表示未发生或未到采样时刻。`, '',
    '|地图|种子|敌将|蓝方结果|耗时秒数|峰值|千人累计秒数|蓝核心受击|红核心受击|',
    '|---|---|---|---|---|---|---|---|---|', table(details), '',
    '## 金穗的预警与援助', '',
    '建坊记录蓝方第一次购买攻城坊的秒数。军报时间取红方首次可见记录，可能针对不同兵种。援助按金穗实际购买的时间排序。双方数据均为蓝军在前、红军在后。', '',
    '|地图|种子|建坊秒数|预警秒数|调兵秒数|撤防秒数|90 秒前红方援助|120 秒兵力|',
    '|---|---|---|---|---|---|---|---|', table(trade), '',
    '## 金穗的核心与兵营投资', '',
    '游戏内的战术提示为「' + jin.signal.zh + '」应对建议为「' + jin.counter.zh + '」下表记录实际发展情况。', '',
    `核心升级和攻坚发令记录首次发生的秒数。城防司与熔岩炉记录首次在快照中出现的秒数，实际建造可能更早。熔岩巨人统计整局出场数，含援助。双桥和三岔六场中，快照记录到熔岩炉的场数为 ${furnace}。单凭巨人出场不能断定金穗已建炉。`, '',
    '|地图|种子|核心升二级|最终核心等级|城防司|熔岩炉|熔岩巨人|攻坚发令|',
    '|---|---|---|---|---|---|---|---|', table(finance), '',
    '## 晨露草原的后期对照', '',
    '战线横坐标以 42 为中线，大于 42 表示蓝方推进。摧毁数为截至该时点累计拆除的建筑和城防。剩余秒数只统计打到 390 秒的对局。', '',
    '|种子|敌将|390 秒战线|390 秒兵力|390 秒核心耐久|420 秒摧毁数|390 秒以后剩余秒数|',
    '|---|---|---|---|---|---|---|', table(late), '',
    ...(disruptions.length ? [
      `新版中，符合攻坚条件的摧毁可以让同阵营 ${DISRUPTION.radius} 格内的兵营或炮台停运 ${DISRUPTION.duration} 秒。每行记录一次摧毁导致的新增或延长停工，同一建筑可能被多次影响。`, '',
      '|种子|秒数|受损阵营|被摧毁建筑|受影响的其他建筑数|',
      '|---|---|---|---|---|', table(disruptions), '',
    ] : []),
    '## 复测', '',
    '在仓库根目录运行。重跑上版时把第一条命令的 `after` 换成 `before 上版源码路径`。战报中 `orders` 保存托管下令的模拟步数，`aids` 保存红方成功召唤的秒数及名称编号，`snapshots` 每 30 秒记录一次双方状态，另存第 45 秒开局。', '',
    '```sh',
    'node --import tsx games/dragon-claw/balance/harvest/pilot-duels.mjs after',
    'node --import tsx games/dragon-claw/balance/harvest/pilot-duels.mjs report',
    '```', '',
  ]
  writeFileSync(new URL('pilot-report.md', import.meta.url), lines.join('\n'))
  console.log(table(totals))
}

if (mode === 'report') await report()
else await replay()
