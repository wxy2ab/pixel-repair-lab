import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import type { SurvivalDifficulty, SurvivalLevel } from '../src/shared/survival'
import { recommendChallengeGoals } from '../src/web/challengeGoalRecommendations'
import {
  adjustChallengeGoal, archiveChallengeGoal, buildChallengeGoal, evaluateChallengeGoal, goalForScore,
  pendingChallengeGoals, readChallengeGoalStore, saveChallengeGoal, scoreAtGoalBaseline, serializeChallengeGoalStore,
} from '../src/web/challengeGoals'
import { evaluateReplayFocus, replayFocusLabel, replayFocusOptions, replayFocusValue } from '../src/web/challengeReplayFocus'
import { readReplayFocusHistory, recordReplayFocus, replayFocusHistoryEntries, retryReplayFocus } from '../src/web/challengeReplayFocusHistory'
import { challengeScoreSeries, challengeScoreSignature, readChallengeScores, updateChallengeScores, type ChallengeScore } from '../src/web/challengeScore'

const level: SurvivalLevel = JSON.parse(readFileSync(new URL('../levels/8401-survival-harbor-watch.json', import.meta.url), 'utf8'))
const patrol = (mode: SurvivalDifficulty, kills: number, tasks = 3, duration = level.survival.durationSeconds): Extract<ChallengeScore, { kind: 'survival' }> =>
  ({ kind: 'survival', mode, duration, seconds: duration, kills, tasks, passed: 1, total: 1 })

test('patrol history groups by difficulty and duration and ranks contracts before kills', () => {
  const easy = patrol('easy', 20)
  const medium = patrol('medium', 80)
  const hard = patrol('hard', 100)
  const newBest = patrol('hard', 90, 4)
  const recent = patrol('hard', 135)
  const longer = patrol('hard', 150, 5, 1500)
  let history = updateChallengeScores({}, level.id, easy, 1000).history
  for (const [index, score] of [medium, hard, newBest, recent, longer].entries()) {
    history = updateChallengeScores(history, level.id, score, 1001 + index).history
  }
  const reloaded = readChallengeScores(JSON.stringify(history))
  assert.deepEqual(reloaded, history)
  const groups = challengeScoreSeries(reloaded, level.id)
  assert.deepEqual(groups.map(group => group.id), [easy, medium, hard, longer].map(challengeScoreSignature))
  const hardGroup = groups.find(group => group.id === challengeScoreSignature(hard))!
  assert.deepEqual(hardGroup.score, recent)
  assert.deepEqual(hardGroup.best, newBest)
  assert.deepEqual(hardGroup.attempts.map(({ at }) => at), [1002, 1003, 1004])

  const oldGrid = { kind: 'grid', turns: 8, passed: 1, total: 1 } as const
  const oldBest = patrol('medium', 95)
  const legacy = readChallengeScores(JSON.stringify({
    earlier: { [challengeScoreSignature(oldGrid)]: { latest: oldGrid, best: oldGrid } },
    [level.id]: { [challengeScoreSignature(medium)]: { latest: medium, best: oldBest } },
  }))
  const upgraded = updateChallengeScores(legacy, level.id, patrol('medium', 96), 3000).history
  assert.deepEqual(readChallengeScores(JSON.stringify(upgraded)), upgraded)
  assert.deepEqual(challengeScoreSeries(upgraded, level.id)[0].attempts, [
    { score: oldBest, at: null, legacy: 'best' }, { score: medium, at: null, legacy: 'latest' }, { score: patrol('medium', 96), at: 3000 },
  ])
  assert.deepEqual(challengeScoreSeries(upgraded, 'earlier')[0].attempts, [{ score: oldGrid, at: null, legacy: 'latest' }])
})

