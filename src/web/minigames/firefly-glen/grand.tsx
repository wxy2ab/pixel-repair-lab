// Cards about what the town builds and grows: homes and workshops, the notice board, main buildings, the great tree,
// pretty corners, skyboats, bridges, and how far the town has come.
import { useEffect, useState, type ReactNode } from 'react'
import { able, affords, blessRoom, boatEvery, boughLevel, boughRoom, boughSum, canGrow, canPaint, canRaise, canRing, carvings, DAY, dayOf, decoPrice, designs, folkById, homesIn, hopeProgress, improves, isBuilt, isHome, larder, LEVELS, mainLevel, mainNeeds, mayBuild, nameOf, nextLevel, opens, pays, priceOf, prosperity, seasonCount, seasonOf, seasonsOf, signName, siteRoom, stands, starPrice, storeys, tellEntry, tierOf, tierStage, towerLight, uncarved, workAt, workName, type Glen, type Site } from './glen'
import { hopeByKey } from './hopes'
import { Icon, type IconName } from './icons'
import { isleById } from './isles'
import { Badge, Bar, cap, Cost, doing, Feast, giftIcon, giftWords, houseName, Person, Pic, Pips, Sheet, words, type Desk } from './panels'
import { BLESSINGS, BOUGHS, boughLight, COATS, DECOS, FLOOR, decoById, isCivic, isMain, isSpan, PAINT_PRICE, PORTS, ringLight, SIGN_STARS, SIGNS, stageOf, STAGES, TOP_MAIN, TOP_TIER, WORKS, type StageDef } from './works'
import { roofOf } from './view/paints'
import { ACT_WORDS, MAIN_WORDS, MIRACLE_WORDS, SEASONS, UI, WORK_WORDS } from './words'
import { wishById } from './wishes'
import { LAND_NAMES, landOfPlot, LANDS, plotById, slotById, type LandId, type MainId, type WorkId } from './world'

export const LAND_ICONS: Readonly<Record<LandId, IconName>> = { glen: 'tree', wish: 'promise', herb: 'leaf', mount: 'temple', haven: 'boat', star: 'star' }
/** What is worth calling somebody over for, on every land. */
export function news(g: Glen, land: LandId): number {
  const main = STAGES.find(s => s.land === land)?.main; let n = 0
  if (main === 'tree') { const need = nextLevel(g); if (need && g.glow >= need - g.fed) n++ } else if (main && stands(g, main)) {
    const need = mainNeeds(g, main); if (need && g.glow >= need - (g.given[main] ?? 0)) n++
    if (main === 'temple' && blessRoom(g) > 0) n++; if (main === 'dome' && !need && g.glow >= starPrice(g)) n++; if (main === 'beacon' && g.boat?.deals.some(d => !d.done && g[d.give.k] >= d.give.n)) n++
  }
  return n
}

