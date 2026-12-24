// The life of the town. One step is one minute there; everything is plain data, so a town can be saved and replayed.
// `core` holds the state, `going` the roads and the daily round, `lives` the people, `growth` the buildings; this file
// is the clock, the sky, the small miracles and the wishes.
import { awaited, bondOf, blessed, between, boughLevel, calendar, cheer, DAY, dayOf, FEATURES, feasting, festive, folkById, gathering, gifted, gradeOf, growsNow, guestKey, has, HOUR, hourOf, isBuilt, lastDay, mainLevel, often, pick, rankOf, roll, SEASON_DAYS, seasonOf, signed, tally, tell, tierOf, YEAR, type Cast, type Dream, type Feature, type Field, type Folk, type Glen, type Goal, type Story, type Wish } from './core'
import { dreamById, type DreamId, type DreamStep } from './dreams'
import { blessCorner, finishCorner, planCorner, rememberWish, type CornerAction } from './corners'
import { cornerById } from './cornerStories'
import { deliverNote, thankKeeper } from './gratitude'
import { ashore, beside, courtFor, decide, errand, GROUND, here, homeLand, inviteBuilder, opens, reaches, recall, send, taken, turnTo, walk, walkTo, wet } from './going'
import { adorn, appetite, banquet, begin, bless, building, catchUp, closeYear, doneWork, drift, freeSlots, gain, grow, hire, hopes, judgeHopes, kinfolk, landBoat, lift, lightStar, morning, newcomers, paint, progress, propose, raise, callOmen, outgrow, ring, take, teach, trade } from './growth'
import { carve } from './years'
import { beginDream, depart, designs, family, generations, homesIn, household, isHome, learn, mail, meetings, moods, restless, sees, settled, small, tie } from './lives'
import { fitting, type ExtraId } from './lofts'
import { omenGives, type OmenId } from './omens'
import { looksOf, type Age } from './people'
import { standAt, standsOf } from './places'
import { CREATIONS, STORIES, storyById, type Act, type MiracleId, type StoryId, type Weather } from './tales'
import { decoById, MAIN_IDS, topTier, WORKS, type BlessId, type BoughId, type DecoId } from './works'
import { GUESTS, HALLS, type GuestId, type Text } from './words'
import { pray, visits } from './visits'
import { COURTS, FIELDS, landOf, plotById, ROOMS, SPOTS, TUNNELS, type LandId, type MainId, type RoomId, type SpotKind, type WorkId, type XZ } from './world'
import { AGAIN, SET_OUT, WISHES, wishById, type WishDef } from './wishes'

export type { Weather } from './tales'
export * from './core'
export { able, affords, appetite, banquetPrice, banquetWait, blessRoom, boatEvery, boughRoom, boughSum, canCall, canFeast, canForm, canGrow, canPaint, canRaise, canRing, craftsmen, decoPrice, doneWork, fame, feeds, freeSlots, friendPairs, glowCap, hopeProgress, improves, LANDING, larder, LANDINGS, mainNeeds, mayBuild, measure, mostTier, nextHome, nextStage, omenCalls, pays, priceOf, progress, raisePrice, prosperity, siteRoom, slotOpen, stands, starPrice, tierStage, workAt, yields, type Cost as Price } from './growth'
export { carvings, seasonsOf, storeys, towerLight, uncarved } from './years'
export { closest, comfort, courting, crowdOn, designs, family, homesIn, isHome, nameById } from './lives'
export { courtFor, homeLand, opens, reaches } from './going'
export { ANSWER, burning, canPray, FLAME, giftOpen, giftStage, giftSum, GOD_DAY, nearby, offeringFor, offers, STAY, TOP_GIFT } from './visits'

export const LEVELS: readonly MiracleId[][] = [['rain', 'sun', 'breeze'], ['spark'], ['thread'], ['lamp'], []]
const COST: Readonly<Record<MiracleId, number>> = { rain: 3, sun: 3, breeze: 2, spark: 4, thread: 4, lamp: 5, song: 4, bloom: 5 }
export const REACH: Readonly<Record<MiracleId, number>> = { rain: 7, sun: 6, breeze: 6, spark: 2, thread: 2, lamp: 6, song: 6, bloom: 4.5 }
export const OFFERING = [20, 30, 40, 50] as const
export const costOf = (g: Glen, kind: MiracleId) => Math.max(1, COST[kind] - (g.level > 4 ? 1 : 0) - (kind === 'breeze' && has(g, 'flutes') ? 1 : 0) - (kind === 'breeze' && signed(g, 0) ? 1 : 0) - (kind === 'spark' && isBuilt(g, 'library') ? 1 : 0) - (kind === 'song' && isBuilt(g, 'music') ? 1 : 0) - (blessed(g, 'coolwind') ? 1 : 0))
/** How far a miracle carries: the chimes help the weather, the main buildings their own. */
export const reachOf = (g: Glen, kind: MiracleId) => REACH[kind] + (gifted(g, 'sunwheel') ? 1.5 : 0) + (kind === 'rain' || kind === 'sun' || kind === 'breeze' ? boughLevel(g, 'chime') : 0) + (kind === 'song' && mainLevel(g, 'shrine') > 2 || kind === 'bloom' && mainLevel(g, 'healtree') > 2 ? kind === 'bloom' && mainLevel(g, 'healtree') > 5 ? 4 : 2 : 0)
export const nextLevel = (g: Glen) => g.level < 5 ? OFFERING[g.level - 1] : 0

// ---- A step ----------------------------------------------------------------------------------------------------------
export function step(g: Glen) {
  g.t++
  const minute = g.t % DAY, h = minute / HOUR
  if (minute === 5 * HOUR) dawn(g)
  if (minute === 5 * HOUR || minute === 14 * HOUR) turnSky(g)
  if (minute === 7 * HOUR) deliverNote(g)
  if (minute === 8 * HOUR && g.boatDay > 0 && dayOf(g) >= g.boatDay && !g.boat) landBoat(g)
  if (minute === 16.5 * HOUR && gathering(g)) for (const f of g.folk) recall(g, f)
  if (minute === 18 * HOUR) { supper(g); if (lastDay(g)) feast(g) }
  if (minute === 0 && Math.floor(calendar(g)) % SEASON_DAYS === 0) { if (g.chapter && !g.won) g.late++; else newSeason(g) }
  if (visits(g) === 3) heal(g)
  for (const f of g.folk) {
    if (f.way.length) { const e = walk(g, f); if (e) arrive(g, f, e) }
    else if (f.act !== 'wish' && g.t >= f.until) { finish(g, f); decide(g, f) }
    if ((g.t + f.id * 7) % 20 === 0) small(g, f)
  }
  if (g.t % 10 === 0) { building(g); weather(g); fields(g); meetings(g); wishes(g); scoutOut(g); if (h >= 20 || h < 1.5) glowUp(g) }
  if (minute === 4.5 * HOUR) settle(g)
  for (const p of g.plan) if (p.t === g.t) {
    if (p.wish) makeWish(g, wishById.get(p.wish)!)
    // A returning cast may be busy at the appointed hour. Keep the invitation
    // in the save until someone can take it, even on pages without daily dreams.
    if (p.story && !beginStory(g, p.story) && g.journey && g.chapter && !g.marks.includes(p.story)) p.t += HOUR
    if (p.guest) call(g, p.guest)
    if (p.sky) g.sky.now = p.sky
    if (p.dream && !beginDream(g, p.dream) && g.journey && g.chapter && !g.dreamt.includes(p.dream)) p.t += HOUR
    if (p.boat) landBoat(g)
  }
  if (g.t % 10 === 0) judge(g)
}
export function run(g: Glen, steps: number) { for (let i = 0; i < steps; i++) step(g) }
/** Things that happen the moment somebody gets to work, back home or to a hall. */
function arrive(g: Glen, f: Folk, e: NonNullable<ReturnType<typeof walk>>) {
  if (e.act === 'wish') {
    const w = g.wishes.find(q => q.id === f.wish)
    if (w && !w.open) {
      // Let both people take their seats before inviting the keeper to bring them closer.
      if (g.corners && w.story === 'bench' && folkById(g, w.who === f.id ? w.other : w.who)?.next?.act === 'wish') return
      w.open = true; w.x = e.x; w.z = e.z
      w.until = g.t + (mainLevel(g, 'shrine') > 4 ? 20 : w.story || w.dream || mainLevel(g, 'shrine') ? 14 : 9) * HOUR
      g.events.push({ type: 'wish', id: w.id })
    }
  }
  if (e.act === 'explore' && e.hall) f.until = g.t + 80
  // Whoever was still on the way somewhere else turns round and comes along.
  else if ((gathering(g) || awaited(g)) && e.gate !== COURTS[courtFor(g, f)].node && e.act !== 'wish' && e.act !== 'sleep') f.until = g.t
}

