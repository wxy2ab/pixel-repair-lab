// How the town grows: building and improving, the main buildings, boughs and pretty corners, blessings, stars, skyboats,
// and what everybody is looking forward to next.
import { between, blessed, boughLevel, cheer, CRAFT, DAY, dayOf, FEATURES, gifted, gradeOf, hasDeco, HOUR, hourOf, isBuilt, lastDay, mainLevel, often, pick, rankOf, roll, seasonCount, seasonOf, signed, tally, tell, tierOf, warmth, yearOf, type Deal, type Folk, type Gift, type Glen, type Goal, type GoalKind, type Hope, type Job, type Site } from './core'
import { gateOfSite, homeLand, reaches } from './going'
import { hopeByKey, HOPES } from './hopes'
import { beds, begins, designs, emptyHomes, family, HOMES, homesIn, household, isHome } from './lives'
import { extraGives, extraPrice, extraRoom, extraStage, growsUp, ideas, type ExtraId } from './lofts'
import { FORMS, omenById, omenGives, omenLevel, omenLight, OMENS, omenSum, TOP_FORM, TOP_OMEN, type OmenId } from './omens'
import type { StoryId } from './tales'
import { carveAnyway, layCourse, storeys, towerLight } from './years'
import { blessById, boughById, boughLight, BOUGHS, ringLight, charmOf, COATS, decoById, DECOS, isCivic, isGrand, isMain, isShared, isSpan, MAIN_IDS, MAIN_LIGHT, mainStage, ORDER, PAINT_PRICE, PORTS, SIGN_STARS, SIGNS, SPAN_IDS, STAGES, starLight, tierPrice, TOP_MAIN, TOP_TIER, topTier, WORKS, WORTH, type BlessId, type BoughId, type DecoId, type Store } from './works'
import { LANDS, landOfPlot, plotById, ROOMS, slotById, SLOTS, type LandId, type MainId, type RoomId, type WorkId } from './world'

// ---- Light -----------------------------------------------------------------------------------------------------------
export const glowCap = (g: Glen) => 30 + 12 * (g.level - 1) + 15 * boughLevel(g, 'lantern') + 3 * g.rings + 5 * Math.min(12, storeys(g).length) + FORMS[g.form].jar + omenGives(g, 'lotus') + (blessed(g, 'longnight') ? 25 : 0) + (gifted(g, 'shade') ? 20 : 0)
export function gain(g: Glen, n: number) { const before = g.glow; g.glow = Math.max(g.glow, Math.min(glowCap(g), g.glow + n)); return g.glow - before }

// ---- Prices ----------------------------------------------------------------------------------------------------------
export type Cost = { wood: number; food: number; crafts: number }
export const priceOf = (work: WorkId | 'home', tier = 1): Cost & { hours: number } => { const [wood, food, crafts, hours] = tier > 1 ? tierPrice(work, tier) : WORKS[work as WorkId].price; return { wood, food, crafts, hours } }
export const pays = (g: Glen, cost: Cost) => g.wood >= cost.wood && g.food >= cost.food && g.crafts >= cost.crafts
const pay = (g: Glen, cost: Cost) => { g.wood -= cost.wood; g.food -= cost.food; g.crafts -= cost.crafts }
export const affords = (g: Glen, work: WorkId | 'home', tier = 1) => pays(g, priceOf(work, tier))
/** A stonemason in town makes everything pretty a little cheaper. */
export const decoPrice = (g: Glen, id: DecoId): Cost => { const [wood, food, crafts] = decoById.get(id)!.price, k = isBuilt(g, 'mason') ? .8 : 1; return { wood: Math.ceil(wood * k), food: Math.ceil(food * k), crafts: Math.ceil(crafts * k) } }

// ---- What can be built -----------------------------------------------------------------------------------------------
/** How many building sites the town can keep going at a time. */
export const siteRoom = (g: Glen) => [1, 2, 2, 3, 3, 4][Math.max(0, Math.min(5, g.stage - 1))]
export const doneWork = (g: Glen, work: WorkId): boolean => work === 'cottage' ? !nextHome(g) : work === 'field2' || work === 'field3' ? g.fields.some(f => f.id === work) : isShared(work) ? g.works.includes(work) : isBuilt(g, work)
/** Where the next home goes: on the land that was asked for, or else where the streets are emptiest. */
export function nextHome(g: Glen, on?: LandId): string {
  const free = HOMES.filter(h => !isBuilt(g, h) && !g.sites.some(s => s.plot === h) && (!on || landOfPlot(h) === on) && reaches(g, plotById.get(h)!.gate)); if (!g.works.some(isSpan)) return free[0] ?? ''
  const share = (land: LandId) => { const all = HOMES.filter(h => landOfPlot(h) === land); return all.filter(h => isBuilt(g, h)).length / all.length }, rank = new Map(LANDS.map(l => [l, share(l)]))
  return [...free].sort((a, b) => rank.get(landOfPlot(a))! - rank.get(landOfPlot(b))! || HOMES.indexOf(a) - HOMES.indexOf(b))[0] ?? ''
}
/** Whether the town could begin with this today, price aside. */
export function able(g: Glen, work: WorkId): boolean {
  if (doneWork(g, work) || work !== 'cottage' && g.sites.some(s => s.work === work) || !reaches(g, gateOfSite({ work, plot: work === 'cottage' ? nextHome(g) : work }))) return false
  if (g.allow) return g.allow.includes(work)
  // Nobody thinks of an altar before one of the gods has been here.
  if (work === 'altar') return !g.chapter && g.gods.met.some(n => n > 0)
  if (isSpan(work)) return STAGES.some(s => s.span === work && s.land === g.near)
  const { after } = WORKS[work]; return !after || doneWork(g, after)
}
/** Whether something brings food to the table. */
export const feeds = (w: WorkId) => w === 'field2' || w === 'field3' || w === 'mill' || !!WORKS[w].gives?.food
/** Days the larder would last if nothing came in. */
export const larder = (g: Glen) => g.food / Math.max(1, appetite(g))
/** What the town would like to do next: the big things first, then food when the larder is thin, then a few from every land. */
export function propose(g: Glen) {
  const list = [...SPAN_IDS, ...MAIN_IDS, ...ORDER].filter(w => able(g, w)); if (!list.length) return
  const homes = homesIn(g).length, out: WorkId[] = list.filter(isGrand).slice(0, 2), room = g.stage > 1 ? 4 : 3
  const thin = larder(g) < 5 && list.find(w => !out.includes(w) && feeds(w)); if (thin) out.push(thin)
  // Nothing gets any further without wood, so a small town with an empty yard hears about the sawmill first.
  if (!g.allow && g.wood < 14 && list.includes('sawmill')) out.push('sawmill')
  if (list.includes('cottage') && !(thin && larder(g) < 2.5) && g.built.length - homes >= homes - 3) out.push('cottage')
  const young = [...LANDS].reverse().map(l => list.find(w => w !== 'cottage' && !out.includes(w) && WORKS[w].land === l)).find(w => w && WORKS[w].land !== 'glen'); if (young && out.length < room) out.push(young)
  for (const w of list) if (out.length < room && !out.includes(w) && (w !== 'cottage' || out.length === room - 1 && roll(g) < .5)) out.push(w)
  g.offers = out; g.events.push({ type: 'offers' })
}
/** In a grown town the player may also pick from the whole list, not only from the notice board. */
export const mayBuild = (g: Glen, work: WorkId) => g.sites.length < siteRoom(g) && (g.offers.includes(work) || g.can.includes('tier') && able(g, work))
export function begin(g: Glen, work: WorkId, on?: LandId): boolean {
  const plot = work === 'cottage' ? nextHome(g, on) : work; if (!plot || !mayBuild(g, work) || !affords(g, work)) return false
  pay(g, priceOf(work)); g.sites.push({ work, plot, done: 0, need: priceOf(work).hours, tier: 1 }); g.offers = g.sites.length < siteRoom(g) ? g.offers.filter(w => w !== work || w === 'cottage' && !!nextHome(g)) : []
  tell(g, 'life:site', [], 'town', { more: 'work:' + work, quiet: work === 'cottage' && often(g, 'cottage', 5) }); g.events.push({ type: 'site', work, plot }); return true
}

