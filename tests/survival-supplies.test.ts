import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buySurvivalConsumable, canUseSurvivalConsumable, createSurvivalState, deploySurvivalTurret, dropSurvivalChest, lockSurvivalCoins,
  requestSurvivalFieldSupply, stepSurvival, stepSurvivalSupplies, survivalConsumableCost, survivalFortune,
  survivalGearStats, survivalGrowth, survivalWeaponStats, survivalWeapons, useSurvivalConsumable, type SurvivalConfig, type SurvivalWeapon,
} from '../src/shared/survival'
import { takeSurvivalHit } from '../src/shared/survivalEncounters'

const config: SurvivalConfig = { width: 2400, height: 1800, durationSeconds: 720, requiredTasks: 3, setting: 'foundry', seed: 761 }
const still = { x: 0, y: 0 }
const emptyField = () => {
  const state = createSurvivalState(config, 'easy')
  state.enemies = []
  state.nextSpawn = Infinity
  return state
}

test('earned levels add small, bounded hull, defense and weapon growth in addition to skill points', () => {
  const state = emptyField(), initial = survivalWeaponStats(state, 'mortar')
  const target = createSurvivalState(config, 'easy').enemies[0]
  for (let level = 1; level <= 8; level++) {
    state.xp = state.xpGoal - 1
    state.nextFire = 0
    state.enemies = [{ ...target, x: state.player.x + 170, y: state.player.y, speed: 0, kind: 'scout', hp: 1 }]
    stepSurvival(state, still)
    assert.equal(state.player.maxHp, 65 + level)
    assert.equal(state.upgradePoints, level)
  }
  const grown = survivalWeaponStats(state, 'mortar')
  assert.equal(survivalGearStats(state).armor, 2)
  assert.ok(grown.damage > initial.damage && grown.damage <= initial.damage * 1.1)
  assert.ok(grown.interval < initial.interval && grown.interval >= initial.interval * .9)
  assert.deepEqual(survivalGrowth(100), { hull: 24, damagePercent: 16, hastePercent: 12, armor: 4 })
})

test('the very first level-up increases real damage and sustained fire for each source on the fixed-step clock', () => {
  function fire(level: number, source: SurvivalWeapon | 'nova' | 'turret') {
    const state = emptyField()
    const enemy = { ...createSurvivalState(config, 'easy').enemies[0], hp: 100000, speed: 0, armor: 0,
      kind: 'scout' as const, x: state.player.x + 70, y: state.player.y }
    state.level = level
    state.enemies = [enemy]
    state.equipped = []
    if (source === 'turret') {
      state.turretKits = 1
      deploySurvivalTurret(state)
    } else if (source === 'nova') state.upgrades.nova = 1
    else {
      state.equipped = [source]
      state.weapons[source] = { level: 1 }
    }
    const shots: number[] = []
    let firstDamage = 0
    for (let i = 0; i < (source === 'turret' ? 699 : 2400); i++) {
      stepSurvival(state, still)
      if (enemy.hitAt !== state.elapsed) continue
      if (!shots.length) firstDamage = Math.round((100000 - enemy.hp) * 100) / 100
      shots.push(state.tick)
    }
    return { shots, firstDamage }
  }
  for (const source of [...survivalWeapons, 'nova', 'turret'] as const) {
    const base = fire(1, source), trained = fire(2, source)
    assert.equal(trained.firstDamage, base.firstDamage * 101 / 100, source)
    assert.ok(trained.shots.some((tick, index) => tick < base.shots[index]), source)
    if (source === 'pulse') {
      assert.deepEqual([base.firstDamage, trained.firstDamage], [13, 13.13])
      assert.deepEqual([base.shots.length, trained.shots.length], [200, 202])
    }
  }
})

test('buying, healing, shields and resistance use the same wallet, damage and simulation clock as combat', () => {
  const state = emptyField()
  state.coins = survivalConsumableCost('medkit') - 1
  assert.equal(buySurvivalConsumable(state, 'medkit'), false)
  state.coins++
  assert.ok(buySurvivalConsumable(state, 'medkit'))
  assert.equal(state.coins, 0)
  assert.equal(useSurvivalConsumable(state, 'medkit'), false)
  assert.equal(state.consumables.medkit, 1)
  state.player.hp = 42
  assert.ok(useSurvivalConsumable(state, 'medkit'))
  assert.equal(state.player.hp, state.player.maxHp)
  assert.equal(state.consumables.medkit, 0)
  lockSurvivalCoins(state)
  for (const id of ['barrier', 'plating', 'haste', 'rapid'] as const) {
    assert.ok(buySurvivalConsumable(state, id))
    assert.ok(useSurvivalConsumable(state, id))
  }
  assert.equal(state.coins, 999999)
  assert.ok(buySurvivalConsumable(state, 'barrier'))
  assert.equal(canUseSurvivalConsumable(state, 'barrier'), false)
  assert.equal(takeSurvivalHit(state, 20), true)
  assert.equal(state.shield, 9)
  assert.equal(state.player.hp, 65)
  assert.equal(takeSurvivalHit(state, 30), false)
  const x = state.player.x
  stepSurvival(state, { x: 1, y: 0 })
  assert.ok(state.player.x - x > 11)
  assert.ok(survivalWeaponStats(state, 'pulse').interval < .6)
  state.tick = 20
  stepSurvival(state, still)
  takeSurvivalHit(state, 20)
  assert.equal(state.player.hp, 59)
  assert.equal(state.shield, 0)
  assert.ok(useSurvivalConsumable(state, 'barrier'))
  state.tick = state.buffs.barrier - 1
  stepSurvival(state, still)
  assert.equal(state.shield, 0)
  assert.equal(survivalGearStats(state).moveSpeed, 170)
  assert.equal(survivalWeaponStats(state, 'pulse').interval, .6)
  assert.equal(survivalGearStats(state).armor, 0)
  state.status = 'lost'
  assert.equal(buySurvivalConsumable(state, 'medkit'), false)
})

