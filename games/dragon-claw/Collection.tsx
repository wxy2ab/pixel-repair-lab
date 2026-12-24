import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import type { Locale } from '../../src/shared/types'
import { CATEGORIES, HONORS, SLOTS, claim, equip, readBook, type Book, type Honor } from '../../src/web/minigames/dragon-claw/honors'
import { Glyph, type GlyphName } from '../../src/web/minigames/dragon-claw/glyphs'
import { pathsOf, tell } from '../../src/web/minigames/dragon-claw/paths'
import type { Slot } from '../../src/web/minigames/dragon-claw/wardrobe'
import type { Text } from '../../src/web/minigames/dragon-claw/types'
import { Exhibit } from './Exhibit'
import { Portrait } from './Portrait'
import { ROSTER, sections, type Entry } from './roster'
import './collection.css'

type Props = { locale:Locale; page:'hall'|'codex'; back:()=>void; calm?:boolean }
const symbol:Record<Slot,GlyphName> = { banner:'flag', badge:'star', title:'order', armor:'shield', dragon:'dragon', strike:'bolt', kill:'swords', fort:'tower' }
const figure:Record<Slot,string> = { banner:'banner', badge:'sigil', title:'sigil', armor:'talon', dragon:'wyverns', strike:'sigil', kill:'sigil', fort:'core0' }
const tint = (value:string)=>({ '--tint':value } as CSSProperties)
const team = (side:number, zh:boolean) => side ? zh?'赤城守军':'Scarlet Guard' : zh?'龙爪军团':'Dragon Claw Legion'
const number = (n:number)=>String(n).padStart(3,'0')
const value = (book:Book, h:Honor)=>Math.min(book.progress[h.id]||0, h.target)
function Insignia({honor}:{honor:Honor}) {
  const {slot,cut,color} = honor.award
  return <span className="dcx-medal" style={tint(color)} aria-hidden>
    <svg viewBox="0 0 60 70" fill="none">
      <path d="M14 27L7 66 20 59 25 66 30 43 35 66 40 59 53 66 46 27" fill="currentColor" stroke="#cea961" strokeWidth="2"/>
      <path d="M16 57L20 31H40L44 57 36 53 30 36 24 53Z" fill="#1a2a40" opacity=".7"/>
      {cut ? <path d="M30 2L39 8 51 10 53 22 59 31 51 40 48 50 36 51 30 58 24 51 12 50 9 40 1 31 7 22 9 10 21 8Z" stroke="#fbdf96" strokeWidth="2" fill="#a8783f"/>
        : <circle cx="30" cy="29" r="26" stroke="#eed194" strokeWidth="2" fill="#9d773a"/>}
      <circle cx="30" cy="29" r="22" fill="#182839" stroke="#694418" strokeWidth="2"/>
      <circle cx="30" cy="29" r="20" fill="currentColor" fillOpacity=".12" stroke="currentColor" strokeDasharray="2 3"/>
    </svg>
    <Glyph name={symbol[slot]} size={24}/>
  </span>
}

function AwardDetail({ h,book,locale,calm,update }:{h:Honor;book:Book;locale:Locale;calm:boolean;update:(book:Book)=>void}) {
  const zh=locale==='zh', {award}=h, earned=book.unlocked[h.id], claimed=book.claimed[h.id], worn=book.regalia[award.slot]?.id===h.id
  const [side,toggle]=useState(0)
  const id = !side ? figure[award.slot] : award.slot==='armor'?'warden':award.slot==='dragon'?'drakes':'core1'
  return <>
    <header><small>{CATEGORIES[h.category][locale]}　/　{SLOTS[award.slot][locale]}</small>
      <h2>{h.name[locale]}</h2><p>{h.task[locale]}</p></header>
    <div className="dcx-reward" style={tint(award.color)}>
      {award.slot==='title' ? <div className="dcx-style"><Insignia honor={h}/><strong>{h.name[locale]}</strong></div>
        : <Exhibit item={{id,award,rank:1}} zh={zh} calm={calm} />}
      {['armor','dragon','fort'].includes(award.slot) &&
        <button className="dcx-switch" data-side={side} onClick={()=>toggle(1-side)}>{team(side,zh)} ⇄</button>}
    </div>
    <div className="dcx-take">
      <div><small>{earned ? zh?'获得时间':'Earned' : zh?'解锁进度':'Progress'}</small>
        <strong>{earned ? new Date(earned).toLocaleString(zh?'zh-CN':'en-US',{dateStyle:'medium',timeStyle:'short'}) : value(book,h)+' / '+h.target}</strong></div>
      <button disabled={!earned} className="dcx-primary" onClick={()=>update(claimed?equip(h.id):claim(h.id))}>
        {!earned ? zh?'未解锁':'Locked' : !claimed ? zh?'领取奖励':'Claim reward' : worn ? zh?'卸下':'Unequip' : zh?'装备':'Equip'}
      </button>
    </div>
    <p className="dcx-note">{zh?'装备只改变外观。同类奖励可随时替换。教学仅计首胜与毕业，宝箱对局不计成就。':
      'Cosmetic only. Swap freely within each slot. Training awards First colors and Graduate only. Chest battles earn no honors.'}</p>
  </>
}

