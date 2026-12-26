import type { AllyKind, FoeKind, UnitDef, UnitKind } from './types'

const T = (zh: string, en: string) => ({ zh, en })

/** The horde. One small runner is worth one small defender; big ones take many. */
const FOES: Record<FoeKind, Omit<UnitDef, 'kind' | 'side'>> = {
  grunt: { name: T('角魔小兵', 'Horned grunt'), about: T('成群结队的基础步兵。单个不经打，仗着人多，一来就是一大片。', 'The basic runner. No match for a soldier on its own, but it never comes alone.'),
    hp: 10, atk: 10, speed: 3.7, r: .32, mass: 1, siege: 3, core: 2, bounty: .5, gapF: .76, gapR: .84, height: 1.05 },
  runner: { name: T('疾行幼魔', 'Swift imp'), about: T('跑得最快的小个子，专找没人守的空当。', 'The quickest of the small ones, first through any gap.'),
    hp: 7, atk: 9, speed: 5.6, r: .29, mass: .8, siege: 2, core: 1.6, bounty: .5, gapF: .72, gapR: .9, height: .85 },
  pikeman: { name: T('长枪兵', 'Pikeman'), about: T('密密一排长枪朝前，迎头撞上去的士兵成片倒下。从侧面、背后打，或者交给塔来收拾。', 'A hedge of points. Whoever runs into its front falls in droves: take it from the side or from behind, or leave it to the towers.'),
    hp: 15, atk: 12, speed: 3.3, r: .33, mass: 1.3, siege: 4, core: 3, bounty: .9, pikes: true, gapF: .78, gapR: .92, height: 1.2 },
  bomber: { name: T('爆弹小魔', 'Powder imp'), about: T('抱着火药桶散开猛冲，撞上谁就炸谁。几桶一起爆，连自己人也会炸上天。', 'Hugs a powder keg and blows up on whatever it meets. A few kegs at once blow up their own side, too.'),
    hp: 12, atk: 10, speed: 4.7, r: .33, mass: 1, siege: 3, core: 5, bounty: .7, powder: { r: 2.6, harm: 24, smash: 45 }, gapF: 1.45, gapR: 1.7, height: 1.45 },
  hurler: { name: T('飞斧手', 'Axe hurler'), about: T('边跑边扔飞斧，隔着十米就能放倒士兵，也会盯上英雄。', 'Throws axes on the run and drops soldiers from ten metres away. The hero is not safe either.'),
    hp: 18, atk: 13, speed: 3.5, r: .34, mass: 1.2, siege: 4, core: 3, bounty: 1.3, wild: true, gapF: .84, gapR: .95, height: 1.35 },
  berserker: { name: T('狂战士', 'Berserker'), about: T('双斧横扫，一次砍倒一圈人，受了伤反而更疯。', 'Two axes that mow down a ring of soldiers. Wounds only make it wilder.'),
    hp: 40, atk: 24, speed: 4.4, r: .44, mass: 2.6, siege: 12, core: 7, bounty: 3, cleave: 3, gapF: 1.06, gapR: 1.2, height: 1.6 },
  legion: { name: T('盾阵兵', 'Shield legion'), about: T('举盾结成方块，盾阵打碎以前里面的人毫发无伤。', 'Marches in a shield square. Nobody inside is hurt until the shields break.'),
    hp: 16, atk: 13, speed: 3.2, r: .34, mass: 1.3, siege: 4, core: 3, bounty: 1, gapF: .74, gapR: .78, height: 1.1 },
  acolyte: { name: T('咒护兵', 'Warded acolyte'), about: T('法师撑开护盾罩住整队，圣光和炮火破得最快。', 'Casters hold a ward over the whole block. Holy light and blasts break it fastest.'),
    hp: 13, atk: 15, speed: 3.3, r: .33, mass: 1, siege: 3, core: 3, bounty: 1.1, gapF: .8, gapR: .84, height: 1.2 },
  rider: { name: T('獠牙骑兵', 'Tusk rider'), about: T('骑着野猪冲锋，一骑能撞翻好几个步兵。', 'Charges on a boar and bowls over several footmen.'),
    hp: 30, atk: 20, speed: 6, r: .52, mass: 3, siege: 9, core: 7, bounty: 2.6, gapF: 1.24, gapR: 1.7, height: 1.4 },
  brute: { name: T('重甲蛮兵', 'Iron brute'), about: T('披着厚甲的大块头步兵，会顶着城墙硬砸。', 'A thick-armoured bruiser that hammers on walls.'),
    hp: 62, atk: 24, speed: 3.2, r: .5, mass: 4, siege: 20, core: 10, bounty: 4.4, breaker: true, gapF: 1.18, gapR: 1.3, height: 1.5 },
  drummer: { name: T('战鼓手', 'War drummer'), about: T('鼓声一响，周围的敌军跑得更快、打得更狠。', 'Its drum makes everyone around it run faster and hit harder.'),
    hp: 70, atk: 10, speed: 3.6, r: .5, mass: 4, siege: 4, core: 8, bounty: 5, wild: true, gapF: 1.5, gapR: 1.6, height: 1.65 },
  necromancer: { name: T('亡灵法师', 'Necromancer'), about: T('走一路，从地里拉起一路骷髅兵。先放倒它，骷髅才会断。', 'Pulls skeletons out of the ground all along the way. They only stop when it falls.'),
    hp: 90, atk: 18, speed: 3, r: .44, mass: 2.4, siege: 4, core: 12, bounty: 9, wild: true, gapF: 1, gapR: 1.1, height: 1.9 },
  skeleton: { name: T('骷髅兵', 'Skeleton'), about: T('亡灵法师拉起来的杂兵，一碰就散架。', 'Raised by a necromancer. Falls apart at a touch.'),
    hp: 8, atk: 9, speed: 3.6, r: .31, mass: .8, siege: 2, core: 1.4, bounty: .1, gapF: .76, gapR: .84, height: 1.1 },
  ogre: { name: T('巨力食人魔', 'Ogre'), about: T('大棒一扫倒一片，要几十个小兵才撞得倒，还会挤到最前面砸墙。', 'Sweeps whole rows away with its club, takes dozens of small runners to bring down, and shoulders its way to any wall.'),
    hp: 300, atk: 32, speed: 2.8, r: .95, mass: 22, siege: 75, core: 45, bounty: 20, big: true, breaker: true, wild: true, gapF: 2.3, gapR: 2.5, height: 2.7 },
  golem: { name: T('熔岩石像', 'Lava golem'), about: T('双拳砸地震倒一圈人，还会把熔岩块扔向远处的塔和兵营。', 'Pounds the ground until everyone around it falls, and hurls lava rocks at towers and camps far away.'),
    hp: 1100, atk: 56, speed: 2.3, r: 1.35, mass: 60, siege: 180, core: 130, bounty: 75, big: true, breaker: true, wild: true, gapF: 3.2, gapR: 3.4, height: 3.8 },
  titan: { name: T('攻城巨人', 'Siege titan'), about: T('一脚震翻一大片，一次扔出三块巨石砸你的建筑，残血时更疯。', 'One stomp fells a whole field of soldiers. It throws three boulders at a time at your buildings, and more once it is wounded.'),
    hp: 5200, atk: 110, speed: 1.9, r: 2, mass: 160, siege: 400, core: 420, bounty: 300, big: true, breaker: true, wild: true, gapF: 4.8, gapR: 5, height: 6 },
  overlord: { name: T('魔焰君王', 'Flame overlord'), about: T('火剑一挥烧出一片火海，还会召来流星雨，把一大片地方砸个遍。', 'One swing of its sword sets the ground on fire, and at its call meteors rain down on a whole stretch of land.'),
    hp: 3900, atk: 95, speed: 2.2, r: 1.7, mass: 120, siege: 300, core: 320, bounty: 240, big: true, breaker: true, wild: true, gapF: 4.2, gapR: 4.4, height: 5 },
  ram: { name: T('冲木车', 'Battering ram'), about: T('推车的士兵躲在车后，毁掉冲木才能伤到他们。拆墙极快，也会把人撞飞。', 'Its crew shelters behind it until the ram is wrecked. Tears walls down fast and butts soldiers out of the way.'),
    hp: 620, atk: 34, speed: 2.9, r: 1.25, nose: 3.2, mass: 50, siege: 230, core: 90, bounty: 28, big: true, breaker: true, wild: true, gapF: 1.2, gapR: 1, height: 2 },
  wagon: { name: T('攻城长车', 'Siege wagon'), about: T('蒙着铁皮的长车，一整队士兵跟在车后推进，车顶还往外扔火罐。', 'A long iron-roofed wagon with a whole troop marching in its shelter and fire pots flying from its roof.'),
    hp: 1150, atk: 40, speed: 2.5, r: 1.45, nose: 2.4, mass: 70, siege: 140, core: 110, bounty: 42, big: true, breaker: true, wild: true, gapF: 1.2, gapR: 1, height: 2.3 },
  catapult: { name: T('投石车', 'Catapult'), about: T('隔着二十米砸你的塔和兵营，砸中就溅开一片。得先拆掉它。', 'Lobs stones at your towers and camps from twenty metres away, and they splash. Take it out first.'),
    hp: 560, atk: 40, speed: 2.4, r: 1.2, mass: 46, siege: 40, core: 70, bounty: 32, big: true, wild: true, gapF: 3, gapR: 3.4, height: 2.6 },
  bat: { name: T('蝠翼小魔', 'Imp bat'), about: T('成片飞来的小飞兵，越过所有城墙直扑水晶。', 'Comes in clouds and flies over every wall, straight at the crystal.'),
    air: true, hp: 7, atk: 8, speed: 4.6, r: .36, mass: .7, siege: 0, core: 2.4, bounty: .8, gapF: 1, gapR: 1.1, height: .8, y: 4.6 },
  gargoyle: { name: T('石翼魔', 'Gargoyle'), about: T('皮糙肉厚的飞兵，一只顶好几只小飞兵。', 'A stony flyer worth several bats.'),
    air: true, hp: 46, atk: 22, speed: 3.9, r: .62, mass: 4, siege: 0, core: 12, bounty: 5, gapF: 1.7, gapR: 1.8, height: 1.5, y: 5.2 },
  airship: { name: T('轰炸飞艇', 'Bomb airship'), about: T('专飞到塔和兵营头顶投弹，慢慢悠悠，打不下来就会炸平一片。', 'Drifts from one building to the next and bombs what is below until somebody brings it down.'),
    air: true, hp: 760, atk: 45, speed: 2.5, r: 1.6, mass: 40, siege: 0, core: 120, bounty: 52, big: true, wild: true, gapF: 4.4, gapR: 4.6, height: 3, y: 6.4 },
  drake: { name: T('攻城飞龙', 'Siege drake'), about: T('空中的巨兽，一口火烧落一群飞兵，飞过头顶还会撒下一排火弹。', 'The giant of the sky. Its breath burns whole flocks of flyers, and it drops rows of fire bombs on the way.'),
    air: true, hp: 1150, atk: 60, speed: 3.1, r: 1.7, mass: 40, siege: 0, core: 190, bounty: 80, big: true, wild: true, gapF: 4.6, gapR: 4.8, height: 2.6, y: 6.4 },
}

