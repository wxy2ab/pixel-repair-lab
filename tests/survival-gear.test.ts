import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buySurvivalItem, buySurvivalWeapon, collectSurvivalCoins, createSurvivalState, deploySurvivalTurret,
  equipSurvivalWeapon, lockSurvivalCoins, stepSurvival, survivalCoinDrop, survivalGearStats, survivalItemCost,
  survivalWeaponStats, SURVIVAL_LOCKED_COINS, SURVIVAL_TURRET_LIMIT, SURVIVAL_TURRET_SECONDS, unequipSurvivalWeapon,
  type SurvivalConfig, type SurvivalSpecialWeapon,
} from '../src/shared/survival'

const harbor: SurvivalConfig = { setting: 'harbor', width: 2400, height: 1800, seed: 2, durationSeconds: 720, requiredTasks: 3 }
const still = { x: 0, y: 0 }

test('a full rack stores new weapons, and swapping preserves ranks, paths and purse', () => {
  const state = createSurvivalState(harbor, 'easy')
  state.coins = 1000
  for (const weapon of ['scatter', 'mortar', 'rail'] as const) assert.ok(buySurvivalWeapon(state, weapon))
  assert.deepEqual(state.equipped, ['pulse', 'scatter', 'mortar'])
  assert.ok(buySurvivalWeapon(state, 'scatter') && buySurvivalWeapon(state, 'scatter', 'rapid'))
  const purse = state.coins
  assert.equal(equipSurvivalWeapon(state, 'rail'), false)
  assert.equal(equipSurvivalWeapon(state, 'blade', 'scatter'), false)
  assert.ok(equipSurvivalWeapon(state, 'rail', 'scatter'))
  assert.deepEqual(state.equipped, ['pulse', 'rail', 'mortar'])
  assert.ok(unequipSurvivalWeapon(state, 'rail'))
  assert.ok(equipSurvivalWeapon(state, 'scatter'))
  assert.deepEqual(state.weapons.scatter, { level: 3, branch: 'rapid' })
  assert.equal(state.coins, purse)
  assert.equal(equipSurvivalWeapon(state, 'scatter', 'mortar'), false)
  assert.equal(unequipSurvivalWeapon(state, 'blade'), false)
})

test('a locked wallet stays pinned for weapons, stackable items, coin pickups and kit deployment', () => {
  const state = createSurvivalState(harbor, 'easy')
  lockSurvivalCoins(state)
  for (const weapon of ['scatter', 'mortar', 'rail', 'blade', 'seeker'] as const) assert.ok(buySurvivalWeapon(state, weapon))
  for (const item of ['armor', 'hull', 'treads', 'repair', 'luck', 'magnet', 'accelerator', 'scope', 'turret'] as const) {
    assert.ok(buySurvivalItem(state, item))
  }
  assert.ok(buySurvivalItem(state, 'treads'))
  assert.ok(deploySurvivalTurret(state))
  collectSurvivalCoins(state, 50)
  assert.equal(state.coins, SURVIVAL_LOCKED_COINS)
  assert.equal(state.equipped.length, 3)
  assert.equal(state.items.treads, 2)
  assert.equal(state.player.hp, 77)
  assert.equal(state.player.maxHp, 77)
  const next = createSurvivalState(harbor, 'easy')
  assert.equal(next.coinsLocked, false)
  assert.equal(next.coins, 0)
  assert.deepEqual(next.equipped, ['pulse'])
  const cost = survivalItemCost(next, 'armor')
  collectSurvivalCoins(next, cost - 1)
  assert.equal(buySurvivalItem(next, 'armor'), false)
  assert.equal(next.items.armor, 0)
  collectSurvivalCoins(next, 1)
  assert.ok(buySurvivalItem(next, 'armor'))
  assert.equal(next.coins, 0)
  assert.ok(survivalItemCost(next, 'armor') > cost)
})

