import assert from 'node:assert/strict'
import test from 'node:test'
import { Bot } from '../src/web/minigames/hero-towers/bot'
import { CheckpointEngine, isCheckpoint, restoreCheckpoint, saveCheckpoint } from '../src/web/minigames/hero-towers/checkpoint'
import { enemyIntel, tacticsStage } from '../src/web/minigames/hero-towers/enemyTactics'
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

test('endless armies grow on every difficulty and add duos, trios and chapter finales on schedule', () => {
  for (const difficulty of DIFFICULTY_ORDER) {
    let size = 0, hp = 0
    for (let w = 1; w <= 200; w++) {
      const def = endlessWave(1234, 4, difficulty, w)
      const tier = w % 25 === 0 ? 3 : w % 10 === 0 ? 2 : w % 5 === 0 ? 1 : undefined
      assert.equal(def.boss, tier)
      const bosses = def.groups.filter(g => ENEMIES[g.kind].boss)
      const sizeOfTeam = !tier ? 0 : w >= 90 && tier > 1 ? 3 : w >= 55 || w >= 30 && w % 10 === 0 ? 2 : 1
      assert.equal(bosses.length,sizeOfTeam)
      assert.equal(new Set(bosses.map(g => g.kind)).size,sizeOfTeam)
      assert.equal(new Set(bosses.map(g => g.path)).size,sizeOfTeam)
      if (w < 25 || !tier) assert.equal(def.encounter,undefined)
      else {
        assert.deepEqual(def.encounter!.members.map(m => m.kind),bosses.map(g => g.kind))
        assert.equal(!!def.encounter!.finisher,tier === 3)
      }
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

test('coordinated orders grow in number, variety and skill coverage while preserving non-chapter leaders', () => {
  for (const seed of [1,719,2019,0xffffffff]) for (const lanes of [1,2,3,4]) {
    const sets = [new Set<string>(),new Set<string>()]
    const kinds = [0,0]
    const wave = (w: number) => endlessWave(seed,lanes,'normal',w)
    for (let w = 1; w <= 125; w++) {
      const def = wave(w)
      const { groups, plan } = def
      const stage = w < 21 ? 0 : w > 80 && w <= 100 ? 1 : -1
      if (stage >= 0) {
        const roster = new Set(groups.map(g => g.kind).filter(id => !ENEMIES[id].boss))
        kinds[stage] += roster.size
        for (const id of roster) sets[stage].add(id)
      }
      for (const g of groups) {
        assert.ok(ENEMIES[g.kind] && g.path >= 0 && g.path < lanes && Number.isInteger(g.count) && g.count > 0)
        if (g.drop) assert.ok(w >= 51 && g.drop[1] <= .55 && !g.horde)
      }
      if (w % 5 === 0) {
        const old = endlessWave(seed,lanes,'normal',w,true,true,true,false)
        const boss = (g: typeof groups[number]) => ENEMIES[g.kind].boss
        if (w % 25) assert.deepEqual(groups.find(boss),old.groups.find(boss))
        const single = endlessWave(seed,lanes,'normal',w,true,true,true,true,false)
        assert.deepEqual(single.groups.filter(boss),old.groups.filter(boss))
        const heads = (d: typeof def) => d.groups.reduce((total,g) => total + g.count,0)
        assert.equal(heads(def),heads(single))
      }
      if (w <= 20) { assert.equal(plan,undefined); continue }
      const attacks = plan!.attacks
      const count = w < 36 ? 1 : w < 61 ? 2 : w < 86 ? 3 : w < 111 ? 4 : 5
      assert.equal(attacks.length,count)
      assert.equal(new Set(attacks.map(a => a.name.en)).size,count)
      assert.equal(new Set(attacks.map(a => a.path)).size,Math.min(lanes,count))
      for (const a of attacks) {
        assert.ok(a.name.en && a.name.zh && a.counter.en && a.counter.zh)
        assert.ok(groups.some(g => g.path === a.path && g.delay === a.delay))
      }
    }
    assert.ok(kinds[1] > kinds[0] * 2 && sets[1].size >= 34)
    const preview = wave(100)
    wave(153)
    assert.deepEqual(wave(100),preview)
    assert.ok(wave(100).groups.reduce((s,g) => s + g.count,0) >= 600)
    assert.ok(wave(100).hp! < 15)
    assert.ok(wave(51).groups.some(g => g.kind === 'crossbow' && g.drop))
    const riders = (n: number) => wave(n).groups.find(g => g.kind === 'boarrider' && g.drop)?.count
    assert.deepEqual([91,96,101,106,111,116].map(riders), [3,4,5,6,7,7])
  }
})

test('late drills retain existing resistances and old saves keep their original endless rules', () => {
  const opts = { seed:719, biome:'meadow', lanes:1 } as const
  const current = endlessLevel(opts)
  const old = endlessLevel(opts,'normal',true,true,true,true,false)
  // Only the wonder that a new map keeps for the hero has made room for itself since then.
  assert.deepEqual(endlessLevel(opts,'normal',true,true,true,true,true,true,false).map,old.map)
  assert.ok(current.map.wonder && !old.map.wonder)
  assert.deepEqual([current.map.paths,current.map.pads],[old.map.paths,old.map.pads])
  for (const [kind, debut, ability] of [
    ['drummer',51,'march'], ['mosshulk',61,'warcry'], ['wraith',71,'veil'],
    ['gargoyle',81,'march'], ['raider',91,'warcry'], ['wolf',101,'march'],
  ] as const) {
    const intel = (w: number) => enemyIntel(kind,tacticsStage(current,w)).map(s => s.kind)
    assert.deepEqual(intel(debut),[ability,...intel(debut - 1)])
    assert.deepEqual(enemyIntel(kind,tacticsStage(old,200)).map(s => s.kind),intel(debut - 1))
    const e = new Engine(current)
    e.wave = debut
    assert.equal(e.spawnEnemy(kind,0,1).combat?.kit.ability,ability)
  }
  const before = new CheckpointEngine(old)
  const bot = new Bot(before)
  for (let tick = 0; tick < 1800; tick++) { bot.think(STEP); before.step(); before.drainEvents() }
  const save = JSON.parse(JSON.stringify(saveCheckpoint(before)))
  assert.equal(save.formations,undefined)
  assert.equal(isCheckpoint({...save,formations:2}),false)
  assert.equal(isCheckpoint({...save,formations:true,endless:undefined}),false)
  const loaded = restoreCheckpoint(current,save)!
  assert.equal(loaded.gold,before.gold)
  assert.deepEqual(loaded.upcoming(99),before.upcoming(99))
  assert.equal(loaded.upcoming(99)!.plan,undefined)
  assert.equal(saveCheckpoint(loaded).formations,undefined)
  assert.equal(saveCheckpoint(new CheckpointEngine(current)).formations,true)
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
  assert.equal(e.upcoming(999)?.boss, 3)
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
