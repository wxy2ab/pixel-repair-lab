import type { FlightEnemy, FlightShot, FlightState } from './flight'
import { FLIGHT_HEIGHT, FLIGHT_HZ, FLIGHT_MAX_BOMBS, FLIGHT_SPEED, FLIGHT_WIDTH } from './flightConstants'
import type { Localized, Position } from './types'

export type FlightShopItemId = 'wingman' | 'missiles' | 'missilePower' | 'missileRate' | 'cannonRate' |
  'speed' | 'magnet' | 'shieldCapacity' | 'shield' | 'repair' | 'bomb'
export type FlightLoadout = {
  coins: number; coinsLocked: boolean; wingmen: number; missiles: number; shield: number; overdriveUntil: number
  speed: number; magnet: number; cannonRate: number; missilePower: number; missileRate: number; shieldCapacity: number
  wingmanReadyAt: number; missileReadyAt: number
  restocks: { shield: number; repair: number; bomb: number }
}

export const flightShopItems: { id: FlightShopItemId; name: Localized; description: Localized }[] = [
  { id: 'wingman', name: { zh: '护航僚机', en: 'Wingman' },
    description: { zh: '在机翼旁部署一架僚机，自动瞄准近处敌机。最多两架。', en: 'Deploy a wingman that aims at nearby enemies. Carry up to two.' } },
  { id: 'missiles', name: { zh: '追踪导弹', en: 'Homing missiles' },
    description: { zh: '安装中程追踪导弹。每级多发射一枚，优先分头锁定敌机。', en: 'Install medium-range homing missiles. Each tier adds one missile to the salvo, prioritizing distinct targets.' } },
  { id: 'missilePower', name: { zh: '导弹战斗部', en: 'Missile warheads' },
    description: { zh: '提高每枚导弹命中时造成的伤害。', en: 'Increase the damage dealt by each missile.' } },
  { id: 'missileRate', name: { zh: '导弹装填', en: 'Missile reload' },
    description: { zh: '缩短两轮追踪导弹之间的发射间隔。', en: 'Reduce the time between missile salvos.' } },
  { id: 'cannonRate', name: { zh: '航炮射速', en: 'Cannon cycling' },
    description: { zh: '缩短主炮及双翼航炮的齐射间隔。', en: 'Reduce the time between main or twin-wing cannon volleys.' } },
  { id: 'speed', name: { zh: '推进器', en: 'Thrusters' },
    description: { zh: '提高战机的飞行速度。', en: 'Increase the speed of your aircraft.' } },
  { id: 'magnet', name: { zh: '回收磁场', en: 'Recovery magnet' },
    description: { zh: '从更远处吸引电芯和补给。', en: 'Attract cores and supplies from farther away.' } },
  { id: 'shieldCapacity', name: { zh: '护盾电容', en: 'Shield capacitor' },
    description: { zh: '增加一层空的护盾容量。购买护盾或拾取护盾补给来充能。', en: 'Add an empty shield slot. Buy a charge or recover a shield supply to fill it.' } },
  { id: 'shield', name: { zh: '护盾', en: 'Shield' },
    description: { zh: '补充一层护盾，可抵挡一次弹击或碰撞。本局每次补购加价 3 金币。', en: 'Refill one shield charge to absorb a hit or collision. Each restock this flight costs 3 more coins.' } },
  { id: 'repair', name: { zh: '机体维修', en: 'Hull repair' },
    description: { zh: '立即恢复最多两点耐久。本局每次再维修加价 4 金币。', en: 'Restore up to two hull points. Each repeat repair costs 4 more coins this flight.' } },
  { id: 'bomb', name: { zh: '全屏炸弹', en: 'Screen bomb' },
    description: { zh: '补充一枚，最多携带三枚。本局每次补购加价 5 金币。', en: 'Add one bomb, up to three. Each restock this flight costs 5 more coins.' } },
]

const prices = {
  wingman: [12, 22], missiles: [22, 32, 44], missilePower: [16, 28, 42], missileRate: [18, 30, 42],
  cannonRate: [20, 36], speed: [10, 18, 28], magnet: [12, 19, 27], shieldCapacity: [16, 25, 38],
  shield: [9], repair: [8], bomb: [12],
}
export const FLIGHT_LOCKED_COINS = 999999

export function createFlightLoadout(): FlightLoadout {
  return { coins: 0, coinsLocked: false, wingmen: 0, missiles: 0, shield: 0, overdriveUntil: 0, wingmanReadyAt: 0, missileReadyAt: 0,
    speed: 0, magnet: 0, cannonRate: 0, missilePower: 0, missileRate: 0, shieldCapacity: 1,
    restocks: { shield: 0, repair: 0, bomb: 0 } }
}

