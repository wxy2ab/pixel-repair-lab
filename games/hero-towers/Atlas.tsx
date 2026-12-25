import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Locale } from '../../src/shared/types'
import { CHAPTERS, CHAPTER_SIZE, chapterIndex, chapterLevel } from '../../src/web/minigames/hero-towers/chapters'
import { nextStoryLevel, questUnlocked, readQuestStars } from '../../src/web/minigames/hero-towers/campaign'
import { ActStrip } from '../../src/web/minigames/hero-towers/ActPanels'
import { ENEMIES } from '../../src/web/minigames/hero-towers/enemies'
import { WaveStrip } from '../../src/web/minigames/hero-towers/Forecast'
import { demandLooks, finalBoss, waveLooks } from '../../src/web/minigames/hero-towers/outlook'
import { QUESTS, questLevel, type Quest } from '../../src/web/minigames/hero-towers/quests'
import { hardest, readCleared, readDifficulty, readMedals } from '../../src/web/minigames/hero-towers/ratings'
import { ChapterStars, LevelStars, medalText, Star, StarRow } from '../../src/web/minigames/hero-towers/Stars'
import { DIFFICULTIES, DIFFICULTY_ORDER, getLevel, LEVEL_COUNT } from '../../src/web/minigames/hero-towers/levels'
import { DEMAND_TEXT } from '../../src/web/minigames/hero-towers/text'
import type { LevelDef } from '../../src/web/minigames/hero-towers/types'
import { STORY, storyFor } from '../../src/web/minigames/hero-towers/story'
import { GameIcon } from '../../src/web/minigames/hero-towers/icons'
import { WonderLine } from '../../src/web/minigames/hero-towers/WonderPanel'
import { RivalFace, RIVAL_TEXT } from '../../src/web/minigames/hero-towers/RivalPanels'
import { RIVAL_FILES } from '../../src/web/minigames/hero-towers/rivals'
import { Castle, Order, Rider } from './MapArt'
import atlas from './art/atlas.webp'
import islands from './art/islands.svg'
import { sideSites, trialSites } from './IslandSites'
import { MapScroll } from './MapScroll'

// Chapter beacons in percent of the painted continent. The route doubles back through the mountain strait.
const sites = [
  [10, 81], [24, 64], [40, 74], [57, 84], [85, 73],
  [71, 51], [90, 31], [42, 50], [51, 38], [14, 39],
  [9, 18], [21, 10], [31, 26], [55, 19], [66, 24],
  [76, 16], [41, 12], [58, 8], [82, 8], [93, 13],
]
const bends = [[15,66],[31,69],[46,86],[75,88],[84,55],[84,43],[65,38],[51,54],[33,48],[5,26],
  [12,9],[23,23],[42,32],[59,28],[76,27],[60,10],[49,4],[70,4],[90,6]]

// The next available optional missions have shortcuts beside their home chapters.
const outposts = [
  [20,82], [13,55], [32,84], [49,73], [93,61],
  [62,61], [81,37], [32,50], [44,35], [6,47],
  [6,31], [29,9], [23,34], [48,25], [71,35],
  [82,24], [39,25], [64,14], [87,17], [94,24],
]
const position = ([x,y]: number[]) => ({left:x+'%', top:y+'%'})
const kinds = ['side','trial'] as const

function Track({ path, done }: { path: string; done: boolean }) {
  return <g>
    <path d={path} className="route-halo"/>
    <path d={path} className={done ? 'route-passed' : 'route-line'}/>
  </g>
}

