// The Stolen Heartfire. Each board records its own physical apparatus in
// story order. The same numbered locations drive the briefing, AI and rules.
;(() => {
  'use strict'
  const M=globalThis.MV
  const {drawBook,text,ward,forge}=M.tideKit
  const draw=m=>drawBook('forge',{realms:m.plan.map((_,i)=>i),vets:[],gates:[],guards:[],wards:[],recruits:forge,
    enemies:['infantry','archer','rider'],...m})

  // I. A small lesson in shield walls. The river hides the gap between
  // both facets of a broken die, and archers cover the exposed central span.
  draw({
    theme:'dawn',title:text('裂模上的手印','The Broken Die'),speaker:'smith',
    w:16,h:13,limit:10,hardLimit:8,fieldCap:7,enemyLimit:6,gold:[22,3],
    motif:text('双砧结阵','Twin anvils'),
    goal:text('10 回合内让两座山砧各站一队矮人，各有相邻矮人相助，两处同时守到敌军行动结束，连续守住两轮。',
      'By round 10, hold both anvils through two consecutive enemy turns. Each needs a dwarf standing on it with a second dwarf adjacent.'),
    story:text('炉心丢了，库门上的蜡封却完好无损。铜砧发现山谷里丢着两半铸模。两边同时落锤，才能把留在缝里的指印压到软锡上。',
      'The Heartfire was gone and the vault seal unbroken. Torin found a split die in the gorge. Strike both halves at once to lift a print onto soft tin.'),
    tip:text('让盾卫与铁匠结伴守丘。东岸弩阵覆盖第 10 列及以东的非山丘地格，敌军对其中目标普攻伤害 +30%。弓手留在西坡隔河掩护。',
      'Pair guards with smiths on the hills. The east bank battery adds 30% to enemy strikes against targets in column 10 or farther east, except on hills. Cover the crossing from the west ridge.'),
    routes:text('两座砧在河西。北坡有披风，南坡有回春铃。先让快兵占砧，盾卫贴上来；若南线缺人，主城还可招矿工。',
      'Both anvils lie west of the river. Take the northern cloak and southern healing bell. Send scouts ahead and close ranks with guards. The keep can hire miners.'),
    outro:text('指印只有三根手指。铸模上还嵌着一枚七斤秤砣，背面刻着旧税关的羊角。',
      'The print had only three fingers. A seven-pound weight lodged in the die bore the ram of the old tollhouse.'),
    home:[2,6],keep:[13,6],allies:[['miner',4,4],['ironwall',4,5],['smith',4,7],['miner',4,8]],
    enemy:[['rider',9,2],['rider',9,10],['infantry',9,6],['archer',11,4]],guards:[['archer',10,5],['mage',10,7]],
    ambush:[[4,[['groveblade',4,1],['groveblade',5,11]]]],
    posts:[[7,3,0,'北砧','North anvil'],[7,9,0,'南砧','South anvil']],
    villages:[[5,6],[11,2],[11,10]],fragments:[[6,5],[5,8],[9,8]],vault:['phoenix',7,6],
    goods:[['cloak',5,3],['bell',5,9],['purse',3,9],['prism',6,6]],
    plan:[({line,patch,road})=>{
      patch('f',2,[1,2],[13,11],[12,2]);patch('h',2,[6,3],[6,9]);patch('m',1,[7,0],[7,12],[15,6])
      line('w',0,[9,0],[8,4],[8,8],[9,12]);road([2,6],[5,6],[13,6])
      road([6,3],[9,2],[13,6],[9,10],[6,9]);patch('h',1,[7,3],[7,9]);patch('h',0,[10,5],[10,7])
    }]
  })

  // II. The two witnesses remember different combinations. The scale only
  // weighs occupied plates, never an intervening step on a longer move.
  draw({
    theme:'autumn',title:text('七斤的谎话','Seven Pounds of Lies'),speaker:'miner',
    w:19,h:15,limit:13,hardLimit:10,fieldCap:8,enemyLimit:7,gold:[26,9],
    motif:text('两次验秤','Check the scale'),
    goal:text('13 回合内称出两种不同的七斤。敌方行动后，恰好两块踏板驻有友军，板上斤数之和为七才记下。',
      'By round 13, weigh seven in two distinct ways. After the enemy acts, exactly two plates must have allies on them and their weights must add to seven.'),
    story:text('税吏拿出两张相同的七斤收据。留在托盘上的磨痕却一南一北。铜砧要验的不是货物，是秤。',
      'Two receipts each said seven pounds. But the wear on the pans faced opposite ways. Torin decided to test the scale itself.'),
    tip:text('①至④依次为二、三、五、四斤。每块踏板还连着对角山坡的挡箭板。我军踩住一端，另一端一格内的友军受远程普攻伤害 −40%。四块皆空时，敌军普攻山丘以外的目标 +45%。',
      'Plates 1–4 weigh two, three, five and four. Occupy a plate to shield allies within one hex of its diagonal partner against ranged strikes (−40%). With all plates clear the enemy deals +45% strike damage against targets off hills.'),
    routes:text('派两名矿工轮换踏板。敌方弓骑可以快速绕上山脊，砦弩卫守中路，先踩对角踏板再射击，避免在两次验秤之间暴露。',
      'Rotate miners between plates. A Range Rider can skirt the ridge. Hold the center with the Rampart Arbalist and step on a diagonal partner before trading shots to keep your crews covered.'),
    outro:text('七斤货，只收六斤税。秤底多出一格暗仓，装着一把十三齿的铜钥匙。',
      'Seven pounds of goods had paid six pounds of toll. A false bottom held a brass key with thirteen teeth.'),
    home:[9,12],keep:[9,2],vets:[[7,12],[11,12]],
    allies:[['miner',6,10],['miner',12,10],['boltguard',9,10],['ironwall',8,9],['smith',10,9]],
    enemy:[['infantry',5,5],['outrider',8,5],['rider',13,5],['mage',10,4],['infantry',9,6]],
    posts:[[5,9,0,'二斤','Two'],[13,9,0,'三斤','Three'],[12,6,0,'五斤','Five'],[6,6,0,'四斤','Four']],
    ambush:[[4,[['rider',4,11],['archer',3,10]],null,0],[5,[['groveblade',14,11],['mage',15,10]],null,1]],
    villages:[[4,7],[14,7],[9,8],[9,4]],
    fragments:[[7,10],[11,10],[9,5]],vault:['hourglass',10,8],
    goods:[['boots',5,10],['cloak',13,10],['bell',9,9],['elixir',7,7]],
    plan:[({fill,patch,line,road})=>{
      fill('f');line('.',2,[5,9],[9,12],[13,9],[13,6],[9,2],[5,6],[5,9])
      line('m',0,[0,2],[4,1],[6,0]);patch('m',2,[18,0],[0,14],[18,14]);line('m',0,[0,0],[4,0]);patch('m',0,[0,1])
      line('w',0,[0,4],[6,4],[12,4],[18,4]);road([9,12],[9,2]);road([5,9],[6,6],[12,6],[13,9])
      road([9,12],[5,9],[4,7],[5,5],[9,2],[13,5],[14,7],[13,9],[9,12])
      patch('h',1,[5,9],[6,6],[12,6],[13,9]);patch('h',0,[8,9],[10,9],[8,8],[10,8],[8,7],[10,7])
    }]
  })

  // III. Reversible in the sense of a finite dial, but operations do not
  // commute. Every reachable setting still has a route to the sixth tooth.
  draw({
    theme:'ochre',title:text('钥匙缺了六齿','The Sixth Tooth'),speaker:'runist',
    w:21,h:15,limit:12,hardLimit:9,fieldCap:8,enemyLimit:7,gold:[21,6],
    motif:text('十三齿锁','Thirteen teeth'),
    goal:text('12 回合内把刻度从 1 调到 6，再进入④。停在①加 3，②翻倍，③减 2。刻度从 0 到 12 循环，踩齿耗尽移动力。',
      'By round 12, turn the dial from 1 to 6 and then enter 4. Stop at 1 to add 3, 2 to double or 3 to subtract 2. Values wrap from 12 to 0. A press uses all movement.'),
    story:text('盐风里竖着一扇没有围墙的门。锁匠说，钥匙少了六颗齿，剩下的齿还会越转越多。说完他躲回了柱子后面。',
      'A door without a wall stood in the salt wind. Six teeth had broken off, said the locksmith, and the rest kept multiplying. He hid behind a pillar.'),
    tip:text('先翻倍再加三与先加三再翻倍不同。第一次试错也不必重来，超过 12 就从 0 接着数。站在门上等开锁不算进门。',
      'Doubling first changes the result. If you overshoot, keep counting from zero. Step off the door before you enter with the right number.'),
    routes:text('门东的铭文师隔石柱打不到西坡。让盾卫先守西坡，矿工取靴走南侧长廊。门口的敌人会挡住最后一步。',
      'Stone pillars block the eastern caster. Hold the western ridge and send a miner with boots down the long gallery. Clear the doorway before the last step.'),
    outro:text('铜门后没有房间，只有一张浮出铁锈的货运单。七号矿车在失窃前就运走了一口空炉。',
      'Beyond the door lay a rust-stained bill of lading. Cart Seven had left with an empty furnace before the theft.'),
    home:[3,7],keep:[18,7],vets:[[3,5],[3,9]],recruits:[...forge,'archer'],
    allies:[['miner',5,4],['miner',5,10],['ironwall',6,7],['runist',5,6],['smith',6,8]],
    enemy:[['archer',12,3],['rider',14,9],['miner',11,11],['infantry',12,7]],
    guards:[['runist',15,7],['ironwall',14,6]],ambush:[[4,[['falcon',8,1],['mage',10,2]]],[6,[['infantry',7,12],['rider',12,12]]]],
    posts:[[7,3,0,'铜齿 +3','Brass +3'],[11,5,0,'金齿 ×2','Gold ×2'],[8,11,0,'锡齿 −2','Tin −2'],[13,7,0,'第六齿门','Sixth door']],
    villages:[[7,8],[13,11],[15,4]],fragments:[[7,4],[9,9],[13,5]],vault:['aurora',12,9],
    goods:[['boots',5,11],['prism',6,5],['bell',7,7],['elixir',10,10]],
    plan:[({fill,line,patch,road})=>{
      fill('h');patch('m',2,[0,0],[20,0],[0,14],[20,14]);line('m',0,[9,5],[9,8]);line('m',0,[13,4],[13,6])
      patch('.',2,[3,7],[18,7],[9,2],[9,12]);patch('f',1,[5,4],[11,11],[17,5])
      road([3,7],[7,3],[11,5],[13,7],[18,7]);road([3,7],[8,11],[13,11],[13,7])
      patch('m',0,[14,8],[15,8],[10,6]);patch('h',0,[6,7],[7,7],[11,5],[7,3],[8,11])
    }]
  })

  // IV. A westbound train runs against the direction of the rebel advance.
  // A green signal clears one section only. Red signals use up brake shoes.
  draw({
    theme:'marsh',title:text('没有车夫的七号车','The Driverless Seven'),speaker:'miner',
    w:30,h:16,limit:15,hardLimit:12,fieldCap:11,enemyLimit:9,gold:[32,12],
    motif:text('逆行矿车','Runaway cart'),defendKeep:true,
    goal:text('15 回合内守住主堡，让矿车依次通过①至⑤。第 2 回合起，每轮敌军行动后，下一站有友军就进一站。空站磨损 2 格刹车，邻格有友军拉绳只磨损 1 格。磨损达到 5 格即败。',
      'Protect the keep and clear stops 1 to 5 by round 15. From round 2, staff the next stop through the enemy turn to advance. A missed stop costs two brakes, or one with an adjacent ally pulling the rope. Lose at five.'),
    fail:text('闸瓦磨穿了。留人在站旁的山丘上拉绳，可以减半磨损。','The brakes wore through. Hold a hill beside a stop to halve brake wear.'),
    story:text('七号车从东坡自己溜了下来，车夫座上只剩一把断钳。轨道一路向西，尽头是住着三十户人的芦塘。沿线道岔全要靠人扳。',
      'Cart Seven rolled down from the east with broken tongs on the driver’s seat. The line ended at thirty houses west of the reeds. Every switch had to be thrown by hand.'),
    tip:text('车从右向左开。站旁的山丘能架起轨道弩。下一站两格内，我军在山丘上以优势兵种出手，普攻再加 35%。留弓手打追车的骑兵。',
      'Work from right to left. On a hill within two hexes of the next stop your strikes gain 35% with a favorable matchup. Keep archers there to cover the cart against riders.'),
    routes:text('第二轮末守住①能截断第三轮突袭。砦弩卫从山脊掩护接车的矿工，别让两人相隔超过两格。第 4 回合北岸还有追兵，③西侧有旅风靴。',
      'Staff ① through round 2 to stop the raid on round 3. Cover a miner at the next stop with a Rampart Arbalist on a hill, no more than two hexes away. More riders arrive from the north on round 4. Boots lie west of ③.'),
    outro:text('矿车停在最后一户人家的院门口。炉膛里满是冰水，水面浮着北矿的木屑。',
      'Seven stopped just short of the last garden gate. Ice water filled the furnace, flecked with shavings from North Mine.'),
    home:[26,11],keep:[3,3],vets:[[27,9],[24,13]],recruits:[...forge,'archer','stag'],
    allies:[['miner',22,10],['ironwall',23,9],['runist',21,11],['smith',23,11],['miner',20,9],['boltguard',20,7],['stag',21,13]],
    enemy:[['rider',11,6],['runist',12,6],['skybow',13,9],['groveblade',7,8],['infantry',6,6],['siren',15,6]],
    guards:[['miner',5,8],['archer',7,7]],ambush:[[3,[['wispwing',23,7],['outrider',25,7]],null,0],[4,[['rider',24,4],['rider',22,4]]],[6,[['groveblade',10,12],['mage',9,12]]],[8,[['falcon',25,6],['infantry',23,6]]]],
    posts:[[24,9,0,'上坡','Incline'],[16,10,0,'芦桥','Reed bridge'],[13,7,0,'折轨','Switchback'],[9,8,0,'白仓','White depot'],[5,10,0,'芦塘','Reed pond']],
    villages:[[26,6],[18,5],[12,12],[8,4],[4,12]],fragments:[[19,7],[14,10],[8,9]],vault:['crown',10,9],
    goods:[['prism',19,8],['boots',12,8],['bell',18,11],['cloak',15,9],['elixir',10,10]],
    wards:[ward('fragment',[14,10],'mistlynx',{equipped:1,promoted:1,hp:85})],
    plan:[({patch,line,road})=>{
      line('w',1,[1,15],[7,11],[15,8],[23,5],[27,0]);patch('h',3,[17,10],[12,7],[5,11],[21,9])
      patch('m',2,[0,0],[0,15],[29,15]);patch('f',2,[4,8],[10,12],[23,3],[27,7])
      road([26,11],[24,9],[20,8],[16,10],[13,7],[9,8],[5,10],[3,3]);road([23,11],[12,12],[5,10])
      road([3,3],[8,4],[18,5],[24,4],[26,11]);road([18,5],[16,10]);road([7,8],[8,4])
      patch('h',1,[24,9],[20,8],[16,10],[13,7],[9,8],[5,10]);patch('h',0,[21,11],[20,7],[14,10],[14,9],[19,8],[18,8],[17,8],[13,10])
    }]
  })

  // V. The surface waterwheel runs two independent sump pumps. Capturing
  // its bypass is optional; it changes the rate, not the victory condition.
  draw({
    theme:'frost',title:text('井底的冬天','Winter at the Bottom'),speaker:'runist',
    w:23,h:16,limit:16,hardLimit:13,fieldCap:11,enemyLimit:8,gold:[29,11],
    motif:text('双泵排水','Drain the mine'),
    goal:text('16 回合内排空 12 格积水。每轮敌军行动后我方须控制地表①水轮村。地下②③每台有人值守的泵排 2 格，控制地表④旁通村再多排 1 格。第三轮末排水不足 4 格，矿工就会受困。',
      'Drain 12 measures by round 16. After the enemy acts, hold wheel village 1 above. Each staffed pump at 2 or 3 below drains two. Hold bypass 4 above for one more when pumping. Drain at least four by the end of round 3 or lose the miners.'),
    fail:text('冰层封死了矿洞。先用一台泵排两轮，或同时启动两台泵。','Ice sealed the mine. Run one pump twice or start both together.'),
    story:text('矿主说井是干的。井底却结着三尺厚的冰，冰底闪着一点暖光。铜砧让他脱下了干净得发亮的矿靴。',
      'The owner swore the shaft was dry. Three feet of ice lay over a faint warm glow. Torin asked him to take off his suspiciously clean boots.'),
    tip:text('先抢水轮。泵上的友军身边有铁匠、英雄或佩回春铃的队友时，水泵护罩使其受到的普攻伤害 −40%。分兵双泵抢排，或护住一台泵，调人走东井包抄。',
      'Secure the wheel. A smith, hero or Bell bearer beside an operator cuts incoming strike damage by 40%. Run both pumps at speed or protect one while sending a detachment through the east shaft.'),
    routes:text('西井下到近泵。让炉心祭师取铃，紧邻泵上的盾卫，叠加魔防与水泵护罩。深泵有重弩，贴身施法可以逼它放弃反击。地表先占水轮，不必强攻旁通村。',
      'Descend through the west shaft. Give the bell to the Kiln Cantor and keep it beside a guard at the near pump to combine magic defense and the pump shield. Engage the arbalist at the deep pump with melee magic to deny a reply. Secure the wheel first. The bypass is optional.'),
    outro:text('水退后露出铸模工的帐篷。他说是矿主借走了炉心，留下一张写着“还你一座桥”的字条。',
      'A die maker lived beneath the ice. The owner, he said, had borrowed the Heartfire and left a note. “I owe you a bridge.”'),
    home:[4,11],keep:[19,4],vets:[[3,9],[6,12]],recruits:[...forge,'archer','thornbow'],
    allies:[['ironwall',7,9],['runist',6,9],['miner',9,10],['archer',7,8],['smith',7,10],['miner',7,11,1],['ironwall',9,9,1],['cinderseer',8,11,1]],
    enemy:[['infantry',13,5],['rider',15,9],['mage',15,5],['archer',11,5],['miner',15,7,1],['boltguard',14,6,1]],
    guards:[['archer',16,8],['smith',16,6,1]],ambush:[[5,[['ironwall',8,6,1],['miner',9,6,1]]],[7,[['rider',11,11],['archer',13,11]],null,3]],
    posts:[[10,7,0,'水轮村','Wheel village'],[9,10,1,'近泵','Near pump'],[14,8,1,'深泵','Deep pump'],[16,9,0,'旁通村','Bypass']],
    gates:[['cave',[6,10],[6,11]],['cave',[17,7],[17,6]]],
    villages:[[10,7],[16,9],[5,6],[19,10],[12,6,1]],fragments:[[8,7],[10,9,1],[14,7,1]],vault:['aurora',12,8,1],
    goods:[['cloak',9,8],['boots',5,10],['bell',8,10,1],['prism',10,10,1]],
    plan:[({patch,line,road})=>{
      patch('h',3,[8,7],[15,9]);patch('m',2,[0,0],[22,15]);patch('f',2,[4,5],[18,12],[15,3])
      line('w',1,[11,0],[12,8],[11,15]);road([4,11],[10,7],[16,9],[19,4]);road([5,6],[10,7],[13,5],[19,4])
      road([6,10],[11,11],[16,9],[17,7]);patch('h',1,[9,7],[8,9],[15,9]);patch('.',0,[13,5],[11,5],[13,11],[11,11])
    },({line,patch})=>{
      line('h',1,[6,11],[9,10],[14,8],[17,6]);line('.',1,[9,10],[8,6],[12,6],[17,6])
      line('w',0,[10,7],[13,7]);patch('h',1,[9,10],[14,8],[16,6]);patch('h',0,[12,8],[9,6],[15,7],[14,7],[12,9],[13,9])
    }]
  })

  // VI. A deep mine and a watermill solve different bottlenecks. The
  // charter requires an actual forge upgrade and a defended bridgehead.
  draw({
    theme:'ember',title:text('一座桥的价钱','The Price of a Bridge'),speaker:'smith',
    w:32,h:20,limit:21,hardLimit:17,fieldCap:13,enemyLimit:11,gold:[38,18],works:true,defendKeep:true,
    motif:text('重铸断桥','Recast the span'),
    goal:text('21 回合内守住主堡，锻坊升到二级，铸出 6 段桥梁。每轮敌方行动后，每座有守备的我方桥头村用 3 石料和 2 金属铸一段。三墩全归敌方累计两轮即败。',
      'Guard the keep, upgrade the forge to tier II and cast six spans by round 21. After the enemy acts, each fortified pier you hold spends 3 stone and 2 metal for one span. Lose if the enemy holds all three for two rounds total.'),
    fail:text('三座桥墩全落在敌人手里两轮，水闸被拆掉了。至少守住一处。','The enemy held all three piers for two rounds and broke the sluice. Deny them at least one.'),
    story:text('河上没有桥，只有三截断墩。铸模工画了一条绕山的长路，走完它，证人们早就走散了。铜砧把长路图翻过来，开始画新桥。',
      'Three piers broke the river. The detour would take so long that every witness would be gone. Torin turned the route map over and drew a new bridge.'),
    tip:text('单保一座桥头也能铸完六段。采石场可升深层矿井，助你补铁。锻坊任一升级路线都有效。守住已建木栅的村，别让守备归零。',
      'One fortified village can cast all six. A deep mine produces metal. Both forge branches work. Protect palisades from a change of ownership.'),
    routes:text('西北有林场，西南有石场，第一处铁矿在山腰。桥头之外的两条山道是敌军的迂回路线。第 5 回合前在南桥头建好哨楼，能截住南路两批伏兵。',
      'Timber is northwest, stone southwest and iron on the ridge. Enemy columns use both mountain detours. Fortify the south pier before round 5 to cut off two waves from the south.'),
    outro:text('桥板冷却时显出一个小手印。铸模工认得它。那是失踪矿童小钉在模具上留下的记号。',
      'Cooling iron revealed a tiny palm print. The die maker recognized the mark of a missing apprentice named Rivet.'),
    home:[4,10],keep:[27,10],vets:[[4,7],[4,13]],recruits:[...forge,'archer','rider','thornbow'],enemies:['miner','archer','mage','rider'],
    allies:[['miner',7,7],['miner',7,13],['ironwall',9,10],['runist',8,9],['smith',9,11],['archer',7,10],['ironwall',8,13]],
    enemy:[['ironwall',16,5],['archer',18,6],['rider',21,12],['runist',18,14],['miner',14,13],['infantry',16,10],['rider',10,4]],
    guards:[['archer',21,9],['mage',21,11]],ambush:[[4,[['rider',6,3],['infantry',8,4]]],[5,[['stag',4,15],['thornbow',5,14]],null,2],[7,[['miner',9,17],['archer',10,16]],null,2],[10,[['runist',16,6],['falcon',17,7]],null,0],[13,[['mage',8,16],['ironwall',9,16]]]],
    posts:[[13,6,0,'上游墩','Upper pier'],[15,10,0,'中流墩','Center pier'],[13,14,0,'下游墩','Lower pier']],
    villages:[[13,6],[15,10],[13,14],[20,5],[20,15],[6,5],[7,15]],
    fragments:[[10,7],[15,11],[17,15]],vault:['crown',16,8],
    goods:[['prism',9,9],['bell',10,10],['boots',8,12],['cloak',12,14],['purse',8,7]],
    deposits:[['wood',9,6],['stone',9,14],['metal',11,10],['stone',14,7],['metal',15,14],['crystal',21,6],['gem',19,13],['wood',24,7],['stone',24,13]],
    wards:[ward('node',[15,14],'slagboar',{gold:25,attack:21,buildings:3}),ward('fragment',[17,15],'mistlynx',{promoted:1,hp:90})],
    plan:[({fill,line,patch,road})=>{
      fill('h');patch('.',4,[4,10],[27,10]);patch('m',2,[0,0],[31,19],[31,0],[0,19]);patch('f',2,[9,6],[24,7],[20,15])
      line('w',1,[17,0],[15,5],[17,11],[15,16],[17,19]);road([4,10],[13,6],[20,5],[27,10],[20,15],[13,14],[4,10])
      road([4,10],[15,10],[27,10]);road([6,5],[8,4],[14,2],[21,4],[27,10]);road([7,15],[9,17],[18,17],[24,13])
      patch('h',1,[13,6],[15,10],[13,14],[11,10]);patch('h',0,[14,7],[15,14],[17,15],[16,8],[15,11],[16,6],[10,7])
    }]
  })

  // VII. The pins require three forces in an equilateral triangle.
  // Two disjoint triangles exist around each pin.
  draw({
    theme:'moonwood',title:text('把门往里推','Push Inward'),speaker:'ironwall',
    w:19,h:17,limit:13,hardLimit:10,fieldCap:9,enemyLimit:8,gold:[29,8],
    motif:text('三角夹钳','Triangle clamps'),
    goal:text('13 回合内拔出三颗门钉。每颗钉周围六格，友军隔一格站一队，组成三角形守到敌方行动结束即可拔出。无须站在钉上。',
      'Extract three pins by round 13. Form a triangle on three alternating neighbors of a pin and hold through an enemy turn. The center hex need not be occupied.'),
    story:text('小钉把桥上的记号刻进了林中一扇门。门后有人敲了三下。再砸下去，门会连同身后的矿童一起倒下。',
      'Rivet’s mark appeared on a door in the woods. Three taps sounded from the other side. One more hammer blow might bring it down on the children.'),
    tip:text('上方、左下、右下可成一组。若有敌人挡路，改用下方、左上、右上。拔出一钉，援军就少一路。',
      'Use north, southwest and southeast, or the opposite three if blocked. Each pin seals one route for enemy reserves.'),
    routes:text('未拔的门钉旁，同一组三角上的两队守丘，受普攻 −30%。让盾卫先占南面两钉的北角，矿工和术士补位。门楣钉西南有守宝兽，可让炉心祭师守正南，另两队绕开它。',
      'Two allies on hills in the same triangle take 30% less strike damage until the pin is extracted. Post guards north of the two southern pins and fill in with miners and casters. At the lintel, put the Kiln Cantor due south to form the triangle that skirts the vault guardian.'),
    outro:text('小钉将一个滚烫的旧钥匙柄塞进铜砧手里。“老师带走的东西比炉心还烫。他说，别让他们点火。”',
      'Rivet pressed a hot key into Torin’s palm. “What my master took was hotter than the Heartfire. He said to stop them lighting it.”'),
    home:[9,14],keep:[9,2],vets:[[7,14],[11,14]],
    allies:[['miner',5,12],['ironwall',6,11],['miner',13,12],['ironwall',12,11],['runist',9,11],['cinderseer',9,12]],
    enemy:[['groveblade',5,7],['briarbow',7,6],['infantry',11,5],['groveblade',13,7],['mage',9,7]],
    ambush:[[4,[['infantry',4,11],['archer',3,8]],null,0],[5,[['stag',14,11],['mage',15,9]],null,1],[8,[['ironwall',7,5],['runist',11,6]],null,2]],
    posts:[[5,9,0,'西钉','West pin'],[13,9,0,'东钉','East pin'],[9,6,0,'门楣钉','Lintel pin']],
    villages:[[9,9],[3,5],[15,5]],fragments:[[5,8],[13,8],[9,8]],vault:['phoenix',8,7],
    goods:[['bell',6,10],['cloak',12,10],['prism',8,10],['boots',10,10]],
    plan:[({fill,patch,line,road})=>{
      fill('f');patch('m',2,[0,0],[18,0],[0,16],[18,16]);line('.',1,[5,9],[9,14],[13,9],[9,2],[5,9])
      road([9,14],[9,6],[9,2]);patch('h',1,[5,9],[13,9],[9,6]);patch('h',0,[6,10],[12,10],[8,10],[10,10],[7,6],[11,6],[6,11],[12,11],[9,8])
      line('m',0,[7,7],[7,9]);line('m',0,[11,7],[11,9])
    }]
  })

  // VIII. A short route across a lava spill is risky with the hot key.
  // Cooling it first costs a detour but removes the health threshold.
  draw({
    theme:'violet',title:text('滚烫的钥匙','Too Hot to Hold'),speaker:'smith',
    w:24,h:17,limit:17,hardLimit:14,fieldCap:11,enemyLimit:9,gold:[33,14],
    motif:text('负火开锁','Carry the heat'),
    goal:text('17 回合内从地表①取钥匙，带到地下③。收兵时钥匙若仍在架上，山丘和主堡外的我军各受灼伤 9 点。拿走后仅灼伤携带者 9 点，最低剩 1 点。须有 24 生命开锁，在地下②淬冷可解除灼伤和限制。',
      'Take the key from 1 above to 3 below by round 17. At friendly turn end a racked key burns all allies off hills and keeps for 9 HP. Carried hot it burns just the bearer for 9, leaving at least 1 HP. Opening requires 24 HP. Quench at 2 to remove both effects.'),
    story:text('钥匙越靠近旧矿井就越烫。矿童说，近路只有一座岩桥，冰泉却在反方向。谁来拿钥匙，队伍便要跟着谁走。',
      'The closer they came to the mine, the hotter the key grew. A narrow rock span led straight to the lock. The spring lay the other way.'),
    tip:text('钥匙在架上时，敌方地表普攻借火 +45%。拿走钥匙后，热钥匙反过来强化携带者和相邻队友的克制普攻 +40%。带药走近路可保留火力，去冰泉保命会失去加成。携带者阵亡钥匙回架。',
      'While the key is on its rack, enemy surface strikes gain 45%. Take it hot to give its carrier and adjacent allies +40% on favorable matchups. Cool it for safety or carry a tonic to keep the fire. Death returns it to the rack.'),
    routes:text('持钥者下井向南能在冰泉淬冷，向东可走岩桥近路。让炉心祭师携铃守西桥头，等伏兵贴近再借热钥匙烧穿重甲。东面井口后方另有伏兵。',
      'Turn south underground to quench the key or head east onto the rock span. Keep a bell-bearing Kiln Cantor at the west end. Let armored enemies close in before using the hot key to amplify melee magic. Watch the rear of the eastern shaft.'),
    outro:text('石门后全是已经熄灭的炉心。账册写着“每烧一颗，山脚沉一寸”。最后一页盖着三位行首的印。',
      'Rows of dead Heartfires lined the chamber. “For each one burned, the valley sinks an inch.” The guildmasters had signed the last page.'),
    home:[4,5],keep:[20,11],vets:[[3,7],[6,4]],recruits:[...forge,'archer','priest'],
    allies:[['ironwall',7,6],['miner',6,7],['smith',7,5],['archer',8,4],['miner',9,8,1],['runist',10,9,1],['cinderseer',9,10,1]],
    enemy:[['rider',13,6],['archer',14,8],['miner',17,8,1],['boltguard',15,9,1],['runist',15,7,1],['mage',12,5]],
    guards:[['ironwall',18,8,1],['archer',17,9,1]],ambush:[[5,[['miner',18,5,1],['smith',19,5,1]]],[7,[['rider',10,5],['mage',12,6]]]],
    posts:[[8,6,0,'钥匙架','Key rack'],[8,13,1,'冷泉','Spring'],[19,8,1,'灰库门','Ash vault']],
    gates:[['cave',[9,7],[8,8]],['cave',[17,10],[18,6]]],
    villages:[[10,4],[13,10],[16,12],[11,9,1],[16,8,1]],
    fragments:[[8,5],[9,12,1],[14,9,1]],vault:['phoenix',12,9,1],
    goods:[['potion',7,7],['boots',8,7],['bell',10,10,1],['prism',11,8,1],['elixir',10,12,1]],
    plan:[({patch,line,road})=>{
      patch('h',4,[7,5],[16,11]);patch('f',2,[8,11],[14,6],[18,7]);patch('m',2,[0,16],[23,0])
      line('m',1,[12,0],[12,3]);line('m',1,[10,10],[10,16]);road([4,5],[9,7],[13,10],[17,10],[20,11])
      road([10,4],[12,5],[13,10]);patch('h',0,[8,4],[8,6],[7,7],[9,6])
    },({line,patch,road})=>{
      line('h',1,[8,8],[19,8],[18,5]);line('.',1,[8,8],[8,13],[12,12],[15,9]);line('w',1,[13,7],[13,10])
      road([9,8],[16,8]);patch('h',1,[10,9],[17,8],[18,6]);patch('.',0,[9,12],[10,12],[14,9],[12,9],[15,7]);patch('h',0,[11,9],[11,8],[15,8])
    }]
  })

  // IX. Three independent commitments. A player can spend money, invest
  // in a durable foothold, or take a longer route into hostile territory.
  draw({
    theme:'tide',title:text('行会只要两票','Two Votes Are Enough'),speaker:'miner',
    w:33,h:21,limit:21,hardLimit:17,fieldCap:13,enemyLimit:11,gold:[42,18],works:true,defendKeep:true,
    motif:text('行会表决','Guild vote'),
    goal:text('21 回合内守住主堡，取得任意两票，再连续两轮控制④议事厅。敌军行动后，控制①并建二级防御得工会票，控制②且持有 24 金自动捐款得商会票，控制敌后③两轮得矿会票。零票时若三会同时被敌控制即败。',
      'Defend home, secure any two votes and hold hall 4 for two consecutive rounds by round 21. After the enemy acts, fortify 1 to II, pay 24 gold automatically at 2, or hold 3 for two consecutive rounds. With no votes you lose if the enemy controls all three guilds.'),
    fail:text('三位行首一致反对。先保住一侧港口，争取一位行首倒向你。','All three guilds vetoed you. Hold a port until you gain your first supporter.'),
    story:text('三位行首当年签了空白纸。如今工匠想要城墙，商人想要赔款，矿工想拿回码头。小钉小声提醒，只要两票就能拆封总账。',
      'Three guildmasters had signed blank paper. Smiths wanted walls, traders compensation, miners their wharf back. Rivet whispered that two votes would unseal the ledger.'),
    tip:text('每人只投一次，已获的票不会失去。商会拿走的 24 金原可招兵。若不打算付钱，别提前占②。议事厅须在敌人行动后仍挂我旗。',
      'Votes are permanent. The traders take money meant for recruits. Stay off 2 to avoid paying. Fly your flag over the hall through the enemy turn.'),
    routes:text('厅旁三格内有行会弩阵。零票时敌方普攻 +55%。工会票使我军在山丘、桥面受普攻 −30%，商会票使装备道具的我军普攻 +30%，矿会票使我军夹击额外 +50%。',
      'Guild batteries cover three hexes around the hall. Without votes, enemy strikes gain 55%. Smiths cut incoming strikes on hills and bridges by 30%. Traders give equipped allies +30% strike damage. Miners add 50% to pincers.'),
    outro:text('最后一笔支出买了二十面铜镜。收货人是铸炉总监黑砾。账页刚翻过来，山头亮起了火光。',
      'The last entry paid for twenty copper mirrors, delivered to Master Cinder. As the page turned, the ridge flared.'),
    home:[16,17],keep:[16,3],vets:[[14,17],[18,17]],recruits:[...forge,'archer','rider','falcon'],enemies:['mage','ironwall','archer','rider'],
    allies:[['ironwall',12,14],['miner',10,14],['smith',13,15],['miner',22,14],['runist',20,14],['archer',17,14],['rider',19,15],['ironwall',15,14]],
    enemy:[['rider',9,8],['archer',11,7],['infantry',16,9],['runist',15,8],['infantry',22,8],['rider',23,10],['archer',25,7],['ironwall',24,5]],
    guards:[['mage',17,7],['infantry',24,6]],ambush:[[5,[['stag',6,15],['thornbow',5,13]],null,0],[6,[['rider',26,15],['archer',28,14]],null,1],[9,[['ironwall',12,9],['mage',11,10]]],[12,[['falcon',18,12],['gryphon',16,12]]]],
    posts:[[8,12,0,'工会堡','Smiths'],[24,12,0,'商会埠','Traders'],[25,5,0,'矿工码头','Miners'],[16,9,0,'议事厅','Guildhall']],
    villages:[[8,12],[24,12],[25,5],[16,9],[8,5],[16,14],[27,17]],
    fragments:[[9,12],[20,13],[25,8]],vault:['hourglass',21,10],
    goods:[['boots',21,14],['bell',12,13],['purse',23,13],['cloak',10,13],['prism',18,13]],
    deposits:[['wood',9,14],['stone',10,15],['metal',12,12],['gem',23,15],['crystal',27,9],['wood',18,5],['stone',13,4]],
    wards:[ward('fragment',[25,8],'stormrook',{equipped:1,attack:24,gold:15})],
    plan:[({patch,line,road})=>{
      patch('h',3,[9,11],[23,10],[16,8]);patch('m',3,[0,0],[32,0],[32,20],[0,20]);patch('f',2,[9,14],[24,15],[19,4])
      line('w',2,[0,9],[16,10],[32,9]);patch('w',4,[16,10]);patch('.',2,[16,9])
      road([8,5],[8,12],[16,17],[24,12],[25,5],[16,3],[8,5]);road([16,17],[16,9],[16,3]);road([24,12],[27,9],[25,5]);road([8,12],[11,10],[12,9],[12,7]);road([22,8],[22,6])
      patch('h',1,[8,12],[24,12],[25,5],[16,9]);patch('h',0,[12,12],[20,13],[11,7],[27,9],[12,9],[11,10],[21,10],[25,8],[18,13])
    }]
  })

  // X. A line-of-sight network. A marked lookout is a convenient bend in
  // the line but is not mandatory. The center needles block straight rays.
  draw({
    theme:'zephyr',title:text('借我一面镜子','One More Mirror'),speaker:'runist',
    w:24,h:17,limit:15,hardLimit:12,fieldCap:12,enemyLimit:9,gold:[32,12],
    motif:text('山谷传光','Mirror chain'),
    goal:text('15 回合内让友军站住①和②，以相隔最多 4 格、视线连通的友军链把两地相连。连续两轮守到敌方行动结束。③④只是推荐转角。',
      'By round 15, staff 1 and 2 and link them with allies up to four hexes apart in clear sight. Keep the chain through two consecutive enemy turns. Corners 3 and 4 are optional.'),
    story:text('每一面铜镜都把炉火反射到深谷。山崩堵住了传令人的路。铜砧打算用黑砾自己的镜子，向谷底打出停炉的信号。',
      'Cinder’s mirrors sent furnace light into the gorge. A landslide blocked the messengers. Torin would send the stop signal with Cinder’s own mirrors.'),
    tip:text('以队伍为节点传光，山峰挡光，林地和水面不挡。靠得近一点，前排倒下后还可能有另一条光路。断线后重新计两轮。',
      'Units relay light. Peaks block sight, woods and water do not. Spare mirrors can bridge a casualty. A broken chain resets the two watches.'),
    routes:text('北线的③④两处山脊会遭飞弓射击。也可绕南湖，从三座石岛接光。让东岸砦弩卫与接力队相距两格内，既能护空，又能截击第 4 回合的狮鹫。',
      'A Sailbow can target the northern ridges at ③ and ④. Alternatively relay the beam across the three stone islands in the southern lake. Keep the eastern Rampart Arbalist within two hexes of a relay to cover it against flyers and intercept the round-four Gryphon.'),
    outro:text('谷底闪了三下，紧接着又闪了三下。回应来自一座早就封死的矿镇。炉工们还活着。',
      'Three flashes rose from below, then three more. They came from a mining town sealed years ago. Its furnace crews were alive.'),
    home:[4,13],keep:[12,2],vets:[[3,11],[6,13]],recruits:[...forge,'falcon','archer','sunwing'],
    allies:[['ironwall',7,9],['miner',6,10],['runist',8,9],['smith',9,10],['falcon',12,12],['miner',16,10],['ironwall',17,10],['boltguard',18,12]],
    enemy:[['rider',6,4],['archer',11,5],['infantry',13,5],['mage',16,5],['rider',18,5],['skybow',13,7]],
    ambush:[[4,[['gryphon',19,7],['falcon',20,8]]],[6,[['stag',5,8],['thornbow',4,7]]],[9,[['mage',14,5],['infantry',15,6]]]],
    posts:[[6,11,0,'第一面镜','Source'],[18,11,0,'谷口镜','Receiver'],[9,7,0,'西折角','West bend'],[15,7,0,'东折角','East bend']],
    villages:[[6,6],[18,6],[11,13],[18,14]],fragments:[[8,8],[12,7],[16,8]],vault:['aurora',12,6],
    goods:[['cloak',12,8],['boots',7,10],['prism',10,7],['bell',16,9]],
    plan:[({patch,line,road})=>{
      patch('m',2,[0,0],[23,16],[0,16],[23,0]);patch('h',4,[8,8],[16,8]);patch('f',2,[5,5],[18,5],[20,13])
      patch('w',3,[12,12]);line('m',0,[10,9],[14,9]);line('m',0,[11,10],[13,10])
      road([4,13],[6,11],[9,7],[15,7],[18,11],[18,14]);road([6,11],[6,6],[12,2],[18,6],[18,11])
      road([6,13],[11,13],[18,14]);road([12,12],[12,14]);patch('h',1,[6,11],[9,7],[15,7],[18,11])
      patch('h',0,[12,7],[12,8],[12,6],[12,12],[9,10],[16,9],[9,12],[15,12],[16,11],[17,12])
    }]
  })

  // XI. Holding the town and staffing the winch prevents a siege.
  // Buying the second cage increases throughput at the cost of timber.
  draw({
    theme:'dusk',title:text('最后一班升降机','Last Cage to the Surface'),speaker:'ironwall',
    w:31,h:20,limit:22,hardLimit:18,fieldCap:14,enemyLimit:11,gold:[42,19],works:true,defendKeep:true,
    motif:text('矿镇撤离','Raise the cage'),
    goal:text('22 回合内守住主堡，接出 6 批炉工。控制地下①且地表②有友军时，每轮花 2 木接 1 批。加固③可再花 2 木多接 1 批。轮末①②任一处失守就结一层冰，累计五层即败。',
      'Defend home and raise six crews by round 22. Hold 1 below and staff 2 above to raise one crew for 2 wood per round. Fortify 3 for a second at the same cost. Each round ending without both 1 and 2 adds one layer of ice. Five layers break the lift.'),
    fail:text('绞索上结了五层冰，升降机卡死了。把队伍分成两组，夺取井下①时别让地表②空着。','Five layers of ice jammed the lift. Split the crew so someone can staff 2 while you take 1 below.'),
    story:text('升降机只能再撑一晚。小钉认出井下的灯语，守镇的人并没有死。他们交替烧掉屋梁和门板，把最后一座炉子冻在石头里。',
      'The lift had one night left. Rivet read the flash code. The crew below had burned beams and doors in turns to keep one final furnace encased in stone.'),
    tip:text('井下①只需保住村旗，地表②必须有人拉索。两处都守住就不会结新冰，即使暂时缺木。③建一级木栅就能加开一班，最后一批只花 2 木。',
      'Keep your flag at 1 and leave an operator at 2 to stop ice forming, even when short on wood. A palisade at 3 doubles lift speed. The last crew needs just 2 wood.'),
    routes:text('地表砦弩卫登丘，隔两格掩护绞索台，赶在第 4 回合前截断密道。井下留铁匠和佩铃者，第 5 回合守后路。林场不能断材，第 8 回合还有敌军偷袭主堡。',
      'Use the Rampart Arbalist on a surface hill within two hexes of the winch. Hold it before round 4 to close the tunnel. Leave a smith and a Bell bearer below against the round-five pursuit. Keep the logging camp supplied and defend the keep on round 8.'),
    outro:text('最后一批人里站着三指的老矿主。原来他偷走炉心，是为了不让黑砾引爆矿镇。可黑砾已运走了两块点火石。',
      'The three-fingered owner rode the last cage. He had stolen the Heartfire to save the town from Cinder, who had already taken two ignition stones.'),
    home:[5,14],keep:[25,5],vets:[[3,13],[7,16]],recruits:[...forge,'archer','stag','thornbow'],enemies:['archer','mage','rider','miner'],
    allies:[['ironwall',9,12],['miner',7,11],['smith',9,13],['runist',8,12],['boltguard',11,13],['miner',10,11,1],['ironwall',11,11,1],['smith',10,12,1],['runist',12,12,1]],
    enemy:[['wispwing',14,6],['archer',16,7],['groveblade',18,10],['infantry',20,10],['mage',16,5],['infantry',14,10,1],['runist',17,10,1],['archer',16,8,1]],
    guards:[['archer',19,8],['miner',18,8,1]],
    posts:[[14,10,1,'炉工镇','Furnace town'],[13,10,0,'绞索台','Winch'],[18,11,0,'副井村','Spare cage']],
    ambush:[[4,[['groveblade',6,12],['archer',7,13],['mage',5,11]],null,1],[5,[['miner',16,13,1],['smith',17,13,1]]],[8,[['rider',7,8],['mage',6,9],['outrider',8,8]]],[10,[['ironwall',21,12],['runist',20,13]],null,2],[12,[['ironwall',16,9,1],['runist',15,8,1]]]],
    gates:[['cave',[8,14],[9,12]],['cave',[21,8],[20,7]]],villages:[[14,10,1],[18,11],[11,7],[9,16],[23,14],[18,6,1]],
    fragments:[[10,13],[14,12,1],[18,9,1]],vault:['crown',15,11,1],
    goods:[['boots',8,13],['bell',12,11,1],['cloak',13,11,1],['prism',11,10],['purse',9,11]],
    deposits:[['wood',8,10],['stone',9,15],['metal',11,12,1],['crystal',17,9,1],['gem',19,12],['wood',21,6],['stone',24,8]],
    wards:[ward('node',[17,9,1],'shardling',{attack:22,promoted:1,hp:80})],
    plan:[({patch,line,road})=>{
      patch('f',3,[8,10],[20,12],[23,4]);patch('h',4,[14,10],[9,14]);patch('m',2,[0,0],[0,19],[30,19],[30,0])
      line('w',1,[0,4],[10,5],[18,8],[29,14]);road([5,14],[13,10],[18,11],[21,8],[25,5]);road([5,14],[11,7],[14,6],[25,5])
      patch('h',1,[13,10],[18,11],[11,10]);patch('f',0,[8,10],[21,6]);patch('h',0,[16,7],[16,5],[20,10],[24,8],[19,8],[8,8],[12,11],[11,11])
    },({line,patch})=>{
      line('h',2,[9,12],[14,10],[20,7]);line('.',1,[14,10],[16,13],[18,13],[20,7])
      patch('h',1,[16,8],[18,6],[18,9]);patch('h',0,[11,12],[17,9],[14,12],[15,11])
    }]
  })

  // XII. Each stone can be snuffed on a different turn. The two
  // finishing parties need one adjacent dwarf on the local anvil.
  draw({
    theme:'eclipse',title:text('最后一寸山河','One Last Inch'),speaker:'smith',
    w:35,h:22,limit:26,hardLimit:22,fieldCap:16,enemyLimit:12,gold:[46,24],works:true,defendKeep:true,court:true,
    motif:text('熄石封炉','Seal the furnace'),
    goal:text('26 回合内守住主堡，熄灭地表①和地下②的点火石，击败③黑砾。敌方行动后，点火石上有矮人且有相邻矮人时，自动消耗 2 金属与 1 水晶熄灭该石。',
      'Defend home, snuff stone 1 above and stone 2 below, and defeat Cinder at 3 by round 26. After an enemy turn a dwarf on a stone with an adjacent dwarf spends 2 metal and 1 crystal to snuff it.'),
    story:text('黑砾把点火石埋在同一根山柱的上下两头，自己躲在王庭里。铜砧听见小钉数着锤声。第三下之前，要给这座山留住最后一寸。',
      'Cinder buried a stone at either end of one pillar, then retreated to his court. Rivet counted strokes under his breath. Before the last one fell they had to save the final inch.'),
    tip:text('点火石引来援军，同轮优先支付地表。黑砾的门盾使来自西侧的普攻 −45%。从正北、正南或东侧绕开它。若贴身两面夹击，门盾失效，矮人主攻还会砸出额外 45% 伤害。',
      'Stones call reinforcements. Pay for the surface first. Cinder’s shield cuts strikes from the west by 45%. Approach from north, south or east. Melee pincers bypass the shield, with an extra 45% damage for a dwarf leading the pincer.'),
    routes:text('西井旁有铁矿，地底有第二座。井下远程先上岩脊，地面盾阵护住北翼。底层结束后从东井出现在王庭侧面。第 8 回合留人守南路。',
      'Mine iron by the west shaft or below. Take the underground ridge while shield pairs cover the northern flank. Emerge by the court through the east shaft. Guard the southern road on turn 8.'),
    outro:text('铜砧把炉心放回库里，把钥匙交给了小钉。门上没有再贴蜡封。第二天清晨，三十户人家在新桥上排开长桌，山一点也没矮。',
      'Torin put the Heartfire back and handed Rivet the key. They left the vault unsealed. In the morning thirty families shared a table on the bridge. The mountain stood as tall as ever.'),
    home:[5,14],keep:[29,6],vets:[[3,12],[6,17]],recruits:[...forge,'archer','thornbow','mage','stag','falcon'],enemies:['archer','ironwall','mage','rider','runist'],
    allies:[['miner',9,11],['ironwall',10,10],['runist',8,10],['smith',8,11],['miner',9,14],['archer',10,13],['ironwall',10,12,1],['miner',11,13,1],['smith',9,13,1],['runist',10,14,1]],
    enemy:[['rider',15,7],['runist',17,6],['archer',18,8],['ironwall',19,13],['groveblade',17,15],['falcon',21,12],['miner',15,12,1],['runist',18,11,1],['ironwall',18,13,1]],
    guards:[['archer',26,7],['mage',27,8],['ironwall',28,9],['smith',16,9],['archer',19,12,1]],
    posts:[[14,8,0,'山巅石','Summit stone'],[16,12,1,'山根石','Root stone'],[29,6,0,'黑砾王庭','Cinder’s court']],
    ambush:[[5,[['rider',13,5],['infantry',15,6]],null,0],[6,[['ironwall',13,10,1],['runist',15,9,1]],null,1],[8,[['rider',10,17],['archer',9,17],['mage',11,17]]],
      [11,[['falcon',14,7],['mage',12,6]],null,0],[13,[['runist',15,10,1],['miner',16,9,1]],null,1],[16,[['stag',21,15],['thornbow',22,14]]]],
    villages:[[9,8],[13,15],[17,5],[22,14],[25,6],[13,13,1],[22,10,1]],
    gates:[['cave',[8,15],[8,14]],['cave',[25,9],[24,9]]],
    fragments:[[12,8],[13,11,1],[20,12,1]],vault:['crown',21,10,1],
    goods:[['bell',10,11],['prism',11,10],['cloak',13,8],['boots',9,15],['purse',10,15],['prism',11,12,1],['bell',12,13,1]],
    deposits:[['wood',9,12],['stone',8,16],['metal',11,14],['metal',12,12,1],['crystal',14,14,1],['gem',19,14],['stone',25,7],['wood',26,4]],
    wards:[ward('fragment',[20,12,1],'slagboar',{gold:20,promoted:1,attack:24}),ward('node',[19,14],'mistlynx',{hp:85,villages:2,equipped:1})],
    plan:[({fill,patch,line,road})=>{
      fill('h');patch('.',4,[5,14],[29,6],[19,14]);patch('f',2,[9,12],[20,6],[23,15],[26,4]);patch('m',3,[0,0],[34,21],[34,0],[0,21])
      line('m',1,[18,0],[19,5]);line('m',1,[17,9],[21,11]);line('w',1,[13,21],[18,16],[26,12],[34,14])
      road([5,14],[9,8],[14,8],[17,5],[25,6],[29,6]);road([5,14],[13,15],[22,14],[25,9],[29,6]);road([14,8],[13,15]);road([22,14],[21,15],[24,17]);road([23,15],[24,17],[26,14],[27,14])
      patch('h',1,[14,8],[16,9],[11,10]);patch('h',0,[19,14],[21,12],[19,13],[17,15],[25,7],[9,17],[11,14],[8,16])
    },({line,patch,road})=>{
      line('h',2,[8,14],[16,12],[24,9]);line('.',1,[13,12],[15,9],[22,9]);line('w',0,[15,13],[21,12])
      road([12,13],[18,13],[22,10]);patch('h',1,[16,12],[19,12],[15,10]);patch('h',0,[14,14],[20,12],[21,10],[18,11],[16,9])
    }]
  })


  const shape=i=>[
    {formed:0},{weights:0},{dial:1,opened:0},{station:0,missed:0},
    {water:0},{spans:0,breach:0},{pins:0},{carrier:0,cold:0,opened:0},
    {votes:0,watch:0,sealed:0},{light:0},{saved:0,lost:0},{stones:0}
  ][i]
  const init=s=>{s.quest=shape(s.chapter)}
  const marks=s=>M.mapOf(s).landmarks
  const ours=(s,p)=>s.units.find(u=>!u.side&&!M.distance(u,p))
  const at=(s,i)=>ours(s,marks(s)[i])
  const owner=(s,i)=>s.villages[M.villageKey(marks(s)[i])]
  const held=(s,i)=>owner(s,i)===0
  const fort=(s,i)=>held(s,i)?M.fortLevel(s,marks(s)[i]):0
  const flag=(n,i)=>!!(n&(1<<i))
  const count=n=>Number(flag(n,0))+Number(flag(n,1))+Number(flag(n,2))
  const dwarf=u=>u&&!u.side&&M.clanOf(u)===3
  const pair=(s,i)=>!!dwarf(at(s,i))&&s.units.some(u=>dwarf(u)&&M.distance(u,marks(s)[i])===1)
  const crew=s=>s.units.find(u=>u.id===s.quest.carrier&&!u.side)
  const defeated=s=>!s.units.some(u=>u.type==='leader'&&u.side)
  const ready=s=>M.economy.has(s,0,'forge',0,2)
  const dial=(x,i)=>[x+3,2*x,x+11][i]%13
  const ring=p=>M.neighbors(p.x,p.y,p.z)
  const axes=p=>{
    const n=ring(p)
    return [[n[0],n[2],n[4]],[n[1],n[3],n[5]]]
  }
  const clamp=(s,i)=>axes(marks(s)[i]).some(a=>a.every(p=>ours(s,p)))
  const plates=s=>[0,1,2,3].filter(i=>at(s,i))
  const mass=idx=>idx.reduce((sum,i)=>sum+[2,3,5,4][i],0)
  // Only peaks interrupt the signal. Spares are allowed, so use reachability
  // rather than requiring a particular route or the two suggested lookouts.
  function chain(s,mirror=relayMirror(s)){
    const first=at(s,0),last=at(s,1)
    if(!first||!last)return false
    const reach=new Set([first])
    for(const p of reach)for(const u of s.units){
      const range=u===mirror||p===mirror?6:4
      if(u.side||reach.has(u)||M.distance(u,p)>range||!M.sight(s,p,u))continue
      if(u===last)return true
      reach.add(u)
    }
    return false
  }
  function done(s,i){
    const q=s.quest
    switch(s.chapter){
      case 0:return pair(s,i)
      case 1:return flag(q.weights,i%2)
      case 2:return i===3?!!q.opened:q.dial===6
      case 3:return i<q.station
      case 4:return i===0||i===3?held(s,i):!!at(s,i)
      case 5:return !!fort(s,i)
      case 6:return flag(q.pins,i)
      case 7:return i===0?!!q.carrier:i===1?!!q.cold:!!q.opened
      case 8:return i===3?held(s,i):flag(q.votes,i)
      case 9:return !!at(s,i)
      case 10:return i===0?held(s,i):i===1?!!at(s,i):!!fort(s,i)
      case 11:return i===2?defeated(s):flag(q.stones,i)
    }
  }
  function progress(s){
    const q=s.quest
    const [current,required]=[
      ()=>[q.formed,2],
      ()=>[count(q.weights),2],()=>[Number(q.dial===6)+q.opened,2],()=>[q.station,5],
      ()=>[q.water,12],()=>[q.spans,6],()=>[count(q.pins),3],()=>[Number(!!q.carrier)+q.opened,2],
      ()=>[Math.min(2,count(q.votes))+q.sealed,4],()=>[q.light,2],
      ()=>[q.saved,6],()=>[count(q.stones)+Number(defeated(s)),3]
    ][s.chapter]()
    return {current,required}
  }
  function turn(s,events){
    const q=s.quest,stock=M.ecoStock(s,0)
    const say=(zh,en)=>M.bookReport(events,zh,en)
    switch(s.chapter){
      case 0:
        q.formed=pair(s,0)&&pair(s,1)?q.formed+1:0
        if(q.formed)say('双砧合击 '+q.formed+'/2','Twin strikes '+q.formed+'/2')
        break
      case 1:{
        const idx=plates(s)
        if(idx.length===2&&mass(idx)===7){
          const i=idx[0]
          if(!flag(q.weights,i)){
            q.weights|=1<<i
            say('验秤成功，记下新配法。','A new seven-pound combination recorded.')
          }else say('这对秤盘已验过。','Those two plates have already been checked.')
        }
        break
      }
      case 3:
        if(s.round>=2){
          if(railSignal(s)){
            q.station++
            s.pact.used=1
            M.pactReport(events,'雾爪猞猁听见暗号，矿车驶过空站②。','The lynx hears your signal. The cart passes empty stop ②.')
          }else if(at(s,q.station)){
            q.station++
            say('矿车通过第 '+q.station+' 站。','Cart cleared stop '+q.station+'.')
          }else{
            const rope=ring(marks(s)[q.station]).some(p=>ours(s,p))
            q.missed=Math.min(5,q.missed+(rope?1:2))
            say((rope?'拉绳缓刹 ':'空站急刹 ')+q.missed+'/5',(rope?'Rope brake ':'Hard brake ')+q.missed+'/5')
            if(q.missed===5)return ['lost','quest']
          }
        }
        break
      case 4:{
        const pumps=Number(!!at(s,1))+Number(!!at(s,2))
        if(held(s,0)&&pumps){
          const flow=2*pumps+Number(held(s,3))
          const extra=pumps===1&&inDuct(s)?Math.max(0,Math.min(2,12-q.water-flow)):0
          if(extra>0){
            s.pact.used+=extra
            M.pactReport(events,'青礁巨龟引流，额外排水 '+extra+' 格。','The turtle diverts the current. Extra drainage +'+extra+'.')
          }
          q.water=Math.min(12,q.water+flow+extra)
          say('已排水 '+q.water+'/12','Water drained '+q.water+'/12')
        }else if(pumps)say('水轮失守，水泵停转。','The wheel is lost. Pumps are stopped.')
        if(s.round===3&&q.water<4)return ['lost','quest']
        break
      }
      case 5:
        if([0,1,2].every(i=>owner(s,i)===1)){
          q.breach++
          say('三墩尽失 '+q.breach+'/2','Enemy monopoly '+q.breach+'/2')
          if(q.breach===2)return ['lost','quest']
        }
        if(ready(s))for(const i of [0,1,2])if(q.spans<6&&fort(s,i)){
          if(stock.stone<3||stock.metal<2){
            say('缺料，铸桥需 3 石料、2 金属。','Casting needs 3 stone and 2 metal.')
            break
          }
          stock.stone-=3
          stock.metal-=2
          q.spans++
          say('铸桥 '+q.spans+'/6','Spans cast '+q.spans+'/6')
        }
        break
      case 6:
        for(const i of [0,1,2])if(!flag(q.pins,i)&&clamp(s,i)){
          q.pins|=1<<i
          say('第 '+(i+1)+' 颗门钉脱落。','Pin '+(i+1)+' extracted.')
        }
        break
      case 8:{
        if(!q.votes&&[0,1,2].every(i=>owner(s,i)===1))return ['lost','quest']
        if(!flag(q.votes,2)&&count(q.votes)<2)q.watch=held(s,2)?q.watch+1:0
        if(count(q.votes)<2){
          const before=q.votes
          if(fort(s,0)>=2)q.votes|=1
          if(q.watch>=2)q.votes|=4
          if(count(q.votes)<2&&!flag(q.votes,1)&&held(s,1)&&s.gold[0]>=24){
            s.gold[0]-=24
            q.votes|=2
            say('商会收下 24 金。','Traders accepted 24 gold.')
          }
          if(q.votes!==before)say('赞成票 '+count(q.votes),count(q.votes)+' votes secured')
        }
        q.sealed=count(q.votes)>=2&&held(s,3)?q.sealed+1:0
        if(q.sealed)say('议事厅表决 '+q.sealed+'/2','Hall votes '+q.sealed+'/2')
        break
      }
      case 9:{
        const linked=chain(s)
        if(linked&&relayMirror(s)&&!chain(s,null)){
          s.pact.used++
          M.pactReport(events,'晶簇精灵接住远光，两镜相通。','The Shardling bends the distant beam. Both mirrors are linked.')
        }
        if(linked||q.light)say(linked?'谷底传来了回光。':'光路中断，重新传光。',linked?'A reply from below.':'Beam broken. Signal again.')
        q.light=linked?q.light+1:0
        break
      }
      case 10:
        if(!held(s,0)||!at(s,1)){
          q.lost++
          say('绞索结冰 '+q.lost+'/5','Winch ice '+q.lost+'/5')
          if(q.lost===5)return ['lost','quest']
        }else{
          for(let n=0;n<1+Number(!!fort(s,2))&&q.saved<6;n++){
            if(stock.wood<2){
              say('升降机缺 2 木材。','The cage needs 2 wood.')
              break
            }
            stock.wood-=2
            q.saved++
          }
          say('已接出 '+q.saved+' 批','Crews rescued '+q.saved)
        }
        break
      case 11:
        for(const i of [0,1])if(!flag(q.stones,i)&&pair(s,i)){
          if(stock.metal<2||stock.crystal<1){
            say('熄石缺料，需要 2 金属与 1 水晶。','To snuff a stone you need 2 metal and 1 crystal.')
            break
          }
          stock.metal-=2
          stock.crystal--
          q.stones|=1<<i
          say('点火石熄灭，敌援被截。','Stone extinguished. Reinforcements cut off.')
        }
        break
    }
  }
  function shock(s,events){
    if(s.chapter!==7||s.quest.cold)return
    const u=crew(s)
    if(!u){
      const exposed=s.units.filter(a=>!a.side&&!'hk'.includes(M.atLayer(s,a.z).tiles[a.y][a.x]))
      for(const a of exposed)a.hp=Math.max(1,a.hp-9)
      if(exposed.length)M.bookReport(events,'热浪灼伤 '+exposed.length+' 队。','Heat swept over '+exposed.length+' companies.')
      return
    }
    const lizard=absorb(s)
    if(lizard){
      lizard.sp=M.skillPoints(lizard)-4
      s.pact.used++
      M.pactReport(events,'赤焰蜥消耗 4 技能点吸走灼热。钥匙仍热。','The lizard spends 4 SP to prevent the burn. The key stays hot.')
      return
    }
    u.hp=Math.max(1,u.hp-9)
    M.bookReport(events,'钥匙灼伤，携带者剩 '+u.hp+' 生命。','Burned by the key. Carrier has '+u.hp+' HP.')
  }
  function after(s,a,events){
    const q=s.quest
    if(q.carrier&&!crew(s)){
      q.carrier=q.cold=0
      M.bookReport(events,'携带者倒下，钥匙回到①。','The key returned to 1.')
    }
    if(s.side||s.phase!=='playing'||!['move','travel'].includes(a.kind)||![2,7].includes(s.chapter))return
    const u=s.units.find(v=>v.id===a.id&&!v.side)
    if(!u)return
    const i=marks(s).findIndex(p=>!M.distance(p,u))
    if(i<0)return
    if(s.chapter===2){
      if(i===3){
        if(q.dial===6)q.opened=1
        else M.bookReport(events,'门没开，刻度还不是 6。','Locked. Set the dial to 6.')
      }else{
        q.dial=dial(q.dial,i)
        u.mp=0
        M.bookReport(events,'刻度转到 '+q.dial,'Dial now reads '+q.dial)
      }
    }else if(i===0&&!q.carrier){
      q.carrier=u.id
      M.bookReport(events,'拿到钥匙，小心灼伤。','Key recovered. Beware of burns.')
    }else if(q.carrier===u.id){
      if(i===1){
        q.cold=1
        M.bookReport(events,'钥匙已冷，可安全开锁。','Key quenched. The lock is safe to open.')
      }else if(i===2){
        if(q.cold||u.hp>=24)q.opened=1
        else M.bookReport(events,'生命不足 24，恢复后再次进门。','Below 24 HP. Heal and re-enter.')
      }
    }
  }
  function valid(s){
    const c=s.chapter,q=s.quest,fields=shape(c)
    const check=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max
    if(!fields||Object.keys(q).length!==Object.keys(fields).length||
       Object.keys(fields).some(k=>!check(q[k],Number.MAX_SAFE_INTEGER)))return false
    const end=s.side===1&&['chronicle','timeout','quest'].includes(s.reason)
    const turns=s.round-1+Number(end)
    const veto=c===8&&end&&!q.votes&&[0,1,2].every(i=>owner(s,i)===1)
    // Only adjudicate the new ice check at round end, never on an old round-four save.
    if((s.reason==='quest')!==(c===3&&q.missed===5||c===4&&end&&turns===3&&q.water<4||c===5&&q.breach===2||veto||c===10&&q.lost===5))return false
    if(s.reason==='quest'&&!end||s.phase==='won'&&![2,7,11].includes(c)&&!end)return false
    switch(c){
      case 0:return q.formed<=Math.min(2,turns)&&(q.formed<2||pair(s,0)&&pair(s,1))
      case 1:return q.weights<=3&&count(q.weights)<=turns
      case 2:return q.dial<13&&q.opened<=1&&(!q.opened||q.dial===6&&!!at(s,3))
      case 3:{
        const stops=Math.max(0,turns-1)-q.station
        return q.station<=5&&stops<=q.missed&&q.missed<=Math.min(5,2*stops)
      }
      case 4:return q.water<=Math.min(12,5*turns)
      case 5:return q.breach<=Math.min(2,turns)&&q.spans<=Math.min(6,3*(turns-q.breach))
      case 6:return q.pins<8&&(!q.pins||turns>0)
      case 7:return q.cold<=1&&q.opened<=1&&(!q.carrier?!q.cold&&!q.opened:
        !!crew(s)&&(!q.opened||at(s,2)?.id===q.carrier&&(q.cold||crew(s).hp>=24)))
      case 8:return q.votes<8&&q.watch<=Math.min(2,turns)&&(!q.votes||turns>0)&&
        (!flag(q.votes,2)||q.watch===2)&&q.sealed<=Math.min(2,turns)&&(!q.sealed||count(q.votes)>=2)&&(q.sealed<2||held(s,3))
      case 9:return q.light<=Math.min(2,turns)&&(!q.light||!end||chain(s))
      case 10:return q.saved<=6&&q.lost<=5&&q.saved<=2*(turns-q.lost)
      case 11:return q.stones<4&&(!q.stones||turns>0)
    }
    return false
  }

  const circle=i=>'①②③④⑤'[i]
  const flags=(s,idx)=>idx.map(i=>circle(i)+(done(s,i)?'✓':'○')).join(' ')
  function summary(s,T){
    const q=s.quest
    switch(s.chapter){
      case 0:return flags(s,[0,1])+T(' · 相邻矮人',' · Dwarf pairs')
      case 1:return T('秤重 ','Weight ')+mass(plates(s))+'/7 · '+flags(s,[0,1,2,3])
      case 2:return T('刻度 ','Dial ')+q.dial+' → '+(q.dial===6?T('进④','Enter 4'):'6')
      case 3:return (circle(q.station)??'✓')+' · '+T('磨损 ','Wear ')+q.missed+'/5'+(q.station<5&&ring(marks(s)[q.station]).some(p=>ours(s,p))?T(' · 拉绳',' · Rope'):'')
      case 4:return flags(s,[0,1,2,3])+(q.water<4?T(' · 第3轮排4格',' · 4 by round 3'):T(' · ①供能',' · 1 powers'))
      case 5:return (q.breach?T('尽失 1/2','Loss 1/2'):ready(s)?T('锻坊达标','Forge II ✓'):T('需二级锻坊','Need forge II'))+' · '+flags(s,[0,1,2])
      case 6:return flags(s,[0,1,2])+T(' · 隔格三角',' · Triangle')
      case 7:return !q.carrier?T('去①取钥匙 · 丘堡外 −9','Take 1 · −9 off hills/keeps'):(q.cold?T('已冷却 → ③','Cold → 3'):
        (absorb(s)?T('吸热 · 生命 ','Heat shield · HP '):T('每轮 −9 · 生命 ','−9/turn · HP '))+crew(s).hp+'/24')
      case 8:return flags(s,[0,1,2])+(!q.votes?T(' · 敌控 ',' · Enemy ')+[0,1,2].filter(i=>owner(s,i)===1).length+'/3':T(' · 议事厅 ',' · Hall ')+q.sealed+'/2')
      case 9:return flags(s,[0,1])+' · '+(chain(s)?T('光路已通','Linked'):T('光路中断','Broken'))
      case 10:return flags(s,[0,1,2])+T(' · 结冰 ',' · Ice ')+q.lost+'/5'
      case 11:return flags(s,[0,1])+' · '+(defeated(s)?T('黑砾已败','Cinder fallen'):T('门盾朝西 · 可夹击','West shield · pincer'))
    }
  }
  function hint(s,i,T){
    const q=s.quest
    const owned=held(s,i)?T('我方','Ours'):T('未控制','Not held')
    switch(s.chapter){
      case 0:return T('双矮人结阵','Two dwarves')
      case 1:return at(s,i)?T('已压下','Pressed'):T('空','Clear')
      case 2:return i===3?T('刻度 6 时进入','Enter at 6'):q.dial+' → '+dial(q.dial,i)
      case 3:return i===q.station?T('下一站','Next'):i<q.station?T('已通过','Cleared'):T('待命','Stand by')
      case 4:return i===0||i===3?owned:T('每轮排 2','Drain 2 per round')
      case 5:return owned+T(' · 守备 ',' · Defense ')+fort(s,i)
      case 6:return clamp(s,i)?T('三角就绪','Ready'):T('相邻六格隔一站一','Every other neighbor')
      case 7:return [T('取钥匙','Take key'),T('可选淬冷','Optional quench'),T('热钥匙需 24 生命','24 HP if hot')][i]
      case 8:return owned+' · '+[T('守备 ','Defense ')+fort(s,0)+'/2',T('支付 24 金','Pay 24 gold'),T('连守 ','Hold ')+q.watch+'/2',T('两票后占领','Two votes')][i]
      case 9:return i<2?T('必须驻军','Staff this point'):T('建议转角','Suggested bend')
      case 10:return i===1?T('需驻军','Staff this point'):owned+(i===2?T(' · 守备 ',' · Defense ')+fort(s,i):'')
      case 11:return i===2?T('西面挡击 · 夹击破盾','Pincer past west shield'):T('两矮人 · 2 金属 1 水晶','Pair · 2 metal 1 crystal')
    }
  }

  // The quartermaster uses the same quoted transactions as a human.
  function funded(s){
    const q=s.quest,stock=M.ecoStock(s,0)
    if(s.chapter===5)return ready(s)&&marks(s).some((_,i)=>fort(s,i))&&stock.metal>=2&&stock.stone>=3
    if(s.chapter===8)return count(q.votes)>=2
    if(s.chapter===10)return stock.wood>=2*(6-q.saved)||!!fort(s,2)
    if(s.chapter===11)return stock.metal>=2*(2-count(q.stones))&&stock.crystal>=2-count(q.stones)
    return true
  }
  function economy(s,quote){
    const stock=M.ecoStock(s,0),q=s.quest
    const buy=(k,n)=>stock[k]<n&&quote('buy',k)
    const build=t=>!M.economy.has(s,0,t)&&quote('build',t)
    const reinforce=(i,n)=>{
      if(!held(s,i)||fort(s,i)>=n)return
      const {x,y,z}=marks(s)[i],cost=M.fortRanks[fort(s,i)+1].cost
      return quote('fortify','village',{x,y,z})||buy('wood',cost.wood)||buy('stone',cost.stone)||buy('metal',cost.metal)
    }
    if(s.chapter===5){
      const index=s.eco.sites.findIndex(b=>b?.side===0&&b.type==='forge')
      const make=build('forge')||build('quarry')||build('mill')
      if(make)return make
      if(!ready(s))return index<0?buy('metal',2)||buy('stone',3)||buy('wood',3):
        quote('upgrade','forge',{index,branch:1})||buy('metal',3)||buy('stone',3)
      if(!marks(s).some((_,i)=>fort(s,i)))return reinforce(0,1)||reinforce(2,1)||reinforce(1,1)
      return buy('stone',3)||buy('metal',2)
    }
    if(s.chapter===8){
      if(funded(s))return
      return (!flag(q.votes,0)&&reinforce(0,2))||build('market')
    }
    if(s.chapter===10)return build('mill')||reinforce(2,1)||buy('wood',2)
    if(s.chapter===11&&!funded(s))return build('forge')||buy('metal',2)||buy('crystal',1)
  }
  function front(s){
    const list=({
      4:[0,3],5:[0,2,1],8:count(s.quest.votes)>=2?[3]:[0,1,3,2],10:[0,2]
    })[s.chapter]??[]
    return list.map(i=>marks(s)[i])
  }
  const relay=s=>[marks(s)[0],{x:9,y:12,z:0},{x:12,y:12,z:0},{x:15,y:12,z:0},marks(s)[1]]
  function triangle(s,i){
    // A vault guardian can occupy a vertex without appearing in s.units.
    // Choose the other triangle until it leaves, even with two allies in place.
    const guardians=M.wildUnits?.(s)??[]
    const score=a=>a.reduce((v,p)=>v+(ours(s,p)?5:s.units.some(u=>!M.distance(u,p))?-2:0),0)
    const choices=axes(marks(s)[i]).sort((a,b)=>score(b)-score(a))
    return choices.find(a=>!a.some(p=>guardians.some(g=>!M.distance(g,p))))??choices[0]
  }
  function reserved(s,u){
    const c=s.chapter,q=s.quest,p=marks(s),i=p.findIndex(v=>!M.distance(v,u))
    if(s.side||u.side)return false
    if(q.carrier===u.id)return true
    if(c===0||c===11)return dwarf(u)&&p.slice(0,2).some((v,j)=>!flag(q.stones,j)&&M.distance(u,v)<=1)
    if(c===6)return p.some((v,j)=>!done(s,j)&&triangle(s,j).some(t=>!M.distance(t,u)))
    if(c===9)return relay(s).some(v=>!M.distance(u,v))
    if(c===10&&u.z===1&&u.type==='smith'&&M.distance(u,p[0])===1)return true
    if(i<0)return false
    if(c===1)return !done(s,i)
    if(c===3)return i>=q.station
    if(c===4)return i!==3
    if(c===10)return true
    return front(s).includes(p[i])&&held(s,i)&&!fort(s,i)
  }
  function nextPress(d){
    const steps=[[d,-1]],seen=new Set([d])
    for(const [value,first]of steps){
      if(value===6)return first<0?3:first
      for(const i of [0,1,2]){
        const n=dial(value,i)
        if(!seen.has(n)){seen.add(n);steps.push([n,first<0?i:first])}
      }
    }
  }
  function ai(s){
    const c=s.chapter,p=marks(s),q=s.quest
    const allies=s.units.filter(u=>!u.side)
    const free=allies.filter(u=>!reserved(s,u)&&(u.type!=='leader'||allies.length<4))
    const active=u=>u&&!u.acted&&u.mp>0
    const move=(u,t)=>({kind:'move',id:u.id,x:t.x,y:t.y,z:t.z})
    const eta=(u,t)=>u.z===t.z?M.distance(u,t)/M.stats(u).mp:10
    const clear=u=>{
      if(!active(u))return
      const to=M.moves(s,u.id,true).filter(t=>p.every(v=>M.distance(v,t))).sort((a,b)=>a.cost-b.cost)[0]
      if(to)return move(u,to)
    }
    const guide=(u,t)=>{
      if(!active(u))return
      const ally=ours(s,t)
      if(ally===u)return clear(u)
      if(ally&&M.distance(u,t)<=2)return clear(ally)
      if(s.units.some(v=>v.side&&!M.distance(v,t)&&M.inReach(s,u,v)))return
      return M.pursue(s,u,t)
    }
    if(c===7&&q.carrier){
      const u=crew(s)
      return guide(u,q.cold? p[2]:p[1])
    }
    if(c===1)for(const i of plates(s))if(done(s,i)){
      const step=clear(at(s,i))
      if(step)return step
    }
    const goals=[]
    if(c===0||c===11){
      for(const i of [0,1]){
        if(flag(q.stones,i))continue
        if(!dwarf(at(s,i)))goals.push(p[i])
        if(!allies.some(u=>dwarf(u)&&M.distance(u,p[i])===1)){
          const next=ring(p[i]).filter(t=>!ours(s,t)&&'h.rfc'.includes(M.atLayer(s,t.z).tiles[t.y][t.x]))
          next.sort((a,b)=>Math.min(...free.map(u=>eta(u,a)))-Math.min(...free.map(u=>eta(u,b))))
          if(next.length)goals.push(next[0])
        }
      }
    }
    if(c===1)goals.push(...(!flag(q.weights,0)?[0,2]:[1,3]).filter(i=>!at(s,i)).map(i=>p[i]))
    if(c===2)goals.push(p[nextPress(q.dial)])
    if(c===3)goals.push(...p.slice(q.station,q.station+2).filter(t=>!ours(s,t)))
    if(c===4)goals.push(...[0,1,2].filter(i=>!done(s,i)).map(i=>p[i]))
    if(c===5||c===8||c===10||c===11){
      const wanted=c===5?['metal','stone','wood']:c===8?['metal']:c===10?['wood']:['metal']
      const resources=M.ecoMarkers(s).filter(t=>t.kind==='node')
      if(s.round<=2)for(const k of wanted){
        if(resources.some(v=>v.type===k&&v.side===0))continue
        for(const t of resources.filter(v=>v.type===k&&v.side===undefined)){
          for(const u of free.filter(active)){
            if(u.mp!==M.stats(u).mp||M.distance(u,t)>u.mp)continue
            if(M.moves(s,u.id,true).some(v=>!M.distance(v,t)))return move(u,t)
          }
        }
      }
      if(c===5&&!p.some((_,i)=>held(s,i)))goals.push(p[2])
      if(c===8){
        if(count(q.votes)<2)goals.push(...[0,1,2].filter(i=>!held(s,i)&&!done(s,i)).map(i=>p[i]))
        else if(!held(s,3))goals.push(p[3])
      }
      if(c===10){
        const smith=free.find(u=>u.z===1&&u.type==='smith'&&active(u))
        if(smith){
          const near=M.moves(s,smith.id,true).filter(t=>M.distance(t,p[0])===1)
            .sort((a,b)=>a.cost-b.cost)[0]
          if(near)return move(smith,near)
        }
        goals.push(...[0,1].filter(i=>!done(s,i)).map(i=>p[i]))
      }
    }
    if(c===6)for(const i of [0,1,2])if(!done(s,i))goals.push(...triangle(s,i).filter(t=>!ours(s,t)))
    if(c===7)goals.push(p[0])
    if(c===9)goals.push(...relay(s).filter(t=>!ours(s,t)))
    if(!goals.length)return
    const need=({0:4,6:3,9:7,11:2})[c]??2
    if(allies.length<need){
      const hire=M.objectiveReinforcement(s,allies.find(u=>u.type==='leader'))
      if(hire)return hire
    }
    const assigned=new Set()
    for(const t of goals){
      const candidates=free.filter(u=>!assigned.has(u.id)&&(![0,11].includes(c)||dwarf(u)))
      const u=candidates.sort((a,b)=>eta(a,t)-eta(b,t))[0]
      if(!u)continue
      assigned.add(u.id)
      const order=guide(u,t)
      if(order)return order
    }
  }
  function tactics(s,u,v,adj,from,to,add,attack,retaliation){
    const q=s.quest,p=marks(s)
    switch(s.chapter){
      case 0:
        if(u.side&&v.x>=9&&to!=='h')add(text('东岸弩阵','East bank battery'),30)
        break
      case 1: {
        if(!u.side)break
        // A counter preview can put the attacker on a different plate.
        const occupied=[0,1,2,3].filter(i=>{
          const ally=at(s,i)
          return !M.distance(v,p[i])||ally&&ally.id!==v.id
        })
        if(!occupied.length&&to!=='h')add(text('空秤追击','Empty scales'),45)
        if(attack.range==='ranged'&&occupied.some(i=>M.distance(v,p[i^2])<=1))
          add(text('对角挡板','Diagonal cover'),-40)
        break
      }
      case 3:
        if(!u.side&&from==='h'&&q.station<5&&M.distance(u,p[q.station])<=2&&M.matchup(attack,v)>0)
          add(text('轨道弩','Track ballista'),35)
        break
      case 4:
        if(u.side&&[1,2].some(i=>!M.distance(v,p[i]))&&adj.protectors.some(a=>a.type==='smith'||a.hero||a.gear==='bell'))
          add(text('水泵护罩','Pump shield'),-40)
        break
      case 6:
        // The previewed defender may have just moved off the other vertex.
        if(u.side&&to==='h'&&p.some((pin,i)=>!flag(q.pins,i)&&M.distance(pin,v)===1&&
            axes(pin).some(a=>a.some(t=>!M.distance(t,v))&&a.some(t=>{
              const partner=ours(s,t)
              return partner&&partner.id!==v.id&&floor(s,partner)==='h'
            }))))add(text('三角支撑','Triangular brace'),-30)
        break
      case 7:
        if(u.side&&!u.z&&!q.carrier)add(text('炉火外泄','Escaping heat'),45)
        if(!u.side&&!q.cold&&q.carrier&&(u.id===q.carrier||adj.allies.some(a=>a.id===q.carrier))&&M.matchup(attack,v)>0)
          add(text('借火克敌','Borrowed heat'),40)
        break
      case 8:
        if(M.distance(u.side?v:u,p[3])>3)break
        if(u.side&&!q.votes)add(text('行会弩阵','Guild batteries'),55)
        if(u.side&&(q.votes&1)&&'hb'.includes(to))add(text('工会铁幕','Smiths’ screen'),-30)
        if(!u.side&&(q.votes&2)&&u.gear)add(text('商会精工','Traders’ fittings'),30)
        if(!u.side&&(q.votes&4)&&adj.flank&&!retaliation&&attack.range==='melee')add(text('矿会合围','Miners’ pincer'),50)
        break
      case 11:
        if(!u.side&&v.type==='leader'&&v.side){
          if(adj.flank&&!retaliation&&attack.range==='melee'){
            if(dwarf(u))add(text('砧锤合击','Hammer and anvil'),45)
          }else if(u.x<v.x)add(text('西向门盾','West-facing shield'),-45)
        }
    }
  }
  const helper=s=>s.pact?.ally?M.pactUnit(s):undefined
  const floor=(s,u)=>M.atLayer(s,u.z).tiles[u.y][u.x]
  function railSignal(s){
    if(s.quest.station!==1||!s.pact||s.pact.used)return false
    const post=marks(s)[1],lynx=M.pactGuard(s)
    return lynx&&s.wild[s.pact.den].phase==='waiting'&&lynx.hp===M.stats(lynx).hp&&
      !s.units.some(u=>!M.distance(u,post))&&s.units.some(u=>!u.side&&u.gear==='cloak'&&
        floor(s,u)==='h'&&M.distance(u,lynx)===1&&M.distance(u,post)===1)
  }
  function inDuct(s){
    const u=helper(s)
    return u?.z===0&&floor(s,u)==='w'&&M.distance(u,marks(s)[0])<=2
  }
  function absorb(s){
    const u=helper(s),bearer=crew(s)
    if(u&&bearer&&!s.quest.cold&&M.distance(u,bearer)===1&&floor(s,u)==='h'&&M.skillPoints(u)>=4)return u
  }
  function relayMirror(s){
    const u=helper(s)
    if(u&&!M.distance(u,relay(s)[2]))return u
  }
  Object.assign(M.pactPlans??={},{
    forge4:{
      type:'mistlynx',stationary:true,title:text('披风旗语','A cloak for a flag'),
      task:text('让雾爪猞猁满血、平静守着碎片。轮到②时保持空站，派影叶披风穿戴者守在同时紧邻②和猞猁的山丘，撑过敌军行动。',
        'Leave the wild lynx calm and unharmed at its fragment. When ② is next, keep it empty. Hold a hill adjacent to both the lynx and ② with a Veil cloak wearer through the enemy turn.'),
      reward:text('矿车直接通过②，刹车无磨损。敌军占站会挡住矿车。',
        'Clear ② without brake wear. An enemy on the stop blocks the signal.'),
      valid:(s,p)=>!p.progress&&p.used<=1&&(!p.used||s.quest?.station>=2),
      status:(s,p)=>p.used?text('已传旗语','Signal sent'):s.quest.station>1?text('已过②','Past ②'):railSignal(s)?text('旗语就位','Signal ready'):text('等候②的旗语','Awaiting the signal at ②')
    },
    forge5:{
      type:'shellback',camp:{x:8,y:6,z:0,terms:{gold:16,stone:5,hp:100}},title:text('龟背分洪','A living sluice'),
      task:text('收服青礁巨龟，让它在地表①水轮村两格内的河中守至轮末。仍须控制①，地下恰有一台水泵有人值守。',
        'Recruit the Jade Reef Turtle and hold it in the river within 2 hexes of ① through the enemy turn. Own wheel village ① and staff exactly one underground pump.'),
      reward:text('每轮多排 2 格，相当于替另一台泵值守。不能叠加双泵，第三轮限期不变。',
        'Drain 2 more per round in place of the missing pump. No bonus with both staffed. The round 3 deadline stands.'),
      valid:(s,p)=>!p.progress&&(!p.used||p.ally>0&&2*p.used<=s.quest?.water),
      status:(s,p)=>text((inDuct(s)?'龟已入水':'等候入水')+' · 已分洪 '+p.used,
        (inDuct(s)?'In the channel':'Awaiting the turtle')+' · Diverted '+p.used)
    },
    forge8:{
      type:'emberlizard',camp:{x:9,y:6,z:0,terms:{gold:16,metal:2,hp:100}},title:text('食火的旅伴','The fire eater'),
      task:text('收服赤焰蜥，让它在我方收兵时站在热钥匙携带者旁的山丘上，并预留 4 技能点。',
        'Recruit the Ember Lizard. At the end of your turn have it stand on a hill next to the hot key bearer with 4 SP left.'),
      reward:text('自动消耗 4 技能点，免除本轮 9 点灼伤。钥匙仍热，保留克制加成，开锁仍需 24 生命。',
        'Automatically spend 4 SP to prevent this turn’s 9 burn damage. The key stays hot. Keep the counter bonus and meet the 24 HP requirement.'),
      valid:(s,p)=>!p.progress&&(!p.used||p.ally>0&&p.used<=s.round),
      status:(s,p)=>s.quest.cold?text('钥匙已淬冷','Key quenched'):text((absorb(s)?'可吸热':'尚不可吸热')+' · 已护送 '+p.used+' 轮',
        (absorb(s)?'Ready':'Not ready')+' · Turns shielded '+p.used)
    },
    forge10:{
      type:'shardling',camp:{x:8,y:14,z:0,terms:{gold:16,crystal:2,hp:100}},title:text('南岛的第三面镜','The island mirror'),
      task:text('收服晶簇精灵，接替银羽隼驻守南侧中央山丘（13,13）。①②仍需各有友军，连通两轮。',
        'Recruit the Shardling and replace the Silver Falcon on the central hill in the south (13,13). Keep both ① and ② staffed and linked for two rounds.'),
      reward:text('仅与这面晶镜相接的光路可延伸至 6 格。其余仍为 4 格，山峰仍遮光。',
        'Only links to or from this mirror can span 6 hexes. Other links span 4. Peaks still block the beam.'),
      valid:(s,p)=>!p.progress&&(!p.used||p.ally>0&&p.used<=s.round),
      status:(s,p)=>text((relayMirror(s)?'晶镜就位':'晶镜未就位')+' · 远传 '+p.used+' 轮',
        (relayMirror(s)?'Mirror ready':'Mirror absent')+' · Extended links '+p.used)
    }
  })
  Object.assign(M.books.forge,{init,done,progress,turn,after,valid,front,reserved,ai,summary,hint,economy,funded,shock,tactics})
})()
