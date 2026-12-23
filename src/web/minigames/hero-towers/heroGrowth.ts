import type { HeroId } from './hero'

/** Decorative rank pieces are cumulative, all in the hero body's local space. */
export function heroGrowthStage(level: number): number {
  return level >= 15 ? 3 : level >= 10 ? 2 : level >= 5 ? 1 : 0
}

export function growthModel(hero: HeroId): string {
  return 'growth-' + hero
}
