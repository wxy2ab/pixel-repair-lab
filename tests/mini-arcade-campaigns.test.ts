import assert from 'node:assert/strict'
import test from 'node:test'
import { firstJumpPad, jumpRoute, maxDistance, maxHoldMs, planJump } from '../src/web/minigames/jumpRules'
import { createLegionRun, gateDistance, marchSpeed, passLegionGate, steerLegion, stepLegion } from '../src/web/minigames/gate-legion-rules'
import { gardenMatches, GARDEN_SIZE, settleGarden, startGarden, swapFlowers, type GardenState } from '../src/web/minigames/glyph-garden-rules'
import { arcadeRandom } from '../src/web/minigames/arcadeRandom'
import { newSkyRun, stepSkyRun } from '../src/web/minigames/sky-runner-rules'

const levels = Array.from({ length: 50 }, (_, i) => i + 1)

test('all 50 jump routes fit the charge range and finish by landing on real pads', () => {
  const layouts = new Set<string>()
  for (const level of levels) {
    const pads = jumpRoute(level)
    assert.deepEqual(jumpRoute(level), pads)
    layouts.add(JSON.stringify(pads))
    let position = firstJumpPad
    for (const target of pads.slice(1)) {
      const gap = Math.hypot(target.x - position.x, target.y - position.y)
      assert.ok(gap < maxDistance && gap > position.radius + target.radius)
      const landing = planJump(position, position, target, maxHoldMs * gap / maxDistance)
      assert.equal(landing.landed, 'next')
      assert.equal(landing.points, 2)
      position = target
    }
  }
  assert.equal(layouts.size, 50)
})

test('each different legion course has a winning arithmetic route through the final battle', () => {
  const layouts = new Set<string>()
  for (const level of levels) {
    const run = createLegionRun(level)
    assert.deepEqual(run.course, createLegionRun(level).course)
    layouts.add(JSON.stringify(run.course.pairs))
    run.phase = 'march'
    for (const [i, pair] of run.course.pairs.entries()) {
      const [left, right] = pair.map(operation => passLegionGate(run.army, operation))
      steerLegion(run, left >= right ? 100 : 260)
      stepLegion(run, (gateDistance(i) - run.distance + .001) / marchSpeed)
      assert.equal(run.army, Math.max(left, right))
    }
    stepLegion(run, (run.course.finish - run.distance) / marchSpeed + 4)
    assert.equal(run.phase, 'won', 'Legion ' + level)
    assert.ok(run.army > 0 && run.enemies === 0)
  }
  assert.equal(layouts.size, 50)
})

test('all 50 skyline tracks can be ridden to the finish and their coin goal is required', () => {
  const layouts = new Set<string>()
  for (const level of levels) {
    const run = newSkyRun(level)
    const course = run.course!
    layouts.add(JSON.stringify(course.rows))
    assert.deepEqual(course, newSkyRun(level).course)
    run.phase = 'running'
    for (let tick = 0; tick < 7200 && run.phase === 'running'; tick++) {
      const reward = run.objects.find(o => !o.checked && (o.kind === 'coin' || o.kind === 'boost'))
      if (reward) run.lane = reward.lane
      stepSkyRun(run, 1 / 60)
    }
    assert.equal(run.phase, 'won', 'Skyline ' + level)
    assert.equal(run.hits, 0)
    assert.equal(run.distance, course.finish)
    assert.ok(run.coins >= course.coinGoal)
    const short = { ...run, phase: 'running' as const, coins: course.coinGoal - 1 }
    stepSkyRun(short, 1 / 60)
    assert.equal(short.phase, 'lost')
  }
  assert.equal(layouts.size, 50)
})

function* legalSwaps(state: GardenState) {
  for (let i = 0; i < state.board.length; i++) {
    for (const neighbor of [i + 1, i + GARDEN_SIZE]) {
      const next = swapFlowers(state, i, neighbor)
      if (next !== state) yield next
    }
  }
}

function finishCascade(state: GardenState) {
  while (state.matched.length) state = settleGarden(state)
  return state
}

function solveGarden(start: GardenState, width: number): GardenState | undefined {
  const course = start.course
  let frontier = [start]
  for (let turn = 0; turn < course.moves && frontier.length; turn++) {
    const candidates: { state: GardenState; value: number }[] = []
    const seen = new Set<string>()
    for (const state of frontier) for (const swap of legalSwaps(state)) {
      if (swap.ordersFilled + swap.moves < course.orders) continue
      const next = finishCascade(swap)
      if (next.status === 'won') return next
      if (next.status === 'lost') continue
      const score = Math.min(next.score, course.target)
      const harvested = Math.min(next.harvested, course.harvest)
      const key = [next.board.join(''), next.frost.join(''), next.ordersFilled, next.refills, score, harvested,
        next.bedsLeft.join(','), next.moves, next.inventory.steps].join('/')
      if (seen.has(key)) continue
      seen.add(key)
      const beds = Math.min(course.bedGoal, course.beds.length - next.bedsLeft.length)
      const value = 4000 * next.ordersFilled + score + 250 * harvested + 900 * beds
      candidates.push({ state: next, value })
    }
    candidates.sort((a, b) => b.value - a.value)
    frontier = candidates.slice(0, width).map(node => node.state)
  }
}
test('50 different settled gardens have a reproducible winning sequence within the move budget', () => {
  const layouts = new Set<string>()
  for (const level of levels) {
    const start = startGarden(Math.random, level)
    assert.deepEqual(start, startGarden(Math.random, level))
    layouts.add(JSON.stringify(start.board))
    assert.deepEqual(gardenMatches(start.board), [])
    let state: GardenState | undefined
    for (const width of [1, 3, 8, 24, 80]) {
      state = solveGarden(start, width)
      if (state) break
    }
    assert.ok(state, 'Garden ' + level)
    assert.equal(state.ordersFilled, state.course.orders)
    assert.ok(state.turnsPlayed >= state.course.orders && state.turnsPlayed <= state.course.moves)
    assert.ok(state.moves >= 0 && state.score >= state.course.target && state.harvested >= state.course.harvest)
    assert.ok(state.course.beds.length - state.bedsLeft.length >= state.course.bedGoal)
  }
  assert.equal(layouts.size, 50)
})

test('uniformly picking legal swaps rarely clears the first or seventh garden', () => {
  const random = arcadeRandom(0x6b35a129)
  const runs = 192
  for (const level of [1, 7]) {
    let wins = 0
    for (let run = 0; run < runs; run++) {
      let state = startGarden(Math.random, level)
      while (state.status === 'playing') {
        const options = [...legalSwaps(state)]
        assert.ok(options.length)
        state = finishCascade(options[Math.floor(random() * options.length)])
      }
      if (state.status === 'won') wins++
    }
    assert.ok(wins < runs / 20, `Garden ${level}: ${wins} of ${runs} random legal routes won`)
  }
})