// ---- Improvements ----------------------------------------------------------------------------------------------------
const PLAIN = new Set<string>(['cottage', 'field2', 'field3', 'footbridge', 'altar'])
/** Homes, workshops and what the whole town shares can be made better twice. */
export const improves = (id: string) => isHome(id) || id in WORKS && !PLAIN.has(id) && !isSpan(id) && !isMain(id)
export const stands = (g: Glen, id: string) => isCivic(id) ? g.works.includes(id) : isBuilt(g, id)
/** The stage a town has to reach before something can be improved to this tier. */
export const tierStage = (id: string, tier: number) => isCivic(id) ? tier > 2 ? 4 : 2 : tier > 2 ? 3 : 1
export const workAt = (id: string): WorkId | 'home' => isHome(id) ? 'home' : id as WorkId
/** Beyond the third state come floors for a few houses and gardens for the others. */
export const mostTier = (id: string) => topTier(id) + (id === 'tower' ? 0 : extraRoom(id))
export const nextStage = (g: Glen, id: string) => { const next = tierOf(g, id) + 1; return next > topTier(id) ? extraStage(next - TOP_TIER) : tierStage(id, next) }
/** What the next improvement of a building costs. */
export function raisePrice(g: Glen, id: string): Cost & { hours: number } {
  const next = tierOf(g, id) + 1; if (next <= topTier(id)) return priceOf(workAt(id), next)
  const [wood, food, crafts, hours] = extraPrice(id, next - TOP_TIER); return { wood, food, crafts, hours }
}
export const canRaise = (g: Glen, id: string) => g.can.includes('tier') && improves(id) && stands(g, id) && tierOf(g, id) < mostTier(id) && g.stage >= nextStage(g, id) && !g.sites.some(s => s.plot === id)
/** `extra` is the floor or the garden that was chosen; without a choice the people do what they thought of first. */
export function raise(g: Glen, id: string, extra?: ExtraId): boolean {
  const tier = tierOf(g, id) + 1, work = workAt(id); if (!canRaise(g, id) || g.sites.length >= siteRoom(g)) return false
  const cost = raisePrice(g, id), list = tier > topTier(id) ? ideas(g, id) : [], loft = extra && list.includes(extra) ? extra : list[0]; if (!pays(g, cost) || tier > topTier(id) && !loft) return false
  pay(g, cost); g.sites.push({ work, plot: id, done: 0, need: cost.hours, tier, ...(loft ? { loft } : {}) }); g.events.push({ type: 'site', work, plot: id }); if (g.sites.length >= siteRoom(g)) g.offers = []; return true
}

// ---- Paint -----------------------------------------------------------------------------------------------------------
/** Homes and workshops can be painted another colour at any time. The main buildings and the tower stay as they are. */
export const canPaint = (g: Glen, id: string) => g.can.includes('deco') && isBuilt(g, id) && !isMain(id) && id !== 'tower' && id !== 'altar'
export function paint(g: Glen, id: string, coat: number): boolean {
  if (!canPaint(g, id) || !Number.isInteger(coat) || coat < 0 || coat > COATS.length || (g.coats[id] ?? 0) === coat || !pays(g, PAINT_PRICE)) return false
  pay(g, PAINT_PRICE); if (coat) g.coats[id] = coat; else delete g.coats[id]; tally(g, 'paint')
  const mine = isHome(id) ? family(g, id) : g.folk.filter(f => f.job === id), who = mine.find(f => f.age !== 'kid') ?? mine[0]; for (const f of mine) cheer(f, 7)
  if (coat) { if (isHome(id) && who) tell(g, 'life:paint', [who], 'town', { more: 'coat:' + coat, quiet: often(g, 'paint', 1) }); else if (!isHome(id)) tell(g, 'life:paintWork', [], 'town', { more: 'work:' + id, quiet: often(g, 'paintWork', 1) }) }
  g.events.push({ type: 'paint', plot: id }); return true
}

