import { useMemo, useState } from 'react'
import type { Issue, Level, Locale } from '../shared/types'
import { configMessage, tr } from './text'
import { mapScenarioAt } from '../shared/mapScenarios'
import { challengeZoneId } from '../shared/coursePrerequisites'
import { ferryGrid, initialFerryLayout } from '../shared/ferry'
import { Board, MapTiles } from './Board'
import { arenaGateCells } from './arenaGates'
import MapScenarioPicker from './MapScenarioPicker'
import { WorkshopForLesson } from './station3d/LessonWorkbench'
import { initialArenaSnapshot, initialSnapshot } from '../engine/snapshot'
import { LessonView } from './LessonView'
import { groupLevels, stageLabel } from './lessonTools'
import { ChallengePrerequisites } from './ChallengeCatalog'
import { ChallengeBrief } from './ChallengeBrief'
import { RunnerScene } from './RunnerScene'
import { createRunnerState } from '../shared/runner'
import { createTowerState } from '../engine/towerDefense'
import { TowerDefenseScene } from './TowerDefenseScene'
import type { TowerDefenseLevel } from '../shared/towerDefense'

export function IssueList({ issues, locale }: { issues: Issue[]; locale: Locale }) {
  return <ul className="issues">
    {issues.map((issue, index) => <li key={index}><code>{issue.path}</code> {configMessage(locale, issue)}</li>)}
  </ul>
}

function TowerPreview({ level, locale }: { level: TowerDefenseLevel; locale: Locale }) {
  const initial = useMemo(() => createTowerState(level.defense), [level.defense])
  const [selected, setSelected] = useState<string>()
  return <TowerDefenseScene config={level.defense} state={initial} view="2d" idle={false} selected={selected} onSelect={setSelected}
    locale={locale} onViewFallback={() => {}} />
}

export function PlayablePreview({ level, locale, catalog }: { level: Level; locale: Locale; catalog: Level[] }) {
  const t = (zh: string, en: string) => tr(locale, zh, en)
  const [playing, setPlaying] = useState(false)
  const [mapIndex, setMapIndex] = useState(0)
  const [importedWin, setImportedWin] = useState(false)
  const runner = useMemo(createRunnerState, [])
  const isChallenge = level.unit?.id === challengeZoneId
  const map = level.kind === 'grid' && level.ferry?.kind === 'race' ? ferryGrid(level, initialFerryLayout(level))
    : level.kind === 'grid' || level.kind === 'arena' ? mapScenarioAt(level, mapIndex) : undefined
  return <>
      <div className="mission-heading preview-heading">
        <div><span className="concept-tag">{stageLabel(level, locale)}</span><h2>{level.title[locale]}</h2>{!isChallenge && <p>{level.brief[locale]}</p>}</div>
        {importedWin && <span className="complete-tag">{t('试玩成功', 'Playtest complete')}</span>}
        <button type="button" className={playing ? 'subtle-button' : 'primary-button'} onClick={() => setPlaying(!playing)}>
          {playing ? t('返回预览', 'Back to preview') : t('一键试玩', 'Playtest level')}
        </button>
        {(!playing || isChallenge) && <WorkshopForLesson level={level} locale={locale} completed={Boolean(importedWin)} />}
      </div>
      {isChallenge && <ChallengeBrief key={level.id} level={level} locale={locale} />}
      {level.prerequisites && <ChallengePrerequisites level={level} groups={groupLevels(catalog)} locale={locale} />}
      {playing ? <LessonView level={level} locale={locale} preview catalog={catalog} completed={importedWin ? [level.id] : []} onComplete={() => setImportedWin(true)} /> : <div className="lesson-layout">
          {level.kind === 'tower-defense' && <section className="panel board-panel"><h2>{t('防守路线', 'Defense route')}</h2><TowerPreview level={level} locale={locale} /></section>}
          {level.kind === 'runner' && <section className="panel board-panel"><h2>{t('赛道预览', 'Track preview')}</h2>
            <MapScenarioPicker index={mapIndex} count={level.tracks.length} onChange={setMapIndex} locale={locale} />
            <RunnerScene picture={{ track: level.tracks[mapIndex], state: runner }} playing={false} idle swipe={false}
              onAction={() => {}} label={level.tracks[mapIndex].label[locale]} locale={locale} /></section>}
          {map && <section className="panel board-panel">
            <div className="panel-heading"><h2>{t('初始棋盘', 'Initial board')}</h2></div>
            <MapScenarioPicker locale={locale} index={mapIndex} count={1 + (map.variants?.length ?? 0)} onChange={setMapIndex} />
            {map.kind === 'grid' ? <Board level={map} snapshot={initialSnapshot(map)} locale={locale} />
              : <MapTiles location="arena" tiles={map.tiles} arenaBuffs={map.combat?.buffs} exit={map.objective.kind === 'escape' ? map.objective.exit : undefined}
                arenaMaxHealth={map.combat?.health} arenaIntegrity={map.combat && initialArenaSnapshot(map).actors}
                arenaTargetIds={map.combat && 'itemIds' in map.objective ? map.objective.itemIds : undefined}
                gates={arenaGateCells(map)} arenaSwitches={map.combat?.switches}
                batteries={!map.combat && Boolean(map.shifts?.length)} playerPosition={map.start}
                opponents={map.opponents.map((bot, index) => ({ ...bot.start, id: bot.id, name: bot.title[locale], label: String(index + 1), index }))}
                items={map.items} locale={locale} />}
          </section>}
          <section className="panel preview-details">
            <h3>{level.concept[locale]}</h3>
            {level.hints.map((hint, index) => <p key={index}>{hint[locale]}</p>)}
            {level.kind === 'grid' ? <div className="api-list">{level.allowedApi.map(name => <code key={name}>{name}()</code>)}</div>
              : level.kind === 'ai' ? <ul>{level.inventory.map(item => <li key={item.id}>{item.label[locale]}</li>)}</ul> : null}
          </section>
        </div>}
  </>
}
