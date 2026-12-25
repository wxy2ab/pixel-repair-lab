// The fifty levels. Ten lessons of about five minutes, then ten each of easy (10 min), medium (20), hard (30) and extreme (40).
// The length of a level is its number of waves times the gap between them, so more waves always means a longer, bigger battle.
import type { Grade } from './grades'
import type { Biome, MapSpec, Topology } from './maps'
import { Rng, clamp } from './rng'
import { COMMANDS, type Command, type Stance } from './tactics'
import { BUILDS, MINES, WALLS, type BuildKind, type Mine, type Research, type Wall } from './tech'
import type { FoeKind, Text } from './types'
import { UNITS } from './units'

export interface Chief {
  rank: 'mini' | 'major'
  kind: FoeKind
  name: Text
  hint: Text
  gate: number
  /** Strength relative to an ordinary enemy of this kind. */
  power: number
}
/** One block of runners: when it comes after its wave starts, through which gate, and what shelters it. */
export interface Group { at: number; kind: FoeKind; count: number; files: number; gate: number; lane: number; cover?: 'shields' | 'ward'; vehicle?: 'ram' | 'wagon'; chief?: Chief }
export interface LevelDef {
  id: number
  tier: number
  /** Which of the three difficulties this is. The first if nothing is said, and free play has none. */
  grade?: Grade
  title: Text
  map: MapSpec
  gold: number
  /** Seconds before the first wave, and between waves. */
  prep: number
  gap: number
  waves: Group[][]
  /** What can be built from the start; the rest is opened at the university. */
  open: BuildKind[]
  walls: Wall[]
  mines: Mine[]
  studies(r: Research): boolean
  /** Health and attack of a wave, as a multiple of the unit table. */
  power(wave: number): number
  /** The same for titans and overlords alone, where they are not to be met at their full strength yet. */
  boss?: number
  /** Gold for a foe of a wave, as a multiple of what its kind is worth. */
  bounty(wave: number): number
  waveGold(wave: number): number
  /** Gold for each second saved by calling a wave early, at the most. */
  callRate: number
  /** How hard runners that get through hit the core. */
  bite(wave: number): number
  /** Free play: more waves than anyone is likely to live through. */
  endless?: boolean
  /** A swift band that comes between the waves, always through the gate that is guarded least at that moment. */
  raid?(wave: number): Group[]
  /** Orders the troops know without a study, and the commands the player may give. All of them if nothing is said. */
  stances?: Stance[]
  commands?: Command[]
  /** The independent game generates waves on demand. All wave indices here start at zero. */
  loop?(wave: number): Group[]
  chief?(wave: number): Chief | null
}

export function waveAt(level: LevelDef, wave: number): Group[] {
  return wave < 0 ? [] : level.loop ? level.loop(wave) : level.waves[wave] ?? []
}

const T = (zh: string, en: string): Text => ({ zh, en })
export const TIERS: { name: Text; about: Text; minutes: number }[] = [
  { name: T('学习', 'Lessons'), about: T('一关学一招，每关约 5 分钟。', 'One idea at a time, about 5 minutes each.'), minutes: 5 },
  { name: T('前哨战', 'Outposts'), about: T('敌军数千，每关约 10 分钟。', 'Thousands of runners, about 10 minutes each.'), minutes: 10 },
  { name: T('会战', 'Field battles'), about: T('多路并进，每关约 20 分钟。', 'Several roads at once, about 20 minutes each.'), minutes: 20 },
  { name: T('鏖战', 'Long battles'), about: T('巨兽、战车和飞龙轮番上阵，每关约 30 分钟。', 'Giants, siege engines and drakes in turn, about 30 minutes each.'), minutes: 30 },
  { name: T('决战', 'Last stands'), about: T('数万大军的总攻，每关约 40 分钟。', 'An all-out assault by tens of thousands, about 40 minutes each.'), minutes: 40 },
]
export const PER_TIER = 10
export const LEVEL_COUNT = TIERS.length * PER_TIER

