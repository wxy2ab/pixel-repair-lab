import assert from 'node:assert/strict'
import test from 'node:test'
import '../games/mistvale/atlas-v2.js'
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

const { MV } = globalThis
const cell = MV.villageKey
const piece = (state, x, y, z = 0) => state.units.find(u => u.x === x && u.y === y && u.z === z)
const tile = (map, p) => map.layers[p.z ?? 0]?.tiles[p.y]?.[p.x]
const bilingual = (text, id) => assert.ok(text?.zh?.trim() && text?.en?.trim(), id)
const unique = (points, id) => assert.equal(new Set(points.map(cell)).size, points.length, id)

// Width, height, objective and the starting layer shared by the two armies.
const layouts = [
  [14, 10, 'villages', 0], [18, 13, 'hold', 0], [22, 15, 'commander', 0],
  [21, 14, 'courier', 0], [21, 17, 'beacons', 0], [24, 17, 'foundry', 0],
  [20, 15, 'cipher', 0], [18, 18, 'chord', 2], [35, 23, 'villages', 0],
  [24, 17, 'commander', 1], [38, 18, 'hold', 0], [40, 26, 'eclipse', 0],
]

test('twelve distinct battlefields have bilingual briefings and legal deployments in their home realm', () => {
  assert.equal(MV.chapters.length, 12)
  assert.deepEqual(MV.chapters.slice(0, 2).map(m => m.limit), [12, 8])
  assert.equal(new Set(MV.chapters.map(m => m.theme)).size, 12)
  const outlines = new Set()
  for (const [index, map] of MV.chapters.entries()) {
    const { spawns, veterans, w, h, layers, mission, theme } = map
    const home = layouts[index][3]
    assert.deepEqual([w, h, mission], layouts[index].slice(0, 3), theme)
    assert.ok(theme?.trim())
    assert.ok(Number.isInteger(map.limit) && map.limit > 0)
    for (const key of ['title', 'story', 'goal', 'tip', 'outro', 'motif', 'routes']) {
      bilingual(map[key], theme + ' ' + key)
    }
    const realms = [[0],[0],[0],[0],[0,1,2],[0],[0],[0,2],[0],[0,1],[0],[0,1,2]][index]
    assert.deepEqual(MV.realms(map), realms)
    assert.deepEqual(layers.map(layer => layer.z).filter(z => realms.includes(z)), realms)
    assert.deepEqual(spawns, layers.flatMap(layer => layer.spawns))
    assert.deepEqual(map.tiles, layers[0].tiles)
    for (const layer of layers) {
      assert.deepEqual([layer.w, layer.h, layer.theme], [w, h, theme])
      assert.equal(layer.tiles.length, h)
      if (!realms.includes(layer.z)) {
        assert.equal(layer.spawns.length, 0)
        assert.match(layer.tiles.join(''), /^m+$/)
        continue
      }
      // A different forest, road or keep alone does not make a new layout.
      outlines.add(layer.tiles.join('\n').replace(/[^mw\n]/g, '.'))
      for (const row of layer.tiles) {
        assert.equal(row.length, w)
        assert.match(row, /^[.fhwmrkbvc]+$/)
      }
      for (const unit of layer.spawns) assert.equal(unit.z ?? 0, layer.z)
      if (layer.z) assert.ok(layer.spawns.some(u => u.side && u.guard))
    }
    assert.equal(veterans.length, index ? 2 : 0)
    for (const p of veterans) assert.equal(p.z ?? 0, home)
    const positions = [...spawns, ...veterans]
    unique(positions, theme + ' deployment overlap')
    for (const p of positions) assert.match(tile(map, p) ?? '', /^[.fhkrvc]$/)
    const leaders = spawns.filter(u => u.type === 'leader')
    assert.deepEqual(leaders.map(u => u.side).sort(), [0, 1])
    const fresh = MV.newGame(index, 1)
    assert.equal(fresh.units.length, spawns.length)
    assert.ok(MV.valid(fresh), theme)
    for (const u of leaders) {
      assert.equal(u.z ?? 0, home)
      assert.equal(tile(map, u), 'k')
      const cells = MV.recruitCells({ ...fresh, side: u.side })
      assert.ok(cells.length > 0)
      assert.ok(cells.every(p => p.z === home && tile(map, p) === 'c'))
    }
  }
  assert.equal(outlines.size, 18)
})

