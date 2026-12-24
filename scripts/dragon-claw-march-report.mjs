// node --import tsx scripts/dragon-claw-march-report.mjs
// Run after verify-dragon-claw-march.mjs 8451 0 and verify-dragon-claw-march.mjs 2026 1.
// Check both complete runs before writing either export. Each run starts at round one.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { advance, expeditionLevel, startExpedition } from '../src/web/minigames/dragon-claw/expedition.ts'
import { BURNING, DECISIVE, STEP } from '../src/web/minigames/dragon-claw/engine.ts'
import { GENERALS } from '../src/web/minigames/dragon-claw/generals.ts'
import { TWISTS } from '../src/web/minigames/dragon-claw/levels.ts'
import { buildField } from '../src/web/minigames/dragon-claw/maps.ts'

const harvest = process.argv.includes('--harvest')
const crossing = harvest || process.argv.includes('--crossing')
const bastion = crossing || process.argv.includes('--bastion')
const flank = bastion || process.argv.includes('--flank')
const muster = flank || process.argv.includes('--muster')
const dir = new URL('../games/dragon-claw/balance/' + (harvest ? 'harvest/' : crossing ? 'crossing/' : bastion ? 'bastion/' : flank ? 'flank/' : muster ? 'muster/' : 'siege/'), import.meta.url)
const rounded = n => Math.round(n * 100) / 100
const seconds = ticks => rounded(ticks * STEP)
const yes = value => value ? '是' : '否'
function load(file) {
  const rows = readFileSync(new URL(file + '.jsonl', dir), 'utf8').trim().split('\n').map(JSON.parse)
  assert.equal(rows.length, 100, file)
  return rows
}

const table = [[
  '阵营','远征种子','场次','战斗种子','难度','战役类型','地形','天气','本场补给','敌方指挥官','结果','决胜方式',
  '用时秒','交托管秒','交接前指令数','布兵次数','双方在场峰值','进入决战','进入核心燃烧',
  '己方攻坚令','己方攻坚推进','己方改建','敌方攻坚令','敌方攻坚推进','敌方改建',
  '己方开局龙晶','己方战略点','出兵','阵亡','摧毁敌方建筑及城防','损失建筑','收入','支出','维修费','研究数',
  '己方核心等级','己方终局耐久','敌方终局耐久','独立回放结束拍','地图编号',
]]
const count = (events, phase) => events.filter(([, action]) => action === phase).length
function actions(events) {
  return { orders: count(events, 'siege'), pushes: count(events, 'push'), refits: count(events, 'refit') }
}
function totals(records) {
  const sum = key => records.reduce((n, r) => n + r[key], 0)
  const battles = key => records.filter(r => r[key]).length
  return {
    orderBattles: battles('orders'), orders: sum('orders'), pushBattles: battles('pushes'), pushes: sum('pushes'),
    refitBattles: battles('refits'), refits: sum('refits'),
  }
}

