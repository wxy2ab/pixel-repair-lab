// The achievements: who the player has become, everything there is to earn with what proves it, and the way to the wardrobe.
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Locale } from '../../../../shared/types'
import { Icon } from '../../../icons'
import { hush, say } from '../desk'
import { raceById } from '../content'
import { Glyph, raceGlyph, type GlyphName } from '../glyphs'
import { claim, EARLY, has, isVeiled, piecesOf, progressOf, readyOf, rewardOf, stateOf, takeOff, unlockOf, wear, worn, type Laurels, type Origin } from '../honours/laurels'
import { HONOURS } from '../honours/list'
import { changeLaurels, readLaurels } from '../honours/shelf'
import type { Honour, Series } from '../honours/types'
import { whereTo } from '../honours/where'
import { MAPS } from '../maps'
import { readSave, writeSave } from '../save'
import { tally, taskOf, type Won } from '../tasks'
import { folds } from '../text'
import type { RaceId } from '../types'
import type { Desk } from './App'
import { Emblem, Keepsake, ShiftCard } from './emblems'
import { SLOT_NAMES, wearable } from './fresh'
import { useMedia } from './hooks'
import { dayOf, RACE_TONE } from './parts'
import { progress, watched } from './progress'
import { Wardrobe } from './Wardrobe'

const SERIES: Record<Series, [zh: string, en: string, glyph: GlyphName]> = {
  campaign: ['战役', 'Campaign', 'flag'], radar: ['雷达与克制', 'Radar and counters', 'radar'], gate: ['守门与占点', 'Gate and places', 'gate'], human: ['星环卫队', 'Ring Guard', raceGlyph('human')], swarm: ['虫群', 'Swarm', raceGlyph('swarm')],
  radiant: ['光辉族', 'Radiants', raceGlyph('radiant')], dark: ['暗械', 'Dark Machines', raceGlyph('dark')], meteor: ['陨岩族', 'Meteor Kin', raceGlyph('meteor')], command: ['指挥', 'Command', 'chief'], free: ['自由与无尽', 'Free and endless', 'dice'],
}
const ORDER = Object.keys(SERIES) as Series[]
type Filter = 'all' | 'ready' | 'open' | 'done' | 'veiled'
const isRace = (series: Series): series is RaceId => series in RACE_TONE
const toneOf = (series: Series) => isRace(series) ? RACE_TONE[series] : '#9fc4ff'
/** The people somebody has led to the most victories in the campaign. */
export function homeOf(won: Won): RaceId { const count = new Map<RaceId, number>(); for (const n of Object.keys(won)) { const { race } = taskOf(Number(n)); count.set(race, (count.get(race) ?? 0) + 1) } return [...count].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'human' }
/** Where something has been earned, in a few words. */
function placeOf({ purpose, race, foe, task, map }: Origin, locale: Locale) {
  const s = say(locale), name = (id: RaceId) => raceById.get(id)!.name[locale], field = MAPS.find(o => o.id === map)?.name[locale]
  if (purpose === 'task' && task) return s('任务「', 'Task “') + taskOf(task).name[locale] + s('」', '”')
  return [purpose === 'endless' ? s('无尽守门', 'Endless watch') : s('自由对战', 'Free battle'), foe ? name(race) + s(' 对 ', ' against ') + name(foe) : name(race), field].filter(Boolean).join(' · ')
}
/** The card of whoever keeps this shift: what is worn on it and how far they have come. */
export function Shift({ laurels, won, locale, trying }: { laurels: Laurels; won: Won; locale: Locale; trying?: ReturnType<typeof rewardOf> }) {
  const s = say(locale), { all, won: done } = tally(won), ready = HONOURS.filter(o => stateOf(laurels, won, o.id) !== 'open').length, waves = watched()
  return <ShiftCard locale={locale} race={homeOf(won)} title={trying?.slot === 'title' ? trying : worn(laurels, 'title')} badge={trying?.slot === 'badge' ? trying : worn(laurels, 'badge')}
    numbers={[{ value: String(done), label: s('任务', 'Tasks') }, { value: String(all), label: s('星', 'Stars') }, { value: String(ready), label: s('成就', 'Honours') }, { value: String(waves), label: s('守住的波数', 'Waves held') }]} />
}

export function Honours({ desk, id }: { desk: Desk; id?: string }) {
  const [laurels, setLaurels] = useState(readLaurels), change = (work: (old: Laurels) => Laurels) => setLaurels(changeLaurels(work))
  if (id?.startsWith('wear')) return <Wardrobe desk={desk} laurels={laurels} change={change} asked={id.slice(5) || undefined} />
  return <Catalogue desk={desk} laurels={laurels} change={change} asked={id} />
}

