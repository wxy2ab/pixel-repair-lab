// Everything the two armies can field. Blue storms the city with speed, reach and siege craft;
// red holds it with shields, fire and explosions. Numbers are per level 1 building.
import type { AidDef, BuildDef, Mods, ResearchDef, SkillDef, UnitDef } from './types'
import { BLUE, RED } from './types'

const t = (zh: string, en: string) => ({ zh, en })

export const UNITS: readonly UnitDef[] = [
  { id: 'talon', side: BLUE, name: t('爪兵', 'Claw trooper'), tip: t('便宜成片，正面推进的主力', 'Cheap masses for the main push'),
    hp: 47, dps: 11, speed: 3.3, range: .5, r: .34, armor: 'light', cover: .85, vs: { building: .55, air: .4 }, bounty: 0.3 },
  { id: 'galer', side: BLUE, name: t('风弩手', 'Gale archer'), tip: t('远远消耗，擅长打飞行单位', 'Drains from afar, strong against fliers'),
    hp: 26, dps: 7.9, speed: 3.1, range: 6.5, r: .32, armor: 'light', vs: { building: .35, air: 1.9, heavy: .8 }, bounty: 0.36 },
  { id: 'wolf', side: BLUE, name: t('苍狼骑', 'Wolf rider'), tip: t('快速突击，专咬远程兵', 'Fast raiders that tear up ranged troops'),
    hp: 110, dps: 23, speed: 5.8, range: .6, r: .45, armor: 'light', cover: .5, vs: { light: 1.25, building: .5, air: .4 }, bounty: 0.66 },
  { id: 'ram', side: BLUE, name: t('破城车', 'Battering ram'), tip: t('直奔城门和建筑，拆得飞快', 'Heads straight for gates and buildings'),
    hp: 420, dps: 11, speed: 2.7, range: .7, r: .75, armor: 'heavy', vs: { building: 9, light: .7, air: 0 }, siege: true, bounty: 2.4 },
  { id: 'tide', side: BLUE, name: t('潮汐祭司', 'Tide priest'), tip: t('持续治疗身边的战友', 'Keeps healing the troops around it'),
    hp: 52, dps: 5, speed: 3.1, range: 5, r: .34, armor: 'light', vs: { building: .3 }, heal: 38, bounty: 0.96 },
  { id: 'falcon', side: BLUE, name: t('风隼', 'Storm falcon'), tip: t('越过城墙和河流，直扑后方', 'Flies over walls and rivers'),
    hp: 60, dps: 16, speed: 5.2, range: 2.2, r: .42, armor: 'air', vs: { building: .7, air: 1.2 }, bounty: 0.78 },
  { id: 'colossus', side: BLUE, name: t('石像巨人', 'Stone colossus'), tip: t('血厚拳重，一拳扫倒一片', 'Huge health, every punch sweeps a crowd'),
    hp: 860, dps: 54, speed: 2.1, range: 1, r: 1, armor: 'heavy', vs: { building: 1.5, air: .4 }, splash: 2.1, bounty: 7.2 },

  { id: 'warden', side: RED, name: t('赤盾卫', 'Crimson warden'), tip: t('盾厚步稳，守线的中坚', 'Sturdy shields that hold the line'),
    hp: 60, dps: 10, speed: 2.9, range: .5, r: .36, armor: 'light', cover: .7, vs: { building: .5, air: .4 }, bounty: 0.39 },
  { id: 'gunner', side: RED, name: t('火弩手', 'Fire crossbow'), tip: t('射程最远，火力凶猛', 'Longest reach with fierce fire'),
    hp: 26, dps: 8.6, speed: 2.8, range: 7, r: .32, armor: 'light', vs: { building: .35, air: 1.7, heavy: .9 }, bounty: 0.45 },
  { id: 'bomber', side: RED, name: t('爆弹小鬼', 'Bomb imp'), tip: t('冲进人堆就炸，专治密集步兵', 'Runs into crowds and explodes'),
    hp: 24, dps: 0, speed: 5.4, range: .5, r: .3, armor: 'light', suicide: true, blast: [46, 1.8], bounty: 0.33 },
  { id: 'boar', side: RED, name: t('獠骑', 'Tusk rider'), tip: t('重甲冲锋，撞开一条缺口', 'Armoured charge that opens a gap'),
    hp: 172, dps: 26, speed: 4.7, range: .7, r: .55, armor: 'heavy', cover: .6, vs: { building: .7, air: .4 }, splash: 1.1, bounty: 1.32 },
  { id: 'drummer', side: RED, name: t('战鼓手', 'War drummer'), tip: t('鼓声让身边的战友攻得更快', 'Drums make nearby troops fight faster'),
    hp: 76, dps: 5, speed: 2.9, range: 1, r: .36, armor: 'light', vs: { building: .3, air: .4 }, aura: .4, bounty: 0.96 },
  { id: 'bat', side: RED, name: t('火蝠', 'Fire bat'), tip: t('成群飞越战线，骚扰后方建筑', 'Swarms over the line to harass the rear'),
    hp: 34, dps: 11, speed: 5.6, range: .8, r: .34, armor: 'air', vs: { building: .7, light: 1.15 }, bounty: 0.48 },
  { id: 'magma', side: RED, name: t('熔岩巨人', 'Magma giant'), tip: t('倒下时爆炸，拉着一群敌人陪葬', 'Explodes when it falls and takes a crowd along'),
    hp: 900, dps: 54, speed: 2, range: 1, r: 1, armor: 'heavy', vs: { building: 1.4, air: .4 }, splash: 1.9, blast: [150, 3.2], bounty: 7.2 },
]

