import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { Locale } from '../../src/shared/types'
import { Icon } from '../../src/web/icons'
import { playGameSound, toggleChallengeSound } from '../../src/web/challengeSound'
import { recordMiniGameWin } from '../../src/web/minigames/MiniGameCampaign'
import { Match } from '../../src/web/minigames/dragon-claw/DragonClaw'
import { Glyph } from '../../src/web/minigames/dragon-claw/glyphs'
import { objectiveState } from '../../src/web/minigames/dragon-claw/campaign'
import { settleHonors, readBook } from '../../src/web/minigames/dragon-claw/honors'
import { readRegalia } from '../../src/web/minigames/dragon-claw/wardrobe'
import { readSave } from '../../src/web/minigames/dragon-claw/save'
import type { Side } from '../../src/web/minigames/dragon-claw/types'
import { Crest, Sky } from './Standard'
import { Page, Brief, Choose, Setup } from './Muster'
import { Atlas } from './Atlas'
import { Collection } from './Collection'
import { Saving, Saves, Rest, Review, type Result } from './Aftermath'
import { camp, Front, listSaves, mission, removeSave, storeSave, type Order, type Save } from './ledger'
import { useScore } from './score'
import './game.css'

const stages = Object.values(import.meta.glob<{scenario:number;id:string}>('../../levels/minigames/dragon-claw/*.json',{eager:true,import:'default'}))
const query = new URLSearchParams(location.search)
const optionsKey='dragon-claw:standalone:v1'
type Options = {locale:Locale;music:number;effects:number;calm:boolean;low:boolean;best:number}
function preferences():Options {
  const defaults:Options = { locale:'zh', music:48, effects:75, calm:matchMedia('(prefers-reduced-motion: reduce)').matches, low:false,best:0 }
  try { Object.assign(defaults, JSON.parse(localStorage.getItem(optionsKey)??'{}')) } catch { /* New visitor. */ }
  const lang=query.get('lang')
  if (lang==='en'||lang==='zh') defaults.locale=lang
  return defaults
}
type PageId = 'home'|'faction'|'map'|'brief'|'saves'|'hall'|'codex'|'settings'|'free'|'endless'|'play'|'review'|'camp'
function App(){
  const [prefs,setPrefs]=useState(preferences), {locale,calm,low}=prefs, zh=locale==='zh'
  const [page,go]=useState<PageId>('home'),[side,pick]=useState<Side>(0),[order,setOrder]=useState<Order>({n:1})
  const [front,setFront]=useState<Front>(),[runId,reset]=useState(0),[result,setResult]=useState<Result>()
  const [saves,update]=useState<Save[]>([]), [error,warn]=useState(false),[pending,confirm]=useState<boolean|null>(null)
  const [returnCamp,markCamp]=useState<Extract<Order,{run:unknown}>>()
  const [intense,clash]=useState(false)
  const audio=useScore(page==='play'?intense?'clash':'battle':page==='review'?result?.verdict.won?'won':'lost':
    page==='home'||page==='settings'?'title':'map',prefs.music,prefs.effects)
  const change=(patch:Partial<Options>)=>setPrefs(prev=>({...prev,...patch}))
  const home=()=>{go('home');setFront(undefined);setResult(undefined);markCamp(undefined)}
  const open=(o:Order)=>{setOrder(o);go('brief')}
  const problem=()=>warn(true)
  const start=(f:Front)=>{
    setFront(f);setOrder(f.order);pick(f.mission.spec.side)
    reset(n=>n+1);go('play');clash(f.mission.grand);setResult(undefined);confirm(null);markCamp(undefined)
  }
  const launch=(pilot:boolean)=>{
    const existing=saves.find(s=>s.slot===mission(order).mode)
    if(existing && pending===null && !(returnCamp && existing.kind==='camp')) {confirm(pilot);return}
    start(new Front(order,undefined,pilot))
  }
  const load=(save:Save)=>{
    try {
      if (save.version!==1) throw Error()
      if (save.kind==='camp') {setOrder(save.order);go('camp')}
      else start(new Front(save.order,save.snapshot))
    } catch {problem()}
  }
  const back=()=>{
    if (pending!==null) {confirm(null);return}
    if (page==='map') {go('faction');return}
    if (page==='brief'||page==='review') {
      if ('run' in order) {
        if(returnCamp) {setOrder(returnCamp);markCamp(undefined);go('camp')}
        else if(page==='review'&&result?.verdict.won) go('camp')
        else go('endless')
      } else if ('free' in order) go('free')
      else if(order.n<=5) go('faction')
      else {pick(mission(order).spec.side);go('map')}
      return
    }
    home()
  }
  useEffect(()=>{
    document.documentElement.lang=zh?'zh-CN':'en'
    document.title=zh?'龙爪军团 · 断流之誓':'Dragon Claw Legion · Oath of the Sundering'
    try {localStorage.setItem(optionsKey,JSON.stringify(prefs))} catch {problem()}
  },[prefs,zh])
  useEffect(()=>{
    let valid=true
    if(page!=='play') void listSaves().then(rows=>{if(valid)update(rows)}).catch(problem)
    if(page!=='play') document.querySelector('.dl-scroll')?.scrollTo(0,0)
    return ()=>{valid=false}
  },[page,order])
  useEffect(()=>{
    if(page!=='play' || !front || intense) return
    const id=window.setInterval(()=>{if(front.battle.time>300||front.battle.sides[0].count+front.battle.sides[1].count>600)clash(true)},2000)
    return ()=>clearInterval(id)
  },[front,intense,page])
  useEffect(()=>{
    const key=(e:KeyboardEvent)=>{if(e.key==='Escape'&&page!=='play'&&!document.fullscreenElement&&!e.defaultPrevented)back()}
    document.addEventListener('keydown',key)
    return ()=>document.removeEventListener('keydown',key)
  })
  if (front && page==='play') {
    const {spec,mode,general}=front.mission
    front.calm=calm;front.lowQuality=low;front.onError=problem
    front.status=l=><>{spec.n>=56&&<span className="dl-goal">{objectiveState(spec,front.battle).progress[l]}</span>}</>
    front.pause=resume=><Saving front={front} leave={home} resume={resume} locale={locale} restart={()=>start(new Front(order))}/>
    front.finish=verdict=>{
      const {n,side}=spec
      const stage=stages.find(s=>s.scenario===n)
      if(verdict.won&&stage)recordMiniGameWin(stage.id)
      const medals=settleHonors(front.journal,front.battle,{n,side,general:general.id,mode,round:'run' in order?order.run.round:0,
        assisted:front.assisted,won:verdict.won,stars:verdict.stars})
      if('run' in order&&verdict.won){
        const rest={...order,assisted:front.assisted}
        setOrder(rest)
        void storeSave(camp(rest)).catch(problem)
        if(!front.assisted) change({best:Math.max(prefs.best,order.run.round)})
      } else void removeSave(mode).catch(problem)
      setResult({front,medals,verdict});go('review')
    }
  }
  const after=()=>{
    if(!result?.verdict.won) return
    if('run' in order) return ()=>go('camp')
    if('n' in order&&order.n<=55&&![5,30,55].includes(order.n)) return ()=>open({n:order.n+1})
    if('n' in order&&order.n===5) return ()=>go('faction')
  }
  const first=readSave().levels, latest=saves.find(s=>!s.slot.startsWith('manual')&&s.version===1)
  const book=page==='home'?readBook():undefined
  const unclaimed=book?Object.keys(book.unlocked).filter(k=>!book.claimed[k]).length:0
  const title=page==='home'?readRegalia().title:undefined
  const nextLesson=[1,2,3,4,5].find(n=>!first[n])
  const screen=()=>void(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>{})
  return <main className="dl-root" data-page={page} data-calm={calm||undefined} onClick={e=>{
    if(page!=='play'&&(e.target as Element).closest('button'))playGameSound('activate')
  }}>
    {page==='home'&&<>
      <div className="dl-art">{!calm&&<Sky/>}</div>
      <aside className="dl-tools">
        <button onClick={()=>change({locale:zh?'en':'zh'})} aria-label={zh?'English':'中文'}>{zh?'EN':'中'}</button>
        <button aria-label={zh?'静音':'Mute'} aria-pressed={!audio} onClick={toggleChallengeSound}><Icon name={audio?'sound':'mute'}/></button>
        {document.fullscreenEnabled&&<button aria-label={zh?'切换全屏':'Fullscreen'} onClick={screen}><Icon name="fullscreen"/></button>}
      </aside>
      {query.get('from')==='minigames'&&<a className="dl-leave" href="../../index.html#minigames/full">‹ {zh?'返回小游戏':'Mini games'}</a>}
      <section className="dl-banner">
        <Crest/>
        <h1>{zh?'龙爪军团':<>Dragon Claw<br/>Legion</>}</h1>
        <div className="dl-sub">{zh?'断流之誓':'Oath of the Sundering'}</div>
        {title&&<strong style={{color:title.color}}>{title.name[locale]}</strong>}
        <nav>
          {latest&&<button className="dl-gold" onClick={()=>load(latest)}><Glyph name="play"/>{zh?'继续游戏':'Continue'}</button>}
          <button className={latest?'':'dl-gold'} onClick={()=>go('faction')}><Glyph name="flag"/>{zh?'故事战役':'Story campaign'}</button>
          <button onClick={()=>go('endless')}><Glyph name="swords"/>{zh?'无尽远征':'Endless expedition'}</button>
          <button onClick={()=>go('free')}><Glyph name="shield"/>{zh?'自由对战':'Free battle'}</button>
          <button onClick={()=>go('saves')}><Glyph name="clock"/>{zh?'读取存档':'Load game'}</button>
        </nav>
        {nextLesson&&<button className="dl-train" onClick={()=>open({n:nextLesson})}>{zh?'新兵训练':'Training'}　{nextLesson} / 5　›</button>}
      </section>
      <div className="dl-links">
        <button onClick={()=>go('hall')}><Glyph name="order" size={26}/>{zh?'成就殿':'Honors'}{unclaimed>0&&<em>{unclaimed}</em>}</button>
        <button onClick={()=>go('codex')}><Glyph name="book" size={25}/>{zh?'军团图鉴':'Legion codex'}</button>
        <button onClick={()=>go('settings')}><Icon name="settings" size={25}/>{zh?'设置':'Settings'}</button>
      </div>
    </>}
    {page==='settings'&&<Page title={zh?'游戏设置':'Settings'} locale={locale} back={home}><div className="dl-box dl-form dl-settings">
      <label>{zh?'语言':'Language'}<button className="dl-plain" onClick={()=>change({locale:zh?'en':'zh'})}>{zh?'English':'中文'}</button></label>
      <label>{zh?'静音':'Mute all'}<input type="checkbox" checked={!audio} onChange={toggleChallengeSound}/></label>
      {(['music','effects'] as const).map((name,i)=><label key={name}>{i?zh?'战斗音效':'Effects':zh?'音乐':'Music'}　{prefs[name]}%
        <input type="range" min="0" max="100" value={prefs[name]} onChange={e=>change({[name]:+e.target.value})}/></label>)}
      <label>{zh?'降低画质':'Low graphics'}<input type="checkbox" checked={low} onChange={()=>change({low:!low})}/></label>
      <label>{zh?'减弱动态':'Reduce motion'}<input type="checkbox" checked={calm} onChange={()=>change({calm:!calm})}/></label>
      <p>{zh?'空格暂停，G 切换托管，A 自动维修，F 倍速，C 查看科技。双指缩放，拖动平移。':'Space pauses. G toggles pilot, A repairs, F speed, C technology. Pinch to zoom and drag to pan.'}</p>
    </div></Page>}
    {page==='faction'&&<Choose locale={locale} select={open} back={home} pick={s=>{pick(s);go('map')}}/>}
    {page==='map'&&<Atlas locale={locale} side={side} back={back} select={n=>open({n})}
      initial={'n' in order&&order.n>5&&mission(order).spec.side===side?order.n:undefined}/>}
    {page==='saves'&&<Saves locale={locale} saves={saves} load={load} back={home}/>}
    {(page==='hall'||page==='codex')&&<Collection page={page} locale={locale} back={home} calm={calm}/>}
    {(page==='free'||page==='endless')&&<Setup locale={locale} back={home} select={open} endless={page==='endless'} initial={order} best={prefs.best}/>}
    {page==='brief'&&<Brief locale={locale} order={order} back={back} play={launch}/>}
    {page==='play'&&front&&<Match key={runId} locale={locale} spec={front.mission.spec} seed={front.mission.spec.seed} link={front} started onStart={()=>{}} onAgain={()=>start(new Front(order))}/>}
    {page==='review'&&result&&<Review result={result} locale={locale} home={home} back={back} retry={()=>open(order)} next={after()}/>}
    {page==='camp'&&'run' in order&&<Rest locale={locale} order={order} back={home} next={o=>{markCamp(order);open(o)}}/>}
    {pending!==null&&<div className="dl-overlay"><div role="dialog" aria-modal="true" className="dl-box"><p>{zh?'这场战斗会替换同一模式的自动存档。手动存档与星级会保留。':'This replaces the autosave for this mode. Manual saves and stars stay.'}</p>
      <div className="dl-actions"><button className="dl-plain" autoFocus onClick={()=>confirm(null)}>{zh?'取消':'Cancel'}</button>
      <button className="dl-gold" onClick={()=>launch(pending)}>{zh?'确认开战':'Start new battle'}</button></div></div></div>}
    {error&&<button className="dl-error" role="alert" onClick={()=>warn(false)}>{zh?'无法读写存档，请检查浏览器存储权限。':'Save unavailable. Check browser storage.'} ×</button>}
  </main>
}
createRoot(document.getElementById('root')!).render(<App/>)
