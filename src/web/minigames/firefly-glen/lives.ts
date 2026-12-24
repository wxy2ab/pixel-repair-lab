// People: arriving, learning a trade, getting along, starting a family, growing old, and setting out beyond the clouds.
import { bondOf, blessed, boughLevel, cheer, DAY, folkById, gifted, gradeOf, HOUR, hourOf, isBuilt, jot, mainLevel, often, pick, rankOf, relation, roll, seasonOf, signed, tally, tell, tierOf, YEAR, type Folk, type Glen, type Memory, type Traveller } from './core'
import { DREAMS } from './dreams'
import { GROUND, homeLand, reaches, turnTo } from './going'
import { bondBoost, extraBeds, extrasIn, gladAt, kidsGlad, learnBoost } from './lofts'
import { omenGives, omenLevel } from './omens'
import { NAMES, QUIRKS, TRAIT_IDS, type Age } from './people'
import { LETTERS, PAIRS, QUARRELS, SOLO, type Act, type Happening, type Sight } from './tales'
import { charmOf, DECOS, PORTS, WORKS } from './works'
import { approach, LANDMARKS, landOf, landOfPlot, plotById, PLOTS, type WorkId } from './world'
import { worth } from './years'

export const HOMES = PLOTS.filter(p => p.work === 'home').map(p => p.id)
export const isHome = (id: string) => id[0] === 'h' && id.charCodeAt(1) < 58
export const homesIn = (g: Glen) => g.built.filter(isHome)
export const family = (g: Glen, home: string) => g.folk.filter(f => f.home === home)
/** How many people a home has beds for. */
export const beds = (g: Glen, home: string) => 3 + gradeOf(g, home) + extraBeds(g, home)

// ---- Arriving --------------------------------------------------------------------------------------------------------
export function household(g: Glen, home: string, ages: readonly Age[]) {
  const group = ages.map(age => addFolk(g, home, age)).filter((f): f is Folk => !!f)
  for (const a of group) for (const b of group) if (a !== b) a.bonds[b.id] = 34 + Math.floor(roll(g) * 16)
  return group
}
export function addFolk(g: Glen, home: string, age: Age): Folk | undefined {
  const all = NAMES.map((_, i) => i).filter(i => !g.folk.some(f => f.name === i)), fresh = all.filter(i => !g.gone.some(f => f.name === i)), free = fresh.length ? fresh : all; if (!free.length) return undefined
  const p = plotById.get(home)!, look = Math.floor(roll(g) * 1e6), trait = pick(g, TRAIT_IDS), habits = g.folk.map(f => f.quirk), quirks = QUIRKS.map((_, i) => i).filter(i => !habits.includes(i))
  const f: Folk = { id: ++g.count, name: pick(g, free), trait, quirk: quirks.length ? pick(g, quirks) : Math.floor(roll(g) * QUIRKS.length), age, look, home, job: '', x: p.x, z: p.z, y: 0, deep: GROUND, face: p.face, way: [], next: null, back: [], gate: p.gate, act: 'rest', until: g.t + Math.floor(roll(g) * 40), inside: home, held: '', sit: false, task: '', pace: paceOf(trait, age), joy: 50 + Math.floor(roll(g) * 12), bonds: {}, love: 0, wish: 0, memories: [],
    born: Math.round(g.t - (age === 'kid' ? .1 + (look % 7) * .06 : age === 'old' ? 5.2 + (look % 9) * .14 : .8 + (look % 23) * .11) * YEAR), came: g.t, skill: 0, up: [], life: [], granted: 0, title: '' }
  // Whoever arrives as a grown-up has done some work before.
  if (age !== 'kid') f.skill = look % 5 + (age === 'old' ? 12 : 0)
  const way = approach(p).slice(1).reverse(); for (const q of way) f.back.push(q.x, q.z, GROUND)
  g.folk.push(f); return f
}
const paceOf = (trait: Folk['trait'], age: Age) => (trait === 'slow' ? .82 : trait === 'curious' ? 1.12 : 1) * (age === 'old' ? .8 : age === 'kid' ? 1.12 : 1)