const TITLES: [string, string][] = [
  ['第一轮齐射', 'First Volley'], ['开营出兵', 'Open the Gates'], ['别挡在路上', 'Out of the Way'], ['一堵及时的墙', 'A Wall in Time'], ['当心脚下', 'Mind Your Step'],
  ['第五级的选择', 'The Fifth Level'], ['盾阵与护罩', 'Shields and Wards'], ['长车与冲木', 'Rams and Wagons'], ['天上来客', 'Company from Above'], ['工坊与大学', 'Workshop and University'],
  ['柳湾小道', 'Willow Bend'], ['双桥镇', 'Twin Bridges'], ['岔谷口', 'Forked Vale'], ['石门隘', 'Stonegate Pass'], ['星湖滩', 'Starlake Flats'],
  ['九曲坡', 'Switchback Hill'], ['三岔驿', 'Three Roads Inn'], ['侧风岭', 'Sidewind Ridge'], ['月牙湖', 'Crescent Lake'], ['斜渡河', 'Slant Ford'],
  ['沙湾驼道', 'Camel Bend'], ['冰河双渡', 'Frozen Fords'], ['红岩分水', 'Redrock Divide'], ['风蚀关', 'Windcut Gate'], ['百泉荒原', 'Hundred Springs'],
  ['松林盘山', 'Pinewood Climb'], ['三路会师', 'Three Hosts Meet'], ['空虚的侧翼', 'The Open Flank'], ['镜湖围城', 'Mirror Lake Siege'], ['断桥口', 'Broken Bridge'],
  ['熔流弯', 'Cinder Bend'], ['黑曜双桥', 'Obsidian Bridges'], ['裂谷两军', 'Rift of Two Armies'], ['铁门关', 'Irongate'], ['碎星原', 'Shattered Stars'],
  ['雪线盘道', 'Snowline Switchback'], ['三叉戟', 'The Trident'], ['暗翼', 'The Dark Wing'], ['龙睛湖', 'Dragon\'s Eye'], ['赤水渡', 'Redwater Ford'],
  ['末日河湾', 'Doomwater Bend'], ['万军双渡', 'Ten Thousand Cross'], ['神陨裂谷', 'Godfall Rift'], ['最后的隘口', 'The Last Pass'], ['星陨群岛', 'Starfall Isles'],
  ['通天九折', 'Ninefold Stair'], ['三界联军', 'Host of Three Realms'], ['龙焰侧翼', 'Dragonfire Flank'], ['永夜之环', 'Ring of Endless Night'], ['秘银黎明', 'Mithril Dawn'],
]
const ORDER: Topology[] = ['bend', 'twin', 'fork', 'pass', 'isles', 'zigzag', 'trident', 'flank', 'ring', 'river']
const BIOMES: Biome[][] = [
  ['meadow', 'meadow', 'valley', 'valley', 'desert', 'meadow', 'desert', 'snow', 'meadow', 'valley'],
  ['meadow', 'valley', 'meadow', 'desert', 'meadow', 'valley', 'desert', 'snow', 'meadow', 'valley'],
  ['desert', 'snow', 'desert', 'desert', 'valley', 'snow', 'meadow', 'valley', 'snow', 'meadow'],
  ['volcano', 'volcano', 'snow', 'valley', 'desert', 'snow', 'volcano', 'valley', 'volcano', 'desert'],
  ['volcano', 'snow', 'desert', 'volcano', 'meadow', 'snow', 'volcano', 'desert', 'snow', 'valley'],
]
const SEEDS = [
  [3, 11, 7, 4, 9, 2, 8, 6, 5, 12],
  [21, 14, 33, 18, 5, 27, 13, 16, 24, 31],
  [41, 54, 53, 36, 58, 50, 45, 61, 59, 49],
  [72, 65, 90, 77, 69, 91, 86, 74, 96, 82],
  [103, 98, 111, 118, 106, 124, 115, 130, 128, 133],
]
/** Levels that got another map after the first version, whose kept battles did not say which map they were fought on. */
export const MOVED: ReadonlySet<number> = new Set([17, 22, 23, 26, 27, 29, 33, 39, 40, 42, 48, 49])
/** Shape of the battle in each tier. */
const PACE = [
  { waves: 5, gap: 49, prep: 24, gold: 300, from: 40, to: 135, grow: .012, bounty: 1.2 },
  { waves: 10, gap: 56, prep: 28, gold: 380, from: 170, to: 1000, grow: .024, bounty: 1 },
  { waves: 18, gap: 64, prep: 30, gold: 420, from: 230, to: 1600, grow: .033, bounty: .9 },
  { waves: 25, gap: 70, prep: 32, gold: 480, from: 280, to: 2100, grow: .035, bounty: .85 },
  { waves: 32, gap: 73.5, prep: 34, gold: 540, from: 320, to: 2600, grow: .036, bounty: .8 },
]
/** The horde of each level from the eleventh on, as a multiple of what its pace says. Found by scripts/tune-horde-rush.mjs. */
export const FORCE = [
  3, 2.33, 2.48, 2.64, 3.44, 3.02, 3.09, 3.2, 2.86, 2.28,
  3.1, 2.49, 3.06, 2.54, 2.83, 3.11, 3.2, 2.01, 2.16, 2.03,
  2.73, 2.15, 2.66, 2.02, 1.85, 1.67, 3.11, 2.39, 1.71, 1.81,
  2.04, 2.24, 2.47, 2.77, 2.8, 1.64, 2.62, 2.42, 1.89, 2.2,
]
/** How much of that comes as more heads. Beyond this they would only queue up before the gates and drag the battle out, so whatever is left makes every single runner stronger. From the same script. */
export const ROOM = [
  1.41, 4, 2.84, 2.2, 1.31, 1.38, 2.14, 2.85, 1.36, 4,
  1.15, 4, 1.88, 1.53, 1.36, 1.46, 1.41, 4, 2.06, 2.04,
  1.14, 2.3, 1.96, 1.47, 1.54, 0.89, 2.03, 1.67, 1.13, 1.19,
  1.21, 1.31, 1.56, 1.19, 1.25, 1.15, 1.25, 1.25, 1.25, 1.25,
]
/** The horde on the two harder difficulties, level by level from the first on, as a multiple of the ordinary one. From the same script. */
export const HARD = [
  7, 5.2, 5.6, 5.5, 6.4, 6.2, 3.2, 3.3, 6.5, 4,
  1.18, 1.19, 1.28, 1.37, 1.31, 1.42, 1.18, 1.31, 1.2, 1.54,
  1.02, 1.02, 1.14, 1.02, 1.06, 1.02, 1.05, 1.07, 1.05, 1.04,
  1.23, 1.09, 1.12, 1.04, 1.19, 1.12, 1.02, 1.17, 1.12, 1.08,
  1.13, 1.06, 1.09, 1.14, 1.08, 1.11, 1.17, 1.1, 1.1, 1.08,
]
export const EXTREME = [
  9.5, 7.3, 6.6, 6.9, 7.5, 7.5, 3.9, 4, 9, 4.3,
  1.4, 1.39, 1.48, 1.57, 1.49, 1.61, 1.33, 1.47, 1.34, 1.7,
  1.05, 1.05, 1.19, 1.05, 1.1, 1.05, 1.08, 1.1, 1.08, 1.07,
  1.35, 1.2, 1.22, 1.14, 1.3, 1.21, 1.11, 1.27, 1.21, 1.17,
  1.26, 1.11, 1.21, 1.26, 1.2, 1.22, 1.29, 1.21, 1.14, 1.19,
]
/** How many times the ordinary heads a horde brings that is so many times the ordinary one. The roads do not take many more than they already do, so what is left makes every single runner stronger. */
export const crowd = (more: number) => Math.min(more, 1.25)
/** How much stronger the runners are when a horde wants to be larger than the roads allow. */
export const stout = (force: number, heads: number, late: number) => (swell(force, late) / swell(Math.min(force, heads), late)) ** .67
/** The same for a horde of one of the harder difficulties beside the ordinary one: nobody is weaker there. */
export const sturdy = (grade: Grade, [force, heads]: [number, number], [usual, wide]: [number, number]) => (late: number) => Math.max(stout(force, heads, late), grade ? stout(usual, wide, late) : 0)
const EARLY: BuildKind[] = ['arrow', 'flame', 'magic', 'barracks', 'warriors', 'balloons', 'workshop', 'university']

