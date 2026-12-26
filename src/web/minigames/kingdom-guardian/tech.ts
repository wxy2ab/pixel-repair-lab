// Everything the defenders can build, how it grows, and what the two labs can study.
// Buildings climb four plain levels, pick one of two callings on the fifth, and then train that calling's skills.
import type { Stance } from './tactics'
import type { AllyKind, DamageType, Text } from './types'
import { UNITS } from './units'

const T = (zh: string, en: string): Text => ({ zh, en })

export const TOWERS = ['arrow', 'flame', 'magic', 'cannon', 'bomb', 'holy'] as const
export const CAMPS = ['barracks', 'archers', 'warriors', 'knights', 'mechs', 'spellblades', 'arcknights', 'balloons', 'eagles', 'griffins'] as const
export const LABS = ['workshop', 'university'] as const
export type TowerKind = (typeof TOWERS)[number]
export type CampKind = (typeof CAMPS)[number]
export type LabKind = (typeof LABS)[number]
export type BuildKind = TowerKind | CampKind | LabKind
export const BUILDS: readonly BuildKind[] = [...TOWERS, ...CAMPS, ...LABS]
export const isTower = (k: BuildKind): k is TowerKind => (TOWERS as readonly string[]).includes(k)
export const isCamp = (k: BuildKind): k is CampKind => (CAMPS as readonly string[]).includes(k)
export const isLab = (k: BuildKind): k is LabKind => (LABS as readonly string[]).includes(k)

/** How a tower delivers its harm. */
export type Style = 'volley' | 'cone' | 'chain' | 'ball' | 'lob' | 'beam' | 'pulse' | 'grape' | 'aura'
export interface TowerStats {
  /** Snapshot retained by flying shots, even when the building changes or is sold. */
  tower?: TowerKind
  level?: number
  spec?: number
  style: Style
  type: DamageType
  range: number
  min: number
  reload: number
  dmg: number
  /** Arrows in a volley, links in a bolt, pellets in a blast, bombs in a throw, bodies a flame can reach. */
  shots: number
  splash: number
  ground: boolean
  air: boolean
  slow: number
  slowT: number
  burn: number
  burnT: number
  stun: number
  push: number
  pierce: number
  vsBig: number
  vsCover: number
  vsWard: number
  vsAir: number
  /** Seconds a struck body takes a quarter more harm. */
  weak: number
  /** Burning ground left behind: seconds, and harm per second. */
  pool: number
  poolDmg: number
  /** Half the opening of a cone, in radians. */
  arc: number
  /** Smaller bombs thrown out by the first. */
  shards: number
  /** What troops near the tower gain. */
  auraAtk: number
  auraHp: number
  auraBack: number
}
export interface CampStats {
  unit: AllyKind
  batch: number
  interval: number
  /** Troops that may wait at the camp for a target. */
  cap: number
  hp: number
  atk: number
  speed: number
  /** Extra harm of a fresh runner's first blow. */
  charge: number
  /** Share of its strength a runner shrugs off once. */
  guard: number
  /** Blast when it falls. */
  burst: number
  burstR: number
  vsBig: number
  vsCover: number
  /** Chance that the fallen turn up in the next batch. */
  back: number
  /** How much a struck enemy is slowed. */
  slow: number
  /** More enemies hurt by each blow. */
  sweep: number
  /** Archers: how far they shoot, seconds between two volleys, how many bodies an arrow goes through, and what it sets on fire. */
  range: number
  reload: number
  pierce: number
  burn: number
}

export interface Skill<S> { name: Text; about: Text; apply(s: S, rank: number): void }
export interface Calling<S> { name: Text; about: Text; apply(s: S): void; skills: Skill<S>[] }
export interface Plan<S> {
  name: Text
  about: Text
  cost: number
  hp: number
  /** Footprint in metres. */
  size: number
  /** Colour of its banner and buttons. */
  tint: string
  base(level: number): S
  callings: [Calling<S>, Calling<S>]
}

export const MAX_LEVEL = 5
export const SKILL_RANKS = 3

const tower = (o: Partial<TowerStats> & Pick<TowerStats, 'style' | 'type' | 'range' | 'reload' | 'dmg' | 'shots'>): TowerStats => ({
  min: 0, splash: 0, ground: true, air: false, slow: 0, slowT: 0, burn: 0, burnT: 0, stun: 0, push: 0, pierce: 0, vsBig: 1, vsCover: 1, vsWard: 1, vsAir: 1,
  weak: 0, pool: 0, poolDmg: 0, arc: 0, shards: 0, auraAtk: 0, auraHp: 0, auraBack: 0, ...o,
})
const at = (level: number, ...v: number[]) => v[Math.min(v.length, level) - 1]

