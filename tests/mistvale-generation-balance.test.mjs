import test from 'node:test'
import assert from 'node:assert/strict'

for (const name of ['campaign','units','creatures','abilities','heroes','studies','items','scenarios',
  'expeditions','puzzles','economy','tactics','engine','operations','wild','missions','stories','library'])
  await import('../games/mistvale/' + name + '.js')

const M = globalThis.MV
const key = M.villageKey
const sample = seed => ({
  seed, mode: ['war', 'mixed', 'city', 'puzzle'][seed % 4], size: seed % 3,
  sides: 2 + Math.floor(seed / 3) % 3, difficulty: Math.floor(seed / 9) % 3,
  richness: 1 + Math.floor(seed / 27) % 3, race: [0, 2, 3, 4, 5][seed % 5], puzzles: 3,
})

// A land-only unit must be able to get there without a flying hire, ford or
// equipment. Ignore temporary occupants, but never cross water, lava or peaks.
function walk(map) {
  const portals = new Map(map.portals.flatMap(({ a, b }) => [[key(a), b], [key(b), a]]))
  const queue = [map.spawns.find(p => p.type === 'leader' && !p.side)], reached = new Set()
  for (const p of queue) {
    const t = map.layers[p.z].tiles[p.y]?.[p.x]
    if (!t || 'mw'.includes(t) || reached.has(key(p))) continue
    reached.add(key(p))
    queue.push(...M.neighbors(p.x, p.y, p.z))
    if (portals.has(key(p))) queue.push(portals.get(key(p)))
  }
  return reached
}

test('no dry island can strand a puzzle, treasure, resource or replenishment slot', () => {
  // These seeds previously put a clearing, lanterns, a crown, a wood source
  // and a fire prism respectively behind water or lava.
  const seeds = [0, 1409, 1572, 1833, 2405, ...Array.from({ length: 60 }, (_, i) => i + 1)]
  for (const seed of seeds) {
    const s = M.createExpedition(sample(seed))
    assert.ok(M.valid(s), String(seed))
    const map = M.mapOf(s)
    assert.equal(map, M.mapOf({ config: s.config, chapter: s.chapter }))
    const reached = walk(map)
    const sites = [...map.spawns, ...map.veterans, ...map.loot, map.treasure,
      ...(map.puzzles ?? []), ...(map.economy?.sources ?? []), ...(map.economy?.plots ?? []),
      ...(map.economy?.clearings ?? []), ...(s.eco?.caches ?? [])]
    for (const p of sites) assert.ok(reached.has(key(p)), seed + ' ' + key(p))
    const dry = map.layers.flatMap(layer => layer.tiles).join('').replace(/[mw]/g, '')
    assert.equal(reached.size, dry.length, String(seed))
  }
})

test('unversioned saves retain the exact original map and cannot replace the new preview in cache', () => {
  const s = M.createExpedition(sample(0))
  assert.equal(s.generator, 2)
  const preview = M.mapOf(s)
  delete s.generator
  const original = M.mapOf(s)
  assert.notEqual(original, preview)
  assert.deepEqual(original.gold, [45, 8])
  assert.ok(!walk(original).has('1:6,9'))
  assert.ok(walk(preview).has('1:6,9'))
  // On this map no reservations move. A new bridge joins two dry patches.
  assert.deepEqual(preview.economy, original.economy)
  assert.deepEqual(preview.spawns, original.spawns)
  s.gold = [...original.gold]
  assert.ok(M.valid(structuredClone(s)))
  assert.equal(M.mapOf(structuredClone(s)), original)
  assert.equal(M.mapOf({ chapter: 0, config: s.config }), preview)
  s.generator = 3
  assert.equal(M.valid(s), false)

  const config = M.scenario(sample(1409))
  const old = M.mapOf({ config, chapter: 0, units: [] })
  const shrine = old.puzzles[1]
  assert.deepEqual([shrine.kind, shrine.x, shrine.y, shrine.z, old.limit], ['lights',21,7,1,40])
  assert.ok(!walk(old).has(key(shrine)))
  assert.ok(walk(M.mapOf({ config, chapter: 0 })).has(key(shrine)))
})

test('compact multi-army deployments leave every stronghold ten hexes and six ramparts', () => {
  for (const sides of [3, 4]) for (let seed = 0; seed < 28; seed++) {
    const map = M.generate(M.scenario({ seed, mode: 'war', size: 0, sides, difficulty: 2 }))
    const lords = map.spawns.filter(p => p.type === 'leader')
    for (const lord of lords) {
      const walls = M.neighbors(lord.x, lord.y, 0)
      assert.ok(walls.every(p => map.tiles[p.y]?.[p.x] === 'c'))
      assert.ok(walls.some(p => !map.spawns.some(unit => key(unit) === key(p))))
      for (const other of lords) if (other !== lord)
        assert.ok(M.distance(lord, other) >= 10, sides + ' armies, seed ' + seed)
    }
  }
})

test('difficulty, enemy count, elimination and projects each affect the appropriate part of the budget', () => {
  const map = settings => M.generate(M.scenario({ seed: 101, size: 1, mode: 'war', sides: 2, ...settings }))
  const [easy, standard, hard] = [0, 1, 2].map(difficulty => map({ difficulty }))
  assert.ok(easy.gold[0] > standard.gold[0] && standard.gold[0] > hard.gold[0])
  assert.ok(easy.gold[1] < standard.gold[1] && standard.gold[1] < hard.gold[1])
  assert.equal(hard.spawns.length, standard.spawns.length + 1)
  assert.deepEqual(easy.tiles, standard.tiles)
  assert.deepEqual(standard.tiles, hard.tiles)
  const four = map({ sides: 4 })
  assert.equal(four.gold[0] - standard.gold[0], 12)
  assert.equal(four.limit - standard.limit, 10)
  assert.equal(map({ victory: 'eliminate' }).limit - standard.limit, 4)
  assert.equal(map({ mode: 'city', project: 'trade' }).limit - map({ mode: 'city' }).limit, 5)
  assert.equal(map({ mode: 'puzzle', sides: 4, victory: 'eliminate' }).limit,
    map({ mode: 'puzzle', sides: 2 }).limit)
})

test('harder puzzles call for longer expeditions and remain solvable using real orders', () => {
  const rounds = []
  for (const difficulty of [0, 1, 2]) {
    const s = M.createExpedition({ seed: 1409, mode: 'puzzle', puzzles: 3, size: 1, difficulty })
    const map = M.mapOf(s)
    assert.equal(map.puzzles[3].n, 5 + difficulty * 2)
    for (let i = 0; i < 250 && s.phase === 'playing'; i++) {
      const cmd = M.puzzleAI(s) ?? { kind: 'end' }
      assert.ok(M.act(s, cmd), JSON.stringify(cmd))
    }
    assert.equal(s.phase, 'won')
    assert.ok(M.valid(s))
    rounds.push(s.round)
  }
  assert.ok(rounds[0] < rounds[1] && rounds[1] < rounds[2])
})
