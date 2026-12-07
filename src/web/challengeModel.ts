import { challengeZoneId } from '../shared/coursePrerequisites'
import { isFlightBoss, type FlightConfig, type FlightEnemyKind } from '../shared/flight'
import type { ArenaLevel } from '../shared/advanced'
import type { ChallengeDifficulty, Level, Locale, Localized, RunnerLevel, SurvivalLevel } from '../shared/types'
import { isOptionalChallenge } from './lessonTools'
import type { LearningGroup } from './roadmapModel'

import { challengeTypes, challengeDifficulties, challengeType, type ChallengeType } from '../shared/challengeDirectory'
export { challengeTypes, challengeDifficulties, challengeType, type ChallengeType } from '../shared/challengeDirectory'

export const challengeTypeLabels: Record<ChallengeType, Localized> = {
  grid: { zh: '网格解谜', en: 'Grid puzzles' },
  warehouse: { zh: '推箱子', en: 'Sokoban' },
  'warehouse-enhanced': { zh: '增强型推箱子', en: 'Enhanced Sokoban' },
  'warehouse-hard': { zh: '高难推箱子', en: 'Hard Sokoban' },
  arena: { zh: '机器人对抗', en: 'Robot battles' },
  runner: { zh: '机器人跑酷', en: 'Robot Runner' },
  'tower-defense': { zh: '维修站塔防', en: 'Tower Defense' },
  survival: { zh: '机潮生存', en: 'Survival Run' },
  flight: { zh: '飞行射击', en: 'Flight Arcade' },
  'pin-rescue': { zh: '熔金拔针', en: 'Pin Rescue' },
  'plane-fight-arcade': { zh: '雷霆飞机大战', en: 'Plane Fight Arcade' },
  algorithm: { zh: '算法编程', en: 'Python algorithms' },
  'design-patterns': { zh: '设计模式', en: 'Design patterns' },
  systems: { zh: '计算机系统', en: 'Computer systems' },
  data: { zh: '数据分析', en: 'Data analysis' },
  vision: { zh: '计算机视觉', en: 'Computer vision' },
  'artificial-intelligence': { zh: '人工智能', en: 'Artificial intelligence' },
  ai: { zh: 'AI 协作', en: 'AI collaboration' },
  other: { zh: '其他挑战', en: 'Other challenges' },
}

export const challengeDifficultyLabels: Record<ChallengeDifficulty, Localized> = {
  starter: { zh: '入门', en: 'Starter' },
  intermediate: { zh: '进阶', en: 'Intermediate' },
  advanced: { zh: '高难', en: 'Advanced' },
  expert: { zh: '超难', en: 'Expert' },
}

export function flightBossName(kind: FlightEnemyKind, config: FlightConfig, locale: Locale) {
  if (kind === 'warden') return locale === 'zh' ? '环盾守卫' : 'Ring Warden'
  if (kind === 'dreadnought') return locale === 'zh' ? '无畏舰' : 'Dreadnought'
  if (config.variant === 'plane-fight-arcade') return locale === 'zh' ? '巨型母舰' : 'Carrier'
  return locale === 'zh' ? '指挥舰' : 'Command ship'
}

export const flightClock = (seconds: number) => Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')

export function flightObjective(config: FlightConfig, locale: Locale) {
  const { goal } = config
  if (goal.kind === 'commander') {
    if (goal.count > 1) return locale === 'zh' ? `击破 ${goal.count} 艘首领舰` : `Defeat ${goal.count} flagships`
    const boss = config.waves.find(wave => isFlightBoss(wave.enemy))
    const name = flightBossName(boss?.enemy ?? 'commander', config, locale)
    return locale === 'zh' ? '击破' + name : 'Defeat the ' + name.toLowerCase()
  }
  if (goal.kind === 'salvage') return locale === 'zh' ? `回收 ${goal.count} 枚数据芯片` : `Recover ${goal.count} data cores`
  return locale === 'zh' ? `击退 ${goal.count} 架敌机` : `Repel ${goal.count} drones`
}

export function flightRouteSummary(config: FlightConfig, locale: Locale) {
  const objective = flightObjective(config, locale)
  const earliest = config.goal.holdUntil
  if (!earliest) return objective
  const timeRange = earliest === config.durationSeconds ? flightClock(earliest) : `${flightClock(earliest)}–${flightClock(config.durationSeconds)}`
  return locale === 'zh' ? `${objective} · 航程 ${timeRange}` : `${objective} · Flight time ${timeRange}`
}

