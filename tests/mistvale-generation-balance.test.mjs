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

test('both earlier generators retain their layouts without replacing the current preview in cache', () => {
  const s = M.createExpedition(sample(0), 0, [], undefined, undefined, 2)
  assert.equal(s.generator, 2)
  const version2 = M.mapOf(s)
  assert.ok(M.valid(structuredClone(s)))
  const preview = M.mapOf({ chapter: 0, config: s.config })
  assert.deepEqual(M.realms(preview), [0])
  assert.deepEqual(M.realms(version2), [0, 1, 2])
  assert.equal(M.mapOf(structuredClone(s)), version2)
  delete s.generator
  const original = M.mapOf(s)
  assert.notEqual(original, preview)
  assert.deepEqual(original.gold, [45, 8])
  assert.ok(!walk(original).has('1:6,9'))
  assert.ok(walk(version2).has('1:6,9'))
  // On this map no reservations move. A new bridge joins two dry patches.
  assert.deepEqual(version2.economy, original.economy)
  assert.deepEqual(version2.spawns, original.spawns)
  s.gold = [...original.gold]
  assert.ok(M.valid(structuredClone(s)))
  assert.equal(M.mapOf(structuredClone(s)), original)
  assert.equal(M.mapOf({ chapter: 0, config: s.config }), preview)
  s.generator = 4
  assert.equal(M.valid(s), false)

  const config = M.scenario(sample(1409))
  const old = M.mapOf({ config, chapter: 0, units: [] })
  const shrine = old.puzzles[1]
  assert.deepEqual([shrine.kind, shrine.x, shrine.y, shrine.z, old.limit], ['lights',21,7,1,40])
  assert.ok(!walk(old).has(key(shrine)))
  assert.ok(walk(M.mapOf({ config, chapter: 0 })).has(key(shrine)))
})

test('finishing a saved expedition preserves its generator and escorts in the next chapter', () => {
  const config = { seed:23, mode:'puzzle', puzzles:1, length:2, stages:[null,{mode:'war'}] }
  for (const version of [1,2,3]) {
    const s = M.createExpedition(config,0,[],undefined,undefined,version)
    for (let i=0; i<250 && s.phase==='playing'; i++)
      assert.ok(M.act(s, M.puzzleAI(s) ?? {kind:'end'}))
    assert.equal(s.phase, 'won')
    const next = M.nextChapter(structuredClone(s), [s.units[1].id])
    assert.ok(M.valid(structuredClone(next)))
    assert.equal(next.generator, version === 1 ? undefined : version)
    const map = M.mapOf(next)
    assert.deepEqual(M.realms(map), version === 3 ? [0] : [0,1,2])
    assert.equal(next.units.find(u=>key(u)===key(map.veterans[0])).type, s.units[1].type)
  }
})

test('compact campaigns keep three distinct guarded prizes and all resource types in active realms', () => {
  for (const mode of ['war','city','mixed','puzzle']) for (const puzzles of [1,2,3]) {
    const s = M.createExpedition({mode, puzzles, seed:13, size:0, sides:4, richness:1, guarding:'varied'})
    const map = M.mapOf(s), active = M.realms(map), guardians = M.wildUnits(s)
    assert.ok(M.valid(s))
    assert.equal(guardians.length, 3+s.wards.length)
    assert.equal(new Set(guardians.slice(0,3).map(p=>p.type)).size, 3)
    assert.equal(new Set(guardians.map(key)).size, guardians.length)
    assert.ok(guardians.every(p=>active.includes(p.z)))
    assert.equal(key(guardians[0]),key(map.treasure))
    const prizes = map.loot.filter(p=>p.item!=='fragment').map(key)
    for (const p of guardians.slice(1,3)) assert.ok(prizes.includes(key(p)))
    if (s.eco) {
      const {sources} = map.economy
      assert.deepEqual([...new Set(sources.map(p=>p.type))].sort(), ['crystal','gem','metal','stone','wood'])
      assert.ok([...sources,...s.eco.caches].every(p=>active.includes(p.z)))
    }
  }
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
