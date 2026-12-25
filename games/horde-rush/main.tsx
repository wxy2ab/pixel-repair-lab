import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import type { Locale } from '../../src/shared/types'
import { gameSoundEnabled, playGameSound, subscribeChallengeSound, toggleChallengeSound } from '../../src/web/challengeSound'
import { Glyph } from '../../src/web/minigames/horde-rush/icons'
import { GRADES, asGrade, type Grade, type Marks } from '../../src/web/minigames/horde-rush/grades'
import type { LevelDef } from '../../src/web/minigames/horde-rush/levels'
import { StarSign, Stars } from '../../src/web/minigames/horde-rush/stars'
import { StandaloneBattle, deleteSave, listSaves, type SaveInfo, type Slot, type Result } from './battle'
import { readAchievements, type Achievement, type AchievementBook } from './achievements'
import { chapters, endless, missions, type Mission, type EndlessOptions } from './campaign'
import { Atlas, frontier } from './atlas'
import { battleFor, stopAt, isTrial, trials } from './trials'
import { marksAt } from './reports'
import { Codex, BOSS_COUNT, seenBosses } from './codex'
import { pendingRewards } from './rewards'
import { FieldGuide } from './defenders'
import { Siege, Scout, freshSeed } from './siege'
import { Hall } from './hall'
import { Banner, Icon, Medal } from './seals'
import { useScore } from './music'
import logo from './art/logo.webp'
import './menu.css'
import './atlas.css'

const offline = location.protocol === 'file:'
const search = new URLSearchParams(location.search)
const prefix = 'horde-rush:' + (offline ? 'offline' : 'web') + ':'
function read(key: string) {
  try { return localStorage.getItem(prefix + key) } catch { return null }
}
function write(key: string, value: string) {
  try { localStorage.setItem(prefix + key, value) }
  catch { window.dispatchEvent(new Event('horde-rush-storage-error')) }
}
const screens = {story:['故事模式','Story mode'],endless:['无尽模式','Endless mode'],saves:['读取存档','Load game'],hall:['成就殿堂','Hall of achievements'],codex:['首领图鉴','Boss Codex']}
const slots = {story:['主线','Main story'], side:['支线与挑战','Side quest / Trial'], endless:['无尽','Endless']}
type Screen = 'home' | keyof typeof screens
interface Entry { slot: Slot; def: LevelDef; options?: EndlessOptions; resume: boolean }
type Dialog = { kind: 'preferences' } | { kind: 'replace'; entry: Entry; old: SaveInfo } | { kind: 'delete'; old: SaveInfo }
  | { kind: 'scout'; def: LevelDef }
  | { kind: 'story'; stop: Mission; result?: Result }

function Popup({ children, close }: {children: ReactNode; close():void}) {
  const box = useRef<HTMLDialogElement>(null)
  useEffect(() => { const el = box.current!; el.showModal(); return () => el.close() }, [])
  return <dialog className="panel popup" ref={box} onCancel={e=>{e.preventDefault();close()}}>
    <button className="dismiss coin" aria-label={document.documentElement.lang.startsWith('zh') ? '关闭' : 'Close'} onClick={close}><Glyph name="close"/></button>
    {children}
  </dialog>
}

