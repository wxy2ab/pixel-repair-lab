import assert from 'node:assert/strict'
import test from 'node:test'
import '../games/mistvale/atlas-v2.js'
import '../games/mistvale/units.js'
import '../games/mistvale/abilities.js'
import '../games/mistvale/campaign.js'
import '../games/mistvale/engine.js'
import '../games/mistvale/operations.js'

const M = globalThis.MV
const get = (s, type, side = 0) => s.units.find(u => u.side === side && u.type === type)
const roundTrip = s => JSON.parse(JSON.stringify(s))
function action(s, command) {
  const events = M.act(s, command)
  assert.ok(events, 'Unexpected rejection of ' + JSON.stringify(command))
  assert.ok(M.valid(roundTrip(s)), 'Save should load after ' + JSON.stringify(command))
  return events
}
const end = s => action(s, { kind: 'end' })
const move = (s, u, x, y) => action(s, { kind: 'move', id: u.id, x, y })
const attack = (a, b, index = 0) => ({ kind: 'attack', id: a.id, target: b.id, attack: index })

test('both column parities have reciprocal neighbors and costed paths cannot cross blocked cells', () => {
  const s = M.newGame(0, 7)
  for (const x of [3, 4]) {
    const p = { x, y: 5 }
    const around = M.neighbors(p.x, p.y)
    assert.equal(new Set(around.map(q => q.x + ',' + q.y)).size, 6)
    for (const q of around) {
      assert.equal(M.distance(p, q), 1)
      assert.ok(M.neighbors(q.x, q.y).some(r => r.x === p.x && r.y === p.y))
    }
  }
  for (const u of s.units.filter(u => !u.side)) {
    for (const target of M.moves(s, u.id)) {
      let prev = u, spent = 0
      for (const step of target.path) {
        assert.equal(M.distance(prev, step), 1)
        assert.ok(!s.units.some(other => M.distance(step, other) === 0))
        spent += M.terrainInfo(s, step.x, step.y, u).cost
        prev = step
      }
      assert.equal(M.distance(target, prev), 0)
      assert.equal(spent, target.cost)
      assert.ok(spent <= u.mp)
    }
  }
  assert.equal(M.terrainInfo(s, 0, 0).cost, Infinity)
  assert.equal(M.terrainInfo(s, 7, 0).cost, 3)
  assert.equal(M.terrainInfo(s, 7, 0, { type: 'rider' }).cost, 1)
  assert.equal(M.terrainInfo(s, 3, 0, get(s, 'archer')).defense, 60)
  const guard = get(s, 'infantry')
  assert.equal(M.moves(s, guard.id).find(m => m.x === 8 && m.y === 6).cost, 4)
})

test('preview and illegal commands leave the board and RNG untouched; resumed strikes agree exactly', () => {
  const s = M.newGame(0, 5)
  const a = get(s, 'infantry'), b = get(s, 'infantry', 1)
  move(s, a, 8, 6)
  const saved = roundTrip(s)
  assert.equal(M.preview(s, a.id, b.id).attacker.chance, 87)
  for (const command of [
    attack(b, a), attack(a, b, 2), attack(a, a), { kind: 'move', id: a.id, x: b.x, y: b.y },
    { kind: 'move', id: a.id, x: 0, y: 0 }, { kind: 'promote', id: a.id, branch: 1 },
    { kind: 'recruit', type: 'leader', ...M.recruitCells(s)[0] },
  ]) assert.equal(M.act(s, command), null)
  assert.deepEqual(s, saved)
  const strikes = action(s, attack(a, b))
  assert.deepEqual(strikes.map(e => e.id), [a.id, b.id, a.id, b.id, a.id, b.id])
  // The attacking infantry is on a bridge, so its return damage is reduced.
  assert.deepEqual(strikes.map(e => e.damage), [7, 5, 7, 5, 11, 5])
  assert.deepEqual(strikes.filter(e => e.impact).map(e => [e.id,e.impact]), [[a.id,'crit']])
  assert.deepEqual(action(saved, attack(a, b)), strikes)
  assert.deepEqual(saved, s)
  assert.equal(M.act(s, attack(a, b)), null)
  assert.equal(a.mp, 0)
  assert.equal(a.xp, 4)
  assert.equal(b.xp, 2)
})