// ---- waves -------------------------------------------------------------------------------------------------------------

export type Beat = 'flood' | 'swift' | 'pike' | 'powder' | 'raid' | 'shield' | 'siege' | 'sky' | 'ward' | 'grave' | 'giant' | 'charge' | 'finale'
/** What a kind costs a wave, counted in grunts. Shields and wards are part of the price of those who walk under them. */
const PRICE: Record<FoeKind, number> = {
  grunt: 1, runner: .9, pikeman: 2.2, bomber: 1.5, hurler: 3.2, berserker: 6.5, legion: 3, acolyte: 3, rider: 5, brute: 8, drummer: 9, necromancer: 17, skeleton: .8,
  ogre: 40, golem: 190, titan: 760, overlord: 640, ram: 34, wagon: 62, catapult: 56, bat: 1.3, gargoyle: 7, airship: 85, drake: 130,
}
const LIGHT = new Set<FoeKind>(['grunt', 'runner', 'bat'])

export class Score {
  out: Group[] = []
  /** `pikes` is the share of the common foot soldiers who carry them, and `times` how many come for each one the score asks for. */
  constructor(private rng: Rng, private gates: number, private gap: number, private tier: number, readonly pikes = 0, private times = 1) {}
  /** Spreads a number of bodies over blocks that come one behind the other, two abreast where the road is wide. */
  mass(kind: FoeKind, count: number, from: number, to: number, o: { block?: number; files?: number; cover?: 'shields' | 'ward'; gate?: number } = {}) {
    const def = UNITS[kind], n = Math.round(count * this.times)
    if (n < 1) return this
    const block = o.block ?? [60, 84, 96, 108, 120][this.tier], files = o.files ?? 12
    const blocks = Math.max(1, Math.round(n / block)), abreast = files * def.gapF < 9.8 && blocks > 1 && !def.air
    for (let k = 0; k < blocks; k++) {
      const size = Math.round(n * (k + 1) / blocks) - Math.round(n * k / blocks)
      const row = abreast ? k >> 1 : k, rows = abreast ? Math.ceil(blocks / 2) : blocks
      const t = from + (to - from) * (rows > 1 ? row / (rows - 1) : 0)
      const gate = o.gate ?? (abreast ? k >> 1 : k) % this.gates
      const half = files * def.gapF / 2 + .35
      this.out.push({ at: t + (abreast && k & 1 ? .15 : 0), kind, count: size, files, gate, lane: def.air ? (k % 3 - 1) * 5 : abreast ? (k & 1 ? half : -half) : 0, ...(o.cover ? { cover: o.cover } : {}) })
    }
    return this
  }
  big(kind: FoeKind, count: number, from: number, to: number, files = 1) {
    const n = Math.round(count * this.times)
    if (n < 1) return this
    const per = files * (files > 1 ? 2 : 1), blocks = Math.max(1, Math.ceil(n / per))
    for (let k = 0; k < blocks; k++) {
      const size = Math.min(per, n - k * per)
      this.out.push({ at: from + (to - from) * (blocks > 1 ? k / (blocks - 1) : .5), kind, count: size, files: Math.min(files, size), gate: k % this.gates, lane: 0 })
    }
    return this
  }
  engine(vehicle: 'ram' | 'wagon', count: number, from: number, to: number, crew: FoeKind) {
    const n = Math.round(count * this.times)
    for (let k = 0; k < n; k++) this.out.push({
      at: from + (to - from) * (n > 1 ? k / (n - 1) : .5), kind: crew, gate: k % this.gates, lane: 0, vehicle,
      ...(vehicle === 'ram' ? { count: crew === 'grunt' ? 16 : 8, files: 2 } : { count: crew === 'grunt' ? 48 : 16, files: crew === 'grunt' ? 8 : 4 }),
    })
    return this
  }
  get jitter() { return this.rng.range(.94, 1.06) }
  get end() { return this.gap * .5 }
}

