import assert from 'node:assert/strict'
import test from 'node:test'
import { createFlightState, stepFlight, type FlightConfig, type FlightState } from '../src/shared/flight'
import { buyFlightItem, flightShopItems, flightShopOffer, flightShopStats, flightWingmen, lockFlightCoins } from '../src/shared/flightShop'

const idle = { x: 0, y: 0 }
const emptySky: FlightConfig = { setting: 'coast', durationSeconds: 60, goal: { kind: 'intercept', count: 40 }, waves: [] }
const escortWave: FlightConfig = { ...emptySky, waves: [{ at: 0, formation: 'line', enemy: 'gunship', lane: 1, count: 1 }] }

function incoming(run: FlightState) {
  run.shots.push({ id: run.nextId++, owner: 'enemy', x: run.player.x, y: run.player.y - 2, vx: 0, vy: 100, radius: 4 })
}

test('both routes earn bounties on defeat, independent of score and recovered supplies', () => {
  for (const variant of [undefined, 'plane-fight-arcade'] as const) {
    const config: FlightConfig = { ...emptySky, variant, waves: [{ at: 0, formation: 'line', enemy: 'scout', lane: 2, count: 1 }] }
    const run = createFlightState(config)
    assert.equal(run.loadout.coins, 0)
    stepFlight(run, idle)
    const enemy = run.enemies[0]
    enemy.originY = 300
    enemy.hp = 1
    run.shots.push({ id: run.nextId++, owner: 'player', x: enemy.x, y: 318, vx: 0, vy: -490, radius: 4 })
    stepFlight(run, idle)
    assert.equal(run.loadout.coins, 3)
    assert.equal(run.score, 100)
    run.player.x = run.pickups[0].x
    run.player.y = run.pickups[0].y
    stepFlight(run, idle)
    assert.equal(run.cores, 1)
    assert.equal(run.score, 140)
    assert.equal(run.loadout.coins, 3)
    assert.equal(createFlightState(config).loadout.coins, 0)
  }
})

test('both routes lock coins for one sortie while purchases, stock caps and combat still apply', () => {
  for (const variant of [undefined, 'plane-fight-arcade'] as const) {
    const config: FlightConfig = { ...emptySky, variant, waves: [{ at: 0, formation: 'line', enemy: 'scout', lane: 2, count: 1 }] }
    const run = createFlightState(config)
    lockFlightCoins(run)
    assert.deepEqual([run.loadout.coinsLocked, run.loadout.coins], [true, 999999])
    assert.equal(buyFlightItem(run, 'wingman'), true)
    assert.equal(run.loadout.coins, 999999)
    assert.deepEqual(flightShopOffer(run, 'wingman'), { price: 22, owned: 1, limit: 2 })
    assert.equal(buyFlightItem(run, 'wingman'), true)
    assert.equal(buyFlightItem(run, 'wingman'), false)
    assert.equal(buyFlightItem(run, 'bomb'), variant === 'plane-fight-arcade')
    for (let tick = 0; tick < 150 && run.kills === 0; tick++) stepFlight(run, idle)
    assert.equal(run.kills, 1)
    assert.equal(run.score, 100)
    assert.equal(run.loadout.coins, 999999)
    const next = createFlightState(config)
    assert.deepEqual([next.loadout.coinsLocked, next.loadout.coins, next.loadout.wingmen], [false, 0, 0])
    next.status = 'won'
    lockFlightCoins(next)
    assert.equal(next.loadout.coinsLocked, false)
  }
})

