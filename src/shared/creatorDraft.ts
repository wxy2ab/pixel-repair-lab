import { challengeZoneId } from './coursePrerequisites'
import type { ChallengeDifficulty, Issue, Level } from './types'
import { parseLevel } from './validate'

export const playableRules = {
  'warehouse-enhanced': [
    'Design a modern Sokoban puzzle. Return {"level":{"title":{"zh":"...","en":"..."},"design":"...","solution":"..."}}. Use the supplied enhanced design as a starting point.',
    'design is a rectangle up to 20 by 20, one row per newline. Each cell has exactly four ASCII characters: two for terrain then two for its occupant. ____ is empty floor, ##__ a wall, __@1 the first player, --$H a red crate on horizontal rail.',
    'Use one @1 and optionally @2. Crate and goal suits H/C/D/S/A mean Heart, Club, Diamond, Spade and Star. Portal colors R/G/B/P/T mean red, green, blue, purple and teal. Cargo $H etc must fill every like-suit goal .H etc; gray $X can clear obstacles or fill pits.',
    'Terrain includes OO pit, 00 fragile floor, ~~ ice, iH etc ice goals, bH etc pressure plates, dH/eH etc initially closed/open gates, c^ c> cv c< directional magnets, w^ w> wv w< one-way paths.',
    'Rails are -- || v> <v <^ ^> -^ -v <| |>. q0/q1 are rail valves. Use paired same-color portals tR/tG/tB/tP/tT. x0/x1 are armed/spent detonators.',
    'Occupants are __, @1, @2, $H/$C/$D/$S/$A/$X, p^/p>/pv/p< magnet levers and ob bombs. Place a lever adjacent to accessible floor. Preserve mechanisms below occupants.',
    'Players walk across rails. Crates and bombs must use the connected rail ports when entering or leaving. Nudging a valve rotates tracks unless a crate or bomb holds the track in place.',
    'A magnet pins a crate or bomb on the square its arrow points at. Nudging a lever rotates all magnets clockwise. Put the lever on a wall so the adjacent player can operate it.',
    'Cover every plate of a suit to toggle its gates. A gate that starts open is passable at the beginning. An occupied open gate delays switching. Either player can hold a plate while the other pushes.',
    'Entering a portal sends a player or a crate through its matching portal if an exit is available. Exit priority starts in the incoming direction, then turns clockwise. Leave space beyond the exit.',
    'Ice slides players and crates. Fragile floors crack under a player and turn into pits after departure. A crate fills a pit. A detonator triggers bombs at the bomb square and its four neighbors. Keep required cargo clear.',
    'An optional solution uses UDLR to move and push, S to swap players, and lowercase udlr to interact in a direction without walking. The game will independently solve or replay it. Design a small reachable puzzle.',
  ].join(' '),
  warehouse: [
    'Use kind grid with warehouse.boxes, warehouse.targets and the parkBoxes objective.',
    'Provide one matching target for each cargo crate. Plain cargo has no color. Colored cargo and its target use the same color (red or blue).',
    'For a pushable grey question-mark crate that can be moved out of the way, add {"x":2,"y":3,"type":"blocker"} to warehouse.boxes at the intended coordinates. Omit color. Targets have no type.',
    'A blocker takes one push like cargo and can stand on any floor or bay. It fills no delivery target, needs no target of its own, and may stay anywhere at the finish.',
    'Use the available movement cards in solutionCards to clear the way and park all cargo. Only one crate can be pushed per step.',
  ].join(' '),
  runner: 'Keep the demonstrated track orientation and sensor API. solutionCode must finish every track with zero hits.',
  'tower-defense': 'Keep the demonstrated defense API. solutionCode must defend the core through every wave without a rejected order.',
  arena: 'Work within the supplied robot arena rules. solutionCode must win on the main map and every variant.',
}
type CreatorKind = keyof typeof playableRules
export type Game = Extract<Level, { kind: 'grid' | 'arena' | 'runner' | 'tower-defense' }>
export type Draft = { level?: Game; issues: Issue[] }

export function creatorKind(value: unknown): value is CreatorKind {
  return typeof value === 'string' && Object.hasOwn(playableRules, value)
}

export function parseDraft(input: unknown, kind?: CreatorKind, difficulty?: ChallengeDifficulty): Draft {
  const { level, issues } = parseLevel(JSON.stringify(input) ?? '')
  if (!level) return { issues }
  if (level.kind !== 'grid' && level.kind !== 'runner' && level.kind !== 'arena' && level.kind !== 'tower-defense') {
    return { issues: [{ path: '/kind', code: 'kind', message: 'Choose a supported challenge type.' }] }
  }
  const actual = level.kind === 'grid' && level.warehouse
    ? level.warehouse.collection === 'enhanced' ? 'warehouse-enhanced' : 'warehouse' : level.kind
  if (!creatorKind(actual) || (kind && actual !== kind)) issues.push({ path: '/kind', code: 'kind', message: 'Use the selected challenge type.' })
  if (level.kind === 'grid' && level.warehouse) {
    for (const [index, scenario] of [level, ...(level.variants ?? [])].entries()) {
      if ((scenario.objectives ?? level.objectives).some(objective => objective.type === 'parkBoxes')) continue
      issues.push({ path: (index ? '/variants/' + (index - 1) : '') + '/objectives', code: 'warehouse-goal',
        message: 'Set the goal to park all cargo crates.', messageZh: '请把「所有货箱归位」设为这张地图的目标。' })
    }
  }
  if (level.unit?.id !== challengeZoneId || level.stage !== 'challenge') {
    issues.push({ path: '/unit', code: 'challenge-zone', message: 'Use a challenge-stage level in the Challenge Arena unit.' })
  }
  if (!level.difficulty || (difficulty && level.difficulty !== difficulty)) {
    issues.push({ path: '/difficulty', code: 'difficulty', message: 'Use the selected challenge difficulty.' })
  }
  return issues.length ? { issues } : { level, issues }
}