/** What waits at a site: its waves in colour, the troops that need an answer and who leads the last wave. */
function Intel({ def, locale }: { def: LevelDef; locale: Locale }) {
  const looks = useMemo(() => waveLooks(def.waves), [def])
  const boss = finalBoss(looks)
  const demands = demandLooks(looks)
  return <div className="ht-outlook intel">
    <WaveStrip looks={looks} locale={locale}/>
    <p><span>{locale === 'zh' ? looks.length + ' 波' : looks.length + ' waves'}</span>
      {!demands.length && <span>{locale === 'zh' ? '全是普通步兵' : 'Plain infantry only'}</span>}
      {demands.map(d => <span key={d.demand} data-demand={d.demand}><i/>{DEMAND_TEXT[d.demand].name[locale]}
        {d.share >= .01 && ' ' + Math.round(d.share * 100) + '%'}</span>)}
      {boss && <span><GameIcon name="skull" size={14}/>{ENEMIES[boss.kind].name[locale]}</span>}</p>
    {def.acts ? <ActStrip acts={def.acts} locale={locale}/> : !!def.armies?.length && <p className="intel-rivals"><span>{RIVAL_TEXT.here[locale]}</span>
      {def.armies.map(kind => <span key={kind} title={ENEMIES[kind].name[locale] + ' · ' + RIVAL_FILES[kind].art[locale]}><RivalFace kind={kind} size={26}/>{RIVAL_FILES[kind].army[locale]}</span>)}</p>}
    <WonderLine map={def.map} locale={locale}/>
  </div>
}

