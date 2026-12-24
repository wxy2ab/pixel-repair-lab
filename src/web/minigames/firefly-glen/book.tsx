// The town book: the journal and the yearbook, a page for everybody's life, what stands on every land, the old halls,
// pictures and settings.
import { useState, type ReactNode } from 'react'
import { able, canRaise, DAY, folkById, giftSum, hallNeeds, hallOpen, homeLand, homesIn, improves, isHome, larder, mainLevel, nameOf, nextHome, rankOf, relation, bondOf, mostTier, pays, raisePrice, siteRoom, tellEntry, tierOf, type Folk, type Glen, type Memory, type Traveller } from './glen'
import { Annals } from './AnnalsView'
import { stableResidentId } from './core'
import { Emblem, Likeness } from './altar'
import { GODS } from './gods'
import { metSpirit } from './replay'
import { LAND_ICONS, Plan, SiteLine } from './grand'
import { Icon, type IconName } from './icons'
import { bio, dateAt, farewell, kin } from './life'
import { dreamById } from './dreams'
import { cap, ConfirmRestart, Craft, doing, Face, Guide, houseName, jobOf, Person, Pic, picOf, Pips, words, type Desk, type Tab } from './panels'
import { AGES, NAMES, TRAITS } from './people'
import { captionOf, clock, dateOf } from './postcard'
import type { Finish, Photo } from './save'
import { storyById } from './tales'
import { BONDS, HALLS, JOB_WORDS, RANKS, SEASONS, UI, WORK_WORDS, type Locale, type Text } from './words'
import { CIVIC_IDS, isMain, MAIN_IDS, ORDER, PORTS, SPAN_IDS, TOP_MAIN, WORKS } from './works'
import { Omens } from './wonders'
import { LAND_NAMES, landOfPlot, ROOMS, type LandId, type WorkId } from './world'

