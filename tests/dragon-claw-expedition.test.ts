import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { campaignLevel } from '../src/web/minigames/dragon-claw/campaign'
import { Commander, playOut } from '../src/web/minigames/dragon-claw/commander'
import { Battle, STEP } from '../src/web/minigames/dragon-claw/engine'
import { advance, auditField, choices, expeditionLevel, startExpedition } from '../src/web/minigames/dragon-claw/expedition'
import { GENERALS, generalFor } from '../src/web/minigames/dragon-claw/generals'
import { freeBattle, getLevel } from '../src/web/minigames/dragon-claw/levels'
import { buildField, mapById, MAPS } from '../src/web/minigames/dragon-claw/maps'

test('generated roads and sites are reachable and rebuilt by id, without growing the classic map registry', () => {
  const size = mapById.size
  for (const { theme } of MAPS) for (const lanes of [1, 2, 3] as const) for (const seed of [0, 4294967295]) {
    const run = startExpedition({ seed, lanes, terrain: theme, band: 'medium', side: 1 })
    const level = expeditionLevel(run)
    const field = buildField(level.config.map, level.config.mirror)
    assert.deepEqual(field.map, mapById.get(level.config.map))
    assert.equal(field.map.theme, theme)
    assert.equal(auditField(field).length, lanes)
    assert.equal(field.slots[0].length, 10)
    assert.equal(field.slots[1].length, 10)
    assert.deepEqual(level, expeditionLevel(JSON.parse(JSON.stringify(run))))
    field.rock.fill(1)
    assert.throws(() => auditField(field))
  }
  assert.equal(size, mapById.size)
  assert.equal(mapById.get('march-nowhere-3-0'), undefined)
})

test('a march carries a single route benefit while paying normal free-battle rates every time', () => {
  let run = startExpedition({ seed: 2026, side: 0, band: 'medium', terrain: 'random', lanes: 2 })
  const fields = new Set<string>()
  for (let round = 1; round <= 100; round++) {
    const s = expeditionLevel(run)
    assert.equal(s.index, round)
    assert.equal(s.grand, round % 10 === 0 || round % 25 === 0)
    if (round % 25 === 0) {
      assert.match(s.name.en, /Grand/)
      assert.ok(s.config.twist)
    } else if (round % 10 === 0) assert.match(s.name.en, /Marshal/)
    else if (round % 5 === 0) assert.match(s.name.en, /Elite/)
    if (run.supply === 'scout' && round % 25) assert.equal(s.config.twist, undefined)
    const base = freeBattle({ map: 'bridges', side: 0, band: 'medium', mirror: false, twist: 'none' }, 1)
    const [player, foe] = base.config.sides
    assert.deepEqual(s.config.sides[1], foe)
    assert.deepEqual(s.config.sides[0], { ...player, gold: player.gold + (run.supply === 'crystals' ? 60 : 0),
      points: player.points + Number(run.supply === 'orders') })
    assert.ok(s.wit >= base.wit && s.wit <= 1)
    assert.equal(generalFor(s).side, 1)
    fields.add(s.config.map)
    const routes = choices(run)
    assert.equal(routes.length, 3)
    assert.equal(new Set(routes.map(r => r.next.terrain)).size, 3)
    run = advance(run, round % 3)
    assert.deepEqual(run, routes[round % 3].next)
  }
  assert.equal(fields.size, 100)
  assert.throws(() => advance(run, -1), RangeError)
})

test('chapter finales alternate five opposing command styles per faction', () => {
  assert.equal(new Set(GENERALS.map(g => g.id)).size, 10)
  for (const side of [0, 1] as const) {
    const styles = new Set()
    for (let i = 0; i < 5; i++) {
      const g = generalFor(getLevel(10 + 5 * i + 25 * side))
      assert.notEqual(g.side, side)
      styles.add(g.style)
    }
    assert.equal(styles.size, 5)
  }
})

function firstMuster() {
  const spec = getLevel(15)
  const b = new Battle(spec.config, spec.seed)
  const ai = new Commander(b, 1, { general: generalFor(spec).id, seed: spec.seed, grand: true, wit: spec.wit, doctrine: spec.doctrine })
  const player = new Commander(b, 0, { seed: spec.seed + 17, wit: 1, steward: true })
  const armies = [ai, player]
  playOut(b, armies, 120, () => ai.reports.at(-1)?.phase === 'prepare')
  const pending = ai.state().muster
  assert.ok(pending)
  assert.ok(pending.price > 0 && b.structById(pending.key)?.kind === 'camp')
  return { b, ai, pending, armies }
}
test('formation change signals ahead, spends crystals and only reroutes future squads', () => {
  const { b, ai, pending, armies } = firstMuster()
  const before = b.sides[1].stats.spent
  playOut(b, armies, pending.start + 34, () => ai.reports.at(-1)?.phase === 'advance')
  const report = ai.reports.at(-1)!
  assert.equal(report.phase, 'advance')
  assert.ok(report.time - pending.start >= 11)
  assert.ok(b.sides[1].stats.spent >= before + pending.price)
  assert.ok(b.slots[1].some(s => s.struct?.lane === pending.lane))
  const purchase = b.slots[1][pending.site].struct!
  if (pending.order === 'upgrade') assert.ok(purchase.level >= 2)
  else assert.equal(purchase.def?.id, pending.order)
})

