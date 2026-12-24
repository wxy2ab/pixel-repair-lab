// The enemy at a glance: one bar for every wave, coloured by what its troops are proof against, and under it what each
// sort calls for. The player reads it before choosing towers, and again in the intel book while the battle runs.
import { useMemo, useState, type CSSProperties } from 'react'
import type { Locale } from '../../../shared/types'
import { ENEMIES } from './enemies'
import { GameIcon } from './icons'
import { answers, demandLooks, finalBoss, type BattleEvent, type WaveLook } from './outlook'
import { DEMAND_TEXT, PLAIN_TEXT, T, THEME_TEXT } from './text'
import { DEMANDS, type Demand } from './threat'
import { TOWERS } from './towers'
import { tx, type Text, type TowerKind } from './types'

const percent = (share: number) => Math.max(1, Math.round(share * 100)) + '%'
export const waveName = (n: number) => tx('第 ' + n + ' 波', 'Wave ' + n)
const bossName = (tier: 1 | 2 | 3, elite: boolean) => (elite ? T.eliteWave : tier === 3 ? T.bossFinal : tier === 2 ? T.bossBig : T.bossMini)

/** The sort of trouble a unit is, next to its name in every list of enemies. */
export function DemandTag({ demand, locale }: { demand: Demand | null; locale: Locale }) {
  return demand && <em data-demand={demand}>{DEMAND_TEXT[demand].tag[locale]}</em>
}

function describe(look: WaveLook, locale: Locale) {
  const parts = [waveName(look.index + 1)[locale]]
  if (look.boss) parts.push(bossName(look.boss, look.elite)[locale])
  else if (look.horde) parts.push(T.horde[locale])
  else if (look.theme && THEME_TEXT[look.theme]) parts.push(THEME_TEXT[look.theme][locale])
  parts.push(T.nextTotal(look.total)[locale])
  for (const d of DEMANDS) if (look.share[d] >= .01) parts.push(DEMAND_TEXT[d].name[locale] + ' ' + percent(look.share[d]))
  return parts.join(' · ')
}

/** The row of bars. With `onSelect` each bar is a button; without it the row is a picture of what is still to come. */
export function WaveStrip({ looks, locale, selected, done = 0, marks, onSelect, className }: {
  looks: WaveLook[]; locale: Locale; selected?: number; done?: number; marks?: Set<number>; onSelect?: (index: number) => void; className?: string
}) {
  const bars = looks.map(look => {
    const plain = Math.max(0, 1 - DEMANDS.reduce((n, d) => n + look.share[d], 0))
    const body = <>
      <span className="ht-bar-mark">{look.boss ? <GameIcon name="skull" size={look.boss === 3 ? 15 : 12} /> : marks?.has(look.index) ? '!' : null}</span>
      <span className="ht-bar-stack" style={{ '--h': look.weight } as CSSProperties}>
        {DEMANDS.map(d => look.share[d] >= .01 && <i key={d} data-demand={d} style={{ flexGrow: look.share[d] }} />)}
        {plain >= .01 && <i data-demand="plain" style={{ flexGrow: plain }} />}
      </span>
      <small>{look.index + 1}</small>
    </>
    const state = { 'data-boss': look.boss, 'data-done': look.index < done || undefined }
    return onSelect
      ? <button type="button" key={look.index} {...state} aria-pressed={look.index === selected} title={describe(look, locale)}
        aria-label={describe(look, locale)} onClick={() => onSelect(look.index)}>{body}</button>
      : <span key={look.index} {...state} data-now={look.index === selected || undefined}>{body}</span>
  })
  return <div className={'ht-strip' + (className ? ' ' + className : '')} role={onSelect ? 'group' : 'img'}
    aria-label={onSelect ? T.outlook[locale] : looks.filter(l => l.index >= done).slice(0, 4).map(l => describe(l, locale)).join('; ')}>{bars}</div>
}

