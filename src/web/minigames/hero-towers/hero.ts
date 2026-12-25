import { SIGNATURES, type SignatureEffect } from './signatures'
import { tx, type DamageType, type SoldierModel, type Text } from './types'

export const HERO_MAX_LEVEL = 20
/** Total experience needed to reach a level. Experience carries over from level to level, so each step takes longer. */
export const heroXpFor = (level: number) => (level <= 1 ? 0 : Math.round(900 * (1.36 ** (level - 1) - 1) / 10) * 10)
/** The level a hero with this much experience has reached. */
export function heroLevelFor(xp: number) {
  let level = 1
  while (level < HERO_MAX_LEVEL && xp >= heroXpFor(level + 1)) level++
  return level
}

export const FOUNDERS = ['knight','ranger','sorceress','engineer','priestess','beastcaller'] as const
export type FounderId = typeof FOUNDERS[number]
export type HeroId = FounderId | 'flameblade' | 'dragonlord' | 'shadowlord'
export type HeroSkillId =
  | 'whirlwind' | 'meteor' | 'reinforce' | 'rally'
  | 'arrowRain' | 'snare' | 'piercing' | 'eagleEye'
  | 'frostNova' | 'firestorm' | 'chainLightning' | 'timeWarp'
  | 'dynamite' | 'turret' | 'ironGuard' | 'overclock'
  | 'smite' | 'sanctuary' | 'angels' | 'blessing'
  | 'wolfPack' | 'bear' | 'roar' | 'wildCall'
  | 'emberCut' | 'cinderfall' | 'fireDance' | 'bloodOath'
  | 'wingRush' | 'skyDive' | 'wyrmFire' | 'stormCry'
  | 'soulLink' | 'nightGuard' | 'darkSeal' | 'eclipse'
  | 'gearUp'
  | 'starCharge' | 'oathwall' | 'flashfire' | 'emberburst' | 'galeVolley' | 'falcon' | 'icelock' | 'starGate' | 'minefield'
  | 'conversion' | 'dawnHymn' | 'stampede' | 'bearForm' | 'drakePatrol' | 'skyLances' | 'fateThreads' | 'deadMarch'
  | 'dragon'
type Ranks = number[]
/** What a skill does when cast; numbers in arrays go by skill rank. */
export type SkillEffect =
  | { kind: 'nova'; r: number; dmg: Ranks; type: DamageType; slow?: { f: number; t: Ranks }; stun?: Ranks; fx: string }
  | { kind: 'strike'; r: number; dmg: Ranks; type: DamageType; delay: number; burn?: number; slow?: { f: number; t: number }; stun?: Ranks
      heal?: Ranks; finisher?: boolean; airBonus?: number; fx: string }
  | { kind: 'summon'; model: SoldierModel; count: Ranks; hp: Ranks; dmg: [number, number]; dmgGrow: [number, number]; armor: number
      life: number; speed: number; scale?: number; tint: string }
  | { kind: 'rally'; speed: Ranks; heal: number; dur: number }
  | { kind: 'zone'; r: number; dur: Ranks; dps: Ranks; type: DamageType; air: boolean; slow?: number; root?: boolean; heal?: Ranks; fx: string }
  | { kind: 'chain'; jumps: Ranks; dmg: Ranks; range: number; type: DamageType; stun?: number; siphon?: number }
  | { kind: 'line'; len: number; width: number; dmg: Ranks; type: DamageType; burn?:number; push?:number }
  | { kind: 'turret'; dmg: Ranks; interval: number; range: number; life: Ranks }
  | { kind: 'warp'; f: Ranks; dur: Ranks }
  | { kind: 'mark'; r: number; amp: Ranks; dur: number }
  | { kind: 'overclock'; r: number; speed: Ranks; dur: number }
  | { kind: 'dragon' }
  | SignatureEffect
export interface HeroSkillDef {
  id: HeroSkillId
  name: Text
  targeted: boolean
  maxRank: number
  /** Hero level at which the skill can first be learned. */
  unlock: number
  /** Starting rank: the first three skills come at rank 1. */
  base: number
  cd: (rank: number) => number
  /** The longer rest it needs since heroes have skills of their own; see restOf. */
  rest?: (rank: number) => number
  desc: (rank: number) => Text
  effect: SkillEffect
  /** Gold spent on every cast. */
  gold?: (rank: number) => number
  /** Only this one hero can do it. */
  own?: boolean
}
const pick = (values: number[], rank: number) => values[Math.max(1, Math.min(values.length, rank)) - 1]
/** A rank's value from a skill's table. */
export const at = pick
const cds = (values: number[]) => (r: number) => pick(values, r)
const round = (v: number) => Math.round(v)

export const dragonCost = (r: number) => pick([150, 160, 170], r)
export const dragonDuration = (r: number) => pick([18, 22, 26], r)
export const dragonPower = (r: number) => pick([2.4, 2.8, 3.2], r)

function skill(id: HeroSkillId, name: Text, targeted: boolean, maxRank: number, unlock: number, base: number, cd: number[], effect: SkillEffect,
  desc: (rank: number) => Text, gold?: (rank: number) => number): HeroSkillDef {
  return { id, name, targeted, maxRank, unlock, base, cd: cds(cd), effect, desc, gold }
}
/** Seconds between two casts. A battle saved before heroes had skills of their own goes on with the short rests it was fought with:
 * back then one meteor after another did half of the towers' work. */
export const restOf = (id: HeroSkillId, rank: number, veterans: boolean) => {
  const def = HERO_SKILLS[id], r = Math.max(1, rank)
  return veterans && def.rest ? def.rest(r) : def.cd(r)
}
const DMG_ZH: Record<DamageType, string> = { physical: '物理', magic: '魔法', true: '真实' }
const DMG_EN: Record<DamageType, string> = { physical: 'physical', magic: 'magic', true: 'true' }