function newSeason(g: Glen) {
  const s = seasonOf(g); g.events.push({ type: 'season', season: s }); tell(g, 'life:' + ['spring', 'summer', 'autumn', 'winter'][s], [], 'town', { big: true })
  if (s === 0 && g.t - g.t0 > DAY * 2 && g.can.includes('hope')) closeYear(g)
  if (s === 3) for (const f of g.fields) { f.grow = 0; f.crop = 'sprout' }
}
function feast(g: Glen) {
  const plaza = g.works.includes('plaza') ? tierOf(g, 'plaza') : 0; g.events.push({ type: 'festival', season: seasonOf(g) }); tell(g, 'life:fest' + seasonOf(g), [], 'town', { big: true })
  for (const f of g.folk) { cheer(f, 7 + plaza * 2); if (f.act !== 'wish' && !f.next) f.until = g.t }
  if (plaza) for (let i = 0; i < Math.min(12, g.folk.length / 2) * plaza; i++) { const a = pick(g, g.folk), b = pick(g, g.folk); if (a !== b && bondOf(a, b.id) >= 0) tie(g, a, b, 5) }
}
const CHANCE: readonly Record<Weather, number>[] = [{ clear: 5, cloud: 3, rain: 1.6, mist: 1, snow: 0 }, { clear: 7, cloud: 2, rain: 1.2, mist: .3, snow: 0 }, { clear: 4, cloud: 3, rain: 1.5, mist: 1.6, snow: 0 }, { clear: 4, cloud: 3, rain: 0, mist: .8, snow: 2.4 }]
const drawSky = (g: Glen, season: number): Weather => { const c = CHANCE[season], keys = Object.keys(c) as Weather[]; let r = roll(g) * keys.reduce((s, k) => s + c[k], 0); return keys.find(k => (r -= c[k]) <= 0) ?? 'clear' }
function turnSky(g: Glen) {
  g.sky.now = g.sky.next.shift() ?? 'clear'
  while (g.sky.next.length < 4) g.sky.next.push(drawSky(g, Math.floor((calendar(g) + g.sky.next.length * .5 + .5) / SEASON_DAYS) % 4))
  // Festivals always get a clear sky.
  if ((lastDay(g) && hourOf(g) > 13 || awaited(g)) && (g.sky.now === 'rain' || g.sky.now === 'cloud' || g.sky.now === 'mist')) g.sky.now = 'clear'
  // Sometimes the sky is kind and does the work by itself.
  if (wet(g)) for (const w of [...g.wishes]) if (w.open) offer(g, w, 'rain', 'weather')
}
function supper(g: Glen) {
  g.food -= appetite(g)
  if (g.food < 0) { g.food = 0; for (const f of g.folk) cheer(f, -5); if (g.t - (g.told.hungry ?? -1e9) > DAY * 2) { g.told.hungry = g.t; tell(g, 'life:hungry', [], 'town') } }
}
function dawn(g: Glen) {
  g.today = 0; tally(g, 'dawns'); moods(g); morning(g); for (const k in g.met) if (g.t - g.met[k] > 8 * HOUR) delete g.met[k]
  for (let k = 0; k < (g.stage > 3 ? 2 : 1) && g.moving > 0; k++) newcomers(g, k)
  if (g.can.includes('lives')) { if (settled(g) && !g.moving && g.folk.length < 94 && roll(g) < .3) kinfolk(g); generations(g); mail(g); hire(g) }
  drift(g); if (!g.sites.length && !g.offers.length) propose(g)
  const day = dayOf(g)
  if (g.guestDay > 0 && day >= g.guestDay && !g.guest) { call(g, nextGuest(g)); g.guestDay = day + guestEvery(g) - (gifted(g, 'kites') ? day % 2 : 0) }
  if (!g.story && !g.wishes.some(w => w.story) && g.storyWait > 0 && day >= g.storyWait) { const s = seasonOf(g), list = STORIES.filter(q => !g.marks.includes(q.id) && (!q.seasons || q.seasons.includes(s)) && opens(g, q.land ?? 'glen')); for (let i = 0; i < 4 && list.length; i++) if (beginStory(g, pick(g, list).id)) break }
  if (g.can.includes('dream') && !g.dream && g.dreamDay > 0 && day >= g.dreamDay && !beginDream(g)) g.dreamDay = day + 1
  if (mainLevel(g, 'healtree')) heal(g)
  for (let i = 0, n = mainLevel(g, 'shrine') > 6 ? 2 : mainLevel(g, 'shrine') > 3 ? 1 : 0; i < n; i++) { const w = g.wishes.filter(q => q.open && !q.story && !q.dream && q.def !== 'travel').sort((a, b) => a.until - b.until)[0], f = w && folkById(g, w.who); if (w && f) { grant(g, w, 'quiet'); if (!i) tell(g, 'life:shrine', [f], 'wish') } }
  if (mainLevel(g, 'dome') > 4 || mainLevel(g, 'dome') > 2 && day % 2 === 0) lightStar(g, true)
  hopes(g)
}

/** Everybody who has caught a cold is well again. */
function heal(g: Glen) { const ill = g.wishes.filter(w => wishById.get(w.def)?.ill); for (const w of ill) grant(g, w, 'quiet'); if (ill.length) tell(g, 'life:healed', [], 'town') }

// ---- Fields and what work leaves behind ------------------------------------------------------------------------------
const CROPS: readonly Field['crop'][] = ['cabbage', 'wheat', 'pumpkin', 'sprout'], GROW = [1, 1.15, .95, 0]
function fields(g: Glen) {
  const s = seasonOf(g), dragon = omenGives(g, 'dragon'), k = (s === 3 && growsNow(g) ? .6 : GROW[s]) * (1 + dragon) * (blessed(g, 'sprout') ? 1.5 : 1) * (mainLevel(g, 'healtree') > 2 ? 1.2 : 1) * (gifted(g, 'peaches') ? 1.2 : 1)
  for (const f of g.fields) {
    f.wet = Math.max(0, Math.min(1, f.wet + (g.sky.now === 'rain' ? .022 : 0) - (has(g, 'well') ? .0021 : .0033) * (g.sky.now === 'clear' ? 1.25 : .8))); if (dragon) f.wet = Math.max(f.wet, .3)
    f.grow = Math.min(1, f.grow + .0036 * k * (f.wet > .14 ? 1 : .2) * (g.marks.includes('sunring') && g.casts.some(c => c.kind === 'sun' && near(c, FIELDS.find(q => q.id === f.id)!, 9)) ? 1.8 : 1))
  }
}
function reap(g: Glen, f: Field) {
  const size = f.id === 'field3' ? 14 : f.id === 'field2' ? 10 : 11, got = Math.round(size * (isBuilt(g, 'mill') ? 1.18 + .15 * gradeOf(g, 'mill') : 1) * (has(g, 'seeds') ? 1.2 : 1) * (blessed(g, 'goldears') ? 1.4 : 1) * (mainLevel(g, 'temple') > 6 ? 1.4 : mainLevel(g, 'temple') > 2 ? 1.2 : 1) * (g.marks.includes('scarecrow') ? 1.1 : 1) * (gifted(g, 'ginkgo') ? 1.2 : 1)); g.food += got; tally(g, 'harvest', got); f.grow = 0; f.wet = Math.min(f.wet, .5); f.crop = CROPS[seasonOf(g)]
  const by = g.folk.filter(q => q.act === 'farm'); for (const q of by) cheer(q, 4); tell(g, 'life:harvest', [], 'town', { more: 'field:' + f.id, quiet: g.fields.length > 1 && often(g, 'harvest', 2) })
}
const WORKING = new Set<Act>(['farm', 'chop', 'saw', 'bake', 'serve', 'teach', 'forge', 'pot', 'mill', 'build', 'tend', 'flock', 'act', 'sell', 'weave', 'fold', 'sort', 'grind', 'pick', 'stir', 'churn', 'carve', 'blow', 'mend', 'guide', 'light', 'read', 'paint'])
/** What an hour or two of work leaves behind. */
function finish(g: Glen, f: Folk) {
  if (f.corner) { finishCorner(g, f); return }
  if (f.act === 'farm') { const at = [...FIELDS].sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z))[0], field = g.fields.find(q => q.id === at.id); if (field) { if (field.grow >= 1) reap(g, field); else { field.wet = Math.min(1, field.wet + .13); if (growsNow(g)) field.grow = Math.min(1, field.grow + .02) } } }
  if (f.act === 'chop') g.wood += (isBuilt(g, 'sawmill') ? 1.75 + .35 * gradeOf(g, 'sawmill') : 1.4) * (blessed(g, 'fullstores') ? 1.4 : 1) * (g.works.includes('woodlight') ? 1.05 + .1 * tierOf(g, 'woodlight') : 1)
  if (f.act === 'saw') g.wood += .8
  if (f.act === 'fish' && f.held === 'rod') { g.food += .7; if (roll(g) < .3) g.events.push({ type: 'feel', who: f.id, icon: 'food' }) }
  if (f.act === 'explore' && g.scout?.who === f.id) found(g, f)
  if (f.job && WORKING.has(f.act)) learn(g, f)
  f.task = ''
}
/** Clouds that have done their work move on, and fair weather and lamplight do people good. */
function weather(g: Glen) {
  g.casts = g.casts.filter(c => c.until > g.t); if (g.guest && g.t >= g.guest.until) g.guest = null
  if (g.boat && g.t >= g.boat.until) { g.boat = null; g.events.push({ type: 'boat', here: false }) }
  for (const c of g.casts) { const good = c.kind === 'sun' ? .12 : c.kind === 'lamp' && !c.hall ? .14 : c.kind === 'bloom' ? .05 : 0, r = reachOf(g, c.kind); if (good || c.kind === 'rain') for (const f of g.folk) if (!f.inside && !f.way.length && near(c, f, r)) cheer(f, good || (f.age === 'kid' ? .1 : 0)) }
}

