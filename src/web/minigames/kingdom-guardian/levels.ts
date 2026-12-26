// The fifty levels. Ten lessons of about five minutes, then ten each of easy (10 min), medium (20), hard (30) and extreme (40).
// The length of a level is its number of waves times the gap between them, so more waves always means a longer, bigger battle.
import type { Biome, MapSpec, Topology } from './maps'
import { Rng, clamp } from './rng'
import { COMMANDS, type Command, type Stance } from './tactics'
import { BUILDS, MINES, WALLS, type BuildKind, type Mine, type Research, type Studies, type Wall } from './tech'
import type { Form } from './formations'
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
export interface Group { at: number; kind: FoeKind; count: number; files: number; gate: number; lane: number; cover?: 'shields' | 'ward'; vehicle?: 'ram' | 'wagon'; chief?: Chief; /** The formation it marches in, and whether it fights in bands of three. */ form?: Form; trio?: boolean }
export interface LevelDef {
  id: number
  tier: number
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
  /** What has been studied before the battle begins. */
  knows?: Studies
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
  { name: T('简单', 'Easy'), about: T('敌军数千，每关约 10 分钟。', 'Thousands of runners, about 10 minutes each.'), minutes: 10 },
  { name: T('中等', 'Medium'), about: T('多路并进，每关约 20 分钟。', 'Several roads at once, about 20 minutes each.'), minutes: 20 },
  { name: T('困难', 'Hard'), about: T('巨兽、战车和飞龙轮番上阵，每关约 30 分钟。', 'Giants, siege engines and drakes in turn, about 30 minutes each.'), minutes: 30 },
  { name: T('超难', 'Extreme'), about: T('数万大军的总攻，每关约 40 分钟。', 'An all-out assault by tens of thousands, about 40 minutes each.'), minutes: 40 },
]
export const PER_TIER = 10
export const LEVEL_COUNT = TIERS.length * PER_TIER