export const HERO_SKILLS: Record<HeroSkillId, HeroSkillDef> = {
  // ------------------------------------------------------------ knight
  whirlwind: skill('whirlwind', tx('旋风斩', 'Whirlwind'), false, 5, 1, 1, [12, 11, 10, 9, 8],
    { kind: 'nova', r: 2.7, dmg: [55, 95, 145, 210, 290], type: 'physical', fx: 'whirlwind' },
    r => tx(`挥剑旋转，对周围地面与空中敌人造成 ${pick([55, 95, 145, 210, 290], r)} 物理伤害`, `Spin to deal ${pick([55, 95, 145, 210, 290], r)} physical damage to nearby ground and air foes`)),
  meteor: skill('meteor', tx('天降流星', 'Meteor'), true, 5, 1, 1, [20, 18, 16, 14, 12],
    { kind: 'strike', r: 2.5, dmg: [100, 170, 260, 380, 520], type: 'magic', delay: .85, burn: .06, fx: 'meteor' },
    r => tx(`在指定位置召唤流星，造成 ${pick([100, 170, 260, 380, 520], r)} 魔法伤害并灼烧`, `Call a meteor for ${pick([100, 170, 260, 380, 520], r)} magic damage and burning`)),
  reinforce: skill('reinforce', tx('召唤援军', 'Reinforcements'), true, 5, 1, 1, [22, 20, 18, 16, 14],
    { kind: 'summon', model: 'footman', count: [2, 3, 3, 4, 4], hp: [110, 150, 200, 260, 330], dmg: [4, 7], dmgGrow: [2.5, 3.5], armor: .2, life: 20, speed: 2.4, tint: '#ffd27a' },
    r => tx(`在道路上召唤 ${pick([2, 3, 3, 4, 4], r)} 名民兵，坚守 20 秒`, `Summon ${pick([2, 3, 3, 4, 4], r)} militia on the road for 20 seconds`)),
  rally: skill('rally', tx('英灵战吼', 'Heroic Rally'), false, 4, 3, 0, [45, 40, 35, 30],
    { kind: 'rally', speed: [1.3, 1.45, 1.6, 1.75], heal: .3, dur: 8 },
    r => tx(`8 秒内全部防御塔攻速 +${round((pick([1.3, 1.45, 1.6, 1.75], r) - 1) * 100)}%，士兵和英雄回复 30% 生命`,
      `For 8s every tower attacks ${round((pick([1.3, 1.45, 1.6, 1.75], r) - 1) * 100)}% faster; soldiers and the hero heal 30%`)),
  // ------------------------------------------------------------ ranger
  arrowRain: skill('arrowRain', tx('箭雨', 'Arrow Rain'), true, 5, 1, 1, [16, 15, 14, 12, 10],
    { kind: 'strike', r: 2.6, dmg: [80, 135, 200, 280, 380], type: 'physical', delay: .55, slow: { f: .6, t: 2 }, fx: 'arrows' },
    r => tx(`箭矢倾泻而下，对范围内地面和空中敌人造成 ${pick([80, 135, 200, 280, 380], r)} 物理伤害并减速`,
      `Arrows pour down for ${pick([80, 135, 200, 280, 380], r)} physical damage to ground and air foes, slowing them`)),
  snare: skill('snare', tx('藤蔓缠绕', 'Vine Snare'), true, 5, 1, 1, [20, 19, 18, 16, 14],
    { kind: 'zone', r: 2.2, dur: [3, 3.5, 4, 4.5, 5], dps: [12, 18, 26, 36, 48], type: 'physical', air: false, root: true, fx: 'roots' },
    r => tx(`地面长出藤蔓，${pick([3, 3.5, 4, 4.5, 5], r)} 秒内缠住经过的地面敌人，每秒 ${pick([12, 18, 26, 36, 48], r)} 伤害`,
      `Vines hold ground foes in place for ${pick([3, 3.5, 4, 4.5, 5], r)}s, dealing ${pick([12, 18, 26, 36, 48], r)} damage a second`)),
  piercing: skill('piercing', tx('穿云箭', 'Piercing Shot'), true, 5, 1, 1, [14, 13, 12, 11, 10],
    { kind: 'line', len: 11, width: .9, dmg: [120, 200, 300, 420, 560], type: 'physical' },
    r => tx(`朝指定方向射出一箭，贯穿一路上所有敌人，造成 ${pick([120, 200, 300, 420, 560], r)} 物理伤害`,
      `A shot that pierces every foe along its line for ${pick([120, 200, 300, 420, 560], r)} physical damage`)),
  eagleEye: skill('eagleEye', tx('鹰眼标记', 'Eagle Eye'), true, 4, 3, 0, [40, 36, 32, 28],
    { kind: 'mark', r: 6, amp: [.2, .25, .3, .35], dur: 8 },
    r => tx(`标记一大片敌人，8 秒内它们受到的伤害 +${round(pick([.2, .25, .3, .35], r) * 100)}%`,
      `Marks a wide area of foes: for 8s they take ${round(pick([.2, .25, .3, .35], r) * 100)}% more damage`)),
  // ------------------------------------------------------------ sorceress
  frostNova: skill('frostNova', tx('冰霜新星', 'Frost Nova'), false, 5, 1, 1, [14, 13, 12, 11, 10],
    { kind: 'nova', r: 3.2, dmg: [45, 80, 120, 170, 230], type: 'magic', slow: { f: .45, t: [2.5, 3, 3.5, 4, 4.5] }, fx: 'frostnova' },
    r => tx(`寒气向四周爆开，造成 ${pick([45, 80, 120, 170, 230], r)} 魔法伤害并大幅减速 ${pick([2.5, 3, 3.5, 4, 4.5], r)} 秒`,
      `A burst of frost: ${pick([45, 80, 120, 170, 230], r)} magic damage and a heavy slow for ${pick([2.5, 3, 3.5, 4, 4.5], r)}s`)),
  firestorm: skill('firestorm', tx('烈焰风暴', 'Firestorm'), true, 5, 1, 1, [22, 20, 18, 16, 14],
    { kind: 'zone', r: 2.4, dur: [5, 5, 5.5, 5.5, 6], dps: [30, 48, 70, 96, 128], type: 'magic', air: true, fx: 'firestorm' },
    r => tx(`火焰风暴持续燃烧数秒，每秒对地面和空中敌人造成 ${pick([30, 48, 70, 96, 128], r)} 魔法伤害`,
      `A storm of fire that burns ground and air foes for ${pick([30, 48, 70, 96, 128], r)} magic damage a second`)),
  chainLightning: skill('chainLightning', tx('连锁闪电', 'Chain Lightning'), false, 5, 1, 1, [12, 11, 10, 9, 8],
    { kind: 'chain', jumps: [4, 5, 6, 7, 8], dmg: [70, 110, 160, 220, 290], range: 4.5, type: 'magic', stun: .4 },
    r => tx(`闪电在 ${pick([4, 5, 6, 7, 8], r)} 个敌人之间跳跃，每次 ${pick([70, 110, 160, 220, 290], r)} 魔法伤害`,
      `Lightning leaps between ${pick([4, 5, 6, 7, 8], r)} foes for ${pick([70, 110, 160, 220, 290], r)} magic damage each`)),
  timeWarp: skill('timeWarp', tx('时间扭曲', 'Time Warp'), false, 4, 3, 0, [50, 46, 42, 38],
    { kind: 'warp', f: [.75, .7, .65, .6], dur: [5, 6, 7, 8] },
    r => tx(`扭曲时间，全场敌人减速 ${round((1 - pick([.75, .7, .65, .6], r)) * 100)}%，持续 ${pick([5, 6, 7, 8], r)} 秒`,
      `Bends time: every foe on the map slows by ${round((1 - pick([.75, .7, .65, .6], r)) * 100)}% for ${pick([5, 6, 7, 8], r)}s`)),
  // ------------------------------------------------------------ engineer
  dynamite: skill('dynamite', tx('炸药包', 'Dynamite'), true, 5, 1, 1, [16, 15, 14, 12, 10],
    { kind: 'strike', r: 2.2, dmg: [90, 150, 230, 330, 450], type: 'physical', delay: 1.1, stun: [.8, 1, 1.2, 1.4, 1.6], fx: 'explosion' },
    r => tx(`扔出炸药包，爆炸造成 ${pick([90, 150, 230, 330, 450], r)} 物理伤害并震晕地面敌人`,
      `Throws dynamite: ${pick([90, 150, 230, 330, 450], r)} physical damage, stunning ground foes`)),
  turret: skill('turret', tx('机枪炮台', 'Gun Turret'), true, 5, 1, 1, [26, 24, 22, 20, 18],
    { kind: 'turret', dmg: [10, 14, 19, 25, 32], interval: .35, range: 5.5, life: [18, 20, 22, 25, 28] },
    r => tx(`在路边架起一座机枪炮台 ${pick([18, 20, 22, 25, 28], r)} 秒，快速扫射地面和空中敌人`,
      `Deploys a gun turret by the road for ${pick([18, 20, 22, 25, 28], r)}s that rakes ground and air foes`)),
  ironGuard: skill('ironGuard', tx('铁甲卫队', 'Iron Guard'), true, 5, 1, 1, [24, 22, 20, 18, 16],
    { kind: 'summon', model: 'footman', count: [2, 2, 3, 3, 4], hp: [160, 220, 290, 370, 460], dmg: [5, 8], dmgGrow: [2.4, 3.2], armor: .45, life: 22, speed: 2.2, tint: '#9fb8d6' },
    r => tx(`派出 ${pick([2, 2, 3, 3, 4], r)} 名重甲卫兵堵住道路 22 秒`, `Sends ${pick([2, 2, 3, 3, 4], r)} armoured guards to hold the road for 22 seconds`)),
  overclock: skill('overclock', tx('超频齿轮', 'Overclock'), true, 4, 3, 0, [40, 36, 32, 28],
    { kind: 'overclock', r: 6, speed: [1.4, 1.55, 1.7, 1.85], dur: 10 },
    r => tx(`为一片区域内的防御塔超频，10 秒内攻速 +${round((pick([1.4, 1.55, 1.7, 1.85], r) - 1) * 100)}%`,
      `Overclocks the towers in an area: ${round((pick([1.4, 1.55, 1.7, 1.85], r) - 1) * 100)}% faster attacks for 10s`)),
  // ------------------------------------------------------------ priestess
  smite: skill('smite', tx('圣光裁决', 'Smite'), true, 5, 1, 1, [15, 14, 13, 12, 10],
    { kind: 'strike', r: 2.2, dmg: [95, 160, 240, 340, 460], type: 'magic', delay: .5, heal: [60, 90, 130, 180, 240], fx: 'holy' },
    r => tx(`圣光落下，造成 ${pick([95, 160, 240, 340, 460], r)} 魔法伤害，并为范围内的友军回复 ${pick([60, 90, 130, 180, 240], r)} 生命`,
      `Holy light: ${pick([95, 160, 240, 340, 460], r)} magic damage, and allies there heal ${pick([60, 90, 130, 180, 240], r)}`)),
  sanctuary: skill('sanctuary', tx('圣域', 'Sanctuary'), true, 5, 1, 1, [24, 22, 20, 18, 16],
    { kind: 'zone', r: 2.8, dur: [6, 6, 6.5, 6.5, 7], dps: [8, 12, 16, 22, 28], type: 'magic', air: false, slow: .75, heal: [25, 35, 48, 64, 84], fx: 'sanctuary' },
    r => tx(`展开圣域：友军每秒回复 ${pick([25, 35, 48, 64, 84], r)} 生命，敌人减速并受到灼烧`,
      `A holy circle: allies heal ${pick([25, 35, 48, 64, 84], r)} a second, foes slow and burn`)),
  angels: skill('angels', tx('守护天使', 'Guardian Angels'), true, 5, 1, 1, [24, 22, 20, 18, 16],
    { kind: 'summon', model: 'angel', count: [1, 2, 2, 3, 3], hp: [140, 190, 250, 320, 400], dmg: [8, 12], dmgGrow: [3, 4], armor: .3, life: 22, speed: 2.8, tint: '#fff4c8' },
    r => tx(`召唤 ${pick([1, 2, 2, 3, 3], r)} 位守护天使在道路上作战 22 秒`, `Calls ${pick([1, 2, 2, 3, 3], r)} guardian angels to fight on the road for 22 seconds`)),
  blessing: skill('blessing', tx('神圣祝福', 'Blessing'), false, 4, 3, 0, [50, 45, 40, 35],
    { kind: 'rally', speed: [1.25, 1.35, 1.45, 1.55], heal: 1, dur: 8 },
    r => tx(`全场友军回满生命，8 秒内防御塔攻速 +${round((pick([1.25, 1.35, 1.45, 1.55], r) - 1) * 100)}%`,
      `Every ally heals fully and towers attack ${round((pick([1.25, 1.35, 1.45, 1.55], r) - 1) * 100)}% faster for 8s`)),
  // ------------------------------------------------------------ beastcaller
  wolfPack: skill('wolfPack', tx('狼群', 'Wolf Pack'), true, 5, 1, 1, [20, 18, 16, 15, 14],
    { kind: 'summon', model: 'wolf', count: [2, 3, 3, 4, 5], hp: [100, 135, 175, 225, 290], dmg: [7, 10], dmgGrow: [2.8, 3.6], armor: .12, life: 18, speed: 3.4, tint: '#e8e2d0' },
    r => tx(`唤来 ${pick([2, 3, 3, 4, 5], r)} 头战狼扑向敌人，持续 18 秒`, `Calls ${pick([2, 3, 3, 4, 5], r)} war wolves to pounce on foes for 18 seconds`)),
  bear: skill('bear', tx('巨熊', 'Great Bear'), true, 5, 1, 1, [30, 28, 26, 24, 22],
    { kind: 'summon', model: 'bear', count: [1, 1, 1, 1, 1], hp: [420, 580, 780, 1020, 1300], dmg: [18, 26], dmgGrow: [7, 9], armor: .35, life: 26, speed: 2.2, scale: 1.15, tint: '#f0e0c8' },
    r => tx(`召唤一头 ${pick([420, 580, 780, 1020, 1300], r)} 生命的巨熊拦路 26 秒`, `Summons a great bear with ${pick([420, 580, 780, 1020, 1300], r)} health to block the road for 26 seconds`)),
  roar: skill('roar', tx('震天咆哮', 'Thunder Roar'), false, 5, 1, 1, [16, 15, 14, 13, 12],
    { kind: 'nova', r: 3, dmg: [40, 70, 105, 150, 200], type: 'physical', stun: [1.2, 1.5, 1.8, 2.1, 2.5], fx: 'roar' },
    r => tx(`一声咆哮震晕周围敌人 ${pick([1.2, 1.5, 1.8, 2.1, 2.5], r)} 秒，并造成 ${pick([40, 70, 105, 150, 200], r)} 伤害`,
      `A roar that stuns nearby foes for ${pick([1.2, 1.5, 1.8, 2.1, 2.5], r)}s and deals ${pick([40, 70, 105, 150, 200], r)} damage`)),
  wildCall: skill('wildCall', tx('狂野呼唤', 'Call of the Wild'), false, 4, 3, 0, [45, 40, 35, 30],
    { kind: 'rally', speed: [1.25, 1.4, 1.55, 1.7], heal: .5, dur: 9 },
    r => tx(`9 秒内全部防御塔和士兵攻速 +${round((pick([1.25, 1.4, 1.55, 1.7], r) - 1) * 100)}%，友军回复一半生命`,
      `For 9s towers and soldiers attack ${round((pick([1.25, 1.4, 1.55, 1.7], r) - 1) * 100)}% faster; allies heal half their health`)),
  // ------------------------------------------------------------ everyone
  emberCut: skill('emberCut',tx('焰刃穿心','Ember Cut'),true,5,1,1,[13,12,11,10,9],
    {kind:'line',len:7.4,width:.86,dmg:[78,136,200,290,395],type:'physical',burn:.11},
    r=>tx(`双刃贯穿直线，造成 ${pick([78,136,200,290,395],r)} 物理伤害并灼烧 3 秒`,`Twin blades pierce a line for ${pick([78,136,200,290,395],r)} physical damage and burn for 3s.`)),
  cinderfall: skill('cinderfall',tx('烬灭','Cinderfall'),true,5,1,1,[18,17,16,14,13],
    {kind:'strike',r:1.65,dmg:[86,135,195,285,380],type:'magic',delay:.26,finisher:true,fx:'cinderfall'},
    r=>tx(`交叉斩击造成 ${pick([86,135,195,285,380],r)} 魔法伤害，生命低于 40% 的敌人受双倍伤害`,`Crosscut for ${pick([86,135,195,285,380],r)} magic damage. Double damage below 40% health.`)),
  fireDance: skill('fireDance',tx('流火舞','Fire Dance'),false,5,1,1,[14,13,12,11,10],
    {kind:'nova',r:2.3,dmg:[72,120,186,249,346],type:'physical',fx:'fireDance'},
    r=>tx(`双刀环斩，周围敌人受到 ${pick([72,120,186,249,346],r)} 物理伤害`,`Whirl both blades for ${pick([72,120,186,249,346],r)} physical damage around you.`)),
  bloodOath: skill('bloodOath',tx('赤焰追猎','Fire Hunt'),true,4,3,0,[34,31,28,25],
    {kind:'mark',r:2.8,amp:[.32,.39,.46,.53],dur:6},
    r=>tx(`标记一小群敌人 6 秒，受到的伤害增加 ${32+7*(r-1)}%`,`Expose a small group for 6s. They take ${32+7*(r-1)}% more damage.`)),
  wingRush: skill('wingRush',tx('裂风龙枪','Gale Lance'),true,5,1,1,[17,16,15,14,13],
    {kind:'line',len:9,width:1.1,dmg:[78,132,202,283,390],type:'physical',push:1.7},
    r=>tx(`贯穿敌人造成 ${pick([78,132,202,283,390],r)} 物理伤害，击退非首领敌人`,`Pierce a line for ${pick([78,132,202,283,390],r)} physical damage. Push back non-bosses.`)),
  skyDive: skill('skyDive',tx('苍龙俯冲','Sky Dive'),true,5,1,1,[18,17,16,15,13],
    {kind:'strike',r:2.25,dmg:[88,149,222,308,407],type:'magic',delay:.46,airBonus:.65,fx:'skyDive'},
    r=>tx(`俯冲造成 ${pick([88,149,222,308,407],r)} 魔法伤害，对空中敌人额外造成 65% 伤害`,`Dive for ${pick([88,149,222,308,407],r)} magic damage. Flyers take 65% more.`)),
  wyrmFire: skill('wyrmFire',tx('龙息焚道','Drake Breath'),true,5,1,1,[24,22,21,19,18],
    {kind:'zone',r:2,dur:[4,4,4.5,4.5,5],dps:[26,44,60,83,105],type:'magic',air:true,fx:'firestorm'},
    r=>tx(`龙息每秒对地面和空中敌人造成 ${pick([26,44,60,83,105],r)} 魔法伤害`,`Drake fire deals ${pick([26,44,60,83,105],r)} magic damage per second to ground and air enemies.`)),
  stormCry: skill('stormCry',tx('震翼长啸','Tempest Cry'),false,4,3,0,[38,34,30,26],
    {kind:'nova',r:4.2,dmg:[105,160,220,290],stun:[1.4,1.7,2,2.3],type:'magic',fx:'stormCry'},
    r=>tx(`震晕周围敌人并造成 ${pick([105,160,220,290],r)} 魔法伤害`,`Stun nearby enemies for ${pick([105,160,220,290],r)} magic damage.`)),
  soulLink: skill('soulLink',tx('汲魂锁链','Soul Link'),false,5,1,1,[14,13,12,11,10],
    {kind:'chain',jumps:[3,4,5,6,7],dmg:[90,138,190,245,330],range:3.6,type:'magic',siphon:.02},
    r=>tx(`魂链弹射至多 ${r+2} 人，每命中一人恢复自身 2% 生命`,`Drain up to ${r+2} enemies. Each hit restores 2% of your maximum health.`)),
  nightGuard: skill('nightGuard',tx('幽冥影卫','Night Guard'),true,5,1,1,[23,22,21,19,18],
    {kind:'summon',model:'skeleton',count:[2,2,3,3,4],hp:[135,188,244,304,360],dmg:[6,9],dmgGrow:[2,3.5],armor:.21,life:18,speed:2.7,tint:'#c18cff'},
    r=>tx(`召唤 ${pick([2,2,3,3,4],r)} 名影卫阻挡敌军 18 秒`,`Summon ${pick([2,2,3,3,4],r)} shadow guards to hold the road for 18s.`)),
  darkSeal: skill('darkSeal',tx('蚀骨暗印','Dark Seal'),true,5,1,1,[25,24,22,20,18],
    {kind:'mark',r:3.25,amp:[.15,.19,.23,.27,.31],dur:7},
    r=>tx(`暗印持续 7 秒，敌人受到的伤害增加 ${15+4*(r-1)}%`,`Mark foes for 7s to take ${15+4*(r-1)}% more damage.`)),
  eclipse: skill('eclipse',tx('长夜降临','Nightfall'),true,4,3,0,[44,40,36,32],
    {kind:'zone',r:3.2,dur:[5,5.5,6,6.5],dps:[25,38,56,73],type:'magic',air:true,slow:.48,fx:'eclipse'},
    r=>tx(`召唤夜幕使敌人减速 52%，每秒造成 ${pick([25,38,56,73],r)} 魔法伤害`,`Shroud an area in night. Slow foes by 52% and deal ${pick([25,38,56,73],r)} magic damage per second.`)),
  // The engineer's gears once more, for a kit in which they are there from the start.
  gearUp: skill('gearUp', tx('超频齿轮', 'Overclock'), true, 5, 1, 1, [46, 44, 42, 40, 38],
    { kind: 'overclock', r: 6, speed: [1.3, 1.42, 1.54, 1.66, 1.78], dur: 9 },
    r => tx(`为一片区域内的防御塔超频，9 秒内攻速 +${round((pick([1.3, 1.42, 1.54, 1.66, 1.78], r) - 1) * 100)}%`,
      `Overclocks the towers in an area: ${round((pick([1.3, 1.42, 1.54, 1.66, 1.78], r) - 1) * 100)}% faster attacks for 9s`)),
  ...SIGNATURES,
  dragon: skill('dragon', tx('飞龙变身', 'Dragon Rider'), false, 3, 4, 0, [90, 80, 70], { kind: 'dragon' },
    r => tx(`花费 ${dragonCost(r)} 金币骑上飞龙 ${dragonDuration(r)} 秒：飞行移动更快，龙焰范围攻击地面和空中，伤害约为普通攻击的 ${dragonPower(r)} 倍。英雄 4 级自动解锁`,
      `Spend ${dragonCost(r)} gold to ride a dragon for ${dragonDuration(r)}s: fly faster and breathe fire on ground and air for about ${dragonPower(r)}× normal damage. Unlocks at hero level 4`),
    r => dragonCost(r)),
}
const REST: Partial<Record<HeroSkillId, number[]>> = {
  whirlwind: [21, 20, 19, 18, 17],
  meteor: [48, 46, 43, 40, 37],
  arrowRain: [40, 38, 36, 34, 32],
  snare: [30, 29, 28, 27, 26],
  firestorm: [46, 44, 42, 39, 36],
  chainLightning: [24, 23, 22, 21, 20],
  dynamite: [38, 36, 34, 32, 30],
  turret: [36, 34, 32, 30, 28],
  smite: [33, 32, 31, 29, 27],
  angels: [36, 34, 32, 30, 28],
  wolfPack: [32, 30, 28, 27, 26],
  roar: [26, 25, 24, 23, 22],
  cinderfall: [38, 36, 34, 32, 30],
  fireDance: [24, 23, 22, 21, 20],
  wingRush: [32, 31, 30, 29, 28],
  skyDive: [44, 42, 40, 38, 36],
  soulLink: [22, 21, 20, 19, 18],
  darkSeal: [36, 34, 32, 30, 28],
}
for (const [id, values] of Object.entries(REST)) HERO_SKILLS[id as HeroSkillId].rest = cds(values)
HERO_SKILLS.turret.own = true
/** Skills that land on everybody in reach at once. In the campaign a crowd weakens them: see HERO_PACE in engine.ts. */
export const landsOnCrowd = (id: HeroSkillId) => ['nova', 'strike', 'line', 'zone', 'charge', 'bulwark', 'detonate', 'freeze', 'mines', 'stampede', 'patrol'].includes(HERO_SKILLS[id].effect.kind)
/** Words for each kind of skill damage, used in the hero card. */
export const damageWord = (type: DamageType, zh: boolean) => (zh ? DMG_ZH[type] : DMG_EN[type])

