import assert from 'node:assert/strict'
import test from 'node:test'
import '../games/mistvale/campaign.js'
import '../games/mistvale/units.js'
import '../games/mistvale/items.js'
import '../games/mistvale/expeditions.js'
import '../games/mistvale/scenarios.js'
import '../games/mistvale/puzzles.js'
import '../games/mistvale/economy.js'
import '../games/mistvale/tactics.js'
import '../games/mistvale/engine.js'

const M = globalThis.MV
const key = M.villageKey
const cells = map => map.layers.map(l => l.tiles.join('\n'))
const positions = map => [
  ...map.spawns, ...map.veterans, ...map.loot, map.treasure,
  ...map.portals.flatMap(link => [link.a, link.b]),
  ...(map.waves ?? []).flatMap(wave => wave.spawns),
  ...(map.puzzles ?? []), ...(map.economy?.plots ?? []), ...(map.economy?.sources ?? []),
]

test('a campaign seed recovers the exact itinerary, terrain, encounters and treasure', () => {
  const original = structuredClone(M.chapters)
  const config = M.scenario({ seed: 0, length: 8, sides: 4, puzzles: 3 })
  const journey = Array.from({ length: config.length }, (_, i) => M.generate(config, i))
  const other = M.generate({ ...config, seed: 0xffffffff }, 0)
  assert.notDeepEqual(cells(journey[0]), cells(other))
  assert.notDeepEqual(journey[0].portals, other.portals)
  assert.notDeepEqual(journey[0].spawns, other.spawns)
  assert.equal(new Set(journey.map(m => m.title.zh)).size, 8)
  assert.equal(new Set(journey.flatMap(cells)).size, 24)
  for (const [i, map] of journey.entries()) {
    for (const field of ['title', 'story', 'goal', 'tip', 'outro']) {
      for (const lang of ['zh', 'en']) assert.ok(map[field][lang].trim())
    }
    if (i + 1 < journey.length) {
      for (const lang of ['zh', 'en']) assert.ok(map.outro[lang].includes(journey[i + 1].title[lang]))
    }
    assert.deepEqual(M.generate(JSON.parse(JSON.stringify(config)), i), map)
  }
  assert.deepEqual(M.chapters, original)
})

test('the relaxed four-army time allowance leaves routes and puzzle-only limits intact', () => {
  const chapter = (mode, sides, difficulty) => M.generate(M.scenario({ mode, sides, difficulty }), 0)
  for (const mode of ['war', 'mixed', 'city', 'puzzle']) {
    for (const sides of [3, 4]) {
      const relaxed = chapter(mode, sides, 0), normal = chapter(mode, sides, 1)
      assert.deepEqual(cells(relaxed), cells(normal))
      assert.equal(relaxed.limit - normal.limit, mode !== 'puzzle' && sides === 4 ? 3 : 0)
    }
  }
})

function checkRoute(map, extra) {
  const occupied = [...positions(map), ...extra]
  assert.equal(new Set(occupied.map(key)).size, occupied.length, map.title.en)
  assert.ok(map.portals.length < 10)
  const jump = new Map()
  for (const { a, b, kind } of map.portals) {
    assert.deepEqual([a.z, b.z], { cave: [0, 1], wind: [0, 2], rift: [1, 2] }[kind])
    jump.set(key(a), b)
    jump.set(key(b), a)
  }
  // Ignore temporary occupancy, but respect blocked terrain. Every open
  // hex, including every optional treasure and all possible sites, must be
  // reachable from the player's keep through the actual passage network.
  const reached = new Set()
  const queue = [map.spawns.find(u => u.type === 'leader' && !u.side)]
  for (const p of queue) {
    const tile = map.layers[p.z].tiles[p.y]?.[p.x]
    if (!tile || tile === 'm' || reached.has(key(p))) continue
    reached.add(key(p))
    queue.push(...M.neighbors(p.x, p.y, p.z))
    const link = jump.get(key(p))
    if (link) queue.push(link)
  }
  for (const p of occupied) assert.ok(reached.has(key(p)), map.title.en + ' ' + key(p))
  assert.equal(reached.size, cells(map).join('').replace(/[m\n]/g, '').length)
}

