import assert from 'node:assert/strict'
import test from 'node:test'
import '../games/mistvale/units.js'
import '../games/mistvale/campaign.js'
import '../games/mistvale/engine.js'

const M = globalThis.MV
const point = (x, y) => ({ x, y, z: 0 })
const attack = (index = 0) => ({ kind: 'attack', id: 1, target: 2, attack: index })
function duel(first, second, { distance = 1, branch = 0, other = 0, from = '.', to = '.', walls = [], seed = 7 } = {}) {
  // A straight north-south line makes each range step exactly one hex.
  const spawns = [
    { ...point(4, 2), type: first, side: 0, branch },
    { ...point(4, 2 + distance), type: second, side: 1, branch: other },
    { ...point(0, 0), type: 'leader', side: 0 },
  ]
  if (second !== 'leader') spawns.push({ ...point(8, 9), type: 'leader', side: 1 })
  const rows = Array.from({ length: 10 }, () => Array(9).fill('.'))
  rows[2][4] = from
  rows[2 + distance][4] = to
  for (const { x, y } of walls) rows[y][x] = 'm'
  const chapter = M.chapters.push({
    w: 9, h: 10, tiles: rows.map(row => row.join('')), mission: 'commander',
    limit: 10, gold: [0, 0], spawns, recruits: [], portals: [],
  }) - 1
  const s = M.newGame(chapter, seed)
  assert.ok(M.valid(s))
  return s
}

test('reach is per attack, and a retaliation needs both matching range class and enough reach', () => {
  const s = duel('rider', 'archer', { distance: 2, branch: 2 })
  assert.deepEqual(M.targets(s, 1), [2])
  assert.equal(M.preview(s, 1, 2, 0), null)
  const forecast = M.preview(s, 1, 2)
  assert.deepEqual(forecast, M.preview(s, 1, 2, 1))
  assert.equal(forecast.attacker.range, 'ranged')
  assert.equal(forecast.defender.range, 'ranged')
  const snapshot = structuredClone(s)
  assert.equal(M.act(s, attack(0)), null)
  assert.deepEqual(s, snapshot)
  const events = M.act(s, attack(1))
  assert.ok(events.some(e => e.kind === 'strike' && e.id === 2))
  assert.ok(events.filter(e => e.kind === 'strike').every(e => e.range === 'ranged'))

  const gap = duel('archer', 'mage', { distance: 3 })
  assert.equal(M.preview(gap, 1, 2).defender, null)
  assert.ok(M.act(gap, attack()).filter(e => e.kind === 'strike').every(e => e.id === 1))
  const near = duel('archer', 'infantry')
  assert.equal(M.preview(near, 1, 2, 0).defender, null)
  assert.equal(M.preview(near, 1, 2, 1).defender.range, 'melee')
})

test('promotion expands marksman range to four and falloff applies to both sides of the exchange', () => {
  const normal = duel('archer', 'archer', { distance: 4 })
  assert.deepEqual(M.targets(normal, 1), [])
  assert.equal(M.act(normal, attack()), null)
  const elite = duel('archer', 'archer', { branch: 1, distance: 4 })
  assert.equal(M.preview(elite, 1, 2).defender, null)
  for (const distance of [1, 2, 3, 4]) {
    const s = duel('archer', 'archer', { branch: 1, other: 1, distance })
    const forecast = M.preview(s, 1, 2)
    assert.equal(forecast.distance, distance)
    for (const strike of [forecast.attacker, forecast.defender]) {
      assert.equal(strike.reach, 4)
      assert.equal(strike.falloff, (distance - 1) * 12)
      assert.equal(strike.resistance, strike===forecast.attacker ? 2 : 1)
      assert.equal(strike.damage, Math.round(strike.base * (100 - strike.falloff - strike.resistance) / 100))
    }
  }
})

test('attack school, formation, terrain affinity and fort protection all affect actual damage', () => {
  const hit = (a, b, options) => M.preview(duel(a, b, options), 1, 2).attacker
  const charge = hit('rider', 'archer', { from: 'r' })
  const thicket = hit('rider', 'archer', { from: 'f' })
  assert.deepEqual([charge.counter, charge.ground, thicket.ground], [30, 15, -15])
  assert.ok(charge.damage > thicket.damage)
  assert.equal(hit('rider', 'infantry').counter, -20)
  assert.equal(hit('mage', 'infantry').counter, 15)
  assert.equal(hit('mage', 'infantry', { other: 1 }).counter, 30)
  assert.equal(hit('mage', 'priest').counter, -20)
  const keep = hit('rider', 'archer', { from: 'r', to: 'k' })
  assert.equal(keep.fort, 20)
  assert.equal(keep.guard, 20)
  assert.ok(keep.damage < charge.damage && keep.chance < charge.chance)
  const short = duel('archer', 'mage')
  assert.equal(M.preview(short, 1, 2, 0).attacker.school, 'bow')
  assert.equal(M.preview(short, 1, 2, 1).attacker.counter, 25)
})

test('a miss adds 20 points to that unit’s next strike, with independent streaks and deterministic saves', () => {
  const s = duel('infantry', 'infantry', { seed: 1411, from: 'f', to: 'f' })
  const backup = structuredClone(s)
  const { attacker } = M.preview(s, 1, 2)
  assert.equal(attacker.chance, 78)
  assert.ok(Math.abs(M.expected(attacker) - 7 * (0.78 + 0.824 + 0.8152)) < 1e-9)
  assert.equal(M.followup(95), 100)
  const events = M.act(s, attack())
  assert.deepEqual(events.map(e => [e.id, e.chance, e.damage]), [
    [1, 78, 0], [2, 78, 6], [1, 98, 7], [2, 78, 0], [1, 78, 7], [2, 98, 6],
  ])
  assert.deepEqual(M.act(backup, attack()), events)
  assert.deepEqual(backup, s)
  assert.ok(M.valid(s))
})

test('mountains block shots, but a ray exactly on a hex edge may use either open side', () => {
  const blocked = duel('archer', 'infantry', { distance: 3, walls: [point(4, 4)] })
  assert.equal(M.preview(blocked, 1, 2), null)
  assert.equal(M.act(blocked, attack()), null)
  assert.deepEqual(M.targets(blocked, 1), [])
  const a = point(4, 5), b = point(6, 5)
  for (const walls of [[point(5, 4)], [point(5, 5)], [point(5, 4), point(5, 5)]]) {
    const s = duel('archer', 'infantry', { walls })
    assert.equal(M.sight(s, a, b), walls.length === 1)
    assert.equal(M.sight(s, b, a), walls.length === 1)
    assert.equal(M.sight(s, a, { ...b, z: 1 }), false)
  }
})

test('AI fires from outside the enemy response radius and closes only far enough for a shot', () => {
  for (const distance of [3, 5]) {
    const s = duel('archer', 'leader', { distance })
    if (distance > 3) {
      const approach = M.ai(s)
      assert.equal(approach.kind, 'move')
      assert.ok(M.act(s, approach))
    }
    const shot = M.ai(s)
    assert.deepEqual(shot, attack())
    assert.equal(M.distance(s.units[0], s.units[1]), 3)
    assert.equal(M.preview(s, shot.id, shot.target, shot.attack).defender, null)
    assert.ok(M.act(s, shot))
    assert.ok(M.valid(s))
  }
})
