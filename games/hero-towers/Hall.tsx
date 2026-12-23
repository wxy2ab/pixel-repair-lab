import { useLayoutEffect, useRef, useState } from 'react'
import type { Locale } from '../../src/shared/types'
import { ACHIEVEMENTS, GROUPS, progress, type Achievement, type Group, type Journal } from '../../src/web/minigames/hero-towers/achievements'
import { GameIcon } from '../../src/web/minigames/hero-towers/icons'
import { Medal, Trophy } from './Medal'
import './hall.css'
import { Chest, RewardDetail, RewardLink, RewardVault, useWardrobe } from './Rewards'

export { Trophy }

const groups = Object.keys(GROUPS) as Group[]
const categories = ['all', ...groups] as const
const statuses = ['all', 'earned', 'locked'] as const
// Arrange the gallery in rounds so every category has a place in the first screenful.
const collections = groups.map(g => ACHIEVEMENTS.filter(a => a.group === g))
const longest = Math.max(...collections.map(g => g.length))
const gallery: Achievement[] = []
for (let i = 0; i < longest; i++) {
  for (const group of collections) if (group[i]) gallery.push(group[i])
}
const ranks = new Map<string, number>()
for (const a of ACHIEVEMENTS) {
  const series = ACHIEVEMENTS.filter(entry => entry.metric === a.metric)
  if (series.length > 1) ranks.set(a.id, series.indexOf(a) + 1)
}