test('attack type, time of day, death and promotion affect the next legal actions', () => {
  const s = M.newGame(0, 1)
  const a = get(s, 'archer'), b = get(s, 'infantry', 1)
  Object.assign(a, { x: 8, y: 6 })
  for (const [round, damage, counter] of [[1, 6, 6], [2, 8, 6], [3, 6, 6], [4, 6, 8]]) {
    s.round = round
    const ranged = M.preview(s, a.id, b.id)
    assert.equal(ranged.attacker.damage, damage)
    assert.equal(ranged.defender, null)
    assert.equal(M.preview(s, a.id, b.id, 1).defender.damage, counter)
  }
  b.hp = 1
  const events = action(s, attack(a, b))
  assert.deepEqual(events.map(e => e.kind), ['strike', 'death'])
  assert.ok(!s.units.includes(b))
  assert.ok(M.promotable(a))
  const second = roundTrip(s)
  for (const [state, branch] of [[s, 1], [second, 2]]) {
    const unit = get(state, 'archer')
    action(state, { kind: 'promote', id: unit.id, branch })
    assert.equal(unit.hp, M.stats(unit).hp)
    assert.equal(unit.acted, true)
    assert.equal(M.promotable(unit), false)
    assert.equal(M.act(state, { kind: 'promote', id: unit.id, branch }), null)
  }
  assert.notEqual(M.stats(a).mp, M.stats(get(second, 'archer')).mp)
})

test('recruitment pays the actual price; only the next friendly turn refreshes and heals', () => {
  const s = M.newGame(0, 1)
  const archer = get(s, 'archer'), guard = get(s, 'infantry')
  const cell = M.recruitCells(s)[0]
  action(s, { kind: 'recruit', type: 'infantry', ...cell })
  const recruit = s.units.at(-1)
  assert.equal(s.gold[0], 2)
  assert.deepEqual(M.moves(s, recruit.id), [])
  assert.equal(M.act(s, { kind: 'recruit', type: 'infantry', ...M.recruitCells(s)[0] }), null)
  assert.equal(move(s, archer, 4, 2).at(-1).kind, 'capture')
  assert.equal(archer.mp, 0)
  guard.hp -= 10
  archer.hp -= 10
  end(s)
  assert.ok(recruit.acted)
  assert.equal(s.round, 1)
  assert.equal(s.gold[0], 2)
  end(s)
  assert.equal(s.round, 2)
  assert.equal(s.gold[0], 8)
  assert.equal(recruit.acted, false)
  assert.equal(recruit.mp, M.stats(recruit).mp)
  assert.equal(archer.hp, M.stats(archer).hp - 2)
  assert.equal(guard.hp, M.stats(guard).hp - 5)
})

test('last-turn village control takes priority over timeout; an occupied keep or dead lord ends immediately', () => {
  for (const both of [true, false]) {
    const s = M.newGame(0, 1)
    s.round = M.chapters[0].limit
    s.villages['4,2'] = 0
    if (both) s.villages['10,6'] = 0
    end(s)
    assert.equal(s.phase, 'playing')
    end(s)
    assert.equal(s.reason, both ? 'villages' : 'timeout')
    assert.equal(M.act(s, { kind: 'end' }), null)
    assert.equal(M.ai(s), null)
  }
  const siege = M.newGame(1, 1)
  const lord = get(siege, 'leader')
  const keep = { x: lord.x, y: lord.y }
  const free = M.recruitCells(siege)
  move(siege, lord, free[0].x, free[0].y)
  const raider = get(siege, 'rider', 1)
  Object.assign(raider, free[1])
  end(siege)
  move(siege, raider, keep.x, keep.y)
  assert.equal(siege.reason, 'fort')
  const battle = M.newGame(0, 1)
  const regent = get(battle, 'leader')
  regent.hp = 1
  const foe = get(battle, 'infantry', 1)
  Object.assign(foe, M.recruitCells(battle)[0])
  end(battle)
  action(battle, attack(foe, regent))
  assert.equal(battle.reason, 'leader')
})

test('malformed save files are rejected before they reach map, profile or render lookups', () => {
  for (const value of [null, {}, [], 1, 'old save']) assert.equal(M.valid(value), false)
  for (const edit of [
    s => s.chapter = 99, s => s.rng = -1, s => s.rng = 1.5, s => s.round = 0,
    s => s.gold[0] = -1, s => s.villages['0,0'] = 1, s => s.units[0].x = -1,
    s => s.units[0].id = s.units[1].id, s => s.units[0].type = '__proto__',
    s => s.units[0].branch = 4, s => s.units[0].hp = 0, s => s.phase = 'won',
  ]) {
    const state = M.newGame(0, 123)
    edit(state)
    assert.equal(M.valid(state), false)
  }
})

