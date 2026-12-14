// Wild companions have independent ranks and attacks. The base species only
// supplies the movement rules, terrain affinity and defensive formation.
;(() => {
  'use strict'
  const M = globalThis.MV ??= {}
  const text = (zh, en) => ({ zh, en })
  const melee = (zh, en, damage, strikes, school) =>
    ({ name: text(zh, en), range: 'melee', school, reach: 1, damage, strikes })
  const ranged = (zh, en, damage, strikes, reach, school) =>
    ({ name: text(zh, en), range: 'ranged', school, reach, damage, strikes, magic: school !== 'bow' })
  const rank = (zh, en, hp, mp, attacks, heal = 0, evade = 0) =>
    ({ name: text(zh, en), hp, mp, attacks, heal, evade })

  function species(base, colors, lore, ...ranks) {
    ranks.forEach((r, branch) => {
      const template = M.stats({ type: base, side: 0, branch })
      Object.assign(r, {
        xp: 12, cost: 0, role: template.role, terrain: template.terrain,
        mobility: { ...template.mobility }, reach: Math.max(...r.attacks.map(a => a.reach)),
      })
    })
    return { name: ranks[0].name, base, colors, lore, ranks }
  }

  const speciesByType = {
    briarhart: species('stag', ['#24524a', '#70b56c', '#f6d88d'],
      text('鹿角上常挂着一滴清露。它会停在伤者身边，低头让清露落下。',
        'A drop of dew clings to its antlers. It bows beside the wounded to let the drop fall.'),
      rank('荆冠鹿', 'Briarhart', 32, 7, [melee('挑枝', 'Antler sweep', 7, 3, 'rider')], 4),
      rank('甘霖灵鹿', 'Raincaller Hart', 41, 7, [
        ranged('雨珠', 'Raindrops', 7, 3, 2, 'mend'), melee('挑枝', 'Antler sweep', 8, 3, 'rider'),
      ], 9),
      rank('踏棘鹿王', 'Thornstrider', 47, 9, [
        melee('踏棘', 'Briar rush', 13, 3, 'rider'), ranged('飞棘', 'Thorn spray', 6, 3, 2, 'bow'),
      ], 4)),

    slagboar: species('ironwall', ['#412c39', '#c05532', '#ffbf5f'],
      text('它在温热的矿渣里打滚。当山石滚落，它总把最厚的一侧护甲朝向山坡。',
        'It wallows in warm slag. When rocks fall, it turns its thickest plates uphill to shelter the herd.'),
      rank('熔甲豚', 'Cinderboar', 48, 4, [melee('獠牙冲顶', 'Tusk charge', 11, 2, 'armor')]),
      rank('磐炉巨豚', 'Kilnback', 68, 4, [
        melee('裂岩顶撞', 'Rock splitter', 16, 2, 'armor'), ranged('余烬', 'Ember breath', 5, 3, 2, 'spell'),
      ]),
      rank('赤鬃先锋', 'Firemane', 51, 6, [melee('奔突', 'Stampede', 10, 4, 'line')])),

    mistlynx: species('groveblade', ['#343258', '#898cd1', '#d6edff'],
      text('它会把雾气压进脚印。等猎物听见第一声脚步，护甲上的搭扣早已松脱。',
        'It presses mist into each paw print. By the first audible footfall, its prey’s buckles are already loose.'),
      rank('雾爪猞猁', 'Mist Lynx', 27, 8, [melee('潜爪', 'Silent paw', 6, 4, 'blade')], 0, 4),
      rank('守林猞猁', 'Glade Sentinel', 43, 7, [melee('锁喉', 'Pounce', 10, 3, 'blade')], 0, 5),
      rank('隐月猎手', 'Moonstalker', 36, 9, [melee('追影', 'Shadow chase', 8, 5, 'blade')], 0, 7)),

    tidewyrm: species('tidelance', ['#164461', '#23afba', '#bbf7e2'],
      text('它能循着水面微小的波纹追踪行人。被它盯上的脚印会短暂泛出银光。',
        'It tracks travelers by the smallest ripples. The footprints it finds briefly shine silver.'),
      rank('澜鳞蛟', 'Tide Wyrm', 35, 6, [
        ranged('水箭', 'Water dart', 7, 3, 2, 'bow'), melee('摆尾', 'Tail sweep', 8, 2, 'line'),
      ]),
      rank('礁门苍蛟', 'Reef Warden', 49, 6, [
        melee('碎礁', 'Reef breaker', 10, 3, 'line'), ranged('潮涡', 'Undertow', 9, 3, 2, 'spell'),
      ]),
      rank('逐浪长蛟', 'Wavechaser', 41, 8, [
        ranged('浪花连珠', 'Spray volley', 8, 4, 3, 'bow'), melee('摆尾', 'Tail sweep', 10, 2, 'rider'),
      ], 4)),

    glowmoth: species('sunwing', ['#593c85', '#cb79c8', '#ffedb4'],
      text('翅上的鳞粉为迷途者照路。它若猛地振翅，那些光点便会扰乱追兵的视线。',
        'Glowing scales guide lost travelers. A sharp beat of its wings scatters the light to confuse pursuers.'),
      rank('琉光蛾', 'Prism Moth', 22, 7, [ranged('星屑', 'Stardust', 5, 3, 2, 'mend')], 5),
      rank('月灯灵蛾', 'Moon Lantern', 34, 7, [ranged('月华', 'Moonbeam', 7, 3, 2, 'mend')], 10),
      rank('幻彩蝶影', 'Mirage Moth', 32, 9, [
        ranged('虹光', 'Rainbow flash', 9, 3, 2, 'spell'), melee('振翅', 'Wingbeat', 7, 3, 'wing'),
      ], 4)),

    stormrook: species('tempest', ['#252d52', '#396cad', '#ffe361'],
      text('它总在第一声雷鸣前起飞。同行者只要看它侧头的方向，就知道下一道闪电落在哪里。',
        'It takes flight before the first thunderclap. Allies watch the tilt of its head to see where lightning will strike.'),
      rank('雷羽鸦', 'Storm Rook', 26, 8, [
        ranged('引电', 'Static arc', 10, 2, 3, 'spell'), melee('啄击', 'Peck', 4, 2, 'blade'),
      ]),
      rank('轰雷玄鸦', 'Thunderclap Rook', 34, 8, [ranged('落雷', 'Thunderbolt', 12, 3, 3, 'spell')]),
      rank('巡云灵鸦', 'Skywatch Rook', 40, 9, [
        ranged('连环电光', 'Chain lightning', 7, 4, 3, 'spell'), melee('俯击', 'Dive', 8, 3, 'wing'),
      ])),

    mossbuck: species('stag', ['#334239','#87a755','#f9e0aa'],
      text('老公羊低头时，幼鹿会藏到它的长角之间。苔痕越厚，守过的冬天就越多。',
        'Young deer shelter between its horns. Each winter adds another layer of moss.'),
      rank('苔角公羊', 'Moss Ram', 37, 6, [melee('叉角', 'Forked horns', 8, 3, 'line')]),
      rank('铁角护群者', 'Ironhorn Guardian', 56, 5, [melee('拦截', 'Intercept', 12, 3, 'line')]),
      rank('金角奔雷', 'Golden Charger', 45, 8, [melee('奔雷撞', 'Thunder rush', 14, 3, 'rider')])),

    shadefox: species('groveblade', ['#281940','#8140be','#f0acff'],
      text('影狐的尾尖会点起紫火。独行者若追着紫火走，往往走回自己的足迹。',
        'Violet lights dance on its tail. A lone traveler who follows them walks in circles.'),
      rank('紫影狐', 'Violet Shadefox', 23, 8, [
        ranged('狐火', 'Foxfire', 8, 2, 2, 'spell'), melee('伏爪', 'Low swipe', 5, 3, 'blade'),
      ], 0, 3),
      rank('暗刃狐卫', 'Dusknife Fox', 38, 8, [melee('断影', 'Shadow cut', 9, 4, 'blade')], 0, 4),
      rank('绛雾幻狐', 'Haze Weaver', 32, 8, [ranged('幻焰', 'Phantom flame', 10, 3, 3, 'spell')], 0, 3)),

    shellback: species('turtle', ['#163a50','#299e99','#aff8ce'],
      text('它横卧在两块暗礁之间，任凭海浪漫过龟背。潮退时，鱼群便从甲下游出。',
        'It sleeps between two reefs. At low tide, schools of fish emerge from under its shell.'),
      rank('青礁巨龟', 'Jade Reef Turtle', 52, 3, [melee('甲缘', 'Shell rim', 9, 2, 'armor')]),
      rank('镇潮巨盾', 'Breakwater Turtle', 72, 3, [melee('拦潮', 'Break the surf', 11, 3, 'armor')]),
      rank('涌泉炮龟', 'Spoutback', 56, 5, [
        ranged('激流', 'Water cannon', 10, 3, 2, 'spell'), melee('掀甲', 'Shell lift', 12, 2, 'armor'),
      ])),

    emberlizard: species('runist', ['#5d1c34','#e4402a','#ffdb63'],
      text('夜里，它会把白天晒热的石块吞下去。矿工看见石缝里冒烟就知道该绕道。',
        'At dusk it swallows sun-warmed stones. Miners know to keep clear of smoking cracks.'),
      rank('赤焰蜥', 'Ember Lizard', 28, 5, [ranged('炭火', 'Hot coals', 7, 3, 2, 'spell')]),
      rank('喷火巨蜥', 'Flame Spitter', 38, 5, [ranged('熔火球', 'Magma orb', 12, 3, 3, 'spell')]),
      rank('熔爪甲蜥', 'Molten Talon', 46, 6, [melee('烙爪', 'Searing claws', 9, 4, 'armor')])),

    lanternbee: species('sunwing', ['#5a2859','#f19733','#fff68b'],
      text('蜂巢里的蜜能在暗处发光。巡夜人分辨蜜的颜色，找到伤兵所在的帐篷。',
        'The hive stores luminous honey. Night patrols follow its colors to the tents of the wounded.'),
      rank('霓彩蜂', 'Lantern Bee', 22, 8, [ranged('飞针', 'Flying needle', 5, 3, 2, 'bow')], 3),
      rank('甘露蜂后', 'Nectar Queen', 32, 8, [ranged('蜜露', 'Honeydew', 6, 3, 2, 'mend')], 9),
      rank('虹针蜂卫', 'Prismatic Stinger', 34, 9, [melee('穿刺', 'Darting sting', 8, 4, 'wing')])),

    galeowl: species('falcon', ['#253854','#7198b1','#dcf8ff'],
      text('它将一侧翅膀迎向风口，听出猎物经过的方向。身边的射手只需跟着它转头。',
        'With one wing turned into the wind, it listens for prey. Archers follow the tilt of its head.'),
      rank('风鸮', 'Gale Owl', 24, 7, [ranged('箭羽', 'Arrow feathers', 7, 3, 3, 'bow')]),
      rank('长风神射', 'Longwind Owl', 34, 7, [ranged('破空翎', 'Piercing quills', 10, 4, 4, 'bow')]),
      rank('翼幕哨卫', 'Wingwatch Owl', 40, 8, [
        ranged('回旋翎', 'Turning quills', 7, 3, 2, 'bow'), melee('扑落', 'Drop strike', 8, 3, 'wing'),
      ])),

    prismguard: species('ironwall', ['#342459','#6854b5','#76f6ff'],
      text('它每接下一道魔光，胸前的晶面就会多出一道纹路。最老的巨像满身都是星图。',
        'Every flash of magic leaves a line across its facets. The oldest guards wear entire constellations.'),
      rank('晶岩巨像', 'Crystal Colossus', 47, 4, [melee('晶拳', 'Crystal fist', 8, 3, 'line')]),
      rank('镜盾巨像', 'Mirror Bastion', 65, 4, [melee('重盾', 'Shield slam', 10, 3, 'armor')]),
      rank('棱锋卫士', 'Shard Sentinel', 52, 5, [
        ranged('迸晶', 'Shard spray', 9, 3, 2, 'bow'), melee('棱刺', 'Crystal spike', 12, 2, 'line'),
      ])),

    shardling: species('tempest', ['#24417d','#379cd7','#9dffef'],
      text('晶簇悬在空中轻轻转动，寻找一线天光。洞里的人看它的影子就能认出出口。',
        'Its floating crystals turn toward the smallest ray of light. Lost miners follow its shadow back to daylight.'),
      rank('晶簇精灵', 'Shardling', 22, 6, [ranged('折光', 'Bent light', 9, 2, 3, 'spell')]),
      rank('聚光星簇', 'Star Lens', 31, 6, [ranged('聚光束', 'Focused ray', 12, 3, 4, 'spell')]),
      rank('环晶守灵', 'Halo Wisp', 37, 7, [ranged('晶环', 'Halo pulse', 7, 3, 2, 'mend')], 4)),

    capwarden: species('dryad', ['#702340','#dd3c45','#ffb370'],
      text('一片红伞能替整队旅人挡雨。到了黄昏，伞下垂落的菌丝会为伤口止血。',
        'Travelers sleep beneath its broad red cap. At dusk, soft threads descend to bind their wounds.'),
      rank('红伞菇人', 'Redcap Warden', 39, 4, [melee('菌柄', 'Stalk blow', 7, 3, 'line')]),
      rank('磐伞长老', 'Ironcap Elder', 58, 4, [melee('压顶', 'Cap crush', 11, 3, 'armor')]),
      rank('药伞医师', 'Balmcap', 45, 5, [ranged('药丝', 'Silken threads', 7, 3, 2, 'mend')], 9)),

    sporeling: species('dryad', ['#164458','#22b398','#cbff83'],
      text('它在林地和村边吹起一阵青雾。熟悉它的人会留意风向，站在能闻到薄荷香的一侧。',
        'It blows a green mist along the forest edge. Its friends know to stand where the wind smells of mint.'),
      rank('青孢精', 'Jade Sporeling', 24, 5, [ranged('青雾', 'Green mist', 5, 3, 2, 'mend')], 3),
      rank('毒雾使', 'Blightcaller', 35, 5, [ranged('蚀雾', 'Blight cloud', 9, 3, 3, 'spell')]),
      rank('暖孢仙灵', 'Hearth Spore', 34, 6, [ranged('暖孢', 'Warm spores', 6, 3, 2, 'mend')], 10)),

    duneserpent: species('miner', ['#744031','#df9634','#ffec91'],
      text('每逢商队来临，它先将身子埋进沙土，只露出兜帽上一对金色的假眼。',
        'As the caravan approaches it buries itself in sand, leaving only the golden eyespots on its hood.'),
      rank('金沙眼镜蛇', 'Golden Cobra', 27, 7, [
        melee('毒牙', 'Fang strike', 5, 4, 'blade'), ranged('溅毒', 'Venom spit', 5, 3, 2, 'bow'),
      ]),
      rank('狂牙蛇王', 'Fang King', 37, 8, [melee('连咬', 'Frenzied bite', 8, 4, 'blade')]),
      rank('沙海毒使', 'Dune Spitter', 39, 6, [ranged('毒雨', 'Venom rain', 9, 3, 3, 'bow')])),

    sunscarab: species('gryphon', ['#182647','#156289','#ffd857'],
      text('甲壳上的金纹会收集正午的阳光。黄昏时，整群圣甲虫沿着古道点亮一条金线。',
        'Gold veins in its shell store the midday sun. At dusk a line of scarabs lights the ancient road.'),
      rank('太阳圣甲虫', 'Sun Scarab', 34, 6, [melee('掠击', 'Skimming blow', 8, 3, 'wing')]),
      rank('日轮使', 'Sun Disc Bearer', 44, 6, [
        ranged('日轮', 'Sun disc', 10, 3, 2, 'spell'), melee('斜掠', 'Side sweep', 8, 3, 'wing'),
      ]),
      rank('金甲先锋', 'Gilded Vanguard', 53, 7, [melee('圣甲冲锋', 'Golden charge', 13, 3, 'armor')])),
  }

  const clan = (id, zh, en, types, cn, english) => ({ id, name:text(zh,en), trait:text(cn,english), types })
  const neutralClans = [
    clan('antler','荆角族','Briarhorns',['briarhart','mossbuck'],
      '在森林中受到的近战伤害 −10%。','Take 10% less melee damage in woods.'),
    clan('mist','雾爪族','Mistclaws',['mistlynx','shadefox'],
      '攻击身边没有友军的敌人时，命中 +6 个百分点。','Gain 6 accuracy against targets with no adjacent allies.'),
    clan('reef','澜鳞族','Reefscales',['tidewyrm','shellback'],
      '在水域或桥上受到的远程普攻伤害 −10%。','Take 10% less ranged strike damage on water or bridges.'),
    clan('cinder','熔甲族','Cinderbacks',['slagboar','emberlizard'],
      '在高地或城墙上反击时，伤害 +12%。','Counters deal 12% more damage on hills or ramparts.'),
    clan('glow','琉光族','Glimmerwings',['glowmoth','lanternbee'],
      '夜晚普攻和反击命中 +7 个百分点。','Gain 7 accuracy on strikes and counters at night.'),
    clan('thunder','雷羽族','Thunderplumes',['stormrook','galeowl'],
      '普攻和反击对水面或飞行目标伤害 +10%。','Deal 10% more strike damage to targets on water or in flight.'),
    clan('prism','辉晶族','Prismkin',['prismguard','shardling'],
      '受到魔法普攻或反击时减伤 18%，主动技能除外。','Take 18% less damage from magic strikes and counters. Cast spells bypass this protection.'),
    clan('spore','菌灵族','Sporefolk',['capwarden','sporeling'],
      '在森林或村庄反击时，命中 +14 个百分点。','Gain 14 accuracy on counters in woods or villages.'),
    clan('sand','沙鳞族','Dunescales',['duneserpent','sunscarab'],
      '从平地或道路主动发起普攻时，伤害 +14%。','Deal 14% more damage when initiating combat on plains or roads.'),
  ]
  const byType = new Map()
  M.creatures = {}
  for (const group of neutralClans) for (const type of group.types) {
    byType.set(type, group)
    M.creatures[type] = speciesByType[type]
    M.configureCreatureRanks(type, M.creatures[type].ranks)
    if (!M.unitTypes.includes(type)) M.unitTypes.push(type)
  }
  const neutralClan = u => byType.get(u?.type)
  // Wild guardians and recruited veterans use the same forecast in both directions.
  function neutralTactics({s,unit,target,attack,from,to,protectors,retaliation}, add) {
    const off = neutralClan(unit), def = neutralClan(target)
    if (def?.id === 'antler' && to === 'f' && attack.range === 'melee') add(def.name, -10)
    if (def?.id === 'reef' && (to === 'w' || to === 'b') && attack.range === 'ranged') add(def.name, -10)
    if (def?.id === 'prism' && attack.magic) add(def.name, -18)
    if (off?.id === 'mist' && !protectors.length) add(off.name, 6, 'accuracy')
    if (off?.id === 'cinder' && retaliation && (from === 'h' || from === 'c')) add(off.name, 12)
    if (off?.id === 'glow' && M.time(s) === 3) add(off.name, 7, 'accuracy')
    if (off?.id === 'thunder' && (to === 'w' || target.transport?.airborne || M.stats(target).mobility.fly)) add(off.name, 10)
    if (off?.id === 'spore' && retaliation && (from === 'f' || from === 'v')) add(off.name, 14, 'accuracy')
    if (off?.id === 'sand' && !retaliation && !unit.transport?.airborne && (from === '.' || from === 'r')) add(off.name, 14)
  }
  Object.assign(M, { neutralClans, neutralClan, neutralTactics })
  M.registerCreatureSkills?.()
})()