/** A hero's numbers at level 1 and how much they grow per level (half as fast past level 12). */
export interface HeroBase {
  hp: number; hpGrow: number; dmg: [number, number]; dmgGrow: [number, number]; armor: number; armorGrow: number; armorMax: number
  interval: number; rangedInterval: number; rangedRange: number; rangedMul: number; speed: number; respawn: number
}
export interface HeroDef {
  id: HeroId
  name: Text
  title: Text
  /** One line on how the hero fights. */
  role: Text
  blurb: Text
  /** Sculpt drawn for the hero. */
  model: string
  icon: string
  color: string
  /** Level that must be cleared before the hero joins (0 from the start). */
  unlock: number
  base: HeroBase
  /** Its thrown or shot attack: projectile style and damage type. */
  shot: { style: 'hero' | 'arrow' | 'magic' | 'bolt'; type: DamageType }
  /** Two everyday skills, the two only this hero has, and the dragon everybody can ride. */
  skills: HeroSkillId[]
  /** The kit before heroes had skills of their own, for battles saved back then. */
  before: HeroSkillId[]
  /** Share taken off the price of walls. */
  wallDiscount?: number
}
export const HEROES: Record<HeroId, HeroDef> = {
  knight: {
    id: 'knight', name: tx('艾琳', 'Aileen'), title: tx('晨星骑士', 'Dawnstar Knight'), role: tx('近战坦克 · 范围伤害', 'Melee tank · area damage'),
    blurb: tx('身披重甲的骑士。策马冲开敌阵，再立起巨盾，把整队敌人挡在城前。', 'An armoured knight who rides through a column, then plants her shield and holds the rest of it.'),
    model: 'hero', icon: 'sword', color: '#ffd166', unlock: 0,
    base: { hp: 300, hpGrow: 48, dmg: [13, 19], dmgGrow: [3.4, 4.4], armor: .2, armorGrow: .025, armorMax: .55, interval: .95, rangedInterval: 1.15, rangedRange: 4.8, rangedMul: .55, speed: 3.8, respawn: 14 },
    shot: { style: 'hero', type: 'magic' }, skills: ['whirlwind', 'meteor', 'starCharge', 'oathwall', 'dragon'], before: ['whirlwind', 'meteor', 'reinforce', 'rally', 'dragon'],
  },
  ranger: {
    id: 'ranger', name: tx('林岚', 'Linlan'), title: tx('风行游侠', 'Windwalker Ranger'), role: tx('远程物理 · 点杀', 'Ranged physical · picks off targets'),
    blurb: tx('射程最远的弓手，能边跑边射。她的猎鹰专找最强的敌人，会把飞行怪拽到地面。', 'The longest reach, and she shoots on the run. Her falcon hunts the strongest foe and drags flyers to the ground.'),
    model: 'ranger', icon: 'bow', color: '#8fd36a', unlock: 5,
    base: { hp: 240, hpGrow: 36, dmg: [10, 15], dmgGrow: [2.6, 3.6], armor: .1, armorGrow: .015, armorMax: .35, interval: 1, rangedInterval: .7, rangedRange: 6.2, rangedMul: .85, speed: 4.3, respawn: 12 },
    shot: { style: 'arrow', type: 'physical' }, skills: ['arrowRain', 'snare', 'galeVolley', 'falcon', 'dragon'], before: ['arrowRain', 'snare', 'piercing', 'eagleEye', 'dragon'],
  },
  sorceress: {
    id: 'sorceress', name: tx('萝莎', 'Rosa'), title: tx('星辉法师', 'Starlight Sorceress'), role: tx('远程魔法 · 控场', 'Ranged magic · crowd control'),
    blurb: tx('把敌人冻成冰块再敲碎，或者打开星门把他们送回来路。身体脆弱，要站远些。', 'Freezes foes for others to shatter, or opens a gate that sends them back up the road. Fragile, so keep her at a distance.'),
    model: 'sorceress', icon: 'wand', color: '#b98cff', unlock: 12,
    base: { hp: 220, hpGrow: 34, dmg: [12, 18], dmgGrow: [3.2, 4.2], armor: .05, armorGrow: .01, armorMax: .25, interval: 1.1, rangedInterval: 1, rangedRange: 5.6, rangedMul: .8, speed: 3.6, respawn: 13 },
    shot: { style: 'magic', type: 'magic' }, skills: ['firestorm', 'chainLightning', 'icelock', 'starGate', 'dragon'], before: ['frostNova', 'firestorm', 'chainLightning', 'timeWarp', 'dragon'],
  },
  engineer: {
    id: 'engineer', name: tx('布隆', 'Brom'), title: tx('工匠大师', 'Master Engineer'), role: tx('工事 · 炮台 · 防御塔增益', 'Walls · turrets · tower boosts'),
    blurb: tx('修筑工事便宜四分之一。架炮台，埋地雷，给防御塔超频，敌人躲不开他的地雷。', 'Builds walls for a quarter less. Turrets, overclocked towers, and mines that nobody can step away from.'),
    model: 'engineer', icon: 'gear', color: '#f0a050', unlock: 20,
    base: { hp: 280, hpGrow: 42, dmg: [12, 17], dmgGrow: [3, 4], armor: .25, armorGrow: .02, armorMax: .5, interval: 1, rangedInterval: 1.3, rangedRange: 5.2, rangedMul: .7, speed: 3.5, respawn: 14 },
    shot: { style: 'bolt', type: 'physical' }, skills: ['dynamite', 'gearUp', 'turret', 'minefield', 'dragon'], before: ['dynamite', 'turret', 'ironGuard', 'overclock', 'dragon'], wallDiscount: .25,
  },
  priestess: {
    id: 'priestess', name: tx('瑟琳', 'Serin'), title: tx('圣光祭司', 'Priestess of Light'), role: tx('治疗 · 支援 · 魔法', 'Healing · support · magic'),
    blurb: tx('让弱小的敌人倒戈，让倒下的友军重新站起来。身边兵营越多，她越有用。', 'Weak foes change sides for her, and fallen allies get up again. The more soldiers around her, the better.'),
    model: 'priestess', icon: 'halo', color: '#fff0a0', unlock: 30,
    base: { hp: 250, hpGrow: 38, dmg: [11, 16], dmgGrow: [2.8, 3.8], armor: .15, armorGrow: .02, armorMax: .45, interval: 1, rangedInterval: 1.05, rangedRange: 5.4, rangedMul: .7, speed: 3.7, respawn: 12 },
    shot: { style: 'hero', type: 'magic' }, skills: ['smite', 'angels', 'conversion', 'dawnHymn', 'dragon'], before: ['smite', 'sanctuary', 'angels', 'blessing', 'dragon'],
  },
  beastcaller: {
    id: 'beastcaller', name: tx('托戈', 'Togo'), title: tx('荒野召唤师', 'Wild Beastcaller'), role: tx('近战 · 召唤野兽', 'Melee · summons beasts'),
    blurb: tx('皮糙肉厚的野人首领。兽群替他把敌军撞回去，他自己能化身巨熊，一个人堵住整条路。', 'A tough chieftain. His herd drives a column back, and as a great bear he blocks the road by himself.'),
    model: 'beastcaller', icon: 'paw', color: '#d9a066', unlock: 40,
    base: { hp: 360, hpGrow: 55, dmg: [16, 22], dmgGrow: [3.8, 4.8], armor: .18, armorGrow: .02, armorMax: .48, interval: .9, rangedInterval: 1.2, rangedRange: 4.6, rangedMul: .6, speed: 3.9, respawn: 14 },
    shot: { style: 'hero', type: 'physical' }, skills: ['wolfPack', 'roar', 'stampede', 'bearForm', 'dragon'], before: ['wolfPack', 'bear', 'roar', 'wildCall', 'dragon'],
  },
  flameblade: {
    id:'flameblade', name:tx('绯岚','Faye'), title:tx('火焰刺客','Flame Assassin'), role:tx('近战 · 灼烧 · 收割','Melee · burn · finishers'),
    blurb:tx('在敌人之间连闪，杀得越多闪得越久，再把全场的火一起引爆。身法轻快，但经不起围攻。','Leaps from foe to foe, longer with every kill, then sets off every fire on the map at once. Fast but fragile.'),
    model:'flameblade', icon:'twinFire', color:'#ff784a', unlock:3,
    base:{hp:232,hpGrow:34,dmg:[13,18],dmgGrow:[3,3.9],armor:.09,armorGrow:.012,armorMax:.3,interval:.72,rangedInterval:1.2,rangedRange:4.3,rangedMul:.6,speed:4.85,respawn:12},
    shot:{style:'bolt',type:'physical'}, skills:['cinderfall','fireDance','flashfire','emberburst','dragon'], before:['emberCut','cinderfall','fireDance','bloodOath','dragon'],
  },
  dragonlord: {
    id:'dragonlord', name:tx('苍隼','Cael'), title:tx('飞龙领主','Drake Lord'), role:tx('龙枪 · 击退 · 对空','Lance · knockback · anti-air'),
    blurb:tx('飞龙沿路巡弋，一把火烧过整条道。龙枪从天而降，把最强的敌人连同飞行怪一起钉在地上。','His drake sets a whole road on fire, and his lances fall on the strongest foes and nail even flyers to the ground.'),
    model:'dragonlord', icon:'dragon', color:'#6ce1f4', unlock:8,
    base:{hp:310,hpGrow:46,dmg:[14,19],dmgGrow:[3.2,4],armor:.19,armorGrow:.02,armorMax:.49,interval:1.04,rangedInterval:1.23,rangedRange:5.7,rangedMul:.8,speed:3.9,respawn:15},
    shot:{style:'hero',type:'magic'}, skills:['wingRush','skyDive','drakePatrol','skyLances','dragon'], before:['wingRush','skyDive','wyrmFire','stormCry','dragon'],
  },
  shadowlord: {
    id:'shadowlord', name:tx('夜铎','Vesper'), title:tx('暗影统领','Shadow Commander'), role:tx('召唤 · 汲取 · 破阵','Summons · drain · expose'),
    blurb:tx('用丝线把敌人的命连在一起，单体塔打一个，全体都疼。倒在他脚下的敌人会爬起来为他作战。','Ties foes together so that one arrow hurts them all. Those who fall around him get up and fight for him.'),
    model:'shadowlord', icon:'shadeCrown', color:'#c196ff', unlock:16,
    base:{hp:255,hpGrow:38,dmg:[11,16],dmgGrow:[2.9,3.7],armor:.1,armorGrow:.015,armorMax:.37,interval:1.05,rangedInterval:1.08,rangedRange:5.4,rangedMul:.77,speed:3.7,respawn:14},
    shot:{style:'magic',type:'magic'}, skills:['soulLink','darkSeal','fateThreads','deadMarch','dragon'], before:['soulLink','nightGuard','darkSeal','eclipse','dragon'],
  },
}
export const HERO_ORDER: HeroId[] = ([...FOUNDERS,'flameblade','dragonlord','shadowlord'] as HeroId[]).sort((a,b)=>HEROES[a].unlock-HEROES[b].unlock)
export const HERO_NAME = tx('晨星骑士 · 艾琳', 'Aileen, Dawnstar Knight')
export const heroFullName = (id: HeroId) => {
  const h = HEROES[id]
  return tx(h.title.zh + ' · ' + h.name.zh, h.name.en + ', ' + h.title.en)
}

