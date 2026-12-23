import assert from 'node:assert/strict'
import test from 'node:test'
import { CheckpointEngine, checkpointLevel, restoreCheckpoint, saveCheckpoint } from '../src/web/minigames/hero-towers/checkpoint'
import { CHEAT_GOLD } from '../src/web/minigames/hero-towers/engine'
import { QUESTS, questLevel } from '../src/web/minigames/hero-towers/quests'

test('heart rewards in all side missions and trials are repeatable and survive a save and replay', () => {
  for (const q of QUESTS) {
    const e = new CheckpointEngine(questLevel(q))
    const start = e.gold
    assert.ok(e.grant(), q.id)
    assert.equal(e.gold, start + CHEAT_GOLD)
    assert.deepEqual(e.drainEvents().filter(ev => ev.t === 'grant'), [{ t: 'grant', amount: CHEAT_GOLD }])
    assert.ok(e.callWave())
    e.step()
    const before = e.gold
    assert.ok(e.grant())
    assert.equal(e.gold, before + CHEAT_GOLD)
    const saved = saveCheckpoint(e)
    assert.deepEqual(saved.actions.filter(a => a[1] === 'grant'), [[0, 'grant'], [1, 'grant']])
    const restored = restoreCheckpoint(checkpointLevel(saved), saved)
    assert.ok(restored, q.id)
    assert.equal(restored.gold, e.gold)
    assert.equal(restored.lives, e.lives)
    assert.deepEqual(restored.drainEvents(), [])
    assert.deepEqual(saveCheckpoint(restored), saved)
  }
})

test('resumed older side missions and trials can claim and save the heart reward', () => {
  for (const kind of ['side', 'trial']) {
    const q = QUESTS.find(q => q.kind === kind)!
    const older = saveCheckpoint(new CheckpointEngine(questLevel(q, true)))
    const e = restoreCheckpoint(checkpointLevel(older), older)!
    assert.ok(e.grant())
    assert.equal(e.gold, older.gold + CHEAT_GOLD)
    const saved = saveCheckpoint(e)
    assert.equal(restoreCheckpoint(checkpointLevel(saved), saved)?.gold, e.gold)
  }
})
