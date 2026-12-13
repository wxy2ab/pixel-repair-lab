import assert from 'node:assert/strict'
import test from 'node:test'
import '../games/mistvale/units.js'
import '../games/mistvale/campaign.js'
import '../games/mistvale/engine.js'

const M = globalThis.MV
const p = (x, y, z = 0) => ({ x, y, z })
const to = (y, z = 0) => ({ kind: 'move', id: 1, ...p(2, y, z) })
const deep = ['.m.m.', 'mwwwm', 'mwwwm', 'mwwwm', 'mm.mm']
function board(type, rows, { z = 0, blocker, portal } = {}) {
  const w = rows[0].length, h = rows.length
  const layers = [0, 1, 2].map(z => ({ w, h, z, tiles: [...rows] }))
  const spawns = [
    { type, side: 0, ...p(2, 0, z) },
    { type: 'leader', side: 0, ...p(0, 0) },
    { type: 'leader', side: 1, ...p(w - 1, 0) },
  ]
  if (blocker) spawns.push({ type: 'falcon', side: 0, ...blocker })
  const map = {
    w, h, tiles: rows, layers, spawns, portals: portal ? [portal] : [],
    gold: [0, 0], limit: 15, mission: 'commander', recruits: [],
  }
  const s = M.newGame(M.chapters.push(map) - 1, 57)
  assert.ok(M.valid(s))
  return s
}
// Confine a unit to one column, so a missing destination cannot be reached
// another way by going around a water tile or a blocked landing.
const corridor = (type, line, opts) => board(type, Array.from(line, (tile, i) =>
  i ? 'mm' + tile + 'mm' : '.m' + tile + 'm.'), opts)
const play = (s, action) => {
  const result = M.act(s, action)
  assert.ok(result, JSON.stringify(action))
  assert.ok(M.valid(JSON.parse(JSON.stringify(s))))
  return result
}
function next(s) {
  play(s, { kind: 'end' })
  play(s, { kind: 'end' })
}
function unreachable(s, y, z = 0) {
  const before = structuredClone(s)
  assert.ok(!M.moves(s, 1).some(q => M.distance(q, p(2, y, z)) === 0))
  assert.equal(M.act(s, to(y, z)), null)
  assert.deepEqual(s, before)
}

test('a ford costs movement and must be crossed with enough points to land', () => {
  const s = corridor('infantry', '.w.')
  const actor = s.units[0]
  assert.equal(M.waterKind(s, 2, 1), 'shallow')
  assert.equal(M.terrainInfo(s, 2, 1, actor).cost, 3)
  assert.equal(M.terrainInfo(s, 2, 1, actor).transit, true)
  unreachable(s, 1)
  actor.mp = 3
  unreachable(s, 2)
  actor.mp = 4
  assert.equal(M.moves(s, 1)[0].cost, 4)
  const [event] = play(s, to(2))
  assert.deepEqual(event.path, [p(2, 1), p(2, 2)])
  assert.equal(actor.mp, 0)

  const occupied = corridor('infantry', '.w.', { blocker: p(2, 1) })
  unreachable(occupied, 2)
  const blocked = corridor('rider', '.w.', { blocker: p(2, 2) })
  assert.deepEqual(M.moves(blocked, 1), [])
})

test('held water tiles survive reload only for amphibious and hovering units', () => {
  for (const type of ['infantry', 'stag', 'ironwall', 'rider', 'gryphon', 'falcon', 'tempest', 'tidelance', 'turtle']) {
    const s = board(type, deep)
    const u = s.units[0]
    const canHold = ['falcon', 'tempest', 'tidelance', 'turtle'].includes(type)
    assert.equal(M.waterKind(s, 2, 2), 'deep')
    assert.equal(M.canStand(s, p(2, 2), u), canHold, type)
    const imported = structuredClone(s)
    Object.assign(imported.units[0], p(2, 2))
    assert.equal(M.valid(imported), canHold, type)
    if (canHold) {
      play(s, to(2))
      assert.equal(u.mp, M.stats(u).mp - 2)
    } else unreachable(s, 2)
  }
  const onSky = board('siren', deep, { z: 2 })
  assert.equal(M.waterKind(onSky, 2, 2, 2), 'deep')
  play(onSky, to(2, 2))
})

test('flight crosses a deep channel without landing and cannot stop over lava', () => {
  const s = board('gryphon', deep)
  unreachable(s, 2)
  const route = M.moves(s, 1).find(q => q.y === 4)
  assert.equal(route.cost, 4)
  play(s, to(4))
  const cave = corridor('falcon', '.ww.', { z: 1 })
  assert.equal(M.waterKind(cave, 2, 1, 1), 'lava')
  assert.equal(M.terrainInfo(cave, 2, 1, cave.units[0], 1).transit, true)
  unreachable(cave, 1, 1)
  unreachable(cave, 2, 1)
  play(cave, to(3, 1))
  const swimmer = corridor('tidelance', '.ww.', { z: 1 })
  assert.equal(M.terrainInfo(swimmer, 2, 1, swimmer.units[0], 1).cost, Infinity)
  assert.deepEqual(M.moves(swimmer, 1), [])
})