// ---- Building --------------------------------------------------------------------------------------------------------
export const craftsmen = (g: Glen) => (isBuilt(g, 'smithy') ? 1.25 + .1 * gradeOf(g, 'smithy') : 1) * (isBuilt(g, 'clock') ? 1.08 + .07 * gradeOf(g, 'clock') : 1) * (signed(g, 3) ? 1.2 : 1) * (blessed(g, 'quietsnow') ? 1.5 : 1) * (mainLevel(g, 'temple') > 6 ? 1.4 : mainLevel(g, 'temple') > 2 ? 1.2 : 1) * (g.marks.includes('stonepair') ? 1.1 : 1) * (gifted(g, 'crystal') ? 1.15 : 1)
/** Ten minutes of work on every site. */
export function building(g: Glen) {
  const k = craftsmen(g), h = hourOf(g)
  for (const site of [...g.sites]) {
    const hands = g.folk.filter(f => f.act === 'build' && !f.way.length && f.task === site.plot).length
    site.done += (hands * k + (h > 7 && h < 19 ? .3 : .05)) / 6; if (site.done >= site.need) complete(g, site)
  }
  if (g.sites.length < siteRoom(g) && !g.offers.length && h > 6 && h < 20 && g.t % 120 === 0) propose(g)
}
const SEASON_CROPS = ['cabbage', 'wheat', 'pumpkin', 'sprout'] as const
function complete(g: Glen, site: Site) {
  g.sites = g.sites.filter(s => s !== site)
  for (const f of g.folk) { cheer(f, g.folk.length > 30 ? 3 : 5); if (f.task === site.plot) { f.task = ''; if (f.act === 'build') { f.act = 'cheer'; f.held = ''; f.until = g.t + 40 } } }
  const done = () => g.events.push({ type: 'built', plot: site.plot, work: site.work, tier: site.tier })
  if (site.tier > 1) {
    g.tiers[site.plot] = site.tier; tally(g, 'raise')
    if (site.loft) {
      (g.lofts[site.plot] ??= []).push(site.loft); tally(g, 'loft'); const who = site.work === 'home' ? family(g, site.plot).find(f => f.age !== 'kid') : g.folk.find(f => f.job === site.plot), home = site.work === 'home' && who
      tell(g, 'life:x' + site.loft, home ? [who] : [], 'town', { big: site.tier === mostTier(site.plot), mark: !!home, more: `at:${site.plot}${home ? ':' + who.name : ''}` })
    } else if (site.work === 'tower') layCourse(g)
    else if (site.work === 'home') { const who = family(g, site.plot).find(f => f.age !== 'kid'); if (who) tell(g, 'life:home' + site.tier, [who], 'town', { mark: true }) } else tell(g, 'life:tier' + site.tier, [], 'town', { big: site.tier > 2, more: 'work:' + site.work })
    hire(g); done(); return
  }
  const work = site.work as WorkId; tally(g, 'built'); tally(g, 'built-' + work)
  if (work === 'field2' || work === 'field3') g.fields.push({ id: work, crop: SEASON_CROPS[seasonOf(g)], grow: 0, wet: .6 }); else if (isShared(work)) g.works.push(work); else g.built.push(site.plot)
  if (work === 'cottage') g.moving++
  if (isSpan(work)) { const land = STAGES.find(s => s.span === work)!.land; if (g.near === land) g.near = ''; tell(g, 'life:span', [], 'town', { big: true, more: 'land:' + land }); done(); g.events.push({ type: 'land', id: land }); g.offers = []; propose(g); return }
  if (isMain(work)) { g.mains[work] = 1; learn(g, work); hire(g); tell(g, 'life:main', [], 'town', { big: true, more: 'main:' + work }); done(); settle(g, work); return }
  hire(g); tell(g, 'life:built', [], 'town', { big: true, more: 'work:' + work }); if (work === 'tower') layCourse(g); done()
}
/** The Wishing House and the Healing Tree each teach a miracle; the other main buildings open something else. */
function learn(g: Glen, id: MainId) {
  const kind = id === 'shrine' ? 'song' : id === 'healtree' ? 'bloom' : undefined; if (kind && !g.known.includes(kind)) g.known.push(kind)
  if (id === 'beacon' && !g.boatDay) g.boatDay = dayOf(g) + 1
}
/** A finished main building makes the town something more than it was. */
function settle(g: Glen, id: MainId) {
  const stage = STAGES.find(s => s.main === id)!; if (g.stage >= stage.n) return
  g.stage = stage.n; tell(g, 'stage:' + stage.n, [], 'town', { big: true, more: 'stage:' + stage.n }); g.events.push({ type: 'stage', n: stage.n }); for (const f of g.folk) cheer(f, 6)
}
/** Once there is enough life in the town the next isle drifts into sight. */
export function drift(g: Glen) {
  if (g.chapter || !g.can.includes('stage') || g.near || g.stage >= STAGES.length) return
  const next = STAGES[g.stage], span = next.span!; if (doneWork(g, span) || g.sites.some(s => s.work === span) || prosperity(g) < next.needs) return
  g.near = next.land; tell(g, 'life:near', [], 'town', { big: true, more: 'land:' + next.land }); g.events.push({ type: 'near', id: next.land }); if (g.sites.length < siteRoom(g)) { g.offers = [span, ...g.offers.filter(w => w !== span)].slice(0, 4); g.events.push({ type: 'offers' }) }
}
/** Everything that makes a town a town, as one number. */
export function prosperity(g: Glen) {
  let n = g.folk.length * 2 + charmOf(Object.values(g.decos)) + (g.level - 1) * 6 + g.marks.length * 6 + g.keep.length * 4 + g.friends.length * 2 + Math.floor(g.stars / SIGN_STARS) * 12 + warmth(g) / 2
  for (const b of g.built) n += isHome(b) ? 4 + 3 * tierOf(g, b) : isMain(b) ? 15 + 10 * mainLevel(g, b) : 6 + 5 * (tierOf(g, b) - 1)
  for (const w of g.works) n += 5 * tierOf(g, w); n += (g.fields.length - 1) * 4
  for (const b of BOUGHS) n += 5 * boughLevel(g, b.id); n += 6 * g.rings + 15 * g.form + 8 * omenSum(g)
  for (const f of g.folk) n += (rankOf(f.skill) > 1 ? 3 : 0) + (f.title ? 4 : 0); for (const l of g.gods.gifts) n += 3 * l
  return Math.round(n)
}

