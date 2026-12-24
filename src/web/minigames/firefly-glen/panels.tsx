// Small parts shared by every card, the cards about people, days and wishes, and the first and last page.
import { useState, type CSSProperties, type ReactNode } from 'react'
import type { Chapter } from './chapters'
import { dreamById } from './dreams'
import { PromiseNote } from './Keepsakes'
import { target, WishStroke } from './WishStroke'
import { askOf, banquetPrice, banquetWait, bondOf, canCall, canCast, canFeast, canPaint, costOf, DAY, dayOf, decoPrice, festive, folkById, glowCap, growsNow, guestKey, hallNeeds, hallOpen, hourOf, lastDay, LEVELS, mainLevel, mainNeeds, nameOf, pays, progress, rankOf, relation, SEASON_DAYS, seasonOf, seasonsOf, SKILL, spotName, tellEntry, textOf, tierOf, warmth, workName, type Action, type Price, type Folk, type Gift, type Glen, type Goal, type Guest, type Wish } from './glen'
import { Icon, type IconName } from './icons'
import { OMENS, type OmenId } from './omens'
import { AGES, QUIRKS, TRAITS } from './people'
import { clock } from './postcard'
import { FESTIVALS, storyById, type MiracleId, type StoryId } from './tales'
import { missing } from './view/marks'
import type { Sitter } from './view/portraits'
import { wishById } from './wishes'
import { COATS, decoById, isMain, MAIN_IDS, PAINT_PRICE, stageOf } from './works'
import { ACT_WORDS, BONDS, CROP_WORDS, fill, GUESTS, HALLS, JOB_WORDS, MIRACLE_WORDS, PLACE_WORDS, RANKS, SEASONS, UI, WEATHERS, WORK_WORDS, type Locale, type Text } from './words'
import { FIELDS, plotById, roomById, ROOMS, type LandId, type MainId, type RoomId, type WorkId } from './world'

export type Card = { kind: 'wish' | 'folk' | 'field' | 'house' | 'hall' | 'mark' | 'main' | 'span' | 'slot' | 'corner'; id: string } | { kind: 'omen'; id: OmenId } | { kind: 'tree' | 'board' | 'guest' | 'sky' | 'goals' | 'boat' | 'town' | 'lands'; id: '' }
export type Tab = 'story' | 'people' | 'works' | 'below' | 'album' | 'settings'
/** Things a card can ask for without knowing any more than their names. */
export type Wanted = Extract<Action, { type: 'build' | 'raise' | 'lift' | 'grow' | 'ring' | 'deco' | 'give' | 'bless' | 'star' | 'deal' | 'banquet' | 'paint' | 'carve' | 'form' | 'call' | 'pray' | 'corner' }>
/** What every panel needs: the town, the language, faces and pictures, and a way to ask for things. */
export type Desk = {
  saveNotebook?(): void
  focusCorner?(at: { x: number; z: number; face?: number; story?: StoryId | '' }): void
  revisitBench?(): 'together' | 'letter' | 'away' | 'busy' | 'unknown'
  g: Glen; locale: Locale; face(f: Sitter): string; /** A little picture such as `deco:fountain`; empty until it has been painted. */ picture(key: string): string
  open(card: Card | null): void; cast(kind: MiracleId, at: { x: number; z: number; x2?: number; z2?: number; who?: number; other?: number; hall?: RoomId }): void; ask(what: Wanted): void
  /** Shows a building in another colour while somebody is choosing one. */ tryCoat(trial: { id: string; coat: number } | null): void
  offer(): void; answer(pick: 'a' | 'b'): void; follow(id: number): void; followed: number; visit(at: { room?: RoomId }): void
  /** Lands that can be visited, the one in the picture, and a way there. */
  lands: readonly LandId[]; land: LandId | 'all'; go(to: LandId | 'all'): void; /** Turns the picture to one of the good omens. */ see(id: OmenId): void; /** Opens somebody's page in the town book. */ read(id: number): void; /** Opens the town book at one of its parts. */ book(tab: Tab): void
}
export const words = (locale: Locale) => (text: Text, more?: Record<string, string | number>) => fill(text, locale, more)
export const cap = (s: string) => s && s[0].toUpperCase() + s.slice(1)

