import { useRef, useState } from 'react'
import type { Locale } from '../../src/shared/types'
import type { Grade } from '../../src/web/minigames/horde-rush/grades'
import { Glyph } from '../../src/web/minigames/horde-rush/icons'
import { forays, type LevelDef } from '../../src/web/minigames/horde-rush/levels'
import { GradePicker, LevelStars, Stars } from '../../src/web/minigames/horde-rush/stars'
import { planOf } from '../../src/web/minigames/horde-rush/tech'
import { chapters, mission, missions, type Mission } from './campaign'
import { trials, battleFor, stopAt, isTrial } from './trials'
import { marksAt, readReport } from './reports'
import { Banner, Icon } from './seals'
import type { AchievementBook } from './achievements'
import type { SaveInfo } from './snapshot'

interface AtlasProps {
  lang: Locale
  book: AchievementBook
  flag: number
  id: number
  select(id: number): void
  /** The difficulty chosen last, for every stop that has no battle waiting. */
  last: Grade
  remember(grade: Grade): void
  play(id: number, grade: Grade): void
  read(m: Mission): void
  scout(def: LevelDef): void
  saved?: SaveInfo
  resume(): void
}
export const frontier = (book: AchievementBook) => missions.find(m => !m.side && !book.stars[m.id])?.id ?? 30
const opened = (m: Mission, book: AchievementBook) => m.requires.every(id => !!book.stars[id])
const lands = [[12,57],[30,28],[49,60],[68,26],[87,53]]
// Six stops in travel order, then four detours from their respective prerequisites.
const paths = [
  [[12,66],[31,45],[51,68],[71,49],[54,29],[32,14],[12,28],[32,71],[87,73],[81,16]],
  [[12,66],[32,42],[50,64],[69,48],[59,22],[36,14],[12,26],[31,71],[86,73],[84,16]],
  [[87,71],[68,49],[50,74],[31,49],[49,28],[29,14],[87,30],[69,14],[12,70],[12,34]],
  [[12,70],[31,47],[50,66],[69,46],[49,24],[72,14],[12,30],[29,14],[87,74],[88,32]],
  [[12,71],[30,46],[49,22],[68,45],[50,72],[72,74],[12,30],[29,14],[86,17],[87,47]],
  [[12,26],[12,66],[30,42],[32,73],[49,16],[51,61],[68,39],[69,76],[87,16],[87,59]],
]
// Tile indices on the transparent hand-painted sheet. The keep closes each chapter.
const tiles = [
  [0,1,4,5,9,3,6,8,12,2],
  [0,4,5,7,6,3,2,1,8,9],
  [10,8,5,9,4,11,6,7,14,3],
  [0,5,12,9,4,13,6,1,8,7],
  [6,4,9,14,3,15,5,8,11,12],
  [0,4,5,7,11,8,13,12,14,15],
]
const labels = [['双桥','Bridges'],['峡谷','Valley'],['沙海','Dunes'],['雪岭','Snow'],['空城','City']]
// Map labels use short place names. The briefing and accessible name keep the complete mission title.
const shortNames = [
  '北桥','柳湾','木桥','双路','石门','断桥','回声渡','伏弯','雾谷','孤岛','岔道','山腹',
  '沙湖','驼道','假灯','邮路','作坊','追日','冻河','九折','雪痕','埋钟岭','黑旗','雪关',
  '暗渠','城墙','影城','九炬','瓮城','灯城',
  '桥匠','羊群','面包房','风车','童谣','渡船','茶摊','河床','驮水人','星图','档案','羽毛','渔网','邮差','医帐','号角','铁匠','剧团','守库人','长桌',
]
const placeNames = [
  'Northgate','Willow','Planks','Crossing','Stonegate','Breaker','Echo Ford','Ambush','Mist','Isle','Fork','Listener',
  'Salt Lake','Trail','Lanterns','Bones','Glassworks','Sunrise','Locks','Pass','Trails','Bells','Flag','Snowgate',
  'Aqueduct','Wall','Shadows','Fires','Hosts','Lamps',
  'Bridge','Flock','Bakery','Mill','Rhyme','Ferry','Tea Hut','Lute','Well','Stars','Archive','Feather','Nets','Post','Clinic','Horn','Smith','Stage','Vault','Feast',
  'Arrows','Firebreak','Woods','Outpost','Steel','Sunset','Frost','Watch','Ash','Last Call',
]
const position = ([x,y]:number[]) => ({left:x+'%',top:y+'%'})
function Landmark({tile}:{tile:number}) {
  return <span aria-hidden="true" className="landmark"><span style={{backgroundPosition:(tile%4)*100/3+'% '+Math.floor(tile/4)*100/3+'%'}}/></span>
}
function Compass(){
  return <svg viewBox="-55 -55 110 110" className="compass" aria-hidden="true" fill="none" stroke="currentColor">
    <circle r="35"/><circle r="31"/><circle r="27" strokeDasharray="1 4.3"/>
    {[0,90,180,270].map(a=><g key={a} transform={'rotate('+a+')'}>
      <path d="M-7 -7L0 -49 7 -7 23 -23 7 -3 0 0Z"/><path d="M0 0V-49L7 -7Z" fill="currentColor"/>
    </g>)}
    <circle r="6" fill="#f1d7a1"/><circle r="2" fill="currentColor"/>
  </svg>
}

