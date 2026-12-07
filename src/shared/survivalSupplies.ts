import type { Position } from './types'
import type { SurvivalEnemy, SurvivalState } from './survival'
import { grantSurvivalItem, spendSurvivalCoins, type SurvivalItem } from './survivalGear'

export const survivalBuffs = ['haste', 'plating', 'barrier', 'rapid', 'mending'] as const
export type SurvivalBuff = typeof survivalBuffs[number]
export const survivalConsumables = ['medkit', ...survivalBuffs] as const
export type SurvivalConsumable = typeof survivalConsumables[number]
export type SurvivalSupply = Position & { id: number; expiresAt: number } & (
  { kind: 'chest'; quality: 'standard' | 'rare' } | { kind: 'buff'; buff: SurvivalBuff })
type SupplyReward = { kind: 'item'; id: SurvivalItem } | { kind: 'consumable'; id: SurvivalConsumable } | { kind: 'buff'; id: SurvivalBuff }
export type SurvivalSupplyState = {
  consumables: Record<SurvivalConsumable, number>; buffs: Record<SurvivalBuff, number>; shield: number
  supplies: SurvivalSupply[]; nextFieldSupply: number; lastFieldTick: number; supplyRandom: number; supplySerial: number
  lastSupply?: { tick: number; source: 'chest' | 'field'; quality?: 'standard' | 'rare'; reward: SupplyReward; amount: number }
}

const ticksPerSecond = 20
export const survivalConsumableDefinitions = {
  medkit: { price: 12, durationSeconds: 0, strength: 26 }, haste: { price: 9, durationSeconds: 12, strength: 35 },
  plating: { price: 10, durationSeconds: 15, strength: 5 }, barrier: { price: 16, durationSeconds: 20, strength: 24 },
  rapid: { price: 14, durationSeconds: 12, strength: 35 }, mending: { price: 13, durationSeconds: 10, strength: 3 },
}
const chestItems: SurvivalItem[] = ['armor', 'treads', 'magnet', 'scope', 'accelerator', 'repair', 'hull', 'turret', 'luck']

export function createSurvivalSupplies(seed: number): SurvivalSupplyState {
  const state: SurvivalSupplyState = {
    consumables: { medkit: 0, haste: 0, plating: 0, barrier: 0, rapid: 0, mending: 0 },
    buffs: { haste: 0, plating: 0, barrier: 0, rapid: 0, mending: 0 }, shield: 0,
    supplies: [], nextFieldSupply: 0, lastFieldTick: 0, supplyRandom: (seed ^ 0x842234ab) >>> 0, supplySerial: 0,
  }
  state.nextFieldSupply = Math.round((65 + 30 * supplyRoll(state)) * ticksPerSecond)
  return state
}

// Supply rolls never advance the encounter director, even when the pilot invests in luck.
export function supplyRoll(state: SurvivalSupplyState) {
  state.supplyRandom = (Math.imul(state.supplyRandom, 1664525) + 1013904223) >>> 0
  return state.supplyRandom / 0x100000000
}

export function survivalGrowth(level: number) {
  const gained = Math.max(0, level - 1)
  return { hull: Math.min(24, gained), damagePercent: Math.min(16, gained), hastePercent: Math.min(12, gained * .75),
    armor: Math.min(4, Math.floor(gained / 4)) }
}

export function survivalFortune(state: SurvivalState, rank = state.items.luck) {
  const luck = rank / (4 + rank)
  return { coinBonus: luck, chestChance: .03 + .30 * luck, rareChance: .12 + .70 * luck,
    gearChance: .12 + .55 * luck, rareGearChance: .52 + .43 * luck }
}

export const survivalConsumableCost = (id: SurvivalConsumable) => survivalConsumableDefinitions[id].price

export function buySurvivalConsumable(state: SurvivalState, id: SurvivalConsumable) {
  if (!spendSurvivalCoins(state, survivalConsumableCost(id))) return false
  state.consumables[id]++
  return true
}

export function canUseSurvivalConsumable(state: SurvivalState, id: SurvivalConsumable) {
  if (!state.consumables[id] || state.status !== 'running') return false
  if (id === 'medkit') return state.player.hp < state.player.maxHp
  return state.buffs[id] <= state.tick
}

function activateBuff(state: SurvivalState, id: SurvivalBuff) {
  state.buffs[id] = state.tick + survivalConsumableDefinitions[id].durationSeconds * ticksPerSecond
  if (id === 'barrier') state.shield = survivalConsumableDefinitions.barrier.strength
}

