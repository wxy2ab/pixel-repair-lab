// Cards, lists and the town book: everything in the valley that is read rather than watched.
import { useState, type CSSProperties, type ReactNode } from 'react'
import type { Chapter } from './chapters'
import { affords, bondOf, canCast, costOf, DAY, dayOf, doneWork, festive, folkById, glowCap, hallNeeds, hallOpen, hourOf, lastDay, LEVELS, nameOf, nextLevel, priceOf, progress, relation, SEASON_DAYS, seasonOf, spotName, tellEntry, warmth, type Folk, type Glen, type Goal, type Guest, type Wish } from './glen'
import { Icon, type IconName } from './icons'
import { AGES, QUIRKS, TRAITS } from './people'
import { captionOf, clock, dateOf } from './postcard'
import type { Finish, Photo } from './save'
import { FESTIVALS, storyById, wishById, type MiracleId, type StoryId } from './tales'
import { missing } from './view/marks'
import { ACT_WORDS, BONDS, CROP_WORDS, fill, GUESTS, HALLS, JOB_WORDS, MIRACLE_WORDS, PLACE_WORDS, SEASONS, UI, WEATHERS, WORK_WORDS, type Locale, type Text } from './words'
import { FIELDS, plotById, roomById, ROOMS, type RoomId, type WorkId } from './world'

export type Card = { kind: 'wish' | 'folk' | 'field' | 'house' | 'hall' | 'mark'; id: string } | { kind: 'tree' | 'board' | 'guest' | 'sky' | 'goals'; id: '' }
export type Tab = 'story' | 'people' | 'works' | 'below' | 'album' | 'settings'
/** What every panel needs: the valley, the language, faces, and a way to ask for things. */
export type Desk = {
  g: Glen; locale: Locale; face(f: Folk): string; open(card: Card | null): void; cast(kind: MiracleId, at: { x: number; z: number; who?: number; other?: number; hall?: RoomId }): void
  offer(): void; build(work: WorkId): void; answer(pick: 'a' | 'b'): void; follow(id: number): void; followed: number; visit(at: { room?: RoomId }): void
}
const words = (locale: Locale) => (text: Text, more?: Record<string, string | number>) => fill(text, locale, more)
const cap = (s: string) => s && s[0].toUpperCase() + s.slice(1)

