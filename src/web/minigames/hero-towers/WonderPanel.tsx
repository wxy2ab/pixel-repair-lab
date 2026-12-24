// What the player is told about the one thing only this map has: a card before the battle, a button beside the hero's skills, and
// a panel with every place of it, what can be done there, what that costs and whether this is a good moment.
import { useLayoutEffect, useRef, type CSSProperties } from 'react'
import type { Locale } from '../../../shared/types'
import type { Engine } from './engine'
import { GameIcon } from './icons'
import { tx, type MapDef, type Text } from './types'
import { BREWS, SPELLS } from './wonderPlay'
import { FAMILY_ICON, FAMILY_TEXT, MARKS, priced, WONDERS, type ActDef } from './wonders'
import { foremost, signOf, standing } from './wonderStatus'
import type { Spot, WonderWorks } from './wonderWorks'

export const WONDER_TEXT = {
  here: tx('本图新意', 'Only on this map'),
  walking: tx('英雄正赶过去', 'The hero is on the way'), busy: tx('动手中', 'At work'), stop: tx('取消', 'Cancel'),
  now: tx('正是时候', 'Now is the moment'), all: tx('全场', 'Whole map'),
}
/** What the three books are about. */
const BOOKS: Record<string, Text> = { flame: tx('火', 'Fire'), frost: tx('冰', 'Ice'), thunder: tx('雷', 'Thunder') }
/** Which way a statue looks: left, up, right, down the map. */
const ARROW = 'M12 20V4M5.500 10.500 12 4l6.500 6.500'

export function WonderIcon({ path, size = 24, turn = 0 }: { path: string; size?: number; turn?: number }) {
  return <svg className="ht-wonder-icon" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" style={turn ? { rotate: turn + 'deg' } : undefined}><path d={path} /></svg>
}

/** The wonder a map holds, for whoever only wants to tell about it. */
export const wonderOf = (map: MapDef) => (map.wonder ? WONDERS[map.wonder.of] : undefined)

/** One line for the world map and the endless setup. */
export function WonderLine({ map, locale }: { map: MapDef; locale: Locale }) {
  const def = wonderOf(map)
  return def ? <span className="ht-wonder-line" title={def.how[locale]} style={{ '--w': def.color } as CSSProperties}>
    <WonderIcon path={def.icon ?? FAMILY_ICON[def.family]} size={16} />{FAMILY_TEXT[def.family][locale]} · {def.name[locale]}</span> : null
}

/** The start card's word on it: why it is there and what one does with it. */
export function WonderCard({ map, locale }: { map: MapDef; locale: Locale }) {
  const def = wonderOf(map)
  return def ? <div className="ht-roster ht-wonder-brief" style={{ '--w': def.color } as CSSProperties}><span>{WONDER_TEXT.here[locale]}</span>
    <article>
      <i className="ht-wonder-badge"><WonderIcon path={def.icon ?? FAMILY_ICON[def.family]} size={28} /></i>
      <div><h3>{def.name[locale]}<small>{FAMILY_TEXT[def.family][locale]}</small></h3>
        <p>{def.story[locale]}</p>
        <p className="ht-wonder-how">{def.how[locale]}</p></div>
    </article>
  </div> : null
}

/** Sits beside the hero's skills. Its rim is that of the place that most deserves a look now. */
export function WonderButton({ works, locale, open, onClick }: { works: WonderWorks; locale: Locale; open: boolean; onClick: () => void }) {
  const { def } = works, best = foremost(works), name = def.name[locale]
  const at = best?.at ?? { state: 'dark' as const, ring: 1, text: '' }
  const word = at.state === 'ripe' ? WONDER_TEXT.now[locale] : best ? works.say(best.spot)?.[locale] : undefined
  return <button type="button" className="ht-wonder-button" data-state={at.state} aria-pressed={open} aria-haspopup="dialog" aria-keyshortcuts="m" onClick={onClick}
    title={[name + ' (M)', word].filter(Boolean).join(' · ')} aria-label={[name, word].filter(Boolean).join(' · ')}
    style={{ '--w': def.color, '--k': at.ring.toFixed(3) } as CSSProperties}>
    <WonderIcon path={best ? signOf(works, best.spot) : def.icon ?? FAMILY_ICON[def.family]} />
    <span data-short={FAMILY_TEXT[def.family][locale].length < 3 || undefined}>{FAMILY_TEXT[def.family][locale]}</span>
    {at.text && <b>{at.text}</b>}
  </button>
}