test('losing the key camp cancels the committed order even with money in the bank', () => {
  const { b, ai, pending, armies } = firstMuster()
  assert.equal(b.demolish(b.structById(pending.key)!), null)
  playOut(b, armies, pending.start + 10, () => ai.reports.at(-1)?.phase === 'abort')
  assert.equal(ai.reports.at(-1)?.phase, 'abort')
  assert.equal(ai.state().muster, null)
  assert.equal(ai.state().transitions, 0)
})

interface Sample {
  n: number; stage: number; seed: number; map: string; side: number; won: boolean; time: number
  commander?: string; supply?: string; twist?: string; wit: number
  sides?: { start: number; eco: number; core: number }[]
  core?: number[]
}
function samples<T = Sample>(name: string): T[] {
  const file = new URL('../games/dragon-claw/balance/' + name + '.jsonl', import.meta.url)
  return readFileSync(file, 'utf8').trim().split('\n').map(row => JSON.parse(row))
}

for (const version of ['siege', 'muster', 'flank', 'bastion', 'crossing', 'harvest']) test(version + ' reports include a winning original-seed run on all 75 fields', () => {
  const rows = samples(version + '/story-replay')
  for (let n = 1; n <= 75; n++) {
    const spec = campaignLevel(n)
    const winner = rows.find(row => row.n === n && row.seed === spec.seed && row.won && row.side === spec.side && row.map === spec.config.map)
    assert.ok(winner, 'Missing victory on ' + n)
    assert.equal(winner.core?.[1 - spec.side] ?? winner.sides?.[1 - spec.side].core, 0)
    if (n > 5) assert.equal(winner.commander, generalFor(spec).id)
  }
})