test('old surface saves remain valid and layers separate occupants, attacks, healing and moves', () => {
  const s = M.oldFord(1, 2026)
  s.units = s.units.filter(u => !u.z)
  for (const u of s.units) delete u.z
  assert.ok(M.valid(roundTrip(s)))
  const scout = get(s, 'archer'), ally = get(s, 'infantry'), foe = get(s, 'infantry', 1)
  const link = M.previousChapters[0].portals.find(p => p.kind === 'cave')
  Object.assign(scout, link.b)
  Object.assign(ally, { x: scout.x, y: scout.y })
  Object.assign(foe, { x: scout.x + 1, y: scout.y })
  assert.ok(M.valid(s))
  assert.equal(M.distance(ally, scout), Infinity)
  assert.equal(M.targets(s, scout.id).length, 0)
  assert.equal(M.act(s, attack(scout, foe)), null)
  const [destination] = M.moves(s, scout.id)
  assert.equal(destination.z, 1)
  assert.ok(destination.path.every(step => step.z === 1))
  assert.equal(M.act(s, { kind: 'move', id: scout.id, ...destination, z: 2 }), null)
  const priest = get(s, 'priest')
  Object.assign(priest, { x: scout.x, y: scout.y - 1 })
  scout.hp -= 8
  end(s)
  end(s)
  assert.equal(scout.hp, M.stats(scout).hp - 8)
  move(s, scout, destination.x, destination.y)
  assert.equal(scout.z, 1)
})

test('caves cost one move, wind lifts leave an attack and rifts exhaust the unit', () => {
  for (const { kind, a, b } of M.previousChapters[0].portals) {
    const s = M.oldFord(1, 1)
    const ranger = get(s, 'archer'), foe = get(s, 'infantry', 1)
    const start = { ...foe }
    Object.assign(ranger, a)
    const travel = { kind: 'travel', id: ranger.id }
    const mp = ranger.mp
    assert.deepEqual(M.portalAt(s, ranger), { kind, to: b, can: true })
    Object.assign(foe, b)
    assert.equal(M.portalAt(s, ranger).can, false)
    assert.equal(M.act(s, travel), null)
    Object.assign(foe, start)
    ranger.mp = 0
    assert.equal(M.act(s, travel), null)
    ranger.mp = mp
    const event = action(s, travel)[0]
    assert.deepEqual(event, { kind: 'travel', id: ranger.id, from: a, to: b, portal: kind })
    assert.equal(ranger.mp, kind === 'cave' ? mp - 1 : 0)
    assert.equal(ranger.acted, kind === 'rift')
    assert.deepEqual(M.portalAt(s, ranger).to, a)
    const adjacent = M.neighbors(b.x, b.y, b.z).find(q =>
      M.terrainInfo(s, q.x, q.y, ranger).cost < Infinity && !s.units.some(u => M.distance(q, u) === 0))
    Object.assign(foe, adjacent)
    assert.equal(M.targets(s, ranger.id).includes(foe.id), kind !== 'rift')
    if (kind !== 'cave') {
      assert.equal(M.act(s, travel), null)
      end(s)
      end(s)
    }
    action(s, travel)
    assert.equal(M.distance(a, ranger), 0)
  }
})

test('allied terrain affinities and movement caps after promotion survive saves', () => {
  const s = M.newGame(0, 7)
  for (const [type, x, defense] of [['groveblade', 3, 60], ['miner', 1, 55], ['tidelance', 7, 20], ['falcon', 7, 30]]) {
    assert.deepEqual(M.terrainInfo(s, x, 0, { type }), { cost: 1, defense })
  }
  assert.equal(M.terrainInfo(s, 0, 0, { type: 'falcon' }).cost, Infinity)
  const unit = get(s, 'infantry')
  for (const type of M.clanUnits) {
    unit.type = type
    unit.branch = 0
    const base = M.stats(unit)
    Object.assign(unit, { hp: base.hp, mp: base.mp, xp: base.xp })
    for (const branch of [1, 2]) {
      const copy = roundTrip(s)
      action(copy, { kind: 'promote', id: unit.id, branch })
      const elite = copy.units.find(u => u.id === unit.id)
      assert.equal(elite.branch, branch)
      assert.equal(elite.mp, Math.min(base.mp, M.stats(elite).mp))
    }
  }
})

