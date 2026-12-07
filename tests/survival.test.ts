import assert from 'node:assert/strict'
import test from 'node:test'
import { acceptSurvivalTask, applySurvivalUpgrade, buySurvivalWeapon, canLearnSurvivalSkill, createSurvivalState, runSurvivalReference, stepSurvival,
  survivalSkillLimits, survivalTaskOffer, survivalWeaponOffer, survivalWeaponStats, SURVIVAL_STEP_MS, type SurvivalConfig,
  type SurvivalDifficulty, type SurvivalUpgrade } from '../src/shared/survival'

const harbor: SurvivalConfig = { width: 2400, height: 1800, durationSeconds: 720, requiredTasks: 3, setting: 'harbor', seed: 12 }
const still = { x: 0, y: 0 }
const tiers: SurvivalDifficulty[] = ['easy', 'medium', 'hard']

test('level difficulty affects the actual armor, contact damage, opening group and reinforcements', () => {
  const waves = tiers.map(tier => createSurvivalState(harbor, tier))
  const first = waves.map(s => s.enemies[0])
  assert.equal(first[0].kind, first[2].kind)
  assert.ok(first[0].armor < first[1].armor && first[1].armor < first[2].armor)
  assert.ok(first[0].attack < first[1].attack && first[1].attack < first[2].attack)
  assert.ok(waves[0].spawned < waves[1].spawned && waves[1].spawned < waves[2].spawned)
  const reinforcements = waves.map(s => {
    const opening = s.spawned
    for (let i = 0; i < 110; i++) stepSurvival(s, { x: 1, y: 0 })
    return s.spawned - opening
  })
  assert.ok(reinforcements[0] < reinforcements[1] && reinforcements[1] < reinforcements[2])
})

test('previewing and selecting contracts leaves the encounter seed and the selected global difficulty intact', () => {
  const state = createSurvivalState(harbor, 'hard', 19)
  const before = structuredClone(state)
  const offers = tiers.map(tier => survivalTaskOffer(state, tier))
  assert.deepEqual(state, before)
  assert.equal(offers[0].kind, offers[2].kind)
  assert.ok(offers[0].goal < offers[1].goal && offers[1].goal < offers[2].goal)
  assert.ok(offers[0].reward < offers[1].reward && offers[1].reward < offers[2].reward)
  assert.equal(acceptSurvivalTask(state, 'medium'), true)
  assert.deepEqual(state.task, offers[1])
  assert.equal(acceptSurvivalTask(state, 'easy'), false)
  assert.deepEqual(state.task, offers[1])
  assert.equal(state.difficulty, 'hard')
  for (let i = 0; i < 100; i++) {
    stepSurvival(state, { x: 1, y: -1 })
    stepSurvival(before, { x: 1, y: -1 })
  }
  assert.deepEqual(state.enemies, before.enemies)
  assert.deepEqual(state.player, before.player)
})

test('relay contracts require successive visits, pay once and unlock a different contract', () => {
  const state = createSurvivalState(harbor, 'medium', 2)
  state.enemies = []
  acceptSurvivalTask(state, 'hard')
  const relay = state.task!
  assert.equal(relay.kind, 'relay')
  for (let i = 0; i < relay.goal; i++) {
    const { x, y } = relay.target!
    assert.ok(Math.hypot(state.player.x - x, state.player.y - y) > 500)
    assert.ok(x > 0 && x < harbor.width && y > 0 && y < harbor.height)
    Object.assign(state.player, { x, y })
    stepSurvival(state, still)
    assert.equal(relay.progress, i + 1)
  }
  assert.equal(state.task, undefined)
  assert.equal(state.completedTasks, 1)
  assert.equal(state.upgradePoints, 1)
  assert.equal(state.xp, relay.reward - 12)
  stepSurvival(state, still)
  assert.equal(state.completedTasks, 1)
  assert.equal(acceptSurvivalTask(state, 'easy'), true)
  assert.notEqual(state.task!.kind, 'relay')
})

