import { tx } from './types'

// Per-battle purchases. Even the first upgrade costs more than three complete four-level towers.
export const CASTLE_TIERS = [
  { name: tx('边境堡垒', 'Frontier Keep'), cost: 0, range: 0, damage: 0, interval: 0 },
  { name: tx('铁卫城楼', 'Ironwatch Gate'), cost: 2800, range: 5, damage: 12, interval: 3 },
  { name: tx('王家要塞', 'Royal Citadel'), cost: 5800, range: 5.8, damage: 18, interval: 2.6 },
  { name: tx('天穹王城', 'Skycrown Castle'), cost: 10800, range: 6.6, damage: 24, interval: 2.2 },
] as const
