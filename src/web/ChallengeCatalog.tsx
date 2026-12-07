import { memo, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import type { Level, Locale, Localized, WarehouseColor } from '../shared/types'
import { shortSeries } from '../shared/shortChallenges'
import { challengeZoneId } from '../shared/coursePrerequisites'
import { warehouseMatches } from '../shared/warehouse'
import {
  arenaObjectiveLabels, buildChallengePreparation, challengeDifficulties, challengeDifficultyLabels, challengeTypeLabels, type buildChallengeCatalog,
  challengeTypes, filterChallenges, warehouseStyles, warehouseStyleLabels, runnerOrientationLabels, runnerOrientations, flightRouteSummary, survivalRequirements, type ChallengeEntry, type ChallengeFilters, type ChallengePreparation,
  type ChallengePrerequisite, type ChallengeType,
} from './challengeModel'
import type { ChallengeRoute } from './challengeRoutes'
import { isArenaGoalKind } from './challengeScore'
import { ChallengeRouteList } from './ChallengeRouteList'
import { ChallengeLevelRange } from './ChallengeLevelRange'
import { CargoGlyph, LoadingPadGlyph } from './WarehouseTiles'
import { EnhancedWarehouseImport } from './EnhancedWarehouseImport'
import { saveEnhancedImports } from './enhancedImportStore'
import { EnhancedWarehousePreview } from './EnhancedWarehouseTile'
import type { LearningGroup } from './roadmapModel'
import { tr } from './text'
import './challenge-catalog.css'
import { WorkshopHub } from './station3d/WorkshopHub'

type OpenPreparation = (challengeId: string, lessonId: string) => void

function PreparationProgress({ preparation, locale }: { preparation: ChallengePreparation; locale: Locale }) {
  const { completedLessons, totalLessons } = preparation
  if (!totalLessons) return null
  const label = tr(locale, '准备进度', 'Preparation progress')
  const lessons = tr(locale, '节', totalLessons === 1 ? 'lesson' : 'lessons')
  return <span className="challenge-prep-meter">
    <span className="challenge-prep-meter-text">
      <span>{label}</span>
      <strong>{completedLessons} / {totalLessons} {lessons}</strong>
    </span>
    <progress aria-label={label} value={completedLessons} max={totalLessons} />
  </span>
}

function courseKey({ unitId, topicId }: ChallengePrerequisite) {
  return unitId + '/' + (topicId ?? '')
}

function courseName(course: ChallengePrerequisite, locale: Locale) {
  return course.label?.[locale] ?? [course.unitId, course.topicId].filter(Boolean).join(' · ')
}

function courseStatus(course: ChallengePrerequisite) {
  return course.complete ? 'complete' : 'pending'
}

function PrerequisiteStatus({ course, locale }: { course: ChallengePrerequisite; locale: Locale }) {
  const t = (zh: string, en: string) => tr(locale, zh, en)
  const remaining = course.missingLessons.length
  return <span className="challenge-prep-status">
    {course.complete ? t('已学完', 'Finished') : course.totalLessons ? t('待补', 'To study') : t('课程暂不可用', 'Lesson unavailable')}
    {remaining > 0 && <small>{remaining} {t('节', remaining === 1 ? 'lesson' : 'lessons')}</small>}
  </span>
}

export function ChallengePrerequisites({ level, groups, locale, completed, onOpenLevel, onStartPreparation }: {
  level: Level; groups: LearningGroup[]; locale: Locale; onOpenLevel?: (id: string) => void
  completed?: string[]; onStartPreparation?: OpenPreparation
}) {
  const preparation = buildChallengePreparation(level, groups, new Set(completed))
  if (!preparation.prerequisites.length) return null
  return <section className="panel challenge-prerequisites" aria-labelledby="challenge-prerequisites-title">
    <details key={level.id} className="challenge-prep-disclosure">
      <summary id="challenge-prerequisites-title">{tr(locale, '建议先学', 'Recommended before playing')}</summary>
      <div className="challenge-prep-body">
        {completed && <PreparationProgress preparation={preparation} locale={locale} />}
        <ul className="challenge-prep-courses">
          {preparation.prerequisites.map(course => {
            const next = course.missingLessons[0]
            const review = course.lessonId
            const name = courseName(course, locale)
            const status = 'challenge-course-status-' + level.id + '-' + courseKey(course)
            const open = next && onStartPreparation ? () => onStartPreparation(level.id, next.id)
              : review && onOpenLevel ? () => onOpenLevel(review) : undefined
            return <li className="challenge-prep-course" key={courseKey(course)} data-prep-status={courseStatus(course)}
              data-prep-unit={course.unitId} data-prep-topic={course.topicId}>
              {open
                ? <button className="subtle-button challenge-prep-course-name" type="button" aria-describedby={completed && status} onClick={open}>
                  {name}<span aria-hidden="true"> →</span>
                </button>
                : <span className="challenge-prep-course-name">{name}</span>}
              {completed && <span id={status}><PrerequisiteStatus course={course} locale={locale} /></span>}
            </li>
          })}
        </ul>
        {completed && preparation.missingLessons.length > 0 && <details className="challenge-prep-remaining">
          <summary>{tr(locale, '查看待补课节', 'See remaining lessons')}</summary>
          <ol>{preparation.missingLessons.map(lesson => <li key={lesson.id}>{lesson.title[locale]}</li>)}</ol>
        </details>}
      </div>
    </details>
  </section>
}

type PreviewCargoKind = 'box' | 'parked' | 'target' | 'blocker'

function previewCargoTile(kind: PreviewCargoKind, color?: WarehouseColor) {
  return color ? kind + '-' + color : kind
}

// Each patterned path paints all cells of one kind with a single copy of the board artwork.
function WarehousePreviewPaints() {
  function paint(kind: PreviewCargoKind, color?: WarehouseColor) {
    const tile = previewCargoTile(kind, color)
    const pad = kind === 'target'
    return <pattern key={tile} id={'challenge-preview-' + tile} width="6" height="6" patternUnits="userSpaceOnUse">
      <svg x={pad ? 0 : .55} y={pad ? 0 : .55} width={pad ? 5.8 : 4.7} height={pad ? 5.8 : 4.7}>
        {pad ? <LoadingPadGlyph color={color} /> : <CargoGlyph color={color} parked={kind === 'parked'} blocker={kind === 'blocker'} />}
      </svg>
    </pattern>
  }
  return <svg className="challenge-preview-paints" width="0" height="0" aria-hidden="true" focusable="false">
    <defs>
      {paint('blocker')}
      {([undefined, 'red', 'blue'] as const).flatMap(color => [paint('target', color), paint('box', color), paint('parked', color)])}
    </defs>
  </svg>
}

const ChallengeMap = memo(function ChallengeMap({ level, locale }: { level: Level; locale: Locale }) {
  if (level.kind !== 'grid' && level.kind !== 'arena') return null
  if (level.kind === 'grid' && level.warehouse?.enhanced) return <EnhancedWarehousePreview className="challenge-preview"
    design={level.warehouse.enhanced.design} locale={locale} />

  const opponents = level.kind === 'grid' ? level.enemies?.map(enemy => enemy.path[0]) ?? []
    : level.opponents.map(opponent => opponent.start)
  const exit = level.kind === 'grid' ? level.objectives.find(objective => objective.type === 'exit')
    : level.objective.kind === 'escape' ? level.objective.exit : undefined
  const columns = level.tiles[0].length, rows = level.tiles.length
  const size = { '--challenge-columns': columns, '--challenge-rows': rows } as CSSProperties
  const warehouse = level.kind === 'grid' ? level.warehouse : undefined
  const cells: string[][] = level.tiles.map(row => Array.from(row, tile => tile === '#' ? 'wall' : 'floor'))
  for (const { x, y } of level.items ?? []) cells[y][x] = 'item'
  for (const { x, y } of opponents) cells[y][x] = 'opponent'
  if (exit) cells[exit.y][exit.x] = 'exit'
  cells[level.start.y][level.start.x] = 'start'
  // One path per color keeps the catalog from mounting a DOM element for every map cell.
  const paths: Record<string, string> = {}
  cells.forEach((row, y) => row.forEach((kind, x) => {
    paths[kind] = (paths[kind] ?? '') + `M${x * 6} ${y * 6}h5v5h-5Z`
  }))
  const { floor, wall, ...markers } = paths
  const cargoPaths: Record<string, string> = {}
  function addCargo(tile: string, x: number, y: number) {
    cargoPaths[tile] = (cargoPaths[tile] ?? '') + `M${x * 6} ${y * 6}h6v6h-6Z`
  }
  if (warehouse) {
    for (const pad of warehouse.targets) addCargo(previewCargoTile('target', pad.color), pad.x, pad.y)
    for (const box of warehouse.boxes) {
      const parked = warehouse.targets.some(pad => warehouseMatches(box, pad))
      addCargo(box.type === 'blocker' ? 'blocker' : previewCargoTile(parked ? 'parked' : 'box', box.color), box.x, box.y)
    }
  }

  return <span className="challenge-preview" aria-hidden="true">
    <svg className="challenge-preview-map" data-warehouse={warehouse && true} style={size} viewBox={`0 0 ${columns * 6} ${rows * 6}`} focusable="false">
      <path data-tile="floor" d={floor} />
      <path data-tile="wall" d={wall} />
      {Object.entries(cargoPaths).map(([kind, d]) => <path key={kind} data-tile={kind} d={d} fill={`url(#challenge-preview-${kind})`} />)}
      {Object.entries(markers).map(([kind, d]) => <path key={kind} data-tile={kind} d={d} />)}
    </svg>
  </span>
})

function ChallengeRules({ id, level, locale }: { id: string; level: Level; locale: Locale }) {
  const t = (zh: string, en: string) => tr(locale, zh, en)
  const turns = level.kind === 'arena' ? level.maxTurns : level.kind === 'grid' ? level.turnLimit : undefined
  const opponents = level.kind === 'arena' ? level.opponents.length : level.kind === 'grid' ? level.enemies?.length : undefined
  const cases = level.kind === 'arena' || level.kind === 'grid' ? (level.variants?.length ?? 0) + 1
    : 'cases' in level ? level.cases.length : 1
  const steps = level.kind === 'data' ? level.steps.length : 0

  return <span id={id} className="challenge-rules">
    {warehouseStyles(level).filter(style => style !== 'classic').map(style => <span key={style}>{warehouseStyleLabels[style][locale]}</span>)}
    {level.kind === 'tower-defense' && <span>{t(`${level.defense.waves.length} 波来袭`, `${level.defense.waves.length} waves`)}</span>}
    {level.kind === 'survival' && <span>{survivalRequirements(level, locale)}</span>}
    {level.kind === 'flight' && <span>{flightRouteSummary(level.flight, locale)}</span>}
    {level.kind === 'runner' && runnerOrientations(level).map(direction => <span key={direction}>{runnerOrientationLabels[direction][locale]}</span>)}
    {level.kind === 'runner' && level.tracks.length > 1 && <span>{t(`${level.tracks.length} 种赛道排列`, `${level.tracks.length} track layouts`)}</span>}
    {level.kind === 'arena' && <span>{arenaObjectiveLabels[level.objective.kind][locale]}</span>}
    {turns !== undefined && <span>{t(`限 ${turns} 回合`, `${turns}-turn limit`)}</span>}
    {opponents ? <span>{t(`${opponents} 台对手`, `${opponents} ${opponents === 1 ? 'opponent' : 'opponents'}`)}</span> : null}
    {cases > 1 && <span>{t(`${cases} 个场景`, `${cases} scenarios`)}</span>}
    {steps > 1 && <span>{t(`${steps} 个步骤`, `${steps} steps`)}</span>}
  </span>
}

function ChallengeDifficulty({ difficulty, locale }: Pick<ChallengeEntry, 'difficulty'> & { locale: Locale }) {
  return <span className="challenge-difficulty" data-difficulty={difficulty}>{challengeDifficultyLabels[difficulty][locale]}</span>
}

function ChallengeCard({ entry, locale }: { entry: ChallengeEntry; locale: Locale }) {
  const { level, type, difficulty, won, preparation } = entry
  const [coursesOpen, setCoursesOpen] = useState(false)
  const t = (zh: string, en: string) => tr(locale, zh, en)
  const title = 'challenge-title-' + level.id
  const brief = 'challenge-brief-' + level.id
  const rules = 'challenge-rules-' + level.id
  const status = 'challenge-status-' + level.id
  const difficultyId = 'challenge-difficulty-' + level.id
  const progressId = 'challenge-progress-' + level.id
  const courses = preparation.prerequisites
  const description = [difficultyId, ...(preparation.totalLessons ? [progressId] : []), brief, rules, ...(won ? [status] : [])]

  return <>
    <button type="button" className="challenge-card" data-challenge-level={level.id} data-completed={won || undefined}
      data-type={type} data-difficulty={difficulty} aria-labelledby={title} aria-describedby={description.join(' ')}>
      <span className="challenge-card-top">
        <ChallengeMap level={level} locale={locale} />
        <span className="challenge-card-title">
          <span className="challenge-card-head">
            <strong id={title}>{level.title[locale]}</strong>
            {won && <span id={status} className="challenge-check" role="img" aria-label={t('已完成', 'Complete')}>✓</span>}
          </span>
          <span id={difficultyId} className="challenge-card-tags"><ChallengeDifficulty difficulty={difficulty} locale={locale} /></span>
        </span>
      </span>
      {preparation.totalLessons > 0 && <span id={progressId}>
        <PreparationProgress preparation={preparation} locale={locale} />
      </span>}
      <span id={brief} className="challenge-brief">{level.brief[locale]}</span>
      <ChallengeRules id={rules} level={level} locale={locale} />
      <span className="challenge-open">{won ? t('再挑战', 'Play again') : t('进入挑战', 'Play challenge')} <span aria-hidden="true">→</span></span>
    </button>
    {courses.length > 0 && <details className="challenge-card-courses" onToggle={event => setCoursesOpen(event.currentTarget.open)}>
      <summary aria-label={t(level.title.zh + ' · 建议先学', level.title.en + ' · Recommended before playing')}>{t('建议先学', 'Recommended before playing')}</summary>
      {coursesOpen && <span className="challenge-prep-courses">
        {courses.map(course => <span className="challenge-prep-course" key={courseKey(course)} data-prep-status={courseStatus(course)}
          data-prep-unit={course.unitId} data-prep-topic={course.topicId}>
          <span className="challenge-prep-course-name">{courseName(course, locale)}</span>
          <PrerequisiteStatus course={course} locale={locale} />
        </span>)}
      </span>}
    </details>}
  </>
}

const BrowseCards = memo(function BrowseCards({ entries, locale }: {
  entries: ChallengeEntry[]; locale: Locale
}) {
  if (!entries.length) return <p className="challenge-filter-empty">{tr(locale, '没有符合筛选条件的挑战。', 'No challenges match these filters.')}</p>
  return <><WarehousePreviewPaints />{challengeTypes.map(type => {
    const group = entries.filter(entry => entry.type === type)
    if (!group.length) return null
    return <section className="challenge-type" aria-labelledby={'challenge-type-' + type} key={type}>
      <h4 id={'challenge-type-' + type}>{challengeTypeLabels[type][locale]}</h4>
      {type === 'warehouse-enhanced' && <EnhancedWarehouseImport locale={locale} onImport={saveEnhancedImports} />}
      <ChallengeLevelRange entries={group} locale={locale} type={type}>
        {visible => <ul className="challenge-cards">{visible.map(entry => <li key={entry.level.id}>
          <ChallengeCard entry={entry} locale={locale}/>
        </li>)}</ul>}
      </ChallengeLevelRange>
    </section>
  })}</>
})

function NearestChallenge({ entry, locale, onStartPreparation, onOpenLevel }: {
  entry: ChallengeEntry; locale: Locale; onStartPreparation: OpenPreparation; onOpenLevel: (id: string) => void
}) {
  const { level, difficulty, preparation } = entry
  const [next] = preparation.missingLessons
  const remaining = preparation.missingLessons.length
  const t = (zh: string, en: string) => tr(locale, zh, en)
  return <div className="challenge-nearest" data-testid="nearest-challenge" data-challenge-id={level.id}>
    <div className="challenge-nearest-info">
      <span className="challenge-nearest-caption">{t('最近可以挑战', 'Closest to ready')}</span>
      <h4>{level.title[locale]} <ChallengeDifficulty difficulty={difficulty} locale={locale} /></h4>
      <p><strong>{t(`还差 ${remaining} 节课`, `${remaining} ${remaining === 1 ? 'lesson' : 'lessons'} left`)}</strong>
        <span>{t('下一课', 'Next lesson')} · {next.title[locale]}</span>
      </p>
    </div>
    <div className="challenge-nearest-actions">
      <button type="button" className="primary-button" onClick={() => onStartPreparation(level.id, next.id)}>
        {t('去补课', 'Study next lesson')}
      </button>
      <button type="button" className="subtle-button" onClick={() => onOpenLevel(level.id)}>{t('直接挑战', 'Play now')}</button>
    </div>
  </div>
}

export function ChallengeCatalog({
  title, catalog, routes, locale, filters, onFiltersChange, onOpenLevel, onStartPreparation, onRecords, onGoals, onUnfinished,
  selectedRoute, skippedRouteIds, onSelectRoute, onSetRouteSkipped, onOpenRouteLevel, onLearn, nextMatch,
}: {
  title: Localized; catalog: ReturnType<typeof buildChallengeCatalog>; routes: ChallengeRoute[]; locale: Locale;
  filters: ChallengeFilters; onFiltersChange: (filters: ChallengeFilters) => void; onOpenLevel: (id: string) => void;
  onStartPreparation: OpenPreparation; onRecords: () => void; onGoals: () => void; onUnfinished: () => void
  selectedRoute?: ChallengeType; skippedRouteIds: string[]; onSelectRoute: (type: ChallengeType) => void
  onSetRouteSkipped: (id: string, skipped: boolean) => void; onOpenRouteLevel: (id: string) => void
  onLearn: () => void; nextMatch?: Pick<Level, 'id' | 'title'>
}) {
  const t = (zh: string, en: string) => tr(locale, zh, en)
  const { entries, recommendations, courses, nearest } = catalog
  const done = entries.filter(entry => entry.won).length
  const filtered = useMemo(() => filterChallenges(entries, filters), [entries, filters])
  const seriesEntries = filters.type || filters.difficulty || filters.course ? []
    : entries.filter(({ level }) => shortSeries(level)).sort((a, b) => a.level.order - b.level.order)
  const courseValue = filters.course ? [filters.course.unitId, filters.course.topicId].filter(Boolean).join('/') : ''
  const browsing = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const id = window.location.hash.slice(1)
    if (![challengeZoneId, 'challenge-routes', 'challenge-browse'].includes(id)) return
    const target = document.getElementById(id)
    target?.focus({ preventScroll: true })
    target?.scrollIntoView()
  }, [])
  const emptyMessage = done === entries.length
    ? t('全部挑战已通关，随时可以重玩。', 'You cleared every challenge. Replay any of them below.')
    : entries.some(entry => entry.ready)
      ? t('适合当前进度的挑战都已通关。继续学新课，或从下方自由选关。', 'You cleared the challenges that match your progress. Keep learning or choose a challenge below.')
      : t('学完前序课程后，这里会出现适合你的推荐。', 'Complete the prerequisite lessons to get recommendations here.')

  function browseStarters() {
    onFiltersChange({ difficulty: 'starter' })
    browsing.current?.focus({ preventScroll: true })
    browsing.current?.scrollIntoView({ block: 'start' })
  }

  return <section id={challengeZoneId} className="challenge-catalog" aria-labelledby="challenge-zone-title" tabIndex={-1}>
    <WorkshopHub locale={locale} variant="arena" onLearn={onLearn} onChallenge={nextMatch ? () => onOpenRouteLevel(nextMatch.id) : undefined}>
      <h2 id="challenge-zone-title">{title[locale]}</h2>
      <p className="challenge-catalog-progress workshop-intro-stat">{t('已通关', 'Cleared')} <strong>{done} / {entries.length}</strong></p>
      {nextMatch && <p className="workshop-intro-next">{t('对抗关卡', 'Arena mission')} · <strong>{nextMatch.title[locale]}</strong></p>}
    </WorkshopHub>
    <div className="challenge-catalog-heading">
      <div className="challenge-catalog-actions">
        <button type="button" className="primary-button" onClick={onGoals}>{t('我的小目标', 'My challenge goals')}</button>
        <button type="button" className="subtle-button" onClick={onRecords}>{t('成绩记录', 'Challenge records')}</button>
        <button type="button" className="subtle-button" onClick={onUnfinished}>{t('未完成的对局', 'Unfinished matches')}</button>
      </div>
    </div>
    <section className="challenge-recommendations" aria-labelledby="challenge-recommendations-title">
      <h3 id="challenge-recommendations-title">{t('适合现在挑战', 'Ready for you')}</h3>
      {recommendations.length ? <>
        <p>{t('你已学完这些关卡的前序课程。', 'You’ve finished the prerequisites for these challenges.')}</p>
        <ul>
          {recommendations.map(({ level, difficulty, type }) => <li key={level.id}>
            <button type="button" data-recommended-challenge={level.id}
              aria-label={t(`开始 ${level.title.zh}`, `Start ${level.title.en}`)} onClick={() => onOpenLevel(level.id)}>
              <span className="challenge-recommendation-text">
                <strong>{level.title[locale]}</strong>
                <span>{challengeTypeLabels[type][locale]} <ChallengeDifficulty difficulty={difficulty} locale={locale} /></span>
              </span>
              <span className="challenge-recommendation-arrow" aria-hidden="true">→</span>
            </button>
          </li>)}
        </ul>
      </> : nearest ? <NearestChallenge entry={nearest} locale={locale}
        onStartPreparation={onStartPreparation} onOpenLevel={onOpenLevel} />
      : <div className="challenge-recommendation-empty">
        <p>{emptyMessage}</p>
        {done !== entries.length && entries.some(entry => entry.difficulty === 'starter') &&
          <button type="button" className="subtle-button" onClick={browseStarters}>{t('查看入门挑战', 'See starter challenges')}</button>}
      </div>}
    </section>

    <ChallengeRouteList routes={routes} skippedIds={skippedRouteIds} selectedType={selectedRoute}
      locale={locale} onSelect={onSelectRoute} onSetSkipped={onSetRouteSkipped} onOpen={onOpenRouteLevel} />

    <section id="challenge-browse" className="challenge-browse" aria-labelledby="challenge-browse-title" tabIndex={-1} ref={browsing}>
      <h3 id="challenge-browse-title">{t('自由选关', 'Browse challenges')}</h3>
      {(['ferry', 'laserTrial'] as const).map(series => {
        const members = seriesEntries.filter(({ level }) => shortSeries(level) === series)
        if (!members.length) return null
        const label = series === 'ferry' ? t('渡口短挑战', 'Ferry challenges') : t('激光短挑战', 'Laser challenges')
        return <nav key={series} className="short-challenge-series" aria-label={label}>
          <strong>{label}</strong>
          {members.map(({ level, won }) => <button type="button" className="subtle-button" key={level.id}
            onClick={() => onOpenLevel(level.id)}>{level.title[locale]}
            {won && <span aria-label={t('已通关', 'Cleared')}> ✓</span>}
          </button>)}
        </nav>
      })}
      <div className="challenge-filters">
        <label>{t('类型', 'Type')}
          <select value={filters.type ?? ''} onChange={event => onFiltersChange({
            ...filters, type: challengeTypes.find(type => type === event.target.value), warehouseStyle: undefined, arenaObjective: undefined, runnerOrientation: undefined,
          })}>
            <option value="">{t('全部类型', 'All types')}</option>
            {challengeTypes.filter(type => entries.some(entry => entry.type === type)).map(type =>
              <option value={type} key={type}>{challengeTypeLabels[type][locale]}</option>)}
          </select>
        </label>
        {filters.type === 'warehouse' && <label>{t('推箱玩法', 'Crate rules')}
          <select value={filters.warehouseStyle ?? ''} onChange={event => {
            const style = event.target.value
            onFiltersChange({ ...filters, warehouseStyle: style === 'colored' || style === 'classic' || style === 'blocker' ? style : undefined })
          }}>
            <option value="">{t('全部玩法', 'All rules')}</option>
            {Object.entries(warehouseStyleLabels).map(([style, label]) => <option value={style} key={style}>{label[locale]}</option>)}
          </select>
        </label>}
        {filters.type === 'arena' && <label>{t('对抗目标', 'Battle objective')}
          <select value={filters.arenaObjective ?? ''} onChange={event => {
            const objective = event.target.value
            onFiltersChange({ ...filters, arenaObjective: isArenaGoalKind(objective) ? objective : undefined })
          }}>
            <option value="">{t('全部目标', 'All objectives')}</option>
            {Object.entries(arenaObjectiveLabels).map(([value, label]) => <option key={value} value={value}>{label[locale]}</option>)}
          </select>
        </label>}
        {filters.type === 'runner' && <label>{t('赛道玩法', 'Track style')}
          <select value={filters.runnerOrientation ?? ''} onChange={event => {
            const style = event.target.value
            onFiltersChange({ ...filters, runnerOrientation: style === 'horizontal' || style === 'vertical' ? style : undefined })
          }}>
            <option value="">{t('全部赛道', 'All tracks')}</option>
            {Object.entries(runnerOrientationLabels).map(([value, label]) => <option key={value} value={value}>{label[locale]}</option>)}
          </select>
        </label>}
        <label>{t('难度', 'Difficulty')}
          <select value={filters.difficulty ?? ''} onChange={event => onFiltersChange({
            ...filters, difficulty: challengeDifficulties.find(tier => tier === event.target.value),
          })}>
            <option value="">{t('全部难度', 'All difficulties')}</option>
            {challengeDifficulties.filter(tier => entries.some(entry => entry.difficulty === tier)).map(tier =>
              <option value={tier} key={tier}>{challengeDifficultyLabels[tier][locale]}</option>)}
          </select>
        </label>
        <label>{t('前序课程或模块', 'Prerequisite course or topic')}
          <select value={courseValue} onChange={event => {
            const [unitId, topicId] = event.target.value.split('/')
            onFiltersChange({ ...filters, course: unitId ? { unitId, topicId } : undefined })
          }}>
            <option value="">{t('全部课程', 'All courses')}</option>
            {courses.map(course => <optgroup label={course.label[locale]} key={course.unitId}>
              <option value={course.unitId}>{course.label[locale]} {t('（含各知识点）', '(all topics)')}</option>
              {course.topics.map(topic => <option key={topic.topicId} value={course.unitId + '/' + topic.topicId}>
                {topic.label[locale]}
              </option>)}
            </optgroup>)}
          </select>
        </label>
      </div>
      <div className="challenge-filter-result">
        <p role="status">{t(`显示 ${filtered.length} / ${entries.length} 关`, `${filtered.length} of ${entries.length} challenges`)}</p>
        {(filters.type || filters.difficulty || filters.course) && <button type="button" className="subtle-button"
          onClick={() => onFiltersChange({})}>{t('清除筛选', 'Clear filters')}</button>}
      </div>
      <div className="challenge-card-groups" onClick={event => {
        const card = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('button[data-challenge-level]') : null
        if (card?.dataset.challengeLevel) onOpenLevel(card.dataset.challengeLevel)
      }}>
        <BrowseCards entries={filtered} locale={locale}/>
      </div>
    </section>
  </section>
}
