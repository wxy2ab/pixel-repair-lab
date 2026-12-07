import type { Position } from './types'
import type { SurvivalEnemy, SurvivalShot, SurvivalState } from './survival'
import { survivalConsumableDefinitions, survivalFortune, survivalGrowth } from './survivalSupplies'

export const survivalWeapons = ['pulse', 'scatter', 'mortar', 'rail', 'blade', 'seeker'] as const
export type SurvivalWeapon = typeof survivalWeapons[number]
export type SurvivalSpecialWeapon = 'rail' | 'blade' | 'seeker'
export type SurvivalWeaponBranch = 'power' | 'rapid'
export type SurvivalWeaponSlot = { level: number; branch?: SurvivalWeaponBranch }
export type SurvivalWeaponOffer = SurvivalWeaponSlot & { cost: number; needsBranch: boolean }
export type SurvivalWeaponStats = { damage: number; chainDamage: number; range: number; interval: number; radius: number; targets: number }

export const SURVIVAL_WEAPON_SLOTS = 3
export const SURVIVAL_LOCKED_COINS = 999999
export const SURVIVAL_TURRET_LIMIT = 6
export const SURVIVAL_TURRET_SECONDS = 35
const ticksPerSecond = 20
const weapons = {
  pulse: { price: 6, damage: 13, range: 220, ticks: 12 },
  scatter: { price: 10, damage: 9, range: 150, ticks: 16 },
  mortar: { price: 16, damage: 25, range: 300, ticks: 39 },
  rail: { price: 23, damage: 27, range: 325, ticks: 36 },
  blade: { price: 14, damage: 16, range: 114, ticks: 13 },
  seeker: { price: 26, damage: 31, range: 282, ticks: 30 },
} as const

const itemPrices = { armor: 15, hull: 18, treads: 12, repair: 28, luck: 18, magnet: 10, accelerator: 22, scope: 16, turret: 22 }
export type SurvivalItem = keyof typeof itemPrices
export type SurvivalTurret = Position & { id: number; angle: number; expiresAt: number; nextFire: number }
export type SurvivalInventory = {
  weapons: Record<SurvivalWeapon, SurvivalWeaponSlot>; equipped: SurvivalWeapon[]
  coins: number; coinsLocked: boolean; items: Record<SurvivalItem, number>
  turretKits: number; turrets: SurvivalTurret[]
}

export function createSurvivalInventory(): SurvivalInventory {
  return {
    weapons: { pulse: { level: 1 }, scatter: { level: 0 }, mortar: { level: 0 },
      rail: { level: 0 }, blade: { level: 0 }, seeker: { level: 0 } },
    equipped: ['pulse'], coins: 0, coinsLocked: false, turretKits: 0, turrets: [],
    items: { armor: 0, hull: 0, treads: 0, repair: 0, luck: 0, magnet: 0, accelerator: 0, scope: 0, turret: 0 },
  }
}

export function lockSurvivalCoins(state: SurvivalState) {
  if (state.status !== 'running') return
  state.coinsLocked = true
  state.coins = SURVIVAL_LOCKED_COINS
}

export function collectSurvivalCoins(state: SurvivalState, amount: number) {
  state.coins = state.coinsLocked ? SURVIVAL_LOCKED_COINS : state.coins + amount
}

export function spendSurvivalCoins(state: SurvivalState, cost: number) {
  if (state.status !== 'running' || state.coins < cost && !state.coinsLocked) return false
  state.coins = state.coinsLocked ? SURVIVAL_LOCKED_COINS : state.coins - cost
  return true
}

export function survivalWeaponOffer(state: SurvivalState, weapon: SurvivalWeapon, branch?: SurvivalWeaponBranch): SurvivalWeaponOffer | undefined {
  const slot = state.weapons[weapon]
  if (state.status !== 'running' || slot.level >= 5) return
  const level = slot.level + 1
  if (branch && (level < 3 || (slot.branch && branch !== slot.branch))) return
  const cost = weapons[weapon].price + [0, 14, 48, 148, 480][slot.level]
  return { level, branch: slot.branch ?? branch, cost, needsBranch: level === 3 && !branch }
}

export function buySurvivalWeapon(state: SurvivalState, weapon: SurvivalWeapon, branch?: SurvivalWeaponBranch) {
  const offer = survivalWeaponOffer(state, weapon, branch)
  if (!offer || offer.needsBranch || !spendSurvivalCoins(state, offer.cost)) return false
  state.weapons[weapon] = { level: offer.level, branch: offer.branch }
  if (offer.level === 1 && state.equipped.length < SURVIVAL_WEAPON_SLOTS) state.equipped.push(weapon)
  return true
}