// ---- Small parts -----------------------------------------------------------------------------------------------------
export function Face({ f, desk, size = 44 }: { f: Sitter; desk: Pick<Desk, 'face' | 'locale'>; size?: number }) {
  const src = desk.face(f)
  return <span className="fg-face" style={{ '--size': size + 'px' } as CSSProperties}>{src ? <img src={src} alt="" draggable={false} /> : <b>{nameOf(f, desk.locale)[0]}</b>}</span>
}
export function Sheet({ kind, title, sub, lead, desk, children }: { kind: string; title: string; sub?: ReactNode; lead?: ReactNode; desk: Desk; children: ReactNode }) {
  return <section className="fg-card" data-kind={kind} aria-label={title}>
    <header>{lead}<div><h3>{title}</h3>{sub ? <p>{sub}</p> : null}</div>
      <button type="button" className="fg-x" aria-label={UI.close[desk.locale]} onClick={() => desk.open(null)}><Icon name="close" size={20} /></button></header>
    <div className="fg-card-body">{children}</div>
  </section>
}
export const Badge = ({ name, tone }: { name: IconName; tone?: string }) => <span className="fg-badge" data-kind={tone}><Icon name={name} size={26} /></span>
export const Bar = ({ share, label }: { share: number; label: string }) => <span className="fg-meter" role="img" aria-label={label}><i style={{ width: `${Math.max(0, Math.min(1, share)) * 100}%` }} /></span>
/** A picture's name for a building in the state it is in, or in another one. */
export const picOf = (g: Glen, id: string, tier = isMain(id) ? Math.max(1, mainLevel(g, id)) : tierOf(g, id), coat = g.coats[id] ?? 0, more: readonly string[] = g.lofts[id] ?? []) => id === 'tower' ? `work:tower:${seasonsOf(g) || seasonOf(g)}` : id === 'altar' ? `work:altar:${g.gods.gifts.join('')}` : `work:${id}:${tier}${coat || more.length ? ':' + coat : ''}${more.length ? ':' + more.join('-') : ''}`
/** A picture of a building or a pretty thing, or a plain drawing until it is there. */
export function Pic({ desk, name, icon, size = 52 }: { desk: Desk; name: string; icon: IconName; size?: number }) { const src = desk.picture(name); return <span className="fg-pic" style={{ '--size': size + 'px' } as CSSProperties}>{src ? <img src={src} alt="" draggable={false} /> : <Icon name={icon} size={size * .5} />}</span> }
export function Cost({ desk, cost }: { desk: Desk; cost: Price & { glow?: number } }) {
  const { g, locale } = desk; return <em className="fg-cost">{(['wood', 'food', 'crafts', 'glow'] as const).filter(k => (cost[k] ?? 0) > 0).map(k => <span key={k} data-short={g[k] < cost[k]! || undefined} title={UI[k][locale]}><Icon name={k} size={16} />{cost[k]}</span>)}</em>
}
/** How far something has come, as a row of small dots. */
export const Pips = ({ n, of, label }: { n: number; of: number; label: string }) => <span className="fg-pips" role="img" aria-label={label}>{Array.from({ length: of }, (_, i) => <i key={i} data-on={i < n || undefined} />)}</span>
/** What a hope or a skyboat brings, in words. */
export const giftWords = (gift: Gift, locale: Locale) => gift.k === 'deco' ? fill(UI.design, locale, { n: gift.deco ? decoById.get(gift.deco)!.name[locale] : '' }) : gift.k === 'star' ? fill(UI.oneStar, locale, { n: gift.n }) : `${UI[gift.k][locale]} ${gift.n}`
export const giftIcon = (gift: Gift): IconName => gift.k === 'deco' ? 'gift' : gift.k
/** A long table for the whole town, wherever a card has room for it. */
export function Feast({ desk }: { desk: Desk }) {
  const { g, locale } = desk, say = words(locale); if (!g.can.includes('stage') || g.stage < 2) return null
  const wait = banquetWait(g), cost = { wood: 0, food: banquetPrice(g), crafts: 0 }, why = wait ? say(UI.banquetWait, { n: wait }) : lastDay(g) ? say(UI.banquetFest) : hourOf(g) < 6 || hourOf(g) >= 17 ? say(UI.banquetLate) : say(UI.banquetSay)
  return <div className="fg-feast"><button type="button" className="fg-deal" disabled={!canFeast(g)} onClick={() => desk.ask({ type: 'banquet' })}><Icon name="feast" size={26} /><span><b>{say(UI.banquet)}</b><small>{why}</small></span><Cost desk={desk} cost={cost} /></button></div>
}
/** A miracle that goes straight to where it is wanted. */
export function Send({ kind, desk, done, onSend }: { kind: MiracleId; desk: Desk; done?: boolean; onSend: () => void }) {
  const { g, locale } = desk, known = g.known.includes(kind), level = LEVELS.findIndex(l => l.includes(kind)) + 1
  return <button type="button" className="fg-send" data-kind={kind} data-glow={known && !done && canCast(g, kind) || undefined} disabled={done || !known} onClick={onSend}>
    <Icon name={done ? 'check' : known ? kind : 'lock'} size={24} /><span>{MIRACLE_WORDS[kind].name[locale]}</span>
    {done ? null : known ? <small><Icon name="glow" size={15} />{costOf(g, kind)}</small> : <small>{level ? fill(UI.locked, locale, { n: level }) : workName(kind === 'song' ? 'shrine' : 'healtree')[locale]}</small>}
  </button>
}
export const Person = ({ f, desk, note, onOpen }: { f: Folk; desk: Desk; note?: string; onOpen?: () => void }) => <button type="button" className="fg-person" onClick={onOpen ?? (() => desk.open({ kind: 'folk', id: String(f.id) }))}><Face f={f} desk={desk} size={40} /><span><b>{nameOf(f, desk.locale)}</b>{note && <small>{note}</small>}</span></button>
/** What somebody is doing, such as "drinking tea · the square". */
export const doing = (f: Folk, locale: Locale) => { const act = f.act === 'walk' && f.next ? f.next.act === 'wish' ? ACT_WORDS.stroll : ACT_WORDS.walk : ACT_WORDS[f.act], at = spotName(f), where = (PLACE_WORDS[at] ?? WORK_WORDS[at as WorkId]?.name)?.[locale]; return cap(act[locale]) + (where ? ` · ${where}` : '') }
export const jobOf = (f: Folk) => f.age === 'kid' ? JOB_WORDS.kid : JOB_WORDS[f.job] ?? JOB_WORDS.none

