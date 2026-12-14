// The three port guilds, a pair of tidal mirrors, the last ferries and
// the bell under the estuary. These chapters share no generated layouts.
;(() => {
  'use strict'
  const {draw,text,ward,tide}=globalThis.MV.tideKit

  // IX. Two causeways around a navigable bay. The ropewalk is closest,
  // the stone yard pays for the center, the iron pier is held by rebels.
  draw({
    theme:'tide',title:text('三港的欠条','Debts of the Three Ports'),speaker:'coral',
    w:32,h:20,realms:[0],mission:'tide',limit:18,hardLimit:15,enemyLimit:10,fieldCap:14,gold:[38,14],
    motif:text('分港交货','Three contracts'),defendKeep:true,
    goal:text('18 回合内守住主堡，向三港各交货三次。控制港口后，退潮结束时①②自动收货，涨潮结束时③自动收货。',
      'Defend the keep and supply each port three times by round 18. Held ports 1 and 2 take cargo after low tide, 3 after high tide.'),
    story:text('黑旗升上桅杆。澜汐带着真钟靠岸，码头上没有一个人欢呼。老船匠摊开三张欠条。乌铎拿走了木料、石料和锚铁，留下半条堤、半艘船。没有船，谁也走不了。',
      'Black flags ran up the masts. Nobody cheered when Lansi brought the bell ashore. A shipwright unfolded three debts. Udor took the planks, stone and anchor iron. He left half a dike and half a boat. How could anyone leave?'),
    tip:text('①每次收 4 木材，②收 4 石料，③收 3 金属。缺料会暂停，已交货物不会丢失。三份交齐就能撤军。',
      'Deliver 4 wood at 1, 4 stone at 2 or 3 metal at 3 per shipment. A shortage pauses delivery. Withdraw after three shipments.'),
    routes:text('前五回合交齐木材或石料可截断第 6 回合北路或南路偷营队。海妖拾火晶石给北港游侠，浪尖巡骑可从水中突袭骑兵，或南下取钱袋。矿工抢南港，巨甲龟穿靴接应。银羽隼首轮直飞铁矿，为东港备货。',
      'Finish wood or stone by turn 5 to prevent the north or south raid on your keep on turn 6. Give the prism to the northern ranger. Rush the rider from water with a Surf Rider or fetch the purse instead. Send the miner and booted turtle south. Fly the falcon to island iron on turn one.'),
    outro:text('最后一根锚链沉入水中。三港放下黑旗，船匠却把船拴回了岸边。外礁的两束灯光都指着同一块暗礁。',
      'The last chain sank. Three black flags came down. The shipwright tied the boats up again. Both lights on the outer reef were pointing at the same submerged rock.'),
    recruits:[...tide,'miner','ironwall','archer','smith','falcon'],enemies:['infantry','archer','miner','rider','mage'],
    home:[3,10],keep:[27,8],vets:[[3,8],[3,12]],
    allies:[['tidelance',7,8],['siren',6,9],['coral',5,11],['turtle',6,13],['archer',5,7],['miner',7,13],['falcon',7,11],['foamrider',8,10]],
    enemy:[['rider',14,5],['infantry',17,14],['archer',20,6],['thornbow',17,5],['mage',22,13],['ironwall',24,11],['falcon',17,8],['reefbow',19,10]],
    guards:[['archer',24,9],['mage',25,12]],siege:[24,11,'forge'],
    ambush:[[6,[['rider',6,3],['briarbow',6,5],['wispwing',4,7],['lamplancer',4,8]],null,0],
      [6,[['outrider',5,13],['gravepike',4,12],['groveblade',4,13],['thornbow',6,13]],null,1],
      [9,[['siren',16,10],['falcon',15,9]]],[12,[['runist',21,16],['ironwall',23,16]]]],
    posts:[[10,5,0,'绳索港','Ropewalk'],[13,15,0,'石驳港','Stone quay'],[24,11,0,'锚链港','Anchor pier']],
    villages:[[10,5],[13,15],[24,11],[4,15],[21,5],[26,15]],gates:[],
    fragments:[[11,7],[15,16],[23,8]],goods:[['boots',6,12],['purse',9,13],['prism',8,7],['bell',16,14],['elixir',17,9]],
    vault:['phoenix',22,11],
    deposits:[['wood',7,6],['stone',9,14],['metal',16,9],['crystal',19,15],['gem',13,4],['stone',26,6],['wood',24,14]],
    wards:[ward('fragment',[23,8],'mistlynx',{metal:4,hp:90,promoted:1}),ward('node',[19,15],'shellback',{gem:3,capital:2,hp:80})],
    plan:[({patch,line,road})=>{
      patch('h',3,[5,4],[11,16],[22,4],[26,15]);patch('m',2,[2,2],[29,17],[30,2],[17,1])
      patch('f',2,[7,5],[16,15],[23,6],[25,14]);patch('w',6,[15,10]);patch('w',4,[19,10])
      line('w',1,[15,11],[14,18],[12,19]);line('w',1,[16,8],[11,0])
      patch('m',0,[0,0],[14,0],[14,1],[31,19])
      patch('.',2,[10,5],[13,15],[24,11]);patch('h',1,[16,9],[21,13],[13,4])
      line('r',0,[3,10],[10,5],[17,4],[22,5],[27,8])
      road([3,10],[9,14],[13,15],[19,15],[24,11],[27,8]);road([4,15],[9,14])
      road([10,5],[11,7],[16,9],[17,9],[19,10],[24,11]);road([13,15],[16,10])
      patch('.',0,[11,7],[17,9],[19,10],[19,15],[15,16],[23,8],[22,11],[17,8],[16,10],[15,9],[14,5],[17,5])
      patch('f',0,[14,14],[17,9]);patch('h',0,[11,5])
    }]
  })

  // X. The two beams cross. The short land trails favor the opposition.
  // Charging on an odd turn gives exactly one enemy reply to meet the beam.
  draw({
    theme:'violet',title:text('折光海峡','The Crossing Beams'),speaker:'siren',
    w:21,h:17,realms:[0],mission:'tide',defendKeep:true,limit:14,hardLimit:12,enemyLimit:8,fieldCap:10,gold:[22,9],
    motif:text('隔潮折光','Stored light'),
    goal:text('14 回合内守住主堡，接通两束光。奇数回合结束时站在①或②，下一轮结束时在③或④接收。退潮收兵前先遮镜，留空会灼烧过河队伍。',
      'Defend the keep and link both beams by round 14. Hold 1 or 2 at the end of an odd round, then 3 or 4 respectively at the end of the next. Cover the lenses before ending low tide to prevent burns.'),
    story:text('镜架被人调换过。北面的绿镜把光投向南边，南面的白镜却指向北方。潮水升起时，礁顶会被海水盖住，余光只够传一夜。',
      'Someone had swapped the mirrors. The green lens in the north pointed south. The white lens in the south pointed north. High water would cover the reef. Stored light lasted just one night.'),
    tip:text('①照南半场③，②照北半场④。奇数回合我方收兵时，每面无人守且未接通的镜灼烧对应半场过河部队 20 生命，最低剩 1。第 9 列起受影响，中行会中两次。进森林、村庄、城墙或穿披风可免伤。',
      '① reaches south to ③, ② north to ④. When you end an odd turn, each unguarded, unlinked lens burns its half of the field from column 9 east for 20 HP, leaving at least 1. The center row can be hit twice. Woods, villages, ramparts and cloaks provide cover.'),
    routes:text('镜台蓄光能照退身后的伏兵。第 2、4 回合看北镜，第 2、6 回合看南镜，已接通的光路也能阻敌。弓手上镜背高地，海族从中央水道打接收台。',
      'Stored light deters ambushes behind the mirrors. Cover the north at the start of rounds 2 and 4 and the south on 2 and 6. Linked beams stay safe. Put archers on the ridge and have Tidekin strike from the channel.'),
    outro:text('光束交成白色的叉，指向三条渡船都能走的水道。第一艘船上有一面小鼓，鼓手只有七岁。他背过了每一处靠岸的时辰。',
      'The white cross marked a channel wide enough for all three ferries. A little drummer on the first boat had memorized every landing time. He was seven.'),
    recruits:[...tide,'archer','groveblade','falcon'],enemies:['archer','groveblade','mage','infantry'],
    home:[2,8],keep:[18,8],vets:[[2,6],[2,10]],
    allies:[['siren',5,7],['turtle',6,8],['tidelance',5,10],['coral',4,6],['archer',5,5],['tidelance',4,11],['archer',3,10]],
    enemy:[['rider',11,5],['infantry',12,12],['mage',15,9],['groveblade',15,12]],
    guards:[['archer',14,4],['ironwall',14,13]],
    ambush:[[2,[['groveblade',5,5],['thornbow',7,2]],null,0],[2,[['miner',6,14],['archer',4,11]],null,1],
      [4,[['thornbow',7,2],['stag',9,3]],null,0],[6,[['miner',6,14],['siren',10,12]],null,1],[9,[['rider',15,5],['archer',15,11]]]],
    posts:[[6,4,0,'北绿镜','Green lens'],[6,12,0,'南白镜','White lens'],[13,12,0,'绿光台','Green receiver'],[13,4,0,'白光台','White receiver']],
    villages:[[4,4],[4,12],[11,8],[16,6],[16,10]],gates:[],
    fragments:[[8,4],[8,12],[14,8]],goods:[['bell',5,6],['elixir',8,9],['prism',9,7],['medal',10,4],['cloak',7,10]],
    vault:['hourglass',12,9],wards:[ward('village',[11,8],'glowmoth',{gold:22,fragments:2,hp:85})],
    plan:[({fill,patch,line,road})=>{
      fill('h');patch('m',2,[0,0],[0,16],[20,0],[20,16]);patch('f',2,[4,8],[15,4],[15,12])
      line('w',1,[11,0],[8,4],[9,8],[8,12],[11,16]);line('w',1,[8,0],[12,4],[11,8],[12,12],[8,16])
      line('.',1,[2,8],[6,4],[6,12],[2,8]);patch('h',1,[6,4],[6,12],[13,12],[13,4],[11,8])
      road([2,8],[6,4],[13,4],[18,8],[13,12],[6,12],[2,8]);road([2,8],[11,8],[18,8])
      patch('h',0,[8,4],[8,12],[9,7],[8,9],[10,4],[12,9],[6,4],[6,12],[13,4],[13,12])
      patch('.',0,[11,5],[10,12],[12,12],[12,7],[9,3],[7,2])
      patch('f',0,[8,5],[11,11],[12,5],[8,11])
    }]
  })

  // XI. A line of ferries alternates west and east. A palisade stands in
  // for the garrison after it leaves. Losing three boats ends the route.
  draw({
    theme:'dusk',title:text('鼓手不等人','The Ferryman’s Drum'),speaker:'turtle',
    w:34,h:18,realms:[0],mission:'tide',limit:16,hardLimit:12,enemyLimit:11,fieldCap:12,gold:[38,18],defendKeep:true,
    motif:text('错峰撤离','Staggered sailings'),
    goal:text('16 回合内接走 8 船平民。第 4 回合起每逢涨潮结束，中渡和一侧渡口各有一船。我方渡口须驻军或加固，累计错过 3 船或主堡失守即败。',
      'Save 8 boats by round 16. From round 4, each high tide ends with a boat at the middle and one flank. Garrison or fortify the landings you hold. Lose three boats or the keep and you fail.'),
    story:text('鼓声一短一长，西渡和中渡同时亮灯。下一次则是中渡和东渡。乌铎的骑兵听得懂鼓点，正贴着芦苇向岸边走。',
      'One short beat, one long. The west and middle landings lit up. Next time it would be middle and east. Udor’s riders knew the rhythm too. They were coming through the reeds.'),
    tip:text('第 4、8、12 回合查①②，第 6、10 回合查②③。两处错过仍有补救机会。给中渡修箭塔，东西两翼可以轮换。',
      'Hold 1 and 2 on rounds 4, 8 and 12. Hold 2 and 3 on rounds 6 and 10. Two missed boats are recoverable. Fortify the middle and rotate the flanks.'),
    routes:text('从丘、林、桥、水或友方英雄身边克制骑兵和飞兵，伤害额外 +30%。珊瑚弩手沿水道射岸，卫队伏西林。第 5 回合东岸夜枭会追击落单者，第 7 回合西侧骑兵迂回，第 9 回合东岸再来敌。',
      'Counter riders or fliers from hills, woods, bridges, water or beside a hero for another 30% damage. Shoot ashore from the channel and hide the line in western trees. Stay paired against the eastern owl on turn 5. Expect riders west on turn 7 and another eastern raid on turn 9.'),
    outro:text('最后一个鼓点落下，船底擦过石板。石板下面传来另一个声音，一口更大的钟正从河底应答。乌铎把铸炉搬到了入海口。',
      'At the last beat the keel scraped stone. A much deeper bell answered from below. Udor had moved the foundry to the mouth of the river.'),
    recruits:[...tide,'archer','stag','ironwall','thornbow','miner'],enemies:['rider','infantry','mage','archer','groveblade'],
    home:[16,14],keep:[17,3],vets:[[14,14],[18,14]],
    allies:[['tidelance',10,11],['coral',14,12],['turtle',16,11],['siren',22,12],['stag',23,13],['archer',15,11],['reefbow',20,10],['groveblade',8,12]],
    enemy:[['rider',9,4],['archer',11,5],['infantry',15,5],['runist',19,5],['falcon',24,5],['infantry',26,5]],
    guards:[['mage',16,4],['rider',21,5]],elites:['infantry','falcon'],
    ambush:[[3,[['stag',5,6],['thornbow',7,5],['ironwall',14,6]]],
      [5,[['wispwing',27,7],['tidelance',29,8],['falcon',30,6]]],[7,[['rider',4,8],['groveblade',6,6],['archer',7,6]]],
      [9,[['turtle',28,8],['siren',26,6],['archer',21,6],['rider',25,5]]],[11,[['archer',15,7],['infantry',16,6]]]],
    posts:[[6,9,0,'西芦渡','Reed landing'],[17,8,0,'中鼓渡','Drum landing'],[27,9,0,'东鲸渡','Whale landing']],
    villages:[[6,9],[17,8],[27,9],[10,4],[23,4],[20,14]],gates:[],
    fragments:[[8,10],[17,11],[25,10]],goods:[['cloak',7,11],['prism',21,10],['elixir',24,12],['bell',15,12],['potion',12,9]],
    vault:['aurora',14,10],
    deposits:[['wood',8,8],['stone',13,11],['metal',22,10],['crystal',25,8],['gem',11,12],['wood',14,3],['stone',20,3]],
    wards:[ward('node',[25,8],'tidewyrm',{villages:2,attack:24,hp:85}),ward('fragment',[17,11],'slagboar',{buildings:3,gold:24,hp:90})],
    plan:[({patch,line,road})=>{
      patch('h',3,[16,9],[24,9],[4,5]);patch('m',2,[1,0],[32,1],[1,17],[30,17])
      patch('f',3,[7,7],[23,5],[11,13]);line('w',1,[0,11],[6,9],[11,8],[16,9],[22,8],[28,9],[33,10])
      line('w',0,[10,8],[12,12],[11,17]);line('w',0,[25,9],[24,13],[28,17])
      road([16,14],[6,9],[10,4],[17,3],[23,4],[27,9],[16,14]);road([17,3],[17,8],[16,14])
      road([6,9],[12,9],[17,8],[22,9],[27,9]);road([8,12],[15,11],[24,12],[29,8])
      patch('m',0,[15,6],[17,6],[18,6],[20,6]);patch('h',0,[15,5]);patch('w',0,[17,7],[18,7])
      patch('h',0,[15,11],[13,11],[21,10],[22,10],[25,8],[7,11],[25,10],[14,10])
      patch('f',0,[8,8],[8,10],[20,10],[17,11],[4,8],[6,6],[12,9],[26,10]);patch('.',0,[10,11],[15,7],[16,6],[26,6],[27,7],[28,8],[29,8],[24,12])
    }]
  })

  // XII. Two tidal clocks, one above the vent and one below. Taking a
  // clock is temporary, tuning it by investing resources is permanent.
  draw({
    theme:'eclipse',title:text('第十二夜','The Twelfth Night'),speaker:'tidelance',
    w:34,h:22,realms:[0,1],mission:'tide',limit:26,hardLimit:21,enemyLimit:12,fieldCap:16,gold:[48,26],
    court:true,defendKeep:true,motif:text('钟海同调','Counterchime'),
    goal:text('26 回合内守住主堡，校准两口钟并击败乌铎。钟村至少有一级防御，退潮结束校准地表①，涨潮结束校准地下②。每钟消耗 2 水晶。退潮收兵时提防水面和桥上的钟震。',
      'Protect your keep, tune both bells and defeat Udor by round 26. Fortify each bell village to tier I. At round end, 1 tunes at low tide and 2 at high tide, consuming 2 crystals each. At low tide, beware of shock on water and bridges.'),
    story:text('澜汐终于见到了铸潮官。乌铎把城里所有警钟熔成一口巨钟，想用一场洪水冲掉三港的欠账。钟声已在炉壁里震动。澜汐举起从天上找回的真钟。两种声音若能相抵，堤外就是一片平海。',
      'Udor had melted the city alarms into one bell. A flood would wash his debts away. The furnace walls were shaking. Lansi raised the true bell from the sky. One note against another could still the estuary.'),
    tip:text('退潮时我方一收兵，巨钟就会震动水面。每口未调的钟让地表水域及桥上的我军失去 7 生命，最低剩 1，也让乌铎少受 25% 普攻伤害。先在岸上集结，涨潮再渡。校准后可撤离。',
      'When you end a low-tide turn, each untuned bell deals 7 damage to allies on surface water and bridges, leaving at least 1 HP. Each also grants Udor 25% strike resistance. Rally on shore and cross at high tide. Leave after tuning.'),
    routes:text('让游侠占西北晶脉，居高压制骑兵。卫士拾火晶石交给海妖，海妖在卫士东侧的岸路等涨潮，祭司紧邻接应。首轮下水会损失 14 点生命。矿工穿靴下西井夺②。每口钟可截断一路敌援。第 3 回合西井背后有伏兵，留人守堡。',
      'Put the ranger on the northwest crystal ridge above the riders. Give the Tide Guard’s fire prism to the Siren. Wait on the bank road east of the guard beside the healer. Entering the water on turn one costs 14 HP. Send the booted miner down the west shaft to 2. Each bell cuts off reserves. Guard the keep against a round 3 ambush behind the shaft.'),
    outro:text('巨钟最后响了一次。浪尖在堤顶停了片刻，落回海中。天亮时，澜汐把三张欠条钉在了新议事厅的门上。背面写着每条船的归期。最先回来的，是那个带鼓的孩子。',
      'The wave hung above the wall, then fell back into the sea. At dawn Lansi pinned the three debts to the new council door. On the back were the return dates of the ferries. The drummer was the first to come home.'),
    recruits:[...tide,'miner','smith','runist','archer','falcon','ironwall','thornbow'],enemies:['mage','ironwall','rider','archer','miner','runist'],
    home:[4,15],keep:[28,5],vets:[[2,14],[4,17]],
    allies:[['tidelance',8,11],['siren',7,13],['coral',5,12],['turtle',8,15],['archer',6,10],['miner',8,16],['smith',6,16],['ironwall',9,14],['runist',8,14,1]],
    enemy:[['rider',12,6],['mage',15,7],['infantry',17,14],['archer',19,12],['falcon',21,14],['siren',14,8],['miner',15,13,1],['ironwall',18,11,1],['runist',17,10,1]],
    guards:[['ironwall',26,6],['mage',27,7],['archer',28,8],['archer',15,6],['smith',16,12,1]],
    ambush:[[3,[['groveblade',7,19],['thornbow',8,19]]],
      [5,[['siren',11,8],['tidelance',13,7]],null,0],[7,[['miner',12,13,1],['runist',13,14,1]],null,1],
      [9,[['rider',18,14],['archer',20,14]]],[11,[['falcon',11,8],['mage',13,7]],null,0],
      [13,[['smith',12,13,1],['ironwall',13,14,1]],null,1],[17,[['gryphon',13,7],['siren',11,8]],null,0]],
    posts:[[13,6,0,'退潮钟村','Ebb bell'],[16,11,1,'涌潮钟村','Flood bell'],[28,5,0,'乌铎王庭','Udor’s court']],
    villages:[[13,6],[16,11,1],[8,8],[12,15],[23,16],[25,7],[10,14,1],[23,8,1]],
    gates:[['cave',[7,16],[7,14]],['cave',[24,8],[24,7]]],
    fragments:[[10,8],[12,11,1],[21,15]],goods:[['prism',7,10],['purse',10,15],['boots',8,17],['bell',9,14,1],['elixir',19,10,1],['cloak',18,15]],
    vault:['crown',21,8,1],
    deposits:[['wood',7,12],['stone',6,14],['metal',12,14,1],['crystal',10,6],['crystal',20,16],['gem',14,14,1],['wood',25,5],['stone',30,7]],
    wards:[ward('node',[20,16],'tidewyrm',{capital:2,metal:3,hp:90}),ward('fragment',[21,15],'stormrook',{equipped:1,promoted:1,hp:90})],
    plan:[
      ({patch,line,road})=>{
        patch('h',4,[13,6],[27,6],[18,15]);patch('m',3,[2,1],[29,0],[31,19])
        patch('f',3,[8,8],[22,6],[10,18],[26,13]);patch('w',5,[16,10]);patch('w',3,[10,11])
        line('w',1,[2,5],[8,10],[16,11],[22,12],[33,15]);line('w',0,[14,13],[16,17],[17,21])
        patch('h',1,[13,6],[8,11],[19,12],[8,8]);patch('.',1,[12,15],[21,14])
        road([4,15],[8,8],[13,6],[20,5],[28,5]);road([4,15],[12,15],[18,15],[23,16],[28,5])
        road([8,8],[8,11],[12,15]);road([13,6],[19,12],[23,16]);road([25,7],[24,8],[19,12])
        patch('h',0,[7,10],[6,10],[10,6],[20,16],[10,8],[11,8],[14,8],[15,7],[13,7],[18,14],[19,12])
        patch('.',0,[7,12],[7,13],[9,14],[21,15],[17,14],[18,15],[15,6],[26,6])
      },
      ({strait,line,patch,road})=>{
        strait(2,[7,14],[13,13],[16,11],[19,10],[24,7]);strait(1,[7,14],[10,8],[15,7],[22,8],[24,7])
        line('w',0,[12,8],[14,12],[15,15]);line('w',0,[18,7],[18,13])
        road([7,14],[16,11],[19,10],[24,7]);road([7,14],[10,8],[15,7],[22,8],[24,7]);road([16,11],[16,7])
        patch('h',0,[12,11],[12,14],[14,14],[16,12],[18,11],[21,8],[9,14])
      }
    ]
  })
})()