interface MarchSample extends Sample {
  runSeed: number; band: string; endTick: number; route: number; points: number[]; peak: number
  reason: string; burning: boolean; orders: [number,string,number|string,string?][]
  lanes: [number,number,number][]; handoff: number | null
  strategy: string; manual: number; pilotShifts: [number, string, number][]
}
test('both armies and archived streaks follow the exact maps, weather, funds and difficulty over 100 consecutive wins', () => {
  for (const [folder, seed, side, strategy, route] of [
    ['harvest/', 2026, 0, 'vanguard', 0], ['harvest/', 2026, 1, 'column', 0],
    ['crossing/', 2026, 0, 'vanguard', 0], ['crossing/', 2026, 1, 'column', 0],
    ['bastion/', 2026, 0, 'adaptive', 0], ['bastion/', 2026, 1, 'column', 0],
    ['flank/', 2026, 0, 'adaptive', 0], ['flank/', 2026, 1, 'column', 0],
    ['muster/', 2026, 0, 'escort', 0], ['muster/', 2026, 1, 'column', 0],
    ['siege/', 8451, 0, 'column', 0], ['siege/', 2026, 1, 'column', 0],
    ['rebalance/', 2026, 1, 'column', 0], ['rebalance/', 8451, 1, 'column', 0],
    ['', 2026, 0, 'scout', 2], ['', 8451, 0, 'raid', 0],
  ] as const) {
    let run = startExpedition({ seed, side, band: 'medium', terrain: 'random', lanes: 2 })
    const rows = samples<MarchSample>(folder + 'march-' + seed + '-' + side + '-' + strategy)
    assert.equal(rows.length, 100)
    for (const row of rows) {
      const spec = expeditionLevel(run)
      assert.equal(row.stage, run.round)
      assert.equal(row.supply, run.supply)
      assert.equal(row.map, spec.config.map)
      assert.equal(row.twist, spec.config.twist)
      assert.equal(row.seed, spec.seed)
      assert.equal(row.commander, spec.general)
      assert.equal(row.wit, Math.round(spec.wit * 100) / 100)
      assert.equal(row.side, run.side)
      for (const team of [0, 1]) {
        assert.equal(row.sides![team].start, spec.config.sides[team].gold)
        assert.equal(row.sides![team].eco, spec.config.sides[team].eco)
      }
      assert.ok(row.won && row.time > 0 && row.sides![1 - side].core === 0)
      if (strategy === 'column' || strategy === 'escort' || strategy === 'adaptive' || strategy === 'vanguard') {
        assert.equal(row.strategy, strategy)
        assert.equal(row.runSeed, seed)
        assert.equal(row.route, route)
        assert.equal(row.band, run.band)
        assert.equal(row.reason, 'assault')
        assert.equal(row.burning, false)
        assert.deepEqual(row.points, spec.config.sides.map(team => team.points))
        assert.equal(row.time, Math.round(row.endTick * STEP * 100) / 100)
        const summons = side ? ['treasury','raid','giants','sabotage'] : ['airdrop','famine','statues','blockade']
        const opening = summons.map(id => [0,'summon',id])
        if (!side) opening.unshift([0,'upgrade',-1])
        assert.deepEqual(row.orders.slice(0,opening.length), opening)
        for (const [i,[tick,action]] of row.orders.entries()) {
          assert.ok(tick >= (row.orders[i-1]?.[0] ?? 0) && tick < row.endTick)
          assert.ok(['summon','build','upgrade','research','cast','resort','study','demolish','besiege'].includes(action))
        }
        if (folder && folder !== 'rebalance/') {
          assert.ok(row.manual >= opening.length && row.manual <= row.orders.length)
          const manual = row.orders.slice(0,row.manual)
          assert.ok(manual.every(([tick]) => tick <= (row.handoff ?? row.endTick)))
          assert.ok(row.orders.slice(row.manual).every(([tick]) => tick >= (row.handoff ?? row.endTick)))
          if (!side) assert.ok(manual.filter(([,action,,id]) => action === 'build' && id === 'wolves').length <= 1)
          if (strategy === 'escort') assert.ok(manual.filter(([,action,,id]) => action === 'build' && id === 'rams').every(([, ,slot]) => slot === 2))
          if (strategy === 'adaptive') {
            const builds = manual.filter(([, action]) => action === 'build').map(([, , , id]) => id)
            assert.ok(!builds.includes('wolves'))
            const siege = spec.general === 'red-fort' || spec.general === 'red-trade'
            assert.equal(builds[0], siege ? 'rams' : 'talons')
            assert.equal(builds.filter(id => id === 'rams').length, Number(siege))
          }
          if (strategy === 'vanguard') {
            const builds = manual.filter(([,action]) => action === 'build').map(([, , , id]) => id)
            assert.deepEqual(builds.slice(0,3), ['talons','galers','talons'])
            assert.ok(!builds.includes('wolves'))
            const yard = spec.general === 'red-fort' ? 3 : spec.general === 'red-trade' ? 4 : -1
            assert.equal(builds.indexOf('rams'), yard)
            assert.equal(builds.lastIndexOf('rams'), yard)
          }
          assert.equal(row.orders.filter(([,a]) => a === 'besiege').length, row.pilotShifts.filter(([,p]) => p === 'siege').length)
        }
        for (const [tick,slot,lane] of row.lanes) {
          assert.ok(row.orders.some(([t,action,index]) => action === 'build' && t === tick && index === slot))
          assert.ok(lane >= 0 && lane < run.lanes)
        }
      }
      run = advance(run, route)
    }
    if (folder && folder !== 'rebalance/') assert.ok(rows.some(r => r.pilotShifts.some(([,phase]) => phase === 'push')))
  }
  for (const side of [0, 1]) assert.equal(samples('march-2026-' + side + '-pilot').at(-1)?.won, false)
})

for (const [version, blue] of [['muster', 'escort'], ['flank', 'adaptive'], ['bastion', 'adaptive'], ['crossing', 'vanguard'], ['harvest', 'vanguard']]) test(version + ' offline controller replays agree with both unassisted marches', () => {
  for (const side of [0, 1] as const) {
    const battles = samples<MarchSample>(version + '/march-2026-' + side + '-' + (side ? 'column' : blue))
    const replays = samples<{
      stage: number; seed: number; endTick: number; winner: number; peak: number; massTicks: number; clashTicks: number
    }>(version + '/verified-' + (side ? 'red' : 'blue') + '-2026')
    assert.equal(replays.length, 100)
    for (const [i, replay] of replays.entries()) {
      const battle = battles[i]
      assert.equal(replay.stage, i + 1)
      assert.equal(replay.seed, battle.seed)
      assert.equal(replay.winner, side)
      assert.equal(replay.endTick, battle.endTick)
      assert.equal(replay.peak, battle.peak)
      assert.equal(replay.massTicks > 0, battle.peak >= 1000)
      assert.ok(replay.clashTicks >= 0 && replay.clashTicks <= replay.massTicks && replay.massTicks <= replay.endTick)
    }
  }
})

for (const opening of ['muster/march-8451-0-column', 'flank/march-2026-0-escort', 'flank/march-8451-0-escort', 'crossing/trial-2026-0-adaptive']) test(opening + ' stops at the first loss and records the interception', () => {
  const rows = samples<MarchSample & {shifts: [number, string, number][]}>(opening)
  assert.ok(rows.length && rows.length < 100)
  assert.ok(rows.slice(0, -1).every(r => r.won))
  const last = rows.at(-1)!
  assert.equal(last.won, false)
  assert.equal(last.stage, rows.length)
  assert.ok(last.shifts.some(([, phase]) => phase === 'counter'))
  assert.equal(last.sides![0].core, 0)
})