// ---- Moods and trades ------------------------------------------------------------------------------------------------
/** How comfortable the town is: every good place counts, and improving it counts again. The first ten matter most. */
export function comfort(g: Glen) { let n = 0; for (const b of g.built) n += (WORKS[b as keyof typeof WORKS]?.comfort ?? 0) * (1 + .3 * (gradeOf(g, b) - 1)); n += .08 * extrasIn(g); return n <= 10 ? n : 10 + (n - 10) * .3 }
/** Food, comfort and friends set the level that gladness drifts to. */
export function moods(g: Glen) {
  const sum = comfort(g) * 1.6 + g.marks.length * (g.marks.length > 8 ? .9 : 1.2) + Math.min(7, charmOf(Object.values(g.decos)) / 14) + boughLevel(g, 'blossom') * 2 + (mainLevel(g, 'healtree') > 6 ? 6 : mainLevel(g, 'healtree') > 1 ? 3 : 0) + (g.works.includes('avenue') ? tierOf(g, 'avenue') * 1.2 : 0) + (blessed(g, 'blossoms') ? 6 : 0) + (signed(g, 2) ? 2 : 0) + (g.marks.includes('moonswing') ? 2 : 0)
  // The first few good things matter most; no town is so fine that nobody has a grey day.
  const good = 21 * (1 - Math.exp(-sum / 21)), young = kidsGlad(g)
  for (const f of g.folk) {
    const friends = Object.values(f.bonds).filter(b => b >= 25).length, swing = boughLevel(g, 'swing') * (f.age === 'kid' ? 3 : 1)
    const off = 42 + Math.min(18, friends * 5) + good + swing + (f.love ? 4 : 0) + (gradeOf(g, f.home) - 1) * 1.5 + gladAt(g, f.home) * 1.5 + (f.job && f.job !== 'farm' ? gladAt(g, f.job) : 0) + (f.age === 'kid' ? young : 0) + (f.title ? 3 : 0) + (blessed(g, 'hearth') ? 4 : 0) - f.joy
    cheer(f, off * (off < 0 ? .22 : .1))
    for (const k in f.bonds) if (f.bonds[k] < 0) { f.bonds[k] += 3; if (f.bonds[k] >= 0) { const o = folkById(g, +k); if (o && o.id > f.id) { o.bonds[f.id] = f.bonds[k] = 6; tell(g, 'life:peace', [f, o], 'life') } } }
  }
}
/** A stint of work makes somebody a little better at it. */
export function learn(g: Glen, f: Folk) {
  if (!f.job || f.age === 'kid') return
  const was = rankOf(f.skill); f.skill = Math.round((f.skill + (isBuilt(g, 'academy') ? 1.4 : 1) * learnBoost(g) * (1 + omenGives(g, 'turtle'))) * 10) / 10; const now = rankOf(f.skill)
  if (now > was) { tally(g, 'skilled'); if (g.can.includes('lives')) { cheer(f, 8); tell(g, 'life:rank' + now, [f], 'life', { more: 'job:' + f.job, big: now > 1, mark: true }); g.events.push({ type: 'skill', who: f.id, rank: now }) } }
}