// ---- Main buildings and the great tree -------------------------------------------------------------------------------
/** The light a main building asks for before it grows; nothing while the town is not ready for it. */
export const mainNeeds = (g: Glen, id: MainId) => { const l = mainLevel(g, id); return !l || l >= TOP_MAIN || g.stage < mainStage(l + 1) ? 0 : MAIN_LIGHT[l - 1] }
export function lift(g: Glen, id: MainId): boolean {
  const need = mainNeeds(g, id); if (!need || g.glow < 1) return false
  const n = Math.min(Math.floor(g.glow), need - (g.given[id] ?? 0)); g.glow -= n; g.given[id] = (g.given[id] ?? 0) + n; tally(g, 'offered', n)
  if (g.given[id] >= need) { g.given[id] = 0; const level = g.mains[id] = mainLevel(g, id) + 1; tally(g, 'main'); for (const f of g.folk) cheer(f, 5); tell(g, 'life:mainUp', [], 'town', { big: true, more: `main:${id}:${level}` }); g.events.push({ type: 'main', id, level }) }
  return true
}
export const boughSum = (g: Glen) => BOUGHS.reduce((n, b) => n + boughLevel(g, b.id), 0)
/** The first bough comes with the third level of the tree and the second with the fourth. A grown tree has room for two more with every stage of the town, and from the fourth stage on its boughs fill out. */
export const boughRoom = (g: Glen) => Math.max(0, g.level > 4 ? Math.min(BOUGHS.length, g.stage * 2) : g.level - 2)
export const canGrow = (g: Glen, id: BoughId) => { const l = boughLevel(g, id); return g.can.includes('bough') && (l === 1 ? g.level > 4 && g.stage > 3 : l === 0 && BOUGHS.filter(b => boughLevel(g, b.id)).length < boughRoom(g)) }
export function grow(g: Glen, id: BoughId): boolean {
  if (!boughById.has(id) || !canGrow(g, id) || g.glow < 1) return false
  const key = 'bough' + id, need = boughLight(boughSum(g)), n = Math.min(Math.floor(g.glow), Math.max(0, need - (g.given[key] ?? 0))); g.glow -= n; g.given[key] = (g.given[key] ?? 0) + n; tally(g, 'offered', n)
  if (g.given[key] >= need) { g.given[key] = 0; g.boughs[id] = boughLevel(g, id) + 1; tally(g, 'bough'); for (const f of g.folk) cheer(f, 4); tell(g, g.boughs[id] > 1 ? 'life:bough2' : 'life:bough', [], 'town', { big: true, more: 'bough:' + id }); g.events.push({ type: 'bough', id }) }
  return true
}
/** Once every bough is full the tree puts on ring after ring, for as long as there is light to spare. */
export const canRing = (g: Glen) => g.can.includes('bough') && boughSum(g) >= BOUGHS.length * 2
export function ring(g: Glen): boolean {
  if (!canRing(g) || g.glow < 1) return false
  const need = ringLight(g.rings), n = Math.min(Math.floor(g.glow), need - (g.given.ring ?? 0)); g.glow -= n; g.given.ring = (g.given.ring ?? 0) + n; tally(g, 'offered', n)
  if (g.given.ring >= need) { const grant = g.tally.grant ?? 0; g.given.ring = 0; g.rings++; tally(g, 'ring'); for (const f of g.folk) cheer(f, 4); tell(g, 'life:ring', [], 'town', { big: true, more: `num:${g.rings}:${grant - (g.told.ringed ?? 0)}` }); g.told.ringed = grant; g.events.push({ type: 'ring', n: g.rings }) }
  return true
}
/** Three times the tree outgrows itself. It wants to be strong enough for that, and a town of a certain size round its foot. */
export const canForm = (g: Glen) => { const f = FORMS[g.form + 1]; return !!f && g.can.includes('bough') && g.level > 4 && g.stage >= f.stage && boughSum(g) >= f.boughs }
export function outgrow(g: Glen): boolean {
  if (!canForm(g) || g.glow < 1) return false
  const next = FORMS[g.form + 1], n = Math.min(Math.floor(g.glow), next.light - (g.given.form ?? 0)); g.glow -= n; g.given.form = (g.given.form ?? 0) + n; tally(g, 'offered', n)
  if (g.given.form >= next.light) { g.given.form = 0; g.form++; if (g.form === 3) g.told.ringed3 = g.rings; for (const f of g.folk) cheer(f, 8); tell(g, 'life:form' + g.form, [], 'town', { big: true, more: 'form:' + g.form }); g.events.push({ type: 'form', n: g.form }) }
  return true
}
/** A town from before trees and houses could outgrow themselves makes up for lost time in a single night. */
export function catchUp(g: Glen) {
  g.can = [...FEATURES]; g.form = FORMS.filter(f => f.n < TOP_FORM && g.level > 4 && g.stage >= f.stage && boughSum(g) >= f.boughs * 2).length - 1; if (g.form < 1) g.form = 0
  if (g.stage >= extraStage(1)) for (const id of [...g.built, ...g.works]) if (growsUp(id) && tierOf(g, id) === topTier(id)) { g.lofts[id] = [ideas(g, id)[0]]; g.tiers[id] = topTier(id) + 1 }
  const houses = Object.keys(g.lofts).length > 0; if (g.form || houses) tell(g, !g.form ? 'life:grewUp' : houses ? 'life:grew' : 'life:grewTree', [], 'town', { big: true })
}

// ---- Good omens ------------------------------------------------------------------------------------------------------
/** How far the town has come with what an omen is waiting for, and how much it wants to see. Nothing more to ask once it has grown up. */
export function omenCalls(g: Glen, id: OmenId): { have: number; need: number; stage: number } | null {
  const o = omenById.get(id)!, l = omenLevel(g, id); return l >= TOP_OMEN ? null : { have: Math.min(o.needs[l], measure(g, o.kind)), need: o.needs[l], stage: o.stages[l] }
}
export const canCall = (g: Glen, id: OmenId) => { const c = g.can.includes('omen') ? omenCalls(g, id) : null; return !!c && g.stage >= c.stage && c.have >= c.need }
/** Gives light to an omen until it comes, or grows. */
export function callOmen(g: Glen, id: OmenId): boolean {
  if (!omenById.has(id) || !canCall(g, id) || g.glow < 1) return false
  const key = 'omen' + id, level = omenLevel(g, id) + 1, need = omenLight(id, level), n = Math.min(Math.floor(g.glow), need - (g.given[key] ?? 0)); g.glow -= n; g.given[key] = (g.given[key] ?? 0) + n; tally(g, 'offered', n)
  if (g.given[key] < need) return true
  g.given[key] = 0; g.omens[id] = level; tally(g, 'omen'); for (const f of g.folk) cheer(f, 6); tell(g, `life:o${id}${level}`, [], 'town', { big: true, more: 'omen:' + id }); g.events.push({ type: 'omen', id, level })
  // Somebody always looks up first.
  const out = level < 2 ? g.folk.filter(f => !f.inside && f.act !== 'sleep') : []; if (out.length) tell(g, 'life:saw', [pick(g, out)], 'life', { more: 'omen:' + id, mark: true, quiet: true })
  if (omenSum(g) === OMENS.length * TOP_OMEN) tell(g, 'life:omens', [], 'town', { big: true })
  return true
}

