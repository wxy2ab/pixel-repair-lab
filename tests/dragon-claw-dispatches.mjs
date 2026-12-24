// Repeat the non-pilot openings from the campaign regression on the official seeds.
// Run with node --import tsx tests/dragon-claw-dispatches.mjs.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { simulate } from '../scripts/bench-dragon-claw.mjs'
import { campaignLevel, objectiveState } from '../src/web/minigames/dragon-claw/campaign.ts'
import { STEP } from '../src/web/minigames/dragon-claw/engine.ts'
import { aidById } from '../src/web/minigames/dragon-claw/content.ts'

export const openings = {
  58: ['wyverns'],
  60: 'handoff',
  64: 'mixed',
  69: ['blockade'],
  70: ['talons', 'galers', 'core', 'airdrop', 'core', 'core'],
  71: ['gunners', 'gunners', 'wardens'],
  75: ['wardens', 'gunners', 'core', 'treasury', 'boars', 'core', 'core'],
}

// A manual opening orders one purchase every two seconds and waits for funds.
export function opening(plan, orders) {
  return (_, b, { side }, aide) => {
    let next = 0
    return { update() {
      if (orders.length === plan.length) return aide.update()
      if (b.ticks < next) return
      const command = plan[orders.length]
      const refused = command === 'core' ? b.upgrade(b.sides[side].core)
        : aidById.has(command) ? b.summon(side, command)
        : b.build(side, b.slots[side].find(s => !s.struct).index, command)
      if (refused) {
        assert.equal(refused, 'gold', command)
        next = b.ticks + Math.round(1 / STEP)
        return
      }
      orders.push({ command, tick: b.ticks })
      next = b.ticks + Math.round(2 / STEP)
      if (orders.length === plan.length) aide.update()
    } }
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const log = []
  for (const [number, plan] of Object.entries(openings)) {
    const spec = campaignLevel(Number(number)), orders = []
    let progress
    const manual = Array.isArray(plan)
    const result = simulate(spec, manual ? 'dispatch' : plan, (level, battle) => {
      const objective = objectiveState(level, battle)
      progress = objective.progress
      return objective
    }, manual ? opening(plan, orders) : undefined, true)
    if (manual) assert.equal(orders.length, plan.length)
    assert.equal(result.won, true, spec.n + ' ' + (result.failed?.reason ?? 'Lost battle'))
    assert.equal(result.sides[1 - spec.side].core, 0)
    console.log(spec.n, result.strategy, result.time, progress.zh)
    log.push(JSON.stringify({ ...result, manual: manual ? orders : undefined, objective: progress }))
  }
  const folder = new URL('../games/dragon-claw/balance/rebalance/', import.meta.url)
  await mkdir(folder, { recursive: true })
  await writeFile(new URL('story-dispatches.jsonl', folder), log.join('\n') + '\n')
}