// ---- Everyday happenings and friendships -----------------------------------------------------------------------------
/** Whether somebody is near enough to a place to be part of what happens there. */
const near = (f: Folk, id: WorkId) => { const p = plotById.get(id); return !p || landOf(f.gate) === landOfPlot(id) && (landOfPlot(id) !== 'glen' || Math.hypot(f.x - p.x, f.z - p.z) < 12) }
/** Whether somebody could have this in front of them: a good omen, a tree of a certain size, a floor or a garden. */
export const sees = (g: Glen, { omen, form, loft, own, boon }: Sight, f?: Folk) => (!omen || omenLevel(g, omen) > 0) && (!boon || gifted(g, boon)) && (!form || g.form >= form) && (!loft || extrasIn(g, loft) > 0) && (!own || (f ? !!g.lofts[f.home]?.includes(own) : extrasIn(g, own) > 0))
const fits = (g: Glen, h: Happening, f: Folk) => { const at = hourOf(g); return (!h.free || !g.chapter) && sees(g, h, f) && (!h.acts || h.acts.includes(f.act)) && (!h.ages || h.ages.includes(f.age)) && (!h.traits || h.traits.includes(f.trait)) && (!h.seasons || h.seasons.includes(seasonOf(g))) && (!h.weather || h.weather.includes(g.sky.now)) && (!h.after || (plotById.has(h.after) ? isBuilt(g, h.after) : g.works.includes(h.after)) && near(f, h.after)) && (!h.before || !g.chapter && !isBuilt(g, h.before) && near(f, h.before)) && (!h.hours || at >= h.hours[0] && at < h.hours[1]) }
/** Days before the same small thing may happen again: longer where many people live, so that the chronicle stays fresh. */
const rest = (g: Glen, few: number, many: number) => DAY * (g.chapter ? few : Math.min(many, few + g.folk.length / 7))
export function small(g: Glen, f: Folk) {
  if (f.act === 'sip' || f.act === 'bathe' || f.act === 'watch' || f.act === 'picnic' || f.act === 'dance') cheer(f, .5)
  const chance = (f.act === 'sleep' ? .0012 : f.way.length ? .006 : .02) * Math.min(1, 24 / g.folk.length); if (f.act === 'wish' || f.deep > GROUND || roll(g) > chance) return
  const list = SOLO.filter(h => fits(g, h, f) && g.t - (g.told[h.id] ?? -1e9) > rest(g, 5, 13)); if (!list.length) return
  const h = pick(g, list); g.told[h.id] = g.t; cheer(f, h.joy); tell(g, 'solo:' + h.id, [f], 'day'); g.events.push({ type: 'feel', who: f.id, icon: h.joy < 1 ? 'sweat' : h.id === 'dream' ? 'zzz' : pick(g, ['note', 'star', 'leaf']) })
}
/** Changes a friendship on both sides and notices when it becomes something new. */
export function tie(g: Glen, a: Folk, b: Folk, by: number) {
  const ease = (g.keep.includes('doors') ? 1.35 : 1) * (mainLevel(g, 'shrine') > 2 ? 1.15 : 1) * (blessed(g, 'swallows') ? 1.5 : 1) * (signed(g, 5) ? 1.15 : 1) * (boughLevel(g, 'swing') > 1 ? 1.1 : 1) * (gifted(g, 'sprites') ? 1.25 : 1) * bondBoost(g)
  const before = bondOf(a, b.id), warm = by > 0 ? by * ease : by, after = Math.max(-30, Math.min(100, before + warm)); a.bonds[b.id] = b.bonds[a.id] = Math.round(after * 10) / 10
  if (before < 25 && after >= 25) { tell(g, 'life:friend', [a, b], 'life', { big: g.chapter > 0, quiet: often(g, 'friend', g.folk.length / 36) }); g.events.push({ type: 'bond', a: a.id, b: b.id, up: true }); cheer(a, 5); cheer(b, 5) }
  if (before < 55 && after >= 55) { tell(g, 'life:dear', [a, b], 'life', { mark: life => life.filter(m => m.key.startsWith('life:dear')).length < 3, quiet: often(g, 'dear', g.folk.length / 26) }); g.events.push({ type: 'bond', a: a.id, b: b.id, up: true }); cheer(a, 6); cheer(b, 6) }
  if (after >= 80 && a.age === 'grown' && b.age === 'grown' && !a.love && !b.love && a.home !== b.home && relation(a, b) !== 'kin') { a.love = b.id; b.love = a.id; g.told['love' + Math.min(a.id, b.id)] = g.t; tally(g, 'loves'); tell(g, 'life:love', [a, b], 'life', { big: true, mark: true }); g.events.push({ type: 'bond', a: a.id, b: b.id, up: true }); for (const f of g.folk) cheer(f, 4) }
}
/** What two people fall out over: something that has not come up for a while. */
function cause(g: Glen) { const all = QUARRELS.map((_, i) => i), fresh = all.filter(i => g.t - (g.told['q' + i] ?? -1e9) > rest(g, 6, 12)), i = pick(g, fresh.length ? fresh : all); g.told['q' + i] = g.t; return i }
const IDLE = new Set<Act>(['rest', 'eat', 'sip', 'picnic', 'view', 'play', 'chat', 'dance', 'bathe', 'watch', 'stroll', 'cheer', 'flock', 'serve', 'sell', 'learn', 'fish'])
export function meetings(g: Glen) {
  const out = g.folk.filter(f => !f.way.length && IDLE.has(f.act) && f.deep <= GROUND)
  for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) {
    const a = out[i], b = out[j]; if (a.inside !== b.inside || Math.abs(a.x - b.x) > 2.3 || Math.abs(a.z - b.z) > 2.3) continue
    const key = a.id < b.id ? `${a.id}-${b.id}` : `${b.id}-${a.id}`; if (g.t - (g.met[key] ?? -1e9) < 7 * HOUR || roll(g) > .16) continue
    g.met[key] = g.t
    const cold = !g.calm && bondOf(a, b.id) < 40 && roll(g) < (.055 + (a.trait === 'stubborn' ? .05 : 0) + (b.trait === 'stubborn' ? .05 : 0) - (a.trait === 'warm' || b.trait === 'warm' ? .04 : 0)) * Math.min(1, 26 / g.folk.length)
    if (cold) { tie(g, a, b, -24 - bondOf(a, b.id)); cheer(a, -4); cheer(b, -4); tell(g, 'quarrel:' + cause(g), [a, b], 'life'); g.events.push({ type: 'feel', who: a.id, icon: 'cross' }, { type: 'feel', who: b.id, icon: 'cross' }); continue }
    if (bondOf(a, b.id) < -5) continue
    const lit = g.casts.some(c => c.kind === 'lamp' && !c.hall && Math.hypot(c.x - a.x, c.z - a.z) < 6), k = (a.inside === 'teahouse' || Math.hypot(a.x - 11.6, a.z + 3.4) < 3 ? 1.4 : 1) * (lit ? 1.5 : 1) * (g.marks.includes('bench') && Math.hypot(a.x - LANDMARKS.bench.x, a.z - LANDMARKS.bench.z) < 3 ? 1.5 : 1)
    const list = PAIRS.filter(h => (fits(g, { ...h, traits: undefined, ages: undefined }, a)) && (!h.ages || h.ages.includes(a.age) && h.ages.includes(b.age)) && (!h.traits || h.traits.includes(a.trait)) && g.t - (g.told[h.id] ?? -1e9) > rest(g, 3, 12))
    const notable = list.length && roll(g) < .45
    if (notable) { const h = pick(g, list); g.told[h.id] = g.t; tie(g, a, b, (h.bond ?? 4) * k); cheer(a, h.joy); cheer(b, h.joy); tell(g, 'pair:' + h.id, [a, b], 'day') } else { tie(g, a, b, 3.2 * k); cheer(a, 1); cheer(b, 1) }
    if (!a.sit && !b.sit && !a.inside && a.act !== 'fish' && b.act !== 'fish') { a.face = Math.atan2(b.x - a.x, b.z - a.z) * 180 / Math.PI; b.face = a.face + 180 }
    g.events.push({ type: 'feel', who: a.id, icon: notable ? 'heart' : 'note' })
  }
}

