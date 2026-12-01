import type { Issue, LevelMetadata, Position } from './types'

export type TowerKind = keyof typeof TOWER_RULES
export type TowerAction = string
export type TowerActionIssue = 'pad' | 'occupied' | 'credits' | 'empty' | 'max' | 'action' | 'unavailable'

export const towerOrderIssues: Record<TowerActionIssue, [string, string]> = {
  action: ['这条指令无法执行。', 'Unknown order.'], pad: ['地图上没有这个塔位。', 'This pad is not on the map.'],
  occupied: ['这里已经有一座塔。', 'This pad already has a tower.'], empty: ['空塔位需要先建塔。', 'Build a tower here first.'],
  max: ['这座塔已经满级。', 'This tower is fully upgraded.'], credits: ['能量不足。击退机器人可获得能量。', 'Earn more energy by stopping robots.'],
  unavailable: ['这关没有配备这种塔。看看本关的可用指令。', 'This tower is not equipped here. Check the orders for this map.'],
}

export type TowerPad = Position & { id: string }
export type TowerWave = { start: number; interval: number; count: number; hp: number; speed: number; bounty: number }
export type TowerDefenseConfig = {
  setting?: 'freight' | 'cooling' | 'night'
  width: number
  height: number
  path: Position[]
  pads: TowerPad[]
  allowedTowers?: TowerKind[]
  core: number
  credits: number
  waves: TowerWave[]
}
export type TowerDefenseLevel = LevelMetadata & {
  kind: 'tower-defense'
  defense: TowerDefenseConfig
  starterCode: string
  solutionCode: string
}
export type Tower = { pad: string; kind: TowerKind; level: number; cooldown: number }
export type TowerEnemy = { id: number; wave: number; progress: number; hp: number; maxHp: number; speed: number; bounty: number; slow: number }
export type TowerShot = { pad: string; kind: TowerKind; target: number; at: Position; from?: Position }
export type TowerState = {
  turn: number
  health: number
  credits: number
  kills: number
  escaped: number
  spawned: number
  wave: number
  status: 'playing' | 'won' | 'lost'
  towers: Tower[]
  enemies: TowerEnemy[]
  shots: TowerShot[]
  rejected?: TowerActionIssue
  failedWave?: number
}

export const TOWER_RULES = {
  pulse: { cost: 4, range: 2.25, damage: 2, cooldown: 1 },
  frost: { cost: 3, range: 2, damage: 1, cooldown: 2 },
  burst: { cost: 5, range: 2.5, damage: 3, cooldown: 3 },
  arc: { cost: 5, range: 2.25, damage: 2, cooldown: 2 },
  prism: { cost: 6, range: 4.5, damage: 5, cooldown: 3 },
} as const
export const TOWER_UPGRADE_COST = 3
export const TOWER_MAX_LEVEL = 3
export const TOWER_SLOW_TURNS = 3
export const TOWER_BURST_RADIUS = 1.5
export const TOWER_ARC_REACH = 2

export function availableTowerKinds(config: TowerDefenseConfig): readonly TowerKind[] {
  return config.allowedTowers ?? ['pulse', 'frost']
}

export function towerWaveSpawnsAt(wave: TowerWave, turn: number) {
  const age = turn - wave.start
  return age >= 0 && age % wave.interval === 0 && age / wave.interval < wave.count
}

export function towerDamage(tower: Tower) {
  return TOWER_RULES[tower.kind].damage + tower.level - 1
}

/** Grid coordinates along a winding route, interpolated between adjacent tile centers. */
export function towerEnemyPosition(config: TowerDefenseConfig, progress: number): Position {
  const distance = Math.max(0, Math.min(config.path.length - 1, progress))
  const index = Math.floor(distance)
  const from = config.path[index]
  const to = config.path[Math.min(config.path.length - 1, index + 1)]
  const fraction = distance - index
  return { x: from.x + (to.x - from.x) * fraction, y: from.y + (to.y - from.y) * fraction }
}

export function towerDefenseIssues(config: TowerDefenseConfig): Issue[] {
  const issues: Issue[] = []
  const occupied = new Set<string>()
  const padIds = new Set<string>()
  function checkTile(tile: Position, path: string) {
    const key = tile.x + ',' + tile.y
    if (tile.x >= config.width || tile.y >= config.height) {
      issues.push({ path, code: 'tower-bounds', message: 'Place this tile inside the defense map.' })
    }
    if (occupied.has(key)) issues.push({ path, code: 'tower-overlap', message: 'Route and build pad tiles must be distinct.' })
    occupied.add(key)
  }
  config.path.forEach((tile, index) => {
    const path = '/defense/path/' + index
    checkTile(tile, path)
    const previous = config.path[index - 1]
    if (previous && Math.abs(tile.x - previous.x) + Math.abs(tile.y - previous.y) !== 1) {
      issues.push({ path, code: 'tower-path', message: 'The route must continue to a neighboring tile.' })
    }
  })
  config.pads.forEach((pad, index) => {
    const path = '/defense/pads/' + index
    checkTile(pad, path)
    if (padIds.has(pad.id)) issues.push({ path: path + '/id', code: 'tower-pad', message: 'Use a distinct pad ID.' })
    padIds.add(pad.id)
  })
  config.waves.forEach((wave, index) => {
    if (index > 0 && wave.start <= config.waves[index - 1].start) {
      issues.push({ path: '/defense/waves/' + index + '/start', code: 'tower-wave', message: 'Each new wave must start later than the previous wave.' })
    }
  })
  if (config.waves.reduce((count, wave) => count + wave.count, 0) > 96) {
    issues.push({ path: '/defense/waves', code: 'tower-count', message: 'Use at most 96 enemies across all waves.' })
  }
  return issues
}
