// Twelve Nights Against the Tide · Nights V–VIII
;(() => {
  'use strict'
  const {draw,text,ward,tide}=globalThis.MV.tideKit

  // V. The northern well enters the eastern shaft. The evidence can be taken
  // early, but the surface crew must still hold the matching sluice at dusk.
  draw({
    theme:'frost',title:text('双井盐契','The Two Salt Ledgers'),speaker:'miner',
    w:23,h:16,realms:[0,1],mission:'tide',limit:16,hardLimit:13,enemyLimit:7,fieldCap:11,gold:[32,11],
    motif:text('井下取证','Below the salt'),
    goal:text('16 回合内核清两张海图。到地下①②分别取证，在敌方回合结束时控制对应的地表闸村③④。已核清的闸村可以放手。',
      'Verify both charts by round 16. Visit ① and ② below, then hold their matching surface sluices ③ and ④ through an enemy turn. A verified chart stays safe.'),
    story:text('盐工把澜汐拉到井边。两张航图上连墨渍都一模一样，潮线却差了整整一丈。每次开闸，井壁都留下一道白痕。拿井底的盐契和闸村的水尺一比，就知道谁动过笔了。',
      'The salt cutter drew Lansi aside. Both charts had the same ink stain, but their tide lines were a fathom apart. Each opening of a sluice left a white scar inside its shaft. The salt ledgers would tell which chart had been altered.'),
    tip:text('地上地下可以互相解围。控制③，东半矿井的我军从山丘出手伤害 +35%，控制④则强化西半矿井。第 4 轮前拿到①可截断北井偷营队，第 5 轮前拿到②可截断南井偷营队。盐契不必带回地面。',
      'Control ③ to gain +35% strike damage from hills in the eastern shaft, ④ for the west. Take ① before round 4 and ② before round 5 to cut off raids through the north and south wells. Leave the ledgers below.'),
    routes:text('北井通东轨，南井通西轨，熔岩无法泅渡。让炉心祭师穿旅风靴，沿轨道取药，从盐契南侧山丘用魔法破甲。地面守闸队留回春铃。第 4 回合井下有追兵。',
      'North leads east, south leads west. Lava blocks swimmers. Send a booted Kiln Cantor up the rail for the potion, then cast from the hill south of the ledger against armor. Keep the bell at a surface sluice. Pursuers enter below on turn 4.'),
    outro:text('两张图都被改过。一张把堤标往海里挪，一张把钟声写早了半刻。盐契的背面还有半枚铸印，正好嵌进井底那口假潮钟。乌铎把真钟运去了哪里？',
      'Both charts were false. One shifted a dike out to sea, the other sounded the tide early. The half seal on the ledger fitted the counterfeit bell at the bottom of the shaft. Where had Udor sent the real one?'),
    recruits:[...tide,'miner','archer','smith'],enemies:['infantry','archer','miner','stag'],
    home:[3,8],keep:[19,7],vets:[[2,6],[3,10]],
    allies:[['tidelance',6,5],['turtle',6,10],['siren',5,9],['coral',5,7],['archer',4,5],
      ['cinderseer',16,11,1],['smith',7,3,1]],
    enemy:[['stag',15,4],['infantry',16,11],['archer',14,10],['miner',10,9,1]],
    guards:[['archer',11,4],['ironwall',16,5,1],['miner',6,11,1]],
    ambush:[[4,[['runist',12,6,1],['lamplancer',11,10,1]]],
      [4,[['groveblade',6,5],['archer',5,5]],null,0],[5,[['miner',6,10],['rider',5,10]],null,1],
      [6,[['stag',17,13],['archer',17,12]]],[10,[['rider',13,2],['infantry',14,3]]]],
    gates:[['cave',[6,4],[16,12]],['cave',[7,11],[6,3]]],
    posts:[[16,5,1,'北闸盐契','North ledger'],[6,11,1,'南闸盐契','South ledger'],
      [9,3,0,'北闸村','North sluice'],[14,12,0,'南闸村','South sluice']],
    villages:[[9,3],[14,12],[8,7],[18,9],[11,8,1]],
    fragments:[[8,4],[7,7,1],[13,8,1]],
    goods:[['boots',5,8],['prism',8,10],['medal',8,5,1],['potion',16,8,1],['bell',10,12]],
    vault:['hourglass',11,6,1],
    wards:[ward('fragment',[13,8,1],'glowmoth',{fragments:1,equipped:1,hp:90,gem:3})],
    plan:[
      ({fill,line,patch,road})=>{
        fill('w')
        line('.',2,[2,3],[3,8],[5,13]);line('h',2,[17,2],[19,7],[18,13])
        line('f',1,[6,4],[9,3],[12,4]);line('.',1,[9,12],[14,12],[17,11])
        patch('.',1,[8,7],[14,7]);patch('f',1,[4,9],[10,12],[16,10])
        patch('h',1,[11,4],[6,6],[14,10]);patch('m',1,[1,12],[19,2],[20,12])
        road([3,8],[6,4],[9,3],[15,4],[19,7],[17,11],[14,12],[10,12],[7,11],[3,8])
        road([3,8],[8,7],[14,7],[19,7])
        patch('h',0,[11,4],[14,10]);patch('.',0,[8,11])
      },
      ({strait,line,patch,road})=>{
        strait(1,[6,3],[6,11],[10,9],[11,8],[8,5],[6,3])
        strait(1,[16,12],[16,5],[12,6],[11,8],[13,10],[16,12])
        strait(0,[8,5],[12,6]);strait(0,[10,9],[11,10],[13,10])
        line('w',0,[5,8],[9,7]);line('w',0,[13,8],[17,7])
        road([6,3],[7,7],[6,11],[11,8],[16,5],[16,8],[16,12])
        road([6,3],[8,5],[11,6],[12,6],[16,5]);road([6,11],[11,10],[16,12])
        patch('h',0,[16,5],[15,5],[7,10],[6,11],[8,5],[13,8],[6,10],[16,6]);patch('.',0,[11,6],[7,7],[16,8])
      }
    ]
  })

  // VI. A three-section dike, with only enough time to rebuild two sections.
  // Timber and stone are on opposite banks. The hostile middle tower guards
  // the closest iron; the eastern ridge has a slower, safer second deposit.
  draw({
    theme:'ember',title:text('活堤三折','The Living Dike'),speaker:'turtle',
    w:31,h:21,realms:[0],mission:'tide',defendKeep:true,limit:20,hardLimit:16,enemyLimit:10,fieldCap:14,gold:[30,12],
    motif:text('两岸筑堤','Against the flood'),
    goal:text('20 回合内主城升至三级，控制任意两座堤村并把两处防御都升到二级以上，连续两次涨潮都守到敌方回合结束。敌军入堡即败。',
      'By round 20, reach a tier III capital and hold two dike villages with tier II defenses or better through two successive high tides at the end of even rounds. Protect the keep.'),
    story:text('跟着假图走的工队把石头全沉进了深水。堤师解开腰间的绳结，说三段旧堤里只要接好两段，潮水就能从第三道缺口泄进废盐场。澜汐得替他守住运石的栈桥。',
      'Following the forged chart, the masons had tipped their stone into deep water. The dike master untied a knotted cord. Repair two stretches, he said, and the third breach will drain into the old salt pans. Lansi must guard the supply bridges.'),
    tip:text('每村从零升到二级共用 7 木、7 石、2 金属。主城升三级还要持有 3 座建筑。敌军夺村会拆掉防御。只在偶数回合涨潮时检查，两次可以守不同的堤村。',
      'Each stone tower costs 7 wood, 7 stone and 2 metal in total. A tier III capital also needs three buildings. A captured village loses its defenses. Only even rounds count. A different pair can hold the next tide.'),
    routes:text('西线夺林场，东线开石场。中堤守军压住了近处铁矿，东坡还有一座。第 4 回合西岸来敌，第 7 回合东岸告急。中路直通主堡，别把卫队全派出去。',
      'Send a crew west for wood and east for stone. The central garrison covers the near iron mine. A second mine lies on the east slope. Expect raids west on turn 4 and east on turn 7. Keep a reserve on the central road.'),
    outro:text('盐场灌满了。水面升起一艘没有船员的芦筏，筏底刻着四盏灯。堤师一眼认出旧船工的暗号。有人见过真钟。',
      'The flooded pans gave up an empty reed raft. Four lamps were carved on its keel. The dike master knew the boatmen’s code at once. Someone had seen the true bell.'),
    recruits:[...tide,'archer','ironwall','miner','smith','stag'],enemies:['rider','miner','archer','infantry','mage'],
    home:[15,17],keep:[16,3],vets:[[13,17],[17,17]],siege:[15,9,'forge'],
    allies:[['tidelance',10,14],['siren',19,14],['turtle',15,14],['coral',14,15],['miner',21,14],['tidelance',9,15],['archer',16,13]],
    enemy:[['infantry',6,10],['archer',9,5],['infantry',20,5],['miner',24,10],['runist',16,7],['infantry',13,6]],
    guards:[['ironwall',15,9],['infantry',14,8],['smith',16,8]],
    ambush:[[4,[['groveblade',3,8],['archer',4,7]]],[7,[['rider',27,8],['miner',27,10]]],
      [10,[['ironwall',13,8],['mage',17,8]]],[14,[['stag',6,12],['archer',25,12]]]],
    gates:[],posts:[[6,10,0,'柳堤村','Willow dike'],[15,9,0,'铁堤村','Iron dike'],[24,10,0,'白堤村','Chalk dike']],
    villages:[[6,10],[15,9],[24,10],[10,4],[23,5],[11,15]],
    deposits:[['wood',9,12],['stone',21,12],['metal',15,11],['metal',24,13],
      ['gem',8,13],['crystal',20,10],['wood',11,5],['stone',19,6],['metal',16,6]],
    fragments:[[6,11],[23,11],[15,8]],goods:[['purse',10,13],['bell',20,13],['cloak',7,12],
      ['prism',14,13],['potion',23,9],['boots',17,14]],
    vault:['crown',11,9],
    wards:[ward('fragment',[15,8],'slagboar',{metal:3,buildings:3,hp:90}),
      ward('node',[20,10],'tidewyrm',{capital:2,equipped:1,gold:25})],
    plan:[({fill,patch,line,road})=>{
      fill('w')
      line('h',3,[4,3],[16,3],[26,5]);line('.',2,[8,15],[15,17],[22,15])
      line('f',2,[5,6],[6,10],[10,14]);line('h',2,[24,5],[24,10],[21,14])
      line('.',1,[15,5],[15,12]);line('.',1,[15,15],[15,17])
      patch('f',2,[10,4],[20,4]);patch('m',1,[3,2],[22,2],[28,6])
      patch('m',0,[25,8],[26,11],[23,13],[13,6],[17,6])
      patch('.',1,[9,12],[21,12],[16,7],[24,10],[6,10],[11,9],[20,10])
      line('f',0,[11,9],[10,8],[9,7],[8,6])
      road([15,17],[11,15],[9,12],[6,10],[7,6],[10,4],[16,3])
      road([15,17],[20,15],[21,12],[24,10],[23,5],[16,3])
      road([15,17],[15,9],[16,3]);road([6,10],[11,9],[15,9],[20,10],[24,10])
      road([8,6],[13,6],[16,7],[20,5],[23,5])
      patch('h',0,[14,8],[16,8],[15,8],[24,13],[21,12],[14,13])
      patch('f',0,[9,12],[7,12],[11,5]);patch('.',0,[15,11],[8,13],[19,6],[16,6],[20,10])
    }]
  })

  // VII. A torch bearer, two cooperating squads or a favorable engagement
  // within two hexes can send the signal. A lit lamp cannot be undone.
  draw({
    theme:'marsh',title:text('芦苇里的回信','A Reply in the Reeds'),speaker:'siren',
    w:19,h:15,realms:[0],mission:'tide',limit:12,hardLimit:9,enemyLimit:7,fieldCap:9,gold:[22,9],
    motif:text('苇火借光','Sparks in the reeds'),
    goal:text('12 回合内补亮暗灯，再停上⑤船台。让澜汐、术士、祭司或火晶石携带者登灯台，其他兵须有友军相邻。也可在距灯两格内主动普攻，克制命中或击杀即可借火。',
      'Light all dark lamps, then land on jetty ⑤ by round 12. Use Lansi, a caster, a healer, a prism bearer or a unit with an adjacent ally. Alternatively strike from within two hexes of a lamp and hit with a favorable matchup or score a kill.'),
    story:text('芦苇间，第一盏和第三盏灯亮着。一个小船工从水里露出眼睛，说了声「要四盏都亮，船才敢靠」，又钻进了水里。两岸的弓手也在等他的船。',
      'The first and third lamps were lit. A young boatman surfaced among the reeds. “Four lights or we dare not dock,” he whispered, then vanished. Archers on both banks watched for his boat.'),
    tip:text('亮灯不会再熄灭。距亮灯两格内的森林里，友军远程伤害 +25%。东岸弓手守着④，可以用刀兵克制命中，隔岸借火。船台要等灯齐后再登。',
      'Lit lamps stay lit. Ranged strikes from woods within two hexes of a lit lamp gain 25% damage. A blade can exploit the bow guard at ④ to light it from across the water. Enter the jetty only after lighting every lamp.'),
    routes:text('卫士取西林披风，海妖持火晶石破船台重甲。珊瑚弩手可从水上射岸，也可藏进西林避开鹿背弓手的出林箭。首轮补亮②可吓退偷营骑兵，第 4 回合前点亮④能引开西翼飞兵。',
      'Give the western cloak to a guard and use the prism on a Siren against the jetty armor. Fire a Reef Archer from water or shelter in the west trees to deny the Stag Archer its bonus. Light ② on turn 1 to stop a raid and ④ before turn 4 to divert fliers.'),
    outro:text('小船靠岸，船工抖开一张湿帆。墨画的风梯直上云端，顶上系着那口真钟。他把缆绳塞给澜汐。「你们去解钟，我守船。」',
      'The boatman unfolded a wet sail. A wind lift drawn in ink rose to a bell tethered in the clouds. He handed Lansi the line. “You free the bell. I’ll mind the boat.”'),
    recruits:[...tide,'archer','groveblade','falcon'],enemies:['groveblade','thornbow','infantry','rider'],
    home:[8,12],keep:[10,2],vets:[[6,12],[10,12]],
    allies:[['tidelance',6,10],['siren',10,10],['turtle',8,10],['coral',9,11],['reefbow',7,11]],
    enemy:[['briarbow',4,6],['thornbow',13,6],['siren',11,5],['rider',7,4]],
    guards:[['ironwall',9,7],['archer',8,5],['thornbow',11,7],['infantry',5,4],['archer',13,4]],
    ambush:[[2,[['stag',5,11],['outrider',12,11]],null,1],
      [4,[['falcon',2,7],['gryphon',3,5]],null,3],[7,[['stag',16,9],['siren',15,7]]]],
    gates:[],posts:[[4,10,0,'鹭灯','Heron'],[14,10,0,'螺灯','Conch'],[5,4,0,'苇灯','Reed'],
      [13,4,0,'月灯','Moon'],[9,7,0,'归舟台','Jetty']],
    villages:[[5,8],[13,8],[6,3],[12,3]],
    fragments:[[5,9],[10,8],[13,9]],goods:[['cloak',5,10],['prism',12,10],['elixir',12,5],['potion',6,5]],
    vault:['phoenix',9,9],
    wards:[ward('fragment',[10,8],'mistlynx',{fragments:2,attack:24,hp:90})],
    plan:[({fill,line,patch,road})=>{
      fill('w')
      line('f',1,[3,5],[4,10],[8,12]);line('.',1,[10,2],[13,4],[14,10],[8,12])
      line('f',1,[4,5],[6,3],[10,2]);patch('.',2,[8,12],[10,2])
      patch('h',1,[8,5],[11,7]);patch('f',1,[13,6],[14,10]);patch('.',1,[9,7])
      road([8,12],[4,10],[5,8],[5,4],[10,2],[13,4],[13,8],[14,10],[8,12])
      road([5,8],[9,7],[13,8]);road([8,12],[9,7],[10,2])
      patch('h',0,[8,5],[11,7],[7,11]);patch('f',0,[5,10],[4,6],[13,6],[6,10],[12,9])
      line('w',0,[3,8],[4,8]);line('w',0,[14,7],[14,8]);patch('.',0,[8,6])
    }]
  })

  // VIII. Two wind lifts make a circuit. The eastern return is shorter in
  // the sky, but lands a carrier in the path of the enemy shore patrol.
  draw({
    theme:'zephyr',title:text('借风还钟','A Bell on Borrowed Wind'),speaker:'coral',
    w:23,h:18,realms:[0,2],mission:'tide',limit:17,hardLimit:14,enemyLimit:8,fieldCap:12,gold:[35,14],
    motif:text('吊钟渡海','Sky salvage'),
    goal:text('17 回合内控制地表①锚村，派兵登上天空②取钟，再由同一支部队把钟送到地表③船坞。取钟和交钟时都要控制锚村。',
      'Hold anchorage ① as a unit claims bell ② in the sky and again as that unit delivers it to dock ③ below by round 17.'),
    story:text('风梯上方，数十根绳索牵着一口铜钟。割断绳索，海风就会把它卷进漩涡。船工说锚村有台绞车，能把缆绳绷直。先让船靠稳，再让一个人带钟下来。',
      'Dozens of lines tethered a bronze bell above the lifts. Cut them loose and the wind would sweep it into the whirlpool. The boatman knew of a capstan at the anchorage. Secure the line first, then bring the bell down.'),
    tip:text('携钟者阵亡就得上天重取。西梯靠船坞，东梯离钟近。风梯耗尽本回合移动力，出口要有人掩护。第 6 回合敌军从锚村东侧登陆。',
      'If the carrier falls, claim the bell again in the sky. The west lift is near the dock, the east lift near the bell. Travel spends all movement. Cover the exits and expect a raid east of the anchorage on turn 6.'),
    routes:text('留巨甲龟守锚村，海妖在水面支援。天空丘陵的弓手能压制飞兵，带上疾风露赶路。西梯旁的旅风靴可直接交给天上的卫士。',
      'Hold the anchorage with the shellback and support it with a siren on the water. Put archers on the sky ridge against fliers. Use wind dew for speed. Send the boots near the west lift straight to the guard in the sky.'),
    outro:text('真钟第一次敲响，诸港却升起了乌铎的黑旗。澜汐听见船工低声数着回声。第十二夜，黑潮就会倒灌进城，港内却还有成千上万人。',
      'When the true bell rang, Udor’s black flags rose over the ports. The boatman counted the echoes under his breath. On the twelfth night the black tide would flood the city, with thousands still inside.'),
    recruits:[...tide,'archer','sunwing','gryphon'],enemies:['archer','infantry','tempest','falcon'],
    home:[4,12],keep:[18,4],vets:[[2,12],[4,14]],
    allies:[['turtle',9,10],['siren',9,11],['coral',7,10],['tidelance',8,12],['archer',7,11,2],
      ['sunwing',6,12,2],['tidelance',6,11,2]],
    enemy:[['rider',16,6],['archer',14,7],['infantry',15,10],['falcon',9,6,2],['gryphon',13,8,2]],
    guards:[['ironwall',12,8],['archer',10,6,2],['infantry',10,4,2]],
    ambush:[[5,[['falcon',14,5,2]]],[6,[['tidelance',15,9],['mage',16,9]]],
      [9,[['groveblade',6,7],['rider',8,7]]],[12,[['gryphon',11,12]]]],
    gates:[['wind',[8,10],[5,12]],['wind',[17,10],[16,6]]],
    posts:[[12,8,0,'系缆锚村','Anchorage'],[10,4,2,'悬钟架','Bell frame'],[7,13,0,'芦帆坞','Reed dock']],
    villages:[[12,8],[4,7],[14,4],[18,12],[9,9,2],[13,5,2]],
    fragments:[[8,9],[8,8,2],[14,7,2]],goods:[['boots',7,11],['prism',10,10],['bell',9,8,2],['elixir',8,6,2],['cloak',13,7,2]],
    vault:['aurora',11,8,2],
    wards:[ward('village',[18,12],'tidewyrm',{villages:2,attack:26,hp:90}),
      ward('fragment',[14,7,2],'galeowl',{equipped:1,crystal:4,hp:90})],
    plan:[
      ({fill,line,patch,road})=>{
        fill('w')
        line('.',2,[3,7],[4,12],[8,13]);line('f',1,[4,7],[8,7],[8,10])
        patch('.',2,[12,8]);line('h',2,[14,4],[18,4],[17,10],[18,12])
        patch('f',1,[14,7],[16,9],[5,13]);patch('m',1,[19,8])
        road([4,12],[4,7],[8,7],[12,8],[14,4],[18,4])
        road([4,12],[7,13],[8,10],[12,8],[17,10],[18,12])
        road([17,10],[18,4]);patch('h',0,[14,7],[6,10])
      },
      null,
      ({strait,line,patch,road})=>{
        strait(1,[5,12],[7,11],[9,9],[8,6],[10,4],[13,5],[16,6])
        strait(1,[9,9],[13,8],[16,6]);line('m',0,[10,7],[12,6])
        patch('h',1,[8,8],[10,6],[15,7]);patch('f',1,[13,7],[7,11])
        road([5,12],[9,9],[8,6],[10,4],[13,5],[16,6])
        road([9,9],[13,8],[16,6]);patch('h',0,[7,11],[10,6],[8,8])
      }
    ]
  })
})()
