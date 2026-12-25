// Acts: how the later campaign keeps a defence from ever being finished. The boss waves cut a battle into parts, and each
// part is fought by another host of hosts.ts. Between two acts both sides change their guard, which gives the player a
// moment to refit a few towers for whoever comes next.
import { ENEMIES, ENEMY_UNLOCK } from './enemies'
import { HORDE_COMMANDERS } from './hordeWaves'
import { HOSTS, type HostKind } from './hosts'
import { isRival, RIVAL_UNLOCK, type RivalKind } from './rivals'
import { SPECIALISTS, troopHealth } from './reinforcements'
import { enlist, wingOf } from './rivalWaves'
import { PART } from './strength'
import { demandOf, isTiny, roleOf, squadThreat, type Role } from './threat'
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
export const actIndex = (acts: readonly Act[], wave: number) => Math.max(0, acts.findLastIndex(act => wave >= act.from))

/** Part of a wave's strength that marches under the banner: a good half when a host first shows itself, then most of it.
 * What flies weighs more, since nothing holds it on the road. */
const SHARE = [.6, .82, .9, .9], WING = [.34, .5, .58, .58]
/** The specialists are a small party in the second wave of their act and come in strength from the third. */
const COMPANY = [0, .13, .24, .28]
/** Of what the host does not bring but would ask for another answer, this much may stay: a scout or two. */
const STRAY = .05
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
function trade(wave: WaveDef, g: SpawnGroup, kind: string, part: number, host: HostKind | undefined, room: number): number {
  const abreast = g.ranks ?? 1, rows = Math.ceil(g.count / abreast)
  let gone = Math.max(1, Math.min(rows, Math.round(rows * part)))
  if (gone < rows && drilled(g.kind) && rows - gone < 2) gone = rows
  const heads = Math.min(g.count, gone * abreast), worth = squadThreat({ ...g, count: heads })
  const each = squadThreat({ kind, count: 1, horde: g.horde })
  const count = Math.max(1, Math.min(room + heads, Math.round(worth / each)))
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
const native = (host: HostKind, kind: string) => Object.values(HOSTS[host].ranks).some(list => list.includes(kind)) || HOSTS[host].rivals.includes(kind as RivalKind)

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

function recruit(wave: WaveDef, act: Act, n: number, step: number, turn: number) {
  const host = HOSTS[act.host], total = strength(wave)
  fallIn(wave, total)
  const share = (host.sky ? WING : SHARE)[Math.min(step, 3)]
  let have = 0, room = HEADS - wave.groups.reduce((m, g) => m + g.count, 0)
  // A flying host only counts those in the air. Its ground crew is ordinary infantry.
  const free = (g: SpawnGroup) => !ENEMIES[g.kind].boss && !g.host && !OFFICERS.has(g.kind) && !isRival(g.kind) && roleOf(g.kind) !== 'escort'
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
    wave.theme = WAVE_NAMES[i % WAVE_NAMES.length]
  })
}

/** All the gold a battle in acts pays before its last wave, by level: [level, gold], straight lines between. Whoever earns
 * most of it at the end adapts by building anew and never has to touch an old tower. So a third lies ready before the first
 * wave and the others pay about the same each, and the enemy grows as fast as that purse. */
const PURSE: [level: number, gold: number][] = [[21, 3600], [30, 5600], [40, 9200], [50, 13500], [60, 17500], [80, 23000]]
const READY: Record<number, number> = { 2: .38, 3: .34, 4: .3 }
/** Health an act sends for every gold piece earned by then, on normal, one number for every act of a level. A host in the
 * air weighs more than its health, one road is longer than another, and a first act meets towers that have only just gone
 * up. So each act was measured on its own with a player who refits towers for it: scripts/tune-hero-towers-acts.mjs. */