// ---- Small parts -----------------------------------------------------------------------------------------------------
export function Face({ f, desk, size = 44 }: { f: Folk; desk: Pick<Desk, 'face' | 'locale'>; size?: number }) {
  const src = desk.face(f)
  return <span className="fg-face" style={{ '--size': size + 'px' } as CSSProperties}>{src ? <img src={src} alt="" draggable={false} /> : <b>{nameOf(f, desk.locale)[0]}</b>}</span>
}
function Sheet({ kind, title, sub, lead, desk, children }: { kind: string; title: string; sub?: ReactNode; lead?: ReactNode; desk: Desk; children: ReactNode }) {
  return <section className="fg-card" data-kind={kind} aria-label={title}>
    <header>{lead}<div><h3>{title}</h3>{sub ? <p>{sub}</p> : null}</div>
      <button type="button" className="fg-x" aria-label={UI.close[desk.locale]} onClick={() => desk.open(null)}><Icon name="close" size={20} /></button></header>
    <div className="fg-card-body">{children}</div>
  </section>
}
const Badge = ({ name, tone }: { name: IconName; tone?: string }) => <span className="fg-badge" data-kind={tone}><Icon name={name} size={26} /></span>
const Bar = ({ share, label }: { share: number; label: string }) => <span className="fg-meter" role="img" aria-label={label}><i style={{ width: `${Math.max(0, Math.min(1, share)) * 100}%` }} /></span>
/** A miracle that goes straight to where it is wanted. */
function Send({ kind, desk, done, onSend }: { kind: MiracleId; desk: Desk; done?: boolean; onSend: () => void }) {
  const { g, locale } = desk, known = g.known.includes(kind), level = LEVELS.findIndex(l => l.includes(kind)) + 1
  return <button type="button" className="fg-send" data-kind={kind} data-glow={known && !done && canCast(g, kind) || undefined} disabled={done || !known} onClick={onSend}>
    <Icon name={done ? 'check' : known ? kind : 'lock'} size={24} /><span>{MIRACLE_WORDS[kind].name[locale]}</span>
    {done ? null : known ? <small><Icon name="glow" size={15} />{costOf(g, kind)}</small> : <small>{fill(UI.locked, locale, { n: level })}</small>}
  </button>
}
const Person = ({ f, desk, note }: { f: Folk; desk: Desk; note?: string }) => <button type="button" className="fg-person" onClick={() => desk.open({ kind: 'folk', id: String(f.id) })}><Face f={f} desk={desk} size={40} /><span><b>{nameOf(f, desk.locale)}</b>{note && <small>{note}</small>}</span></button>
/** What somebody is doing, such as "drinking tea · the square". */
export const doing = (f: Folk, locale: Locale) => { const act = f.act === 'walk' && f.next ? f.next.act === 'wish' ? ACT_WORDS.stroll : ACT_WORDS.walk : ACT_WORDS[f.act], at = spotName(f), where = (PLACE_WORDS[at] ?? WORK_WORDS[at as WorkId]?.name)?.[locale]; return cap(act[locale]) + (where ? ` · ${where}` : '') }
export const jobOf = (f: Folk) => f.age === 'kid' ? JOB_WORDS.kid : JOB_WORDS[f.job] ?? JOB_WORDS.none