/** Everything about a battle that a player should know before the first tower: who comes when, and what stops them. */
export function Forecast({ looks, events = [], offered, kept, locale, endless, onIntel }: {
  looks: WaveLook[]; events?: BattleEvent[]; offered: TowerKind[]; kept: TowerKind[]; locale: Locale; endless?: boolean; onIntel: (wave: number) => void
}) {
  const L = (t: Text) => t[locale]
  const zh = locale === 'zh'
  const [picked, pick] = useState(0)
  const demands = useMemo(() => demandLooks(looks), [looks])
  const boss = useMemo(() => finalBoss(looks), [looks])
  const marks = useMemo(() => new Set(events.flatMap(ev => ev.waves.map(w => w - 1))), [events])
  const look = looks[Math.min(picked, looks.length - 1)]
  return <section className="ht-forecast" aria-label={L(T.outlook)}>
    <header><span>{L(T.outlook)}{endless && <small>{zh ? `前 ${looks.length} 波` : `First ${looks.length} waves`}</small>}</span>
      <button type="button" className="ht-forecast-intel" aria-haspopup="dialog" onClick={() => onIntel(look.index)}>{L(T.intel)} (I)</button></header>
    <WaveStrip looks={looks} locale={locale} selected={look.index} marks={marks} onSelect={pick} />
    <div className="ht-forecast-wave" aria-live="polite">
      <strong>{L(waveName(look.index + 1))}{look.boss ? ' · ' + L(bossName(look.boss, look.elite))
        : look.horde ? ' · ' + L(T.horde) : look.theme && THEME_TEXT[look.theme] ? ' · ' + L(THEME_TEXT[look.theme]) : ''}</strong>
      {look.groups.map(g => <span key={g.kind} className="ht-chip" data-boss={ENEMIES[g.kind].boss ? true : undefined}
        title={ENEMIES[g.kind].blurb && L(ENEMIES[g.kind].blurb!)}>{L(ENEMIES[g.kind].name)}<b>×{g.count}</b><DemandTag demand={g.demand} locale={locale} /></span>)}
    </div>
    <ul>
      {demands.map(d => <DemandRow key={d.demand} look={d} offered={offered} kept={kept} locale={locale} />)}
      <li data-demand="plain"><i /><div><b>{L(PLAIN_TEXT)}</b> {zh ? '其余部队，什么塔都打得动' : 'Everyone else. Any tower will do'}</div></li>
    </ul>
    {boss && <p className="ht-forecast-boss"><GameIcon name="skull" size={16} /><span><b>{L(ENEMIES[boss.kind].name)}</b>
      {zh ? ' 在最后一波登场' : ' leads the last wave'}{boss.skill && <> · {L(boss.skill.name)}{zh ? '：' : ': '}{L(boss.skill.counter)}</>}</span></p>}
    {events.length > 0 && <p className="ht-forecast-events">{events.map(ev => <span key={ev.text.en} className="ht-chip ht-event-chip">
      {L(ev.text)}{ev.waves.length > 0 && <b>{zh ? '第 ' + ev.waves.join('、') + ' 波' : 'wave ' + ev.waves.join(', ')}</b>}</span>)}</p>}
  </section>
}

function DemandRow({ look, offered, kept, locale }: { look: ReturnType<typeof demandLooks>[number]; offered: TowerKind[]; kept: TowerKind[]; locale: Locale }) {
  const zh = locale === 'zh'
  const text = DEMAND_TEXT[look.demand]
  const able = offered.filter(kind => answers(kind, look.demand))
  const ready = able.some(kind => kept.includes(kind))
  const when = zh ? `第 ${look.first + 1} 波起` + (look.share ? `，最多占 ${percent(look.share)}（第 ${look.peak + 1} 波）` : '')
    : `from wave ${look.first + 1}` + (look.share ? `, up to ${percent(look.share)} (wave ${look.peak + 1})` : '')
  return <li data-demand={look.demand}><i />
    <div><b>{text.name[locale]}</b> {when}
      <small>{look.kinds.slice(0, 5).map(kind => ENEMIES[kind].name[locale]).join(zh ? '、' : ', ')}
        {look.boss && (look.kinds.length ? (zh ? '，' : ', ') : '') + ENEMIES[look.boss].name[locale] + (zh ? '也会飞' : ' flies too')}</small>
      <small className="ht-demand-help">{text.help[locale]}</small></div>
    <span className="ht-answers" data-none={!ready || undefined}>{able.map(kind => <span key={kind} title={TOWERS[kind].name[locale]} data-off={!kept.includes(kind) || undefined}
      style={{ color: TOWERS[kind].color }}><GameIcon name={kind} size={16} /></span>)}
      {!ready && <em>{able.length ? (zh ? '都停用了' : 'All left out') : (zh ? '本关没有对策塔，靠英雄' : 'No tower here answers it. Lean on the hero')}</em>}</span>
  </li>
}