test('purchases respect price tiers, stock caps, mode and sortie status, without spending score', () => {
  const run = createFlightState(emptySky)
  assert.equal(buyFlightItem(run, 'wingman'), false)
  assert.equal(flightShopOffer(run, 'wingman').price, 12)
  run.loadout.coins = 1000
  run.score = 750
  for (const id of ['wingman', 'missiles', 'shield'] as const) {
    let lastPrice = 0
    while (flightShopOffer(run, id).owned < flightShopOffer(run, id).limit) {
      const { price } = flightShopOffer(run, id)
      assert.ok(price > lastPrice)
      const coins = run.loadout.coins
      assert.equal(buyFlightItem(run, id), true)
      assert.equal(run.loadout.coins, coins - price)
      lastPrice = price
    }
    const old = structuredClone(run)
    assert.equal(buyFlightItem(run, id), false)
    assert.deepEqual(run, old)
  }
  assert.deepEqual([run.loadout.wingmen, run.loadout.missiles, run.loadout.shield, run.score], [2, 3, 1, 750])
  assert.equal(buyFlightItem(run, 'repair'), false)
  run.player.hp = 2
  assert.equal(buyFlightItem(run, 'repair'), true)
  assert.equal(run.player.hp, 4)
  assert.equal(flightShopOffer(run, 'repair').price, 12)
  assert.equal(buyFlightItem(run, 'repair'), true)
  assert.equal(run.player.hp, 5)
  assert.equal(flightShopOffer(run, 'bomb').limit, 0)
  assert.equal(buyFlightItem(run, 'bomb'), false)
  const arcade = createFlightState({ ...emptySky, variant: 'plane-fight-arcade' })
  arcade.loadout.coins = 50
  assert.equal(buyFlightItem(arcade, 'bomb'), true)
  assert.equal(arcade.bombs, 3)
  assert.equal(buyFlightItem(arcade, 'bomb'), false)
  for (const status of ['won', 'lost'] as const) {
    arcade.status = status
    const previous = structuredClone(arcade)
    for (const { id } of flightShopItems) assert.equal(buyFlightItem(arcade, id), false)
    assert.deepEqual(arcade, previous)
  }
})

test('wingmen fire aimed shots from their own mounts; the launcher fires independently, turns and reacquires', () => {
  const run = createFlightState(escortWave)
  run.loadout.coins = 180
  buyFlightItem(run, 'wingman')
  buyFlightItem(run, 'wingman')
  buyFlightItem(run, 'missiles')
  stepFlight(run, idle)
  const first = run.enemies[0]
  first.originY = 60
  stepFlight(run, idle)
  assert.ok(!run.shots.some(s => s.kind === 'wingman' || s.kind === 'missile'))
  first.originY = 300
  const [left, right] = flightWingmen(run)
  assert.ok(left.x < run.player.x && right.x > run.player.x)
  stepFlight(run, idle)
  const wings = run.shots.filter(s => s.kind === 'wingman')
  assert.equal(wings.length, 2)
  for (const [index, shot] of wings.entries()) {
    const mount = [left, right][index]
    assert.ok(Math.abs(shot.x - shot.vx / 30 - mount.x) < .001)
    assert.ok(Math.abs(shot.y - shot.vy / 30 - mount.y) < .001)
    assert.ok(Math.abs(mount.x + (first.y - mount.y) * shot.vx / shot.vy - first.x) < .001)
  }
  const missile = run.shots.find(s => s.kind === 'missile')!
  assert.equal(missile.targetId, first.id)
  assert.equal(missile.damage, 2)
  assert.ok(missile.vx < 0 && missile.vy < 0)
  const originalReload = run.loadout.missileReadyAt - run.tick
  const replacement = { ...first, id: run.nextId++, originX: 440, x: 440 }
  first.hp = 0
  run.enemies.push(replacement)
  stepFlight(run, idle)
  assert.equal(missile.targetId, replacement.id)
  stepFlight(run, idle)
  assert.ok(missile.vx > 0)
  buyFlightItem(run, 'missiles')
  run.fireAt = run.tick + 90
  run.loadout.missileReadyAt = run.tick + 1
  const secondTarget = { ...replacement, id: run.nextId++, originX: 120, x: 120 }
  run.enemies.push(secondTarget)
  const start = run.nextId
  stepFlight(run, idle)
  const salvo = run.shots.filter(s => s.kind === 'missile' && s.id >= start)
  assert.equal(salvo.length, 2)
  assert.equal(new Set(salvo.map(s => s.targetId)).size, 2)
  assert.ok(salvo.every(s => s.damage === 2))
  assert.equal(run.loadout.missileReadyAt - run.tick, originalReload)
  assert.equal(buyFlightItem(run, 'missilePower'), true)
  run.loadout.missileReadyAt = run.tick + 1
  stepFlight(run, idle)
  const upgraded = run.shots.find(s => s.kind === 'missile' && s.damage === 3)!
  assert.ok(upgraded)
  assert.equal(run.loadout.missileReadyAt - run.tick, originalReload)
  upgraded.x = replacement.x
  upgraded.y = replacement.y
  const hp = replacement.hp
  stepFlight(run, idle)
  assert.equal(replacement.hp, hp - 3)
  assert.ok(!run.shots.includes(upgraded))
  assert.equal(buyFlightItem(run, 'missileRate'), true)
  run.loadout.missileReadyAt = run.tick + 1
  stepFlight(run, idle)
  assert.equal(run.loadout.missileReadyAt - run.tick, originalReload - 6)
})

