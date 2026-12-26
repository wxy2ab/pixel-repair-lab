// Acts: how the later campaign keeps a defence from ever being finished. The boss waves cut a battle into parts, and each
// part is fought by another host of hosts.ts. Between two acts both sides change their guard, which gives the player a
// moment to refit a few towers for whoever comes next.
import { ENEMIES, ENEMY_UNLOCK } from './enemies'
import { gradeOf, GRADES } from './grades'
import { HORDE_COMMANDERS } from './hordeWaves'
import { HOSTS, type HostKind } from './hosts'
import { isRival, RIVAL_UNLOCK, type RivalKind } from './rivals'
import { SPECIALISTS, troopHealth } from './reinforcements'
import { enlist, wingOf } from './rivalWaves'
import { armyOf, climb, PART, vigorOf } from './strength'
import { demandOf, isTiny, roleOf, squadThreat, type Role } from './threat'
import { GIRTH, isTrick, TRICK_ORDER, TRICK_POSTS, TRICK_UNLOCK, type TrickKind } from './tricks'
import type { Difficulty, SpawnGroup, WaveDef } from './types'

/** First level with acts, and the first of the late campaign, where the pauses are short and towers take orders. */
export const ACT_START = 21, LATE_START = 57
export interface Act {
  host: HostKind
  /** Its waves, counted from 0, both included. */
  from: number; to: number
  /** The specialists who come along. */
  rival: RivalKind
}

/** Which hosts a level meets, in order. The first levels show each host in turn, mostly next to its opposite. From level 29
 * on every level has at least one pair of opposites, so no tower is good for a whole battle and none is bad for all of it.
 * The rest was chosen on paper for how much a defence gains that is refitted for every act, and the place has a say: ravens
 * round a ruined tower, moths over fireflies, shades in the halls of endless night. */
const PLAN: Record<number, HostKind[]> = {
  21: ['shade', 'pike'], 22: ['colossus', 'softhand'], 23: ['softhand', 'ironwing'], 24: ['swarm', 'gale'],
  25: ['iron', 'moth', 'pike'], 26: ['shade', 'pike', 'colossus'], 27: ['gale', 'softhand', 'colossus'], 28: ['iron', 'spellbane', 'ironwing'],
  29: ['spellbane', 'gale', 'swarm'], 30: ['swarm', 'shade', 'pike'], 31: ['colossus', 'iron', 'spellbane'], 32: ['iron', 'gale', 'swarm'],
  33: ['spellbane', 'shade', 'pike'], 34: ['pike', 'softhand', 'colossus'], 35: ['softhand', 'iron', 'spellbane'], 36: ['shade', 'swarm', 'gale'],
  37: ['softhand', 'shade', 'pike'], 38: ['swarm', 'spellbane', 'iron'], 39: ['colossus', 'swarm', 'gale'], 40: ['iron', 'colossus', 'softhand'],
  41: ['spellbane', 'moth', 'iron'], 42: ['shade', 'softhand', 'colossus'], 43: ['pike', 'swarm', 'gale'], 44: ['spellbane', 'colossus', 'softhand'],
  45: ['gale', 'shade', 'pike'], 46: ['ironwing', 'spellbane', 'iron'], 47: ['moth', 'gale', 'swarm'], 48: ['ironwing', 'shade', 'pike'],
  49: ['moth', 'softhand', 'colossus'], 50: ['pike', 'shade', 'swarm', 'gale'], 51: ['gale', 'spellbane', 'iron'], 52: ['spellbane', 'softhand', 'colossus'],
  53: ['moth', 'shade', 'pike'], 54: ['iron', 'swarm', 'spellbane', 'ironwing'], 55: ['gale', 'swarm', 'iron', 'moth'], 56: ['shade', 'ironwing', 'colossus', 'softhand'],
  57: ['colossus', 'spellbane', 'iron', 'moth'], 58: ['ironwing', 'swarm', 'pike', 'shade'], 59: ['shade', 'softhand', 'gale', 'swarm'], 60: ['iron', 'pike', 'spellbane', 'ironwing'],
  61: ['ironwing', 'gale', 'softhand', 'colossus'], 62: ['spellbane', 'shade', 'moth', 'iron'], 63: ['swarm', 'moth', 'softhand', 'colossus'], 64: ['pike', 'ironwing', 'gale', 'swarm'],
  65: ['gale', 'spellbane', 'moth', 'iron'], 66: ['shade', 'moth', 'softhand', 'colossus'], 67: ['colossus', 'ironwing', 'pike', 'shade'], 68: ['spellbane', 'pike', 'swarm', 'gale'],
  69: ['softhand', 'iron', 'spellbane', 'ironwing'], 70: ['colossus', 'softhand', 'iron', 'moth'], 71: ['swarm', 'iron', 'shade', 'pike'], 72: ['gale', 'iron', 'ironwing', 'spellbane'],
  73: ['moth', 'colossus', 'swarm', 'gale'], 74: ['pike', 'shade', 'ironwing', 'spellbane'], 75: ['moth', 'pike', 'colossus', 'softhand'], 76: ['gale', 'shade', 'softhand', 'colossus'],
  77: ['swarm', 'gale', 'spellbane', 'ironwing'], 78: ['shade', 'pike', 'iron', 'moth'], 79: ['swarm', 'softhand', 'pike', 'shade'], 80: ['iron', 'gale', 'colossus', 'softhand'],
}

/** The acts of a level with this many waves. They end with the bosses of the fifth, tenth and fifteenth wave. */
export function actsOf(n: number, count: number): Act[] {
  const hosts = PLAN[n] ?? []
  return hosts.map((host, i) => {
    // The companies under a banner take turns from level to level. One that has just joined shows itself at once.
    const known = HOSTS[host].rivals.filter(kind => RIVAL_UNLOCK[kind] <= n)
    let turn = 0
    for (let k = ACT_START; k < n; k++) if (PLAN[k].includes(host)) turn++
    const rival = known.find(kind => RIVAL_UNLOCK[kind] === n) ?? known[turn % known.length]
    return { host, from: i * 5, to: i === hosts.length - 1 ? count - 1 : i * 5 + 4, rival }
  })
}
const casts = new Map<string, TrickKind[]>()
/** The newcomers of tricks.ts in an act: whoever makes his debut on this level, and beside him one or two the host has brought
 * before. Those take turns from level to level, so an old trick keeps coming back in new company. */