export function Hall({ locale, journal }: {locale: Locale; journal: Journal}) {
  const zh = locale === 'zh'
  const [category, choose] = useState<typeof categories[number]>('all')
  const [status, filter] = useState<typeof statuses[number]>('all')
  const [history, setHistory] = useState(false)
  const [vault, setVault] = useState(false)
  const closet = useWardrobe(journal,locale)
  const [search, setSearch] = useState('')
  const list = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (list.current) list.current.scrollTop = 0
  }, [category, status, search, history])

  const names = {
    all: zh ? '全部' : 'All',
    earned: zh ? '已解锁' : 'Unlocked',
    locked: zh ? '未解锁' : 'Locked',
  }
  const title = zh ? '成就殿' : 'Hall of Achievements'
  const groupName = (g: typeof category) => g === 'all' ? (zh ? '全部成就' : 'All awards') : GROUPS[g][locale]
  const earned = (a: Achievement) => Object.hasOwn(journal.unlocked, a.id)
  const stamp = (a: Achievement) => journal.unlocked[a.id]
  const unlocked = ACHIEVEMENTS.filter(earned)
  const total = ACHIEVEMENTS.length
  const percent = Math.round(100 * unlocked.length / total)
  const description = (a: Achievement) => (!earned(a) && a.hint ? a.hint : a.description)[locale]
  const categoriesWithCounts = categories.map(group => {
    const items = group === 'all' ? ACHIEVEMENTS : ACHIEVEMENTS.filter(a => a.group === group)
    return {group, count: items.filter(earned).length, total: items.length}
  })
  const query = search.trim().toLowerCase()
  const matches = gallery.filter(a => {
    if (category !== 'all' && category !== a.group) return false
    const show = history ? 'earned' : status
    if (show !== 'all' && (show === 'earned') !== earned(a)) return false
    // Search only text the player can see, including clues for undiscovered secrets.
    return (a.title[locale] + ' ' + description(a)).toLowerCase().includes(query)
  })
  const language = zh ? 'zh-CN' : 'en-GB'
  const day = new Intl.DateTimeFormat(language, {year:'numeric', month:'short', day:'numeric'})
  const at = new Intl.DateTimeFormat(language, {hourCycle:'h23', hour:'2-digit', minute:'2-digit', second:'2-digit'})
  const days = new Map<string, Achievement[]>()
  if (history) {
    for (const a of matches.sort((a,b) => stamp(b) - stamp(a))) {
      const date = day.format(stamp(a))
      if (!days.has(date)) days.set(date, [])
      days.get(date)!.push(a)
    }
  }

  function entry(a: Achievement) {
    const done = earned(a)
    const imported = journal.imported[a.id]
    const value = done ? a.target : Math.min(progress(journal, a), a.target)
    return <article className="hall-entry" data-id={a.id} data-earned={done} key={a.id}>
      <Medal group={a.group} metric={a.metric} rank={ranks.get(a.id)} earned={done}/>
      <div className="hall-caption">
        <div className="hall-heading">
          <h3>{a.title[locale]}</h3>
          <span>{GROUPS[a.group][locale]}</span>
        </div>
        <p>{!done && a.hint && <b>{zh ? '线索 · ' : 'Hint · '}</b>}{description(a)}</p>
        {done ? <div className="hall-date">
          <span>✓ {imported ? (zh ? '补认' : 'Imported') : names.earned}</span>
          <time dateTime={new Date(stamp(a)).toISOString()}>{day.format(stamp(a))} {at.format(stamp(a))}</time>
        </div> : <div className="hall-meter">
          <GameIcon name="seal" size={15}/>
          <progress max={a.target} value={value} aria-label={a.title[locale]} />
          <span>{value.toLocaleString(language)} / {a.target.toLocaleString(language)}</span>
        </div>}
        <RewardLink id={a.id} closet={closet}/>
      </div>
    </article>
  }

  return <section className="hall frame" data-vault={vault} aria-label={title}>
    <header className="hall-summary">
      <div className="hall-title"><Trophy/><h2>{title}</h2></div>
      <div className="hall-total">
        <div><span>{names.earned} <strong>{unlocked.length} / {total}</strong></span><strong>{percent}%</strong></div>
        <progress value={unlocked.length} max={total} aria-label={zh ? '总解锁进度' : 'Total unlocked'}/>
      </div>
      <div className="hall-tabs">
      <button type="button" className="hall-vault" aria-pressed={vault} onClick={() => {setVault(!vault); setHistory(false)}}>
        <Chest/>{vault ? (zh?'成就列表':'Awards') : (zh?'奖励库':'Rewards')}
        {!vault && closet.pending>0 && <strong>{closet.pending}</strong>}
      </button>
      <button type="button" className="hall-history" aria-pressed={history} onClick={() => {setHistory(!history);setVault(false)}}>
        <GameIcon name="timeWarp" size={20}/>{zh ? '解锁历程' : 'Timeline'}
      </button>
      </div>
    </header>
    {vault ? <RewardVault closet={closet}/> : <>
    <nav className="hall-categories" aria-label={zh ? '成就类别' : 'Categories'}>
      {categoriesWithCounts.map(({group,count,total}) => <button type="button" key={group}
        aria-pressed={group === category} onClick={() => choose(group)}>
        <Medal group={group} earned={count === total}/>
        <span>{groupName(group)}</span><small>{count} / {total}</small>
      </button>)}
    </nav>
    <div className="hall-control">
      <select value={category} onChange={e => choose(e.target.value as typeof category)} aria-label={zh ? '成就类别' : 'Categories'}>
        {categories.map(group => <option key={group} value={group}>{groupName(group)}</option>)}
      </select>
      <div className="hall-filters">
        {statuses.map(s => <button type="button" key={s} aria-pressed={history ? s === 'earned' : status === s}
          onClick={() => {setHistory(false); filter(s)}}>{names[s]}</button>)}
      </div>
      <input type="search" value={search} onChange={e => setSearch(e.target.value)}
        placeholder={zh ? '搜索成就或线索' : 'Find an award or clue'} aria-label={zh ? '搜索成就' : 'Search awards'}/>
      <span role="status">{zh ? matches.length + ' 项' : matches.length + (matches.length === 1 ? ' award' : ' awards')}</span>
    </div>
    <div ref={list} className="hall-items" role="region" aria-label={zh ? '成就列表' : 'Achievements'} tabIndex={0}>
      {history && matches.some(a => journal.imported[a.id]) && <small className="hall-imported">
        {zh ? '旧存档未记录获得时间。标有「补认」的日期是本次识别进度的时间。'
          : 'Older saves lack timestamps. Imported awards show when the game first recognized them.'}
      </small>}
      {history ? Array.from(days, ([date, entries]) => <section className="hall-day" key={date}>
        <h3>{date} <span>{zh ? entries.length + ' 项' : entries.length + (entries.length === 1 ? ' award' : ' awards')}</span></h3>
        <div className="hall-grid">{entries.map(entry)}</div>
      </section>) : <div className="hall-grid">{matches.map(entry)}</div>}
      {!matches.length && <div className="hall-empty">
        <Trophy/>
        <p>{query ? (zh ? '没找到符合条件的成就。' : 'No matching achievements.')
          : !history && status === 'locked' ? (zh ? '这一组已全部解锁。' : 'Every award here is yours.')
          : (zh ? '暂时没有解锁记录。' : 'No unlocks here yet.')}</p>
        <button type="button" onClick={() => {choose('all'); filter('all'); setHistory(false); setSearch('')}}>
          {zh ? '查看全部成就' : 'Show all awards'}
        </button>
      </div>}
    </div>
    </>}
    {closet.item && <RewardDetail closet={closet} item={closet.item}/>}
  </section>
}
