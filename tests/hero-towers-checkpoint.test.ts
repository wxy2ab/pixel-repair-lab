import assert from 'node:assert/strict'
import test from 'node:test'
import { Bot } from '../src/web/minigames/hero-towers/bot'
import { CheckpointEngine, isCheckpoint, replayCheckpoint, restoreCheckpoint, saveCheckpoint } from '../src/web/minigames/hero-towers/checkpoint'
import { endlessLevel } from '../src/web/minigames/hero-towers/endless'
import { samplePath, STEP } from '../src/web/minigames/hero-towers/engine'
import { getLevel } from '../src/web/minigames/hero-towers/levels'
import type { LevelDef, TowerKind } from '../src/web/minigames/hero-towers/types'

function resume(def: LevelDef, original: CheckpointEngine) {
  const saved = saveCheckpoint(original)
  assert.ok(isCheckpoint(saved))
  const loaded = restoreCheckpoint(def, JSON.parse(JSON.stringify(saved)))
  assert.ok(loaded)
  assert.deepEqual(loaded.events, [])
  assert.deepEqual(saveCheckpoint(loaded), saved)
  assert.deepEqual(loaded.hero, original.hero)
  assert.deepEqual(loaded.towers, original.towers)
  assert.deepEqual(loaded.units, original.units)
  assert.deepEqual(loaded.enemies, original.enemies)
  assert.deepEqual(loaded.projectiles, original.projectiles)
  assert.deepEqual(loaded.barriers, original.barriers)
  assert.deepEqual(loaded.stats, original.stats)
  original.drainEvents()
  return loaded
}

test('prep saves preserve the original loadout, harvest and pending prepaid wall without duplicating nested moves', () => {
  const def = getLevel(7)
  const opts = { tech: { engineering: 3 } }
  const e = new CheckpointEngine(def, 18, opts)
  opts.tech.engineering = 0
  const off: TowerKind[] = ['barracks']
  assert.ok(e.setTowersOff(off))
  off.push('archer')
  assert.ok(e.repairPad(e.padState.indexOf('ruined')))
  assert.ok(e.build(0, 'archer'))
  assert.equal(e.build(0, 'archer'), false)
  assert.ok(e.harvestNode(0))
  for (let i = 0; i < 5; i++) e.step()
  const saved = saveCheckpoint(e)
  assert.deepEqual(saved.actions.map(a => a[1]), ['setTowersOff', 'repairPad', 'build', 'harvestNode'])
  const loaded = resume(def, e)
  assert.equal(loaded.tech.engineering, 3)
  assert.deepEqual(loaded.level.towers, def.towers.filter(k => k !== 'barracks'))
  const p = samplePath(loaded.paths[0], loaded.paths[0].length * .4)
  assert.equal(loaded.orderBarrier('barricade', p.x, p.z), null)
  assert.equal(saveCheckpoint(loaded).actions.length, 5)
  const next = resume(def, loaded)
  assert.ok(next.hero.build)
  next.moveHero(1, 1)
  assert.equal(next.gold, saved.gold)
  assert.equal(saved.actions.length, 4)
})

test('a strike saved mid-cast still lands once, on the original tick, and may be saved again', () => {
  const def = getLevel(1)
  const e = new CheckpointEngine(def)
  e.callWave()
  e.step()
  const target = e.enemies[0]
  assert.ok(e.castSkill('meteor', target.x, target.z))
  const loaded = resume(def, e)
  for (let i = 0; i < 120; i++) {
    loaded.step()
    e.step()
    assert.deepEqual(loaded.drainEvents(), e.drainEvents())
  }
  assert.ok(loaded.stats.kills > 0)
  assert.deepEqual(loaded.stats, e.stats)
  assert.ok(loaded.moveHero(9, 5))
  resume(def, loaded)
})

test('held movement keys compress into runs without losing diagonal motion, turns or simultaneous commands', () => {
  const def = getLevel(1)
  const e = new CheckpointEngine(def)
  for (let i = 0; i < 3600; i++) {
    const dx = i < 1800 ? -1 : 1, dz = i < 1800 ? 0 : 1
    const { x, z } = e.hero.unit, l = Math.hypot(dx, dz)
    e.moveHero(x + dx / l * 1.4, z + dz / l * 1.4)
    if (i === 1799) e.build(0, 'archer')
    e.step()
  }
  const saved = saveCheckpoint(e)
  assert.deepEqual(saved.actions, [[0, 'walk', -1, 0, 1800], [1799, 'build', 0, 'archer'], [1800, 'walk', 1, 1, 1800]])
  assert.ok(JSON.stringify(saved).length < 512)
  resume(def, e)
  assert.equal(isCheckpoint({ ...saved, actions: [[0, 'walk', 1, 1, 2000], [1998, 'callWave']] }), false)
  assert.equal(isCheckpoint({ ...saved, actions: [[0, 'walk', 0, 0, 30]] }), false)
  assert.equal(isCheckpoint({ ...saved, actions: [[0, 'walk', 1, 0, 3602]] }), false)
})

