// The fifty levels. Ten lessons of about five minutes, then ten each of easy (10 min), medium (20), hard (30) and extreme (40).
// The length of a level is its number of waves times the gap between them, so more waves always means a longer, bigger battle.
import type { Biome, MapSpec, Topology } from './maps'
import { Rng, clamp } from './rng'
import { BUILDS, MINES, WALLS, type BuildKind, type Mine, type Research, type Wall } from './tech'
import type { FoeKind, Text } from './types'
import { UNITS } from './units'

/** One block of runners: when it comes after its wave starts, through which gate, and what shelters it. */
export interface Group { at: number; kind: FoeKind; count: number; files: number; gate: number; lane: number; cover?: 'shields' | 'ward'; vehicle?: 'ram' | 'wagon' }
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
  /** Gold for a foe of a wave, as a multiple of what its kind is worth. */
  bounty(wave: number): number
  waveGold(wave: number): number
  /** Gold for each second saved by calling a wave early. */
  callRate: number
  /** How hard runners that get through hit the core. */
  bite: number
  /** Free play: more waves than anyone is likely to live through. */
  endless?: boolean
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
  [21, 14, 33, 18, 5, 27, 9, 16, 24, 31],
  [41, 52, 47, 36, 58, 44, 39, 61, 55, 49],
  [72, 65, 83, 77, 69, 91, 86, 74, 88, 79],
  [103, 97, 111, 118, 106, 124, 115, 129, 121, 133],
]
/** Shape of the battle in each tier. */
const PACE = [
  { waves: 5, gap: 49, prep: 24, gold: 300, from: 40, to: 135, grow: .012, bounty: 1.2 },
  { waves: 10, gap: 56, prep: 28, gold: 380, from: 170, to: 1000, grow: .02, bounty: 1 },
  { waves: 18, gap: 64, prep: 30, gold: 420, from: 230, to: 1600, grow: .02, bounty: .9 },
  { waves: 25, gap: 70, prep: 32, gold: 480, from: 280, to: 2100, grow: .021, bounty: .85 },
  { waves: 32, gap: 73.5, prep: 34, gold: 540, from: 320, to: 2600, grow: .022, bounty: .8 },
]
/** Runners sent by each level from the eleventh on, as a multiple of what its pace says. Found by scripts/tune-horde-rush.mjs. */
export const FORCE = [
  1, 1, 1, 1, 1, 1, 0.73, 1, 1.32, 1.51,
  1, 1.15, 1, 1, 1, 1.37, 1, 1.16, 0.73, 0.83,
  1.37, 1.15, 1.3, 1.41, 1.16, 1.33, 0.94, 1.15, 1.31, 1.16,
  1.65, 1.44, 1.65, 1.49, 1.52, 1.55, 0.97, 1.45, 1.18, 0.99,
]
const EARLY: BuildKind[] = ['arrow', 'flame', 'magic', 'barracks', 'warriors', 'balloons', 'workshop', 'university']

// ---- waves -------------------------------------------------------------------------------------------------------------

type Beat = 'flood' | 'swift' | 'shield' | 'siege' | 'sky' | 'ward' | 'giant' | 'charge' | 'finale'
/** What a kind costs a wave, counted in grunts. Shields and wards are part of the price of those who walk under them. */
const PRICE: Record<FoeKind, number> = { grunt: 1, runner: .9, legion: 3, acolyte: 3, rider: 5, brute: 8, ogre: 36, golem: 150, titan: 620, ram: 34, wagon: 55, bat: 1.3, gargoyle: 7, drake: 115 }
const LIGHT = new Set<FoeKind>(['grunt', 'runner', 'bat'])

class Score {
  out: Group[] = []
  constructor(private rng: Rng, private gates: number, private gap: number, private tier: number) {}
  /** Spreads a number of bodies over blocks that come one behind the other, two abreast where the road is wide. */
  mass(kind: FoeKind, count: number, from: number, to: number, o: { block?: number; files?: number; cover?: 'shields' | 'ward'; gate?: number } = {}) {
    const def = UNITS[kind], n = Math.round(count)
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
      ...(vehicle === 'ram' ? { count: crew === 'grunt' ? 16 : 8, files: 2 } : { count: crew === 'grunt' ? 48 : 16, files: crew === 'grunt' ? 8 : 4 }),
    })
    return this
  }
  get jitter() { return this.rng.range(.94, 1.06) }
  get end() { return this.gap * .5 }
}

