import { createPortal } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { ProgressAccount } from './ProgressAccount'
import { writeGameStorage } from './progressStorage'
import { ChallengeSoundControl } from './ChallengeSoundControl'
import { matchWasReplaced, readProgressGeneration } from './useProgressAccount'
import { Fragment, lazy, Suspense, useCallback, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { ArenaLevel } from '../shared/advanced'
import type { Level, Locale, Localized } from '../shared/types'
import type { RealtimeArenaCheckpoint } from '../engine/realtimeProtocol'
import { AlgorithmLibrary, persistAlgorithms, readAlgorithms } from './AlgorithmLibrary'
import { challengeZoneId } from '../shared/coursePrerequisites'
import { useLevelCatalog } from './useLevelCatalog'
import { ChallengeBrief } from './ChallengeBrief'
import { ChallengeLevelRange, usesChallengeRanges } from './ChallengeLevelRange'
import { ChallengeCompletion } from './ChallengeCompletion'
import { MapVictoryContext, type VictoryDestination } from './VictoryAction'
import { ArenaFinishContext } from './useArenaTurnPresentation'
import { CompletionFeedback } from './CompletionFeedback'
import { completionMilestone, type CompletionMilestone } from './completionMilestone'
import { arenaStartMode, readArenaMatch, readArenaReload, saveArenaMatch, saveArenaReload, type ArenaReload } from './arenaMatchProgress'
import type { ArenaReplayProgress } from './arenaReplayProgress'
import { challengeDraftKey, parseChallengeDraft, supportsChallengeDraft, type ChallengeDraft } from './challengeDraft'
import { carriedCrossingProgram } from './shortChallengeProgram'
import { shortCrossing, shortSeries } from '../shared/shortChallenges'
import { ChallengeReplayFocusResult } from './ChallengeReplayFocusResult'
import { ChallengeStudyRoute } from './ChallengeStudyRoute'
import { buildChallengeCatalog, buildChallengePreparation, challengeDifficulties, challengeDifficultyLabels, challengeType, challengeTypeLabels, challengeTypes, nextChallenge, type ChallengeFilters, type ChallengeType } from './challengeModel'
import { buildChallengeRoutes, challengeRouteSkipsKey, lastChallengeKey, loadChallengeRouteSkips, loadLastChallenge } from './challengeRoutes'
import { challengeScoresKey, challengeScoreSignature, readChallengeScores, updateChallengeScores, type ChallengeRunHandlers, type ChallengeScore, type ChallengeScoreComparison, type ChallengeScoreHistory } from './challengeScore'
import { adjustChallengeGoal, archiveChallengeGoal, challengeGoalsKey, completedChallengeGoals, evaluateChallengeGoal, goalForScore, matchesCurrentChallenge, pendingChallengeGoals, readChallengeGoalStore, recordChallengeGoalFailure, removeChallengeGoal, saveChallengeGoal, serializeChallengeGoalStore, type ChallengeGoal, type ChallengeGoalEvaluation, type ChallengeGoalStore, type CompletedChallengeGoal, type PendingChallengeGoal } from './challengeGoals'
import { recommendChallengeGoals, type ChallengeGoalRecommendation } from './challengeGoalRecommendations'
import type { GoalReplayEvidence } from './challengeGoalReview'
import { evaluateReplayFocus, type ReplayFocusEvaluation, type ReplayFocusPlan } from './challengeReplayFocus'
import { readReplayFocusHistory, recordReplayFocus, replayFocusHistoryEntries, replayFocusHistoryKey, retryReplayFocus, type ReplayFocusHistory, type ReplayFocusHistoryEntry, type ReplayFocusReference } from './challengeReplayFocusHistory'
import type { ChallengeGoalTab } from './ChallengeGoalList'
import { ModuleCatalog } from './ModuleCatalog'
import { buildLearningRecord, learningRecordKey, readLearningLog, recordLesson, reviewMaterialsFor, type RecordTab } from './learningRecordModel'
import { groupLevels, isCourseFinal, isCourseOverview, isOptionalChallenge, levelStage, stageLabel } from './lessonTools'
import { LessonNext, TopicSteps } from './LessonGuide'
import { Icon } from './icons'
import { adjacentCoreLessons, courseFor, CourseNavigation, OverviewTopics } from './LearningCourse'
import { ModelCourseContents, ModelSubjectDirectory } from './ModelCourseContents'
import { MissionRail, type MissionRailMode } from './MissionRail'
import { scrollToMissionLanding, type MissionLanding } from './missionLanding'
import { modulesForCourse } from './roadmapModel'
import { Robot } from './Board'
import { WorkshopForLesson } from './station3d/LessonWorkbench'
import { tr } from './text'
import './styles.css'
import './advanced.css'
import './modules.css'
import './python-course.css'
import './mission-rail.css'

const ChallengePrerequisites = lazy(() => import('./ChallengeCatalog').then(module => ({ default: module.ChallengePrerequisites })))
const LessonView = lazy(() => import('./LessonView').then(module => ({ default: module.LessonView })))
const LevelPreview = lazy(() => import('./LevelPreview').then(module => ({ default: module.LevelPreview })))
const IssueList = lazy(() => import('./LevelPreview').then(module => ({ default: module.IssueList })))
const MiniGames = lazy(() => import('./minigames/MiniGames'))
const challengeHashes = ['#challenge-zone', '#challenge-browse', '#challenge-routes']
const emptyLevels: Level[] = []
type HomeVisit = { kind: 'route'; id: string; restart: boolean } | { kind: 'match'; id: string; mode: ArenaMode; restart: boolean }
  | { kind: 'review'; id: string; sourceId: string }

const LearningRecord = lazy(() => import('./LearningRecord').then(module => ({ default: module.LearningRecord })))
const LessonReviewNav = lazy(() => import('./LearningRecord').then(module => ({ default: module.LessonReviewNav })))
const ReviewSuggestions = lazy(() => import('./LearningRecord').then(module => ({ default: module.ReviewSuggestions })))
const ChallengeRecords = lazy(() => import('./ChallengeScoreHistory').then(module => ({ default: module.ChallengeScoreHistory })))
const ChallengeGoalList = lazy(() => import('./ChallengeGoalList').then(module => ({ default: module.ChallengeGoalList })))
const UnfinishedArenaMatches = lazy(() => import('./UnfinishedArenaMatchList').then(module => ({ default: module.UnfinishedArenaMatches })))

const localeKey = 'pixel-repair-lab:locale'
const progressKey = 'pixel-repair-lab:completed'
const lastLessonKey = 'pixel-repair-lab:last-lesson'
const railKey = 'pixel-repair-lab:mission-rail'
const challengeGoalsHash = '#challenge-goals'
const unfinishedMatchesHash = '#unfinished-matches'
type UtilityPage = 'minigames' | 'settings' | 'algorithms'
type Section = 'modules' | 'challenges' | 'campaign' | 'preview' | UtilityPage | 'record' | 'challenge-records' | 'challenge-goals' | 'unfinished-matches'
function utilityPage(hash: string): UtilityPage | undefined {
  if (hash === '#minigames' || hash.startsWith('#minigames/')) return 'minigames'
  if (hash === '#settings/algorithms' || hash === '#algorithms') return 'algorithms'
  if (hash === '#settings') return 'settings'
}
type StudyRoute = { challengeId: string; lessonId: string; mode?: 'review' }
type RecordedChallenge = { levelId: string; comparison: ChallengeScoreComparison; goalResult?: ChallengeGoalEvaluation; outcome?: Localized; replay: () => void }
type ActiveReplayFocus = { levelId: string; plan: ReplayFocusPlan; reference: ReplayFocusReference }
type RecordedReplayFocus = { levelId: string; result: ReplayFocusEvaluation; reference: ReplayFocusReference }
type ArenaMode = 'relaxed' | 'timed'
type ChallengeReplay = { kind: 'arena'; mode: ArenaMode; fresh?: boolean } | { kind: 'ai'; mode: Extract<ChallengeScore, { kind: 'ai' }>['mode'] }
  | Pick<Extract<ChallengeScore, { kind: 'runner' }>, 'kind' | 'mode' | 'trackId'>
  | Pick<Extract<ChallengeScore, { kind: 'tower-defense' }>, 'kind' | 'mode'>
  | Pick<Extract<ChallengeScore, { kind: 'survival' }>, 'kind' | 'mode'>
type ChallengeRecordsRoute = { levelId?: string; arenaMode?: ArenaMode }
type ScoreCache = { stored: string | null; history: ChallengeScoreHistory }
type GoalCache = { stored: string | null; store: ChallengeGoalStore }
type ReplayFocusHistoryCache = { stored: string | null; history: ReplayFocusHistory }

function readChallengeGoalTab(): ChallengeGoalTab | undefined {
  if (window.location.hash === challengeGoalsHash) return 'pending'
  if (window.location.hash === challengeGoalsHash + '/achieved') return 'achieved'
  if (window.location.hash === challengeGoalsHash + '/recommended') return 'recommended'
  if (window.location.hash === challengeGoalsHash + '/focus-history') return 'focus-history'
}

function readChallengeRecordsRoute(): ChallengeRecordsRoute | undefined {
  const match = /^#challenge-records(?:\/([a-zA-Z0-9][a-zA-Z0-9_-]{0,63})(?:\/(relaxed|timed))?)?$/.exec(window.location.hash)
  if (match) return { levelId: match[1], arenaMode: match[2] === 'timed' ? 'timed' : match[2] === 'relaxed' ? 'relaxed' : undefined }
}

function writeChallengeRecordsRoute(route: ChallengeRecordsRoute, replace = false) {
  const selection = route.levelId ? '/' + route.levelId + (route.arenaMode ? '/' + route.arenaMode : '') : ''
  const hash = '#challenge-records' + selection
  if (hash === window.location.hash) return
  if (replace) window.history.replaceState(window.history.state, '', hash)
  else window.history.pushState(window.history.state, '', hash)
}

function leaveChallengePanel() {
  if (readChallengeRecordsRoute() || readChallengeGoalTab() || window.location.hash === unfinishedMatchesHash) {
    window.history.pushState(window.history.state, '', '#' + challengeZoneId)
  }
}

function readStudyRoute(): StudyRoute | undefined {
  const match = /^#(prepare|review-challenge)\/([a-z0-9][a-z0-9_-]{0,63})\/([a-z0-9][a-z0-9_-]{0,63})$/i.exec(window.location.hash)
  if (match) return { challengeId: match[2], lessonId: match[3], mode: match[1].toLowerCase() === 'review-challenge' ? 'review' : undefined }
}

function writeStudyRoute(route?: StudyRoute) {
  const hash = route ? `#${route.mode === 'review' ? 'review-challenge' : 'prepare'}/${route.challengeId}/${route.lessonId}` : '#' + challengeZoneId
  window.history.replaceState(window.history.state, '', hash)
}

function RetainedChallenge({ visible, children }: { visible: boolean; children: ReactNode }) {
  const viewport = useRef<HTMLDivElement>(null)
  const [playArea] = useState(() => document.createElement('div'))

  useLayoutEffect(() => {
    if (visible) viewport.current?.appendChild(playArea)
    return () => playArea.remove()
  }, [visible, playArea])

  return <div ref={viewport} className="challenge-stage" hidden={!visible}>{createPortal(children, playArea)}</div>
}

function readStorage(key: string) {
  try { return localStorage.getItem(key) } catch { return null }
}

function currentChallengeScores(cache: ScoreCache | undefined, stored: string | null) {
  return cache?.stored === stored ? cache.history : readChallengeScores(stored)
}

function currentChallengeGoalStore(cache: GoalCache | undefined, stored: string | null, scores: ChallengeScoreHistory) {
  return cache?.stored === stored ? cache.store : readChallengeGoalStore(stored, scores)
}

function currentReplayFocusHistory(cache: ReplayFocusHistoryCache | undefined, stored: string | null) {
  return cache?.stored === stored ? cache.history : readReplayFocusHistory(stored)
}

function writeStorage(key: string, value: string) {
  try {
    writeGameStorage(key, value)
    return true
  } catch {
    return false
  }
}

function readChallengeDraft(level: Level) {
  return parseChallengeDraft(level, readStorage(challengeDraftKey(level.id)))
}

function writeChallengeDraft(id: string, draft: ChallengeDraft) {
  writeStorage(challengeDraftKey(id), JSON.stringify(draft))
}

function resetChallengeDraft(level: Level, arenaMode?: ArenaMode) {
  const draft = readChallengeDraft(level)
  if (level.kind === 'arena') {
    const stored = draft?.kind === 'arena' ? draft : undefined
    const mode = arenaStartMode(level, stored, arenaMode)
    saveArenaMatch(level, mode)
    writeChallengeDraft(level.id, mode === 'timed'
      ? { kind: 'arena', mode, source: stored?.source }
      : { kind: 'arena', mode, policy: stored?.policy })
  } else if (shortCrossing(level)?.carryFrom) {
    writeChallengeDraft(level.id, { kind: 'grid', mode: 'cards', cards: [] })
  } else {
    try { writeGameStorage(challengeDraftKey(level.id), null) } catch { /* Storage may be unavailable. */ }
  }
}

function readCompleted(): string[] {
  try {
    const values: unknown = JSON.parse(readStorage(progressKey) ?? '[]')
    return Array.isArray(values) ? values.filter((value): value is string => typeof value === 'string') : []
  } catch {
    return []
  }
}

function App() {
  const [progressGeneration] = useState(readProgressGeneration)
  const [locale, setLocale] = useState<Locale>(() => readStorage(localeKey) === 'en' ? 'en' : 'zh')
  const [{ ids: completed, milestone }, setProgress] = useState<{ ids: string[]; milestone?: CompletionMilestone }>(() => ({ ids: readCompleted() }))
  const dismissMilestone = useCallback(() => setProgress(previous => previous.milestone ? { ids: previous.ids } : previous), [])
  const [learningLog, setLearningLog] = useState(() => readLearningLog(readStorage(learningRecordKey)))
  const [lastLesson, setLastLesson] = useState(() => readStorage(lastLessonKey) ?? undefined)
  const [homeVisit, setHomeVisit] = useState<HomeVisit>()
  const [refresh, setRefresh] = useState(0)
  const [studyRoute, setStudyRoute] = useState(readStudyRoute)
  const [utilityHash, setUtilityHash] = useState(window.location.hash)
  const [arenaReload, setArenaReload] = useState(() => utilityPage(window.location.hash) ? undefined : readArenaReload())
  const [challengeRecordsRoute, setChallengeRecordsRoute] = useState(readChallengeRecordsRoute)
  const [challengeGoalTab, setChallengeGoalTab] = useState<ChallengeGoalTab>(() => readChallengeGoalTab() ?? 'pending')
  const [activeId, setActiveId] = useState(studyRoute?.lessonId ?? arenaReload?.levelId)
  const content = useRef<HTMLElement>(null)
  const nextLanding = useRef<{ id: string; location: MissionLanding }>(undefined)
  const [challengeCampaign, setChallengeCampaign] = useState(Boolean(arenaReload))
  const [challengeReplay, setChallengeReplay] = useState<ChallengeReplay | undefined>(() =>
    arenaReload && { kind: 'arena', mode: arenaReload.mode })
  const [challengeRestart, setChallengeRestart] = useState(0)
  const restartGeneration = useRef(0)
  const arenaView = useRef(arenaReload)
  const [challengeFilters, setChallengeFilters] = useState<ChallengeFilters>({})
  const [lastChallenge, setLastChallenge] = useState(() => loadLastChallenge(readStorage(lastChallengeKey)))
  const [selectedChallengeRoute, setSelectedChallengeRoute] = useState<ChallengeType>()
  const [skippedRouteIds, setSkippedRouteIds] = useState(() => loadChallengeRouteSkips(readStorage(challengeRouteSkipsKey)))
  const [routeChallengeId, setRouteChallengeId] = useState(arenaReload?.fromRoute ? arenaReload.levelId : undefined)
  const [challengeSummary, setChallengeSummary] = useState<RecordedChallenge>()
  const [finishingArena, setFinishingArena] = useState<string>()
  const activeReplayFocus = useRef<ActiveReplayFocus | undefined>(undefined)
  const [replayFocusResult, setReplayFocusResult] = useState<RecordedReplayFocus>()
  const replayFocusHistoryCache = useRef<ReplayFocusHistoryCache | undefined>(undefined)
  const [goalCache, setGoalCache] = useState<GoalCache>()
  const scoreCache = useRef<ScoreCache | undefined>(undefined)
  const [section, setSection] = useState<Section>(() => utilityPage(window.location.hash) ?? (studyRoute || arenaReload ? 'campaign'
    : challengeRecordsRoute ? 'challenge-records' : readChallengeGoalTab() ? 'challenge-goals'
      : window.location.hash === unfinishedMatchesHash ? 'unfinished-matches'
      : ['#learning-record', '#mistake-notebook'].includes(window.location.hash) ? 'record'
      : challengeHashes.includes(window.location.hash) ? 'challenges' : 'modules'))
  const [recordTab, setRecordTab] = useState<RecordTab>(() => window.location.hash === '#mistake-notebook' ? 'mistakes' : 'history')
  const [review, setReview] = useState<{ sourceId: string; visit: number }>()
  const [personal, setPersonal] = useState(readAlgorithms)
  const [storageFailed, setStorageFailed] = useState(false)
  const [railMode, setRailMode] = useState<MissionRailMode>(() => {
    const saved = readStorage(railKey)
    return saved === 'hidden' || saved === 'compact' ? saved : 'pinned'
  })
  const t = (zh: string, en: string) => tr(locale, zh, en)

  const [accountDirectory, setAccountDirectory] = useState(false)
  // Only pre-existing progress can refer to challenges the current session has not loaded.
  const [hasSavedActivity] = useState(() => Boolean(lastChallenge || completed.length || Object.keys(learningLog).length))
  const includeIndex = accountDirectory || hasSavedActivity
  const needsFull = section === 'challenges' || section === 'record' || section === 'preview'
    || section === 'challenge-records' || section === 'challenge-goals' || section === 'unfinished-matches'
    || Boolean(studyRoute || arenaReload || homeVisit) || (section === 'campaign' && challengeCampaign)
  const { catalog, catalogFailed, fullCatalog } = useLevelCatalog(needsFull, refresh, includeIndex, lastChallenge?.levelId, learningLog)
  const finishHomeVisit = useEffectEvent((visit: HomeVisit) => {
    if (visit.kind === 'route') openRouteLevel(visit.id, visit.restart)
    else if (visit.kind === 'match') openUnfinishedMatch(visit.id, visit.mode, visit.restart)
    else openReview(visit.id, visit.sourceId)
  })
  useEffect(() => {
    if (fullCatalog && homeVisit) {
      setHomeVisit(undefined)
      finishHomeVisit(homeVisit)
    }
  }, [fullCatalog, homeVisit])

  useEffect(() => {
    document.documentElement.lang = locale === 'zh' ? 'zh-CN' : 'en'
    document.title = locale === 'zh' ? '像素维修站 · Pixel Repair Lab' : 'Pixel Repair Lab'
    writeStorage(localeKey, locale)
  }, [locale])

  useEffect(() => {
    const { hash } = window.location
    if (catalog && (hash.startsWith('#track-') || ['#free-choices', '#learning-roadmap', '#' + challengeZoneId, '#challenge-routes', '#challenge-browse'].includes(hash))) {
      document.getElementById(hash.slice(1))?.scrollIntoView()
    }
  }, [catalog])

  useEffect(() => {
    function followChallengePanelHash() {
      const utility = utilityPage(window.location.hash)
      setUtilityHash(window.location.hash)
      const route = readChallengeRecordsRoute()
      const goalTab = readChallengeGoalTab()
      const unfinished = window.location.hash === unfinishedMatchesHash
      if (route || goalTab || unfinished || utility) {
        if (route) setChallengeRecordsRoute(route)
        if (goalTab) setChallengeGoalTab(goalTab)
        arenaView.current = undefined
        saveArenaReload()
        setStudyRoute(undefined)
        setChallengeSummary(undefined)
        dismissMilestone()
        setRouteChallengeId(undefined)
        activeReplayFocus.current = undefined
        setReplayFocusResult(undefined)
        setReview(undefined)
        setHomeVisit(undefined)
        setSection(utility ?? (unfinished ? 'unfinished-matches' : goalTab ? 'challenge-goals' : 'challenge-records'))
        window.scrollTo({ top: 0, behavior: 'instant' })
      } else {
        const inArena = challengeHashes.includes(window.location.hash)
        if (['#learning-record', '#mistake-notebook'].includes(window.location.hash)) {
          setRecordTab(window.location.hash === '#mistake-notebook' ? 'mistakes' : 'history')
          setSection('record')
        } else setSection(current => inArena ? 'challenges'
          : ['minigames', 'settings', 'algorithms', 'challenges', 'challenge-records', 'challenge-goals', 'unfinished-matches'].includes(current) ? 'modules' : current)
      }
    }
    window.addEventListener('hashchange', followChallengePanelHash)
    return () => window.removeEventListener('hashchange', followChallengePanelHash)
  }, [dismissMilestone])

  useEffect(() => { writeStorage(progressKey, JSON.stringify(completed)) }, [completed])
  useEffect(() => { writeStorage(learningRecordKey, JSON.stringify(learningLog)) }, [learningLog])
  useEffect(() => {
    if (!arenaView.current) saveArenaReload()
  }, [])

  const levels = catalog?.levels ?? emptyLevels
  const level = levels.find(candidate => candidate.id === activeId) ?? levels[0]
  const levelId = level?.id
  useLayoutEffect(() => {
    const landing = nextLanding.current
    if (section !== 'campaign' || !landing || landing.id !== levelId || !content.current) return
    nextLanding.current = undefined
    return scrollToMissionLanding(content.current, landing.location)
  }, [section, levelId])
  const groups = useMemo(() => groupLevels(levels), [levels])
  const challenges = groups.find(group => group.unit.id === challengeZoneId)
  const hasChallenges = Boolean(catalog?.challengeCount)
  const activeGroup = groups.find(group => group.levels.includes(level))
  const isChallenge = section === 'campaign' && activeGroup?.unit.id === challengeZoneId && !review
  const isRouteAttempt = isChallenge && routeChallengeId === level.id
  const canRestartChallenge = isChallenge && supportsChallengeDraft(level)
  const inChallengeZone = activeGroup?.unit.id === challengeZoneId
  // The arena lists its challenges by kind, easiest first, so a long list stays easy to scan.
  const ordered = useMemo(() => {
    const members = activeGroup?.levels ?? []
    if (activeGroup?.unit.id !== challengeZoneId) return members
    const tier = (candidate: Level) => challengeDifficulties.indexOf(candidate.difficulty ?? 'intermediate')
    return [...members].sort((left, right) => challengeTypes.indexOf(challengeType(left)) - challengeTypes.indexOf(challengeType(right))
      || tier(left) - tier(right) || left.order - right.order)
  }, [activeGroup])
  const missionGroups = useMemo(() => {
    const byType = new Map<ChallengeType | undefined, Level[]>()
    if (!inChallengeZone) return byType.set(undefined, ordered)
    for (const member of ordered) {
      const type = challengeType(member)
      const group = byType.get(type)
      if (group) group.push(member)
      else byType.set(type, [member])
    }
    return byType
  }, [inChallengeZone, ordered])
  const course = level && courseFor(level)
  const courseOrder = course ? modulesForCourse(course, groups).flatMap(group => group.levels) : []
  const outline = section === 'campaign' && Boolean(activeGroup)
  const levelIndex = ordered.indexOf(level)
  const algorithmExercise = levels.find(candidate => candidate.id === 'shortest-step') ?? levels.find(candidate => candidate.kind === 'algorithm')
  const isWon = completed.includes(level?.id)
  const listedLevels = useMemo(() => catalog && !fullCatalog
    ? [...levels.filter(level => level.unit?.id !== challengeZoneId), ...catalog.challengeIndex] : levels, [catalog, levels, fullCatalog])
  const levelCount = catalog ? (fullCatalog ? levels.length : levels.filter(level => level.unit?.id !== challengeZoneId).length + catalog.challengeCount) : 0
  const passed = useMemo(() => new Set(completed), [completed])
  const completedCount = useMemo(() => listedLevels.filter(level => passed.has(level.id)).length, [listedLevels, passed])
  const record = useMemo(() => buildLearningRecord(levels, completed, learningLog), [levels, completed, learningLog])
  const challengeToContinue = useMemo(() => {
    if (lastChallenge || !catalog) return lastChallenge
    // Older progress predates the separate last-challenge bookmark.
    const completionOrder = new Map(completed.map((id, index) => [id, index]))
    const played = catalog.challengeIndex.filter(level => learningLog[level.id] || completionOrder.has(level.id))
    const time = (id: string) => {
      const row = learningLog[id]
      return (row?.pending ? row.lastMistakeAt : row?.passedAt) ?? -1
    }
    played.sort((a, b) => time(b.id) - time(a.id) || (completionOrder.get(b.id) ?? -1) - (completionOrder.get(a.id) ?? -1))
    if (played[0]) return { levelId: played[0].id, routeType: played[0].type }
  }, [catalog, completed, lastChallenge, learningLog])
  const reviewSource = review && levels.find(candidate => candidate.id === review.sourceId)
  const studyChallenge = studyRoute && levels.find(candidate => candidate.id === studyRoute.challengeId && candidate.unit?.id === challengeZoneId)
  const studyPlan = studyChallenge && buildChallengePreparation(studyChallenge, groups, new Set(completed))
  const invalidStudyRoute = Boolean(catalog && studyRoute && !studyPlan?.requiredLessons.some(lesson => lesson.id === studyRoute.lessonId))
  const retainedChallenge = studyRoute?.mode === 'review' ? studyChallenge : isChallenge ? level : undefined
  const initialDraft = retainedChallenge && readChallengeDraft(retainedChallenge)
  const arena = retainedChallenge?.kind === 'arena' ? retainedChallenge : undefined
  const freshMode = challengeReplay?.kind === 'arena' && challengeReplay.fresh ? challengeReplay.mode : undefined
  const reloadingArena = arenaReload && levels.find(candidate => candidate.id === arenaReload.levelId
    && candidate.kind === 'arena' && candidate.unit?.id === challengeZoneId)
  const invalidArenaReload = Boolean(catalog && arenaReload && (reloadingArena?.kind !== 'arena'
    || !readArenaMatch(reloadingArena, arenaReload.mode)))
  const showingFinalTurn = !!finishingArena && finishingArena === level?.id
  const currentSummary = !showingFinalTurn && isChallenge && challengeSummary?.levelId === level.id ? challengeSummary : undefined
  const series = shortSeries(level)
  const seriesNextId = shortCrossing(level)?.next
  const warehouseRoute = inChallengeZone && level.kind === 'grid' && level.warehouse ? challengeType(level) : undefined
  function adjacentMission(offset: number) {
    const target = ordered[levelIndex + offset]
    if (target && warehouseRoute && challengeType(target) !== warehouseRoute) return
    return target
  }
  const adjacent = course ? adjacentCoreLessons(courseOrder, level) : { previous: adjacentMission(-1), next: adjacentMission(1) }
  const nextMission = seriesNextId ? levels.find(candidate => candidate.id === seriesNextId) : adjacentMission(1)
  const currentReplayFocus = isChallenge && replayFocusResult?.levelId === level.id ? replayFocusResult : undefined
  const challengeEntries = currentSummary && challenges && buildChallengeCatalog(challenges.levels, groups, completed).entries
  const currentRoute = challengeEntries && buildChallengeRoutes(challengeEntries, skippedRouteIds).find(route => route.type === challengeType(level))
  const linkedChallenge = challengeEntries?.find(entry => entry.level.id === seriesNextId)
  const nextOnMap = linkedChallenge ?? currentRoute?.entries
    .slice(currentRoute.entries.findIndex(entry => entry.level.id === level.id) + 1)
    .find(entry => !entry.won && !skippedRouteIds.includes(entry.level.id))
  let recommended = linkedChallenge
  if (!recommended && currentSummary && challengeEntries) {
    if (isRouteAttempt) recommended = currentRoute?.next
    else if (warehouseRoute) recommended = nextOnMap ?? currentRoute?.next
    else recommended = nextChallenge(challengeEntries, currentSummary.levelId)
  }
  function openNextMission(id: string, location: MissionLanding = 'heading') {
    nextLanding.current = { id, location }
    if (isRouteAttempt) openRouteLevel(id)
    else openLevel(id)
  }
  const scorePanel = section === 'challenge-records' || section === 'challenge-goals'
  const challengePanel = scorePanel || section === 'unfinished-matches'
  const scoreHistory = scorePanel ? currentChallengeScores(scoreCache.current, readStorage(challengeScoresKey)) : undefined
  const challengeGoalStore = scoreHistory ? currentChallengeGoalStore(goalCache, readStorage(challengeGoalsKey), scoreHistory) : undefined
  const challengeGoals = challengeGoalStore?.goals

  useEffect(() => {
    if (!invalidStudyRoute) return
    setStudyRoute(undefined)
    setActiveId(undefined)
    setSection('modules')
    writeStudyRoute()
  }, [invalidStudyRoute])

  useEffect(() => {
    if (!catalog || !arenaReload) return
    setArenaReload(undefined)
    if (invalidArenaReload) {
      arenaView.current = undefined
      saveArenaReload()
      setRouteChallengeId(undefined)
      setChallengeReplay(undefined)
      setSection('modules')
    }
  }, [catalog, arenaReload, invalidArenaReload])

  function trackArenaMatch(match: ArenaLevel, mode: ArenaMode, progress?: RealtimeArenaCheckpoint | ArenaReplayProgress) {
    if (challengeRestart !== restartGeneration.current || matchWasReplaced(progressGeneration, match.id)) return
    const saved = saveArenaMatch(match, mode, progress)
    const view = arenaView.current
    if (view?.levelId === match.id && view.mode === mode) {
      saveArenaReload(saved && progress ? view : undefined)
    }
  }

  function updateChallengeDraft(target: Level, draft: ChallengeDraft) {
    writeChallengeDraft(target.id, draft)
    const view = arenaView.current
    if (target.kind === 'arena' && draft.kind === 'arena' && view?.levelId === target.id && draft.mode !== view.mode) {
      const updated = { ...view, mode: draft.mode }
      arenaView.current = updated
      saveArenaReload(readArenaMatch(target, draft.mode) ? updated : undefined)
    }
  }

  const recordAttempt = useCallback((target: Level, status: 'passed' | 'mistake', visible = true) => {
    const at = Date.now()
    if (status === 'passed') setProgress(previous => {
      if (previous.ids.includes(target.id)) return previous
      return { ids: [...previous.ids, target.id], milestone: visible
        ? completionMilestone(target, catalog?.levels ?? [], previous.ids) : previous.milestone }
    })
    setLearningLog(previous => recordLesson(previous, target.id, status, at))
  }, [catalog])
  const markWin = useCallback(() => { if (level) recordAttempt(level, 'passed') }, [level, recordAttempt])
  const markMistake = useCallback(() => { if (level) recordAttempt(level, 'mistake') }, [level, recordAttempt])
  const markChallengeWin = useCallback(() => {
    if (retainedChallenge) recordAttempt(retainedChallenge, 'passed', retainedChallenge.id === level?.id)
  }, [retainedChallenge, level, recordAttempt])
  const markChallengeMistake = useCallback(() => {
    if (retainedChallenge) recordAttempt(retainedChallenge, 'mistake')
  }, [retainedChallenge, recordAttempt])
  const clearChallengeSummary = useCallback(() => {
    setChallengeSummary(undefined)
    setReplayFocusResult(undefined)
    dismissMilestone()
  }, [dismissMilestone])
  const finishReplayFocus = useCallback((challenge: Level, score: ChallengeScore, evidence: GoalReplayEvidence | undefined, won: boolean) => {
    const focus = activeReplayFocus.current
    if (!focus || focus.levelId !== challenge.id) return
    activeReplayFocus.current = undefined
    if (focus.plan.seriesId !== challengeScoreSignature(score)) return
    const result = evaluateReplayFocus(focus.plan, score, evidence, won)
    const record = { levelId: challenge.id, reference: focus.reference, result }
    const stored = readStorage(replayFocusHistoryKey)
    const history = currentReplayFocusHistory(replayFocusHistoryCache.current, stored)
    const updated = recordReplayFocus(history, { ...record, title: challenge.title, score })
    if (updated !== history) {
      const serialized = JSON.stringify(updated)
      const saved = writeStorage(replayFocusHistoryKey, serialized)
      replayFocusHistoryCache.current = { stored: saved ? serialized : stored, history: updated }
    }
    setReplayFocusResult(record)
  }, [])
  const persistGoalStore = useCallback((stored: string | null, store: ChallengeGoalStore) => {
    writeStorage(challengeGoalsKey, serializeChallengeGoalStore(store))
    setGoalCache({ stored, store })
  }, [])
  const recordChallengeFailure = useCallback<ChallengeRunHandlers['onFailure']>((score, evidence) => {
    if (!retainedChallenge || retainedChallenge.id !== level?.id) return
    finishReplayFocus(retainedChallenge, score, evidence, false)
    const stored = readStorage(challengeGoalsKey)
    const scores = currentChallengeScores(scoreCache.current, readStorage(challengeScoresKey))
    const store = currentChallengeGoalStore(goalCache, stored, scores)
    const goals = recordChallengeGoalFailure(store.goals, retainedChallenge.id, challengeScoreSignature(score), { score, evidence })
    if (goals !== store.goals) persistGoalStore(stored, { ...store, goals })
  }, [finishReplayFocus, goalCache, level, persistGoalStore, retainedChallenge])
  const recordChallengeScore = useCallback<ChallengeRunHandlers['onWin']>((score, replay, evidence, outcome) => {
    if (!retainedChallenge || retainedChallenge.id !== level?.id) return
    finishReplayFocus(retainedChallenge, score, evidence, true)
    const stored = readStorage(challengeScoresKey)
    const scores = currentChallengeScores(scoreCache.current, stored)
    const { history, comparison } = updateChallengeScores(scores, retainedChallenge.id, score)
    writeStorage(challengeScoresKey, JSON.stringify(history))
    scoreCache.current = { stored, history }
    const storedGoals = readStorage(challengeGoalsKey)
    const store = currentChallengeGoalStore(goalCache, storedGoals, scores)
    const evaluation = evaluateChallengeGoal(store.goals, retainedChallenge.id, score, evidence ?? {})
    if (evaluation.goals !== store.goals) {
      const achieved = evaluation.achievement ? archiveChallengeGoal(store.history, evaluation.achievement) : store.history
      persistGoalStore(storedGoals, { goals: evaluation.goals, history: achieved })
    }
    setChallengeSummary({ levelId: retainedChallenge.id, comparison, goalResult: evaluation.result, outcome, replay })
  }, [finishReplayFocus, goalCache, level, persistGoalStore, retainedChallenge])

  function updateGoal(levelId: string, score: ChallengeScore, goal?: ChallengeGoal, source?: 'recommendation') {
    const stored = readStorage(challengeGoalsKey)
    const scores = currentChallengeScores(scoreCache.current, readStorage(challengeScoresKey))
    const store = currentChallengeGoalStore(goalCache, stored, scores)
    const possibleLevels = source === 'recommendation' ? challenges?.levels.filter(level => level.id === levelId) : undefined
    const latest = source === 'recommendation' ? recommendChallengeGoals(possibleLevels ?? [], scores, store.goals)
      .find(entry => entry.seriesId === challengeScoreSignature(score))?.score : score
    if (!latest) {
      setGoalCache({ stored, store })
      return false
    }
    const goals = goal ? saveChallengeGoal(store.goals, levelId, latest, goal) : removeChallengeGoal(store.goals, levelId, score)
    if (goals === store.goals) {
      if (source === 'recommendation') setGoalCache({ stored, store })
      return false
    }
    persistGoalStore(stored, { ...store, goals })
    return true
  }

  function updateAlgorithms(next: typeof personal) {
    setStorageFailed(!persistAlgorithms(next))
    setPersonal(next)
  }

  function saveAlgorithm(name: string, source: string) {
    updateAlgorithms({ ...personal, [name]: source })
  }

  function removeAlgorithm(name: string) {
    const next = { ...personal }
    delete next[name]
    updateAlgorithms(next)
  }

  function showLesson(id: string, replay?: ChallengeReplay, routeId?: string, arenaMode?: ArenaMode) {
    setHomeVisit(undefined)
    if (utilityPage(window.location.hash)) window.history.pushState(window.history.state, '', window.location.pathname + window.location.search)
    setChallengeCampaign(levels.some(candidate => candidate.id === id && candidate.unit?.id === challengeZoneId))
    leaveChallengePanel()
    if (arenaView.current?.levelId !== id || arenaView.current?.mode !== arenaMode) saveArenaReload()
    arenaView.current = arenaMode ? { levelId: id, fromRoute: routeId === id, mode: arenaMode } : undefined
    activeReplayFocus.current = undefined
    clearChallengeSummary()
    setRouteChallengeId(routeId)
    setChallengeReplay(replay)
    setSection('campaign')
    setActiveId(id)
    if (nextLanding.current?.id !== id) window.scrollTo({ top: 0, behavior: 'instant' })
  }

  function rememberChallenge(target: Level) {
    const next = { levelId: target.id, routeType: challengeType(target) }
    if (lastChallenge?.levelId === next.levelId && lastChallenge.routeType === next.routeType) return
    setLastChallenge(next)
    writeStorage(lastChallengeKey, JSON.stringify(next))
  }

  function visitLesson(id: string, replay?: ChallengeReplay, routeId?: string) {
    const target = levels.find(candidate => candidate.id === id)
    let arenaMode: ArenaMode | undefined
    if (target?.unit?.id === challengeZoneId) {
      rememberChallenge(target)
      if (target.kind === 'survival' && replay?.kind === 'survival') writeChallengeDraft(id, replay)
      if (target.kind === 'tower-defense' && replay?.kind === 'tower-defense') {
        const draft = readChallengeDraft(target)
        writeChallengeDraft(id, { ...(draft?.kind === 'tower-defense' && draft), ...replay })
      }
      if (target.kind === 'runner' && replay?.kind === 'runner' && target.tracks.some(track => track.id === replay.trackId)) {
        const draft = readChallengeDraft(target)
        writeChallengeDraft(id, { ...(draft?.kind === 'runner' && draft), ...replay })
      }
      if (target.kind === 'grid' && shortCrossing(target)?.carryFrom && !readChallengeDraft(target)) {
        const inherited = carriedCrossingProgram(target)
        if (inherited) writeChallengeDraft(target.id, inherited)
      }
      if (target.kind === 'arena') {
        const stored = readChallengeDraft(target)
        const draft = stored?.kind === 'arena' ? stored : undefined
        arenaMode = arenaStartMode(target, draft, replay?.kind === 'arena' ? replay.mode : undefined)
        if (draft?.mode !== arenaMode) writeChallengeDraft(id, { ...draft, kind: 'arena', mode: arenaMode })
      }
    } else if (target && courseFor(target) && !isOptionalChallenge(target)) {
      setLastLesson(id)
      writeStorage(lastLessonKey, id)
    }
    setReview(undefined)
    showLesson(id, replay, routeId, arenaMode)
  }

  function updateStudyRoute(route?: StudyRoute) {
    setStudyRoute(route)
    writeStudyRoute(route)
  }

  function openLevel(id: string) {
    const isStudyLesson = studyPlan?.requiredLessons.some(lesson => lesson.id === id)
    const routeId = studyRoute?.challengeId === routeChallengeId && (isStudyLesson || id === routeChallengeId)
      ? routeChallengeId : undefined
    if (studyRoute) {
      updateStudyRoute(isStudyLesson ? { ...studyRoute, lessonId: id } : undefined)
    }
    visitLesson(id, undefined, routeId)
  }

  function openRouteLevel(id: string, restart = false) {
    if (!fullCatalog) { setHomeVisit({ kind: 'route', id, restart }); return }
    const target = challenges?.levels.find(candidate => candidate.id === id)
    if (!target) return
    if (restart) resetChallengeDraft(target)
    setSelectedChallengeRoute(challengeType(target))
    visitLesson(id, undefined, id)
  }

  function restartOpenChallenge() {
    if (!canRestartChallenge) return
    const generation = ++restartGeneration.current
    resetChallengeDraft(level, arenaView.current?.mode)
    saveArenaReload()
    if (level.kind === 'arena' && arenaView.current) setChallengeReplay({ kind: 'arena', mode: arenaView.current.mode })
    clearChallengeSummary()
    setChallengeRestart(generation)
  }

  function setRouteSkipped(id: string, skipped: boolean) {
    const target = challenges?.levels.find(candidate => candidate.id === id)
    if (!target || (skipped && completed.includes(id)) || skipped === skippedRouteIds.includes(id)) return
    const next = skipped ? [...skippedRouteIds, id] : skippedRouteIds.filter(entry => entry !== id)
    setSkippedRouteIds(next)
    writeStorage(challengeRouteSkipsKey, JSON.stringify(next))
    if (skipped) rememberChallenge(target)
  }

  function startPreparation(challengeId: string, lessonId: string, mode?: 'review') {
    const challenge = levels.find(candidate => candidate.id === challengeId && candidate.unit?.id === challengeZoneId)
    if (!challenge) return
    const preparation = buildChallengePreparation(challenge, groups, new Set(completed))
    const lessons = mode === 'review' ? preparation.requiredLessons : preparation.missingLessons
    if (!lessons.some(lesson => lesson.id === lessonId)) return
    updateStudyRoute({ challengeId, lessonId, mode })
    visitLesson(lessonId, undefined, routeChallengeId === challengeId ? routeChallengeId : undefined)
  }

  function openReview(id: string, sourceId: string) {
    if (!fullCatalog && catalog?.challengeIndex.some(level => level.id === id || level.id === sourceId)) {
      setHomeVisit({ kind: 'review', id, sourceId })
      return
    }
    if (studyRoute) updateStudyRoute()
    if (section === 'modules') setRecordTab('mistakes')
    setReview(previous => ({ sourceId, visit: (previous?.visit ?? 0) + 1 }))
    showLesson(id)
  }

  function openModule(id: string) {
    const module = groups.find(group => group.unit.id === id)
    const required = module?.levels.filter(candidate => courseFor(candidate) && !isOptionalChallenge(candidate))
    const first = required?.find(candidate => !completed.includes(candidate.id)) ?? module?.levels[0]
    if (first) openLevel(first.id)
  }

  function goTo(section: Exclude<Section, 'campaign'>) {
    setHomeVisit(undefined)
    const newHash = section === 'minigames' ? '#minigames' : section === 'settings' ? '#settings' : section === 'algorithms' ? '#settings/algorithms' : undefined
    if (!newHash && utilityPage(window.location.hash)) {
      const destination = section === 'challenges' ? '#' + challengeZoneId : section === 'record' ? '#learning-record' : ''
      window.history.pushState(window.history.state, '', window.location.pathname + window.location.search + destination)
    } else if (section === 'modules' && (challengeHashes.includes(window.location.hash) || readChallengeRecordsRoute() || readChallengeGoalTab() || window.location.hash === unfinishedMatchesHash)) {
      window.history.pushState(window.history.state, '', window.location.pathname + window.location.search)
    } else if (!newHash && section !== 'challenge-records' && section !== 'challenge-goals' && section !== 'unfinished-matches') leaveChallengePanel()
    arenaView.current = undefined
    saveArenaReload()
    activeReplayFocus.current = undefined
    clearChallengeSummary()
    if (studyRoute) updateStudyRoute()
    if (newHash && window.location.hash !== newHash) window.history.pushState(window.history.state, '', newHash)
    setUtilityHash(window.location.hash)
    setRouteChallengeId(undefined)
    setReview(undefined)
    setSection(section)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  function openRecord(tab: RecordTab) {
    setRecordTab(tab)
    goTo('record')
  }

  function openCatalogSection(targetId: typeof challengeZoneId | 'challenge-browse' | 'challenge-routes' | 'free-choices' = challengeZoneId) {
    goTo(targetId === 'free-choices' ? 'modules' : 'challenges')
    if (window.location.hash !== '#' + targetId) window.history.pushState(window.history.state, '', '#' + targetId)
    window.requestAnimationFrame(() => {
      const target = document.getElementById(targetId)
      target?.focus({ preventScroll: true })
      target?.scrollIntoView()
    })
  }

  function chooseChallengeRoute(type?: ChallengeType) {
    if (type) setSelectedChallengeRoute(type)
    openCatalogSection('challenge-routes')
  }

  function openChallengeRecords(levelId?: string, arenaMode?: ArenaMode) {
    const route = levelId ? { levelId, arenaMode } : challengeRecordsRoute ?? {}
    goTo('challenge-records')
    setChallengeRecordsRoute(route)
    writeChallengeRecordsRoute(route)
  }

  function openChallengeGoals() {
    goTo('challenge-goals')
    selectChallengeGoalTab('pending')
  }

  function openUnfinishedMatches() {
    goTo('unfinished-matches')
    if (window.location.hash !== unfinishedMatchesHash) window.history.pushState(window.history.state, '', unfinishedMatchesHash)
  }

  function openUnfinishedMatch(id: string, mode: ArenaMode, restart = false) {
    if (!fullCatalog) { setHomeVisit({ kind: 'match', id, mode, restart }); return true }
    const target = challenges?.levels.find(level => level.id === id)
    if (target?.kind !== 'arena' || !readArenaMatch(target, mode)) return false
    if (restart) resetChallengeDraft(target, mode)
    setSelectedChallengeRoute('arena')
    visitLesson(id, { kind: 'arena', mode }, id)
    return true
  }

  function abandonUnfinishedMatch(id: string, mode: ArenaMode) {
    const target = challenges?.levels.find(level => level.id === id)
    return target?.kind === 'arena' && saveArenaMatch(target, mode)
  }

  function selectChallengeGoalTab(tab: ChallengeGoalTab) {
    const hash = tab === 'pending' ? challengeGoalsHash : `${challengeGoalsHash}/${tab}`
    if (window.location.hash !== hash) window.history.pushState(window.history.state, '', hash)
    setChallengeGoalTab(tab)
  }

  function showPendingGoals() {
    selectChallengeGoalTab('pending')
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  function setNextChallengeGoal(entry: CompletedChallengeGoal, goal: ChallengeGoal) {
    if (!entry.canSetNext || (entry.metricOnly && entry.goal.metricId !== goal.metricId)) return
    if (updateGoal(entry.level.id, entry.score, goal)) showPendingGoals()
  }

  function useChallengeGoalRecommendation(entry: ChallengeGoalRecommendation, goal: ChallengeGoal) {
    const saved = updateGoal(entry.level.id, entry.score, goal, 'recommendation')
    if (saved) showPendingGoals()
    return saved
  }

  function adjustPendingChallengeGoal(entry: PendingChallengeGoal, nextGoal: ChallengeGoal) {
    const { level, score, goal } = entry
    const stored = readStorage(challengeGoalsKey)
    const scores = currentChallengeScores(scoreCache.current, readStorage(challengeScoresKey))
    const store = currentChallengeGoalStore(goalCache, stored, scores)
    const current = goalForScore(store.goals, level.id, score)
    if (!current || current.achieved !== undefined || current.metricId !== goal.metricId
      || current.baseline !== goal.baseline || current.target !== goal.target) {
      setGoalCache({ stored, store })
      return false
    }
    const goals = adjustChallengeGoal(store.goals, level.id, score, nextGoal)
    if (goals === store.goals) return nextGoal.target === current.target && nextGoal.metricId === current.metricId
      && nextGoal.baseline === current.baseline && nextGoal.preference === current.preference
    persistGoalStore(stored, { ...store, goals })
    return true
  }

  function selectChallengeRecord(levelId: string, arenaMode?: ArenaMode) {
    const route = { levelId, arenaMode }
    setChallengeRecordsRoute(route)
    writeChallengeRecordsRoute(route, true)
  }

  function replayChallengeRecord(levelId: string, arenaMode?: ArenaMode, score?: ChallengeScore) {
    const target = challenges?.levels.find(candidate => candidate.id === levelId)
    if (!target) return
    if (score?.kind === 'runner') visitLesson(levelId, { kind: 'runner', mode: score.mode, trackId: score.trackId })
    else if (score?.kind === 'survival') visitLesson(levelId, { kind: score.kind, mode: score.mode })
    else if (score?.kind === 'tower-defense') visitLesson(levelId, { kind: score.kind, mode: score.mode })
    else visitLesson(levelId, target.kind === 'arena' && arenaMode ? { kind: 'arena', mode: arenaMode, fresh: true } : undefined)
  }

  function replayChallengeWithFocus(levelId: string, score: ChallengeScore, focus?: { plan: ReplayFocusPlan; reference: ReplayFocusReference }) {
    const replay = score.kind === 'arena' ? { kind: score.kind, mode: score.mode, fresh: true } as const
      : score.kind === 'runner' ? { kind: score.kind, mode: score.mode, trackId: score.trackId } as const
      : score.kind === 'tower-defense' ? { kind: score.kind, mode: score.mode } as const
      : score.kind === 'survival' ? { kind: score.kind, mode: score.mode } as const
      : score.kind === 'ai' ? { kind: score.kind, mode: score.mode } as const : undefined
    visitLesson(levelId, replay)
    if (focus && focus.plan.seriesId === challengeScoreSignature(score)) {
      activeReplayFocus.current = { levelId, ...focus }
    }
  }

  function replayChallengeGoal({ level, score, goal }: PendingChallengeGoal, plan?: ReplayFocusPlan) {
    replayChallengeWithFocus(level.id, score, plan && { plan, reference: goal.attempts === undefined ? 'entry' : 'replay' })
  }

  function retryFocusHistory(entry: ReplayFocusHistoryEntry) {
    const level = challenges?.levels.find(level => level.id === entry.levelId)
    if (!level || !entry.canReplay || !matchesCurrentChallenge(level, entry.score)) return
    replayChallengeWithFocus(level.id, entry.score, retryReplayFocus(entry))
  }

  function changeRailMode(mode: MissionRailMode) {
    setRailMode(mode)
    writeStorage(railKey, mode)
  }

  const progress = <div className="overview-progress">
    <div className="section-label"><h2>{t('总进度', 'Overall progress')}</h2><strong>{completedCount}<span> / {levelCount}</span></strong></div>
    <div className="progress-track" role="progressbar" aria-label={t('已完成任务', 'Completed missions')}
      aria-valuemin={0} aria-valuemax={levelCount || 1} aria-valuenow={completedCount}>
      <span style={{ width: (levelCount ? completedCount / levelCount * 100 : 0) + '%' }} />
    </div>
  </div>

  const guidedLesson = outline && level && course && !invalidStudyRoute && !invalidArenaReload
    && !reviewSource && !(studyChallenge && studyPlan)
  const showCompletionTag = isWon && (!guidedLesson || railMode !== 'pinned')
  const courseMap = section === 'campaign' && !inChallengeZone && !review && !studyPlan
  const nextLabel = t('下一关', 'Next level')
  const nextLesson = adjacent.next
  const courseVictory: VictoryDestination | undefined = !courseMap ? undefined : nextLesson
    ? { label: nextLabel, nextTitle: nextLesson.title[locale], open: () => openNextMission(nextLesson.id, 'map') }
    : { label: t('返回选课', 'Browse lessons'), open: () => openCatalogSection('free-choices') }
  function challengeVictory(target?: Level): VictoryDestination {
    return target ? { label: nextLabel, nextTitle: target.title[locale], open: () => openNextMission(target.id, 'map') }
      : { label: t('返回选关', 'Back to challenges'), open: () => openCatalogSection('challenge-browse') }
  }
  const victoryNavigation = currentSummary
    ? { inline: challengeVictory(recommended?.level), fullscreen: challengeVictory(nextOnMap?.level) }
    : { inline: courseVictory, fullscreen: courseVictory }
  function railLink(target: Level | undefined) {
    if (!target) return
    if (!isRouteAttempt) return () => openLevel(target.id)
    if (challengeType(target) === challengeType(level)) return () => openRouteLevel(target.id)
  }

  const warehouseBoard = level?.kind === 'grid' && !!level.warehouse && !level.variants?.length
    && level.objectives.some(goal => goal.type === 'parkBoxes')
  const summaryPanel = currentSummary && level && <ChallengeCompletion missionTitle={level.title[locale]}
    comparison={currentSummary.comparison} goalResult={currentSummary.goalResult} locale={locale} next={recommended}
    keepBoardInView={warehouseBoard || level.kind === 'runner' || level.kind === 'tower-defense' || level.kind === 'survival' || level.kind === 'flight' || level.kind === 'pin-rescue'}
    outcome={currentSummary.outcome?.[locale]} seriesNext={seriesNextId && recommended?.level.id === seriesNextId ? series : undefined}
    replayFocusResult={currentReplayFocus && <ChallengeReplayFocusResult result={currentReplayFocus.result}
      reference={currentReplayFocus.reference} locale={locale} inSummary />}
    onReplay={() => { clearChallengeSummary(); currentSummary.replay() }}
    onBrowse={() => openCatalogSection('challenge-browse')} onNext={openNextMission}
    onRoutes={isRouteAttempt ? () => openCatalogSection('challenge-routes') : undefined}
    onRecords={() => openChallengeRecords(currentSummary.levelId,
      currentSummary.comparison.current.kind === 'arena' ? currentSummary.comparison.current.mode : undefined)} />

  return <div className="app-shell">
    <CompletionFeedback event={!showingFinalTurn && section === 'campaign' && milestone?.levelId === level?.id ? milestone : undefined}
      locale={locale} destination={victoryNavigation.inline} onDismiss={dismissMilestone} />
    <header className="topbar">
      <button type="button" className="brand" aria-label={t('像素维修站', 'Pixel Repair Lab')} onClick={() => goTo('modules')}>
        <span className="brand-mark"><Robot /></span>
        <span>{t('像素维修站', 'Pixel Repair Lab')}<small>{t('PIXEL REPAIR LAB', 'CODE & COMPUTER SCIENCE')}</small></span>
      </button>
      <nav className="top-nav" aria-label={t('主导航', 'Main navigation')}>
        <button type="button" className={(section === 'campaign' && !review && !isChallenge || section === 'modules') ? 'active' : ''} aria-current={section === 'modules' ? 'page' : undefined} onClick={() => goTo('modules')}>
          <span aria-hidden="true"><Icon name="modules" /></span>{t('学习模块', 'Learning modules')}
        </button>
        {(!catalog || hasChallenges) && <button type="button" className={'challenge-jump' + (isChallenge || challengePanel || section === 'challenges' ? ' active' : '')}
          aria-current={isChallenge || challengePanel || section === 'challenges' ? 'page' : undefined} onClick={() => openCatalogSection()}>
          <span aria-hidden="true"><Icon name="challenge" /></span>{t('挑战场', 'Challenge Arena')}
        </button>}
        <button type="button" className={section === 'record' || review ? 'active' : ''} aria-current={section === 'record' ? 'page' : undefined} onClick={() => openRecord('history')}>
          <span aria-hidden="true"><Icon name="record" /></span>{t('学习记录', 'Study history')}
        </button>
        <button type="button" className={section === 'minigames' ? 'active' : ''} aria-current={section === 'minigames' ? 'page' : undefined} onClick={() => goTo('minigames')}>
          <span aria-hidden="true"><Icon name="gamepad" /></span>{t('小游戏', 'Mini games')}
        </button>
        <button type="button" className={section === 'preview' ? 'active' : ''} aria-current={section === 'preview' ? 'page' : undefined} onClick={() => goTo('preview')}>
          <span aria-hidden="true"><Icon name="preview" /></span>{t('关卡预览', 'Level preview')}
        </button>
      </nav>
      <div className="topbar-progress-actions">
        <button type="button" className="icon-button app-settings-trigger" aria-label={t('设置', 'Settings')} title={t('设置', 'Settings')}
          aria-current={section === 'settings' || section === 'algorithms' ? 'page' : undefined} onClick={() => goTo('settings')}><Icon name="settings" />
          <span>{t('设置', 'Settings')}</span></button>
        <ChallengeSoundControl locale={locale} label={t('游戏音效', 'Game sound')} />
        <ProgressAccount onOpen={() => setAccountDirectory(true)} locale={locale} levels={listedLevels} />
        <div className="language-switch segmented" role="group" aria-label={t('语言', 'Language')}>
          <button type="button" aria-pressed={locale === 'zh'} onClick={() => setLocale('zh')}>中文</button>
          <button type="button" aria-pressed={locale === 'en'} onClick={() => setLocale('en')}>EN</button>
        </div>
      </div>
    </header>

    <div className={outline ? 'app-main app-main--missions' : 'app-main app-main--solo'} data-rail-mode={outline ? railMode : undefined}>
      {outline && activeGroup && <MissionRail locale={locale} mode={railMode} onModeChange={changeRailMode} levelId={level.id}
        classroom={Boolean(guidedLesson)} isChallenge={inChallengeZone} onHome={() => inChallengeZone ? openCatalogSection() : goTo('modules')}
        onPrevious={railLink(adjacent.previous)} onNext={railLink(adjacent.next)}>
        {guidedLesson && <CourseNavigation course={course} level={level} ordered={courseOrder} locale={locale} completed={completed}
          onOpen={openLevel} onHome={() => goTo('modules')} />}
        <div className="sidebar-heading">
          {progress}
          <div className="route-title">
            <h3>{t('任务列表', 'Mission list')}</h3>
            <span className="route-tools">
              <button type="button" className="icon-button" aria-label={t('刷新关卡列表', 'Refresh mission list')} title={t('刷新关卡列表', 'Refresh mission list')}
                onClick={() => setRefresh(value => value + 1)}><Icon name="refresh" /></button>
            </span>
          </div>
        </div>
        <div className="mission-groups">
          <section className="mission-group" aria-label={activeGroup.unit.title[locale]}>
            <h3>{activeGroup.unit.title[locale]}</h3>
            <ol className="mission-list">
              {Array.from(missionGroups, ([type, members]) => <Fragment key={type ?? 'lessons'}>
                {type &&
                  <li className="course-topic-heading course-topic-heading--count">{challengeTypeLabels[type][locale]}
                    <span>{members.filter(entry => passed.has(entry.id)).length}/{members.length}</span></li>}
                <ChallengeLevelRange entries={members} locale={locale} type={type} inList
                  key={usesChallengeRanges(type) && warehouseRoute === type ? level.id : type}
                  initialLevelId={warehouseRoute && warehouseRoute === type ? level.id : undefined}>
                  {(visible, offset) => visible.map((candidate, index) => {
                    const previous = members[offset + index - 1]
                    const done = passed.has(candidate.id)
                    const difficulty = candidate.difficulty ?? 'intermediate'
                    return <Fragment key={candidate.id}>
                      {isCourseOverview(candidate) && (!previous || !isCourseOverview(previous)) &&
                        <li className="course-topic-heading">{t('课程全貌', 'Course overview')}</li>}
                      {candidate.topic && previous?.topic?.id !== candidate.topic.id &&
                        <li className="course-topic-heading">{candidate.topic.title[locale]}</li>}
                      {course && isOptionalChallenge(candidate) &&
                        <li className="course-topic-heading">{t('阶段综合挑战 · 选做', 'Optional stage challenge')}</li>}
                      {isCourseFinal(candidate) && <li className="course-topic-heading">{t('结课项目', 'Final project')}</li>}
                      <li>
                        <button type="button" className={candidate.id === level.id ? 'active' : ''}
                          aria-current={candidate.id === level.id ? 'step' : undefined}
                          data-done={done || undefined} onClick={() => openLevel(candidate.id)}>
                          {type
                            ? <span className="mission-stage" data-difficulty={difficulty}>{challengeDifficultyLabels[difficulty][locale]}</span>
                            : <span className="mission-stage" data-stage={isCourseFinal(candidate) ? 'final' : levelStage(candidate)}>{course && isOptionalChallenge(candidate) ? t('选做', 'Optional') : stageLabel(candidate, locale)}</span>}
                          <span className="mission-name">{candidate.title[locale]}</span>
                          {done && <span className="mission-check" aria-label={t('已完成', 'Complete')}>✓</span>}
                        </button>
                      </li>
                    </Fragment>
                  })}
                </ChallengeLevelRange>
              </Fragment>)}
            </ol>
          </section>
        </div>
      </MissionRail>}

      <main ref={content} className="content" data-map-stage={courseMap || undefined}>
        <Suspense fallback={<p className="loading" role="status">{t('正在加载…', 'Loading…')}</p>}>
        {!outline && !['settings', 'algorithms', 'minigames'].includes(section) && <div className="content-progress">{progress}</div>}
        {section === 'minigames' ? <MiniGames hash={utilityHash} locale={locale} /> : section === 'settings' ?
          <div className="app-settings">
            <div className="mission-heading"><h1>{t('设置', 'Settings')}</h1></div>
            <section className="panel app-setting-row"><h2>{t('语言', 'Language')}</h2>
              <div className="segmented" role="group" aria-label={t('界面语言', 'Interface language')}>
                <button type="button" aria-pressed={locale === 'zh'} onClick={() => setLocale('zh')}>中文</button>
                <button type="button" aria-pressed={locale === 'en'} onClick={() => setLocale('en')}>English</button>
              </div></section>
            <section className="panel app-setting-row"><h2>{t('游戏音效', 'Game sound')}</h2><ChallengeSoundControl locale={locale} /></section>
            <button type="button" className="panel app-setting-library" onClick={() => goTo('algorithms')}><Icon name="algorithms" />
              <strong>{t('我的算法', 'My algorithms')}</strong><Icon name="next" /></button>
          </div> : section === 'preview' && catalog ? <LevelPreview locale={locale} catalog={levels} /> : section === 'algorithms' ?
          <><button type="button" className="subtle-button app-back-settings" onClick={() => goTo('settings')}><Icon name="previous" />{t('返回设置', 'Back to settings')}</button>
            <AlgorithmLibrary locale={locale} algorithms={personal} remove={removeAlgorithm} storageFailed={storageFailed}
              goToPractice={algorithmExercise ? () => openLevel(algorithmExercise.id) : undefined} /></> : <>
          {catalogFailed && <div className="panel catalog-notice" role="alert"><p>{t('关卡列表暂时无法加载。', 'Could not load the mission list.')}</p><button type="button" className="subtle-button" onClick={() => setRefresh(value => value + 1)}>{t('重试', 'Retry')}</button></div>}
          {!catalog && !catalogFailed && <p className="loading" role="status">{t('正在加载关卡…', 'Loading missions…')}</p>}
          {Boolean(catalog?.issues.length) && <details className="panel catalog-notice"><summary>{t('有配置需要修改', 'Some configurations need changes')}</summary><IssueList issues={catalog?.issues ?? []} locale={locale} /></details>}
          {catalog && !level && <p className="loading">{t('暂无可用关卡。', 'No missions are available.')}</p>}
          {(section === 'modules' || section === 'challenges') && catalog && <ModuleCatalog showChallenges={section === 'challenges'} hasChallenges={hasChallenges} challengeIndex={catalog.challengeIndex} groups={groups} levels={levels} completed={completed} lastLesson={lastLesson} locale={locale}
            challengeFilters={challengeFilters} onChallengeFiltersChange={setChallengeFilters} onStartPreparation={startPreparation}
            lastChallenge={challengeToContinue} selectedRoute={selectedChallengeRoute} skippedRouteIds={skippedRouteIds} onSelectRoute={setSelectedChallengeRoute}
            onSetRouteSkipped={setRouteSkipped} onOpenRouteLevel={openRouteLevel}
            readDraft={readChallengeDraft} onRestartChallenge={id => openRouteLevel(id, true)}
            onChooseChallengeRoute={chooseChallengeRoute} onBrowseChallenges={() => openCatalogSection('challenge-browse')}
            onEnterArena={() => openCatalogSection()}
            onOpen={openModule} onOpenLevel={openLevel} onChallengeRecords={() => openChallengeRecords()} onChallengeGoals={openChallengeGoals}
            onUnfinishedMatches={openUnfinishedMatches} onOpenUnfinishedMatch={openUnfinishedMatch} review={<Suspense fallback={null}>
              <ReviewSuggestions record={record} locale={locale} onNotebook={() => openRecord('mistakes')} onReview={openReview} />
            </Suspense>} />}
          {section === 'challenge-records' && catalog && scoreHistory && challengeGoals && <Suspense fallback={
            <p className="loading" role="status">{t('正在加载成绩记录…', 'Loading challenge records…')}</p>
          }>
            <ChallengeRecords levels={challenges?.levels ?? []} history={scoreHistory} goals={challengeGoals} locale={locale}
              levelId={challengeRecordsRoute?.levelId} arenaMode={challengeRecordsRoute?.arenaMode}
              onSelection={selectChallengeRecord} onReplay={replayChallengeRecord} onBack={() => openCatalogSection()}
              onSaveGoal={updateGoal} onRemoveGoal={updateGoal} />
          </Suspense>}
          {section === 'unfinished-matches' && catalog && <Suspense fallback={
            <p className="loading" role="status">{t('正在读取对局存档…', 'Loading saved matches…')}</p>
          }>
            <UnfinishedArenaMatches levels={catalog.levels} locale={locale} onContinue={openUnfinishedMatch}
              onRestart={(id, mode) => openUnfinishedMatch(id, mode, true)}
              onAbandon={abandonUnfinishedMatch}
              onBack={() => openCatalogSection()} onBrowse={() => openCatalogSection('challenge-browse')} />
          </Suspense>}
          {section === 'challenge-goals' && catalog && scoreHistory && challengeGoalStore && <Suspense fallback={
            <p className="loading" role="status">{t('正在加载小目标…', 'Loading challenge goals…')}</p>
          }>
            <ChallengeGoalList entries={pendingChallengeGoals(challenges?.levels ?? [], scoreHistory, challengeGoalStore.goals)}
              completed={completedChallengeGoals(challenges?.levels ?? [], challengeGoalStore.history)} locale={locale}
              recommendations={recommendChallengeGoals(challenges?.levels ?? [], scoreHistory, challengeGoalStore.goals)}
              tab={challengeGoalTab} onTab={selectChallengeGoalTab} onSaveGoal={setNextChallengeGoal}
              onUseRecommendation={useChallengeGoalRecommendation}
              onAdjustGoal={adjustPendingChallengeGoal}
              focusHistory={challengeGoalTab === 'focus-history' ? replayFocusHistoryEntries(
                currentReplayFocusHistory(replayFocusHistoryCache.current, readStorage(replayFocusHistoryKey)), challenges?.levels ?? [],
              ) : []} onRetryFocus={retryFocusHistory}
              onReplay={replayChallengeGoal} onBrowse={() => openCatalogSection('challenge-browse')} onRecords={() => openChallengeRecords()} />
          </Suspense>}
          {section === 'record' && catalog && <Suspense fallback={<p className="loading" role="status">{t('正在加载学习记录…', 'Loading study history…')}</p>}>
            <LearningRecord record={record} locale={locale} tab={recordTab} onTab={setRecordTab} onReview={openReview} />
          </Suspense>}
          {section === 'campaign' && level && !invalidStudyRoute && !invalidArenaReload && <>
            <div className="mission-heading">
              <div>
                <div className="mission-meta">{activeGroup && <span>{activeGroup.unit.title[locale]} · {stageLabel(level, locale)}</span>}<span className="concept-tag">{level.topic?.title[locale] ?? level.concept[locale]}</span></div>
                <h1 tabIndex={-1}>{level.title[locale]}</h1>
                {level.kind !== 'ai' && level.kind !== 'lecture' && !inChallengeZone && <p>{level.brief[locale]}</p>}
              </div>
              {(showCompletionTag || isRouteAttempt || canRestartChallenge) && <div className="mission-finish">
                {showCompletionTag && <span className="complete-tag">{t('已完成', 'Complete')}</span>}
                {isWon && (!isRouteAttempt || seriesNextId) && !course && !reviewSource && !currentSummary && nextMission && <button type="button" className="subtle-button"
                  onClick={() => openNextMission(nextMission.id)}>{t('下一关', 'Next mission')}</button>}
                {isRouteAttempt && !currentSummary && <>
                  <button type="button" className="subtle-button" onClick={() => openCatalogSection('challenge-routes')}>{t('返回闯关路线', 'Back to challenge routes')}</button>
                  {!isWon && !skippedRouteIds.includes(level.id) && <button type="button" className="subtle-button"
                    onClick={() => { setRouteSkipped(level.id, true); openCatalogSection('challenge-routes') }}>{t('跳过这关', 'Skip this challenge')}</button>}
                </>}
                {canRestartChallenge && <button type="button" className="subtle-button" onClick={restartOpenChallenge}>
                  {t('重新开始', 'Start over')}
                </button>}
              </div>}
              {level.unit?.id === challengeZoneId && !series && level.kind !== 'runner' && level.kind !== 'tower-defense' && level.kind !== 'survival' && level.kind !== 'flight' && level.kind !== 'pin-rescue' && <WorkshopForLesson level={level} locale={locale} completed={isWon} />}
            </div>
            {inChallengeZone && <ChallengeBrief key={level.id} level={level} locale={locale} />}
            {guidedLesson && <TopicSteps level={level} ordered={ordered} completed={completed} locale={locale} onOpen={openLevel} />}
            {!warehouseBoard && summaryPanel}
            {!currentSummary && currentReplayFocus && <ChallengeReplayFocusResult result={currentReplayFocus.result}
              reference={currentReplayFocus.reference} locale={locale} />}
            {level.prerequisites && !series && <ChallengePrerequisites level={level} groups={groups} locale={locale}
              completed={completed} onOpenLevel={openLevel} onStartPreparation={startPreparation} />}
            {reviewSource ? <Suspense fallback={null}>
              <LessonReviewNav source={reviewSource} current={level} materials={reviewMaterialsFor(reviewSource, levels)} locale={locale}
                onBack={() => goTo('record')} onReview={openReview} />
            </Suspense>
              : studyChallenge && studyPlan
                ? <ChallengeStudyRoute challenge={studyChallenge} preparation={studyPlan} locale={locale} lessonComplete={isWon}
                  review={studyRoute?.mode === 'review'} onNext={openLevel} onReturn={() => openLevel(studyChallenge.id)} />
                : null}
            <ArenaFinishContext.Provider value={setFinishingArena}><MapVictoryContext.Provider value={victoryNavigation}>
              {retainedChallenge && <RetainedChallenge visible={retainedChallenge.id === level.id}>
                <LessonView catalog={levels} key={JSON.stringify(retainedChallenge) + ':' + challengeRestart} level={retainedChallenge} locale={locale} completed={completed}
                  onComplete={markChallengeWin} onMistake={markChallengeMistake} personal={personal} onOpenLevel={openLevel}
                  challenge={{ onWin: recordChallengeScore, onFailure: recordChallengeFailure, onStart: clearChallengeSummary }}
                  initialArenaMode={challengeReplay?.kind === 'arena' ? challengeReplay.mode : undefined}
                  replayAiMode={challengeReplay?.kind === 'ai' ? challengeReplay.mode : undefined}
                  initialDraft={initialDraft} onDraftChange={draft => updateChallengeDraft(retainedChallenge, draft)}
                  initialTimedCheckpoint={arena && freshMode !== 'timed' ? readArenaMatch(arena, 'timed') : undefined}
                  onTimedCheckpointChange={arena && (checkpoint => trackArenaMatch(arena, 'timed', checkpoint))}
                  initialReplayProgress={arena && freshMode !== 'relaxed' ? readArenaMatch(arena, 'relaxed') : undefined}
                  onReplayProgressChange={arena && (progress => trackArenaMatch(arena, 'relaxed', progress))}
                  onReviewLesson={(challengeId, lessonId) => startPreparation(challengeId, lessonId, 'review')} />
              </RetainedChallenge>}
              {retainedChallenge?.id !== level.id &&
                <LessonView catalog={levels} key={`${review?.visit ?? 0}:${JSON.stringify(level)}`} level={level} locale={locale} completed={completed}
                  onComplete={markWin} onMistake={markMistake} personal={personal} onSave={saveAlgorithm} onOpenLevel={openLevel} />}
            </MapVictoryContext.Provider></ArenaFinishContext.Provider>
            {warehouseBoard && summaryPanel}
            {guidedLesson && isWon && <LessonNext level={level} ordered={courseOrder} completed={completed} locale={locale} onOpen={openLevel} onHome={() => goTo('modules')} />}
            {!reviewSource && level.kind === 'lecture' && level.overview && !level.execution?.intro &&
              (course?.id === 'ai-models' ? <ModelSubjectDirectory levels={levels} locale={locale} onOpen={openLevel} />
                : course?.syllabus ? <ModelCourseContents ordered={courseOrder} completed={completed} locale={locale} onOpen={openLevel} />
                : <OverviewTopics ordered={ordered} completed={completed} locale={locale} onOpen={openLevel} />)}
          </>}
        </>}
        </Suspense>
      </main>
    </div>
  </div>
}

createRoot(document.getElementById('root')!).render(<App />)