export function castOf(host: HostKind, n: number): TrickKind[] {
  const key = host + n, ready = casts.get(key)
  if (ready) return ready
  const mine = TRICK_ORDER.filter(kind => TRICK_POSTS[kind].host === host && TRICK_UNLOCK[kind] <= n)
  const cast = mine.filter(kind => TRICK_UNLOCK[kind] === n), fresh = cast.length, known = mine.filter(kind => TRICK_UNLOCK[kind] < n).reverse()
  const want = Math.max(0, (n < 36 ? 1 : n < LATE_START ? 2 : 3) - fresh)
  // Whoever has marched least often comes first, the latest of them before the others.
  const marched = new Map(known.map(kind => [kind, 0]))
  for (let k = ACT_START; k < n; k++) if (PLAN[k].includes(host)) for (const kind of castOf(host, k)) marched.set(kind, (marched.get(kind) ?? 0) + 1)
  const queue = [...known].sort((x, y) => marched.get(x)! - marched.get(y)!)
  // Two who do the same work in the column seldom come together.
  for (const twice of [false, true]) for (const kind of queue) {
    if (cast.length - fresh >= want) break
    if (!cast.includes(kind) && (twice || !cast.some(k => TRICK_POSTS[k].role === TRICK_POSTS[kind].role))) cast.push(kind)
  }
  casts.set(key, cast)
  return cast
}
export const actIndex = (acts: readonly Act[], wave: number) => Math.max(0, acts.findLastIndex(act => wave >= act.from))

/** Part of a wave's strength that marches under the banner: a good half when a host first shows itself, then most of it.
 * What flies weighs more, since nothing holds it on the road. */
const SHARE = [.6, .82, .9, .9], WING = [.34, .5, .58, .58]
/** The specialists are a small party in the second wave of their act and come in strength from the third. */
const COMPANY = [0, .13, .24, .28]
/** Of what the host does not bring but would ask for another answer, this much may stay: a scout or two. */
const STRAY = .05
/** Part of a wave's strength that shows a new trick on the level it is first seen on, and an old one: by wave of the act. The very
 * first time it is a small party, so that the player sees what it does before it comes in strength. */
const DEBUT = [.13, .24, .27, .3], AGAIN = [.1, .15, .18, .2]
/** Drummers, healers and crossbowmen are a small party: no more than this much of a wave. */
const PARTY = .12
/** Small fry are many. When a host sends them for bigger men, a wave stops growing here. */
const HEADS = 230

const OFFICERS = new Set<string>([...SPECIALISTS, ...HORDE_COMMANDERS, 'absorbguard', 'wardweaver'])
const unit = (kind: string) => squadThreat({ kind, count: 1 })
const strength = (wave: WaveDef) => wave.groups.reduce((n, g) => (ENEMIES[g.kind].boss ? n : n + squadThreat(g)), 0)
const drilled = (kind: string) => ENEMIES[kind].traits.includes('formation')

/** Who a host sends for a soldier of this role, or null where it has nobody like that. */
function recruitFor(host: HostKind, g: SpawnGroup, n: number, turn: number): string | null {
  const { ranks } = HOSTS[host], able = (list: string[] = []) => list.filter(kind => (ENEMY_UNLOCK[kind] ?? 1) <= n && (!drilled(kind) || drilled(g.kind)))
  // Where it has no small fry, or only such as march in step, fewer and bigger men come instead.
  const known = [able(ranks[roleOf(g.kind) as Role]), able(ranks.body)].find(list => list.length)
  if (!known) return null
  // The ones learned last lead, the others take turns with them.
  return known[known.length - 1 - turn % known.length]
}
/** Plain infantry of about the same strength, for those who would ask for an answer of their own. */
function plainFor(g: SpawnGroup): string {
  if (isTiny(g.kind)) return drilled(g.kind) ? 'pikeling' : 'rat'
  return roleOf(g.kind) === 'heavy' || unit(g.kind) >= 4 ? 'orc' : roleOf(g.kind) === 'fast' ? 'wolf' : 'grunt'
}

/** `part` of a group goes home, and as many of another kind as they are worth take its place on the same road, in the same time. */
function trade(wave: WaveDef, g: SpawnGroup, kind: string, part: number, host: HostKind | undefined, room: number, most = Infinity): number {
  const abreast = g.ranks ?? 1, rows = Math.ceil(g.count / abreast)
  let gone = Math.max(1, Math.min(rows, Math.round(rows * part)))
  if (gone < rows && drilled(g.kind) && rows - gone < 2) gone = rows
  const heads = Math.min(g.count, gone * abreast), worth = squadThreat({ ...g, count: heads })
  const each = squadThreat({ kind, count: 1, horde: g.horde })
  const count = Math.max(1, Math.min(most, room + heads, Math.round(worth / each)))
  // The new ones walk as the old ones did: singly, or in ranks across the road.
  const span = Math.max(0, (gone - 1) * g.gap), wide = drilled(kind) ? 5 : g.ranks && !drilled(g.kind) ? g.ranks : count / Math.max(1, gone) > 2.2 ? 3 : 0
  const files = wide && count >= wide * 2 ? wide : 0, steps = files ? Math.ceil(count / files) : count
  const pace = ENEMIES[kind].speed, tight = files ? .62 / pace : (isTiny(kind) ? .16 : roleOf(kind) === 'heavy' ? .9 : .36) / Math.max(.6, pace)
  const gap = steps > 1 ? Math.max(tight, Math.min(span / (steps - 1), tight * 4)) : g.gap
  const { ranks: _, host: __, ...single } = g
  const fresh: SpawnGroup = { ...single, kind, count, gap: Math.round(gap * 1000) / 1000, ...(files && { ranks: files }), ...(host && { host }) }
  const at = wave.groups.indexOf(g), left = g.count - heads
  // Those who stay follow behind.
  wave.groups.splice(at, 1, fresh, ...(left > 0 ? [{ ...g, count: left, delay: Math.round((g.delay + gone * g.gap) * 100) / 100 }] : []))
  return squadThreat(fresh)
}