const TABS: readonly (readonly [Tab, IconName, Text])[] = [['story', 'book', UI.story], ['people', 'folk', UI.folkBook], ['works', 'build', UI.works], ['below', 'under', UI.below], ['album', 'photo', UI.album], ['settings', 'gear', UI.settings]]
export type BookProps = {
  desk: Desk; tab: Tab; onTab(tab: Tab): void; onClose(): void; /** Whose page is open: a number of somebody in town, below zero for somebody who has set out. */ who: number; onWho(id: number): void
  photos: Photo[]; onSave(p: Photo): void; onRemove(id: number): void; finish: Finish; onFinish(f: Finish): void; sound: boolean; onSound(): void; onRestart(): void
  autoVisits: boolean; onAutoVisits(on: boolean): void
  onReplay(god: number): void; music: number | null; onMusic(god: number | null): void
}
export function Book(p: BookProps) {
  const { desk, tab } = p, { locale } = desk, say = words(locale), [shown, setShown] = useState(0), photo = p.photos.find(q => q.id === shown)
  return <section className="fg-book" role="dialog" aria-label={say(UI.book)}>
    <header><div role="tablist" aria-label={say(UI.book)}>{TABS.map(([id, icon, text]) => <button type="button" role="tab" key={id} aria-selected={tab === id} aria-label={say(text)} onClick={() => { setShown(0); p.onWho(0); p.onTab(id) }}><Icon name={icon} size={22} /><span>{say(text)}</span></button>)}</div>
      <button type="button" className="fg-x" aria-label={say(UI.close)} onClick={p.onClose}><Icon name="close" size={22} /></button></header>
    <div className="fg-page" role="tabpanel" key={`${tab}${tab === 'people' ? p.who : ''}`} tabIndex={0} aria-label={say(TABS.find(t => t[0] === tab)![2])}>
      {tab === 'story' ? <Journal desk={desk} /> : tab === 'people' ? <Lives desk={desk} who={p.who} onWho={p.onWho} /> : tab === 'works' ? <Works desk={desk} /> : tab === 'below' ? <Below desk={desk} /> : tab === 'settings' ? <Settings p={p} />
        : photo ? <figure className="fg-photo"><img src={photo.src} alt={captionOf(photo, locale)} /><figcaption>{captionOf(photo, locale)}<small>{dateOf(photo, locale)}</small></figcaption>
          <div className="fg-row"><button type="button" className="fg-main" onClick={() => p.onSave(photo)}><Icon name="save" size={20} />{say(UI.save)}</button><button type="button" className="fg-soft" onClick={() => { p.onRemove(photo.id); setShown(0) }}><Icon name="bin" size={19} />{say(UI.remove)}</button><button type="button" className="fg-soft" onClick={() => setShown(0)}>{say(UI.back)}</button></div></figure>
          : <>
            <Spirits p={p} />
            <Annals g={desk.g} locale={locale} />
            <h3>{say(UI.snapshots)}</h3>
            {p.photos.length ? <ul className="fg-album">{[...p.photos].reverse().map(q => <li key={q.id}><button type="button" onClick={() => setShown(q.id)} aria-label={`${captionOf(q, locale)} ${dateOf(q, locale)}`}><img src={q.src} alt="" loading="lazy" /><small>{q.words ? captionOf(q, locale) : dateOf(q, locale)}</small></button></li>)}</ul> : <p className="fg-quiet">{say(UI.empty)}</p>}
          </>}
    </div>
  </section>
}
function Spirits({ p }: { p: BookProps }) {
  const { desk } = p, { g, locale } = desk, say = words(locale)
  const [selected, setSelected] = useState(() => Math.max(0, GODS.findIndex((_, i) => metSpirit(g, i))))
  const q = GODS[selected], known = metSpirit(g, selected), playing = p.music === selected
  const art = known ? desk.picture(`god:${selected}:pose`) : ''
  return <section className="fg-spirits" aria-label={say(UI.spirits)}>
    <h3>{say(UI.spirits)}</h3>
    <ul className="fg-gods">{GODS.map((god, i) => <li key={god.id} data-season={i}>
      <button type="button" aria-pressed={selected === i} aria-label={say(god.title)} onClick={() => { if (p.music !== null && p.music !== i) p.onMusic(null); setSelected(i) }}>
        {metSpirit(g, i) ? <Likeness desk={desk} god={i} /> : <Emblem god={i} />}
        <b>{say(god.name)}</b>
      </button>
    </li>)}</ul>
    <div className="fg-scroll" data-season={selected}>
      {known && (art ? <img src={art} alt={say(q.title)} draggable={false} /> : <Emblem god={selected} size={60} />)}
      <div><b>{say(q.title)}</b><p>{say(q.motto)}</p>
        {known ? <small>{say(q.brings)}</small> : <small>{say(UI.unvisited)} · {say(q.near)}</small>}
      </div>
    </div>
    {known && <>
      <div className="fg-row">
        <button type="button" className="fg-main" onClick={() => p.onReplay(selected)}>{say(UI.visitAgain)}</button>
        <button type="button" className="fg-soft" aria-pressed={playing} onClick={() => { if (!p.sound) p.onSound(); else p.onMusic(playing ? null : selected) }}>{say(!p.sound ? UI.turnSoundOn : playing ? UI.stopSong : UI.playSong)}</button>
      </div>
      <p className="fg-quiet">{say(UI.replayHint)}</p>
    </>}
  </section>
}
/** Two or more ways to look at the same page. */
const Switch = <V extends string>({ label, now, list, onPick }: { label: string; now: V; list: readonly (readonly [NoInfer<V>, string, IconName?])[]; onPick(v: NoInfer<V>): void }) => <div className="fg-chips" role="group" aria-label={label}>{list.map(([id, text, icon]) => <button type="button" key={id} aria-pressed={now === id} onClick={() => onPick(id)}>{icon && <Icon name={icon} size={17} />}{text}</button>)}</div>