const ALLIES: Record<AllyKind, Omit<UnitDef, 'kind' | 'side'>> = {
  footman: { name: T('步兵', 'Footman'), about: T('最便宜的士兵，盾牌结实。单打独斗只换得到一两个，列好阵能打好几倍的人。', 'The cheapest soldier, behind a solid shield. Alone he takes one or two with him, in formation many times his number.'),
    hp: 13, atk: 13.5, speed: 4, r: .32, mass: 1, siege: 0, core: 0, bounty: 0, gapF: .76, gapR: .84, height: 1.05 },
  archer: { name: T('弓手', 'Archer'), about: T('列在路边放箭，天上地下都射得到，贴身就吃亏。', 'Draws up beside the road and shoots at whatever comes, on the ground or in the air. No good at close quarters.'),
    hp: 11, atk: 18, speed: 3.9, r: .32, mass: .95, siege: 0, core: 0, bounty: 0, gapF: .88, gapR: 1, height: 1.08 },
  warrior: { name: T('勇士', 'Warrior'), about: T('抡着大斧冲在前面，劈盾阵、砍枪杆最拿手。', 'Swings a big axe at the head of the line. Nobody is better at splitting shields and hewing pikes.'),
    hp: 22, atk: 20, speed: 4.2, r: .34, mass: 1.4, siege: 0, core: 0, bounty: 0, gapF: .82, gapR: .9, height: 1.15 },
  knight: { name: T('骑士', 'Knight'), about: T('策马冲锋，把整排小兵撞散。', 'Gallops through whole ranks of grunts.'),
    hp: 58, atk: 37, speed: 6.4, r: .52, mass: 4, siege: 0, core: 0, bounty: 0, gapF: 1.24, gapR: 1.8, height: 1.6 },
  mech: { name: T('魔法机械', 'Arcane construct'), about: T('大块头机关人，专门顶住敌方巨兽。', 'A hulking construct built to hold the giants.'),
    hp: 330, atk: 38, speed: 3, r: .92, mass: 24, siege: 0, core: 0, bounty: 0, big: true, gapF: 2.2, gapR: 2.4, height: 2.5 },
  spellblade: { name: T('魔法战士', 'Spellblade'), about: T('刀上带着奥术，倒下时炸开一圈火花。', 'Fights with an arcane blade and bursts when it falls.'),
    hp: 50, atk: 40, speed: 4.4, r: .34, mass: 1.8, siege: 0, core: 0, bounty: 0, gapF: .86, gapR: .94, height: 1.2 },
  arcknight: { name: T('魔法骑士', 'Arcane knight'), about: T('最强的骑兵，光枪所到之处敌阵洞穿。', 'The finest cavalry. Its lance of light opens any line.'),
    hp: 130, atk: 64, speed: 6.8, r: .54, mass: 6, siege: 0, core: 0, bounty: 0, gapF: 1.3, gapR: 1.9, height: 1.8 },
  balloon: { name: T('爆破气球', 'Bomb balloon'), about: T('慢吞吞飘向敌人，贴上去炸翻一片。', 'Drifts into flyers and blows up a whole cluster.'),
    air: true, hp: 40, atk: 26, speed: 3.4, r: .55, mass: 2, siege: 0, core: 0, bounty: 0, gapF: 1.5, gapR: 1.6, height: 1.6, y: 5 },
  eagle: { name: T('飞鹰', 'War eagle'), about: T('速度最快的飞兵，一只能换好几只小飞兵。', 'The fastest flyer, worth several bats.'),
    air: true, hp: 38, atk: 33, speed: 7.2, r: .46, mass: 1.6, siege: 0, core: 0, bounty: 0, gapF: 1.3, gapR: 1.3, height: .9, y: 5.4 },
  griffin: { name: T('魔法狮鹫', 'Arcane griffin'), about: T('空中的重骑兵，敢和飞龙正面相撞。', 'Heavy cavalry of the sky that meets drakes head on.'),
    air: true, hp: 180, atk: 60, speed: 6.4, r: .85, mass: 10, siege: 0, core: 0, bounty: 0, big: true, gapF: 2.3, gapR: 2.4, height: 1.8, y: 5.8 },
  hero: { name: T('守护英雄', 'Crystal warden'), about: T('会打飞兵，会筑墙，会埋雷。别站在冲锋的路上。', 'Shoots flyers, raises walls and lays mines. Keep out of the charge.'),
    hp: 320, atk: 60, speed: 6.2, r: .45, mass: 30, siege: 0, core: 0, bounty: 0, gapF: 1, gapR: 1, height: 1.5 },
}

export const UNITS = Object.fromEntries([
  ...Object.entries(FOES).map(([kind, def]) => [kind, { ...def, kind, side: 0 }]),
  ...Object.entries(ALLIES).map(([kind, def]) => [kind, { ...def, kind, side: 1 }]),
]) as Record<UnitKind, UnitDef>
export const FOE_KINDS = Object.keys(FOES) as FoeKind[]
export const ALLY_KINDS = Object.keys(ALLIES) as AllyKind[]

/** What one body is worth, counted in footmen. */
export const worth = (def: { hp: number; atk: number }) => def.hp * def.atk / 100