export function survivalRequirements(level: SurvivalLevel, locale: Locale) {
  const { durationSeconds, requiredTasks } = level.survival
  const clock = `${Math.floor(durationSeconds / 60)}:${String(durationSeconds % 60).padStart(2, '0')}`
  return locale === 'zh' ? `生存 ${clock} · 至少 ${requiredTasks} 项任务` : `Survive ${clock} · ${requiredTasks}+ tasks`
}

type CourseFilter = { unitId: string; topicId?: string }
type LessonProgress = {
  totalLessons: number
  completedLessons: number
  missingLessons: Level[]
}
export type ChallengePrerequisite = CourseFilter & LessonProgress & {
  label?: Localized
  lessonId?: string
  complete: boolean
}
export type ChallengePreparation = LessonProgress & {
  prerequisites: ChallengePrerequisite[]
  requiredLessons: Level[]
}
type CourseFilterOption = { unitId: string; label: Localized; topics: { topicId: string; label: Localized }[] }
type ArenaObjective = ArenaLevel['objective']['kind']
export const arenaObjectiveLabels: Record<ArenaObjective, Localized> = {
  eliminate: { zh: '射击清场', en: 'Pulse elimination' },
  score: { zh: '比分争夺', en: 'Outscore rivals' },
  collect: { zh: '集齐物品', en: 'Collect items' },
  escape: { zh: '抵达出口', en: 'Reach the exit' },
}
export const runnerOrientationLabels = {
  horizontal: { zh: '横版 · 跳跃滑铲', en: 'Side-scrolling · Jump and slide' },
  vertical: { zh: '竖版 · 左右换道', en: 'Vertical · Switch lanes' },
}
type RunnerOrientation = keyof typeof runnerOrientationLabels

export function runnerOrientations(level: RunnerLevel): RunnerOrientation[] {
  return [...new Set(level.tracks.map(track => track.orientation ?? 'horizontal'))]
}

export const warehouseStyleLabels = {
  classic: { zh: '普通推箱', en: 'Classic' },
  colored: { zh: '同色配对', en: 'Color matching' },
  blocker: { zh: '灰箱让路', en: 'Pushable blockers' },
}
type WarehouseStyle = keyof typeof warehouseStyleLabels

export function warehouseStyles(level: Level): WarehouseStyle[] {
  if (level.kind !== 'grid' || !level.warehouse) return []
  const boards = [level.warehouse, ...(level.variants ?? []).map(variant => variant.warehouse)]
  const styles: WarehouseStyle[] = []
  if (boards.some(board => board?.boxes.some(box => box.color))) styles.push('colored')
  if (boards.some(board => board?.boxes.some(box => box.type === 'blocker'))) styles.push('blocker')
  return styles.length ? styles : ['classic']
}

export type ChallengeFilters = {
  type?: ChallengeType; difficulty?: ChallengeDifficulty; course?: CourseFilter
  warehouseStyle?: WarehouseStyle; arenaObjective?: ArenaObjective; runnerOrientation?: RunnerOrientation
}
export type ChallengeEntry = {
  level: Level
  type: ChallengeType
  difficulty: ChallengeDifficulty
  won: boolean
  ready: boolean
  preparation: ChallengePreparation
}

function lessonProgress(lessons: Level[], completed: ReadonlySet<string>): LessonProgress {
  const missingLessons = lessons.filter(lesson => !completed.has(lesson.id))
  return { totalLessons: lessons.length, completedLessons: lessons.length - missingLessons.length, missingLessons }
}

export function buildChallengePreparation(level: Level, courseGroups: LearningGroup[], completed: ReadonlySet<string>): ChallengePreparation {
  const required = new Map<string, Level>()
  const prerequisites = (level.prerequisites ?? []).map(({ unit: unitId, topic: topicId }): ChallengePrerequisite => {
    const group = courseGroups.find(({ unit }) => unit.id !== challengeZoneId && unit.id === unitId)
    const lessons = group?.levels.filter(lesson => !isOptionalChallenge(lesson) && (topicId === undefined || lesson.topic?.id === topicId)) ?? []
    const progress = lessonProgress(lessons, completed)
    const lesson = lessons[0]
    if (!group || !lesson) return { unitId, topicId, complete: false, ...progress }

    for (const requiredLesson of lessons) required.set(requiredLesson.id, requiredLesson)
    const moduleName = group.unit.title
    const topicName = topicId ? lesson.topic?.title : undefined
    const label = topicName ? { zh: moduleName.zh + ' · ' + topicName.zh, en: moduleName.en + ' · ' + topicName.en } : moduleName
    return { unitId, topicId, label, lessonId: lesson.id, complete: progress.missingLessons.length === 0, ...progress }
  })
  const requiredLessons = [...required.values()]
  return { prerequisites, requiredLessons, ...lessonProgress(requiredLessons, completed) }
}

