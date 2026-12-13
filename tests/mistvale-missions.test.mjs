import assert from 'node:assert/strict'
import test from 'node:test'
import '../games/mistvale/units.js'
import '../games/mistvale/abilities.js'
import '../games/mistvale/campaign.js'
import '../games/mistvale/items.js'
import '../games/mistvale/expeditions.js'
import '../games/mistvale/scenarios.js'
import '../games/mistvale/stories.js'
import '../games/mistvale/missions.js'
import '../games/mistvale/puzzles.js'
import '../games/mistvale/economy.js'
import '../games/mistvale/tactics.js'
import '../games/mistvale/engine.js'

const M = globalThis.MV
const key = M.villageKey
const site = (z, zone, name) => ({ z, zone, name })
const zones = 'nw n ne w center e sw s se'.split(' ')
function game(kind, options = {}, pair = [site(0, 's', 'Ferry'), site(0, 'e', 'Lighthouse')], seed = 37) {
  return M.createExpedition(M.storyConfig({
    seed, title: 'Homeward', summary: 'Bring the ferry home.',
    chapters: [{
      title: 'The lantern', opening: 'The lamps are dark.', turning: 'The bell rings.', ending: 'A boat docks.',
      mode: 'puzzle', difficulty: 0, size: 0, sides: 2, race: 5,
      biome: 'wood', start: 'sw', crossing: 'center', ...options, quest: { kind, sites: pair },
    }],
  }))
}
function act(s, cmd) {
  const events = M.act(s, cmd)
  assert.ok(events, JSON.stringify(cmd))
  assert.ok(M.valid(s), 'Invalid state after ' + JSON.stringify(cmd))
  return events.filter(e => e.kind === 'scene').map(e => e.step)
}
function arrive(s, unit, target) {
  const scenes = []
  for (let n = 0; n < 60 && key(unit) !== key(target); n++) {
    const step = !s.side && M.pursue(s, unit, target)
    scenes.push(...act(s, step || { kind: 'end' }))
  }
  assert.equal(key(unit), key(target))
  return scenes
}

// No unit-specific movement shortcuts here. All active realms, including
// optional objectives, must be connected even for ordinary infantry.
function reachable(map, accept, start, jump = new Map()) {
  const reached = new Set(), queue = [start]
  for (const p of queue) {
    const tile = map.layers[p.z].tiles[p.y]?.[p.x]
    if (!tile || !accept(tile) || reached.has(key(p))) continue
    reached.add(key(p))
    queue.push(...M.neighbors(p.x, p.y, p.z))
    if (jump.has(key(p))) queue.push(jump.get(key(p)))
  }
  return reached
}

test('story sites reuse a required puzzle realm and can require the sky without a cavern', () => {
  for (const mode of ['war','city','mixed','puzzle']) {
    for (const [a,b] of [[0,0],[0,1],[0,2],[2,2],[1,2]]) {
      const sites = [site(a,'nw','Tower'),site(b,'se','Library')]
      const s = game('escort', {mode, puzzles:1}, sites)
      const map = M.mapOf(s)
      assert.deepEqual(M.realms(map), [...new Set([0,a,b])].sort())
      assert.deepEqual(map.sites.map(p=>p.z), [a,b])
      if ([a,b].includes(2) && ![a,b].includes(1)) {
        assert.ok(map.portals.every(p=>p.kind==='wind'))
        assert.deepEqual(map.layers[1].tiles, Array(map.h).fill('m'.repeat(map.w)))
      }
      assert.ok(M.valid(structuredClone(s)))
    }
  }
})

