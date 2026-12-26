// Where the rivals march. Every campaign level past the last new tower has a company or two of its own, and neighbouring
// levels never share one. They take the places of ordinary troops of the same strength, so a wave is not heavier for
// them: it only asks another question. No random numbers here, or older battles would be dealt other waves.
import { ENEMIES } from './enemies'
import { HORDE_COMMANDERS } from './hordeWaves'
import { SPECIALISTS } from './reinforcements'
import { isRival, NEMESES, RIVAL_THREAT, RIVAL_UNLOCK, type RivalKind } from './rivals'
import { isTiny, roleOf, squadThreat } from './threat'
import { isTrick } from './tricks'
import type { Difficulty, SpawnGroup, TowerKind, WaveDef } from './types'

/** First level where the enemy sends rivals: the one after the last new tower. */
export const RIVAL_START = 16
/** The company of each level, its main one first. The place asks for some of them: monks at the cathedral, titans no ice can
 * slow at the frozen ferry, sappers under a fortress, a testudo at a town wall, kites in the autumn wind. */
const COMPANIES: Record<number, RivalKind[]> = {
  16: ['pavise'], 17: ['vaulter'], 18: ['ironhide'], 19: ['softfist'], 20: ['pavise', 'vaulter'],
  21: ['nightwalker'], 22: ['ironhide'], 23: ['ironwing'], 24: ['nightwalker', 'softfist'],
  25: ['spellmoth'], 26: ['titan'], 27: ['nightwalker', 'ironhide'], 28: ['copperman', 'ironwing'],
  29: ['softfist', 'spellmoth'], 30: ['badger', 'vaulter'], 31: ['titan', 'ironwing'], 32: ['harpooner', 'nightwalker'],
  33: ['vaulter', 'badger'], 34: ['harpooner', 'pavise'], 35: ['copperman', 'softfist'], 36: ['sapper', 'ironwing'],
  37: ['nightwalker', 'spellmoth'], 38: ['sapper', 'pavise'], 39: ['badger', 'softfist'], 40: ['titan', 'copperman'],
  41: ['salamander', 'ironwing'], 42: ['vaulter', 'ironhide'], 43: ['sapper', 'pavise'], 44: ['puppet', 'softfist'],
  45: ['salamander', 'harpooner'], 46: ['testudo', 'vaulter'], 47: ['puppet', 'badger'], 48: ['salamander', 'titan'],
  49: ['nightwalker', 'spellmoth'], 50: ['exorcist', 'pavise'], 51: ['softfist', 'salamander'], 52: ['copperman', 'ironhide'],
  53: ['testudo', 'nightwalker'], 54: ['mirrormage', 'softfist'], 55: ['spellmoth', 'pavise'], 56: ['puppet', 'copperman'],
  57: ['kite', 'vaulter'], 58: ['mirrormage', 'exorcist'], 59: ['kite', 'nightwalker'], 60: ['exorcist', 'titan'],
  61: ['ironwing', 'testudo'], 62: ['copperman', 'kite'], 63: ['swordsaint', 'vaulter'], 64: ['harpooner', 'sapper'],
  65: ['exorcist', 'pavise'], 66: ['kite', 'softfist'], 67: ['salamander', 'ironhide'], 68: ['titan', 'mirrormage'],
  69: ['puppet', 'ironwing'], 70: ['swordsaint', 'kite'], 71: ['testudo', 'titan'], 72: ['puppet', 'salamander'],
  73: ['testudo', 'vaulter'], 74: ['spellmoth', 'mirrormage'], 75: ['kite', 'copperman'], 76: ['swordsaint', 'spellmoth'],
  77: ['ironwing', 'badger'], 78: ['testudo', 'sapper'], 79: ['mirrormage', 'puppet'], 80: ['swordsaint', 'titan', 'kite'],
}
export const armiesOf = (n: number): RivalKind[] => COMPANIES[n] ?? []

