import assert from 'node:assert/strict'
import test from 'node:test'
import { Bot } from '../src/web/minigames/hero-towers/bot'
import { ENDLESS_BIOMES, endlessLevel, endlessWave } from '../src/web/minigames/hero-towers/endless'
import { ENEMIES } from '../src/web/minigames/hero-towers/enemies'
import { Engine, STEP } from '../src/web/minigames/hero-towers/engine'
import { DIFFICULTY_ORDER, getLevel } from '../src/web/minigames/hero-towers/levels'
import { distanceToPaths, PAD_RADIUS, ROAD_HALF } from '../src/web/minigames/hero-towers/maps'
import { TOWER_ORDER } from '../src/web/minigames/hero-towers/towers'
import type { Biome } from '../src/web/minigames/hero-towers/types'

test('an endless seed rebuilds the terrain, tower pads and opening lineup without changing campaign rules', () => {
  const options = { seed: 6023, biome: 'random', lanes: 'random' } as const
  const original = endlessLevel(options)
  assert.deepEqual(original, endlessLevel(options))
  assert.deepEqual(original.map, endlessLevel(options, 'expert').map)
  const changed = endlessLevel({ ...options, seed: options.seed + 1 })
  assert.notDeepEqual(original.map.paths, changed.map.paths)
  assert.notDeepEqual(original.map.pads, changed.map.pads)
  assert.deepEqual(original.towers, TOWER_ORDER)
  assert.equal(getLevel(original.number).endless, undefined)
  assert.equal(new Engine(getLevel(original.number)).waveCount, getLevel(original.number).waves.length)
})

test('all eight landscapes accept custom lane counts with usable tower pads and a shared gate', () => {
  const biomes = Object.keys(ENDLESS_BIOMES) as Biome[]
  assert.equal(biomes.length, 8)
  biomes.forEach((biome, i) => {
    const lanes = ([1, 2, 3, 4] as const)[i % 4]
    const { map } = endlessLevel({ seed: i + 1, biome, lanes })
    assert.equal(map.biome, biome)
    assert.equal(map.paths.length, lanes)
    assert.ok(map.pads.length >= 10)
    for (const p of map.pads) assert.ok(distanceToPaths(p, map.paths) >= ROAD_HALF + PAD_RADIUS)
    const gate = map.paths[0].at(-1)!
    for (const path of map.paths) {
      const end = path.at(-1)!
      assert.ok(Math.hypot(gate.x - end.x, gate.z - end.z) < .1)
      assert.ok(map.pads.some(p => distanceToPaths(p, [path]) < 6))
    }
  })
})

test('endless armies grow on every difficulty with exactly one mini or great boss on the appropriate wave', () => {
  for (const difficulty of DIFFICULTY_ORDER) {
    let size = 0, hp = 0
    for (let w = 1; w <= 200; w++) {
      const def = endlessWave(1234, 4, difficulty, w)
      const tier = w % 10 === 0 ? 2 : w % 5 === 0 ? 1 : undefined
      assert.equal(def.boss, tier)
      const bosses = def.groups.filter(g => ENEMIES[g.kind].boss)
      assert.equal(bosses.length, tier ? 1 : 0)
      if (tier) {
        assert.equal(bosses[0].count, 1)
        assert.equal(ENEMIES[bosses[0].kind].boss, tier)
      }
      assert.deepEqual(new Set(def.groups.map(g => g.path)), new Set([0, 1, 2, 3]))
      assert.ok(def.groups.every(g => g.count > 0 && g.gap > 0 && g.delay >= 0))
      const total = def.groups.reduce((n, g) => n + g.count, 0)
      assert.ok(total > size && def.hp! > hp)
      size = total
      hp = def.hp!
    }
  }
})

test('the bot fights beyond the preview and the wave-20 boss can call in airborne reinforcements', () => {
  const level = endlessLevel({ seed: 1, biome: 'random', lanes: 1 }, 'easy')
  const e = new Engine(level)
  const bot = new Bot(e)
  const opening = structuredClone(level.waves)
  const bosses: [number, number][] = []
  const first = new Map<string, { hp: number; dmg: number }>()
  let stronger = false
  let aboard = 0, dropped = 0, landed = 0
  assert.equal(e.waveCount, Infinity)
  const preview = e.upcoming(19)
  assert.equal(e.upcoming(999)?.boss, 2)
  for (let i = 0; i < 30 * 1800 && e.wave < 21; i++) {
    bot.think(STEP)
    e.step()
    for (const event of e.drainEvents()) {
      if (event.t === 'boss') bosses.push([e.wave, event.tier])
      if (event.t === 'wave') assert.equal(e.upcoming(event.index)?.boss, event.boss)
      if (e.wave === 20) {
        if (event.t === 'dropship' && event.boss) aboard += event.count
        if (event.t === 'airdrop') dropped++
        if (event.t === 'landed') landed++
      }
      assert.notEqual(event.t, 'victory')
    }
    for (const enemy of e.enemies) {
      const prev = first.get(enemy.kind)
      if (!prev) first.set(enemy.kind, { hp: enemy.maxHp, dmg: enemy.dmgMul })
      else if (prev.hp < enemy.maxHp && prev.dmg < enemy.dmgMul) stronger = true
    }
  }
  assert.equal(e.phase, 'play')
  assert.ok(stronger)
  assert.equal(e.wave, 21)
  assert.ok(aboard > 0)
  assert.equal(dropped, aboard)
  assert.equal(landed, dropped)
  assert.deepEqual(bosses, [[5, 1], [10, 2], [15, 1], [20, 2]])
  assert.deepEqual(e.upcoming(19), preview)
  assert.deepEqual(level.waves, opening)
})

test('unattended waves advance on the timer and cause defeat when the gate falls', () => {
  const e = new Engine(endlessLevel({ seed: 4, biome: 'random', lanes: 1 }, 'easy'))
  e.callWave()
  for (let i = 0; i < 30 * 600 && e.phase === 'play'; i++) {
    e.step()
    e.drainEvents()
  }
  assert.ok(e.wave > 1)
  assert.equal(e.phase, 'lost')
  assert.equal(e.lives, 0)
  assert.equal(e.canCallWave(), false)
})