test('all 64 authored layouts honor compass directions, bridge lanes, terrain and connected sites', () => {
  const density = { wood: 0, ridge: 0, moor: 0, tide: 0 }
  for (let i = 0; i < 64; i++) {
    const biome = ['wood', 'ridge', 'tide', 'moor'][i % 4]
    const start = ['nw', 'se', 'ne', 'sw'][Math.floor(i / 4) % 4]
    const crossing = ['north', 'center', 'south', 'twins'][Math.floor(i / 16)]
    const sites = [site(i % 3, zones[i % 9], 'Hill'), site((i + 1) % 3, zones[(i + 5) % 9], 'Dell')]
    const s = game('visit', { mode: 'mixed', size: i % 3, sides: 4, biome, start, crossing }, sites, 301 + i)
    const map = M.mapOf(s), lord = s.units[0], opposite = s.units.find(u => u.side === 1 && u.type === 'leader')
    assert.deepEqual(M.realms(map), [...new Set([0,...sites.map(p=>p.z)])].sort())
    assert.equal(start, (lord.y < map.h / 2 ? 'n' : 's') + (lord.x < map.w / 2 ? 'w' : 'e'))
    const n = Math.floor((map.h - 1) / 4), south = map.h - 1 - n
    const rows = map.tiles.flatMap((row, y) => row.includes('b') ? [y] : [])
    assert.deepEqual(rows, { north: [n], center: [Math.floor(map.h / 2)], south: [south], twins: [n, south] }[crossing])
    assert.equal(reachable(map, t => !'wbm'.includes(t), lord).has(key(opposite)), false)
    assert.ok(reachable(map, t => 'rbkcv'.includes(t), lord).has(key(opposite)))
    const t = { wood: 'f', ridge: 'h', moor: '.', tide: 'w' }[biome]
    density[biome] += [...map.tiles.join('')].filter(c => c === t).length / (map.w * map.h)

    const portals = new Map(map.portals.flatMap(({ a, b }) => [[key(a), b], [key(b), a]]))
    const terrain = map.layers.flatMap(l => l.tiles).join('')
    const open = reachable(map, c => c !== 'm', lord, portals)
    assert.equal(open.size, terrain.replaceAll('m', '').length)
    const reserved = [
      ...map.sites, ...map.spawns, ...map.veterans, ...map.portals.flatMap(e => [e.a, e.b]),
      ...map.puzzles, ...map.economy.plots, ...map.economy.sources, ...s.eco.caches,
      ...map.loot, map.treasure, ...(map.waves ?? []).flatMap(wave => wave.spawns),
    ]
    assert.equal(new Set(reserved.map(key)).size, reserved.length)
    for (const [j, p] of map.sites.entries()) {
      assert.equal(p.z, sites[j].z)
      assert.equal(zones[Math.floor(3 * p.y / map.h) * 3 + Math.floor(3 * p.x / map.w)], sites[j].zone)
      assert.equal(p.name.en, sites[j].name)
      assert.ok(open.has(key(p)))
      assert.equal(map.layers[p.z].tiles[p.y][p.x], 'r')
    }
  }
  for (const [biome, value] of Object.entries(density)) assert.ok(value / 16 > .1, biome)
})

test('a relay enforces arrival order, allows a handoff and emits each scene only once', () => {
  const s = game('visit')
  const [a, b] = M.mapOf(s).sites
  const [, first, second] = s.units
  assert.deepEqual(arrive(s, second, b), [])
  assert.deepEqual(arrive(s, first, a), [1])
  assert.deepEqual(M.missionProgress(s), { current: 1, required: 2 })
  act(s, { kind: 'end' })
  const free = M.moves(s, second.id).find(p => p.cost === 1)
  act(s, { kind: 'move', id: second.id, ...free })
  assert.deepEqual(arrive(s, second, b), [2])
  assert.equal(s.phase, 'playing', 'the astral lock is still required')
  assert.equal(M.missionAI(s), null)
  assert.deepEqual(M.missionProgress(s), { current: 2, required: 2 })
})