// ---- The journal and the yearbook ------------------------------------------------------------------------------------
function Journal({ desk }: { desk: Desk }) {
  const { g, locale } = desk, say = words(locale), first = Math.floor(g.t0 / DAY), [view, setView] = useState<'days' | 'years'>('days')
  const days = new Map<number, typeof g.log>(); if (view === 'days') for (const e of [...g.log].reverse()) { const d = Math.floor(e.t / DAY) - first + 1; days.set(d, [...days.get(d) ?? [], e]) }
  return <>{g.years.length > 0 && <Switch label={say(UI.story)} now={view} list={[['days', say(UI.dayLog)], ['years', say(UI.almanac)]]} onPick={setView} />}
    {view === 'years' ? [...g.years].reverse().map(y => { const facts = ([[y.built, UI.yearBuilt, 'build'], [y.grant, UI.yearGrant, 'spark'], [y.child, UI.yearChild, 'folk'], [y.wed, UI.yearWed, 'heart'], [y.star, UI.yearStar, 'star']] as const).filter(f => f[0] > 0); return <section key={y.y} className="fg-year"><h3>{say(UI.yearN, { n: y.y })}</h3><p>{say(UI.yearLine, { folk: y.folk, homes: y.homes, joy: y.joy })}</p>
      <ul>{facts.map(([n, text, icon]) => <li key={icon}><Icon name={icon} size={18} />{say(text, { n })}</li>)}</ul><p className="fg-quiet">{say(UI.yearBest, { n: NAMES[y.best]?.[locale] ?? '' })}</p></section> })
      : g.log.length ? [...days].map(([d, list]) => <section key={d} className="fg-day"><h3>{say(UI.day, { n: d })}</h3><ol className="fg-notes">{list.map(e => <li key={e.id} data-big={e.big || undefined} data-kind={e.kind}><small>{clock(e.t % DAY / 60)}</small>{tellEntry(e, locale)}</li>)}</ol></section>) : <p className="fg-quiet">{say(UI.noLog)}</p>}</>
}