export const TOWER_PLANS: Record<TowerKind, Plan<TowerStats>> = {
  arrow: {
    name: T('箭塔', 'Arrow tower'), about: T('一轮齐射打好几个目标，地面和天上都能打。', 'Each volley picks several targets, on the ground or in the air.'),
    cost: 70, hp: 260, size: 3, tint: '#4f9bff',
    base: l => tower({ style: 'volley', type: 'pierce', range: at(l, 12.5, 13, 13.5, 14, 14), reload: at(l, 1, .94, .88, .82, .82), dmg: at(l, 11, 12.5, 14.5, 17, 18), shots: at(l, 5, 6, 8, 10, 10), air: true }),
    callings: [
      { name: T('连弩塔', 'Repeater'), about: T('箭矢更多更密，专治成群的小兵。', 'More bolts, faster: the answer to crowds.'), apply: s => { s.shots += 5; s.reload *= .82 },
        skills: [
          { name: T('箭雨', 'Arrow storm'), about: T('每级每轮多射 3 支箭', '3 more bolts a volley per rank'), apply: (s, r) => { s.shots += 3 * r } },
          { name: T('穿身箭', 'Piercing bolts'), about: T('每级让箭多穿过 1 个敌人', 'Bolts pass through 1 more enemy per rank'), apply: (s, r) => { s.pierce += r } },
          { name: T('快速上弦', 'Quick winding'), about: T('每级装填快 9%', 'Reloads 9% faster per rank'), apply: (s, r) => { s.reload *= .91 ** r } },
          { name: T('火箭头', 'Fire heads'), about: T('每级附带每秒 5 点燃烧，持续 2 秒', 'Burns for 5 a second per rank, for 2 seconds'), apply: (s, r) => { s.burn += 5 * r; s.burnT = 2 } },
        ] },
      { name: T('神射塔', 'Longbow'), about: T('射程更远，箭更重，专打巨兽和飞兵。', 'Longer reach and heavier arrows for giants and flyers.'), apply: s => { s.range += 3.5; s.dmg *= 2; s.shots -= 2; s.vsBig += .4; s.vsAir += .3 },
        skills: [
          { name: T('鹰眼', 'Eagle eye'), about: T('每级射程加 1.6 米', '1.6 m more reach per rank'), apply: (s, r) => { s.range += 1.6 * r } },
          { name: T('巨兽猎手', 'Giant slayer'), about: T('每级对大型单位伤害加 45%', '45% more harm to giants per rank'), apply: (s, r) => { s.vsBig += .45 * r } },
          { name: T('破盾重箭', 'Shield splitter'), about: T('每级对盾阵、护盾、战车伤害加 60%', '60% more harm to shields, wards and vehicles per rank'), apply: (s, r) => { s.vsCover += .6 * r } },
          { name: T('猎空', 'Sky hunter'), about: T('每级对飞行单位伤害加 45%', '45% more harm to flyers per rank'), apply: (s, r) => { s.vsAir += .45 * r } },
        ] },
    ],
  },
  flame: {
    name: T('火焰塔', 'Flame tower'), about: T('近距离喷出大片火焰，跑过火里的敌人会一直烧。', 'Sweeps a cone of fire at close range. Whoever runs through keeps burning.'),
    cost: 90, hp: 320, size: 3, tint: '#ff8a3c',
    base: l => tower({ style: 'cone', type: 'fire', range: at(l, 6.4, 6.8, 7.2, 7.6, 7.8), reload: .2, dmg: at(l, 1.7, 2.2, 2.8, 3.6, 3.9), shots: at(l, 20, 25, 30, 36, 40), arc: .62, burn: at(l, 3, 4, 5, 7, 8), burnT: 1.6 }),
    callings: [
      { name: T('龙息塔', 'Dragon breath'), about: T('火焰更长，还能烧到低飞的敌人。', 'A longer tongue of fire that also reaches flyers.'), apply: s => { s.range += 2.2; s.shots += 14; s.air = true },
        skills: [
          { name: T('长焰', 'Long flame'), about: T('每级射程加 0.9 米', '0.9 m more reach per rank'), apply: (s, r) => { s.range += .9 * r } },
          { name: T('白炽', 'White heat'), about: T('每级火焰伤害加 22%', '22% more fire per rank'), apply: (s, r) => { s.dmg *= 1 + .22 * r } },
          { name: T('龙威', 'Dread'), about: T('每级让火中的敌人慢 9%', 'Enemies in the fire run 9% slower per rank'), apply: (s, r) => { s.slow += .09 * r; s.slowT = .6 } },
          { name: T('不灭之火', 'Undying fire'), about: T('每级燃烧伤害加 4，多烧 0.6 秒', 'Burns 4 harder and 0.6 s longer per rank'), apply: (s, r) => { s.burn += 4 * r; s.burnT += .6 * r } },
        ] },
      { name: T('熔火塔', 'Magma pot'), about: T('远远抛出油火罐，在地上留下一片火海。', 'Lobs pots of burning oil that leave the road ablaze.'),
        apply: s => { s.style = 'lob'; s.range = 13; s.min = 2; s.reload = 2.6; s.dmg = 16; s.shots = 1; s.splash = 2.4; s.pool = 4; s.poolDmg = 13; s.arc = 0 },
        skills: [
          { name: T('大油罐', 'Bigger pots'), about: T('每级火海半径加 0.45 米', 'The fire spreads 0.45 m wider per rank'), apply: (s, r) => { s.splash += .45 * r } },
          { name: T('久燃', 'Slow burn'), about: T('每级火海多烧 1.3 秒', 'The ground burns 1.3 s longer per rank'), apply: (s, r) => { s.pool += 1.3 * r } },
          { name: T('焦油', 'Tar'), about: T('每级让火海里的敌人慢 12%', 'Enemies in the fire run 12% slower per rank'), apply: (s, r) => { s.slow += .12 * r; s.slowT = .5 } },
          { name: T('熔铁', 'Molten iron'), about: T('每级对盾阵、护盾、战车伤害加 55%', '55% more harm to shields, wards and vehicles per rank'), apply: (s, r) => { s.vsCover += .55 * r } },
          { name: T('双罐齐抛', 'Twin throw'), about: T('每级投掷间隔缩短 11%', 'Throws 11% more often per rank'), apply: (s, r) => { s.reload *= .89 ** r } },
        ] },
    ],
  },
  magic: {
    name: T('魔法塔', 'Magic tower'), about: T('奥术闪电在敌群里跳跃，擅长打穿魔法护盾。', 'Arcane lightning leaps through the crowd. Good against wards.'),
    cost: 110, hp: 260, size: 3, tint: '#a566ff',
    base: l => tower({ style: 'chain', type: 'magic', range: at(l, 11, 11.4, 11.8, 12.4, 12.6), reload: at(l, 1.2, 1.12, 1.05, .98, .95), dmg: at(l, 13, 16, 20, 25, 27), shots: at(l, 8, 10, 12, 14, 15), air: true, vsWard: 1.6 }),
    callings: [
      { name: T('雷链塔', 'Storm chain'), about: T('闪电跳得更多更狠。', 'More leaps, and harder ones.'), apply: s => { s.shots += 8; s.dmg *= 1.25 },
        skills: [
          { name: T('连锁', 'Long chain'), about: T('每级多跳 5 个敌人', '5 more leaps per rank'), apply: (s, r) => { s.shots += 5 * r } },
          { name: T('过载', 'Overload'), about: T('每级伤害加 20%', '20% more harm per rank'), apply: (s, r) => { s.dmg *= 1 + .2 * r } },
          { name: T('破法', 'Spellbreaker'), about: T('每级对魔法护盾伤害加 80%', '80% more harm to wards per rank'), apply: (s, r) => { s.vsWard += .8 * r } },
          { name: T('奥术印记', 'Arcane mark'), about: T('每级印记多留 1 秒，中招的敌人多受 25% 伤害', 'Struck enemies take 25% more harm for 1 s per rank'), apply: (s, r) => { s.weak += r } },
        ] },
      { name: T('寒霜塔', 'Frost spire'), about: T('一圈圈寒潮让周围的敌人全部慢下来。', 'Waves of cold slow everyone around it.'),
        apply: s => { s.style = 'pulse'; s.range = 8.6; s.reload = 1.5; s.dmg = 11; s.shots = 999; s.slow = .34; s.slowT = 1.8; s.air = true },
        skills: [
          { name: T('深寒', 'Deep cold'), about: T('每级减速再加 7%', '7% more slowing per rank'), apply: (s, r) => { s.slow += .07 * r } },
          { name: T('寒域', 'Wide winter'), about: T('每级范围加 0.9 米', '0.9 m more reach per rank'), apply: (s, r) => { s.range += .9 * r } },
          { name: T('冰封', 'Freeze'), about: T('每级把小型敌人冻住 0.22 秒', 'Freezes small enemies for 0.22 s per rank'), apply: (s, r) => { s.stun += .22 * r } },
          { name: T('脆化', 'Brittle'), about: T('每级让被冻过的敌人在 0.7 秒内多受 25% 伤害', 'Chilled enemies take 25% more harm for 0.7 s per rank'), apply: (s, r) => { s.weak += .7 * r } },
        ] },
    ],
  },
  cannon: {
    name: T('炮塔', 'Cannon'), about: T('实心弹炸开一片，是盾阵和战车的克星。只打地面。', 'Its shot bursts in the crowd. The bane of shields and vehicles. Ground only.'),
    cost: 150, hp: 420, size: 3, tint: '#ffcf4a',
    base: l => tower({ style: 'ball', type: 'blast', range: at(l, 14.5, 15, 15.5, 16, 16.4), reload: at(l, 2.5, 2.35, 2.2, 2.05, 2), dmg: at(l, 24, 30, 37, 46, 50), shots: 1, splash: at(l, 1.9, 2, 2.15, 2.3, 2.35), push: 2.4 }),
    callings: [
      { name: T('攻城炮', 'Siege gun'), about: T('一发重弹，专砸巨兽、盾阵和长车。', 'One huge shell for giants, shield walls and wagons.'), apply: s => { s.dmg *= 1.75; s.vsBig += .5; s.vsCover += .4; s.range += 1.5 },
        skills: [
          { name: T('重弹', 'Heavy shell'), about: T('每级伤害加 24%', '24% more harm per rank'), apply: (s, r) => { s.dmg *= 1 + .24 * r } },
          { name: T('破甲', 'Armour piercing'), about: T('每级对大型单位和掩护伤害加 40%', '40% more harm to giants and cover per rank'), apply: (s, r) => { s.vsBig += .4 * r; s.vsCover += .4 * r } },
          { name: T('震荡', 'Concussion'), about: T('每级震晕 0.25 秒', 'Stuns for 0.25 s per rank'), apply: (s, r) => { s.stun += .25 * r } },
          { name: T('大口径', 'Wide bore'), about: T('每级爆炸半径加 0.35 米', 'Blast 0.35 m wider per rank'), apply: (s, r) => { s.splash += .35 * r } },
        ] },
      { name: T('霰弹炮', 'Grapeshot'), about: T('近距离轰出一扇铁砂，把冲到跟前的敌群掀飞。', 'A fan of shot that throws back whatever comes close.'),
        apply: s => { s.style = 'grape'; s.range = 9.5; s.arc = .5; s.reload = 1.7; s.dmg = 34; s.shots = 34; s.splash = 0; s.push = 5 },
        skills: [
          { name: T('多装药', 'Fuller charge'), about: T('每级多打中 10 个敌人', 'Hits 10 more enemies per rank'), apply: (s, r) => { s.shots += 10 * r } },
          { name: T('快速装填', 'Quick loaders'), about: T('每级装填快 10%', 'Reloads 10% faster per rank'), apply: (s, r) => { s.reload *= .9 ** r } },
          { name: T('推山', 'Hard shove'), about: T('每级击退更远，伤害加 12%', 'Throws enemies further back, 12% more harm per rank'), apply: (s, r) => { s.push += 2 * r; s.dmg *= 1 + .12 * r } },
          { name: T('链弹', 'Chain shot'), about: T('每级让中弹者慢 12%，持续 1.4 秒', 'Slows by 12% per rank for 1.4 s'), apply: (s, r) => { s.slow += .12 * r; s.slowT = 1.4 } },
        ] },
    ],
  },
  bomb: {
    name: T('炸弹塔', 'Bomb tower'), about: T('射程最远，炸弹落地掀翻整块方阵。飞得慢，打不到近处。', 'The longest reach. Bombs lift whole blocks off their feet, but fly slowly and not close by.'),
    cost: 160, hp: 380, size: 3, tint: '#ff6b7d',
    base: l => tower({ style: 'lob', type: 'blast', range: at(l, 19, 19.6, 20.2, 21, 21.4), min: 5, reload: at(l, 4.3, 4.1, 3.9, 3.6, 3.5), dmg: at(l, 22, 27, 33, 41, 44), shots: 1, splash: at(l, 3, 3.15, 3.3, 3.5, 3.55), push: 3.4 }),
    callings: [
      { name: T('集束弹塔', 'Cluster bombs'), about: T('炸开后再抛出一圈小炸弹。', 'Bursts into a ring of smaller bombs.'), apply: s => { s.shards += 4; s.reload *= .9 },
        skills: [
          { name: T('更多子弹', 'More bomblets'), about: T('每级多 2 颗小炸弹', '2 more bomblets per rank'), apply: (s, r) => { s.shards += 2 * r } },
          { name: T('连投', 'Double throw'), about: T('每级投掷快 10%', 'Throws 10% faster per rank'), apply: (s, r) => { s.reload *= .9 ** r } },
          { name: T('烈性火药', 'Strong powder'), about: T('每级伤害加 20%', '20% more harm per rank'), apply: (s, r) => { s.dmg *= 1 + .2 * r } },
          { name: T('余火', 'Embers'), about: T('每级让弹坑燃烧，每秒 6 点，持续 3 秒', 'Craters burn for 6 a second per rank, for 3 s'), apply: (s, r) => { s.pool = 3; s.poolDmg += 6 * r } },
        ] },
      { name: T('地震弹塔', 'Quake bombs'), about: T('重磅炸弹把地面震裂，敌人跌倒半天爬不起来。', 'A bomb so heavy that the ground cracks and everyone falls over.'), apply: s => { s.splash += 1; s.stun += .7; s.dmg *= 1.2 },
        skills: [
          { name: T('震波', 'Shockwave'), about: T('每级半径加 0.55 米', '0.55 m wider per rank'), apply: (s, r) => { s.splash += .55 * r } },
          { name: T('碎地', 'Broken ground'), about: T('每级让敌人爬起后慢 14%，持续 2.5 秒', 'Survivors run 14% slower per rank for 2.5 s'), apply: (s, r) => { s.slow += .14 * r; s.slowT = 2.5 } },
          { name: T('塌陷', 'Collapse'), about: T('每级多震晕 0.25 秒', 'Stuns 0.25 s longer per rank'), apply: (s, r) => { s.stun += .25 * r } },
          { name: T('裂盾', 'Shield breaker'), about: T('每级对盾阵、护盾、战车伤害加 65%', '65% more harm to shields, wards and vehicles per rank'), apply: (s, r) => { s.vsCover += .65 * r } },
        ] },
    ],
  },
  holy: {
    name: T('圣光塔', 'Holy tower'), about: T('圣光柱专打最强的敌人，照得到的友军也会变强。', 'Its beam seeks the strongest enemy, and its light steels the troops nearby.'),
    cost: 170, hp: 300, size: 3, tint: '#ffe58a',
    base: l => tower({ style: 'beam', type: 'holy', range: at(l, 13, 13.6, 14.2, 15, 15.4), reload: at(l, 1.5, 1.42, 1.34, 1.25, 1.2), dmg: at(l, 62, 82, 108, 142, 155), shots: 1, air: true, vsBig: 1.25, vsWard: 2.4, auraAtk: at(l, .1, .13, .16, .2, .2), auraHp: at(l, .1, .13, .16, .2, .2) }),
    callings: [
      { name: T('审判塔', 'Judgement'), about: T('更亮的光柱，巨兽和飞龙在它面前撑不了多久。', 'A brighter beam that few giants or drakes outlast.'), apply: s => { s.dmg *= 1.6; s.vsBig += .4 },
        skills: [
          { name: T('审判之力', 'Verdict'), about: T('每级伤害加 25%', '25% more harm per rank'), apply: (s, r) => { s.dmg *= 1 + .25 * r } },
          { name: T('驱散', 'Dispel'), about: T('每级对魔法护盾伤害加 100%', '100% more harm to wards per rank'), apply: (s, r) => { s.vsWard += r } },
          { name: T('灼目', 'Blinding light'), about: T('每级让目标在 1.2 秒内多受 25% 伤害', 'The target takes 25% more harm for 1.2 s per rank'), apply: (s, r) => { s.weak += 1.2 * r } },
          { name: T('分光', 'Split beam'), about: T('每级多一道光柱', 'One more beam per rank'), apply: (s, r) => { s.shots += r } },
        ] },
      { name: T('圣所', 'Sanctuary'), about: T('撑起一片圣域，友军冲进去就焕然一新，敌人进来会被灼伤。', 'A field of light: troops inside are renewed, enemies are scorched.'),
        apply: s => { s.style = 'aura'; s.range = 11; s.reload = 1; s.dmg = 13; s.shots = 999; s.auraAtk += .14; s.auraHp += .14; s.auraBack += .1 },
        skills: [
          { name: T('鼓舞', 'Inspire'), about: T('每级友军攻击加 9%', 'Troops strike 9% harder per rank'), apply: (s, r) => { s.auraAtk += .09 * r } },
          { name: T('圣佑', 'Blessing'), about: T('每级友军生命加 9%', 'Troops are 9% tougher per rank'), apply: (s, r) => { s.auraHp += .09 * r } },
          { name: T('复苏', 'Renewal'), about: T('每级让倒下的友军有 9% 机会回营重来', 'The fallen have 9% more chance to march again per rank'), apply: (s, r) => { s.auraBack += .09 * r } },
          { name: T('净化', 'Purge'), about: T('每级灼伤加 6 点，范围加 0.7 米', 'Scorches for 6 more and 0.7 m wider per rank'), apply: (s, r) => { s.dmg += 6 * r; s.range += .7 * r } },
        ] },
    ],
  },
}