export const BUILDS: readonly BuildDef[] = [
  // ---- blue camps
  { id: 'talons', side: BLUE, kind: 'camp', name: t('龙爪兵营', 'Claw barracks'), tip: t('不断派出爪兵', 'Sends out claw troopers'),
    cost: 100, hp: 2000, core: 1, unit: 'talon', squad: 9, period: 2.7 },
  { id: 'galers', side: BLUE, kind: 'camp', name: t('风弩营', 'Gale range'), tip: t('不断派出风弩手', 'Sends out gale archers'),
    cost: 120, hp: 1650, core: 1, unit: 'galer', squad: 5, period: 2.7 },
  { id: 'wolves', side: BLUE, kind: 'camp', name: t('苍狼骑营', 'Wolf stable'), tip: t('不断派出苍狼骑', 'Sends out wolf riders'),
    cost: 160, hp: 2000, core: 1, unit: 'wolf', squad: 5, period: 3.3 },
  { id: 'rams', side: BLUE, kind: 'camp', name: t('攻城坊', 'Siege yard'), tip: t('不断派出破城车', 'Sends out battering rams'),
    cost: 180, hp: 2100, core: 2, unit: 'ram', squad: 1, period: 3.2 },
  { id: 'tides', side: BLUE, kind: 'camp', name: t('潮汐神殿', 'Tide shrine'), tip: t('不断派出潮汐祭司', 'Sends out tide priests'),
    cost: 170, hp: 1650, core: 2, unit: 'tide', squad: 1, period: 2.6 },
  { id: 'falcons', side: BLUE, kind: 'camp', name: t('风隼高塔', 'Falcon roost'), tip: t('不断派出飞行的风隼', 'Sends out flying falcons'),
    cost: 200, hp: 1650, core: 2, after: 'galers', unit: 'falcon', squad: 5, period: 3.8 },
  { id: 'titans', side: BLUE, kind: 'camp', name: t('巨像工坊', 'Colossus works'), tip: t('不断派出石像巨人', 'Sends out stone colossi'),
    cost: 320, hp: 2850, core: 3, after: 'guild', unit: 'colossus', squad: 1, period: 7.2 },
  // ---- blue dragons and engines
  { id: 'wyverns', side: BLUE, kind: 'battery', name: t('飞龙巢', 'Wyvern nest'), tip: t('飞龙俯冲轰炸敌军', 'Wyverns dive-bomb enemy troops'),
    cost: 200, hp: 1650, core: 1, weapon: { prey: 'units', damage: 78, radius: 2.8, cooldown: 5, range: 52, flight: 1.5, look: 'wyvern' } },
  { id: 'frosts', side: BLUE, kind: 'battery', name: t('霜龙崖', 'Frost drake crag'), tip: t('霜龙吐息，冻慢一大片敌军', 'Frost breath slows a wide crowd'),
    cost: 230, hp: 1650, core: 2, weapon: { prey: 'units', damage: 38, radius: 4.2, cooldown: 6.5, range: 48, flight: 1.6, slow: [.45, 4], look: 'frost' } },
  { id: 'blacks', side: BLUE, kind: 'battery', name: t('黑龙窟', 'Black dragon lair'), tip: t('黑龙飞越战线，专毁出兵建筑', 'Black dragons raze enemy camps'),
    cost: 290, hp: 1800, core: 2, after: 'wyverns', weapon: { prey: 'camps', damage: 60, raze: 230, radius: 2.4, cooldown: 8, range: 120, flight: 2.6, look: 'black' } },
  { id: 'storms', side: BLUE, kind: 'battery', name: t('雷霆巨弩', 'Thunder ballista'), tip: t('专打敌方的攻击建筑', 'Shoots only enemy attack buildings'),
    cost: 260, hp: 1800, core: 2, weapon: { prey: 'batteries', damage: 40, raze: 200, radius: 1.8, cooldown: 6, range: 120, flight: 1.3, look: 'bolt' } },
  { id: 'loongs', side: BLUE, kind: 'battery', name: t('苍穹神龙殿', 'Sky loong palace'), tip: t('神龙出巡，敌军和建筑都打', 'The sky loong strikes troops and buildings alike'),
    cost: 620, hp: 3300, core: 4, after: 'altar', limit: 1, weapon: { prey: 'all', damage: 150, raze: 420, radius: 4.4, cooldown: 9, range: 120, flight: 2.4, look: 'loong' } },
  // ---- blue support
  { id: 'smith', side: BLUE, kind: 'support', name: t('锻爪工坊', 'Claw forge'), tip: t('研发兵器和护甲', 'Researches weapons and armour'),
    cost: 130, hp: 1550, core: 1, research: ['edge1', 'edge2', 'edge3', 'scale1', 'scale2', 'scale3', 'march', 'breaker'] },
  { id: 'guild', side: BLUE, kind: 'support', name: t('天工院', "Engineers' guild"), tip: t('让建筑更耐用、出兵更快', 'Tougher buildings and faster camps'),
    cost: 140, hp: 1550, core: 1, research: ['beam1', 'beam2', 'grease', 'drill1', 'drill2', 'drill3', 'saddle1', 'saddle2'] },
  { id: 'altar', side: BLUE, kind: 'support', name: t('苍龙祭坛', 'Azure altar'), tip: t('研发主动技能', 'Researches active skills'),
    cost: 160, hp: 1550, core: 2, research: ['muster', 'howl', 'thunder', 'renewal'] },
  { id: 'council', side: BLUE, kind: 'support', name: t('军略帐', 'War council'), tip: t('增加战略点数和收入', 'More strategy points and income'),
    cost: 150, hp: 1450, core: 1, research: ['orders1', 'orders2', 'relay', 'tribute1', 'tribute2', 'spoils'] },

  // ---- red camps
  { id: 'wardens', side: RED, kind: 'camp', name: t('赤卫营', 'Warden hall'), tip: t('不断派出赤盾卫', 'Sends out crimson wardens'),
    cost: 100, hp: 2200, core: 1, unit: 'warden', squad: 7, period: 2.8 },
  { id: 'gunners', side: RED, kind: 'camp', name: t('火弩楼', 'Fire range'), tip: t('不断派出火弩手', 'Sends out fire crossbows'),
    cost: 130, hp: 1750, core: 1, unit: 'gunner', squad: 4, period: 2.7 },
  { id: 'bombers', side: RED, kind: 'camp', name: t('爆弹坊', 'Bomb works'), tip: t('不断派出爆弹小鬼', 'Sends out bomb imps'),
    cost: 140, hp: 1650, core: 1, unit: 'bomber', squad: 5, period: 3.2 },
  { id: 'boars', side: RED, kind: 'camp', name: t('獠骑营', 'Tusk pens'), tip: t('不断派出獠骑', 'Sends out tusk riders'),
    cost: 190, hp: 2200, core: 2, unit: 'boar', squad: 2, period: 3.1 },
  { id: 'drums', side: RED, kind: 'camp', name: t('战鼓台', 'Drum stage'), tip: t('不断派出战鼓手', 'Sends out war drummers'),
    cost: 160, hp: 1650, core: 2, unit: 'drummer', squad: 1, period: 3 },
  { id: 'bats', side: RED, kind: 'camp', name: t('火蝠穴', 'Bat cavern'), tip: t('不断派出飞行的火蝠', 'Sends out flying fire bats'),
    cost: 190, hp: 1650, core: 2, after: 'gunners', unit: 'bat', squad: 5, period: 3.6 },
  { id: 'magmas', side: RED, kind: 'camp', name: t('熔岩炉', 'Magma furnace'), tip: t('不断派出熔岩巨人', 'Sends out magma giants'),
    cost: 320, hp: 3100, core: 3, after: 'bureau', unit: 'magma', squad: 1, period: 7.2 },
  // ---- red dragons and engines
  { id: 'flames', side: RED, kind: 'battery', name: t('焰喉炮台', 'Flamethroat tower'), tip: t('射程短、射速快，守在城门后最好', 'Short reach, rapid fire. Best behind the gates'),
    cost: 150, hp: 2200, core: 1, weapon: { prey: 'units', damage: 34, radius: 2, cooldown: 1.6, range: 17, flight: .5, look: 'flame' } },
  { id: 'drakes', side: RED, kind: 'battery', name: t('赤焰飞龙巢', 'Fire drake nest'), tip: t('飞龙喷火，留下一片燃烧的地面', 'Drakes leave the ground burning'),
    cost: 210, hp: 1700, core: 1, weapon: { prey: 'units', damage: 48, radius: 2.6, cooldown: 5.5, range: 52, flight: 1.5, burn: [16, 3], look: 'drake' } },
  { id: 'bones', side: RED, kind: 'battery', name: t('骨龙墓', 'Bone dragon crypt'), tip: t('骨龙专毁出兵建筑，并让它停工', 'Bone dragons raze camps and halt them'),
    cost: 280, hp: 1800, core: 2, after: 'drakes', weapon: { prey: 'camps', damage: 50, raze: 195, radius: 2.4, cooldown: 8, range: 120, flight: 2.6, jam: 3, look: 'bone' } },
  { id: 'meteors', side: RED, kind: 'battery', name: t('陨星炮', 'Meteor cannon'), tip: t('专打攻击建筑，碎片会波及旁边', 'Hits attack buildings, with splinters around'),
    cost: 270, hp: 1900, core: 2, weapon: { prey: 'batteries', damage: 60, raze: 210, radius: 2.6, cooldown: 7, range: 120, flight: 2, spread: .4, look: 'meteor' } },
  { id: 'emperors', side: RED, kind: 'battery', name: t('炎帝龙庭', "Flame emperor's court"), tip: t('炎龙出巡，敌军和建筑都烧', 'The flame loong burns troops and buildings alike'),
    cost: 620, hp: 3300, core: 4, after: 'pyre', limit: 1, weapon: { prey: 'all', damage: 120, raze: 375, radius: 4.2, cooldown: 9, range: 120, flight: 2.4, burn: [26, 4], look: 'emperor' } },
  // ---- red support
  { id: 'furnace', side: RED, kind: 'support', name: t('赤铁锻炉', 'Redsteel forge'), tip: t('研发刀刃、塔盾和火药', 'Researches blades, shields and powder'),
    cost: 130, hp: 1650, core: 1, research: ['blade1', 'blade2', 'blade3', 'shield1', 'shield2', 'shield3', 'powder', 'homeland'] },
  { id: 'bureau', side: RED, kind: 'support', name: t('城防司', 'Rampart bureau'), tip: t('加固城墙、建筑和龙巢', 'Strengthens walls, buildings and nests'),
    cost: 140, hp: 1650, core: 1, research: ['rampart1', 'rampart2', 'brick1', 'brick2', 'cast1', 'cast2', 'cast3', 'bellows1', 'bellows2'] },
  { id: 'pyre', side: RED, kind: 'support', name: t('炎魂祭坛', 'Pyre altar'), tip: t('研发主动技能', 'Researches active skills'),
    cost: 160, hp: 1650, core: 2, research: ['drumroll', 'rage', 'firestorm', 'bulwark'] },
  { id: 'court', side: RED, kind: 'support', name: t('王庭内阁', 'Royal cabinet'), tip: t('增加战略点数和收入', 'More strategy points and income'),
    cost: 150, hp: 1550, core: 1, research: ['decree1', 'decree2', 'beacon', 'tax1', 'tax2', 'reward'] },
]