// ---- Fireflies and the tree ------------------------------------------------------------------------------------------
function glowUp(g: Glen) {
  // A lamp-lit, happy home sends out its fireflies one by one through the evening. In a big town each home sends fewer.
  const moon = (1 + .2 * boughLevel(g, 'moon')) * (1 + .015 * Math.min(20, g.rings)), crowd = Math.min(1, 26 / Math.max(1, g.folk.length)) ** .55
  const boost = (has(g, 'mirror') ? 1.2 : 1) * (1 + omenGives(g, 'phoenix')) * (g.works.includes('lamps') ? 1.07 + .08 * tierOf(g, 'lamps') : 1) * (g.works.includes('riverlight') ? 1 + .06 * tierOf(g, 'riverlight') : 1) * (festive(g) ? 1.8 : 1) * (g.swarm > g.t ? 1.7 : 1) * (g.marks.includes('snowlamp') && seasonOf(g) === 3 ? 1.25 : 1) * (blessed(g, 'fireflies') ? 1.4 : 1) * (gifted(g, 'starfall') ? 1.15 : 1) * moon * crowd
  for (const home of g.built) { if (!isHome(home)) continue; const here = family(g, home); if (!here.length) continue
    const want = here.reduce((s, f) => s + .8 + f.joy / 28, 0) * boost * (.88 + .12 * gradeOf(g, home)), k = g.casts.some(c => c.kind === 'lamp' && !c.hall && near(c, plotById.get(home)!, 9)) ? 1.5 : 1
    if (roll(g) < want * k / 33) g.flies.push({ id: ++g.count, home, gold: roll(g) < .04, n: Math.floor(roll(g) * 1000) }) }
  if (g.flies.length > 160) g.flies.splice(0, g.flies.length - 160)
}
/** At dawn half of the fireflies nobody gathered go to rest in the great tree. */
function settle(g: Glen) { const n = Math.round(g.flies.length * (.5 + .12 * boughLevel(g, 'moon'))); g.flies = []; if (n) { gain(g, n); tally(g, 'rested', n) } }

// ---- Miracles --------------------------------------------------------------------------------------------------------
const near = (c: Pick<Cast, 'x' | 'z' | 'x2' | 'z2' | 'hall'>, p: XZ, r: number) => { if (c.hall) return false; const dx = c.x2 - c.x, dz = c.z2 - c.z, l = dx * dx + dz * dz, t = l ? Math.max(0, Math.min(1, ((p.x - c.x) * dx + (p.z - c.z) * dz) / l)) : 0; return Math.hypot(p.x - c.x - dx * t, p.z - c.z - dz * t) <= r }
export type Action =
  | CornerAction
  | { type: 'cast'; kind: MiracleId; x: number; z: number; x2?: number; z2?: number; who?: number; other?: number; hall?: RoomId }
  | { type: 'gather'; ids: number[] } | { type: 'offer' } | { type: 'build'; work: WorkId; land?: LandId } | { type: 'answer'; pick: 'a' | 'b' } | { type: 'lantern' }
  | { type: 'raise'; id: string; extra?: ExtraId } | { type: 'lift'; id: MainId } | { type: 'grow'; id: BoughId } | { type: 'ring' } | { type: 'form' } | { type: 'call'; id: OmenId } | { type: 'deco'; slot: string; id: DecoId | '' } | { type: 'give'; id: number } | { type: 'bless'; id: BlessId } | { type: 'star' } | { type: 'deal'; i: number } | { type: 'banquet' } | { type: 'paint'; id: string; coat: number } | { type: 'carve'; id: number } | { type: 'pray'; god: number }
export function canCast(g: Glen, kind: MiracleId) { return g.known.includes(kind) && g.glow >= costOf(g, kind) }
export function act(g: Glen, a: Action): boolean {
  switch (a.type) {
    case 'corner': {
      const c = cornerById.get(a.id)
      return !!c && planCorner(g, a, opens(g, c.land))
    }
    case 'cast': return cast(g, a)
    case 'gather': {
      const ids = new Set(a.ids), got = g.flies.filter(f => ids.has(f.id)); if (!got.length) return false
      g.flies = g.flies.filter(f => !ids.has(f.id)); const n = got.reduce((s, f) => s + (f.gold ? 3 : 1), 0)
      // Every sixth firefly of one sweep brings another light along, however many strokes the sweep takes.
      const run = g.t - (g.told.sweep ?? -99) < 8 ? g.tally.run ?? 0 : 0, bonus = Math.floor((run + got.length) / 6) - Math.floor(run / 6); g.told.sweep = g.t; g.tally.run = run + got.length
      tally(g, 'gather', got.length); gain(g, n + bonus); g.events.push({ type: 'gather', n, bonus }); return true
    }
    case 'offer': {
      const need = nextLevel(g); if (!need || g.glow < 1) return false
      const n = Math.min(Math.floor(g.glow), need - g.fed); g.glow -= n; g.fed += n; tally(g, 'offered', n)
      if (g.fed >= need) { g.fed = 0; g.level++; for (const m of LEVELS[g.level - 1]) if (!g.known.includes(m)) g.known.push(m); if (g.level > 3 && !g.gate) { g.gate = true; tell(g, 'life:gate', [], 'town', { big: true }) } for (const f of g.folk) cheer(f, 4); tell(g, 'life:tree', [], 'town', { big: true }); g.events.push({ type: 'level' }) }
      return true
    }
    case 'build': return begin(g, a.work, a.land)
    case 'raise': return raise(g, a.id, a.extra)
    case 'lift': return lift(g, a.id)
    case 'grow': return grow(g, a.id)
    case 'ring': return ring(g)
    case 'form': return outgrow(g)
    case 'call': return callOmen(g, a.id)
    case 'carve': return carve(g, a.id)
    case 'paint': {
      if (!paint(g, a.id, a.coat)) return false
      for (const w of [...g.wishes]) if (w.open && a.coat && wishById.get(w.def)?.coat === a.coat && folkById(g, w.who)?.home === a.id) grant(g, w)
      return true
    }
    case 'deco': {
      if (!adorn(g, a.slot, a.id)) return false
      for (const w of [...g.wishes]) if (w.slot === a.slot && a.id) { if (wishById.get(w.def)?.deco === a.id && w.open) grant(g, w); else lapse(g, w) }
      return true
    }
    case 'give': { const w = g.wishes.find(q => q.id === a.id), gift = w && wishById.get(w.def)?.gift; if (!w?.open || !gift || g[gift[0]] < gift[1]) return false; g[gift[0]] -= gift[1]; tally(g, 'gift'); grant(g, w); return true }
    case 'bless': return bless(g, a.id)
    case 'pray': return pray(g, a.god)
    case 'star': return lightStar(g)
    case 'deal': return trade(g, a.i)
    case 'banquet': if (!banquet(g)) return false; for (const f of g.folk) if (hourOf(g) >= 16) recall(g, f); return true
    case 'answer': return answer(g, a.pick)
    case 'lantern': if (!festive(g)) return false; tally(g, 'lantern', lanternsAt(g)); if (roll(g) < .34) for (const f of g.folk) cheer(f, .8); return true
  }
}
/** In a bigger town the neighbours let theirs go along with yours, and the lantern workshop has one more to hand out. */
export const lanternsAt = (g: Glen) => 1 + Math.floor(g.stage / 2) + (isBuilt(g, 'lanterns') ? 1 : 0)
const LASTS: Readonly<Record<MiracleId, number>> = { rain: 200, sun: 200, breeze: 60, spark: 50, thread: 50, lamp: 0, song: 90, bloom: 2 * DAY }
function cast(g: Glen, a: Extract<Action, { type: 'cast' }>): boolean {
  if (!canCast(g, a.kind)) return false
  const who: number[] = [], one = a.who ? folkById(g, a.who) : undefined, two = a.other ? folkById(g, a.other) : undefined
  if (a.hall) { if (!hallReady(g, a.hall, a.kind)) return false }
  else if (a.kind === 'spark') { if (!one) return false; who.push(one.id) }
  else if (a.kind === 'thread') { if (!one || !two || one === two) return false; who.push(one.id, two.id) }
  g.glow -= costOf(g, a.kind)
  const at = !a.hall && one ? one : { x: a.x, z: a.z }, reach = reachOf(g, a.kind), c: Cast = { id: ++g.count, kind: a.kind, x: at.x, z: at.z, x2: two?.x ?? a.x2 ?? at.x, z2: two?.z ?? a.z2 ?? at.z, from: g.t, until: g.t + (LASTS[a.kind] || Math.max(180, ((g.t % DAY < 6 * HOUR ? 0 : DAY) + 6 * HOUR) - g.t % DAY)), who, hall: a.hall ?? '' }
  g.casts.push(c); tally(g, 'cast'); tally(g, 'cast-' + a.kind); g.events.push({ type: 'cast', cast: c })
  if (a.hall) { wake(g, a.hall, a.kind); return true }
  if (g.corners?.places) { const site = blessCorner(g, c); if (site) inviteBuilder(g, site) }
  const plots = (of: typeof c) => g.fields.filter(f => near(of, FIELDS.find(q => q.id === f.id)!, 9)), push = (f: Field, by: number) => { f.grow = Math.min(1, f.grow + by) }
  if (a.kind === 'rain' && growsNow(g)) for (const f of plots(c)) { f.wet = 1; push(f, .16) }
  if (a.kind === 'sun') { if (growsNow(g)) for (const f of plots(c)) if (f.wet > .14) push(f, g.marks.includes('sunring') ? .24 : .12); for (const f of g.folk) if (!f.inside && near(c, f, reach)) { cheer(f, 2); g.events.push({ type: 'feel', who: f.id, icon: 'note' }) } }
  if (a.kind === 'breeze') {
    for (const f of g.folk) if (!f.inside && near(c, f, reach)) cheer(f, g.marks.includes('chimes') ? 3 : 1.4)
    // Wind carries clouds: a shower moves on to where the breeze ends.
    for (const r of g.casts) if (r.kind === 'rain' && !r.hall && near(c, r, 7)) { r.x = r.x2 = c.x2; r.z = r.z2 = c.z2; r.until += 40; if (growsNow(g)) for (const f of plots(r)) { f.wet = 1; push(f, .1) } for (const w of [...g.wishes]) if (w.open && Math.hypot(w.x - r.x, w.z - r.z) <= reachOf(g, 'rain') + 1.5) offer(g, w, 'rain') }
    if (seasonOf(g) === 0 || seasonOf(g) === 2) { g.events.push({ type: 'petals', x: c.x, z: c.z, x2: c.x2, z2: c.z2 }); if (g.t - (g.told.petals ?? -1e9) > DAY * 2 && seasonOf(g) === 0) { g.told.petals = g.t; tell(g, 'life:petals', [], 'town') } }
  }
  if (a.kind === 'spark' && one) { cheer(one, 6); g.events.push({ type: 'feel', who: one.id, icon: 'idea' }); const key = one.job && one.job in CREATIONS ? one.job : 'other'; if (!g.wishes.some(w => w.who === one.id || w.other === one.id && w.story)) { tell(g, 'make:' + key, [one], 'day'); for (const f of g.folk) cheer(f, 1.2) } if (one.job === 'wood') g.wood += 2; else if (one.job === 'farm') g.food += 2; else if (one.job && WORKS[one.job as WorkId]?.gives?.crafts) { g.crafts += 2; tally(g, 'crafts', 2) } }
  if (a.kind === 'thread' && one && two) { const lit = g.casts.some(q => q.kind === 'lamp' && !q.hall && (near(q, one, REACH.lamp) || near(q, two, REACH.lamp))); tie(g, one, two, Math.max(13, bondOf(one, two.id) < 0 ? 18 - bondOf(one, two.id) : 0) * (lit ? 2 : 1)); g.events.push({ type: 'feel', who: one.id, icon: 'heart' }, { type: 'feel', who: two.id, icon: 'heart' }) }
  if (a.kind === 'song') {
    // Everybody nearby stops to listen, and it is hard to stay cross with somebody one has hummed along with.
    const crowd = g.folk.filter(f => !f.inside && f.deep <= GROUND && near(c, f, reach)); let pairs = 0; g.events.push({ type: 'song', x: c.x, z: c.z })
    for (const f of crowd) { cheer(f, 4); g.events.push({ type: 'feel', who: f.id, icon: 'note' }); if (!f.way.length && !f.wish && f.act !== 'sleep' && f.act !== 'build') { f.act = f.age === 'old' ? 'cheer' : 'dance'; f.held = ''; f.sit = false; f.until = g.t + between(g, 35, 60) } }
    for (let i = 0; i < crowd.length; i++) for (let j = i + 1; j < crowd.length && pairs < 12; j++) { const b = bondOf(crowd[i], crowd[j].id); if (b < 0) tie(g, crowd[i], crowd[j], 8 - b); else if (roll(g) < .5) tie(g, crowd[i], crowd[j], 3); else continue; pairs++ }
  }
  if (a.kind === 'bloom') { g.events.push({ type: 'bloom', x: c.x, z: c.z }); for (const f of plots(c)) { f.wet = Math.max(f.wet, .5); push(f, .2) } for (const f of g.folk) if (!f.inside && near(c, f, reach)) { cheer(f, 3); g.events.push({ type: 'feel', who: f.id, icon: 'leaf' }) } }
  // Rain that meets sun makes a rainbow.
  const mate = a.kind === 'rain' ? 'sun' : a.kind === 'sun' ? 'rain' : ''
  if (mate && seasonOf(g) < 3 && g.casts.some(q => q.kind === mate && !q.hall && Math.hypot(q.x - c.x, q.z - c.z) < 11)) rainbow(g, c)
  for (const w of [...g.wishes]) if (w.open && w.needs.includes(a.kind)) {
    if (a.kind === 'spark' ? who[0] === w.who || !!w.story && who[0] === w.other : a.kind === 'thread' ? who.includes(w.who) && who.includes(w.other) : near(c, w, reach + 1.5)) offer(g, w, a.kind)
  }
  return true
}
function rainbow(g: Glen, at: XZ) { tally(g, 'rainbow'); g.events.push({ type: 'rainbow', x: at.x, z: at.z }); for (const f of g.folk) if (!f.inside && Math.hypot(f.x - at.x, f.z - at.z) < 45) { cheer(f, 4); g.events.push({ type: 'feel', who: f.id, icon: 'star' }) } if (g.t - (g.told.rainbow ?? -1e9) > DAY) { g.told.rainbow = g.t; tell(g, 'life:rainbow', [], 'town', { big: true }) } }
function offer(g: Glen, w: Wish, kind: MiracleId, source: 'player' | 'weather' = 'player') { if (!w.needs.includes(kind) || w.got.includes(kind) || !g.wishes.includes(w)) return; w.got.push(kind); if (w.needs.every(n => w.got.includes(n))) grant(g, w, source) }