// ---- Building --------------------------------------------------------------------------------------------------------
/** A picture's name for a building in the state it is in, or in the next one. */
export const picOf = (g: Glen, id: string, tier = isMain(id) ? Math.max(1, mainLevel(g, id)) : tierOf(g, id)) => id === 'tower' ? `work:tower:${seasonsOf(g) || seasonOf(g)}` : `work:${isHome(id) ? id : workAt(id)}:${tier}${g.coats[id] ? ':' + g.coats[id] : ''}`
export function SiteLine({ desk, s }: { desk: Desk; s: Site }) {
  const { locale } = desk, say = words(locale), home = isHome(s.plot), name = home && s.tier > 1 ? houseName(desk.g, s.plot, locale) : say(workName(s.work))
  return <div className="fg-siteline"><Pic desk={desk} name={s.plot === 'tower' ? `work:tower:${seasonsOf(desk.g)}${seasonOf(desk.g)}` : picOf(desk.g, s.plot, s.tier)} icon="build" size={46} /><span><b>{s.plot === 'tower' && s.tier > 1 ? say(UI.laying, { n: s.tier }) : say(s.tier > 1 ? UI.raising : UI.site, { n: name })}</b><span className="fg-joy" data-kind="build"><Bar share={s.done / s.need} label={`${Math.round(s.done / s.need * 100)}%`} /><b>{Math.min(99, Math.round(s.done / s.need * 100))}%</b></span></span></div>
}
/** One plan with its price. `land` asks for a home on a certain isle. */
export function Plan({ desk, w, land }: { desk: Desk; w: WorkId; land?: LandId }) {
  const { g, locale } = desk, say = words(locale), ok = mayBuild(g, w) && affords(g, w)
  return <button type="button" className="fg-deal" disabled={!ok} onClick={() => desk.ask({ type: 'build', work: w, land })}><Pic desk={desk} name={w === 'tower' ? picOf(g, w) : `work:${w === 'cottage' ? 'home' : w}:1`} icon={isSpan(w) ? 'span' : w.startsWith('field') ? 'food' : 'build'} size={50} /><span><b>{say(land && w === 'cottage' ? UI.newHome : WORK_WORDS[w].name)}</b><small>{say(WORK_WORDS[w].use)}</small></span><Cost desk={desk} cost={priceOf(w)} /></button>
}
export function BoardCard({ desk }: { desk: Desk }) {
  const { g, locale } = desk, say = words(locale), full = g.sites.length >= siteRoom(g), homes = homesIn(g).length
  return <Sheet kind="board" desk={desk} title={say(UI.board)} lead={<Badge name="build" />} sub={<><Icon name="food" size={15} /> {say(UI.larder, { n: Math.floor(larder(g)) })}</>}>
    {g.sites.map(s => <SiteLine key={s.plot} desk={desk} s={s} />)}
    {full ? <p className="fg-quiet">{say(UI.raiseFull)}</p> : g.offers.length ? <ul className="fg-offers">{g.offers.map(w => <li key={w}><Plan desk={desk} w={w} /></li>)}</ul> : <p className="fg-quiet">{say(UI.noOffer)}</p>}
    {!full && homes < 4 && g.offers.includes('cottage') && g.wood < 24 && <p className="fg-quiet"><Icon name="home" size={16} />{say(UI.wantHome)}</p>}
  </Sheet>
}
/** What the next improvement of a building would cost and bring. */
export function Improve({ desk, id }: { desk: Desk; id: string }) {
  const { g, locale } = desk, say = words(locale); if (!g.can.includes('tier') || !improves(id)) return null
  const tier = tierOf(g, id), work = workAt(id), site = g.sites.find(s => s.plot === id), next = tier + 1, price = tier < TOP_TIER ? priceOf(work, next) : null, late = tier < TOP_TIER && g.stage < tierStage(id, next), full = g.sites.length >= siteRoom(g), what = work === 'home' ? UI.raiseHome : isCivic(id) ? UI.raiseTown : WORKS[work].gives ? UI.raiseShop : UI.raisePlace
  return <section className="fg-improve"><h4>{say(UI.raise)} <Pips n={tier} of={TOP_TIER} label={say(UI.tier, { n: tier })} /></h4>
    {site ? <SiteLine desk={desk} s={site} /> : !price ? <p className="fg-quiet">{say(UI.raiseTop)}</p> : <>
      <button type="button" className="fg-deal" data-glow={canRaise(g, id) && !full && pays(g, price) || undefined} disabled={!canRaise(g, id) || full || !pays(g, price)} onClick={() => desk.ask({ type: 'raise', id })}><Pic desk={desk} name={picOf(g, id, next)} icon="up" size={58} /><span><b>{say(UI.raise)} · {say(UI.tier, { n: next })}</b><small>{say(late ? UI.raiseStage : full ? UI.raiseFull : what, { n: tierStage(id, next) })}</small></span><Cost desk={desk} cost={price} /></button></>}
  </section>
}
export function HouseCard({ desk, id }: { desk: Desk; id: string }) {
  const { g, locale } = desk, say = words(locale), p = plotById.get(id), home = p?.work === 'home'
  return <Sheet kind="house" desk={desk} title={isCivic(id) ? say(WORK_WORDS[id].name) : houseName(g, id, locale)} lead={<Pic desk={desk} name={picOf(g, id)} icon={home ? 'joy' : 'build'} size={64} />} sub={home ? undefined : say(WORK_WORDS[(p?.work ?? id) as WorkId].use)}>
    <Improve desk={desk} id={id} /><Coats key={id} desk={desk} id={id} />
    <Crew desk={desk} id={id} />
  </Sheet>
}
/** Who is in a building, and who else belongs to it. */
function Crew({ desk, id }: { desk: Desk; id: string }) {
  const { g, locale } = desk, say = words(locale), p = plotById.get(id), home = p?.work === 'home', here = p ? g.folk.filter(f => f.inside === id) : [], crew = p ? g.folk.filter(f => (home ? f.home : f.job) === id && !here.includes(f)) : []
  return <>
    {p && <><h4>{say(UI.whoHere)}</h4>{here.length ? <ul className="fg-people">{here.map(f => <li key={f.id}><Person f={f} desk={desk} note={cap(say(ACT_WORDS[f.act]))} /></li>)}</ul> : <p className="fg-quiet">{say(UI.nobody)}</p>}</>}
    {crew.length > 0 && <><h4>{say(home ? UI.lives : UI.whoWorks)}</h4><ul className="fg-people">{crew.map(f => <li key={f.id}><Person f={f} desk={desk} note={doing(f, locale)} /></li>)}</ul></>}
  </>
}
/** A little house in the colours of a coat. */
const Sample = ({ id, coat }: { id: string; coat: number }) => { const c = roofOf(id, coat); return <svg viewBox="0 0 36 32" width="36" height="32" aria-hidden="true"><path d="M7.5 15h21v14.5h-21z" fill={c.wall} stroke="#5b4630" strokeWidth="1.2" /><path d="M2.5 16.5 18 3l15.5 13.5z" fill={c.roof} stroke="#5b4630" strokeWidth="1.2" strokeLinejoin="round" /><path d="M14.8 29.5v-7a3.2 3.2 0 0 1 6.4 0v7z" fill={c.trim} stroke="#5b4630" strokeWidth="1.2" /></svg> }
/** Fresh paint: the building shows a colour as soon as it is touched, and keeps it once it has been paid for. */
function Coats({ desk, id }: { desk: Desk; id: string }) {
  const { g, locale } = desk, say = words(locale), now = g.coats[id] ?? 0, [pick, setPick] = useState(now), nameOfCoat = (n: number) => say(n ? COATS[n - 1].name : UI.paintOwn)
  useEffect(() => setPick(now), [now]); useEffect(() => () => desk.tryCoat(null), [])
  if (!canPaint(g, id)) return null
  const ok = pays(g, PAINT_PRICE), asked = g.wishes.filter(w => w.open).map(w => ({ coat: wishById.get(w.def)?.coat, f: folkById(g, w.who) })).find(q => q.coat && q.f?.home === id), choose = (n: number) => { setPick(n); desk.tryCoat({ id, coat: n }) }
  return <section className="fg-improve"><h4>{say(UI.paint)} · {nameOfCoat(pick)}</h4>
    <div className="fg-coats" role="group" aria-label={say(UI.paint)}>{Array.from({ length: COATS.length + 1 }, (_, n) => <button key={n} type="button" aria-pressed={pick === n} aria-label={nameOfCoat(n)} title={nameOfCoat(n)} data-asked={asked?.coat === n || undefined} onClick={() => choose(n)}><Sample id={id} coat={n} />{asked?.coat === n && <Icon name="joy" size={15} />}</button>)}</div>
    {pick === now ? <p className="fg-quiet">{asked?.f ? say(UI.paintWish, { n: nameOf(asked.f, locale) }) : say(UI.paintTry)}</p> : <button type="button" className="fg-deal" data-glow={ok || undefined} disabled={!ok} onClick={() => desk.ask({ type: 'paint', id, coat: pick })}><Icon name="paint" size={26} /><span><b>{say(UI.paintIn, { n: nameOfCoat(pick) })}</b></span><Cost desk={desk} cost={PAINT_PRICE} /></button>}
  </section>
}