/** Those who walk among the troops they cover, one here and one there. The others keep to a body of their own. */
const AMONG = new Set<RivalKind>(['pavise', 'copperman', 'badger', 'harpooner', 'exorcist', 'mirrormage'])
/** Most of a kind in one wave, and the closest they follow each other. */
const MOST: Record<RivalKind, [count: number, gap: number]> = {
  pavise: [9, 1], vaulter: [26, .5], ironhide: [10, 1.1], softfist: [16, .7], nightwalker: [20, .6], titan: [7, 1.8], copperman: [6, 1.6],
  badger: [9, 1], harpooner: [8, 1], sapper: [16, .7], salamander: [16, .6], puppet: [7, 1.6], testudo: [5, 3], exorcist: [7, 1],
  mirrormage: [8, 1], ironwing: [10, .8], spellmoth: [11, .8], kite: [34, .34], swordsaint: [2, 8],
}
const OFFICERS = new Set([...SPECIALISTS, ...HORDE_COMMANDERS, 'absorbguard', 'wardweaver'])
/** Ordinary soldiers who can give up their places. Healers stay with those they came for, drilled blocks keep step, and
 * paratroops keep their spots. */
const spare = (g: SpawnGroup, air: boolean) => {
  const d = ENEMIES[g.kind]
  return !g.drop && !g.horde && !d.boss && !d.fuse && !OFFICERS.has(g.kind) && !isRival(g.kind) && !isTrick(g.kind) && roleOf(g.kind) !== 'escort' && !!d.flying === air && !d.traits.includes('formation')
}
const strength = (wave: WaveDef) => wave.groups.reduce((n, g) => (ENEMIES[g.kind].boss ? n : n + squadThreat(g)), 0)

/** When the last ordinary soldier of a wave has set off. */
const lastOf = (wave: WaveDef) => Math.max(...wave.groups.map(g => (ENEMIES[g.kind].boss ? 0 : g.delay + (Math.ceil(g.count / (g.ranks ?? 1)) - 1) * g.gap)))
/** A band sets off early enough, or close enough together, not to keep the wave waiting. */
function inTime(delay: number, gap: number, count: number, last: number): { delay: number; gap: number } {
  const late = delay + (count - 1) * gap - last
  if (late <= 0) return { delay, gap }
  const start = Math.max(0, delay - late)
  return { delay: start, gap: count > 1 ? Math.min(gap, (last - start) / (count - 1)) : gap }
}
/** In a vanguard the heavies set off first. Heavy rivals join them there, and lighter ones stay with the body. */
const leads = (wave: WaveDef, kind: string) => wave.formation === 'vanguard' && roleOf(kind) === 'heavy'

/** Rows of a squad that leave, from the row they start at, and who takes their places at the same time on the same road. */
function relieve(wave: WaveDef, host: SpawnGroup, kind: RivalKind, count: number, rows: number) {
  const abreast = host.ranks ?? 1, total = Math.ceil(host.count / abreast), gap = MOST[kind][1], last = lastOf(wave)
  const out: SpawnGroup[] = []
  const stay = (from: number, to: number) => {
    const heads = Math.min(host.count, to * abreast) - from * abreast
    if (heads > 0) out.push({ ...host, count: heads, delay: host.delay + from * host.gap })
  }
  const { ranks: _, ...single } = host
  if (AMONG.has(kind) && count > 1 && total - rows >= count) {
    // One gap in the file for each of them, evenly spread.
    let from = 0, left = rows
    for (let i = 0; i < count; i++) {
      const at = Math.max(from, Math.round((total - rows) * (i + 1) / (count + 1)) + rows - left)
      const free = Math.round(left / (count - i))
      stay(from, at)
      out.push({ ...single, kind, count: 1, delay: host.delay + at * host.gap })
      from = at + free
      left -= free
    }
    stay(from, total)
  } else {
    const at = Math.floor((total - rows) * .4)
    stay(0, at)
    // The band may need longer to file past than the troops it relieves, but never closes up tighter than it can walk.
    out.push({ ...single, kind, count, ...inTime(host.delay + at * host.gap, Math.max(gap, Math.min(gap * 2, rows * host.gap / count)), count, last) })
    stay(at + rows, total)
  }
  wave.groups.splice(wave.groups.indexOf(host), 1, ...out)
}

/** Brutes are worth more than one squad can spare, so several squads each send a few men home for them. So does everyone
 * when heavy rivals form the vanguard. */