// ---- Cards -----------------------------------------------------------------------------------------------------------
export function WishCard({ desk, w }: { desk: Desk; w: Wish }) {
  const { g, locale } = desk, say = words(locale), a = folkById(g, w.who), b = folkById(g, w.other); if (!a) return null
  const story = w.story ? storyById.get(w.story) : undefined, ask = story ? story.steps[w.part].ask : wishById.get(w.def)!.ask, names = { a: nameOf(a, locale), b: nameOf(b, locale) }, hours = Math.max(1, Math.ceil((w.until - g.t) / 60)), left = missing(w)
  return <Sheet kind="wish" desk={desk} title={story && b ? `${names.a} · ${names.b}` : names.a} lead={<button type="button" className="fg-lead" aria-label={names.a} onClick={() => desk.open({ kind: 'folk', id: String(a.id) })}><Face f={a} desk={desk} size={52} />{story && b && <Face f={b} desk={desk} size={38} />}</button>}
    sub={<>{story ? `${say(UI.promise)} · ${say(story.name)} ${w.part + 1}/3` : say(UI.wish)}{' · '}{say(UI.hoursLeft, { n: hours })}</>}>
    <p className="fg-say">{cap(say(ask, names))}</p>
    <div className="fg-sends">{w.needs.map(kind => <Send key={kind} kind={kind} desk={desk} done={!left.includes(kind)} onSend={() => desk.cast(kind, { x: w.x, z: w.z, who: a.id, other: w.other || undefined })} />)}</div>
  </Sheet>
}
export function FolkCard({ desk, f }: { desk: Desk; f: Folk }) {
  const { g, locale } = desk, say = words(locale), known = g.folk.filter(o => o !== f && (relation(f, o) !== 'known' || f.home === o.home)).sort((p, q) => (relation(f, q) === 'love' ? 999 : bondOf(f, q.id)) - (relation(f, p) === 'love' ? 999 : bondOf(f, p.id))).slice(0, 6), wish = g.wishes.find(w => w.open && w.who === f.id)
  return <Sheet kind="folk" desk={desk} title={nameOf(f, locale)} lead={<Face f={f} desk={desk} size={64} />} sub={`${say(AGES[f.age])} · ${say(jobOf(f))} · ${say(TRAITS[f.trait])}`}>
    <p className="fg-quirk">{say(QUIRKS[f.quirk])}</p>
    <p className="fg-now"><Icon name="walk" size={17} />{doing(f, locale)}</p>
    <p className="fg-joy"><Icon name="joy" size={17} /><Bar share={f.joy / 100} label={`${say(UI.joy)} ${Math.round(f.joy)}`} /><b>{Math.round(f.joy)}</b></p>
    <div className="fg-row"><button type="button" className="fg-soft" aria-pressed={desk.followed === f.id} onClick={() => desk.follow(desk.followed === f.id ? 0 : f.id)}><Icon name="watch" size={19} />{say(desk.followed === f.id ? UI.unfollow : UI.follow)}</button>
      {wish && <button type="button" className="fg-soft" onClick={() => desk.open({ kind: 'wish', id: String(wish.id) })}><Icon name="spark" size={19} />{say(UI.wish)}</button>}</div>
    <h4>{say(UI.bonds)}</h4>
    {known.length ? <ul className="fg-people">{known.map(o => <li key={o.id}><Person f={o} desk={desk} note={say(relation(f, o) === 'known' ? T_HOME : BONDS[relation(f, o)])} /></li>)}</ul> : <p className="fg-quiet">{say(UI.noBonds)}</p>}
    <h4>{say(UI.memories)}</h4>
    {f.memories.length ? <ol className="fg-notes">{[...f.memories].reverse().map((m, i) => <li key={i}><small>{fill(UI.day, locale, { n: Math.floor(m.t / DAY) - Math.floor(g.t0 / DAY) + 1 })}</small>{tellEntry(m, locale)}</li>)}</ol> : <p className="fg-quiet">{say(UI.noMemories)}</p>}
  </Sheet>
}
const T_HOME: Text = { zh: '同住', en: 'same roof' }
export const houseName = (g: Glen, id: string, locale: Locale) => {
  const p = plotById.get(id); if (!p) return ''; if (p.work !== 'home') return WORK_WORDS[p.work as WorkId].name[locale]
  const all = g.folk.filter(f => f.home === id), [a, b] = all.map(f => nameOf(f, locale)); return all.length > 2 ? fill(UI.homeN, locale, { a }) : all.length === 2 ? fill(UI.home2, locale, { a, b }) : all.length ? fill(UI.home1, locale, { a }) : WORK_WORDS.cottage.name[locale]
}
export function HouseCard({ desk, id }: { desk: Desk; id: string }) {
  const { g, locale } = desk, say = words(locale), p = plotById.get(id)!, home = p.work === 'home', here = g.folk.filter(f => f.inside === id), crew = g.folk.filter(f => (home ? f.home : f.job) === id && !here.includes(f))
  return <Sheet kind="house" desk={desk} title={houseName(g, id, locale)} lead={<Badge name={home ? 'joy' : 'build'} />} sub={home ? undefined : say(WORK_WORDS[p.work as WorkId].use)}>
    <h4>{say(UI.whoHere)}</h4>{here.length ? <ul className="fg-people">{here.map(f => <li key={f.id}><Person f={f} desk={desk} note={cap(say(ACT_WORDS[f.act]))} /></li>)}</ul> : <p className="fg-quiet">{say(UI.nobody)}</p>}
    {crew.length > 0 && <><h4>{say(home ? UI.lives : UI.whoWorks)}</h4><ul className="fg-people">{crew.map(f => <li key={f.id}><Person f={f} desk={desk} note={doing(f, locale)} /></li>)}</ul></>}
  </Sheet>
}
export function TreeCard({ desk }: { desk: Desk }) {
  const { g, locale } = desk, say = words(locale), need = nextLevel(g), n = Math.min(Math.floor(g.glow), need - g.fed), next = LEVELS[g.level] ?? []
  return <Sheet kind="tree" desk={desk} title={say(UI.tree)} lead={<Badge name="tree" tone="tree" />} sub={<>{say(UI.treeLevel, { n: g.level })} <span className="fg-pips">{[1, 2, 3, 4, 5].map(i => <i key={i} data-on={i <= g.level || undefined} />)}</span></>}>
    <p>{say(need ? UI.treeSay : UI.treeFull)}</p>
    {need > 0 && <><p className="fg-joy" data-kind="glow"><Icon name="glow" size={18} /><Bar share={g.fed / need} label={`${g.fed} / ${need}`} /><b>{g.fed}/{need}</b></p>
      <p className="fg-quiet">{g.level === 3 ? `${say(UI.unlocks, { n: say(MIRACLE_WORDS.lamp.name) })} · ${say(UI.unlockGate)}` : next.length ? say(UI.unlocks, { n: next.map(k => say(MIRACLE_WORDS[k].name)).join(' + ') }) : say(UI.unlockCheap)}</p>
      <button type="button" className="fg-main" data-glow={g.glow >= need - g.fed || undefined} disabled={n < 1} onClick={desk.offer}><Icon name="glow" size={22} />{say(UI.offer, { n: Math.max(0, n) })}</button></>}
  </Sheet>
}
export function BoardCard({ desk }: { desk: Desk }) {
  const { g, locale } = desk, say = words(locale), s = g.site
  return <Sheet kind="board" desk={desk} title={s ? say(UI.site, { n: say(WORK_WORDS[s.work].name) }) : say(UI.board)} lead={<Badge name="build" />} sub={<span className="fg-stock"><Icon name="wood" size={16} /><b>{Math.floor(g.wood)}</b><Icon name="food" size={16} /><b>{Math.floor(g.food)}</b></span>}>
    {s ? <><p>{say(WORK_WORDS[s.work].use)}</p><p className="fg-joy" data-kind="build"><Icon name="build" size={17} /><Bar share={s.done / s.need} label={`${Math.round(s.done / s.need * 100)}%`} /><b>{Math.min(99, Math.round(s.done / s.need * 100))}%</b></p></>
      : g.offers.length ? <ul className="fg-offers">{g.offers.map(w => { const cost = priceOf(w), ok = affords(g, w); return <li key={w}><button type="button" disabled={!ok} onClick={() => desk.build(w)}><span><b>{say(WORK_WORDS[w].name)}</b><small>{say(WORK_WORDS[w].use)}</small></span>
        <em><span data-short={g.wood < cost.wood || undefined}><Icon name="wood" size={16} />{cost.wood}</span><span data-short={g.food < cost.food || undefined}><Icon name="food" size={16} />{cost.food}</span></em></button></li> })}</ul> : <p className="fg-quiet">{say(UI.noOffer)}</p>}
  </Sheet>
}
export function GuestCard({ desk, guest }: { desk: Desk; guest: Guest }) {
  const { locale } = desk, say = words(locale), v = GUESTS[guest.id]
  return <Sheet kind="guest" desk={desk} title={say(v.name)} lead={<Badge name="guest" tone="guest" />}>
    <p className="fg-say">{say(guest.answer ? v[guest.answer].out : v.say)}</p>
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
    {seasonOf(g) === 3 ? <p className="fg-quiet">{say(UI.fieldWinter)}</p> : <><p className="fg-joy"><span>{say(UI.ripeness)}</span><Bar share={f.grow} label={say(UI.ripeness)} /><b>{Math.round(f.grow * 100)}%</b></p><p className="fg-joy"><span>{say(UI.moisture)}</span><Bar share={f.wet} label={say(UI.moisture)} /><b>{Math.round(f.wet * 100)}%</b></p>
      <p className="fg-quiet">{say(UI.fieldSay)}</p><div className="fg-sends">{(['rain', 'sun'] as const).map(k => <Send key={k} kind={k} desk={desk} onSend={() => desk.cast(k, { x: at.x, z: at.z })} />)}</div></>}
  </Sheet>
}
export function MarkCard({ desk, id }: { desk: Desk; id: StoryId }) {
  const { locale } = desk, say = words(locale), s = storyById.get(id)!
  return <Sheet kind="mark" desk={desk} title={say(s.name)} lead={<Badge name="heart" tone="thread" />} sub={say(UI.promise)}><p className="fg-say">{say(s.end)}</p><p className="fg-quiet">{say(UI.perk)}{locale === 'zh' ? '：' : ': '}{say(s.perk)}</p></Sheet>
}
export function SkyCard({ desk }: { desk: Desk }) {
  const { g, locale } = desk, say = words(locale), s = seasonOf(g), days = SEASON_DAYS - 1 - Math.floor((g.t / DAY - g.late) % SEASON_DAYS)
  return <Sheet kind="sky" desk={desk} title={`${say(SEASONS[s])} · ${say(UI.day, { n: dayOf(g) })}`} lead={<Badge name={g.sky.now} tone={g.sky.now === 'clear' ? 'sun' : 'rain'} />} sub={`${clock(hourOf(g))} · ${say(WEATHERS[g.sky.now])}`}>
    <h4>{say(UI.tomorrow)}</h4><ol className="fg-days">{g.sky.next.slice(0, 4).map((w, i) => <li key={i}><Icon name={w} size={26} /><small>{say(WEATHERS[w])}</small></li>)}</ol>
    <p className="fg-quiet"><Icon name="lamp" size={17} />{lastDay(g) ? festive(g) || hourOf(g) < 18 ? say(UI.feastToday, { n: say(FESTIVALS[s]) }) : say(UI.feastIn, { n: say(FESTIVALS[(s + 1) % 4]), d: SEASON_DAYS }) : say(UI.feastIn, { n: say(FESTIVALS[s]), d: days })}</p>
  </Sheet>
}
export function Goals({ g, chapter, locale }: { g: Glen; chapter: Chapter; locale: Locale }) {
  const say = words(locale), line = (goal: Goal, i: number, extra: boolean) => { const ok = g.reached[i]; return <li key={i} data-done={ok || undefined}><Icon name={ok ? extra ? 'star' : 'check' : extra ? 'unstar' : 'goal'} size={20} /><span>{say(goal.text)}</span>{goal.n > 1 && <b>{ok ? goal.n : progress(g, goal)}/{goal.n}</b>}</li> }, day = g.won ? Math.floor(g.wonAt / DAY) - Math.floor(g.t0 / DAY) + 1 : dayOf(g)
  return <ul className="fg-goals">{g.goals.map((goal, i) => line(goal, i, false))}{g.extra.map((goal, i) => line(goal, g.goals.length + i, true))}
    <li data-done={g.won && day <= chapter.days || undefined} data-late={day > chapter.days || undefined}><Icon name={g.won && day <= chapter.days ? 'star' : 'unstar'} size={20} /><span>{say(UI.starDays, { n: chapter.days })}</span><b>{day}/{chapter.days}</b></li></ul>
}
export function GoalsCard({ desk, chapter }: { desk: Desk; chapter: Chapter }) {
  const say = words(desk.locale); return <Sheet kind="goals" desk={desk} title={say(chapter.title)} lead={<Badge name="goal" />} sub={say(UI.chapter, { n: chapter.n })}><Goals g={desk.g} chapter={chapter} locale={desk.locale} /></Sheet>
}

