import type { Issue, LevelMetadata, Position } from './types'

export type TowerKind = keyof typeof TOWER_RULES
export type TowerEnemyKind = 'scout' | 'armored' | 'warded' | 'flier'
export type TowerBranch = 'pierce' | 'special'
export type TowerAction = string
export type TowerActionIssue = 'pad' | 'occupied' | 'credits' | 'empty' | 'max' | 'action' | 'unavailable' | 'base' | 'branch'

export const towerOrderIssues: Record<TowerActionIssue, [string, string]> = {
  action: ['这条指令无法执行。', 'Unknown order.'], pad: ['地图上没有这个塔位。', 'This pad is not on the map.'],
  occupied: ['这里已经有一座塔。', 'This pad already has a tower.'], empty: ['空塔位需要先建塔。', 'Build a tower here first.'],
  max: ['这座塔已经满级。', 'This tower is fully upgraded.'], credits: ['能量不足。击退机器人可获得能量。', 'Earn more energy by stopping robots.'],
  unavailable: ['这关没有配备这种塔。看看本关的可用指令。', 'This tower is not equipped here. Check the orders for this map.'],
  base: ['先把这座塔升到 4 级。', 'Reach tower level 4 first.'],
  branch: ['这座塔已经选择了另一种专精。', 'This tower has already chosen its other specialization.'],
}

