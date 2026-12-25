import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { createRoot } from 'react-dom/client'
import type { Locale } from '../../src/shared/types'
import { playGameSound } from '../../src/web/challengeSound'
import { recordMiniGameWin } from '../../src/web/minigames/MiniGameCampaign'
import HeroTowers, { campaignProof, type Adventure } from '../../src/web/minigames/hero-towers/HeroTowers'
import { readCleared } from '../../src/web/minigames/hero-towers/ratings'
import { ACHIEVEMENTS, encounteredBosses, reconcileJournal } from '../../src/web/minigames/hero-towers/achievements'
import { readWardrobe } from '../../src/web/minigames/hero-towers/rewards'
import { nextStoryLevel, questUnlocked, readSlot, type Slot } from '../../src/web/minigames/hero-towers/campaign'
import { QUESTS, type Quest } from '../../src/web/minigames/hero-towers/quests'
import { checkpointLevel, replayCheckpoint } from '../../src/web/minigames/hero-towers/checkpoint'
import { chapterLevel, CHAPTER_SIZE } from '../../src/web/minigames/hero-towers/chapters'
import { DIFFICULTIES, LEVEL_COUNT } from '../../src/web/minigames/hero-towers/levels'
import { HEROES } from '../../src/web/minigames/hero-towers/hero'
import { PROLOGUE, EPILOGUE } from '../../src/web/minigames/hero-towers/story'
import { Atlas } from './Atlas'
import { Endless, roll, type Setup } from './Endless'
import { Emblem } from './Emblem'
import { Hall, Trophy } from './Hall'
import { BossBook, BookSeal } from './BossBook'
import { BOSS_ENTRIES } from '../../src/web/minigames/hero-towers/bossCodex'
import { AudioButton, useEffects, useScore, warnBoss } from './sound'
import logo from './art/logo.webp'
import { ENGLISH_LOGO, PORTRAIT } from './art'
import './game.css'

type Page = 'home' | 'map' | 'intro' | 'ending' | 'endless' | 'saves' | 'hall' | 'bosses'
type Battle = Pick<Adventure, 'endless' | 'quest' | 'auto' | 'resume' | 'difficulty'> & {level?: number}

// Preserve gallery completion IDs when both editions share a browser origin.
const stages = Object.values(import.meta.glob<{scenario:number; id:string}>('../../levels/minigames/hero-towers/*.json',
  { eager:true, import:'default' }))

function language(): Locale {
  const lang = new URLSearchParams(location.search).get('lang')
  if (lang === 'en' || lang === 'zh') return lang
  try { return localStorage.getItem('hero-towers:locale') === 'en' ? 'en' : 'zh' } catch { return 'zh' }
}

function SaveList({ locale, load, showMap }: { locale: Locale; load: (slot: Slot) => void; showMap: () => void }) {
  const zh = locale === 'zh'
  const cleared = readCleared()
  const count = Object.keys(cleared).length
  const next = nextStoryLevel(cleared)
  return <section className="saves frame">
    <h2>{zh ? '读取存档' : 'Load game'}</h2>
    <p>{zh ? '每波开始和暂停时自动保存。主线、无尽、可选任务各保留一场战斗。' :
      'Autosaves at each wave and on pause. One battle each for story, endless and optional missions.'}</p>
    {(['story', 'endless', 'quest'] as const).map(mode => {
      const slot = readSlot(mode)
      if (mode === 'quest' && !slot) return null
      const q = slot && slot !== 'invalid' && slot.battle.questId ? QUESTS.find(q => q.id === slot.battle.questId) : undefined
      const title = mode === 'story' ? (zh ? '故事模式' : 'Story') : mode === 'endless' ? (zh ? '无尽模式' : 'Endless')
        : q?.kind === 'trial' ? (zh ? '挑战' : 'Trial') : (zh ? '支线' : 'Side quest')
      const emblem = <Emblem kind={mode === 'quest' ? 'saves' : mode}/>
      if (mode === 'story' && !slot && count > 0) return <button className="slot" key={mode} onClick={showMap}>
        {emblem}<div><b>{title} · {count} / {LEVEL_COUNT}</b>
          <span>{next > LEVEL_COUNT ? (zh ? '全章通关' : 'Campaign complete') :
            (zh ? '第 ' + next + ' 关 · ' : 'Level ' + next + ' · ') + chapterLevel(next).name[locale]}</span></div>
        <strong>{zh ? '大地图' : 'World map'} ›</strong>
      </button>
      if (!slot || slot === 'invalid') return <div className="slot empty" key={mode}>
        {emblem}<div><b>{title}</b>
        <small>{slot === 'invalid' ? (zh ? '存档损坏或无法访问' : 'Unavailable or damaged save') :
          (zh ? '暂无进行中的战斗' : 'No battle in progress')}</small></div></div>
      const b = slot.battle
      if (q && !questUnlocked(q, cleared)) return <div className="slot empty" key={mode}>
        {emblem}<div><b>{title} · {q.title[locale]}</b><small>{zh ? '请先完成主线至第 ' + q.unlock + ' 关' :
          'Finish the campaign through level ' + q.unlock + ' first'}</small></div></div>
      return <button className="slot" key={mode} onClick={() => load(slot)}>
        {emblem}<div><b>{title} · {q ? q.title[locale] : b.endless ? '#' + b.endless.seed : b.level + ' ' + chapterLevel(b.level).name[locale]}</b>
        <span>{HEROES[b.heroId].name[locale]} · {DIFFICULTIES[b.difficulty].name[locale]} · {b.wave ?
          (zh ? '第 ' + b.wave + ' 波' : 'Wave ' + b.wave) : (zh ? '布防中' : 'Preparation')}</span>
        <small>{new Date(slot.at).toLocaleString(zh ? 'zh-CN' : 'en-US')}</small></div>
        <strong>{zh ? '继续' : 'Resume'} ›</strong>
      </button>
    })}
    <small>{zh ? '故事通关进度和星级在大地图中查看。存档保存在本机当前浏览器。' :
      'Visit the map for cleared levels and stars. Saves stay in this browser.'}</small>
  </section>
}