function Catalogue({ desk, laurels, change, asked }: { desk: Desk; laurels: Laurels; change: (work: (old: Laurels) => Laurels) => void; asked?: string }) {
  const { locale, go, swap } = desk, s = say(locale), { won } = progress(), waiting = readyOf(laurels, won), [filter, setFilter] = useState<Filter>(() => !asked && waiting.length ? 'ready' : 'all'), [series, setSeries] = useState<Series | 'all'>('all'), small = useMedia('(max-width: 860px)')
  const kept = (o: Honour) => { const state = stateOf(laurels, won, o.id); switch (filter) { case 'ready': return state === 'ready'; case 'open': return state === 'open'; case 'done': return state !== 'open'; case 'veiled': return !!o.hidden; default: return true } }
  const shown = HONOURS.filter(o => (series === 'all' || o.series === series) && kept(o)), chosen = HONOURS.find(o => o.id === asked) ?? (small ? undefined : shown[0])
  const open = (id?: string) => swap({ at: 'archive', shelf: 'honours', id }), done = HONOURS.filter(o => stateOf(laurels, won, o.id) !== 'open').length
  const gather = (ids: readonly string[]) => { change(old => ids.reduce((all, id) => claim(all, won, id), old)); if (filter === 'ready' && waiting.every(id => ids.includes(id))) setFilter('done') }
  const filters: [id: Filter, name: string, n?: number][] = [['all', s('全部', 'All')], ['ready', s('可领取', 'To collect'), waiting.length], ['open', s('未完成', 'Still open')], ['done', s('已完成', 'Done')], ['veiled', s('隐藏', 'Hidden')]]
  return <div className="fl-honours">
    <section className="fl-honours-head"><Shift laurels={laurels} won={won} locale={locale} />
      <div><p className="fl-honours-sum"><b>{done}</b> / {HONOURS.length}<i style={hush({ '--share': done / HONOURS.length })} aria-hidden="true" /></p>
        <div className="fl-honours-do">{waiting.length > 0 && <button type="button" className="df-go" data-sign="claimed" onClick={() => gather(waiting)}><Glyph name="star" size={20} />{s(`全部领取（${waiting.length}）`, `Collect all ${waiting.length}`)}</button>}
          <button type="button" className="df-plain" onClick={() => go({ at: 'archive', shelf: 'honours', id: 'wear' })}><Glyph name="lamp" size={20} />{s('衣柜', 'Wardrobe')}</button></div></div></section>
    <div className="fl-honours-pick"><div className="fl-tabs">{filters.map(([id, name, n]) => <button type="button" key={id} aria-pressed={id === filter} onClick={() => setFilter(id)}>{name}{!!n && <em>{n}</em>}</button>)}</div>
      <div className="fl-honours-series">{(['all', ...ORDER] as const).map(id => <button type="button" key={id} aria-pressed={id === series} style={id === 'all' ? undefined : hush({ '--tone': toneOf(id) })} onClick={() => setSeries(id)}>{id === 'all' ? s('所有系列', 'All series') : <><Glyph name={SERIES[id][2]} size={18} />{SERIES[id][locale === 'zh' ? 0 : 1]}</>}</button>)}</div></div>
    <div className="fl-honours-body"><div className="fl-honours-list">{ORDER.map(one => {
      const list = shown.filter(o => o.series === one), all = HONOURS.filter(o => o.series === one)
      return list.length > 0 && <section key={one} style={hush({ '--tone': toneOf(one) })}><h2><Glyph name={SERIES[one][2]} size={20} />{SERIES[one][locale === 'zh' ? 0 : 1]}<small>{all.filter(o => stateOf(laurels, won, o.id) !== 'open').length} / {all.length}</small></h2>
        <ul>{list.map(o => <li key={o.id}><Row honour={o} laurels={laurels} won={won} locale={locale} chosen={o === chosen} onOpen={() => open(o.id)} /></li>)}</ul></section>
    })}{!shown.length && <p className="df-note">{filter === 'ready' ? s('没有等着领的奖励。', 'No reward is waiting.') : filter === 'done' ? s('这里还没有完成的。打完第一课就有一枚徽章。', 'Nothing done here yet. The first lesson already brings a badge.') : s('这一类里没有。', 'None of this kind.')}</p>}</div>
      {chosen && <Detail key={chosen.id} honour={chosen} laurels={laurels} change={change} won={won} desk={desk} onGather={() => gather([chosen.id])} onClose={small ? () => open() : undefined} />}</div>
  </div>
}

function Row({ honour: { id, name, how, hidden }, laurels, won, locale, chosen, onOpen }: { honour: Honour; laurels: Laurels; won: Won; locale: Locale; chosen: boolean; onOpen: () => void }) {
  const s = say(locale), state = stateOf(laurels, won, id), veiled = isVeiled(laurels, won, id), { done, of } = progressOf(laurels, won, id), reward = rewardOf(id)
  return <button type="button" className="fl-honour" data-state={state} data-veiled={veiled || undefined} aria-pressed={chosen} onClick={onOpen}>
    <Emblem reward={reward} size={54} dim={state === 'open'} />
    <span><b>{veiled ? s('还没到这一段', 'Not that far yet') : name[locale]}</b><small>{folds((veiled ? hidden! : how)[locale])}</small>{of > 1 && state === 'open' && <i style={hush({ '--share': done / of })} aria-hidden="true" />}</span>
    <em>{state === 'ready' ? s('可领取', 'Collect') : state === 'claimed' ? <Glyph name="star" size={18} /> : of > 1 ? `${done} / ${of}` : ''}</em>
  </button>
}

