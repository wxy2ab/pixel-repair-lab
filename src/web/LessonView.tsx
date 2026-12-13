import { lazy, Suspense, useCallback, useEffect, useState, type ReactNode } from 'react'
import type { PersonalAlgorithms } from '../shared/advanced'
import type { Level, Locale } from '../shared/types'
import type { RealtimeArenaCheckpoint } from '../engine/realtimeProtocol'
import { resolveCourseHelpers, standaloneAlgorithm } from '../shared/courseHelpers'
import { breadboardProgram, type BreadboardLevel } from '../shared/breadboard'
import { boardForArduino, saveBreadboardDraft } from './breadboardDraft'
import { challengeZoneId } from '../shared/coursePrerequisites'
import { AlgorithmPractice, ArenaPlay } from './AdvancedPlay'
import { ChallengeReviewProvider, type FailurePresentation } from './ChallengeFailureReview'
import type { ChallengeDraft } from './challengeDraft'
import type { ArenaReplayProgress } from './arenaReplayProgress'
import type { ChallengeRunHandlers, ChallengeScore } from './challengeScore'
import { GridLesson } from './GridLesson'
import WarehouseChallenge, { isDirectWarehouse } from './WarehouseChallenge'
import EnhancedWarehouseChallenge from './EnhancedWarehouseChallenge'
import { Classroom } from './Classroom'
import { lessonRoomFor } from './station3d/lessonRoom'
import { isGradedPractice } from './learningRecordModel'
import { playGameSound } from './challengeSound'
import { preloadPixelEffects } from './pixelEffectSprites'
import { useGameFullscreen } from './useGameFullscreen'
import { Icon } from './icons'

import { tr } from './text'

const CircuitLesson = lazy(() => import('./CircuitLesson'))
const ArduinoLesson = lazy(() => import('./ArduinoLesson'))
const EmbeddedLesson = lazy(() => import('./EmbeddedLesson'))
const WorkshopLesson = lazy(() => import('./workshops/WorkshopLesson'))
const ModelLesson = lazy(() => import('./ModelLesson'))
const BreadboardLesson = lazy(() => import('./BreadboardLesson'))
const MachineLesson = lazy(() => import('./MachineLesson'))
const DataLesson = lazy(() => import('./DataLesson'))
const VisionLesson = lazy(() => import('./VisionLesson'))
const LabDemo = lazy(() => import('../labs/LabDemo'))
const AiLesson = lazy(() => import('../ai/AiLesson'))
const RunnerGame = lazy(() => import('./RunnerGame'))
const TowerDefenseGame = lazy(() => import('./TowerDefenseGame'))
const SurvivalGame = lazy(() => import('./SurvivalGame'))
const FerryRace = lazy(() => import('./FerryRace').then(module => ({ default: module.FerryRace })))
const MirrorRace = lazy(() => import('./MirrorRace').then(module => ({ default: module.MirrorRace })))
const ChargingChallengeActivity = lazy(() => import('./ChargingChallengeActivity'))
const FlightGame = lazy(() => import('./FlightGame'))
const PinRescueGame = lazy(() => import('./PinRescueGame'))
const BatteryDispatchActivity = lazy(() => import('./BatteryDispatchActivity'))
const BatteryPipelineActivity = lazy(() => import('./BatteryPipelineActivity'))
const Lecture = lazy(() => import('./TeachingStages').then(module => ({ default: module.Lecture })))
const TeachingReplay = lazy(() => import('./TeachingStages').then(module => ({ default: module.TeachingReplay })))

type LessonProps = {
  level: Level; locale: Locale; onComplete: () => void; onMistake?: () => void; preview?: boolean;
  personal?: PersonalAlgorithms; catalog?: Level[]; onSave?: (name: string, source: string) => void; onOpenLevel?: (id: string) => void;
  completed?: string[]; onReviewLesson?: (challengeId: string, lessonId: string) => void;
  challenge?: ChallengeRunHandlers
  initialArenaMode?: 'relaxed' | 'timed'
  replayAiMode?: Extract<ChallengeScore, { kind: 'ai' }>['mode']
  initialDraft?: ChallengeDraft
  onDraftChange?: (draft: ChallengeDraft) => void
  initialTimedCheckpoint?: RealtimeArenaCheckpoint
  onTimedCheckpointChange?: (checkpoint?: RealtimeArenaCheckpoint) => void
  initialReplayProgress?: ArenaReplayProgress
  onReplayProgressChange?: (progress?: ArenaReplayProgress) => void
}

