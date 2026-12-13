import assert from 'node:assert/strict'
import test from 'node:test'
import '../games/mistvale/campaign.js'
import '../games/mistvale/units.js'
import '../games/mistvale/abilities.js'
import '../games/mistvale/items.js'
import '../games/mistvale/scenarios.js'
import '../games/mistvale/expeditions.js'
import '../games/mistvale/puzzles.js'
import '../games/mistvale/economy.js'
import '../games/mistvale/tactics.js'
import '../games/mistvale/engine.js'

const M = globalThis.MV
const key = p => [p.z ?? 0, p.x, p.y].join(',')
const setup = (seed, options = {}) => M.createExpedition({ mode: 'puzzle', seed, ...options })
function command(s, action) {
  const events = M.act(s, action)
  assert.ok(events, 'Rejected ' + JSON.stringify(action))
  assert.ok(M.valid(JSON.parse(JSON.stringify(s))), 'Invalid save after ' + JSON.stringify(action))
  return events
}
function rejected(s, action) {
  const before = structuredClone(s)
  assert.equal(M.act(s, action), null)
  assert.deepEqual(s, before)
}

test('each of the three realms has its own deterministic seal, clear of all other landmarks', () => {
  const layouts = new Set()
  for (const seed of [0, 1, 999, 3258, 22011, 4294967295]) {
    const s = setup(seed, { mode: 'mixed', sides: 4, size: seed % 3, richness: 3, puzzles: 3 })
    const map = M.mapOf(s)
    const regenerated = M.generate(s.config, 0)
    M.setupPuzzles(regenerated, s.config, 0)
    assert.deepEqual(regenerated.puzzles, map.puzzles)
    const blocked = new Set([
      ...map.spawns, ...map.veterans, ...(map.waves ?? []).flatMap(w => w.spawns),
      ...map.loot, map.treasure, ...map.portals.flatMap(g => [g.a, g.b]),
    ].map(key))
    assert.equal(map.puzzles.length, 4)
    assert.deepEqual(map.puzzles.slice(0, 3).map(p => p.z), [0, 1, 2])
    assert.deepEqual(map.puzzles.map(p => p.kind).sort(), ['lights', 'orbits', 'pipes', 'runes'])
    layouts.add(map.puzzles.map(key).join('/'))
    for (const p of map.puzzles) {
      assert.equal(blocked.has(key(p)), false)
      blocked.add(key(p))
      assert.ok('.rfh'.includes(map.layers[p.z].tiles[p.y][p.x]))
      assert.ok(p.title.zh && p.title.en)
      assert.equal(M.puzzleSolved(s, p.id), false)
    }
  }
  assert.ok(layouts.size >= 5)
})

test('a newly studied board can be resumed, hinted, undone and reset without earning rewards', () => {
  const s = setup(444, { puzzles: 3 })
  const p = M.mapOf(s).puzzles[0]
  const op = (op, data) => ({ kind: 'puzzle', op, puzzle: p.id, ...data })
  rejected(s, op('hint'))
  rejected(s, op('change', { cell: 0 }))
  const gold = s.gold[0]
  for (let i = 0; i < 35 && !s.puzzles[0].active; i++) {
    const events = command(s, M.puzzleAI(s) ?? { kind: 'end' })
    if (s.puzzles[0].active) assert.ok(events.some(e => e.kind === 'discover' && e.puzzle === 0))
  }
  assert.ok(s.puzzles[0].active)
  assert.ok(s.gold[0] >= gold)
  const earned = s.gold[0]
  for (let i = 1; i <= 3; i++) {
    command(s, op('hint'))
    assert.equal(s.puzzles[0].hints, i)
  }
  rejected(s, op('hint'))
  rejected(s, op('solve'))
  rejected(s, op('change', { cell: -1 }))
  rejected(s, op('change', { cell: '0' }))
  const move = M.puzzleNext(p, p.start)
  command(s, op('change', move))
  assert.notDeepEqual(s.puzzles[0].board, p.start)
  command(s, op('undo'))
  assert.deepEqual(s.puzzles[0].board, p.start)
  rejected(s, op('undo'))
  command(s, op('change', move))
  command(s, op('reset'))
  assert.deepEqual(s.puzzles[0].board, p.start)
  assert.equal(s.puzzles[0].steps, 0)
  assert.equal(s.puzzles[0].hints, 3)
  assert.equal(s.gold[0], earned)
})

test('the journal rejects broken boards and the astral lock requires the configured seals', () => {
  const s = setup(23, { puzzles: 3 })
  const shrines = M.mapOf(s).puzzles
  for (const def of shrines) {
    const bad = structuredClone(s)
    bad.puzzles[def.id].board[0] = 99
    assert.equal(M.valid(bad), false)
    const events = []
    M.puzzleArrive(s, { ...def, side: 0, id: 1 }, events)
    M.puzzleArrive(s, { ...def, side: 0, id: 1 }, events)
    assert.equal(events.length, 1)
  }
  for (const p of shrines) {
    if (p.id < 3) {
      assert.equal(M.puzzleUnlocked(s, 3), false)
      rejected(s, { kind: 'puzzle', puzzle: 3, op: 'change', cell: 0 })
    }
    const gold = s.gold[0]
    let last
    for (let i = 0; i < 80 && !M.puzzleSolved(s, p.id); i++) {
      last = M.puzzleAI(s)
      assert.equal(last.puzzle, p.id)
      assert.equal(last.op, 'change')
      const events = command(s, last)
      if (M.puzzleSolved(s, p.id)) assert.ok(events.some(e => e.kind === 'solved' && e.puzzle === p.id))
    }
    assert.ok(M.puzzleSolved(s, p.id))
    assert.equal(s.gold[0], gold + 8)
    rejected(s, last)
  }
  assert.equal(s.phase, 'won')
  assert.equal(M.puzzleCount(s), 4)
})

test('expedition solver reaches shrines with real travel commands across difficulties and chapters', () => {
  for (const seed of [0, 8, 11, 12, 15, 17, 42, 91, 1100, 2147483647]) {
    const required = (seed % 3) + 1
    let s = M.createExpedition({
      mode: 'puzzle', length: 8, seed, difficulty: Math.floor(seed / 2) % 3,
      puzzles: required, size: Math.floor(seed / 4) % 3,
    }, seed % 8)
    let gates = 0
    for (let turn = 0; turn < 200 && s.phase === 'playing'; turn++) {
      const next = M.puzzleAI(s) ?? { kind: 'end' }
      if (next.kind === 'travel') gates++
      command(s, next)
      if (turn === 4) s = JSON.parse(JSON.stringify(s))
    }
    assert.equal(s.phase, 'won', 'seed ' + seed)
    assert.equal(M.realms(M.mapOf(s)).length, required)
    if (required === 1) assert.equal(gates, 0)
    else assert.ok(gates >= required - 1)
    assert.ok(M.puzzleSolved(s, 3))
    assert.equal(M.puzzleCount(s), required + 1)
    assert.equal(M.puzzleAI(s), null)
  }
})

test('mixed expedition scouts leave the lord in the keep and the rest of the army available', () => {
  const s = setup(921, { mode: 'mixed', sides: 3 })
  const scouts = new Set()
  for (let i = 0; i < 30; i++) {
    const action = M.puzzleAI(s)
    if (!action) break
    if (action.id != null) {
      scouts.add(action.id)
      assert.notEqual(s.units.find(u => u.id === action.id).type, 'leader')
    }
    command(s, action)
  }
  assert.ok(scouts.size && scouts.size <= 2)
})