export const GRIT: Record<number, number[]> = {
  21: [17.8, 7.7],
  22: [7.8, 6.9],
  23: [23, 9],
  24: [11.4, 6.4],
  25: [15.1, 13.1, 25.4],
  26: [13.8, 17, 22.7],
  27: [12.9, 16.4, 18.6],
  28: [10.6, 8, 8.1],
  29: [20.9, 15.4, 15.9],
  30: [10.5, 9.8, 10.6],
  31: [16, 11.2, 10.9],
  32: [30.1, 5.3, 30.1],
  33: [8.3, 16.6, 6.1],
  34: [30.2, 13.2, 10.3],
  35: [30.2, 21.3, 10.4],
  36: [8.7, 6, 6.9],
  37: [29.5, 14.5, 18.6],
  38: [12.4, 23.9, 9.4],
  39: [17.3, 18.2, 11.2],
  40: [27.2, 13.4, 15.8],
  41: [30.4, 13.7, 25.4],
  42: [15.2, 22.3, 9.9],
  43: [30.4, 16, 15.1],
  44: [9.6, 5.6, 9.7],
  45: [19.9, 17, 10.6],
  46: [5.5, 26.1, 11.8],
  47: [15.8, 12, 10.8],
  48: [12.1, 28.8, 9.7],
  49: [15.4, 30.6, 22.6],
  50: [14.3, 11.6, 16.2, 8.2],
  51: [12.8, 22.8, 11.7],
  52: [28.9, 15.1, 15.2],
  53: [29, 20.9, 10.9],
  54: [16.7, 15.6, 13, 8.2],
  55: [29.3, 14.4, 9.3, 3.3],
  56: [18.5, 3.2, 14.8, 22.1],
  57: [15.6, 18.8, 6.9, 14.3],
  58: [23.7, 20.1, 27.4, 27.4],
  59: [16.4, 17.3, 8.7, 24.9],
  60: [28.2, 16.7, 22.8, 14.3],
  61: [7.9, 26.6, 19.6, 18],
  62: [28.2, 15.6, 23, 21.8],
  63: [15.2, 17.4, 16.2, 14],
  64: [18.1, 12.6, 11.4, 15.5],
  65: [28.2, 22, 11.2, 22],
  66: [6.9, 7, 10.4, 8.2],
  67: [23.1, 12.6, 22.2, 16.9],
  68: [18.9, 26.6, 7.5, 9.6],
  69: [28.2, 22.3, 22.8, 16.2],
  70: [7.1, 28.2, 6.7, 7.2],
  71: [28.2, 16.1, 18.6, 28.2],
  72: [12.9, 28.2, 8.5, 28.2],
  73: [13.8, 21.4, 2.9, 6.2],
  74: [19.6, 28.2, 6.6, 21.9],
  75: [28.2, 18.4, 13.5, 8.9],
  76: [7.9, 10.9, 6.9, 12.5],
  77: [28.2, 16.3, 12.2, 9.7],
  78: [26.8, 25.5, 8.5, 6.1],
  79: [17.4, 22.9, 7.4, 9.9],
  80: [8.7, 5, 9.7, 14.3],
}
/** What the other difficulties make of that: health, and how many men it is spread over. Each takes the men of the one next to
 * it on the way to normal and makes them so much tougher or weaker, wave by wave: the guide shows their health, and nobody
 * may have less of it on a harder setting. */
export const NEXT_TO: Partial<Record<Difficulty, Difficulty>> = { easy: 'normal', hard: 'normal', expert: 'hard' }
const FORCE: Record<Difficulty, { hp: number; men: number; gold: number }> = {
  easy: { hp: .6, men: .8, gold: 1.15 }, normal: { hp: 1, men: 1, gold: 1 }, hard: { hp: 1.13, men: 1.05, gold: 1 }, expert: { hp: 1.17, men: 1.07, gold: .97 },
}
/** How hard the waves of an act press: a host first shows itself, then comes in strength, and at the end follows its boss. */
const PRESS = [.8, .95, 1.05, 1.15, 1.15], WITH_BOSS = .6, WITH_ELITE = .5
/** Health of an enemy that no soldier can hold on the road counts for more than that of one on foot. */
const LOOSE = 1.6
/** Men on the road at once, before counts stop growing and each man gets tougher instead. */
const FULL = 250
/** ... and how much tougher than the men of the other waves they may get, or than the same wave beside it asks for. */
const TALL = 1.6, NEAR = 1.1

const line = (points: [number, number][], n: number) => {
  const i = Math.max(1, points.findIndex(p => p[0] >= n)), [[a, u], [b, v]] = [points[i - 1], points[i]]
  return u + (v - u) * (n - a) / (b - a)
}
/** Sets the size, toughness and pay of every wave by the purse of the level, and returns the gold to start with. `beside` are the
 * waves of the difficulty next to this one, see NEXT_TO. */
