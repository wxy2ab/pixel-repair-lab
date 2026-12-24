// A patient keeper who plays by the rules. Tests use it to make sure every chapter can be finished and that a town can go
// on growing for years.
import { act, affords, awaited, blessed, blessRoom, burning, canCall, canCast, canFeast, canForm, canGrow, canPaint, canRaise, canRing, carvings, courting, decoPrice, designs, doneWork, feeds, festive, freeSlots, giftOpen, glowCap, hasDeco, hallNeeds, hallOpen, hallReady, homesIn, hopeProgress, hourOf, isBuilt, isHome, larder, mainLevel, mainNeeds, mayBuild, nearby, nextLevel, offeringFor, opens, pays, priceOf, progress, raisePrice, reachOf, seasonOf, siteRoom, starPrice, tierOf, uncarved, type Action, type Glen, type Goal, type GoalKind } from './glen'
import { GODS } from './gods'
import { hopeByKey } from './hopes'
import { extraRoom, growsUp } from './lofts'
import { OMENS } from './omens'
import { wishById } from './wishes'
import { BLESSINGS, BOUGHS, COATS, decoById, isMain, isSpan, MAIN_IDS, PAINT_PRICE, topTier, type BoughId, type DecoId } from './works'
import { FIELDS, landOfPlot, ROOMS, slotById, type LandId, type MainId, type WorkId } from './world'

