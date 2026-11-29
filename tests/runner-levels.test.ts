import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { scanLevels } from '../src/server/catalog'
import type { RunnerLevel } from '../src/shared/types'
import { validateLevel } from '../src/shared/validate'
import { runnerTrackKey, runRunnerProgram } from '../src/shared/runner'

function relay(): RunnerLevel {
  return JSON.parse(readFileSync(new URL('../levels/7903-runner-skybridge-relay.json', import.meta.url), 'utf8'))
}

test('the runner catalog offers over sixty distinct challenges and both course styles reach advanced difficulty', async () => {
  const { entries } = await scanLevels()
  const runners = entries.map(entry => entry.level).filter((level): level is RunnerLevel => level.kind === 'runner')
  assert.ok(runners.length > 60)
  const geometry = new Set<string>()
  for (const style of ['horizontal', 'vertical']) {
    const group = runners.filter(level => level.tracks.some(track => (track.orientation ?? 'horizontal') === style))
    assert.ok(group.some(level => level.difficulty === 'intermediate'))
    assert.ok(group.filter(level => level.difficulty === 'advanced').length > group.length / 2)
  }
  for (const level of runners) {
    for (const track of level.tracks) {
      // Compare obstacle patterns irrespective of their starting offset or array order.
      const first = Math.min(...track.obstacles.map(item => item.x))
      const pattern = track.obstacles.map(o => [o.x - first, o.width, o.kind, 'lane' in o ? o.lane : 'side'].join(':')).sort()
      const key = JSON.stringify(pattern)
      assert.ok(!geometry.has(key), level.id + '/' + track.id)
      geometry.add(key)
      assert.equal(runnerTrackKey(track), runnerTrackKey({ ...track, setting: 'alpine' }))
    }
  }
})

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