export function heroStats(level: number, id: HeroId = 'knight') {
  const b = HEROES[id].base
  // Growth slows to half past level 12, so a seasoned hero helps without taking over.
  const n = Math.min(level, 12) - 1 + Math.max(0, level - 12) * .5
  return {
    hp: b.hp + b.hpGrow * n,
    dmg: [b.dmg[0] + b.dmgGrow[0] * n, b.dmg[1] + b.dmgGrow[1] * n] as [number, number],
    armor: Math.min(b.armorMax, b.armor + b.armorGrow * n),
    interval: b.interval,
    rangedInterval: b.rangedInterval,
    rangedRange: b.rangedRange,
    rangedMul: b.rangedMul,
    speed: b.speed,
    respawn: b.respawn,
  }
}
/** The skills a hero takes into battle. */
export const kitOf = (id: HeroId, veterans = true) => (veterans ? HEROES[id].skills : HEROES[id].before)
/** Ranks a hero starts with before any points are spent; the dragon comes free at its unlock level. */
export function baseRanks(id: HeroId, level: number, kit = kitOf(id)) {
  const ranks: Partial<Record<HeroSkillId, number>> = {}
  for (const sk of kit) ranks[sk] = HERO_SKILLS[sk].base + (sk === 'dragon' && level >= HERO_SKILLS.dragon.unlock ? 1 : 0)
  return ranks as Record<HeroSkillId, number>
}
/** Saved ranks checked against the hero's level: anything not affordable falls back to the starting ranks, and points that went into a
 * skill the hero no longer has are free again. */