test('escorts survive save/load, reject substitutes, and restart after the actual carrier dies', () => {
  const s = game('escort', { mode: 'war' })
  const [a, b] = M.mapOf(s).sites
  const [, carrier, substitute] = s.units
  assert.deepEqual(arrive(s, carrier, a), [1])
  assert.deepEqual(arrive(s, substitute, b), [])
  assert.equal(s.mission.carrier, carrier.id)
  assert.ok(M.missionReserved(s, carrier))
  const saved = JSON.parse(JSON.stringify(s))
  assert.ok(M.valid(saved))
  assert.deepEqual(M.missionAI(saved), M.missionAI(s))
  saved.mission.carrier = s.units.find(u => u.side).id
  assert.equal(M.valid(saved), false)

  // Set up a guaranteed fatal hit immediately after the player ends a turn.
  act(s, { kind: 'end' })
  const rival = s.units.find(u => u.side === 1 && !u.guard && u.type !== 'leader')
  const open = M.neighbors(a.x, a.y).find(p => '.rfh'.includes(M.atLayer(s).tiles[p.y]?.[p.x]) &&
    !s.units.some(u => key(u) === key(p)))
  Object.assign(rival, open)
  s.rng = 0
  carrier.hp = 1
  assert.deepEqual(act(s, { kind: 'attack', id: rival.id, target: carrier.id, attack: 0 }), [])
  assert.equal(s.mission.carrier, null)
  assert.equal(M.siteDone(s, 0), false)
  assert.deepEqual(arrive(s, substitute, a), [])
  assert.deepEqual(arrive(s, substitute, b), [2])
  assert.equal(s.mission.carrier, null)
})

test('twin posts require simultaneous presence, then release both units permanently', () => {
  const s = game('hold')
  const [a, b] = M.mapOf(s).sites
  const [, first, second] = s.units
  assert.deepEqual(arrive(s, first, b), [1])
  assert.ok(M.missionReserved(s, first))
  assert.deepEqual(arrive(s, first, a), [])
  assert.deepEqual(s.mission.done, [true, false])
  assert.deepEqual(arrive(s, second, b), [2])
  assert.ok(!M.missionReserved(s, first) && !M.missionReserved(s, second))
  act(s, { kind: 'end' })
  act(s, { kind: 'move', id: first.id, ...M.moves(s, first.id)[0] })
  assert.deepEqual(s.mission.done, [true, true])
  assert.ok(M.valid(JSON.parse(JSON.stringify(s))))
})

test('autoplay can recover a second garrison after all enemies and player escorts are gone', () => {
  const s = game('hold', { mode: 'war' })
  s.units = [s.units[0]]
  assert.ok(M.valid(s))
  const scenes = []
  for (let i = 0; i < 90 && s.phase === 'playing'; i++) scenes.push(...act(s, M.ai(s)))
  assert.deepEqual(scenes, [1, 2])
  assert.equal(s.units.length, 2)
  assert.equal(s.phase, 'won')
})

test('autoplay clears an enemy on the delivery site before advancing the escort', () => {
  const s = game('escort', { mode: 'war' })
  const [a, b] = M.mapOf(s).sites
  const carrier = s.units[1]
  assert.deepEqual(arrive(s, carrier, a), [1])
  const rival = s.units.find(u => u.side && !u.guard && u.type !== 'leader')
  Object.assign(rival, { x: b.x, y: b.y, z: b.z, hp: 1 })
  s.rng = 0
  const scenes = []
  let fought = false
  for (let i = 0; i < 50 && !M.siteDone(s, 1); i++) {
    const cmd = M.missionAI(s) ?? { kind: 'end' }
    if (cmd.kind === 'attack') {
      assert.equal(cmd.id, carrier.id)
      assert.equal(cmd.target, rival.id)
      fought = true
    }
    scenes.push(...act(s, cmd))
  }
  assert.ok(fought)
  assert.deepEqual(scenes, [2])
  assert.equal(key(carrier), key(b))
})

test('autoplay reaches both other realms and completes the remaining objectives for every mission', () => {
  for (const kind of ['escort', 'visit', 'hold']) {
    let s = game(kind, { mode: 'puzzle', puzzles: 3 }, [site(1, 'nw', 'Mine'), site(2, 'se', 'Tower')])
    const scenes = []
    for (let i = 0; i < 300 && s.phase === 'playing'; i++) {
      const cmd = M.ai(s)
      if (i % 7 === 0) {
        s = JSON.parse(JSON.stringify(s))
        assert.ok(M.valid(s))
        assert.deepEqual(M.ai(s), cmd)
      }
      scenes.push(...act(s, cmd))
    }
    assert.deepEqual(scenes, [1, 2])
    assert.equal(M.puzzleCount(s), 4)
    assert.equal(s.phase, 'won')
  }
})
