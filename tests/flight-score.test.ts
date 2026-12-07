import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runFlightReference, type FlightLevel } from '../src/shared/flight'
import { challengeType } from '../src/shared/challengeDirectory'
import { challengeMapIdentity } from '../src/shared/challengeMapIdentity'
import {
  archiveChallengeGoal, buildChallengeGoal, evaluateChallengeGoal, matchesCurrentChallenge, pendingChallengeGoals, readChallengeGoalStore,
  recordChallengeGoalFailure, saveChallengeGoal, serializeChallengeGoalStore,
} from '../src/web/challengeGoals'
import { buildChallengeCatalog } from '../src/web/challengeModel'
import { buildChallengeRoutes, loadLastChallenge, resumeChallengeRoute } from '../src/web/challengeRoutes'
import {
  challengeScoreSeries, challengeScoreSignature, readChallengeScores, updateChallengeScores, type ChallengeScore,
} from '../src/web/challengeScore'

function readMission(name: string): FlightLevel {
  return JSON.parse(readFileSync(new URL('../levels/' + name, import.meta.url), 'utf8'))
}
const harbor = readMission('8501-flight-harbor-first-light.json')
const canyon = readMission('8502-flight-canyon-salvage.json')
const crossing = readMission('8503-flight-twin-arch.json')

test('arcade rules distinguish otherwise identical flight maps, score records and goals', () => {
  const arcade: FlightLevel = { ...harbor, flight: { ...harbor.flight, variant: 'plane-fight-arcade' } }
  assert.equal(challengeType(harbor), 'flight')
  assert.equal(challengeType(arcade), 'plane-fight-arcade')
  assert.notEqual(challengeMapIdentity(harbor), challengeMapIdentity(arcade))
  assert.notEqual(challengeMapIdentity(arcade), challengeMapIdentity({ ...arcade, flight: { ...arcade.flight, airDefense: false } }))
  const regular: ChallengeScore = { kind: 'flight', passed: 1, total: 1, score: 900, seconds: 30 }
  const bombRun: ChallengeScore = { ...regular, kind: 'plane-fight-arcade', score: 1800 }
  const first = updateChallengeScores({}, harbor.id, regular, 100)
  const second = updateChallengeScores(first.history, arcade.id, bombRun, 200)
  const records = readChallengeScores(JSON.stringify(second.history))
  assert.equal(challengeScoreSeries(records, arcade.id).length, 2)
  assert.equal(challengeScoreSignature(bombRun), 'plane-fight-arcade:1')
  assert.ok(matchesCurrentChallenge(arcade, bombRun))
  assert.equal(matchesCurrentChallenge(arcade, regular), false)
  assert.equal(matchesCurrentChallenge(harbor, bombRun), false)
})

test('a flight win survives reload, with points ranked first and time breaking ties', () => {
  const run = runFlightReference(harbor.flight)
  assert.equal(run.status, 'won')
  const first: ChallengeScore = { kind: 'flight', passed: 1, total: 1, score: run.score, seconds: Math.ceil(run.elapsed) }
  const faster = { ...first, seconds: first.seconds - 1 }
  const higher = { ...first, seconds: first.seconds + 1, score: first.score + 40 }
  let history = updateChallengeScores({}, harbor.id, first, 100).history
  history = updateChallengeScores(history, harbor.id, faster, 200).history
  assert.deepEqual(challengeScoreSeries(history, harbor.id)[0].best, faster)
  history = updateChallengeScores(history, harbor.id, higher, 300).history
  history = updateChallengeScores(history, canyon.id, first, 400).history
  const restored = readChallengeScores(JSON.stringify(history))
  assert.deepEqual(restored, history)
  const [series] = challengeScoreSeries(restored, harbor.id)
  assert.equal(series.id, 'flight:1')
  assert.deepEqual(series.best, higher)
  assert.deepEqual(series.attempts.map(attempt => attempt.at), [100, 200, 300])
  assert.deepEqual(challengeScoreSeries(restored, canyon.id)[0].best, first)
})

test('a failed flight retry counts towards attempts and a later winning score achieves the personal goal', () => {
  const first: ChallengeScore = { kind: 'flight', score: 1000, seconds: 24, passed: 1, total: 1 }
  const goal = buildChallengeGoal(first, 'score', 100)
  assert.ok(goal)
  const scoreHistory = updateChallengeScores({}, harbor.id, first, 100).history
  const failure = { ...first, passed: 0, score: 1200 }
  const evidence = { issue: { location: { zh: '第 2 波', en: 'Wave 2' }, gaps: [{ zh: '机体耐久耗尽。', en: 'Hull depleted.' }] } }
  let goals = saveChallengeGoal({}, harbor.id, first, goal)
  goals = recordChallengeGoalFailure(goals, harbor.id, challengeScoreSignature(first), { score: failure, evidence })
  const stored = readChallengeGoalStore(serializeChallengeGoalStore({ goals, history: [] }), scoreHistory)
  const [entry] = pendingChallengeGoals([harbor, canyon], scoreHistory, stored.goals)
  assert.equal(entry.level.id, harbor.id)
  assert.equal(entry.progress.replays[0].remaining, null)
  assert.deepEqual(entry.progress.replays[0].details?.evidence, evidence)
  const winning = { ...first, score: 1105 }
  assert.equal(evaluateChallengeGoal(goals, canyon.id, winning).achievement, undefined)
  const result = evaluateChallengeGoal(goals, harbor.id, winning, {})
  assert.equal(result.achievement?.attempts, 2)
  assert.ok(result.achievement)
  const archived = { goals: result.goals, history: archiveChallengeGoal([], result.achievement) }
  assert.deepEqual(readChallengeGoalStore(serializeChallengeGoalStore(archived), scoreHistory), archived)
})

test('finishing a flight advances the saved route past cleared or skipped missions', () => {
  const levels = [crossing, canyon, harbor]
  const last = loadLastChallenge(JSON.stringify({ levelId: harbor.id, routeType: 'flight' }))
  const routeAfter = (won: string[], skipped: string[]) => {
    const entries = buildChallengeCatalog(levels, [], won).entries
    const continuation = resumeChallengeRoute(buildChallengeRoutes(entries, skipped), last, skipped)
    assert.ok(continuation)
    return continuation
  }
  assert.equal(routeAfter([], []).target?.level.id, harbor.id)
  assert.equal(routeAfter([harbor.id], []).target?.level.id, canyon.id)
  assert.equal(routeAfter([harbor.id], [canyon.id]).target?.level.id, crossing.id)
  assert.equal(routeAfter(levels.map(level => level.id), []).status, 'cleared')
})