/** Whether these belong to the host already, and only have to raise its banner. */
const native = (host: HostKind, kind: string) => Object.values(HOSTS[host].ranks).some(list => list.includes(kind)) || HOSTS[host].rivals.includes(kind as RivalKind) || (isTrick(kind) && TRICK_POSTS[kind].host === host)

/** The older waves send some of their men in dribs and drabs, or a hundred crossbowmen in a row. A host marches in companies, so the
 * odd rats on a road close up to one, and of the crossbowmen a few stay. */
function fallIn(wave: WaveDef, total: number) {
  const loose = (g: SpawnGroup) => roleOf(g.kind) === 'swarm' && !g.drop && !g.ranks && !g.host && !isRival(g.kind) && !OFFICERS.has(g.kind) && squadThreat(g) < total * .06
  for (const path of new Set(wave.groups.map(g => g.path))) {
    const odd = wave.groups.filter(g => g.path === path && loose(g))
    if (odd.length < 3) continue
    const [first] = odd.sort((a, b) => a.delay - b.delay), end = Math.max(...odd.map(g => g.delay + (g.count - 1) * g.gap))
    const worth = odd.reduce((t, g) => t + squadThreat(g), 0), lead = odd.reduce((a, b) => (squadThreat(b) > squadThreat(a) ? b : a))
    const count = Math.max(1, Math.round(worth / squadThreat({ kind: lead.kind, count: 1, horde: lead.horde })))
    wave.groups.splice(wave.groups.indexOf(first), 1, { ...lead, delay: first.delay, count, gap: count > 1 ? Math.round((end - first.delay) / (count - 1) * 1000) / 1000 : lead.gap })
    wave.groups = wave.groups.filter(g => g === first || !odd.includes(g))
  }
  let room = PARTY * total
  for (const g of wave.groups.filter(g => roleOf(g.kind) === 'escort' && !OFFICERS.has(g.kind) && !g.drop).sort((a, b) => squadThreat(a) - squadThreat(b))) {
    const worth = squadThreat(g)
    if (worth > room) trade(wave, g, 'orc', 1 - room / worth, undefined, 0)
    room = Math.max(0, room - worth)
  }
}

/** Ordinary soldiers who can give up their places to a host. */
const free = (g: SpawnGroup) => !ENEMIES[g.kind].boss && !g.host && !OFFICERS.has(g.kind) && !isRival(g.kind) && !isTrick(g.kind) && roleOf(g.kind) !== 'escort'
/** Sends this share of a wave's strength in as one of the newcomers. Returns what they are worth. */
function feature(wave: WaveDef, kind: TrickKind, worth: number, host: HostKind, room: number): number {
  const { role, most } = TRICK_POSTS[kind], each = unit(kind), air = !!ENEMIES[kind].flying
  let left = Math.min(most, Math.max(1, Math.round(worth / each))), sent = 0
  const suits = (g: SpawnGroup) => 2 * Number(!!ENEMIES[g.kind].flying === air) + Number(roleOf(g.kind) === role)
  for (const g of wave.groups.filter(g => free(g) && !g.drop).sort((a, b) => suits(b) - suits(a) || squadThreat(b) - squadThreat(a))) {
    if (left < 1) break
    const has = squadThreat(g)
    if (has < each * .6) continue
    const got = trade(wave, g, kind, Math.min(1, left * each / has), host, Math.max(0, room), left), came = Math.round(got / each)
    left -= came
    room -= came
    sent += got
  }
  return sent
}
/** Lantern bearers, banner-bearers and smiths walk behind the strongest companies of their host, one here and one there. */
function attend(wave: WaveDef, kind: TrickKind, count: number, host: HostKind) {
  const leads: SpawnGroup[] = []
  for (const g of wave.groups.filter(g => g.host === host && !g.drop && !ENEMIES[g.kind].flying).sort((a, b) => squadThreat(b) - squadThreat(a))) if (!leads.some(l => l.path === g.path)) leads.push(g)
  leads.slice(0, count).forEach((lead, i, all) => {
    const men = Math.ceil((count - i) / all.length), span = (Math.ceil(lead.count / (lead.ranks ?? 1)) - 1) * lead.gap
    wave.groups.push({ kind, count: men, path: lead.path, delay: Math.round((lead.delay + span * .3 + .5) * 100) / 100, gap: Math.max(1.6, Math.round(span * .5 / men * 100) / 100), host })
  })
}