/** Blessings the temple can give this season: one, later two. */
export const blessRoom = (g: Glen) => { const l = mainLevel(g, 'temple'); return !l ? 0 : (l > 5 ? 3 : l > 3 ? 2 : 1) - (g.bless.at === seasonCount(g) ? g.bless.ids.length : 0) }
export function bless(g: Glen, id: BlessId): boolean {
  if (blessRoom(g) < 1 || blessById.get(id)?.season !== seasonOf(g) || blessed(g, id)) return false
  g.bless = { at: seasonCount(g), ids: g.bless.at === seasonCount(g) ? [...g.bless.ids, id] : [id] }; tally(g, 'bless'); tell(g, 'life:bless', [], 'town', { big: true, more: 'bless:' + id }); g.events.push({ type: 'bless', id }); for (const f of g.folk) cheer(f, 3); return true
}
export const starPrice = (g: Glen) => Math.max(8, starLight(g.stars) - (mainLevel(g, 'dome') > 6 ? 8 : mainLevel(g, 'dome') > 1 ? 4 : 0))
export function lightStar(g: Glen, free = false): boolean {
  if (!mainLevel(g, 'dome') || !free && g.glow < starPrice(g)) return false
  if (!free) g.glow -= starPrice(g); g.stars++; tally(g, 'star'); g.events.push({ type: 'star', n: g.stars }); for (const f of g.folk) cheer(f, 1)
  if (g.stars % SIGN_STARS === 0) {
    const i = g.stars / SIGN_STARS - 1; tally(g, 'sign'); for (const f of g.folk) cheer(f, 5)
    if (i < SIGNS.length) tell(g, 'life:sign', [], 'town', { big: true, more: 'sign:' + i }); else { const who = [...g.folk].filter(f => !g.signs.includes(f.name)).sort((a, b) => fame(b) - fame(a))[0] ?? g.folk[0]; g.signs.push(who.name); tell(g, 'life:signOf', [who], 'town', { big: true, mark: true }) }
    g.events.push({ type: 'sign', i })
  }
  return true
}
/** What the town knows somebody for. */
export const fame = (f: Folk) => rankOf(f.skill) * 4 + (f.title ? 8 : 0) + f.granted + Object.values(f.bonds).filter(b => b >= 55).length * 1.5

// ---- Pretty corners --------------------------------------------------------------------------------------------------
export const slotOpen = (g: Glen, id: string) => { const s = slotById.get(id); return !!s && g.can.includes('deco') && reaches(g, s.gate) }
export const freeSlots = (g: Glen, big?: boolean) => SLOTS.filter(s => !g.decos[s.id] && slotOpen(g, s.id) && (big === undefined || !!s.big === big))
export function adorn(g: Glen, slot: string, id: DecoId | ''): boolean {
  if (!slotOpen(g, slot)) return false
  const was = g.decos[slot], back = () => { if (!was) return; const cost = decoPrice(g, was); g.wood += Math.floor(cost.wood / 2); g.food += Math.floor(cost.food / 2); g.crafts += Math.floor(cost.crafts / 2) }
  if (!id) { if (!was) return false; back(); delete g.decos[slot]; g.events.push({ type: 'deco', slot, id: '' }); return true }
  const d = decoById.get(id); if (!d || was === id || !!d.big !== !!slotById.get(slot)!.big || !designs(g).includes(d) || !pays(g, decoPrice(g, id))) return false
  const fresh = !Object.values(g.decos).includes(id); back(); pay(g, decoPrice(g, id)); g.decos[slot] = id; tally(g, 'deco'); for (const f of g.folk) cheer(f, fresh ? 3 : 1.5)
  if (fresh || g.t - (g.told.deco ?? -1e9) > DAY) { g.told.deco = g.t; tell(g, 'life:deco', [], 'town', { more: 'deco:' + id }) } g.events.push({ type: 'deco', slot, id }); return true
}
/** The town learns how to make something it has seen elsewhere. */
export function teach(g: Glen, id: DecoId) { if (g.gifts.includes(id)) return false; g.gifts.push(id); tell(g, 'life:gift', [], 'town', { big: true, more: 'deco:' + id }); return true }
export function take(g: Glen, gift: Gift) { if (gift.k === 'deco') { if (gift.deco) teach(g, gift.deco) } else if (gift.k === 'glow') gain(g, gift.n); else if (gift.k === 'star') for (let i = 0; i < gift.n; i++) lightStar(g, true); else { g[gift.k] += gift.n; if (gift.k === 'crafts') tally(g, 'crafts', gift.n) } }

// ---- Trades and newcomers --------------------------------------------------------------------------------------------
type Post = readonly [job: Job, n: number, needs: string]
const POSTS: readonly Post[] = [['farm', 2, 'field1'], ['wood', 1, ''], ['bakery', 1, 'bakery'], ['mill', 1, 'mill'], ['teahouse', 1, 'teahouse'], ['farm', 3, 'field2'], ['school', 1, 'school'], ['sawmill', 1, 'sawmill'], ['wood', 2, ''], ['wood', 3, 'stage2'], ['smithy', 1, 'smithy'], ['kiln', 1, 'kiln'], ['apiary', 1, 'apiary'], ['market', 1, 'market'], ['dock', 1, 'dock'], ['farm', 4, 'field3'], ['greenhouse', 1, 'greenhouse'], ['stage', 1, 'stage'], ['library', 1, 'library'], ['bath', 1, 'bath'], ['flock', 1, 'lamb'],
  ['build', 1, 'stage2'], ['shrine', 1, 'shrine'], ['healtree', 1, 'healtree'], ['temple', 1, 'temple'], ['beacon', 1, 'beacon'], ['dome', 1, 'dome'], ...(['loom', 'orchard', 'dairy', 'glass', 'herbalist', 'mason', 'lanterns', 'inn', 'jam', 'teagarden', 'boatyard', 'noodle', 'music', 'post', 'bazaar', 'museum', 'moongarden', 'theatre', 'clock', 'academy', 'tower'] as const).map((w): Post => [w, 1, w]),
  ['farm', 5, 'field2'], ['wood', 3, ''], ['farm', 7, 'field3'], ['wood', 5, 'stage3'], ['wood', 6, 'stage4'], ['market', 2, 'market'], ['stage', 2, 'stage'], ['build', 2, 'stage4'], ['wood', 7, 'stage5'], ['build', 3, 'stage6']]