// ---- Families --------------------------------------------------------------------------------------------------------
/** Homes that stand empty and can be walked to. */
export const emptyHomes = (g: Glen) => homesIn(g).filter(h => reaches(g, plotById.get(h)!.gate) && !g.folk.some(f => f.home === h))
const settleIn = (f: Folk, home: string) => { f.home = home }
/** A free town with nearly all of its homes. From here on it should go on for years without growing old itself. */
export const settled = (g: Glen) => !g.chapter && homesIn(g).length > 19
// ---- Growing ---------------------------------------------------------------------------------------------------------
/** What happens in every childhood, and on which day of it. */
const CHILDHOOD: readonly (readonly [day: number, line: string])[] = [[1.5, 'word'], [4, 'steps'], [6.5, 'school'], [9, 'tooth'], [13.5, 'helper'], [21, 'taller']]
/** Small milestones that only the page of a person tells. */
export function growing(g: Glen, f: Folk) {
  const passes = (since: number, day: number) => { const now = (g.t - since) / DAY; return now >= day && now - 1 < day }
  if (f.age === 'kid') for (const [day, line] of CHILDHOOD) if (passes(f.born, day)) { const shops = g.built.filter(b => !isHome(b) && b !== 'tower' && b !== 'altar'); if (line === 'helper') { if (shops.length) jot(g, f, 'life:helper', [f], 'work:' + shops[(f.id + f.look) % shops.length]) } else jot(g, f, 'life:' + (line === 'school' && !isBuilt(g, 'school') ? 'count' : line)) }
  if (f.came > g.t0 && f.came !== f.born && passes(f.came, YEAR / DAY)) jot(g, f, 'life:anniversary')
  if (f.age === 'old') { const since = f.life.find(m => m.key.startsWith('life:older')); if (since && [.4, 1.2, 2.2].some(y => passes(since.t, y * YEAR / DAY))) jot(g, f, 'life:elder') }
  // A long life has more to tell than fits on a page. What mattered least is left out, but never the beginning or the latest news.
  while (f.life.length > 26) { let least = 1; for (let i = 1; i < f.life.length - 4; i++) if (dear(f.life[i]) < dear(f.life[least])) least = i; f.life.splice(least, 1) }
}
const dear = (m: Memory) => m.key.startsWith('life:carve') ? 4 : worth(m)
/** The first day in a trade. Somebody who knows it well shows the way. */
export function begins(g: Glen, f: Folk) {
  if (f.age !== 'grown' || f.life.some(m => m.key.startsWith('life:trade') || m.key.startsWith('life:mentor'))) return
  const master = g.folk.filter(q => q !== f && q.job === f.job && rankOf(q.skill) > 1).sort((a, b) => b.skill - a.skill)[0]
  if (master) jot(g, f, 'life:mentor', [f, master], 'job:' + f.job); else jot(g, f, 'life:trade', [f], 'job:' + f.job)
}
/** Once a day families change a little: people move in together, children come and grow up, and hair turns white. */
export function generations(g: Glen) {
  for (const f of g.folk) growing(g, f)
  // In a settled town the calendar of a life bends a little: there are always some children, many working hands and a few grey heads.
  const old = (f: Folk) => g.t - f.born, long = settled(g), part = (age: Age) => g.folk.filter(f => f.age === age).length / g.folk.length, list = long ? [...g.folk].sort((a, b) => a.born - b.born) : g.folk
  for (const f of list) if (f.age === 'kid' && old(f) > YEAR * .72 && (!long || part('kid') > .13 || old(f) > YEAR * 2)) { f.age = 'grown'; f.job = ''; f.pace = paceOf(f.trait, 'grown'); tally(g, 'grown'); tell(g, 'life:grown', [f], 'life', { mark: true }); break }
  for (const f of list) if (f.age === 'grown' && old(f) > YEAR * 4.6 && (!long || part('old') < .27)) { f.age = 'old'; f.pace = paceOf(f.trait, 'old'); tell(g, 'life:older', [f], 'life', { mark: true }); break }
  for (const a of g.folk) {
    const b = a.love > a.id ? folkById(g, a.love) : undefined; if (!b || a.home === b.home || g.t - (g.told['love' + a.id] ?? 0) < DAY * 1.5) continue
    // They take the home with room to spare, or an empty one, and bring the children of the smaller household.
    const kids = (f: Folk) => family(g, f.home).filter(k => k.age === 'kid' && k.up.includes(f.id)), fit = (home: string, who: Folk) => family(g, home).length + 1 + kids(who).length <= beds(g, home), free = emptyHomes(g)[0]
    const move = (who: Folk, home: string) => { for (const k of [who, ...kids(who)]) settleIn(k, home) }
    if (free && family(g, a.home).length > 1 && family(g, b.home).length > 1) { move(a, free); move(b, free) } else if (fit(a.home, b)) move(b, a.home); else if (fit(b.home, a)) move(a, b.home); else if (free) { move(a, free); move(b, free) } else continue
    tally(g, 'wed'); cheer(a, 8); cheer(b, 8); tell(g, 'life:wed', [a, b], 'life', { big: true, mark: true }); break
  }
  // Grown children and lodgers move out when a home stands empty.
  const free = emptyHomes(g)[0]
  if (free && !g.moving) { const one = g.folk.find(f => f.age === 'grown' && !f.love && (f.up.some(id => folkById(g, id)?.home === f.home) || family(g, f.home).length > 3) && roll(g) < .3); if (one) { settleIn(one, free); tell(g, 'life:moveout', [one], 'life', { mark: true }) } else if (roll(g) < .35) g.moving++ }
  for (const a of g.folk) {
    const b = a.love > a.id ? folkById(g, a.love) : undefined; if (!b || a.home !== b.home || a.age !== 'grown' || b.age !== 'grown') continue
    const home = family(g, a.home), kids = home.filter(f => f.age === 'kid').length; if (home.length >= beds(g, a.home) || kids > 2 || g.folk.length > 104 || roll(g) > [.14, .06, .02][kids] * (long ? 1 + 2.5 * Math.max(0, 1 - g.folk.length / 95) : 1)) continue
    const kid = addFolk(g, a.home, 'kid'); if (!kid) break
    kid.born = kid.came = g.t; kid.up = [a.id, b.id]; for (const p of home) { kid.bonds[p.id] = p.bonds[kid.id] = 60 }
    tally(g, 'child'); tell(g, 'life:child', [a, b, kid], 'life', { big: true, mark: true }); break
  }
}