test('salvage counts a collected pile once, weapon fire drops loot, and the pilot can buy distinct upgrades', () => {
  const state = createSurvivalState(harbor, 'easy', 1)
  assert.equal(applySurvivalUpgrade(state, 'coil'), false)
  acceptSurvivalTask(state, 'medium')
  assert.equal(state.task!.kind, 'salvage')
  state.drops.push({ ...state.player, id: ++state.nextId, kind: 'part', value: 15 })
  stepSurvival(state, still)
  assert.equal(state.completedTasks, 1)
  assert.equal(state.parts, 15)
  assert.equal(state.task, undefined)
  assert.equal(applySurvivalUpgrade(state, 'coil'), true)
  assert.equal(state.upgrades.coil, 1)
  assert.equal(applySurvivalUpgrade(state, 'pulse'), false)
  state.nextFire = state.tick
  const [one, two] = state.enemies
  Object.assign(one, { hp: 1, x: state.player.x + 52, y: state.player.y })
  Object.assign(two, { hp: 1, x: state.player.x + 63, y: state.player.y })
  stepSurvival(state, still)
  assert.equal(state.kills, 2)
  assert.deepEqual(state.shots.map(s => s.kind), ['pulse', 'coil'])
  assert.equal(state.drops.length, 4)
  for (let i = 0; i < 5; i++) stepSurvival(state, still)
  assert.ok(state.parts >= 17)
  assert.equal(state.drops.length, 0)
})

test('sequential orders share the last simulation tick with extraction; defeat and extraction stop the clock', () => {
  const ticks = harbor.durationSeconds * 1000 / SURVIVAL_STEP_MS
  for (const quotaMet of [false, true]) {
    const state = createSurvivalState(harbor, 'medium', 2)
    state.tick = ticks - 1
    state.completedTasks = harbor.requiredTasks - 1
    if (quotaMet) {
      state.task = { kind: 'relay', goal: 1, progress: 0, difficulty: 'easy', reward: 6, target: { ...state.player } }
    }
    stepSurvival(state, still)
    assert.equal(state.status, quotaMet ? 'won' : 'lost')
    assert.equal(state.reason, quotaMet ? undefined : 'tasks')
    assert.equal(acceptSurvivalTask(state, 'medium'), false)
    stepSurvival(state, still)
    assert.equal(state.tick, ticks)
  }
  const broken = createSurvivalState(harbor, 'hard')
  while (broken.status === 'running') stepSurvival(broken, still)
  assert.equal(broken.reason, 'damage')
  assert.ok(broken.elapsed < harbor.durationSeconds)
})

test('heavy interception counts only brutes and beacon duty accumulates only time spent inside', () => {
  const state = createSurvivalState(harbor, 'easy')
  state.completedTasks = 3
  assert.ok(acceptSurvivalTask(state, 'easy'))
  assert.equal(state.task!.kind, 'intercept')
  const target = { ...state.enemies[0], x: state.player.x + 70, y: state.player.y, hp: 1 }
  state.enemies = [{ ...target, kind: 'scout' }]
  stepSurvival(state, still)
  assert.equal(state.task!.progress, 0)
  state.enemies = [{ ...target, kind: 'brute' }]
  state.nextFire = state.tick
  stepSurvival(state, still)
  assert.equal(state.completedTasks, 4)
  assert.ok(acceptSurvivalTask(state, 'easy'))
  const beacon = state.task!.target!
  state.enemies = []
  state.nextSpawn = Infinity
  const runTicks = (n: number) => { for (let i = 0; i < n; i++) stepSurvival(state, still) }
  runTicks(20)
  assert.equal(state.task!.progress, 0)
  Object.assign(state.player, beacon)
  runTicks(30)
  assert.equal(state.task!.progress, 1)
  state.player.x += 100
  runTicks(20)
  assert.equal(state.task!.progress, 1)
  Object.assign(state.player, beacon)
  runTicks(90)
  assert.equal(state.task, undefined)
  assert.equal(state.completedTasks, 5)
})

