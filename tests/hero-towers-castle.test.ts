import assert from 'node:assert/strict'
import test from 'node:test'
import { CASTLE_TIERS } from '../src/web/minigames/hero-towers/castle'
import { CheckpointEngine, checkpointLevel, restoreCheckpoint, saveCheckpoint } from '../src/web/minigames/hero-towers/checkpoint'
import { endlessLevel } from '../src/web/minigames/hero-towers/endless'
import { Engine, STEP } from '../src/web/minigames/hero-towers/engine'
import { getLevel } from '../src/web/minigames/hero-towers/levels'
import { QUESTS, questLevel } from '../src/web/minigames/hero-towers/quests'

test('the castle charges for one tier at a time without granting lives or occupying a tower pad', () => {
  const e = new Engine(getLevel(1), 1, { tech: { engineering: 5 } })
  const lives = e.lives, pads = e.padState.slice(), towers = e.towers.slice()
  assert.equal(e.castleLevel, 1)
  for (const [i, cost] of [2800, 5800, 10800].entries()) {
    e.gold = cost - 1
    assert.equal(e.upgradeCastle(), false)
    assert.equal(e.gold, cost - 1)
    assert.equal(e.castleLevel, i + 1)
    e.gold = cost
    assert.ok(e.upgradeCastle())
    assert.equal(e.gold, 0)
    assert.equal(e.castleLevel, i + 2)
  }
  e.gold = 50000
  assert.equal(e.upgradeCastle(), false)
  assert.equal(e.castleLevel, 4)
  assert.equal(e.gold, 50000)
  assert.equal(e.lives, lives)
  assert.equal(e.maxLives, lives)
  assert.deepEqual(e.padState, pads)
  assert.deepEqual(e.towers, towers)
})

function atGate(level: number) {
  const def = getLevel(1)
  const gate = def.map.castle, { x, z } = gate
  // The longer road comes physically closer before turning away and circling back to the gate.
  const paths = [
    [{ x: x - 20, z: z + 1 }, { x: x - 2.5, z: z + 1 }, { x: x - 2.5, z: z + 2 }, { x, z: z + 2 }, gate],
    [{ x: x - 12, z }, gate],
  ]
  const e = new Engine({ ...def, gold: 50000, waves: [{ groups: [] }], map: { ...def.map, lanes: 2, paths } })
  e.hero.unit.dead = true
  e.hero.respawnT = 60
  for (let i = 1; i < level; i++) assert.ok(e.upgradeCastle())
  e.callWave()
  const stationary = (kind: string, remaining: number, lane = 1) => {
    const enemy = e.spawnEnemy(kind, lane, e.paths[lane].length - remaining, 0)
    enemy.stunT = 30
    return enemy
  }
  return { e, stationary }
}

test('the basic keep does not fire even at the gate', () => {
  const { e, stationary } = atGate(1)
  const enemy = stationary('grunt', .5)
  for (let i = 0; i < 5 / STEP; i++) e.step()
  assert.equal(enemy.hp, enemy.maxHp)
  assert.ok(!e.events.some(ev => ev.t === 'shot'))
})

test('one gate archer respects range, armour, remaining path distance and reload against air and ground', () => {
  for (const level of [2, 3, 4]) for (const kind of ['knight', 'gargoyle']) {
    const { e, stationary } = atGate(level)
    const tier = CASTLE_TIERS[level - 1]
    const far = stationary(kind, tier.range + .1)
    e.step()
    assert.equal(e.projectiles.length, 0)
    const neighbour = stationary(kind, 5.5, 0)
    const front = stationary(kind, 3)
    e.step()
    assert.equal(e.projectiles.length, 1)
    const arrow = e.projectiles[0]
    assert.equal(arrow.target, front.id)
    assert.equal(arrow.type, 'physical')
    assert.equal(arrow.dmg, level * 6)
    const firedAt = e.time
    while (e.time - firedAt < tier.interval - STEP) e.step()
    assert.equal(e.events.filter(ev => ev.t === 'shot').length, 1)
    assert.equal(front.hp, front.maxHp - arrow.dmg * (1 - front.def.armor))
    assert.equal(neighbour.hp, neighbour.maxHp)
    assert.equal(far.hp, far.maxHp)
    e.step()
    e.step()
    assert.equal(e.events.filter(ev => ev.t === 'shot').length, 2)
  }
})

test('campaign, side quest, trial and endless saves replay only successful castle purchases', () => {
  const levels = [getLevel(1), ...QUESTS.slice(0, 2).map(q => questLevel(q)), endlessLevel({ seed: 9, biome: 'snow', lanes: 2 })]
  for (const def of levels) {
    const e = new CheckpointEngine(def)
    assert.equal(e.upgradeCastle(), false)
    assert.ok(e.grant())
    assert.ok(e.upgradeCastle())
    assert.ok(e.callWave())
    e.step()
    assert.ok(e.upgradeCastle())
    e.step()
    const saved = saveCheckpoint(e)
    assert.deepEqual(saved.actions.filter(a => a[1] === 'upgradeCastle'), [[0, 'upgradeCastle'], [1, 'upgradeCastle']])
    const restored = restoreCheckpoint(checkpointLevel(saved), saved)
    assert.ok(restored)
    assert.equal(restored.castleLevel, 3)
    assert.equal(restored.castleShotT, e.castleShotT)
    assert.deepEqual(saveCheckpoint(restored), saved)
  }
})