// ---- The town book ---------------------------------------------------------------------------------------------------
const TABS: readonly (readonly [Tab, IconName, Text])[] = [['story', 'book', UI.story], ['people', 'folk', UI.people], ['works', 'build', UI.works], ['below', 'under', UI.below], ['album', 'photo', UI.album], ['settings', 'gear', UI.settings]]
export type BookProps = { desk: Desk; tab: Tab; onTab(tab: Tab): void; onClose(): void; photos: Photo[]; onSave(p: Photo): void; onRemove(id: number): void; finish: Finish; onFinish(f: Finish): void; sound: boolean; onSound(): void; onRestart(): void }
export function Book(p: BookProps) {
  const { desk, tab } = p, { g, locale } = desk, say = words(locale), first = Math.floor(g.t0 / DAY)
  const [shown, setShown] = useState(0), [sure, setSure] = useState(false), photo = p.photos.find(q => q.id === shown), days = new Map<number, typeof g.log>(); for (const e of [...g.log].reverse()) { const d = Math.floor(e.t / DAY) - first + 1; days.set(d, [...days.get(d) ?? [], e]) }
  return <section className="fg-book" role="dialog" aria-label={say(UI.book)}>
    <header><div role="tablist" aria-label={say(UI.book)}>{TABS.map(([id, icon, text]) => <button type="button" role="tab" key={id} aria-selected={tab === id} aria-label={say(text)} onClick={() => { setShown(0); setSure(false); p.onTab(id) }}><Icon name={icon} size={22} /><span>{say(text)}</span></button>)}</div>
      <button type="button" className="fg-x" aria-label={say(UI.close)} onClick={p.onClose}><Icon name="close" size={22} /></button></header>
    <div className="fg-page" role="tabpanel" key={tab} tabIndex={0} aria-label={say(TABS.find(t => t[0] === tab)![2])}>
      {tab === 'story' && (g.log.length ? [...days].map(([d, list]) => <section key={d} className="fg-day"><h3>{say(UI.day, { n: d })}</h3><ol className="fg-notes">{list.map(e => <li key={e.id} data-big={e.big || undefined} data-kind={e.kind}><small>{clock(e.t % DAY / 60)}</small>{tellEntry(e, locale)}</li>)}</ol></section>) : <p className="fg-quiet">{say(UI.noLog)}</p>)}
      {tab === 'people' && <ul className="fg-folk">{g.folk.map(f => <li key={f.id}><button type="button" onClick={() => desk.open({ kind: 'folk', id: String(f.id) })}><Face f={f} desk={desk} size={56} /><span><b>{nameOf(f, locale)}</b><small>{say(jobOf(f))}</small><small>{doing(f, locale)}</small></span><em><Icon name="heart" size={14} />{Math.round(f.joy)}</em></button></li>)}</ul>}
      {tab === 'works' && <>
        <button type="button" className="fg-main" onClick={() => desk.open({ kind: 'board', id: '' })}><Icon name="build" size={21} />{g.site ? say(UI.site, { n: say(WORK_WORDS[g.site.work].name) }) : say(UI.board)}</button>
        <h3>{say(UI.built)}</h3><ul className="fg-list">{(Object.keys(WORK_WORDS) as WorkId[]).filter(w => w === 'cottage' ? true : doneWork(g, w)).map(w => <li key={w}><b>{say(WORK_WORDS[w].name)}{w === 'cottage' ? ` × ${g.built.filter(b => b.startsWith('h')).length}` : ''}</b><small>{say(WORK_WORDS[w].use)}</small></li>)}{g.marks.map(m => <li key={m} data-kind="mark"><b><Icon name="heart" size={15} />{say(storyById.get(m)!.name)}</b><small>{say(storyById.get(m)!.perk)}</small></li>)}</ul></>}
      {tab === 'below' && (g.gate ? <ul className="fg-list">{ROOMS.map(r => { const open = hallOpen(g, r.id), s = g.halls[r.id]; return <li key={r.id} data-off={!open || undefined}><button type="button" onClick={() => { desk.visit({ room: r.id }); desk.open({ kind: 'hall', id: r.id }) }}><Icon name={!open ? 'lock' : s === 0 ? 'lamp' : s === 1 ? hallNeeds(g, r.id)[0] ?? 'check' : s === 2 ? 'walk' : 'check'} size={24} /><span><b>{say(r.name)}</b><small>{s > 2 ? say(UI.hallDone, { n: say(HALLS[r.id].keep), m: say(HALLS[r.id].boon) }) : say(HALLS[r.id].tale)}</small></span></button></li> })}</ul> : <p className="fg-quiet">{say(UI.gateShut)} {say(UI.help5)}</p>)}
      {tab === 'album' && (photo ? <figure className="fg-photo"><img src={photo.src} alt={captionOf(photo, locale)} /><figcaption>{captionOf(photo, locale)}<small>{dateOf(photo, locale)}</small></figcaption>
        <div className="fg-row"><button type="button" className="fg-main" onClick={() => p.onSave(photo)}><Icon name="save" size={20} />{say(UI.save)}</button><button type="button" className="fg-soft" onClick={() => { p.onRemove(photo.id); setShown(0) }}><Icon name="bin" size={19} />{say(UI.remove)}</button><button type="button" className="fg-soft" onClick={() => setShown(0)}>{say(UI.back)}</button></div></figure>
        : p.photos.length ? <ul className="fg-album">{[...p.photos].reverse().map(q => <li key={q.id}><button type="button" onClick={() => setShown(q.id)} aria-label={`${captionOf(q, locale)} ${dateOf(q, locale)}`}><img src={q.src} alt="" loading="lazy" /><small>{q.words ? captionOf(q, locale) : dateOf(q, locale)}</small></button></li>)}</ul> : <p className="fg-quiet">{say(UI.empty)}</p>)}
      {tab === 'settings' && <>
        <h3>{say(UI.finish)}</h3><div className="fg-choice" role="group" aria-label={say(UI.finish)}>{(['auto', 'high', 'mid', 'low'] as const).map(f => <button type="button" key={f} aria-pressed={p.finish === f} onClick={() => p.onFinish(f)}>{say(UI[f])}</button>)}</div>
        <h3>{say(UI.sound)}</h3><div className="fg-choice" role="group" aria-label={say(UI.sound)}>{[true, false].map(on => <button type="button" key={String(on)} aria-pressed={p.sound === on} onClick={() => { if (p.sound !== on) p.onSound() }}>{say(on ? UI.on : UI.off)}</button>)}</div>
        <h3>{say(UI.help)}</h3><Guide locale={locale} />
        <h3>{say(UI.restart)}</h3>{sure ? <div className="fg-row"><button type="button" className="fg-main" onClick={p.onRestart}>{say(UI.restart)}</button><button type="button" className="fg-soft" onClick={() => setSure(false)}>{say(UI.cancel)}</button></div> : <button type="button" className="fg-soft" onClick={() => setSure(true)}>{say(g.chapter ? UI.restart : UI.fresh)}</button>}
      </>}
    </div>
  </section>
}
const HELP: readonly (readonly [IconName, Text])[] = [['spark', UI.help1], ['net', UI.help2], ['tree', UI.help3], ['build', UI.help4], ['under', UI.help5], ['move', UI.help6], ['home', UI.help7]]
export const Guide = ({ locale }: { locale: Locale }) => <ul className="fg-help">{HELP.map(([icon, text]) => <li key={icon}><Icon name={icon} size={24} /><span>{text[locale]}</span></li>)}</ul>

