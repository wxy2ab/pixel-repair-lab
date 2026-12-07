import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import type { FlightLevel } from '../src/shared/flight'
import { validateLevel } from '../src/shared/validate'

function twinArch(): FlightLevel {
  return JSON.parse(readFileSync(new URL('../levels/8503-flight-twin-arch.json', import.meta.url), 'utf8'))
}

test('the arcade variant is explicit and a misspelling cannot silently load the standard rules', () => {
  const standard = twinArch()
  const arcade = JSON.parse(readFileSync(new URL('../levels/8513-plane-fight-lunar-carrier.json', import.meta.url), 'utf8')) as FlightLevel
  assert.equal(validateLevel(standard).level?.kind, 'flight')
  assert.equal(arcade.flight.variant, 'plane-fight-arcade')
  assert.deepEqual(validateLevel(arcade).issues, [])
  const typo = { ...arcade, flight: { ...arcade.flight, variant: 'plane-figth-arcade' } }
  assert.ok(validateLevel(typo).issues.some(issue => issue.path === '/flight/variant'))
})

test('parallel flight formations are valid, but waves must appear in order before the deadline', () => {
  const level = twinArch()
  assert.deepEqual(validateLevel(level).issues, [])
  level.flight.waves[1].at = level.flight.waves[0].at
  assert.deepEqual(validateLevel(level).issues, [])
  level.flight.waves[0].at++
  level.flight.waves.at(-1)!.at = level.flight.durationSeconds
  const paths = validateLevel(level).issues.filter(issue => issue.code === 'flight-wave-time').map(issue => issue.path)
  assert.deepEqual(paths, ['/flight/waves/1/at', '/flight/waves/' + (level.flight.waves.length - 1) + '/at'])
})

test('flight objectives must be supplied by the scheduled aircraft', () => {
  const level = twinArch()
  const available = level.flight.waves.reduce((sum, wave) => sum + wave.count, 0)
  for (const kind of ['salvage', 'intercept'] as const) {
    level.flight.goal = { kind, count: available + 1 }
    assert.ok(validateLevel(level).issues.some(issue => issue.code === 'flight-goal'))
  }
  level.flight.goal = { kind: 'commander', count: 1 }
  assert.ok(validateLevel(level).issues.some(issue => issue.code === 'flight-goal'))
  const wave = level.flight.waves[0]
  wave.enemy = 'commander'
  wave.count = 1
  assert.deepEqual(validateLevel(level).issues, [])
  wave.count = 2
  assert.ok(validateLevel(level).issues.some(issue => issue.code === 'flight-goal'))
  wave.count = 1
  level.flight.waves[1] = { ...level.flight.waves[1], enemy: 'warden', count: 1 }
  level.flight.goal.count = 2
  assert.deepEqual(validateLevel(level).issues, [])
})

test('extraction may open on the deadline and simultaneous squads can introduce only one phase', () => {
  const level = twinArch()
  level.flight.goal.holdUntil = level.flight.durationSeconds
  const [first, second] = level.flight.waves
  second.at = first.at
  assert.deepEqual(validateLevel(level).issues, [])
  second.phase = { zh: '侧翼护航', en: 'Flank escort' }
  level.flight.goal.holdUntil++
  const codes = validateLevel(level).issues.map(issue => issue.code)
  assert.ok(codes.includes('flight-extraction-time'))
  assert.ok(codes.includes('flight-phase-time'))
})