const HEAVY = new Set<Job>(['wood', 'farm', 'smithy', 'sawmill', 'build', 'mason', 'boatyard'])
export function hire(g: Glen) {
  const post = ([job, n, needs]: Post) => {
    if (needs === 'lamb' ? !g.marks.includes('lamb') : needs.startsWith('field') ? !g.fields.some(f => f.id === needs) : /^stage\d$/.test(needs) ? g.stage < +needs[5] : needs && !isBuilt(g, needs)) return
    const land = plotById.has(job) ? landOfPlot(job) : ''
    while (g.folk.filter(f => f.job === job).length < n) {
      const free = g.folk.filter(q => q.age === 'grown' && !q.job), near = land ? free.find(q => homeLand(q) === land) : undefined, f = near ?? free[0] ?? (HEAVY.has(job) ? undefined : g.folk.find(q => q.age === 'old' && !q.job && (!land || homeLand(q) === land)) ?? g.folk.find(q => q.age === 'old' && !q.job)); if (!f) return
      f.job = job; if (f.age === 'grown' && g.t > g.t0) { f.skill = Math.min(f.skill, 6); begins(g, f) }
    }
  }
  for (const p of POSTS) post(p)
  // An improved workshop has work for two.
  for (const b of g.built) if (tierOf(g, b) > 1 && !isHome(b) && !isMain(b)) post([b as Job, 2, b])
}
/** Arrivals land in the pedlar's balloon, on the meadow by the spring or on the isle where their new home is. */
export const LANDING = { x: 23.4, z: 13.4, gate: 'spring' } as const
export const LANDINGS: Readonly<Record<LandId, { x: number; z: number; gate: string }>> = { glen: LANDING, wish: { x: -46.3, z: 8.4, gate: 'wgate' }, herb: { x: 67.6, z: 12.4, gate: 'heast' }, mount: { x: 10.4, z: -43, gate: 'mgate' }, haven: { x: 59.4, z: -44.2, gate: 'ncourt' }, star: { x: -46.6, z: -36.8, gate: 'seast' } }
/** The land with the fewest people gets its new neighbours first. `k` keeps two balloons of one morning apart. */
export function newcomers(g: Glen, k = 0) {
  g.moving--; const live = (h: string) => g.folk.filter(f => homeLand(f) === landOfPlot(h)).length, home = emptyHomes(g).sort((a, b) => live(a) - live(b))[0]; if (!home) return
  const group = household(g, home, roll(g) < .55 ? ['grown', 'grown', 'kid'] : roll(g) < .5 ? ['grown', 'old'] : ['grown', 'grown']); if (!group.length) return
  descend(g, group, home, k)
  // People who arrive together are often a couple, and the children are theirs.
  const [a, b] = group; if (g.can.includes('lives') && b?.age === 'grown' && roll(g) < .7) { a.love = b.id; b.love = a.id; a.bonds[b.id] = b.bonds[a.id] = 84 } const kid = group.find(f => f.age === 'kid'); if (kid) kid.up = group.filter(f => f.age === 'grown').map(f => f.id)
  hire(g); tally(g, 'arrived', group.length); tell(g, group.length > 1 ? 'life:arrive2' : 'life:arrive', group.slice(0, 2), 'life', { big: true, mark: true }); g.events.push({ type: 'arrive', who: group.map(f => f.id) })
}
function descend(g: Glen, group: readonly Folk[], home: string, k = 0) {
  const at = LANDINGS[landOfPlot(home)]
  for (const [i, f] of group.entries()) { f.x = at.x + i * .7; f.z = at.z + (i % 2) * .5 + k * 1.6; f.gate = at.gate; f.back = []; f.inside = ''; f.act = 'cheer'; f.until = g.t + 60 + i * 12; f.held = i ? 'sack' : 'pick' }
}
/** Once every home is taken, people move in with somebody they know: with whoever has the most empty chairs. */
export function kinfolk(g: Glen) {
  const room = (h: string) => beds(g, h) - family(g, h).length, home = homesIn(g).filter(h => room(h) > 1 && family(g, h).some(f => f.age !== 'kid')).sort((a, b) => room(b) - room(a))[0]; if (!home) return
  const host = family(g, home).find(f => f.age !== 'kid')!, r = roll(g), group = household(g, home, r < .4 ? ['grown', 'kid'] : r < .65 ? ['grown', 'grown'] : ['grown']), [a, b] = group; if (!a) return
  descend(g, group, home); for (const f of group) f.bonds[host.id] = host.bonds[f.id] = 45 + Math.floor(roll(g) * 15)
  if (b?.age === 'grown') { a.love = b.id; b.love = a.id; a.bonds[b.id] = b.bonds[a.id] = 84 } else if (b) b.up = [a.id]
  hire(g); tally(g, 'arrived', group.length); tell(g, 'life:kin', [a, host], 'life', { big: true, mark: true }); g.events.push({ type: 'arrive', who: group.map(f => f.id) })
}