/** A camp trains few people, each of them worth two of the horde's runners. What they do together makes up for the rest. */
const camp = (unit: AllyKind, level: number, batch: number, interval: number, cap: number, o: Partial<CampStats> = {}): CampStats => {
  const d = UNITS[unit], k = 1 + .1 * (Math.min(level, 5) - 1)
  return { unit, batch, interval, cap, hp: d.hp * k, atk: d.atk * k, speed: d.speed, charge: 0, guard: 0, burst: 0, burstR: 0, vsBig: 1, vsCover: 1, back: 0, slow: 0, sweep: 0, range: 0, reload: 0, pierce: 0, burn: 0, ...o }
}
type C = CampStats
const more = {
  batch: (n: number) => (s: C, r: number) => { s.batch += n * r; s.cap += n * r * 2 },
  quick: (k: number) => (s: C, r: number) => { s.interval *= (1 - k) ** r },
  hp: (k: number) => (s: C, r: number) => { s.hp *= 1 + k * r },
  atk: (k: number) => (s: C, r: number) => { s.atk *= 1 + k * r },
  speed: (k: number) => (s: C, r: number) => { s.speed *= 1 + k * r },
  charge: (k: number) => (s: C, r: number) => { s.charge += k * r },
  guard: (k: number) => (s: C, r: number) => { s.guard += k * r },
  burst: (n: number) => (s: C, r: number) => { s.burst += n * r; s.burstR = Math.max(s.burstR, 1.5) },
  big: (k: number) => (s: C, r: number) => { s.vsBig += k * r },
  cover: (k: number) => (s: C, r: number) => { s.vsCover += k * r },
  back: (k: number) => (s: C, r: number) => { s.back += k * r },
  sweep: (n: number) => (s: C, r: number) => { s.sweep += n * r },
}