function RecordDetail({entry:e,book,locale,calm}:{entry:Entry;book:Book;locale:Locale;calm:boolean}) {
  const zh=locale==='zh', g=e.general, [rank,advance]=useState(1), [school,setSchool]=useState(0)
  const branches=pathsOf(e.source?.id??''), branch=branches[school], stats=g && book.generals[g.id]
  const ranks=e.id.startsWith('build:core')?6:branches.length?5:0
  if (!book.seen[e.id]) return <div className="dcx-unknown">
    <span><Glyph name="lock" size={46}/></span>
    <small>{team(e.side,zh)}　/　{sections[e.group][locale]}</small>
    <h2>{e.name[locale]}</h2>
    <p>{e.group==='tech' ? zh?'在'+e.facts[0].zh+'完成这项研究，或在敌军中见到这项科技。':'Finish this research at '+e.facts[0].en+' or encounter it in the opposing army.' :
      e.group==='general' ? zh?'在教学外与该指挥官交锋后解锁。':'Face this commander outside training.' :
      e.group==='order' ? zh?'亲自下令或在战场上见到这道军令后解锁。':'Use this order or witness it on the battlefield.' :
      e.group==='unit' ? zh?'在'+e.source!.name.zh+'训练或在战场遭遇此兵种。':'Train at '+e.source!.name.en+' or encounter this unit in battle.' :
      zh?'建造或在战场上见到这座建筑后解锁。':'Build or encounter this structure in battle.'}</p>
  </div>
  return <>
    <header data-side={e.side}><small>{team(e.side,zh)}　/　{sections[e.group][locale]}</small><h2>{e.name[locale]}</h2></header>
    {g ? <div className="dcx-profile"><Portrait general={g}/><div>
      <b>{g.title[locale]}</b><p>{g.personality[locale]}</p><strong>{zh?'交手战绩':'Your record'}　{stats?.wins??0} {zh?'胜':'W'}　{stats?.losses??0} {zh?'负':'L'}</strong></div></div> :
      <><Exhibit item={{ id:e.model,rank,school:rank===5?branch?.school:undefined }} zh={zh} calm={calm} />
      {!!ranks && <div className="dcx-options" aria-label={zh?'模型等级':'Model tier'}><small>{zh?'模型等级':'Model tier'}</small>
        {Array.from({length:ranks},(_,i)=><button key={i} aria-pressed={rank===i+1} onClick={()=>advance(i+1)}>{i+1}</button>)}</div>}
      <p>{e.role[locale]}</p><div className="dcx-facts">{!!ranks && <small>{zh?'基础属性':'Base'}</small>}
        {e.facts.map((f,i)=><span key={i}>{f[locale]}</span>)}</div></>}
    {g && <><h3>{zh?'开局部署':'Opening'}</h3><p>{g.opening[locale]}</p><h3>{zh?'转型信号':'Signals'}</h3><p>{g.signal[locale]}</p></>}
    <h3>{zh?'反制建议':'Counterplay'}</h3><p>{e.counter[locale]}</p>
    {branch && e.source && <>
      <h3>{zh?'五级分支与技艺':'Level 5 paths & arts'}</h3>
      <div className="dcx-options">{branches.map((p,i)=><button key={p.id} aria-pressed={school===i} onClick={()=>{setSchool(i);advance(5)}}>{p.name[locale]}</button>)}</div>
      <p>{branch.tip[locale]} · {tell(branch.perk,e.source,branch)[locale]}</p>
      {branch.arts.map(art=><p key={art.id}><b>{art.name[locale]} ×{art.ranks}</b>　{tell(art.perk,e.source!,branch)[locale]}</p>)}
    </>}
  </>
}