test('a patrol target keeps its original kill baseline after replays, edits and storage', () => {
  const baseline = patrol('medium', 100)
  const replay = patrol('medium', 102)
  const goal = buildChallengeGoal(baseline, 'score', 8)
  assert.ok(goal)
  let goals = saveChallengeGoal({}, level.id, baseline, goal)
  goals = evaluateChallengeGoal(goals, level.id, replay, {}).goals
  const scores = updateChallengeScores(updateChallengeScores({}, level.id, baseline, 1000).history, level.id, replay, 2000).history
  const [entry] = pendingChallengeGoals([level], scores, goals)
  assert.equal(entry.remaining, 6)
  const original = scoreAtGoalBaseline(entry.score, goal)
  assert.deepEqual(original, baseline)
  const revised = buildChallengeGoal(original, 'score', 4)
  assert.ok(revised)
  goals = adjustChallengeGoal(goals, level.id, replay, revised)
  assert.equal(goalForScore(goals, level.id, replay)?.target, 104)
  assert.equal(goalForScore(goals, level.id, patrol('hard', 200)), undefined)
  assert.equal(evaluateChallengeGoal(goals, level.id, patrol('hard', 220)).achievement, undefined)
  const won = evaluateChallengeGoal(goals, level.id, patrol('medium', 105), {})
  assert.ok(won.achievement)
  assert.equal(won.achievement.attempts, 2)
  const store = { goals: won.goals, history: archiveChallengeGoal([], won.achievement) }
  assert.deepEqual(readChallengeGoalStore(serializeChallengeGoalStore(store), scores), store)
})

test('patrol recommendations and replay focus use kills within the same difficulty', () => {
  const baseline = patrol('easy', 100)
  const replay = patrol('easy', 99)
  const hard = patrol('hard', 180)
  let scores = updateChallengeScores({}, level.id, baseline, 1000).history
  scores = updateChallengeScores(scores, level.id, hard, 1100).history
  scores = updateChallengeScores(scores, level.id, replay, 1200).history
  const [recommendation] = recommendChallengeGoals([level], scores, {})
  assert.equal(recommendation.seriesId, challengeScoreSignature(replay))
  assert.equal(recommendation.goal.target, 100)
  assert.deepEqual(recommendation.recent, [100, 99])
  const goal = buildChallengeGoal(baseline, 'score', 5)
  assert.ok(goal)
  const goals = evaluateChallengeGoal(saveChallengeGoal({}, level.id, baseline, goal), level.id, replay, {}).goals
  assert.deepEqual(recommendChallengeGoals([level], scores, goals), [])
  const [entry] = pendingChallengeGoals([level], scores, goals)
  const [plan] = replayFocusOptions(entry, 1)
  assert.ok(plan?.kind === 'metric' && plan.metricId === 'score')
  assert.equal(plan.before, 99)
  assert.equal(replayFocusLabel(plan, 'zh'), '多击退一台敌机')
  assert.equal(replayFocusValue(plan, 99, 'en'), '99 drones')
  assert.equal(evaluateReplayFocus(plan, hard, undefined, true).status, 'unavailable')
  const nextReplay = patrol('easy', 97)
  const result = evaluateReplayFocus(plan, nextReplay, undefined, true)
  assert.equal(result.status, 'worse')
  const recorded = recordReplayFocus([], { levelId: level.id, score: nextReplay, title: level.title, result, reference: 'replay' }, 1300)
  const readBack = readReplayFocusHistory(JSON.stringify(recorded))
  assert.deepEqual(readBack, recorded)
  const [past] = replayFocusHistoryEntries(readBack, [level])
  assert.ok(past.canReplay && past.worthRetry)
  const retry = retryReplayFocus(past)
  assert.equal(retry.plan.before, 97)
  assert.equal(evaluateReplayFocus(retry.plan, replay, undefined, true).status, 'improved')
  const [changedDuration] = replayFocusHistoryEntries(readBack, [{ ...level, survival: { ...level.survival, durationSeconds: 1500 } }])
  assert.equal(changedDuration.canReplay, false)
})