export function lockFlightCoins(state: FlightState) {
  if (state.status !== 'running') return
  state.loadout.coinsLocked = true
  state.loadout.coins = FLIGHT_LOCKED_COINS
}

type FlightShopOffer = { price: number; owned: number; limit: number; requires?: 'missiles' }
export function flightShopOffer(state: FlightState, id: FlightShopItemId): FlightShopOffer {
  const kit = state.loadout
  const tiers = prices[id]
  switch (id) {
    case 'bomb': return { price: tiers[0] + 5 * kit.restocks.bomb, owned: state.bombs, limit: state.config.variant === 'plane-fight-arcade' ? FLIGHT_MAX_BOMBS : 0 }
    case 'repair': return { price: tiers[0] + 4 * kit.restocks.repair, owned: state.player.hp, limit: state.player.maxHp }
    case 'shield': return { price: tiers[0] + 3 * kit.restocks.shield, owned: kit.shield, limit: kit.shieldCapacity }
    default: {
      const owned = id === 'wingman' ? kit.wingmen : id === 'shieldCapacity' ? kit.shieldCapacity - 1 : kit[id]
      const offer = { price: tiers[Math.min(owned, tiers.length - 1)], owned, limit: tiers.length }
      if ((id === 'missilePower' || id === 'missileRate') && kit.missiles === 0) return { ...offer, requires: 'missiles' }
      return offer
    }
  }
}

export function buyFlightItem(state: FlightState, id: FlightShopItemId): boolean {
  const kit = state.loadout
  if (state.status !== 'running') return false
  const offer = flightShopOffer(state, id)
  if (offer.requires || offer.owned >= offer.limit || (!kit.coinsLocked && kit.coins < offer.price)) return false
  kit.coins = kit.coinsLocked ? FLIGHT_LOCKED_COINS : kit.coins - offer.price
  if (id === 'shield' || id === 'repair' || id === 'bomb') kit.restocks[id]++
  switch (id) {
    case 'wingman': kit.wingmen++; break
    case 'repair': state.player.hp = Math.min(state.player.maxHp, state.player.hp + 2); break
    case 'bomb': state.bombs++; break
    default: kit[id]++; break
  }
  return true
}

const moveSpeed = (level: number) => FLIGHT_SPEED + level * 28
const pickupRadius = (level: number) => 78 + level * 32
const cannonTicks = (level: number) => 5 - level
const missileTicks = (level: number) => 44 - level * 6
const missileDamage = (level: number) => 2 + level

export const flightMoveSpeed = (state: FlightState) => moveSpeed(state.loadout.speed)
export const flightPickupRadius = (state: FlightState) => pickupRadius(state.loadout.magnet)
export function flightCannonTicks(state: FlightState) {
  const overdrive = state.tick < state.loadout.overdriveUntil
  return Math.max(2, cannonTicks(state.loadout.cannonRate) - (overdrive ? 2 : 0))
}

type FlightShopUnit = 'count' | 'damage' | 'seconds' | 'speed' | 'radius' | 'charges' | 'hp' | 'shots'
export function flightShopStats(state: FlightState, id: FlightShopItemId): { current: number; next?: number; unit: FlightShopUnit } {
  const { owned, limit } = flightShopOffer(state, id)
  function stat(unit: FlightShopUnit, value: (n: number) => number = n => n, gain = 1) {
    return { unit, current: value(owned), next: owned < limit ? value(Math.min(limit, owned + gain)) : undefined }
  }
  switch (id) {
    case 'speed': return stat('speed', moveSpeed)
    case 'magnet': return stat('radius', pickupRadius)
    case 'missiles': return stat('shots')
    case 'missilePower': return stat('damage', missileDamage)
    case 'missileRate': return stat('seconds', n => missileTicks(n) / FLIGHT_HZ)
    case 'cannonRate': return stat('seconds', n => cannonTicks(n) / FLIGHT_HZ)
    case 'shieldCapacity': return stat('charges', n => n + 1)
    case 'shield': return stat('charges')
    case 'repair': return stat('hp', n => n, 2)
    default: return stat('count')
  }
}

/** Coins buy equipment during this sortie; points still measure the clearance. */
export function awardFlightBounty(state: FlightState, basePoints: number) {
  const kit = state.loadout
  kit.coins = kit.coinsLocked ? FLIGHT_LOCKED_COINS : kit.coins + Math.min(40, 2 + Math.floor(basePoints / 70))
}

