import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { removeSelectedProgress } from '../src/shared/progressBackup'
import type { RunnerLevel } from '../src/shared/types'
import { challengeDraftKey, parseChallengeDraft } from '../src/web/challengeDraft'
import { buildChallengeGoal } from '../src/web/challengeGoals'
import { challengeScoreSeries, readChallengeScores, scoreMetrics, updateChallengeScores, type ChallengeScore } from '../src/web/challengeScore'

const level: RunnerLevel = JSON.parse(readFileSync(new URL('../levels/7903-runner-skybridge-relay.json', import.meta.url), 'utf8'))

test('runner results compare time then cells, within the same layout and control method', () => {
  const original: Extract<ChallengeScore, { kind: 'runner' }> = {
    kind: 'runner', mode: 'manual', trackId: level.tracks[0].id, ticks: 310, cells: 2, maxCells: 4, passed: 1, total: 1,
  }
  const races = [original, { ...original, cells: 3 }, { ...original, cells: 4, ticks: 320 },
    { ...original, mode: 'python' as const }, { ...original, trackId: level.tracks[1].id }]
  const scores = races.reduce((history, score) => updateChallengeScores(history, level.id, score).history, {})
  const groups = challengeScoreSeries(readChallengeScores(JSON.stringify(scores)), level.id)
  assert.deepEqual(groups.map(group => group.attempts.length), [3, 1, 1])
  assert.deepEqual(groups[0].best, races[1])
  assert.equal(scoreMetrics(original)[0].value, 12.4)
  assert.ok(buildChallengeGoal(original, 'cells', 2))
  assert.equal(buildChallengeGoal(original, 'cells', 3), undefined)
})

test('runner drafts survive layout edits, and clearing one score history preserves the draft and other shadows', () => {
  const source = 'def decide(state):\n    return "slide"'
  const draft = { kind: 'runner', mode: 'python', source, trackId: level.tracks[1].id }
  assert.deepEqual(parseChallengeDraft(level, JSON.stringify(draft)), draft)
  assert.deepEqual(parseChallengeDraft(level, JSON.stringify({ ...draft, trackId: 'retired' })), { kind: 'runner', mode: 'python', source })
  const draftKey = challengeDraftKey(level.id)
  const anotherShadow = 'pixel-repair-lab:runner-ghost:runner-shutter-shift'
  const keep = { [draftKey]: JSON.stringify(draft), [anotherShadow]: '{}' }
  assert.deepEqual(removeSelectedProgress({ ...keep, ['pixel-repair-lab:runner-ghost:' + level.id]: '{}' }, ['challenges'], level.id), keep)
})
