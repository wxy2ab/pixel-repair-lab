import assert from 'node:assert/strict'
import test from 'node:test'
import { Bot } from '../src/web/minigames/hero-towers/bot'
import { CheckpointEngine, restoreCheckpoint, saveCheckpoint, type Checkpoint } from '../src/web/minigames/hero-towers/checkpoint'
import { ENEMIES, ENEMY_UNLOCK } from '../src/web/minigames/hero-towers/enemies'
import { endlessLevel, endlessWave } from '../src/web/minigames/hero-towers/endless'
import { STEP } from '../src/web/minigames/hero-towers/engine'
import { DIFFICULTY_ORDER, getLevel, groupSpan, marchTime, mixSplashCounters } from '../src/web/minigames/hero-towers/levels'
import { QUESTS, questLevel } from '../src/web/minigames/hero-towers/quests'
import type { LevelDef, WaveDef } from '../src/web/minigames/hero-towers/types'

const officers = ['windbanner', 'tidepriest', 'stormchief']
const units = (wave: WaveDef) => wave.groups.reduce((n, g) => n + g.count, 0)

function checkArmy(wave: WaveDef, old: WaveDef, lanes: number, limit: number) {
  const blocks = wave.groups.filter(g => g.horde)
  const leaders = wave.groups.filter(g => officers.includes(g.kind))
  assert.deepEqual(wave.groups.filter(g => !g.horde && !officers.includes(g.kind)), old.groups)
  const last = new Map<number, number>()
  for (const g of blocks) {
    assert.ok(!ENEMIES[g.kind].flying && ENEMIES[g.kind].hp <= 20)
    assert.ok(g.path >= 0 && g.path < lanes && !g.drop)
    assert.ok(g.ranks === 6 && g.count >= 12 && g.count <= 36 && g.gap > 0)
    const end = g.delay + groupSpan(g)
    assert.ok(end <= limit + 1e-6)
    assert.ok(g.delay - (last.get(g.path) ?? 0) >= 1.6 - 1e-6)
    last.set(g.path, end)
  }
  if (wave.horde) assert.ok(!wave.boss && !wave.elite && units(wave) >= 100 && blocks.length)
  if (leaders.length) {
    const [leader] = leaders, [front] = blocks
    assert.ok(wave.horde && leaders.length === 1 && leader.count === 1 && !leader.horde)
    assert.equal(leader.path, front.path)
    const end = front.delay + groupSpan(front)
    if (leader.kind === 'stormchief') assert.ok(leader.delay < front.delay)
    if (leader.kind === 'windbanner') assert.ok(leader.delay > front.delay && leader.delay < end)
    if (leader.kind === 'tidepriest') assert.ok(leader.delay > end)
  }
  return leaders[0]?.kind
}

test('campaign hordes fill smaller ground waves and keep regular companies, opening waves and bosses intact', () => {
  const peaksByLevel: number[] = []
  for (const n of [1, 10, 11, 17, 24, 35, 37, 47, 49, 56, 60, 61, 67, 71, 76, 79]) {
    // Rules 4 vs 3 on the same map. Rules 5 introduce a separate road layout.
    const level = getLevel(n, 'normal', false, true, true, false)
    const old = getLevel(n, 'normal', false, true, false)
    assert.ok(level.tactics && !old.tactics)
    // Four roads have a new lead escort. Rebuild just that deployment on the
    // pre-escort roster, then verify every regular soldier keeps its slot.
    let regular = old.waves
    if ([49, 60, 61, 67].includes(n)) {
      regular = structuredClone(getLevel(n, 'normal', false, false, false).waves)
      let weaver = n === 60, first = 3
      for (const [i, wave] of regular.entries()) {
        if (i + 1 < first || !mixSplashCounters(wave, weaver, n === 67 ? 3 : 2)) continue
        first = i + 3
        weaver = !weaver
      }
    }
    const peaks: number[] = []
    level.waves.forEach((wave, i) => {
      const leader = checkArmy(wave, regular[i], level.map.lanes, marchTime(i + 1))
      if (!wave.horde) return assert.deepEqual(wave, regular[i])
      assert.ok(i >= 4 && wave.theme !== 'air' && wave.theme !== 'skyswarm')
      assert.ok(!peaks.length || i - peaks[0] >= 3)
      peaks.push(i)
      assert.equal(!!leader, n >= 37)
      assert.ok(wave.groups.every(g => !g.horde || ENEMY_UNLOCK[g.kind] <= n))
      if (leader) assert.ok(ENEMY_UNLOCK[leader] <= n)
    })
    if (n < 11) assert.equal(peaks.length, 0)
    else {
      assert.ok(peaks.length >= 1 && peaks.length <= 2)
      peaksByLevel.push(Math.max(...peaks.map(i => units(level.waves[i]))))
    }
  }
  assert.ok(peaksByLevel.filter(n => n >= 200).length >= 5)
  assert.ok(peaksByLevel.filter(n => n >= 300).length >= 2)
})

