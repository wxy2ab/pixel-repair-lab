import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import type { RunnerLevel } from '../src/shared/types'
import { validateLevel } from '../src/shared/validate'
import { runRunnerProgram } from '../src/shared/runner'

function relay(): RunnerLevel {
  return JSON.parse(readFileSync(new URL('../levels/7903-runner-skybridge-relay.json', import.meta.url), 'utf8'))
}

test('runner imports reject duplicate layout IDs and objects beyond the finish', () => {
  const level = relay()
  assert.deepEqual(validateLevel(level).issues, [])
  const [outer, inner] = level.tracks
  inner.id = outer.id
  outer.obstacles[0].x = outer.length - 1
  inner.cells[0].x = inner.length
  const paths = validateLevel(level).issues.map(issue => issue.path)
  assert.ok(paths.includes('/tracks/1/id'))
  assert.ok(paths.includes('/tracks/0/obstacles/0'))
  assert.ok(paths.includes('/tracks/1/cells/0'))
})

test('both skybridge layouts offer a safe low route and a jump for the extra cell before a beam', () => {
  const level = relay()
  const bonusJumps = [{ tick: 153, cell: 2 }, { tick: 105, cell: 2 }]
  for (const [index, track] of level.tracks.entries()) {
    const baseline = runRunnerProgram(track, level.solutionCode).state
    assert.equal(baseline.status, 'finished', track.id)
    assert.equal(baseline.hits, 0)
    const bonus = bonusJumps[index]
    assert.ok(!baseline.cells.includes(bonus.cell))
    const bonusStrategy = level.solutionCode.replace('def decide(state):',
      'def decide(state):\n    if state["tick"] == ' + bonus.tick + ':\n        return "jump"')
    const collected = runRunnerProgram(track, bonusStrategy).state
    assert.equal(collected.status, 'finished', track.id)
    assert.equal(collected.hits, 0)
    assert.equal(collected.cells.length, baseline.cells.length + 1)
    assert.ok(collected.cells.includes(bonus.cell))
  }
})