test('field pickups expire, trigger on approach and obey one cooldown for events and timed drops', () => {
  const state = emptyField()
  state.player.x = state.player.y = 14
  const first = state.nextFieldSupply
  assert.ok(first >= 65 * 20 && first <= 95 * 20)
  state.tick = first - 1
  stepSurvival(state, still)
  const field = state.supplies[0]
  assert.ok(field.kind === 'buff')
  assert.ok(field.x > 14 && field.x < config.width && field.y > 14 && field.y < config.height)
  assert.ok(Math.hypot(field.x - state.player.x, field.y - state.player.y) > 90)
  assert.equal(field.expiresAt, state.tick + 24 * 20)
  requestSurvivalFieldSupply(state)
  assert.equal(state.supplies.length, 1)
  state.player.x = field.x
  state.player.y = field.y
  stepSurvival(state, still)
  assert.equal(state.supplies.length, 0)
  assert.equal(state.lastSupply?.reward.id, field.buff)
  assert.ok(state.buffs[field.buff] > state.tick)
  state.tick = first + 65 * 20 - 1
  requestSurvivalFieldSupply(state)
  assert.equal(state.supplies.length, 0)
  state.tick++
  requestSurvivalFieldSupply(state)
  assert.equal(state.supplies.length, 1)
  state.tick = state.supplies[0].expiresAt - 1
  stepSurvival(state, still)
  assert.equal(state.supplies.length, 0)
  const damaged = emptyField()
  damaged.player.hp = 10
  damaged.tick = 17
  damaged.consumables.mending = 1
  useSurvivalConsumable(damaged, 'mending')
  for (let i = 0; i < 220; i++) stepSurvival(damaged, still)
  assert.equal(damaged.player.hp, 40)
})

test('sentinels drop a visible chest; loot is granted exactly once on approach and carries the actual reward', () => {
  const state = emptyField(), target = createSurvivalState(config, 'easy').enemies[0]
  state.enemies = [{ ...target, kind: 'sentinel', hp: 1, speed: 0, x: state.player.x + 140, y: state.player.y }]
  stepSurvival(state, still)
  const chest = state.supplies[0]
  assert.equal(chest.kind, 'chest')
  assert.equal(state.lastSupply, undefined)
  state.player.x = chest.x
  state.player.y = chest.y
  stepSurvival(state, still)
  const notice = state.lastSupply!
  assert.equal(notice.source, 'chest')
  assert.equal(notice.quality, chest.quality)
  if (notice.reward.kind === 'item') assert.equal(state.items[notice.reward.id], 1)
  else if (notice.reward.kind === 'consumable') assert.equal(state.consumables[notice.reward.id], notice.amount)
  else assert.fail('chest should grant inventory')
  assert.equal(state.supplies.length, 0)
  stepSurvival(state, still)
  assert.equal(state.lastSupply, notice)
})

test('luck materially increases heavy drops, rare chests and permanent gear without consuming encounter randomness', () => {
  const simulate = (luck: number) => {
    const state = createSurvivalState(config, 'easy')
    const target = { ...state.enemies[0], x: state.player.x, y: state.player.y, kind: 'brute' as const }
    const encounterRandom = state.random
    const counts = { chests: 0, rare: 0, permanent: 0 }
    for (let i = 0; i < 2400; i++) {
      state.items.luck = luck
      dropSurvivalChest(state, target)
      if (!state.supplies.length) continue
      counts.chests++
      stepSurvivalSupplies(state)
      if (state.lastSupply?.quality === 'rare') counts.rare++
      if (state.lastSupply?.reward.kind === 'item') counts.permanent++
    }
    assert.equal(state.random, encounterRandom)
    return counts
  }
  const base = simulate(0), lucky = simulate(4)
  assert.ok(lucky.chests > 3 * base.chests && lucky.rare > 5 * base.rare && lucky.permanent > 5 * base.permanent)
  assert.deepEqual(simulate(4), lucky)
  const state = emptyField()
  assert.equal(survivalFortune(state, 1).coinBonus, .2)
  assert.equal(state.items.luck, 0)
})
