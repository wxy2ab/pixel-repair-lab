// All 80 tasks in one list: the 55 battles that have always been there, from `levels.ts`, and the 25 missions of the full game, from
// `missions/`. Whoever wants to know anything about a task asks here; the original levels and their tuning know nothing of it.
import { CAMPAIGN, getLevel, LESSONS, LEVEL_COUNT, TALES, WHOLE, type Grade } from './levels'
import { MISSIONS } from './missions'
import type { MissionDef } from './missions/kit'
import type { Duties } from './commander'
import { aideOf, newSession, planOfLevel, type Lead, type Plan } from './plan'
import { t, type BattleConfig, type RaceId, type SkyId, type Text } from './types'

export const TASK_COUNT = 80, STAR_COUNT = 240
/** The number of the first mission of the finale. */
export const FINALE = 76
export type TaskKind = 'lesson' | 'story' | 'side' | 'trial' | 'finale'
export interface Task {
  n: number; kind: TaskKind; race: RaceId; foe: RaceId
  /** Its place within its own campaign, from 1 on; of a side mission or a trial, the story battle it branches off from. */
  index: number
  grade: Grade
  name: Text; story: Text
  /** What wins it and what the third star asks for. */
  goal: Text; third: Text
  config: BattleConfig
  sky?: SkyId
  /** Seconds after which it is over at the latest, if it has an end. */
  limit?: number
}
const clock = (seconds: number) => Math.floor(seconds / 60) + ':' + String(Math.round(seconds % 60)).padStart(2, '0')
/** Behind which story battles the errands and the trials branch off. */
const BRANCH = { side: [3, 7], trial: [5, 9] } as const
/** Whose campaign a story battle belongs to begins here. */
export const firstOf = (race: RaceId) => LESSONS + TALES.findIndex(tale => tale.race === race) * CAMPAIGN + 1

const cache = new Map<number, Task>()
export function taskOf(n: number): Task {
  let task = cache.get(n)
  if (!task) cache.set(n, task = n > LEVEL_COUNT ? fromMission(missionOf(n)) : fromLevel(n))
  return task
}
export function missionOf(n: number): MissionDef {
  const def = MISSIONS.get(n)
  if (!def) throw RangeError('No task ' + n)
  return def
}
function fromLevel(n: number): Task {
  const spec = getLevel(n), { config, par } = spec
  return { n, kind: n <= LESSONS ? 'lesson' : 'story', race: spec.race, foe: spec.foe, index: spec.index, grade: spec.grade, name: spec.name, story: spec.story, config, sky: config.sky, limit: config.hold,
    goal: config.hold ? t(`守住 ${clock(config.hold)}，直到星门充满`, `Hold out for ${clock(config.hold)} until the gate is charged`) : t('攻下敌方核心', 'Take the enemy core'),
    third: config.hold ? t(`被拆的建筑不超过 ${par} 座`, `Lose no more than ${par} buildings`) : t(`${clock(par)} 内打完`, `Finish within ${clock(par)}`) }
}
function fromMission(def: MissionDef): Task {
  const nth = (def.n - LEVEL_COUNT - 1) % 2
  return { n: def.n, kind: def.kind, race: def.race, foe: def.foe, index: def.kind === 'finale' ? def.n - FINALE + 1 : BRANCH[def.kind][nth], grade: def.kind === 'side' ? 'medium' : def.kind === 'trial' ? 'hard' : 'expert',
    name: def.name, story: def.story, goal: def.goal, third: def.third, config: def.config, sky: def.config.sky, limit: def.limit }
}
/** Numbers of every task that is there, in order. */
export const TASKS: readonly number[] = [...Array.from({ length: LEVEL_COUNT }, (_, k) => k + 1), ...[...MISSIONS.keys()].sort((a, b) => a - b)]

/** What a task is fought by. `duties` are what the aide looks after from the start; `trial` marks one that is still locked. */
export function planOf(n: number, session = newSession(), duties?: Duties, trial = false): Plan {
  const more = trial && { trial } as const
  if (n <= LEVEL_COUNT) return { ...planOfLevel(n, session, duties), ...more }
  const def = missionOf(n)
  return { v: 1, purpose: 'task', task: n, config: def.config, battleSeed: def.seed * 1000 + session, session, leads: def.leads.map((lead): Lead => ({ ...lead, seed: session })), aide: aideOf(session, duties), ...more }
}

// ---- how far somebody has come ------------------------------------------------------------------
export type Won = Readonly<Record<number, { stars: number } | undefined>>
const starsOf = (won: Won, list: readonly number[]) => list.reduce((sum, n) => sum + (won[n]?.stars ?? 0), 0)
/** The ten story battles of a race. */
export const storyOf = (race: RaceId) => Array.from({ length: CAMPAIGN }, (_, k) => firstOf(race) + k)
/** Whether the lamp of a race is lit: all ten of its battles have been won, in whatever order. */
export const lit = (won: Won, race: RaceId) => storyOf(race).every(n => won[n])
/** Whether a task may be played for good. Everything but the finale is open from the start; the finale opens with the fifth lamp, then one shift hands over to the next. */
export const open = (won: Won, n: number) => n < FINALE || !!won[n] || TALES.every(tale => lit(won, tale.race)) && (n === FINALE || !!won[n - 1])
/** What to play next: the first task of the lessons and the story that is still open, then the finale, then whatever still lacks stars. Null when nothing is left. */
export function nextOf(won: Won): number | null {
  for (let n = 1; n <= LEVEL_COUNT; n++) if (!won[n]) return n
  for (let n = FINALE; n <= TASK_COUNT; n++) if (!won[n] && open(won, n)) return n
  for (const n of TASKS) if ((won[n]?.stars ?? 0) < 3) return n
  return null
}
export const tally = (won: Won) => ({ all: starsOf(won, TASKS), old: starsOf(won, TASKS.filter(n => n <= LEVEL_COUNT)), won: TASKS.filter(n => won[n]).length })
export { WHOLE }