export function equipSurvivalWeapon(state: SurvivalState, weapon: SurvivalWeapon, replace?: SurvivalWeapon) {
  if (state.status !== 'running' || !state.weapons[weapon].level || state.equipped.includes(weapon)) return false
  if (replace) {
    const index = state.equipped.indexOf(replace)
    if (index < 0) return false
    state.equipped[index] = weapon
  } else {
    if (state.equipped.length >= SURVIVAL_WEAPON_SLOTS) return false
    state.equipped.push(weapon)
  }
  return true
}

export function unequipSurvivalWeapon(state: SurvivalState, weapon: SurvivalWeapon) {
  const index = state.equipped.indexOf(weapon)
  if (state.status !== 'running' || index < 0) return false
  state.equipped.splice(index, 1)
  return true
}

export function survivalItemCost(state: SurvivalState, item: SurvivalItem) {
  return itemPrices[item] + (item === 'turret' ? 0 : state.items[item] * 12)
}

export function buySurvivalItem(state: SurvivalState, item: SurvivalItem) {
  if (!spendSurvivalCoins(state, survivalItemCost(state, item))) return false
  grantSurvivalItem(state, item)
  return true
}

export function grantSurvivalItem(state: SurvivalState, item: SurvivalItem) {
  state.items[item]++
  if (item === 'turret') state.turretKits++
  if (item === 'hull') {
    state.player.maxHp += 12
    state.player.hp += 12
  }
}

export function deploySurvivalTurret(state: SurvivalState, position: Position = state.player) {
  if (state.status !== 'running' || !state.turretKits || state.turrets.length >= SURVIVAL_TURRET_LIMIT) return false
  if (!Number.isFinite(position.x) || !Number.isFinite(position.y) || position.x < 0 || position.y < 0
    || position.x >= state.config.width || position.y >= state.config.height) return false
  state.turretKits--
  state.turrets.push({ x: position.x, y: position.y, id: ++state.nextId, angle: state.player.angle,
    expiresAt: state.tick + SURVIVAL_TURRET_SECONDS * ticksPerSecond, nextFire: state.tick })
  return true
}

function leveledDamage(state: SurvivalState, damage: number) {
  return damage * (100 + survivalGrowth(state.level).damagePercent) / 100
}

export function survivalAttack(state: SurvivalState, damage: number, ticks: number) {
  const rapid = state.buffs.rapid > state.tick ? survivalConsumableDefinitions.rapid.strength / 100 : 0
  const haste = 1 + state.items.accelerator * .12 + survivalGrowth(state.level).hastePercent / 100 + rapid
  return { damage: leveledDamage(state, damage), ticks: Math.max(1, ticks / haste) }
}

// A fixed step fires at ceil(due). Retain the fraction on continuous fire, but never bank idle time.
export function nextSurvivalFireTick(now: number, due: number, interval: number) {
  return (Math.ceil(due) === now ? due : now) + interval
}

export function survivalWeaponStats(state: SurvivalState, weapon: SurvivalWeapon, slot = state.weapons[weapon]): SurvivalWeaponStats {
  const base = weapons[weapon]
  const rank = Math.max(0, slot.level - 1)
  const power = slot.branch === 'power' ? slot.level - 2 : 0
  const rapid = slot.branch === 'rapid' ? slot.level - 2 : 0
  const { pulse, coil } = state.upgrades
  const range = base.range + Math.min(110, pulse * 11) + rank * 8 + power * 22 + state.items.scope * 16
  const standardTicks = Math.max(weapon === 'mortar' ? 14 : 5, base.ticks - Math.min(8, coil) - rank)
  const weaponTicks = Math.max(weapon === 'mortar' ? 8 : 2, standardTicks - rapid * (weapon === 'mortar' ? 5 : 2))
  const rawDamage = base.damage + pulse * (weapon === 'pulse' ? 5 : 2) + rank * 3 + power * 7
  const attack = survivalAttack(state, rawDamage, weaponTicks)
  const chainDamage = weapon === 'pulse' && coil ? leveledDamage(state, Math.ceil(rawDamage * .70) + coil) : 0
  const targetCounts = { scatter: 3 + power + (rapid > 0 ? 1 : 0), pulse: 1 + Math.min(3, coil), mortar: 1,
    rail: 4 + rank + power, blade: 4 + rank + power, seeker: 1 }
  return { damage: attack.damage, chainDamage, range, interval: attack.ticks / ticksPerSecond, radius: weapon === 'mortar' ? 55 + rank * 5 + power * 14 : 0,
    targets: targetCounts[weapon] }
}