test('pulse, magnet and hull change weapon reach, collection, movement and durability independently', () => {
  const base = createSurvivalState(harbor, 'medium')
  base.upgradePoints = 1
  base.player.hp = 24
  base.enemies = [base.enemies[0]]
  Object.assign(base.enemies[0], { x: base.player.x + 233, y: base.player.y, speed: 80, hp: 50 })
  base.drops = [{ id: ++base.nextId, kind: 'part', x: base.player.x - 104, y: base.player.y, value: 1 }]
  const [pulse, magnet, hull] = [structuredClone(base), structuredClone(base), structuredClone(base)]
  applySurvivalUpgrade(pulse, 'pulse')
  applySurvivalUpgrade(magnet, 'magnet')
  applySurvivalUpgrade(hull, 'hull')
  for (const state of [base, pulse, magnet, hull]) stepSurvival(state, still)
  assert.equal(base.shots.length, 0)
  assert.equal(pulse.shots.length, 1)
  assert.equal(50 - pulse.enemies[0].hp, 18 - pulse.enemies[0].armor)
  assert.ok(magnet.drops[0].x > base.drops[0].x)
  assert.equal(hull.player.maxHp, base.player.maxHp + 12)
  assert.equal(hull.player.hp, 51)
  for (const state of [base, magnet]) stepSurvival(state, { x: 1, y: 1 })
  assert.ok(magnet.player.x > base.player.x && magnet.player.y > base.player.y)
})

test('a pilot moving and spending earned upgrades clears 12, 18 and 25 minute shifts on all three threat levels', () => {
  const configs: SurvivalConfig[] = [harbor,
    { ...harbor, setting: 'foundry', width: 3200, height: 2200, durationSeconds: 1080, requiredTasks: 4, seed: 718 },
    { ...harbor, setting: 'observatory', width: 3600, height: 2600, durationSeconds: 1500, requiredTasks: 5, seed: 261 }]
  for (const config of configs) for (const tier of tiers) {
    const end = runSurvivalReference(config, tier)
    assert.equal(end.status, 'won', config.setting + ' ' + tier)
    assert.equal(end.elapsed, config.durationSeconds)
    assert.equal(end.completedTasks, config.requiredTasks)
    assert.ok(end.parts > 0 && end.kills > 0 && end.upgrades.coil > 0)
    assert.ok(end.level > 1 && end.eliteKills > 0 && end.weapons.mortar.branch === 'power')
    assert.ok(end.wave >= 12)
    assert.ok(end.player.hp > 0 && end.enemies.length <= 78 && end.drops.length <= 110)
  }
})

test('kills award XP immediately while coins and contract parts must reach the pilot independently', () => {
  const state = createSurvivalState(harbor, 'easy', 1)
  acceptSurvivalTask(state, 'easy')
  const enemy = state.enemies[0]
  state.enemies = [enemy]
  Object.assign(enemy, { kind: 'scout', x: state.player.x + 145, y: state.player.y, hp: 1, speed: 0 })
  state.xp = state.xpGoal - 1
  stepSurvival(state, still)
  assert.deepEqual([state.kills, state.level, state.xp, state.upgradePoints], [1, 2, 1, 1])
  assert.deepEqual([state.coins, state.parts, state.task!.progress], [0, 0, 0])
  const coin = state.drops.find(drop => drop.kind === 'coin')!
  Object.assign(coin, { x: state.player.x, y: state.player.y })
  stepSurvival(state, still)
  assert.deepEqual([state.coins, state.parts, state.task!.progress, state.xp], [2, 0, 0, 1])
  Object.assign(state.drops[0], { x: state.player.x, y: state.player.y })
  stepSurvival(state, still)
  assert.deepEqual([state.coins, state.parts, state.task!.progress, state.xp], [2, 1, 1, 1])
})