function recruit(wave: WaveDef, act: Act, n: number, step: number, turn: number) {
  const host = HOSTS[act.host], total = strength(wave)
  fallIn(wave, total)
  const cast = castOf(act.host, n), fresh = cast.filter(kind => TRICK_UNLOCK[kind] === n), known = cast.filter(kind => TRICK_UNLOCK[kind] < n)
  // One old trick at a time next to the new one. The first wave of an act shows only the new one.
  const show: [TrickKind, number][] = fresh.map(kind => [kind, DEBUT[Math.min(step, 3)] / Math.sqrt(fresh.length)])
  if (known.length && (step || !fresh.length)) show.push([known[step % known.length], AGAIN[Math.min(step, 3)]])
  const share = (host.sky ? WING : SHARE)[Math.min(step, 3)]
  let have = 0, room = HEADS - wave.groups.reduce((m, g) => m + g.count, 0)
  // A flying host only counts those in the air. Its ground crew is ordinary infantry.
  for (const [kind, part] of show) if (TRICK_POSTS[kind].role !== 'escort') {
    const men = size(wave)
    have += feature(wave, kind, total * part, act.host, room)
    room -= Math.max(0, size(wave) - men)
  }
  for (const g of [...wave.groups].sort((a, b) => squadThreat(b) - squadThreat(a))) {
    if (!free(g) || !native(act.host, g.kind) || have >= share * total) continue
    const worth = squadThreat(g), over = have + worth - share * total
    // More of them than the share allows stay as they are: soldiers of the same sort who never learned the drill.
    if (over > worth * .35 && g.count > 3) {
      const rows = Math.ceil(g.count / (g.ranks ?? 1)), keep = Math.max(1, Math.round(rows * (1 - over / worth))), count = Math.min(g.count, keep * (g.ranks ?? 1))
      if (count < g.count) wave.groups.splice(wave.groups.indexOf(g) + 1, 0, { ...g, count: g.count - count, delay: Math.round((g.delay + keep * g.gap) * 100) / 100 })
      g.count = count
    }
    g.host = act.host
    have += squadThreat(g)
  }
  const strange = (kind: string) => { const d = demandOf(kind); return !!d && !(host.sky && d === 'air') }
  let stray = 0
  const queue = wave.groups.filter(free).sort((a, b) => Number(strange(b.kind)) - Number(strange(a.kind)) || Number(!!ENEMIES[b.kind].flying) - Number(!!ENEMIES[a.kind].flying) || squadThreat(b) - squadThreat(a))
  for (const [i, g] of queue.entries()) {
    const worth = squadThreat(g), odd = strange(g.kind)
    if (odd && stray + worth <= STRAY * total && ENEMIES[g.kind].flying !== true) { stray += worth; continue }
    const need = share * total - have
    if (need > worth * .2) {
      const kind = recruitFor(act.host, g, n, turn + i)
      // Three stray rats are not worth a troll.
      if (kind && kind !== g.kind && worth >= unit(kind) * .6) {
        const heads = g.count, got = trade(wave, g, kind, odd ? 1 : Math.min(1, need / worth), act.host, Math.max(0, room))
        room -= Math.max(0, Math.round(got / unit(kind)) - heads)
        have += got
        continue
      }
      if (kind === g.kind) { g.host = act.host; have += worth; continue }
    }
    // Whoever is left and would ask for yet another tower gives way to plain infantry.
    if (odd) { const plain = plainFor(g); trade(wave, g, plain, 1, undefined, Math.max(0, room)) }
  }
  for (const [kind] of show) if (TRICK_POSTS[kind].role === 'escort') attend(wave, kind, step ? TRICK_POSTS[kind].most : 1, act.host)
}

const WAVE_NAMES = ['mixed', 'second', 'warband']
const size = (w: WaveDef) => w.groups.reduce((m, g) => m + g.count, 0)
/** Sends the hosts out over the waves. Every wave keeps its strength, its roads and its timing; only who marches changes. */
export function muster(waves: WaveDef[], n: number, acts: readonly Act[]) {
  waves.forEach((wave, i) => {
    const a = actIndex(acts, i), act = acts[a], step = i - act.from
    wave.host = act.host
    recruit(wave, act, n, step, n + i)
    if (step > 0 && !wave.elite) {
      const share = COMPANY[Math.min(step, 3)] * (wave.boss ? .7 : 1)
      if (act.rival === 'swordsaint') { if (step === 2 || i === waves.length - 1) enlist(wave, act.rival, .1) }
      else enlist(wave, act.rival, ENEMIES[act.rival].flying ? wingOf(wave, act.rival, share, 2) : share)
      for (const g of wave.groups) if (g.kind === act.rival) g.host = act.host
    }
    // A chest on legs joins the crowd now and then. It serves nobody, and nobody has to beat it.
    if (n >= TRICK_UNLOCK.mimic && step === 2 && (n === TRICK_UNLOCK.mimic || (n + a) % 2 === 0)) {
      const lead = wave.groups.filter(g => !ENEMIES[g.kind].boss && !g.drop).sort((x, y) => squadThreat(y) - squadThreat(x))[0]
      if (lead) wave.groups.push({ kind: 'mimic', count: n < 70 ? 1 : TRICK_POSTS.mimic.most, path: lead.path, delay: Math.round((lead.delay + 4) * 100) / 100, gap: 5 })
    }
    wave.theme = WAVE_NAMES[i % WAVE_NAMES.length]
  })
}

/** All the gold a battle pays before its last wave, by level: [level, gold], straight lines between. Whoever earns most of it at the
 * end adapts by building anew and never has to touch an old tower. So a third lies ready before the first wave and the others pay
 * about the same each, and the enemy grows as fast as that purse. Every further road that has to be held at the same time brings a
 * tenth more.
 * It is enough for a tower on every pad and, from the first chapter on, for a few of them to grow up. Before `brisk` in LevelDef the
 * first twenty levels paid by the head: a wave of rats brought less than an arrow tower costs, half of the gold came with the last
 * boss, and up to level 40 hardly any tower ever got its second storey. */
const PURSE: [level: number, gold: number][] = [[1, 800], [4, 1350], [10, 2700], [20, 4700], [30, 7200], [40, 10200], [50, 13500], [60, 17500], [80, 23000]]
const FIRST_PURSE: [level: number, gold: number][] = [[21, 3600], [30, 5600], [40, 9200], [50, 13500], [60, 17500], [80, 23000]], PER_ROAD = .1
/** The part of it that lies ready, by the number of acts. */
const READY: Record<number, number> = { 1: .36, 2: .38, 3: .34, 4: .3 }
/** Health an act sends for every gold piece earned by then, on normal, one number for every act of a level. A host in the
 * air weighs more than its health, one road is longer than another, and a first act meets towers that have only just gone
 * up. So each act was measured on its own, with a player who refits towers for it and with three who cannot keep up with him:
 * scripts/tune-hero-towers-curve.mjs. Single acts of levels 40, 65, 67, 70, 72, 73, 78 and 79 are lighter than the script makes
 * them: more men can weigh far more than tougher ones, and in real battles one of these acts was lost almost every time. */