export function LessonView(props: LessonProps) {
  const { level, locale, preview, completed = [], onReviewLesson } = props
  if (level.unit?.id === challengeZoneId) {
    const content = !preview && onReviewLesson ? <ReviewedChallenge key={level.id} {...props} onReviewLesson={onReviewLesson} /> : <LessonContent {...props} />
    if (preview || !window.pixelRepairFullscreen) return content
    const ownsFullscreen = level.kind === 'grid' ? level.laserTrial?.kind !== 'race' && level.ferry?.kind !== 'race'
      : ['arena', 'runner', 'tower-defense', 'survival', 'flight'].includes(level.kind)
    return ownsFullscreen ? content : <HarmonyChallengeScreen key={level.id} locale={locale}>{content}</HarmonyChallengeScreen>
  }
  return <Classroom family={lessonRoomFor(level)} unitId={level.unit?.id} locale={locale} completed={completed.includes(level.id)}>
    <LessonContent {...props} />
  </Classroom>
}

function HarmonyChallengeScreen({ locale, children }: { locale: Locale; children: ReactNode }) {
  const { hostRef, toggleRef, fullscreen, toggleFullscreen } = useGameFullscreen()
  return <section ref={hostRef} className="harmony-challenge" tabIndex={-1} data-fullscreen={fullscreen || undefined}>
    <div className="harmony-challenge-tools">
      <button type="button" ref={toggleRef} className="subtle-button" aria-pressed={fullscreen} onClick={toggleFullscreen}>
        <Icon name={fullscreen ? 'close' : 'fullscreen'} />
        {fullscreen ? tr(locale, '退出全屏', 'Exit full screen') : tr(locale, '全屏', 'Full screen')}
      </button>
    </div>
    {children}
  </section>
}

function ReviewedChallenge(props: LessonProps & { onReviewLesson: NonNullable<LessonProps['onReviewLesson']> }) {
  const { level, locale, catalog = [], completed = [], onReviewLesson, onMistake } = props
  const [failure, setFailure] = useState<FailurePresentation>()
  const reportFailure = useCallback(() => {
    setFailure(previous => ({ id: (previous?.id ?? 0) + 1 }))
    onMistake?.()
  }, [onMistake])
  return <ChallengeReviewProvider level={level} locale={locale} catalog={catalog} completed={completed} onStudy={onReviewLesson} failure={failure}>
    <LessonContent {...props} onMistake={reportFailure} />
  </ChallengeReviewProvider>
}