export function validRanks(id: HeroId, level: number, saved?: Partial<Record<string, number>>, kit = kitOf(id)) {
  const ranks = baseRanks(id, level, kit)
  if (!saved) return { ranks, points: level - 1 }
  let points = level - 1
  for (const sk of kit) {
    const def = HERO_SKILLS[sk]
    const want = Math.max(ranks[sk], Math.min(def.maxRank, Math.floor(saved[sk] ?? 0)))
    const extra = want - ranks[sk]
    if (extra > 0 && extra <= points && level >= def.unlock) { ranks[sk] = want; points -= extra }
  }
  return { ranks, points }
}
/** Hero experience kept between levels, and the ranks bought with it. */
export interface HeroSave { xp: number; ranks: Partial<Record<string, number>> }

export type BarrierKind = 'barricade' | 'stonewall' | 'spikes' | 'archwall' | 'cannonwall' | 'fortress'
/** A gun on a wall: it fires by itself at enemies in range, its damage grows with the campaign like the hero's. */
export interface TurretDef { style: 'arrow' | 'cannon'; dmg: [number, number]; interval: number; range: number; splash?: number; air: boolean
  /** Height of the muzzle above the road. */
  y: number }
export interface BarrierDef {
  kind: BarrierKind; name: Text; desc: Text; cost: number; hp: number; armor: number; unlock: number
  turrets?: TurretDef[]
  /** Only this many of the kind at once. */
  limit?: number
  /** Clear road kept around it; bigger works need more room. */
  room?: number
}
export const BARRIERS: Record<BarrierKind, BarrierDef> = {
  barricade: { kind: 'barricade', name: tx('木栅栏', 'Barricade'), desc: tx('拦住地面敌人，直到被拆毁', 'Holds ground enemies until it is torn down'),
    cost: 40, hp: 260, armor: .2, unlock: 1 },
  spikes: { kind: 'spikes', name: tx('尖刺陷阱', 'Spike Trap'), desc: tx('刺伤并减速经过的地面敌人，可触发 24 次', 'Stabs and slows ground enemies, 24 triggers'),
    cost: 60, hp: 24, armor: 0, unlock: 2 },
  stonewall: { kind: 'stonewall', name: tx('石墙', 'Stone Wall'), desc: tx('更坚固的城墙，需要英雄 3 级', 'A sturdier wall, needs hero level 3'),
    cost: 90, hp: 720, armor: .45, unlock: 3 },
  archwall: { kind: 'archwall', name: tx('箭楼墙', 'Archer Wall'), desc: tx('石墙上加一座箭楼，连弩自动射击地面和空中的敌人',
    'A wall with a timber archer tower whose repeating crossbow shoots ground and air foes'),
    cost: 150, hp: 900, armor: .45, unlock: 5, turrets: [{ style: 'arrow', dmg: [11, 17], interval: .75, range: 6, air: true, y: 2.8 }] },
  cannonwall: { kind: 'cannonwall', name: tx('炮墙', 'Cannon Wall'), desc: tx('厚墙中间架一门火炮，轰击成群的地面敌人',
    'A thick wall with a cannon on its bastion that shells crowds of ground foes'),
    cost: 220, hp: 1150, armor: .5, unlock: 8, turrets: [{ style: 'cannon', dmg: [34, 52], interval: 2.1, range: 6.5, splash: 1.5, air: false, y: 2.3 }] },
  fortress: { kind: 'fortress', name: tx('小型堡垒', 'Field Fort'), desc: tx('满级英雄才能修筑。双联火炮加两侧角楼的连弩，能扛住整波敌人，同时只能有一座',
    'Needs a max-level hero. Twin cannons and crossbows in its corner towers hold back a whole wave; only one at a time'),
    cost: 420, hp: 2600, armor: .55, unlock: 12, limit: 1, room: 3.4, turrets: [
      { style: 'cannon', dmg: [46, 70], interval: 1.6, range: 7, splash: 1.7, air: false, y: 3.65 },
      { style: 'arrow', dmg: [13, 20], interval: .55, range: 6.5, air: true, y: 2.7 },
      { style: 'arrow', dmg: [13, 20], interval: .55, range: 6.5, air: true, y: 2.7 },
    ] },
}
export const BARRIER_ORDER: BarrierKind[] = ['barricade', 'spikes', 'stonewall', 'archwall', 'cannonwall', 'fortress']
export const MAX_BARRIERS = 4
export const SPIKE_DAMAGE = 24
