// Cross-check the two complete expedition records before exporting a compact table.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { advance, expeditionLevel, startExpedition } from '../src/web/minigames/dragon-claw/expedition.ts'
import { GENERALS } from '../src/web/minigames/dragon-claw/generals.ts'
import { TWISTS } from '../src/web/minigames/dragon-claw/levels.ts'
import { buildField } from '../src/web/minigames/dragon-claw/maps.ts'
import { STEP } from '../src/web/minigames/dragon-claw/engine.ts'

const folder = new URL('../games/dragon-claw/balance/rebalance/', import.meta.url)
function load(file) {
  const rows = readFileSync(new URL(file + '.jsonl', folder), 'utf8').trim().split('\n').map(JSON.parse)
  assert.equal(rows.length, 100)
  return rows
}
const table = [['远征种子','场次','战斗种子','难度','战役类型','地形','天气','蓝军指挥官','结果','决胜方式','用时秒','交托管秒','在场峰值',
  '红方开局龙晶','红方战略点','出兵','阵亡','摧毁敌方建筑','损失建筑','收入','支出','维修费','研究数','红方核心等级','红方终局耐久','蓝方终局耐久','独立回放结束拍']]
for (const seed of [2026,8451]) {
  const battles = load('march-' + seed + '-1-column')
  const replays = load('verified-red-' + seed)
  let run = startExpedition({ seed, side:1, band:'medium', terrain:'random', lanes:2 })
  for (const [i,battle] of battles.entries()) {
    const replay = replays[i], spec = expeditionLevel(run)
    const { config } = spec
    assert.equal(battle.runSeed, seed)
    assert.equal(battle.band, run.band)
    assert.equal(battle.side, run.side)
    assert.equal(battle.supply, run.supply)
    assert.equal(battle.route, 0)
    assert.equal(battle.stage, i + 1)
    assert.equal(battle.seed, spec.seed)
    assert.equal(battle.map, config.map)
    assert.equal(battle.twist, config.twist)
    assert.equal(battle.commander, spec.general)
    assert.equal(battle.won, true)
    assert.equal(replay.winner, run.side)
    for (const key of ['stage','seed','endTick','peak']) assert.equal(battle[key], replay[key])
    assert.equal(battle.time, +(STEP * replay.endTick).toFixed(2))
    assert.equal(replay.pilot, battle.handoff !== null)
    assert.deepEqual(replay.core, battle.sides.map(s => s.core))
    assert.deepEqual(battle.points, config.sides.map(s => s.points))
    assert.deepEqual(battle.sides.map(s => s.start), config.sides.map(s => s.gold))
    assert.equal(replay.core[0], 0)
    const red = battle.sides[1]
    const terrain = buildField(config.map, config.mirror).map.name.zh
    const weather = config.twist ? TWISTS[config.twist].name.zh : '晴'
    const officer = GENERALS.find(g => g.id === spec.general).name.zh
    const handoff = replay.pilot ? (battle.handoff * STEP).toFixed(2) : '交接前取胜'
    table.push([seed,run.round,spec.seed,'普通',spec.name.zh.split(' · ').at(-1),terrain,weather,officer,'红胜',
      battle.reason === 'assault' ? '攻破核心' : '核心燃烧',battle.time,handoff,replay.peak,
      red.start,battle.points[1],red.made,red.lost,red.razed,red.ruined,red.earned,red.spent,red.repairs,red.research.length,
      red.coreLevel,Math.round(red.core*100)+'%',Math.round(replay.core[0]*100)+'%',replay.endTick])
    run = advance(run, battle.route)
  }
  console.log(seed, battles.length, 'verified red wins,', battles.filter(b => b.burning).length, 'in burning phase')
}
const quote = field => '"' + String(field).replaceAll('"','""') + '"'
writeFileSync(new URL('red-results.csv',folder), '\uFEFF' + table.map(row => row.map(quote).join(',')).join('\r\n') + '\r\n')
