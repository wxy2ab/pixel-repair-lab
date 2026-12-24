// Run with node --import tsx tests/dragon-claw-rebalance-story.mjs.
// Recheck the previous winning openings and the fixed rush on every main mission.
// Add --siege to replay just the 75 rebalance victories and find alternatives for any losses.
// Add --muster instead to start with the 75 siege victories and record army sizes every step.
// Add --flank instead to start with the 75 muster victories and report against that baseline.
// Add --bastion instead to compare against the 75 flank victories.
// Add --crossing instead to compare against the 75 bastion victories.
// Add --harvest instead to compare against the 75 crossing victories.
// After a full --harvest run, --harvest --recheck repeats only Jin Sui
// and all fights reaching 390 s if further changes are limited to these.
// For changes after 230 s limited to single-road fields or to the double map,
// --muster --single-road-after=230 or --muster --double-after=230 repeats all
// attempts on affected maps and keeps the unaffected runs.
// For an adjustment restricted to the open straight road from 60 s onward,
// --flank --open-approach-after=60 selects by the engine's actual map rule.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import { simulate } from '../scripts/bench-dragon-claw.mjs'
import { RedColumn } from '../scripts/dragon-claw-red.mjs'
import { campaignInfo, campaignLevel, objectiveState } from '../src/web/minigames/dragon-claw/campaign.ts'
import { generalFor } from '../src/web/minigames/dragon-claw/generals.ts'
import { Battle, OVERRUN, STEP } from '../src/web/minigames/dragon-claw/engine.ts'
import { opening, openings } from './dragon-claw-dispatches.mjs'

const folder = new URL('../games/dragon-claw/balance/', import.meta.url)
const baselines = { '--harvest': 'crossing', '--crossing': 'bastion', '--bastion': 'flank', '--flank': 'muster', '--muster': 'siege', '--siege': 'rebalance' }
const modes = [...Object.keys(baselines), '--explore'].filter(flag => process.argv.includes(flag))
assert.ok(modes.length <= 1, 'Use one replay mode at a time')
const mode = isMainThread ? modes[0] : workerData.mode
const baseline = baselines[mode]
const muster = Boolean(baseline) && mode !== '--siege'
const out = new URL((baseline ? mode.slice(2) : 'rebalance') + '/story-replay.jsonl', folder)
const thresholds = process.argv.filter(arg => /^--(single-road|double|open-approach)-after=/.test(arg))
assert.ok(thresholds.length <= 1, 'Only one incremental replay filter is allowed')
const [threshold] = thresholds
const after = threshold && Number(threshold.split('=')[1])
if (threshold) assert.ok(muster && Number.isFinite(after) && after > 0, 'Expected a mode starting with --muster or later and a positive replay threshold')
const recheck = process.argv.includes('--recheck')
if (recheck) assert.ok(mode === '--harvest' && !threshold, 'Use --recheck with --harvest alone')

function fight(spec, strategy, plan) {
  const orders = []
  const checkpoints = []
  const population = {
    peakTick: 0, peakBySide: [0, 0], thousandTicks: 0, longestThousandTicks: 0,
    mobilizedTick: null, mobilizedPeak: 0, mobilizedThousandTicks: 0,
  }
  let consecutive = 0
  let progress
  function goal(level, battle) {
    if (mode === '--harvest' && battle.time >= OVERRUN.after - 1 && battle.openApproach) {
      // Capture the events that drive notices on screen, starting just before the threshold.
      battle.drawing = true
      for (const e of battle.fx) if (e.k === 'raze' && e.b > 0) {
        (population.disruptions ??= []).push([battle.ticks, e.side, e.id, e.b])
      }
      battle.fx.length = 0
    }
    if (muster) {
      const blue = battle.sides[0].count, red = battle.sides[1].count
      if (blue + red > population.peakBySide[0] + population.peakBySide[1]) {
        population.peakTick = battle.ticks
        population.peakBySide = [blue, red]
      }
      if (blue + red >= 1000) {
        population.thousandTicks++
        population.longestThousandTicks = Math.max(population.longestThousandTicks, ++consecutive)
      } else consecutive = 0
      if (battle.mobilizing) {
        population.mobilizedTick ??= battle.ticks
        population.mobilizedPeak = Math.max(population.mobilizedPeak, blue + red)
        if (blue + red >= 1000) population.mobilizedThousandTicks++
      }
    }
    if (baseline && battle.ticks >= Math.round(120 / STEP) && battle.ticks % Math.round(60 / STEP) === 0) {
      checkpoints.push({
        time: Math.round(battle.time), front: +battle.front.toFixed(2),
        sides: battle.sides.map(s => ({
          count: s.count, razed: s.stats.razed, lost: s.stats.lost, core: +(s.core.hp / s.core.max).toFixed(3),
        })),
      })
    }
    if (level.n < 56) return { failed: false }
    const state = objectiveState(level, battle)
    progress = state.progress
    return state
  }
  const player = plan ? opening(plan, orders) : undefined
  const row = simulate(spec, strategy, baseline || spec.n >= 56 ? goal : undefined, player, muster)
  // Keep the same opening-order format as the baseline. The pilot's reports are separate.
  if (muster) {
    delete row.manual
    assert.equal(population.peakBySide[0] + population.peakBySide[1], row.peak)
  }
  return { ...row, band: spec.band, orders: orders.length ? orders : undefined, objective: progress,
    ...(baseline && { checkpoints }), ...(muster && { population }) }
}

