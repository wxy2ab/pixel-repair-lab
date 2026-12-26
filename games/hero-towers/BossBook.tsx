import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import type { Locale } from '../../src/shared/types'
import { BOSS_ENTRIES, bossTraits, matchesBoss, ranks, type BossEntry, type BossRank } from '../../src/web/minigames/hero-towers/bossCodex'
import { BOSSES } from '../../src/web/minigames/hero-towers/bosses'
import { BossGlyph } from '../../src/web/minigames/hero-towers/BossHud'
import { bossProfile, breakPercent, type BossSkill } from '../../src/web/minigames/hero-towers/bossDuels'
import { BOSS_HUES } from '../../src/web/minigames/hero-towers/bossGlyphs'
import { CHAPTERS, chapterLevel } from '../../src/web/minigames/hero-towers/chapters'
import { GameIcon } from '../../src/web/minigames/hero-towers/icons'
import { useEdition, type BossAction } from './edition'
import './boss-book.css'

export function BookSeal() {
  return <svg className="book-seal" viewBox="0 0 88 84" aria-hidden="true" strokeLinejoin="round">
    <path d="M4 24 44 12l40 12-3 48-24 1-13 6-13-6-24-1Z" fill="#773229" stroke="#321c26" strokeWidth="5"/>
    <path d="M4 24 44 12l40 12-3 48-24 1-13 6-13-6-24-1Z" fill="#8f4232" stroke="#e89c43" strokeWidth="2.5"/>
    <path d="M9 20 44 14l35 6v46q-20-3-35 8-15-11-35-8Z" fill="#ffd077" stroke="#8e4f24" strokeWidth="2"/>
    <path d="M11 16q16-5 33 5 17-10 33-5v47q-17-4-33 7-16-11-33-7Z" fill="#fff0bc"/>
    <path d="M14 19q15-5 30 6 15-11 30-6v41q-17-3-30 6-13-9-30-6Z" fill="#314572"/>
    <path d="M44 25q15-11 30-6v41q-17-3-30 6Z" fill="#172b50"/>
    <path d="m24 43-11-12L9 6l14 15 12 1 9-16 9 16 12-1L79 6l-4 25-11 12-4 12-16 9-16-9Z" fill="#cf7a32" stroke="#582934" strokeWidth="2"/>
    <path d="M12 11 21 30l8 3 15-24 15 24 8-3 9-19-4 20-11 10-17-10-17 10-11-10Z" fill="#ffe793"/>
    <path d="M28 38 44 24l16 14-3 14-13 9-13-9Z" fill="#231b34"/>
    <path d="m30 39 11 4-3 5-6-3Zm28 0-11 4 3 5 6-3Z" fill="#ff6041"/>
    <path d="m44 11 7 12-7 9-7-9Z" fill="#e52c31" stroke="#fff2aa" strokeWidth="2"/>
    <path d="m40 21 4-7v11Z" fill="#ffb691"/>
    <path d="m39 52 5-5 5 5-5 9Z" fill="#ffdc7e"/>
  </svg>
}

function Lock() {
  return <svg aria-hidden="true" width="23" height="25" viewBox="0 0 24 26" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M6 11V8a6 6 0 1 1 12 0v3"/><rect x="3" y="11" width="18" height="13" rx="3" fill="currentColor" fillOpacity=".13"/>
    <path d="M12 16v4" strokeWidth="3" strokeLinecap="round"/>
  </svg>
}

const rankKeys = Object.keys(ranks) as BossRank[]
const route = (entry: BossEntry, zh: boolean) => zh ? `第 ${entry.level} 关 · 第 ${entry.wave} 波` : `Level ${entry.level} · Wave ${entry.wave}`
const actions: BossAction[] = ['idle','attack','cast','transform']
const rankIcon = { mini:'skull', big:'axe', final:'dragon', chapter:'shadeCrown' }

function Spell({ skill, locale, label, current }: { skill: BossSkill; locale: Locale; label: string; current?: boolean }) {
  const zh = locale === 'zh'
  return <section className="codex-spell" data-current={current || undefined}>
    <header><BossGlyph art={skill.art}/><b>{label} · {skill.name[locale]}</b>
      <small>{zh ? '蓄力 ' + skill.windup + ' 秒' : skill.windup + 's windup'}</small>
    </header>
    <p>{skill.detail[locale]}</p>
    <p className="codex-counter"><GameIcon name="sword" size={16}/><strong>{zh ? '应对' : 'Counter'}</strong> {skill.counter[locale]}</p>
  </section>
}