/** Seconds of work, rest between two uses, uses in all: what a player plans with. */
function tags(act: ActDef, zh: boolean): string[] {
  return [
    ...(!act.work ? [zh ? '英雄不必到场' : 'No hero needed'] : act.work >= .3 && act.work < 60 ? [zh ? `动手 ${act.work} 秒` : `${act.work} s of work`] : []),
    ...(act.cool ? [zh ? `每次歇 ${act.cool} 秒` : `${act.cool} s between uses`] : []),
    ...(act.uses === 1 ? [zh ? '本局一次' : 'Once a battle'] : act.uses ? [zh ? `本局 ${act.uses} 次` : `${act.uses} times a battle`] : []),
  ]
}

function Act({ engine, spot, index, locale, quick, onUse, onStop, onHover }: {
  engine: Engine; spot: Spot; index: number; locale: Locale; quick: boolean; onUse: () => void; onStop: () => void; onHover: (on: boolean) => void
}) {
  const works = engine.wonder!, act = spot.acts[index], zh = locale === 'zh'
  const job = works.job?.spot === spot.i && works.job.act === index ? works.job : null
  const why = job ? null : works.why(spot.i, index), price = works.price(spot, index)
  const near = act.span && engine.phase === 'play' ? works.crowd(spot, act) : -1, ripe = near >= 0 && !why && works.ripe(spot, act)
  // Where the hero gathers strength the work has no end of its own.
  const done = !job ? 0 : works.def.play.kind === 'channel' ? spot.gauge : job.t / job.need
  return <button type="button" className="ht-wonder-act" data-off={!!why || undefined} data-ripe={ripe || undefined} data-busy={!!job || undefined}
    data-poor={price > engine.gold || undefined} aria-disabled={!!why || undefined} aria-keyshortcuts={quick ? 'u' : undefined}
    onClick={job ? onStop : onUse} onPointerEnter={event => { if (event.pointerType === 'mouse') onHover(true) }} onPointerLeave={() => onHover(false)}
    onFocus={() => onHover(true)} onBlur={() => onHover(false)} style={{ '--done': done } as CSSProperties}>
    <span><strong>{act.name[locale]}{quick && <kbd>U</kbd>}</strong>
      {price > 0 && <b className="ht-cost"><GameIcon name="coin" size={14} />{price}</b>}</span>
    <span>{priced(act.note, n => works.worth(n))[locale]}</span>
    {job ? <em>{job.begun ? WONDER_TEXT.busy[locale] : WONDER_TEXT.walking[locale]} · {WONDER_TEXT.stop[locale]}</em>
      : <small>{why ? <i>{why[locale]}</i> : ripe ? <i data-tone="good">{WONDER_TEXT.now[locale]}</i> : null}
        {near >= 0 && <i>{zh ? `这段路上 ${near} 个敌人` : `${near} foes on this stretch`}</i>}
        {tags(act, zh).map(tag => <i key={tag}>{tag}</i>)}</small>}
  </button>
}