export const GRIT: Record<number, number[]> = {
  21: [10.14, 4.74],
  22: [4.73, 16.49],
  23: [20.19, 8.22],
  24: [11.85, 6.66],
  25: [4.96, 4.35, 18.34],
  26: [7.94, 19.73, 11.38],
  27: [5.01, 17.22, 10.64],
  28: [4.51, 4.53, 6.04],
  29: [23.04, 11.1, 24.77],
  30: [10.36, 3.66, 5.9],
  31: [5.29, 7.62, 4.94],
  32: [22.46, 9.27, 20.6],
  33: [4.35, 6.05, 4.3],
  34: [24.28, 24.58, 6.52],
  35: [20.31, 11.55, 10.7],
  36: [4.97, 3.72, 2.43],
  37: [14.41, 9.92, 10.2],
  38: [31.81, 19.96, 10.81],
  39: [7.91, 31.73, 9.02],
  40: [12.29, 9.78, 12.17],
  41: [21.79, 7.66, 16.69],
  42: [8.1, 10.05, 5.54],
  43: [29.02, 41.41, 7.61],
  44: [5.38, 2.32, 3.1],
  45: [9.74, 25.25, 19.06],
  46: [5.95, 17.33, 5.95],
  47: [5.28, 6.96, 4.74],
  48: [8.11, 24.47, 7.61],
  49: [8.91, 25.6, 7.04],
  50: [10.34, 6.45, 10.09, 4.97],
  51: [7.76, 15.94, 5.59],
  52: [21.71, 18.84, 12.99],
  53: [12.62, 21.39, 8.49],
  54: [8.3, 12.46, 5, 4.66],
  55: [11.05, 12.13, 1.97, 12.95],
  56: [6.73, 3.66, 6.2, 8.59],
  57: [7.09, 10.64, 2.61, 5.14],
  58: [17.94, 49.96, 45.31, 23.09],
  59: [10.14, 17.86, 5.76, 12.9],
  60: [21.35, 21.86, 18.88, 7.64],
  61: [7.21, 15, 14.69, 9.17],
  62: [56.48, 44.68, 9.46, 18.93],
  63: [12.83, 3.77, 6.96, 7.88],
  64: [22.01, 5.24, 7.11, 21.46],
  65: [13.76, 19.05, 5.18, 16.44],
  66: [4.43, 2.77, 4.64, 3.66],
  67: [28.5, 4.63, 20.01, 11.01],
  68: [18.61, 19.78, 7.54, 6.26],
  69: [108.32, 14.9, 20.3, 4.4],
  70: [7.18, 16.75, 2.95, 2.99],
  71: [56.98, 14.83, 16.02, 83.76],
  72: [8.77, 16.41, 6.05, 18.17],
  73: [7.85, 12.28, 2.57, 3.91],
  74: [10.84, 33.68, 5.98, 26.05],
  75: [44.21, 79.54, 6.11, 14.24],
  76: [3.95, 5.33, 3.84, 5.2],
  77: [35.97, 5.69, 14.14, 6.13],
  78: [12.97, 23.63, 5.51, 1.87],
  79: [26.47, 10.77, 4.97, 6.44],
  80: [5.69, 2.81, 4.62, 6.41],
}
/** The same for battles saved before `brisk`. */
const FIRST_GRIT: Record<number, number[]> = {
  21: [7.49, 4.48],
  22: [4.05, 7.92],
  23: [13.64, 7.11],
  24: [11.88, 10.03],
  25: [5.45, 6.18, 16.98],
  26: [6.23, 22.7, 12.19],
  27: [4.29, 6.89, 9.65],
  28: [3.43, 3.74, 8.31],
  29: [22.67, 10.52, 14.65],
  30: [7.76, 3.71, 6.04],
  31: [5.35, 6.86, 3.85],
  32: [24.11, 8.24, 13.79],
  33: [3.91, 7.31, 4.25],
  34: [22.61, 35.45, 6.14],
  35: [18.7, 7.66, 10.9],
  36: [3.26, 2.3, 3.4],
  37: [10.54, 9.07, 11.28],
  38: [32.45, 33.51, 13.21],
  39: [8.89, 38.45, 11.44],
  40: [18.85, 11.25, 16.48],
  41: [29.33, 5.84, 34.96],
  42: [5.89, 8.03, 6.68],
  43: [38.52, 17.83, 8.56],
  44: [5.34, 1.24, 2.12],
  45: [9.22, 16.49, 66.1],
  46: [3.31, 16.95, 5.52],
  47: [5.72, 5.54, 8.2],
  48: [6.87, 23.07, 17.69],
  49: [7.94, 32.53, 12.5],
  50: [8.82, 8.11, 10.12, 5.43],
  51: [6.27, 21.92, 8.78],
  52: [15.35, 19.41, 14.58],
  53: [12.19, 31.72, 8.51],
  54: [10.37, 14.92, 6.02, 5.65],
  55: [10.76, 19.21, 3.54, 10.9],
  56: [5.23, 2.04, 6.08, 8.35],
  57: [5.76, 9.35, 3.33, 6.39],
  58: [11.44, 51.95, 59.63, 24.88],
  59: [8.85, 16.56, 4.73, 17.62],
  60: [27.96, 32.43, 15.77, 9.38],
  61: [6.01, 22.08, 15.55, 17.35],
  62: [24.34, 60.53, 15.73, 42.77],
  63: [12.32, 6.45, 7.03, 8.63],
  64: [23.68, 6.09, 9.97, 17.6],
  65: [12.01, 38.54, 5.91, 24.16],
  66: [3.69, 2.98, 3.97, 5.69],
  67: [30.28, 3.89, 18.51, 9.35],
  68: [14.88, 17.34, 8.44, 7.91],
  69: [86.08, 13.79, 26.09, 3.16],
  70: [7.21, 26.43, 2.75, 4.46],
  71: [35.49, 10.99, 15.29, 88.38],
  72: [7.81, 32.01, 7.77, 35.3],
  73: [8.85, 10.57, 1.33, 5.12],
  74: [11.1, 29.01, 6.35, 35.4],
  75: [41.28, 75.3, 5.03, 6.72],
  76: [4.68, 6.1, 4.21, 7.35],
  77: [18.44, 7.46, 12.88, 7.2],
  78: [12.39, 29.18, 5.69, 3.31],
  79: [20.98, 8.07, 7.34, 5.06],
  80: [3.58, 2.94, 2.35, 5.61],
}
/** What the other difficulties make of that: health, and how many men it is spread over. Each takes the men of the one next to
 * it on the way to normal and makes them so much tougher or weaker, wave by wave: the guide shows their health, and nobody
 * may have less of it on a harder setting. */