export const RESEARCH: readonly ResearchDef[] = [
  { id: 'edge1', name: t('淬锋 I', 'Keen edge I'), tip: t('全军伤害 +15%', 'All troops +15% damage'), cost: 110, seconds: 16, mods: { damage: .15 } },
  { id: 'edge2', name: t('淬锋 II', 'Keen edge II'), tip: t('全军伤害再 +15%', 'Another +15% damage'), cost: 200, seconds: 22, after: 'edge1', mods: { damage: .15 } },
  { id: 'edge3', name: t('淬锋 III', 'Keen edge III'), tip: t('全军伤害再 +20%', 'Another +20% damage'), cost: 340, seconds: 30, after: 'edge2', mods: { damage: .2 } },
  { id: 'scale1', name: t('龙鳞甲 I', 'Dragon scale I'), tip: t('全军体力 +15%', 'All troops +15% health'), cost: 110, seconds: 16, mods: { hp: .15 } },
  { id: 'scale2', name: t('龙鳞甲 II', 'Dragon scale II'), tip: t('全军体力再 +15%', 'Another +15% health'), cost: 200, seconds: 22, after: 'scale1', mods: { hp: .15 } },
  { id: 'scale3', name: t('龙鳞甲 III', 'Dragon scale III'), tip: t('全军体力再 +20%', 'Another +20% health'), cost: 340, seconds: 30, after: 'scale2', mods: { hp: .2 } },
  { id: 'march', name: t('疾行军', 'Forced march'), tip: t('全军移动 +18%', 'All troops move 18% faster'), cost: 120, seconds: 16, mods: { speed: .18 } },
  { id: 'breaker', name: t('破城锥', 'Gate breaker'), tip: t('对建筑和城墙伤害 +45%', '+45% damage to buildings and walls'), cost: 160, seconds: 20, mods: { siege: .45 } },
  { id: 'beam1', name: t('坚梁 I', 'Stout beams I'), tip: t('建筑耐久 +25%', 'Buildings +25% durability'), cost: 110, seconds: 16, mods: { build: .25 } },
  { id: 'beam2', name: t('坚梁 II', 'Stout beams II'), tip: t('建筑耐久再 +30%', 'Another +30% durability'), cost: 200, seconds: 22, after: 'beam1', mods: { build: .3 } },
  { id: 'grease', name: t('润轴油', 'Axle grease'), tip: t('建筑磨损 −35%', 'Buildings wear 35% slower'), cost: 100, seconds: 14, mods: { wear: -.35 } },
  { id: 'drill1', name: t('快训 I', 'Fast drill I'), tip: t('出兵速度 +12%', 'Camps work 12% faster'), cost: 130, seconds: 18, mods: { produce: .12 } },
  { id: 'drill2', name: t('快训 II', 'Fast drill II'), tip: t('出兵速度再 +12%', 'Another 12% faster'), cost: 230, seconds: 24, after: 'drill1', mods: { produce: .12 } },
  { id: 'drill3', name: t('快训 III', 'Fast drill III'), tip: t('出兵速度再 +16%', 'Another 16% faster'), cost: 380, seconds: 32, after: 'drill2', mods: { produce: .16 } },
  { id: 'saddle1', name: t('龙鞍 I', 'Dragon saddle I'), tip: t('攻击建筑冷却 −14%', 'Attack buildings recharge 14% faster'), cost: 150, seconds: 18, mods: { cooldown: -.14 } },
  { id: 'saddle2', name: t('龙鞍 II', 'Dragon saddle II'), tip: t('攻击建筑冷却再 −14%', 'Another 14% faster'), cost: 260, seconds: 26, after: 'saddle1', mods: { cooldown: -.14 } },
  { id: 'muster', name: t('急征号角', 'Muster horn'), tip: t('解锁技能：加速出兵', 'Unlocks a skill: faster camps'), cost: 140, seconds: 16, skill: 'muster' },
  { id: 'howl', name: t('苍狼战嚎', 'Wolf howl'), tip: t('解锁技能：全军狂攻', 'Unlocks a skill: army frenzy'), cost: 170, seconds: 20, skill: 'howl' },
  { id: 'thunder', name: t('天雷坠', 'Falling thunder'), tip: t('解锁技能：雷击一片区域', 'Unlocks a skill: strike an area'), cost: 190, seconds: 20, skill: 'thunder' },
  { id: 'renewal', name: t('潮生诀', 'Rising tide'), tip: t('解锁技能：全军回复体力', 'Unlocks a skill: heal the army'), cost: 160, seconds: 18, skill: 'renewal' },
  { id: 'orders1', name: t('密令 I', 'Secret orders I'), tip: t('战略点数 +2', '+2 strategy points'), cost: 150, seconds: 18, points: 2 },
  { id: 'orders2', name: t('密令 II', 'Secret orders II'), tip: t('战略点数 +3', '+3 strategy points'), cost: 300, seconds: 28, after: 'orders1', points: 3 },
  { id: 'relay', name: t('驿马传令', 'Courier relay'), tip: t('战略召唤冷却 −30%', 'Summons recharge 30% faster'), cost: 120, seconds: 16, mods: { aid: -.3 } },
  { id: 'tribute1', name: t('贡赋 I', 'Tribute I'), tip: t('核心产出 +20%', 'Core income +20%'), cost: 130, seconds: 16, mods: { income: .2 } },
  { id: 'tribute2', name: t('贡赋 II', 'Tribute II'), tip: t('核心产出再 +25%', 'Another +25% core income'), cost: 240, seconds: 24, after: 'tribute1', mods: { income: .25 } },
  { id: 'spoils', name: t('战利清点', 'Spoils of war'), tip: t('击败奖励 +24%', 'Bounties +24%'), cost: 140, seconds: 18, mods: { bounty: 0.24 } },

  { id: 'blade1', name: t('炽刃 I', 'Searing blade I'), tip: t('全军伤害 +15%', 'All troops +15% damage'), cost: 110, seconds: 16, mods: { damage: .15 } },
  { id: 'blade2', name: t('炽刃 II', 'Searing blade II'), tip: t('全军伤害再 +15%', 'Another +15% damage'), cost: 200, seconds: 22, after: 'blade1', mods: { damage: .15 } },
  { id: 'blade3', name: t('炽刃 III', 'Searing blade III'), tip: t('全军伤害再 +20%', 'Another +20% damage'), cost: 340, seconds: 30, after: 'blade2', mods: { damage: .2 } },
  { id: 'shield1', name: t('塔盾 I', 'Tower shield I'), tip: t('全军体力 +18%', 'All troops +18% health'), cost: 120, seconds: 16, mods: { hp: .18 } },
  { id: 'shield2', name: t('塔盾 II', 'Tower shield II'), tip: t('全军体力再 +18%', 'Another +18% health'), cost: 220, seconds: 22, after: 'shield1', mods: { hp: .18 } },
  { id: 'shield3', name: t('塔盾 III', 'Tower shield III'), tip: t('全军体力再 +22%', 'Another +22% health'), cost: 360, seconds: 30, after: 'shield2', mods: { hp: .22 } },
  { id: 'powder', name: t('烈性火药', 'Volatile powder'), tip: t('小鬼和巨人的爆炸 +45%', 'Imp and giant blasts +45%'), cost: 130, seconds: 16, mods: { blast: .45 } },
  { id: 'homeland', name: t('守土令', 'Homeland oath'), tip: t('在己方半场伤害 +25%', '+25% damage on your half'), cost: 150, seconds: 18, mods: { home: .25 } },
  { id: 'rampart1', name: t('高墙 I', 'High walls I'), tip: t('城墙城门 +40%，缓慢自愈', 'Walls and gates +40%, slowly mending'), cost: 110, seconds: 16, mods: { wall: .4 } },
  { id: 'rampart2', name: t('高墙 II', 'High walls II'), tip: t('城墙城门再 +50%', 'Another +50% for walls and gates'), cost: 200, seconds: 22, after: 'rampart1', mods: { wall: .5 } },
  { id: 'brick1', name: t('耐火砖 I', 'Fire bricks I'), tip: t('建筑耐久 +25%', 'Buildings +25% durability'), cost: 110, seconds: 16, mods: { build: .25 } },
  { id: 'brick2', name: t('耐火砖 II', 'Fire bricks II'), tip: t('建筑耐久再 +30%，磨损 −20%', 'Another +30% durability, 20% less wear'), cost: 210, seconds: 22, after: 'brick1', mods: { build: .3, wear: -.2 } },
  { id: 'cast1', name: t('铸兵 I', 'Casting line I'), tip: t('出兵速度 +12%', 'Camps work 12% faster'), cost: 130, seconds: 18, mods: { produce: .12 } },
  { id: 'cast2', name: t('铸兵 II', 'Casting line II'), tip: t('出兵速度再 +12%', 'Another 12% faster'), cost: 230, seconds: 24, after: 'cast1', mods: { produce: .12 } },
  { id: 'cast3', name: t('铸兵 III', 'Casting line III'), tip: t('出兵速度再 +16%', 'Another 16% faster'), cost: 380, seconds: 32, after: 'cast2', mods: { produce: .16 } },
  { id: 'bellows1', name: t('龙焰增压 I', 'Dragon bellows I'), tip: t('攻击建筑伤害 +20%', 'Attack buildings +20% damage'), cost: 150, seconds: 18, mods: { battery: .2 } },
  { id: 'bellows2', name: t('龙焰增压 II', 'Dragon bellows II'), tip: t('攻击建筑伤害再 +25%', 'Another +25% damage'), cost: 270, seconds: 26, after: 'bellows1', mods: { battery: .25 } },
  { id: 'drumroll', name: t('催战鼓', 'War drumroll'), tip: t('解锁技能：加速出兵', 'Unlocks a skill: faster camps'), cost: 140, seconds: 16, skill: 'drumroll' },
  { id: 'rage', name: t('血怒', 'Blood rage'), tip: t('解锁技能：全军狂攻', 'Unlocks a skill: army frenzy'), cost: 170, seconds: 20, skill: 'rage' },
  { id: 'firestorm', name: t('焚城火雨', 'Firestorm'), tip: t('解锁技能：点燃一片区域', 'Unlocks a skill: ignite an area'), cost: 190, seconds: 20, skill: 'firestorm' },
  { id: 'bulwark', name: t('铁壁阵', 'Iron bulwark'), tip: t('解锁技能：全军减伤', 'Unlocks a skill: army takes less damage'), cost: 160, seconds: 18, skill: 'bulwark' },
  { id: 'decree1', name: t('王令 I', 'Royal decree I'), tip: t('战略点数 +2', '+2 strategy points'), cost: 150, seconds: 18, points: 2 },
  { id: 'decree2', name: t('王令 II', 'Royal decree II'), tip: t('战略点数 +3', '+3 strategy points'), cost: 300, seconds: 28, after: 'decree1', points: 3 },
  { id: 'beacon', name: t('烽燧台', 'Beacon chain'), tip: t('战略召唤冷却 −30%', 'Summons recharge 30% faster'), cost: 120, seconds: 16, mods: { aid: -.3 } },
  { id: 'tax1', name: t('税赋 I', 'City tax I'), tip: t('核心产出 +20%', 'Core income +20%'), cost: 130, seconds: 16, mods: { income: .2 } },
  { id: 'tax2', name: t('税赋 II', 'City tax II'), tip: t('核心产出再 +25%', 'Another +25% core income'), cost: 240, seconds: 24, after: 'tax1', mods: { income: .25 } },
  { id: 'reward', name: t('悬赏榜', 'Bounty board'), tip: t('击败奖励 +24%', 'Bounties +24%'), cost: 140, seconds: 18, mods: { bounty: 0.24 } },
]