function Dossier({ entry, locale }: {entry: BossEntry; locale: Locale}) {
  const zh = locale === 'zh'
  const [phase, setPhase] = useState<1 | 2>(1)
  const [shown, setShown] = useState<1 | 2>(1)
  const [action, setAction] = useState<BossAction>('idle')
  const [paused, pause] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [overhead, turn] = useState(false)
  const notes = useRef<HTMLDivElement>(null)
  const { kind, rank, level } = entry
  const profile = bossProfile(kind)!, boss = BOSSES[kind]
  const active = action === 'transform' ? shown : phase
  const interrupt = breakPercent(boss.boss!,profile.chapter)
  const tips = bossTraits(boss,level)
  useLayoutEffect(() => {
    if (notes.current) notes.current.scrollTop = 0
  },[kind])
  function choose(p: 1 | 2) {
    if (action === 'transform') setAction('idle')
    setPhase(p)
    pause(false)
  }
  const { BossPreview: Preview } = useEdition()
  return <div className="codex-open" style={{'--hue':BOSS_HUES[profile.aspect]} as CSSProperties}>
    <div className="codex-figure">
      <div className="codex-name">
        <span>{ranks[rank][locale]}　·　{route(entry,zh)}</span>
        <h3>{boss.name[locale]}</h3>
      </div>
      <div className="codex-phase">
        <button aria-pressed={active === 1} onClick={() => choose(1)}>Ⅰ　{zh?'初始形态':'First form'}</button>
        <button aria-pressed={active === 2} onClick={() => choose(2)}>Ⅱ　{profile.form[locale]}</button>
      </div>
      <div className="codex-stage">
        <Preview kind={kind} phase={phase} action={action} paused={paused} overhead={overhead} locale={locale} onPhase={setShown}/>
        <div className="codex-camera">
          <button aria-label={paused ? (zh?'播放':'Play') : (zh?'暂停':'Pause')} onClick={() => pause(!paused)}>
            <GameIcon name={paused?'play':'pause'} size={18}/>
          </button>
          <button aria-pressed={overhead} onClick={() => turn(!overhead)}>{overhead ? (zh?'正视':'Front') : (zh?'俯视':'Top')}</button>
        </div>
      </div>
      <div className="codex-actions">
        {actions.map((a,i) => <button key={a} aria-pressed={action === a} onClick={() => {
          if (action === 'transform') setPhase(shown)
          setAction(a)
          pause(false)
        }}>{(zh?['行进','普攻','施法','变身']:['March','Attack','Cast','Morph'])[i]}</button>)}
      </div>
      <small>{zh?'拖动旋转 · 滚轮或双指缩放 · 双击复位':'Drag to orbit · Scroll or pinch to zoom · Double-tap to reset'}</small>
    </div>
    <div className="codex-notes" ref={notes}>
      <div className="codex-stats">
        <span>{zh?'护甲':'Armor'} <b>{Math.round(boss.armor*100)}%</b></span>
        <span>{zh?'魔抗':'Magic resist'} <b>{Math.round(boss.mr*100)}%</b></span>
        <span>{zh?'漏怪扣血':'Lives lost'} <b>{boss.lives}</b></span>
      </div>
      <h4>{zh?'技能与应对':'Abilities & counters'}</h4>
      <Spell label="Ⅰ" skill={profile.first} locale={locale} current={active===1}/>
      <Spell label="Ⅱ" skill={profile.second} locale={locale} current={active===2}/>
      {profile.siege && <Spell label={zh?'攻城':'Siege'} skill={profile.siege} locale={locale}/>}
      <h4>{zh?'战斗要点':'Field notes'}</h4>
      <ul>
        <li>{zh?'半血变身，第二阶段强招取代第一阶段强招，移速提升 10%，普攻间隔缩短 20%。':
          'At half health, phase II replaces the first skill. Speed rises 10% and the attack interval drops 20%.'}</li>
        <li>{zh ? `蓄力期间累计打掉最大生命的 ${interrupt}% 即可打断。`+(boss.boss===1?'眩晕也能打断。':'该首领免疫眩晕。')
          : `Deal ${interrupt}% of max HP during a windup to interrupt. `+(boss.boss===1?'Stuns also work.':'Immune to stuns.')}</li>
        {tips.map(t => <li key={t.en}>{t[locale]}</li>)}
      </ul>
    </div>
  </div>
}

function Sealed({ entry, locale, openStory }: {entry: BossEntry; locale: Locale; openStory: () => void}) {
  const zh = locale==='zh'
  return <div className="codex-sealed">
    <div className="codex-sigil"><BookSeal/><span><Lock/></span></div>
    <h3>{zh?'尚未遭遇':'Not yet encountered'} · {ranks[entry.rank][locale]}</h3>
    <strong>{route(entry,zh)}</strong>
    <span>{CHAPTERS[entry.chapter-1].name[locale]} · {chapterLevel(entry.level).name[locale]}</span>
    <p>{zh?'在战场上见到这位首领，即可解锁模型、技能与应对方法。无需击败。':
      'Meet this boss in battle to reveal its model, abilities and counters. No victory required.'}</p>
    <button className="action" onClick={openStory}>{zh?'查看大地图':'World map'}</button>
  </div>
}

