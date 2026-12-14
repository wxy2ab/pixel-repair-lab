// Base units and their two promotions. Only type, side and branch are saved.
(() => {
  'use strict'
  const MV = globalThis.MV ??= {}
  const name = (zh, en) => ({ zh, en })
  const melee = (zh, en, damage, strikes) =>
    ({ name: name(zh, en), range: 'melee', damage, strikes })
  const ranged = (zh, en, damage, strikes, magic = false) =>
    ({ name: name(zh, en), range: 'ranged', damage, strikes, magic })
  const rank = (zh, en, hp, mp, attacks, heal = 0) =>
    ({ name: name(zh, en), hp, mp, attacks, heal })

  // The first attack is also the default in the battle preview.
  const kingdom = {
    leader: [
      rank('银辉领主', 'Silver Regent', 48, 5, [melee('晨光', 'Daybreak', 8, 3), ranged('辉芒', 'Gleam', 6, 2)]),
      rank('破晓元帅', 'Dawn Marshal', 62, 6, [melee('破晓', 'Sunrise', 10, 4), ranged('辉芒', 'Gleam', 7, 2)]),
      rank('曙光贤王', 'Radiant Sovereign', 56, 5, [ranged('天光', 'Skylight', 9, 3, true), melee('晨光', 'Daybreak', 8, 3)], 6),
    ],
    infantry: [
      rank('王国步兵', 'Footguard', 34, 5, [melee('斩击', 'Slash', 7, 3)]),
      rank('铁壁卫士', 'Bulwark', 52, 5, [melee('盾击', 'Shield Bash', 9, 3)]),
      rank('白刃剑士', 'Blade Dancer', 41, 6, [melee('连斩', 'Flurry', 7, 5)]),
    ],
    archer: [
      rank('森林游侠', 'Forest Ranger', 28, 6, [ranged('飞羽', 'Fletching', 6, 4), melee('短刃', 'Knife', 4, 2)]),
      rank('翠林神射手', 'Greeneye', 34, 6, [ranged('鹰眼', 'Eagle Eye', 12, 3), melee('短刃', 'Knife', 5, 2)]),
      rank('逐风斥候', 'Windwalker', 39, 8, [ranged('疾风', 'Gust', 7, 4), melee('双刃', 'Twin Blades', 7, 3)]),
    ],
    priest: [
      rank('圣光祭司', 'Sun Priest', 27, 5, [ranged('祷光', 'Prayer', 5, 3, true), melee('杖击', 'Staff', 4, 2)], 5),
      rank('圣泉祭司', 'Wellspring', 37, 5, [ranged('涟漪', 'Ripple', 7, 3, true), melee('杖击', 'Staff', 5, 2)], 10),
      rank('日轮使者', 'Sun Herald', 34, 6, [ranged('日轮', 'Solar Halo', 8, 4, true), melee('杖击', 'Staff', 6, 2)], 5),
    ],
    rider: [
      rank('翼狮骑兵', 'Griffin Rider', 38, 8, [melee('突袭', 'Swoop', 12, 2)]),
      rank('云端骑士', 'Sky Knight', 49, 9, [melee('俯冲', 'Dive', 13, 3)]),
      rank('金翼领骑', 'Golden Wing', 44, 8, [melee('飞扑', 'Pounce', 10, 3), ranged('风刃', 'Wind Blade', 8, 3)]),
    ],
    mage: [
      rank('星火法师', 'Spark Mage', 25, 5, [ranged('星火', 'Spark', 8, 3, true), melee('杖击', 'Staff', 4, 2)]),
      rank('陨星术士', 'Starfall', 32, 5, [ranged('流星', 'Meteor', 14, 3, true), melee('杖击', 'Staff', 5, 2)]),
      rank('镜湖法师', 'Mirror Mage', 40, 6, [ranged('冰晶', 'Crystal', 8, 4, true), melee('冰锥', 'Icicle', 8, 3)]),
    ],
  }
  const legion = {
    leader: [
      rank('暗影统领', 'Shade Lord', 46, 5, [melee('暗蚀', 'Eclipse', 8, 3), ranged('夜雾', 'Gloom', 5, 2)]),
      rank('永夜亲王', 'Midnight Prince', 60, 5, [melee('暗蚀', 'Eclipse', 9, 4), ranged('夜雾', 'Gloom', 6, 2)]),
      rank('影幕君主', 'Veiled Monarch', 54, 5, [ranged('幽灯', 'Wisp', 9, 3, true), melee('暗蚀', 'Eclipse', 7, 3)], 5),
    ],
    infantry: [
      rank('骸骨守卫', 'Bone Guard', 30, 5, [melee('劈砍', 'Cleave', 6, 3)]),
      rank('黑铁守卫', 'Iron Warden', 45, 5, [melee('重击', 'Smash', 8, 3)]),
      rank('残月斗士', 'Moon Reaver', 37, 6, [melee('月牙', 'Crescent', 8, 4)]),
    ],
    archer: [
      rank('幽影射手', 'Gloom Archer', 25, 6, [ranged('暗羽', 'Dark Plume', 5, 4), melee('短刃', 'Knife', 4, 2)]),
      rank('魅影弓手', 'Phantom', 32, 6, [ranged('追魂', 'Haunt', 10, 3), melee('短刃', 'Knife', 5, 2)]),
      rank('幽林斥候', 'Night Scout', 36, 8, [ranged('风声', 'Whisper', 6, 4), melee('双刃', 'Twin Blades', 6, 3)]),
    ],
    priest: [
      rank('暗月术士', 'Moon Mystic', 25, 5, [ranged('月华', 'Moonbeam', 5, 3, true), melee('杖击', 'Staff', 4, 2)], 5),
      rank('暮星先知', 'Dusk Seer', 35, 5, [ranged('晚星', 'Evenstar', 6, 3, true), melee('杖击', 'Staff', 5, 2)], 9),
      rank('蚀月祭司', 'Umbral Priest', 32, 6, [ranged('残光', 'Afterglow', 7, 4, true), melee('杖击', 'Staff', 5, 2)], 5),
    ],
    rider: [
      rank('夜翼兽', 'Nightwing', 33, 8, [melee('掠影', 'Lunge', 10, 2)]),
      rank('夜魇', 'Nightmare', 43, 9, [melee('俯冲', 'Dive', 12, 3)]),
      rank('雾翼兽', 'Mistwing', 39, 8, [melee('掠影', 'Lunge', 9, 3), ranged('嘶鸣', 'Shriek', 7, 3)]),
    ],
    mage: [
      rank('亡灵巫师', 'Grave Mage', 23, 5, [ranged('鬼火', 'Witchfire', 7, 3, true), melee('杖击', 'Staff', 4, 2)]),
      rank('夜火巫师', 'Nightflame', 30, 5, [ranged('冥焰', 'Ghost Flame', 12, 3, true), melee('杖击', 'Staff', 5, 2)]),
      rank('霜骨巫师', 'Frostbinder', 36, 6, [ranged('霜冻', 'Frost', 8, 4, true), melee('寒气', 'Chill', 7, 3)]),
    ],
  }
  const costs = { leader: 0, infantry: 12, archer: 14, priest: 16, rider: 18, mage: 20 }
  const armies = [kingdom, legion]
  for (const army of armies) {
    for (const [type, ranks] of Object.entries(army)) {
      for (const unit of ranks) {
        unit.cost = costs[type]
        unit.xp = type === 'leader' ? 16 : 12
      }
    }
  }
  // Allegiance and ancestry are independent. The same clan can defend its
  // homeland in one chapter and join the expedition in the next.
  MV.clans = [
    {name:name('晨辉人族','Dawnfolk'), trait:name('游侠穿林登丘只耗 1 点，翼狮骑兵能飞渡水面，但须在岸上落脚。','Rangers spend 1 in woods and hills. Riders cross water but must land on dry ground.')},
    {name:name('暮影亡灵','Duskborn'), trait:name('擅长夜战，夜翼兽和磷火夜枭可飞渡水域，须在岸上落脚。','Stronger at night. Nightwings and Wisp Owls fly across water but must land on dry ground.')},
    {name:name('苔林精灵','Moss Elves'), terrain:'forest',trait:name('森林只耗 1 点移动，额外获得 10% 闪避。','Woods cost 1 move and grant +10% evasion.')},
    {name:name('熔炉矮人','Forge Dwarves'), terrain:'mountain',trait:name('山丘只耗 1 点移动，额外获得 10% 闪避。','Hills cost 1 move and grant +10% evasion.')},
    {name:name('潮汐海族','Tidekin'), terrain:'water',trait:name('可驻守深浅水域。水中移动耗 1 点，闪避 +10，伤害 +15%。无法涉足熔岩。','Can hold shallow or deep water for 1 move, +10 evasion and +15% damage. Cannot enter lava.')},
    {name:name('云翼族','Skywings'), terrain:'flying',trait:name('可飞渡水域和熔岩。隼、云帆弓手和翼族施法者能在水上悬停。林中飞行较慢。','Fly across water and lava. Falcons, Sailbows and winged casters can hover over water. Woods slow flight.')},
  ]
  const allies = {}
  const races = {}
  function troop(type,clan,price,base,first,second) {
    races[type] = clan
    allies[type] = [base,first,second].map(r => ({
      ...r, cost:price, xp:12, terrain:MV.clans[clan].terrain,
    }))
  }
  troop('groveblade',2,14,
    rank('青叶剑客','Leafblade',32,6,[melee('旋叶','Leaf Dance',6,4)]),
    rank('荆棘卫长','Briar Warden',48,6,[melee('棘刺','Briars',8,4)]),
    rank('月影双刃','Moonblade',39,7,[melee('回旋','Whirl',7,5),ranged('飞叶','Leaf Fall',5,3)]))
  troop('thornbow',2,16,
    rank('栗弓哨兵','Thornbow',26,7,[ranged('荆箭','Thorns',8,3)]),
    rank('翠羽射手','Canopy Eye',34,7,[ranged('贯星','Starlight',14,3)]),
    rank('雾行猎手','Mist Hunter',38,8,[ranged('雾矢','Vapor',7,5),melee('月牙','Crescent',5,3)]))
  troop('dryad',2,18,
    rank('花灵','Dryad',26,5,[ranged('藤蔓','Vines',5,3,true)],6),
    rank('古树之心','Elderheart',48,4,[melee('根须','Roots',9,3)],8),
    rank('繁花圣灵','Blossom Spirit',34,6,[ranged('花雨','Petals',7,4,true)],11))
  troop('stag',2,19,
    rank('白鹿巡卫','Stag Rider',35,8,[melee('角撞','Charge',13,2)]),
    rank('霜角领骑','Frosthorn',50,9,[melee('踏霜','Frost Hoof',15,3)]),
    rank('绿野先驱','Pathfinder',43,10,[melee('突进','Rush',10,3),ranged('风歌','Windsong',8,3)]))
  troop('ironwall',3,16,
    rank('铸铁盾卫','Iron Guard',46,4,[melee('盾撞','Bash',10,2)]),
    rank('金砧铁壁','Iron Bastion',68,4,[melee('壁垒','Bulwark',11,3)]),
    rank('赤铜先锋','Bronze Vanguard',52,6,[melee('开道','Breakthrough',9,4)]))
  troop('runist',3,19,
    rank('铭文师','Runecaster',30,4,[ranged('岩印','Stone Seal',12,2,true)]),
    rank('星岩贤者','Rune Sage',39,5,[ranged('星坠','Starfall',14,3,true)]),
    rank('地脉守护者','Earthkeeper',48,5,[ranged('岩爆','Quake',10,3,true),melee('石拳','Stone Fist',8,3)],4))
  troop('miner',3,11,
    rank('矿道探路者','Miner',30,6,[melee('凿击','Chisel',5,4)]),
    rank('寻脉宗师','Prospector',39,8,[melee('穿岩','Carve',8,4)]),
    rank('岩洞督工','Foreman',48,6,[melee('震荡','Tremor',11,3)],5))
  troop('smith',3,17,
    rank('炎锤铁匠','Embersmith',37,4,[melee('炉火','Forge',8,3)],4),
    rank('熔金大师','Goldsmith',45,5,[melee('焰锤','Anvil',9,3)],9),
    rank('烈火铸师','Flamewright',51,4,[melee('灼热','Smelt',12,3),ranged('星火','Sparks',7,3,true)],4))
  troop('tidelance',4,13,
    rank('潮汐卫士','Tide Guard',35,5,[melee('浪刺','Breaker',7,3)]),
    rank('深海禁卫','Deep Guard',55,5,[melee('破浪','Surge',12,3)]),
    rank('逐潮使','Wavecaller',38,7,[melee('逐潮','Tide',9,3),ranged('水矛','Jet',8,3)]))
  troop('coral',4,17,
    rank('珊瑚祭司','Reef Tender',29,5,[ranged('珍珠','Pearl',5,3,true)],7),
    rank('潮心医师','Pearlkeeper',39,6,[ranged('净水','Pure Water',6,4,true)],12),
    rank('护礁贤者','Reef Sage',48,5,[ranged('碎浪','Splash',10,3,true),melee('珊瑚','Coral',8,2)],7))
  troop('siren',4,18,
    rank('雾歌海妖','Siren',25,6,[ranged('回声','Echo',7,4,true)]),
    rank('深渊歌者','Abyss Singer',35,7,[ranged('海啸','Flood',9,5,true)]),
    rank('幻潮使者','Mirage',41,7,[ranged('迷音','Chime',11,3,true)],6))
  troop('turtle',4,20,
    rank('巨甲龟','Shellback',54,3,[melee('甲撞','Shell Roll',14,2)]),
    rank('岛背巨灵','Islandback',78,4,[melee('裂地','Shatter',18,2)]),
    rank('棘甲领主','Spineback',61,5,[melee('甲刺','Spikes',10,4),ranged('水柱','Geyser',12,2)]))
  troop('falcon',5,14,
    rank('银羽隼','Silver Falcon',24,9,[melee('掠空','Swoop',6,4)]),
    rank('风暴猎隼','Storm Falcon',35,10,[melee('旋风','Cyclone',8,5)]),
    rank('长空信使','Sky Courier',40,10,[melee('爪击','Talon',9,3)],4))
  troop('tempest',5,21,
    rank('雷云术士','Stormcaller',24,6,[ranged('闪电','Spark',13,2,true)]),
    rank('天穹雷使','Thunderlord',33,7,[ranged('雷暴','Storm',17,3,true)]),
    rank('逐电者','Volt Runner',38,9,[ranged('连电','Arc',8,5,true)]))
  troop('sunwing',5,18,
    rank('日翼使者','Sunwing',28,7,[ranged('曙光','Dawn',6,3,true)],5),
    rank('极光天使','Aurora',40,8,[ranged('光幕','Halo',8,4,true)],9),
    rank('辰光侍卫','Dawnguard',46,7,[melee('日耀','Blaze',12,3),ranged('光羽','Feathers',7,3)],5))
  troop('gryphon',5,22,
    rank('金喙狮鹫','Gryphon',41,7,[melee('飞扑','Pounce',10,3)]),
    rank('狮鹫王','Gryphon King',56,8,[melee('凌空','Dive',13,4)]),
    rank('云海领航者','Skysailor',49,10,[melee('振翼','Wingbeat',12,3),ranged('云刃','Gust',9,3)]))
  MV.clanUnits = Object.keys(allies)
  // The first sixteen clan IDs are the fixed sprite atlas. Specialist art is
  // drawn separately, so none of these additions reindex that atlas.
  const missile=(zh,en,p,n,reach,magic=false)=>({...ranged(zh,en,p,n,magic),reach})
  const touch=(zh,en,p,n)=>({...melee(zh,en,p,n),magic:true})
  troop('outrider',0,19,
    rank('旷野弓骑','Range Rider',29,8,[missile('走射','Ride-by',7,3,3),melee('马刀','Sabre',5,2)]),
    rank('游隼骑射手','Peregrine',37,9,[missile('追猎','Running shots',8,4,3),melee('回斩','Backcut',7,2)]),
    rank('驿道旗骑','Relay Captain',45,8,[missile('引弓','Long draw',9,3,3),melee('破围','Break out',8,3)]))
  troop('lamplancer',0,17,
    rank('提灯卫士','Lamplighter',35,5,[melee('灯杖','Lamp staff',7,3),touch('灯火','Kindle',8,2)]),
    rank('夜巡盾卫','Night Watch',52,4,[melee('盾推','Shield push',10,3),touch('不熄火','Embers',11,2)]),
    rank('圣焰执灯人','Beacon Keeper',40,6,[touch('焰印','Brand',10,3),melee('杖击','Staff',7,3)],4))
  troop('wispwing',1,18,
    rank('磷火夜枭','Wisp Owl',26,8,[missile('冷光','Cold light',8,3,2,true)]),
    rank('冥灯枭','Lantern Owl',34,8,[missile('缚魂光','Soul light',11,3,3,true)]),
    rank('夜幕翼使','Dusk Courier',40,9,[missile('烛影','Flicker',8,4,2,true),melee('翼剪','Wing shear',7,3)]))
  troop('gravepike',1,15,
    rank('墓园戟卫','Crypt Sentinel',38,5,[melee('拒马','Brace',7,3)]),
    rank('守墓仪仗','Sepulchral Guard',49,5,[melee('列戟','Phalanx',10,3)]),
    rank('断咒者','Oathbreaker',43,6,[melee('断咒','Spellbreak',8,4),missile('引魂链','Spirit chain',8,2,2,true)]))
  troop('briarbow',2,20,
    rank('鹿背弓手','Stag Archer',27,9,[missile('掠枝','Branch shot',7,3,3)]),
    rank('追风鹿骑','Windchaser',35,10,[missile('林隙连珠','Shafts of light',9,4,3)]),
    rank('苔原巡弓','Heath Ranger',40,8,[missile('绊索','Snare',10,3,3),melee('角突','Antlers',9,2)]))
  troop('rootcaller',2,17,
    rank('根语师','Rootspeaker',32,5,[touch('刺根','Briar grasp',8,3)]),
    rank('林心缚卫','Root Warden',46,5,[touch('古木束缚','Entangle',11,3)]),
    rank('荆花织者','Thorn Weaver',38,6,[touch('寄生藤','Vines',8,4),missile('花刺','Needles',7,3,2,true)]))
  troop('boltguard',3,19,
    rank('砦弩卫','Rampart Arbalist',35,4,[missile('重矢','Heavy bolt',11,2,3)]),
    rank('鹰落哨长','Skywatch',43,4,[missile('贯云','Sky piercer',12,3,3)]),
    rank('城垛弩盾','Pavise Keeper',50,4,[missile('架弩','Set shot',10,3,3),melee('盾击','Bash',9,2)]))
  troop('cinderseer',3,18,
    rank('炉心祭师','Kiln Cantor',32,4,[touch('炉息','Furnace breath',11,2)],3),
    rank('地火司祭','Hearth Seer',43,4,[touch('熔印','Molten mark',11,3)],5),
    rank('灰烬执事','Ash Keeper',50,4,[touch('余烬','Cinders',9,3),melee('锤击','Hammer',11,2)],8))
  troop('reefbow',4,17,
    rank('珊瑚弩手','Reef Archer',27,6,[missile('鳍箭','Fin dart',7,3,3)]),
    rank('潮线狙手','Tidewatch',35,6,[missile('穿浪','Wave cutter',11,3,3)]),
    rank('雾港游哨','Mist Skipper',40,7,[missile('短弩','Snap shot',7,4,2),melee('钩刺','Barb',8,3)]))
  troop('foamrider',4,19,
    rank('浪尖巡骑','Surf Rider',32,8,[melee('冲岸','Beach rush',8,3)]),
    rank('白沫先锋','Whitecap',40,9,[melee('回旋刃','Whirl',9,4)]),
    rank('破冰领航','Icebreaker',47,7,[melee('分浪','Parting wave',11,3),touch('霜触','Frost touch',10,2)]))
  troop('skybow',5,21,
    rank('云帆弓手','Sailbow',26,7,[missile('悬射','Lofted shot',8,3,3)]),
    rank('穿云羽卫','Cloud Piercer',34,8,[missile('疾羽','Swift flight',9,4,3)]),
    rank('风筝哨探','Kite Scout',39,9,[missile('风剪','Wind shear',10,3,3),melee('翼击','Wingbeat',7,2)]))
  troop('windward',5,18,
    rank('风障近卫','Wind Guard',35,6,[melee('拦截','Intercept',7,3)]),
    rank('云墙执旗手','Cloud Standard',50,6,[melee('压阵','Advance',10,3)]),
    rank('逆风卫长','Headwind Captain',42,7,[melee('折翼','Grounding blow',8,4),missile('回风','Crosswind',9,2,2)]))
  MV.specialistUnits = Object.keys(allies).slice(MV.clanUnits.length)
  const shared=Object.keys(kingdom).filter(k=>k!=='leader')
  MV.specialistsFor = race => MV.specialistUnits.filter(type=>races[type]===race)
  MV.rosterFor = race => [...(race===0||race===1?shared:[]),...Object.keys(allies).filter(type=>races[type]===race)]
  MV.unitTypes = [...Object.keys(kingdom), ...Object.keys(allies)]
  // The six shared troop IDs use the opposite roster in Cinder's campaign.
  // Keep ownership unchanged for AI, turns, income and friendly targeting.
  MV.twilightUnit=(s,u)=>{
    if(!(s.campaign==='dusk'||MV.duskExpedition?.(s))||!MV.twilightType(u.type))return u
    return {...u,twilight:true,...(s.campaign==='dusk'&&u.type==='leader'&&!u.side?{bookLord:'dusk'}:{})}
  }
  MV.armyIndex=u=>u.twilight?Number(!u.side):Number(!!u.side)
  const archetype=u=>MV.creatures?.[u.type]?.base??u.type
  MV.clanOf = u => u.tideLord?4:MV.books?.[u.bookLord]?.race??races[archetype(u)] ?? MV.armyIndex(u)

  // A formation determines vulnerability. A particular attack can belong to
  // a different school (an archer's short blade uses the skirmisher row).
  const roles = {
    lord: name('统帅','Commander'), line: name('卫队','Line'),
    armor: name('重甲','Armored'), blade: name('游击','Skirmisher'),
    rider: name('骑乘','Mounted'), wing: name('飞行','Flying'),
    bow: name('射手','Marksman'), spell: name('术士','Caster'), mend: name('祭司','Healer'),
  }
  const counters = {
    lord:  {blade:20,mend:10,armor:-15,wing:-10},
    line:  {rider:40,wing:20,blade:20,spell:-20,armor:-15},
    armor: {line:25,blade:35,bow:10,spell:-25,wing:-10},
    blade: {spell:25,mend:35,bow:25,armor:-25,line:-15,rider:-10},
    rider: {bow:30,mend:25,spell:20,line:-20,armor:-15,wing:-10},
    wing:  {spell:30,mend:25,armor:15,bow:-20,line:-15},
    bow:   {wing:30,rider:20,mend:10,armor:-25,blade:-10},
    spell: {armor:30,line:15,lord:15,mend:-20,wing:-10},
    mend:  {spell:30,wing:10,armor:10,blade:-20,rider:-10},
  }
  // Type, base formation, two promotion overrides, favoured and difficult ground.
  const formations = {
    leader:    ['lord',null,'lord','kc','w'],
    infantry:  ['line','armor','blade','c','w'],
    archer:    ['bow',null,'blade','fh','w'],
    priest:    ['mend',null,'spell','v','w'],
    rider:     ['rider',null,'wing','r.','f'],
    mage:      ['spell',null,null,'h','w'],
    groveblade:['blade','line',null,'f','w'],
    thornbow:  ['bow',null,null,'f','w'],
    dryad:     ['mend','armor',null,'fv','h'],
    stag:      ['rider',null,null,'fr','w'],
    ironwall:  ['armor',null,'line','hc','w'],
    runist:    ['spell',null,'armor','h','w'],
    miner:     ['blade',null,'line','hr','w'],
    smith:     ['armor',null,null,'hk','w'],
    tidelance: ['line',null,'rider','wb','h'],
    coral:     ['mend',null,null,'wv','h'],
    siren:     ['spell',null,'mend','w','h'],
    turtle:    ['armor',null,null,'wb','f'],
    falcon:    ['wing',null,null,'h.','f'],
    tempest:   ['spell',null,null,'hw','f'],
    sunwing:   ['mend',null,'wing','hv','f'],
    gryphon:   ['wing',null,null,'h.','f'],
    outrider:  ['rider',null,null,'r.','f'],
    lamplancer:['line','armor',null,'bv','w'],
    wispwing:  ['wing',null,null,'hv','f'],
    gravepike: ['line',null,'blade','vc','w'],
    briarbow:  ['rider',null,'bow','f','h'],
    rootcaller:['spell','line',null,'fv','h'],
    boltguard: ['armor','bow',null,'hc','f'],
    cinderseer:['mend','spell','armor','hk','w'],
    reefbow:   ['bow',null,'blade','wb','h'],
    foamrider: ['rider',null,'line','wb','f'],
    skybow:    ['wing',null,null,'h','f'],
    windward:  ['line',null,null,'bc','f'],
  }
  const formation=u=>MV.creatures?.[u.type]?.ranks[u.branch||0].role??(formations[u.type][u.branch||0]||formations[u.type][0])
  const lordGround={
    grove:{favoured:'fk',difficult:'w'},forge:{favoured:'hck',difficult:'w'},
    sky:{favoured:'hwk',difficult:'f'},tide:{favoured:'wbk',difficult:'h'},
    dusk:{favoured:'hvk',difficult:'w'}
  }
  const groundFor=u=>u.tideLord?lordGround.tide:lordGround[u.bookLord]??{favoured:formations[archetype(u)][3],difficult:formations[archetype(u)][4]}
  const groundPower=(u,code)=>{
    const f=formations[archetype(u)]
    if(!code||!f)return 0
    if(u.tideLord||u.bookLord){
      const {favoured,difficult}=groundFor(u)
      return favoured.includes(code)?15:difficult.includes(code)?-15:0
    }
    return f[3].includes(code)?15:f[4].includes(code)?-15:0
  }
  const travelTypes={
    aquatic:name('两栖','Amphibious'),hover:name('悬停','Hover'),
    soar:name('飞渡','Fly across'),wade:name('涉浅','Wade'),bridge:name('循桥','Bridge only'),
  }
  function mobility(type,rank) {
    const fly=type==='rider'||type==='wispwing'||rank.terrain==='flying'
    const water=rank.terrain==='water'?'aquatic':
      fly?(['gryphon','rider','windward','wispwing'].includes(type)?'soar':'hover'):
      ['infantry','archer','groveblade','thornbow','stag','lamplancer','gravepike','briarbow','rootcaller'].includes(type)?'wade':'bridge'
    const woods=rank.terrain==='forest'||type==='archer'?1:
      ['ironwall','turtle','smith','outrider','boltguard','foamrider'].includes(type)?3:2
    const hills=fly||rank.terrain==='mountain'||type==='archer'?1:
      rank.terrain==='water'||['dryad','briarbow','outrider'].includes(type)?3:2
    return {water,woods,hills,ford:type==='stag'||type==='briarbow'?2:3,fly}
  }
  function configure(roster) {
    for (const [type,ranks] of Object.entries(roster))ranks.forEach((rank,branch)=>{
      const role=formation({type,branch})
      for (const a of rank.attacks) {
        if (a.range==='melee') {
          a.reach=1
          a.school=a.magic?'spell':['spell','mend','bow'].includes(role)?'blade':role
        } else {
          const marksman=type==='archer'||type==='thornbow'
          a.reach??=marksman?(branch===1?4:3):(['mage','tempest','runist','siren'].includes(type)&&branch===1?3:2)
          a.school=a.magic?(role==='mend'?'mend':'spell'):'bow'
        }
      }
      rank.role=role
      rank.mobility=mobility(type,rank)
      rank.reach=Math.max(...rank.attacks.map(a=>a.reach))
    })
  }
  for(const roster of [...armies,allies])configure(roster)
  // Lansi has a separate command profile while retaining the hero level,
  // study and veteran systems shared by the two campaigns.
  const seaRanks=[
    rank('澜汐 · 潮汐领主','Lansi · Tidekeeper',46,6,[melee('分潮','Cleave the Tide',7,3),ranged('银沫','Spindrift',6,2,true)]),
    rank('澜汐 · 破浪先锋','Lansi · Wavebreaker',62,7,[melee('惊涛','Surge',10,4),ranged('白浪','Whitecaps',7,2,true)]),
    rank('澜汐 · 鲸歌祭主','Lansi · Whalesinger',54,6,[ranged('鲸歌','Whalesong',9,3,true),melee('回澜','Undertow',7,3)],7),
  ].map(r=>({...r,cost:0,xp:16,terrain:'water'}))
  configure({leader:seaRanks})
  function lordRanks(type,terrain,ranks){
    const line=ranks.map(r=>({...r,cost:0,xp:16,terrain}))
    configure({[type]:line})
    return line
  }
  const chronicles={
    grove:lordRanks('thornbow','forest',[
      rank('青翎 · 苔林守望者','Aelin · Grove Warden',40,7,[ranged('穿叶','Leafshot',7,3),melee('青枝','Greenwood',6,3)]),
      rank('青翎 · 长弓哨长','Aelin · Longbow Captain',52,7,[ranged('逐影','Shadowflight',11,3),melee('横枝','Crosscut',8,3)]),
      rank('青翎 · 轮歌医师','Aelin · Ringsinger',49,7,[ranged('花雨','Petal Rain',7,4,true),melee('繁枝','Wildwood',6,3)],8)
    ]),
    forge:lordRanks('ironwall','mountain',[
      rank('铜砧 · 熔炉执印官','Torin · Sealkeeper',55,5,[melee('落锤','Hammerfall',11,2),ranged('炉印','Furnace Sigil',8,2,true)]),
      rank('铜砧 · 关隘之盾','Torin · Gatekeeper',73,5,[melee('层岩','Strata',12,3),ranged('铁雨','Iron Rain',8,2)]),
      rank('铜砧 · 铸火宗师','Torin · Flamewright',60,5,[ranged('赤印','Red Seal',11,3,true),melee('星锤','Star Hammer',11,2)],6)
    ]),
    sky:lordRanks('tempest','flying',[
      rank('曦弦 · 云翼领航者','Lyren · Navigator',39,8,[ranged('风弦','Windstring',9,2,true),melee('掠影','Flyby',6,3)]),
      rank('曦弦 · 霆云使','Lyren · Storm Envoy',48,8,[ranged('惊雷','Thunderclap',12,3,true),melee('虹刃','Prism Edge',7,3)]),
      rank('曦弦 · 朝日巡使','Lyren · Dawn Herald',53,9,[melee('旭风','Sunrise',9,4),ranged('拂晓','Daybreak',8,2,true)],6)
    ]),
    dusk:lordRanks('mage',undefined,[
      rank('烬灯 · 引魂人','Cinder · Soul Guide',44,6,[ranged('灯火','Lamplight',7,3,true),melee('杖击','Staff',6,3)]),
      rank('烬灯 · 巡夜使','Cinder · Night Watcher',51,7,[ranged('冥灯','Ghostlight',10,3,true),melee('烬刃','Cinder Blade',7,3)]),
      rank('烬灯 · 守灯人','Cinder · Flame Keeper',57,6,[ranged('余温','Afterglow',7,4,true),melee('守夜','Vigil',8,3)],8)
    ])
  }
  const matchup=(attack,foe)=>counters[attack.school]?.[formation(foe)]??0
  Object.assign(MV,{roles,counters,formation,groundFor,groundPower,matchup,travelTypes})
  const responses=[
    name('人族缺少水上驻军。用弓骑沿岸压制飞兵，提灯卫士贴住后排抗法，遇重甲改用灯火。',
      'Cannot hold deep water. Cover the shore with riders, keep a Lamplighter beside the rear line and use fire against armor.'),
    name('亡灵怕正面冲锋。巫师守村，戟卫在两格内护阵。遇到狮鹫，46 金可招两名幽影射手和一只磷火夜枭，双弓压制，夜枭追击落单者。',
      'Vulnerable to charges. Keep a Sentinel within two hexes of a village mage. Against Gryphons, 46 gold buys two Gloom Archers and a Wisp Owl. Cover the sky with bows and hunt isolated foes with the owl.'),
    name('精灵没有飞兵，正面难挡重甲。鹿骑从林缘掩护，根语师在林中贴身用魔法拆甲。',
      'No flyers and little armor. Cover a Rootspeaker from the tree line and use close magic against heavy troops.'),
    name('矮人追不上飞兵。砦弩卫与铸铁盾卫相距两格内结阵抗空，炉心祭师紧邻盾卫补魔防。别分头追击。',
      'Dwarves struggle to catch flyers. Keep a Rampart Arbalist within two hexes of an Iron Guard and a Kiln Cantor beside the guard to resist spells. Hold formation.'),
    name('海族离水后怕高地远射。弩手留在水线，巡骑借潮侧击，别让巨甲龟单独面对法师。',
      'Vulnerable to hill fire inland. Shoot from the tide line, flank with Surf Riders and keep Shellbacks away from lone duels with casters.'),
    name('云翼怕弓，林中难展开。让风障近卫挡箭，飞弓绕侧，雷云术士越过掩护打重甲。',
      'Vulnerable to bows and slowed by trees. Screen with Wind Guards, flank with Sailbows and cast over guards to break armor.'),
  ]
  MV.clans.forEach((clan,i)=>{clan.counter=responses[i]})

  // These traits belong to the body on the board. Borrowing an attack through
  // a hero bond never grants its mount, defensive formation or field trait.
  const trait=(zh,en,cn,english,amount,when,stat)=>({
    label:name(zh,en),description:name(zh+' · '+cn,en+' · '+english),amount,when,stat
  })
  const tactics={
    outrider:trait('策应','Crossfire','隔至少两格射击紧邻友军的敌人，伤害 +14%。',
      'Deal +14% at range 2+ against a foe next to an ally of yours.',14,c=>c.distance>=2&&c.supports.length),
    lamplancer:trait('照甲','Illuminate','用近战魔法攻击重甲，命中 +10 点。',
      'Gain 10 accuracy with melee magic against armor.',10,c=>c.attack.magic&&formation(c.target)==='armor','accuracy'),
    wispwing:trait('逐孤','Hunt alone','黄昏或夜晚攻击没有相邻同伴的敌人，伤害 +16%。',
      'At dusk or night deal +16% against foes with no adjacent allies.',16,c=>MV.time(c.s)>=2&&!c.protectors.length),
    gravepike:trait('守灵','Vigil','身边有友军时，近战反击伤害 +20%。',
      'Melee counters deal +20% beside an ally.',20,c=>c.retaliation&&c.attack.range==='melee'&&c.allies.length),
    briarbow:trait('出林箭','Woodline','从森林射向林外，命中 +9 点。',
      'Gain 9 accuracy shooting out of woods.',9,c=>c.attack.range==='ranged'&&c.from==='f'&&c.to!=='f','accuracy'),
    rootcaller:trait('缠根','Entangle','任一方在森林时，近战魔法令目标反击伤害 −18%。',
      'Initiate melee magic with either side in woods to cut the reply by 18%.',-18,c=>c.retaliation&&c.attack.range==='melee'&&
        c.initiating?.magic&&(c.from==='f'||c.to==='f')),
    boltguard:trait('截空','Interception','射击飞行或浮空目标时命中 +10 点。与两格内友军结阵，双方受飞行或浮空单位的普攻和反击伤害 −20%，多队不叠加。',
      'Gain 10 accuracy shooting at flyers. With an ally within two hexes, both take 20% less strike and counter damage from flying or airborne units. Does not stack.',10,c=>c.attack.range==='ranged'&&
        (c.target.transport?.airborne||MV.stats(c.target).mobility.fly),'accuracy'),
    cinderseer:trait('重燃','Rekindle','生命不超过一半时，魔法普攻和反击伤害 +18%。',
      'At half HP or below deal +18% with magic strikes and counters.',18,c=>c.attack.magic&&c.unit.hp*2<=MV.stats(c.unit).hp),
    reefbow:trait('潮线','Tideline','从水上射向非水域，命中 +8 点。',
      'Gain 8 accuracy shooting from water to a non-water tile.',8,c=>c.attack.range==='ranged'&&c.from==='w'&&c.to!=='w','accuracy'),
    foamrider:trait('抢滩','Beachhead','从水上主动近战攻击岸上目标（桥除外），伤害 +18%。',
      'Initiate melee from water onto land, excluding bridges, for +18%.',18,c=>!c.retaliation&&c.from==='w'&&!'wb'.includes(c.to)),
    skybow:trait('侧风','Crosswind','从水面悬停射击两格外的高地目标，伤害 +15%。',
      'Deal +15% shooting from water at hills from range 2+.',15,c=>c.distance>=2&&c.from==='w'&&c.to==='h'),
    windward:trait('风壁','Wind wall','相邻友军受到远程物理普攻时，若未获前排掩护，伤害 −12%。同类只生效一次。',
      'Unscreened adjacent allies take 12% less ranged physical strike damage. Does not stack.',-12,
      c=>!c.screen&&c.attack.range==='ranged'&&!c.attack.magic&&c.protectors.some(v=>v.type==='windward')),
    graveMage:trait('归魂阵','Soul anchor','在村庄、城墙或主堡上，魔法普攻和反击伤害 +12%。',
      'Magic strikes and replies deal +12% on villages, ramparts and keeps.',12,c=>c.attack.magic&&'vck'.includes(c.from)),
  }
  const fieldTrait=u=>u.type==='mage'&&MV.armyIndex(u) ? tactics.graveMage : tactics[u.type]
  MV.unitTactic=u=>fieldTrait(u)?.description
  const airCover=name('弩阵护空','Sky cover')
  MV.unitTactics=(ctx,add)=>{
    const act=fieldTrait(ctx.unit)
    if(act&&act!==tactics.windward&&act!==tactics.rootcaller&&act.when(ctx))add(act.label,act.amount,act.stat)
    if(ctx.target.type==='rootcaller'&&tactics.rootcaller.when(ctx))add(tactics.rootcaller.label,tactics.rootcaller.amount)
    if(tactics.windward.when(ctx))add(tactics.windward.label,tactics.windward.amount)
    // Use the projected defender rather than its old board cell. The
    // arbalist must have a live partner, even when it is itself the target.
    const {s,unit,target}=ctx
    if((unit.transport?.airborne||MV.baseRank(unit).mobility.fly)&&s.units.some(v=>
      (target.type==='boltguard'||v.type==='boltguard')&&v.side===target.side&&
      v.id!==target.id&&v.hp>0&&MV.distance(v,target)<=2))add(airCover,-20)
  }
  // Physical critical %, magic critical %, physical defense %, magic defense %.
  // Each row specifies the base unit and its two alternative promotions.
  // Stats belong to the actual roster, including Cinder's reversed armies.
  const profiles={
    leader:      [[6,3,4,4], [9,4,10,6], [7,5,6,12]],
    infantry:    [[6,2,5,1], [6,2,15,3], [19,3,6,3]],
    archer:      [[8,2,0,2], [13,3,1,4], [11,4,4,6]],
    priest:      [[5,2,0,10],[6,3,2,18], [7,5,1,13]],
    rider:       [[7,2,3,2], [10,3,8,3], [10,4,5,8]],
    mage:        [[5,3,0,8], [6,5,1,10], [7,4,4,16]],
    groveblade:  [[11,3,2,3],[9,4,11,7], [22,4,3,5]],
    thornbow:    [[9,2,1,3], [13,3,2,5], [16,3,3,7]],
    dryad:       [[5,2,1,10],[6,3,12,11],[7,4,3,18]],
    stag:        [[7,2,3,4], [9,3,7,7],  [11,4,5,9]],
    ironwall:    [[4,1,14,0],[5,2,21,2], [9,3,15,5]],
    runist:      [[5,3,2,9], [7,5,4,14], [6,4,11,10]],
    miner:       [[10,2,3,2],[21,3,5,4], [8,3,11,6]],
    smith:       [[6,2,8,3], [9,3,10,8], [8,4,14,5]],
    tidelance:   [[7,3,5,3], [8,4,13,6], [19,4,6,5]],
    coral:       [[5,2,1,10],[6,3,2,17], [7,4,8,12]],
    siren:       [[6,3,0,7], [7,5,1,11], [8,4,4,15]],
    turtle:      [[4,1,13,0],[5,2,20,1], [8,3,14,5]],
    falcon:      [[11,2,0,3],[18,3,1,5], [10,4,5,9]],
    tempest:     [[6,4,0,8], [7,5,1,12], [8,6,3,10]],
    sunwing:     [[6,3,1,9], [7,4,3,16], [9,4,9,10]],
    gryphon:     [[7,2,4,2], [10,3,9,4], [12,4,5,7]],
    outrider:    [[10,2,2,1],[17,3,3,3],[9,3,7,6]],
    lamplancer:  [[6,3,4,6],[7,3,14,8],[7,5,6,12]],
    wispwing:    [[6,4,0,5],[8,6,1,9],[10,5,4,7]],
    gravepike:   [[6,2,3,10],[7,3,9,13],[12,4,4,17]],
    briarbow:    [[11,3,0,3],[18,4,2,4],[10,4,5,6]],
    rootcaller:  [[5,3,2,6],[7,4,10,8],[8,6,4,11]],
    boltguard:   [[6,1,10,0],[11,2,11,3],[7,2,17,2]],
    cinderseer:  [[5,3,4,9],[7,5,6,14],[6,4,10,11]],
    reefbow:     [[8,2,1,3],[13,3,3,5],[16,3,4,4]],
    foamrider:   [[9,2,2,4],[16,3,4,5],[10,5,8,6]],
    skybow:      [[9,2,0,3],[14,3,1,5],[12,3,3,7]],
    windward:    [[6,2,6,2],[7,3,12,4],[10,4,7,7]],
    briarhart:   [[8,3,3,4], [9,5,5,12], [12,4,8,5]],
    mossbuck:    [[6,2,7,2], [7,3,15,4], [12,3,8,5]],
    mistlynx:    [[16,3,0,2],[10,3,9,5], [24,4,2,4]],
    shadefox:    [[12,4,0,6],[18,4,5,7], [13,6,2,12]],
    tidewyrm:    [[8,3,4,4], [9,4,11,8], [13,4,6,6]],
    shellback:   [[4,1,15,0],[5,2,22,2], [7,4,16,7]],
    slagboar:    [[5,1,12,1],[6,3,19,4], [11,3,13,5]],
    emberlizard: [[7,4,1,7], [8,6,3,11], [11,4,11,8]],
    glowmoth:    [[5,2,0,12],[6,3,2,20], [8,5,1,14]],
    lanternbee:  [[10,3,0,7],[7,4,2,15], [17,4,3,8]],
    stormrook:   [[6,4,1,6], [8,6,2,10], [7,5,4,12]],
    galeowl:     [[10,3,1,4],[17,4,3,6], [9,4,7,10]],
    prismguard:  [[5,2,9,8], [6,3,12,16],[10,4,14,9]],
    shardling:   [[6,3,1,11],[8,5,2,14], [7,4,4,19]],
    capwarden:   [[6,2,5,6], [7,3,14,8], [7,4,6,14]],
    sporeling:   [[5,3,1,9], [6,4,9,10], [7,4,3,16]],
    duneserpent: [[16,2,0,3],[23,3,2,5], [12,4,6,8]],
    sunscarab:   [[8,3,5,5], [9,5,6,12], [10,4,13,6]],
  }
  const undead={
    leader:  [[7,3,1,6],[10,4,8,7],[8,5,5,13]],
    infantry:[[6,2,5,2],[7,3,14,4],[20,3,6,4]],
    archer:  [[9,2,0,3],[14,3,2,5],[16,4,4,6]],
    priest:  [[6,3,0,10],[7,4,2,17],[8,5,1,13]],
    rider:   [[8,2,2,3],[11,3,7,5],[10,4,4,9]],
    mage:    [[6,3,0,9],[7,5,1,12],[8,4,4,16]],
  }
  function setProfile(ranks,rows){
    ranks.forEach((r,i)=>{
      const [crit,magicCrit,physicalDefense,magicDefense]=rows[i]
      Object.assign(r,{crit,magicCrit,physicalDefense,magicDefense,critSpecialist:crit>=16})
    })
  }
  for(const [type,ranks] of Object.entries({...kingdom,...allies}))setProfile(ranks,profiles[type])
  for(const [type,ranks] of Object.entries(legion))setProfile(ranks,undead[type])
  setProfile(seaRanks,[[7,3,4,5],[11,4,9,6],[8,5,5,13]])
  setProfile(chronicles.grove,[[9,3,2,5],[14,4,5,7],[10,5,4,13]])
  setProfile(chronicles.forge,[[5,2,10,2],[6,3,18,5],[8,5,11,9]])
  setProfile(chronicles.sky,[[8,4,1,7],[9,6,4,11],[12,5,7,9]])
  setProfile(chronicles.dusk,[[7,3,2,8],[10,5,4,11],[8,4,7,14]])
  // creatures.js registers after units.js. Configure even ranks that have
  // never spawned so codex and roster inspection see the same stats.
  MV.configureCreatureRanks = (type,ranks) => setProfile(ranks,profiles[type])
  MV.baseRank = u => {
    const ranks=u.tideLord?seaRanks:chronicles[u.bookLord]??MV.creatures?.[u.type]?.ranks??allies[u.type]??armies[MV.armyIndex(u)][u.type]
    return ranks[u.branch??0]
  }
  MV.stats = u => {
    const raw=MV.baseRank(u)
    const base=MV.heroStats?MV.heroStats(u,raw):raw
    const rank = u.gear && MV.gearStats ? MV.gearStats(base,u.gear) : base
    const trained = MV.ecoStats ? MV.ecoStats(u,rank) : rank
    const result=u.perks ? MV.storyStats(u,trained) : trained
    const h=u.hero, gear=u.gear&&MV.gearCombat?.(u)
    if(!gear?.crit&&!gear?.physicalDefense&&!gear?.magicDefense&&!h?.bond&&!(h?.level>=5))return result
    // Bonding borrows the attack style, never the donor's armor.
    const style=h?.bond?MV.baseRank({...h.bond,side:0}):raw
    const level=h?.level??1,armor=Math.floor(level/5)
    return {...result,critSpecialist:style.critSpecialist,
      crit:style.crit+Math.floor(level/10)+(gear?.crit??0),
      magicCrit:style.magicCrit+Math.floor(level/20)+(gear?.crit??0),
      physicalDefense:raw.physicalDefense+armor+(gear?.physicalDefense??0),
      magicDefense:raw.magicDefense+armor+(gear?.magicDefense??0)}
  }
  MV.promotable = unit => !unit.branch && unit.xp >= MV.stats(unit).xp
})()