function replay({ n, previous }) {
  const info = campaignInfo(n), spec = { ...campaignLevel(n), grand: info.finale }
  const { side } = spec
  const primary = previous[0].strategy
  const requireRaid = !baseline && info.kind === 'main'
  const backups = info.kind === 'lesson' ? [] : [
    ...previous.slice(1).map(row => row.strategy),
    'pilot', 'mixed', 'handoff', 'reserve', 'raid', 'slow', 'flank',
    ...(side ? ['watch', 'drought', 'command', 'wings', 'starve'] : []),
    ...(Array.isArray(openings[n]) ? ['dispatch'] : []),
  ]
  const strategies = new Set([primary, ...(requireRaid ? ['raid'] : []), ...backups])
  let cleared = false, attempt = 0
  for (const strategy of strategies) {
    if (cleared && !(requireRaid && strategy === 'raid')) break
    const before = previous.find(row => row.strategy === strategy)
    const plan = strategy === 'dispatch' ? before?.plan ?? openings[n] : undefined
    const row = fight(spec, strategy, plan)
    assert.equal(row.seed, spec.seed)
    assert.equal(row.side, side)
    assert.equal(row.map, spec.config.map)
    for (const [s, setup] of spec.config.sides.entries()) {
      assert.equal(row.sides[s].start, setup.gold)
      assert.equal(row.sides[s].eco, setup.eco)
    }
    if (n >= 56) assert.ok(row.objective.zh)
    if (n > 5) assert.equal(row.commander, generalFor(spec).id)
    if (row.won) {
      assert.equal(row.sides[1 - side].core, 0)
      assert.ok(!row.failed)
      cleared = true
    }
    parentPort.postMessage({ ...row, attempt: ++attempt, oldWinSeconds: before?.time })
  }
}

function readRows(file) {
  return readFileSync(file, 'utf8').trim().split('\n').map(line => JSON.parse(line))
}

function references(file) {
  return readRows(new URL(file + '.jsonl', folder)).filter(row => row.won)
}