function compose(s: Score, beat: Beat, budget: number, last: boolean, tier: number, late: number) {
  const b = budget * s.jitter, e = s.end
  // Whatever is not light costs up to twice as much early on, when few towers can deal with it.
  const dear = 1 + clamp(1 - late / .32, 0, 1), some = (share: number, kind: FoeKind) => b * share / (PRICE[kind] * (LIGHT.has(kind) ? 1 : dear))
  switch (beat) {
    case 'flood': s.mass('grunt', some(.86, 'grunt'), 0, e).mass('runner', some(.14, 'runner'), e * .4, e * .8, { files: 6 }); break
    case 'swift': s.mass('runner', some(.5, 'runner'), 0, e * .8, { files: 10 }).mass('grunt', some(.3, 'grunt'), 4, e).mass('rider', some(.2, 'rider'), e * .3, e, { block: 24, files: 6 }); break
    case 'charge': s.mass('grunt', some(.45, 'grunt'), 0, e * .8).mass('rider', some(.55, 'rider'), e * .15, e, { block: 36, files: 6 }); break
    case 'shield': s.mass('legion', some(.55, 'legion'), 0, e * .9, { cover: 'shields', files: 10, block: 80 }).mass('grunt', some(.45, 'grunt'), 3, e); break
    case 'ward': s.mass('acolyte', some(.45, 'acolyte'), 2, e * .9, { cover: 'ward', files: 10, block: 80 }).mass('grunt', some(.55, 'grunt'), 0, e); break
    case 'siege': {
      const wagons = Math.max(1, some(.22, 'wagon')), rams = Math.max(1, some(.2, 'ram'))
      s.engine('ram', rams, 1, e * .7, tier > 2 && late > .5 ? 'brute' : 'grunt').engine('wagon', tier > 0 ? wagons : 0, 5, e * .9, 'grunt').mass('grunt', some(.42, 'grunt'), 0, e).mass('brute', some(.16, 'brute'), e * .3, e, { block: 15, files: 5 })
      break
    }
    case 'sky': {
      const heavy = tier > 1 && late > .25 ? .3 : 0, drake = tier > 2 && late > .35 || tier > 1 && late > .7 ? .22 : 0
      s.mass('bat', some(.5 - heavy * .5 - drake * .5, 'bat'), 1, e * .8, { block: 56, files: 8 }).mass('gargoyle', some(heavy, 'gargoyle'), e * .3, e, { block: 15, files: 5 }).mass('grunt', some(.5 - heavy * .4 - drake * .5, 'grunt'), 0, e)
      if (drake) s.big('drake', Math.max(1, some(drake, 'drake')), e * .4, e * .9)
      break
    }
    case 'giant': {
      const golems = tier > 1 && late > .3 || tier === 1 && late > .8 ? .3 : 0
      s.big('ogre', Math.max(1, some(.4 - golems * .6, 'ogre')), 2, e * .8, 2).mass('grunt', some(.42, 'grunt'), 0, e).mass('brute', some(.14, 'brute'), e * .2, e * .8, { block: 15, files: 5 })
      if (golems) s.big('golem', Math.max(1, some(golems, 'golem')), e * .3, e)
      break
    }
    case 'finale': {
      // A giant is paid for out of the same purse as the rest: golems until the horde can afford a titan.
      const giants = tier > 1 && !last ? .3 : 0, titans = giants ? Math.floor(some(giants, 'titan') + .35) : 0, golems = giants && !titans ? Math.round(some(giants, 'golem')) : 0
      s.mass('grunt', some(.42 - (titans || golems ? .24 : 0), 'grunt'), 0, e).mass('legion', some(.12, 'legion'), 3, e * .7, { cover: 'shields', files: 10, block: 80 })
      if (tier > 0) s.mass('acolyte', some(.08, 'acolyte'), e * .3, e * .8, { cover: 'ward', files: 10, block: 80 }).mass('rider', some(.1, 'rider'), e * .5, e, { block: 30, files: 6 })
      s.big('ogre', Math.max(1, some(.12, 'ogre')), e * .2, e * .9, 2)
      if (tier > 0) s.engine('ram', Math.max(1, some(.05, 'ram')), 3, e * .6, 'grunt').mass('bat', some(.05, 'bat'), 6, e, { block: 56, files: 8 })
      if (tier > 1) s.engine('wagon', Math.max(1, some(.05, 'wagon')), 8, e * .8, 'grunt').mass('gargoyle', some(.03, 'gargoyle'), e * .5, e, { block: 15, files: 5 })
      if (tier > 2) s.big('drake', Math.max(1, some(.05, 'drake')), e * .6, e)
      if (last && tier < 2) s.big('golem', Math.max(1, tier), e * .6, e)
      else if (last || titans) s.big('titan', last ? tier - 1 : titans, e * .5, e)
      else s.big('golem', golems, e * .4, e)
      break
    }
  }
  s.out.sort((a, c) => a.at - c.at)
  return s.out
}