// ---- Wishes and promises ---------------------------------------------------------------------------------------------
/** What somebody says while waiting for a wish, a step of a promise or a step of a dream. */
export const askOf = (w: Pick<Wish, 'def' | 'story' | 'dream' | 'part'>): Text => w.story ? storyById.get(w.story)!.steps[w.part].ask : w.dream ? dreamById.get(w.dream)!.steps[w.part].ask : w.part ? others(w.def)[w.part - 1] : wishById.get(w.def)!.ask
/** Whatever else is said when the same wish comes up again. */
const others = (id: string): readonly Text[] => id === 'travel' ? SET_OUT : AGAIN[id].slice(0, 1)
function lapse(g: Glen, w: Wish) {
  const f = folkById(g, w.who); g.wishes = g.wishes.filter(q => q !== w); for (const id of [w.who, w.other]) { const q = folkById(g, id); if (q && q.wish === w.id) turnTo(g, q, 'rest', 0) }
  if (f) g.events.push({ type: 'gone', who: f.id }); if (w.story && g.story) g.story.wait = g.t + 6 * HOUR; if (w.dream && g.dream) g.dream.wait = g.t + 6 * HOUR
}
const count = (g: Glen, id: string) => g.seen[id] ?? 0
function wishes(g: Glen) {
  for (const w of [...g.wishes]) if (w.open && g.t > w.until) lapse(g, w)
  const h = hourOf(g), s = g.story, fits = (part: { hours: readonly [number, number] }) => h >= part.hours[0] && h < part.hours[1] - (part.hours[1] - part.hours[0] > 5 ? 3 : 1.5)
  if (s && !g.wishes.some(w => w.story) && g.t >= s.wait && fits(storyById.get(s.id)!.steps[s.part])) storyWish(g, s)
  if (g.dream && !g.wishes.some(w => w.dream) && g.t >= g.dream.wait && fits(dreamById.get(g.dream.id)!.steps[g.dream.part])) dreamWish(g, g.dream)
  if (h < 6.5 || h > 20.5 || g.calm && g.plan.some(p => p.wish && p.t > g.t) || festive(g) || awaited(g) || feasting(g) && h > 17) return
  const n = g.folk.length, quota = (n > 25 ? Math.min(11, 7 + (n - 25) / 15) : Math.min(7, 2 + n / 5 + (g.marks.includes('postbox') ? 1 : 0))) + (mainLevel(g, 'shrine') > 1 ? 1.5 : 0), room = Math.min(n > 45 ? 8 : 6, 2 + Math.floor(n / 6))
  // The first morning brings its first wish early, so that there is something to do.
  if (g.today >= quota || g.wishes.length >= room || roll(g) > (g.wishes.length || g.t - g.t0 > 5 * HOUR ? .075 * Math.max(1, quota / 7) : .3)) return
  if (g.can.includes('lives') && g.t - (g.told.travel ?? -1e9) > DAY * (settled(g) ? 2.5 : 6) && n > 11 && g.known.includes('lamp') && h < 17) { const who = restless(g); if (who.length && roll(g) < .25) { const f = pick(g, who); if (makeWish(g, wishById.get('travel')!, f)) { g.told.travel = g.told['ask' + f.id] = g.t; return } } }
  const cross = g.folk.some(f => Object.values(f.bonds).some(b => b < -7)), pretty = g.can.includes('deco') ? designs(g).map(d => d.id) : [], could = (d: WishDef) => (d.weight ?? 1) > 0 && (!d.after || doneWork(g, d.after)) && (d.stage ?? 1) <= g.stage && (!d.land || opens(g, d.land)) && (d.pair !== 'cross' || cross) && (!d.seasons || d.seasons.includes(seasonOf(g))) && d.needs.every(k => g.known.includes(k))
    && (!d.gift || g.can.includes('gift') && (d.gift[0] !== 'crafts' || g.crafts > 1)) && (!d.deco || pretty.includes(d.deco)) && (!d.coat || !g.chapter && g.can.includes('deco')) && (!d.far || g.gone.length > 0) && (!d.kids || g.folk.some(f => f.age === 'kid')) && (!d.ill || !blessed(g, 'hearth') && !!g.t0 && g.t - g.t0 > DAY) && sees(g, d)
  const now = (d: WishDef) => h >= d.hours[0] && h < d.hours[1] - 1.5 && !g.wishes.some(w => w.def === d.id) && !(d.needs.includes('rain') && wet(g)) && (!d.weather || d.weather.includes(g.sky.now)) && (d.where !== 'field' || g.fields.some(f => f.wet < .45))
  // In an endless town nothing is asked again before most of the other wishes have had their turn.
  const pool = WISHES.filter(could), all = pool.filter(now), since = (d: WishDef) => g.t - (g.told['w' + d.id] ?? -1e9), rest = DAY * (g.chapter ? 1.2 + Math.min(4, all.length / 14) : Math.max(1.2, Math.min(14, .8 * pool.length / quota)))
  let list = all.filter(d => since(d) > rest); if (!list.length && !g.chapter && !g.wishes.length && h > 9) list = all.filter(d => since(d) > DAY * 1.5).sort((a, b) => since(b) - since(a)).slice(0, 4); if (!list.length) return
  // Whatever has come up least often so far is the likeliest to come up next, and without a last page whatever has waited longest.
  const least = Math.min(...list.map(d => count(g, d.id))), turn = (d: WishDef) => g.chapter ? 1 / (1 + count(g, d.id) - least) ** 1.5 : Math.min(1.6, since(d) / rest / 1.25) ** 2, weigh = (d: WishDef) => Math.min(g.chapter || !count(g, d.id) ? 9 : 1, d.weight ?? 1) * turn(d) * (d.ill ? (isBuilt(g, 'herbalist') ? .55 : 1) * (g.marks.includes('teapot') ? .6 : 1) : 1)
  for (let i = 0; i < 3; i++) { let r = roll(g) * list.reduce((sum, d) => sum + weigh(d), 0); const def = list.find(d => (r -= weigh(d)) <= 0) ?? list[0]; if (makeWish(g, def) || g.stage < 2) return }
}
const freeFolk = (g: Glen, f: Folk) => !f.wish && f.act !== 'sleep' && f.deep <= GROUND && f.next?.act !== 'explore' && f.act !== 'explore' && !(g.story && (g.story.a === f.id || g.story.b === f.id) && g.story.wait - g.t < 5 * HOUR) && !(g.dream?.who === f.id && g.dream.wait - g.t < 5 * HOUR)
  && !(g.journey && g.told['bench' + f.id] > g.t)