test('purchased items modify walking, loot attraction, contact damage, recovery, weapon timing and lucky drops', () => {
  const base = createSurvivalState(harbor, 'easy')
  const state = structuredClone(base)
  lockSurvivalCoins(state)
  for (const item of ['treads','armor','repair','luck','magnet','accelerator','scope'] as const) buySurvivalItem(state,item)
  const centre = { ...state.player }
  for (const run of [state, base]) {
    run.enemies = []
    run.drops = [{ id: 15, x:centre.x + 115, y:centre.y, kind:'coin', value:2 }]
    stepSurvival(run, { x: 0, y: 1 })
  }
  assert.ok(state.player.y > base.player.y)
  assert.ok(state.drops[0].x < base.drops[0].x)
  const intruder = { ...createSurvivalState(harbor, 'easy').enemies[0], x:centre.x, y:centre.y, attack:7, speed:0 }
  for (const run of [state, base]) {
    run.enemies = [{ ...intruder }]
    stepSurvival(run, still)
  }
  assert.equal(state.player.hp - base.player.hp, 2)
  state.enemies = []
  state.tick = 19
  const hp = state.player.hp
  stepSurvival(state,still)
  assert.equal(state.player.hp, hp + 1)
  assert.equal(survivalCoinDrop(state, 5, .15), 10)
  assert.equal(survivalCoinDrop(state, 5, .3), 5)
  assert.equal(survivalGearStats(state).luck,.2)
  const equipped = survivalWeaponStats(state, 'pulse'), initial = survivalWeaponStats(base, 'pulse')
  assert.ok(equipped.range > initial.range && equipped.interval < initial.interval)
})

test('rail pierces forward, rotor sweeps front and back, and seeker pierces the toughest target', () => {
  const engaged = (weapon: SurvivalSpecialWeapon) => {
    const state = createSurvivalState(harbor,'easy')
    lockSurvivalCoins(state)
    buySurvivalWeapon(state, weapon)
    unequipSurvivalWeapon(state, 'pulse')
    const drone = { ...state.enemies[0], speed:0, armor:8, hp:100 }
    const spots = [[55,0], [95,0], [-85,0], [0,105]]
    state.enemies = spots.map(([x,y],i) => ({ ...drone, hp:i===3 ? 200 : 100, id:100+i, x:state.player.x+x,y:state.player.y+y }))
    stepSurvival(state, still)
    return state
  }
  const rail = engaged('rail'), blade = engaged('blade'), seeker = engaged('seeker')
  const hits = (run: typeof rail) => run.enemies.map(e=>e.hitAt===run.elapsed)
  assert.deepEqual(hits(rail),[true,true,false,false])
  assert.deepEqual(hits(blade),[true,true,true,false])
  assert.deepEqual(hits(seeker),[false,false,false,true])
  assert.equal(seeker.enemies[3].hp,200-survivalWeaponStats(seeker,'seeker').damage)
  for (const run of [rail,blade,seeker]) assert.ok(run.shots.every(shot=>shot.kind===run.equipped[0]))
  unequipSurvivalWeapon(rail, 'rail')
  rail.shots = []
  rail.nextAttack.rail = 0
  stepSurvival(rail, still)
  assert.deepEqual(rail.shots, [])
})

test('sentry kits place at the chosen point, fire independently of player range and expire exactly on schedule', () => {
  const state = createSurvivalState(harbor,'easy')
  lockSurvivalCoins(state)
  const position = { x:state.player.x + 400, y:state.player.y }
  assert.equal(deploySurvivalTurret(state, position),false)
  for(let n=0;n<=SURVIVAL_TURRET_LIMIT;n++) buySurvivalItem(state,'turret')
  const before = state.turretKits
  assert.equal(deploySurvivalTurret(state, {x:-1,y:2}),false)
  assert.equal(deploySurvivalTurret(state, {x:NaN,y:2}),false)
  assert.equal(state.turretKits,before)
  assert.ok(deploySurvivalTurret(state,position))
  const tower = state.turrets[0]
  state.enemies = [{ ...state.enemies[0], x: position.x + 80, y: position.y, speed: 0, hp: 100, armor: 0 }]
  stepSurvival(state,still)
  assert.equal(state.enemies[0].hp,82)
  assert.deepEqual(state.shots[0].from,position)
  assert.equal(state.shots[0].kind,'turret')
  while(state.turrets.length < SURVIVAL_TURRET_LIMIT) assert.ok(deploySurvivalTurret(state))
  assert.equal(deploySurvivalTurret(state),false)
  assert.equal(state.turretKits,1)
  assert.equal(tower.expiresAt,20 * SURVIVAL_TURRET_SECONDS)
  state.tick = tower.expiresAt-1
  stepSurvival(state,still)
  assert.ok(!state.turrets.includes(tower))
  assert.ok(deploySurvivalTurret(state))
  assert.equal(state.turretKits,0)
})