function relieveMany(wave: WaveDef, hosts: SpawnGroup[], kind: RivalKind, count: number): number {
  const each = RIVAL_THREAT[kind], room = (g: SpawnGroup) => squadThreat(g) * (g.count === 1 ? 1 : .7)
  const free = hosts.reduce((n, g) => n + room(g), 0)
  count = Math.min(count, Math.floor(free / each + .25))
  if (count < 1) return 0
  const part = Math.min(1, count * each / free), lead = hosts[0], start = Math.min(...wave.groups.map(g => g.delay)), last = lastOf(wave)
  // What rounding leaves behind in one squad, the next one makes up for.
  let owed = 0
  for (const g of hosts) {
    owed += room(g) * part
    const abreast = g.ranks ?? 1, row = squadThreat(g) / g.count * abreast
    const rows = Math.max(0, Math.min(Math.ceil(g.count / abreast), Math.round(owed / row)))
    owed -= rows * row
    const at = wave.groups.indexOf(g), left = g.count - rows * abreast
    if (left > 0) wave.groups[at] = { ...g, count: left }
    else wave.groups.splice(at, 1)
  }
  // They walk in a file of their own, and a horde's thin blood is not theirs.
  const { ranks: _, horde: __, ...single } = lead
  const delay = leads(wave, kind) ? start : lead.delay + lead.gap * lead.count * .3 / (lead.ranks ?? 1)
  // Where nobody led before, the others let the new vanguard go first.
  if (leads(wave, kind)) for (const g of wave.groups) if (!leads(wave, g.kind) && g.delay < start + 1.2) g.delay = start + 1.2
  wave.groups.push({ ...single, kind, count, ...inTime(delay, MOST[kind][1], count, last) })
  return count
}

/** How many of a kind this share of a wave's strength is worth, at most `crowd` times as many as in a company. */
const headcount = (wave: WaveDef, kind: RivalKind, share: number, crowd: number) =>
  Math.min(Math.round(MOST[kind][0] * crowd), Math.max(kind === 'swordsaint' ? 1 : 0, Math.round(strength(wave) * share / RIVAL_THREAT[kind])))
/** Sends this share of a wave's strength in as rivals instead, never more than `most` of them. Returns how many came. */
export function enlist(wave: WaveDef, kind: RivalKind, share: number, crowd = 1, most = Infinity): number {
  const each = RIVAL_THREAT[kind], air = !!ENEMIES[kind].flying
  let left = Math.min(most, headcount(wave, kind, share, crowd)), sent = 0
  // Kites relieve the wing first. Where there is none, runners leave their places to them.
  for (const flyers of air ? [true, false] : [false]) {
    const hosts = wave.groups.filter(g => spare(g, flyers) && (leads(wave, kind) || !leads(wave, g.kind))).sort((a, b) => Number(isTiny(a.kind)) - Number(isTiny(b.kind)) || squadThreat(b) - squadThreat(a))
    if (!hosts.length) continue
    if (each >= 13 || leads(wave, kind)) { sent = relieveMany(wave, hosts, kind, left); break }
    // Hawks and moths come as one wing, so several squads make room for them together.
    if (air && each >= 8) {
      const came = relieveMany(wave, hosts, kind, left)
      sent += came
      left -= came
      if (left <= 0) break
      continue
    }
    for (const host of hosts) {
      if (left <= 0) break
      const abreast = host.ranks ?? 1, per = squadThreat(host) / host.count, total = Math.ceil(host.count / abreast)
      // A squad gives up most of its places but not its last ones, unless it is a lone brute.
      const room = host.count === 1 ? 1 : Math.floor(total * .8)
      const count = Math.min(left, Math.floor(room * abreast * per / each + .35))
      if (count < 1) continue
      relieve(wave, host, kind, count, Math.min(room, Math.max(1, Math.round(count * each / per / abreast))))
      left -= count
      sent += count
    }
  }
  if (sent && !wave.armies?.includes(kind)) wave.armies = [...wave.armies ?? [], kind]
  return sent
}
/** The same on the strategist's direct orders, who gets the numbers he asked for: where ordinary troops cannot spare enough
 * places drilled blocks give up ranks too, and his reserves come on top. */
export function dispatch(wave: WaveDef, kind: RivalKind, { part, crowd, reserves, most = Infinity }: Riposte): number {
  const want = Math.min(most, Math.max(1, headcount(wave, kind, part, crowd))), before = strength(wave)
  let sent = enlist(wave, kind, part, crowd, most)
  if (sent < want) {
    const blocks = wave.groups.filter(g => !g.drop && !ENEMIES[g.kind].boss && !isRival(g.kind) && !OFFICERS.has(g.kind) && roleOf(g.kind) !== 'escort')
    if (blocks.length) sent += relieveMany(wave, blocks.sort((a, b) => squadThreat(b) - squadThreat(a)), kind, want - sent)
  }
  if (!sent) return 0
  if (!wave.armies?.includes(kind)) wave.armies = [...wave.armies ?? [], kind]
  // Where nobody could be sent home, fewer reserves come.
  const more = Math.min(Math.min(most, Math.round(want * (1 + reserves))) - sent, Math.floor((before * SCOUTING.flood - strength(wave)) / RIVAL_THREAT[kind]))
  if (more > 0) {
    // Those of the same kind who march in this wave anyway take their share of them in, so the reserves are spread over everybody.
    const there = wave.groups.reduce((n, g) => n + (g.kind === kind ? g.count : 0), 0)
    reinforce(wave, kind, more / there)
  }
  return sent + Math.max(0, more)
}