export type Habit = { /** Fireflies one sweep can reach. */ sweep?: number; /** Also works on the extra goal. */ extra?: boolean; /** Let the crew finish a bridge, settlement or landmark before starting another site. */ focus?: boolean }
type Want = { kind: GoalKind; id?: string }
/** A few taps, no more than somebody could make in a couple of seconds. */
export function help(g: Glen, habit: Habit = {}) {
  const { sweep = 6, extra = true } = habit, open: Want[] = [...g.goals, ...(extra ? g.extra : [])].filter(goal => progress(g, goal) < goal.n), wants = (kind: Goal['kind'], id?: string) => open.some(goal => goal.kind === kind && (id === undefined || goal.id === id))
  for (const h of g.hopes) { const def = hopeByKey.get(h.key); if (def && hopeProgress(g, h) < h.n) open.push(def) }
  if (g.flies.length > 4) act(g, { type: 'gather', ids: g.flies.slice(0, sweep).map(f => f.id) })
  if (festive(g) && wants('lantern')) for (let i = 0; i < 3; i++) act(g, { type: 'lantern' })
  if (g.guest && !g.guest.answer) { act(g, { type: 'answer', pick: g.guest.id === 'bear' && !g.gifts.includes('icelamp') ? 'b' : 'a' }); return }
  // The altar gets its share as soon as the stores can spare it, and light is put by for it.
  const asked = isBuilt(g, 'altar') && !burning(g) && !awaited(g) ? GODS.map((_, god) => god).filter(god => giftOpen(g, god) && offeringFor(g, god).glow <= glowCap(g)).sort((a, b) => g.gods.gifts[a] - g.gods.gifts[b] || +nearby(g, b) - +nearby(g, a))[0] : undefined, laid = asked === undefined ? undefined : offeringFor(g, asked), saving = !!laid && g.food - laid.food > g.folk.length * .9 && g.wood >= laid.wood && g.crafts >= laid.crafts
  if (saving && act(g, { type: 'pray', god: asked! })) return
  // A full jar goes to what the town is working towards before anything else.
  if (!saving && g.glow > glowCap(g) * .7 && open.some(o => BRIGHT.includes(o.kind)) && shine(g, open)) return
  if (uncarved(g)) { const what = carvings(g)[0]; if (what && act(g, { type: 'carve', id: what.id })) return }
  if (blessRoom(g) > 0) { const season = Math.floor((g.t / 1440 - g.late) / 4) % 4, b = BLESSINGS.find(q => q.season === season && !blessed(g, q.id)); if (b && act(g, { type: 'bless', id: b.id })) return }
  if (g.boat) { const i = g.boat.deals.findIndex(d => !d.done && g[d.give.k] >= d.give.n * (d.get.k === 'deco' || d.get.k === 'star' ? 1.1 : 1.8) && (d.get.k !== 'glow' || g.glow + d.get.n * .7 < glowCap(g))); if (i >= 0) { act(g, { type: 'deal', i }); return } }
  // Things people have asked for from the stores or for a free corner.
  for (const w of g.wishes) if (w.open && w.def) { const def = wishById.get(w.def)!; if (def.gift && g[def.gift[0]] >= def.gift[1] * 1.4) { act(g, { type: 'give', id: w.id }); return } if (def.deco && w.slot && act(g, { type: 'deco', slot: w.slot, id: def.deco })) return; const home = def.coat && g.folk.find(f => f.id === w.who)?.home; if (home && act(g, { type: 'paint', id: home, coat: def.coat! })) return }
  if (canFeast(g) && (wants('banquet') || larder(g) > 7) && act(g, { type: 'banquet' })) return
  const occupied = habit.focus && g.sites.some(s => isSpan(s.work) || isMain(s.work) ||
    isHome(s.plot) && wants('settle', landOfPlot(s.plot)))
  if (!occupied && builds(g, open)) return
  const spare = g.glow - 9, song = wants('cast', 'song') && canCast(g, 'song'), bloom = wants('cast', 'bloom') && canCast(g, 'bloom')
  for (const w of g.wishes) if (w.open) for (const kind of w.needs) if (!w.got.includes(kind) && canCast(g, kind)) { act(g, { type: 'cast', kind, x: w.x, z: w.z, who: w.who, other: w.other }); return }
  if (spare > 0 && (wants('lit') || wants('keep') || wants('wake') || !g.chapter)) for (const room of ROOMS) if (hallOpen(g, room.id)) for (const kind of g.halls[room.id] ? hallNeeds(g, room.id) : ['lamp' as const]) if (hallReady(g, room.id, kind) && canCast(g, kind)) { act(g, { type: 'cast', kind, x: room.x, z: 23, hall: room.id }); return }
  if (spare > 0 && wants('rainbow') && canCast(g, 'rain') && g.sky.now !== 'rain') { const rain = g.casts.find(c => c.kind === 'rain' && !c.hall); act(g, { type: 'cast', kind: rain ? 'sun' : 'rain', x: rain?.x ?? -20.9, z: rain?.z ?? 9.4 }); return }
  if (spare > 0 && (wants('harvest') || g.food < g.folk.length) && (seasonOf(g) < 3 || mainLevel(g, 'temple') > 1)) { const dry = g.fields.find(f => f.wet < .45 && f.grow < 1), at = dry && FIELDS.find(f => f.id === dry.id); if (at && canCast(g, 'rain')) { act(g, { type: 'cast', kind: 'rain', x: at.x, z: at.z }); return } }
  if (spare > 0 && (song || bloom) && hourOf(g) > 8 && hourOf(g) < 20) { const at = busiest(g, reachOf(g, song ? 'song' : 'bloom')); if (at) { act(g, { type: 'cast', kind: song ? 'song' : 'bloom', x: at.x, z: at.z }); return } }
  if (spare > 4 && (wants('wed') || wants('love')) && canCast(g, 'thread')) { const two = courting(g); if (two?.every(f => f.act !== 'sleep')) { act(g, { type: 'cast', kind: 'thread', x: 0, z: 0, who: two[0].id, other: two[1].id }); return } }
  if (spare > 4 && (wants('friends') || wants('dear')) && canCast(g, 'thread')) { const near = pairFor(g); if (near) { act(g, { type: 'cast', kind: 'thread', x: 0, z: 0, who: near[0], other: near[1] }); return } }
  if (spare > 0 && wants('joy') && canCast(g, 'sun') && g.t % 240 < 30) { const out = g.folk.find(f => !f.inside && !f.way.length); if (out) { act(g, { type: 'cast', kind: 'sun', x: out.x, z: out.z }); return } }
  if (!saving && spare > (open.some(o => BRIGHT.includes(o.kind)) ? 0 : 12)) shine(g, open)
}
/** Chooses the next things to build, improve or put up, keeping enough food for a few suppers. */
function builds(g: Glen, open: readonly Want[]): boolean {
  const wish = (kind: GoalKind) => open.filter(o => o.kind === kind && o.id).map(o => o.id!), spare = Math.min(40, g.folk.length * .9)
  // A small town keeps its wood for homes: without people nothing else gets any further.
  const few = !g.chapter && g.offers.includes('cottage') && homesIn(g).length < 3 + 3 * g.stage
  if (g.sites.length < siteRoom(g)) {
    // What a chapter asks for is done in the order it is asked for, and saved up for if need be.
    const cheapest = (high = false) => [...g.built, ...g.works].filter(b => canRaise(g, b) && (!high || tierOf(g, b) >= topTier(b))).sort((a, b) => raisePrice(g, a).wood - raisePrice(g, b).wood)[0]
    for (const o of open) {
      const home = o.kind === 'homes' || o.kind === 'folk', land = o.kind === 'settle' && opens(g, o.id as LandId) && ![...g.built, ...g.sites.map(s => s.plot)].some(p => isHome(p) && landOfPlot(p) === o.id) ? o.id as LandId : undefined
      if (land) { if (act(g, { type: 'build', work: 'cottage', land })) return true; if (g.chapter) return false }
      const work = (o.kind === 'build' ? o.id : home ? 'cottage' : undefined) as WorkId | undefined; if (work && mayBuild(g, work) && !doneWork(g, work)) { if (affords(g, work) && act(g, { type: 'build', work })) return true; if (g.chapter) return false }
      const id = (o.kind === 'raise' || o.kind === 'loft') && g.chapter ? o.id && canRaise(g, o.id) ? o.id : cheapest(o.kind === 'loft') : undefined; if (id) return act(g, { type: 'raise', id })
    }
    // Bridges and main buildings are saved up for once there are enough workshops to live on; the larder comes before both.
    const big = g.offers.find(w => isSpan(w) || isMain(w)), shops = g.built.filter(b => !isHome(b) && !isMain(b)).length, poor = larder(g) < 5
    if (big && affords(g, big) && act(g, { type: 'build', work: big })) return true
    if (!g.chapter && !poor && g.offers.includes('sawmill') && (act(g, { type: 'build', work: 'sawmill' }) || g.wood < 10)) return true
    if (few && larder(g) > 2 && (act(g, { type: 'build', work: 'cottage' }) || g.wood < 14)) return true
    if (!big || poor && g.offers.some(feeds) || shops < 3 * g.stage || shops < 5 * g.stage && g.t % 5 === 0) {
      const list = poor ? [...g.offers].sort((a, b) => +feeds(b) - +feeds(a)) : g.offers, work = list.find(w => affords(g, w) && (!g.chapter && poor && feeds(w) || g.food - priceOf(w).food > (g.chapter ? 0 : spare * .5))); if (work && act(g, { type: 'build', work })) return true
      if (poor && !g.chapter && g.offers.some(feeds)) return false
      // Every other day goes to the places that everybody can see from afar, so that they rise while their neighbours are still small.
      const proud = !g.chapter && g.stage > 1 && Math.floor(g.t / 1440) % 2 > 0, dear = (id: string) => +(proud && growsUp(id) && extraRoom(id) > 2)
      const lofts = open.some(o => o.kind === 'loft'), raises = !big && (lofts || open.some(o => o.kind === 'raise')), id = wish('raise').find(q => canRaise(g, q)) ?? ((raises || !g.offers.length || g.t % 7 === 0) ? [...g.built, ...g.works].filter(b => canRaise(g, b) && pays(g, raisePrice(g, b))).sort((a, b) => dear(b) - dear(a) || (lofts ? +(tierOf(g, b) >= topTier(b)) - +(tierOf(g, a) >= topTier(a)) : 0) || tierOf(g, a) - tierOf(g, b))[0] : undefined)
      if (id && (raises || g.food - raisePrice(g, id).food > spare * .5) && act(g, { type: 'raise', id })) return true
    }
  }
  const asked = wish('deco').find(id => !hasDeco(g, id as DecoId)) as DecoId | undefined; if (asked) { const spot = freeSlots(g).find(s => !!s.big === !!decoById.get(asked)!.big); if (spot && act(g, { type: 'deco', slot: spot.id, id: asked })) return true; if (decoPrice(g, asked).crafts > 8) return false }
  if (open.some(o => o.kind === 'paint') && g.crafts > PAINT_PRICE.crafts * 2) { const house = g.built.filter(b => canPaint(g, b)).sort((a, b) => +!!g.coats[a] - +!!g.coats[b])[0]; if (house && act(g, { type: 'paint', id: house, coat: 1 + (g.t + house.length) % COATS.length })) return true }
  const next = g.offers.find(w => isSpan(w) || isMain(w)), saved = next ? priceOf(next) : { wood: 0, crafts: 0 }, pretty = open.some(o => o.kind === 'deco'); if (g.can.includes('deco') && (pretty || g.crafts > 14 + saved.crafts && g.wood > 16 + saved.wood * .7)) {
    const free = freeSlots(g), up = Object.values(g.decos), list = designs(g).filter(d => free.some(s => !!s.big === !!d.big) && pays(g, decoPrice(g, d.id))).sort((a, b) => up.filter(d => d === a.id).length - up.filter(d => d === b.id).length || b.charm - a.charm)
    const d = list[0], slot = d && free.find(s => !!s.big === !!d.big); if (d && slot && slotById.has(slot.id) && act(g, { type: 'deco', slot: slot.id, id: d.id })) return true
  }
  return false
}
const BRIGHT: readonly GoalKind[] = ['level', 'bough', 'form', 'ring', 'main', 'omen', 'star', 'sign']
/** Where the light goes that nobody needs today: the great tree, its boughs, good omens, the main buildings and the stars. */
function shine(g: Glen, open: readonly Want[]): boolean {
  const omen = (id?: string) => OMENS.map(o => o.id).find(o => (!id || o === id) && canCall(g, o)), main = (id?: string) => (id ? [id as MainId] : MAIN_IDS).find(m => mainNeeds(g, m) > 0), bough = (id?: string) => (id ? [id as BoughId] : BOUGHS.map(b => b.id)).find(b => canGrow(g, b))
  // What was asked for first gets the light first.
  for (const o of open) {
    if (o.kind === 'level' && nextLevel(g)) return act(g, { type: 'offer' })
    const m = o.kind === 'main' && main(o.id); if (m) return act(g, { type: 'lift', id: m })
    const b = o.kind === 'bough' && bough(o.id); if (b) return act(g, { type: 'grow', id: b })
    if (o.kind === 'form' && canForm(g)) return act(g, { type: 'form' }); if (o.kind === 'ring' && canRing(g)) return act(g, { type: 'ring' })
    const c = o.kind === 'omen' && omen(o.id); if (c) return act(g, { type: 'call', id: c })
    if ((o.kind === 'star' || o.kind === 'sign') && isBuilt(g, 'dome')) return g.glow >= starPrice(g) && act(g, { type: 'star' })
  }
  if (nextLevel(g)) return act(g, { type: 'offer' })
  if (g.chapter) return false
  // Then whatever has been begun, and after that everything has its turn: a new bough, a taller tree, an omen, a main building, a ring.
  const given = (key: string) => (g.given[key] ?? 0) > 0, star = isBuilt(g, 'dome') && g.glow >= starPrice(g), half = BOUGHS.find(b => given('bough' + b.id) && canGrow(g, b.id))?.id, met = OMENS.find(o => given('omen' + o.id) && canCall(g, o.id))?.id, begun = MAIN_IDS.find(m => given(m) && mainNeeds(g, m) > 0)
  if (half) return act(g, { type: 'grow', id: half }); if (given('form') && canForm(g)) return act(g, { type: 'form' }); if (met) return act(g, { type: 'call', id: met }); if (begun) return act(g, { type: 'lift', id: begun })
  if (g.t % 3 === 0 && star) return act(g, { type: 'star' })
  const next = bough(), sign = omen(), up = main(), list: Action[] = []; if (next) list.push({ type: 'grow', id: next }); if (canForm(g)) list.push({ type: 'form' }); if (sign) list.push({ type: 'call', id: sign }); if (up) list.push({ type: 'lift', id: up }); if (canRing(g)) list.push({ type: 'ring' })
  return list.length ? act(g, list[Math.floor(g.t / 360) % list.length]) : star && act(g, { type: 'star' })
}
/** The place out of doors with the most company. */
function busiest(g: Glen, r: number) { const out = g.folk.filter(f => !f.inside && f.deep < -50); let best = out[0], most = 0; for (const a of out) { const n = out.filter(b => Math.hypot(a.x - b.x, a.z - b.z) < r).length; if (n > most) { most = n; best = a } } return best }
/** The two people who are nearest to becoming friends. */
function pairFor(g: Glen): [number, number] | null {
  let best: [number, number] | null = null, most = -1
  for (const a of g.folk) for (const b of g.folk) if (a.id < b.id && a.home !== b.home && a.act !== 'sleep' && b.act !== 'sleep') { const v = a.bonds[b.id] ?? 0; if (v >= -5 && (v < 25 || v >= 25 && v < 55) && v > most) { most = v; best = [a.id, b.id] } }
  return best
}
