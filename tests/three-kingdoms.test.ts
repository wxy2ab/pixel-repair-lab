import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import type { MiniGameLevel } from '../src/shared/miniGameLevel'
import { actor, advise, campaignSetup, leader, play, preview, relation, seats, startCouncil, teamScore, verdict, visiblePreview } from '../src/web/minigames/three-kingdoms/council'
import { advance, openSession } from '../src/web/minigames/three-kingdoms/session'

test('the first two rounds give private clues, and scouting identifies only the current player’s ally', () => {
  const s = startCouncil(78912)
  for (const seat of seats) {
    assert.equal(s.ally[s.ally[seat]], seat)
    assert.notEqual(s.ally[seat], seat)
    assert.equal(relation(s, s.ally[seat], seat), 'unknown')
    assert.equal(relation(s, s.rival[seat], seat), 'rival')
  }
  s.hands[0][0] = 'scout'
  const after = play(s, { index: 0, skill: false, city: 0 })
  assert.deepEqual(after.revealed, [true, false, false, false])
  assert.equal(relation(after, after.ally[0]), 'ally')
  assert.equal(after.cities[0].points[0], 3)
  assert.equal(s.cities[0].points[0], 0)
  assert.equal(after.hands[0].length, 4)
  assert.equal(actor(after), 1)
})

test('city ties go to the first arrival, rumors cannot go negative, and preview does not spend a skill', () => {
  const state = startCouncil(34, 0, 0)
  state.hands[0][0] = 'rumor'
  state.cities[2] = { points: [0, 1, 1, 0], arrival: [0, 2, 1, 0], seals: 3 }
  assert.equal(leader(state.cities[2]), 2)
  const move = { city: 2, index: 0, skill: true }
  assert.equal(preview(state, move).gain, 5)
  assert.equal(state.spent[0], false)
  const after = play(state, move)
  assert.deepEqual(after.cities[2].points, [5, 1, 0, 0])
  assert.equal(after.spent[0], true)
  assert.equal(play({ ...after, turn: 4 }, move).turn, 4)
  assert.equal(play(state, { ...move, index: -1 }), state)
  assert.equal(play(state, { ...move, city: 3 }), state)
})

test('combined tactics show net influence without disclosing the secret recipient of Accord', () => {
  const move = { city: 0, index: 0, skill: true }
  const s = startCouncil(8200, 0, 5)
  const ally = s.ally[0]
  s.hands[0][0] = 'rumor'
  s.cities[0].points[ally] = 5
  assert.equal(visiblePreview(s, move).cities[0].points[ally], 3)
  assert.equal(play(s, move).cities[0].points[ally], 7)
  s.revealed[0] = true
  assert.equal(visiblePreview(s, move).cities[0].points[ally], 7)
  s.heroes[0] = 4
  assert.equal(visiblePreview(s, move).cities[0].points[ally], 1)
})

test('each of the 50 Secret Pact scenarios can be won using legal actions and replayed from its seed', () => {
  const seeds = new Set<number>(), partners = new Set<number>()
  for (let n = 1; n <= 50; n++) {
    const path = '../levels/minigames/three-kingdoms/' + String(n).padStart(2, '0') + '.json'
    const level: MiniGameLevel = JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
    assert.ok(level.seed)
    seeds.add(level.seed)
    const { hero, region } = campaignSetup(level.scenario)
    const first = openSession(level.seed, region, hero)
    let run = first
    while (run.state.phase !== 'finished') {
      const { state } = run
      assert.ok(run.actions.length < 35)
      if (state.round >= 3) assert.ok(state.revealed.every(Boolean))
      if (state.phase === 'tally') {
        assert.equal(state.turn, 8)
        assert.ok(state.hands.every(h => h.length === 3))
        const value = state.results.flatMap(r => r.values.filter((_, i) => r.winners[i] >= 0))
        assert.equal(value.reduce((a,b) => a+b,0), state.scores.reduce((a,b) => a+b,0))
      }
      run = advance(run, state.phase === 'tally' ? null : advise(state))
    }
    const end = run.state
    partners.add(end.ally[0])
    assert.equal(end.plays.length, 32)
    assert.equal(end.results.length, 4)
    for (const seat of seats) assert.ok(end.plays.filter(p => p.actor === seat && p.skill).length <= 1)
    assert.equal(verdict(end), 'won', level.id)
    assert.ok(teamScore(end, 0) > teamScore(end, end.rival[0]))
    assert.deepEqual(run.actions.reduce(advance, first), run)
  }
  assert.equal(seeds.size, 50)
  assert.equal(partners.size, 3)
})