function LessonContent({ level, locale, onComplete: recordComplete, onMistake, preview = false, personal = {}, onSave, onOpenLevel, catalog = [], challenge, completed = [],
  initialArenaMode, replayAiMode, initialDraft, onDraftChange,
  initialTimedCheckpoint, onTimedCheckpointChange, initialReplayProgress, onReplayProgressChange }: LessonProps) {
  useEffect(() => {
    if (level.unit?.id !== challengeZoneId) return
    preloadPixelEffects('impact', 'success')
    switch (level.kind) {
      case 'tower-defense': preloadPixelEffects('lock', 'pickup', 'spark', 'frost'); break
      case 'arena': preloadPixelEffects('pickup', 'spark', 'shield'); break
      case 'runner': preloadPixelEffects('pickup'); break
      case 'ai': preloadPixelEffects('lock', 'spark'); break
      case 'grid':
        if (level.warehouse) preloadPixelEffects('lock')
        if (level.warehouse?.enhanced) preloadPixelEffects('spark', 'portal')
        break
    }
  }, [level])
  // Board games time their result sounds to the last visible action.
  const ownsResultAudio = level.kind === 'grid' || level.kind === 'runner' || level.kind === 'arena' || level.kind === 'tower-defense' || level.kind === 'survival' || level.kind === 'flight'
  const onComplete = useCallback(() => {
    if (!ownsResultAudio) playGameSound('win')
    recordComplete()
  }, [ownsResultAudio, recordComplete])
  const onIncorrect = useCallback(() => {
    if (!ownsResultAudio) playGameSound('blocked')
    if (!preview) onMistake?.()
  }, [ownsResultAudio, onMistake, preview])
  const reportMistake = isGradedPractice(level) && (!ownsResultAudio || !preview && onMistake) ? onIncorrect : undefined
  const challengeRun = !preview && level.unit?.id === challengeZoneId ? challenge : undefined
  switch (level.kind) {
    case 'pin-rescue': return <Suspense fallback={<p className="loading" role="status">{tr(locale, '正在打开金库…', 'Opening the vault…')}</p>}>
      <PinRescueGame key={level.id} level={level} locale={locale} challenge={challengeRun} onComplete={onComplete} onMistake={reportMistake} />
    </Suspense>
    case 'flight': return <Suspense fallback={<p className="loading" role="status">{tr(locale, '正在进入空域…', 'Opening the flight sector…')}</p>}>
      <FlightGame key={level.id} level={level} locale={locale} challenge={challengeRun} onComplete={onComplete} onMistake={reportMistake} />
    </Suspense>
    case 'survival': return <Suspense fallback={<p className="loading" role="status">{tr(locale, '正在打开巡防地图…', 'Opening the patrol map…')}</p>}>
      <SurvivalGame key={level.id} level={level} locale={locale} challenge={challengeRun} onComplete={onComplete} onMistake={reportMistake}
        initialMode={initialDraft?.kind === 'survival' ? initialDraft.mode : undefined} onDraftChange={onDraftChange} />
    </Suspense>
    case 'tower-defense': return <Suspense fallback={<p className="loading" role="status">{tr(locale, '正在打开防线…', 'Opening the defense map…')}</p>}>
      <TowerDefenseGame key={level.id} level={level} locale={locale} challenge={challengeRun}
        onComplete={onComplete} onMistake={reportMistake} initialDraft={initialDraft?.kind === 'tower-defense' ? initialDraft : undefined}
        onDraftChange={onDraftChange} />
    </Suspense>
    case 'runner': return <Suspense fallback={<p className="loading" role="status">{tr(locale, '正在打开赛道…', 'Opening the track…')}</p>}>
      <RunnerGame key={level.id} level={level} locale={locale} preview={preview} challenge={challengeRun}
        onComplete={onComplete} onMistake={reportMistake} initialDraft={initialDraft?.kind === 'runner' ? initialDraft : undefined}
        onDraftChange={onDraftChange} />
    </Suspense>
    case 'grid':
      if (level.warehouse?.enhanced) return <EnhancedWarehouseChallenge key={level.id} level={level} locale={locale}
        onWin={onComplete} onMistake={reportMistake} challenge={challengeRun}
        initialDraft={initialDraft?.kind === 'grid' ? initialDraft : undefined} onDraftChange={onDraftChange} />
      if (isDirectWarehouse(level)) return <WarehouseChallenge key={level.id} level={level} locale={locale} onWin={onComplete}
        onMistake={reportMistake} personal={personal} course={resolveCourseHelpers(level, catalog)} challenge={challengeRun}
        initialDraft={initialDraft?.kind === 'grid' ? initialDraft : undefined} onDraftChange={onDraftChange} />
      if (level.laserTrial?.kind === 'race') return <Suspense fallback={<p className="loading" role="status">{tr(locale, '正在打开光廊…', 'Opening the light hall…')}</p>}>
        <MirrorRace key={level.id} level={level} locale={locale} onComplete={onComplete} onMistake={reportMistake} challenge={challengeRun}
          initialDraft={initialDraft?.kind === 'grid' ? initialDraft : undefined} onDraftChange={onDraftChange} />
      </Suspense>
      if (level.ferry?.kind === 'race') return <Suspense fallback={<p className="loading" role="status">{tr(locale, '正在打开渡口…', 'Opening the ferry…')}</p>}>
        <FerryRace key={level.id} level={level} locale={locale} onComplete={onComplete} onMistake={reportMistake} challenge={challengeRun}
          initialDraft={initialDraft?.kind === 'grid' ? initialDraft : undefined} onDraftChange={onDraftChange} />
      </Suspense>
      return <GridLesson level={level} locale={locale} onWin={onComplete} onMistake={reportMistake} personal={personal} course={resolveCourseHelpers(level, catalog)} challenge={challengeRun}
        initialDraft={initialDraft?.kind === 'grid' ? initialDraft : undefined} onDraftChange={onDraftChange} />
    case 'ai': return <Suspense fallback={<p className="loading" role="status">{tr(locale, '正在加载协作练习…', 'Loading the collaboration exercise…')}</p>}>
      <AiLesson level={level} locale={locale} preview={preview} onWin={onComplete} onMistake={reportMistake} challenge={challengeRun}
        replayMode={replayAiMode} />
    </Suspense>
    case 'lecture':
    case 'replay':
      return <Suspense fallback={<p className="loading" role="status">{tr(locale, '正在加载讲解…', 'Loading the lesson…')}</p>}>
        {level.kind === 'lecture' ? <Lecture level={level} locale={locale} onComplete={onComplete} preview={preview} done={completed.includes(level.id)} />
          : <TeachingReplay level={level} locale={locale} onComplete={onComplete} />}
      </Suspense>
    case 'breadboard': {
      const source = catalog.find((item): item is BreadboardLevel => item.kind === 'breadboard' && item.id === level.board.carryFrom)
      const destination = catalog.find((item): item is BreadboardLevel => item.kind === 'breadboard' && item.board.carryFrom === level.id)
      const repair = level.courseFinal && catalog.find(item => item.kind === 'breadboard' && item.board.faults?.length
        && item.unit?.id === level.unit?.id && item.board.programId === level.board.programId)
      return <Suspense fallback={<p className="loading" role="status">{tr(locale, '正在加载面包板…', 'Loading the breadboard…')}</p>}>
        <BreadboardLesson level={level} locale={locale} sketch={breadboardProgram(level, catalog)} sourceLevel={source} preview={preview}
          onOpenRepair={!preview && repair && onOpenLevel ? () => onOpenLevel(repair.id) : undefined}
          onComplete={onComplete} onMistake={reportMistake} onHandoff={!preview && destination && onOpenLevel ? build => {
            saveBreadboardDraft(destination, boardForArduino(build))
            onOpenLevel(destination.id)
          } : undefined} />
      </Suspense>
    }
    case 'model':
      return <Suspense fallback={<p className="loading" role="status">{tr(locale, '正在打开模型实验台…', 'Opening the model workbench…')}</p>}>
        <ModelLesson key={level.id} level={level} locale={locale} onComplete={onComplete} onMistake={reportMistake} challenge={challengeRun} />
      </Suspense>
    case 'workshop':
      return <Suspense fallback={<p className="loading" role="status">{tr(locale, '正在打开实验台…', 'Opening the workbench…')}</p>}>
        <WorkshopLesson key={level.id} level={level} locale={locale} onComplete={onComplete} onMistake={reportMistake} />
      </Suspense>
    case 'embedded':
      return <Suspense fallback={<p className="loading" role="status">{tr(locale, '正在打开 ESP32 实验台…', 'Opening the ESP32 workbench…')}</p>}>
        <EmbeddedLesson key={level.id} level={level} locale={locale} onComplete={onComplete} onMistake={reportMistake} />
      </Suspense>
    case 'arduino':
      return <Suspense fallback={<p className="loading" role="status">{tr(locale, '正在加载 Arduino 实验台…', 'Loading the Arduino workbench…')}</p>}>
        <ArduinoLesson level={level} locale={locale} onComplete={onComplete} onMistake={reportMistake} />
      </Suspense>
    case 'circuit':
    case 'machine':
    case 'data':
      return <Suspense fallback={<p className="loading" role="status">{tr(locale, '正在加载实验台…', 'Loading the workbench…')}</p>}>
        {level.kind === 'circuit'
          ? <CircuitLesson level={level} locale={locale} onComplete={onComplete} onMistake={reportMistake} />
          : level.kind === 'machine' ? <MachineLesson level={level} locale={locale} onComplete={onComplete} onMistake={reportMistake} challenge={challengeRun}
            initialDraft={initialDraft?.kind === 'machine' ? initialDraft : undefined} onDraftChange={onDraftChange} />
            : <DataLesson level={level} locale={locale} onComplete={onComplete} onMistake={reportMistake} challenge={challengeRun} />}
      </Suspense>
    case 'lab':
    case 'vision':
      return <Suspense fallback={<p className="loading" role="status">{tr(locale, '正在加载实验台…', 'Loading the workbench…')}</p>}>
        {level.kind === 'vision' ? <VisionLesson level={level} locale={locale} onComplete={onComplete} onMistake={reportMistake} challenge={challengeRun} />
          : <LabDemo level={level} locale={locale} onComplete={onComplete} onMistake={reportMistake} />}
      </Suspense>
    case 'algorithm': {
      const course = resolveCourseHelpers(level, catalog)
      if (level.batteryPipeline) {
        const exercises = catalog.filter((candidate): candidate is Extract<Level, { kind: 'algorithm' }> =>
          standaloneAlgorithm(candidate)
          && Object.hasOwn(course, candidate.functionName) && typeof course[candidate.functionName] === 'string')
        return <Suspense fallback={<p className="loading" role="status">{tr(locale, '正在加载电池工单…', 'Loading the battery work order…')}</p>}>
          <BatteryPipelineActivity level={level} locale={locale} personal={personal} course={course}
            exercises={exercises} onOpenLevel={onOpenLevel} onComplete={onComplete} onMistake={reportMistake} />
        </Suspense>
      }
      if (level.batteryDispatch) {
        return <Suspense fallback={<p className="loading" role="status">{tr(locale, '正在加载电池交接台…', 'Loading the battery handover…')}</p>}>
          <BatteryDispatchActivity level={level} locale={locale} personal={personal} course={course} onComplete={onComplete} onMistake={reportMistake} />
        </Suspense>
      }
      if (level.chargingChallenge) {
        const name = level.helpers?.[0]
        const helper = name && Object.hasOwn(course, name) ? catalog.find(candidate => standaloneAlgorithm(candidate)
          && candidate.functionName === name) : undefined
        return <Suspense fallback={<p className="loading" role="status">{tr(locale, '正在加载补电挑战…', 'Loading the charging challenge…')}</p>}>
          <ChargingChallengeActivity level={level} locale={locale} personal={personal} course={course}
            onOpenHelper={onOpenLevel && helper ? () => onOpenLevel(helper.id) : undefined} onComplete={onComplete} onMistake={reportMistake} />
        </Suspense>
      }
      return <AlgorithmPractice level={level} locale={locale} onComplete={onComplete} onMistake={reportMistake} personal={personal} challenge={challengeRun}
        initialDraft={initialDraft?.kind === 'algorithm' ? initialDraft : undefined} onDraftChange={onDraftChange}
        course={course} onSave={!preview && standaloneAlgorithm(level) ? onSave : undefined} />
    }
    case 'arena': return <ArenaPlay level={level} locale={locale} onComplete={onComplete} onMistake={reportMistake} personal={personal}
      course={resolveCourseHelpers(level, catalog)} challenge={challengeRun} initialArenaMode={initialArenaMode}
      initialDraft={initialDraft?.kind === 'arena' ? initialDraft : undefined} onDraftChange={onDraftChange}
      initialTimedCheckpoint={initialTimedCheckpoint} onTimedCheckpointChange={onTimedCheckpointChange}
      initialReplayProgress={initialReplayProgress} onReplayProgressChange={onReplayProgressChange} />
  }
}