// ---- Stores ----------------------------------------------------------------------------------------------------------
/** What the workshops, boughs and main buildings bring in every morning. */
export function yields(g: Glen): Record<Store | 'glow', number> {
  const sum = { food: 0, wood: 0, crafts: 0, glow: 0 }, winter = seasonOf(g) === 3
  for (const id of g.built) {
    const def = isHome(id) ? undefined : WORKS[id as WorkId]; if (!def?.gives || def.rests && winter) continue
    let best = -1; for (const f of g.folk) if (f.job === id) best = Math.max(best, rankOf(f.skill))
    const k = [1, 1.5, 2][gradeOf(g, id) - 1] * (best < 0 ? .5 : CRAFT[best]) * (blessed(g, 'longday') ? 1.3 : 1); for (const s in def.gives) sum[s as Store] += def.gives[s as Store]! * k
  }
  if (gifted(g, 'icelotus')) sum.crafts *= 1.15; if (gifted(g, 'barns')) { sum.food += 2 + 2 * g.stage; sum.wood += 2 + g.stage }
  if (g.marks.includes('lamb')) sum.food += 1; if (g.marks.includes('redsail') && !winter) sum.food += 1.2; if (signed(g, 1)) sum.food += 4
  sum.food += 4 * boughLevel(g, 'honey'); sum.crafts += 2 * boughLevel(g, 'nest') + (mainLevel(g, 'dome') > 5 ? 6 : mainLevel(g, 'dome') > 3 ? 3 : 0); if (mainLevel(g, 'healtree') > 3) sum.food += appetite(g) * (mainLevel(g, 'healtree') > 4 ? .6 : .4); if (mainLevel(g, 'beacon') > 3) sum.glow += mainLevel(g, 'beacon') > 5 ? 24 : 12; if (mainLevel(g, 'temple') > 4) sum.glow += 10; sum.glow += towerLight(g)
  const more = extraGives(g); sum.food += more.food + omenGives(g, 'goldfish'); sum.wood += omenGives(g, 'islets'); sum.crafts += more.crafts; sum.glow += more.glow + FORMS[g.form].glow
  return sum
}
/** What everybody eats in a day. The further a town has come, the longer its tables and the more guests at them. */
export const appetite = (g: Glen) => g.folk.reduce((s, f) => s + (f.age === 'kid' ? .32 : .48), 0) * (1 + .12 * (g.stage - 1))
export function morning(g: Glen) {
  const got = yields(g); g.food += got.food; g.wood += got.wood; g.crafts += got.crafts; tally(g, 'crafts', got.crafts); if (got.glow) gain(g, got.glow); carveAnyway(g); if (gifted(g, 'petals')) for (const f of g.folk) cheer(f, 2)
  g.events.push({ type: 'dawn', got: Object.fromEntries(Object.entries(got).map(([k, n]) => [k, Math.round(n)]).filter(([, n]) => n)) })
}

/** A long table for everybody: once in a season, on any day that has no festival of its own. */
export const banquetPrice = (g: Glen) => Math.round(g.folk.length * 2.5)
export const banquetWait = (g: Glen) => Math.max(0, (g.told.banquet ?? -9) + 4 - Math.floor(g.t / DAY))
export const canFeast = (g: Glen) => g.can.includes('stage') && g.stage > 1 && !banquetWait(g) && !lastDay(g) && hourOf(g) >= 6 && hourOf(g) < 17 && g.food >= banquetPrice(g)
export function banquet(g: Glen): boolean {
  if (!canFeast(g)) return false
  g.food -= banquetPrice(g); g.told.banquet = Math.floor(g.t / DAY); g.dance = g.t - g.t % DAY + 22.5 * HOUR; g.swarm = Math.max(g.swarm, g.t + DAY); tally(g, 'banquet'); for (const f of g.folk) cheer(f, 9)
  tell(g, 'life:banquet', [], 'town', { big: true }); g.events.push({ type: 'banquet' }); return true
}

// ---- Skyboats --------------------------------------------------------------------------------------------------------
export const boatEvery = (g: Glen) => 4 - (mainLevel(g, 'beacon') > 1 ? 1 : 0) - (isBuilt(g, 'boatyard') ? 1 : 0) - (g.marks.includes('anchor') ? 1 : 0)
export function landBoat(g: Glen) {
  const luck = 1.25 * (mainLevel(g, 'beacon') > 6 ? 1.2 : 1) * (signed(g, 4) ? 1.2 : 1) * (isBuilt(g, 'bazaar') ? 1.05 + .07 * gradeOf(g, 'bazaar') : 1), deals: Deal[] = [], stores: Store[] = ['food', 'wood', 'crafts'], n = 2 + (mainLevel(g, 'beacon') > 1 ? 1 : 0) + (mainLevel(g, 'beacon') > 4 ? 1 : 0)
  const rare = DECOS.find(d => d.from === 'boat' && !g.gifts.includes(d.id)); if (rare && g.can.includes('deco') && roll(g) < .6) deals.push({ give: { k: 'crafts', n: 14 }, get: { k: 'deco', n: 1, deco: rare.id }, done: false })
  // They ask for what the town has most of, and bring what it is short of.
  const rich = [...stores].sort((a, b) => g[b] * WORTH[b] - g[a] * WORTH[a])
  // Now and then a star falls into the sea of clouds, and the crews fish it out. That is worth a good part of full stores.
  if (mainLevel(g, 'dome')) { const k = rich[0], one = Math.ceil(starLight(g.stars) * WORTH.glow * 1.5 / WORTH[k]), stars = Math.min(3, Math.floor(g[k] * .5 / one)); if (stars) deals.push({ give: { k, n: one * stars }, get: { k: 'star', n: stars }, done: false }) }
  while (deals.length < n + +(deals[0]?.get.k === 'star')) {
    const give = rich[deals.length % 2], wants = [...stores.filter(s => s !== give), 'glow' as const].filter(k => !deals.some(d => d.give.k === give && d.get.k === k)), get = pick(g, wants.length ? wants : ['glow' as const]), worth = between(g, 14, 22) + g.stage * 4
    deals.push({ give: { k: give, n: Math.max(4, Math.round(worth / WORTH[give])) }, get: { k: get, n: Math.max(4, Math.round(worth * luck / WORTH[get])) }, done: false })
  }
  const port = Math.floor(roll(g) * PORTS.length); g.boat = { port, until: g.t + 13 * HOUR, deals }; g.boatDay = dayOf(g) + boatEvery(g); tell(g, 'life:boat', [], 'town', { more: 'port:' + port }); g.events.push({ type: 'boat', here: true })
}
export function trade(g: Glen, i: number): boolean {
  const d = g.boat?.deals[i]; if (!d || d.done || g[d.give.k] < d.give.n) return false
  g[d.give.k] -= d.give.n; d.done = true; take(g, d.get); tally(g, 'trade'); g.events.push({ type: 'deal' }); return true
}