export function flightWingmen(state: FlightState): Position[] {
  const count = state.loadout.wingmen
  const result: Position[] = []
  for (let i = 0; i < count; i++) {
    const side = i === 0 ? -1 : 1
    // Tighten the formation along the walls and bank with the lead plane.
    result.push({ x: Math.max(8, Math.min(FLIGHT_WIDTH - 8, state.player.x + side * 36)),
      y: Math.min(FLIGHT_HEIGHT - 9, state.player.y + 16 - side * state.player.bank * 7) })
  }
  return result
}

function visible(enemy: FlightEnemy) {
  return enemy.hp > 0 && enemy.y >= 0 && enemy.y < FLIGHT_HEIGHT
}

function nearestEnemy(state: FlightState, origin: Position, range: number, assigned?: Set<number>) {
  let nearest: FlightEnemy | undefined
  let best = range ** 2
  for (const enemy of state.enemies) {
    if (!visible(enemy) || assigned?.has(enemy.id)) continue
    const range = (enemy.x - origin.x) ** 2 + (enemy.y - origin.y) ** 2
    if (range < best) { nearest = enemy; best = range }
  }
  return nearest
}

export function fireFlightEquipment(state: FlightState) {
  const kit = state.loadout
  if (!state.enemies.length) return
  if (kit.wingmen && state.tick >= kit.wingmanReadyAt) {
    for (const wing of flightWingmen(state)) {
      const target = nearestEnemy(state, wing, 290)
      if (!target) break
      const angle = Math.atan2(target.y - wing.y, target.x - wing.x)
      state.shots.push({ ...wing, id: state.nextId++, kind: 'wingman', owner: 'player', radius: 3,
        vx: Math.cos(angle) * 435, vy: Math.sin(angle) * 435 })
      kit.wingmanReadyAt = state.tick + 19
    }
  }
  if (kit.missiles && state.tick >= kit.missileReadyAt) {
    const firstTarget = nearestEnemy(state, state.player, 350)
    if (!firstTarget) return
    const assigned = new Set<number>()
    for (let i = 0; i < kit.missiles; i++) {
      const target = i === 0 ? firstTarget : nearestEnemy(state, state.player, 350, assigned) ?? firstTarget
      assigned.add(target.id)
      const offset = (i - (kit.missiles - 1) / 2) * 10
      state.shots.push({ id: state.nextId++, kind: 'missile', owner: 'player', x: state.player.x + offset, y: state.player.y - 12,
        vx: offset * 5, vy: -315, radius: 5, damage: missileDamage(kit.missilePower), targetId: target.id, expiresAt: state.tick + 4 * FLIGHT_HZ })
    }
    kit.missileReadyAt = state.tick + missileTicks(kit.missileRate)
  }
}

export function steerFlightMissile(state: FlightState, shot: FlightShot) {
  const target = state.enemies.find(enemy => enemy.id === shot.targetId && visible(enemy)) ?? nearestEnemy(state, shot, 350)
  if (!target) return
  shot.targetId = target.id
  const current = Math.atan2(shot.vy, shot.vx)
  const desired = Math.atan2(target.y - shot.y, target.x - shot.x)
  const turn = Math.atan2(Math.sin(desired - current), Math.cos(desired - current))
  const angle = current + Math.max(-.17, Math.min(.17, turn))
  shot.vx = Math.cos(angle) * 315
  shot.vy = Math.sin(angle) * 315
}

const referenceUpgrades: ReadonlyArray<readonly [FlightShopItemId, number]> = [
  ['wingman', 1], ['missiles', 1], ['shield', 1], ['speed', 1], ['cannonRate', 1], ['missiles', 2],
  ['missilePower', 1], ['missileRate', 1], ['wingman', 2], ['shieldCapacity', 1], ['shield', 2],
  ['missiles', 3], ['missilePower', 3], ['missileRate', 3], ['cannonRate', 2], ['magnet', 3],
  ['speed', 3], ['shieldCapacity', 3], ['shield', 4], ['bomb', FLIGHT_MAX_BOMBS],
]

export function flightReferencePurchase(state: FlightState): FlightShopItemId | undefined {
  const kit = state.loadout
  if (state.tick % 15 !== 0) return
  const affordable = (id: FlightShopItemId, offer = flightShopOffer(state, id)) =>
    kit.coinsLocked || kit.coins >= offer.price ? id : undefined
  if (state.player.hp <= 2) return affordable('repair')
  if (state.config.goal.kind === 'salvage' && kit.wingmen && kit.missiles && kit.magnet < 2) return affordable('magnet')
  for (const [id, targetTier] of referenceUpgrades) {
    const offer = flightShopOffer(state, id)
    if (!offer.requires && offer.owned < Math.min(targetTier, offer.limit)) return affordable(id, offer)
  }
}