// ---- First and last page ---------------------------------------------------------------------------------------------
export function Opening({ g, chapter, locale, kept, share, best, onBegin, onFresh }: { g: Glen; chapter?: Chapter; locale: Locale; kept: boolean; share: number; best: number; onBegin: () => void; onFresh: () => void }) {
  const say = words(locale), ready = share >= 1, [help, setHelp] = useState(false)
  return <section className="fg-letter" role="dialog" aria-label={say(chapter?.title ?? UI.title)}>
    <small>{chapter ? `${say(UI.chapter, { n: chapter.n })} · ${say(SEASONS[chapter.season])}` : say(UI.free)}</small>
    <h2>{say(chapter?.title ?? UI.title)}</h2>
    {best > 0 && <p className="fg-stars" role="img" aria-label={say(UI.stars, { n: best })}>{[1, 2, 3].map(i => <Icon key={i} name={i <= best ? 'star' : 'unstar'} size={22} />)}</p>}
    <div className="fg-letter-body">{help ? <Guide locale={locale} /> : chapter ? <>{chapter.open.map((t, i) => <p key={i}>{say(t)}</p>)}<Goals g={g} chapter={chapter} locale={locale} /></>
      : <><p>{say(UI.freeSay)}</p>{kept && <p className="fg-kept"><Icon name="home" size={20} />{say(UI.freeKept, { season: say(SEASONS[seasonOf(g)]), n: dayOf(g), folk: g.folk.length })}</p>}<p className="fg-quiet">{say(UI.saved)}</p></>}</div>
    <div className="fg-row"><button type="button" className="fg-main" disabled={!ready} onClick={onBegin}>{ready ? say(kept ? UI.keepOn : UI.start) : <><span className="fg-load" style={{ '--share': share } as CSSProperties} />{say(UI.loading)}</>}</button>
      {kept && ready && <button type="button" className="fg-soft" onClick={onFresh}>{say(chapter ? UI.restart : UI.fresh)}</button>}
      <button type="button" className="fg-soft" aria-pressed={help} onClick={() => setHelp(!help)}><Icon name="help" size={19} />{say(help ? UI.back : UI.help)}</button></div>
  </section>
}
export function Ending({ g, chapter, locale, stars, nextHref, onStay, onAgain }: { g: Glen; chapter: Chapter; locale: Locale; stars: number; nextHref?: string; onStay: () => void; onAgain: () => void }) {
  const say = words(locale)
  return <section className="fg-letter" role="dialog" aria-label={say(UI.done)}>
    <small>{say(UI.done)}</small><h2>{say(chapter.title)}</h2>
    <p className="fg-stars" data-big role="img" aria-label={say(UI.stars, { n: stars })}>{[1, 2, 3].map(i => <Icon key={i} name={i <= stars ? 'star' : 'unstar'} size={36} />)}</p>
    <div className="fg-letter-body"><p className="fg-say">{say(chapter.close)}</p><Goals g={g} chapter={chapter} locale={locale} /><p className="fg-quiet">{say(UI.ending)}</p></div>
    <div className="fg-row"><a className="fg-main" href={nextHref ?? '#minigames/firefly-glen'}>{say(nextHref ? UI.next : UI.free)}<Icon name="next" size={19} /></a><button type="button" className="fg-soft" onClick={onStay}>{say(UI.stay)}</button><button type="button" className="fg-soft" onClick={onAgain}>{say(UI.again)}</button></div>
  </section>
}

// ---- The bars --------------------------------------------------------------------------------------------------------
export function Jar({ g, locale, onOpen }: { g: Glen; locale: Locale; onOpen: () => void }) {
  const cap = glowCap(g), n = Math.floor(g.glow)
  return <button type="button" className="fg-jar" style={{ '--fill': Math.min(1, g.glow / cap) } as CSSProperties} aria-label={`${UI.glow[locale]} ${n} / ${cap}`} title={`${UI.glow[locale]} ${n} / ${cap}`} onClick={onOpen}><i /><Icon name="glow" size={20} /><b>{n}</b></button>
}
export const Stat = ({ icon, n, label }: { icon: IconName; n: number; label: string }) => <span role="img" aria-label={`${label} ${n}`} title={label}><Icon name={icon} size={18} /><b>{n}</b></span>
export const Stats = ({ g, locale }: { g: Glen; locale: Locale }) => <><Stat icon="folk" n={g.folk.length} label={UI.folk[locale]} /><Stat icon="joy" n={Math.round(warmth(g))} label={UI.joy[locale]} /><Stat icon="food" n={Math.floor(g.food)} label={UI.food[locale]} /><Stat icon="wood" n={Math.floor(g.wood)} label={UI.wood[locale]} /></>