export function Atlas({ locale, start, read, deploy, initialQuest }: {
  locale: Locale; start: (n: number) => void; read: (page: 'intro' | 'ending') => void
  deploy: (q: Quest) => void; initialQuest?: Quest
}) {
  const zh = locale === 'zh'
  const [cleared] = useState(readCleared)
  const [medals] = useState(readMedals)
  const [awards] = useState(readQuestStars)
  const [quest, inspect] = useState(initialQuest)
  const dossier = useRef<HTMLElement>(null)
  const next = nextStoryLevel(cleared)
  const current = Math.min(LEVEL_COUNT, next)
  const [level, select] = useState(current)
  const index = chapterIndex(level)
  const chapter = CHAPTERS[index]
  const scene = storyFor(level)
  const [difficulty] = useState(readDifficulty)
  const def = useMemo(() => quest ? questLevel(quest) : getLevel(level, difficulty), [quest, level, difficulty])
  const available = (n: number) => n <= next || cleared[n] >= 0
  const count = Object.keys(cleared).filter(k => Number(k) >= 1 && Number(k) <= LEVEL_COUNT).length
  const unlocked = (q: Quest) => questUnlocked(q, cleared)
  const complete = (q: Quest) => awards[q.id] >= 0
  const quests = QUESTS.filter(q => q.kind === quest?.kind)
  const ports = quest?.kind === 'side' ? sideSites : trialSites
  const pending = (kind: Quest['kind']) => QUESTS.find(q => q.kind === kind && unlocked(q) && !complete(q))
  const pins = quest ? quests : kinds.map(pending).filter((q): q is Quest => !!q)
  const label = (kind: Quest['kind']) => kind === 'side' ? (zh ? '支线' : 'Quests') : (zh ? '挑战' : 'Trials')
  const lockText = (q: Quest) => zh ? '主线通关至第 ' + q.unlock + ' 关后开放' : 'Clear the campaign through level ' + q.unlock
  const progress = quest ? quests.filter(complete).length : count
  const total = quest ? quests.length : LEVEL_COUNT
  useLayoutEffect(() => {
    if (dossier.current) dossier.current.scrollTop = 0
  }, [quest, level])
  return <div className="campaign">
    <MapScroll image={quest ? islands : atlas} sea={!!quest}
      alt={quest ? (zh ? '远征群岛航海图' : 'Expedition islands chart') : (zh ? '烽火之誓大地图' : 'Oath of the Beacons world map')}>
        {!quest && <svg className="routes" viewBox="0 0 1500 1000" aria-hidden="true">
          {bends.map(([x,y], i) => {
            const path = 'M' + sites[i][0]*15 + ' ' + sites[i][1]*10 + ' Q' + x*15 + ' ' + y*10 + ' ' + sites[i+1][0]*15 + ' ' + sites[i+1][1]*10
            return <Track key={i} path={path} done={next > (i+1)*CHAPTER_SIZE}/>
          })}
          {pins.map(q => {
            const i = chapterIndex(q.unlock)
            const [x,y] = sites[i], [u,v] = outposts[i]
            return <path key={q.id} d={`M${x*15} ${y*10}L${u*15} ${v*10}`} className="spur"/>
          })}
        </svg>}
        {quest && <svg className="routes" viewBox="0 0 1500 1000" aria-hidden="true">
          {ports.slice(1).map(([x,y], i) => {
            const [u,v] = ports[i], arc = i%2 ? .21 : -.21
            const path = `M${u*15} ${v*10} Q${(u+x)*7.5 + (v-y)*10*arc} ${(v+y)*5 + (x-u)*15*arc} ${x*15} ${y*10}`
            return <Track key={i} path={path} done={complete(quests[i])}/>
          })}
        </svg>}
        {!quest && sites.map((site, i) => {
          const base = i * CHAPTER_SIZE + 1
          const open = CHAPTERS[i].levels.some((_, j) => available(base + j))
          const done = CHAPTERS[i].levels.every((_, j) => cleared[base + j] >= 0)
          const here = !done && chapterIndex(current) === i
          const own = CHAPTERS[i].levels.map((_, j) => medals[base + j])
          const name = (zh ? '第 ' + (i+1) + ' 章 ' : 'Chapter ' + (i+1) + ' ') + CHAPTERS[i].name[locale]
          const record = own.flatMap((medal, j) => (medal ? [(zh ? '第 ' + (base+j) + ' 关 ' : 'Level ' + (base+j) + ' ') + medalText(medal, locale)] : []))
          return <button className="beacon" key={i} style={position(site)} data-top={site[1] < 14 || undefined}
            aria-pressed={i === index} data-state={done ? 'done' : open ? 'open' : 'locked'} aria-current={here ? 'step' : undefined}
            title={[name, ...record].join('\n')} aria-label={[name, ...record].join(' · ')}
            onClick={() => select(chapterIndex(current) === i ? current : base)}>
            {here ? <Rider/> : <Castle chapter={i} done={done}/>}
            <ChapterStars medals={own}/>
            {i === index && <i className="pointer" aria-hidden="true"/>}
          </button>
        })}
        {pins.map((q,i) => {
          const point = quest ? ports[i] : outposts[chapterIndex(q.unlock)]
          const name = label(q.kind) + ' · ' + q.title[locale] + (unlocked(q) ? '' : ' · ' + lockText(q))
          return <button key={q.id} className={unlocked(q) ? 'quest-pin' : 'quest-sealed'} style={position(point)}
            aria-pressed={quest === q} data-state={complete(q) ? 'done' : unlocked(q) ? 'open' : 'locked'} aria-label={name}
            title={name} data-top={point[1] < 14 || undefined} onClick={() => inspect(q)}>
            <Order trial={q.kind === 'trial'}/>
            {complete(q) && <span className="ht-star-plate" aria-hidden="true">{[1,2,3].map(n => <Star key={n} tier={awards[q.id] >= n ? q.difficulty : null}/>)}</span>}
            {quest === q && <i className="pointer" aria-hidden="true"/>}
          </button>
        })}
    </MapScroll>
    <aside className="dossier frame" ref={dossier}>
      <nav className="route-tabs" aria-label={zh ? '任务类型' : 'Mission type'}>
        <button aria-pressed={!quest} onClick={() => inspect(undefined)}><Castle/>{zh ? '主线' : 'Story'}</button>
        {kinds.map(kind => <button key={kind} aria-pressed={quest?.kind === kind} data-new={pending(kind) ? true : undefined}
          onClick={() => { if (quest?.kind !== kind) inspect(pending(kind) ?? QUESTS.find(q => q.kind === kind)) }}>
          <Order trial={kind === 'trial'}/>{label(kind)}
        </button>)}
      </nav>
      <div className="progress-line"><span>{quest ? (zh ? '任务完成' : 'Missions cleared') : (zh ? '故事模式' : 'Campaign')}</span><b>{progress} / {total}</b></div>
      <progress value={progress} max={total} aria-label={zh ? '通关进度' : 'Campaign progress'} />
      {/* What the stars on the map mean, and how many levels were cleared that far. */}
      <p className="star-legend">{DIFFICULTY_ORDER.map(d => <span key={d}><Star tier={d}/>{DIFFICULTIES[d].name[locale]}
        {!quest && <b>{Object.values(medals).filter(m => hardest(m) === d).length}</b>}</span>)}</p>
      {quest ? <>
        <section className="quest-detail">
          <small className="kicker">{CHAPTERS[chapterIndex(quest.unlock)].name[locale]} · {DIFFICULTIES[quest.difficulty].name[locale]}
            {complete(quest) && <> · <StarRow count={awards[quest.id]} tier={quest.difficulty} locale={locale}/></>}</small>
          <h2>{quest.title[locale]}</h2>
          {unlocked(quest) && <p>{quest.story[locale]}</p>}
          <p className="objective">{quest.objective[locale]}</p>
          {unlocked(quest) && <Intel def={def} locale={locale}/>}
          {complete(quest) && <details key={quest.id}><summary>{zh ? '重读回信' : 'Read reply'}</summary><p>{quest.after[locale]}</p></details>}
          {unlocked(quest) ? <button className="action" onClick={() => deploy(quest)}>
            {zh ? '出征' : 'Deploy'} · {quest.title[locale]}</button> :
            <div className="quest-lock"><GameIcon name="seal" size={18}/>{lockText(quest)}</div>}
        </section>
        <div className="quest-list">{quests.map(q => <button key={q.id} aria-pressed={q === quest}
          data-unlock={q.unlock} data-locked={!unlocked(q) || undefined} onClick={() => inspect(q)}>
          {complete(q) ? <StarRow count={awards[q.id]} tier={q.difficulty} locale={locale}/> : unlocked(q) ? <Order trial={q.kind === 'trial'}/> :
            <GameIcon name="seal" size={16}/>}
          {q.title[locale]}
        </button>)}</div>
        <small>{zh ? '可选任务单独记星，不影响主线进度。' : 'Optional missions earn separate stars and never gate the story.'}</small>
      </> : <>
      <small className="kicker">{zh ? '第 ' + (index + 1) + ' 章' : 'Chapter ' + (index + 1)} · {chapter.name[locale]}</small>
      <h2>{STORY[index].title[locale]}</h2>
      <p>{available(index * CHAPTER_SIZE + 1) ? scene.intro[locale] : chapter.blurb[locale]}</p>
      <div className="missions">{chapter.levels.map((mission, j) => {
        const n = index * CHAPTER_SIZE + j + 1
        return <button key={n} aria-pressed={level === n} onClick={() => select(n)} disabled={!available(n)}>
          <span>{String(n).padStart(2, '0')}</span>{mission.name[locale]}
          {cleared[n] >= 0 ? <LevelStars medal={medals[n]} locale={locale}/>
            : <GameIcon name={available(n) ? 'sword' : 'seal'} size={18}/>}
        </button>
      })}</div>
      {available(level) && <Intel def={def} locale={locale}/>}
      {cleared[level] >= 0 && <details key={level}><summary>{zh ? '重温战报' : 'Read dispatch'}</summary><p>{scene.after[locale]}</p></details>}
      {available(level) ? <button className="action" onClick={() => start(level)}>
        {zh ? '出征' : 'Deploy'} · {chapterLevel(level).name[locale]}</button> :
        <button className="action" onClick={() => select(current)}>{zh ? '前往第 ' + current + ' 关' : 'Go to level ' + current}</button>}
      <div className="footlinks">
        <button onClick={() => read('intro')}>{zh ? '回顾序章' : 'Prologue'}</button>
        {cleared[LEVEL_COUNT] >= 0 && <button onClick={() => read('ending')}>{zh ? '回顾终章' : 'Epilogue'}</button>}
        {level !== current && <button onClick={() => select(current)}>{zh ? '定位进度' : 'Current level'}</button>}
      </div>
      </>}
    </aside>
  </div>
}