if (!isMainThread) {
  parentPort.on('message', job => {
    if (!job) return parentPort.close()
    replay(job)
    parentPort.postMessage(null)
  })
} else if (mode === '--explore') {
  // Check whether an opening that wins on one field also works on another.
  mkdirSync(new URL('./', out), { recursive: true })
  const alternatives = [
    'blockade,talons,galers,airdrop,galers,talons', 'talons,galers,galers,wyverns',
    'airdrop,talons,galers,core,blockade,rams,famine,statues,galers',
    'airdrop,galers,talons,guild,blockade,galers,statues,core,rams',
    'talons,galers,core,airdrop,core,core', 'galers,talons,wyverns,core,blacks',
    'famine,talons,galers,wyverns', 'blockade,talons,talons,galers,airdrop,galers,core,statues,rams',
    'talons,talons,galers', 'talons,galers,core,rams',
  ]
  const record = (n, plans) => {
    const rows = plans.map(ids => fight(campaignLevel(n), 'orders-' + ids, ids.split(',')))
    writeFileSync(new URL('story-' + n + '-exploration.jsonl', out), rows.map(row => JSON.stringify(row)).join('\n') + '\n')
    return rows.filter(row => row.won).map(row => row.strategy.slice('orders-'.length))
  }
  const successful = record(70, alternatives)
  console.log('Winning siege orders', successful)
  console.log('Winning orders in famine', record(19, successful))
  const column = simulate(campaignLevel(52), 'column', undefined, (_, b, spec, aide) => new RedColumn(b, spec.side, aide), true)
  writeFileSync(new URL('story-52-column.jsonl', out), JSON.stringify(column) + '\n')
  console.log('Red expedition opening on 52', column.won, column.time)
} else {
  const old = baseline ? references(baseline + '/story-replay')
    : ['story-6-55-raid', 'tactics', 'economy', 'story-1-55-pilot', 'story-56-75-pilot', 'dispatches'].flatMap(references)
  const all = Array.from({ length: 75 }, (_, i) => {
    const n = i + 1, spec = campaignLevel(n)
    const previous = old
      .filter(row => row.n === n && row.seed === spec.seed && row.side === spec.side && row.map === spec.config.map)
      .map(row => ({ strategy: row.strategy ?? 'dispatch', time: row.time, plan: row.orders?.map(o => o.command) }))
    assert.ok(previous.length, 'Missing pre-change victory for ' + n)
    if (baseline) assert.equal(previous.length, 1)
    return { n, previous }
  })
  const saved = threshold || recheck ? readRows(out) : []
  const jobs = all.filter(({ n }) => {
    if (!threshold && !recheck) return true
    const attempts = saved.filter(row => row.n === n)
    assert.ok(attempts.length, 'Missing previous replay for ' + n)
    if (recheck) return attempts.some(r => r.commander === 'red-trade' || r.endTick * STEP >= 390)
    if (!attempts.some(r => r.endTick * STEP >= after)) return false
    const { config, seed } = campaignLevel(n)
    const battle = new Battle(config, seed)
    if (threshold.startsWith('--open-approach-')) return battle.openApproach
    if (threshold.startsWith('--double-')) return config.map === 'double' && battle.field.lanes.length > 1 && battle.bottleneck
    return battle.field.lanes.length === 1
  })
  if (threshold || recheck) console.log('Replaying missions for', threshold ?? '--recheck', jobs.map(j => j.n))
  // Spread the slower battles across the workers. Sort the final log for repeatable comparisons.
  jobs.sort((a, b) => b.previous[0].time - a.previous[0].time)
  mkdirSync(new URL('./', out), { recursive: true })
  const rows = saved.filter(row => !jobs.some(j => j.n === row.n))
  let next = 0
  await Promise.all(Array.from({ length: Math.min(jobs.length, muster ? 2 : 3) }, () => new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { execArgv: ['--import', 'tsx'], workerData: { mode } })
    worker.postMessage(jobs[next++])
    worker.on('message', row => {
      if (!row) return worker.postMessage(jobs[next++])
      rows.push(row)
      console.log(row.n, row.strategy, row.won ? 'win' : 'loss', row.time, row.failed?.reason ?? '')
    })
    worker.on('error', reject)
    worker.on('exit', code => code ? reject(new Error('Worker exit ' + code)) : resolve())
  })))
  rows.sort((a, b) => a.n - b.n || a.attempt - b.attempt)
  writeFileSync(out, rows.map(row => JSON.stringify(row)).join('\n') + '\n')
  const missed = all.filter(job => !rows.some(row => row.n === job.n && row.won)).map(job => job.n)
  console.log('Victories on previous openings', rows.filter(row => row.attempt === 1 && row.won).length, '/75')
  if (!baseline) for (const side of [0, 1]) {
    const raid = rows.filter(row => row.n > 5 && row.n <= 55 && row.side === side && row.strategy === 'raid')
    assert.equal(raid.length, 25)
    console.log('Raid victories on side', side, raid.filter(row => row.won).length, '/25')
    // The first main mission on each side has not unlocked its main assault camp yet.
    const rush = raid.filter(row => row.sides[side].opening.filter(([, id]) => id === (side ? 'bombers' : 'wolves')).length >= 2)
    console.log(side ? 'Multiple bomb works' : 'Twin stables', rush.filter(row => row.won).length, '/', rush.length)
  }
  assert.deepEqual(missed, [], 'Missions needing new strategies: ' + missed.join(', '))
  if (baseline) await import('./dragon-claw-siege-report.mjs')
}