function Home({ zh, go, earned, seen }: { zh: boolean; go: (page: Page) => void; earned: number; seen: number }) {
  const pending = earned - readWardrobe().claimed.length
  return <>
    <div className="embers" aria-hidden="true">
      {Array.from({length:40}, (_, i) => <i key={i} style={{left:(i*17.73)%100 + '%', animationDelay: -i*.83+'s',
        animationDuration:(i%8+4)+'s', '--rise': -(25 + i*11%69) + 'vh'} as CSSProperties}/>)}
    </div>
    <section className="title-block">
      <h1>{zh ? <img src={logo} alt="英雄塔防" draggable="false"/> : ENGLISH_LOGO ? <img src={ENGLISH_LOGO} alt="Hero Towers" draggable="false"/> : <span>Hero Towers</span>}</h1>
      <div className="subtitle">{zh ? '烽火之誓' : 'Oath of the Beacons'}</div>
      <nav aria-label={zh ? '主菜单' : 'Main menu'}>
        {(['story', 'endless', 'saves'] as const).map((kind, i) =>
          <button key={kind} className="menu-option" onClick={() => go(i === 0 ?
            (Object.keys(readCleared()).length ? 'map' : 'intro') : i === 1 ? 'endless' : 'saves')}>
            <span><Emblem kind={kind}/><b>{(zh ? ['故事模式','无尽模式','读取存档'] : ['Story mode','Endless mode','Load game'])[i]}</b>
              <svg className="arrow" aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path d="m5 3 14 9-14 9 6-9Z"/></svg></span>
          </button>)}
      </nav>
      <div className="home-collections">
        <button className="hall-link" onClick={() => go('hall')} aria-label={zh ? '成就殿' : 'Hall of Achievements'}>
          <Trophy/><b>{zh ? '成就殿' : 'Achievements'}</b><span>{earned} / {ACHIEVEMENTS.length}</span>
          {pending > 0 && <strong className="reward-badge" title={zh?'待领取奖励':'Unclaimed rewards'}>{pending}</strong>}
        </button>
        <button className="hall-link book-link" onClick={() => go('bosses')} aria-label={zh ? '首领图鉴' : 'Boss Codex'}>
          <BookSeal/><b>{zh ? '首领图鉴' : 'Boss Codex'}</b><span>{seen} / {BOSS_ENTRIES.length}</span>
        </button>
      </div>
    </section>
  </>
}

