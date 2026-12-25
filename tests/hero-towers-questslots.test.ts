import assert from 'node:assert/strict'
import test, { type TestContext } from 'node:test'
import { Bot } from '../src/web/minigames/hero-towers/bot'
import {
  clearSlot, nextStoryLevel, questUnlocked, readQuestStars, readSlot, saveQuestStars, writeSlot,
} from '../src/web/minigames/hero-towers/campaign'
import { CheckpointEngine, isCheckpoint, restoreCheckpoint, saveCheckpoint } from '../src/web/minigames/hero-towers/checkpoint'
import { endlessLevel } from '../src/web/minigames/hero-towers/endless'
import { STEP } from '../src/web/minigames/hero-towers/engine'
import { getLevel, LEVEL_COUNT } from '../src/web/minigames/hero-towers/levels'
import { QUESTS, questLevel } from '../src/web/minigames/hero-towers/quests'
import { TECH, TECH_MAX } from '../src/web/minigames/hero-towers/tech'

function installStorage(t: TestContext) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const data = new Map<string, string>()
  const storage = {
    blocked: false,
    getItem(key: string) { return data.get(key) ?? null },
    setItem(key: string, value: string) {
      if (this.blocked) throw new Error('Storage full')
      data.set(key, value)
    },
    removeItem(key: string) { data.delete(key) },
  }
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage })
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous)
    else Reflect.deleteProperty(globalThis, 'localStorage')
  })
  return storage
}

test('optional missions unlock exactly at their story threshold, including easy wins, with no gaps', () => {
  const cleared: Record<string, number> = {}
  for (let n = 0; n <= LEVEL_COUNT; n++) {
    if (n) cleared[n] = 0
    for (const q of QUESTS) assert.equal(questUnlocked(q, cleared), n >= q.unlock)
  }
  delete cleared[1]
  for (const q of QUESTS) assert.equal(questUnlocked(q, cleared), false)
})

test('side quests and trials restore their own field and reject changed IDs, modes and tuning', () => {
  // Reach map changes (collapses, caves and detours) with a veteran party before taking the save.
  const tech = Object.fromEntries(Object.keys(TECH).map(k => [k, TECH_MAX]))
  for (const q of QUESTS) {
    const e = new CheckpointEngine(questLevel(q), 42, { tech, hero: { id: 'ranger', xp: 46700 } })
    assert.equal(e.maxLives, q.lives)
    assert.equal(e.gold, Math.round(q.gold * 1.25 / 10) * 10)
    const bot = new Bot(e)
    const target = Math.max(3, ...e.level.events.map(ev => ev.wave))
    while (e.time < 280 && e.phase !== 'lost' && e.phase !== 'won' && e.wave < target) {
      bot.think(STEP)
      e.step()
      e.drainEvents()
    }
    assert.equal(e.wave, target, q.id)
    const saved = JSON.parse(JSON.stringify(saveCheckpoint(e)))
    assert.equal(saved.questId, q.id)
    const resumed = restoreCheckpoint(questLevel(q), saved)
    assert.ok(resumed)
    assert.deepEqual(resumed.enemies, e.enemies)
    assert.deepEqual(resumed.towers, e.towers)
    assert.deepEqual(resumed.padState, e.padState)
    assert.deepEqual(saveCheckpoint(resumed), saveCheckpoint(e))
    for (let i = 0; i < 120; i++) {
      resumed.step()
      e.step()
      assert.deepEqual(resumed.drainEvents(), e.drainEvents())
    }
    assert.equal(restoreCheckpoint(getLevel(e.n, q.difficulty), saved), null)
    assert.equal(restoreCheckpoint(e.level, { ...saved, questId: undefined }), null)
    for (const patch of [
      { questId: null }, { questId: 'unknown' }, { questId: '' }, { level: q.unlock - 1 },
      { endless: { seed: 2, lanes: 1, biome: 'meadow' } },
      { difficulty: q.difficulty === 'easy' ? 'normal' : 'easy' },
    ]) assert.equal(isCheckpoint({ ...saved, ...patch }), false)
  }
})

test('quests have a separate battle slot and cannot be loaded from the story or endless slots', t => {
  const storage = installStorage(t)
  assert.ok(writeSlot(new CheckpointEngine(getLevel(1)), 'off'))
  assert.ok(writeSlot(new CheckpointEngine(endlessLevel({ seed: 42, lanes: 1, biome: 'random' }, 'normal')), 'all'))
  const story = readSlot('story')
  const endless = readSlot('endless')
  assert.ok(story && story !== 'invalid' && story.battle.level === 1)
  assert.ok(endless && endless !== 'invalid' && endless.battle.endless?.seed === 42)
  for (const q of QUESTS.slice(0, 2)) {
    assert.ok(writeSlot(new CheckpointEngine(questLevel(q)), 'hero'))
    const slot = readSlot('quest')
    assert.ok(slot && slot !== 'invalid' && slot.battle.questId === q.id && slot.auto === 'hero')
  }
  const quest = readSlot('quest')
  clearSlot('quest')
  assert.equal(readSlot('quest'), null)
  assert.deepEqual(readSlot('story'), story)
  assert.deepEqual(readSlot('endless'), endless)
  for (const mode of ['story', 'endless'] as const) {
    storage.setItem('hero-towers:beacons:' + mode, JSON.stringify(quest))
    assert.equal(readSlot(mode), 'invalid')
  }
  storage.setItem('hero-towers:beacons:quest', JSON.stringify(story))
  assert.equal(readSlot('quest'), 'invalid')
})

test('quest victories retain zero stars and personal bests without changing campaign progression', t => {
  const storage = installStorage(t)
  const [side, trial] = QUESTS
  const key = 'hero-towers:beacons:quest-stars'
  storage.setItem(key, JSON.stringify({ unknown: 1, [trial.id]: 4, [side.id]: '1' }))
  saveQuestStars('unknown', 3)
  saveQuestStars(side.id, 1.5)
  assert.deepEqual(readQuestStars(), {})
  saveQuestStars(side.id, 0)
  assert.deepEqual(readQuestStars(), { [side.id]: 0 })
  storage.blocked = true
  saveQuestStars(trial.id, 3)
  saveQuestStars(trial.id, 2)
  assert.deepEqual(readQuestStars(), { [side.id]: 0, [trial.id]: 3 })
  storage.blocked = false
  saveQuestStars(side.id, 2)
  saveQuestStars(side.id, 1)
  assert.deepEqual(JSON.parse(storage.getItem(key)!), { [side.id]: 2, [trial.id]: 3 })
  assert.equal(nextStoryLevel(readQuestStars()), 1)
  assert.equal(storage.getItem('pixel-repair-lab:minigames:hero-towers:cleared'), null)
  assert.equal(storage.getItem('pixel-repair-lab:minigames:hero-towers:stars'), null)
  assert.equal(storage.getItem('pixel-repair-lab:minigames:hero-towers:medals'), null)
})