function Firelight() {
  return <div className="firelight" aria-hidden="true">
    {Array.from({length:54},(_,i) => <i key={i} style={{left:((i*37)%101)+'%', bottom:(i*19%44-10)+'%',
      animationDuration: (4+(i*29%8))+'s',animationDelay: -(i*3.77%9)+'s'}}/>)}
    {[0,1,2,3,4].map(i=><b key={i} style={{left:(32+i*7)+'%', animationDelay:(-1.4*i)+'s'}}/>)}
  </div>
}
const rank = (s: SaveInfo, lang: Locale) => GRADES[s.grade ?? 0].name[lang]
/** Every star won, and how many of them on the two harder difficulties. */
function Counter({book,trial}: {book: AchievementBook; trial: boolean}) {
  const all = (trial ? trials : missions).map(m=>marksAt(book,m.id)), sum = (pick: (m: Marks) => number) => all.reduce((n,m)=>n+pick(m),0)
  return <span className="map-counter">★ {sum(m=>Math.max(...m))} / {all.length*3}{([1,2] as const).map(g=>{const n = sum(m=>m[g]); return n > 0 && <span key={g} title={GRADES[g].name.zh + ' / ' + GRADES[g].name.en}><StarSign grade={g}/> {n}</span>})}</span>
}
const localTime = (lang: Locale, at: number) => new Date(at).toLocaleString(lang === 'zh' ? 'zh-CN' : 'en-GB')
function App() {
  const [lang, language] = useState<Locale>(() => (search.get('lang') || read('lang')) === 'en' ? 'en' : 'zh')
  const zh = lang === 'zh', i = zh ? 0 : 1
  const [screen, go] = useState<Screen>('home')
  const [dialog, ask] = useState<Dialog>()
  const [book, refresh] = useState(readAchievements)
  const [flag, standard] = useState(() => Number(read('banner')) || 0)
  const [stage, select] = useState(() => frontier(book))
  const [grade, remember] = useState<Grade>(() => asGrade(Number(read('grade'))))
  const harder = (g: Grade) => {remember(g);write('grade',String(g))}
  const [saves, update] = useState<SaveInfo[]>([])
  const [loaded, ready] = useState(false)
  const [error, warn] = useState(false)
  const [entry, launch] = useState<Entry>()
  const [options, choose] = useState<EndlessOptions>(() => ({seed:freshSeed(),difficulty:'normal'}))
  const [music, setMusic] = useState(() => read('music') !== 'off')
  const [quiet, reduce] = useState(() => read('motion') === 'off' || (!read('motion') && matchMedia('(prefers-reduced-motion: reduce)').matches))
  const sound = useSyncExternalStore(subscribeChallengeSound, gameSoundEnabled)
  const [paused, pause] = useState(false), [boss, danger] = useState(false)
  const [awards, queue] = useState<Achievement[]>([])
  const toast = awards[0]
  const banner = book.stars[flag] ? flag : 0
  const equip = (n: number) => {standard(n); write('banner',String(n)); playGameSound('upgrade')}
  const toggleMusic = () => {setMusic(!music);write('music',music ? 'off' : 'on')}
  const home = screen === 'home'
  const pending = home ? pendingRewards(book) : 0
  const find = (slot: Slot) => saves.find(s=>s.slot === slot)
  const saved = find(stopAt(stage).side ? 'side' : 'story')
  useScore(!entry ? 'road' : boss ? 'boss' : 'guard', music, !!entry && paused)
  useEffect(() => {
    document.documentElement.lang = zh ? 'zh-CN' : 'en'
    document.title = zh ? '军团塔防 · 烽火归途' : 'Legion TD · Road of Embers'
  },[zh])
  useEffect(() => {
    if (entry) return
    let cancelled = false
    refresh(readAchievements())
    void listSaves().then(rows => {if (!cancelled) update(rows)}).catch(() => warn(true)).finally(() => {if (!cancelled) ready(true)})
    return () => {cancelled = true}
  },[entry])
  useEffect(() => {
    const fail = () => warn(true)
    const add = (event: Event) => queue(q=>[...q,(event as CustomEvent<Achievement>).detail])
    window.addEventListener('horde-rush-achievement',add)
    window.addEventListener('horde-rush-storage-error',fail)
    return () => {
      window.removeEventListener('horde-rush-achievement',add)
      window.removeEventListener('horde-rush-storage-error',fail)
    }
  },[])
  useEffect(() => {
    if (!toast) return
    playGameSound('upgrade')
    const timer = setTimeout(() => queue(q=>q.slice(1)),2750)
    return () => clearTimeout(timer)
  },[toast])
  useEffect(() => {
    if (entry || dialog) return
    function back(e: KeyboardEvent) { if (e.key === 'Escape') go('home') }
    window.addEventListener('keydown',back)
    return () => window.removeEventListener('keydown',back)
  },[entry,dialog])
  function open(screen: Screen) {
    if (screen === 'story') select(frontier(book))
    if (screen === 'endless') choose({seed:freshSeed(),difficulty:options.difficulty})
    go(screen)
  }
  function deploy(next: Entry) {
    // Do not race the initial save index when storage is slow.
    if (!loaded) {
      void listSaves().then(rows => {
        const old = rows.find(s=>s.slot === next.slot)
        if (!next.resume && old) ask({kind:'replace',entry:next,old})
        else launch(next)
      }).catch(()=>{warn(true);launch(next)})
      return
    }
    const old = find(next.slot)
    if (!next.resume && old) return ask({kind:'replace',entry:next,old})
    launch(next)
  }
  function resume(s: SaveInfo) {
    try {
      if (s.slot === 'endless') {
        if (!s.endless) throw Error()
        const savedOptions = {...s.endless, rules:s.endless.rules ?? 1}
        choose({...savedOptions,rules:3})
        deploy({slot:s.slot,def:endless(savedOptions),options:savedOptions,resume:true})
      } else {
        select(s.level)
        deploy({slot:s.slot,def:battleFor(s.level,s.grade),resume:true})
      }
    } catch { warn(true) }
  }
  function leave(result?: Result) {
    const b = readAchievements()
    refresh(b); ready(false)
    go(entry?.slot === 'endless' ? 'home' : 'story')
    if (result?.won && entry && entry.slot !== 'endless') {
      const stop = stopAt(entry.def.id)
      ask({kind:'story',stop,result})
    }
    launch(undefined)
  }
  function dismiss() {
    if (dialog?.kind === 'story' && dialog.result && !dialog.stop.side) select(frontier(book))
    ask(undefined)
  }
  const offlineAdvice = zh ? '离线存档保存在本机。请使用同一浏览器和文件位置，清除浏览数据可能丢失进度。' :
    'Keep this file in the same location and use the same browser. Clearing site data can erase offline progress.'
  return <>
    {entry ? <StandaloneBattle {...entry} locale={lang} music={music} onMusic={toggleMusic} onPause={pause} onBoss={danger}
      banner={<Banner id={banner}/>} onExit={() => leave()} onFinish={leave}/> :
    <main className={'rush-ui ' + (home ? 'home' : 'interior') + (quiet ? ' still' : '')} data-screen={screen}
      onClickCapture={e=>{if ((e.target as HTMLElement).closest('button')) playGameSound('action')}}>
      <header className="rush-nav">
        {!home ? <><button className="coin" aria-label={zh ? '返回主菜单' : 'Main menu'} onClick={() => go('home')}><Glyph name="back"/></button><h1>{screens[screen][i]}</h1></> :
          !offline && search.get('from') === 'minigames' && <a className="plain" href="../../#minigames/full"><Glyph name="back"/>{zh ? '返回小游戏' : 'Back to mini games'}</a>}
        <div className="space"/>
        {screen === 'story' && <Counter book={book} trial={isTrial(stage)}/>}
        {home && <button className="coin quick-music" aria-label={zh ? '音乐' : 'Music'} aria-pressed={music} onClick={toggleMusic}><Icon name="music" size={21}/></button>}
        {document.fullscreenEnabled && <button className="coin expand" aria-label={zh ? '全屏' : 'Fullscreen'} onClick={()=>{
          void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(()=>{})
        }}><Icon name="expand" size={21}/></button>}
        <button className="coin" aria-label={zh ? '设置' : 'Settings'} onClick={()=>ask({kind:'preferences'})}><Icon name="menu" size={23}/></button>
      </header>
      {home && <>
        {!quiet && <Firelight/>}
        <div className="rush-title">
          <h1>{zh ? <img src={logo} alt="军团塔防"/> : 'Legion TD'}</h1>
          <div className="subtitle">{zh ? '烽火归途' : 'Road of Embers'}</div>
          <nav>{(['story','endless','saves'] as const).map(k=><button key={k} data-menu={k} onClick={()=>open(k)}>
            <span><Icon name={k} size={32}/>{screens[k][i]}<Icon name="next" size={19}/></span></button>)}</nav>
          <div className="home-records">
            <button className="honors" onClick={()=>open('hall')}>
              {banner ? <Banner id={banner}/> : <Icon name="hall" size={24}/>}
              {zh ? screens.hall[i] : 'Awards'} <small>{Object.keys(book.unlocked).length}/100</small>
              {pending > 0 && <b aria-label={zh?'有待领奖励':'Rewards ready'}>{pending}</b>}
            </button>
            <button className="open-codex" onClick={()=>open('codex')}>
              <Glyph name="horde" size={24}/>{screens.codex[i]} <small>{seenBosses(book)}/{BOSS_COUNT}</small>
            </button>
          </div>
        </div>
      </>}
      {screen==='story' && <Atlas lang={lang} id={stage} book={book} flag={banner} select={select} saved={saved} resume={()=>saved && resume(saved)} last={grade} remember={harder}
        scout={def=>ask({kind:'scout',def})} read={stop=>ask({kind:'story',stop})} play={(id,g) => deploy({slot:stopAt(id).side ? 'side':'story',def:battleFor(id,g),resume:false})}/>}
      {screen==='endless' && <Siege lang={lang} scout={def=>ask({kind:'scout',def})} options={options} set={choose} book={book} play={def => deploy({slot:'endless',def,options,resume:false})}/>}
      {screen==='hall' && <Hall lang={lang} flag={banner} equip={equip} book={book} replay={v=>{choose({...v,rules:3});go('endless')}}/>}
      {screen==='codex' && <Codex lang={lang} book={book} locate={id=>{if (id){select(id);go('story')}else open('endless')}}/>}
      {screen==='saves' && <section className="panel saves">
        <p>{zh ? '每波开战自动保存。暂停可随时保存，读档后由你决定何时继续。' : 'Each wave saves automatically. Pause to save anytime. Restored games start paused.'}</p>
        {(Object.keys(slots) as Slot[]).map(k => {
          const s = find(k)
          return <article key={k} data-slot={k}>
            <Icon name={k==='side'?'saves':k} size={32}/>
            <div><small>{slots[k][i]}</small>
              <h3>{s ? s.title[lang] + (s.endless ? ' #' + s.endless.seed : '') : !loaded ? '…' : zh ? '暂无存档' : 'Empty slot'}</h3>
              {s && <small>{s.endless ? '' : rank(s,lang) + ' · '}{zh ? '第 ' + s.wave + ' 波 · 核心 ' : 'Wave ' + s.wave + ' · Core '}{Math.ceil(s.core)}/{s.coreMax} · {localTime(lang,s.at)}</small>}
            </div>
            {s && <><button className="plain" onClick={()=>resume(s)}>{zh ? '继续' : 'Resume'}</button>
              <button className="remove" aria-label={zh ? '删除存档' : 'Delete save'} onClick={()=>ask({kind:'delete',old:s})}><Glyph name="close"/></button></>}
          </article>
        })}
        <small>{offline ? offlineAdvice : zh ? '网页版存档只在当前浏览器中可用，与单文件离线版各自保存。' : 'Web saves stay in this browser and are separate from the offline edition.'}</small>
      </section>}
      {dialog && <Popup close={dismiss}>
        {dialog.kind==='preferences' ? <>
          <h2>{zh ? '设置' : 'Settings'}</h2>
          <div className="segments">{(['zh','en'] as const).map(l => <button key={l} aria-pressed={l===lang} onClick={()=>{
            language(l);write('lang',l)
          }}>{l==='zh'?'简体中文':'English'}</button>)}</div>
          {([ [zh?'音乐':'Music', music,toggleMusic], [zh?'音效':'Effects',sound,toggleChallengeSound],
            [zh?'减弱菜单动效':'Reduce menu motion',quiet,()=>{reduce(!quiet);write('motion',quiet?'on':'off')}] ] as const).map(([label,state,action])=>
            <button key={label} className="option" role="switch" aria-checked={state} onClick={action}>{label}<i/></button>)}
          {offline && <p>{offlineAdvice}</p>}
        </> : dialog.kind==='scout' ? <>
          <h2>{dialog.def.title[lang]}</h2>
          <div className="scout-layout">
            <div className="preview"><Scout def={dialog.def}/><small><b>▼</b> {zh ? '敌军入口' : 'Gates'}　　 <strong>◆</strong> {zh ? '核心' : 'Core'}</small></div>
            <FieldGuide lang={lang} def={dialog.def}/>
          </div>
        </> : dialog.kind==='story' ? <>
          <div className="eyebrow">{dialog.result ? isTrial(dialog.stop.id) && dialog.result.goldUsed ? (zh ? '彩蛋金币 · 不计挑战星级' : 'Bonus gold · Unranked') :
            <><span className="won-on">{GRADES[dialog.result.grade].name[lang]}</span><Stars n={dialog.result.stars} grade={dialog.result.grade} locale={lang}/></> : zh ? '战役回顾' : 'Chronicle'}</div>
          <h2>{dialog.stop.title[lang]}</h2>
          {!dialog.result && <p>{dialog.stop.intro[lang]}</p>}
          <p>{dialog.stop.victory[lang]}</p>
          {dialog.stop.boss && <p className="ending">{chapters[dialog.stop.chapter-1].ending[lang]}</p>}
          {dialog.stop.id === 30 && <h3>{zh ? '烽火归途 · 全剧终' : 'Road of Embers · The End'}</h3>}
          {dialog.stop.reward && <button className="plain" onClick={()=>equip(dialog.stop.id)}><Banner id={dialog.stop.id}/>{dialog.stop.reward[lang]} · {banner===dialog.stop.id ? zh?'已装备':'Equipped' : zh?'装备':'Equip'}</button>}
          <button className="gold" onClick={dismiss}>{zh ? '返回大地图' : 'Campaign map'}</button>
        </> : <>
          <h2>{dialog.kind==='delete' ? zh?'删除这份存档？':'Delete this save?' : zh?'替换未完战场？':'Replace unfinished battle?'}</h2>
          <p>{dialog.old.title[lang]}{dialog.old.endless ? '' : ' · ' + rank(dialog.old,lang)} · {localTime(lang,dialog.old.at)}</p>
          <p>{zh ? '这个战场将无法继续。已通关的关卡、成就和战旗都会保留。' : 'This battle will no longer be playable. Completed stages, medals and banners are kept.'}</p>
          <button className="plain" onClick={dismiss}>{zh?'取消':'Cancel'}</button>
          <button className="gold" onClick={()=>{
            if (dialog.kind === 'replace') {launch(dialog.entry);dismiss()}
            else void deleteSave(dialog.old.slot).then(()=>{update(saves.filter(s=>s.slot!==dialog.old.slot));dismiss()}).catch(()=>warn(true))
          }}>{dialog.kind === 'delete' ? zh?'确认删除':'Delete' : zh?'开始新战斗':'Start new battle'}</button>
        </>}
      </Popup>}
    </main>}
    {error && <button className="rush-warning" onClick={()=>warn(false)}>{zh ? '本机存储不可用或存档读取失败。新进度可能无法保留。' : 'Local storage unavailable or save unreadable. New progress may not persist.'} ×</button>}
    {toast && <div role="status" className="rush-toast"><Medal category={toast.category} earned/><div>{zh?'成就解锁':'Achievement unlocked'}<strong>{toast.title[lang]}</strong></div></div>}
  </>
}

createRoot(document.getElementById('root')!).render(<App/>)
