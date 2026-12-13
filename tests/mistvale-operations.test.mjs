import assert from 'node:assert/strict'
import test from 'node:test'
import '../games/mistvale/campaign.js'
import '../games/mistvale/units.js'
import '../games/mistvale/creatures.js'
import '../games/mistvale/abilities.js'
import '../games/mistvale/items.js'
import '../games/mistvale/scenarios.js'
import '../games/mistvale/economy.js'
import '../games/mistvale/tactics.js'
import '../games/mistvale/engine.js'
import '../games/mistvale/operations.js'
import '../games/mistvale/wild.js'

const M = globalThis.MV
const start = chapter => M.newGame(chapter - 1, 2026)
const marks = s => M.mapOf(s).landmarks
const troops = (s, side = 0) => s.units.filter(u => u.side === side && !u.guard && u.type !== 'leader')
const pos = ({ x, y, z = 0 }) => ({ x, y, z })
const same = (a, b) => M.distance(a, b) === 0
const clone = s => JSON.parse(JSON.stringify(s))
function act(s, action) {
  const events = M.act(s, action)
  assert.ok(events, 'Illegal command ' + JSON.stringify(action))
  assert.ok(M.valid(clone(s)), 'Invalid save after ' + JSON.stringify(action))
  return events
}
const end = s => act(s, { kind: 'end' })
function nextRound(s) {
  assert.equal(s.side, 0)
  end(s)
  return end(s)
}
function won(s) {
  assert.equal(s.phase, 'won')
  assert.equal(s.reason, M.mapOf(s).mission)
  const { current, required } = M.progress(s)
  assert.equal(current, required)
  assert.equal(M.act(s, { kind: 'end' }), null)
}

// Stage a unit one hex away. Only normal movement, combat and construction
// commands can change objective progress or the owner of a settlement.
function approach(s, u, target) {
  const p = M.neighbors(target.x, target.y, target.z).find(q =>
    /^[.hrfbc]$/.test(M.atLayer(s, q.z).tiles[q.y]?.[q.x] ?? '') &&
    !s.units.some(v => v !== u && same(v, q)) && !M.wildAt(s, q) &&
    !marks(s).some(mark => same(mark, q)) && M.canStand(s, q, u))
  assert.ok(p, 'No approach to ' + M.villageKey(target))
  Object.assign(u, pos(p))
  assert.ok(M.valid(s))
}
function move(s, u, p) {
  return act(s, { kind: 'move', id: u.id, ...pos(p) })
}
function enter(s, u, p) {
  approach(s, u, p)
  return move(s, u, p)
}
function stepOff(s, u) {
  const step = M.moves(s, u.id).find(p => M.distance(p, u) === 1 &&
    !marks(s).some(q => same(p, q)) && M.atLayer(s, p.z).tiles[p.y][p.x] !== 'v')
  assert.ok(step)
  move(s, u, step)
}
function defeat(s, attacker, target) {
  target.hp = 1
  approach(s, attacker, target)
  const events = act(s, { kind: 'attack', id: attacker.id, target: target.id })
  assert.ok(events.some(e => e.kind === 'death' && e.id === target.id))
  return events
}

test('courier posts require the same runner in order and the letter is lost on death', () => {
  const s = start(4), [runner, other, replacement] = troops(s)
  const [first, second, third] = marks(s)
  enter(s, runner, first)
  assert.deepEqual(s.dispatch, { step: 1, carrier: runner.id })
  enter(s, other, second)
  assert.deepEqual(s.dispatch, { step: 1, carrier: runner.id })
  stepOff(s, other)
  enter(s, runner, third)
  assert.equal(s.dispatch.step, 1)
  enter(s, runner, second)
  assert.equal(s.dispatch.step, 2)
  end(s)
  const events = defeat(s, troops(s, 1)[0], runner)
  assert.ok(events.some(e => e.op === 'lost' && e.id === runner.id))
  assert.deepEqual(s.dispatch, { step: 0, carrier: 0 })
  end(s)
  enter(s, other, third)
  assert.equal(s.dispatch.step, 0)
  stepOff(s, other)
  for (const [i, p] of marks(s).entries()) {
    const letter = enter(s, replacement, p).find(e => e.op === 'letter')
    assert.equal(letter.index, i)
    assert.deepEqual(s.dispatch, { step: i + 1, carrier: replacement.id })
  }
  won(s)
})

test('foundry requires two settlements, three buildings still held and a level-three capital', () => {
  const s = start(6), [a, b, c] = troops(s)
  const [one, two] = marks(s)
  s.gold[0] = 200
  for (const resource of Object.keys(M.ecoStock(s))) M.ecoStock(s)[resource] = 60
  const invest = (op, type) => act(s, { kind: 'economy', op, type })
  enter(s, a, one)
  for (const type of ['mill', 'quarry', 'forge']) {
    invest('build', type)
    nextRound(s)
  }
  invest('capital', 'citadel')
  nextRound(s)
  assert.deepEqual(M.progress(s), { current: 5, required: 7 })
  const both = clone(s)
  enter(both, troops(both)[1], two)
  assert.equal(both.phase, 'playing')
  assert.equal(M.progress(both).current, 6)
  act(both, { kind: 'economy', op: 'capital', type: 'citadel' })
  won(both)

  invest('capital', 'citadel')
  assert.equal(M.capitalLevel(s), 3)
  assert.equal(s.phase, 'playing')
  assert.equal(M.progress(s).current, 6)
  const plot = M.ecoMarkers(s).find(p => p.kind === 'building' && !s.units.some(u => same(u, p)))
  end(s)
  const invader = troops(s, 1)[0]
  enter(s, invader, plot)
  assert.equal(M.ecoCount(s, 0), 2)
  stepOff(s, invader)
  end(s)
  enter(s, b, two)
  assert.equal(M.progress(s).current, 6)
  assert.equal(s.phase, 'playing')
  enter(s, c, plot)
  won(s)
})