/** `flames` hands the last word of a finale to the flame overlord instead of the titan. */
export function compose(s: Score, beat: Beat, budget: number, last: boolean, tier: number, late: number, flames: boolean) {
  const b = budget * s.jitter, e = s.end
  // Whatever is not light costs up to twice as much early on, when few towers can deal with it.
  const dear = 1 + clamp(1 - late / .32, 0, 1), some = (share: number, kind: FoeKind) => b * share / (PRICE[kind] * (LIGHT.has(kind) ? 1 : dear))
  /** Common foot soldiers. Those with pikes march at the head of the wave. */
  const foot = (share: number, from: number, to: number) => { if (s.pikes) s.mass('pikeman', some(share * s.pikes, 'pikeman'), from, (from + to) / 2, { files: 10, block: 50 }); return s.mass('grunt', some(share * (1 - s.pikes), 'grunt'), from, to) }
  // Drummers walk in the middle of the others, one at a time.
  const drums = (share: number) => { if (tier > 0 && late > .3) s.mass('drummer', Math.max(1, some(share, 'drummer')), e * .15, e * .85, { files: 1, block: 1 }) }
  switch (beat) {
    case 'flood': foot(.8, 0, e).mass('runner', some(.14, 'runner'), e * .4, e * .8, { files: 6 }); drums(.06); break
    // Point beside point, with axes flying over their heads.
    case 'pike': s.mass('pikeman', some(.62, 'pikeman'), 0, e * .85, { files: 10, block: 60 }).mass('grunt', some(.24, 'grunt'), 3, e).mass('hurler', some(.14, 'hurler'), e * .3, e * .9, { files: 8, block: 24 }); break
    case 'powder': foot(.56, 0, e).mass('bomber', some(.32, 'bomber'), 2, e * .9, { files: 6, block: 24 }).mass('runner', some(.12, 'runner'), e * .4, e, { files: 6 }); break
    // Axes open a gap, and the berserkers run through it.
    case 'raid': s.mass('hurler', some(.3, 'hurler'), 0, e * .8, { files: 8, block: 32 }).mass('grunt', some(.4, 'grunt'), 2, e).mass('berserker', some(.25, 'berserker'), e * .3, e, { files: 6, block: 24 }); drums(.05); break
    case 'grave': foot(.5, 0, e).mass('necromancer', some(.26, 'necromancer'), 3, e * .8, { files: 3, block: 3 }).mass('legion', some(.24, 'legion'), 4, e * .9, { cover: 'shields', files: 10, block: 80 }); break
    case 'swift': s.mass('runner', some(.5, 'runner'), 0, e * .8, { files: 10 }).mass('grunt', some(.3, 'grunt'), 4, e).mass('rider', some(.2, 'rider'), e * .3, e, { block: 24, files: 6 }); break
    case 'charge': foot(.42, 0, e * .8).mass('rider', some(.52, 'rider'), e * .15, e, { block: 36, files: 6 }); drums(.06); break
    case 'shield': s.mass('legion', some(.55, 'legion'), 0, e * .9, { cover: 'shields', files: 10, block: 80 }).mass('grunt', some(.45, 'grunt'), 3, e); break
    case 'ward': s.mass('acolyte', some(.45, 'acolyte'), 2, e * .9, { cover: 'ward', files: 10, block: 80 }); foot(.55, 0, e); break
    case 'siege': {
      const wagons = Math.max(1, some(.22, 'wagon')), rams = Math.max(1, some(.2, 'ram'))
      s.engine('ram', rams, 1, e * .7, tier > 2 && late > .5 ? 'brute' : 'grunt').engine('wagon', tier > 0 ? wagons : 0, 5, e * .9, 'grunt').mass('grunt', some(.36, 'grunt'), 0, e).mass('brute', some(.1, 'brute'), e * .3, e, { block: 15, files: 5 })
      s.big('catapult', Math.max(1, some(.14, 'catapult')), e * .2, e * .9)
      break
    }
    case 'sky': {
      const heavy = tier > 1 && late > .25 ? .26 : 0, drake = tier > 2 && late > .35 || tier > 1 && late > .7 ? .2 : 0, ships = tier > 1 && late > .15 || tier === 1 && late > .6 ? .16 : 0, less = (heavy + drake + ships) / 2
      s.mass('bat', some(.5 - less, 'bat'), 1, e * .8, { block: 56, files: 8 }).mass('gargoyle', some(heavy, 'gargoyle'), e * .3, e, { block: 15, files: 5 }).mass('grunt', some(.5 - less, 'grunt'), 0, e)
      if (ships) s.big('airship', Math.max(1, some(ships, 'airship')), 4, e * .9)
      if (drake) s.big('drake', Math.max(1, some(drake, 'drake')), e * .4, e * .9)
      break
    }
    case 'giant': {
      const golems = tier > 1 && late > .3 || tier === 1 && late > .8 ? .3 : 0
      s.big('ogre', Math.max(1, some(.4 - golems * .6, 'ogre')), 2, e * .8, 2)
      foot(.42, 0, e).mass('brute', some(.14, 'brute'), e * .2, e * .8, { block: 15, files: 5 })
      if (golems) s.big('golem', Math.max(1, some(golems, 'golem')), e * .3, e)
      break
    }
    case 'finale': {
      // A giant is paid for out of the same purse as the rest: golems until the horde can afford a titan.
      const boss = flames ? 'overlord' : 'titan', giants = tier > 1 && !last ? .3 : 0, titans = giants ? Math.floor(some(giants, boss) + .35) : 0, golems = giants && !titans ? Math.round(some(giants, 'golem')) : 0
      foot(.42 - (titans || golems ? .24 : 0), 0, e).mass('legion', some(.12, 'legion'), 3, e * .7, { cover: 'shields', files: 10, block: 80 })
      if (tier > 0) s.mass('acolyte', some(.08, 'acolyte'), e * .3, e * .8, { cover: 'ward', files: 10, block: 80 }).mass('rider', some(.1, 'rider'), e * .5, e, { block: 30, files: 6 })
      s.big('ogre', Math.max(1, some(.12, 'ogre')), e * .2, e * .9, 2)
      if (tier > 0) s.engine('ram', Math.max(1, some(.05, 'ram')), 3, e * .6, 'grunt').mass('bat', some(.05, 'bat'), 6, e, { block: 56, files: 8 })
      if (tier > 1) s.engine('wagon', Math.max(1, some(.05, 'wagon')), 8, e * .8, 'grunt').mass('gargoyle', some(.03, 'gargoyle'), e * .5, e, { block: 15, files: 5 })
      if (tier > 2) s.big('drake', Math.max(1, some(.05, 'drake')), e * .6, e)
      if (last && tier < 2) s.big('golem', Math.max(1, tier), e * .6, e)
      else if (last) s.big(boss, 1, e * .5, e * .5).big('titan', tier - 2, e * .7, e)
      else if (titans) s.big(boss, titans, e * .5, e)
      else s.big('golem', golems, e * .4, e)
      break
    }
  }
  s.out.sort((a, c) => a.at - c.at)
  return s.out
}

