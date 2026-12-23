// node --import tsx scripts/test-horde-rush-endless.mjs
// Stress fixture, NOT a survival record. Start at wave 95, let the horde hit an oversized
// core, and stop reinforcements after wave 110 to check the last unit leaves the field.
import assert from 'node:assert/strict'
import { endless } from '../games/horde-rush/campaign.ts'
import { capture, restore } from '../games/horde-rush/snapshot.ts'
import { Autopilot } from '../src/web/minigames/horde-rush/autopilot.ts'
import { Battle } from '../src/web/minigames/horde-rush/engine.ts'

const options = { seed: 414, difficulty: 'hard', topology: 'pass', gates: 1, biome: 'valley' }
const level = endless(options), battle = new Battle(level), pilot = new Autopilot(battle)
battle.start()
battle.wave = 94
battle.nextIn = 0
battle.core.hp = battle.core.max = 1e8
let saved = null, maxQueued = 0, maxWaiting = 0
const seen = new Map(), begun = new Map()
function tick(b) {
  if (b.wave === 110) b.nextIn = level.gap
  b.step()
  b.fx.length = 0
}
function digest(b) {
  const c = b.crowd
  return [b.wave, b.cleared, b.core.hp, b.gold, b.rng.state, b.tally, b.queue, b.bosses, c.count, c.x, c.z, c.hp]
}
while (battle.clock < 3600 && battle.cleared < 110 && battle.phase === 'playing') {
  tick(battle)
  if (saved) tick(saved)
  const { wave, queue, clock } = battle
  if (!begun.has(wave)) {
    begun.set(wave, clock)
    console.log('Wave', wave, 'starts', Math.round(clock), 's,', battle.cleared, 'held,', queue.length, 'groups waiting')
  }
  if (!saved && wave === 99) saved = restore(endless(options), capture(battle, pilot)).battle
  if (saved && wave === 100 && battle.bosses.some(o => o.wave === 100)) {
    assert.deepEqual(digest(saved), digest(battle))
    console.log('Wave 99 restored state matches through wave 100 boss arrival')
    saved = null
  }
  for (const o of battle.bosses) if (!seen.has(o.wave)) {
    const delay = clock - begun.get(o.wave)
    console.log('Boss', o.wave, o.rank, o.kind, 'released at', delay.toFixed(1), 's')
    seen.set(o.wave, o.rank)
    assert.ok(delay < level.gap, 'boss released before another regular wave')
  }
  maxQueued = Math.max(maxQueued, queue.length)
  maxWaiting = Math.max(maxWaiting, ...queue.map(g => wave - g.wave))
}
assert.equal(battle.phase, 'playing')
assert.equal(battle.cleared, 110)
assert.equal(battle.queue.length, 0)
assert.equal(saved, null)
assert.deepEqual([...seen], [[95,'mini'], [100,'major'], [105,'mini'], [110,'major']])
assert.ok(maxWaiting <= 2)
console.log({ maxQueued, maxWaiting, peak: battle.tally.most, seconds: Math.round(battle.clock), cleared: battle.cleared })