export function survivalGearStats(state: SurvivalState) {
  const { magnet, hull } = state.upgrades
  const gear = state.items
  const speed = 170 + Math.min(80, magnet * 5) + gear.treads * 10
  return { moveSpeed: speed * (state.buffs.haste > state.tick ? 1 + survivalConsumableDefinitions.haste.strength / 100 : 1),
    pickupRange: 95 + Math.min(260, 28 * magnet) + gear.magnet * 26,
    armor: hull + gear.armor * 2 + survivalGrowth(state.level).armor + (state.buffs.plating > state.tick ? survivalConsumableDefinitions.plating.strength : 0),
    regen: gear.repair + (state.buffs.mending > state.tick ? survivalConsumableDefinitions.mending.strength : 0), luck: survivalFortune(state).coinBonus }
}

export function survivalCoinDrop(state: SurvivalState, base: number, roll: number) {
  return roll < survivalGearStats(state).luck ? base * 2 : base
}

type Strike = (state: SurvivalState, target: SurvivalEnemy, damage: number) => void
type Trace = (state: SurvivalState, kind: SurvivalShot['kind'], from: Position, to: Position, radius?: number) => void

export function fireSurvivalSpecial(state: SurvivalState, weapon: SurvivalSpecialWeapon, strike: Strike, trace: Trace) {
  if (!state.equipped.includes(weapon) || state.tick < state.nextAttack[weapon]) return
  const stats = survivalWeaponStats(state, weapon)
  const origin = state.player
  const distance = (point: Position) => Math.hypot(point.x - origin.x, point.y - origin.y)
  const targets = state.enemies.filter(enemy => enemy.hp > 0 && distance(enemy) <= stats.range)
  if (!targets.length) { state.nextAttack[weapon] = state.tick + 2; return }
  targets.sort((a, b) => distance(a) - distance(b))
  const nearest = targets[0]
  const angle = Math.atan2(nearest.y - origin.y, nearest.x - origin.x)
  const dx = Math.cos(angle), dy = Math.sin(angle)
  state.nextAttack[weapon] = nextSurvivalFireTick(state.tick, state.nextAttack[weapon], stats.interval * ticksPerSecond)
  if (weapon === 'seeker') {
    const target = targets.reduce((best, next) => next.hp > best.hp ? next : best)
    trace(state, weapon, origin, target)
    strike(state, target, stats.damage + target.armor)
    return
  }

  const tip = (direction: number) => ({ x: origin.x + direction * stats.range * dx, y: origin.y + direction * stats.range * dy })
  trace(state, weapon, origin, tip(1))
  if (weapon === 'blade') trace(state, weapon, origin, tip(-1))
  let hitCount = 0
  for (const target of targets) {
    const x = target.x - origin.x, y = target.y - origin.y
    const forward = x * dx + y * dy, lateral = Math.abs(x * dy - y * dx)
    const width = target.radius + (weapon === 'blade' ? Math.abs(forward) * .34 : 4)
    if (lateral > width || (weapon === 'rail' && forward < 0)) continue
    strike(state, target, stats.damage)
    if (++hitCount === stats.targets) break
  }
}

export function advanceSurvivalItems(state: SurvivalState, strike: Strike, trace: Trace) {
  const remaining = state.buffs.mending - state.tick
  const healing = (state.tick % ticksPerSecond === 0 ? state.items.repair : 0)
    + (state.buffs.mending && remaining >= 0 && remaining % ticksPerSecond === 0 ? survivalConsumableDefinitions.mending.strength : 0)
  if (healing) {
    state.player.hp = Math.min(state.player.maxHp, state.player.hp + healing)
  }
  if (!state.turrets.length) return
  state.turrets = state.turrets.filter(turret => state.tick < turret.expiresAt)
  for (const turret of state.turrets) {
    if (state.tick < turret.nextFire) continue
    let best: SurvivalEnemy | undefined
    let reach = 220
    for (const enemy of state.enemies) {
      if (enemy.hp <= 0) continue
      const distance = Math.hypot(turret.x - enemy.x, turret.y - enemy.y)
      if (distance <= reach) { best = enemy; reach = distance }
    }
    if (!best) { turret.nextFire = state.tick + 4; continue }
    turret.angle = Math.atan2(best.y - turret.y, best.x - turret.x)
    trace(state, 'turret', turret, best)
    const attack = survivalAttack(state, 18, 13)
    strike(state, best, attack.damage)
    turret.nextFire = nextSurvivalFireTick(state.tick, turret.nextFire, attack.ticks)
  }
}
