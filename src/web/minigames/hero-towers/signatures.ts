// The two skills only one hero has. Each works by a rule of its own that no tower and no other hero offers, so that choosing a
// hero means choosing a way to fight. What they do in battle is in heroArts.ts, how they look in heroArtsView.ts.
import type { HeroSkillDef, HeroSkillId } from './hero'
import { tx, type Text } from './types'

type Ranks = number[]
/** Numbers in arrays go by skill rank. Damage grows with the campaign like that of the other skills. */
export type SignatureEffect =
  /** The hero rides this far at most and throws aside whoever stands in the way. */
  | { kind: 'charge'; len: number; width: number; dmg: Ranks; stun: Ranks }
  /** Holds up to `hold` ground foes at the rim. What they would have struck comes back as a shockwave when it is taken down. */
  | { kind: 'bulwark'; r: number; dur: Ranks; hold: Ranks; dmg: Ranks; back: Ranks }
  /** Leaps from foe to foe. Each one slain gives another leap, up to `more`. */
  | { kind: 'flash'; hops: Ranks; more: number; dmg: Ranks; reach: number; range: number; burn: number }
  /** Every burning foe on the map takes what the fire had left to do times `mul` at once, and more on top. */
  | { kind: 'detonate'; dmg: Ranks; mul: Ranks; r: number }
  /** Shoots on the run, `rate` times as fast, two arrows at a time. */
  | { kind: 'gale'; dur: Ranks; rate: Ranks; reach: number; stride: number }
  /** Hunts the strongest foe on the map and drags flyers to the ground. */
  | { kind: 'falcon'; dur: Ranks; dmg: Ranks; amp: Ranks; ground: Ranks }
  /** Ice that a heavy blow shatters. */
  | { kind: 'freeze'; r: number; delay: number; t: Ranks; dmg: Ranks; shatter: Ranks }
  /** Whoever steps in comes out `back` metres further up the road, once each. */
  | { kind: 'gate'; r: number; dur: Ranks; back: Ranks; limit: Ranks }
  | { kind: 'mines'; count: Ranks; gap: number; dmg: Ranks; r: number; stun: Ranks; life: number }
  /** Ground foes with no more health than `cap` change sides. */
  | { kind: 'convert'; r: number; count: Ranks; cap: Ranks; life: Ranks }
  /** Allies who fall inside get up again, once each. */
  | { kind: 'hymn'; r: number; dur: Ranks; heal: Ranks; rise: Ranks; slow: number }
  /** A herd or a drake that follows the road towards the enemy's gate. */
  | { kind: 'stampede'; len: Ranks; dmg: Ranks; push: number; stun: number; width: number; speed: number }
  | { kind: 'patrol'; len: Ranks; dmg: Ranks; burn: Ranks; width: number; speed: number }
  | { kind: 'bear'; dur: Ranks; mul: Ranks; hold: Ranks; slam: { every: number; r: number; dmg: Ranks; stun: number } }
  | { kind: 'lances'; count: Ranks; dmg: Ranks; pin: Ranks; delay: number }
  /** Single blows on one of the linked foes are felt by all the others. */
  | { kind: 'fate'; r: number; count: Ranks; dur: Ranks; share: Ranks }
  /** Foes who fall inside rise for the hero. */
  | { kind: 'risen'; r: number; dur: Ranks; count: Ranks; hp: Ranks; life: number }

const pick = (values: Ranks, rank: number) => values[Math.max(1, Math.min(values.length, rank)) - 1]
const pct = (v: number) => Math.round(v * 100)

/** The first of the two is there from the start and has five ranks, the second opens at hero level 3 and has four. */
function own(id: HeroSkillId, name: Text, targeted: boolean, cd: Ranks, effect: SignatureEffect, desc: (at: (values: Ranks) => number) => Text): HeroSkillDef {
  const first = cd.length === 5
  return { id, name, targeted, maxRank: cd.length, unlock: first ? 1 : 3, base: first ? 1 : 0, own: true, cd: r => pick(cd, r), effect,
    desc: r => desc(values => pick(values, r)) }
}