// ---- The Tower of Years ----------------------------------------------------------------------------------------------
/** What the newest course says, what the next one costs, and everything that has been written so far, the newest on top. */
export function TowerCard({ desk }: { desk: Desk }) {
  const { g, locale } = desk, say = words(locale), [all, setAll] = useState(false), n = g.tower.length, floors = storeys(g), light = towerLight(g), site = g.sites.find(s => s.plot === 'tower'), price = priceOf('tower', n + 1), full = g.sites.length >= siteRoom(g), ok = canRaise(g, 'tower') && !full && pays(g, price), choice = uncarved(g) ? carvings(g) : [], part = n % FLOOR, mine = g.tower.slice(n - part), dayAt = (t: number) => say(UI.day, { n: Math.floor(t / DAY) - Math.floor(g.t0 / DAY) + 1 }), few = 8
  const list = g.tower.map((c, i) => ({ c, n: i + 1, year: !!floors[Math.floor(i / FLOOR)]?.year })).reverse()
  return <Sheet kind="house" desk={desk} title={say(WORK_WORDS.tower.name)} lead={<Pic desk={desk} name={picOf(g, 'tower')} icon="build" size={72} />} sub={<>{say(UI.courses, { n })}{floors.length > 0 && <> · {say(UI.floors, { n: floors.length })}</>}</>}>
    {choice.length > 0 ? <section className="fg-improve"><h4>{say(UI.carvePick)}</h4><ul className="fg-offers">{choice.map(e => <li key={e.id}><button type="button" className="fg-deal fg-memo" onClick={() => desk.ask({ type: 'carve', id: e.id })}><Icon name="carve" size={24} /><span><b>{tellEntry(e, locale)}</b><small>{dayAt(e.t)}</small></span></button></li>)}</ul><p className="fg-quiet">{say(UI.carveSay)}</p></section> : <p className="fg-say">{say(UI.towerSay)}</p>}
    <section className="fg-improve"><h4>{say(UI.thisFloor, { n: floors.length + 1 })}</h4>
      <ul className="fg-four">{SEASONS.map((s, i) => <li key={i} data-season={i} data-on={mine.some(c => c.s === i) || undefined} data-now={!!site && seasonOf(g) === i || undefined}><i />{say(s)}</li>)}</ul>
      {site ? <SiteLine desk={desk} s={site} /> : <button type="button" className="fg-deal" data-glow={ok && !choice.length || undefined} disabled={!ok} onClick={() => desk.ask({ type: 'raise', id: 'tower' })}><i className="fg-brick" data-season={seasonOf(g)} /><span><b>{say(UI.nextCourse)}</b><small>{full ? say(UI.raiseFull) : `${say(UI.course, { n: n + 1 })} · ${say(SEASONS[seasonOf(g)])}`}</small></span><Cost desk={desk} cost={price} /></button>}
      <p className="fg-quiet">{say(UI.floorLeft, { n: FLOOR - part })}</p>{light > 0 && <p className="fg-quiet"><Icon name="glow" size={17} />{say(UI.towerLight, { n: light })}</p>}</section>
    <h4>{say(UI.carved)}</h4>
    <ol className="fg-rings">{(all ? list : list.slice(0, few)).map(({ c, n: i, year }) => <li key={i} data-season={c.s} data-year={year || undefined}><small>{say(UI.course, { n: i })} · {say(SEASONS[c.s])} · {dayAt(c.t)}</small>{tellEntry(c.note, locale)}</li>)}</ol>
    {!all && list.length > few && <button type="button" className="fg-soft" onClick={() => setAll(true)}>{say(UI.allCourses, { n })}</button>}
    <Crew desk={desk} id="tower" />
  </Sheet>
}