test('missile refits require a launcher even with locked coins; previews and shop limits follow upgrades', () => {
  const run = createFlightState(escortWave)
  lockFlightCoins(run)
  for (const id of ['missilePower', 'missileRate'] as const) {
    assert.equal(flightShopOffer(run, id).requires, 'missiles')
    assert.equal(buyFlightItem(run, id), false)
  }
  for (const id of ['missiles', 'missilePower', 'missileRate', 'speed', 'cannonRate', 'magnet', 'shieldCapacity'] as const) {
    let price = 0
    const count = flightShopOffer(run, id).limit
    for (let i = 0; i < count; i++) {
      const offer = flightShopOffer(run, id)
      assert.equal(offer.requires, undefined)
      assert.ok(offer.price > price)
      const { current, next } = flightShopStats(run, id)
      assert.notEqual(current, next)
      assert.equal(buyFlightItem(run, id), true)
      assert.equal(flightShopStats(run, id).current, next)
      price = offer.price
    }
    assert.equal(flightShopStats(run, id).next, undefined)
    assert.equal(buyFlightItem(run, id), false)
  }
  assert.equal(run.loadout.coins, 999999)
  assert.equal(flightShopStats(run, 'missiles').current, 3)
  assert.equal(flightShopStats(run, 'missilePower').current, 5)
  assert.equal(flightShopStats(run, 'missileRate').current, 26 / 30)
})

test('actual travel, core attraction and cannon intervals follow each upgrade in both flight routes', () => {
  for (const variant of [undefined, 'plane-fight-arcade'] as const) {
    const run = createFlightState({ ...emptySky, variant })
    lockFlightCoins(run)
    for (let level = 1; level <= 3; level++) {
      assert.ok(buyFlightItem(run, 'speed'))
      const x = run.player.x
      stepFlight(run, { x: 1, y: 0 })
      assert.ok(Math.abs((run.player.x - x) * 30 - flightShopStats(run, 'speed').current) < .0001)
      const pickup = { id: run.nextId++, kind: 'core' as const, x: run.player.x + 78 + (level - 1) * 32 + 12, y: run.player.y - 8 }
      run.pickups.push(pickup)
      const before = pickup.x
      stepFlight(run, idle)
      assert.equal(pickup.x, before)
      assert.ok(buyFlightItem(run, 'magnet'))
      stepFlight(run, idle)
      assert.ok(pickup.x < before)
      const deadline = run.tick + 60
      while (run.pickups.includes(pickup) && run.tick < deadline) stepFlight(run, idle)
      assert.equal(run.cores, level)
    }
    for (let tier = 0; tier <= 2; tier++) {
      if (tier) assert.ok(buyFlightItem(run, 'cannonRate'))
      run.fireAt = run.tick + 1
      stepFlight(run, idle)
      assert.equal(run.fireAt - run.tick, 5 - tier)
      const fireTick = run.fireAt, id = run.nextId
      while (run.tick + 1 < fireTick) stepFlight(run, idle)
      assert.ok(run.shots.every(s => s.id < id))
      stepFlight(run, idle)
      assert.equal(run.shots.filter(s => s.id >= id).length, variant ? 2 : 1)
    }
  }
})