export const SKILLS: readonly SkillDef[] = [
  { id: 'muster', side: BLUE, name: t('急征号角', 'Muster horn'), tip: t('12 秒内出兵加快 80%', 'Camps work 80% faster for 12 s'), cooldown: 50, seconds: 12 },
  { id: 'howl', side: BLUE, name: t('苍狼战嚎', 'Wolf howl'), tip: t('10 秒内全军伤害 +45%、移动 +30%', '+45% damage and +30% speed for 10 s'), cooldown: 48, seconds: 10 },
  { id: 'thunder', side: BLUE, name: t('天雷坠', 'Falling thunder'), tip: t('点选一处，雷击重创那里的敌人和建筑', 'Pick a spot to strike troops and buildings'), cooldown: 36, area: 5 },
  { id: 'renewal', side: BLUE, name: t('潮生诀', 'Rising tide'), tip: t('全军立刻回复 60% 体力', 'The army recovers 60% health at once'), cooldown: 46 },
  { id: 'drumroll', side: RED, name: t('催战鼓', 'War drumroll'), tip: t('14 秒内出兵加快 70%', 'Camps work 70% faster for 14 s'), cooldown: 50, seconds: 14 },
  { id: 'rage', side: RED, name: t('血怒', 'Blood rage'), tip: t('9 秒内全军伤害 +65%', '+65% damage for 9 s'), cooldown: 48, seconds: 9 },
  { id: 'firestorm', side: RED, name: t('焚城火雨', 'Firestorm'), tip: t('点选一处，那里燃烧 5 秒', 'Pick a spot that burns for 5 s'), cooldown: 36, seconds: 5, area: 5.4 },
  { id: 'bulwark', side: RED, name: t('铁壁阵', 'Iron bulwark'), tip: t('10 秒内军队和建筑受伤 −45%', 'Troops and buildings take 45% less damage for 10 s'), cooldown: 52, seconds: 10 },
]