// ---- Light for the great things --------------------------------------------------------------------------------------
/** A jar that is being filled, with a button that pours in what there is. */
function Pour({ desk, given, need, label, onPour }: { desk: Desk; given: number; need: number; label: string; onPour: () => void }) {
  const { g, locale } = desk, say = words(locale), n = Math.max(0, Math.min(Math.floor(g.glow), need - given))
  return <><p className="fg-joy" data-kind="glow"><Icon name="glow" size={18} /><Bar share={given / need} label={`${given} / ${need}`} /><b>{given}/{need}</b></p><button type="button" className="fg-main" data-glow={g.glow >= need - given || undefined} disabled={n < 1} onClick={onPour} aria-label={`${label}: ${say(UI.offer, { n })}`}><Icon name="glow" size={22} />{say(UI.offer, { n })}</button></>
}
export function TreeCard({ desk }: { desk: Desk }) {
  const { g, locale } = desk, say = words(locale), need = nextLevel(g), next = LEVELS[g.level] ?? [], boughs = g.can.includes('bough') && g.level > 2, [pick, setPick] = useState<string>(''), light = boughLight(boughSum(g)), room = boughRoom(g) - BOUGHS.filter(b => boughLevel(g, b.id)).length, busy = BOUGHS.find(b => (g.given['bough' + b.id] ?? 0) > 0 && canGrow(g, b.id)), chosen = BOUGHS.find(b => b.id === (pick || busy?.id))
  return <Sheet kind="tree" desk={desk} title={say(UI.tree)} lead={<Badge name="tree" tone="tree" />} sub={<>{say(UI.treeLevel, { n: g.level })} <Pips n={g.level} of={5} label={say(UI.treeLevel, { n: g.level })} />{g.rings > 0 && <> · {say(UI.rings)} {g.rings}</>}</>}>
    {need > 0 ? <><p>{say(UI.treeSay)}</p><p className="fg-quiet">{g.level === 3 ? `${say(UI.unlocks, { n: say(MIRACLE_WORDS.lamp.name) })} · ${say(UI.unlockGate)}` : next.length ? say(UI.unlocks, { n: next.map(k => say(MIRACLE_WORDS[k].name)).join(' + ') }) : say(UI.unlockCheap)}</p>
      <Pour desk={desk} given={g.fed} need={need} label={say(UI.tree)} onPour={desk.offer} /></> : !boughs ? <p>{say(UI.treeFull)}</p> : null}
    {boughs && <><h4>{say(UI.boughs)}</h4>
      <ul className="fg-tiles">{BOUGHS.map(b => { const l = boughLevel(g, b.id), can = canGrow(g, b.id); return <li key={b.id}><button type="button" data-on={l > 0 || undefined} data-can={can || undefined} aria-pressed={chosen?.id === b.id} onClick={() => setPick(b.id)}><Pic desk={desk} name={'bough:' + b.id} icon="bough" size={54} /><b>{say(b.name)}</b><Pips n={l} of={2} label={`${l} / 2`} /></button></li> })}</ul>
      {chosen && <div className="fg-chosen"><p><b>{say(chosen.name)}</b> {say(boughLevel(g, chosen.id) ? chosen.more : chosen.boon)}</p>{boughLevel(g, chosen.id) > 1 ? <p className="fg-quiet">{say(UI.mainFull)}</p> : canGrow(g, chosen.id) ? <Pour desk={desk} given={g.given['bough' + chosen.id] ?? 0} need={light} label={say(chosen.name)} onPour={() => desk.ask({ type: 'grow', id: chosen.id })} /> : <p className="fg-quiet">{say(UI.boughWait)}</p>}</div>}
      {!chosen && <p className="fg-quiet">{room > 0 ? say(UI.boughRoom, { n: room }) : canRing(g) ? say(UI.ringSay) : say(UI.boughWait)}</p>}
      {canRing(g) && <><h4>{say(UI.rings)} · {say(UI.ringCount, { n: g.rings })}</h4><Pour desk={desk} given={g.given.ring ?? 0} need={ringLight(g.rings)} label={say(UI.ringGrow)} onPour={() => desk.ask({ type: 'ring' })} /></>}</>}
  </Sheet>
}
export function MainCard({ desk, id }: { desk: Desk; id: MainId }) {
  const { g, locale } = desk, say = words(locale), w = MAIN_WORDS[id], level = mainLevel(g, id), need = mainNeeds(g, id), stage = STAGES.find(s => s.main === id)!
  return <Sheet kind="main" desk={desk} title={say(w.name)} lead={<Pic desk={desk} name={`work:${id}:${Math.max(1, level)}`} icon="temple" size={72} />} sub={<>{say(stage.name)} <Pips n={level} of={TOP_MAIN} label={say(UI.treeLevel, { n: level })} /></>}>
    <p className="fg-say">{say(w.say)}</p>
    <ol className="fg-boons">{w.boons.map((b, i) => <li key={i} data-on={i < level || undefined} data-next={i === level || undefined}><Icon name={i < level ? 'check' : 'lock'} size={17} /><span>{say(b)}</span></li>)}</ol>
    {need > 0 ? <Pour desk={desk} given={g.given[id] ?? 0} need={need} label={say(w.name)} onPour={() => desk.ask({ type: 'lift', id })} /> : level >= TOP_MAIN ? <p className="fg-quiet">{say(UI.mainFull)}</p> : null}
    {level > 0 && (id === 'temple' ? <Blessings desk={desk} /> : id === 'dome' ? <Stars desk={desk} /> : id === 'beacon' ? <p className="fg-quiet"><Icon name="boat" size={18} />{g.boat ? say(UI.boatIn) : say(UI.boatNext, { n: Math.max(1, Math.min(boatEvery(g), g.boatDay - dayOf(g))) })}</p> : null)}
    {id === 'beacon' && g.boat && <button type="button" className="fg-soft" onClick={() => desk.open({ kind: 'boat', id: '' })}><Icon name="boat" size={19} />{say(UI.boat)}</button>}
  </Sheet>
}
function Blessings({ desk }: { desk: Desk }) {
  const { g, locale } = desk, say = words(locale), now = g.bless.at === seasonCount(g) ? g.bless.ids : [], room = blessRoom(g), list = BLESSINGS.filter(b => b.season === seasonOf(g))
  return <><h4>{say(room > 0 ? UI.blessPick : UI.blessNow)}</h4><ul className="fg-offers">{list.map(b => { const on = now.includes(b.id); return <li key={b.id}><button type="button" className="fg-deal" data-on={on || undefined} data-glow={room > 0 && !on || undefined} disabled={on || room < 1} onClick={() => desk.ask({ type: 'bless', id: b.id })}><Icon name={on ? 'check' : 'ribbon'} size={26} /><span><b>{say(b.name)}</b><small>{say(b.boon)}</small></span></button></li> })}</ul>{room < 1 && <p className="fg-quiet">{say(UI.blessDone)}</p>}</>
}
/** The night sky the town has drawn so far. Every seventh star closes a constellation. */
function Stars({ desk }: { desk: Desk }) {
  const { g, locale } = desk, say = words(locale), full = Math.floor(g.stars / SIGN_STARS), part = g.stars % SIGN_STARS, price = starPrice(g), ok = g.glow >= price
  return <><h4>{say(UI.signs)} · {say(UI.starsLit, { n: g.stars })}</h4>
    <div className="fg-sky" role="img" aria-label={say(UI.signNext, { n: SIGN_STARS - part })}>{Array.from({ length: SIGN_STARS }, (_, i) => <i key={i} data-on={i < part || undefined} style={{ left: `${8 + i * 14}%`, top: `${50 + 30 * Math.sin((full * 2.4 + i) * 1.7)}%` }} />)}</div>
    <button type="button" className="fg-main" data-glow={ok || undefined} disabled={!ok} onClick={() => desk.ask({ type: 'star' })}><Icon name="star" size={20} />{say(UI.lightStar)}<small><Icon name="glow" size={16} />{price}</small></button>
    <p className="fg-quiet">{say(UI.signNext, { n: SIGN_STARS - part })}</p>
    {full > 0 ? <ul className="fg-list">{Array.from({ length: full }, (_, i) => full - 1 - i).slice(0, 12).map(i => <li key={i}><b>{signName(g, i, locale)}</b>{i < SIGNS.length && <small>{say(SIGNS[i].tale)} {say(SIGNS[i].boon)}</small>}</li>)}</ul> : <p className="fg-quiet">{say(UI.signNone)}</p>}</>
}