test('guards stay near home and enemy recruitment uses the keep and roster in its own realm', () => {
  const s = M.newGame(0, 1)
  s.units = s.units.filter(u => !u.side || u.guard)
  end(s)
  for (const guard of s.units.filter(u => u.guard)) {
    assert.ok(M.moves(s, guard.id).every(m => m.path.every(p => M.distance(p, guard.guard) <= 3)))
  }
  assert.equal(M.ai(s).kind, 'end')
  const chapter = M.chapters.findIndex(m => m.spawns.some(u => u.side && u.type === 'leader' && u.z))
  const invasion = M.newGame(chapter, 2026)
  const commander = get(invasion, 'leader', 1)
  end(invasion)
  const cells = M.recruitCells(invasion)
  assert.ok(cells.length && cells.every(p => p.z === commander.z && M.distance(commander, p) === 1))
  assert.deepEqual(M.recruitTypes(invasion), M.chapters[chapter].enemies)
  const type = M.recruitTypes(invasion)[0]
  invasion.gold[1] = M.stats({ type, side: 1 }).cost
  assert.equal(M.act(invasion, { kind: 'recruit', type, ...cells[0], z: 0 }), null)
  action(invasion, { kind: 'recruit', type, ...cells[0] })
  assert.equal(invasion.units.at(-1).z, commander.z)
  assert.equal(invasion.gold[1], 0)
})

test('the AI follows a remote commander through the cave, attacks and never returns in a loop', () => {
  const s = M.newGame(2, 2026, [], undefined, undefined, undefined, 1, 2)
  const { a, b } = M.mapOf(s).portals.find(p => p.kind === 'cave')
  const ranger = get(s, 'archer'), commander = get(s, 'leader', 1)
  s.units = s.units.filter(u => u.type === 'leader' || u === ranger)
  s.gold[0] = 0
  Object.assign(ranger, a)
  Object.assign(commander, M.neighbors(b.x, b.y, b.z).find(p => M.atLayer(s, p.z).tiles[p.y][p.x] === 'r'))
  const first = M.ai(s)
  assert.deepEqual(first, { kind: 'travel', id: ranger.id })
  action(s, first)
  const follow = M.ai(s)
  assert.equal(follow.kind, 'attack')
  assert.equal(follow.target, commander.id)
  action(s, follow)
  assert.equal(M.ai(s).kind, 'end')
})

test('beacons must all be held across layers, with canonical ownership keys', () => {
  const chapter = M.chapters.findIndex(m => m.mission === 'beacons')
  const s = M.newGame(chapter, 1)
  const [surface, cave, sky] = M.chapters[chapter].beacons
  assert.equal(M.villageKey(surface), surface.x + ',' + surface.y)
  for (const p of [cave, sky]) assert.equal(M.villageKey(p), p.z + ':' + p.x + ',' + p.y)
  const invalid = roundTrip(s)
  invalid.villages['0:' + M.villageKey(surface)] = 0
  assert.equal(M.valid(invalid), false)
  const corrupt = roundTrip(s)
  corrupt.units[0].z = 3
  assert.equal(M.valid(corrupt), false)
  s.villages[M.villageKey(surface)] = s.villages[M.villageKey(cave)] = 0
  s.villages[M.villageKey(sky)] = 1
  s.units = s.units.filter(u => M.distance(u, sky))
  end(s)
  end(s)
  assert.equal(s.phase, 'playing')
  assert.deepEqual(M.progress(s), { current: 2, required: 3 })
  s.villages[M.villageKey(sky)] = 0
  end(s)
  assert.equal(s.phase, 'playing')
  end(s)
  assert.equal(s.navigation, 1)
  assert.equal(s.phase, 'playing')
  assert.equal(M.valid({ ...s, navigation: 2 }), false)
  s.villages[M.villageKey(sky)] = 1
  M.operationAfter(s, {kind: "move"}, [])
  assert.equal(s.navigation, 0)
  end(s)
  end(s)
  s.villages[M.villageKey(sky)] = 0
  for (let i = 0; i < 4; i++) end(s)
  assert.equal(s.reason, 'beacons')
  assert.deepEqual(M.progress(s), { current: 3, required: 3 })
})