// ---- Cards -----------------------------------------------------------------------------------------------------------
export function WishCard({ desk, w }: { desk: Desk; w: Wish }) {
  const { g, locale } = desk, say = words(locale), a = folkById(g, w.who), b = folkById(g, w.other); if (!a) return null
  const story = w.story ? storyById.get(w.story) : undefined, dream = w.dream ? dreamById.get(w.dream) : undefined, def = wishById.get(w.def), names = { a: nameOf(a, locale), b: nameOf(b, locale) }, hours = Math.max(1, Math.ceil((w.until - g.t) / 60)), left = missing(w)
  return <Sheet kind="wish" desk={desk} title={(story || dream) && b ? `${names.a} · ${names.b}` : names.a} lead={<button type="button" className="fg-lead" aria-label={names.a} onClick={() => desk.open({ kind: 'folk', id: String(a.id) })}><Face f={a} desk={desk} size={52} />{(story || dream) && b && <Face f={b} desk={desk} size={38} />}</button>}
    sub={<>{story ? `${say(UI.promise)} · ${say(story.name)} ${w.part + 1}/3` : dream ? say(UI.dreamOf, { n: say(dream.name), i: w.part + 1 }) : say(UI.wish)}{' · '}{say(UI.hoursLeft, { n: hours })}</>}>
    <p className="fg-say">{cap(say(askOf(w), names))}</p>
    {g.corners && <WishStroke key={w.id} desk={desk} w={w} />}
    <div className="fg-sends">{w.needs.map(kind => <Send key={kind} kind={kind} desk={desk} done={!left.includes(kind)} onSend={() => {
        if (g.corners && (w.story === 'bench' || w.story === 'sunring' || w.dream === 'starmap')) {
          if (!g.wishes.includes(w) || w.got.includes(kind)) return
          desk.cast(kind, target(w))
          if (!g.wishes.includes(w)) desk.focusCorner?.(w)
        } else desk.cast(kind, { x: w.x, z: w.z, who: a.id, other: w.other || undefined })
      }} />)}
      {!w.needs.length && def?.gift && <button type="button" className="fg-send" data-kind={def.gift[0]} data-glow={g[def.gift[0]] >= def.gift[1] || undefined} disabled={g[def.gift[0]] < def.gift[1]} onClick={() => desk.ask({ type: 'give', id: w.id })}><Icon name={def.gift[0]} size={24} /><span>{say(UI.giveThis, { n: say(UI[def.gift[0]]) })}</span><small>{def.gift[1]}</small></button>}
      {!w.needs.length && def?.deco && w.slot && (() => { const cost = decoPrice(g, def.deco), ok = pays(g, cost); return <button type="button" className="fg-deal" data-glow={ok || undefined} disabled={!ok} onClick={() => desk.ask({ type: 'deco', slot: w.slot, id: def.deco! })}><Pic desk={desk} name={'deco:' + def.deco} icon="deco" size={46} /><span><b>{say(UI.putUp, { n: say(decoById.get(def.deco)!.name) })}</b></span><Cost desk={desk} cost={cost} /></button> })()}
      {!w.needs.length && def?.coat && (() => { const ok = canPaint(g, a.home) && pays(g, PAINT_PRICE); return <button type="button" className="fg-deal" data-glow={ok || undefined} disabled={!ok} onClick={() => desk.ask({ type: 'paint', id: a.home, coat: def.coat! })}><Pic desk={desk} name={picOf(g, a.home, undefined, def.coat)} icon="paint" size={52} /><span><b>{say(UI.paintIn, { n: say(COATS[def.coat - 1].name) })}</b><small>{houseName(g, a.home, locale)}</small></span><Cost desk={desk} cost={PAINT_PRICE} /></button> })()}</div>
  </Sheet>
}
export function FolkCard({ desk, f }: { desk: Desk; f: Folk }) {
  const { g, locale } = desk, say = words(locale), known = g.folk.filter(o => o !== f && (relation(f, o) !== 'known' || f.home === o.home)).sort((p, q) => (relation(f, q) === 'love' ? 999 : bondOf(f, q.id)) - (relation(f, p) === 'love' ? 999 : bondOf(f, p.id))).slice(0, 6), wish = g.wishes.find(w => w.open && w.who === f.id)
  return <Sheet kind="folk" desk={desk} title={nameOf(f, locale)} lead={<Face f={f} desk={desk} size={64} />} sub={`${say(AGES[f.age])} · ${say(jobOf(f))} · ${say(TRAITS[f.trait])}`}>
    {f.title && <p className="fg-title"><Icon name="star" size={15} />{say(dreamById.get(f.title)!.title)}</p>}
    <p className="fg-quirk">{say(QUIRKS[f.quirk])}</p>
    <p className="fg-now"><Icon name="walk" size={17} />{doing(f, locale)}</p>
    <p className="fg-joy"><Icon name="joy" size={17} /><Bar share={f.joy / 100} label={`${say(UI.joy)} ${Math.round(f.joy)}`} /><b>{Math.round(f.joy)}</b></p>
    {g.can.includes('lives') && f.job && f.age !== 'kid' && <Craft f={f} locale={locale} />}
    <div className="fg-row"><button type="button" className="fg-soft" onClick={() => desk.read(f.id)}><Icon name="years" size={19} />{say(UI.lifeOf)}</button><button type="button" className="fg-soft" aria-pressed={desk.followed === f.id} onClick={() => desk.follow(desk.followed === f.id ? 0 : f.id)}><Icon name="watch" size={19} />{say(desk.followed === f.id ? UI.unfollow : UI.follow)}</button>
      {wish && <button type="button" className="fg-soft" onClick={() => desk.open({ kind: 'wish', id: String(wish.id) })}><Icon name="spark" size={19} />{say(UI.wish)}</button>}</div>
    <h4>{say(UI.bonds)}</h4>
    {known.length ? <ul className="fg-people">{known.map(o => <li key={o.id}><Person f={o} desk={desk} note={say(relation(f, o) === 'known' ? T_HOME : BONDS[relation(f, o)])} /></li>)}</ul> : <p className="fg-quiet">{say(UI.noBonds)}</p>}
    <h4>{say(UI.memories)}</h4>
    {f.memories.length ? <ol className="fg-notes">{[...f.memories].reverse().slice(0, 4).map((m, i) => <li key={i}><small>{fill(UI.day, locale, { n: Math.floor(m.t / DAY) - Math.floor(g.t0 / DAY) + 1 })}</small>{tellEntry(m, locale)}</li>)}</ol> : <p className="fg-quiet">{say(UI.noMemories)}</p>}
  </Sheet>
}
const T_HOME: Text = UI.sameRoof
/** How good somebody is at the trade of the day, and how far the next rank is. */
export function Craft({ f, locale }: { f: Folk; locale: Locale }) {
  const say = words(locale), rank = rankOf(f.skill), top = rank > 2, from = SKILL[rank], to = SKILL[Math.min(3, rank + 1)], share = top ? 1 : (f.skill - from) / Math.max(1, to - from)
  return <p className="fg-joy fg-craft"><Icon name="crafts" size={17} /><Bar share={share} label={`${say(UI.craft)} ${say(RANKS[rank])}`} /><b>{cap(say(RANKS[rank]))}</b></p>
}
export const houseName = (g: Glen, id: string, locale: Locale) => {
  const p = plotById.get(id); if (!p) return ''; if (p.work !== 'home') return WORK_WORDS[p.work as WorkId].name[locale]
  const all = g.folk.filter(f => f.home === id), [a, b] = all.map(f => nameOf(f, locale)); return all.length > 2 ? fill(UI.homeN, locale, { a }) : all.length === 2 ? fill(UI.home2, locale, { a, b }) : all.length ? fill(UI.home1, locale, { a }) : WORK_WORDS.cottage.name[locale]
}
export function GuestCard({ desk, guest }: { desk: Desk; guest: Guest }) {
  const { locale } = desk, say = words(locale), v = GUESTS[guest.id]
  return <Sheet kind="guest" desk={desk} title={say(v.name)} lead={<Badge name="guest" tone="guest" />}>
    <p className="fg-say">{say(textOf(guestKey(guest)))}</p>
    {!guest.answer && <div className="fg-choices"><button type="button" onClick={() => desk.answer('a')}>{say(v.a.do)}</button><button type="button" onClick={() => desk.answer('b')}>{say(v.b.do)}</button></div>}
  </Sheet>
}
export function HallCard({ desk, id }: { desk: Desk; id: RoomId }) {
  const { g, locale } = desk, say = words(locale), room = roomById.get(id)!, h = HALLS[id], state = g.halls[id], open = hallOpen(g, id), heartWaits = id === 'heart' && open && state === 0 && ROOMS.some(r => r.id !== 'heart' && g.halls[r.id] < 3), needs = state === 0 ? ['lamp' as const] : state === 1 ? hallNeeds(g, id) : []
  return <Sheet kind="hall" desk={desk} title={say(room.name)} lead={<Badge name="gate" />}>
    <p className="fg-say">{say(h.tale)}</p>
    <p>{!g.gate ? say(UI.gateShut) : !open || heartWaits ? say(heartWaits ? HEART : UI.hallShut) : state === 0 ? say(UI.hallDark) : state === 1 ? say(UI.hallLit, { n: needs.map(k => say(MIRACLE_WORDS[k].name)).join(locale === 'zh' ? '、' : ', ') }) : state === 2 ? say(UI.hallWoken) : say(UI.hallDone, { n: say(h.keep), m: say(h.boon) })}</p>
    {open && !heartWaits && needs.length > 0 && <div className="fg-sends">{needs.map(k => <Send key={k} kind={k} desk={desk} onSend={() => desk.cast(k, { x: room.x, z: 21, hall: id })} />)}</div>}
  </Sheet>
}
const HEART: Text = { zh: '先把另外六件旧物都带回来，根心才会听见你。', en: 'Bring back the other six keepsakes first. Then the heart will hear you.' }
export function FieldCard({ desk, id }: { desk: Desk; id: string }) {
  const { g, locale } = desk, say = words(locale), f = g.fields.find(q => q.id === id), at = FIELDS.find(q => q.id === id); if (!f || !at) return null
  return <Sheet kind="field" desk={desk} title={say(CROP_WORDS[f.crop])} lead={<Badge name="food" tone="tree" />} sub={say(UI.field)}>
    {!growsNow(g) ? <p className="fg-quiet">{say(UI.fieldWinter)}</p> : <><p className="fg-joy"><span>{say(UI.ripeness)}</span><Bar share={f.grow} label={say(UI.ripeness)} /><b>{Math.round(f.grow * 100)}%</b></p><p className="fg-joy"><span>{say(UI.moisture)}</span><Bar share={f.wet} label={say(UI.moisture)} /><b>{Math.round(f.wet * 100)}%</b></p>
      <p className="fg-quiet">{say(UI.fieldSay)}</p><div className="fg-sends">{(['rain', 'sun'] as const).map(k => <Send key={k} kind={k} desk={desk} onSend={() => desk.cast(k, { x: at.x, z: at.z })} />)}</div></>}
  </Sheet>
}
export function MarkCard({ desk, id }: { desk: Desk; id: StoryId }) {
  const { locale } = desk, say = words(locale), s = storyById.get(id)!
  return <Sheet kind="mark" desk={desk} title={say(s.name)} lead={<Badge name="heart" tone="thread" />} sub={say(UI.promise)}><p className="fg-say">{say(s.end)}</p><PromiseNote key={id} desk={desk} id={id} /><p className="fg-quiet">{say(UI.perk)}{locale === 'zh' ? '：' : ': '}{say(s.perk)}</p></Sheet>
}
export function SkyCard({ desk }: { desk: Desk }) {
  const { g, locale } = desk, say = words(locale), s = seasonOf(g), days = SEASON_DAYS - 1 - Math.floor((g.t / DAY - g.late) % SEASON_DAYS)
  return <Sheet kind="sky" desk={desk} title={`${say(SEASONS[s])} · ${say(UI.day, { n: dayOf(g) })}`} lead={<Badge name={g.sky.now} tone={g.sky.now === 'clear' ? 'sun' : 'rain'} />} sub={`${clock(hourOf(g))} · ${say(WEATHERS[g.sky.now])}`}>
    <h4>{say(UI.tomorrow)}</h4><ol className="fg-days">{g.sky.next.slice(0, 4).map((w, i) => <li key={i}><Icon name={w} size={26} /><small>{say(WEATHERS[w])}</small></li>)}</ol>
    <p className="fg-quiet"><Icon name="lamp" size={17} />{lastDay(g) ? festive(g) || hourOf(g) < 18 ? say(UI.feastToday, { n: say(FESTIVALS[s]) }) : say(UI.feastIn, { n: say(FESTIVALS[(s + 1) % 4]), d: SEASON_DAYS }) : say(UI.feastIn, { n: say(FESTIVALS[s]), d: days })}</p>
    <Feast desk={desk} />
  </Sheet>
}
type Aim = Pick<Goal, 'kind' | 'id'>
/** The card on which something is done for a goal or a hope, if there is one. */
function cardFor(g: Glen, { kind, id }: Aim): Card | null {
  switch (kind) {
    case 'form': case 'bough': case 'ring': case 'level': return { kind: 'tree', id: '' }
    case 'build': case 'homes': case 'settle': return { kind: 'board', id: '' }
    case 'omen': { const o = id ?? OMENS.find(q => canCall(g, q.id))?.id; return o ? { kind, id: o as OmenId } : { kind: 'town', id: '' } }
    case 'main': { const m = id ?? MAIN_IDS.find(q => mainNeeds(g, q) > 0); return m && g.mains[m as MainId] ? { kind, id: m } : null }
    case 'star': case 'sign': return g.mains.dome ? { kind: 'main', id: 'dome' } : null
    case 'bless': return g.mains.temple ? { kind: 'main', id: 'temple' } : null
    case 'trade': return g.boat ? { kind: 'boat', id: '' } : null
    case 'guest': return g.guest ? { kind, id: '' } : null
    case 'raise': return id && plotById.has(id) ? { kind: 'house', id } : null
    case 'pray': return { kind: 'house', id: 'altar' }
    default: return null
  }
}
/** An arrow from a line on the list to wherever something can be done about it. */
export function GoThere({ desk, aim, name }: { desk: Desk; aim: Aim; name: string }) {
  const say = words(desk.locale), to = cardFor(desk.g, aim); if (!to && !(aim.kind === 'loft' || aim.kind === 'raise' || aim.kind === 'paint')) return null
  return <button type="button" aria-label={`${say(UI.goThere)}: ${name}`} title={say(UI.goThere)} onClick={() => to ? desk.open(to) : desk.book('works')}><Icon name="next" size={18} /></button>
}
export function Goals({ g, chapter, locale, desk }: { g: Glen; chapter: Chapter; locale: Locale; desk?: Desk }) {
  const say = words(locale), line = (goal: Goal, i: number, extra: boolean) => { const ok = g.reached[i]
    return <li key={i} data-done={ok || undefined}><Icon name={ok ? extra ? 'star' : 'check' : extra ? 'unstar' : 'goal'} size={20} /><span>{say(goal.text)}</span>{goal.n > 1 && <b>{ok ? goal.n : progress(g, goal)}/{goal.n}</b>}{desk && !ok && <GoThere desk={desk} aim={goal} name={say(goal.text)} />}</li> }, day = g.won ? Math.floor(g.wonAt / DAY) - Math.floor(g.t0 / DAY) + 1 : dayOf(g)
  return <ul className="fg-goals">{g.goals.map((goal, i) => line(goal, i, false))}{g.extra.map((goal, i) => line(goal, g.goals.length + i, true))}
    <li data-done={g.won && day <= chapter.days || undefined} data-late={day > chapter.days || undefined}><Icon name={g.won && day <= chapter.days ? 'star' : 'unstar'} size={20} /><span>{say(UI.starDays, { n: chapter.days })}</span><b>{day}/{chapter.days}</b></li></ul>
}
export function GoalsCard({ desk, chapter }: { desk: Desk; chapter: Chapter }) {
  const say = words(desk.locale); return <Sheet kind="goals" desk={desk} title={say(chapter.title)} lead={<Badge name="goal" />} sub={say(UI.chapter, { n: chapter.n })}><Goals g={desk.g} chapter={chapter} locale={desk.locale} desk={desk} />{[...desk.g.goals, ...desk.g.extra].some(q => q.kind === 'banquet') && <Feast desk={desk} />}</Sheet>
}