test('AI path estimates distinguish flyers with equal movement but different landing rules', () => {
  const s = board('gryphon', ['.....', ...Array(10).fill('wwwww'), '.....', '.....'])
  const glider = s.units[0]
  glider.x = 1
  const hover = { ...glider, type: 'sunwing', x: 2, id: s.nextId++ }
  hover.hp = M.stats(hover).hp
  hover.mp = M.stats(hover).mp
  s.units.splice(1, 0, hover)
  const foe = s.units.find(u => u.side)
  Object.assign(foe, p(2, 12))
  assert.equal(glider.mp, hover.mp)
  assert.ok(M.valid(s))
  assert.equal(M.pursue(s, glider, foe), null)
  for (let i = 0; i < 2; i++) {
    const step = M.ai(s)
    assert.equal(step.kind, 'move')
    assert.equal(step.id, hover.id)
    assert.ok(M.distance(step, foe) < M.distance(hover, foe))
    assert.equal(M.waterKind(s, step.x, step.y), 'deep')
    s.units.reverse()
  }
})

test('a reverse path excludes impossible crossings and waits for a full turn at the bank', () => {
  const goal = p(2, 3)
  for (const type of ['infantry', 'archer', 'ironwall']) {
    const s = corridor(type, '.ww.')
    const u = s.units[0]
    assert.equal(M.routes(s, u, [goal], true).has(M.villageKey(u)), false)
    assert.equal(M.pursue(s, u, goal), null)
  }
  const stag = corridor('stag', '.ww.')
  assert.equal(M.moves(stag, 1).find(dest => dest.y === 3).cost, 5)
  play(stag, M.pursue(stag, stag.units[0], goal))

  const s = corridor('infantry', '..wf')
  const u = s.units[0]
  const stop = M.pursue(s, u, goal)
  assert.deepEqual(stop, to(1))
  play(s, stop)
  assert.equal(u.mp, 4)
  assert.equal(M.pursue(s, u, goal), null)
  next(s)
  assert.equal(M.moves(s, 1).find(q => q.y === 3).cost, 5)
  play(s, M.pursue(s, u, goal))
  assert.equal(M.distance(u, goal), 0)
})

test('AI rests on an island when the cheaper direct crossing is too long for one turn', () => {
  const rows = ['.m.m.', ...Array(8).fill('mmwmm'), 'mm.mm', 'mm.mm']
  rows[5] = 'mmw.m'
  const s = board('rider', rows), rider = s.units[0], enemy = s.units[2]
  Object.assign(enemy, p(2, 10))
  // The island detour costs one extra step. Both routes share water hexes,
  // so keeping just the cheapest path to each hex loses the only valid route.
  const field = M.routes(s, rider, [enemy], true)
  assert.equal(field.get(M.villageKey(rider))?.cost, 11)
  const island = { kind: 'move', id: rider.id, ...p(3, 5) }
  assert.deepEqual(M.pursue(s, rider, enemy), island)
  assert.deepEqual(M.ai(s), island)
  play(s, island)
  next(s)
  const approach = M.ai(s)
  assert.deepEqual(approach, to(9))
  play(s, approach)
  assert.ok(M.targets(s, rider.id).includes(enemy.id))
})

test('multi-turn pursuit chooses a legal bridge detour and captures the destination village', () => {
  const s = board('ironwall', ['........', '........', 'wwwwwbww', 'wwwwwbww', '........', '..v.....'])
  const u = s.units[0], goal = p(2, 5), trail = []
  assert.equal(M.terrainInfo(s, 2, 2, u).cost, Infinity)
  for (let turn = 0; turn < 5; turn++) {
    const action = M.pursue(s, u, goal)
    assert.equal(action?.kind, 'move')
    const [event] = play(s, action)
    trail.push(...event.path)
    if (!M.distance(u, goal)) break
    next(s)
  }
  assert.equal(M.distance(u, goal), 0)
  const tiles = trail.map(q => M.atLayer(s, q.z).tiles[q.y][q.x])
  assert.ok(!tiles.includes('w'))
  assert.equal(tiles.filter(code => code === 'b').length, 2)
  assert.equal(s.villages['2,5'], 0)
  assert.equal(u.mp, 0)
})

test('cross-layer pursuit issues travel before flight and rechecks the destination', () => {
  const portal = { kind: 'cave', a: p(2, 0), b: p(2, 0, 1) }
  const s = corridor('rider', '.ww.', { portal })
  const u = s.units[0], goal = p(2, 3, 1)
  unreachable(s, 3, 1)
  const travel = M.pursue(s, u, goal)
  assert.deepEqual(travel, { kind: 'travel', id: 1 })
  play(s, travel)
  assert.equal(u.z, 1)
  assert.equal(u.mp, M.stats(u).mp - 1)
  const [event] = play(s, M.pursue(s, u, goal))
  assert.deepEqual(event.path, [p(2, 1, 1), p(2, 2, 1), goal])

  const badExit = { ...portal, b: p(2, 1, 1) }
  const denied = corridor('rider', '.ww.', { portal: badExit })
  assert.equal(M.portalAt(denied, denied.units[0]).can, false)
  assert.equal(M.act(denied, travel), null)
})