/** What the swift kinds cost when they come alone and where nobody expects them: whoever flies over the lines or blows them up is worth more then, and whoever only runs is worth less. */
const SWIFT = { runner: .6, rider: 4, berserker: 7, bomber: 1.9, gargoyle: 12 }
/** A band on swift feet that slips in between two waves, all of it within a few seconds. `purse` is counted in grunts, like the budget of a wave. Without `wings` of their own the defenders are not raided from the sky. */
export function foray(rng: Rng, purse: number, tier: number, gap: number, wings = true): Group[] {
  const bands: [kind: keyof typeof SWIFT, files: number, block: number][] = [['runner', 8, 40], ['rider', 5, 20], ...(tier > 1 ? [['berserker', 5, 20], ['bomber', 6, 24]] as [keyof typeof SWIFT, number, number][] : []), ...(tier > 2 && wings ? [['gargoyle', 4, 12]] as [keyof typeof SWIFT, number, number][] : [])]
  const [kind, files, block] = rng.pick(bands), n = Math.max(tier * 2 + 2, Math.round(purse / SWIFT[kind])), blocks = Math.ceil(n / block), at = gap * rng.range(.5, .66)
  return Array.from({ length: blocks }, (_, k) => ({ at: at + Math.min(3.6, k * .4), kind, count: Math.round(n * (k + 1) / blocks) - Math.round(n * k / blocks), files, gate: 0, lane: 0 }))
}
/** Deals out the bands of a level. The harder difficulties have every one that comes on the ordinary difficulty as well, just as it is there, and more of them in between. So it stays the same battle, and no stroke of bad luck makes the hard one worse than the extreme. */
export function bandits(seed: number, tier: number, gap: number, wings = true) {
  const usual = new Rng(seed)
  return (w: number, purse: number, extra: boolean) => foray(extra ? new Rng(seed + Math.imul(w + 1, 50993)) : usual, purse, tier, gap, wings)
}

/** The kinds of waves a level is dealt from, and the one each level of a tier leans towards. */
const DECK: Beat[] = ['flood', 'swift', 'pike', 'powder', 'sky', 'raid', 'shield', 'giant', 'ward', 'charge', 'grave', 'siege']
const LEAN: Beat[] = ['flood', 'siege', 'shield', 'giant', 'powder', 'ward', 'raid', 'charge', 'sky', 'finale']
/** On foot the endless bends of the last switchback would hold the horde for ever, so many come flying over them. */
const leaning = (tier: number, index: number): Beat => (tier === 4 && index === 5 ? 'sky' : LEAN[index])
/** The first wave that may bring each beat, as a share of the level. */
const SINCE: Partial<Record<Beat, number>> = { pike: .2, powder: .24, raid: .27, shield: .31, sky: .2, giant: .3, ward: .35, grave: .4, siege: .62, charge: .3, finale: .45 }

/** Deals out a level's waves: the full deck comes round before anything returns, never twice in a row, and every third wave is of the kind the level leans towards. */
function deal(waves: number, lean: Beat, rng: Rng, ripe: (b: Beat, w: number) => boolean, finale: (w: number) => boolean): Beat[] {
  const out: Beat[] = [], hand: Beat[] = [], met = new Set<Beat>()
  for (let w = 0; w < waves; w++) {
    let beat: Beat
    if (finale(w)) beat = 'finale'
    else if (w % 3 === 2 && w > 2 && ripe(lean, w)) beat = lean
    else {
      const fits = (b: Beat) => ripe(b, w) && b !== out[w - 1]
      if (!hand.some(fits)) hand.push(...DECK)
      const some = hand.filter(fits), fresh = some.filter(b => !met.has(b)), from = fresh.length ? fresh : some
      beat = from[Math.floor(rng.next() * from.length)]
      hand.splice(hand.indexOf(beat), 1)
    }
    met.add(beat)
    out.push(beat)
  }
  return out
}