type Place = XZ & { gate: string; plot: string; face: number; slot?: string }
/** Where somebody waits for a wish: mostly the closest place that will do, or the player waits half a day for the bubble. */
function placeFor(g: Glen, f: Folk, where: WishDef['where'] | DreamStep['where'], deco?: DecoId): Place | null {
  if (where === 'work') { const p = plotById.get(f.job), s = p && isBuilt(g, p.id) ? standAt(p, standsOf(p.work).guest[0]) : undefined; return p && s ? { ...s, gate: p.gate, plot: p.id } : null }
  if (where === 'home') { const p = plotById.get(f.home)!, s = standAt(p, standsOf('home').guest[1]); return { ...s, gate: p.gate, plot: p.id } }
  if (where === 'field') { const dry = [...g.fields].sort((a, b) => a.wet - b.wet)[0], q = FIELDS.find(k => k.id === dry?.id); return q ? { x: q.x + (roll(g) - .5) * 3, z: q.z + q.d / 2 - .5, gate: q.gate, plot: '', face: 0 } : null }
  if (where === 'court') { const c = COURTS[here(f)]; for (let i = 0; i < 6; i++) { const a = roll(g) * 6.28, x = c.x + Math.cos(a) * 1.9, z = c.z + Math.sin(a) * 1.7; if (!taken(g, f, x, z)) return { x, z, gate: c.node, plot: '', face: 0 } } return { x: c.x, z: c.z, gate: c.node, plot: '', face: 0 } }
  if (where === 'corner') {
    const big = !!deco && !!decoById.get(deco)?.big, free = freeSlots(g, big).filter(s => !g.wishes.some(w => w.slot === s.id)), mine = free.filter(s => landOf(s.gate) === here(f)), list = mine.length ? mine : free; if (!list.length) return null
    const s = list.map(q => ({ q, far: walkTo(g, f, q) })).sort((a, b) => a.far - b.far)[Math.min(list.length - 1, Math.floor(roll(g) * 3))].q, a = s.face * Math.PI / 180, out = s.big ? 2.1 : 1.3; return { x: s.x + Math.sin(a) * out, z: s.z + Math.cos(a) * out, gate: s.gate, plot: '', face: s.face + 180, slot: s.id }
  }
  const kinds = where as readonly SpotKind[], fit = (land: LandId) => SPOTS.filter(s => kinds.includes(s.kind) && landOf(s.gate) === land && reaches(g, s.gate) && !g.wishes.some(w => Math.hypot(w.x - s.x, w.z - s.z) < 3)), near0 = fit(here(f)), list = near0.length ? near0 : fit(homeLand(f)); if (!list.length) return null
  const s = roll(g) < .8 ? list.map(q => ({ q, far: walkTo(g, f, q) })).sort((a, b) => a.far - b.far)[0].q : pick(g, list); return { x: s.x, z: s.z, gate: s.gate, plot: '', face: s.face ?? 0 }
}
export function makeWish(g: Glen, def: WishDef, one?: Folk): Wish | null {
  const suits = (f: Folk) => freeFolk(g, f) && (!def.ages || def.ages.includes(f.age)) && (!def.traits || def.traits.includes(f.trait)) && (!def.jobs || def.jobs.includes(f.job)) && (!def.land || homeLand(f) === def.land) && (def.where !== 'work' || plotById.has(f.job)) && (def.pair !== 'cross' || Object.values(f.bonds).some(b => b < -7)) && (def.pair !== 'love' || !!folkById(g, f.love)) && (!def.coat || isHome(f.home) && g.coats[f.home] !== def.coat && !g.wishes.some(w => wishById.get(w.def)?.coat && folkById(g, w.who)?.home === f.home)) && (!def.kids || family(g, f.home).some(k => k.age === 'kid' && k !== f)) && sees(g, def, f) && (!def.rank || f.age !== 'kid' && rankOf(f.skill) >= def.rank[0] && rankOf(f.skill) <= def.rank[1])
  const able = one ? [one] : g.folk.filter(suits), strict = !!(def.jobs || def.pair === 'cross' || def.pair === 'love' || def.where === 'work' || def.land || def.kids || def.rank || def.ill || def.coat || def.own), all = able.length ? able : strict ? [] : g.folk.filter(f => freeFolk(g, f)); if (!all.length) return null
  // Of two people the one whose wishes came true less often goes first.
  const p = pick(g, all), q = pick(g, all), f = g.folk.length > 25 && q.granted < p.granted ? q : p; let other = 0
  if (def.pair === 'love') other = f.love
  if (def.pair === 'cross') { const id = Object.keys(f.bonds).map(Number).find(k => f.bonds[k] < -7 && folkById(g, k)); if (!id) return null; other = id }
  if (def.pair === 'any') { const far = g.folk.filter(o => o !== f && o.home !== f.home && o.age === 'kid' === (f.age === 'kid') && bondOf(f, o.id) >= -5 && bondOf(f, o.id) < 50), local = far.filter(o => here(o) === here(f)), list = local.length ? local : far; if (!list.length) return null; other = pick(g, list).id }
  const at = placeFor(g, f, def.where, def.deco); if (!at) return null
  const w: Wish = { id: ++g.count, def: def.id, who: f.id, other, x: at.x, z: at.z, got: [], needs: [...def.needs], open: false, until: g.t + DAY, story: '', part: (count(g, def.id) + (g.chapter > 1 ? g.chapter : 0)) % (1 + others(def.id).length), dream: '', slot: at.slot ?? '' }
  g.wishes.push(w); g.today++; g.told['w' + def.id] = g.t; g.seen[def.id] = count(g, def.id) + 1; f.wish = w.id; send(g, f, errand('wish', at, at.gate, 1e6, { plot: at.plot })); return w
}
export function beginStory(g: Glen, id: StoryId): boolean {
  if (g.story || g.marks.includes(id)) return false
  const def = storyById.get(id)!, land = def.land ?? 'glen'; if (!opens(g, land)) return false
  const free = g.folk.filter(f => !f.wish && g.dream?.who !== f.id), local = (list: Folk[]) => { const mine = list.filter(f => homeLand(f) === land); return mine.length ? mine : list }, as = local(free.filter(f => def.ages[0].includes(f.age))); if (!as.length) return false
  const a = pick(g, as), bs = local(free.filter(f => f !== a && f.home !== a.home && def.ages[1].includes(f.age) && bondOf(a, f.id) > -5)); if (!bs.length) return false
  g.story = { id, a: a.id, b: pick(g, bs).id, part: 0, wait: g.t }; return true
}
function storyWish(g: Glen, s: Story) {
  const def = storyById.get(s.id)!, part = def.steps[s.part], a = folkById(g, s.a), b = folkById(g, s.b); if (!a || !b) { g.story = null; g.storyWait = Math.max(g.storyWait, dayOf(g) + 1); return }
  if (a.wish || b.wish || a.act === 'explore' || b.act === 'explore' || a.act === 'sleep' || b.act === 'sleep') return
  const [x, z, gate] = part.at, w: Wish = { id: ++g.count, def: '', who: a.id, other: b.id, x, z, got: [], needs: [...part.needs], open: false, until: g.t + DAY, story: s.id, part: s.part, dream: '', slot: '' }
  g.wishes.push(w); a.wish = b.wish = w.id; const apart = part.needs[0] === 'thread' ? 1.5 : .5
  if (g.corners && s.id === 'bench') {
    const steps = [1.6, 1.44, .48][s.part]
    for (const [i, f] of [a, b].entries()) send(g, f, errand('wish', {
      x: -6.4, z: 5.6 + (i ? 1 : -1) * steps, face: i ? -146 : -34,
    }, 'bridgeE', 1e6, { sit: true }))
    return
  }
  send(g, a, errand('wish', { x: x - apart, z, face: 30 }, gate, 1e6)); send(g, b, errand('wish', { x: x + apart, z: z + .1, face: -30 }, gate, 1e6))
}
function dreamWish(g: Glen, d: Dream) {
  const part = dreamById.get(d.id)!.steps[d.part], f = folkById(g, d.who); if (!f) { g.dream = null; g.dreamDay = dayOf(g) + 1; return }
  if (f.wish || f.act === 'sleep' || f.act === 'explore' || f.next?.act === 'explore') return
  let other = 0; if (part.needs.includes('thread') || part.ask.zh.includes('{b}')) { const list = g.folk.filter(o => o !== f && o.home !== f.home && !o.wish && bondOf(f, o.id) >= -5), local = list.filter(o => here(o) === here(f)), all = local.length ? local : list; if (!all.length) return; other = pick(g, all).id }
  const at = placeFor(g, f, part.where) ?? placeFor(g, f, 'home')!, w: Wish = { id: ++g.count, def: '', who: f.id, other, x: at.x, z: at.z, got: [], needs: [...part.needs], open: false, until: g.t + DAY, story: '', part: d.part, dream: d.id, slot: '' }
  g.wishes.push(w); f.wish = w.id; send(g, f, errand('wish', at, at.gate, 1e6, { plot: at.plot }))
}
/** `quiet`: it came true by itself, with nothing left over for the jar. */
function grant(g: Glen, w: Wish, source: 'player' | 'weather' | 'quiet' = 'player') {
  if (!g.wishes.includes(w)) return; g.wishes = g.wishes.filter(q => q !== w); const a = folkById(g, w.who), b = w.other ? folkById(g, w.other) : undefined; if (!a) return
  const quiet = source === 'quiet'
  const def = w.def ? wishById.get(w.def)! : undefined, glow = quiet ? 0 : 2 + (has(g, 'moths') ? 1 : 0) + (w.story || w.dream ? 2 : 0) + (mainLevel(g, 'shrine') > 5 ? 2 : mainLevel(g, 'shrine') > 1 ? 1 : 0) + (signed(g, 7) ? 1 : 0) + omenGives(g, 'cranes') + (g.marks.includes('twinlamps') && homeLand(a) === 'wish' ? 1 : 0) + (gifted(g, 'aurora') ? 1 : 0) + (def?.glow ?? 0)
  gain(g, glow); tally(g, 'grant'); a.wish = 0; a.granted++; cheer(a, 12); g.events.push({ type: 'granted', x: w.x, z: w.z, who: a.id, glow }, { type: 'feel', who: a.id, icon: 'heart' })
  if (source === 'player') thankKeeper(g, a, w)
  rememberWish(g, w, a, b)
  const enjoy = (f: Folk, what: Act, mins: number) => turnTo(g, f, what, mins, what === 'fish' ? 'rod' : what === 'farm' || what === 'tend' ? 'can' : what === 'read' ? 'book' : what === 'chop' || what === 'pick' ? 'basket' : what === 'saw' || what === 'carve' || what === 'mend' ? 'hammer' : what === 'dance' && f.age !== 'kid' ? 'pick' : '')
  if (w.story) {
    const tale = storyById.get(w.story)!, s = g.story!; enjoy(a, tale.steps[w.part].act, 130)
    if (b) { cheer(b, 12); b.granted++; enjoy(b, tale.steps[w.part].act, 130); tie(g, a, b, 14); g.events.push({ type: 'feel', who: b.id, icon: 'heart' }) }
    if (b && g.corners && w.story === 'bench') {
      const seat = w.part === 2, apart = [1.44, .42, .35][w.part]
      for (const [i, f] of [a, b].entries()) {
        g.told['bench'+f.id] = g.t + 130
        const to = errand(seat ? 'rest' : tale.steps[w.part].act, {
          x: seat ? -6.63 : -6.4, z: 5.6 + (i ? 1 : -1) * apart, face: seat ? -90 : i ? -145 : -35, y: seat ? .31 : 0,
        }, 'bridgeE', 130, { sit: true, held: w.part === 1 ? 'orange' : '' })
        if (f.next) send(g, f, to)
        else { f.way = [to.x, to.z, GROUND]; f.next = to; f.act = 'walk'; f.sit = false }
      }
    }
    tell(g, `story:${w.story}:${w.part}`, b ? [a, b] : [a], 'wish'); s.part++; s.wait = g.t + (g.chapter ? 5 : 14) * HOUR
    if (s.part > 2) { g.story = null; g.marks.push(w.story); g.storyWait = dayOf(g) + (g.marks.length > 8 ? 4 : 2); tally(g, 'story'); tell(g, `story:${w.story}:end`, b ? [a, b] : [a], 'wish', { big: true, mark: true }); g.events.push({ type: 'mark', id: w.story }); for (const f of g.folk) cheer(f, 5); hire(g) }
    return
  }
  if (w.dream) {
    const part = dreamById.get(w.dream)!.steps[w.part], d = g.dream!; enjoy(a, part.act, 130); if (b) { tie(g, a, b, 9); cheer(b, 5); g.events.push({ type: 'feel', who: b.id, icon: 'heart' }) }
    tell(g, `dream:${w.dream}:${w.part}`, b ? [a, b] : [a], 'wish', { mark: true }); d.part++; d.wait = g.t + (g.chapter ? 5 : 16) * HOUR
    if (d.part > 2) { g.dream = null; g.dreamDay = dayOf(g) + 3; if (!g.dreamt.includes(w.dream)) g.dreamt.push(w.dream); a.title = w.dream; tally(g, 'dream'); tell(g, `dream:${w.dream}:end`, [a], 'wish', { big: true, mark: true }); g.events.push({ type: 'dream', who: a.id, id: w.dream, end: true }); for (const f of g.folk) cheer(f, 4) }
    return
  }
  if (!def) return
  if (def.id === 'travel') { depart(g, a); return }
  enjoy(a, def.act, 120); if (def.food) g.food += def.food; if (def.crafts) { g.crafts += def.crafts; tally(g, 'crafts', def.crafts) } if (def.ill) tally(g, 'heal')
  if (def.pair && b) { tie(g, a, b, def.pair === 'cross' ? 10 : 6); cheer(b, 8); const at = beside(w, .19); if (freeFolk(g, b)) send(g, b, errand('chat', at, a.gate, 110)); a.face = at.face + 180 }
  if (w.def === 'dark') { a.held = 'lamp'; a.until = g.t + 20 }
  // Children nearby come running when there is something to see, and to the big ones everybody comes.
  const fun = def.act === 'kite' || def.act === 'dance' || def.act === 'play'; if (fun || def.big) { const r = def.big ? 3 : 1.6; for (const k of g.folk) if (k !== a && k !== b && (def.big || k.age === 'kid') && !k.inside && !k.way.length && freeFolk(g, k) && Math.hypot(k.x - w.x, k.z - w.z) < 16 && roll(g) < .6) { send(g, k, errand(def.big && k.age !== 'kid' ? def.act === 'dance' ? 'dance' : 'cheer' : 'cheer', ashore(w, w.x + between(g, -r, r), w.z + 1 + roll(g) * r * .7), a.gate, 70)); cheer(k, 4) } }
  if (def.big) for (const k of g.folk) cheer(k, 2)
  tell(g, `wish:${w.def}${w.part ? ':1' : ''}`, b ? [a, b] : [a], 'wish', { big: !!def.big && !quiet })
}

