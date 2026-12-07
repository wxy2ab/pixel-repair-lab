import type { ArenaLevel, ArenaScenario } from './advanced'
import { canonicalValue } from './mapIdentityValue'
import { mapScenarioAt } from './mapScenarios'
import { RUNNER_GEOMETRY } from './runner'
import { availableTowerKinds, type TowerDefenseLevel } from './towerDefense'
import type { RunnerLevel, RunnerTrack, SurvivalLevel } from './types'
import type { FlightLevel } from './flight'
import type { PinRescueLevel } from './pinRescue'

function arenaMap(scenario: ArenaScenario) {
  const { tiles, start, items, opponents, maxTurns, objective, combat, shifts } = scenario
  return {
    tiles, start, items, maxTurns, combat,
    objective: 'itemIds' in objective ? { ...objective, itemIds: [...objective.itemIds].sort() } : objective,
    // Opponent order breaks simultaneous claims. Item order breaks ties when choosing a target.
    opponents: opponents.map(({ title, ...opponent }) => opponent),
    shifts: (shifts ?? []).map(({ turn, open = [], close = [], moveItems = [] }) => ({
      turn, open, close, moveItems,
    })),
  }
}

function runnerLayout({ length, maxHits, orientation = 'horizontal', obstacles, cells }: RunnerTrack) {
  // Separated obstacles can be listed in either order. Among obstacles that can touch
  // the runner in the same tick, the collision detector checks declaration order.
  const sorted = obstacles.map((obstacle, index) => ({ obstacle, index })).sort((a, b) => a.obstacle.x - b.obstacle.x)
  const groups: (typeof sorted)[] = []
  let rightEdge = -Infinity
  for (const entry of sorted) {
    if (entry.obstacle.x >= rightEdge + 2 * RUNNER_GEOMETRY.halfWidth) groups.push([])
    groups[groups.length - 1].push(entry)
    rightEdge = Math.max(rightEdge, entry.obstacle.x + entry.obstacle.width)
  }
  return {
    orientation, length, maxHits,
    obstacles: groups.flatMap(group => group.sort((a, b) => a.index - b.index).map(entry => entry.obstacle)),
    cells: cells.map(cell => [cell.x, 'lane' in cell ? cell.lane : cell.y]).sort(([x, y], [xx, yy]) => x - xx || y - yy),
  }
}

/** Deterministic gameplay identity for validated challenge maps. */
export function challengeMapIdentity(level: ArenaLevel | RunnerLevel | TowerDefenseLevel | SurvivalLevel | FlightLevel | PinRescueLevel): string {
  switch (level.kind) {
    case 'pin-rescue': {
      const { water, lava, gold, seconds, mirrored, pins } = level.pinRescue
      return canonicalValue([level.kind, water, lava, gold, seconds, mirrored, [...pins].sort()])
    }
    case 'arena': {
      const variants = (level.variants ?? []).map((_, index) => arenaMap(mapScenarioAt(level, index + 1)))
      return canonicalValue([level.kind, arenaMap(level), variants, [...(level.helpers ?? [])].sort()])
    }
    case 'runner':
      return canonicalValue([level.kind, level.tracks.map(runnerLayout)])
    case 'survival':
      return canonicalValue([level.kind, level.survival])
    case 'flight': {
      const { variant, durationSeconds, goal, waves, airDefense } = level.flight
      const rules = [variant ?? level.kind, durationSeconds, goal, waves.map(({ phase, ...formation }) => formation)]
      return canonicalValue(airDefense ? [...rules, 'air-defense'] : rules)
    }
    case 'tower-defense': {
      // The order of pads determines firing priority, and their IDs are used in Python commands.
      const { setting, ...rules } = level.defense
      return canonicalValue([level.kind, { ...rules, allowedTowers: availableTowerKinds(level.defense) }])
    }
  }
}