export function useSurvivalConsumable(state: SurvivalState, id: SurvivalConsumable) {
  if (!canUseSurvivalConsumable(state, id)) return false
  state.consumables[id]--
  if (id === 'medkit') state.player.hp = Math.min(state.player.maxHp, state.player.hp + survivalConsumableDefinitions.medkit.strength)
  else activateBuff(state, id)
  return true
}

function spawnFieldBuff(state: SurvivalState) {
  const angle = supplyRoll(state) * 2 * Math.PI
  const range = 110 + 65 * supplyRoll(state)
  // Reflect the offset at walls, keeping the pickup reachable and away from the pilot.
  const offset = (origin: number, delta: number, limit: number) => {
    const pos = origin + delta
    return Math.max(22, Math.min(limit - 22, pos < 22 || pos > limit - 22 ? origin - delta : pos))
  }
  state.supplies.push({ kind: 'buff', buff: survivalBuffs[Math.floor(supplyRoll(state) * survivalBuffs.length)],
    id: --state.supplySerial, x: offset(state.player.x, range * Math.cos(angle), state.config.width),
    y: offset(state.player.y, range * Math.sin(angle), state.config.height), expiresAt: state.tick + 24 * ticksPerSecond })
  state.lastFieldTick = state.tick
  state.nextFieldSupply = state.tick + Math.round((100 + 35 * supplyRoll(state)) * ticksPerSecond)
}

/** Work orders and sentinel defeats can bring a drop forward, with one shared minimum interval. */
export function requestSurvivalFieldSupply(state: SurvivalState) {
  if (state.tick - state.lastFieldTick >= 65 * ticksPerSecond) spawnFieldBuff(state)
}

export function dropSurvivalChest(state: SurvivalState, enemy: SurvivalEnemy) {
  const { kind } = enemy
  if (kind !== 'sentinel' && kind !== 'brute' && kind !== 'bomber' && kind !== 'battery') return
  const odds = survivalFortune(state)
  const stationary = kind === 'battery'
  if (kind !== 'sentinel' && supplyRoll(state) >= (stationary ? Math.min(1, odds.chestChance * 3) : odds.chestChance)) return
  const chests = state.supplies.filter(supply => supply.kind === 'chest')
  if (chests.length >= 8) {
    if (kind !== 'sentinel') return
    state.supplies = state.supplies.filter(supply => supply !== chests[0])
  }
  state.supplies.push({ id: --state.supplySerial, x: enemy.x, y: enemy.y, kind: 'chest',
    quality: supplyRoll(state) < odds.rareChance ? 'rare' : 'standard', expiresAt: state.tick + 100 * ticksPerSecond })
}

function collectSupply(state: SurvivalState, supply: SurvivalSupply) {
  if (supply.kind === 'buff') {
    activateBuff(state, supply.buff)
    state.lastSupply = { tick: state.tick, source: 'field', reward: { kind: 'buff', id: supply.buff }, amount: 1 }
    return
  }
  const rare = supply.quality === 'rare', odds = survivalFortune(state)
  if (supplyRoll(state) < (rare ? odds.rareGearChance : odds.gearChance)) {
    const item = chestItems[Math.floor(supplyRoll(state) * chestItems.length)]
    grantSurvivalItem(state, item)
    state.lastSupply = { tick: state.tick, source: 'chest', quality: supply.quality, reward: { kind: 'item', id: item }, amount: 1 }
  } else {
    const id = survivalConsumables[Math.floor(supplyRoll(state) * survivalConsumables.length)]
    const amount = rare ? 2 : 1
    state.consumables[id] += amount
    state.lastSupply = { tick: state.tick, source: 'chest', quality: supply.quality, reward: { kind: 'consumable', id }, amount }
  }
}

export function stepSurvivalSupplies(state: SurvivalState) {
  if (state.tick >= state.nextFieldSupply) spawnFieldBuff(state)
  const reach = 28 + Math.min(38, state.items.magnet * 4 + state.upgrades.magnet * 3)
  state.supplies = state.supplies.filter(supply => {
    if (state.tick >= supply.expiresAt) return false
    if (Math.hypot(supply.x - state.player.x, supply.y - state.player.y) > reach) return true
    collectSupply(state, supply)
    return false
  })
}