test('only objective realms are linked across sizes, party counts and game types', () => {
  const modes = ['war', 'city', 'puzzle', 'mixed', 'mixed']
  for (let i = 0; i < 90; i++) {
    const sides = 2 + i % 3
    const mode = modes[i % modes.length]
    const mixedCity = i % modes.length !== 4
    const city = mode === 'city' || mode === 'mixed' && mixedCity
    const puzzle = mode === 'puzzle' || mode === 'mixed'
    const race = [0, 2, 3, 4, 5][Math.floor(i / 2) % 5]
    const config = M.scenario({
      seed: Math.imul(i + 1, 0x9e3779b9) >>> 0, length: 8, sides, race, mode, mixedCity,
      size: Math.floor(i / 3) % 3, victory: i % 2 ? 'leaders' : 'eliminate',
      buildings: 2 + Math.floor(i / 6) % 5, puzzles: 1 + i % 3,
      difficulty: Math.floor(i / 9) % 3, richness: 1 + Math.floor(i / 7) % 3,
    })
    const game = M.createExpedition(config, i % 8)
    const map = M.mapOf(game)
    assert.equal(map.mission, 'expedition')
    assert.ok(M.valid(game))
    assert.equal(map.rules.city, city)
    assert.equal(map.rules.war, mode === 'war' || mode === 'mixed')
    assert.equal(map.rules.puzzle, puzzle)
    assert.equal(map.rules.victory, config.victory)
    assert.equal(!!map.economy, mode !== 'puzzle')
    assert.equal(map.puzzles?.length ?? 0, puzzle ? 4 : 0)
    const realms = M.realms(map)
    assert.equal(realms.length, puzzle ? config.puzzles : 1)
    assert.equal(realms[0], 0)
    assert.deepEqual([...new Set([0, ...map.portals.flatMap(link => [link.a.z, link.b.z])])].sort(), realms)
    if (realms.length === 1) assert.deepEqual(map.portals, [])
    if (puzzle && realms.length > 1) assert.notEqual(map.puzzles[3].z, 0)
    assert.ok(positions(map).every(p => realms.includes(p.z)))
    assert.deepEqual(map.spawns, map.layers.flatMap(layer => layer.spawns))
    for (const { tiles, z } of map.layers) {
      assert.equal(tiles.length, map.h)
      assert.ok(tiles.every(row => row.length === map.w && /^[.bckfhmrvw]+$/.test(row)))
      if (realms.includes(z)) assert.ok(tiles.some(row => row.includes('v')))
      else assert.ok(tiles.every(row => /^m+$/.test(row)))
    }
    const leaders = game.units.filter(u => u.type === 'leader')
    assert.equal(leaders.length, mode === 'puzzle' ? 1 : sides)
    assert.equal(game.gold.length, mode === 'puzzle' ? 2 : sides)
    assert.ok(M.recruitCells(game).length > 0)
    assert.ok(map.recruits.some(type => M.clanOf({ side: 0, type }) === race))
    assert.equal(map.veterans.length, 2)
    assert.deepEqual(map.loot.filter(p => p.item === 'fragment').map(p => p.z),
      [0, 1, 2].map(i => realms[i % realms.length]))
    assert.equal(map.loot.length, 6 + config.richness)
    assert.ok(M.items[map.treasure.item].rare)
    if (mode === 'puzzle') assert.ok(game.units.every(u => u.side === 0))
    for (const lord of leaders) {
      const { x, y, side } = lord
      assert.equal(map.tiles[y][x], 'k')
      assert.ok(M.neighbors(x, y).every(p => map.tiles[p.y][p.x] === 'c'))
      for (const other of leaders) if (other !== lord) assert.ok(M.distance(lord, other) >= 8)
      if (city) assert.ok(map.economy.plots.filter(p => p.home === side).length >= config.buildings)
      for (const type of map.armies[side]) assert.ok(M.stats({ type, side }).cost > 0)
    }
    checkRoute(map, game.eco?.caches ?? [])
  }
})