/** The kinds of waves a level is dealt from, and the one each level of a tier leans towards. */
const DECK: Beat[] = ['flood', 'swift', 'sky', 'shield', 'giant', 'ward', 'charge', 'siege']
const LEAN: Beat[] = ['flood', 'siege', 'shield', 'giant', 'swift', 'ward', 'flood', 'charge', 'sky', 'finale']
/** On foot the endless bends of the last switchback would hold the horde for ever, so many come flying over them. */
const leaning = (tier: number, index: number): Beat => (tier === 4 && index === 5 ? 'sky' : LEAN[index])
/** The first wave that may bring each beat, as a share of the level. */
const SINCE: Partial<Record<Beat, number>> = { shield: .31, sky: .2, giant: .3, ward: .35, siege: .62, charge: .3, finale: .45 }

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

/** How much of a level's extra force a wave brings: none at the very start, when there is little to stop it with. */
const swell = (force: number, late: number) => 1 + (force - 1) * Math.min(1, late * 3.5)

function campaignWaves(tier: number, index: number, gates: number, force: number): Group[][] {
  const pace = PACE[tier], rng = new Rng(tier * 1009 + index * 9176 + 5), end = pace.waves - 1, out: Group[][] = []
  // Harder tiers have met everything before, so their waves mix sooner.
  const beats = deal(pace.waves, leaning(tier, index), new Rng(tier * 577 + index * 3571 + 11), (b, w) => w / end * (1 + tier * .35) >= (SINCE[b] ?? 0), w => w === end || w % 10 === 9)
  for (let w = 0; w < pace.waves; w++) {
    const late = w / end, last = w === end, beat = beats[w]
    const pulse = last ? 1.3 : w % 5 === 4 ? 1.15 : w % 5 === 0 ? .88 : 1
    const budget = (pace.from + (pace.to - pace.from) * late ** 1.12) * pulse * swell(force, late)
    // Fewer gates are open at first.
    const open = clamp(1 + Math.floor(late * (tier + 1.4) * 1.1), 1, gates)
    out.push(compose(new Score(rng, open, pace.gap, tier), beat, budget, last, tier, late))
  }
  return out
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

/** One of the fifty levels. `force` is for the tuning script, which tries other sizes of horde. */
export function levelDef(id: number, force?: number): LevelDef {
  const n = clamp(Math.round(id), 1, LEVEL_COUNT) - 1, tier = Math.floor(n / PER_TIER), index = n % PER_TIER, pace = PACE[tier], [zh, en] = TITLES[n]
  const base = {
    id: n + 1, tier, title: T(zh, en), gap: pace.gap, prep: pace.prep, bounty: () => pace.bounty, bite: 1, callRate: 1.4 + tier * .5,
    power: (w: number) => 1 + pace.grow * w, waveGold: (w: number) => 30 + 6 * w,
  }
  if (!tier) {
    const l = LESSONS[index]
    return {
      ...base, map: { topology: l.topology, biome: BIOMES[0][index], seed: SEEDS[0][index], mirror: l.mirror, w: 60, h: 88, gates: l.gates },
      gold: l.gold, open: l.open, walls: l.walls ?? [], mines: l.mines ?? [], studies: r => index === 9 && !r.id.startsWith('open-ar') && !r.id.startsWith('open-g'),
      waves: l.waves(w => new Score(new Rng(index * 31 + w), 1, pace.gap, 0)),
    }
  }
  const topology = ORDER[index], gates = Math.min(tier + 1, topology === 'isles' || topology === 'trident' || topology === 'ring' ? 3 : 2)
  const much = force ?? FORCE[n - PER_TIER]
  return {
    ...base, map: { topology, biome: BIOMES[tier][index], seed: SEEDS[tier][index], mirror: (index + tier) % 2 === 1, gates },
    // A bigger horde pays less a head, so that every wave is worth the same whatever its size.
    bounty: (w: number) => pace.bounty / swell(much, w / (pace.waves - 1)),
    gold: pace.gold, open: EARLY, walls: ['wood'], mines: ['blast'], studies: () => true, waves: campaignWaves(tier, index, gates, much),
  }
}

// ---- free play ---------------------------------------------------------------------------------------------------------

export const FIELDS: Text[] = [T('河湾', 'River bend'), T('双桥', 'Twin bridges'), T('岔谷', 'Forked vale'), T('石隘', 'Stone pass'), T('群岛', 'Isles'),
  T('九曲坡', 'Switchback'), T('三叉路', 'Trident'), T('侧翼', 'Open flank'), T('环湖', 'Ring lake'), T('斜河', 'Slant river')]
const FIELD_BIOMES: Biome[] = ['meadow', 'valley', 'desert', 'snow', 'meadow', 'volcano', 'valley', 'desert', 'snow', 'volcano']
/** Waves without end on one of the ten shapes of map, with everything open from the start. */
export function endlessDef(field: number): LevelDef {
  const index = clamp(Math.round(field), 1, FIELDS.length) - 1, topology = ORDER[index], gap = 52, rng = new Rng(index * 7717 + 99)
  const gates = topology === 'isles' || topology === 'trident' || topology === 'ring' ? 3 : 2, waves: Group[][] = []
  const beats = deal(99, LEAN[index], new Rng(index * 1213 + 7), (b, w) => w / 28 * 1.7 >= (SINCE[b] ?? 0), w => w % 10 === 9)
  for (let w = 0; w < 99; w++) {
    const late = Math.min(1, w / 28), tier = w < 9 ? 1 : w < 20 ? 2 : w < 40 ? 3 : 4, beat = beats[w]
    const budget = Math.min(2500, 160 + 66 * w) * (w % 10 === 9 ? 1.2 : w % 5 === 0 ? .88 : 1)
    waves.push(compose(new Score(rng, clamp(1 + Math.floor(w / 6), 1, gates), gap, tier), beat, budget, false, tier, late))
  }
  return {
    id: 1000 + index + 1, tier: 2, title: FIELDS[index], endless: true, gap, prep: 30, bounty: () => .95, bite: 1, callRate: 2,
    power: w => 1 + .022 * w + .0011 * Math.max(0, w - 24) ** 2, waveGold: w => 30 + 6 * w,
    map: { topology, biome: FIELD_BIOMES[index], seed: 200 + index * 7, mirror: index % 2 === 1, gates },
    gold: 600, open: [...BUILDS], walls: [...WALLS], mines: [...MINES], studies: () => true, waves,
  }
}

/** How many runners a level sends in all. */
export const headcount = (l: LevelDef) => l.waves.reduce((s, w) => s + w.reduce((a, g) => a + g.count + (g.vehicle ? 1 : 0), 0), 0)
export const lasts = (l: LevelDef) => l.prep + l.gap * (l.waves.length - 1) + 60