// ---- Lives -----------------------------------------------------------------------------------------------------------
function Lives({ desk, who, onWho }: { desk: Desk; who: number; onWho(id: number): void }) {
  const { g, locale } = desk, say = words(locale), [land, setLand] = useState<LandId | 'all'>('all'), [every, setEvery] = useState(false), lands = desk.lands.filter(l => g.folk.some(f => homeLand(f) === l))
  const f = who > 0 ? folkById(g, who) : undefined, t = who < 0 ? g.gone.find(q => q.id === -who) : undefined
  if (f) return <Life desk={desk} f={f} onWho={onWho} />; if (t) return <Away desk={desk} t={t} onWho={onWho} />
  return <>{lands.length > 1 && <Switch label={say(UI.lands)} now={land} list={[['all', say(UI.allFolk)], ...lands.map(l => [l, say(LAND_NAMES[l]), LAND_ICONS[l]] as const)]} onPick={setLand} />}
    <ul className="fg-folk">{g.folk.filter(q => land === 'all' || homeLand(q) === land).map(q => { const wish = g.wishes.some(w => w.open && w.who === q.id); return <li key={q.id}><button type="button" onClick={() => onWho(q.id)}><Face f={q} desk={desk} size={56} /><span><b>{nameOf(q, locale)}{q.title && <i>{say(dreamById.get(q.title)!.title)}</i>}</b><small>{say(jobOf(q))}{rankOf(q.skill) > 0 && q.job && q.age !== 'kid' ? ` · ${say(RANKS[rankOf(q.skill)])}` : ''}</small><small>{doing(q, locale)}</small></span><em>{wish && <Icon name="spark" size={18} />}<Icon name="heart" size={14} />{Math.round(q.joy)}</em></button></li> })}</ul>
    {g.gone.length > 0 && <><h3>{say(UI.away)}</h3><ul className="fg-folk">{[...g.gone].reverse().slice(0, every ? undefined : 18).map(q => <li key={q.id}><button type="button" onClick={() => onWho(-q.id)}><Face f={q} desk={desk} size={56} /><span><b>{NAMES[q.name][locale]}</b><small>{say(PORTS[q.port].name)}</small></span><em>{q.letters.length > 0 && <><Icon name="photo" size={14} />{q.letters.length}</>}</em></button></li>)}</ul>{!every && g.gone.length > 18 && <button type="button" className="fg-soft" onClick={() => setEvery(true)}>{say(UI.allAway, { n: g.gone.length })}</button>}</>}</>
}
/** Turning points in order, each with its year and season. */
function Path({ g, life, locale }: { g: Glen; life: readonly Memory[]; locale: Locale }) {
  const say = words(locale); return life.length ? <ol className="fg-path">{life.map((m, i) => { const at = dateAt(g, m.t); return <li key={i}><small>{say(UI.yearN, { n: at.y })} · {say(SEASONS[at.s])}</small>{tellEntry(m, locale)}</li> })}</ol> : <p className="fg-quiet">{say(UI.noLife)}</p>
}
const Headline = ({ name, note, title, face, onBack, back }: { name: string; note: string; title?: string; face: ReactNode; back: string; onBack: () => void }) => <header className="fg-life"><button type="button" className="fg-x" aria-label={back} title={back} onClick={onBack}><Icon name="next" size={21} /></button>{face}<div><h2>{name}</h2>{title && <p className="fg-title"><Icon name="star" size={15} />{title}</p>}<p>{note}</p></div></header>
function Favourite({ desk, person }: { desk: Desk; person: Folk | Traveller }) {
  const { g, locale } = desk, album = g.albumBook
  if (!album) return null
  const id = stableResidentId(g, person.id), marked = album.favourites.includes(id)
  const toggle = () => {
    album.favourites = marked ? album.favourites.filter(k => k !== id) : [...album.favourites, id]
    desk.saveNotebook?.()
  }
  return <button type="button" className="fg-soft" aria-pressed={marked} onClick={toggle}>
    <Icon name={marked ? 'star' : 'unstar'} size={19} />
    {locale === 'zh' ? marked ? '取消星标' : '星标收藏' : marked ? 'Unstar' : 'Star'}
  </button>
}
/** Older pages have chapter dates. They don't belong to the present town clock. */
function Earlier({ desk, person }: { desk: Desk; person: Folk | Traveller }) {
  const { g, locale } = desk
  if (!g.journey) return null
  const id = stableResidentId(g, person.id), say = words(locale)
  const pages = g.journey.leaves.filter(m => m.chapter && m.chapter !== g.chapter && m.people.includes(id))
  if (!pages.length) return null
  return <><h3>{locale === 'zh' ? '绘本里的往事' : 'From earlier pages'}</h3>
    <ol className="fg-path">{pages.map((m, i) => <li key={i}>
      <small>{say(UI.chapter, { n: m.chapter })} · {say(SEASONS[m.season])} · {say(UI.day, { n: m.day })}</small>
      {tellEntry(m, locale)}
    </li>)}</ol>
  </>
}
function Life({ desk, f, onWho }: { desk: Desk; f: Folk; onWho(id: number): void }) {
  const { g, locale } = desk, say = words(locale), family = kin(g, f), friends = g.folk.filter(o => o !== f && !family.some(k => k.f === o) && (relation(f, o) === 'friend' || relation(f, o) === 'dear' || relation(f, o) === 'cross')).sort((a, b) => bondOf(f, b.id) - bondOf(f, a.id)).slice(0, 8), late = [...f.memories].reverse().filter(m => !f.life.some(l => l.t === m.t && l.key === m.key))
  return <>
    <Headline name={nameOf(f, locale)} title={f.title ? say(dreamById.get(f.title)!.title) : undefined} note={`${say(AGES[f.age])} · ${say(jobOf(f))} · ${say(TRAITS[f.trait])}`} face={<Face f={f} desk={desk} size={84} />} back={say(UI.backList)} onBack={() => onWho(0)} />
    {g.can.includes('lives') && f.job && f.age !== 'kid' && <Craft f={f} locale={locale} />}
    <div className="fg-bio">{bio(g, f, locale).map((p, i) => <p key={i}>{p}</p>)}</div>
    <div className="fg-row"><button type="button" className="fg-soft" onClick={() => { desk.follow(f.id); desk.open({ kind: 'folk', id: String(f.id) }) }}><Icon name="watch" size={19} />{say(UI.find)}</button><Favourite desk={desk} person={f} /></div>
    <Earlier desk={desk} person={f} />
    {family.length > 0 && <><h3>{say(UI.family)}</h3><ul className="fg-people">{family.map(k => <li key={k.f.id}><Person f={k.f} desk={desk} note={cap(say(UI[k.tie]))} onOpen={() => onWho(k.f.id)} /></li>)}</ul></>}
    {friends.length > 0 && <><h3>{say(UI.bonds)}</h3><ul className="fg-people">{friends.map(o => <li key={o.id}><Person f={o} desk={desk} note={cap(say(BONDS[relation(f, o)]))} onOpen={() => onWho(o.id)} /></li>)}</ul></>}
    <h3>{say(UI.path)}</h3><Path g={g} life={f.life} locale={locale} />
    {late.length > 0 && <><h3>{say(UI.lately)}</h3><ol className="fg-notes">{late.slice(0, 6).map((m, i) => <li key={i}><small>{say(UI.day, { n: Math.floor(m.t / DAY) - Math.floor(g.t0 / DAY) + 1 })}</small>{tellEntry(m, locale)}</li>)}</ol></>}</>
}
function Away({ desk, t, onWho }: { desk: Desk; t: Traveller; onWho(id: number): void }) {
  const { g, locale } = desk, say = words(locale)
  return <>
    <Headline name={NAMES[t.name][locale]} title={t.title ? say(dreamById.get(t.title)!.title) : undefined} note={`${say(JOB_WORDS[t.job] ?? JOB_WORDS.none)} · ${say(TRAITS[t.trait])}`} face={<Face f={t} desk={desk} size={84} />} back={say(UI.backList)} onBack={() => onWho(0)} />
    <div className="fg-bio"><p>{farewell(g, t, locale)}</p></div>
    {g.albumBook && <div className="fg-row"><Favourite desk={desk} person={t} /></div>}
    <Earlier desk={desk} person={t} />
    <h3>{say(UI.letters)}</h3>{t.letters.length ? <ol className="fg-letters">{[...t.letters].reverse().map((l, i) => { const at = dateAt(g, l.t); return <li key={i}><p>{tellEntry({ key: 'letter:' + l.n, who: [t.name], more: 'port:' + l.port }, locale)}</p><small>{say(PORTS[l.port].name)} · {say(UI.yearN, { n: at.y })} · {say(SEASONS[at.s])}</small></li> })}</ol> : <p className="fg-quiet">{say(UI.noLetters)}</p>}
    <h3>{say(UI.path)}</h3><Path g={g} life={t.life} locale={locale} /></>
}