/** The two single grown-ups who are closest to falling in love. */
export function courting(g: Glen): [Folk, Folk] | undefined {
  const free = g.folk.filter(f => f.age === 'grown' && !f.love); let best: [Folk, Folk] | undefined, most = 24
  for (const a of free) for (const b of free) if (a.id < b.id && a.home !== b.home && relation(a, b) !== 'kin' && bondOf(a, b.id) > most) { most = bondOf(a, b.id); best = [a, b] }
  return best
}

// ---- Dreams ----------------------------------------------------------------------------------------------------------
/** Somebody finds out what they want to do with their life. */
export function beginDream(g: Glen, id?: string, fresh = true): boolean {
  if (g.dream) return false
  const able = DREAMS.filter(d => (id ? d.id === id : d.stage <= g.stage) && (!fresh || !g.dreamt.includes(d.id)) && d.steps.every(s => s.needs.every(n => g.known.includes(n))))
  const busy = (f: Folk) => !!f.wish || !!f.title || g.story?.a === f.id || g.story?.b === f.id
  const pairs = able.map(d => ({ d, who: g.folk.filter(f => d.ages.includes(f.age) && !busy(f) && (!d.traits && !d.jobs || d.traits?.includes(f.trait) || d.jobs?.includes(f.job)) && (!d.steps.some(s => s.where === 'work') || !!d.jobs?.includes(f.job))) })).filter(p => p.who.length)
  // Both scripted dreams can be pursued at any age and need no workplace.
  // Keep the invitation open even in a town with no shy people, for instance.
  if (!pairs.length && g.journey && g.chapter && (id === 'spotlight' || id === 'starmap') && able.length) {
    const who = g.folk.filter(f => !busy(f))
    if (who.length) pairs.push({ d: able[0], who })
  }
  if (!pairs.length) { if (fresh && g.dreamt.length && !id) return beginDream(g, id, false); return false }
  const { d, who } = pick(g, pairs), f = pick(g, who)
  g.dream = { id: d.id, who: f.id, part: 0, wait: g.t + 3 * HOUR }; tell(g, `dream:${d.id}:say`, [f], 'life', { big: true, mark: true }); g.events.push({ type: 'dream', who: f.id, id: d.id, end: false }); return true
}