function replayOldBattle(rules: Checkpoint['rules'], target: number, makeLevel: (rules: Checkpoint['rules']) => LevelDef) {
  const level = makeLevel(rules)
  const e = new CheckpointEngine(level, 1, {
    hero: { id: 'ranger', xp: 46700 }, tech: { archery: 3, arcane: 4, command: 5 },
  })
  const bot = new Bot(e)
  // Save mid-column, after the officer would have walked in on a new-rules run.
  let played = 0
  while (e.time < 1500 && e.phase !== 'lost' && e.phase !== 'won' && played < 140) {
    bot.think(STEP)
    e.step()
    if (e.wave === target) played++
    assert.ok(!e.drainEvents().some(event => event.t === 'tactic'))
  }
  assert.equal(played, 140)
  const saved: Checkpoint = JSON.parse(JSON.stringify(saveCheckpoint(e)))
  // Early endless saves predate the rules field and used the original towers.
  if (rules === undefined) delete saved.rules
  assert.equal(saved.rules, rules)
  const copy = restoreCheckpoint(makeLevel(saved.rules), saved)
  assert.ok(copy && !copy.level.tactics)
  assert.equal(saveCheckpoint(copy).rules, rules)
  // Callers passing a current map must not silently migrate an old army.
  if (rules === 3 && !level.endless && !level.questId) {
    const current = restoreCheckpoint(getLevel(level.number, level.difficulty), saved)
    assert.ok(current)
    assert.deepEqual(current.level.waves, level.waves)
    assert.deepEqual(current.enemies, e.enemies)
  }
  assert.equal(copy.classicTowers, rules !== 3)
  const army = Array.from({ length: level.endless ? 33 : level.waves.length }, (_, i) => copy.upcoming(i)!)
  assert.ok(army.every(w => !w.tactics && !w.horde && w.tacticsStage === 0))
  const groups = army.flatMap(w => w.groups)
  assert.ok(groups.every(g => !officers.includes(g.kind)))
  if (!level.questId) assert.equal(groups.some(g => g.kind === 'absorbguard'), rules === 3)
  assert.ok(copy.enemies.length && copy.enemies.every(u => !u.combat && !u.horde))
  assert.deepEqual(copy.enemies, e.enemies)
  assert.deepEqual(copy.stats, e.stats)
  for (let i = 0; i < 90; i++) { e.step(); copy.step() }
  assert.deepEqual(copy.drainEvents(), e.drainEvents())
  assert.deepEqual(copy.enemies, e.enemies)
}

test('pre-tactics checkpoints replay campaign, side and generated armies without officers or new combat skills', () => {
  const options = { seed: 1, biome: 'random', lanes: 1 } as const
  const quest = QUESTS.find(q => q.id === 'clay-stamps')!
  for (const version of [undefined, 2, 3] as const) {
    replayOldBattle(version, 7, rules => getLevel(37, 'easy', rules === undefined, rules === 3, false))
    replayOldBattle(version, 3, rules => questLevel(quest, rules === undefined, rules === 3, false))
    replayOldBattle(version, 23, rules => endlessLevel(options, 'easy', rules === 3, false))
  }
})

test('each commander debuts with a formation on every campaign difficulty', () => {
  for (const difficulty of DIFFICULTY_ORDER) for (const [i, n] of [37, 49, 61].entries()) {
    const { waves } = getLevel(n, difficulty)
    assert.ok(waves.some(w => w.horde && w.groups.some(g => g.kind === officers[i])))
  }
})

test('endless armies keep growing, rotate commanders every five waves and preserve old boss escorts', () => {
  const options = { seed: 93, biome: 'meadow', lanes: 3 } as const
  assert.equal(endlessLevel(options).tactics, true)
  assert.equal(endlessLevel(options, 'normal', true, false).tactics, false)
  for (const d of DIFFICULTY_ORDER) for (const lanes of [1, 4]) {
    let previous = 0
    for (let w = 1; w <= 80; w++) {
      // Isolate the original horde schedule from the new mixed reserve companies.
      const wave = endlessWave(options.seed, lanes, d, w, true, true, false)
      const old = endlessWave(options.seed, lanes, d, w, true, false)
      const leader = checkArmy(wave, old, lanes, 34)
      assert.ok(units(wave) > previous && units(wave) - units(old) <= 180)
      previous = units(wave)
      if (w <= 15) assert.deepEqual(wave, old)
      const peak = w >= 23 && w % 5 === 3
      assert.equal(!!wave.horde, peak)
      assert.equal(leader, peak ? officers[(w - 23) / 5 % 3] : undefined)
      if (d === 'normal' && w === 63) assert.ok(units(wave) >= 300)
    }
  }
})
