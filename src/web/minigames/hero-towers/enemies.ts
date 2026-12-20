import { BOSSES } from './bosses'
import { tx, type EnemyDef } from './types'

// Base values are for level 1. Each level multiplies health and bounty, and
// bosses scale further with the region they guard.
const e = (def: EnemyDef) => def

export const ENEMIES: Record<string, EnemyDef> = {
  grunt: e({ id: 'grunt', name: tx('绿皮小兵', 'Goblin Grunt'), model: 'grunt', scale: 1, hp: 36, speed: 1.15, armor: 0, mr: 0,
    bounty: 4, lives: 1, dmg: [2, 4], interval: 1, traits: ['swarm'], height: .8,
    blurb: tx('成群冲锋的小兵，数量多但很脆。', 'Weak but many; they come in crowds.') }),
  wolf: e({ id: 'wolf', name: tx('迅狼', 'Dire Wolf'), model: 'wolf', scale: 1, hp: 30, speed: 2.1, armor: 0, mr: 0,
    bounty: 5, lives: 1, dmg: [2, 3], interval: .8, traits: ['fast'], height: .65,
    blurb: tx('跑得飞快，提前在路口拦截。', 'Very fast. Meet them early.') }),
  orc: e({ id: 'orc', name: tx('兽人战士', 'Orc Brute'), model: 'orc', scale: 1, hp: 110, speed: .95, armor: .15, mr: 0,
    bounty: 9, lives: 1, dmg: [5, 9], interval: 1.1, traits: [], height: 1.25,
    blurb: tx('皮糙肉厚的步兵，有少量护甲。', 'Tough foot soldiers with light armor.') }),
  knight: e({ id: 'knight', name: tx('铁甲骑士', 'Iron Knight'), model: 'knight', scale: 1, hp: 170, speed: .85, armor: .6, mr: 0,
    bounty: 15, lives: 2, dmg: [8, 12], interval: 1.2, traits: ['armored'], height: 1.3,
    blurb: tx('重甲骑士，物理伤害效果差，用魔法对付。', 'Heavy armor shrugs off physical hits. Use magic.') }),
  shaman: e({ id: 'shaman', name: tx('巫医', 'Witch Doctor'), model: 'shaman', scale: 1, hp: 100, speed: .95, armor: 0, mr: .6,
    bounty: 13, lives: 1, dmg: [4, 6], interval: 1.2, heal: { amount: 26, r: 3, cd: 5 }, escort: true, traits: ['magicResist', 'healer'], height: 1.05,
    blurb: tx('魔抗很高，还会给周围同伴回血。', 'Resists magic and heals allies around it.') }),
  golem: e({ id: 'golem', name: tx('岩石魔像', 'Rock Golem'), model: 'golem', scale: 1, hp: 620, speed: .55, armor: .45, mr: .2,
    bounty: 36, lives: 3, dmg: [18, 26], interval: 1.6, slowResist: .5, traits: ['tank', 'armored'], height: 1.65,
    blurb: tx('血厚、护甲高、走得慢的大块头。', 'Huge health and armor, but slow.') }),
  wraith: e({ id: 'wraith', name: tx('幽影', 'Wraith'), model: 'wraith', scale: 1, hp: 85, speed: 1.45, armor: 0, mr: .5,
    bounty: 12, lives: 1, dmg: [5, 8], interval: 1, ethereal: true, traits: ['ethereal', 'magicResist'], height: 1.25,
    blurb: tx('虚体，士兵和城墙都拦不住。', 'Ethereal: soldiers and walls cannot stop it.') }),
  warlock: e({ id: 'warlock', name: tx('暗巫', 'Dark Warlock'), model: 'warlock', scale: 1, hp: 150, speed: .9, armor: 0, mr: .75,
    bounty: 18, lives: 2, dmg: [6, 10], interval: 1.3, disable: { r: 6, dur: 3, cd: 9 }, traits: ['magicResist', 'disabler'], height: 1.25,
    blurb: tx('会封住附近的防御塔，优先击杀。', 'Disables nearby towers. Kill it first.') }),
  troll: e({ id: 'troll', name: tx('巨魔', 'Troll Berserker'), model: 'troll', scale: 1, hp: 260, speed: 1.05, armor: .25, mr: .1,
    bounty: 20, lives: 2, dmg: [10, 15], interval: 1.1, regen: 7, traits: ['regen'], height: 1.55,
    blurb: tx('会快速再生，要集中火力。', 'Regenerates quickly. Focus fire.') }),
  spider: e({ id: 'spider', name: tx('毒蛛', 'Brood Spider'), model: 'spider', scale: 1, hp: 70, speed: 1.55, armor: .1, mr: .1,
    bounty: 7, lives: 1, dmg: [3, 5], interval: .9, spawnOnDeath: { kind: 'spiderling', count: 2 }, traits: ['fast', 'splitter'], height: .55,
    blurb: tx('死后分裂出两只小蜘蛛。', 'Splits into two spiderlings when it dies.') }),
  spiderling: e({ id: 'spiderling', name: tx('小蜘蛛', 'Spiderling'), model: 'spider', scale: .5, hp: 16, speed: 1.9, armor: 0, mr: 0,
    bounty: 1, lives: 1, dmg: [1, 2], interval: .8, traits: ['fast', 'swarm'], height: .3 }),
  skeleton: e({ id: 'skeleton', name: tx('亡骨兵', 'Risen Bones'), model: 'skeleton', scale: 1, tint: '#d9a0ff', hp: 55, speed: 1.05, armor: .25, mr: .3,
    bounty: 4, lives: 1, dmg: [3, 5], interval: 1, traits: ['swarm'], height: 1.05,
    blurb: tx('成群出现的骷髅，物理和魔法都有抗性。', 'Skeletons in crowds with some armor and magic resist.') }),
  bat: e({ id: 'bat', name: tx('吸血蝠', 'Vampire Bat'), model: 'bat', scale: 1, hp: 38, speed: 1.9, armor: 0, mr: 0,
    bounty: 5, lives: 1, dmg: [0, 0], interval: 1, flying: true, traits: ['air', 'fast'], height: .5,
    blurb: tx('会飞，只有对空的塔、英雄和精灵能打到。', 'Flies. Only anti-air towers, the hero and elves can hit it.') }),
  gargoyle: e({ id: 'gargoyle', name: tx('石像鬼', 'Gargoyle'), model: 'gargoyle', scale: 1, hp: 170, speed: 1.15, armor: .5, mr: 0,
    bounty: 15, lives: 2, dmg: [0, 0], interval: 1, flying: true, traits: ['air', 'armored'], height: .8,
    blurb: tx('护甲很厚的飞行石像。', 'A heavily armored flyer.') }),
  wyvern: e({ id: 'wyvern', name: tx('飞龙', 'Wyvern'), model: 'wyvern', scale: 1, hp: 290, speed: 1.35, armor: .2, mr: .4,
    bounty: 24, lives: 2, dmg: [0, 0], interval: 1, flying: true, traits: ['air', 'magicResist'], height: .9,
    blurb: tx('血厚的飞龙，魔抗较高。', 'A tough flyer with good magic resist.') }),

  // Specialists: healers, summoners, mounts, fusing pairs, throwers, guards and marksmen.
  boarrider: e({ id: 'boarrider', name: tx('野猪骑手', 'Boar Rider'), model: 'boarrider', scale: 1, hp: 150, speed: 1.65, armor: .2, mr: 0,
    bounty: 9, lives: 1, dmg: [5, 8], interval: .9, dismount: { kind: 'raider' }, traits: ['mounted', 'fast'], height: 1.35,
    blurb: tx('骑着战猪冲锋。先打死坐骑，落地的骑手还会继续前进。', 'Charges on a war boar. Kill the mount first; the rider fights on foot.') }),
  raider: e({ id: 'raider', name: tx('落马掠夺者', 'Unhorsed Raider'), model: 'raider', scale: 1, hp: 70, speed: 1.05, armor: .1, mr: 0,
    bounty: 5, lives: 1, dmg: [4, 6], interval: 1, traits: [], height: .9 }),
  crossbow: e({ id: 'crossbow', name: tx('弩手', 'Crossbowman'), model: 'crossbow', scale: 1, hp: 95, speed: .95, armor: .2, mr: 0,
    bounty: 11, lives: 1, dmg: [4, 6], interval: 1.1, ranged: { range: 3.8, dmg: [10, 15], cd: 1.7 }, escort: true, traits: ['ranged'], height: 1.15,
    blurb: tx('远程射击士兵、英雄和路障，木栅栏挡不了多久。', 'Shoots soldiers, the hero and barricades from range. Walls will not hold long.') }),
  medic: e({ id: 'medic', name: tx('战地医师', 'Field Mender'), model: 'medic', scale: 1, hp: 90, speed: .95, armor: 0, mr: .3,
    bounty: 12, lives: 1, dmg: [3, 5], interval: 1.2, heal: { amount: 60, r: 3.6, cd: 3, beam: true }, escort: true, traits: ['healer'], height: 1.1,
    blurb: tx('用治疗光束给受伤最重的同伴回血，优先击杀。', 'Beams healing into the most wounded ally. Kill it first.') }),
  mudling: e({ id: 'mudling', name: tx('泥怪', 'Mudling'), model: 'mudling', scale: 1, hp: 60, speed: 1.2, armor: .3, mr: 0,
    bounty: 5, lives: 1, dmg: [3, 5], interval: 1, fuse: { with: 'emberling', into: 'magmabrute', r: 1.3 }, traits: ['fusion'], height: .65,
    blurb: tx('泥怪碰上火怪会合体成熔岩兽，趁它们分开时消灭。', 'A mudling that meets an emberling fuses into a magma brute. Kill them apart.') }),
  emberling: e({ id: 'emberling', name: tx('火怪', 'Emberling'), model: 'emberling', scale: 1, hp: 50, speed: 1.45, armor: 0, mr: .4,
    bounty: 5, lives: 1, dmg: [3, 5], interval: 1, fuse: { with: 'mudling', into: 'magmabrute', r: 1.3 }, traits: ['fusion'], height: .65 }),
  magmabrute: e({ id: 'magmabrute', name: tx('熔岩兽', 'Magma Brute'), model: 'magmabrute', scale: 1, hp: 420, speed: .75, armor: .4, mr: .4,
    bounty: 24, lives: 3, dmg: [16, 24], interval: 1.4, traits: ['tank', 'armored', 'magicResist'], height: 1.85 }),
  summoner: e({ id: 'summoner', name: tx('召唤师', 'Conjurer'), model: 'summoner', scale: 1, hp: 140, speed: .85, armor: 0, mr: .55,
    bounty: 18, lives: 2, dmg: [5, 8], interval: 1.2, summon: { kind: 'skeleton', count: 2, cd: 7 }, escort: true, traits: ['summoner', 'magicResist'], height: 1.25,
    blurb: tx('边走边召唤亡骨兵，拖得越久骷髅越多。', 'Raises skeletons as it walks. The longer it lives, the more bones.') }),
  hurler: e({ id: 'hurler', name: tx('投掷巨人', 'Imp Hurler'), model: 'hurler', scale: 1, hp: 480, speed: .6, armor: .25, mr: .15,
    bounty: 30, lives: 3, dmg: [14, 22], interval: 1.5, hurl: { kind: 'imp', count: 1, cd: 4.5, ahead: 6 }, traits: ['thrower', 'tank'], height: 2.05,
    blurb: tx('把背篓里的小鬼扔到前方的路上，小鬼跑得飞快。', 'Throws imps from its basket far ahead along the road. Imps are fast.') }),
  imp: e({ id: 'imp', name: tx('飞掷小鬼', 'Hurled Imp'), model: 'imp', scale: 1, hp: 30, speed: 2.2, armor: 0, mr: 0,
    bounty: 2, lives: 1, dmg: [2, 3], interval: .7, traits: ['fast', 'swarm'], height: .55 }),

  // Swarms: very fragile, but they come by the dozen and splash towers sweep them away.
  rat: e({ id: 'rat', name: tx('窜鼠', 'Scurry Rat'), model: 'rat', scale: 1, hp: 11, speed: 1.75, armor: 0, mr: 0,
    bounty: 1, lives: 1, dmg: [1, 2], interval: .8, traits: ['swarm', 'fast'], height: .35,
    blurb: tx('一碰就倒，却成群成片地涌来。炮塔、炸弹这类溅射伤害一扫一片。', 'Falls to a touch but pours in by the dozen. Cannons, bombs and other splash sweep them away.') }),
  scarab: e({ id: 'scarab', name: tx('甲壳虫', 'Shell Scarab'), model: 'scarab', scale: 1, hp: 13, speed: 1.25, armor: .5, mr: 0,
    bounty: 1, lives: 1, dmg: [1, 2], interval: .9, traits: ['swarm', 'armored'], height: .35,
    blurb: tx('成群爬来的硬壳小虫，箭矢打不穿，用魔法或炮火。', 'Hard-shelled swarms that shrug off arrows. Use magic or shells.') }),
  gremlin: e({ id: 'gremlin', name: tx('火花小魔', 'Gremlin'), model: 'gremlin', scale: 1, hp: 16, speed: 1.35, armor: 0, mr: .55,
    bounty: 1, lives: 1, dmg: [1, 3], interval: .9, traits: ['swarm', 'magicResist'], height: .55,
    blurb: tx('一大群不怕魔法的小魔，用炮塔和炸弹清场。', 'Hordes of magic-proof imps. Clear them with cannons and bombs.') }),
  crow: e({ id: 'crow', name: tx('鸦群', 'Carrion Crow'), model: 'crow', scale: 1, hp: 11, speed: 1.8, armor: 0, mr: 0,
    bounty: 1, lives: 1, dmg: [0, 0], interval: 1, flying: true, traits: ['air', 'swarm'], height: .4,
    blurb: tx('黑压压的一片从天上飞来，雷电塔的连锁和防空溅射最管用。', 'A black cloud of birds. Chain lightning and anti-air splash work best.') }),
  slime: e({ id: 'slime', name: tx('小史莱姆', 'Slimelet'), model: 'slime', scale: 1, hp: 24, speed: 1.1, armor: 0, mr: .2,
    bounty: 1, lives: 1, dmg: [2, 3], interval: 1, traits: ['swarm'], height: .4 }),
  drummer: e({ id: 'drummer', name: tx('战鼓手', 'War Drummer'), model: 'drummer', scale: 1, hp: 130, speed: .9, armor: .15, mr: .1,
    bounty: 12, lives: 1, dmg: [4, 6], interval: 1.2, haste: { r: 3.4, mul: 1.45, dur: 3.5, cd: 7 }, escort: true, traits: ['haste'], height: 1.2,
    blurb: tx('躲在队伍中间擂鼓，周围的敌人越跑越快，优先击杀。', 'Drums from inside the column so everyone near it runs faster. Kill it first.') }),
  aegis: e({ id: 'aegis', name: tx('盾卫', 'Aegis Warden'), model: 'aegis', scale: 1, hp: 260, speed: .8, armor: .45, mr: .25,
    bounty: 20, lives: 2, dmg: [8, 12], interval: 1.2, guard: { r: 2.6, reduce: .35 }, traits: ['guardian', 'armored'], height: 1.35,
    blurb: tx('符文护盾让身边的敌人少受 35% 伤害，先打掉它。', 'Its rune barrier cuts damage to nearby allies by 35%. Break it first.') }),

  // Every chapter brings its own bosses; see bosses.ts.
  ...BOSSES,
}