// ---- How to play -----------------------------------------------------------------------------------------------------
const HELP: readonly (readonly [IconName, Text])[] = [['spark', UI.help1], ['net', UI.help2], ['tree', UI.help3], ['build', UI.help4], ['under', UI.help5], ['up', UI.help8], ['span', UI.help9], ['omen', UI.help10], ['flame', UI.help11], ['move', UI.help6], ['home', UI.help7]]
export const Guide = ({ locale }: { locale: Locale }) => <ul className="fg-help">{HELP.map(([icon, text]) => <li key={icon}><Icon name={icon} size={24} /><span>{text[locale]}</span></li>)}</ul>

// ---- First and last page ---------------------------------------------------------------------------------------------
/** Starting over replaces the one local save for this town or chapter. */
export function ConfirmRestart({ chapter, locale, cancel, confirm }: { chapter: boolean; locale: Locale; cancel(): void; confirm(): void }) {
  const say = words(locale)
  function back(from: HTMLElement) {
    from.closest<HTMLElement>('.fg-page, .firefly-glen')?.focus({ preventScroll: true })
    cancel()
  }
  return <div className="fg-confirm" role="group" aria-label={say(chapter ? UI.restart : UI.fresh)} onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); back(e.currentTarget) } }}>
    <p role="alert">{say(chapter ? UI.replaceChapter : UI.replaceTown)}</p>
    <div className="fg-row">
      <button type="button" className="fg-main" autoFocus onClick={e => back(e.currentTarget)}>{say(UI.cancel)}</button>
      <button type="button" className="fg-soft" onClick={confirm}>{say(chapter ? UI.confirmAgain : UI.confirmFresh)}</button>
    </div>
  </div>
}
export function Opening({ g, chapter, locale, kept, share, best, onBegin, onFresh }: { g: Glen; chapter?: Chapter; locale: Locale; kept: boolean; share: number; best: number; onBegin: () => void; onFresh: () => void }) {
  const say = words(locale), ready = share >= 1, [help, setHelp] = useState(false), [sure, setSure] = useState(false)
  return <section className="fg-letter" role="dialog" aria-label={say(chapter?.title ?? UI.title)}>
    <small>{chapter ? `${say(UI.chapter, { n: chapter.n })} · ${say(SEASONS[chapter.season])}` : say(UI.free)}</small>
    <h2>{say(chapter?.title ?? UI.title)}</h2>
    {best > 0 && <p className="fg-stars" role="img" aria-label={say(UI.stars, { n: best })}>{[1, 2, 3].map(i => <Icon key={i} name={i <= best ? 'star' : 'unstar'} size={22} />)}</p>}
    {sure ? <ConfirmRestart chapter={!!chapter} locale={locale} cancel={() => setSure(false)} confirm={onFresh} /> : <>
    <div className="fg-letter-body">{help ? <Guide locale={locale} /> : chapter ? <>{chapter.open.map((t, i) => <p key={i}>{say(t)}</p>)}<Goals g={g} chapter={chapter} locale={locale} /></>
      : <><p>{say(UI.freeSay)}</p>{kept && <p className="fg-kept"><Icon name="home" size={20} />{g.stage > 1 ? `${say(stageOf(g.stage).name)} · ` : ''}{say(UI.freeKept, { season: say(SEASONS[seasonOf(g)]), n: dayOf(g), folk: g.folk.length })}</p>}<p className="fg-quiet">{say(UI.saved)}</p></>}</div>
    <div className="fg-row"><button type="button" className="fg-main" disabled={!ready} onClick={onBegin}>{ready ? say(kept ? UI.keepOn : UI.start) : <><span className="fg-load" style={{ '--share': share } as CSSProperties} />{say(UI.loading)}</>}</button>
      {kept && ready && <button type="button" className="fg-soft" onClick={() => setSure(true)}>{say(chapter ? UI.restart : UI.fresh)}</button>}
      <button type="button" className="fg-soft" aria-pressed={help} onClick={() => setHelp(!help)}><Icon name="help" size={19} />{say(help ? UI.back : UI.help)}</button></div>
    </>}
  </section>
}
export function Ending({ g, chapter, locale, stars, nextHref, onStay, onAgain, next, coda }: { g: Glen; chapter: Chapter; locale: Locale; stars: number; nextHref?: string; next?: { label: string; run(): void }; coda?: string; onStay: () => void; onAgain: () => void }) {
  const say = words(locale)
  return <section className="fg-letter" role="dialog" aria-label={say(UI.done)}>
    <small>{say(UI.done)}</small><h2>{say(chapter.title)}</h2>
    <p className="fg-stars" data-big role="img" aria-label={say(UI.stars, { n: stars })}>{[1, 2, 3].map(i => <Icon key={i} name={i <= stars ? 'star' : 'unstar'} size={36} />)}</p>
    <div className="fg-letter-body"><p className="fg-say">{say(chapter.close)}</p>{coda && <p className="fg-say">{coda}</p>}<Goals g={g} chapter={chapter} locale={locale} /><p className="fg-quiet">{say(UI.ending)}</p></div>
    <div className="fg-row">{next ? <button className="fg-main" onClick={next.run}>{next.label}<Icon name="next" size={19} /></button> : <a className="fg-main" href={nextHref ?? '#minigames/firefly-glen'}>{say(nextHref ? UI.next : UI.free)}<Icon name="next" size={19} /></a>}<button type="button" className="fg-soft" onClick={onStay}>{say(UI.stay)}</button><button type="button" className="fg-soft" onClick={onAgain}>{say(UI.again)}</button></div>
  </section>
}

