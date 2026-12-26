import assert from 'node:assert/strict'
import test from 'node:test'
import { Bot, type BotMode } from '../src/web/minigames/hero-towers/bot'
import { Engine, STEP } from '../src/web/minigames/hero-towers/engine'
import { DIFFICULTY_ORDER, getLevel } from '../src/web/minigames/hero-towers/levels'
import { QUESTS, questLevel } from '../src/web/minigames/hero-towers/quests'
import type { LevelDef } from '../src/web/minigames/hero-towers/types'

const waveSizes = (def: LevelDef) => def.waves.map(w => w.groups.reduce((sum, g) => sum + g.count, 0))

test('saved battles keep the former difficulty tables and quest formations when new battles use reserves', () => {
  const before = [
    [3, 4, 5, 6, 3, 4], [4, 5, 6, 8, 3, 4], [6, 7, 9, 11, 5, 6], [7, 6, 10, 13, 6, 7],
  ]
  for (const [i, difficulty] of DIFFICULTY_ORDER.entries()) {
    const old = getLevel(2, difficulty, true)
    const current = getLevel(2, difficulty)
    assert.equal(old.legacy, true)
    assert.equal(old.finalHpMul, undefined)
    assert.deepEqual(waveSizes(old), before[i])
    assert.notEqual(current, old)
    assert.ok(waveSizes(current).every((size, j) => size > before[i][j]))
    assert.equal(getLevel(2, difficulty, true), old)
  }
  const appleCart = QUESTS.find(q => q.id === 'apple-cart')!
  assert.deepEqual(waveSizes(questLevel(appleCart, true)), [8, 22, 16, 27])
  assert.ok(waveSizes(questLevel(appleCart)).at(-1)! > 60)
  assert.deepEqual(waveSizes(questLevel(appleCart, true)), [8, 22, 16, 27])
})

function defend(n: number, mode: BotMode) {
  const e = new Engine(getLevel(n))
  const bot = new Bot(e, mode)
  const kills: number[] = []
  let burst = 0, start = 0, end = 0
  while (e.phase !== 'won' && e.phase !== 'lost' && e.time < 600) {
    bot.think(STEP)
    if (mode !== 'all' && e.canCallWave() && !e.enemies.length) e.callWave()
    e.step()
    for (const event of e.drainEvents()) {
      if (event.t === 'boss' && event.tier === 3) start = e.time
      if (event.t !== 'kill') continue
      if (event.boss === 3) end = e.time
      kills.push(e.time)
      while (kills[0] <= e.time - 3) kills.shift()
      burst = Math.max(burst, kills.length)
    }
  }
  return { phase: e.phase, kills: e.stats.kills, burst, duel: end - start }
}

test('opening battles reward grouped attacks, and towers and hero abilities both matter', () => {
  for (const n of [1, 2, 3, 4]) {
    assert.ok(waveSizes(getLevel(n))[0] >= 8)
    const run = defend(n, 'all')
    assert.equal(run.phase, 'won')
    assert.ok(run.kills >= 130 && run.burst >= 15, 'level ' + n + ' offers a crowd to clear')
    assert.ok(run.duel > 0 && run.duel < 150, 'level ' + n + ' ends in a brisk boss fight')
  }
  // The first levels forgive a player who forgets one of the two. From the fourth on nobody gets through without both.
  assert.equal(defend(4, 'towers').phase, 'lost')
  assert.equal(defend(4, 'hero').phase, 'lost')
})