test('numbered objectives, gates, treasures and arriving armies correspond to each mission', () => {
  for (const [index, map] of MV.chapters.entries()) {
    const { landmarks, mission, theme, waves = [] } = map
    const game = MV.newGame(index, 2026)
    const links = map.portals.flatMap(({ a, b }) => [a, b])
    const items = [...map.loot, map.treasure]
    const fixed = [...items, ...links, ...map.spawns, ...map.veterans]
    // A pennant can deliberately identify a gate, enemy keep or ambush site.
    unique(fixed, theme + ' occupied twice')
    unique(landmarks, theme + ' duplicate objective')
    for (const p of landmarks) bilingual(p.name, theme + ' landmark ' + cell(p))
    for (const wave of waves) {
      assert.ok(wave.round > 1 && wave.round <= map.limit && wave.spawns.length)
      unique([...fixed, ...waves.filter(w => w.round === wave.round).flatMap(w => w.spawns)], theme)
      const ally = wave.requires !== undefined
      if (ally) assert.equal(tile(map, landmarks[wave.requires]), 'v')
      assert.ok(wave.spawns.every(p => p.side === (ally ? 0 : 1) && MV.unitTypes.includes(p.type)))
    }
    for (const p of [...items, ...links]) assert.match(tile(map, p) ?? '', /^[.fhr]$/)
    const realms = MV.realms(map)
    const kinds = realms.length === 3 ? ['cave', 'rift', 'wind'] : realms.length === 1 ? [] : [realms.includes(1) ? 'cave' : 'wind']
    assert.deepEqual([...new Set(map.portals.map(p => p.kind))].sort(), kinds)
    for (const { a, b, kind } of map.portals) {
      assert.deepEqual([a.z, b.z], { cave: [0, 1], wind: [0, 2], rift: [1, 2] }[kind])
      assert.deepEqual(MV.portalAt(game, a).to, b)
      assert.deepEqual(MV.portalAt(game, b).to, a)
    }
    const shards = map.loot.filter(p => p.item === 'fragment')
    assert.equal(shards.length, 3)
    assert.deepEqual([...new Set(shards.map(p => p.z))].sort(), realms)
    assert.ok(map.loot.length - 3 >= 3 && map.loot.length - 3 <= 6)
    assert.ok(map.loot.every(p => MV.items[p.item] && !MV.items[p.item].rare))
    assert.ok(MV.items[map.treasure.item].rare)
    const [guardian] = MV.wildUnits(game)
    assert.equal(cell(guardian), cell(map.treasure))
    assert.deepEqual(game.wards, map.wards)
    assert.equal(game.wild.length, 1 + map.wards.length)
    for (const [i, w] of map.wards.entries()) {
      const site = MV.wildSite(game, i + 1)
      assert.equal(site.kind, w.kind)
      assert.equal(cell(site), cell(w))
      assert.equal(MV.wildAt(game, site).type, w.type)
    }
    if (mission === 'beacons') {
      assert.deepEqual(map.beacons.map(p => p.z).sort(), [0, 1, 2])
      assert.deepEqual(map.beacons.map(cell), landmarks.map(cell))
    }
    if (['villages', 'beacons', 'foundry'].includes(mission)) {
      for (const p of landmarks) assert.equal(tile(map, p), 'v')
    }
    if (theme === 'tide') {
      assert.equal(map.required, 5)
      assert.equal(landmarks.length, 7)
      assert.equal(map.layers.flatMap(l => l.tiles).join('').match(/v/g).length, landmarks.length)
    }
    if (['commander', 'eclipse'].includes(mission)) {
      assert.equal(cell(landmarks.at(-1)), cell(map.spawns.find(u => u.side && u.type === 'leader')))
    }
    if (['courier', 'foundry', 'chord', 'eclipse'].includes(mission)) assert.equal(landmarks.length, 3)
    if (mission === 'chord') assert.deepEqual(landmarks.map(p => p.z), [0,2,2])
    if (mission === 'cipher') {
      assert.equal(landmarks.length, 5)
      assert.ok(MV.ringPlan(game.bells).every(i => landmarks[i]))
    }
    if (['cipher', 'eclipse'].includes(mission)) assert.deepEqual([...new Set(landmarks.map(p => p.z))].sort(), realms)
  }
  assert.deepEqual([...new Set(MV.chapters.map(m => m.portals.length))].sort(), [0, 2, 3, 5])
})