// ---- Halls under the roots -------------------------------------------------------------------------------------------
export const hallOpen = (g: Glen, id: RoomId) => { if (!g.gate) return false; const back = TUNNELS.find(t => t.b === id)!; return back.a === 'gate' || g.halls[back.a] > 0 }
/** Whether this miracle does something in that hall right now. */
export function hallReady(g: Glen, id: RoomId, kind: MiracleId) {
  if (!hallOpen(g, id)) return false
  if (g.halls[id] === 0) return kind === 'lamp' && (id !== 'heart' || ROOMS.every(r => r.id === 'heart' || g.halls[r.id] > 2))
  return g.halls[id] === 1 && hallNeeds(g, id).includes(kind)
}
const ALL: readonly MiracleId[] = ['rain', 'sun', 'breeze', 'spark', 'thread', 'lamp']
/** What a lit hall is still waiting for. The heart wants every miracle of the tree once. */
export const hallNeeds = (g: Glen, id: RoomId): readonly MiracleId[] => HALLS[id].need === 'all' ? ALL.filter(k => k !== 'lamp' && !g.heart.includes(k)) : [HALLS[id].need as MiracleId]
function wake(g: Glen, id: RoomId, kind: MiracleId) {
  if (g.halls[id] === 0) { g.halls[id] = 1; tally(g, 'lit'); tell(g, 'life:hallLit', [], 'town', { more: 'hall:' + id, big: true }); g.events.push({ type: 'hall', room: id, state: 1 }); return }
  if (id === 'heart') { g.heart.push(kind); if (hallNeeds(g, id).length) { g.events.push({ type: 'hall', room: id, state: 1 }); return } }
  g.halls[id] = 2; tell(g, 'life:hallWoken', [], 'town', { more: 'hall:' + id }); g.events.push({ type: 'hall', room: id, state: 2 }); scoutOut(g)
}
/** Sends somebody to see a hall that has woken up. At night everybody is asleep, so this is asked again and again. */
function scoutOut(g: Glen) {
  if (g.scout) { const f = folkById(g, g.scout.who); if (f && (f.act === 'explore' || f.next?.act === 'explore')) return; g.scout = null }
  const room = ROOMS.find(r => g.halls[r.id] === 2); if (!room) return
  const able = g.folk.filter(f => freeFolk(g, f) && f.age !== 'old' && f.act !== 'build' && here(f) === 'glen'); if (!able.length) return
  const f = able.find(q => q.trait === 'curious') ?? pick(g, able); g.scout = { who: f.id, room: room.id }
  send(g, f, errand('explore', { x: room.x + .4, z: 21.2, face: 180 }, 'gate', 80, { hall: room.id, held: 'lamp' }))
}
function found(g: Glen, f: Folk) {
  const id = g.scout!.room; g.scout = null; g.halls[id] = 3; g.keep.push(id); tally(g, 'keep'); cheer(f, 14); for (const o of g.folk) cheer(o, 4)
  tell(g, 'life:hallFound', [f], 'town', { more: 'hall:' + id, big: true, mark: true }); g.events.push({ type: 'hall', room: id, state: 3 }); scoutOut(g)
}