/** Five waves are one breath: four that wear the defenders down and one that wants to break them. The harder tiers breathe deeper. */
const PULSE = [[.88, 1, 1, 1, 1.15], [.84, 1, .92, 1.06, 1.3]]
/** Share of the common foot soldiers who carry pikes, tier by tier, once a level has got going. */
export const armed = (tier: number, late: number) => [0, .2, .32, .4, .45][tier] * clamp(late * 1.8 - .3, 0, 1)
/** Whether a band slips in after a wave, counted from nought. The later the tier, the fewer waves go by without one. On the extreme difficulty one follows every wave from the fourth on. The hard one has all those of the ordinary and some of the rest. */
export const raided = (tier: number, w: number, grade: Grade = 0) => {
  if (!tier || w < 3) return false
  const usual = [w === 4 || w === 7, w > 3 && w % 2 === 0, w % 2 === 1 || w > 13, w % 2 === 1 || w > 9][tier - 1]
  return usual || grade > 1 || (grade > 0 && (tier > 2 ? w > 5 : w % 3 === 2))
}
/** What such a band is worth beside the wave it follows. */
export const BAND = [0, .1, .22, .28, .32]
/** How much of a level's extra force a wave brings, `late` being its place in the level between 0 and 1: none at the very start, when there is little to stop it with, and most at the end, when a good defence would otherwise have outgrown everything. */
export const swell = (force: number, late: number) => 1 + (force - 1) * (late < .3 ? late * 2.5 : .75 + (late - .3) * .9)
/** The size at which each kind of wave puts a grown defence in the same danger. Price alone does not tell: nobody has counted the crews of a siege, and floods run straight into the fire. */
export const WEIGHT: Record<Beat, number> = { flood: 1.45, swift: 1.45, pike: 1.25, powder: 1.4, raid: .95, shield: 1.15, siege: .5, sky: 1.25, ward: 1.3, grave: .86, giant: .73, charge: .98, finale: .88 }
/** The same for a wave at its place in the level. The first ones are what they cost. */
export const heft = (beat: Beat, late: number) => 1 + (WEIGHT[beat] - 1) * Math.min(1, late * 3.5)

/** The kind of every wave of a level from the eleventh on. Harder tiers have met everything before, so their waves mix sooner. */
export function rhythm(tier: number, index: number): Beat[] {
  const end = PACE[tier].waves - 1
  return deal(end + 1, leaning(tier, index), new Rng(tier * 577 + index * 3571 + 11), (b, w) => w / end * (1 + tier * .35) >= (SINCE[b] ?? 0), w => w === end || w % 10 === 9)
}
function campaignWaves(tier: number, index: number, gates: number, force: number, grade: Grade): { waves: Group[][]; raids: Group[][] } {
  const pace = PACE[tier], rng = new Rng(tier * 1009 + index * 9176 + 5), end = pace.waves - 1, out: Group[][] = [], bands = bandits(tier * 419 + index * 2741 + 3, tier, pace.gap), raids: Group[][] = [], beats = rhythm(tier, index)
  for (let w = 0; w < pace.waves; w++) {
    const late = w / end, last = w === end, beat = beats[w]
    const plain = (pace.from + (pace.to - pace.from) * late ** 1.12) * swell(force, late), budget = plain * (last ? 1.3 : PULSE[tier > 1 ? 1 : 0][w % 5]) * heft(beat, late)
    // Fewer gates are open at first.
    const open = clamp(1 + Math.floor(late * (tier + 1.4) * 1.1), 1, gates)
    out.push(compose(new Score(rng, open, pace.gap, tier, armed(tier, late)), beat, budget, last, tier, late, (index + (last ? 0 : w)) % 2 === 1))
    raids.push(!last && raided(tier, w, grade) ? bands(w, plain * BAND[tier], !raided(tier, w)) : [])
  }
  return { waves: out, raids }
}

// ---- lessons -----------------------------------------------------------------------------------------------------------