export type TowerPad = Position & { id: string }
export type TowerWave = {
  start: number; interval: number; count: number; hp: number; speed: number; bounty: number
  routes?: number[]; enemies?: TowerEnemyKind[]
}
export type TowerDefenseConfig = {
  setting?: 'freight' | 'cooling' | 'night'
  width: number
  height: number
  path: Position[]
  routes?: Position[][]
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
export type Tower = { pad: string; kind: TowerKind; level: number; cooldown: number; branch?: TowerBranch; branchLevel?: number }
export type TowerEnemy = {
  id: number; wave: number; progress: number; hp: number; maxHp: number; speed: number; bounty: number; slow: number
  route?: number; kind?: TowerEnemyKind
}
export type TowerSoldier = { pad: string; route: number; at: Position; hp: number; maxHp: number }
export type TowerShot = { pad: string; kind: TowerKind; target: number; at: Position; from?: Position; damage?: number; airborne?: boolean }
export type TowerState = {
  turn: number
  health: number
  credits: number
  creditsLocked?: boolean
  kills: number
  escaped: number
  spawned: number
  wave: number
  status: 'playing' | 'won' | 'lost'
  towers: Tower[]
  soldiers?: TowerSoldier[]
  enemies: TowerEnemy[]
  shots: TowerShot[]
  rejected?: TowerActionIssue
  failedWave?: number
}

export const TOWER_RULES = {
  pulse: { cost: 4, range: 2.25, damage: 2, cooldown: 1, element: 'physical', targets: 'both' },
  frost: { cost: 3, range: 2, damage: 1, cooldown: 2, element: 'magic', targets: 'both' },
  burst: { cost: 5, range: 2.5, damage: 3, cooldown: 3, element: 'physical', targets: 'ground' },
  arc: { cost: 5, range: 2.25, damage: 2, cooldown: 2, element: 'magic', targets: 'both' },
  prism: { cost: 6, range: 4.5, damage: 5, cooldown: 3, element: 'magic', targets: 'both' },
  barracks: { cost: 5, range: 0, damage: 1, cooldown: 3, element: 'physical', targets: 'ground' },
  flak: { cost: 4, range: 3.5, damage: 4, cooldown: 1, element: 'physical', targets: 'air' },
  cannon: { cost: 6, range: 3.25, damage: 6, cooldown: 3, element: 'physical', targets: 'ground' },
  rune: { cost: 5, range: 3, damage: 3, cooldown: 2, element: 'magic', targets: 'both' },
} as const
export const TOWER_UPGRADE_COST = 3
export const TOWER_LOCKED_CREDITS = 99
export const TOWER_MAX_LEVEL = 4
export const TOWER_BRANCH_COST = 4
export const TOWER_BRANCH_MAX = 3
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

export function towerSpawnEnemy(wave: TowerWave, waveIndex: number, turn: number, id: number): TowerEnemy {
  const spawn = (turn - wave.start) / wave.interval
  const route = wave.routes?.[spawn % wave.routes.length] ?? 0
  const kind = wave.enemies?.[spawn % wave.enemies.length] ?? 'scout'
  return { id, wave: waveIndex + 1, route, kind, progress: 0, hp: wave.hp, maxHp: wave.hp,
    speed: wave.speed, bounty: wave.bounty, slow: 0 }
}

export function towerSpecialRank(tower: Tower) {
  return tower.branch === 'special' ? tower.branchLevel ?? 0 : 0
}

export function towerRange(tower: Tower) {
  return TOWER_RULES[tower.kind].range + (tower.kind === 'prism' ? towerSpecialRank(tower) : 0)
}

export function towerSplashRadius(tower: Tower) {
  const rank = towerSpecialRank(tower)
  if (tower.kind === 'burst') return TOWER_BURST_RADIUS + .75 * rank
  if (tower.kind === 'cannon' && rank) return .5 + .75 * rank
  return 0
}

export function towerDamage(tower: Tower) {
  const pierce = tower.branch === 'pierce' ? tower.branchLevel ?? 0 : 0
  return TOWER_RULES[tower.kind].damage + tower.level - 1 + pierce
}

export function towerResistance(kind: TowerEnemyKind | undefined, element: 'physical' | 'magic') {
  return (element === 'physical' && kind === 'armored') || (element === 'magic' && kind === 'warded') ? 60 : 0
}

export function towerHitDamage(tower: Tower, enemy: TowerEnemy) {
  const pierce = tower.branch === 'pierce' ? tower.branchLevel ?? 0 : 0
  const resist = Math.max(0, towerResistance(enemy.kind, TOWER_RULES[tower.kind].element) - 20 * pierce)
  const special = towerSpecialRank(tower)
  const bonus = tower.kind === 'prism' && enemy.hp * 2 >= enemy.maxHp ? special : 0
  const damage = Math.max(1, Math.floor((towerDamage(tower) + bonus) * (100 - resist) / 100))
  return damage + (tower.kind === 'rune' ? 2 * special : 0)
}

export function towerRefund(tower: Tower) {
  return TOWER_RULES[tower.kind].cost + (tower.level - 1) * TOWER_UPGRADE_COST + (tower.branchLevel ?? 0) * TOWER_BRANCH_COST
}

export function towerRoutes(config: TowerDefenseConfig): Position[][] {
  return [config.path, ...(config.routes ?? [])]
}

export function towerRoute(config: TowerDefenseConfig, route = 0): Position[] {
  return route === 0 ? config.path : config.routes![route - 1]
}

/** Grid coordinates along a winding route, interpolated between adjacent tile centers. */
export function towerEnemyPosition(config: TowerDefenseConfig, progress: number, route = 0): Position {
  const path = towerRoute(config, route)
  const distance = Math.max(0, Math.min(path.length - 1, progress))
  const index = Math.floor(distance)
  const from = path[index]
  const to = path[Math.min(path.length - 1, index + 1)]
  const fraction = distance - index
  return { x: from.x + (to.x - from.x) * fraction, y: from.y + (to.y - from.y) * fraction }
}

export function towerDefenseIssues(config: TowerDefenseConfig): Issue[] {
  const issues: Issue[] = []
  const occupied = new Set<string>()
  const padIds = new Set<string>()
  function checkTile(tile: Position, path: string, seen: Set<string>) {
    const key = tile.x + ',' + tile.y
    if (tile.x < 0 || tile.y < 0 || tile.x >= config.width || tile.y >= config.height) {
      issues.push({ path, code: 'tower-bounds', message: 'Place this tile inside the defense map.' })
    }
    if (seen.has(key)) issues.push({ path, code: 'tower-overlap', message: 'Route and build pad tiles must be distinct.' })
    seen.add(key)
    occupied.add(key)
  }
  const routes = towerRoutes(config)
  routes.forEach((route, routeIndex) => {
    const seen = new Set<string>()
    const prefix = routeIndex ? '/defense/routes/' + (routeIndex - 1) : '/defense/path'
    route.forEach((tile, index) => {
      const path = prefix + '/' + index
      checkTile(tile, path, seen)
      const previous = route[index - 1]
      if (previous && Math.abs(tile.x - previous.x) + Math.abs(tile.y - previous.y) !== 1) {
        issues.push({ path, code: 'tower-path', message: 'The route must continue to a neighboring tile.' })
      }
    })
  })
  config.pads.forEach((pad, index) => {
    const path = '/defense/pads/' + index
    checkTile(pad, path, occupied)
    if (padIds.has(pad.id)) issues.push({ path: path + '/id', code: 'tower-pad', message: 'Use a distinct pad ID.' })
    padIds.add(pad.id)
  })
  config.waves.forEach((wave, index) => {
    if (wave.routes?.some(route => !Number.isInteger(route) || route < 0 || route >= routes.length)) {
      issues.push({ path: '/defense/waves/' + index + '/routes', code: 'tower-route', message: 'Choose a route on this map.' })
    }
    if (index > 0 && wave.start <= config.waves[index - 1].start) {
      issues.push({ path: '/defense/waves/' + index + '/start', code: 'tower-wave', message: 'Each new wave must start later than the previous wave.' })
    }
  })
  if (config.waves.reduce((count, wave) => count + wave.count, 0) > 96) {
    issues.push({ path: '/defense/waves', code: 'tower-count', message: 'Use at most 96 enemies across all waves.' })
  }
  return issues
}