test('weapon purchases spend coins exactly once and lock a distinct stat branch at rank three', () => {
  const state = createSurvivalState(harbor, 'easy')
  assert.deepEqual(state.equipped, ['pulse'])
  assert.deepEqual(Object.entries(state.weapons).filter(([, slot]) => slot.level > 0), [['pulse', { level: 1 }]])
  assert.equal(buySurvivalWeapon(state, 'scatter'), false)
  state.coins = 1000
  assert.equal(buySurvivalWeapon(state, 'scatter', 'power'), false)
  const first = survivalWeaponOffer(state, 'scatter')!
  assert.equal(buySurvivalWeapon(state, 'scatter'), true)
  assert.equal(state.coins, 1000 - first.cost)
  assert.equal(buySurvivalWeapon(state, 'scatter'), true)
  const unchanged = structuredClone(state)
  assert.equal(survivalWeaponOffer(state, 'scatter')!.needsBranch, true)
  assert.equal(buySurvivalWeapon(state, 'scatter'), false)
  assert.deepEqual(state, unchanged)
  const strong = survivalWeaponOffer(state, 'scatter', 'power')!
  const strongStats = survivalWeaponStats(state, 'scatter', strong)
  const rapid = survivalWeaponOffer(state, 'scatter', 'rapid')!
  const rapidStats = survivalWeaponStats(state, 'scatter', rapid)
  assert.ok(strongStats.damage > rapidStats.damage && strongStats.range > rapidStats.range && rapidStats.interval < strongStats.interval)
  assert.ok(buySurvivalWeapon(state, 'scatter', 'rapid'))
  assert.deepEqual(survivalWeaponStats(state, 'scatter'), rapidStats)
  assert.equal(buySurvivalWeapon(state, 'scatter', 'power'), false)
  assert.ok(buySurvivalWeapon(state, 'scatter') && buySurvivalWeapon(state, 'scatter'))
  assert.equal(survivalWeaponOffer(state, 'scatter'), undefined)
  assert.equal(state.weapons.scatter.branch, 'rapid')
  state.status = 'lost'
  assert.equal(buySurvivalWeapon(state, 'mortar'), false)
})

test('scatter cone, mortar blast and player-centred nova hit distinct areas on independent cooldowns', () => {
  const base = createSurvivalState(harbor, 'easy')
  const enemy = { ...base.enemies[0], kind: 'scout' as const, hp: 120, armor: 0, speed: 0 }
  const setup = (positions: number[][]) => {
    const state = structuredClone(base)
    state.nextFire = Infinity
    state.enemies = positions.map(([dx, dy], i) => ({ ...enemy, id: i + 1, x: state.player.x + dx, y: state.player.y + dy }))
    return state
  }
  const scatter = setup([[75, 0], [100, 35], [-100, 0], [170, 0]])
  scatter.coins = 100
  assert.ok(buySurvivalWeapon(scatter, 'scatter'))
  stepSurvival(scatter, still)
  assert.deepEqual(scatter.enemies.map(e => e.hp < 120), [true, true, false, false])
  assert.equal(scatter.shots.length, 2)
  const next = scatter.nextAttack.scatter
  const health = scatter.enemies[0].hp
  while (scatter.tick < next - 1) stepSurvival(scatter, still)
  assert.equal(scatter.enemies[0].hp, health)
  stepSurvival(scatter, still)
  assert.ok(scatter.enemies[0].hp < health)
  const mortar = setup([[295, 0], [320, 0], [0, 302]])
  mortar.coins = 100
  assert.ok(buySurvivalWeapon(mortar, 'mortar'))
  stepSurvival(mortar, still)
  assert.deepEqual(mortar.enemies.map(e => e.hp < 120), [true, true, false])
  assert.equal(mortar.shots[0].radius, survivalWeaponStats(mortar, 'mortar').radius)
  const nova = setup([[110, 0], [-110, 0], [0, 140]])
  nova.upgradePoints = 1
  applySurvivalUpgrade(nova, 'nova')
  stepSurvival(nova, still)
  assert.deepEqual(nova.enemies.map(e => e.hp < 120), [true, true, false])
  assert.equal(nova.shots[0].kind, 'nova')
  assert.deepEqual(nova.shots[0].from, nova.shots[0].to)
  assert.ok(nova.nextAttack.nova > nova.tick)
})