function courseFilterOptions(groups: LearningGroup[], entries: ChallengeEntry[]): CourseFilterOption[] {
  const usedTopics = new Map<string, Set<string>>()
  for (const entry of entries) {
    for (const { unitId, topicId, lessonId } of entry.preparation.prerequisites) {
      if (!lessonId) continue
      const topics = usedTopics.get(unitId) ?? new Set<string>()
      if (topicId) topics.add(topicId)
      usedTopics.set(unitId, topics)
    }
  }

  return groups.flatMap(({ unit, levels }) => {
    const referenced = usedTopics.get(unit.id)
    if (!referenced) return []
    const topics = new Map(levels.flatMap(({ topic }) => topic && referenced.has(topic.id) ? [[topic.id, topic] as const] : []))
    return [{ unitId: unit.id, label: unit.title, topics: [...topics.values()].sort((a, b) => a.order - b.order)
      .map(topic => ({ topicId: topic.id, label: topic.title })) }]
  })
}

type SortableChallenge = { difficulty: ChallengeDifficulty; level: Pick<Level, 'order' | 'id'> }

export function compareDifficulty(left: SortableChallenge, right: SortableChallenge) {
  return challengeDifficulties.indexOf(left.difficulty) - challengeDifficulties.indexOf(right.difficulty)
    || left.level.order - right.level.order || left.level.id.localeCompare(right.level.id, 'en')
}

export function buildChallengeCatalog(levels: Level[], courseGroups: LearningGroup[], completed: string[]) {
  const passed = new Set(completed)
  const entries: ChallengeEntry[] = levels.map(level => {
    const preparation = buildChallengePreparation(level, courseGroups, passed)
    return {
      level, type: challengeType(level), difficulty: level.difficulty ?? 'intermediate', won: passed.has(level.id), preparation,
      ready: preparation.prerequisites.length > 0 && preparation.prerequisites.every(prerequisite => prerequisite.complete),
    }
  })
  entries.sort((left, right) => challengeTypes.indexOf(left.type) - challengeTypes.indexOf(right.type) || compareDifficulty(left, right))
  const recommendations = entries.filter(entry => entry.ready && !entry.won).sort(compareDifficulty).slice(0, 3)
  const nearest = entries.filter(({ won, preparation }) => !won && preparation.missingLessons.length > 0
    && preparation.prerequisites.every(prerequisite => prerequisite.lessonId))
    .sort((left, right) => left.preparation.missingLessons.length - right.preparation.missingLessons.length
      || compareDifficulty(left, right))[0]
  return { entries, recommendations, nearest, courses: courseFilterOptions(courseGroups, entries) }
}

export function filterChallenges(entries: ChallengeEntry[], { type, difficulty, course, arenaObjective, runnerOrientation, warehouseStyle: style }: ChallengeFilters) {
  return entries.filter(entry => (!type || type === entry.type) && (!difficulty || difficulty === entry.difficulty)
    && (!arenaObjective || entry.level.kind === 'arena' && entry.level.objective.kind === arenaObjective)
    && (!style || warehouseStyles(entry.level).includes(style))
    && (!runnerOrientation || entry.level.kind === 'runner' && runnerOrientations(entry.level).includes(runnerOrientation))
    && (!course || entry.preparation.prerequisites.some(({ unitId, topicId }) => unitId === course.unitId
      && (course.topicId === undefined || topicId === course.topicId))))
}

export function nextChallenge(entries: ChallengeEntry[], currentId: string): ChallengeEntry | undefined {
  const current = entries.find(entry => entry.level.id === currentId)
  if (!current) return
  const tier = challengeDifficulties.indexOf(current.difficulty)
  const candidates = entries.filter(entry => entry.level.id !== currentId && !entry.won)
  const gap = (entry: ChallengeEntry) => entry.preparation.prerequisites.length
    && entry.preparation.prerequisites.every(course => course.lessonId) ? entry.preparation.missingLessons.length : Number.MAX_SAFE_INTEGER
  const distance = (entry: ChallengeEntry) => Math.abs(challengeDifficulties.indexOf(entry.difficulty) - tier)
  return candidates.sort((left, right) => Number(right.ready) - Number(left.ready)
    || gap(left) - gap(right)
    || Number(right.type === current.type) - Number(left.type === current.type)
    || distance(left) - distance(right)
    || Number(challengeDifficulties.indexOf(left.difficulty) < tier) - Number(challengeDifficulties.indexOf(right.difficulty) < tier)
    || compareDifficulty(left, right))[0]
}