// ---- Setting out -----------------------------------------------------------------------------------------------------
/** Elders who have seen everything here and might like to see more. They only go when the player sends them off. */
export const restless = (g: Glen) => g.folk.filter(f => f.age === 'old' && !f.wish && g.t - f.born > YEAR * 6 && g.t - f.came > YEAR * .8 && (g.chapter > 0 || !f.life.some(m => m.key.startsWith('life:older') && g.t - m.t < YEAR * .8)) && g.t - (g.told['ask' + f.id] ?? -1e9) > YEAR && g.dream?.who !== f.id && g.story?.a !== f.id && g.story?.b !== f.id)
export function depart(g: Glen, f: Folk) {
  const mate = folkById(g, f.love), group = mate && mate.age === 'old' && !mate.wish && g.dream?.who !== mate.id && g.story?.a !== mate.id && g.story?.b !== mate.id ? [f, mate] : [f], port = Math.floor(roll(g) * PORTS.length)
  tell(g, group.length > 1 ? 'life:leave2' : 'life:leave', group, 'life', { big: true, mark: true })
  for (const p of group) {
    const { id, name, look, age, trait, quirk, born, came, title, job, skill, granted, life } = p, one: Traveller = { id, name, look, age, trait, quirk, born, came, left: g.t, title, job, skill, granted, port, life, letters: [] }
    g.gone.push(one); g.events.push({ type: 'leave', x: p.x, z: p.z, name })
    for (const o of g.folk) { delete o.bonds[id]; if (o.love === id) o.love = 0; if (g.scout?.who === id) g.scout = null }
  }
  // Everybody who has set out keeps a page. Of those who left long ago only the great moments stay in it.
  for (const t of g.gone.slice(0, -60)) if (t.life.length > 8) { const best = [...t.life].sort((a, b) => worth(b) - worth(a)).slice(0, 8); t.life = t.life.filter(m => best.includes(m)); t.letters = t.letters.slice(-3) }
  g.folk = g.folk.filter(p => !group.includes(p)); const over = g.wishes.filter(w => group.some(p => p.id === w.other || p.id === w.who)); g.wishes = g.wishes.filter(w => !over.includes(w))
  for (const w of over) for (const id of [w.who, w.other]) { const o = folkById(g, id); if (o && o.wish === w.id) turnTo(g, o, 'rest', 0) }
  tally(g, 'leave'); for (const o of g.folk) cheer(o, 2)
}
/** Now and then a letter comes from beyond the clouds. */
export function mail(g: Glen) {
  // The first letter never takes long: somebody at home is waiting for it.
  const quiet = g.gone.find(t => !t.letters.length && g.t - t.left > DAY * 1.2); if (!g.gone.length || !quiet && roll(g) > Math.min(.6, .1 + g.gone.length * .03 + (mainLevel(g, 'beacon') > 2 ? .15 : 0) + (isBuilt(g, 'post') ? .12 * gradeOf(g, 'post') : 0))) return
  const from = quiet ?? pick(g, g.gone), r = roll(g); if (from.letters.length && roll(g) < .4) from.port = Math.floor(roll(g) * PORTS.length)
  // Nobody writes the same letter twice, and no two people write it within a year or so. Some can only come from one port.
  const all = LETTERS.map((_, i) => i).filter(i => LETTERS[i].port === undefined || LETTERS[i].port === from.port), own = all.filter(i => !from.letters.some(l => l.n === i)), fresh = own.filter(i => g.t - (g.told['mail' + i] ?? -1e9) > YEAR), list = fresh.length ? fresh : own.length ? own : all, n = list[Math.floor(r * list.length)]
  g.told['mail' + n] = g.t; from.letters.push({ t: g.t, n, port: from.port }); if (from.letters.length > 12) from.letters.shift()
  tally(g, 'letter'); tell(g, 'letter:' + n, [{ name: from.name, life: from.life }], 'life', { more: 'port:' + from.port, big: from.letters.length === 1 }); for (const f of g.folk) cheer(f, 1)
}

/** What the page of a person shows besides the lines themselves. */
export const closest = (g: Glen, f: Folk) => { const best = Object.entries(f.bonds).filter(([id, b]) => { const o = b >= 55 && folkById(g, +id); return !!o && relation(f, o) === 'dear' }).sort((a, b) => b[1] - a[1])[0]; return best ? folkById(g, +best[0]) : undefined }
export const nameById = (g: Glen, id: number) => folkById(g, id)?.name ?? g.gone.find(t => t.id === id)?.name
export const designs = (g: Glen) => DECOS.filter(d => d.from ? g.gifts.includes(d.id) : (d.stage ?? 1) <= g.stage)
export const crowdOn = (g: Glen, land: ReturnType<typeof landOfPlot>) => g.folk.filter(f => homeLand(f) === land).length