export const CAMP_PLANS: Record<CampKind, Plan<CampStats>> = {
  barracks: {
    name: T('兵营', 'Barracks'), about: T('一队接一队的步兵，造得快，补得也快。', 'Squad after squad of footmen, quick to train and quick to replace.'),
    cost: 100, hp: 520, size: 5, tint: '#4f9bff',
    base: l => camp('footman', l, at(l, 9, 10, 11, 13, 14), at(l, 7, 6.8, 6.5, 6.2, 6), at(l, 27, 30, 33, 39, 42)),
    callings: [
      { name: T('民兵营', 'Levy'), about: T('人多势众，出兵又快又多。', 'Sheer numbers, called up fast.'), apply: s => { s.batch += 5; s.cap += 15; s.interval *= .92 },
        skills: [
          { name: T('全民皆兵', 'Everyone marches'), about: T('每级每批多 2 人', '2 more in each batch per rank'), apply: more.batch(2) },
          { name: T('轮番上阵', 'Rotation'), about: T('每级出兵快 8%', 'Trains 8% faster per rank'), apply: more.quick(.08) },
          { name: T('轻伤不下火线', 'Walk it off'), about: T('每级让倒下的士兵有 9% 机会归队', 'The fallen have 9% chance to return per rank'), apply: more.back(.09) },
        ] },
      { name: T('近卫营', 'Guards'), about: T('重甲长剑，一个顶两个。', 'Heavy mail and long swords: one counts as two.'), apply: s => { s.hp *= 1.45; s.atk *= 1.35 },
        skills: [
          { name: T('塔盾', 'Tower shields'), about: T('每级让每人先挡下相当于自身 25% 生命的伤害', 'Each man first shrugs off harm worth 25% of his health per rank'), apply: more.guard(.25) },
          { name: T('破阵', 'Line breakers'), about: T('每级对盾阵、护盾、战车伤害加 50%', '50% more harm to shields, wards and vehicles per rank'), apply: more.cover(.5) },
          { name: T('精锻长剑', 'Forged swords'), about: T('每级攻击加 13%', '13% more attack per rank'), apply: more.atk(.13) },
        ] },
    ],
  },
  archers: {
    name: T('弓弩营', 'Archery range'), about: T('弓手列在路边齐射，天上地下都够得着，要靠别人挡在前面。', 'Archers line the road and shoot in volleys, at the ground and at the sky. Somebody else has to stand before them.'),
    cost: 130, hp: 480, size: 5, tint: '#d9b46c',
    base: l => camp('archer', l, at(l, 5, 5, 6, 7, 8), at(l, 8.4, 8.1, 7.8, 7.4, 7.2), at(l, 15, 15, 18, 21, 24), { range: at(l, 12, 12.4, 12.8, 13.2, 13.2), reload: at(l, 2.1, 2.05, 2, 1.95, 1.95) }),
    callings: [
      { name: T('长弓营', 'Longbows'), about: T('射得更远更快，箭雨不停。', 'Longer reach and quicker hands: a rain that hardly stops.'), apply: s => { s.range += 2.6; s.reload *= .88 },
        skills: [
          { name: T('鹰眼', 'Eagle eye'), about: T('每级射程加 1.1 米', '1.1 m more reach per rank'), apply: (s, r) => { s.range += 1.1 * r } },
          { name: T('连珠箭', 'Quick nock'), about: T('每级放箭快 9%', 'Shoots 9% faster per rank'), apply: (s, r) => { s.reload *= .91 ** r } },
          { name: T('火箭', 'Fire arrows'), about: T('每级附带每秒 4 点燃烧', 'Sets on fire for 4 a second per rank'), apply: (s, r) => { s.burn += 4 * r } },
        ] },
      { name: T('重弩营', 'Crossbows'), about: T('弩箭又重又直，能穿过一个人再伤下一个。', 'Heavy, flat bolts that go through one body into the next.'), apply: s => { s.atk *= 1.4; s.pierce += 1; s.vsCover += .5; s.reload *= 1.1 },
        skills: [
          { name: T('破甲弩箭', 'Bodkin points'), about: T('每级对盾阵、护盾、战车伤害加 50%', '50% more harm to shields, wards and vehicles per rank'), apply: more.cover(.5) },
          { name: T('贯穿', 'Through and through'), about: T('每级多穿过 1 个敌人', 'Bolts pass through 1 more enemy per rank'), apply: (s, r) => { s.pierce += r } },
          { name: T('巨兽重矢', 'Great bolts'), about: T('每级对大型单位伤害加 45%', '45% more harm to giants per rank'), apply: more.big(.45) },
        ] },
    ],
  },
  warriors: {
    name: T('勇士营', 'Warrior hall'), about: T('抡大斧的勇士，一个能换两三个小兵。', 'Axe-swinging warriors who take two or three grunts each.'),
    cost: 150, hp: 600, size: 5, tint: '#ff7a4d',
    base: l => camp('warrior', l, at(l, 6, 7, 8, 9, 10), at(l, 7.6, 7.3, 7, 6.7, 6.5), at(l, 18, 21, 24, 27, 30)),
    callings: [
      { name: T('狂战士', 'Berserkers'), about: T('不要命的猛攻，一斧扫倒一片。', 'All attack: one swing fells a whole arc.'), apply: s => { s.atk *= 1.35; s.sweep += 1 },
        skills: [
          { name: T('狂怒', 'Fury'), about: T('每级第一击伤害加 45%', 'The first blow hits 45% harder per rank'), apply: more.charge(.45) },
          { name: T('横扫', 'Sweep'), about: T('每级每击多伤 1 个敌人', 'Each blow hurts 1 more enemy per rank'), apply: more.sweep(1) },
          { name: T('热血', 'Hot blood'), about: T('每级生命加 13%', '13% more health per rank'), apply: more.hp(.13) },
        ] },
      { name: T('屠巨团', 'Giant fellers'), about: T('专挑大家伙下手的老手。', 'Veterans who go for the biggest thing in sight.'), apply: s => { s.hp *= 1.35; s.vsBig += .6 },
        skills: [
          { name: T('屠巨斧法', 'Feller\'s craft'), about: T('每级对大型单位伤害加 45%', '45% more harm to giants per rank'), apply: more.big(.45) },
          { name: T('厚皮甲', 'Thick hides'), about: T('每级生命加 14%', '14% more health per rank'), apply: more.hp(.14) },
          { name: T('呼朋唤友', 'Call the clan'), about: T('每级每批多 1 人', '1 more in each batch per rank'), apply: more.batch(1) },
        ] },
    ],
  },
  knights: {
    name: T('骑士营', 'Knights\' stable'), about: T('骑兵速度快，把整排小兵撞散。', 'Fast cavalry that rides through whole ranks.'),
    cost: 220, hp: 660, size: 5, tint: '#5cc8ff',
    base: l => camp('knight', l, at(l, 3, 4, 4, 5, 6), at(l, 9.5, 9.2, 8.8, 8.4, 8.2), at(l, 9, 12, 12, 15, 18), { charge: .4 }),
    callings: [
      { name: T('重装枪骑', 'Heavy lancers'), about: T('第一下冲锋势不可挡。', 'Nothing stops the first charge.'), apply: s => { s.charge += .9; s.hp *= 1.2 },
        skills: [
          { name: T('冲锋', 'Charge'), about: T('每级第一击伤害加 55%', 'The first blow hits 55% harder per rank'), apply: more.charge(.55) },
          { name: T('马铠', 'Barding'), about: T('每级生命加 14%', '14% more health per rank'), apply: more.hp(.14) },
          { name: T('贯阵', 'Run through'), about: T('每级每击多伤 1 个敌人', 'Each blow hurts 1 more enemy per rank'), apply: more.sweep(1) },
        ] },
      { name: T('轻骑兵', 'Light horse'), about: T('人多马快，哪里漏了补哪里。', 'Many and quick, wherever the line breaks.'), apply: s => { s.batch += 2; s.cap += 6; s.speed *= 1.14 },
        skills: [
          { name: T('快马', 'Swift mounts'), about: T('每级出兵快 7%，跑快 5%', 'Trains 7% and rides 5% faster per rank'), apply: (s, r) => { more.quick(.07)(s, r); more.speed(.05)(s, r) } },
          { name: T('扩编', 'More riders'), about: T('每级每批多 1 骑', '1 more in each batch per rank'), apply: more.batch(1) },
          { name: T('游骑归队', 'Strays return'), about: T('每级让倒下的骑兵有 10% 机会归队', 'The fallen have 10% chance to return per rank'), apply: more.back(.1) },
        ] },
    ],
  },
  mechs: {
    name: T('魔法机械营', 'Construct works'), about: T('造出笨重的机关巨人，专门顶住敌方大家伙。', 'Builds lumbering constructs that hold the enemy\'s giants.'),
    cost: 300, hp: 860, size: 5, tint: '#53d6b4',
    base: l => camp('mech', l, at(l, 2, 2, 3, 3, 3), at(l, 17, 15, 19, 17, 16), at(l, 6, 8, 9, 12, 12), { sweep: 2 }),
    callings: [
      { name: T('巨像工坊', 'Colossus forge'), about: T('更高更硬，一台就是一堵墙。', 'Taller and harder: each one is a wall.'), apply: s => { s.hp *= 1.55; s.atk *= 1.2 },
        skills: [
          { name: T('合金装甲', 'Alloy plates'), about: T('每级生命加 15%', '15% more health per rank'), apply: more.hp(.15) },
          { name: T('打桩拳', 'Piledriver'), about: T('每级对大型单位伤害加 40%', '40% more harm to giants per rank'), apply: more.big(.4) },
          { name: T('熔毁核心', 'Meltdown'), about: T('每级让它倒下时炸出 45 点伤害', 'Blows up for 45 per rank when it falls'), apply: (s, r) => { s.burst += 45 * r; s.burstR = 2.8 } },
        ] },
      { name: T('蜂群机坊', 'Swarm works'), about: T('造得更小更多，成排碾过去。', 'Smaller and many more, rolling out in ranks.'), apply: s => { s.batch *= 2; s.cap *= 2; s.hp *= .7 },
        skills: [
          { name: T('流水线', 'Assembly line'), about: T('每级出兵快 9%', 'Builds 9% faster per rank'), apply: more.quick(.09) },
          { name: T('碾压', 'Steamroll'), about: T('每级每击多伤 2 个敌人', 'Each blow hurts 2 more enemies per rank'), apply: more.sweep(2) },
          { name: T('力场', 'Force field'), about: T('每级先挡下相当于自身 20% 生命的伤害', 'First shrugs off harm worth 20% of its health per rank'), apply: more.guard(.2) },
        ] },
    ],
  },
  spellblades: {
    name: T('魔法战士营', 'Spellblade lodge'), about: T('刀上带奥术，倒下时还会炸开一圈。', 'Arcane swordsmen who burst when they fall.'),
    cost: 340, hp: 700, size: 5, tint: '#b36bff',
    base: l => camp('spellblade', l, at(l, 5, 5, 6, 7, 8), at(l, 8.2, 8, 7.7, 7.3, 7.1), at(l, 15, 15, 18, 21, 24), { burst: 14, burstR: 1.5 }),
    callings: [
      { name: T('烈焰剑士', 'Flameblades'), about: T('倒下就是一团烈火。', 'Each one goes out in a ball of fire.'), apply: s => { s.burst *= 1.8; s.burstR += .3 },
        skills: [
          { name: T('余烬', 'Embers'), about: T('每级爆炸伤害加 8', '8 more blast damage per rank'), apply: more.burst(8) },
          { name: T('烈风', 'Hot wind'), about: T('每级爆炸半径加 0.35 米', 'Blast 0.35 m wider per rank'), apply: (s, r) => { s.burstR += .35 * r } },
          { name: T('炽刃', 'Burning edge'), about: T('每级攻击加 13%', '13% more attack per rank'), apply: more.atk(.13) },
        ] },
      { name: T('冰霜剑士', 'Frostblades'), about: T('砍中的敌人会被冻得迈不开腿。', 'Whoever they strike can hardly run.'), apply: s => { s.slow += .35; s.hp *= 1.25 },
        skills: [
          { name: T('寒刃', 'Cold edge'), about: T('每级减速再加 9%', '9% more slowing per rank'), apply: (s, r) => { s.slow += .09 * r } },
          { name: T('冰甲', 'Ice armour'), about: T('每级先挡下相当于自身 28% 生命的伤害', 'First shrugs off harm worth 28% of its health per rank'), apply: more.guard(.28) },
          { name: T('碎盾', 'Shatter'), about: T('每级对盾阵、护盾、战车伤害加 55%', '55% more harm to shields, wards and vehicles per rank'), apply: more.cover(.55) },
        ] },
    ],
  },
  arcknights: {
    name: T('魔法骑士营', 'Arcane order'), about: T('最强的骑兵团，光枪冲过的地方只剩一条空路。', 'The finest cavalry. Lances of light leave an empty lane behind.'),
    cost: 420, hp: 800, size: 5, tint: '#ffd76a',
    base: l => camp('arcknight', l, at(l, 2, 3, 3, 4, 4), at(l, 12.5, 12.2, 11.8, 11.4, 10.8), at(l, 6, 9, 9, 12, 12), { charge: .5, sweep: 2 }),
    callings: [
      { name: T('光枪骑士', 'Lances of light'), about: T('冲锋一击洞穿整条队列。', 'A charge that pierces a whole file.'), apply: s => { s.charge += .8; s.sweep += 1 },
        skills: [
          { name: T('圣枪', 'Holy lance'), about: T('每级第一击伤害加 60%', 'The first blow hits 60% harder per rank'), apply: more.charge(.6) },
          { name: T('洞穿', 'Impale'), about: T('每级每击多伤 2 个敌人', 'Each blow hurts 2 more enemies per rank'), apply: more.sweep(2) },
          { name: T('圣铠', 'Blessed plate'), about: T('每级生命加 13%', '13% more health per rank'), apply: more.hp(.13) },
        ] },
      { name: T('星界骑士', 'Star riders'), about: T('从星门里源源不断地冲出来。', 'They keep riding out of the star gate.'), apply: s => { s.batch += 2; s.cap += 6; s.interval *= .9 },
        skills: [
          { name: T('星辉护体', 'Starlight ward'), about: T('每级先挡下相当于自身 25% 生命的伤害', 'First shrugs off harm worth 25% of its health per rank'), apply: more.guard(.25) },
          { name: T('巨兽克星', 'Bane of giants'), about: T('每级对大型单位伤害加 40%', '40% more harm to giants per rank'), apply: more.big(.4) },
          { name: T('星门归来', 'Through the gate'), about: T('每级让倒下的骑士有 11% 机会归队', 'The fallen have 11% chance to return per rank'), apply: more.back(.11) },
        ] },
    ],
  },
  balloons: {
    name: T('气球兵营', 'Balloon yard'), about: T('提前备好爆破气球，天上来敌才放飞。', 'Readies bomb balloons and releases them when flyers come.'),
    cost: 140, hp: 480, size: 5, tint: '#ff8fb0',
    base: l => camp('balloon', l, at(l, 3, 4, 4, 5, 6), at(l, 8, 7.8, 7, 6.8, 6.6), at(l, 15, 18, 22, 27, 28), { burst: 16, burstR: 1.9 }),
    callings: [
      { name: T('火药气球', 'Powder balloons'), about: T('塞满火药，炸开一大团。', 'Stuffed with powder for a huge burst.'), apply: s => { s.burst *= 1.7; s.burstR += .4 },
        skills: [
          { name: T('加装火药', 'More powder'), about: T('每级爆炸伤害加 10', '10 more blast damage per rank'), apply: more.burst(10) },
          { name: T('弹片', 'Shrapnel'), about: T('每级爆炸半径加 0.4 米', 'Blast 0.4 m wider per rank'), apply: (s, r) => { s.burstR += .4 * r } },
          { name: T('连环升空', 'Chain launch'), about: T('每级每批多 1 只', '1 more in each batch per rank'), apply: more.batch(1) },
        ] },
      { name: T('铁皮气球', 'Ironclads'), about: T('包了铁皮，能和飞龙硬碰。', 'Iron-plated enough to bump into drakes.'), apply: s => { s.hp *= 1.7; s.vsBig += .4 },
        skills: [
          { name: T('厚铁皮', 'Thicker plates'), about: T('每级生命加 16%', '16% more health per rank'), apply: more.hp(.16) },
          { name: T('撞角', 'Ram prow'), about: T('每级对大型单位伤害加 45%', '45% more harm to giants per rank'), apply: more.big(.45) },
          { name: T('大火口', 'Bigger burners'), about: T('每级飞快 10%，出兵快 5%', 'Flies 10% and trains 5% faster per rank'), apply: (s, r) => { more.speed(.1)(s, r); more.quick(.05)(s, r) } },
        ] },
    ],
  },
  eagles: {
    name: T('飞鹰兵营', 'Eagle eyrie'), about: T('飞得最快的空军，一声哨响就扑向天空。', 'The fastest flyers. One whistle and they are up.'),
    cost: 190, hp: 480, size: 5, tint: '#e0a25a',
    base: l => camp('eagle', l, at(l, 4, 5, 5, 6, 7), at(l, 8, 7.7, 7.4, 7, 6.8), at(l, 16, 20, 20, 24, 28)),
    callings: [
      { name: T('猎鹰群', 'Falcon flock'), about: T('成群结队，把天空填满。', 'A flock that fills the sky.'), apply: s => { s.batch += 3; s.cap += 10 },
        skills: [
          { name: T('扩群', 'Bigger flock'), about: T('每级每批多 1 只', '1 more in each batch per rank'), apply: more.batch(1) },
          { name: T('快训', 'Quick training'), about: T('每级出兵快 8%', 'Trains 8% faster per rank'), apply: more.quick(.08) },
          { name: T('归巢', 'Homing'), about: T('每级让倒下的飞鹰有 11% 机会归队', 'The fallen have 11% chance to return per rank'), apply: more.back(.11) },
        ] },
      { name: T('金雕', 'Golden eagles'), about: T('更大更凶，俯冲一击毙命。', 'Bigger and fiercer, with a deadly dive.'), apply: s => { s.hp *= 1.35; s.atk *= 1.35 },
        skills: [
          { name: T('俯冲', 'Dive'), about: T('每级第一击伤害加 55%', 'The first blow hits 55% harder per rank'), apply: more.charge(.55) },
          { name: T('利爪', 'Sharp talons'), about: T('每级攻击加 14%', '14% more attack per rank'), apply: more.atk(.14) },
          { name: T('连扑', 'Follow-through'), about: T('每级每击多伤 1 个敌人', 'Each blow hurts 1 more enemy per rank'), apply: more.sweep(1) },
        ] },
    ],
  },
  griffins: {
    name: T('魔法狮鹫兵营', 'Griffin aerie'), about: T('空中的重骑兵，敢迎着飞龙撞上去。', 'Heavy cavalry of the sky that rams drakes head on.'),
    cost: 320, hp: 640, size: 5, tint: '#7ad7ff',
    base: l => camp('griffin', l, at(l, 2, 2, 3, 3, 4), at(l, 12, 11.2, 12.5, 11.5, 12), at(l, 8, 10, 12, 12, 16), { sweep: 1 }),
    callings: [
      { name: T('风暴狮鹫', 'Storm griffins'), about: T('翅膀带着雷，一爪伤一片。', 'Thunder in their wings: each blow hurts a crowd.'), apply: s => { s.sweep += 2; s.atk *= 1.15 },
        skills: [
          { name: T('雷爪', 'Thunder claws'), about: T('每级每击多伤 2 个敌人', 'Each blow hurts 2 more enemies per rank'), apply: more.sweep(2) },
          { name: T('暴羽', 'Storm feathers'), about: T('每级攻击加 14%', '14% more attack per rank'), apply: more.atk(.14) },
          { name: T('雷暴', 'Thunderstorm'), about: T('每级让它倒下时炸出 26 点伤害', 'Bursts for 26 per rank when it falls'), apply: (s, r) => { s.burst += 26 * r; s.burstR = 2.4 } },
        ] },
      { name: T('神殿狮鹫', 'Temple griffins'), about: T('受过祝福的守护者，生来克制飞龙。', 'Blessed guardians, born to fight drakes.'), apply: s => { s.hp *= 1.35; s.vsBig += .45 },
        skills: [
          { name: T('屠龙', 'Dragonbane'), about: T('每级对大型单位伤害加 45%', '45% more harm to giants per rank'), apply: more.big(.45) },
          { name: T('圣盾', 'Holy shield'), about: T('每级先挡下相当于自身 25% 生命的伤害', 'First shrugs off harm worth 25% of its health per rank'), apply: more.guard(.25) },
          { name: T('圣羽', 'Blessed plumage'), about: T('每级生命加 13%', '13% more health per rank'), apply: more.hp(.13) },
        ] },
    ],
  },
}