const CHARGE = { dmg: [70, 115, 170, 235, 310], stun: [1, 1.15, 1.3, 1.45, 1.6] }
const WALL = { dur: [6, 7, 8, 9], hold: [10, 13, 16, 20], dmg: [80, 130, 190, 260], back: [.5, .65, .8, 1] }
const FLASH = { hops: [4, 5, 6, 7, 8], dmg: [70, 110, 160, 220, 290] }
const EMBERS = { dmg: [60, 95, 140, 190], mul: [2, 2.4, 2.8, 3.2] }
const GALE = { dur: [5, 5.5, 6, 6.5, 7], rate: [2, 2.2, 2.4, 2.6, 2.8] }
const FALCON = { dur: [12, 14, 16, 18], dmg: [60, 95, 140, 190], amp: [.2, .26, .32, .38], ground: [3, 3.5, 4, 4.5] }
const ICE = { t: [2, 2.3, 2.6, 2.9, 3.2], dmg: [20, 32, 46, 62, 80], shatter: [110, 175, 250, 340, 445] }
const GATE = { dur: [4, 5, 6, 7], back: [12, 15, 18, 21], limit: [8, 11, 14, 18] }
const MINES = { count: [5, 6, 7, 8], dmg: [110, 170, 240, 320], stun: [.8, 1, 1.2, 1.4] }
const FAITH = { count: [2, 3, 4, 5, 6], cap: [160, 250, 360, 500, 680], life: [16, 17, 18, 19, 20] }
const HYMN = { dur: [8, 9, 10, 11], heal: [30, 42, 56, 72], rise: [.4, .5, .6, .7] }
const HERD = { len: [6.5, 7, 7.5, 8, 8.5], dmg: [70, 115, 170, 235, 310] }
const BEAR = { dur: [12, 14, 16, 18], mul: [1.6, 1.8, 2, 2.2], hold: [4, 5, 6, 8], slam: [50, 80, 120, 165] }
const PATROL = { len: [9, 10, 11, 12, 13], dmg: [55, 90, 130, 180, 240], burn: [14, 22, 32, 44, 58] }
const LANCES = { count: [4, 5, 6, 7], dmg: [150, 240, 350, 480], pin: [1.6, 2, 2.4, 2.8] }
const FATE = { count: [5, 6, 7, 8, 9], dur: [6, 6.5, 7, 7.5, 8], share: [.25, .3, .35, .4, .45] }
const RISEN = { dur: [9, 10, 11, 12], count: [6, 8, 10, 12], hp: [.5, .6, .7, .8] }