function verify(seed, side) {
  const faction = side ? 'red' : 'blue'
  const strategy = side === 0 && muster ? (crossing ? 'vanguard' : flank ? 'adaptive' : 'escort') : 'column'
  const battles = load('march-' + seed + '-' + side + '-' + strategy)
  const replays = load('verified-' + faction + '-' + seed)
  let run = startExpedition({ seed, side, band: 'medium', terrain: 'random', lanes: 2 })
  const pilot = [], enemy = []
  for (const [i, b] of battles.entries()) {
    const replay = replays[i], spec = expeditionLevel(run), { config } = spec
    assert.equal(b.stage, run.round)
    assert.equal(b.runSeed, run.seed)
    assert.equal(b.side, side)
    assert.equal(b.band, run.band)
    assert.equal(b.supply, run.supply)
    assert.equal(b.route, 0)
    assert.equal(b.strategy, strategy)
    assert.equal(b.seed, spec.seed)
    assert.equal(b.map, config.map)
    assert.equal(b.twist, config.twist)
    assert.equal(b.commander, spec.general)
    assert.equal(b.wit, rounded(spec.wit))
    assert.deepEqual(b.points, config.sides.map(s => s.points))
    assert.deepEqual(b.sides.map(s => s.start), config.sides.map(s => s.gold))
    assert.deepEqual(b.sides.map(s => s.eco), config.sides.map(s => s.eco))
    assert.equal(b.won, true)
    assert.equal(replay.winner, side)
    for (const key of ['stage', 'seed', 'endTick', 'peak']) assert.equal(b[key], replay[key])
    assert.equal(replay.playerOrders, b.manual)
    assert.equal(replay.lanes, b.lanes.length)
    assert.equal(replay.pilot, b.handoff !== null)
    assert.deepEqual(replay.core, b.sides.map(s => s.core))
    assert.equal(replay.core[1 - side], 0)
    assert.equal(b.time, seconds(replay.endTick))
    assert.equal(b.burning, replay.endTick * STEP > BURNING)
    assert.equal(b.decisive, replay.endTick * STEP > DECISIVE)
    assert.ok(b.reason === 'assault' || (b.reason === 'burn' && b.burning))

    // Only successful actions are in the ledger. A siege can end before the push starts.
    const orders = b.orders.filter(([, a]) => a === 'besiege').map(([t, , , lane]) => [seconds(t), 'siege', lane])
    assert.deepEqual(orders, b.pilotShifts.filter(([, phase]) => phase === 'siege'))
    const own = b.sides[side], a = actions(b.pilotShifts), e = actions(b.shifts)
    pilot.push(a)
    enemy.push(e)
    const terrain = buildField(config.map, config.mirror).map.name.zh
    const officer = GENERALS.find(g => g.id === spec.general).name.zh
    table.push([
      side ? '红方' : '蓝方', seed, run.round, spec.seed, '普通', spec.name.zh.split(' · ').at(-1), terrain,
      config.twist ? TWISTS[config.twist].name.zh : '晴', run.supply === 'none' ? '无' : '驿道运晶', officer,
      side ? '红胜' : '蓝胜', b.reason === 'assault' ? '攻破核心' : '核心燃烧', b.time,
      replay.pilot ? seconds(b.handoff) : '交接前取胜', b.manual, replay.lanes, b.peak, yes(b.decisive), yes(b.burning),
      a.orders, a.pushes, a.refits, e.orders, e.pushes, e.refits, own.start, b.points[side], own.made, own.lost,
      own.razed, own.ruined, own.earned, own.spent, own.repairs, own.research.length, own.coreLevel,
      Math.round(own.core * 100) + '%', Math.round(replay.core[1 - side] * 100) + '%', replay.endTick, b.map,
      ...(muster ? [yes(b.mobilizedUntil > 0), seconds(replay.massTicks), seconds(replay.clashTicks)] : []),
    ])
    run = advance(run, b.route)
  }
  // Use full tick precision until after aggregation.
  const time = [...battles].sort((a, b) => a.endTick - b.endTick)
  const ticks = battles.reduce((n, b) => n + b.endTick, 0)
  const peak = battles.reduce((a, b) => a.peak >= b.peak ? a : b)
  const games = predicate => battles.filter(predicate).length
  return {
    seed, side, wins: battles.length, verifiedWins: replays.length,
    ...(muster && { strategy, mobilized: games(b => b.mobilizedUntil > 0), thousand: games(b => b.peak >= 1000),
      contested: games((_, i) => replays[i].clashTicks > 0) }),
    totalSeconds: seconds(ticks), meanSeconds: seconds(ticks / battles.length),
    medianSeconds: seconds((time[49].endTick + time[50].endTick) / 2),
    fastest: { stage: time[0].stage, seconds: time[0].time },
    slowest: { stage: time.at(-1).stage, seconds: time.at(-1).time },
    peak: peak.peak, peakStage: peak.stage,
    winsBeforeHandoff: games(b => b.handoff === null), pilotBattles: games(b => b.handoff !== null),
    over120Seconds: games(b => b.time > 120), decisiveBattles: games(b => b.decisive),
    burningBattles: games(b => b.burning), burnWins: games(b => b.reason === 'burn'),
    assaultWins: games(b => b.reason === 'assault'),
    siege: {
      orderBattles: games((_, i) => pilot[i].orders || enemy[i].orders),
      pushBattles: games((_, i) => pilot[i].pushes || enemy[i].pushes),
      pilot: totals(pilot), enemy: totals(enemy),
    },
  }
}

if (muster) table[0].push('会战动员','千人秒数','千人且双方各至少300人秒数')
const blue = verify(muster ? 2026 : 8451, 0), red = verify(2026, 1)
const summary = {
  band: 'medium', ...(!muster && { strategy: 'column' }), terrain: 'random', lanes: 2, route: 0,
  verifiedWins: blue.verifiedWins + red.verifiedWins, blue, red,
}
assert.equal(table.length, 201)
for (const row of table) assert.equal(row.length, table[0].length)
const quote = field => '"' + String(field).replaceAll('"', '""') + '"'
writeFileSync(new URL('march-results.csv', dir), '\uFEFF' + table.map(row => row.map(quote).join(',')).join('\r\n') + '\r\n')
writeFileSync(new URL('march-summary.json', dir), JSON.stringify(summary, null, 2) + '\n')
console.log(summary)