// ---- The bars --------------------------------------------------------------------------------------------------------
export function Jar({ g, locale, onOpen }: { g: Glen; locale: Locale; onOpen: () => void }) {
  const cap = glowCap(g), n = Math.floor(g.glow)
  return <button type="button" className="fg-jar" style={{ '--fill': Math.min(1, g.glow / cap) } as CSSProperties} aria-label={`${UI.glow[locale]} ${n} / ${cap}`} title={`${UI.glow[locale]} ${n} / ${cap}`} onClick={onOpen}><i /><Icon name="glow" size={20} /><b>{n}</b></button>
}
export const Stat = ({ icon, n, label }: { icon: IconName; n: number; label: string }) => <span role="img" aria-label={`${label} ${n}`} title={label}><Icon name={icon} size={18} /><b>{n}</b></span>
export const Stats = ({ g, locale }: { g: Glen; locale: Locale }) => <><Stat icon="folk" n={g.folk.length} label={UI.folk[locale]} /><Stat icon="joy" n={Math.round(warmth(g))} label={UI.joy[locale]} /><Stat icon="food" n={Math.floor(g.food)} label={UI.food[locale]} /><Stat icon="wood" n={Math.floor(g.wood)} label={UI.wood[locale]} />{(g.crafts >= 1 || !!g.tally.crafts) && <Stat icon="crafts" n={Math.floor(g.crafts)} label={UI.crafts[locale]} />}</>