export const SIGNATURES = {
  // ------------------------------------------------------------ knight
  starCharge: own('starCharge', tx('晨星冲阵', 'Dawnstar Charge'), true, [30, 29, 28, 27, 26],
    { kind: 'charge', len: 6.5, width: 1.1, ...CHARGE },
    at => tx(`朝指定方向策马冲锋，把沿途的地面敌人撞到路边，造成 ${at(CHARGE.dmg)} 物理伤害并震晕 ${at(CHARGE.stun)} 秒，最后停在冲锋的终点`,
      `Rides down every ground foe in a line for ${at(CHARGE.dmg)} physical damage, throwing them aside and stunning them for ${at(CHARGE.stun)}s. Ends where the ride ends`)),
  oathwall: own('oathwall', tx('誓约壁垒', 'Oathwall'), false, [52, 48, 44, 40],
    { kind: 'bulwark', r: 3, ...WALL },
    at => tx(`立起巨盾 ${at(WALL.dur)} 秒，把走近的地面敌人拦在盾外，最多 ${at(WALL.hold)} 名，圈内友军只受一半伤害。收盾时把挨过的打击化作冲击波还回去，至少 ${at(WALL.dmg)} 伤害`,
      `Plants a great shield for ${at(WALL.dur)}s that holds up to ${at(WALL.hold)} ground foes at its rim and halves the damage allies inside take. Then every blow it stopped comes back as a shockwave of at least ${at(WALL.dmg)} damage`)),
  // ------------------------------------------------------------ flame assassin
  flashfire: own('flashfire', tx('焰影连闪', 'Flashfire'), false, [27, 26, 25, 24, 23],
    { kind: 'flash', more: 5, reach: 7, range: 4.2, burn: .12, ...FLASH },
    at => tx(`化作火光在敌人之间连闪 ${at(FLASH.hops)} 次，每次造成 ${at(FLASH.dmg)} 物理伤害并点燃。击杀一名就多闪一次，最多多闪 5 次，最后回到原处`,
      `Leaps between foes ${at(FLASH.hops)} times, dealing ${at(FLASH.dmg)} physical damage and setting each on fire. Every kill grants another leap, up to 5. Ends where she started`)),
  emberburst: own('emberburst', tx('余烬引爆', 'Emberburst'), false, [36, 33, 30, 27],
    { kind: 'detonate', r: 1.3, ...EMBERS },
    at => tx(`引爆全场正在燃烧的敌人，剩下的火焰伤害变成 ${at(EMBERS.mul)} 倍一次打出，另加 ${at(EMBERS.dmg)} 魔法伤害并波及旁边。火焰塔点的火也算`,
      `Every burning foe on the map explodes: what the fire had left to do lands at once times ${at(EMBERS.mul)}, plus ${at(EMBERS.dmg)} magic damage that spills over. Fire set by towers counts too`)),
  // ------------------------------------------------------------ ranger
  galeVolley: own('galeVolley', tx('流风连珠', 'Windrunner Volley'), false, [28, 27, 26, 25, 24],
    { kind: 'gale', reach: 1.6, stride: 1.35, ...GALE },
    at => tx(`${at(GALE.dur)} 秒内边跑边射：跑得更快，射得更远，出手快到 ${at(GALE.rate)} 倍，每轮连发两箭`,
      `For ${at(GALE.dur)}s she shoots on the run: faster on her feet, longer reach, ${at(GALE.rate)}× the pace and two arrows at a time`)),
  falcon: own('falcon', tx('猎鹰', 'Hunting Falcon'), false, [50, 46, 42, 38],
    { kind: 'falcon', ...FALCON },
    at => tx(`放出猎鹰 ${at(FALCON.dur)} 秒，先扑天上的，再扑全场最强的，每次造成 ${at(FALCON.dmg)} 物理伤害，并让它多受 ${pct(at(FALCON.amp))}% 伤害。飞行敌人会被拽到地面 ${at(FALCON.ground)} 秒，地面的塔也能打到`,
      `A falcon hunts for ${at(FALCON.dur)}s, flyers first, then the strongest foe on the map. Each dive deals ${at(FALCON.dmg)} physical damage and makes the prey take ${pct(at(FALCON.amp))}% more; flyers are dragged to the ground for ${at(FALCON.ground)}s, where every tower can reach them`)),
  // ------------------------------------------------------------ sorceress
  icelock: own('icelock', tx('冰封碎裂', 'Icebreaker'), true, [31, 30, 29, 28, 27],
    { kind: 'freeze', r: 2.3, delay: .4, ...ICE },
    at => tx(`把一圈敌人冻成冰块 ${at(ICE.t)} 秒，造成 ${at(ICE.dmg)} 魔法伤害。冻住的敌人再挨一记重击就会碎裂，追加 ${at(ICE.shatter)} 伤害并溅到旁边`,
      `Freezes a circle of foes for ${at(ICE.t)}s and deals ${at(ICE.dmg)} magic damage. One heavy blow shatters the ice for ${at(ICE.shatter)} more, and the shards hit those beside`)),
  starGate: own('starGate', tx('星界之门', 'Star Gate'), true, [60, 56, 52, 48],
    { kind: 'gate', r: 1.25, ...GATE },
    at => tx(`在道路上打开星门 ${at(GATE.dur)} 秒，踏进去的地面敌人会退回 ${at(GATE.back)} 米远的来路上，最多送走 ${at(GATE.limit)} 名，首领只退一小段`,
      `Opens a gate on the road for ${at(GATE.dur)}s. Ground foes who step in come out ${at(GATE.back)}m back up the road, ${at(GATE.limit)} at most; bosses only a short way`)),
  // ------------------------------------------------------------ engineer (his other one is the gun turret)
  minefield: own('minefield', tx('连环地雷', 'Minefield'), true, [44, 41, 38, 35],
    { kind: 'mines', gap: 1.2, r: 1.5, life: 45, ...MINES },
    at => tx(`沿道路埋下 ${at(MINES.count)} 颗地雷，踩中就炸，造成 ${at(MINES.dmg)} 物理伤害并震晕 ${at(MINES.stun)} 秒。埋在土里看不出来，队列躲不开`,
      `Buries ${at(MINES.count)} mines along the road that blow up underfoot for ${at(MINES.dmg)} physical damage and a ${at(MINES.stun)}s stun. Nobody sees them, so no rank can step aside`)),
  // ------------------------------------------------------------ priestess
  conversion: own('conversion', tx('感化', 'Conversion'), true, [34, 32, 30, 28, 26],
    { kind: 'convert', r: 2.3, ...FAITH },
    at => tx(`感化圈内最多 ${at(FAITH.count)} 名生命不超过 ${at(FAITH.cap)} 的地面敌人，他们会调转兵器为你作战 ${at(FAITH.life)} 秒`,
      `Up to ${at(FAITH.count)} ground foes in the circle with no more than ${at(FAITH.cap)} health turn round and fight for you for ${at(FAITH.life)}s`)),
  dawnHymn: own('dawnHymn', tx('黎明圣歌', 'Dawn Hymn'), true, [52, 48, 44, 40],
    { kind: 'hymn', r: 3.2, slow: .75, ...HYMN },
    at => tx(`圣歌在一片区域回荡 ${at(HYMN.dur)} 秒：友军每秒回复 ${at(HYMN.heal)} 生命，倒下的人会带着 ${pct(at(HYMN.rise))}% 生命重新站起来，每人一次，敌人减速`,
      `A hymn rings out for ${at(HYMN.dur)}s: allies inside heal ${at(HYMN.heal)} a second, whoever falls gets up once with ${pct(at(HYMN.rise))}% health, and foes slow down`)),
  // ------------------------------------------------------------ beastcaller
  stampede: own('stampede', tx('兽群奔腾', 'Stampede'), true, [50, 48, 46, 44, 42],
    { kind: 'stampede', push: 1.6, stun: .5, width: 1.05, speed: 8.5, ...HERD },
    at => tx(`唤来兽群，从指定处沿道路迎着敌人冲出 ${at(HERD.len)} 米，踏过的地面敌人受到 ${at(HERD.dmg)} 物理伤害并被撞退`,
      `A herd charges ${at(HERD.len)}m up the road against the enemy, trampling ground foes for ${at(HERD.dmg)} physical damage and driving them back`)),
  bearForm: own('bearForm', tx('巨熊化身', 'Bear Form'), false, [60, 56, 52, 48],
    { kind: 'bear', dur: BEAR.dur, mul: BEAR.mul, hold: BEAR.hold, slam: { every: 3, r: 2.3, dmg: BEAR.slam, stun: .8 } },
    at => tx(`化身巨熊 ${at(BEAR.dur)} 秒：生命和伤害提高到 ${at(BEAR.mul)} 倍，一次能拦住 ${at(BEAR.hold)} 名敌人，每 3 秒重踏地面，造成 ${at(BEAR.slam)} 伤害并震晕周围`,
      `Becomes a great bear for ${at(BEAR.dur)}s: ${at(BEAR.mul)}× health and damage, holds ${at(BEAR.hold)} foes at once, and every 3s a stomp deals ${at(BEAR.slam)} damage and stuns those around`)),
  // ------------------------------------------------------------ drake lord
  drakePatrol: own('drakePatrol', tx('飞龙巡弋', 'Drake Patrol'), true, [52, 50, 48, 46, 44],
    { kind: 'patrol', width: 1, speed: 12, ...PATROL },
    at => tx(`飞龙从指定处沿道路迎着敌人飞出 ${at(PATROL.len)} 米，一路喷吐龙焰，对地面和空中敌人造成 ${at(PATROL.dmg)} 魔法伤害，再每秒灼烧 ${at(PATROL.burn)} 点，持续 3 秒`,
      `A drake flies ${at(PATROL.len)}m up the road breathing fire: ${at(PATROL.dmg)} magic damage to ground and air foes, then ${at(PATROL.burn)} a second for 3s`)),
  skyLances: own('skyLances', tx('龙枪天降', 'Rain of Lances'), false, [52, 48, 44, 40],
    { kind: 'lances', delay: .55, ...LANCES },
    at => tx(`${at(LANCES.count)} 支龙枪从天而降，刺向全场最强的敌人，每支造成 ${at(LANCES.dmg)} 物理伤害，并把它钉住 ${at(LANCES.pin)} 秒。飞行敌人会被钉到地面`,
      `${at(LANCES.count)} lances fall on the strongest foes of the whole map for ${at(LANCES.dmg)} physical damage each, pinning them for ${at(LANCES.pin)}s. Flyers are nailed to the ground`)),
  // ------------------------------------------------------------ shadow commander
  fateThreads: own('fateThreads', tx('命运丝线', 'Threads of Fate'), true, [30, 29, 28, 27, 26],
    { kind: 'fate', r: 2.8, ...FATE },
    at => tx(`用丝线连住最多 ${at(FATE.count)} 名敌人 ${at(FATE.dur)} 秒。一名挨了单体攻击，其余的也各受 ${pct(at(FATE.share))}% 伤害。范围伤害和灼烧不会传过去`,
      `Ties up to ${at(FATE.count)} foes together for ${at(FATE.dur)}s. A single blow on one is felt by each of the others at ${pct(at(FATE.share))}%. Area damage and burns do not pass on`)),
  deadMarch: own('deadMarch', tx('亡者军势', 'March of the Dead'), true, [58, 54, 50, 46],
    { kind: 'risen', r: 4, life: 14, ...RISEN },
    at => tx(`${at(RISEN.dur)} 秒内倒在圈里的敌人会化作亡灵，带着生前 ${pct(at(RISEN.hp))}% 的生命为你作战 14 秒，最多 ${at(RISEN.count)} 名`,
      `For ${at(RISEN.dur)}s foes who fall in the circle rise as shades with ${pct(at(RISEN.hp))}% of their health and fight for you for 14s, ${at(RISEN.count)} at most`)),
} satisfies Partial<Record<HeroSkillId, HeroSkillDef>>