export const NEXT_TO: Partial<Record<Difficulty, Difficulty>> = { easy: 'normal', hard: 'normal', expert: 'hard' }
function forceOf(n: number, difficulty: Difficulty): { hp: number; men: number; gold: number } {
  if (difficulty === 'easy') return { hp: .6, men: .8, gold: 1.15 }
  // The same as on the levels before the acts, so that no difficulty starts over at the first of them.
  const { count, hp } = armyOf(n, difficulty, true, true)
  return { hp: count * hp, men: count, gold: difficulty === 'expert' ? .97 : 1 }
}
/** How hard the waves of an act press: a host first shows itself, then comes in strength, and at the end follows its boss. */
const PRESS = [.8, .95, 1.05, 1.15, 1.15], WITH_BOSS = .6, WITH_ELITE = .5
/** Health of an enemy that no soldier can hold on the road counts for more than that of one on foot. */
const LOOSE = 1.6
/** Men in a wave of normal, before counts stop growing and each man gets tougher instead. */
const fullOf = (n: number) => 250 + Math.max(0, n - 20) / 60 * 150 + Math.min(1, Math.max(0, n - 20) / 4) * 20
/** ... and how much tougher or weaker than the level asks for he may get. */
const TALL = 1.08, SHORT = .94

const line = (points: [number, number][], n: number) => {
  const i = Math.max(1, points.findIndex(p => p[0] >= n)), [[a, u], [b, v]] = [points[i - 1], points[i]]
  return u + (v - u) * (n - a) / (b - a)
}
interface Rules { hpMul: number; bountyMul: number; crowd: number; lanes: number; brisk: boolean }
/** What a battle pays: before the first wave, and for every wave with a weight of one. */
function budget(waves: readonly WaveDef[], purse: number, ready: number, lanes: number) {
  const total = purse * (1 + PER_ROAD * (lanes - 1)), start = Math.round(total * ready / 5) * 5
  const worth = waves.map(w => (w.boss || w.elite ? 1.3 : 1)), parts = worth.slice(0, -1).reduce((a, b) => a + b, 0)
  return { start, each: (total - start) / parts, worth }
}
/** Shares this much gold out among the enemies of a wave, each by his bounty. */
function pay(wave: WaveDef, gold: number, rules: Pick<Rules, 'bountyMul' | 'crowd'>) {
  const pays = wave.groups.reduce((t, g) => {
    const d = ENEMIES[g.kind]
    return t + (d.boss ? Math.round(d.bounty * rules.bountyMul) * g.count : g.count * d.bounty * rules.bountyMul / rules.crowd * (g.horde ? .1 : 1))
  }, 0)
  wave.pay = Math.round(gold / pays * 1000) / 1000
}
/** The purse of a level without acts. Every wave pays as much as the others, however many come. Returns the gold to start with. */
export function endow(waves: readonly WaveDef[], n: number, difficulty: Difficulty, rules: Pick<Rules, 'bountyMul' | 'crowd' | 'lanes'>): number {
  const { start, each, worth } = budget(waves, line(PURSE, n) * forceOf(n, difficulty).gold, READY[1], rules.lanes)
  waves.forEach((wave, i) => pay(wave, each * worth[i], rules))
  return start
}
/** Sets the size, toughness and pay of every wave by the purse of the level, and returns the gold to start with. `beside` are the
 * waves of the difficulty next to this one, see NEXT_TO. */