// ---- Bridges, corners and boats --------------------------------------------------------------------------------------
export function SpanCard({ desk, id }: { desk: Desk; id: WorkId }) {
  const { g, locale } = desk, say = words(locale), stage = STAGES.find(s => s.span === id)!, isle = isleById.get(stage.land as Exclude<LandId, 'glen'>)!, site = g.sites.find(s => s.work === id), open = opens(g, stage.land)
  return <Sheet kind="span" desk={desk} title={say(isle.name)} lead={<Pic desk={desk} name={`work:${stage.main}:1`} icon="span" size={68} />} sub={say(WORK_WORDS[id].name)}>
    <p className="fg-say">{say(MAIN_WORDS[stage.main as MainId].say)}</p>
    {site ? <SiteLine desk={desk} s={site} /> : open ? <p>{say(UI.mainNext, { n: say(isle.name), m: say(MAIN_WORDS[stage.main as MainId].name) })}</p> : <><p>{say(UI.isleNear, { n: say(isle.name) })}</p>{able(g, id) ? <Plan desk={desk} w={id} /> : null}</>}
  </Sheet>
}
export function SlotCard({ desk, id }: { desk: Desk; id: string }) {
  const { g, locale } = desk, say = words(locale), slot = slotById.get(id)!, now = g.decos[id], [swap, setSwap] = useState(false), [pick, setPick] = useState(''), wish = g.wishes.find(w => w.open && w.slot === id && folkById(g, w.who)), known = designs(g).filter(d => !!d.big === !!slot.big && d.id !== now), hoped = wish?.def ? wishById.get(wish.def)?.deco : undefined, chosen = known.find(d => d.id === (pick || hoped)), more = DECOS.some(d => d.from === 'guest' && !g.gifts.includes(d.id))
  const here = now && decoById.get(now)!, count = (d: string) => Object.values(g.decos).filter(q => q === d).length
  return <Sheet kind="slot" desk={desk} title={here ? say(here.name) : say(slot.big ? UI.cornerBig : UI.corner)} lead={here ? <Pic desk={desk} name={'deco:' + here.id} icon="deco" size={72} /> : <Badge name="deco" tone="tree" />} sub={here ? say(here.say) : say(UI.cornerSay)}>
    {wish && hoped && <p className="fg-say">{say(UI.cornerWish, { n: nameOf(folkById(g, wish.who)!, locale), m: say(decoById.get(hoped)!.name) })}</p>}
    {here && !swap ? <div className="fg-row"><button type="button" className="fg-soft" onClick={() => setSwap(true)}><Icon name="deco" size={19} />{say(UI.swapHere)}</button><button type="button" className="fg-soft" onClick={() => desk.ask({ type: 'deco', slot: id, id: '' })}><Icon name="bin" size={19} />{say(UI.clearHere)}</button></div> : <>
      {chosen && <div className="fg-chosen"><p><b>{say(chosen.name)}</b> {say(chosen.say)}</p><button type="button" className="fg-deal" data-glow={pays(g, decoPrice(g, chosen.id)) || undefined} disabled={!pays(g, decoPrice(g, chosen.id))} onClick={() => { desk.ask({ type: 'deco', slot: id, id: chosen.id }); setSwap(false); setPick('') }}><Icon name="check" size={24} /><span><b>{say(UI.putHere)}</b></span><Cost desk={desk} cost={decoPrice(g, chosen.id)} /></button></div>}
      <ul className="fg-tiles">{known.map(d => { const n = count(d.id); return <li key={d.id}><button type="button" aria-pressed={pick === d.id} data-can={pays(g, decoPrice(g, d.id)) || undefined} onClick={() => setPick(d.id)}><Pic desk={desk} name={'deco:' + d.id} icon="deco" size={58} /><b>{say(d.name)}</b>{n > 0 && <em>{n}</em>}</button></li> })}</ul>
      {more && <p className="fg-quiet">{say(UI.fromGuest)}</p>}</>}
  </Sheet>
}
export function BoatCard({ desk }: { desk: Desk }) {
  const { g, locale } = desk, say = words(locale), b = g.boat; if (!b) return null
  const port = PORTS[b.port]
  return <Sheet kind="boat" desk={desk} title={say(UI.boat)} lead={<Badge name="boat" tone="rain" />} sub={`${say(UI.boatFrom, { n: say(port.name) })} · ${say(UI.boatLeaves, { n: Math.max(1, Math.ceil((b.until - g.t) / 60)) })}`}>
    <p className="fg-say">{say(port.say)}</p>
    <ul className="fg-offers">{b.deals.map((d, i) => { const ok = !d.done && g[d.give.k] >= d.give.n; return <li key={i}><button type="button" className="fg-deal fg-swap" data-on={d.done || undefined} data-glow={ok || undefined} disabled={!ok} onClick={() => desk.ask({ type: 'deal', i })} aria-label={`${say(UI[d.give.k])} ${d.give.n} → ${giftWords(d.get, locale)}`}>
      <span data-short={!d.done && !ok || undefined}><Icon name={d.give.k} size={22} /><b>{d.give.n}</b></span><Icon name={d.done ? 'check' : 'next'} size={20} />
      <span>{d.get.k === 'deco' ? <Pic desk={desk} name={'deco:' + d.get.deco} icon="gift" size={46} /> : <Icon name={giftIcon(d.get)} size={22} />}<b>{d.get.k === 'deco' ? giftWords(d.get, locale) : d.get.n}</b></span></button></li> })}</ul>
  </Sheet>
}