// ---- What stands and what could ---------------------------------------------------------------------------------------
function Works({ desk }: { desk: Desk }) {
  const { g, locale } = desk, say = words(locale), [land, setLand] = useState<LandId>(desk.land === 'all' ? 'glen' : desk.land), on = desk.lands.includes(land) ? land : 'glen', free = g.can.includes('tier'), full = g.sites.length >= siteRoom(g)
  const plans = [...SPAN_IDS, ...MAIN_IDS, ...ORDER].filter(w => w !== 'cottage' && WORKS[w].land === on && able(g, w) && (free || g.offers.includes(w))), home = able(g, 'cottage') && !!nextHome(g, on) && (free || g.offers.includes('cottage') && landOfPlot(nextHome(g)) === on)
  const built = g.built.filter(b => landOfPlot(b) === on), stood = [...built.filter(isMain), ...built.filter(b => !isMain(b) && !isHome(b)), ...homesIn(g).filter(h => landOfPlot(h) === on)], shared = CIVIC_IDS.filter(w => g.works.includes(w))
  const tile = (id: string, name: string) => { const main = isMain(id), n = main ? mainLevel(g, id) : tierOf(g, id), up = !main && !full && canRaise(g, id) && pays(g, raisePrice(g, id)); return <li key={id}><button type="button" data-can={up || undefined} onClick={() => desk.open(main ? { kind: 'main', id } : { kind: 'house', id })}><Pic desk={desk} name={picOf(g, id)} icon={isHome(id) ? 'home' : 'build'} size={58} /><b>{name}</b>{id === 'tower' ? <small>{say(UI.courses, { n })}</small> : id === 'altar' ? <small>{say(UI.altarCount, { n: giftSum(g) })}</small> : (main || free && improves(id)) && <Pips n={n} of={main ? TOP_MAIN : mostTier(id)} label={say(UI.tier, { n })} />}{up && <em><Icon name="up" size={15} /></em>}</button></li> }
  return <>
    {desk.lands.length > 1 && <Switch label={say(UI.lands)} now={on} list={desk.lands.map(l => [l, say(LAND_NAMES[l]), LAND_ICONS[l]] as const)} onPick={setLand} />}
    <p className="fg-quiet"><Icon name="food" size={16} />{say(UI.larder, { n: Math.floor(larder(g)) })}</p>
    {g.sites.length > 0 && <><h3>{say(UI.sites)}</h3>{g.sites.map(s => <SiteLine key={s.plot} desk={desk} s={s} />)}</>}
    {(plans.length > 0 || home) && <><h3>{say(UI.canBuild)}</h3>{full && <p className="fg-quiet">{say(UI.raiseFull)}</p>}<ul className="fg-offers">{home && <li><Plan desk={desk} w="cottage" land={on} /></li>}{plans.map(w => <li key={w}><Plan desk={desk} w={w} /></li>)}</ul></>}
    {stood.length > 0 && <><h3>{say(UI.built)}</h3><ul className="fg-tiles">{stood.map(id => tile(id, isMain(id) || !isHome(id) ? say(WORK_WORDS[id as WorkId].name) : houseName(g, id, locale)))}</ul></>}
    {shared.length > 0 && on === 'glen' && <><h3>{say(UI.town)}</h3><ul className="fg-tiles">{shared.map(id => tile(id, say(WORK_WORDS[id].name)))}</ul></>}
    {on === 'glen' && <Omens desk={desk} />}
    {g.marks.length > 0 && on === 'glen' && <><h3>{say(UI.promise)}</h3><ul className="fg-list">{g.marks.map(m => <li key={m} data-kind="mark"><b><Icon name="heart" size={15} />{say(storyById.get(m)!.name)}</b><small>{say(storyById.get(m)!.perk)}</small></li>)}</ul></>}
    {!stood.length && !plans.length && !home && <p className="fg-quiet">{say(UI.noOffer)}</p>}</>
}
function Below({ desk }: { desk: Desk }) {
  const { g, locale } = desk, say = words(locale)
  return g.gate ? <ul className="fg-list">{ROOMS.map(r => { const open = hallOpen(g, r.id), s = g.halls[r.id]; return <li key={r.id} data-off={!open || undefined}><button type="button" onClick={() => { desk.visit({ room: r.id }); desk.open({ kind: 'hall', id: r.id }) }}><Icon name={!open ? 'lock' : s === 0 ? 'lamp' : s === 1 ? hallNeeds(g, r.id)[0] ?? 'check' : s === 2 ? 'walk' : 'check'} size={24} /><span><b>{say(r.name)}</b><small>{s > 2 ? say(UI.hallDone, { n: say(HALLS[r.id].keep), m: say(HALLS[r.id].boon) }) : say(HALLS[r.id].tale)}</small></span></button></li> })}</ul> : <p className="fg-quiet">{say(UI.gateShut)} {say(UI.help5)}</p>
}
function Settings({ p }: { p: BookProps }) {
  const { desk } = p, { g, locale } = desk, say = words(locale), [sure, setSure] = useState(false)
  return <>
    <h3>{say(UI.finish)}</h3><div className="fg-choice" role="group" aria-label={say(UI.finish)}>{(['auto', 'high', 'mid', 'low'] as const).map(f => <button type="button" key={f} aria-pressed={p.finish === f} onClick={() => p.onFinish(f)}>{say(UI[f])}</button>)}</div>
    <h3>{say(UI.sound)}</h3><div className="fg-choice" role="group" aria-label={say(UI.sound)}>{[true, false].map(on => <button type="button" key={String(on)} aria-pressed={p.sound === on} onClick={() => { if (p.sound !== on) p.onSound() }}>{say(on ? UI.on : UI.off)}</button>)}</div>
    <h3>{say(UI.visitCamera)}</h3><div className="fg-choice" role="group" aria-label={say(UI.visitCamera)}>{[true, false].map(on => <button type="button" key={String(on)} aria-pressed={p.autoVisits === on} onClick={() => p.onAutoVisits(on)}>{say(on ? UI.on : UI.off)}</button>)}</div>
    <p className="fg-quiet">{say(UI.visitHint)}</p>
    <h3>{say(UI.help)}</h3><Guide locale={locale} />
    <h3>{say(UI.restart)}</h3>{sure ? <ConfirmRestart chapter={!!g.chapter} locale={locale} cancel={() => setSure(false)} confirm={p.onRestart} /> : <button type="button" className="fg-soft" onClick={() => setSure(true)}>{say(g.chapter ? UI.restart : UI.fresh)}</button>}</>
}