export function Collection({locale,page,back,calm=false}:Props) {
  const zh=locale==='zh', hall=page==='hall'
  const [book,update]=useState(readBook), [group,tab]=useState('all'), [filter,change]=useState('all')
  const [query,find]=useState(''), [pick,select]=useState(''), rows=useRef<HTMLDivElement>(null), details=useRef<HTMLElement>(null)
  const all=zh?'全部':'All', items:(Honor|Entry)[]=hall?[...HONORS]:[...ROSTER]
  const groups:Record<string,Text>={all:{zh:'全部',en:'All'},...(hall?CATEGORIES:sections)}
  const unlocked=(it:Honor|Entry)=>!!(hall?book.unlocked[it.id]:book.seen[it.id])
  const owned=items.filter(unlocked).length, percent=+(100*owned/items.length).toFixed(1)
  const available=(it:Honor|Entry)=>hall && unlocked(it) && !book.claimed[it.id]
  const current=(it:Honor|Entry)=>'award' in it && book.regalia[it.award.slot]?.id===it.id
  const status=(it:Honor|Entry)=>filter==='all'||(filter==='claim'?available(it):filter==='worn'?current(it):filter==='open'?unlocked(it):!unlocked(it))
  const category=(it:Honor|Entry)=>'award' in it?it.category:it.group
  const matches=items.filter(it=>(group==='all'||category(it)===group) &&
    (it.name[locale]+' '+('award' in it ? it.task[locale]+' '+SLOTS[it.award.slot][locale]:team(it.side,zh))).toLowerCase().includes(query.trim().toLowerCase()))
  const list=matches.filter(status)
  const chosen=list.find(it=>it.id===pick)??list.find(available)??list.find(unlocked)??list[0]
  // Keep the just-claimed item open so the next click equips it, even with the Unclaimed filter on.
  const received=(next:Book)=>{
    select(chosen.id)
    if(filter==='claim'||filter==='worn') change('all')
    update(next)
  }
  useLayoutEffect(()=>{
    const index=rows.current
    if (!index) return
    index.scrollTop=0
    index.querySelector('button[aria-pressed=true]')?.scrollIntoView({block:'nearest'})
  },[group,filter,query])
  useLayoutEffect(()=>{ if(details.current) details.current.scrollTop=0 },[chosen?.id])
  const title=hall?zh?'成就殿':'Hall of Honors':zh?'军团图鉴':'Legion Codex'
  return <section className="dcx" aria-label={title} data-testid={page}>
    <div className="dcx-page">
      <header className="dcx-top"><button onClick={back}>‹　{zh?'返回':'Back'}</button>
        <h1>{title}</h1>
        {book.regalia.title && <span className="dcx-title" style={tint(book.regalia.title.color)}>✧ {book.regalia.title.name[locale]} ✧</span>}
        <strong>{owned} / {items.length}　<em>{percent}%</em></strong>
      </header>
      <nav>{Object.entries(groups).map(([key,name])=>{
        const subset=items.filter(it=>key==='all'||category(it)===key)
        return <button key={key} aria-pressed={group===key} onClick={()=>{tab(key);select('')}}>
          {name[locale]} <small>{subset.filter(unlocked).length}/{subset.length}</small></button>
      })}</nav>
      <div className="dcx-body">
        <section className="dcx-index">
          <div className="dcx-controls">
            <input type="search" aria-label={zh?'搜索':'Search'} placeholder={hall ? zh?'搜索成就或奖励':'Search honors or rewards' : zh?'搜索名称或阵营':'Search names or factions'} value={query} onChange={e=>find(e.target.value)}/>
            <select aria-label={zh?'筛选状态':'Filter status'} value={filter} onChange={e=>change(e.target.value)}>
              <option value="all">{all} · {matches.length}</option>
              {hall && <option value="claim">{zh?'待领取':'Unclaimed'} · {matches.filter(available).length}</option>}
              {hall && <option value="worn">{zh?'已装备':'Equipped'} · {matches.filter(current).length}</option>}
              <option value="open">{zh?'已解锁':'Unlocked'}</option>
              <option value="lock">{zh?'未解锁':'Locked'}</option>
            </select>
          </div>
          <div className="dcx-list" ref={rows}>
            {list.map(it=>{
              const open=unlocked(it), active=chosen?.id===it.id
              return <button key={it.id} aria-pressed={active} data-open={open} onClick={()=>select(it.id)}>
                {'award' in it ? <><Insignia honor={it}/><span><b>{it.name[locale]}</b>
                  <small>{SLOTS[it.award.slot][locale]} · {current(it)?zh?'已装备':'Equipped':available(it)?zh?'待领取':'Unclaimed':open?zh?'已领取':'Claimed':value(book,it)+' / '+it.target}</small>
                  <i><i style={{width:100*value(book,it)/it.target+'%'}}/></i></span>
                  {available(it)&&<strong className="dcx-pip" aria-hidden/>}</> :
                  <><span className="dcx-icon" data-side={it.side}>{open && it.general?<Portrait general={it.general}/>:<Glyph name={open?it.icon:'lock'} size={22}/>}</span>
                    <span><b>{it.name[locale]}</b><small>{team(it.side,zh)} · {sections[it.group][locale]}</small></span></>}
              </button>
            })}
          </div>
        </section>
        <article ref={details}>
          {chosen && <span className="dcx-num">№ {number(items.indexOf(chosen)+1)}</span>}
          {chosen?'award' in chosen?<AwardDetail h={chosen} locale={locale} calm={calm} book={book} update={received}/>
            :<RecordDetail key={chosen.id} entry={chosen} locale={locale} book={book} calm={calm}/> : <div className="dcx-unknown">
              <Glyph name="book" size={48}/><p>{zh?'没有符合条件的记录':'No matching records'}</p>
              <button onClick={()=>{find('');change('all');tab('all')}}>{zh?'清除筛选':'Reset filters'}</button></div>}
        </article>
      </div>
    </div>
  </section>
}