// ---- How far the town has come ---------------------------------------------------------------------------------------
/** The step the town is on: the light of the tree, an isle on its way, a bridge, a main building, or nothing more to do. */
export function step(g: Glen): { kind: 'far' | 'near' | 'main' | 'all'; next?: StageDef; share: number } {
  const next = STAGES[g.stage]; if (!next) return { kind: 'all', share: 1 }
  if (opens(g, next.land)) { const s = g.sites.find(q => q.work === next.main); return { kind: 'main', next, share: s ? s.done / s.need : 0 } }
  if (g.near === next.land || g.sites.some(s => s.work === next.span)) { const s = g.sites.find(q => q.work === next.span); return { kind: 'near', next, share: s ? s.done / s.need : 0 } }
  return { kind: 'far', next, share: Math.min(1, prosperity(g) / next.needs) }
}
export function TownCard({ desk }: { desk: Desk }) {
  const { g, locale } = desk, say = words(locale), now = stageOf(g.stage), at = step(g), next = at.next, main = next && next.main !== 'tree' ? next.main : undefined
  return <Sheet kind="town" desk={desk} title={say(now.name)} lead={now.main === 'tree' ? <Badge name="tree" tone="tree" /> : <Pic desk={desk} name={`work:${now.main}:${Math.max(1, mainLevel(g, now.main))}`} icon="temple" size={68} />} sub={<>{say(UI.stage, { n: g.stage })} <Pips n={g.stage} of={STAGES.length} label={`${g.stage} / ${STAGES.length}`} /></>}>
    <p className="fg-say">{say(now.say)}</p>
    {at.kind === 'far' ? <><p className="fg-joy"><span>{say(UI.prosper)}</span><Bar share={at.share} label={say(UI.prosper)} /><b>{prosperity(g)}/{next!.needs}</b></p><p className="fg-quiet">{say(g.stage < 2 && at.share < .5 ? UI.stageTree : UI.isleFar)}</p></>
      : at.kind === 'near' ? <button type="button" className="fg-deal" data-glow onClick={() => desk.open({ kind: 'span', id: next!.span! })}><Icon name="span" size={28} /><span><b>{say(WORK_WORDS[next!.span!].name)}</b><small>{say(UI.isleNear, { n: say(isleById.get(next!.land as 'wish')!.name) })}</small></span></button>
        : at.kind === 'main' && main ? isBuilt(g, main) ? null : <><p>{say(UI.mainNext, { n: say(isleById.get(next!.land as 'wish')!.name), m: say(MAIN_WORDS[main].name) })}</p>{g.sites.some(s => s.work === main) ? <SiteLine desk={desk} s={g.sites.find(s => s.work === main)!} /> : <Plan desk={desk} w={main} />}</> : <p className="fg-quiet">{say(UI.stageAll)}</p>}
    {g.can.includes('hope') && <><h4>{say(UI.hopes)}</h4>{g.hopes.length ? <ul className="fg-goals">{g.hopes.map(h => { const def = hopeByKey.get(h.key); return def && <li key={h.id}><Icon name="goal" size={20} /><span>{say(def.text, { n: h.n })}<small><Icon name={giftIcon(h.gift)} size={14} />{giftWords(h.gift, locale)}</small></span><b>{Math.floor(hopeProgress(g, h))}/{h.n}</b></li> })}</ul> : <p className="fg-quiet">{say(UI.noHope)}</p>}</>}
    <Feast desk={desk} />
  </Sheet>
}
/** Where to look: one land, or all of them. */
export function LandsCard({ desk }: { desk: Desk }) {
  const { g, locale } = desk, say = words(locale), at = step(g), row = (key: string, icon: IconName, name: string, note: ReactNode, on: boolean, go: () => void, n = 0) => <li key={key}><button type="button" className="fg-deal" aria-pressed={on} onClick={go}><Icon name={icon} size={26} /><span><b>{name}</b><small>{note}</small></span>{n > 0 && <em className="fg-badge-n">{n}</em>}</button></li>
  return <Sheet kind="lands" desk={desk} title={say(UI.lands)} lead={<Badge name="map" />}>
    <ul className="fg-offers">{desk.lands.length > 1 && row('all', 'map', say(UI.allLands), say(UI.landFolk, { n: g.folk.length }), desk.land === 'all', () => desk.go('all'))}
      {LANDS.filter(l => desk.lands.includes(l)).map(l => row(l, LAND_ICONS[l], say(LAND_NAMES[l]), `${say(UI.landFolk, { n: g.folk.filter(f => landOfPlot(f.home) === l).length })} · ${say(UI.homesOn, { n: homesIn(g).filter(h => landOfPlot(h) === l).length })}`, desk.land === l, () => desk.go(l), news(g, l)))}
      {!g.chapter && at.next && at.kind !== 'main' && row('next', 'span', at.kind === 'near' ? say(isleById.get(at.next.land as 'wish')!.name) : '？', at.kind === 'near' ? say(WORK_WORDS[at.next.span!].name) : `${say(UI.prosper)} ${prosperity(g)}/${at.next.needs}`, false, () => desk.open(at.kind === 'near' ? { kind: 'span', id: at.next!.span! } : { kind: 'town', id: '' }), at.kind === 'near' ? 1 : 0)}</ul>
  </Sheet>
}