const TITLES: [string, string][] = [
  ['立营点兵', 'First Muster'], ['锥形破阵', 'The Wedge'], ['长蛇合围', 'The Long Snake'], ['飞翼张网', 'The Flying Wing'], ['却月死守', 'The Half Moon'],
  ['三才小队', 'Bands of Three'], ['兵器相克', 'Blade Against Blade'], ['城墙与巨兽', 'Walls and Giants'], ['天上来客', 'Company from Above'], ['连环妙计', 'One Feat After Another'],
  ['青禾湾', 'Greenfield Bend'], ['双桥烽火', 'Beacons at Twin Bridges'], ['鹿鸣岔谷', 'Deersong Vale'], ['石门关', 'Stonegate'], ['镜湖滩', 'Mirror Lake Flats'],
  ['九曲岭', 'Ninebend Ridge'], ['三岔驿', 'Three Roads Inn'], ['风车坡', 'Windmill Slope'], ['月牙湖', 'Crescent Lake'], ['斜阳渡', 'Sunset Ford'],
  ['驼铃湾', 'Camelbell Bend'], ['冰桥对垒', 'Standoff at the Ice Bridges'], ['红岩分水', 'Redrock Divide'], ['飞沙关', 'Flying Sand Gate'], ['百泉原', 'Hundred Springs'],
  ['松雪盘山', 'Pines in the Snow'], ['三军会师', 'Three Hosts Meet'], ['空虚侧翼', 'The Open Flank'], ['寒湖围城', 'Siege of the Cold Lake'], ['断桥河', 'Broken Bridge River'],
  ['熔流湾', 'Cinder Bend'], ['黑曜双桥', 'Obsidian Bridges'], ['裂谷鏖兵', 'Battle in the Rift'], ['铁壁关', 'Ironwall'], ['碎星原', 'Shattered Stars'],
  ['雪线盘道', 'Snowline Switchback'], ['三叉戟', 'The Trident'], ['暗翼坡', 'Darkwing Slope'], ['龙睛湖', 'Dragon\'s Eye'], ['赤水渡', 'Redwater Ford'],
  ['血月河湾', 'Blood Moon Bend'], ['千帆双渡', 'Crossing of a Thousand'], ['天堑', 'The Great Rift'], ['王都最后一关', 'Last Gate of the Capital'], ['星坠群岛', 'Starfall Isles'],
  ['九重天梯', 'Ninefold Stair'], ['三面楚歌', 'Hemmed In'], ['龙脊侧翼', 'Dragonspine Flank'], ['长夜之环', 'Ring of the Long Night'], ['王国黎明', 'Kingdom Dawn'],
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
/** Shape of the battle in each tier. */
const PACE = [
  { waves: 5, gap: 49, prep: 24, gold: 300, from: 20, to: 68, grow: .012, bounty: 2.2 },
  { waves: 10, gap: 56, prep: 28, gold: 380, from: 85, to: 500, grow: .024, bounty: 2 },
  { waves: 18, gap: 64, prep: 30, gold: 420, from: 115, to: 800, grow: .033, bounty: 1.8 },
  { waves: 25, gap: 70, prep: 32, gold: 480, from: 140, to: 1050, grow: .035, bounty: 1.7 },
  { waves: 32, gap: 73.5, prep: 34, gold: 540, from: 160, to: 1300, grow: .036, bounty: 1.6 },
]
/** The horde of each level from the eleventh on, as a multiple of what its pace says. Found by scripts/tune-kingdom-guardian.mjs. */
export const FORCE = [
  9.16, 4.1, 4.8, 4.79, 10.2, 10.28, 6.7, 6.18, 6.2, 4.33,
  3.38, 3.56, 4.52, 3.33, 4.3, 5.45, 4.32, 3.6, 2.01, 2.85,
  2.39, 2.9, 2.62, 2.62, 2.25, 2.25, 2.91, 3.01, 1.59, 2.56,
  2.31, 2.55, 2.49, 2.63, 2.17, 1.94, 2.86, 2.96, 1.97, 2.5,
]
/** How much of that comes as more heads. Beyond this they would only queue up before the gates and drag the battle out, so whatever is left makes every single runner stronger. From the same script. */
export const ROOM = [
  1.66, 3.99, 3.87, 3.39, 1.86, 1.88, 2.8, 3.99, 2.43, 4.24,
  1.39, 3.6, 2.07, 2.24, 1.65, 1.53, 2.51, 3.66, 2.06, 2.46,
  1.38, 2.3, 2.16, 2.38, 1.54, 1.19, 2.03, 2.68, 1.5, 2.1,
  1.33, 1.31, 1.56, 1.31, 1.52, 1.15, 1.67, 1.52, 1.52, 1.84,
]
/** How much stronger the runners are when a horde wants to be larger than the roads allow. */
export const stout = (force: number, heads: number, late: number) => (swell(force, late) / swell(Math.min(force, heads), late)) ** .67
const EARLY: BuildKind[] = ['arrow', 'flame', 'magic', 'barracks', 'archers', 'warriors', 'balloons', 'workshop', 'university']

// ---- waves -------------------------------------------------------------------------------------------------------------

export type Beat = 'flood' | 'swift' | 'pike' | 'powder' | 'raid' | 'shield' | 'siege' | 'sky' | 'ward' | 'grave' | 'giant' | 'charge' | 'finale'
/** What a kind costs a wave, counted in grunts. Shields and wards are part of the price of those who walk under them. */
const PRICE: Record<FoeKind, number> = {
  grunt: 1, runner: .9, pikeman: 2.2, bomber: 1.5, hurler: 3.2, berserker: 6.5, legion: 3, acolyte: 3, rider: 5, brute: 8, drummer: 9, necromancer: 17, skeleton: .8,
  ogre: 40, golem: 190, titan: 760, overlord: 640, ram: 34, wagon: 62, catapult: 56, bat: 1.3, gargoyle: 7, airship: 85, drake: 130,
}
const LIGHT = new Set<FoeKind>(['grunt', 'runner', 'bat'])
/** What each kind of the horde knows of formations, from which tier on, how many of its blocks use it, and how large they have to be for it. */
const DRILLED: Partial<Record<FoeKind, { form: Form; tier: number; share: number; least: number }[]>> = {
  rider: [{ form: 'wedge', tier: 1, share: .8, least: 5 }], berserker: [{ form: 'wedge', tier: 2, share: .7, least: 5 }], brute: [{ form: 'wedge', tier: 2, share: .5, least: 5 }],
  pikeman: [{ form: 'line', tier: 1, share: .5, least: 16 }], hurler: [{ form: 'loose', tier: 1, share: .8, least: 6 }],
  legion: [{ form: 'turtle', tier: 3, share: .5, least: 20 }], runner: [{ form: 'snake', tier: 3, share: .5, least: 18 }],
  grunt: [{ form: 'wedge', tier: 2, share: .22, least: 24 }, { form: 'vee', tier: 3, share: .24, least: 30 }],
}
const VETERANS = new Set<FoeKind>(['grunt', 'legion', 'acolyte'])

export class Score {
  out: Group[] = []
  /** `pikes` is the share of the common foot soldiers who carry them. */
  constructor(private rng: Rng, private gates: number, private gap: number, private tier: number, readonly pikes = 0) {}
  /** Spreads a number of bodies over blocks that come one behind the other, two abreast where the road is wide. */
  mass(kind: FoeKind, count: number, from: number, to: number, o: { block?: number; files?: number; cover?: 'shields' | 'ward'; gate?: number; form?: Form; trio?: boolean } = {}) {
    const def = UNITS[kind], n = Math.round(count)
    if (n < 1) return this
    const block = o.block ?? [40, 44, 48, 54, 60][this.tier], files = o.files ?? 9
    const blocks = Math.max(1, Math.round(n / block)), abreast = files * def.gapF < 9.8 && blocks > 1 && !def.air
    for (let k = 0; k < blocks; k++) {
      const size = Math.round(n * (k + 1) / blocks) - Math.round(n * k / blocks)
      const row = abreast ? k >> 1 : k, rows = abreast ? Math.ceil(blocks / 2) : blocks
      const t = from + (to - from) * (rows > 1 ? row / (rows - 1) : 0)
      const gate = o.gate ?? (abreast ? k >> 1 : k) % this.gates
      const half = files * def.gapF / 2 + .35
      this.out.push({ at: t + (abreast && k & 1 ? .15 : 0), kind, count: size, files, gate, lane: def.air ? (k % 3 - 1) * 5 : abreast ? (k & 1 ? half : -half) : 0, ...(o.cover ? { cover: o.cover } : {}), ...(o.form ? { form: o.form } : {}), ...(o.trio ? { trio: true } : {}) })
    }
    return this
  }
  big(kind: FoeKind, count: number, from: number, to: number, files = 1) {
    const n = Math.round(count)
    if (n < 1) return this
    const per = files * (files > 1 ? 2 : 1), blocks = Math.max(1, Math.ceil(n / per))
    for (let k = 0; k < blocks; k++) {
      const size = Math.min(per, n - k * per)
      this.out.push({ at: from + (to - from) * (blocks > 1 ? k / (blocks - 1) : .5), kind, count: size, files: Math.min(files, size), gate: k % this.gates, lane: 0 })
    }
    return this
  }
  engine(vehicle: 'ram' | 'wagon', count: number, from: number, to: number, crew: FoeKind) {
    const n = Math.round(count)
    for (let k = 0; k < n; k++) this.out.push({
      at: from + (to - from) * (n > 1 ? k / (n - 1) : .5), kind: crew, gate: k % this.gates, lane: 0, vehicle,
      ...(vehicle === 'ram' ? { count: crew === 'grunt' ? 12 : 6, files: 2 } : { count: crew === 'grunt' ? 28 : 10, files: crew === 'grunt' ? 7 : 4 }),
    })
    return this
  }
  /** The horde learns as well: from the second tier on some of its blocks come in a formation of their own, and each of those has its answer. Veterans fight in bands of three. */
  drill(tier: number, late: number) {
    this.out.forEach((g, k) => {
      if (g.vehicle || g.form || late < .12) return
      const way = DRILLED[g.kind]?.find(d => tier >= d.tier && g.count >= d.least && this.rng.next() < d.share * (.5 + late * .5))
      if (way) { g.form = way.form; if (way.form !== 'loose' && way.form !== 'turtle') { g.lane = 0; g.at += k & 1 ? 1.4 : 0 } }
      if (tier > 2 && late > .35 && VETERANS.has(g.kind) && this.rng.next() < (tier - 2) * .2) g.trio = true
    })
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
  const foot = (share: number, from: number, to: number) => { if (s.pikes) s.mass('pikeman', some(share * s.pikes, 'pikeman'), from, (from + to) / 2, { files: 9, block: 36 }); return s.mass('grunt', some(share * (1 - s.pikes), 'grunt'), from, to) }
  // Drummers walk in the middle of the others, one at a time.
  const drums = (share: number) => { if (tier > 0 && late > .3) s.mass('drummer', Math.max(1, some(share, 'drummer')), e * .15, e * .85, { files: 1, block: 1 }) }
  switch (beat) {
    case 'flood': foot(.8, 0, e).mass('runner', some(.14, 'runner'), e * .4, e * .8, { files: 6 }); drums(.06); break
    // Point beside point, with axes flying over their heads.
    case 'pike': s.mass('pikeman', some(.62, 'pikeman'), 0, e * .85, { files: 9, block: 36 }).mass('grunt', some(.24, 'grunt'), 3, e).mass('hurler', some(.14, 'hurler'), e * .3, e * .9, { files: 6, block: 12 }); break
    case 'powder': foot(.56, 0, e).mass('bomber', some(.32, 'bomber'), 2, e * .9, { files: 5, block: 14 }).mass('runner', some(.12, 'runner'), e * .4, e, { files: 6 }); break
    // Axes open a gap, and the berserkers run through it.
    case 'raid': s.mass('hurler', some(.3, 'hurler'), 0, e * .8, { files: 7, block: 14 }).mass('grunt', some(.4, 'grunt'), 2, e).mass('berserker', some(.25, 'berserker'), e * .3, e, { files: 4, block: 9 }); drums(.05); break
    case 'grave': foot(.5, 0, e).mass('necromancer', some(.26, 'necromancer'), 3, e * .8, { files: 3, block: 3 }).mass('legion', some(.24, 'legion'), 4, e * .9, { cover: 'shields', files: 10, block: 44 }); break
    case 'swift': s.mass('runner', some(.5, 'runner'), 0, e * .8, { files: 10 }).mass('grunt', some(.3, 'grunt'), 4, e).mass('rider', some(.2, 'rider'), e * .3, e, { block: 10, files: 5 }); break
    case 'charge': foot(.42, 0, e * .8).mass('rider', some(.52, 'rider'), e * .15, e, { block: 12, files: 5 }); drums(.06); break
    case 'shield': s.mass('legion', some(.55, 'legion'), 0, e * .9, { cover: 'shields', files: 10, block: 44 }).mass('grunt', some(.45, 'grunt'), 3, e); break
    case 'ward': s.mass('acolyte', some(.45, 'acolyte'), 2, e * .9, { cover: 'ward', files: 10, block: 44 }); foot(.55, 0, e); break
    case 'siege': {
      const wagons = Math.max(1, some(.22, 'wagon')), rams = Math.max(1, some(.2, 'ram'))
      s.engine('ram', rams, 1, e * .7, tier > 2 && late > .5 ? 'brute' : 'grunt').engine('wagon', tier > 0 ? wagons : 0, 5, e * .9, 'grunt').mass('grunt', some(.36, 'grunt'), 0, e).mass('brute', some(.1, 'brute'), e * .3, e, { block: 6, files: 3 })
      s.big('catapult', Math.max(1, some(.14, 'catapult')), e * .2, e * .9)
      break
    }
    case 'sky': {
      const heavy = tier > 1 && late > .25 ? .26 : 0, drake = tier > 2 && late > .35 || tier > 1 && late > .7 ? .2 : 0, ships = tier > 1 && late > .15 || tier === 1 && late > .6 ? .16 : 0, less = (heavy + drake + ships) / 2
      s.mass('bat', some(.5 - less, 'bat'), 1, e * .8, { block: 28, files: 7 }).mass('gargoyle', some(heavy, 'gargoyle'), e * .3, e, { block: 8, files: 4 }).mass('grunt', some(.5 - less, 'grunt'), 0, e)
      if (ships) s.big('airship', Math.max(1, some(ships, 'airship')), 4, e * .9)
      if (drake) s.big('drake', Math.max(1, some(drake, 'drake')), e * .4, e * .9)
      break
    }
    case 'giant': {
      const golems = tier > 1 && late > .3 || tier === 1 && late > .8 ? .3 : 0
      s.big('ogre', Math.max(1, some(.4 - golems * .6, 'ogre')), 2, e * .8, 2)
      foot(.42, 0, e).mass('brute', some(.14, 'brute'), e * .2, e * .8, { block: 6, files: 3 })
      if (golems) s.big('golem', Math.max(1, some(golems, 'golem')), e * .3, e)
      break
    }
    case 'finale': {
      // A giant is paid for out of the same purse as the rest: golems until the horde can afford a titan.
      const boss = flames ? 'overlord' : 'titan', giants = tier > 1 && !last ? .3 : 0, titans = giants ? Math.floor(some(giants, boss) + .35) : 0, golems = giants && !titans ? Math.round(some(giants, 'golem')) : 0
      foot(.42 - (titans || golems ? .24 : 0), 0, e).mass('legion', some(.12, 'legion'), 3, e * .7, { cover: 'shields', files: 10, block: 44 })
      if (tier > 0) s.mass('acolyte', some(.08, 'acolyte'), e * .3, e * .8, { cover: 'ward', files: 10, block: 44 }).mass('rider', some(.1, 'rider'), e * .5, e, { block: 12, files: 5 })
      s.big('ogre', Math.max(1, some(.12, 'ogre')), e * .2, e * .9, 2)
      if (tier > 0) s.engine('ram', Math.max(1, some(.05, 'ram')), 3, e * .6, 'grunt').mass('bat', some(.05, 'bat'), 6, e, { block: 28, files: 7 })
      if (tier > 1) s.engine('wagon', Math.max(1, some(.05, 'wagon')), 8, e * .8, 'grunt').mass('gargoyle', some(.03, 'gargoyle'), e * .5, e, { block: 8, files: 4 })
      if (tier > 2) s.big('drake', Math.max(1, some(.05, 'drake')), e * .6, e)
      if (last && tier < 2) s.big('golem', Math.max(1, tier), e * .6, e)
      else if (last) s.big(boss, 1, e * .5, e * .5).big('titan', tier - 2, e * .7, e)
      else if (titans) s.big(boss, titans, e * .5, e)
      else s.big('golem', golems, e * .4, e)
      break
    }
  }
  s.drill(tier, late)
  s.out.sort((a, c) => a.at - c.at)
  return s.out
}

/** What the swift kinds cost when they come alone and where nobody expects them: whoever flies over the lines or blows them up is worth more then, and whoever only runs is worth less. */
const SWIFT = { runner: .6, rider: 4, berserker: 7, bomber: 1.9, gargoyle: 12 }
/** A band on swift feet that slips in between two waves, all of it within a few seconds. `purse` is counted in grunts, like the budget of a wave. Without `wings` of their own the defenders are not raided from the sky. */
export function foray(rng: Rng, purse: number, tier: number, gap: number, wings = true): Group[] {
  const bands: [kind: keyof typeof SWIFT, files: number, block: number][] = [['runner', 8, 28], ['rider', 5, 10], ...(tier > 1 ? [['berserker', 3, 8], ['bomber', 5, 14]] as [keyof typeof SWIFT, number, number][] : []), ...(tier > 2 && wings ? [['gargoyle', 4, 7]] as [keyof typeof SWIFT, number, number][] : [])]
  const [kind, files, block] = rng.pick(bands), n = Math.max(tier * 2 + 2, Math.round(purse / SWIFT[kind])), blocks = Math.ceil(n / block), at = gap * rng.range(.5, .66)
  return Array.from({ length: blocks }, (_, k) => ({ at: at + Math.min(3.6, k * .4), kind, count: Math.round(n * (k + 1) / blocks) - Math.round(n * k / blocks), files, gate: 0, lane: 0 }))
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
/** Whether a band slips in after a wave, counted from nought. The harder the tier, the fewer waves go by without one. */
export const raided = (tier: number, w: number) => tier === 1 ? w === 4 || w === 7 : tier === 2 ? w > 3 && w % 2 === 0 : tier === 3 ? w > 2 && (w % 2 === 1 || w > 13) : tier === 4 && w > 2 && (w % 2 === 1 || w > 9)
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
function campaignWaves(tier: number, index: number, gates: number, force: number): { waves: Group[][]; raids: Group[][] } {
  const pace = PACE[tier], rng = new Rng(tier * 1009 + index * 9176 + 5), end = pace.waves - 1, out: Group[][] = [], bands = new Rng(tier * 419 + index * 2741 + 3), raids: Group[][] = [], beats = rhythm(tier, index)
  for (let w = 0; w < pace.waves; w++) {
    const late = w / end, last = w === end, beat = beats[w]
    const plain = (pace.from + (pace.to - pace.from) * late ** 1.12) * swell(force, late), budget = plain * (last ? 1.3 : PULSE[tier > 1 ? 1 : 0][w % 5]) * heft(beat, late)
    // Fewer gates are open at first.
    const open = clamp(1 + Math.floor(late * (tier + 1.4) * 1.1), 1, gates)
    out.push(compose(new Score(rng, open, pace.gap, tier, armed(tier, late)), beat, budget, last, tier, late, (index + (last ? 0 : w)) % 2 === 1))
    raids.push(!last && raided(tier, w) ? foray(bands, plain * BAND[tier], tier, pace.gap) : [])
  }
  return { waves: out, raids }
}

// ---- lessons -----------------------------------------------------------------------------------------------------------

interface Lesson { topology: Topology; gates: number; mirror?: boolean; gold: number; open: BuildKind[]; walls?: Wall[]; mines?: Mine[]; knows?: Studies; commands: Command[]; waves(s: (w: number) => Score): Group[][] }
const five = (make: (s: Score, w: number) => Score) => (s: (w: number) => Score) => [0, 1, 2, 3, 4].map(w => make(s(w), w).out.sort((a, b) => a.at - b.at))
/** Block after block of so many heads, with room between them to do something about each. */
const SQUARE = { files: 9, block: 40 }
/** One formation at a time, then bands of three and what weapon answers which, then everything else a battle has. */
const LESSONS: Lesson[] = [
  { topology: 'bend', gates: 1, gold: 330, open: ['barracks', 'arrow'], commands: [], waves: five((s, w) => s.mass('grunt', [22, 40, 64, 92, 130][w], 0, [1, 5, 9, 13, 17][w], SQUARE).mass('runner', w > 2 ? 18 * (w - 2) : 0, 8, 16)) },
  { topology: 'isles', gates: 1, gold: 420, open: ['barracks', 'arrow', 'warriors'], commands: ['wedge'], waves: five((s, w) => s.mass('grunt', [40, 72, 100, 120, 160][w], 0, [1, 8, 12, 14, 18][w], SQUARE).mass('legion', w > 2 ? 40 * (w - 2) : 0, 7, 20, { cover: 'shields', files: 10, block: 40 })) },
  { topology: 'ring', gates: 1, gold: 460, open: ['barracks', 'arrow', 'warriors'], commands: ['wedge', 'snake'], waves: five((s, w) => s.mass('pikeman', [30, 34, 60, 72, 105][w], 0, [1, 2, 14, 16, 18][w], { files: 9, block: 36 }).mass('grunt', [0, 30, 40, 60, 90][w], 8, 20, SQUARE)) },
  { topology: 'isles', gates: 1, mirror: true, gold: 460, open: ['barracks', 'arrow', 'warriors'], commands: ['wedge', 'snake', 'vee'], waves: five((s, w) => s.mass('grunt', [60, 90, 130, 170, 230][w], 0, [3, 8, 12, 16, 20][w], SQUARE).mass('runner', 22 * w, 5, 18, { files: 8, block: 34 })) },
  { topology: 'pass', gates: 1, gold: 480, open: ['barracks', 'arrow', 'warriors', 'flame'], commands: ['wedge', 'snake', 'vee', 'moon'], waves: five((s, w) => s.mass('rider', [5, 9, 14, 20, 30][w], 2, [3, 6, 12, 16, 20][w], { files: 5, block: 11, form: w > 1 ? 'wedge' : undefined }).mass('grunt', [36, 56, 80, 110, 150][w], 4, 20, SQUARE)) },
  { topology: 'bridge', gates: 1, gold: 500, open: ['barracks', 'arrow', 'warriors', 'cannon'], commands: ['wedge', 'snake', 'vee', 'moon'], knows: { 'tac-trio': 1 }, waves: five((s, w) => s.mass('brute', [2, 3, 5, 8, 12][w], 1, [2, 6, 12, 16, 20][w], { files: 3, block: 4 }).mass('grunt', [36, 56, 80, 110, 150][w], 4, 20, SQUARE)) },
  { topology: 'fork', gates: 1, gold: 640, open: ['barracks', 'archers', 'warriors', 'knights', 'arrow'], commands: ['wedge', 'snake', 'vee', 'moon'], knows: { 'tac-trio': 1 }, waves: five((s, w) => s.mass('pikeman', [40, 0, 0, 0, 60][w], 0, 12, { files: 9, block: 36, form: 'line' }).mass('hurler', [0, 16, 0, 0, 20][w], 3, 16, { files: 8, block: 10, form: 'loose' }).mass('rider', [0, 0, 16, 0, 16][w], 2, 16, { files: 5, block: 10, form: 'wedge' }).mass('legion', [0, 0, 0, 80, 60][w], 2, 18, { cover: 'shields', files: 10, block: 40 }).mass('grunt', [20, 50, 60, 60, 90][w], 6, 20, SQUARE)) },
  { topology: 'river', gates: 1, gold: 620, open: ['barracks', 'arrow', 'cannon', 'bomb', 'mechs'], walls: ['wood', 'stone'], mines: ['blast'], commands: ['wedge', 'snake', 'vee', 'moon'], knows: { 'tac-hold': 1 }, waves: five((s, w) => s.mass('grunt', [40, 56, 70, 90, 120][w], 0, 20, SQUARE).big('ogre', w, 4, 20).engine('ram', [0, 0, 1, 1, 2][w], 6, 20, 'grunt').engine('wagon', w > 3 ? 1 : 0, 16, 16, 'grunt')) },
  { topology: 'isles', gates: 1, mirror: true, gold: 560, open: ['arrow', 'magic', 'barracks', 'archers', 'eagles', 'holy'], walls: ['wood'], commands: ['wedge', 'snake', 'vee', 'moon', 'focus'], knows: { 'tac-hold': 1 }, waves: five((s, w) => s.mass('grunt', [40, 56, 66, 80, 100][w], 0, 18, SQUARE).mass('bat', [0, 28, 42, 63, 85][w], 2, 16, { block: 21, files: 7 }).mass('gargoyle', w > 2 ? 5 * (w - 2) : 0, 8, 20, { block: 5, files: 5 })) },
  { topology: 'trident', gates: 1, gold: 760, open: EARLY, walls: ['wood'], mines: ['blast'], commands: [...COMMANDS], knows: { 'tac-trio': 1, 'tac-hold': 1, 'tac-flank': 1 }, waves: five((s, w) => s.mass('grunt', [60, 90, 120, 155, 200][w], 0, [4, 8, 12, 16, 20][w], SQUARE).mass('pikeman', w > 0 ? 24 + 8 * w : 0, 6, 18, { files: 9, block: 36, form: 'line' }).mass('legion', w > 1 ? 40 : 0, 4, 16, { cover: 'shields', files: 10, block: 40 }).mass('rider', w > 2 ? 6 * (w - 1) : 0, 8, 20, { files: 5, block: 10, form: 'wedge' }).big('ogre', w > 2 ? w - 2 : 0, 10, 24, 2)) },
]

/** One of the fifty levels. `force` and `room` are for the tuning script, which tries other hordes. */
export function levelDef(id: number, force?: number, room?: number): LevelDef {
  const n = clamp(Math.round(id), 1, LEVEL_COUNT) - 1, tier = Math.floor(n / PER_TIER), index = n % PER_TIER, pace = PACE[tier], [zh, en] = TITLES[n]
  const base = {
    id: n + 1, tier, title: T(zh, en), gap: pace.gap, prep: pace.prep, bounty: () => pace.bounty, bite: () => 1.8, callRate: 1.4 + tier * .5,
    power: (w: number) => 1 + pace.grow * w, waveGold: (w: number) => 30 + 6 * w,
  }
  if (!tier) {
    const l = LESSONS[index]
    return {
      ...base, map: { topology: l.topology, biome: BIOMES[0][index], seed: SEEDS[0][index], mirror: l.mirror, w: 60, h: 88, gates: l.gates },
      commands: l.commands, knows: l.knows,
      gold: l.gold, open: l.open, walls: l.walls ?? [], mines: l.mines ?? [], studies: r => index === 9 && !r.id.startsWith('open-ar') && !r.id.startsWith('open-g'),
      waves: l.waves(w => new Score(new Rng(index * 31 + w), 1, pace.gap, 0)),
    }
  }
  const topology = ORDER[index], gates = Math.min(tier + 1, topology === 'isles' || topology === 'trident' || topology === 'ring' ? 3 : 2)
  const much = force ?? FORCE[n - PER_TIER], heads = Math.min(much, room ?? ROOM[n - PER_TIER]), { waves, raids } = campaignWaves(tier, index, gates, heads), beats = rhythm(tier, index)
  const lateness = (w: number) => clamp(w / (pace.waves - 1), 0, 1)
  return {
    ...base, map: { topology, biome: BIOMES[tier][index], seed: SEEDS[tier][index], mirror: (index + tier) % 2 === 1, gates },
    // A bigger horde pays less a head, so that every wave is worth the same whatever its size.
    bounty: (w: number) => pace.bounty / swell(heads, lateness(w)) / heft(beats[clamp(w, 0, pace.waves - 1)], lateness(w)),
    power: (w: number) => (1 + pace.grow * w) * stout(much, heads, lateness(w)),
    // They make their first appearance on the medium levels, and walk one road while the towers are spread over all of them.
    ...(tier === 2 ? { boss: 1.2 - gates * .19 } : {}),
    gold: pace.gold, open: EARLY, walls: ['wood'], mines: ['blast'], studies: () => true, waves, raid: w => raids[w] ?? [],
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
  // Ten brutes push a wagon and six a ram, and they are paid for too.
  const purse = 24 * (w - LONG + 2), e = s.end, some = (share: number, kind: FoeKind, crew = 0) => purse * share / (PRICE[kind] + crew * PRICE.brute)
  if (w % 5 === 4) { const boss = w % 10 === 4 ? 'overlord' : 'titan'; s.big(boss, Math.max(1, some(1, boss)), e * .5, e) }
  else if (beat === 'sky') s.big('airship', some(.4, 'airship'), 2, e * .8).big('drake', some(.6, 'drake'), e * .3, e)
  else if (beat === 'siege') s.engine('wagon', some(.4, 'wagon', 10), 2, e * .8, 'brute').engine('ram', some(.3, 'ram', 6), 4, e * .9, 'brute').big('catapult', some(.3, 'catapult'), e * .2, e)
  else s.big('golem', some(.6, 'golem'), e * .2, e).big('ogre', some(.4, 'ogre'), 2, e * .8, 2)
  return s.out.sort((a, c) => a.at - c.at)
}
/** How the war without end grows: how many times over the horde comes from wave `ripe` on, at most how many grunts' worth of it at once, and how much stronger each of them is by wave LONG and with every wave after it. Tried out by scripts/tune-kingdom-guardian.mjs free. */
export const WILD = { heads: 3, ripe: 14, most: 1900, grow: .022, stout: 2.6, climb: 1.06 }
const swarm = (w: number) => 1 + (WILD.heads - 1) * Math.min(1, w / WILD.ripe)
/** Waves without end on one of the ten shapes of map, with everything open from the start. */
export function endlessDef(field: number): LevelDef {
  const index = clamp(Math.round(field), 1, FIELDS.length) - 1, topology = ORDER[index], gap = 52, rng = new Rng(index * 7717 + 99)
  const gates = topology === 'isles' || topology === 'trident' || topology === 'ring' ? 3 : 2, waves: Group[][] = [], raids: Group[][] = [], bands = new Rng(index * 5039 + 41)
  const beats = deal(99, LEAN[index], new Rng(index * 1213 + 7), (b, w) => w / 28 * 1.7 >= (SINCE[b] ?? 0), w => w % 10 === 9)
  for (let w = 0; w < 99; w++) {
    const late = Math.min(1, w / 28), tier = w < 9 ? 1 : w < 20 ? 2 : w < 40 ? 3 : 4, beat = beats[w], long = w >= LONG
    const plain = Math.min(WILD.most, (80 + 33 * w) * swarm(w)), budget = plain * (w % 10 === 9 ? 1.2 : w % 5 === 0 ? .88 : 1) * heft(beat, late)
    const s = new Score(rng, clamp(1 + Math.floor(w / 6), 1, gates), gap, tier, armed(tier, late)), wave = compose(s, beat, budget, false, tier, late, w % 20 === 19)
    waves.push(long ? champions(s, beat, w) : wave)
    raids.push(raided(tier, w) ? foray(bands, plain * BAND[tier], tier, gap) : [])
  }
  return {
    // A bigger horde pays less a head, so there is as much gold as there would be without it.
    id: 1000 + index + 1, tier: 2, title: FIELDS[index], endless: true, gap, prep: 30, bounty: w => 1.9 / swarm(w), callRate: 2,
    // Once the line breaks, whole waves get through at a time. They must not end it all within a minute, or there is nothing left to be done about it.
    bite: w => 1.8 / (1 + .06 * Math.max(0, w - LONG)),
    power: w => (1 + WILD.grow * w) * siege(w, WILD.stout, WILD.climb), waveGold: w => 30 + 6 * w,
    map: { topology, biome: FIELD_BIOMES[index], seed: 200 + index * 7, mirror: index % 2 === 1, gates },
    gold: 600, open: [...BUILDS], walls: [...WALLS], mines: [...MINES], studies: () => true, waves, raid: w => raids[w] ?? [],
  }
}

/** How many runners a level sends in all. */
export const headcount = (l: LevelDef) => l.waves.reduce((s, w) => s + w.reduce((a, g) => a + g.count + (g.vehicle ? 1 : 0), 0), 0)
export const lasts = (l: LevelDef) => l.prep + l.gap * (l.waves.length - 1) + 60