export const AIDS: readonly AidDef[] = [
  { id: 'wolfpack', side: BLUE, name: t('苍狼突袭', 'Wolf raid'), tip: t('22 名苍狼骑奔赴前线', '22 wolf riders rush to the front'), effect: 'troops', unit: 'wolf', count: 22, points: 2, cooldown: 40 },
  { id: 'statues', side: BLUE, name: t('巨像压阵', 'Colossus advance'), tip: t('3 名石像巨人奔赴前线', '3 stone colossi join the front'), effect: 'troops', unit: 'colossus', count: 3, points: 3, cooldown: 55 },
  { id: 'airdrop', side: BLUE, name: t('龙晶空投', 'Crystal airdrop'), tip: t('立刻得到一批龙晶，核心等级越高越多', 'Instant crystals, more with a higher core'), effect: 'gold', amount: 150, points: 2, cooldown: 45 },
  { id: 'aegis', side: BLUE, name: t('苍穹圣盾', 'Sky aegis'), tip: t('6 秒内军队和建筑无敌', 'Troops and buildings are invincible for 6 s'), effect: 'shield', seconds: 6, points: 3, cooldown: 70 },
  { id: 'blockade', side: BLUE, name: t('封营令', 'Camp blockade'), tip: t('敌方 10 秒无法出兵', 'Enemy camps stop for 10 s'), effect: 'jam', seconds: 10, points: 3, cooldown: 70 },
  { id: 'famine', side: BLUE, name: t('断粮计', 'Cut supplies'), tip: t('敌方 16 秒没有任何收入', 'The enemy earns nothing for 16 s'), effect: 'starve', seconds: 16, points: 2, cooldown: 60 },
  { id: 'overhaul', side: BLUE, name: t('天工抢修', 'Grand overhaul'), tip: t('所有建筑立刻修复 60%', 'All buildings regain 60% durability'), effect: 'mend', amount: .6, points: 2, cooldown: 60 },
  { id: 'skyfall', side: BLUE, name: t('神龙破阵', 'Loong breakthrough'), tip: t('神龙横扫敌军最密集的地带', 'The loong sweeps the densest enemy ranks'), effect: 'strike', amount: 260, points: 4, cooldown: 80 },
  { id: 'tuskers', side: RED, name: t('獠骑驰援', 'Tusk relief'), tip: t('12 名獠骑奔赴前线', '12 tusk riders rush to the front'), effect: 'troops', unit: 'boar', count: 12, points: 2, cooldown: 40 },
  { id: 'giants', side: RED, name: t('熔岩压阵', 'Magma advance'), tip: t('3 名熔岩巨人奔赴前线', '3 magma giants join the front'), effect: 'troops', unit: 'magma', count: 3, points: 3, cooldown: 55 },
  { id: 'treasury', side: RED, name: t('王都拨款', 'Royal treasury'), tip: t('立刻得到一批龙晶，核心等级越高越多', 'Instant crystals, more with a higher core'), effect: 'gold', amount: 150, points: 2, cooldown: 45 },
  { id: 'bastion', side: RED, name: t('不破金城', 'Golden bastion'), tip: t('6 秒内军队、建筑和城墙无敌', 'Troops, buildings and walls are invincible for 6 s'), effect: 'shield', seconds: 6, points: 3, cooldown: 70 },
  { id: 'sabotage', side: RED, name: t('夜袭敌营', 'Night sabotage'), tip: t('敌方 10 秒无法出兵', 'Enemy camps stop for 10 s'), effect: 'jam', seconds: 10, points: 3, cooldown: 70 },
  { id: 'raid', side: RED, name: t('火烧粮道', 'Burn supplies'), tip: t('敌方 16 秒没有任何收入', 'The enemy earns nothing for 16 s'), effect: 'starve', seconds: 16, points: 2, cooldown: 60 },
  { id: 'masons', side: RED, name: t('城匠齐出', 'Masons at work'), tip: t('建筑和城墙立刻修复 60%', 'Buildings and walls regain 60% durability'), effect: 'mend', amount: .6, points: 2, cooldown: 60 },
  { id: 'inferno', side: RED, name: t('炎帝巡天', 'Emperor inferno'), tip: t('炎龙焚尽敌军最密集的地带', 'The flame loong scorches the densest enemy ranks'), effect: 'strike', amount: 230, points: 4, cooldown: 80 },
]