/** Few towers reach the sky, so what flies makes up no more of a wave than an ordinary air raid would. But fewer than a
 * handful are nothing to look up for. */
export const wingOf = (wave: WaveDef, kind: RivalKind, share: number, least: number) =>
  Math.max(Math.min(.13, share), Math.min(.3, least * RIVAL_THREAT[kind] / Math.max(1, strength(wave))))

/** Deals the level's companies out over its waves. The first of each is a small party, so the player sees the trick
 * before it comes in strength. One regular wave in three stays without any, until two companies join up near the end. */
export function marshalRivals(waves: WaveDef[], n: number) {
  const armies = armiesOf(n)
  const regular = waves.flatMap((wave, i) => (i >= 3 && !wave.boss && !wave.elite ? [{ wave, progress: i / (waves.length - 1) }] : []))
  if (!armies.length || !regular.length) return
  const companies = armies.filter(kind => kind !== 'swordsaint')
  const met = new Set<RivalKind>()
  let turn = 0
  regular.forEach(({ wave, progress }, k) => {
    const joined = companies.length > 1 && progress > .7
    if (!companies.length || (k % 3 === 2 && !joined)) return
    const main = companies[turn++ % companies.length]
    for (const kind of joined ? [main, companies[turn % companies.length]] : [main]) {
      const share = !met.has(kind) ? .16 : (.28 + .16 * progress) * (joined ? .62 : 1)
      if (enlist(wave, kind, ENEMIES[kind].flying ? wingOf(wave, kind, share, met.has(kind) ? 4 : 2) : share)) met.add(kind)
    }
  })
  // The flawless one comes alone, three times a battle, so each visit is a duel to get ready for.
  if (armies.includes('swordsaint')) for (const at of new Set([.4, .7, 1].map(f => Math.round(f * (regular.length - 1))))) enlist(regular[at].wave, 'swordsaint', .1)
}

/** The rivals a strategist can send against a tower on this level, the ones the level already fields last. */
export function countersTo(tower: TowerKind, n: number, fielded: readonly RivalKind[] = []): RivalKind[] {
  const known = (NEMESES[tower] ?? []).filter(kind => RIVAL_UNLOCK[kind] <= n)
  return known.sort((a, b) => Number(fielded.includes(a)) - Number(fielded.includes(b)) || RIVAL_UNLOCK[b] - RIVAL_UNLOCK[a])
}
/** The one he tries first, second and so on when he has given `sorties` orders already: by road and by air in turn, and
 * another company every time. */
export function lineup(tower: TowerKind, n: number, fielded: readonly RivalKind[], sorties: number): RivalKind[] {
  const known = countersTo(tower, n, fielded), air = known.filter(kind => ENEMIES[kind].flying), road = known.filter(kind => !ENEMIES[kind].flying)
  if (!air.length || !road.length) return known.map((_, i) => known[(sorties + i) % known.length])
  const turn = Math.floor(sorties / 2), take = (from: RivalKind[]) => from.map((_, i) => from[(turn + i) % from.length])
  return sorties % 2 ? [...take(air), ...take(road)] : [...take(road), ...take(air)]
}

