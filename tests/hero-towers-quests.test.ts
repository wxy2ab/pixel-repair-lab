import assert from 'node:assert/strict'
import test from 'node:test'
import { runLevel } from '../src/web/minigames/hero-towers/bot'
import { CHAPTERS, CHAPTER_SIZE, chapterLevel } from '../src/web/minigames/hero-towers/chapters'
import { CheckpointEngine, isCheckpoint, restoreCheckpoint, saveCheckpoint } from '../src/web/minigames/hero-towers/checkpoint'
import { ENEMIES } from '../src/web/minigames/hero-towers/enemies'
import { heroXpFor } from '../src/web/minigames/hero-towers/hero'
import { towerUnlockLevel } from '../src/web/minigames/hero-towers/levels'
import { QUESTS, questLevel } from '../src/web/minigames/hero-towers/quests'
import { TOWERS } from '../src/web/minigames/hero-towers/towers'

test('every chapter has a separate, bilingual expedition with a new route and its own dispatch', () => {
  assert.equal(QUESTS.length, CHAPTERS.length)
  assert.equal(new Set(QUESTS.map(q => q.id)).size, QUESTS.length)
  for (const [index, q] of QUESTS.entries()) {
    assert.match(q.id, /^[a-z]+(?:-[a-z]+)*$/)
    assert.equal(q.kind, index % 2 ? 'trial' : 'side')
    assert.equal(q.unlock, index * CHAPTER_SIZE + (q.kind === 'side' ? 2 : CHAPTER_SIZE))
    assert.notEqual(q.template, chapterLevel(q.unlock).template)
    for (const text of [q.title, q.story, q.objective, q.after]) {
      assert.match(text.zh, /[\u4e00-\u9fff]/, q.id)
      assert.match(text.en, /[a-z]/i, q.id)
    }
  }
})

test('optional battles use legal towers, actual ambushes, and only open routes', () => {
  for (const q of QUESTS) {
    const d = questLevel(q)
    assert.equal(d.questId, q.id)
    assert.equal(d.questMap, 2)
    assert.equal(d.map.scene.site, q.id)
    assert.ok(d.map.nodes.length >= 6, q.id)
    const focus = d.map.scene.focus
    assert.ok(d.map.decor.some(p => Math.hypot(p.x - focus.x, p.z - focus.z) < .2), q.id)
    assert.equal(d.number, q.unlock)
    assert.equal(d.difficulty, q.difficulty)
    assert.equal(d.map.biome, CHAPTERS[d.region].biome)
    assert.ok(d.towers.length >= 3 && new Set(d.towers).size === d.towers.length, q.id)
    assert.ok(d.towers.every(k => towerUnlockLevel(k) <= q.unlock), q.id)
    assert.ok(d.towers.some(k => TOWERS[k].targets === 'both'), q.id)
    assert.equal(d.map.caves.length, q.cave ? 1 : 0)
    assert.equal(d.map.detours.length, q.detour ? 1 : 0)
    assert.equal(d.map.raise.length, q.rise ? 2 : 0)
    assert.equal(d.map.sink.length, q.sink ? 2 : 0)
    assert.equal(d.map.ruined.length, q.ruins ?? 0)
    assert.equal(d.map.neutral.length, q.neutral ?? 0)
    assert.ok(d.waves.at(-1)?.boss)
    const seen = new Set<number>()
    for (const [i, wave] of d.waves.entries()) {
      for (const g of wave.groups) {
        assert.ok(ENEMIES[g.kind], g.kind)
        assert.ok(g.count > 0 && g.gap > 0)
        assert.ok(g.path < d.map.lanes || d.events.some(ev =>
          ev.kind === 'cave' && ev.wave <= i + 1 && d.map.caves[ev.cave].path === g.path), q.id)
        seen.add(g.path)
      }
    }
    assert.equal(seen.size, d.map.lanes + d.map.caves.length, q.id)
  }
  const finale = questLevel(QUESTS.at(-1)!)
  assert.equal(finale.waves.length, 7)
  assert.ok(finale.waves.every(w => w.boss))
  assert.equal(finale.lives, 1)
})

test('replays use the original quest battlefield for both generations of rules 5 saves', () => {
  const q = QUESTS[0]
  const current = questLevel(q)
  const old = questLevel(q, false, true, true, true, false)
  assert.notDeepEqual(old.map.pads, current.map.pads)
  assert.notDeepEqual(old.map.nodes, current.map.nodes)
  for (const [def, other] of [[old, current], [current, old]]) {
    const e = new CheckpointEngine(def)
    assert.ok(e.build(0, 'archer'))
    assert.ok(e.harvestNode(0))
    for (let i = 0; i < 30; i++) e.step()
    const saved = JSON.parse(JSON.stringify(saveCheckpoint(e)))
    assert.equal(saved.rules, 5)
    assert.equal(saved.questMap, def.questMap)
    assert.equal(isCheckpoint({ ...saved, questMap: 3 }), false)
    assert.equal(isCheckpoint({ ...saved, questMap: 2, rules: 4 }), false)
    assert.equal(isCheckpoint({ ...saved, questMap: 2, questId: undefined }), false)
    const resumed = restoreCheckpoint(other, saved)
    assert.ok(resumed)
    assert.deepEqual(resumed.level.map, def.map)
    assert.deepEqual(resumed.hero, e.hero)
    assert.deepEqual(resumed.towers, e.towers)
    assert.equal(saveCheckpoint(resumed).questMap, def.questMap)
  }
})

test('all side stories and trials can be won using Aileen and no workshop bonuses', () => {
  // Use one level of hero training per completed chapter, capped at 12 out of 20.
  for (const q of QUESTS) {
    const xp = heroXpFor(Math.min(12, 1 + Math.floor(q.unlock / CHAPTER_SIZE)))
    const battle = questLevel(q)
    const result = runLevel(battle, { hero: { id: 'knight', xp }, maxTime: 600 })
    assert.ok(result.won, q.id + ' stopped on wave ' + result.waves)
    assert.equal(result.waves, battle.waves.length)
  }
})