export interface LabPlan { name: Text; about: Text; cost: number; hp: number; size: number; tint: string }
export const LAB_PLANS: Record<LabKind, LabPlan> = {
  workshop: { name: T('工坊', 'Workshop'), about: T('打造兵器、护甲、塔的弹药和城墙石料。', 'Forges weapons, armour, tower ammunition and wall stone.'), cost: 100, hp: 700, size: 5, tint: '#ff9f4a' },
  university: { name: T('大学', 'University'), about: T('研究战术、魔法水晶、新建筑、地雷和城墙材料，还有各营的独门战法。', 'Studies tactics, the crystal, new buildings, mines and wall materials, and each camp\'s own doctrine.'), cost: 120, hp: 700, size: 5, tint: '#7f8cff' },
}
export const planOf = (k: BuildKind): { name: Text; about: Text; cost: number; hp: number; size: number; tint: string } =>
  isTower(k) ? TOWER_PLANS[k] : isCamp(k) ? CAMP_PLANS[k] : LAB_PLANS[k]

export type Wall = 'wood' | 'stone' | 'iron' | 'mithril'
export const WALLS: Wall[] = ['wood', 'stone', 'iron', 'mithril']
/** One segment is two metres of wall. */
export const WALL_PLANS: Record<Wall, { name: Text; about: Text; cost: number; hp: number; tint: string }> = {
  wood: { name: T('木墙', 'Wooden wall'), about: T('最便宜，撑一小会儿。', 'The cheapest. Holds for a moment.'), cost: 10, hp: 420, tint: '#c98a4b' },
  stone: { name: T('石墙', 'Stone wall'), about: T('比木墙结实得多。', 'Far sturdier than wood.'), cost: 24, hp: 1150, tint: '#a9b0bd' },
  iron: { name: T('铁墙', 'Iron wall'), about: T('连食人魔也要砸上一阵。', 'Even ogres need a while.'), cost: 52, hp: 2700, tint: '#6f86a8' },
  mithril: { name: T('秘银墙', 'Mithril wall'), about: T('魔法秘银铸成，最耐撞，没人碰时会自己复原。', 'Cast from mithril: the toughest, and it mends itself when left alone.'), cost: 110, hp: 6200, tint: '#8fe9ff' },
}