test('autopilot commands reconstruct a late campaign battle with neutral towers and projectiles in flight', () => {
  const def = getLevel(78, 'easy')
  const e = new CheckpointEngine(def, 7, { hero: { id: 'ranger', xp: 46700, xpBoost: 1.5 }, tech: { archery: 3, command: 5 } })
  const bot = new Bot(e)
  while (e.time < 250 && e.phase !== 'lost' && e.phase !== 'won' && (e.wave < 3 || !e.projectiles.length)) {
    bot.think(STEP)
    e.step()
    e.drainEvents()
  }
  assert.ok(e.wave >= 3 && e.projectiles.length > 0)
  const loaded = resume(def, e)
  for (let i = 0; i < 90; i++) { loaded.step(); e.step() }
  assert.deepEqual(loaded.drainEvents(), e.drainEvents())
})

test('procedural battles resume after the preview waves with the same map, enemies and random stream', () => {
  const options = { seed: 431, lanes: 1, biome: 'meadow' } as const
  const e = new CheckpointEngine(endlessLevel(options, 'easy'), 7, { hero: { id: 'ranger', xp: 46700 }, tech: { archery: 3, arcane: 4, command: 5 } })
  const bot = new Bot(e)
  while (e.time < 700 && e.phase !== 'lost' && e.phase !== 'won' && e.wave < 12) { bot.think(STEP); e.step(); e.drainEvents() }
  assert.equal(e.wave, 12)
  const saved = saveCheckpoint(e)
  for (const patch of [{ seed: null }, { lanes: 5 }, { biome: 'constructor' }, { biome: 'missing' }]) {
    assert.equal(isCheckpoint({ ...saved, endless: { ...options, ...patch } }), false)
  }
  assert.equal(restoreCheckpoint(endlessLevel({ ...options, seed: 432 }, 'easy'), saved), null)
  assert.equal(restoreCheckpoint(endlessLevel({ ...options, lanes: 2 }, 'easy'), saved), null)
  assert.ok(saved.endless)
  const loaded = resume(endlessLevel(saved.endless, saved.difficulty), e)
  for (let i = 0; i < 90; i++) { loaded.step(); e.step() }
  assert.deepEqual(loaded.drainEvents(), e.drainEvents())
})

test('bad commands, unbounded times, incorrect summaries and incompatible levels fail closed', () => {
  const def = getLevel(1)
  const e = new CheckpointEngine(def)
  e.callWave()
  e.step()
  const saved = saveCheckpoint(e)
  for (const patch of [
    { version: 2 }, { options: { hero: { id: 'constructor', xp: 0 } } }, { phase: 'won' },
    { actions: [[0, 'constructor']] }, { actions: [[0, 'step']] }, { actions: [[0, 'moveHero', 0, NaN]] },
    { actions: [[2, 'callWave']] }, { actions: [[0, 'callWave'], [0, 'callWave']] }, { actions: [null] },
    { gold: saved.gold + 1 }, { wave: 0 }, { time: 1e12 }, { time: -1 },
  ]) assert.equal(restoreCheckpoint(def, { ...saved, ...patch }), null)
  assert.equal(restoreCheckpoint(getLevel(2), saved), null)
  assert.equal(restoreCheckpoint(getLevel(1, 'hard'), saved), null)
  assert.equal(restoreCheckpoint(def, null), null)
})

test('a long battle is played back in turns that report the wave reached and end in the same battle', () => {
  const def = getLevel(2)
  const e = new CheckpointEngine(def, 5)
  const bot = new Bot(e)
  while (e.wave < 3) { bot.think(STEP); e.step(); e.drainEvents() }
  const saved = saveCheckpoint(e)
  const replay = replayCheckpoint(def, saved)
  const seen: { wave: number; part: number }[] = []
  let step = replay.next()
  for (; !step.done; step = replay.next()) seen.push(step.value)
  assert.ok(step.value)
  assert.deepEqual(saveCheckpoint(step.value), saved)
  assert.deepEqual(step.value.enemies, restoreCheckpoint(def, saved)!.enemies)
  assert.ok(seen.length >= Math.floor(saved.time), 'control comes back after every second of the battle')
  assert.ok(seen.every((s, i) => !i || (s.part > seen[i - 1].part && s.wave >= seen[i - 1].wave)))
  assert.ok(seen.at(-1)!.wave >= 2 && seen.at(-1)!.part <= 1)
  // A save that does not fit is refused at once, before anything is played.
  assert.deepEqual(replayCheckpoint(def, { ...saved, version: 2 }).next(), { done: true, value: null })
})
