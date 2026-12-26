import assert from 'node:assert/strict'
import test from 'node:test'
import { Commander } from '../src/web/minigames/star-claw/commander'
import { Battle } from '../src/web/minigames/star-claw/engine'
import { getLevel } from '../src/web/minigames/star-claw/levels'
import { capture, fits, pack, restore, unpack, write, type Snapshot } from '../src/web/minigames/star-claw/snapshot'
import type { BattleConfig } from '../src/web/minigames/star-claw/types'

const run = (battle: Battle, generals: readonly Commander[], seconds: number) => { for (let n = 0; n < seconds * 15 && battle.winner === null; n++) { for (const general of generals) general.update(); battle.step() } }
/** Everything a snapshot holds is compared, so nothing that matters can differ. The numbers of shots in the air are the only thing that is dealt out anew. */
const state = (battle: Battle, generals: readonly Commander[]) => write({ ...capture(battle, generals), rows: { ...capture(battle, generals).rows, log: 0, heavy: 0 } })

function campaign(n: number) {
  const spec = getLevel(n), battle = new Battle(spec.config, spec.seed * 1000 + 1)
  return { battle, generals: [new Commander(battle, 1, { wit: spec.wit, doctrine: spec.doctrine, seed: 1 }), new Commander(battle, 0, { seed: 18 })] }
}
// One battle per race and per sky that keeps something to itself: capsules, lightning, meteors.
for (const [level, at] of [[24, 70], [15, 85], [35, 60], [49, 100], [55, 45], [10, 95]] as const) test(`level ${level} goes on from a snapshot exactly as it would have without one`, async () => {
  const { battle, generals } = campaign(level)
  battle.drawing = true
  run(battle, generals, at)
  const shot = await unpack(await pack(capture(battle, generals))) as Snapshot, again = restore(shot)
  again.battle.drawing = true
  assert.equal(state(again.battle, again.generals), state(battle, generals), 'right after loading')
  battle.fx.length = again.battle.fx.length = 0
  run(battle, generals, 45); run(again.battle, again.generals, 45)
  assert.equal(again.battle.time, battle.time)
  assert.equal(state(again.battle, again.generals), state(battle, generals), 'three quarters of a minute later')
})

test('a battle taken out of its box again and again ends like the one that never was in it', () => {
  const plain = campaign(7), boxed = campaign(7)
  run(plain.battle, plain.generals, 900)
  let { battle, generals } = boxed
  for (let n = 0; n < 60 && battle.winner === null; n++) { run(battle, generals, 15); ({ battle, generals } = restore(capture(battle, generals))) }
  assert.notEqual(battle.winner, null)
  assert.equal(state(battle, generals), state(plain.battle, plain.generals))
})

test('custom rules survive as well', () => {
  const config: BattleConfig = { map: 'ice', layout: 3, sides: [{ race: 'human', gold: 900, eco: 1.4, mods: { damage: .2 }, arms: [1.2, 1, 1], zeal: 1.5, hull: 1.2, wear: .8, ward: .05 }, { race: 'swarm', gold: 900, eco: 1 }],
    colossus: { side: 1, first: 20, every: 25, area: 6, damage: 120, jam: .1 }, mission: { kind: 'last', seconds: 150 } }
  const battle = new Battle(config, 5), generals = [new Commander(battle, 0, { seed: 3 }), new Commander(battle, 1, { seed: 4 })]
  run(battle, generals, 60)
  const again = restore(capture(battle, generals))
  run(battle, generals, 200); run(again.battle, again.generals, 200)
  assert.equal(state(again.battle, again.generals), state(battle, generals))
  assert.equal(battle.winner, 0); assert.ok(battle.time <= 151)
  const bare = new Battle({ ...config, barren: true, mission: undefined, colossus: undefined }, 5)
  assert.equal(bare.contest.sites.length, 0)
  run(bare, [new Commander(bare, 0, {}), new Commander(bare, 1, {})], 30)
  assert.equal(restore(capture(bare)).battle.contest.sites.length, 0)
})

test('a damaged or foreign snapshot is turned down', () => {
  const { battle, generals } = campaign(2), shot = capture(battle, generals)
  assert.ok(fits(shot))
  for (const bad of [null, {}, { ...shot, v: 2 }, { ...shot, print: 'x' }, { ...shot, rows: {} }]) { assert.equal(fits(bad), false); assert.throws(() => restore(bad as Snapshot)) }
})

test('the ledger of guns adds up to what has fallen', () => {
  const { battle, generals } = campaign(12)
  run(battle, generals, 240)
  const { tally } = battle.crowd, sum = (row: ArrayLike<number>, side: number) => Array.from(row).slice(side * row.length / 2, (side + 1) * row.length / 2).reduce((a, b) => a + b, 0)
  for (const side of [0, 1] as const) {
    assert.equal(sum(tally.lost, side), battle.sides[side].stats.lost)
    assert.ok(sum(tally.kills, 1 - side) > battle.sides[side].stats.lost * .7, 'most of them fall to a gun, the rest to tactics, burning ground and the sky')
    assert.ok(sum(tally.harm, side) > 0)
  }
})