// ---- Visitors --------------------------------------------------------------------------------------------------------
/** Some visitors only come to a town that has grown up a little, and some only at a certain time of the year. */
const COMES: Readonly<Partial<Record<GuestId, { stage?: number; seasons?: readonly number[]; first?: readonly number[] }>>> = { owl: { seasons: [3], first: [2, 3] }, koi: { seasons: [0, 1, 2, 3], first: [0, 1, 2] }, turtle: { stage: 2, seasons: [0, 1, 2] }, rabbit: { stage: 2 }, bear: { stage: 2, seasons: [2, 3] }, nova: { stage: 3 }, whale: { stage: 4, seasons: [0, 1, 2] } }
function nextGuest(g: Glen): GuestId {
  const s = seasonOf(g), ids = (Object.keys(GUESTS) as GuestId[]).filter(id => (COMES[id]?.stage ?? 1) <= g.stage), fresh = ids.filter(id => g.told['guest' + id] === undefined && (COMES[id]?.first ?? COMES[id]?.seasons ?? [s]).includes(s)); if (fresh.length) return pick(g, fresh)
  const old = ids.filter(id => (COMES[id]?.seasons ?? [s]).includes(s)).sort((a, b) => (g.told['guest' + a] ?? 0) - (g.told['guest' + b] ?? 0)); return pick(g, old.slice(0, Math.max(3, Math.ceil(old.length / 2))))
}
const guestEvery = (g: Glen) => blessed(g, 'farguests') ? 2 : Math.max(2, 4 - (g.marks.includes('spyglass') ? 1 : 0) - (isBuilt(g, 'inn') ? 1 : 0) - (boughLevel(g, 'house') ? 1 : 0) - (signed(g, 6) ? 1 : 0))
export function call(g: Glen, id: GuestId) {
  // Whoever has been here before remembers what they were asked to do.
  const last = g.told['answer' + id]; g.guest = { id, until: g.t + 15 * HOUR, answer: '', ...last ? { back: last > 1 ? 'b' : 'a' } : {} }; g.told['guest' + id] = g.t; tell(g, guestKey(g.guest), [], 'town', { big: true }); g.events.push({ type: 'guest', id, answer: '' }) }
function answer(g: Glen, choice: 'a' | 'b'): boolean {
  const v = g.guest; if (!v || v.answer) return false
  const asked = 'asked' + v.id + choice; v.answer = choice; v.more = (g.told[asked] ?? 0) % 2 > 0; g.told[asked] = (g.told[asked] ?? 0) + 1; g.told['answer' + v.id] = choice === 'b' ? 2 : 1; v.until = Math.max(v.until, g.t + 6 * HOUR); tally(g, 'guest'); const all = (n: number, who = (_: Folk) => true) => { for (const f of g.folk) if (who(f)) cheer(f, n) }, big = Math.max(1, g.folk.length / 24), push = (by: number) => { if (growsNow(g)) for (const f of g.fields) f.grow = Math.min(1, f.grow + by) }, haul = (k: number, n: number, by: 'wood' | 'food') => { if (g.sites.length) for (const s of g.sites) s.done += s.need * k; else g[by] += n }
  switch (v.id + choice) {
    case 'staga': g.swarm = g.t + DAY; break
    case 'stagb': all(12, f => f.age !== 'old'); break
    case 'koia': for (const f of g.fields) f.wet = 1; push(.25); break
    case 'koib': g.food += Math.round(14 * big); break
    case 'gianta': haul(.7, 14, 'wood'); break
    case 'giantb': all(7); break
    case 'banda': g.dance = g.t - g.t % DAY + 23 * HOUR; all(5); for (let i = 0; i + 1 < g.folk.length; i += 2) if (bondOf(g.folk[i], g.folk[i + 1].id) >= 0) tie(g, g.folk[i], g.folk[i + 1], 9); break
    case 'bandb': all(12, f => f.age === 'kid'); break
    case 'owla': all(8); break
    case 'owlb': gain(g, 15); break
    case 'pedlara': g.wood += Math.round(16 * big); break
    case 'pedlarb': g.food += Math.round(14 * big); push(.1); break
    case 'turtlea': for (const f of g.fields) f.wet = Math.max(f.wet, .7); push(.4); break
    case 'turtleb': all(9); break
    case 'rabbita': g.food += Math.round(16 * big); all(4); break
    case 'rabbitb': gain(g, 22); break
    case 'novaa': gain(g, 30); break
    case 'novab': all(9); g.swarm = g.t + DAY; break
    case 'beara': haul(.6, 16, 'wood'); break
    case 'bearb': all(4); if (g.can.includes('deco')) teach(g, 'icelamp'); break
    case 'whalea': for (const f of g.fields) f.wet = 1; push(.2); g.food += Math.round(10 * big); if (seasonOf(g) < 3) rainbow(g, COURTS.glen); break
    case 'whaleb': all(10); break
  }
  if (v.id === 'pedlar' && g.can.includes('deco') && g.stage > 1) teach(g, 'balloon')
  const paw = omenGives(g, 'cat'); if (paw) take(g, { k: 'crafts', n: paw })
  if (boughLevel(g, 'house') > 1) take(g, { k: pick(g, ['wood', 'food', 'crafts'] as const), n: 6 + g.stage * 2 })
  if (!g.friends.includes(v.id)) g.friends.push(v.id)
  tell(g, guestKey(v), [], 'town', { big: true }); g.events.push({ type: 'guest', id: v.id, answer: choice }); return true
}

// ---- Goals -----------------------------------------------------------------------------------------------------------
function judge(g: Glen) {
  if (g.hopes.length) judgeHopes(g); if (g.won && g.reached.length >= g.goals.length + g.extra.length) return
  const all = [...g.goals, ...g.extra]
  for (const [i, goal] of all.entries()) if (!g.reached[i] && progress(g, goal) >= goal.n) { g.reached[i] = true; g.events.push({ type: 'goal', i }) }
  if (!g.won && g.goals.length && g.goals.every((_, i) => g.reached[i])) { g.won = true; g.wonAt = g.t; g.events.push({ type: 'won' }) }
}
/** One star for the goals, one for the extra goal, one for not taking too many days. */
export const starsOf = (g: Glen, days: number) => g.won ? 1 + (g.extra.every((_, i) => g.reached[g.goals.length + i]) ? 1 : 0) + ((Math.floor(g.wonAt / DAY) - Math.floor(g.t0 / DAY) + 1) <= days ? 1 : 0) : 0