/** First campaign level where each regular enemy can appear. */
export const ENEMY_UNLOCK: Record<string, number> = {
  grunt: 1, wolf: 2, orc: 3, bat: 4, knight: 5, boarrider: 6, shaman: 7, spider: 9, crossbow: 10, gargoyle: 11, medic: 12, wraith: 13,
  troll: 15, mudling: 16, emberling: 16, skeleton: 17, summoner: 19, golem: 21, hurler: 23, warlock: 25, aegis: 26, wyvern: 28,
  rat: 3, crow: 8, scarab: 11, drummer: 14, gremlin: 18,
}

export const TRAIT_TEXT: Record<string, { zh: string; en: string }> = {
  air: tx('飞行', 'Flying'), armored: tx('高护甲', 'Armored'), magicResist: tx('高魔抗', 'Magic resist'), fast: tx('高速', 'Fast'),
  tank: tx('重装', 'Tank'), regen: tx('再生', 'Regenerates'), ethereal: tx('虚体·无法拦截', 'Ethereal · unblockable'),
  healer: tx('治疗', 'Healer'), summoner: tx('召唤', 'Summoner'), disabler: tx('封塔', 'Disables towers'),
  swarm: tx('成群', 'Swarm'), boss: tx('首领', 'Boss'), shield: tx('护盾', 'Shield'), haste: tx('加速光环', 'Haste aura'),
  splitter: tx('死后分裂', 'Splits on death'), rubble: tx('碎石堵塔基', 'Buries pads in rubble'),
  seal: tx('封印塔基', 'Seals pads'), freeze: tx('冰冻防御塔', 'Freezes towers'),
  mounted: tx('骑乘·先杀坐骑', 'Mounted · mount first'), fusion: tx('相遇合体', 'Fuses on contact'), thrower: tx('投掷小怪', 'Throws minions'),
  guardian: tx('护盾光环', 'Guard aura'), ranged: tx('远程·拆路障', 'Ranged · breaks walls'),
  charge: tx('冲锋·穿过士兵', 'Charges through soldiers'), rage: tx('残血狂暴', 'Rages when wounded'), revive: tx('倒下后复生一次', 'Gets up once more'),
  burrow: tx('遁地前进', 'Burrows ahead'), blink: tx('闪现前进', 'Blinks ahead'), stomp: tx('震地·击晕士兵', 'Stomps · stuns soldiers'),
}
/** Supporting kinds that walk behind a tougher ally rather than running ahead of it. */
export const ESCORT_TEXT = tx('随行护卫：跟在更耐打的同伴身后', 'Escort: keeps behind a tougher ally')