/** How often the strategist looks the defence over, and what he makes of it. */
export const SCOUTING = {
  /** Never before this wave, and only every so many waves: more often where nearly all the towers are of one kind. */
  first: 5, every: 3, hurried: 1,
  /** Share of all the gold in towers that one kind must hold before he sees a weakness, below which he sees none, and
   * from which on he needs no other plan. */
  heavy: .38, even: .3, blind: .8,
  /** Those he adds for each one he enlists against a defence of one kind. */
  reserves: 2.4,
  /** The most a wave may be worth after his orders, against what it was worth before. */
  flood: 2.2,
  /** Part of his full strength in the first order by road and by air, and what every further round adds. The first wing
   * wounds a defence that cannot reach it, so there is time to mend before the next. */
  probe: .55, step: .25,
  /** What his first order of hawks or of sappers may cost at most, and what every later one may, as a share of the castle's lives. Few
   * towers reach the sky, no soldier stops a sapper who digs, and whom the towers miss is in the castle: late in the campaign a first
   * order at full numbers took a whole castle that had stood untouched. Sappers have to come up for air half of the way, so later on
   * there are twice as many of them. */
  talons: [.4, .8], picks: [.4, 1.6],
  /** Share of a wave he sends by road and by air: against a kind that only just stands out, and on top against one that is all there is. */
  road: [.24, .46], wing: [.12, .58],
  /** Gold in towers before there is anything to look at. */
  worth: 320,
}
/** How one-sided a defence is: 0 where one kind of tower just stands out, 1 where it is nearly all there is. */
export const lean = (share: number) => Math.max(0, Math.min(1, (share - SCOUTING.heavy) / (SCOUTING.blind - SCOUTING.heavy)))
/** The part of the next wave that goes to the tower's nemesis, how many times a company's numbers that may be, and how
 * many he adds from his reserves. A mixed defence meets a detachment. One kind of tower alone smells of victory: he sends
 * an army of those it can do least about, and more of them than he takes out of the wave. */
export interface Riposte { part: number; crowd: number; reserves: number; most?: number }
export const riposte = (share: number, difficulty: Difficulty, rival: RivalKind, sorties: number): Riposte => {
  const over = lean(share), air = !!ENEMIES[rival].flying
  // First he feels his way, then he strikes. And a wing decides more than the same strength on the road.
  const force = Math.min(1, SCOUTING.probe + Math.floor(sorties / 2) * SCOUTING.step) * (difficulty === 'easy' ? .7 : 1)
  const [mild, more] = air ? SCOUTING.wing : SCOUTING.road
  return { part: (mild + more * over) * force, crowd: 1 + 3 * over, reserves: SCOUTING.reserves * (air ? .5 : 1) * over * force }
}
/** Those no soldier can hold: they fly over him, or dig under his feet. */
export const slips = (rival: RivalKind) => !!ENEMIES[rival].flying || ENEMIES[rival].art!.kind === 'burrow'
/** How many of them he sends against a castle with so many lives, after `wings` such orders before. */
export const wingspan = (rival: RivalKind, lives: number, wings: number) =>
  Math.max(3, Math.round(lives * (ENEMIES[rival].flying ? SCOUTING.talons : SCOUTING.picks)[Math.min(1, wings)] / ENEMIES[rival].lives))
/** Brings up the reserves behind all of a kind in this wave: `more` for each of them, in the same time, so they walk side by side
 * where one file would be too tight. A wing keeps its distance instead, or one blast would have them all. */
function reinforce(wave: WaveDef, kind: RivalKind, more: number) {
  let owed = 0
  for (const g of wave.groups) {
    if (g.kind !== kind) continue
    owed += g.count * more
    const extra = Math.round(owed), span = (g.count - 1) * g.gap
    if (extra < 1) continue
    owed -= extra
    g.count += extra
    if (ENEMIES[kind].flying) { g.gap = Math.max(MOST[kind][1], span / (g.count - 1)); continue }
    const abreast = Math.min(3, Math.ceil((g.count - 1) * MOST[kind][1] * .5 / Math.max(span, .1)))
    if (abreast > 1) g.ranks = abreast
    const rows = Math.ceil(g.count / (g.ranks ?? 1))
    g.gap = rows > 1 ? Math.max(MOST[kind][1] * .5, span / (rows - 1)) : MOST[kind][1]
  }
}
/** Waves between two of his looks. */
export const patience = (share: number) => (lean(share) > .5 ? SCOUTING.hurried : SCOUTING.every)

/** The company of an endless wave: one more kind learns the road every other wave, and later waves bring two. */
export function endlessCompany(seed: number, wave: number): RivalKind[] {
  if (wave < 12 || wave % 5 === 0 || wave % 3 === 0) return []
  const open = (Object.keys(RIVAL_UNLOCK) as RivalKind[]).filter((_, i) => i < 4 + (wave - 12) / 2)
  const at = (salt: number) => open[Math.abs(Math.imul(seed ^ Math.imul(wave, 0x5bd1e995), salt) >>> 8) % open.length]
  const first = at(0x1b873593), second = at(0x2545f491)
  return wave >= 40 && second !== first ? [first, second] : [first]
}