export function WonderPanel({ engine, spot: at, locale, onUse, onStop, onSpot, onHover, onCover, onClose }: {
  engine: Engine; spot: number; locale: Locale; onUse: (act: number) => void; onStop: () => void; onSpot: (spot: number) => void
  onHover: (act: number | null) => void; onCover: (right: number, bottom: number) => void; onClose: () => void
}) {
  const works = engine.wonder!, { def } = works, spot = works.spots[at] ?? works.spots[0], zh = locale === 'zh'
  const L = (t: Text) => t[locale]
  const offers = works.offers(spot), said = works.say(spot)
  const book = def.play.kind === 'brew' ? BREWS : def.play.kind === 'combo' ? SPELLS : null
  const word = (id: string) => L(BOOKS[id] ?? def.acts.find(a => a.id === id)?.name ?? tx(id, id))
  const boons = [
    works.might > 1.001 && (zh ? `塔的伤害 +${Math.round((works.might - 1) * 100)}%` : `towers +${Math.round((works.might - 1) * 100)}% damage`),
    works.haste > 1.001 && (zh ? `射速 +${Math.round((works.haste - 1) * 100)}%` : `+${Math.round((works.haste - 1) * 100)}% fire rate`),
    works.bounty > 1.001 && (zh ? `赏金 ×${works.bounty}` : `bounty ×${works.bounty}`),
    works.blessed > 0 && (zh ? `还有 ${Math.ceil(works.blessed)} 秒` : `${Math.ceil(works.blessed)} s left`),
  ].filter(Boolean)
  // Nothing left to do: then it says what was done.
  const done = spot.acts.filter((_, a) => spot.used[a] > 0).map(a => (spot.manned ? '' : L(a.name) + (zh ? '，' : ', ')) + L(priced(a.note, n => works.worth(n)))).join(zh ? '；' : '; ')
  const first = offers.find(a => !works.why(spot.i, a)) ?? offers[0]
  // Which part of the field it hides, so that the place it speaks of can be moved out from under it.
  const root = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const me = root.current?.getBoundingClientRect(), field = root.current?.closest('.hero-towers')?.getBoundingClientRect()
    if (!me || !field) return
    const low = me.width > field.width * .6
    onCover(low ? 0 : (field.right - me.left) / field.width, low ? (field.bottom - me.top) / field.height : 0)
  }, [spot, offers.length, works.known.size])
  useLayoutEffect(() => () => onCover(0, 0), [])
  // Chests are judged by comparing what all of them say, so all lines stand side by side.
  const spoken = works.spots.some(s => s.line) && def.play.kind === 'casket'
  return <div ref={root} className="ht-panel ht-wonder-panel" role="dialog" aria-label={L(def.name)} style={{ '--w': def.color } as CSSProperties}>
    <header><i className="ht-wonder-badge"><WonderIcon path={signOf(works, spot)} size={24} /></i>
      <span><small>{L(FAMILY_TEXT[def.family])}{spot.def.name ? ' · ' + L(spot.def.name) : ''}</small><strong>{L(def.name)}</strong></span>
      <button type="button" className="ht-close" onClick={onClose} aria-label={zh ? '关闭' : 'Close'}><GameIcon name="minus" /></button></header>
    <p className="ht-wonder-how">{L(def.how)}</p>
    {works.spots.length > 1 && <div className="ht-wonder-spots" data-spoken={spoken || undefined} role="group" aria-label={zh ? '各处' : 'Places'}>
      {works.spots.map((s, i) => {
        const now = standing(works, s), spent = s.gone || works.spent(s)
        const name = s.def.name ? L(s.def.name) : zh ? `第 ${i + 1} 处` : `Place ${i + 1}`
        return <button type="button" key={i} aria-pressed={s === spot} data-state={now.state} data-spent={spent || undefined} onClick={() => onSpot(i)}
          title={[name, works.say(s)?.[locale]].filter(Boolean).join(' · ')} aria-label={name} style={{ '--k': now.ring.toFixed(3) } as CSSProperties}>
          {s.mark && s.mark in MARKS ? <WonderIcon path={MARKS[s.mark]} size={20} />
            : def.play.kind === 'dials' ? <WonderIcon path={ARROW} size={20} turn={s.turn * 90 - 90} /> : <b>{i + 1}</b>}
          {spoken && <span>{(s.stage ? works.say(s) : s.line)?.[locale]}</span>}
        </button>
      })}
    </div>}
    {said && !(spoken && spot.line) && <p className="ht-wonder-state" role="status">{L(said)}</p>}
    {offers.length > 0 && <div className="ht-wonder-acts" data-many={offers.length > 3 || undefined}>
      {offers.map(a => <Act key={spot.acts[a].id} engine={engine} spot={spot} index={a} locale={locale} quick={a === first} onUse={() => onUse(a)} onStop={onStop}
        onHover={on => onHover(on ? a : null)} />)}
    </div>}
    {!offers.length && !said && <p className="ht-wonder-state">{!done ? zh ? '这里已经没有要做的事了' : 'There is nothing left to do here'
      : (spot.manned ? zh ? '已经上岗：' : 'On duty: ' : zh ? '已经办完：' : 'Done: ') + done}</p>}
    {boons.length > 0 && <p className="ht-wonder-boon"><GameIcon name="star" size={14} />{boons.join(' · ')}</p>}
    {book && <div className="ht-wonder-book"><span className="ht-section">{zh ? `试过的配对 ${works.known.size}/${Object.keys(book).length}` : `Pairs you know: ${works.known.size} of ${Object.keys(book).length}`}</span>
      {[...works.known].filter(key => key in book).map(key => <p key={key}><b>{key.split('+').map(word).join(def.play.kind === 'combo' ? ' → ' : ' + ')}</b>
        <strong>{L(book[key].name)}</strong>{L(priced(book[key].note, n => works.worth(n)))}</p>)}</div>}
  </div>
}