export type Mine = 'blast' | 'frost' | 'fire' | 'storm'
export const MINES: Mine[] = ['blast', 'frost', 'fire', 'storm']
export const MINE_PLANS: Record<Mine, { name: Text; about: Text; cost: number; dmg: number; radius: number; tint: string }> = {
  blast: { name: T('爆破雷', 'Blast mine'), about: T('踩上去就炸飞一片。', 'Throws a whole block into the air.'), cost: 35, dmg: 60, radius: 3.4, tint: '#ff6b5a' },
  frost: { name: T('冰霜雷', 'Frost mine'), about: T('把一片敌人冻在原地。', 'Freezes a crowd where it stands.'), cost: 40, dmg: 6, radius: 4.6, tint: '#7fdcff' },
  fire: { name: T('烈焰雷', 'Fire mine'), about: T('留下一大片火海，烧上十秒。', 'Leaves a wide fire that burns for ten seconds.'), cost: 50, dmg: 20, radius: 3.8, tint: '#ff9a3c' },
  storm: { name: T('奥术雷', 'Storm mine'), about: T('接连劈下一串闪电，巨兽也吃不消。', 'Calls down a string of bolts that hurt even giants.'), cost: 75, dmg: 95, radius: 5, tint: '#c07bff' },
}

export interface Research {
  id: string
  lab: LabKind
  group: Text
  name: Text
  about: Text
  max: number
  cost: number
  time: number
  /** Level the lab needs for the first rank; every second rank after that needs one more. */
  need: number
  /** The standing order that comes with its first rank. */
  teaches?: Stance
  /** What it lets the defenders build. */
  unlocks?: BuildKind
  wall?: Wall
  mine?: Mine
  doctrine?: CampKind
}
const G = {
  arms: T('军械', 'Arms'), towers: T('防御塔', 'Towers'), works: T('营造', 'Works'),
  tactics: T('战术', 'Tactics'), core: T('魔法水晶', 'Magic crystal'), build: T('新建筑', 'New buildings'), field: T('地雷与城墙', 'Mines and walls'), hero: T('英雄', 'Hero'), camp: T('各营战法', 'Camp doctrines'),
}
const unlock = (kind: BuildKind, cost: number, time: number, need: number): Research =>
  ({ id: `open-${kind}`, lab: 'university', group: G.build, name: planOf(kind).name, about: planOf(kind).about, max: 1, cost, time, need, unlocks: kind })
const doctrine = (kind: CampKind, name: Text, about: Text): Research =>
  ({ id: `way-${kind}`, lab: 'university', group: G.camp, name, about, max: 3, cost: Math.round(planOf(kind).cost * .7), time: 22, need: 1, doctrine: kind })