export function provision(waves: WaveDef[], n: number, difficulty: Difficulty, acts: readonly Act[], rules: Rules, beside?: readonly WaveDef[]): number {
  const { hp, men, gold } = forceOf(n, difficulty), last = waves.length - 1, grit = (rules.brisk ? GRIT : FIRST_GRIT)[n]
  const { start, each, worth } = budget(waves, line(rules.brisk ? PURSE : FIRST_PURSE, n) * gold, READY[acts.length], rules.lanes)
  // What the wave asks for with everybody at plain health: those on foot, and those nobody can hold.
  const bulk = (w: WaveDef) => {
    let held = 0, loose = 0
    for (const g of w.groups) {
      const d = ENEMIES[g.kind]
      if (d.boss || g.kind === 'mimic') continue
      const h = g.count * d.hp * rules.hpMul * (g.horde ? .4 : 1) * troopHealth(d, n, !!g.horde) * (GIRTH[g.kind] ?? 1) * GRADES[g.horde ? 0 : gradeOf(g.kind, n)].hp
      if (d.flying || d.ethereal) loose += h * LOOSE
      else held += h
    }
    return { held, loose }
  }
  const load = (b: { held: number; loose: number }, vigor: number) => b.held * vigor + b.loose * vigor ** PART.loose
  let purse = start
  const want = waves.map((w, i) => {
    const at = actIndex(acts, i), step = i - acts[at].from
    const press = w.elite ? WITH_ELITE : w.boss ? WITH_BOSS : PRESS[Math.min(step, PRESS.length - 1)]
    const health = grit[at] * hp * purse / gold * press * (.85 + .15 * i / last)
    purse += each * worth[i]
    return health
  })
  // How tough a man is goes by the level and the wave, as it does before the acts. The numbers make the difference.
  const near = NEXT_TO[difficulty], beyond = near && forceOf(n, near), step = beyond ? (hp / men) / (beyond.hp / beyond.men) : 1, might = vigorOf(n, 'normal', true), fry = fryOf(waves)
  waves.forEach((wave, i) => {
    const like = beside?.[i].vigor, vigor = like ? like * step : climb(might, i + 1, waves.length), plain = wave.groups, room = fullOf(n) * men
    for (let part = 0; part < .95; part += .1) {
      // Officers and newcomers do not multiply like the others, so it takes a few tries until the wave is as strong as it should be.
      for (let by = 1, k = 0; k < 6; k++) {
        wave.groups = plain.map(g => ({ ...g }))
        if (part) harden(wave, part, acts[actIndex(acts, i)].host, n, n + i)
        swell(wave, by, n, fry)
        closeRanks(wave)
        const enough = Math.min(want[i] / load(bulk(wave), vigor), room / size(wave))
        if (Math.abs(enough - 1) < .02) break
        by = Math.max(.02, by * enough)
      }
      if (!rules.brisk || load(bulk(wave), vigor) > want[i] * .95) break
    }
    // Counts are whole numbers and have a limit. The men make up for the rest, but nobody is a giant or a dwarf among his likes:
    // a cloud of moths can hold only so many, and its ground crew and its boss would grow along with it.
    const now = bulk(wave)
    let lo = like && step > 1 ? like : vigor * SHORT, hi = like ? vigor : vigor * TALL
    for (let k = 0; k < 30; k++) { const mid = (lo + hi) / 2; if (load(now, mid) < want[i]) lo = mid; else hi = mid }
    wave.vigor = Math.round(lo * 1000) / 1000
    delete wave.hp
    // No two waves in a row bring the same number of enemies.
    if (i && size(wave) === size(waves[i - 1])) {
      const most = wave.groups.filter(g => !ENEMIES[g.kind].boss && !OFFICERS.has(g.kind) && !isRival(g.kind) && !g.drop && roleOf(g.kind) !== 'escort')
      if (most.length) most.reduce((x, y) => (y.count > x.count ? y : x)).count++
    }
    pay(wave, each * worth[i], rules)
  })
  return start
}
/** There is room for so many men and no more. Where the road is full of rats and the wave still falls short of what it should be, `part`
 * of the vermin give up their places to soldiers of the line under the same banner, who march in front of the rest. And a wave of
 * nobody but officers brings some of them along. */
function harden(wave: WaveDef, part: number, host: HostKind, n: number, turn: number) {
  const { ranks, sky } = HOSTS[host], known = (sky ? [] : ranks.body ?? []).filter(kind => ENEMY_UNLOCK[kind] <= n && !isOfficer(kind)), line = known[known.length - 1 - turn % known.length] ?? 'orc'
  const vermin = wave.groups.filter(g => isTiny(g.kind) && !ENEMIES[g.kind].flying && !g.drop && !isTrick(g.kind) && !isRival(g.kind))
  for (const g of vermin) trade(wave, g, g.host ? line : 'orc', part, g.host, 0)
  if (vermin.length) return
  const march = wave.groups.filter(g => !g.drop)
  for (const path of new Set(march.map(g => g.path))) {
    wave.groups.push({ kind: line, count: 6, ranks: 3, path, gap: Math.round(1.1 / ENEMIES[line].speed * 1000) / 1000,
      delay: Math.min(...march.filter(g => g.path === path).map(g => g.delay)), ...(!sky && { host }) })
  }
}
const isOfficer = (kind: string) => !ENEMIES[kind].boss && (OFFICERS.has(kind) || roleOf(kind) === 'escort')
/** Sends so many times as many of everybody, in the same time and the same ranks, `air` times as many of those who fly and `small` times
 * as many of those who fall at a touch. Many march in ones and twos, so what does not divide evenly counts for the next group of the
 * same kind: twenty single trolls times .6 are twelve. Officers never become more, but half an army needs only half of them. */
function swell(wave: WaveDef, by: number, n: number, fry: string, air = by, small = by) {
  const before = size(wave), most = wave.groups.reduce((a, b) => (squadThreat(b) > squadThreat(a) ? b : a))
  for (const kind of new Set(wave.groups.map(g => g.kind))) {
    if (ENEMIES[kind].boss || kind === 'swordsaint' || kind === 'mimic') continue
    const times = isOfficer(kind) ? Math.min(1, by) : ENEMIES[kind].flying ? air : isTiny(kind) ? small : by
    if (times === 1) continue
    const all = wave.groups.filter(g => g.kind === kind).sort((a, b) => a.delay - b.delay)
    let due = 0, room = isTrick(kind) ? TRICK_POSTS[kind].most : Infinity
    for (const g of all) {
      // Drilled men march in blocks of at least two ranks, twins in pairs.
      const abreast = g.ranks ?? (kind === 'bladetwin' ? 2 : 1), least = drilled(kind) ? Math.max(8, abreast * 2) : abreast, rows = Math.ceil(g.count / abreast)
      due += g.count * times
      let men = Math.round(due / abreast) * abreast
      if (men < least) men = due * 2 >= least ? least : 0
      men = Math.min(men, room)
      due -= men
      room -= men
      const now = Math.ceil(men / abreast)
      g.count = men
      if (now > rows && now > 1 && rows > 1) g.gap = Math.round(Math.max(g.gap * .45, g.gap * (rows - 1) / (now - 1)) * 1000) / 1000
    }
    // Plain soldiers may all stay at home. Of the others somebody comes, and so does somebody of the strongest.
    if (all.every(g => !g.count) && (all.includes(most) || ENEMY_UNLOCK[kind] === n || isOfficer(kind) || isTrick(kind) || isRival(kind) || all.some(g => g.host))) {
      const g = all[0]
      g.count = drilled(kind) ? Math.max(8, (g.ranks ?? 1) * 2) : g.ranks ?? (kind === 'bladetwin' ? 2 : 1)
    }
  }
  wave.groups = wave.groups.filter(g => g.count > 0)
  escort(wave, n, fry)
  wave.swell = Math.round(size(wave) / before * 1000) / 1000
}
/** Four men storm no castle. Where a few big ones would come on their own, small fry run along between their feet. They weigh next
 * to nothing, but there is something to mow down in every wave: so many men at least. */
