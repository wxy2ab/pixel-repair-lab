// Reproduce a complete recorded march using the same campaign controller as the offline game.
// No benchmark strategy is imported. Play the opening orders through the engine, then let
// the real pilot replace the player. Compare each final state before leaving for the next map.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { setTimeout as wait } from 'node:timers/promises'
import { Front, camp } from '../games/dragon-claw/ledger.ts'
import { advance, startExpedition } from '../src/web/minigames/dragon-claw/expedition.ts'
import { BURNING, STEP } from '../src/web/minigames/dragon-claw/engine.ts'

const seed = Number(process.argv[2] ?? 2026)
const side = Number(process.argv[3] ?? 1)
assert.ok(side === 0 || side === 1)
const harvest = process.argv.includes('--harvest')
const crossing = harvest || process.argv.includes('--crossing')
const bastion = crossing || process.argv.includes('--bastion')
const flank = bastion || process.argv.includes('--flank')
const muster = flank || process.argv.includes('--muster')
const strategy = side === 0 && muster ? (crossing ? 'vanguard' : flank ? 'adaptive' : 'escort') : 'column'
const root = new URL('../games/dragon-claw/balance/' + (harvest ? 'harvest/' : crossing ? 'crossing/' : bastion ? 'bastion/' : flank ? 'flank/' : muster ? 'muster/' : 'siege/'), import.meta.url)
const source = new URL('march-' + seed + '-' + side + '-' + strategy + '.jsonl', root)
const out = new URL('verified-' + (side ? 'red-' : 'blue-') + seed + '.jsonl', root)
const rounded = n => Math.round(n * 100) / 100
let run = startExpedition({seed, side, band: 'medium', terrain: 'random', lanes: 2})
// With --follow, verify each completed battle as the benchmark appends it.
// Publish only after re-reading the complete source and checking every row.
const follow = process.argv.includes('--follow')
const records = []
function readOrders() {
  const text = readFileSync(source, 'utf8')
  const complete = follow ? text.slice(0, text.lastIndexOf('\n') + 1) : text
  return complete.trim().split('\n').filter(Boolean).map(JSON.parse)
}
if (!follow) {
  records.push(...readOrders())
  assert.equal(records.length, 100)
}
const results = []
for (let stage = 1; stage <= 100; stage++) {
  if (follow) {
    const started = Date.now()
    while (records.length < stage) {
      const orders = readOrders()
      assert.deepEqual(orders.slice(0, records.length), records, 'Orders changed during verification')
      records.push(...orders.slice(records.length))
      if (records.length >= stage) break
      assert.ok(Date.now() - started < 300000, 'No orders received for battle ' + stage)
      await wait(1000)
    }
  }
  const row = records[stage - 1]
  assert.equal(row.stage, run.round)
  assert.equal(row.runSeed, seed)
  assert.equal(row.side, side)
  assert.equal(row.band, 'medium')
  assert.equal(row.strategy, strategy)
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
  let index = 0, road = 0, peak = 0, massTicks = 0, clashTicks = 0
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
    const foe = battle.sides[1-side].count
    peak = Math.max(peak, foe + own.count)
    if (foe + own.count >= 1000) {
      massTicks++
      if (Math.min(foe, own.count) >= 300) clashTicks++
    }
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
  assert.equal(front.peakHost,peak)
  if (muster) assert.equal(row.mobilizedUntil,battle.mobilizedUntil)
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
    winner:battle.winner,core:battle.sides.map(s=>rounded(Math.max(0,s.core.hp)/s.core.max)),peak,
    ...(muster && {massTicks,clashTicks})}
  results.push(JSON.stringify(verified))
  console.log(stage,spec.seed,battle.ticks,peak)
  run = advance(saved.order.run,row.route)
}
assert.equal(records.length, 100)
assert.deepEqual(readFileSync(source,'utf8').trim().split('\n').map(JSON.parse), records)
writeFileSync(out, results.join('\n') + '\n')