interface Lesson { topology: Topology; gates: number; mirror?: boolean; gold: number; open: BuildKind[]; walls?: Wall[]; mines?: Mine[]; study?: string[]; waves(s: (w: number) => Score): Group[][] }
const five = (make: (s: Score, w: number) => Score) => (s: (w: number) => Score) => [0, 1, 2, 3, 4].map(w => make(s(w), w).out.sort((a, b) => a.at - b.at))
const LESSONS: Lesson[] = [
  { topology: 'bend', gates: 1, gold: 300, open: ['arrow'], waves: five((s, w) => s.mass('grunt', [48, 84, 120, 160, 216][w], 0, [1, 4, 8, 12, 16][w]).mass('runner', w > 2 ? 36 * (w - 2) : 0, 8, 16)) },
  { topology: 'isles', gates: 1, gold: 260, open: ['barracks', 'arrow'], waves: five((s, w) => s.mass('grunt', [72, 120, 180, 240, 340][w], 0, [2, 4, 8, 12, 16][w])) },
  { topology: 'bridge', gates: 1, gold: 330, open: ['arrow', 'barracks', 'flame'], waves: five((s, w) => s.mass('grunt', [72, 120, 160, 216, 288][w], 0, [2, 6, 10, 14, 18][w]).mass('runner', w > 1 ? 48 : 0, 6, 16)) },
  { topology: 'pass', gates: 1, gold: 340, open: ['arrow', 'barracks', 'flame'], walls: ['wood', 'stone'], waves: five((s, w) => s.mass('grunt', [84, 132, 180, 228, 280][w], 0, [2, 6, 10, 14, 18][w]).big('ogre', w > 1 ? w - 1 : 0, 8, 20)) },
  { topology: 'zigzag', gates: 1, gold: 320, open: ['arrow', 'barracks', 'flame'], walls: ['wood'], mines: ['blast', 'frost', 'fire'], waves: five((s, w) => s.mass('grunt', [96, 144, 190, 240, 310][w], 0, [2, 6, 10, 14, 18][w]).mass('rider', w > 1 ? 15 * (w - 1) : 0, 8, 20, { block: 20, files: 5 })) },
  { topology: 'ring', gates: 1, gold: 620, open: ['arrow', 'magic', 'barracks', 'flame'], walls: ['wood'], waves: five((s, w) => s.mass('grunt', [120, 180, 240, 310, 390][w], 0, [3, 8, 12, 16, 20][w]).mass('runner', 36 * w, 6, 20).big('ogre', w > 2 ? w - 2 : 0, 10, 20)) },
  { topology: 'fork', gates: 1, gold: 560, open: ['arrow', 'magic', 'cannon', 'holy', 'barracks'], walls: ['wood'], waves: five((s, w) => s.mass('grunt', [84, 108, 130, 156, 200][w], 0, 20).mass('legion', [0, 60, 80, 120, 160][w], 3, 18, { cover: 'shields', files: 10, block: 80 }).mass('acolyte', [0, 0, 60, 80, 120][w], 8, 22, { cover: 'ward', files: 10, block: 60 })) },
  { topology: 'river', gates: 1, gold: 620, open: ['arrow', 'cannon', 'flame', 'bomb', 'barracks', 'mechs'], walls: ['wood', 'stone'], mines: ['blast'], waves: five((s, w) => s.mass('grunt', [84, 108, 140, 180, 220][w], 0, 20).engine('ram', [0, 1, 1, 2, 3][w], 4, 20, 'grunt').engine('wagon', [0, 0, 1, 1, 2][w], 8, 24, 'grunt')) },
  { topology: 'isles', gates: 1, mirror: true, gold: 520, open: ['arrow', 'magic', 'barracks', 'balloons', 'eagles', 'holy'], walls: ['wood'], waves: five((s, w) => s.mass('grunt', [84, 108, 130, 160, 200][w], 0, 18).mass('bat', [0, 56, 84, 126, 170][w], 2, 16, { block: 42, files: 7 }).mass('gargoyle', w > 2 ? 10 * (w - 2) : 0, 8, 20, { block: 10, files: 5 })) },
  { topology: 'trident', gates: 1, gold: 700, open: EARLY, walls: ['wood'], mines: ['blast'], waves: five((s, w) => s.mass('grunt', [120, 180, 240, 310, 400][w], 0, [4, 8, 12, 16, 20][w]).mass('legion', w > 1 ? 80 : 0, 4, 16, { cover: 'shields', files: 10, block: 80 }).mass('bat', w > 2 ? 56 : 0, 6, 16, { block: 42, files: 7 }).big('ogre', w > 2 ? w - 1 : 0, 8, 24, 2)) },
]

/** One of the fifty levels, on one of the three difficulties. `force` and `room` are for the tuning script, which tries other hordes. */
export function levelDef(id: number, grade: Grade = 0, force?: number, room?: number): LevelDef {
  const n = clamp(Math.round(id), 1, LEVEL_COUNT) - 1, tier = Math.floor(n / PER_TIER), index = n % PER_TIER, pace = PACE[tier], [zh, en] = TITLES[n], more = [1, HARD[n], EXTREME[n]][grade]
  const base = { id: n + 1, tier, grade, title: T(zh, en), gap: pace.gap, prep: pace.prep, bite: () => 1, callRate: 1.4 + tier * .5, waveGold: (w: number) => 30 + 6 * w }
  if (!tier) {
    // The roads of the lessons are far from full, so there the horde grows in number as much as in strength. Only flocks wait for one another at their gate, where more of them would just make the battle longer.
    const l = LESSONS[index], much = force ?? more, heads = index === 8 ? 1 + .15 * grade : much ** .4
    return {
      ...base, bounty: () => pace.bounty / heads, power: w => (1 + pace.grow * w) * (much / heads) ** .67, map: { topology: l.topology, biome: BIOMES[0][index], seed: SEEDS[0][index], mirror: l.mirror, w: 60, h: 88, gates: l.gates },
      // The commands come one at a time, in the last three lessons.
      commands: COMMANDS.slice(0, Math.max(0, index - 6)),
      gold: l.gold, open: l.open, walls: l.walls ?? [], mines: l.mines ?? [], studies: r => index === 9 && !r.id.startsWith('open-ar') && !r.id.startsWith('open-g') && r.unlocks !== 'tent',
      waves: l.waves(w => new Score(new Rng(index * 31 + w), 1, pace.gap, 0, 0, heads)),
    }
  }
  const topology = ORDER[index], gates = Math.min(tier + 1, topology === 'isles' || topology === 'trident' || topology === 'ring' ? 3 : 2)
  const usual = FORCE[n - PER_TIER], wide = ROOM[n - PER_TIER], much = force ?? usual * more, heads = Math.min(much, room ?? (grade ? Math.min(usual, wide) * crowd(more) : wide))
  const { waves, raids } = campaignWaves(tier, index, gates, heads, grade), beats = rhythm(tier, index)
  const lateness = (w: number) => clamp(w / (pace.waves - 1), 0, 1), tough = sturdy(grade, [much, heads], [usual, wide])
  return {
    ...base, map: { topology, biome: BIOMES[tier][index], seed: SEEDS[tier][index], mirror: (index + tier) % 2 === 1, gates },
    // A bigger horde pays less a head, so that every wave is worth the same whatever its size.
    bounty: (w: number) => pace.bounty / swell(heads, lateness(w)) / heft(beats[clamp(w, 0, pace.waves - 1)], lateness(w)),
    power: (w: number) => (1 + pace.grow * w) * tough(lateness(w)),
    // They make their first appearance on the medium levels, and walk one road while the towers are spread over all of them.
    ...(tier === 2 ? { boss: 1.2 - gates * .19 } : {}),
    // Ten waves are over before the specialists of the command tent could make themselves useful.
    gold: pace.gold, open: EARLY, walls: ['wood'], mines: ['blast'], studies: r => tier > 1 || r.unlocks !== 'tent', waves, raid: w => raids[w] ?? [],
  }
}