export function provision(waves: WaveDef[], n: number, difficulty: Difficulty, acts: readonly Act[], rules: { hpMul: number; bountyMul: number; crowd: number }, beside?: readonly WaveDef[]): number {
  const { hp, men, gold } = FORCE[difficulty], last = waves.length - 1
  const total = line(PURSE, n) * gold, start = Math.round(total * READY[acts.length] / 5) * 5
  const worth = waves.map(w => (w.boss || w.elite ? 1.3 : 1)), parts = worth.slice(0, last).reduce((a, b) => a + b, 0)
  const each = (total - start) / parts
  // What the wave asks for with everybody at plain health: those on foot, and those nobody can hold.
  const bulk = (w: WaveDef) => {
    let held = 0, loose = 0
    for (const g of w.groups) {
      const d = ENEMIES[g.kind]
      if (d.boss) continue
      const h = g.count * d.hp * rules.hpMul * (g.horde ? .4 : 1) * troopHealth(d, n, !!g.horde)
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
    const health = GRIT[n][at] * hp * purse / gold * press * (.85 + .15 * i / last)
    purse += each * worth[i]
    return health
  })
  // Everybody in the level is about as tough as everybody else, and the numbers make the difference between the waves.
  const heads = waves.reduce((t, w) => t + size(w), 0), aim = (95 + 1.3 * (n - ACT_START)) * waves.length * men
  const plain = waves.map(bulk).reduce((t, b) => t + b.held + b.loose, 0)
  const tough = want.reduce((a, b) => a + b, 0) / (plain * Math.min(1.15, aim / heads))
  const near = NEXT_TO[difficulty], step = near ? (hp / men) / (FORCE[near].hp / FORCE[near].men) : 1
  waves.forEach((wave, i) => {
    const like = beside?.[i].vigor, vigor = like ? like * step : tough * (.9 + .2 * i / last), b = bulk(wave)
    swell(wave, Math.max(.4, Math.min(5, want[i] / load(b, vigor), FULL / size(wave))))
    closeRanks(wave)
    // Counts are whole numbers and have a limit. The men make up for the rest, but nobody is a giant among his likes: a cloud of
    // moths can hold only so many, and its ground crew and its boss would grow along with it.
    const now = bulk(wave)
    let lo = like && step > 1 ? like : .2, hi = vigor * (like ? NEAR : TALL)
    for (let k = 0; k < 30; k++) { const mid = (lo + hi) / 2; if (load(now, mid) < want[i]) lo = mid; else hi = mid }
    wave.vigor = Math.round(lo * 1000) / 1000
    delete wave.hp
    // No two waves in a row bring the same number of enemies.
    if (i && size(wave) === size(waves[i - 1])) {
      const most = wave.groups.filter(g => !ENEMIES[g.kind].boss && !OFFICERS.has(g.kind) && !isRival(g.kind) && !g.drop && roleOf(g.kind) !== 'escort')
      if (most.length) most.reduce((x, y) => (y.count > x.count ? y : x)).count++
    }
    const pays = wave.groups.reduce((t, g) => {
      const d = ENEMIES[g.kind]
      return t + (d.boss ? Math.round(d.bounty * rules.bountyMul) * g.count : g.count * d.bounty * rules.bountyMul / rules.crowd * (g.horde ? .1 : 1))
    }, 0)
    wave.pay = Math.round(each * worth[i] / pays * 1000) / 1000
  })
  return start
}
/** Sends more or fewer of everybody but the officers, in the same time and the same ranks. */
function swell(wave: WaveDef, by: number) {
  const before = size(wave)
  for (const g of wave.groups) {
    if (ENEMIES[g.kind].boss || OFFICERS.has(g.kind) || roleOf(g.kind) === 'escort' || g.kind === 'swordsaint') continue
    const abreast = g.ranks ?? 1, rows = Math.ceil(g.count / abreast), then = Math.max(1, Math.round(rows * by))
    if (abreast > 1 && then !== rows) g.count = then * abreast
    else if (abreast === 1) g.count = Math.max(1, Math.round(g.count * by))
    const now = Math.ceil(g.count / abreast)
    if (now > rows && now > 1 && rows > 1) g.gap = Math.round(Math.max(g.gap * .45, g.gap * (rows - 1) / (now - 1)) * 1000) / 1000
  }
  wave.swell = Math.round(size(wave) / before * 1000) / 1000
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