test('a sentinel enters on the third wave, telegraphs a straight charge and leaves a larger bounty', () => {
  const state = createSurvivalState(harbor, 'hard')
  state.nextSpawn = Infinity
  state.nextFire = Infinity
  state.enemies = []
  state.tick = 120 * 1000 / SURVIVAL_STEP_MS - 1
  stepSurvival(state, still)
  assert.equal(state.enemies.length, 0)
  stepSurvival(state, still)
  const boss = state.enemies.find(enemy => enemy.kind === 'sentinel')!
  assert.ok(boss.maxHp > 150 && boss.radius > 20)
  while (!boss.charging) stepSurvival(state, still)
  const angle = boss.chargeAngle
  assert.equal(typeof angle, 'number')
  const position = { x: boss.x, y: boss.y }
  while (!boss.dashing) stepSurvival(state, { x: 0, y: 1 })
  assert.equal(boss.chargeAngle, angle)
  assert.ok(Math.hypot(position.x - boss.x, position.y - boss.y) > 10)
  Object.assign(boss, { hp: 1, x: state.player.x + 160, y: state.player.y })
  state.nextFire = state.tick
  stepSurvival(state, still)
  assert.deepEqual([state.eliteKills, state.kills, state.level, state.coins, state.parts], [1, 1, 2, 0, 0])
  assert.deepEqual(state.drops.map(d => [d.kind, d.value]), [['part', 9], ['coin', 30]])
})

test('maxed skills cannot spend extra points, and rapid fire keeps its shorter cooldown with a full coil', () => {
  const state = createSurvivalState(harbor, 'easy')
  state.upgradePoints = 99
  for (const skill of Object.keys(survivalSkillLimits) as SurvivalUpgrade[]) {
    for (let rank = 0; rank < survivalSkillLimits[skill]; rank++) assert.ok(applySurvivalUpgrade(state, skill))
    const remaining = state.upgradePoints
    assert.equal(canLearnSurvivalSkill(state, skill), false)
    assert.equal(applySurvivalUpgrade(state, skill), false)
    assert.equal(state.upgradePoints, remaining)
  }
  for (const weapon of ['pulse', 'scatter', 'mortar'] as const) {
    const power = survivalWeaponStats(state, weapon, { level: 5, branch: 'power' })
    const rapid = survivalWeaponStats(state, weapon, { level: 5, branch: 'rapid' })
    assert.ok(rapid.interval < power.interval && power.damage > rapid.damage)
  }
})

test('a full field consolidates the correct currency and leaves the new sentinel bounty available', () => {
  const state = createSurvivalState(harbor, 'easy')
  state.drops = Array.from({ length: 110 }, (_, index) =>
    ({ id: ++state.nextId, value: index + 1, x: 40 + index, y: 45, kind: 'coin' }))
  const total = state.drops.reduce((sum, pile) => sum + pile.value, 0)
  const enemy = state.enemies[0]
  Object.assign(enemy, { kind: 'sentinel', hp: 1, x: state.player.x + 170, y: state.player.y, speed: 0 })
  state.enemies = [enemy]
  stepSurvival(state, still)
  assert.equal(state.eliteKills, 1)
  assert.equal(state.drops.length, 110)
  assert.equal(state.drops.filter(pile => pile.kind === 'coin').reduce((sum, pile) => sum + pile.value, 0), total + 30)
  Object.assign(state.player, { x: enemy.x, y: enemy.y })
  stepSurvival(state, still)
  assert.deepEqual([state.coins, state.parts], [30, 9])
})