const index = <T extends { id: string }>(list: readonly T[]) => new Map(list.map(item => [item.id, item]))
export const unitById = index(UNITS), buildById = index(BUILDS), researchById = index(RESEARCH), skillById = index(SKILLS), aidById = index(AIDS)
export const unitIndex = new Map(UNITS.map((unit, i) => [unit.id, i]))
export const buildsOf = (side: number) => BUILDS.filter(b => b.side === side)
export const aidsOf = (side: number) => AIDS.filter(a => a.side === side)
export const skillsOf = (side: number) => SKILLS.filter(s => s.side === side)

export const MAX_LEVEL = 4, MAX_CORE = 5
/** Output of a building at levels 1 to 4. */
export const LEVEL_OUTPUT = [1, 1.5, 2.1, 2.8] as const
export const LEVEL_HP = [1, 1.3, 1.65, 2.1] as const
const LEVEL_COST = [.8, 1.3, 2] as const
/** What it costs to raise a building from the given level to the next one. */
export const upgradeCost = (build: BuildDef, level: number) => Math.round(build.cost * LEVEL_COST[level - 1] / 5) * 5
/** The core level needed before a building can reach the given level. */
export const coreForLevel = (level: number) => Math.max(1, level - 1)
export const CORE_INCOME = [6.5, 9.5, 13.5, 18.5, 25] as const
export const CORE_HP = [12000, 14500, 17500, 21000, 25000] as const
export const CORE_COST = [200, 380, 620, 950] as const
export const baseMods = (): Mods => ({ damage: 1, hp: 1, speed: 1, siege: 1, home: 0, blast: 1, build: 1, wear: 1, produce: 1,
  cooldown: 1, battery: 1, wall: 1, income: 1, bounty: 1, aid: 1 })
