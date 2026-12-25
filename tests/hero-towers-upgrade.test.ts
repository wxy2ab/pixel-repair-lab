import assert from 'node:assert/strict'
import test from 'node:test'
import { CheckpointEngine, isCheckpoint, restoreCheckpoint, saveCheckpoint } from '../src/web/minigames/hero-towers/checkpoint'
import { endlessWave } from '../src/web/minigames/hero-towers/endless'
import { ENEMY_UNLOCK } from '../src/web/minigames/hero-towers/enemies'
import { Engine, STEP } from '../src/web/minigames/hero-towers/engine'
import { getLevel } from '../src/web/minigames/hero-towers/levels'
import { QUESTS, questLevel } from '../src/web/minigames/hero-towers/quests'
import { SPECIALISTS } from '../src/web/minigames/hero-towers/reinforcements'
import { computeTowerStats } from '../src/web/minigames/hero-towers/towers'
import type { WaveDef } from '../src/web/minigames/hero-towers/types'

const oldStory = (n: number) => getLevel(n, 'normal', false, true, true, true, false)
/** Before the troops wore chevrons. */
const released = (n: number) => getLevel(n, 'normal', false, true, true, true, true, true, true, false)
/** Rules 5 with reserves, before battles paced their threats. */
const reserves = (n: number) => getLevel(n, 'normal', false, true, true, true, true, false)
const units = (waves: WaveDef[]) => waves.flatMap(w => w.groups).reduce((sum, g) => sum + g.count, 0)

test('armoured troops can take one opening bolt, fast shots or magic can strip the guard', () => {
  assert.deepEqual(computeTowerStats('ballista',4).dmg, [88,124])
  assert.equal(computeTowerStats('ballista',4,'sniper').dmg[1], 124 * 1.8)
  const e = new Engine(released(40))
  const knight = e.spawnEnemy('knight',0,1)
  const old = new Engine(oldStory(40)).spawnEnemy('knight',0,1)
  assert.ok(!old.openingGuard)
  assert.ok(Math.abs(knight.maxHp / old.maxHp - 1.16) < 1e-6)
  const hit = () => e.damage(knight, 100, 'physical', null, 0)
  assert.ok(Math.abs(hit() - 18) < 1e-6)
  assert.equal(hit(), 40)
  const second = e.spawnEnemy('knight',0,2)
  assert.equal(e.damage(second, 20, 'magic', null, 0), 20)
  assert.equal(e.damage(second, 100, 'physical', null, 0), 40)
  assert.ok(!new Engine(getLevel(11)).spawnEnemy('knight',0,1).openingGuard)
  assert.ok(!e.spawnEnemy('knight',0,1,0,true).openingGuard)
  const grunt = e.spawnEnemy('grunt',0,1)
  assert.equal(grunt.maxHp, 36 * e.level.hpMul)
  assert.ok(!grunt.openingGuard)
})

test('reserves arrive on schedule without replacing regular waves or changing boss escorts', () => {
  const seen = new Set<string>()
  for (let n = 1; n <= 80; n++) {
    const old = oldStory(n).waves
    const level = reserves(n)
    assert.equal(level.waves.length,old.length)
    assert.equal(units(level.waves) > units(old), n >= 5, 'level ' + n)
    level.waves.forEach((w,i) => {
      if (i < 2 || w.boss || w.elite) assert.deepEqual(w,old[i])
      assert.deepEqual(w.groups.slice(0,old[i].groups.length),old[i].groups)
      for (const g of w.groups.slice(old[i].groups.length)) {
        assert.ok(g.count > 0 && old[i].groups.some(original => original.path === g.path) && ENEMY_UNLOCK[g.kind] <= n,
          'invalid reserve ' + g.kind + ' at level ' + n)
        if (SPECIALISTS.includes(g.kind) && !seen.has(g.kind)) {
          assert.equal(n, ENEMY_UNLOCK[g.kind])
          seen.add(g.kind)
        }
      }
    })
  }
  assert.deepEqual([...seen], SPECIALISTS)
})

test('endless reinforcements increase beyond the initial ten waves and preserve boss cadence', () => {
  let added = 0
  for (let wave = 1; wave <= 120; wave++) {
    const def = endlessWave(719,2,'normal',wave,true,true,true,true,false)
    const old = endlessWave(719,2,'normal',wave,true,true,false)
    const delta = units([def]) - units([old])
    assert.ok(delta >= added)
    assert.equal(delta > 0,wave >= 6)
    assert.deepEqual(def.boss,old.boss)
    assert.deepEqual(def.elite,old.elite)
    added = delta
  }
})

test('saves from before reinforcements keep their formations, purse and armour after re-saving', () => {
  const trial = QUESTS.find(q => q.id === 'mine-shift')!
  for (const [current, old] of [[getLevel(40),oldStory(40)], [questLevel(trial),questLevel(trial,false,true,true,true,true,false)]]) {
    assert.notDeepEqual(current.waves, old.waves)
    const e = new CheckpointEngine(old)
    assert.ok(e.level.map.pads.some((_,i) => e.build(i,'archer')))
    assert.ok(e.callWave())
    for (let i = 0; i < 6 / STEP; i++) e.step()
    const save = JSON.parse(JSON.stringify(saveCheckpoint(e)))
    assert.equal(save.reinforced, undefined)
    assert.equal(isCheckpoint({...save,reinforced:2}),false)
    const copy = restoreCheckpoint(current,save)!
    assert.deepEqual(copy.level.waves, old.waves)
    assert.equal(copy.gold,e.gold)
    assert.equal(copy.level.gold, old.gold)
    assert.ok(!copy.spawnEnemy('knight',0,1).openingGuard)
    assert.equal(saveCheckpoint(copy).reinforced,undefined)
    assert.equal(saveCheckpoint(new CheckpointEngine(current)).reinforced,true)
  }
})