test('shield capacitors hold multiple shop and pickup charges, spent one at a time under fire', () => {
  const run = createFlightState(emptySky)
  lockFlightCoins(run)
  assert.ok(buyFlightItem(run, 'shield'))
  for (let i = 0; i < 3; i++) assert.ok(buyFlightItem(run, 'shieldCapacity'))
  assert.equal(run.loadout.shield, 1)
  assert.equal(flightShopOffer(run, 'shield').limit, 4)
  assert.ok(buyFlightItem(run, 'shield'))
  for (let i = 0; i < 3; i++) run.pickups.push({ ...run.player, id: run.nextId++, kind: 'shield' })
  stepFlight(run, idle)
  assert.equal(run.loadout.shield, 4)
  assert.equal(buyFlightItem(run, 'shield'), false)
  for (let remaining = 3; remaining >= 0; remaining--) {
    while (run.tick < run.player.invulnerableUntil) stepFlight(run, idle)
    incoming(run)
    stepFlight(run, idle)
    assert.equal(run.loadout.shield, remaining)
    assert.equal(run.player.hp, run.player.maxHp)
  }
  assert.ok(buyFlightItem(run, 'shield'))
  assert.equal(run.loadout.shield, 1)
})

test('new supplies drop from actual kills; a sortie can pay for escorts and a launcher together', () => {
  const run = createFlightState({ ...emptySky, variant: 'plane-fight-arcade', waves: [
    { at: 0, enemy: 'scout', formation: 'line', count: 6, lane: 1 },
    { at: 0, enemy: 'scout', formation: 'vee', count: 6, lane: 3 },
  ] })
  stepFlight(run, idle)
  for (const enemy of run.enemies) enemy.originY = 110
  stepFlight(run, { ...idle, pulse: true })
  assert.equal(run.kills, 12)
  assert.equal(run.loadout.coins, 36)
  assert.deepEqual(run.pickups.filter(p => p.kind === 'overdrive' || p.kind === 'shield').map(p => p.kind), ['overdrive', 'shield'])
  assert.equal(buyFlightItem(run, 'wingman'), true)
  assert.equal(buyFlightItem(run, 'missiles'), true)
  assert.equal(run.loadout.coins, 2)
})

test('a shield absorbs exactly one hit; shield supply restores it, and overdrive expires on schedule', () => {
  const run = createFlightState(emptySky)
  run.loadout.coins = 9
  buyFlightItem(run, 'shield')
  incoming(run)
  incoming(run)
  stepFlight(run, idle)
  assert.equal(run.player.hp, run.player.maxHp)
  assert.equal(run.loadout.shield, 0)
  assert.ok(run.effects.some(e => e.kind === 'shield'))
  while (run.tick < run.player.invulnerableUntil) stepFlight(run, idle)
  incoming(run)
  stepFlight(run, idle)
  assert.equal(run.player.hp, run.player.maxHp - 1)
  for (const kind of ['shield', 'overdrive'] as const) run.pickups.push({
    id: run.nextId++, x: run.player.x, y: run.player.y, kind,
  })
  stepFlight(run, idle)
  assert.equal(run.loadout.shield, 1)
  const expires = run.tick + 240
  assert.equal(run.loadout.overdriveUntil, expires)
  run.fireAt = run.tick + 1
  stepFlight(run, idle)
  assert.equal(run.fireAt - run.tick, 3)
  while (run.tick < expires - 1) stepFlight(run, idle)
  run.fireAt = expires
  stepFlight(run, idle)
  assert.equal(run.fireAt - run.tick, 5)
})
