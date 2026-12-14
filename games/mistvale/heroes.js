// Heroes keep the deployment, movement rules and promotion of their base troop.
// Hero experience, talents and the adopted attack formation are independent.
;(() => {
  'use strict'
  const M=globalThis.MV??={}
  const text=(zh,en)=>({zh,en})
  const rankCap=60
  const roster={}
  const define=(id,type,zh,en,title,role,desc,story,stats,cost,bonus)=>{
    roster[id]={id,type,name:text(zh,en),title:text(title,role),description:text(desc,story),stats,cost,bonus}
  }
  define('regent','leader','银辉领主','Silver Regent','晨辉统帅','High commander',
    '三项资质均衡。统领全军，阵亡则战役失败。','Balanced affinities. Your army falls if the lord dies.',
    [0,0,0],{}, {})
  define('odan','ironwall','奥丹','Odan','玄岩卫长','Granite sentinel',
    '矮人守将，额外 8 点生命。专攻坚守与重击。','A dwarven defender with 8 extra HP and a talent for heavy blows.',
    [2,0,0],{gold:14,stone:2,metal:1},{hp:8})
  define('feye','thornbow','斐叶','Feye','林间追猎者','Briar hunter',
    '擅长远射。每击伤害 +1，适合传承多段攻击。','An elven sharpshooter. +1 damage per strike favors multi-hit attacks.',
    [0,2,0],{gold:18,wood:3,gem:1},{damage:1})
  define('mira','coral','米澜','Mira','潮歌祭司','Tide cantor',
    '两栖治疗者。额外治疗值 +4，擅长支援。','An amphibious healer with +4 healing and powerful support talents.',
    [0,0,2],{gold:18,gem:1,crystal:1},{heal:4})
  define('sol','tempest','索尔','Sol','风暴使','Storm herald',
    '飞行术士，移动上限 +1，擅长法术突袭。','A flying spellcaster with +1 movement who excels at quick magical raids.',
    [0,1,2],{gold:21,crystal:2,metal:1},{mp:1})
  define('lark','rider','洛凯','Lark','狮鹫先锋','Gryphon vanguard',
    '机动战将。额外生命 +5，移动上限 +1。','A mobile captain with 5 extra HP and +1 movement.',
    [1,2,0],{gold:22,metal:2,wood:2},{hp:5,mp:1})
  define('ves','runist','维斯','Ves','符文铸师','Rune weaver',
    '兼具力量和精神。每击伤害 +1，额外生命 +4。','A master of might and spirit. +1 damage per strike and 4 extra HP.',
    [2,0,1],{gold:24,metal:2,gem:2},{hp:4,damage:1})
  define('bran','infantry','布兰','Bran','城门旗手','Gate standard-bearer',
    '生命 +6。驻守城墙，拦截冲锋的骑兵。','+6 HP. Hold the ramparts against charging cavalry.',
    [1,1,0],{gold:13,wood:2,metal:1},{hp:6})
  define('ryn','archer','琳恩','Ryn','山径斥候','Hill scout',
    '移动上限 +1。沿山林小径抢占射击位置。','+1 movement. Take the high ground through woods and hills.',
    [0,1,1],{gold:16,wood:3,metal:1},{mp:1})
  define('alen','priest','阿伦','Alen','净泉侍祭','Spring acolyte',
    '治疗 +3，生命 +2。用圣光祈祷为前排解除减益。','+3 healing and +2 HP. Healing prayer clears debuffs from the front line.',
    [0,1,1],{gold:17,stone:2,crystal:1},{heal:3,hp:2})
  define('lyra','mage','莱菈','Lyra','观星师','Stargazer',
    '生命 +4，闪避 +3 个百分点。擅长从高地压制重甲。','+4 HP and +3 evasion points. Cast from the hills to break heavy armor.',
    [0,1,2],{gold:23,crystal:2,gem:1},{hp:4,evade:3})
  define('syl','groveblade','希尔','Syl','林影剑士','Glade fencer',
    '闪避 +5 个百分点。借林地掩护接近敌方术士。','+5 evasion points. Close on enemy casters under forest cover.',
    [1,2,0],{gold:17,wood:2,metal:1},{evade:5})
  define('ilia','dryad','伊莉雅','Ilia','蔷薇守灵','Rose keeper',
    '治疗 +2，移动上限 +1。穿林追上先锋，施展叶幕。','+2 healing and +1 movement. Follow the vanguard through woods and cast Leaf veil.',
    [0,1,1],{gold:20,wood:3,gem:1},{heal:2,mp:1})
  define('cael','stag','凯尔','Cael','霜角游骑','Frosthorn outrider',
    '每击伤害 +1，生命 +3。沿林道迂回突袭射手。','+1 damage per strike and +3 HP. Use forest trails to flank archers.',
    [2,1,0],{gold:22,metal:2,gem:1},{damage:1,hp:3})
  define('durn','miner','杜恩','Durn','探脉人','Vein finder',
    '移动上限 +1。越过山丘，抢占矿点。','+1 movement. Cross hills quickly to claim mines.',
    [1,1,0],{gold:12,stone:2,wood:2},{mp:1})
  define('briga','smith','布莉嘉','Briga','熔炉医官','Forge medic',
    '治疗 +3，生命 +4。贴身救治伤员，也能以守护印记减伤。','+3 healing and +4 HP. Treat adjacent allies or protect them with Rune ward.',
    [1,0,2],{gold:21,metal:3,crystal:1},{heal:3,hp:4})
  define('naro','tidelance','纳洛','Naro','渡口枪卫','Ford lancer',
    '生命 +5，闪避 +2 个百分点。可驻守深水，封锁桥头。','+5 HP and +2 evasion points. Hold deep water to block a bridgehead.',
    [1,1,0],{gold:16,wood:2,stone:1},{hp:5,evade:2})
  define('neva','siren','涅娃','Neva','雾峡歌者','Mist singer',
    '每击伤害 +1。用惑雾干扰强敌，再从水上发动回声。','+1 damage per strike. Daze a foe, then strike from the water with Echo.',
    [0,2,1],{gold:22,gem:2,crystal:1},{damage:1})
  define('toru','turtle','托鲁','Toru','背岩长者','Reef elder',
    '生命 +10。在桥上展开盾阵，保护相邻友军。','+10 HP. Stand on a bridge and shield adjacent allies with Shield wall.',
    [2,0,1],{gold:23,stone:4,metal:2},{hp:10})
  define('kiri','falcon','琪里','Kiri','风哨','Wind scout',
    '生命 +3，闪避 +4 个百分点。可在水上悬停，以鹰眼支援射手。','+3 HP and +4 evasion points. Hover over water to lend archers Keen sight.',
    [1,2,0],{gold:17,wood:2,gem:1},{hp:3,evade:4})
  define('aela','sunwing','艾菈','Aela','曙羽使','Dawn messenger',
    '治疗 +3，闪避 +3 个百分点。飞越险地，远距离施救。','+3 healing and +3 evasion points. Fly over hazards to heal at a distance.',
    [0,1,2],{gold:22,crystal:2,wood:2},{heal:3,evade:3})
  define('orik','gryphon','奥里克','Orik','峭壁之王','Cliff king',
    '每击伤害 +1，生命 +6。飞渡水域后在岸上集结友军。','+1 damage per strike and +6 HP. Cross the water and rally allies on the far shore.',
    [2,1,0],{gold:26,metal:3,gem:2},{damage:1,hp:6})

  const paths=[text('武勇','Valor'),text('身法','Finesse'),text('秘法','Mysticism')]
  const talent=(id,path,zh,en,level,max,effect,needs=null)=>({id,path,name:text(zh,en),level,max,effect,needs})
  const common=[
    talent('strength',paths[0],'强韧','Endurance',3,2,{hp:6,might:1}),
    talent('force',paths[0],'破阵','Breakthrough',8,2,{damage:1},'strength'),
    talent('onslaught',paths[0],'乘胜追击','Onslaught',18,1,{strikes:1},'force'),
    talent('footwork',paths[1],'轻步','Light step',3,2,{evade:3,agility:1}),
    talent('stride',paths[1],'奔袭','Long stride',8,1,{mp:1},'footwork'),
    talent('farshot',paths[1],'远眺','Horizon',18,1,{reach:1},'stride'),
    talent('insight',paths[2],'冥想','Meditation',3,2,{spirit:1,slots:1}),
    talent('focus',paths[2],'聚能','Channel',8,2,{power:1},'insight'),
    talent('spring',paths[2],'生机','Life spring',18,1,{heal:6},'focus'),
  ]
  // Each hero has an independent late-game path on top of the three disciplines.
  const signature={
    regent:[['王者之誓','Royal oath',{hp:14,heal:3}],['辉煌战旗','Radiant standard',{strikes:1,mp:1}]],
    odan:[['山根','Mountain roots',{hp:22}],['崩岩','Rockfall',{damage:3,evade:5}]],
    feye:[['逐风','Wind seeker',{reach:1,agility:1}],['落叶飞雨','Leaf storm',{strikes:1,damage:1}]],
    mira:[['回潮','Returning tide',{heal:7,spirit:1}],['海心','Heart of the sea',{hp:16,heal:5}]],
    sol:[['雷翼','Thunder wings',{mp:1,evade:5}],['暴风眼','Storm eye',{reach:1,damage:2}]],
    lark:[['先遣','Pathfinder',{mp:2}],['狮心','Lionheart',{hp:12,strikes:1}]],
    ves:[['铭文','Inscription',{hp:10,damage:1}],['星炉','Star forge',{damage:3,heal:4}]],
    bran:[['守关','Hold the gate',{hp:12,evade:3}],['百战军旗','Veteran standard',{strikes:1,might:1}]],
    ryn:[['山巅视野','Summit sight',{reach:1,evade:3}],['穿林疾射','Running shot',{damage:2,mp:1}]],
    alen:[['泉水祝福','Spring blessing',{heal:5,hp:6}],['巡礼之光','Pilgrim light',{heal:7,mp:1}]],
    lyra:[['星象推演','Star charts',{power:2,spirit:1}],['天幕穹顶','Celestial dome',{reach:1,hp:12}]],
    syl:[['隐叶步','Leafstep',{evade:7,agility:1}],['荆冠剑舞','Briar dance',{damage:2,hp:12}]],
    ilia:[['花径','Petal trail',{heal:4,mp:1}],['野蔷薇篱','Wild rose hedge',{hp:18,evade:5}]],
    cael:[['角力','Locking horns',{damage:2,might:1}],['踏雪连袭','Snowbound charge',{strikes:1,evade:5}]],
    durn:[['开凿','Trail cutter',{mp:1,damage:1}],['金刚凿','Diamond chisel',{strikes:1,hp:8}]],
    briga:[['暖炉','Fireside care',{hp:10,heal:4}],['淬火之锤','Tempered hammer',{heal:6,damage:2}]],
    naro:[['涉浪','Surf stride',{hp:8,mp:1}],['断潮枪','Tidebreaker',{damage:3,hp:8}]],
    neva:[['低语迷音','Siren whisper',{power:2,evade:4}],['千重回响','Endless echo',{strikes:1,spirit:1}]],
    toru:[['浮礁','Drifting reef',{mp:1,hp:6}],['镇海巨甲','Ocean rampart',{hp:18,damage:2}]],
    kiri:[['侧翼翻飞','Banking turn',{evade:6,hp:8}],['破云爪','Cloud talons',{mp:2,damage:2}]],
    aela:[['晨羽','Morning plume',{heal:3,evade:6}],['极昼祷歌','Midnight sun hymn',{power:2,mp:1}]],
    orik:[['峭壁筑巢','Cliffside roost',{might:1,hp:16}],['金喙连击','Golden beak flurry',{damage:2,strikes:1}]],
  }
  // Templates with a distinct field rule, active art or expedition job keep
  // their identity, career path and tactical brief together. Only the id and
  // the original quality seed travel in a save.
  const specialists={}
  function specialist({id,type,name,title,desc,stats,cost,bonus,talents,kind,tactic,rule}){
    if(Object.hasOwn(roster,id))throw Error('Duplicate hero '+id)
    define(id,type,...name,...title,...desc,stats,cost,bonus)
    signature[id]=talents
    const [zh,en,cn,english]=tactic
    specialists[id]={...rule,display:{kind,name:text(zh,en),description:text(cn,english)}}
  }
  // Active specialists
  specialist({id:'sethi',type:'mage',name:['赛缇','Sethi'],title:['碎镜师','Mirror breaker'],
    desc:['闪避 +3 个百分点。抢在主力集火前击碎敌军的护印。','+3 evasion points. Strip enemy wards before the main assault.'],
    stats:[0,1,2],cost:{gold:24,gem:2,crystal:1},bonus:{evade:3},
    talents:[['镜砂','Mirror dust',{evade:5,might:1}],['万象裂痕','Prismatic rift',{power:2,damage:1,slots:1}]],
    kind:'active',tactic:['碎镜术','Shatter glass','驱散 3 格内目标全部限时增益。基础真实伤害 8，驱散成功改为 14。无视防御，不暴击或会心，只受通用伤害修正。',
      'Dispel all timed buffs from a foe within 3 hexes. Deal 8 base true damage, or 14 on a dispel. Ignores defense. No critical or perfect strikes. Only universal damage modifiers apply.']})
  specialist({id:'enno',type:'priest',name:['伊诺','Enno'],title:['燃心司祭','Ember priest'],
    desc:['生命 +6。留在前线后方，用自己的生命救回孤军。','+6 HP. Stay behind the lines and trade your health to save a stranded ally.'],
    stats:[1,0,2],cost:{gold:21,stone:2,crystal:2},bonus:{hp:6},
    talents:[['深息','Deep breath',{hp:14,heal:2}],['长明烛','Everlasting flame',{hp:10,heal:6}]],
    kind:'active',tactic:['燃心代祷','Heartfire','消耗自身 6 点生命，为 3 格内一名友军恢复 16 点生命，另加治疗值。自身生命须高于 6。',
      'Spend 6 HP to restore 16 HP plus healing to one ally within 3 hexes. Requires more than 6 HP.']})
  specialist({id:'nalia',type:'dryad',name:['楠叶','Nalia'],title:['林间药师','Woodland herbalist'],
    desc:['治疗 +2。让伤员围住同一名同伴，分享药雾。','+2 healing. Gather the wounded around one ally to share the mist.'],
    stats:[0,1,2],cost:{gold:23,wood:4,gem:1},bonus:{heal:2},
    talents:[['露珠','Dewdrops',{heal:4,spirit:1}],['春回密林','Forest renewal',{heal:5,evade:6}]],
    kind:'active',tactic:['药雾','Herbal mist','为 2 格内一名友军恢复 6 点生命，另加治疗值。其相邻友军各恢复 5 点，施法者除外。',
      'Heal an ally within 2 hexes for 6 HP plus healing. Other allies adjacent to the target recover 5 HP each, excluding the caster.']})
  specialist({id:'loven',type:'siren',name:['洛纹','Loven'],title:['沉潮歌者','Undertow singer'],
    desc:['生命 +4。等敌方突击队聚在一起，再压低整队的火力。','+4 HP. Wait for the assault party to bunch up and soften their blows.'],
    stats:[0,2,1],cost:{gold:24,gem:2,metal:1},bonus:{hp:4},
    talents:[['低回','Low refrain',{evade:4,spirit:1}],['无声之海','Silent sea',{power:2,hp:10,agility:1}]],
    kind:'active',tactic:['沉潮挽歌','Undertow dirge','令 2 格内一名敌人及其相邻同伴中生命最高的两名可削弱者，通用伤害 −14%，持续至其下回合结束。',
      'Reduce all damage dealt by 14% through the next enemy turn for one foe within 2 hexes and up to two eligible adjacent allies of that foe with the most HP.']})
  specialist({id:'fiora',type:'sunwing',name:['绯音','Fiora'],title:['引航翼使','Wind guide'],
    desc:['移动上限 +1。跟住刚刚赶路的先锋，助其抵达侧翼。','+1 movement. Follow a moving vanguard and give it the last push to flank.'],
    stats:[0,2,1],cost:{gold:24,wood:2,crystal:2},bonus:{mp:1},
    talents:[['羽衣','Feather mantle',{evade:5,hp:8}],['追风曲','Windchaser',{mp:2,heal:3}]],
    kind:'active',tactic:['送风','Tailwind','为 2 格内已消耗移动力、仍可行动的友军恢复至多 3 点移动力，并恢复 4 点生命，另加治疗值。',
      'Restore up to 3 spent movement points and 4 HP plus healing to an ally within 2 hexes who has moved and can still act.']})
  specialist({id:'tamu',type:'runist',name:['塔穆','Tamu'],title:['追咒刻师','Hex carver'],
    desc:['生命 +4。让同伴先施加减益，再用符印追击。','+4 HP. Have an ally land a debuff before detonating a rune.'],
    stats:[1,0,2],cost:{gold:24,metal:2,crystal:2},bonus:{hp:4},
    talents:[['刻痕','Etching',{power:1,might:1}],['震石铭','Quake script',{power:1,damage:2,mp:1}]],
    kind:'active',tactic:['追咒印','Hex echo','对 2 格内一名敌人造成 8 点基础魔法伤害。若其身上有减益，基础伤害再加 10。',
      'Deal 8 base magic damage to one foe within 2 hexes, plus 10 if the foe is under a debuff.']})
  specialist({id:'herro',type:'smith',name:['赫沃','Herro'],title:['随军甲匠','Field armorer'],
    desc:['生命 +5。贴住前排，在包扎时一并补好护甲。','+5 HP. Stand beside the front line to patch wounds and armor together.'],
    stats:[2,0,1],cost:{gold:22,metal:3,stone:2},bonus:{hp:5},
    talents:[['随身砧','Traveling anvil',{hp:12,might:1}],['精钢铆钉','Steel rivets',{power:2,hp:12}]],
    kind:'active',tactic:['战地铆甲','Field plating','为相邻友军恢复 6 点生命，物防和魔防各提高 16 个百分点，持续本回合和下个己方回合。',
      'Restore 6 HP to an adjacent ally and grant 16 points of physical and magic defense this turn and your next turn.']})
  specialist({id:'reesha',type:'coral',name:['芮珊','Reesha'],title:['净湾守望','Cove watcher'],
    desc:['闪避 +4 个百分点。帮遭到标记的同伴摆脱追兵。','+4 evasion points. Get a marked ally out of pursuit.'],
    stats:[0,1,2],cost:{gold:21,gem:2,wood:2},bonus:{evade:4},
    talents:[['潮下潜游','Slipstream',{mp:1,spirit:1}],['虹贝光华','Pearl shimmer',{evade:6,power:2}]],
    kind:'active',tactic:['净湾水幕','Purifying spray','清除 2 格内一名友军的全部减益，并令其闪避提高 10 个百分点，持续本回合和下个己方回合。',
      'Clear all debuffs from one ally within 2 hexes and grant 10 evasion points this turn and your next turn.']})
  specialist({id:'kolan',type:'tempest',name:['柯岚','Kolan'],title:['逐电使','Bolt chaser'],
    desc:['闪避 +3 个百分点。瞄准前排，让闪电跳到其身后的伤兵。','+3 evasion points. Aim at a frontliner to arc lightning onto the wounded behind.'],
    stats:[0,1,2],cost:{gold:25,crystal:3,metal:1},bonus:{evade:3},
    talents:[['雷行','Thunderstep',{mp:1,evade:4}],['积云放电','Cloudburst',{power:2,reach:1}]],
    kind:'active',tactic:['跳雷','Arc lightning','对 3 格内一名敌人造成 10 点基础魔法伤害，另对其相邻同伴中生命最低者造成 6 点基础魔法伤害。分别结算防御和暴击。',
      'Deal 10 base magic damage to a foe within 3 hexes and 6 to its adjacent ally with the least HP. Each resolves defense and critical hits independently.']})
  specialist({id:'corven',type:'archer',name:['墨羽','Corven'],title:['望空哨兵','Sky sentry'],
    desc:['生命 +3。预判敌方飞行路线，远距离掩护后排。','+3 HP. Anticipate enemy flight paths and cover the rear from afar.'],
    stats:[1,2,0],cost:{gold:22,wood:4,metal:1},bonus:{hp:3},
    talents:[['鹰隼视野','Hawk vision',{reach:1,might:1}],['穿云翎','Cloud piercer',{damage:2,power:2}]],
    kind:'active',tactic:['坠羽矢','Skyfall arrow','对 4 格内一名敌人造成 9 点基础物理伤害。目标能飞行时，基础伤害再加 10。',
      'Deal 9 base physical damage to one foe within 4 hexes, plus 10 if the target can fly.']})

  // Field specialists
  specialist({
    id:'redon',type:'infantry',name:['雷铎','Redon'],title:['逆风鼓手','Drummer of the March'],
    desc:['生命 +4。跟紧遭克制的队友，用鼓点稳住他们的攻势。','+4 HP. Keep pace with outmatched troops and steady their blows.'],
    stats:[1,0,1],cost:{gold:14,wood:2,stone:1},bonus:{hp:4},
    talents:[['鼓皮披肩','Drumhide mantle',{hp:12,spirit:1}],['长征鼓点','Marching cadence',{mp:1,slots:1,evade:4}]],
    kind:'field',tactic:['逆势战鼓','Defiant beat','邻军出击或反击时，若招式受兵种克制，命中率 +11 个百分点。','Adjacent allies gain +11 accuracy points when striking or countering with a disadvantaged attack.'],
    rule:{source:'allies',stat:'accuracy',percent:11,when:c=>c.counter<0},
  })
  specialist({
    id:'saven',type:'rider',name:['萨雯','Saven'],title:['赤鬃骑士','Knight of the Red Mane'],
    desc:['每击伤害 +1。等弓手削弱敌军后，再策马追击伤兵。','+1 damage per strike. Let archers soften up a foe before riding in for the kill.'],
    stats:[2,1,0],cost:{gold:21,metal:2,gem:1},bonus:{damage:1},
    talents:[['扬鞭','Spur on',{mp:1,agility:1}],['血色马刺','Crimson spurs',{damage:3,mp:1}]],
    kind:'field',tactic:['逐伤','Run to ground','主动近战攻击交战开始时生命不超过一半的敌人，伤害 +18%。','Initiating melee against a foe starting combat at half HP or less gives +18% damage.'],
    rule:{source:'unit',percent:18,when:c=>!c.retaliation&&c.attack.range==='melee'&&2*c.target.hp<=M.stats(c.target).hp},
  })
  specialist({
    id:'ivny',type:'groveblade',name:['伊芙妮','Ivny'],title:['月蚀舞者','Eclipse dancer'],
    desc:['移动上限 +1。黄昏前赶到阵前，在敌军最强的夜晚牵制他们。','+1 movement. Reach the front by dusk and tie down the enemy through their strongest hours.'],
    stats:[0,2,1],cost:{gold:18,wood:2,crystal:1},bonus:{mp:1},
    talents:[['月下残影','Moonlit double',{evade:5,hp:6}],['星轨双环','Twin orbits',{strikes:1,agility:1}]],
    kind:'field',tactic:['隐月步','Moonless step','夜晚敌人对自己的普攻和反击命中率 −14 个百分点。','At night, enemy strikes and counters against Ivny have −14 accuracy points.'],
    rule:{source:'target',stat:'accuracy',percent:-14,when:c=>M.time(c.s)===3},
  })
  specialist({
    id:'velan',type:'thornbow',name:['维岚','Velan'],title:['银羽弓匠','Silvershaft bowyer'],
    desc:['生命 +4，闪避 +2 个百分点。瞄准盾阵后的术士，削弱前排掩护的效果。','+4 HP and +2 evasion points. Pick out casters behind a shield wall and offset most of the screen penalty.'],
    stats:[1,1,0],cost:{gold:17,wood:3,metal:1},bonus:{hp:4,evade:2},
    talents:[['角弓','Horn bow',{damage:1,might:1}],['流星抛射','Falling star',{reach:1,damage:1,hp:6}]],
    kind:'field',tactic:['越盾弧射','Arcing volley','用弓攻击获得前排掩护的目标时，伤害 +20%。','Bow strikes against screened targets deal +20% damage.'],
    rule:{source:'unit',percent:20,when:c=>c.screen&&c.attack.school==='bow'},
  })
  specialist({
    id:'tavi',type:'stag',name:['塔维','Tavi'],title:['白鹿侍卫','White stag escort'],
    desc:['生命 +5，闪避 +3 个百分点。跟随治疗者进退，掩护他们救治伤员。','+5 HP and +3 evasion points. Ride beside healers to cover them as they tend the wounded.'],
    stats:[0,2,1],cost:{gold:21,wood:3,gem:1},bonus:{hp:5,evade:3},
    talents:[['青藤缰','Ivy reins',{hp:10,evade:4}],['鹿灵回春','Hart’s blessing',{heal:6,spirit:2}]],
    kind:'field',tactic:['鹿影障','Veil of antlers','敌人普攻或反击塔维身旁治疗值大于 0 的友军时，命中率 −11 个百分点。','Enemy strikes and counters against adjacent allies with healing above zero have −11 accuracy points.'],
    rule:{source:'protectors',stat:'accuracy',percent:-11,when:c=>M.stats(c.target).heal>0},
  })
  specialist({
    id:'korm',type:'ironwall',name:['科尔穆','Korm'],title:['铜环卫队长','Captain of the Brass Ring'],
    desc:['移动上限 +1。跟上步兵，一同推进，用盾牌冲开敌阵。','+1 movement. Advance in step with the infantry and batter through the enemy line.'],
    stats:[2,0,0],cost:{gold:16,metal:2,stone:2},bonus:{mp:1},
    talents:[['铜环锁甲','Brass mail',{hp:16}],['震地齐步','Quaking march',{mp:1,strikes:1}]],
    kind:'field',tactic:['联盾推进','Locked shields','紧邻友方卫队或重甲单位时，自己的近战伤害 +16%。','While beside a line or armored ally, Korm deals +16% melee damage.'],
    rule:{source:'unit',percent:16,when:c=>c.attack.range==='melee'&&c.allies.some(front)},
  })
  specialist({
    id:'berko',type:'miner',name:['柏柯','Berko'],title:['探岩师','Rock listener'],
    desc:['每击伤害 +1。听声辨出岩层裂隙，赶走占据高地的射手。','+1 damage per strike. Listen for faults in the rock to dislodge archers on the heights.'],
    stats:[1,0,1],cost:{gold:15,stone:2,metal:1},bonus:{damage:1},
    talents:[['晶石耳坠','Crystal earring',{evade:5,spirit:1}],['震岩镐','Tremor pick',{damage:2,hp:14}]],
    kind:'field',tactic:['震裂山脊','Shatter ridge','在地下交战，或目标位于山丘时，近战伤害 +18%。','Melee strikes in the Depths or against foes on hills deal +18% damage.'],
    rule:{source:'unit',percent:18,when:c=>c.attack.range==='melee'&&(c.unit.z===1||c.to==='h')},
  })
  specialist({
    id:'heisa',type:'tidelance',name:['海瑟','Heisa'],title:['潮汐领航员','Tide pilot'],
    desc:['移动上限 +1。沿河奔走，为岸上的友军指出敌人渡河的位置。','+1 movement. Patrol the river and signal enemy crossings to allies on the bank.'],
    stats:[0,1,1],cost:{gold:16,wood:2,crystal:1},bonus:{mp:1},
    talents:[['踏浪','Wave runner',{mp:1,heal:3}],['风暴航线','Storm route',{damage:2,agility:2}]],
    kind:'field',tactic:['潮标','Tide marks','邻军普攻或反击水域和桥梁上的敌人时，命中率 +12 个百分点。','Adjacent allies gain +12 accuracy points on strikes and counters against foes on water or bridges.'],
    rule:{source:'allies',stat:'accuracy',percent:12,when:c=>c.to==='w'||c.to==='b'},
  })
  specialist({
    id:'lotu',type:'turtle',name:['洛图','Lotu'],title:['沉礁守望者','Sunken reef warden'],
    desc:['每击伤害 +1。守住狭窄通道，迫使敌人孤身上前。','+1 damage per strike. Guard a narrow pass and force enemies to approach alone.'],
    stats:[2,0,1],cost:{gold:22,stone:3,metal:2},bonus:{damage:1},
    talents:[['礁岩硬皮','Reef hide',{hp:14,might:1}],['海沟巨浪','Trench surge',{damage:3,evade:4}]],
    kind:'field',tactic:['暗礁回击','Reef backlash','近战反击身旁没有同伴的进攻者，伤害 +20%。','Melee counters against attackers with no adjacent allies deal +20% damage.'],
    rule:{source:'unit',percent:20,when:c=>c.retaliation&&c.attack.range==='melee'&&!c.protectors.length},
  })
  specialist({
    id:'yalna',type:'gryphon',name:['雅伦雅','Yalna'],title:['破晓翼骑','Dawnbreak rider'],
    desc:['生命 +6，闪避 +4 个百分点。先飞到强敌身旁，让友军打响第一击。','+6 HP and +4 evasion points. Fly up to a fresh enemy, then let an ally take the opening strike.'],
    stats:[1,2,0],cost:{gold:25,metal:2,gem:2},bonus:{hp:6,evade:4},
    talents:[['凌风','Ride the gale',{mp:1,hp:3,evade:2}],['霞光掠影','Sunlit swoop',{strikes:1,evade:3,hp:5}]],
    kind:'field',tactic:['掠影惊阵','Startling swoop','友军主动攻击雅伦雅身旁的敌人时，若敌人开战时满血，普攻命中率 +10 个百分点。','Allies gain +10 accuracy points when initiating combat against a foe beside Yalna who starts at full HP.'],
    rule:{source:'supports',stat:'accuracy',percent:10,when:c=>!c.retaliation&&c.target.hp===M.stats(c.target).hp},
  })

  // Expedition specialists
  specialist({id:'sira',type:'falcon',name:['希菈','Sira'],title:['云径向导','Skytrail guide'],
    desc:['移动上限 +1。先飞到林道尽头，为重装部队开路。','+1 movement. Fly ahead to scout a path through the woods for heavy troops.'],
    stats:[0,2,1],cost:{gold:20,gem:1,wood:3},bonus:{mp:1},
    talents:[['巡林哨','Forester’s whistle',{evade:6,agility:1}],['云间穿行','Cloud runner',{mp:2,hp:8}]],
    kind:'expedition',tactic:['山林引路','Trailblazing','其他友军进入希菈 2 格内的森林或山丘只耗 1 移动点。','Other allies spend only 1 move to enter woods or hills within 2 hexes of Sira.']})
  specialist({id:'garr',type:'ironwall',name:['伽尔','Garr'],title:['攻城工兵','Siege sapper'],
    desc:['生命 +7。沿城墙推进，掩护同伴夺回据点。','+7 HP. Advance along the walls to shield the capture party.'],
    stats:[2,0,1],cost:{gold:19,stone:4,metal:2},bonus:{hp:7},
    talents:[['覆铁车','Iron mantlet',{hp:15,might:1}],['破城锤','Gate ram',{damage:3,evade:3}]],
    kind:'expedition',tactic:['拆除陷阱','Disarm traps','伽尔亲自夺取据点，或友军夺取他 2 格内的据点时，守备反击伤害减半，向上取整。','Halve site counter damage, rounded up, when Garr captures a site or an ally captures one within 2 hexes of him.']})
  specialist({id:'maeli',type:'dryad',name:['梅梨','Maeli'],title:['月桂药师','Laurel herbalist'],
    desc:['治疗 +3。让受到诅咒的队友在她身边过夜。','+3 healing. Rally cursed allies around her before ending your turn.'],
    stats:[0,1,2],cost:{gold:21,wood:2,crystal:2},bonus:{heal:3},
    talents:[['桂叶敷剂','Laurel salve',{heal:4,evade:5}],['春分祭','Spring rite',{spirit:2,power:2}]],
    kind:'expedition',tactic:['晨露净身','Cleansing dew','我方回合开始时，清除自身及相邻友军的全部限时减益。','At the start of your turn, clear all timed debuffs from Maeli and adjacent allies.']})
  specialist({id:'vein',type:'infantry',name:['维恩','Vein'],title:['新兵教官','Drill instructor'],
    desc:['生命 +4，闪避 +2 个百分点。带领新兵在前线快速晋升。','+4 HP and +2 evasion points. Lead recruits into battle to earn early promotions.'],
    stats:[1,1,1],cost:{gold:17,metal:2,wood:1},bonus:{hp:4,evade:2},
    talents:[['点兵','Roll call',{might:1,slots:1}],['百战军魂','Veteran spirit',{strikes:1,hp:10}]],
    kind:'expedition',tactic:['临阵传习','Field drills','相邻普通部队每次参加普攻交战并幸存，额外获得 3 点晋升经验。攻守均可。','Adjacent non-heroes earn 3 extra rank XP for each normal exchange they survive, attacking or defending.']})
  specialist({id:'haro',type:'rider',name:['哈洛','Haro'],title:['界门驿骑','Gate courier'],
    desc:['移动上限 +1。守住入口，让先锋跨层后抢先出手。','+1 movement. Wait at a gate so your vanguard can strike on arrival.'],
    stats:[1,2,0],cost:{gold:23,metal:2,crystal:1},bonus:{mp:1},
    talents:[['夜驰','Night ride',{slots:1,mp:1}],['逐星快马','Star chaser',{strikes:1,agility:1,hp:4}]],
    kind:'expedition',tactic:['接力穿行','Gate relay','自身或相邻友军从风梯、裂隙出发，消耗 1 移动点后最多保留 2 点，仍可行动。','Haro and allies departing adjacent to him via lift or rift spend 1 move, keep up to 2 remaining moves and can still act.']})
  specialist({id:'nemi',type:'tidelance',name:['奈弥','Nemi'],title:['浅滩船师','Ford pilot'],
    desc:['生命 +6。沿岸寻找能让重甲步兵渡河的落脚点。','+6 HP. Look for landing sites where armored troops can cross the river.'],
    stats:[1,1,1],cost:{gold:19,wood:4,gem:1},bonus:{hp:6},
    talents:[['撑篙','Punting pole',{mp:1,might:1}],['破浪长枪','Breaker lance',{damage:2,hp:8,evade:3}]],
    kind:'expedition',tactic:['架设浮桥','Pontoon crossing','陆军可穿过奈弥 2 格内的浅水，每格耗 1 移动点，不能停留。深水和熔岩仍不可通行。','Ground allies can cross shallows within 2 hexes of Nemi for 1 move per hex. They must reach land. Deep water and lava remain impassable.']})
  specialist({id:'vora',type:'miner',name:['沃拉','Vora'],title:['矿脉测绘师','Mine surveyor'],
    desc:['生命 +5。寻找能同时照看多个资源点的位置。','+5 HP. Find a post within reach of several deposits.'],
    stats:[2,1,0],cost:{gold:18,stone:3,gem:1},bonus:{hp:5},
    talents:[['探矿灯','Survey lamp',{slots:1,evade:4}],['深岩钻','Deep drill',{strikes:1,slots:1}]],
    kind:'expedition',tactic:['精采','Rich seams','我方回合开始时，脚下及相邻的每个己方固定资源点额外产出 1 份对应物资。','At the start of your turn, each friendly deposit on or adjacent to Vora yields 1 extra unit of its resource.']})
  specialist({id:'yuno',type:'smith',name:['尤诺','Yuno'],title:['行营军需官','Quartermaster'],
    desc:['治疗 +2，生命 +3。驻村补给时也可救治前线伤员。','+2 healing and +3 HP. Tend the wounded from a village near the front.'],
    stats:[1,0,2],cost:{gold:20,metal:2,stone:2},bonus:{heal:2,hp:3},
    talents:[['配给袋','Ration pack',{heal:3,slots:1,hp:2}],['行军炉','Marching forge',{hp:14,power:2}]],
    kind:'expedition',tactic:['商队驻扎','Caravan post','我方回合开始时，若尤诺驻守己方村庄，该村额外产出 3 金币。','At the start of your turn, earn 3 extra gold if Yuno stands in a friendly village.']})
  specialist({id:'tess',type:'thornbow',name:['苔丝','Tess'],title:['灵兽驯养师','Beast keeper'],
    desc:['闪避 +4 个百分点。跟随缔约队伍，指挥守护者立即驰援。','+4 evasion points. Follow a pact party to send guardians straight into battle.'],
    stats:[0,2,1],cost:{gold:21,wood:2,gem:2},bonus:{evade:4},
    talents:[['哨音','Whistled call',{agility:1,heal:4}],['群兽之眼','Eyes of the pack',{reach:1,evade:6}]],
    kind:'expedition',tactic:['共鸣契约','Pact of kin','与苔丝同层的新收服守护者可立刻移动和行动。仍须满足全部收服条件。','Newly bound guardians on Tess’s layer can move and act immediately. All pact requirements still apply.']})

  const fields={
    hp:text('生命','HP'),damage:text('每击伤害','Damage per strike'),mp:text('移动上限','Movement'),
    strikes:text('首项攻击次数','First attack strikes'),reach:text('远程普攻射程','Ranged attack reach'),
    heal:text('治疗值','Healing'),evade:text('闪避百分点','Evasion points'),slots:text('研习槽','Study slots'),
    might:text('力量','Might'),agility:text('敏捷','Agility'),spirit:text('精神','Spirit'),power:text('技能威力','Skill power'),
  }
  for(const profile of Object.values(roster)){
    const own=signature[profile.id].map(([zh,en,effect],i)=>talent(profile.id+i,profile.title,zh,en,
      i?45:25,1,effect,i?profile.id+'0':null))
    profile.tree=[...common,...own].map(node=>{
      const desc=k=>Object.entries(node.effect).map(([key,n])=>fields[key][k]+' +'+n).join(' · ')
      return {...node,description:text(desc('zh'),desc('en'))}
    })
  }
  // The candidate is rolled from its template and birth chapter alone. Do
  // not advance combat, terrain, or resource random streams while browsing.
  const legacyIds=new Set(['odan','feye','mira','sol','lark','ves'])
  const qualities=[
    {name:text('普通','Common'),chance:65},
    {name:text('稀有','Rare'),chance:25},
    {name:text('罕见','Exceptional'),chance:7},
    {name:text('传说','Legendary'),chance:2},
    {name:text('神话','Mythic'),chance:1},
  ]
  function heroQuality(roll){
    if(!Number.isInteger(roll)||roll<0||roll>=100)throw RangeError('Invalid quality roll')
    return qualities.findIndex(q=>(roll-=q.chance)<0)
  }
  const special={
    guard:text('交战减伤','Combat protection'),accuracy:text('命中百分点','Accuracy points'),
    regen:text('回合开始自愈','HP each turn'),xp:text('英雄经验','Hero XP'),
    drain:text('击杀回血','HP on kill'),
  }
  function effectsText(effect){
    const line=k=>Object.entries(effect).map(([key,n])=>{
      const field=fields[key]??special[key]
      return field[k]+' '+(n>0?'+':'')+n+(['guard','xp'].includes(key)?'%':'')
    }).join(' · ')
    return text(line('zh'),line('en'))
  }
  // Pick one trait from each pool up to and including the rolled tier.
  // Earlier pool order and template ids also identify old recruits in saves.
  const traitPools=[
    [
      ['steadfast','坚韧','Stalwart',{hp:7}],
      ['keen','锐眼','Keen eye',{accuracy:6}],
      ['scholar','好学','Quick study',{xp:25}],
      ['nimble','轻灵','Nimble',{evade:5}],
      ['salves','药师','Herbalist',{heal:4}],
    ],[
      ['ranger','远行','Wayfarer',{mp:1}],
      ['bulwark','磐石','Stone skin',{guard:9}],
      ['resonance','共鸣','Resonance',{power:2,slots:1}],
      ['moss','青苔之息','Moss breath',{regen:5}],
      ['edge','锋芒','Keen edge',{damage:1}],
    ],[
      ['vanguard','破晓先锋','Dawn spear',{damage:1,accuracy:7}],
      ['seer','先知血脉','Seer’s blood',{hp:10,power:2}],
      ['oath','长城之誓','Oath of stone',{guard:8,regen:4}],
      ['wind','踏云','Cloud walker',{mp:1,evade:7}],
      ['blessing','圣泉加护','Sacred spring',{heal:7,slots:1}],
    ],[
      ['echo','千刃回响','Echoing blades',{strikes:1,accuracy:5}],
      ['harvest','赤月之契','Crimson pact',{damage:2,drain:16}],
      ['titan','古神之躯','Titan’s frame',{hp:24,guard:12}],
      ['starlight','群星赐福','Starborn',{heal:10,power:3}],
      ['comet','天彗降临','Cometfall',{mp:2,damage:2}],
    ],
  ].map((pool,i)=>pool.map(([id,zh,en,effect])=>Object.freeze({
    id,quality:i+1,name:Object.freeze(text(zh,en)),effect:Object.freeze(effect),
    description:Object.freeze(effectsText(effect)),
  })))
  const maxHeroPower=Math.floor(rankCap/15)+
    Math.max(...Object.values(roster).map(p=>p.tree.reduce((n,t)=>n+t.max*(t.effect.power??0),0)))+
    traitPools.reduce((n,pool)=>n+Math.max(...pool.map(p=>p.effect.power??0)),0)
  function mix(n){
    n=Math.imul(n^(n>>>16),0x7feb352d)
    n=Math.imul(n^(n>>>15),0x846ca68b)
    return (n^(n>>>16))>>>0
  }
  const originOf=s=>mix(s.seed^Math.imul(s.chapter+1,0x9e3779b9))
  const validOrigin=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff
  const variants=new Map()
  const unrolled=Object.freeze({quality:null,variation:Object.freeze({}),perks:Object.freeze([]),bonus:Object.freeze({})})
  function heroVariant(id,origin){
    if(!validOrigin(origin)||typeof id!=='string'||!Object.hasOwn(roster,id)||id==='regent')throw Error('Invalid recruit')
    const key=id+':'+origin
    if(variants.has(key))return variants.get(key)
    let stream=origin
    for(let i=0;i<id.length;i++)stream=Math.imul(stream^id.charCodeAt(i),0x01000193)
    function draw(count){
      const limit=0x100000000-(0x100000000%count)
      let n
      do{stream=(stream+0x9e3779b9)>>>0;n=mix(stream)}while(n>=limit)
      return n%count
    }
    const quality=heroQuality(draw(100))
    const attrs=['might','agility','spirit']
    const variation={}
    const pick=list=>list[draw(list.length)]
    if(!quality){
      // A trade-off in study eligibility and another in combat. Keep every
      // affinity positive even for templates with a base score of one.
      const profile=roster[id]
      const base=M.affinities({type:profile.type,side:0})
      const lower=pick(attrs.filter((key,i)=>base[key]+profile.stats[i]>1))
      variation[pick(attrs.filter(key=>key!==lower))]=1
      variation[lower]=-1
      const sign=draw(2)?1:-1
      variation.hp=4*sign
      variation.evade=-3*sign
    }else{
      const remaining=[...attrs]
      for(let i=0;i<quality;i++){
        const field=remaining.length?remaining.splice(draw(remaining.length),1)[0]:pick(attrs)
        variation[field]=(variation[field]??0)+1
      }
      variation.hp=quality*3
    }
    const perks=traitPools.slice(0,quality).map(pick)
    const bonus={...variation}
    for(const p of perks)for(const [field,n] of Object.entries(p.effect))bonus[field]=(bonus[field]??0)+n
    const variant=Object.freeze({quality,variation:Object.freeze(variation),
      perks:Object.freeze(perks),bonus:Object.freeze(bonus)})
    if(variants.size>=512)variants.delete(variants.keys().next().value)
    variants.set(key,variant)
    return variant
  }
  const variantOf=h=>h?.origin===undefined?unrolled:heroVariant(h.id,h.origin)
  const heroPassive=u=>variantOf(u?.hero).bonus
  const fresh=(id,origin)=>({id,level:1,xp:0,talents:{},...(origin===undefined?{}:{origin})})
  const defaultLord=fresh('regent')
  const record=u=>u&&!u.side?(u.hero??(u.type==='leader'?defaultLord:null)):null

  // Tactics belong to a template, not a roll, talent, weapon or saved field.
  // Evaluate each direction of the exchange separately, including ripostes.
  const tactic=(source,percent,zh,en,trigger,condition,when)=>{
    const bonus=(percent>0?'+':'−')+Math.abs(percent)+'%'
    return {source,percent,when,display:{kind:'field',
      name:text(zh,en),description:text(trigger+' '+bonus+'。',condition+' '+bonus+'.'),
    }}
  }
  const front=u=>['line','armor'].includes(M.formation(u))
  const tactics={
    regent:tactic('allies',14,'临阵指挥','Field command',
      '邻军用克制对手的招式反击时，伤害','Adjacent allies’ counter damage in a favorable matchup',
      c=>c.retaliation&&c.counter>0),
    odan:tactic('target',-18,'孤岩','Lone rock',
      '被同一阵营的两支以上敌军贴身时，所受近战伤害','With two or more adjacent foes from the attacking army, melee damage taken',
      c=>c.attack.range==='melee'&&c.supports.length>0),
    feye:tactic('unit',18,'林梢伏弓','Canopy ambush',
      '从森林用弓射击至少 3 格外的目标，伤害','Bow damage from woods at 3 or more hexes',
      c=>c.from==='f'&&c.distance>=3&&c.attack.school==='bow'),
    mira:tactic('protectors',-16,'潮汐屏障','Tidal barrier',
      '邻军在水域或桥梁所受的近战伤害','Melee damage taken by adjacent allies on water or bridges',
      c=>(c.to==='w'||c.to==='b')&&c.attack.range==='melee'),
    sol:tactic('unit',16,'引雷','Lightning rod',
      '敌人身旁有同伴时，距离至少 2 格的魔法普攻伤害','Magic strike damage at 2+ hexes against foes with an adjacent ally',
      c=>c.attack.magic&&c.distance>=2&&c.protectors.length>0),
    lark:tactic('unit',16,'截断归路','Cut off',
      '从草地或道路近战攻击身旁没有同伴的敌人，伤害','Melee damage from a meadow or road against a foe with no adjacent allies',
      c=>(c.from==='.'||c.from==='r')&&c.attack.range==='melee'&&!c.protectors.length),
    ves:tactic('allies',18,'蚀甲符文','Sundering rune',
      '邻军以非魔法普攻打击重甲时，伤害','Adjacent allies’ nonmagical strike damage against armored foes',
      c=>!c.attack.magic&&M.formation(c.target)==='armor'),
    bran:tactic('unit',18,'寸步不让','Stand firm',
      '守在主堡、城墙、桥梁或村庄时，反击伤害','Counter damage while holding a keep, rampart, bridge or village',
      c=>c.retaliation&&'kcbv'.includes(c.from)),
    ryn:tactic('unit',14,'列阵齐射','Volley line',
      '身旁有卫队或重甲友军时，至少 2 格的弓击伤害','Bow damage at 2+ hexes beside a line or armored ally',
      c=>c.attack.school==='bow'&&c.distance>=2&&c.allies.some(front)),
    alen:tactic('protectors',-16,'守望微光','Last light',
      '交战开始时生命不超过一半的邻军，所受伤害','Damage taken by adjacent allies starting combat at half HP or less',
      c=>2*c.target.hp<=M.stats(c.target).hp),
    lyra:tactic('unit',18,'星火围城','Astral siege',
      '对主堡、城墙或村庄上的守军，魔法普攻伤害','Magic strike damage against defenders on keeps, ramparts or villages',
      c=>c.attack.magic&&'kcv'.includes(c.to)),
    syl:tactic('unit',18,'林缘突袭','Forest edge',
      '在森林内近战攻击林外目标，伤害','Melee damage from woods against a target outside the woods',
      c=>c.from==='f'&&c.to!=='f'&&c.attack.range==='melee'),
    ilia:tactic('protectors',-16,'蔷薇帷幕','Rose curtain',
      '邻军在森林所受的远程普攻伤害','Ranged strike damage taken by adjacent allies in woods',
      c=>c.to==='f'&&c.attack.range==='ranged'),
    cael:tactic('unit',14,'双角合围','Pincer charge',
      '主动近战形成夹击时，伤害','Melee damage when initiating a flank',
      c=>c.flank),
    durn:tactic('unit',20,'凿开缺口','Open the breach',
      '友军贴住敌方重甲或卫队时，自己对该敌人的近战伤害','Melee damage against a line or armored foe next to another ally of yours',
      c=>c.attack.range==='melee'&&c.supports.length>0&&front(c.target)),
    briga:tactic('protectors',-18,'淬火护印','Tempered ward',
      '相邻重甲或卫队友军所受的魔法普攻伤害','Magic strike damage taken by adjacent line or armored allies',
      c=>c.attack.magic&&front(c.target)),
    naro:tactic('unit',20,'渡口长刺','Shore thrust',
      '交战双方仅一方在水中时，近战伤害','Melee damage when exactly one combatant is on water',
      c=>c.attack.range==='melee'&&(c.from==='w')!==(c.to==='w')),
    neva:tactic('unit',18,'残响','Echo of sorrow',
      '对身中负面状态的目标，魔法普攻伤害','Magic strike damage against a foe affected by a debuff',
      c=>c.attack.magic&&c.target.effects?.length&&M.skillEffects(c.s,c.target).list.some(e=>e.kind==='debuff')),
    toru:tactic('protectors',-14,'叠盾','Overlapping shields',
      '邻军获得前排掩护时，所受远程伤害额外','Ranged damage taken by adjacent allies behind a screen',
      c=>c.screen),
    kiri:tactic('supports',16,'猎隼指引','Falcon mark',
      '友军从至少 2 格外攻击琪里贴住的敌人，普攻伤害','Allied strike damage at 2+ hexes against foes beside Kiri',
      c=>c.distance>=2),
    aela:tactic('protectors',-14,'曙光接应','Covering light',
      '邻军发动攻击时，所受反击伤害','Counter damage taken by adjacent allies when they attack',
      c=>c.retaliation),
    orik:tactic('unit',20,'独闯敌阵','Lone dive',
      '身旁没有友军且贴住至少两名敌人时，近战伤害','Melee damage beside two or more enemies with no adjacent ally',
      c=>c.attack.range==='melee'&&!c.allies.length&&c.enemies.length>0),
  }
  Object.assign(tactics,specialists)
  const heroCount=Object.keys(roster).length-1
  const heroTactic=id=>tactics[id]?.display
  // Re-evaluate after moves and casualties. A hired hero may no longer be alive.
  function expeditionHero(s,id){
    return s.hired?.includes(id)&&s.units.find(u=>u.side===0&&u.hp>0&&u.hero?.id===id)
  }
  function heroNear(s,id,p,radius=1){
    const hero=expeditionHero(s,id)
    return !!hero&&M.distance(hero,p)<=radius
  }
  function heroTactics(ctx,add){
    // Taking the strongest applicable tactic keeps a pile of heroes from
    // crowding out ordinary troops. An equal personal bonus wins a tie.
    let best
    function check(u,source){
      const rule=tactics[record(u)?.id]
      if(rule?.source===source&&(!best||Math.abs(rule.percent)>Math.abs(best.percent))&&rule.when(ctx))best=rule
    }
    if(!ctx.unit.side){
      check(ctx.unit,'unit')
      for(const ally of ctx.allies)check(ally,'allies')
      for(const ally of ctx.supports)check(ally,'supports')
    }else if(!ctx.target.side){
      check(ctx.target,'target')
      for(const ally of ctx.protectors)check(ally,'protectors')
    }
    if(best)add(best.display.name,best.percent,best.stat)
  }
  const earned=level=>Math.floor((level+2)/5)
  const levelXP=level=>8+Math.floor(level/2)
  function bonuses(hero,profile) {
    const sum={...profile.bonus}
    for(const [key,n] of Object.entries(variantOf(hero).bonus))sum[key]=(sum[key]??0)+n
    for(const node of profile.tree){
      const rank=hero.talents[node.id]
      if(rank)for(const [key,n] of Object.entries(node.effect))sum[key]=(sum[key]??0)+rank*n
    }
    return sum
  }
  function heroInfo(u){
    const h=record(u)
    if(!h)return null
    const p=roster[h.id],b=bonuses(h,p)
    const stats={}
    for(const [i,key] of ['might','agility','spirit'].entries()){
      stats[key]=Math.min(5,p.stats[i]+(b[key]??0)+Number(h.level>=20)+Number(h.level>=40))
    }
    const {quality,variation,perks}=variantOf(h)
    const book=M.books?.[u.bookLord]
    const identity=book?{name:book.name,title:book.role,description:book.rule}:u.twilight&&u.type==='leader'?
      {name:M.baseRank(u).name,title:text('暮影领主','Duskborn lord'),description:text('夜晚全军普攻基础伤害 +25%。领主阵亡则战败。','Your forces gain 25% base strike damage at night. Keep the lord alive.')}:
      u.tideLord?{name:text('澜汐','Lansi'),title:text('潮汐领主','Tidekeeper'),
      description:text('可停驻深水。涨潮时从水域或桥上进攻更强。澜汐阵亡则战败。','Can hold deep water. Strikes from water and bridges gain power at high tide. Keep Lansi alive.')} : p
    return {id:h.id,name:identity.name,title:identity.title,description:identity.description,level:h.level,xp:h.xp,stats,quality,variation,perks,
      nextXP:h.level<rankCap?levelXP(h.level):null,
      slots:4+Math.floor(h.level/10)+(b.slots??0),bond:h.bond??null,
      points:earned(h.level)-Object.values(h.talents).reduce((a,n)=>a+n,0)}
  }
  function heroPower(u){
    const h=record(u)
    return h?Math.floor(h.level/15)+(bonuses(h,roster[h.id]).power??0):0
  }
  function heroStats(u,base) {
    const h=record(u)
    if(!h||h.id==='regent'&&h.level===1&&!h.bond)return base
    const p=roster[h.id],b=bonuses(h,p)
    const source=h.bond?M.baseRank({...h.bond,side:0}):base
    const attacks=source.attacks.map((a,i)=>({...a,damage:a.damage+Math.floor(h.level/10)+(b.damage??0),
      strikes:a.strikes+(!i?b.strikes??0:0),reach:a.reach+(a.range==='ranged'?b.reach??0:0)}))
    return {...base,name:h.id==='regent'?base.name:p.name,attacks,reach:Math.max(...attacks.map(a=>a.reach)),
      hp:base.hp+h.level-1+(b.hp??0),mp:base.mp+(b.mp??0),heal:base.heal+(b.heal??0),
      evade:(base.evade??0)+(b.evade??0)}
  }
  const funds=(s,k)=>k==='gold'?s.gold[0]:s.eco?.stocks[0][k]??0
  const enough=(s,cost)=>Object.entries(cost).every(([k,v])=>funds(s,k)>=v)
  function pay(s,cost){
    for(const [key,n] of Object.entries(cost)){
      if(key==='gold')s.gold[0]-=n
      else s.eco.stocks[0][key]-=n
    }
  }
  const unavailable=text('请在我方回合操作','Wait for your turn')
  const poor=text('资源不足','Insufficient supplies')
  const ready=s=>s.phase==='playing'&&s.side===0
  const locked=s=>!s.eco?text('本章没有城建物资','No town supplies this chapter'):
    M.townBlocked(s,'train')?text('本回合训练次数已用完','Training limit reached'):null
  function heroOffers(s) {
    const cell=ready(s)?M.recruitCells(s)[0]??null:null
    const halls=s.eco?.sites.filter(b=>b?.side===0&&b.type==='hall')??[]
    const discount=Math.max(0,...halls.map(M.economy.hallDiscount))
    const origin=originOf(s)
    const story=s.config?.book?{perks:M.legacy(s)}:{}
    return Object.values(roster).filter(p=>p.id!=='regent').map(({id,type,name,title,description,cost:base})=>{
      const cost={...base,gold:base.gold-discount}
      const returning=s.units.find(u=>u.hero?.id===id)
      const hired=!!returning||!!s.hired?.includes(id)
      const candidate=returning??M.twilightUnit(s,{side:0,type,branch:0,hero:fresh(id,origin),...story})
      const {quality,variation,perks}=variantOf(candidate.hero)
      const reason=!ready(s)?unavailable:hired?
        text('本章已招募','Already recruited this chapter'):!s.eco?locked(s):!halls.length?
        text('请先建造或夺回英雄会馆','Build or reclaim a Heroes’ hall'):M.atCapacity?.(s)?
        text('本章部队已满编','Field force at chapter limit'):!cell?
        text('领主须驻守主堡，且相邻城墙有空位','Your lord needs a keep and an adjacent open rampart'):
        !enough(s,cost)?poor:null
      return {id,type,name,title,description,cost,discount,cell,reason,hired,quality,variation,perks,
        traits:M.affinities(candidate),rank:M.stats(candidate),talents:roster[id].tree.slice(-2)}
    })
  }
  function heroUpgrade(s,u) {
    const h=record(u)
    if(!h)return null
    const level=h.level+1,tier=Math.floor(h.level/10)
    const xp=levelXP(h.level)
    const cost={gold:3+tier,wood:2+tier,stone:2+tier}
    if(level>=6)cost.metal=1+Math.floor(tier/2)
    if(level>=15)cost.gem=1+Math.floor(tier/3)
    if(level>=26)cost.crystal=1+Math.floor((level-26)/12)
    const options=level>rankCap?[]:h.level<25?['xp','resources']:['both']
    const methods=options.map(id=>{
      const reason=!ready(s)?unavailable:id!=='resources'&&h.xp<xp?text('英雄经验不足','Insufficient hero XP'):
        id!=='xp'?locked(s)??(enough(s,cost)?null:poor):null
      return {id,reason}
    })
    const gains=[text('生命 +1','HP +1')]
    if(level%10===0)gains.push(text('每击伤害 +1、研习槽 +1','Damage and study slots +1'))
    if(level%5===3)gains.push(text('天赋点 +1','Talent point +1'))
    if(level%15===0)gains.push(text('技能威力 +1','Skill power +1'))
    if(level===20||level===40)gains.push(text('三项资质各 +1（各项加成上限为 5）','All affinities +1 (up to +5 each)'))
    const label=k=>gains.map(g=>g[k]).join(' · ')
    return {level,xp,cost,methods,bonus:text(label('zh'),label('en'))}
  }
  function heroTree(s,u){
    const h=heroInfo(u)
    if(!h)return []
    const talents=record(u).talents,tree=roster[h.id].tree
    return tree.map(n=>{
      const rank=talents[n.id]??0
      const need=n.needs&&tree.find(t=>t.id===n.needs)
      const reason=!ready(s)?unavailable:rank>=n.max?text('已满级','Max rank'):
        h.level<n.level?text('需要 '+n.level+' 级','Requires level '+n.level):
        need&&!talents[n.needs]?text('先点亮'+need.name.zh,'Learn '+need.name.en+' first'):
        !h.points?text('天赋点不足','No talent points'):null
      return {...n,rank,reason}
    })
  }
  function heroBonds(s,u){
    const h=record(u)
    if(!h)return []
    const rows=[]
    const add=(type,branch)=>{
      if(rows.some(r=>r.type===type&&r.branch===branch))return
      const active=type===null?!h.bond:h.bond?.type===type&&h.bond.branch===branch
      const reason=!ready(s)?unavailable:active?text('当前招式','Active'):
        u.acted?text('本回合已行动','Already acted'):
        h.bondRound===s.round?text('本回合已切换','Already switched this turn'):null
      // The bond remembers the borrowed roster even if this hero is from
      // another clan or the source troop does not travel to the next map.
      const bond=active?h.bond:type?M.twilightUnit(s,{type,branch}):null
      const candidate={...u,hero:{...h,bond}}
      const preview=M.stats(candidate)
      const name=type?M.baseRank(bond).name:text('原生招式','Original attacks')
      rows.push({type,branch,name,active,reason,attacks:preview.attacks,candidate})
    }
    add(null,0)
    if(h.bond)add(h.bond.type,h.bond.branch)
    for(const v of s.units)if(!v.side&&!record(v))add(v.type,v.branch)
    return rows
  }
  // Level XP is separate from the once-only promotion meter. No earned XP is
  // consumed by a resource-only level, and surplus XP carries into later ranks.
  function gainHeroXP(u,n){
    const h=record(u)
    if(!h||h.level===rankCap||!Number.isSafeInteger(n)||n<=0)return
    u.hero??=fresh('regent')
    u.hero.xp=Math.min(999999,h.xp+n+Math.round(n*(heroPassive(u).xp??0)/100))
  }
  function heroAct(s,a,events){
    if(!ready(s))return false
    if(a.kind==='hireHero'){
      const offer=heroOffers(s).find(o=>o.id===a.hero)
      if(!offer||offer.reason)return false
      pay(s,offer.cost)
      const u=M.spawn(s,{...offer.cell,side:0,type:offer.type,hero:fresh(offer.id,originOf(s))},true)
      ;(s.hired??=[]).push(offer.id)
      events.push({kind:'recruit',id:u.id,hero:offer.id})
      return true
    }
    const u=s.units.find(v=>v.id===a.id)
    const h=record(u)
    if(!h)return false
    const before=M.stats(u)
    if(a.kind==='levelHero'){
      const info=heroUpgrade(s,u)
      const choice=info.methods.find(m=>m.id===a.method)
      if(!choice||choice.reason)return false
      if(a.method!=='xp'){
        pay(s,info.cost)
        M.recordTown(s,'train')
      }
      u.hero={...h,level:info.level,xp:h.xp-(a.method==='resources'?0:info.xp)}
      events.push({kind:a.kind,id:u.id,level:info.level})
    }else if(a.kind==='talent'){
      const node=heroTree(s,u).find(n=>n.id===a.talent)
      if(!node||node.reason)return false
      u.hero={...h,talents:{...h.talents,[a.talent]:node.rank+1}}
      events.push({kind:a.kind,id:u.id,talent:a.talent,name:node.name})
    }else if(a.kind==='bond'){
      const row=heroBonds(s,u).find(r=>r.type===a.type&&r.branch===a.branch)
      if(!row||row.reason)return false
      u.hero={...h,bondRound:s.round}
      if(row.type)u.hero.bond=M.twilightUnit(s,{type:row.type,branch:row.branch})
      else delete u.hero.bond
      events.push({kind:a.kind,id:u.id,name:row.name})
    }else return false
    const after=M.stats(u)
    u.hp+=after.hp-before.hp
    // Never let growth refresh a spent action or refill movement.
    u.mp=Math.min(u.mp,after.mp)
    return true
  }
  function heroCarry(u){
    if(!u.hero)return undefined
    const {bondRound,...persistent}=u.hero
    return structuredClone(persistent)
  }
  function validHeroes(s){
    const hired=s.hired??[]
    if(s.hired===null||!Array.isArray(hired)||new Set(hired).size!==hired.length||
      !hired.every(id=>typeof id==='string'&&Object.hasOwn(roster,id)&&id!=='regent'))return false
    const seen=new Set()
    for(const u of s.units){
      if(!u)return false
      if(u.hero===undefined)continue
      const h=u.hero
      if(!h||u.side||typeof h.id!=='string'||!Object.hasOwn(roster,h.id)||seen.has(h.id)||
        Object.keys(h).some(k=>!['id','level','xp','talents','bond','bondRound','origin'].includes(k)))return false
      if(Object.hasOwn(h,'origin')?h.id==='regent'||!validOrigin(h.origin):h.id!=='regent'&&!legacyIds.has(h.id))return false
      const profile=roster[h.id]
      if(u.type!==profile.type||h.id!=='regent'&&!hired.includes(h.id))return false
      seen.add(h.id)
      if(!Number.isInteger(h.level)||h.level<1||h.level>rankCap||
        !Number.isInteger(h.xp)||h.xp<0||h.xp>999999||!h.talents||Array.isArray(h.talents)||
        typeof h.talents!=='object')return false
      if(h.bondRound!==undefined&&(!Number.isInteger(h.bondRound)||h.bondRound<1||h.bondRound>s.round))return false
      if(h.bond!==undefined){
        const bond=h.bond
        if(!bond||!M.unitTypes.includes(bond.type)||bond.type==='leader'||![0,1,2].includes(bond.branch))return false
        if(bond.twilight!==undefined&&bond.twilight!==true)return false
        if(Object.keys(bond).length!==(bond.twilight?3:2))return false
        // A learned style keeps its donor even if the next map changes
        // allies. Its roster must exist in this chapter or an earlier one.
        const dual=M.twilightType(bond.type)
        if(s.config&&dual){
          let source=false
          for(let i=0;i<=s.chapter;i++)if(M.duskExpedition(s,i)===!!bond.twilight){source=true;break}
          if(!source)return false
        }else if(!!bond.twilight!==(s.campaign==='dusk'&&dual))return false
      }
      let spent=0
      for(const [id,rank] of Object.entries(h.talents)){
        const t=profile.tree.find(n=>n.id===id)
        if(!t||!Number.isInteger(rank)||rank<1||rank>t.max||h.level<t.level||t.needs&&!h.talents[t.needs])return false
        spent+=rank
      }
      if(spent>earned(h.level))return false
    }
    return true
  }
  Object.assign(M,{heroQuality,heroQualities:qualities,heroCount,heroVariant,heroPassive,heroTactics,heroTactic,heroFields:fields,maxHeroPower,
    heroInfo,heroStats,heroPower,heroOffers,heroUpgrade,heroTree,heroBonds,expeditionHero,heroNear,
    gainHeroXP,heroAct,heroCarry,validHeroes})
  M.registerHeroArts?.()
})()