export const RESEARCH: Research[] = [
  { id: 'weapon', lab: 'workshop', group: G.arms, name: T('锋利兵器', 'Sharper weapons'), about: T('每级所有士兵攻击加 10%', 'All troops strike 10% harder per rank'), max: 6, cost: 80, time: 18, need: 1 },
  { id: 'armour', lab: 'workshop', group: G.arms, name: T('坚固护甲', 'Stronger armour'), about: T('每级所有士兵生命加 10%', 'All troops are 10% tougher per rank'), max: 6, cost: 80, time: 18, need: 1 },
  { id: 'supply', lab: 'workshop', group: G.arms, name: T('军需补给', 'Supply lines'), about: T('每级粮草多养 1 座兵营，出兵快 5%', 'Provisions for 1 more camp and 5% faster training per rank'), max: 5, cost: 100, time: 20, need: 1 },
  { id: 'wings', lab: 'workshop', group: G.arms, name: T('飞行装具', 'Flying gear'), about: T('每级空军攻击和生命加 10%', 'Flyers gain 10% attack and health per rank'), max: 4, cost: 90, time: 20, need: 1 },
  { id: 'shot', lab: 'workshop', group: G.towers, name: T('精制弹药', 'Fine ammunition'), about: T('每级箭塔、炮塔、炸弹塔伤害加 12%', 'Arrow, cannon and bomb towers hit 12% harder per rank'), max: 6, cost: 80, time: 18, need: 1 },
  { id: 'runes', lab: 'workshop', group: G.towers, name: T('元素符文', 'Elemental runes'), about: T('每级火焰塔、魔法塔、圣光塔伤害加 12%', 'Flame, magic and holy towers hit 12% harder per rank'), max: 6, cost: 80, time: 18, need: 1 },
  { id: 'gears', lab: 'workshop', group: G.towers, name: T('精密机括', 'Fine gears'), about: T('每级所有塔攻速加 6%', 'All towers attack 6% faster per rank'), max: 4, cost: 140, time: 24, need: 2 },
  { id: 'sights', lab: 'workshop', group: G.towers, name: T('远望瞄具', 'Long sights'), about: T('每级所有塔射程加 4%', 'All towers reach 4% further per rank'), max: 3, cost: 150, time: 24, need: 2 },
  { id: 'masonry', lab: 'workshop', group: G.works, name: T('坚固石工', 'Solid masonry'), about: T('每级城墙和建筑耐久加 22%', 'Walls and buildings are 22% sturdier per rank'), max: 4, cost: 80, time: 18, need: 1 },

  { id: 'tac-hold', lab: 'university', group: G.tactics, name: T('塔下协防', 'Under the towers'), about: T('士兵在防御塔 11 米内作战，本来就少受 15% 伤害，每级再少 15%', 'Soldiers who fight within 11 m of a tower take 15% less harm as it is, and another 15% less per rank'), max: 3, cost: 50, time: 12, need: 1 },
  { id: 'tac-pin', lab: 'university', group: G.tactics, name: T('交叉火网', 'Crossfire'), about: T('被士兵缠住的敌人，每级多受 25% 塔的伤害', 'Towers hit 25% harder per rank at whoever is locked in a fight with soldiers'), max: 3, cost: 60, time: 13, need: 1 },
  { id: 'tac-flank', lab: 'university', group: G.tactics, name: T('两翼包抄', 'Pincer'), about: T('从侧面或背后打，每级攻击加 35%，少受 15% 伤害', 'From the side or behind they strike 35% harder and take 15% less harm per rank'), max: 3, cost: 50, time: 13, need: 1, teaches: 'flank' },
  { id: 'tac-ambush', lab: 'university', group: G.tactics, name: T('伏兵四起', 'Ambush'), about: T('敌阵中伏会乱上一阵，长枪和盾牌都顾不上正面。每级从背后打的攻击加 40%，敌人也乱得更久', 'A block that is caught falls into confusion, and neither pikes nor shields cover its front any more. From behind they strike 40% harder per rank, and the confusion lasts longer'), max: 3, cost: 50, time: 14, need: 1, teaches: 'ambush' },
  { id: 'tac-pass', lab: 'university', group: G.tactics, name: T('据险而守', 'Hold the pass'), about: T('贴着山石、水边或自家城墙作战，每级攻击加 20%，少受 12% 伤害', 'Beside rock, water or their own wall, soldiers strike 20% harder and take 12% less harm per rank'), max: 3, cost: 50, time: 12, need: 1 },
  { id: 'tac-wits', lab: 'university', group: G.tactics, name: T('临阵变阵', 'Quick thinking'), about: T('没指定阵形的队伍会看对手自己变阵：遇长枪摆长蛇，遇盾阵结锥形，遇飞斧举龟甲，遇骑兵围圆阵，遇巨兽和火药散开', 'Troops without a set formation pick one against whoever comes: a snake for pikes, a wedge for shield walls, a turtle for axes, a ring for riders, and loose order for giants and powder'), max: 1, cost: 130, time: 20, need: 2 },
  { id: 'tac-array', lab: 'university', group: G.tactics, name: T('阵法操演', 'Drill square'), about: T('每级让所有阵形冲得更猛、站得更稳，都加 13%', 'Every formation hits 13% harder and stands 13% firmer per rank'), max: 3, cost: 60, time: 13, need: 1 },
  { id: 'tac-trio', lab: 'university', group: G.tactics, name: T('三才小队', 'Bands of three'), about: T('步兵和勇士三人一组：一人举盾挡在前面，一人主攻逼出破绽，一人绕到背后一击破敌。什么阵形都能由小队拼成。每多一级，破绽一击再重 22%', 'Foot soldiers fight three by three: one holds the shield, one forces a gap, and one gets behind and strikes home. Any formation can be made up of such bands. Each further rank makes that last stroke 22% heavier'), max: 3, cost: 60, time: 13, need: 1 },
  { id: 'tac-stand', lab: 'university', group: G.tactics, name: T('背水一战', 'Backs to the water'), about: T('列了阵的队伍以少敌多时会越打越狠，每级让攻防上限再高 8%', 'Troops in formation fight harder when the odds are against them. Each rank raises the most of it by 8%, in attack and in defence'), max: 3, cost: 60, time: 13, need: 2 },
  { id: 'tac-orders', lab: 'university', group: G.tactics, name: T('令行禁止', 'Swift orders'), about: T('每级号令少歇 12%，效果多撑 1 秒', 'Commands rest 12% less and last 1 s longer per rank'), max: 3, cost: 50, time: 12, need: 1 },

  { id: 'core-hp', lab: 'university', group: G.core, name: T('水晶耐久', 'Crystal endurance'), about: T('每级水晶耐久加 20%，并立即修复同样多', 'The crystal holds 20% more per rank and is repaired by as much'), max: 5, cost: 100, time: 20, need: 1 },
  { id: 'core-guard', lab: 'university', group: G.core, name: T('水晶防御', 'Crystal defence'), about: T('每级让水晶少受 9% 伤害', 'The crystal takes 9% less harm per rank'), max: 5, cost: 100, time: 20, need: 1 },
  { id: 'core-power', lab: 'university', group: G.core, name: T('水晶攻击', 'Crystal power'), about: T('每级水晶闪电更强，多劈 1 个敌人', 'The crystal\'s bolts hit harder and strike 1 more enemy per rank'), max: 5, cost: 100, time: 20, need: 1 },

  unlock('cannon', 90, 16, 1), unlock('bomb', 100, 18, 1), unlock('holy', 120, 20, 2),
  unlock('knights', 100, 18, 1), unlock('mechs', 150, 22, 2), unlock('spellblades', 170, 24, 2), unlock('arcknights', 210, 28, 3),
  unlock('eagles', 90, 16, 1), unlock('griffins', 160, 24, 3),

  { id: 'mine-count', lab: 'university', group: G.field, name: T('多埋几颗', 'More mines'), about: T('每级场上可以多埋 2 颗雷', '2 more mines on the field per rank'), max: 3, cost: 70, time: 14, need: 1 },
  { id: 'mine-power', lab: 'university', group: G.field, name: T('烈性装药', 'Stronger charges'), about: T('每级地雷伤害加 30%，范围加 6%', 'Mines hit 30% harder and 6% wider per rank'), max: 4, cost: 80, time: 16, need: 1 },
  { id: 'mine-frost', lab: 'university', group: G.field, name: MINE_PLANS.frost.name, about: MINE_PLANS.frost.about, max: 1, cost: 70, time: 12, need: 1, mine: 'frost' },
  { id: 'mine-fire', lab: 'university', group: G.field, name: MINE_PLANS.fire.name, about: MINE_PLANS.fire.about, max: 1, cost: 90, time: 14, need: 1, mine: 'fire' },
  { id: 'mine-storm', lab: 'university', group: G.field, name: MINE_PLANS.storm.name, about: MINE_PLANS.storm.about, max: 1, cost: 160, time: 20, need: 2, mine: 'storm' },
  { id: 'wall-stone', lab: 'university', group: G.field, name: WALL_PLANS.stone.name, about: WALL_PLANS.stone.about, max: 1, cost: 80, time: 12, need: 1, wall: 'stone' },
  { id: 'wall-iron', lab: 'university', group: G.field, name: WALL_PLANS.iron.name, about: WALL_PLANS.iron.about, max: 1, cost: 160, time: 18, need: 2, wall: 'iron' },
  { id: 'wall-mithril', lab: 'university', group: G.field, name: WALL_PLANS.mithril.name, about: WALL_PLANS.mithril.about, max: 1, cost: 300, time: 26, need: 3, wall: 'mithril' },
  { id: 'wall-count', lab: 'university', group: G.field, name: T('筑墙队', 'Wall crews'), about: T('每级场上可以多筑 8 段城墙', '8 more wall segments on the field per rank'), max: 3, cost: 70, time: 14, need: 1 },

  { id: 'hero-power', lab: 'university', group: G.hero, name: T('英雄武艺', 'Hero\'s arms'), about: T('每级英雄攻击加 35%，多打 1 个目标', 'The hero hits 35% harder and 1 more target per rank'), max: 4, cost: 90, time: 18, need: 1 },
  { id: 'hero-life', lab: 'university', group: G.hero, name: T('英雄体魄', 'Hero\'s vigour'), about: T('每级英雄生命加 40%，复活快 15%', 'The hero has 40% more health and returns 15% sooner per rank'), max: 4, cost: 80, time: 18, need: 1 },

  doctrine('barracks', T('步兵操典', 'Infantry drill'), T('每级步兵每批多 1 人，多驻 3 人', 'Barracks train 1 more a batch and hold 3 more per rank')),
  doctrine('archers', T('射艺', 'Marksmanship'), T('每级弓手攻击加 10%，射程加 0.6 米', 'Archers shoot 10% harder and 0.6 m further per rank')),
  doctrine('warriors', T('战斧淬火', 'Tempered axes'), T('每级勇士攻击加 12%，破盾加 20%', 'Warriors strike 12% harder, 20% harder on cover, per rank')),
  doctrine('knights', T('马术学院', 'Riding school'), T('每级骑士跑快 5%，冲锋加 35%', 'Knights ride 5% faster and charge 35% harder per rank')),
  doctrine('mechs', T('符文核心', 'Rune cores'), T('每级机械生命加 12%，出兵快 6%', 'Constructs are 12% tougher and built 6% faster per rank')),
  doctrine('spellblades', T('奥术研修', 'Arcane study'), T('每级魔法战士爆炸加 6，攻击加 8%', 'Spellblades burst for 6 more and strike 8% harder per rank')),
  doctrine('arcknights', T('星辉誓约', 'Star oath'), T('每级魔法骑士生命和攻击加 9%', 'Arcane knights gain 9% health and attack per rank')),
  doctrine('balloons', T('浮空学', 'Aeronautics'), T('每级气球飞快 10%，爆炸加 6', 'Balloons fly 10% faster and burst for 6 more per rank')),
  doctrine('eagles', T('驯鹰术', 'Falconry'), T('每级飞鹰飞快 5%，攻击加 13%', 'Eagles fly 5% faster and strike 13% harder per rank')),
  doctrine('griffins', T('狮鹫契约', 'Griffin pact'), T('每级狮鹫生命加 10%，出兵快 7%', 'Griffins are 10% tougher and trained 7% faster per rank')),
]
export const RESEARCH_BY_ID = new Map(RESEARCH.map(r => [r.id, r]))
/** Lab level a given rank of a study needs. */
export const labNeed = (r: Research, rank: number) => Math.min(4, r.need + Math.floor((rank - 1) / 2))
export const researchCost = (r: Research, rank: number) => Math.round(r.cost * (1 + .62 * (rank - 1)) / 5) * 5
export const researchTime = (r: Research, rank: number) => r.time * (1 + .22 * (rank - 1))
/** How much faster than a new one a lab of some level studies. */
export const studyPace = (level: number) => 1 + .12 * (level - 1)