function Game() {
  const [locale, setLocale] = useState(language)
  const zh = locale === 'zh'
  const [page, setPage] = useState<Page>(() => location.hash === '#bosses' ? 'bosses' : 'home')
  const fromMiniGames = new URLSearchParams(location.search).get('from') === 'minigames'
  const [journal, setJournal] = useState(() => reconcileJournal(campaignProof()))
  const [battle, setBattle] = useState<Battle | null>(null)
  const [mapQuest, setMapQuest] = useState<Quest>()
  const [paused, setPaused] = useState(false)
  const [pending, setPending] = useState<Battle | null>(null)
  const [error, setError] = useState(false)
  /** How far a stored battle has been played back; null when none is being loaded. */
  const [loading, setLoading] = useState<{ wave: number; waves: number; part: number } | null>(null)
  const loader = useRef(0)
  const busy = !!loading
  const stopLoading = useCallback(() => { clearTimeout(loader.current); setLoading(null) }, [])
  const [setup, change] = useState<Setup>(() => ({seed:roll(), biome:'random', lanes:'random', difficulty:'normal'}))
  const [last, setLast] = useState(false)
  useEffect(() => setLast(!!battle?.resume && battle.resume.wave >= battle.resume.waveCount), [battle])
  const onWave = useCallback((boss?: 1 | 2 | 3) => { if (boss) warnBoss(); setLast(boss === 3) }, [])
  const music = useScore(battle && { late: (battle.level ?? 0) > LEVEL_COUNT / 2, last }, paused)
  const effects = useEffects(!!battle, paused)
  const musicButton = <AudioButton music zh={zh} control={music}/>
  useEffect(() => {
    document.documentElement.lang = zh ? 'zh-CN' : 'en'
    document.title = zh ? '英雄塔防 · 烽火之誓' : 'Hero Towers · Oath of the Beacons'
    try { localStorage.setItem('hero-towers:locale', locale) } catch { /* Session only. */ }
  }, [locale, zh])

  function go(to: Page) {
    if (to === 'home' || to === 'hall' || to === 'bosses') setJournal(reconcileJournal(campaignProof()))
    if (to === 'endless' && page === 'home' && !battle) change(prev => ({...prev, seed:roll()}))
    if (to === 'map') setMapQuest(battle?.quest)
    setBattle(null)
    setPaused(false)
    setError(false)
    setPage(to)
  }
  useEffect(() => {
    if (battle) return
    function key(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      if (busy) stopLoading()
      else if (pending) setPending(null)
      else go('home')
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [battle, pending, busy, stopLoading])
  function enter(next: Battle) {
    if (next.quest && !questUnlocked(next.quest, readCleared())) return
    const slot = readSlot(next.quest ? 'quest' : next.endless ? 'endless' : 'story')
    if (slot) setPending(next)
    else setBattle(next)
  }
  function load({battle:b, auto}: Slot) {
    setError(false)
    setLoading({wave:0, waves:b.wave, part:0})
    // A battle is brought back by playing its commands again, which takes seconds for a long one. Doing that in short
    // turns leaves the page free to show how far it has got, and to stop.
    let replay: ReturnType<typeof replayCheckpoint> | undefined
    const work = () => {
      try {
        const quest = QUESTS.find(q => q.id === b.questId)
        if (b.questId && (!quest || !questUnlocked(quest, readCleared()))) throw new Error('This quest is still locked')
        replay ??= replayCheckpoint(checkpointLevel(b), b)
        const until = performance.now() + 40
        let step = replay.next()
        while (!step.done && performance.now() < until) step = replay.next()
        if (!step.done) {
          setLoading({...step.value, waves:b.wave})
          loader.current = window.setTimeout(work)
          return
        }
        const resume = step.value
        if (!resume) throw new Error('This save does not lead back to the stored battle')
        if (b.rules === undefined && !b.runId) resume.record?.commit(undefined, Date.now(), true)
        if (b.endless) change({...b.endless, difficulty:b.difficulty})
        setBattle({level:b.endless || quest ? undefined : b.level, quest, endless:b.endless, difficulty:b.difficulty, resume, auto})
        setPaused(true)
      } catch { setError(true) }
      setLoading(null)
    }
    loader.current = window.setTimeout(work, 30)
  }

  // The next chapter opens on the map, where its place and its story are told.
  const on = battle?.level && battle.level % CHAPTER_SIZE ? battle.level + 1 : 0
  if (battle) return <HeroTowers key={battle.level ?? 'other'} locale={locale} level={battle.level} onComplete={() => {
    const stage = stages.find(s => s.scenario === battle.level)
    if (stage) recordMiniGameWin(stage.id)
  }}
    adventure={{...battle, musicButton, onPause:setPaused, onWave, exit:go, next: on ? () => { setPaused(false); setBattle({level:on, difficulty:battle.difficulty}) } : undefined}} />

  return <main className="game" data-page={page} onClickCapture={event => {
    if ((event.target as Element).closest('button:not(.round)')) playGameSound('activate')
  }}>
    <div className="painting" aria-hidden="true" data-portrait={PORTRAIT ? true : undefined} style={PORTRAIT ? {'--portrait':`url(${PORTRAIT})`} as CSSProperties : undefined}/>
    <div className="screen" inert={!!pending || busy}>
      <header className="toolbar">
        {page !== 'home' && <button className="back" onClick={() => go('home')}>‹ <span>{zh ? '主菜单' : 'Main menu'}</span></button>}
        <div className="tools">
          <button className="round" aria-label={zh ? 'English' : '中文'} onClick={() => setLocale(zh ? 'en' : 'zh')}>{zh ? 'EN' : '中'}</button>
          {musicButton}
          <AudioButton zh={zh} control={effects}/>
          {document.fullscreenEnabled && <button className="round" title={zh ? '切换全屏' : 'Toggle fullscreen'} aria-label={zh ? '切换全屏' : 'Toggle fullscreen'}
            onClick={() => void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
              <path d="M4 10V4h6m4 0h6v6M4 14v6h6m4 0h6v-6"/></svg>
          </button>}
        </div>
      </header>
      {page === 'home' && fromMiniGames && <a className="back arcade-return" aria-label={zh ? '返回小游戏' : 'Back to mini-games'} href="../../index.html#minigames/full">
        ‹ <span>{zh ? '返回小游戏' : 'Back to mini-games'}</span>
      </a>}
      {page === 'home' && <Home go={go} zh={zh} earned={Object.keys(journal.unlocked).length} seen={encounteredBosses(journal).size}/>}
      {page === 'bosses' && <BossBook locale={locale} seen={encounteredBosses(journal)} openStory={() => go('map')}/>}

      {page === 'hall' && <Hall locale={locale} journal={journal}/>}
      {(page === 'intro' || page === 'ending') && <section className="tale frame">
        <small className="kicker">{page === 'intro' ? (zh ? '序章' : 'Prologue') : (zh ? '终章' : 'Epilogue')}</small>
        <h2>{page === 'intro' ? (zh ? '河对岸的灯' : 'A Light Across the River') : (zh ? '我在这儿' : 'I’m Here')}</h2>
        <p>{(page === 'intro' ? PROLOGUE : EPILOGUE)[locale]}</p>
        <button className="action" onClick={() => go('map')}>{zh ? '打开大地图' : 'World map'}</button>
      </section>}
      {page === 'map' && <Atlas locale={locale} start={level => enter({level})} read={go}
        initialQuest={mapQuest} deploy={quest => enter({quest})}/>}
      {page === 'endless' && <Endless locale={locale} options={setup} change={change}
        start={() => enter({endless:{biome:setup.biome, lanes:setup.lanes, seed:setup.seed}, difficulty:setup.difficulty})}/>}
      {page === 'saves' && <SaveList locale={locale} load={load} showMap={() => go('map')}/>}
      {error && <div className="load-error" role="alert">{zh ? '该存档无法还原。原存档已保留。' : 'Cannot restore this battle. The save has been kept.'}</div>}
    </div>
    {pending && <div className="shade"><section className="frame replace" role="dialog" aria-modal="true">
      <h2>{zh ? '已有战场存档' : 'Saved battle'}</h2>
      <p>{pending.quest ? (zh ? '支线和挑战共用一个战场存档。开始布防会覆盖上次的任务战场，主线和无尽存档会保留。' :
        'Quests and trials share a save. Deploying replaces that battle. Story and endless saves are kept.')
        : zh ? '开始布防后会覆盖此模式的旧战场。已通关的关卡和星级将保留。' :
        'Starting your defense replaces the previous battle in this mode. Cleared levels and stars are kept.'}</p>
      <button className="action" onClick={() => {setBattle(pending); setPending(null)}}>{zh ? '开始新战斗' : 'New battle'}</button>
      <div className="footlinks"><button onClick={() => {setPending(null); go('saves')}}>{zh ? '读取存档' : 'Load game'}</button>
        <button autoFocus onClick={() => setPending(null)}>{zh ? '取消' : 'Cancel'}</button></div>
    </section></div>}
    {loading && <div className="shade"><section className="frame replace restore" role="dialog" aria-modal="true" aria-labelledby="restore-title">
      <h2 id="restore-title">{zh ? '正在还原战场' : 'Restoring the battlefield'}</h2>
      <progress value={loading.part} aria-labelledby="restore-title"/>
      <p>{!loading.wave ? (zh ? '正在按战报重演这场战斗…' : 'Playing the battle back from its log…')
        : zh ? `正在按战报重演：第 ${loading.wave} 波，存档停在第 ${loading.waves} 波` : `Playing the battle back from its log: wave ${loading.wave}, saved in wave ${loading.waves}`}</p>
      <div className="footlinks"><button autoFocus onClick={stopLoading}>{zh ? '取消' : 'Cancel'}</button></div>
    </section></div>}
  </main>
}
createRoot(document.getElementById('root')!).render(<Game/>)
