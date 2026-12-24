import React, { Component, useEffect, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import FireflyGlen from '../../src/web/minigames/firefly-glen/FireflyGlen'
import { CHAPTERS, freeSetup } from '../../src/web/minigames/firefly-glen/chapters'
import { createGlen, dayOf, hourOf, seasonOf, tellEntry, type Glen } from '../../src/web/minigames/firefly-glen/glen'
import { SEASONS, type Locale } from '../../src/web/minigames/firefly-glen/words'
import { Icon, type IconName } from '../../src/web/minigames/firefly-glen/icons'
import { clock } from '../../src/web/minigames/firefly-glen/postcard'
import type { Finish } from '../../src/web/minigames/firefly-glen/save'
import type { WindowTools } from '../../src/web/minigames/firefly-glen/notebook'
import { Archives, StorageWarning } from './Archives'
import { activateSlot, advanceSlot, keep, listSlots, newSlot, readKept, type Slot } from './archive'
import { adoptStory, afterStory, continueStory, memories, observeStory, personId, revisitBench, startStory } from './story'
import { Dusk } from './Dusk'
import { Guide } from './Guide'
import { Sheet, label } from './Shell'
import { Bookcase } from './Bookcase'
import { Keepsake, Watch } from './Keepsake'
import { events, notebook, photograph } from './stamps'
import samples from './sounds.wav?url'
import './game.css'

const query = new URLSearchParams(location.search)
const preferenceKey = 'firefly-glen:window:1'
const homeName = { zh: '萤谷小镇', en: 'Firefly Glen' }
const subtitle = { zh: '风来的那天', en: 'The Day the Wind Came' }
function load() {
  let p
  try { p = JSON.parse(localStorage.getItem(preferenceKey) || '{}') } catch {}
  const vol = (v: unknown) => typeof v === 'number' && v >= 0 && v <= 1 ? v : .8
  const lang = query.get('lang') ?? p?.locale
  return { locale: (lang === 'en' ? 'en' : 'zh') as Locale,
    calm: typeof p?.calm === 'boolean' ? p.calm : matchMedia('(prefers-reduced-motion: reduce)').matches,
    still: !!p?.still, mix: { music: vol(p?.mix?.music), air: vol(p?.mix?.air), effects: vol(p?.mix?.effects) } }
}
function describe(g: Glen, l: Locale) {
  const day = dayOf(g)
  return [g.chapter ? label(g.chapter,l) : l==='zh' ? '无尽小镇' : 'Endless town', SEASONS[seasonOf(g)][l],l==='zh'?'第 '+day+' 天':'Day '+day,clock(hourOf(g))].join(' · ')
}
function PageLine({g,l}:{g:Glen;l:Locale}) {
  const [open,show]=useState(g.t - g.t0 < 95)
  useEffect(()=>{
    const handle=window.setTimeout(()=>show(false),11500)
    return ()=>window.clearTimeout(handle)
  },[])
  if(!open) return null
  const c=CHAPTERS[g.chapter-1]
  return <button className="wind-intro" onClick={()=>show(false)}>
    <small>{label(g.chapter,l)} · {c.title[l]}</small>{c.open[0][l]}
  </button>
}
// The title has no live town yet. Apply a memory's destination after the stage has framed its first view.
type Visit = (tools: WindowTools) => void
function Arrival({w,route}:{w:WindowTools;route:{current:Visit|undefined}}) {
  useEffect(()=>{
    if (!w.ready || !w.stage || !route.current) return
    const task = requestAnimationFrame(()=>{
      const visit = route.current
      route.current = undefined
      visit?.(w)
    })
    return ()=>cancelAnimationFrame(task)
  },[w.ready,w.stage,route])
  return null
}
type Page = ''|'book'|'archive'|'options'|'memories'|'new'|'menu'|'after'|'restart'
function Game() {
  const [prefs, set] = useState(load), [page, panel] = useState<Page>(''), [active, setActive] = useState<Slot>()
  const [slots, shelve] = useState<Slot[]>(), [quality, finish] = useState<Finish>(()=>readKept().finish)
  const [name, rename] = useState(''), [busy, wait] = useState(false), [error, report] = useState(false)
  const route = useRef<Visit | undefined>(undefined)
  const [bookYear, revisit] = useState(-1)
  const entering = useRef(false), latest = useRef<WindowTools | null>(null)
  const l = prefs.locale, zh = l==='zh', t = (a:string,b:string) => zh?a:b
  const recent = slots?.find(s=>s.mode!=='classic'), story = slots?.find(s=>s.mode==='story')
  const g = active?.g, latestLine = recent?.g.log.at(-1)
  useEffect(()=>{
    document.documentElement.lang=zh?'zh-CN':'en'
    document.title = homeName[l]+' · '+subtitle[l]
    document.body.dataset.calm=String(prefs.calm)
    try { localStorage.setItem(preferenceKey, JSON.stringify(prefs)) } catch {}
  },[prefs])
  useEffect(()=>{ if (!active) { void listSlots().then(shelve); finish(readKept().finish) } },[active,page])
  function open(s:Slot, visit?: Visit) {
    route.current=visit
    revisit(-1)
    activateSlot(s)
    if(s.mode!=='classic'){ adoptStory(s.g); s.g.corners ??= {} }
    notebook(s.g)
    latest.current=null; setActive(s); panel(''); rename('')
  }
  async function launch(task:()=>Promise<Slot>) {
    if(entering.current) return
    entering.current = true; wait(true)
    try { open(await task()) } catch { report(true) }
    finally { entering.current = false; wait(false) }
  }
  const create = (n:number, classic=false) => launch(()=>newSlot(classic?'classic':'story',classic ? createGlen(CHAPTERS[n-1].setup) : startStory(n)))
  const back = () => { latest.current?.save(); setActive(undefined); shelve(undefined); latest.current=null; panel('') }
  const close = () => { panel(''); rename(''); revisit(-1) }
  const next = () => {
    if(!active || !g?.won) return
    if(active.mode==='classic') { if(g.chapter === 50) back(); else void create(g.chapter+1,true); return }
    if(g.chapter===50) { panel('after'); return }
    void launch(()=>advanceSlot(active,continueStory(g)))
  }
  const changeQuality = (q: Finish) => { keep({finish:q,settled:''}); finish(q) }
  const quitLink = location.protocol!=='file:' && query.get('from')==='minigames'
  const tools = (w:WindowTools) => {
    latest.current=w
    if(w.watch) return <Watch tools={w} menu={()=>panel('memories')} />
    if(w.tab || w.phase==='end') return null
    return <>
      <Arrival w={w} route={route}/>
      <button className="wind-hud" aria-label={t('小镇菜单','Town menu')} onClick={()=>panel('menu')}><Icon name="breeze" size={23}/><span>{t('小镇','Town')}</span></button>
      {g && g.chapter>1 && !w.card && !w.aiming && w.ready && <PageLine g={g} l={l}/>}
      {g?.chapter===1 && active?.mode==='story' && w.ready && !page && <Guide tools={w}/>}
      {(w.card?.kind==='tree'|| w.card?.kind==='house' && w.card.id==='tower') &&
        <button className="wind-past" onClick={()=>panel('memories')}><Icon name="years" size={20}/>{t('往事','Memories')}</button>}
    </>
  }
  const options = <Sheet title={t('设置','Settings')} locale={l} close={close}>
    <div className="wind-settings">
      <label>语言 · Language<select value={l} onChange={e=>set({...prefs,locale:e.target.value as Locale})}><option value="zh">中文</option><option value="en">English</option></select></label>
      {!active && <label>{t('画质','Quality')}<select value={quality} onChange={e=>changeQuality(e.target.value as Finish)}>
        {['auto','high','mid','low'].map((q,i)=><option key={q} value={q}>{(zh?['自动','精致','均衡','流畅']:['Automatic','Fine','Balanced','Low'])[i]}</option>)}
      </select></label>}
      <label>{t('减少动态效果','Reduce motion')}<input type="checkbox" checked={prefs.calm} onChange={e=>set({...prefs,calm:e.target.checked})}/></label>
      <label>{t('固定标题镜头','Still title camera')}<input type="checkbox" checked={prefs.still} onChange={e=>set({...prefs,still:e.target.checked})}/></label>
      {(['air','music','effects'] as const).map((k,i)=><label key={k}>{(zh?['环境','音乐','音效']:['Ambience','Music','Effects'])[i]}
        <input type="range" min={0} max={1} step={.05} value={prefs.mix[k]} onChange={e=>set({...prefs,mix:{...prefs.mix,[k]:Number(e.target.value)}})}/>
        <output>{Math.round(100*prefs.mix[k])}%</output></label>)}
      <p>{t('小镇手册里还可以调整画质、声音总开关和神明跟随。','The town book has quality, master sound and spirit camera controls.')}</p>
      <button className="wind-main" onClick={close}>{t('好了','Done')}</button>
    </div></Sheet>
  const entry = (to:Page, icon:IconName, text:string) => <button onClick={()=>panel(to)}><Icon name={icon} size={21}/>{text}</button>
  const coda = () => g && memories(g).find(m=>m.chapter===g.chapter && m.key.startsWith('life:wind'))
  return <>
    {!active && <main className="wind-home">
      {page!=='book' && <Dusk calm={prefs.calm} still={prefs.still || !!page} locale={l} finish={quality}/>}
      <div className="wind-shade"/>
      <div className="wind-top">
        {quitLink && <a href="../../#minigames/full">‹　{t('完整游戏','Full Games')}</a>}
        <button aria-pressed={prefs.still} aria-label={t('固定标题镜头','Still title camera')} onClick={()=>set({...prefs,still:!prefs.still})}><Icon name={prefs.still?'play':'pause'} size={18}/></button>
        <button aria-pressed={quality==='low'} onClick={()=>changeQuality(quality==='low'?'auto':'low')}>{t('流畅','Low')}</button>
        <button aria-pressed={prefs.calm} onClick={()=>set({...prefs,calm:!prefs.calm})}>{t('减少动态','Reduce motion')}</button>
      </div>
      <div className="wind-title">
        <div className="wind-mark"><Icon name="breeze" size={26}/><span>{zh?'F I R E F L Y　 G L E N':'萤　谷　小　镇'}</span></div>
        <h1>{homeName[l]}<i/></h1>
        <div className="wind-strap">{subtitle[l]}</div>
        <div className="wind-line">{recent ? <><small>{recent.name && recent.name+' · '}{describe(recent.g,l)}</small>{latestLine && <p>{tellEntry(latestLine,l)}</p>}</> :
          <p>{t('没有人看得见你。\n不过风起的时候，大家都会抬头。','Nobody can see you.\nBut when the wind rises, everyone looks up.')}</p>}</div>
        <button className="wind-start" disabled={busy||!slots} onClick={()=>recent?open(recent):void create(1)}><Icon name={recent?'home':'breeze'}/>{recent?t('回到我的小镇','Return to my town'):t('从第一阵风开始','Begin with a breeze')}<Icon name="next" size={19}/></button>
        <nav>{entry('book','book',t('故事绘本','Storybook'))}{entry('new','tree',t('无尽小镇','Endless town'))}</nav>
        <footer>{entry('archive','save',t('读取存档','Saves'))}{entry('memories','photo',t('回忆册','Memories'))}{entry('options','deco',t('设置','Settings'))}</footer>
      </div>
    </main>}
    {active && g && <FireflyGlen key={active.id+'-'+g.chapter} locale={l} level={g.chapter} edition={{
      g, visiting: !!route.current, saves:active.saves, calm:prefs.calm, mix:{...prefs.mix,samples}, blocked:!!page || busy,
      onPhoto:()=>photograph(g), person:id=>personId(g,id), revisitBench:()=>revisitBench(g),
      observe:list=>{ if(active.mode!=='classic') observeStory(g,list); events(g,list) },
      next:{label:g.chapter===50?active.mode==='classic'?t('返回标题','Title'):t('另存为无尽小镇','Continue in endless mode'):t('下一章','Next chapter'),run:next},
      restart:()=>panel('restart'), coda:()=>{const end=coda();return end?tellEntry(end,l):''}, render:tools
    }}/>}
    {page==='book' && <Bookcase calm={prefs.calm} finish={quality} locale={l} story={story} recall={y=>{revisit(y);panel('memories')}} open={open} start={create} close={close}/>}
    {page==='options' && options}
    {page==='memories' && <Keepsake locale={l} period={bookYear} slot={active??(bookYear>=0?story:recent)} tools={active?latest.current:null} close={close} enter={open}/>}
    {page==='archive' && <Archives locale={l} onOpen={open} onClose={close}/>}
    {page==='menu' && active && g && <Sheet locale={l} title={active.name || homeName[l]} close={close}>
      <p>{describe(g,l)}　·　{t('已暂停','Paused')}</p>
      {g.chapter>0 && <h3>{CHAPTERS[g.chapter-1].title[l]}</h3>}
      <div className="wind-grid">
        {g.won && <button className="wind-main" onClick={next}>{g.chapter===50?t('终章之后','After the story'):t('下一章','Next chapter')}</button>}
        {g.corners && <button onClick={()=>{close();latest.current?.desk.open({kind:'corner',id:''})}}><Icon name="promise"/>{t('街角故事','Corner stories')}</button>}
        {entry('memories','photo',t('回忆册','Memories'))}
        <button onClick={()=>{close();latest.current?.desk.book('people')}}><Icon name="folk"/>{t('人物志','People')}</button>
        {entry('options','deco',t('设置','Settings'))}
        <button onClick={back}><Icon name="save"/>{t('保存并回到标题','Save and leave')}</button>
        <button onClick={close}><Icon name="play"/>{t('继续','Resume')}</button>
      </div>
      {g.chapter>0 && <div className="wind-note">{CHAPTERS[g.chapter-1].open.map(a=><p key={a.zh}>{a[l]}</p>)}</div>}
    </Sheet>}
    {(page==='new' || page==='after' || page==='restart') && <Sheet locale={l} title={page==='after'?t('窗台上的杯子','A cup on the sill'):page==='restart'?t('重新开始','Start again'):t('无尽小镇','Endless town')} close={close}>
      <p>{page==='after' && g ? t('另存此刻的星光城。'+g.folk.length+' 位居民、'+g.marks.length+' 件约定信物、相册和往事一起留下。原故事与其他小镇都会保留。','Save a separate town with all '+g.folk.length+' residents, '+g.marks.length+' promise keepsakes, photos and memories. Your story and other towns will stay intact.') :
        page==='restart'? t('这次游玩会保留。章节将在独立的经典快照中重玩。','Your current save stays intact. Chapters replay in separate classic saves.') :
        t('四天一季，十六天一年。这里没有最后一页。离开时，时间也会停下。','Four days to a season, sixteen to a year. No last page. Time waits when you leave.')}</p>
      {page==='new' && slots?.filter(s=>s.mode==='endless').slice(0,3).map(s=><button className="wind-saved" key={s.id} onClick={()=>open(s)}>{s.name||homeName[l]} · {describe(s.g,l)} ›</button>)}
      <input className="wind-input" maxLength={24} aria-label={t('镇名','Town name')} placeholder={active?.name||homeName[l]} value={name} onChange={e=>rename(e.target.value)}/>
      <button className="wind-main" disabled={busy} onClick={()=>void launch(()=>page==='after' && active && g
        ? newSlot('endless',afterStory(g),name || active.name,active)
        : page==='restart' && g?.chapter ? newSlot('classic',createGlen(CHAPTERS[g.chapter-1].setup),name)
        : newSlot('endless',createGlen(freeSetup(Math.floor(Math.random()*1e6))),name))}>
        {page==='after'?t('另存为无尽小镇','Save as endless town'):page==='restart' && g?.chapter?t('独立重玩','Replay separately'):t('新开一座小镇','Create a town')}</button>
    </Sheet>}
    {error && <Sheet locale={l} title={t('暂时无法打开','Unable to open')} close={()=>report(false)}><p>{t('请回到标题，在读取存档中检查或恢复备份。','Check or restore a backup in Saves.')}</p></Sheet>}
    <StorageWarning locale={l}/>
  </>
}

class Recovery extends Component<{children: ReactNode},{failed:boolean}> {
  state = {failed:false}
  static getDerivedStateFromError() { return {failed:true} }
  render() { return this.state.failed ? <main className="wind-recovery">
    <h1>萤谷小镇 · Firefly Glen</h1><p>小镇暂时无法打开。请重新载入，在「读取存档」中恢复备份。</p>
    <p>Reload and use Saves to restore a backup.</p><button onClick={()=>location.reload()}>重新载入 · Reload</button>
  </main>:this.props.children }
}
createRoot(document.getElementById('root')!).render(<Recovery><Game/></Recovery>)