// ---- free play ---------------------------------------------------------------------------------------------------------

export const FIELDS: Text[] = [T('河湾', 'River bend'), T('双桥', 'Twin bridges'), T('岔谷', 'Forked vale'), T('石隘', 'Stone pass'), T('群岛', 'Isles'),
  T('九曲坡', 'Switchback'), T('三叉路', 'Trident'), T('侧翼', 'Open flank'), T('环湖', 'Ring lake'), T('斜河', 'Slant river')]
const FIELD_BIOMES: Biome[] = ['meadow', 'valley', 'desert', 'snow', 'meadow', 'volcano', 'valley', 'desert', 'snow', 'volcano']
/** The wave of the free mode, counted from nought, from which on the horde outgrows any defence. */
const LONG = 24
/**
 * How much stronger the runners of a battle without end are, wave by wave, than their numbers tell. The defence grows fast at first, and to keep it busy
 * each of them is worth `stout` by that wave. After it there is little left to buy and to study, while every wave is `climb` times the one before.
 */
export const siege = (w: number, stout: number, climb: number) => (1 + (stout - 1) * Math.min(1, w / LONG)) * climb ** Math.max(0, w - LONG)
/** By then the gates can hardly take in more heads, so the horde grows by its heavy ones: every wave brings more of its own kind, and every fifth is led by overlords or titans. */
function champions(s: Score, beat: Beat, w: number) {
  // Sixteen brutes push a wagon and eight a ram, and they are paid for too.
  const purse = 45 * (w - LONG + 2), e = s.end, some = (share: number, kind: FoeKind, crew = 0) => purse * share / (PRICE[kind] + crew * PRICE.brute)
  if (w % 5 === 4) { const boss = w % 10 === 4 ? 'overlord' : 'titan'; s.big(boss, Math.max(1, some(1, boss)), e * .5, e) }
  else if (beat === 'sky') s.big('airship', some(.4, 'airship'), 2, e * .8).big('drake', some(.6, 'drake'), e * .3, e)
  else if (beat === 'siege') s.engine('wagon', some(.4, 'wagon', 16), 2, e * .8, 'brute').engine('ram', some(.3, 'ram', 8), 4, e * .9, 'brute').big('catapult', some(.3, 'catapult'), e * .2, e)
  else s.big('golem', some(.6, 'golem'), e * .2, e).big('ogre', some(.4, 'ogre'), 2, e * .8, 2)
  return s.out.sort((a, c) => a.at - c.at)
}
/** Waves without end on one of the ten shapes of map, with everything open from the start. */
export function endlessDef(field: number): LevelDef {
  const index = clamp(Math.round(field), 1, FIELDS.length) - 1, topology = ORDER[index], gap = 52, rng = new Rng(index * 7717 + 99)
  const gates = topology === 'isles' || topology === 'trident' || topology === 'ring' ? 3 : 2, waves: Group[][] = [], raids: Group[][] = [], bands = new Rng(index * 5039 + 41)
  const beats = deal(99, LEAN[index], new Rng(index * 1213 + 7), (b, w) => w / 28 * 1.7 >= (SINCE[b] ?? 0), w => w % 10 === 9)
  for (let w = 0; w < 99; w++) {
    const late = Math.min(1, w / 28), tier = w < 9 ? 1 : w < 20 ? 2 : w < 40 ? 3 : 4, beat = beats[w], long = w >= LONG
    const plain = Math.min(2500, 160 + 66 * w), budget = plain * (w % 10 === 9 ? 1.2 : w % 5 === 0 ? .88 : 1) * heft(beat, late)
    const s = new Score(rng, clamp(1 + Math.floor(w / 6), 1, gates), gap, tier, armed(tier, late)), wave = compose(s, beat, budget, false, tier, late, w % 20 === 19)
    waves.push(long ? champions(s, beat, w) : wave)
    raids.push(raided(tier, w) ? foray(bands, plain * BAND[tier], tier, gap) : [])
  }
  return {
    id: 1000 + index + 1, tier: 2, title: FIELDS[index], endless: true, gap, prep: 30, bounty: () => .95, callRate: 2,
    // Once the line breaks, whole waves get through at a time. They must not end it all within a minute, or there is nothing left to be done about it.
    bite: w => 1 / (1 + .06 * Math.max(0, w - LONG)),
    power: w => (1 + .022 * w) * siege(w, 1.5, 1.07), waveGold: w => 30 + 6 * w,
    map: { topology, biome: FIELD_BIOMES[index], seed: 200 + index * 7, mirror: index % 2 === 1, gates },
    gold: 600, open: [...BUILDS], walls: [...WALLS], mines: [...MINES], studies: () => true, waves, raid: w => raids[w] ?? [],
  }
}

/** How many bands slip in between its waves. */
export const forays = (l: LevelDef) => l.waves.filter((_, w) => l.raid?.(w).length).length
/** How many runners a level sends in all. */
export const headcount = (l: LevelDef) => l.waves.reduce((s, w) => s + w.reduce((a, g) => a + g.count + (g.vehicle ? 1 : 0), 0), 0)
export const lasts = (l: LevelDef) => l.prep + l.gap * (l.waves.length - 1) + 60