// A route may leave the road, cross a bridge or change realms. An ordinary
// foot soldier must be able to end a turn on every step. Ignore transient
// occupants, but never count peaks, a ford, open water or lava as dry ground.
function walkableFrom(game, map, leader, roadOnly = false) {
  const walker = { side: leader.side, type: 'infantry', branch: 0 }
  const rank = MV.stats(walker)
  const passable = roadOnly ? /^[rkbvc]$/ : /^[.rfhbckv]$/
  const reached = new Set(), queue = [leader]
  for (const p of queue) {
    const id = cell(p)
    if (reached.has(id) || !passable.test(tile(map, p) ?? '')) continue
    const info = MV.terrainInfo(game, p.x, p.y, walker, p.z ?? 0, rank)
    if (info.transit || !Number.isFinite(info.cost) || info.cost > rank.mp) continue
    reached.add(id)
    queue.push(...MV.neighbors(p.x, p.y, p.z ?? 0))
    const gate = !roadOnly && MV.portalAt(game, p)
    if (gate) queue.push(gate.to)
  }
  return reached
}

test('both keeps have dry routes to every objective, reinforcement, loot and resource location', () => {
  for (const [index, map] of MV.chapters.entries()) {
    const game = MV.newGame(index, 2026)
    const { plots, sources, clearings } = map.economy
    const leaders = game.units.filter(u => u.type === 'leader')
    // The relief columns in II–IV have continuous roads and bridges.
    if (index > 0 && index < 4) {
      const road = walkableFrom(game, map, leaders.find(u => !u.side), true)
      assert.equal(road.size, map.tiles.join('').match(/[rkbvc]/g).length, map.theme)
    }
    const towns = []
    for (const { w, h, tiles, z } of map.layers) {
      for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) {
        if ('kvcb'.includes(tiles[y][x])) towns.push({ x, y, z })
      }
    }
    const fixed = [
      ...map.spawns, ...map.veterans, ...map.landmarks, ...(map.beacons ?? []),
      ...(map.sites ?? []), ...(map.puzzles ?? []), ...(map.waves ?? []).flatMap(w => w.spawns),
      ...map.portals.flatMap(g => [g.a, g.b]), ...map.loot, map.treasure,
    ]
    assert.deepEqual([...new Set(sources.map(p => p.type))].sort(), ['crystal', 'gem', 'metal', 'stone', 'wood'])
    const reserved = new Set(fixed.map(cell))
    unique([...plots, ...sources, ...clearings], map.theme + ' resource overlap')
    for (const p of [...plots, ...sources, ...clearings]) assert.ok(!reserved.has(cell(p)), cell(p))
    const pools = new Set(clearings.map(cell))
    assert.deepEqual([...new Set(game.eco.caches.map(p => p.z))].sort(), MV.realms(map))
    for (const p of game.eco.caches) assert.ok(pools.has(cell(p)))
    // Include every possible cache spawn across all seeds.
    const goals = [...fixed, ...towns, ...plots, ...sources, ...clearings, ...MV.ecoMarkers(game), ...MV.wildUnits(game)]
    for (const leader of leaders) {
      const reached = walkableFrom(game, map, leader)
      const dry = map.layers.flatMap(l => l.tiles).join('').match(/[.rfhbckv]/g)
      assert.equal(reached.size, dry.length, map.theme + ' has isolated dry terrain')
      assert.deepEqual(plots.filter(p => p.home === leader.side).map(p => p.type), Object.keys(MV.ecoBuildings))
      for (const p of goals) {
        assert.ok(reached.has(cell(p)), map.theme + ' side ' + leader.side + ' cannot reach ' + cell(p))
      }
    }
  }
})

test('the campaign actually lets players hire all 16 clan units at their listed prices', () => {
  assert.equal(MV.clanUnits.length, 16)
  for (const type of MV.clanUnits) {
    const price = MV.stats({ side: 0, type }).cost
    const chapter = MV.chapters.findIndex(c => c.recruits.includes(type) && c.gold[0] >= price)
    assert.ok(chapter >= 0, type)
    const game = MV.newGame(chapter, 2026)
    const [p] = MV.recruitCells(game)
    assert.ok(MV.act(game, { kind: 'recruit', type, ...p }))
    assert.equal(game.gold[0], MV.chapters[chapter].gold[0] - price)
    assert.equal(piece(game, p.x, p.y, p.z).type, type)
    assert.ok(MV.valid(game))
  }
})