/** Gold for the step from `level` to the next one. */
export const upgradeCost = (k: BuildKind, level: number) => {
  const c = planOf(k).cost
  if (isLab(k)) return Math.round(c * [.7, 1.1, 1.6][level - 1] / 5) * 5
  return Math.round(c * [.75, 1.1, 1.6, 2.2][level - 1] / 5) * 5
}
/** The hero puts on more with every second study in arms or vigour, up to five steps, as soldiers do with the levels of their camp. */
export const heroKit = (s: Studies) => 1 + Math.ceil(((s['hero-power'] ?? 0) + (s['hero-life'] ?? 0)) / 2)
export const topLevel = (k: BuildKind) => (isLab(k) ? 4 : MAX_LEVEL)
/** Gold for one more rank of a skill. */
export const skillCost = (k: BuildKind, rank: number) => Math.round(planOf(k).cost * [.9, 1.35, 1.9][rank - 1] / 5) * 5

/** What has been studied so far: ranks by research id. */
export type Studies = Record<string, number>
const rank = (s: Studies, id: string) => s[id] ?? 0

/** Towers help, but in this kingdom it is the soldiers who win: what is left of a tower's harm beside the numbers above. */
const HELP = .66
export function towerStats(kind: TowerKind, level: number, spec: number, skills: readonly number[], studies: Studies): TowerStats {
  const plan = TOWER_PLANS[kind], s = plan.base(level)
  s.tower = kind; s.level = level; s.spec = spec
  if (spec) {
    const c = plan.callings[spec - 1]
    c.apply(s)
    c.skills.forEach((k, i) => { if (skills[i]) k.apply(s, skills[i]) })
  }
  const k = 1 + .12 * rank(studies, kind === 'arrow' || kind === 'cannon' || kind === 'bomb' ? 'shot' : 'runes')
  s.dmg *= k * HELP; s.burn *= k * HELP; s.poolDmg *= k * HELP
  if (s.style !== 'cone') s.reload /= 1 + .06 * rank(studies, 'gears')
  else s.dmg *= 1 + .06 * rank(studies, 'gears')
  s.range *= 1 + .04 * rank(studies, 'sights')
  return s
}
export function campStats(kind: CampKind, level: number, spec: number, skills: readonly number[], studies: Studies): CampStats {
  const plan = CAMP_PLANS[kind], s = plan.base(level)
  if (spec) {
    const c = plan.callings[spec - 1]
    c.apply(s)
    c.skills.forEach((k, i) => { if (skills[i]) k.apply(s, skills[i]) })
  }
  const air = !!UNITS[s.unit].air, way = rank(studies, `way-${kind}`)
  s.atk *= 1 + .1 * rank(studies, 'weapon')
  s.hp *= 1 + .1 * rank(studies, 'armour')
  s.interval *= .95 ** rank(studies, 'supply')
  if (air) { const k = 1 + .1 * rank(studies, 'wings'); s.atk *= k; s.hp *= k }
  if (way) switch (kind) {
    case 'barracks': s.batch += way; s.cap += 3 * way; break
    case 'archers': s.atk *= 1 + .1 * way; s.range += .6 * way; break
    case 'warriors': s.atk *= 1 + .12 * way; s.vsCover += .2 * way; break
    case 'knights': s.speed *= 1 + .05 * way; s.charge += .35 * way; break
    case 'mechs': s.hp *= 1 + .12 * way; s.interval *= .94 ** way; break
    case 'spellblades': s.burst += 6 * way; s.atk *= 1 + .08 * way; break
    case 'arcknights': s.hp *= 1 + .09 * way; s.atk *= 1 + .09 * way; break
    case 'balloons': s.speed *= 1 + .1 * way; s.burst += 6 * way; break
    case 'eagles': s.speed *= 1 + .05 * way; s.atk *= 1 + .13 * way; break
    case 'griffins': s.hp *= 1 + .1 * way; s.interval *= .93 ** way
  }
  return s
}

/** The magic core. */
export const CORE = { hp: 1000, range: 11.5, reload: 1.1, dmg: 16, targets: 2, radius: 2.3 }
export const HERO = { hp: 320, atk: 60, range: 9.5, reload: .62, dmg: 15, targets: 2, respawn: 16, build: 9 }
export const LIMITS = { walls: 24, mines: 4, labs: 2, /** Studies that may wait in one lab. */ studies: 6, /** Camps the fortress can feed. Any more share the same provisions, and all of them train more slowly. */ camps: 8 }