const leastOf = (n: number) => (n < 4 ? 0 : Math.round(5 + n * .45))
function escort(wave: WaveDef, n: number, fry: string) {
  const short = leastOf(n) - size(wave), march = wave.groups.filter(g => !g.drop)
  if (short < 4 || !march.length) return
  const host = march.find(g => g.host)?.host, own = host && HOSTS[host].ranks.swarm?.find(kind => isTiny(kind) && ENEMY_UNLOCK[kind] <= n)
  const kind = own ?? fry, ranks = drilled(kind) ? 4 : 3, roads = [...new Set(march.map(g => g.path))]
  for (const path of roads) {
    const rows = Math.max(2, Math.round(short / roads.length / ranks))
    wave.groups.push({
      kind, count: rows * ranks, ranks, path, gap: Math.round(.8 / ENEMIES[kind].speed * 1000) / 1000,
      delay: Math.round((Math.min(...march.filter(g => g.path === path).map(g => g.delay)) + 1.2) * 100) / 100, ...(own && { host }),
    })
  }
}
/** The small fry a level knows best, on foot. */
function fryOf(waves: readonly WaveDef[]) {
  const men = new Map<string, number>()
  for (const g of waves.flatMap(w => w.groups)) if (isTiny(g.kind) && !ENEMIES[g.kind].flying && !isRival(g.kind) && !isTrick(g.kind) && !g.horde) men.set(g.kind, (men.get(g.kind) ?? 0) + g.count)
  return [...men].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'rat'
}

/** Sends an army that is so many times as large, wave by wave, for the gold and the experience of the old one. */
export function levy(waves: readonly WaveDef[], by: number, crowd: number, n: number, brisk = false) {
  const fry = fryOf(waves), worth = (w: WaveDef) => w.groups.reduce((t, g) => t + g.count * ENEMIES[g.kind].bounty * (ENEMIES[g.kind].boss ? 1 : (g.horde ? .1 : 1) / crowd), 0)
  for (const wave of waves) {
    const before = worth(wave)
    // No soldier and no wall holds back what flies. Three times the crows are far worse than three times the rats, so fewer of them join.
    const root = (times: number) => (times > 1 ? Math.sqrt(times) : times)
    if (brisk) {
      // Nor does it make a level harder to send five times the rats: one more tower that burns them by the dozen, and that is that. So
      // the vermin grow slowly too, and the weight is in men who can take a blow. The wings grow slowest of all: in the first chapters
      // hardly any tower reaches the sky, and whoever gets past those few is in the castle.
      const plain = wave.groups, full = Math.max(size(wave), fullOf(n))
      for (let times = by, k = 0; k < 8; k++) {
        wave.groups = plain.map(g => ({ ...g }))
        swell(wave, times, n, fry, root(root(times)), root(times))
        if (size(wave) <= full * 1.02) break
        times = Math.max(1, times * (full / size(wave)) ** 1.2)
      }
    } else {
      const times = Math.min(by, Math.max(1, fullOf(n) / size(wave)))
      swell(wave, times, n, fry, root(times))
    }
    closeRanks(wave)
    wave.pay = Math.round((wave.pay ?? 1) * before / worth(wave) * 1000) / 1000
  }
}
/** Drilled men march in blocks of at least two ranks. A handful that is left over fills up to one. */
function closeRanks(wave: WaveDef) {
  for (const g of wave.groups) {
    if (!drilled(g.kind) || g.drop || (g.ranks && g.count >= g.ranks * 2)) continue
    const span = (Math.ceil(g.count / (g.ranks ?? 1)) - 1) * g.gap, tight = .62 / ENEMIES[g.kind].speed
    g.count = Math.max(8, g.count)
    g.ranks = Math.min(5, Math.floor(g.count / 2))
    g.gap = Math.round(Math.max(tight, Math.min(span / (Math.ceil(g.count / g.ranks) - 1), tight * 4)) * 1000) / 1000
  }
}

/** How long both sides take to change their guard, and whether the clock waits until the road is clear. In the middle of
 * the campaign that is time to think. Late in it the next host is on its way before the last one has fallen. */
export interface Truce { t: number; waits: boolean }
export const truceOf = (n: number, difficulty: Difficulty): Truce => n < LATE_START
  ? { t: { easy: 50, normal: 40, hard: 36, expert: 32 }[difficulty], waits: true }
  : { t: Math.round({ easy: 26, normal: 18, hard: 16, expert: 14 }[difficulty] - (n - LATE_START) * .15), waits: false }
/** Seconds between two waves of an act once the last soldier of the first has set off. */
export const lullOf = (n: number) => n < LATE_START ? { t: 25, clear: 6 } : { t: 20 - (n - LATE_START) * .35, clear: 4 }
/** Most seconds the change of guard waits for stragglers. */
export const TRUCE_WAIT = 45
/** Seconds a refit keeps a tower from fighting: in the change of guard, and with the enemy on the road. */
export const REFIT = { truce: 1, fire: 2.5 }
/** Stone, rope and craftsmen for one sort of tower run short: every one beyond the second makes all further work on that sort dearer. */
export const CROWD = { free: 2, step: .25 }