export type Setup = {
  seed: number; chapter: number; season: number; day?: number; hour: number; homes: readonly (readonly [string, readonly Age[]])[]; built?: readonly string[]; works?: readonly WorkId[]; fields?: readonly string[]; food: number; wood: number; crafts?: number; glow: number; level: number; gate?: boolean; halls?: readonly RoomId[]; marks?: readonly StoryId[]; allow?: readonly WorkId[]
  goals?: readonly Goal[]; extra?: readonly Goal[]; sky?: Weather; next?: readonly Weather[]; plan?: readonly { day: number; hour: number; wish?: string; story?: StoryId; guest?: GuestId; sky?: Weather; dream?: DreamId; boat?: boolean }[]; calm?: boolean; guests?: number; stories?: number; joy?: number; ripe?: number
  /** Parts of the game that are open, how far the town has come, and what it has already done up, grown and lit. */
  can?: readonly Feature[]; stage?: number; near?: LandId; tiers?: Readonly<Record<string, number>>; lofts?: Readonly<Record<string, readonly ExtraId[]>>; mains?: Readonly<Partial<Record<MainId, number>>>; boughs?: Readonly<Partial<Record<BoughId, number>>>; form?: number; omens?: Readonly<Partial<Record<OmenId, number>>>; /** Lasting gifts of the four gods. */ divine?: readonly number[]; /** Light that has been given towards something already, and what the town has counted so far. */ given?: Readonly<Record<string, number>>; tally?: Readonly<Record<string, number>>; decos?: Readonly<Record<string, DecoId>>; gifts?: readonly DecoId[]; stars?: number
  /** First days of boats and dreams, stints of work people start with, ties between neighbours, and couples. */
  boats?: number; dreams?: number; skill?: number; bond?: number; couples?: number; /** Pairs who are not on speaking terms. */ cross?: number; /** Two neighbours who keep running into each other. */ sweet?: boolean; /** How old the elders and the children are, in years. */ elders?: number; kids?: number
}
export function createGlen(s: Setup): Glen {
  const t0 = (s.season * SEASON_DAYS + (s.day ?? 0)) * DAY + Math.round(s.hour * HOUR), first = Math.floor(t0 / DAY) * DAY, mains = MAIN_IDS.filter(m => s.mains?.[m]), built = [...s.homes.map(h => h[0]), ...s.built ?? [], ...mains], lofts = Object.entries(s.lofts ?? {}).filter(([id]) => built.includes(id))
  const g: Glen = { v: 2, seed: s.seed, rng: Math.imul(s.seed, 2654435761) >>> 0, t: t0, t0, chapter: s.chapter, count: 0, late: 0, folk: [], built, works: [...s.works ?? []], sites: [], offers: [], allow: s.allow ? [...s.allow] : null, moving: 0, food: s.food, wood: s.wood, crafts: s.crafts ?? 0, glow: s.glow, level: s.level, fed: 0, known: [...LEVELS.slice(0, s.level).flat(), ...(mains.includes('shrine') ? ['song' as const] : []), ...(mains.includes('healtree') ? ['bloom' as const] : [])],
    fields: ['field1', ...s.fields ?? []].map((id, i) => ({ id, crop: CROPS[s.season], grow: s.season === 3 ? 0 : (s.ripe ?? .2) + i * .12, wet: .4 })), sky: { now: s.sky ?? 'clear', next: [...s.next ?? []] }, casts: [], wishes: [], today: 0, story: null, marks: [...s.marks ?? []], storyWait: s.stories ?? 0, flies: [], swarm: 0, gate: !!s.gate, halls: { well: 0, seeds: 0, flutes: 0, moths: 0, doors: 0, mirror: 0, heart: 0 }, heart: [], keep: [], scout: null, guest: null, guestDay: s.guests ?? 0, friends: [], dance: 0,
    log: [], told: {}, met: {}, tally: { ...s.tally }, goals: [...s.goals ?? []], extra: [...s.extra ?? []], reached: [], won: false, wonAt: 0, plan: (s.plan ?? []).map(({ day, hour, ...p }) => ({ t: first + day * DAY + Math.round(hour * HOUR), ...p })), calm: !!s.calm,
    can: [...s.can ?? []], stage: s.stage ?? 1, tiers: { ...s.tiers, ...Object.fromEntries(lofts.map(([id, list]) => [id, topTier(id) + list.length])) }, lofts: Object.fromEntries(lofts.map(([id, list]) => [id, [...list]])), tower: [], coats: {}, mains: { ...s.mains }, given: { ...s.given }, boughs: { ...s.boughs }, rings: 0, form: s.form ?? 0, omens: { ...s.omens }, gods: { came: -1, met: [0, 0, 0, 0], gifts: [...s.divine ?? [0, 0, 0, 0]], visit: null, flame: 0, asked: -1 }, decos: { ...s.decos }, gifts: [...s.gifts ?? []], bless: { at: -1, ids: [] }, boat: null, boatDay: s.boats ?? 0, stars: s.stars ?? 0, signs: [], hopes: [], hopeDay: 0, years: [], dream: null, dreamDay: s.dreams ?? 0, dreamt: [], gone: [], near: s.near ?? '', seen: {}, events: [] }
  for (const id of s.halls ?? []) { g.halls[id] = 3; g.keep.push(id) }
  while (g.sky.next.length < 4) g.sky.next.push(drawSky(g, s.season))
  for (const [home, ages] of s.homes) household(g, home, ages)
  if (s.elders) for (const f of g.folk) if (f.age === 'old') f.born = Math.round(g.t - YEAR * (s.elders + (f.look % 7) * .05)), f.came = g.t - YEAR
  if (s.kids) for (const f of g.folk) if (f.age === 'kid') f.born = Math.round(g.t - YEAR * (s.kids - (f.look % 6) * .012))
  if (s.skill) for (const f of g.folk) if (f.age !== 'kid') f.skill = Math.round(s.skill * (.4 + (f.look % 17) / 14))
  if (s.can?.includes('lives')) families(g, s)
  if (s.bond) for (const a of g.folk) for (const b of g.folk) if (a.id < b.id && a.home !== b.home && roll(g) < Math.min(.5, 7 / g.folk.length)) a.bonds[b.id] = b.bonds[a.id] = Math.round(s.bond * (.4 + roll(g)))
  for (let i = 0, left = s.cross ?? 0; i < 60 && left > 0; i++) { const a = pick(g, g.folk), b = pick(g, g.folk); if (a.home !== b.home && a.age !== 'kid' && b.age !== 'kid' && bondOf(a, b.id) >= 0) { a.bonds[b.id] = b.bonds[a.id] = -22; left-- } }
  if (s.sweet) { const free = g.folk.filter(f => f.age === 'grown' && !f.love), a = free[0], b = free.find(f => f.home !== a?.home); if (a && b) a.bonds[b.id] = b.bonds[a.id] = 58 }
  hire(g); if (s.joy !== undefined) for (const f of g.folk) f.joy = s.joy + (roll(g) - .5) * 8
  tell(g, g.chapter > 1 ? 'life:page' : 'life:begin', [], 'town'); if (!s.calm) propose(g); hopes(g); g.events = []
  // Everybody starts the day where they would be at this hour, not all at their own door.
  for (const f of g.folk) { f.until = g.t; if (hourOf(g) > 6.5 && hourOf(g) < 21) { decide(g, f); for (let i = 0; i < 90 && f.way.length; i++) { const e = walk(g, f); if (e) arrive(g, f, e) } } }
  return g
}
/** Two grown-ups who share a home from the start are a couple, and the child there is theirs. */
function families(g: Glen, s: Setup) {
  let left = s.couples ?? Math.ceil(g.folk.length / 9)
  for (const home of homesIn(g)) { const adults = family(g, home).filter(f => f.age === 'grown'), kids = family(g, home).filter(f => f.age === 'kid'); for (const k of kids) k.up = adults.map(f => f.id); const [a, b] = adults; if (a && b && left > 0 && a.home === b.home) { left--; a.love = b.id; b.love = a.id; a.bonds[b.id] = b.bonds[a.id] = 86 } }
}
/** Reads a saved town. Valleys from before the isles were found are brought up to date. */
export function revive(raw: unknown): Glen | null {
  const g = raw as Glen & { site?: { work: WorkId; plot: string; done: number; need: number } | null } | null; if (!g || !Array.isArray(g.folk) || !g.folk.length) return null
  // An older version could leave somebody waiting for a wish that was long gone.
  for (const f of g.folk) if (f.wish ? !g.wishes.some(w => w.id === f.wish) : f.act === 'wish' || f.next?.act === 'wish') { if (f.next) f.act = 'walk'; turnTo(g, f, 'rest', 0) }
  if (g.v === 2) {
    const young = g.form === undefined, now: Glen = { ...g, tower: g.tower ?? [], coats: g.coats ?? {}, lofts: g.lofts ?? {}, form: g.form ?? 0, omens: g.omens ?? {}, gods: g.gods ?? { came: -1, met: [0, 0, 0, 0], gifts: [0, 0, 0, 0], visit: null, flame: 0, asked: -1 }, events: [] }
    for (const id in now.lofts) { const list = fitting(id, now.lofts[id]); if (list.length) now.lofts[id] = list; else delete now.lofts[id]; if (now.tiers[id] > topTier(id) + list.length) now.tiers[id] = topTier(id) + list.length }
    if (young && !g.chapter) catchUp(now); return now
  }
  if ((g.v as number) !== 1) return null
  const { site, ...rest } = g, day = dayOf(g), age = (f: Folk) => f.age === 'kid' ? .1 : f.age === 'old' ? 5.2 + (f.look % 9) * .14 : .8 + (f.look % 23) * .11
  return { ...rest, v: 2, sites: site ? [{ ...site, tier: 1 }] : [], crafts: 0, can: g.chapter ? [] : [...FEATURES], stage: 1, tiers: {}, lofts: {}, tower: [], coats: {}, mains: {}, given: {}, boughs: {}, rings: 0, form: 0, omens: {}, gods: { came: -1, met: [0, 0, 0, 0], gifts: [0, 0, 0, 0], visit: null, flame: 0, asked: -1 }, decos: {}, gifts: [], bless: { at: -1, ids: [] }, boat: null, boatDay: 0, stars: 0, signs: [], hopes: [], hopeDay: 0, years: [], dream: null, dreamDay: g.chapter ? 0 : day + 1, dreamt: [], gone: [], near: '', seen: {}, events: [],
    folk: g.folk.map(f => { const came = g.told['born' + f.id] ?? g.t0; return { ...f, task: '', born: Math.round(came - age(f) * YEAR), came, skill: f.job && f.age !== 'kid' ? Math.min(30, Math.floor((g.t - came) / DAY)) : 0, up: [], life: [], granted: 0, title: '' as const } }), wishes: g.wishes.map(w => ({ ...w, dream: '' as const, slot: '' })) }
}
export const lookOf = (f: Pick<Folk, 'look' | 'age'>) => looksOf(f.look, f.age)
export const spotName = (f: Folk): string => { if (f.inside === f.home) return 'home'; if (f.inside) return f.inside; const s = [...SPOTS].sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z))[0]; return Math.hypot(s.x - f.x, s.z - f.z) < 4 ? s.id : '' }