export function BossBook({ locale, seen, openStory }: {locale: Locale; seen: Set<string>; openStory: () => void}) {
  const zh = locale === 'zh'
  const [rank, setRank] = useState<BossRank | 'all'>('all')
  const [chapter, setChapter] = useState(0)
  const [search, setSearch] = useState('')
  const [knownOnly, setKnownOnly] = useState(false)
  const [picked, pick] = useState('')
  const [detail, showDetail] = useState(false)
  const list = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const known = (entry: BossEntry) => seen.has(entry.kind)
  const results = BOSS_ENTRIES.filter(e => (!chapter || e.chapter===chapter) && (rank==='all'||rank===e.rank)
    && (!knownOnly || known(e)) && matchesBoss(e,known(e),search))
  const entry = results.find(e => e.kind===picked) ?? results.find(known) ?? results[0]
  const title = zh?'首领图鉴':'Boss Codex'
  function reset() {
    pick('')
    showDetail(false)
  }
  useLayoutEffect(() => {
    if (list.current && !picked) list.current.scrollTop = 0
    list.current?.querySelector('[aria-current="true"]')?.scrollIntoView({block:'nearest'})
  },[picked,entry,detail,rank,chapter,knownOnly,search])
  useLayoutEffect(() => {
    if (panel.current) panel.current.scrollTop = 0
  }, [entry, detail])
  const titleText = (e: BossEntry) => known(e) ? BOSSES[e.kind].name[locale] : (zh?'尚未遭遇':'Not yet encountered')
  const cycle = (step: number) => {
    pick(results[(results.indexOf(entry)+step+results.length)%results.length].kind)
  }
  return <section className="boss-book frame" aria-label={title} data-detail={detail}>
    <header className="codex-header">
      <BookSeal/>
      <h2>{title}</h2>
      <div className="codex-progress">
        <span>{zh?'已遭遇':'Encountered'} <b>{seen.size} / {BOSS_ENTRIES.length}</b></span>
        <progress max={BOSS_ENTRIES.length} value={seen.size} aria-label={zh?'图鉴进度':'Codex progress'}/>
      </div>
    </header>
    <div className="codex-index">
      <div className="codex-filters">
        <div className="codex-search">
          <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" viewBox="0 0 24 24">
            <circle cx="10" cy="10" r="6.8"/><path d="m15 15 6 6"/>
          </svg>
          <input type="search" placeholder={zh?'首领、技能或关卡号':'Boss, skill or level number'} aria-label={zh?'搜索图鉴':'Search codex'}
            value={search} onChange={ev => {setSearch(ev.target.value); reset()}}/>
        </div>
        <select aria-label={zh?'首领类别':'Boss rank'} value={rank} onChange={e => {setRank(e.target.value as BossRank|'all'); reset()}}>
          <option value="all">{zh?'全部首领':'All ranks'}</option>
          {rankKeys.map(key => <option value={key} key={key}>{ranks[key][locale]}</option>)}
        </select>
        <select aria-label={zh?'章节':'Chapter'} value={chapter} onChange={e => {setChapter(+e.target.value); reset()}}>
          <option value={0}>{zh?'全部章节':'All chapters'}</option>
          {CHAPTERS.map((ch,i) => <option value={i+1} key={ch.key}>{i+1} · {ch.name[locale]}</option>)}
        </select>
      </div>
      <div className="codex-toggle">
        <span>{zh?`${results.length} 条记录`:`${results.length} entries`}</span>
        <label><input type="checkbox" checked={knownOnly} onChange={ev => {setKnownOnly(ev.target.checked); reset()}}/>
          {zh?'只看已遭遇':'Encountered only'}</label>
      </div>
      <div className="codex-list" ref={list}>
        {results.map(e => <button className="codex-entry" key={e.kind} data-sealed={!known(e)}
          aria-current={e===entry} onClick={() => {pick(e.kind); showDetail(true)}}>
          <i style={known(e) ? {color:BOSS_HUES[bossProfile(e.kind)!.aspect]} : undefined}>
            {known(e) ? <GameIcon name={rankIcon[e.rank]} size={25}/> : <Lock/>}
          </i>
          <span><b>{titleText(e)}</b><small>{route(e,zh)}</small></span><em>{ranks[e.rank][locale]}</em>
        </button>)}
        {!entry && <div className="codex-empty">{zh?'没有匹配的记录':'No matching entries'}
          <button onClick={() => {reset();setSearch(''); setChapter(0); setRank('all'); setKnownOnly(false)}}>{zh?'清除筛选':'Reset filters'}</button></div>}
      </div>
    </div>
    <div className="codex-page" ref={panel}>
      {entry && <div className="codex-mobile-nav">
        <button onClick={() => showDetail(false)}>‹ {zh?'返回名册':'Roster'}</button>
        {results.length>1 && <div>
          <button aria-label={zh?'上一个':'Previous'} onClick={() => cycle(-1)}>‹</button>
          <button aria-label={zh?'下一个':'Next'} onClick={() => cycle(1)}>›</button>
        </div>}
      </div>}
      {entry ? known(entry) ? <Dossier locale={locale} entry={entry}/>
        : <Sealed locale={locale} entry={entry} openStory={openStory}/>
        : <div className="codex-sealed"><BookSeal/><p>{zh?'可按关卡号寻找首领。名称和技能仅可搜索已遭遇的首领。':
          'Search any level number. Names and skills are searchable after an encounter.'}</p></div>}
    </div>
  </section>
}