function Detail({ honour, laurels, change, won, desk, onGather, onClose }: { honour: Honour; laurels: Laurels; change: (work: (old: Laurels) => Laurels) => void; won: Won; desk: Desk; onGather: () => void; onClose?: () => void }) {
  const { locale, go } = desk, s = say(locale), { id, name, how, hidden, series } = honour, state = stateOf(laurels, won, id), veiled = isVeiled(laurels, won, id), { done, of } = progressOf(laurels, won, id), reward = rewardOf(id), pieces = piecesOf(laurels, id), unlock = unlockOf(laurels, won, id), mine = has(laurels, reward.id), on = mine && worn(laurels, reward.slot, reward.race)?.id === reward.id
  const box = useRef<HTMLElement>(null), where = useMemo(() => whereTo(laurels, won, id), [laurels, won, id])
  const set = () => {
    if (!where) return
    if (where.at === 'task') { go({ at: 'map', task: where.task }); return }
    const { free } = readSave(), { seed: _seed, ...rules } = where.at === 'free' ? where.rules : { race: where.race ?? free.race }
    writeSave({ free: { ...free, ...rules } }); go({ at: where.at })
  }
  useEffect(() => { if (onClose) box.current?.focus({ preventScroll: true }) }, [onClose])
  return <aside ref={box} className="fl-honour-card" data-sheet={onClose ? true : undefined} tabIndex={-1} style={hush({ '--tone': toneOf(series) })} aria-label={veiled ? undefined : name[locale]} onKeyDown={event => { if (event.key === 'Escape' && onClose) { event.stopPropagation(); onClose() } }}>
    {onClose && <button type="button" className="df-close" aria-label={s('关闭', 'Close')} onClick={onClose}><Icon name="close" size={18} /></button>}
    <header><Emblem reward={reward} size={112} dim={state === 'open'} /><div><small>{SERIES[series][locale === 'zh' ? 0 : 1]} · {id}</small><h2>{veiled ? s('还没到这一段', 'Not that far yet') : name[locale]}</h2><p>{folds((veiled ? hidden! : how)[locale])}</p></div></header>
    {(of > 1 || state === 'open') && <p className="fl-honour-share"><span>{s('进度', 'Progress')}</span><i style={hush({ '--share': done / of })} aria-hidden="true" /><b>{done} / {of}</b></p>}
    {pieces && !veiled && <ul className="fl-honour-pieces">{pieces.map(o => <li key={o.id} data-on={o.done || undefined}>{o.name[locale]}</li>)}</ul>}
    {unlock && <p className="fl-honour-proof"><Glyph name="flag" size={18} /><span><b>{unlock.at ? s(`${dayOf(unlock.at, locale)} 完成`, `Done on ${dayOf(unlock.at, locale)}`) : EARLY[locale]}</b>{[unlock.from && placeOf(unlock.from, locale), unlock.note?.[locale]].filter(Boolean).map(text => <small key={text}>{text}</small>)}{!unlock.at && <small>{s('成就开张之前就打下的，日期没有记录', 'From before honours were kept, so there is no date')}</small>}</span></p>}
    <section className="fl-honour-reward"><h3>{s('奖励', 'Reward')} · {SLOT_NAMES[reward.slot][locale === 'zh' ? 0 : 1]}{reward.race && <small>{s(`只给${raceById.get(reward.race)!.name.zh}用`, `only for ${raceById.get(reward.race)!.name.en}`)}</small>}</h3>
      {mine && !wearable(reward.slot) ? <Keepsake reward={reward} locale={locale} /> : <p><b>{reward.name[locale]}</b>{reward.about[locale]}</p>}</section>
    <div className="df-ways">
      {state === 'ready' && <button type="button" className="df-go" data-sign="claimed" onClick={onGather}><Glyph name="star" size={20} />{s('领取奖励', 'Collect the reward')}</button>}
      {mine && wearable(reward.slot) && <button type="button" className={on ? 'df-plain' : 'df-go'} data-sign={on ? 'off' : 'on'} onClick={() => { change(old => on ? takeOff(old, reward.id) : wear(old, reward.id)) }}>{on ? s('摘下', 'Take off') : s('佩戴', 'Put on')}</button>}
      {where && <button type="button" className="df-go" onClick={set}><Glyph name={where.at === 'task' ? 'map' : where.at === 'free' ? 'swords' : 'gate'} size={20} />{where.at === 'task' ? s(`去「${taskOf(where.task).name.zh}」`, `Go to “${taskOf(where.task).name.en}”`) : where.at === 'free' ? s('去自由对战', 'To a free battle') : s('去守门', 'To the gate')}</button>}
      {wearable(reward.slot) && <button type="button" className="df-plain" onClick={() => go({ at: 'archive', shelf: 'honours', id: 'wear.' + reward.id })}><Glyph name="eye" size={18} />{s('试穿', 'Try it on')}</button>}
    </div>
  </aside>
}