export function Atlas({ lang, flag, book, id, select, play, read, saved, resume, scout, last, remember }: AtlasProps) {
  const [world, overview] = useState(false)
  const [chosen, choose] = useState<{ id: number; grade: Grade }>()
  const paper = useRef<HTMLDivElement>(null)
  const zh = lang === 'zh', m = stopAt(id), c = m.chapter, region = chapters[c - 1], trial = isTrial(id)
  const chart = trial ? 5 : c-1
  const stops = trial ? trials : missions.filter(x => x.chapter === c), route = world ? lands : paths[chart]
  const march = frontier(book), destination = mission(march)
  // A battle left halfway comes before the difficulty chosen last.
  const waits = saved?.level === id ? saved.grade ?? 0 : undefined, grade = chosen?.id === id ? chosen.grade : waits ?? last, kept = waits === grade
  const def = battleFor(id, grade), ready = opened(m, book), report = readReport(id, grade), marks = marksAt(book, id)
  const stars = (s:Mission) => Math.max(...marksAt(book, s.id))
  const score = stars(m)
  const go = (chapter: number) => {
    overview(false)
    select(chapter === destination.chapter ? march : 6 * (chapter - 1) + 1)
  }
  const focus = (x:number,y:number) => {
    const el = paper.current!
    el.style.setProperty('--x',x+'%')
    el.style.setProperty('--y',y+'%')
  }
  const side = zh ? '支线' : 'Side', main = zh ? '主线' : 'Main', challenge = zh ? '挑战' : 'Trials'
  const seek = (list:Mission[]) => {
    const row = list.find(s=>opened(s,book) && !stars(s)) ?? list.find(s=>!stars(s)) ?? list[0]
    overview(false); select(row.id)
  }
  return <section className="atlas">
    <div className="atlas-nav">
      <button aria-pressed={world} onClick={() => { if (trial) select(march); overview(!world) }}><Glyph name="map"/>{zh ? '全境' : 'World'}</button>
      {chapters.map((ch,i) => <button key={ch.id} aria-pressed={!trial && !world && ch.id === c} onClick={() => go(ch.id)}>
        <span>{ch.title[lang]}{book.stars[ch.id * 6] ? ' ✓' : ''}</span><b>{labels[i][zh?0:1]}</b></button>)}
      <button aria-pressed={trial && !world} onClick={()=>seek(trials)}><Glyph name="shield"/>{challenge}</button>
    </div>
    <div className="atlas-body">
      <div className={'atlas-land chart-' + (world ? 0 : chart+1)} ref={paper} onPointerMove={e=>{
        const rect = e.currentTarget.getBoundingClientRect()
        focus((e.clientX-rect.x)*100/rect.width,(e.clientY-rect.y)*100/rect.height)
      }}>
        <Compass/>
        <svg className="atlas-links" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {route.map(([x,y], i) => {
            if (!i || (!world && trial)) return null
            const detour = !world && i>=6
            const j = detour ? [0,1,3,4][i-6] : i-1
            const [a,b] = route[j], lit = book.stars[world ? i * 6 : stops[j].id]
            const d = 'M' + a + ' ' + b + ' C' + (a+(x-a)*.32) + ' ' + (b+7) + ' ' + (x-(x-a)*.3) + ' ' + (y-7) + ' ' + x + ' ' + y
            return <g key={i} className={(lit?'open ':'')+(detour?'detour':'')}><path d={d}/><path d={d}/></g>
          })}
        </svg>
        {world ? chapters.map((ch,i) => <button key={ch.id} className={'atlas-town' + (book.stars[ch.id * 6] ? ' lit' : '')}
          style={position(lands[i])} aria-label={ch.title[lang]} onFocus={()=>focus(lands[i][0],lands[i][1])} onClick={() => go(ch.id)}>
          <Landmark tile={[3,7,11,13,15][i]}/><strong>{zh ? ch.title.zh : labels[i][1]}</strong>
          <small>{missions.filter(s=>s.chapter===ch.id && stars(s)).length} / 10</small>
        </button>) : stops.map((stop,i) => {
          const [x,y] = route[i], done = stars(stop), open = opened(stop, book)
          return <button key={stop.id} data-mission={stop.id} aria-pressed={id === stop.id} aria-label={stop.title[lang]}
            title={stop.title[lang]} className={'atlas-node ' + (trial ? 'trial ' : stop.side ? 'branch ' : '') + (stop.boss ? 'keep ' : '') + (done ? 'lit' : open ? 'ready' : 'locked')}
            style={position(route[i])} onFocus={()=>focus(x,y)} onClick={() => {focus(x,y);select(stop.id)}}>
            <Landmark tile={tiles[chart][i]}/>
            {march === stop.id && <span className="convoy"><Banner id={flag}/></span>}
            <strong>{!trial && stop.side && <Glyph name="flag" size={13}/>}{zh && !trial ? <><span>{stop.title.zh}</span><span className="compact-label">{shortNames[stop.id-1]}</span></> : zh ? stop.title.zh : placeNames[stop.id-1]}</strong>
            {!open && <i><Glyph name="lock" size={14}/></i>}
            {!!done && <small><LevelStars marks={marksAt(book, stop.id)} locale={lang}/></small>}
            {saved?.level === stop.id && <em><Icon name="saves" size={17}/></em>}
          </button>
        })}
        <div className="atlas-key">{world ? (zh ? '选择章节' : 'Select a region') : <>
          {!trial && <><button onClick={()=>seek(stops.filter(s=>!s.side))}><Glyph name="tower" size={15}/>{main}</button>
            <button onClick={()=>seek(stops.filter(s=>s.side))}><Glyph name="flag" size={15}/>{side}</button></>}
          <span>★ {stops.reduce((n,s) => n + stars(s), 0)} / 30</span></>}</div>
      </div>
      <aside className="briefing panel">
        <div className="brief-body" key={world ? 'world' : id}>
          <div className="eyebrow">{world ? (zh ? '战役全图' : 'Campaign') : region.title[lang]}</div>
          <h2>{world ? destination.title[lang] : m.title[lang]}</h2>
          {world ? <><p>{chapters[destination.chapter-1].intro[lang]}</p>
            <p>{main}　{missions.filter(x => !x.side && stars(x)).length} / 30<br/>{side}　{missions.filter(x => x.side && stars(x)).length} / 20<br/>{challenge}　{trials.filter(stars).length} / 10</p></> : <>
            <div className="facts">{trial ? challenge : m.side ? side : main}
            {'　·　'}{def.waves.length}{zh ? ' 波' : ' waves'}{'　·　'}{def.map.gates}{zh ? ' 路' : ' gates'}</div>
            {m.boss && <h4><Glyph name="horde"/>{m.boss[lang]}</h4>}
            {ready ? <>
              {(id - 1) % 6 === 0 && !m.side && <p>{region.intro[lang]}</p>}
              <p>{m.intro[lang]}</p>
              <div className="tactic"><Glyph name="shield"/>{m.hint[lang]}</div>
            </> : <p>{zh ? '先通过' : 'First clear'} {m.requires.map(r => '「' + mission(r).title[lang] + '」').join(' ')}</p>}
            {trial && <p>{zh?'配发建筑　':'Arsenal　'}{def.open.map(k=>planOf(k).name[lang]).join(zh?'、':', ')}</p>}
            {m.reward && <div className="tactic"><Banner id={id}/><span>{m.reward[lang]}<br/>{zh ? '支线回信与战旗外观' : 'Letter and cosmetic banner'}</span></div>}
            {report && <p className="best-report"><b>{zh?'最佳战报':'Best result'}　<Stars n={report.stars} grade={grade} locale={lang}/></b><br/>
              {zh?'核心 ':'Core '}{report.corePercent}% · {zh?'击退 ':'Kills '}{report.slain} · {Math.floor(report.seconds/60)}:{String(Math.floor(report.seconds%60)).padStart(2,'0')} · {report.autoUsed ? zh?'托管':'Auto' : zh?'手动':'Manual'}</p>}
            {!!score && !trial && <button className="plain" onClick={() => read(m)}>{zh ? '回看剧情' : 'Read again'}</button>}
            {!ready && <button className="plain" onClick={()=>select(m.requires[0])}>{zh ? '前往前置关卡' : 'Show prerequisite'}</button>}
          </>}
        </div>
        {!world && ready && <GradePicker grade={grade} marks={marks} raids={forays(def) > 0} locale={lang} onPick={g => { choose({ id, grade: g }); remember(g) }}/>}
        {world ? <button className="gold" onClick={() => go(destination.chapter)}>{zh ? '返回车队' : 'Find the convoy'}</button>
          : <div className="march-orders">
            <button className="plain" onClick={()=>scout(def)}><Glyph name="map"/>{zh ? '查看敌情' : 'Scout'}</button>
            <button className="gold" disabled={!ready} onClick={() => kept ? resume() : play(id, grade)}>{!ready ? zh ? '尚未解锁' : 'Locked' :
              kept ? zh ? '继续存档' : 'Resume' : marks[grade] ? zh ? '重新挑战' : 'Replay' : zh ? '出征' : 'Deploy'}<Icon name="next" size={19}/></button>
            {kept && <button className="plain restart" onClick={()=>play(id, grade)}>{zh?'重新挑战':'Start over'}</button>}
          </div>}
      </aside>
    </div>
  </section>
}
