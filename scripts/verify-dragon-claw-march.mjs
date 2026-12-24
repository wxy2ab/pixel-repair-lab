// Reproduce a complete recorded march using the same campaign controller as the offline game.
// No benchmark strategy is imported. Play the opening orders through the engine, then let
// the real pilot replace the player. Compare each final state before leaving for the next map.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { Front, camp } from '../games/dragon-claw/ledger.ts'
import { advance, startExpedition } from '../src/web/minigames/dragon-claw/expedition.ts'
import { BURNING, STEP } from '../src/web/minigames/dragon-claw/engine.ts'

const seed = Number(process.argv[2] ?? 2026)
const side = Number(process.argv[3] ?? 1)
assert.ok(side === 0 || side === 1)
const root = new URL('../games/dragon-claw/balance/siege/', import.meta.url)
const source = new URL('march-' + seed + '-' + side + '-column.jsonl', root)
const out = new URL('verified-' + (side ? 'red-' : 'blue-') + seed + '.jsonl', root)
const rounded = n => Math.round(n * 100) / 100
let run = startExpedition({seed, side, band: 'medium', terrain: 'random', lanes: 2})
const records = readFileSync(source, 'utf8').trim().split('\n').map(JSON.parse)
assert.equal(records.length, 100)
const results = []
for (let stage = 1; stage <= 100; stage++) {
  const row = records[stage - 1]
  assert.equal(row.stage, run.round)
  assert.equal(row.runSeed, seed)
  assert.equal(row.side, side)
  assert.equal(row.band, 'medium')
  assert.equal(row.strategy, 'column')
  assert.equal(row.route, 0)
  assert.equal(row.supply, run.supply)
  const front = new Front({run, assisted: false})
  const { battle, mission: {spec, general} } = front
  assert.equal(row.seed, spec.seed)
  assert.equal(row.map, spec.config.map)
  assert.equal(row.twist, spec.config.twist)
  assert.equal(row.commander, general.id)
  assert.deepEqual(row.points, battle.sides.map(s => s.points))
  assert.deepEqual(row.sides.map(s=>s.start), battle.sides.map(s=>s.gold))
  assert.equal(row.wit, rounded(spec.wit))
  assert.deepEqual(row.sides.map(s=>s.eco), battle.sides.map(s=>s.eco))
  const own = battle.sides[side]
  let index = 0, road = 0, peak = 0
  const replay = () => {
    while (index < row.manual && row.orders[index]?.[0] === battle.ticks) {
      const [,action, id, kind] = row.orders[index]
      // The last upgrade and the first pilot orders can share one tick.
      if (action === 'summon') assert.equal(battle.summon(side,id), null)
      else if (action === 'build') {
        assert.equal(battle.build(side,id,kind), null)
        const building = battle.slots[side][id].struct
        if (building.kind === 'camp') {
          const [tick,slot,lane] = row.lanes[road++]
          assert.equal(tick,battle.ticks)
          assert.equal(slot,id)
          assert.ok(battle.field.lanes[lane])
          building.lane = lane
        }
      } else if (action === 'upgrade' && id === -1) assert.equal(battle.upgrade(own.core), null)
      else assert.fail('Unexpected manual action at ' + battle.ticks)
      index++
    }
    if (row.handoff === battle.ticks) {
      assert.ok(own.core.level === 4 || battle.time >= 135)
      front.piloted = true
    }
  }
  battle.drawing = true
  while (battle.winner === null && battle.time < 1000) {
    front.general.update()
    if (!front.piloted) replay()
    if (front.piloted) front.aide.update()
    battle.step()
    front.observe(battle.fx)
    battle.fx.length = 0
    peak = Math.max(peak, battle.sides[1-side].count + own.count)
  }
  assert.equal(index,row.manual)
  assert.equal(road,row.lanes.length)
  assert.equal(front.piloted,row.handoff !== null)
  if (!front.piloted) assert.equal(index,row.orders.length)
  assert.equal(front.assisted,false)
  assert.equal(battle.winner,side)
  assert.equal(row.burning,battle.time > BURNING)
  assert.equal(row.reason,battle.sides[1-side].core.hurtAt === battle.time ? 'assault' : 'burn')
  assert.deepEqual(front.aide.reports.map(r=>[rounded(r.time),r.phase,r.lane]),row.pilotShifts)
  for (const [team,reports] of [[side,row.pilotShifts],[1-side,row.shifts]]) {
    assert.deepEqual(front.offensives.filter(o=>o.side===team).map(o=>rounded(o.time)),
      reports.filter(([,phase])=>phase==='siege').map(([time])=>time))
  }
  assert.equal(battle.ticks,row.endTick)
  assert.equal(rounded(STEP * battle.ticks),row.time)
  assert.equal(peak,row.peak)
  assert.equal(row.won,true)
  assert.deepEqual(front.general.reports.map(r=>[rounded(r.time),r.phase,r.lane]),row.shifts)
  for (const s of battle.sides) {
    const end = row.sides[s.side]
    for (const key of ['made','lost','razed','ruined','aids','skills','spent','earned']) assert.equal(rounded(s.stats[key]),end[key])
    assert.equal(rounded(s.gold),end.gold)
    assert.equal(rounded(Math.max(0,s.core.hp)/s.core.max),end.core)
    assert.equal(s.core.level,end.coreLevel)
    assert.deepEqual([...s.done],end.research)
  }
  const saved = structuredClone(camp(front.order))
  const verified = {stage,seed:spec.seed,endTick:battle.ticks,playerOrders:index,lanes:road,pilot:front.piloted,
    winner:battle.winner,core:battle.sides.map(s=>rounded(Math.max(0,s.core.hp)/s.core.max)),peak}
  results.push(JSON.stringify(verified))
  console.log(stage,spec.seed,battle.ticks,peak)
  run = advance(saved.order.run,row.route)
}
writeFileSync(out, results.join('\n') + '\n')
