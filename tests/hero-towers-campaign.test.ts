// Stand-ins for a player hold the campaign with the hero and workshop a player brings to each level (see seasoned()).
// Whole battles take a while, so this plays a sample. After a change to the numbers let the script below play all levels
// with other seeds. It prints how each battle ends.
//   node --import tsx scripts/check-hero-towers-balance.mjs planner 1-80 normal 8,9
import assert from 'node:assert/strict'
import test from 'node:test'
import { flak, planner, seasoned } from '../scripts/hero-towers-planner'
import { Bot, runLevel } from '../src/web/minigames/hero-towers/bot'
import { Engine, STEP } from '../src/web/minigames/hero-towers/engine'
import { getLevel } from '../src/web/minigames/hero-towers/levels'
import type { Difficulty, TowerKind } from '../src/web/minigames/hero-towers/types'

const play = (n: number, difficulty: Difficulty, seed: number, player?: typeof planner) => runLevel(n, { difficulty, seed, player, ...seasoned(n, difficulty) })
/** The planner buys for the waves ahead, the autopilot builds the same towers everywhere. A level that both of them lose
 * three times over is out of reach. */
const beyond = (levels: number[], difficulty: Difficulty) => levels.filter(n =>
  ![1, 2, 3].some(seed => play(n, difficulty, seed, planner).won || play(n, difficulty, seed).won))

test('whoever plans for the waves ahead can win the campaign, and the same battle ends the same way twice', () => {
  assert.deepEqual(beyond([10, 20, 30, 40, 50, 60, 70, 80], 'normal'), [])
  assert.deepEqual(play(17, 'normal', 1, planner), play(17, 'normal', 1, planner))
})

test('hard and expert can be won from the first chapters to the last', () => {
  assert.deepEqual(beyond([8, 44, 72], 'hard'), [])
  assert.deepEqual(beyond([8, 28, 60], 'expert'), [])
  assert.ok([1, 2, 3].some(seed => play(80, 'expert', seed, flak).won), 'the last level falls to whoever builds against its wyverns')
})

test('late in the campaign neither towers nor a grown hero hold a level alone', () => {
  for (const n of [48, 64, 80]) for (const mode of ['towers', 'hero'] as const) {
    const e = new Engine(getLevel(n), 1, seasoned(n))
    const bot = new Bot(e, mode)
    while (e.phase !== 'won' && e.phase !== 'lost' && e.time < 2400) {
      bot.think(STEP)
      if (e.canCallWave() && !e.enemies.length) e.callWave()
      e.step()
      e.events.length = 0
    }
    assert.equal(e.phase, 'lost', `level ${n} falls to ${mode} alone`)
  }
})

test('late in the campaign no sort of tower holds a level on its own, not even beside a grown hero', () => {
  // The five that reach road and sky and used to hold the most, each with all the gold of the battle behind it.
  const held = (['fire', 'ballista', 'binding', 'mage', 'rocket'] as TowerKind[]).map(kind =>
    [kind, ...[58, 64, 70].filter(n => runLevel({ ...getLevel(n), towers: [kind] }, { seed: 1, ...seasoned(n) }).won)])
  for (const [kind, ...levels] of held) assert.ok(levels.length <= 1, `${kind} alone holds ${levels.join(', ')}`)
})