// ---- Goals and hopes -------------------------------------------------------------------------------------------------
export const friendPairs = (g: Glen, from: number) => { const home = new Map(g.folk.map(f => [f.id, f.home])); let sum = 0; for (const f of g.folk) for (const k in f.bonds) if (+k > f.id && f.bonds[k] >= from && home.has(+k) && home.get(+k) !== f.home) sum++; return sum }
export function measure(g: Glen, kind: GoalKind, id?: string): number {
  switch (kind) {
    case 'cast': return g.tally[id ? 'cast-' + id : 'cast'] ?? 0
    case 'wake': return id ? g.halls[id as RoomId] > 1 ? 1 : 0 : ROOMS.filter(r => g.halls[r.id] > 1).length
    case 'build': return id ? doneWork(g, id as WorkId) ? 1 : 0 : g.tally.built ?? 0
    case 'raise': return id ? tierOf(g, id) : g.tally.raise ?? 0
    case 'loft': return id ? g.lofts[id]?.length ?? 0 : g.tally.loft ?? 0
    case 'form': return g.form < 3 ? g.form : 3 + g.rings - (g.told.ringed3 ?? 0)
    case 'omen': return id ? omenLevel(g, id as OmenId) : omenSum(g)
    case 'main': return id ? mainLevel(g, id as MainId) : g.tally.main ?? 0
    case 'bough': return id ? boughLevel(g, id as BoughId) : g.tally.bough ?? 0
    case 'deco': return id ? hasDeco(g, id as DecoId) ? 1 : 0 : g.tally.deco ?? 0
    case 'dream': return id ? g.dreamt.includes(id as never) ? 1 : 0 : g.tally.dream ?? 0
    case 'story': return id ? g.marks.includes(id as StoryId) ? 1 : 0 : g.tally.story ?? 0
    case 'homes': return homesIn(g).length
    case 'folk': return g.folk.length
    case 'settle': return g.folk.filter(f => homeLand(f) === id).length
    case 'joy': return Math.floor(warmth(g))
    case 'friends': return friendPairs(g, 25)
    case 'dear': return friendPairs(g, 55)
    case 'love': return g.folk.filter(f => f.love > f.id).length
    case 'master': return g.folk.filter(f => rankOf(f.skill) > 1).length
    case 'level': return g.level
    case 'stage': return g.stage
    case 'prosper': return prosperity(g)
    default: return Math.floor(g.tally[kind] ?? 0)
  }
}
export const progress = (g: Glen, goal: Pick<Goal, 'kind' | 'id' | 'n' | 'from'>) => Math.max(0, Math.min(goal.n, measure(g, goal.kind, goal.id) - (goal.from ?? 0)))
export const hopeProgress = (g: Glen, h: Hope) => { const def = hopeByKey.get(h.key); return def ? Math.max(0, Math.min(h.n, measure(g, def.kind, def.id) - h.from)) : 0 }
function reward(g: Glen): Gift {
  const rare = DECOS.find(d => d.from === 'hope' && !g.gifts.includes(d.id)); if (rare && g.can.includes('deco') && roll(g) < .35) return { k: 'deco', n: 1, deco: rare.id }
  const r = roll(g); return r < .3 ? { k: 'glow', n: 20 + 5 * g.stage } : r < .55 ? { k: 'wood', n: 12 + 6 * g.stage } : r < .75 || g.stage < 2 && !(g.tally.crafts > 4) ? { k: 'food', n: 14 + 8 * g.stage } : { k: 'crafts', n: 5 + 4 * g.stage }
}
/** Whether the town could do something about a hope at the moment. Nobody should look forward to a bough on a tree that has them all. */
const RIPE: Readonly<Record<string, (g: Glen) => boolean>> = {
  bough: g => BOUGHS.some(b => canGrow(g, b.id)), main: g => MAIN_IDS.some(m => mainNeeds(g, m) > 0), form: canForm, ring: canRing, heal: g => !blessed(g, 'hearth'),
  loft: g => [...g.built, ...g.works].some(id => id !== 'tower' && tierOf(g, id) >= topTier(id) && canRaise(g, id)) || g.sites.some(s => s.loft),
  omen: g => g.can.includes('omen') && OMENS.some(o => { const c = omenCalls(g, o.id); return !!c && g.stage >= c.stage && c.have >= c.need * .9 }),
}
const ripe = (g: Glen, key: string) => RIPE[key]?.(g) ?? true
/** Three things to look forward to. Whoever reaches one finds the next on the list the morning after. */
export function hopes(g: Glen) {
  if (!g.can.includes('hope')) return
  g.hopes = g.hopes.filter(h => ripe(g, h.key))
  while (g.hopes.length < 3) {
    const list = HOPES.filter(h => !g.hopes.some(q => q.key === h.key) && g.t - (g.told['hope' + h.key] ?? -1e9) > DAY * 5 && ripe(g, h.key) && (!h.ok || h.ok(g))); if (!list.length) return
    const def = pick(g, list); g.hopes.push({ id: ++g.count, key: def.key, n: def.n(g), from: def.count ? measure(g, def.kind, def.id) : 0, gift: reward(g) })
  }
}
export function judgeHopes(g: Glen) {
  for (const h of [...g.hopes]) if (hopeProgress(g, h) >= h.n) { g.hopes = g.hopes.filter(q => q !== h); g.told['hope' + h.key] = g.t; tally(g, 'hopes'); take(g, h.gift); for (const f of g.folk) cheer(f, 2); tell(g, 'life:hope', [], 'town', { more: `hope:${h.key}:${h.n}` }); g.events.push({ type: 'hope', key: h.key, gift: h.gift }) }
}

// ---- Yearbook --------------------------------------------------------------------------------------------------------
/** Written every spring about the year before. */
export function closeYear(g: Glen) {
  const was = (k: 'built' | 'grant' | 'child' | 'wed' | 'star') => g.years.reduce((s, y) => s + y[k], 0), n = (k: string) => Math.floor(g.tally[k] ?? 0), best = [...g.folk].sort((a, b) => fame(b) - fame(a))[0]
  const built = n('built') + n('raise'), y = yearOf(g) - 1
  g.years.push({ y, folk: g.folk.length, homes: homesIn(g).length, built: built - was('built'), grant: n('grant') - was('grant'), child: n('child') - was('child'), wed: n('wed') - was('wed'), joy: Math.round(warmth(g)), star: n('star') - was('star'), best: best?.name ?? 0 })
  tell(g, 'life:year', [], 'town', { big: true, more: 'num:' + y }); g.events.push({ type: 'year', y })
}