test('all five bells toggle their neighbours on each entry and the shortest plan solves the board', () => {
  const masks = [3, 7, 14, 28, 24]
  for (const [i, mask] of masks.entries()) {
    const s = start(7), u = troops(s)[0], p = marks(s)[i]
    assert.equal(s.bells, 10)
    const events = enter(s, u, p)
    assert.ok(events.some(e => e.op === 'bell' && e.index === i))
    assert.equal(s.bells, 10 ^ mask)
    nextRound(s)
    assert.equal(s.bells, 10 ^ mask)
    stepOff(s, u)
    move(s, u, p)
    assert.equal(s.bells, 10)
  }
  const s = start(7), plan = M.ringPlan(s.bells)
  assert.deepEqual(plan, [1, 2, 3])
  for (const [i, bell] of plan.entries()) enter(s, troops(s)[i], marks(s)[bell])
  assert.equal(s.bells, 31)
  assert.deepEqual(M.ringPlan(s.bells), [])
  won(s)
})

test('the sky chord needs two complete rounds and resets immediately when a plinth is vacated', () => {
  const s = start(8), team = troops(s)
  for (const [i, p] of marks(s).entries()) enter(s, team[i], p)
  assert.equal(s.resonance, 0)
  end(s)
  assert.equal(s.resonance, 0)
  assert.ok(end(s).some(e => e.op === 'sustain' && e.rounds === 1))
  stepOff(s, team[0])
  assert.equal(s.resonance, 0)
  move(s, team[0], marks(s)[0])
  nextRound(s)
  assert.equal(s.phase, 'playing')
  assert.equal(s.resonance, 1)
  assert.ok(nextRound(s).some(e => e.op === 'sustain' && e.rounds === 2))
  won(s)
})

test('the dusk wall checks each village separately on rounds four, seven and ten', () => {
  for (let mask = 0; mask < 8; mask++) {
    const s = start(11), team = troops(s)
    for (const [i, p] of marks(s).entries()) if (mask & (1 << i)) enter(s, team[i], p)
    const waves = M.mapOf(s).waves
    const friendly = waves.filter(w => w.requires !== undefined)
    assert.deepEqual(friendly.map(w => [w.round, w.requires]), [[4, 0], [7, 1], [10, 2]])
    while (s.round < 10) {
      const events = nextRound(s)
      const arrivals = events.filter(e => e.kind === 'recruit').map(e => s.units.find(u => u.id === e.id))
      const expected = waves.filter(w => w.round === s.round &&
        (w.requires === undefined || mask & (1 << w.requires))).flatMap(w => w.spawns)
      const describe = u => [u.side, u.type, M.villageKey(u)]
      assert.deepEqual(arrivals.map(describe), expected.map(describe), 'Ownership ' + mask + ', round ' + s.round)
      assert.ok(arrivals.filter(u => !u.side).every(u => !u.acted && u.mp > 0))
    }
  }
})

test('eclipse accepts the seals and commander in either order and ends ambushes when the commander falls', () => {
  for (const commanderFirst of [false, true]) {
    const s = start(12), [a, b, fighter] = troops(s)
    const [under, sky] = marks(s)
    const commander = s.units.find(u => u.side && u.type === 'leader')
    if (commanderFirst) defeat(s, fighter, commander)
    else {
      enter(s, a, under)
      enter(s, b, sky)
      assert.equal(s.seals, 3)
    }
    assert.equal(M.landmarkDone(s, 2), commanderFirst)
    assert.equal(s.phase, 'playing')
    const [wave] = M.mapOf(s).waves
    let events
    while (s.round < wave.round) events = nextRound(s)
    assert.equal(events.filter(e => e.kind === 'recruit').length, commanderFirst ? 0 : wave.spawns.length)
    if (commanderFirst) {
      enter(s, b, sky)
      assert.equal(s.seals, 2)
      assert.equal(s.phase, 'playing')
      enter(s, a, under)
    } else defeat(s, fighter, commander)
    won(s)
  }
})

test('save validation rejects missing, foreign, impossible and prematurely complete objective states', () => {
  for (const [chapter, field, corrupt] of [
    [4, 'dispatch', [null, { step: 1, carrier: 0 }, { step: 1, carrier: 999 }, { step: 4, carrier: 1 }]],
    [6, 'eco', [null]],
    [7, 'bells', [-1, 1, 10.5, 31, 32]],
    [8, 'resonance', [-1, 1, 2, 3]],
    [12, 'seals', [-1, 1.5, 4]],
  ]) {
    const s = start(chapter)
    assert.ok(M.valid(s))
    for (const value of [undefined, ...corrupt]) assert.equal(M.valid({ ...s, [field]: value }), false)
    assert.equal(M.valid({ ...s, phase: 'won', reason: M.mapOf(s).mission }), false)
    if (field !== 'eco') assert.equal(M.valid({ ...start(11), [field]: s[field] }), false)
  }
  const s = start(4)
  assert.equal(M.valid({ ...s, dispatch: { step: 1, carrier: troops(s, 1)[0].id } }), false)
})