test('the first briefing gives a legal opening for both flanks', () => {
  const game = MV.newGame(0, 1)
  const archer = piece(game, 3, 4), guard = piece(game, 4, 6)
  assert.ok(MV.act(game, { kind: 'move', id: archer.id, x: 4, y: 2 }))
  assert.equal(game.villages['4,2'], 0)
  assert.ok(MV.act(game, { kind: 'move', id: guard.id, x: 8, y: 6 }))
  assert.ok(MV.targets(game, guard.id).includes(piece(game, 9, 6).id))
})

test('routes stop in a new village but can cross one already held', () => {
  const game = MV.newGame(0, 2026)
  const ranger = piece(game, 3, 4)
  const crosses = () => MV.moves(game, ranger.id).some(m => m.path.slice(0, -1).some(p => cell(p) === '4,2'))
  assert.equal(crosses(), false)
  assert.ok(MV.moves(game, ranger.id).some(p => cell(p) === '4,2'))
  game.villages['4,2'] = 0
  assert.equal(crosses(), true)
})

test('in second-atlas saves on round six only unguarded approaches receive reinforcements', () => {
  const game = MV.newGame(1, 2026, [], undefined, undefined, undefined, 1, 2)
  const rider = game.units.find(u => u.side === 0 && u.type === 'rider')
  const [north, ...south] = MV.previousChapters[1].waves[0].spawns
  assert.ok(MV.act(game, { kind: 'move', id: rider.id, x: north.x, y: north.y }))
  // Both sides pass to isolate the ambush from normal combat and recruiting.
  for (let i = 0; i < 9; i++) assert.ok(MV.act(game, { kind: 'end' }))
  for (const p of south) assert.equal(piece(game, p.x, p.y), undefined)
  const events = MV.act(game, { kind: 'end' })
  assert.equal(game.round, 6)
  assert.equal(game.side, 0)
  assert.equal(events.filter(e => e.kind === 'recruit').length, south.length)
  assert.equal(piece(game, north.x, north.y).id, rider.id)
  for (const p of south) assert.equal(piece(game, p.x, p.y).side, 1)
  assert.ok(MV.valid(game))
  MV.act(game, { kind: 'end' })
  for (const p of south) assert.ok(piece(game, p.x, p.y).mp > 0)
})

function play(state) {
  for (let i = 0; i < 1500 && state.phase === 'playing'; i++) {
    const move = MV.ai(state)
    assert.ok(MV.act(state, move), 'Illegal move ' + JSON.stringify(move))
    assert.ok(MV.valid(state))
  }
  assert.equal(state.phase, 'won', 'Chapter ' + (state.chapter + 1) + ', round ' + state.round + ', ' + state.reason)
  assert.equal(state.reason, MV.mapOf(state).mission)
  assert.ok(MV.progress(state).current >= MV.progress(state).required)
  assert.ok(state.round <= MV.mapOf(state).limit)
}

test('a saved second-atlas campaign retains the lord and two selected veterans', () => {
  let veterans = []
  let bag = {}
  for (const [chapter, map] of MV.previousChapters.entries()) {
    const game = MV.newGame(chapter, 2026, veterans, bag, undefined, undefined, 1, 2)
    assert.deepEqual(game.bag, bag)
    if (chapter) {
      assert.equal(game.units.length, map.spawns.length + 2)
      const recruits = map.veterans.map(({ x, y, z }) => piece(game, x, y, z))
      const lord = game.units.find(u => u.side === 0 && u.type === 'leader')
      const traits = u => [u.type, u.xp, u.branch]
      assert.deepEqual([lord, ...recruits].map(traits), veterans.map(traits))
    }
    play(game)
    if (chapter === 0) assert.deepEqual(Object.values(game.villages), [0, 0])
    if (chapter === 1) assert.equal(game.round, 8)
    if (map.mission === 'commander') {
      assert.ok(!game.units.some(u => u.side === 1 && u.type === 'leader'))
    }
    if (chapter === MV.chapters.length - 1) break
    const selected = game.units.filter(u => u.side === 0 && u.type !== 'leader')
      .sort((a, b) => b.branch - a.branch || b.xp - a.xp).slice(0, 2)
    assert.equal(selected.length, 2)
    veterans = MV.veterans(game, selected.map(u => u.id))
    bag = MV.carryItems(game)
  }
})

test('second-atlas base armies can complete the later chapters without veterans', () => {
  for (let chapter = 1; chapter < MV.chapters.length; chapter++) {
    const seed = [3,4,9].includes(chapter+1) ? 2027 : 2026
    play(MV.newGame(chapter, seed, [], undefined, undefined, undefined, 1, 2))
  }
})
