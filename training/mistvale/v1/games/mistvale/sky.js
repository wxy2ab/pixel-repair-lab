// North of the Storm. Each valley has its own wind puzzle and reinforcements.
;(() => {
  'use strict'
  const M=globalThis.MV
  const {drawBook,text,ward,cloud}=M.tideKit
  const flight=spec=>drawBook('sky',{realms:[0],gates:[],wards:[],...spec})
  const wing=[...cloud,'archer','ironwall','groveblade']
  const winds=['①','②','③','④','⑤']

  flight({
    theme:'dawn',title:text('两面风旗','Flags Facing Both Ways'),speaker:'falcon',
    motif:text('借风读旗','Wind readings'),w:17,h:13,limit:9,hardLimit:7,enemyLimit:5,fieldCap:7,gold:[16,0],
    goal:text('9 回合内读两面旗，前两轮至少读一面。奇数轮守东旗①，偶数轮守西旗②。敌军行动后，守旗队还需上风处两格内的山丘或村庄有友军接应。曦弦或穿影叶披风的队伍能独立读旗。',
      'Read both flags by round 9, at least one in the first two rounds. Hold east 1 on odd rounds or west 2 on even rounds through the enemy reply. Keep an ally on a hill or village within two hexes upwind. Lyren or a Veil cloak wearer can read alone.'),
    fail:text('两次风向都没读到旗语，气球落进了峡谷。守东旗时让友军站在左侧村里，或让曦弦亲自上旗。','Two winds passed without a reading and the balloon fell into the canyon. Cover the east flag from the village on its left, or send Lyren to the flag.'),
    story:text('候鸟向南飞了两遍。曦弦抬头，发现山口两面相对的风旗同时指向了北方。远处一只破气球正坠向林海。',
      'The same geese flew south twice. Lyren looked up. Both flags on opposite sides of the pass pointed north. A torn balloon was falling into the forest.'),
    tip:text('东旗看左侧，西旗看右侧。接应队还能让本轮读旗位置的守军获得 25% 普攻减伤。披风和曦弦能独自读旗，不能代替接应队减伤。',
      'Look left of the east flag and right of the west flag. Upwind support also cuts incoming strike damage on the active flag by 25%. Lyren and the cloak allow a solo reading but do not grant this protection.'),
    routes:text('东旗左邻的村庄可以架起风障。让雷云术士在村中顺风出手，替狮鹫驱赶克制飞兵的弓手。西侧披风可交给银羽隼，读过的旗子会截断同侧援军。',
      'The village just left of the east flag shelters its guard. A Stormcaller there can strike downwind at archers hunting the gryphon. Give the western cloak to the falcon. Each reading cuts off reinforcements on that flank.'),
    outro:text('两段旗语拼成了同一句求救。气球里坐着失联三年的领航员弥鹿，他说自己昨天才出发。',
      'Both readings formed one distress call. Miro, the pilot missing for three years, was in that balloon. He insisted he had left yesterday.'),
    home:[8,10],keep:[8,2],vets:[[6,10],[10,10]],
    recruits:[...cloud,'archer'],enemies:['infantry','rider'],
    allies:[['gryphon',11,8],['falcon',6,8],['tempest',10,8],['sunwing',7,8]],
    enemy:[['rider',5,4],['infantry',10,5],['groveblade',7,4]],guards:[['archer',13,4],['archer',5,3]],
    posts:[[12,6,0,'东风旗','East flag'],[4,6,0,'西风旗','West flag']],
    ambush:[[4,[['archer',14,5]],null,0],[5,[['stag',3,4],['archer',3,5]],null,1]],
    villages:[[5,8],[11,6],[6,3]],fragments:[[6,7],[10,7],[8,5]],
    goods:[['cloak',4,8],['prism',12,8],['potion',9,7],['purse',4,10]],vault:['phoenix',7,5],
    plan:[({patch,line,road})=>{
      patch('m',2,[0,0],[0,12],[16,0],[16,12]);patch('f',2,[3,6],[14,8],[8,10])
      line('w',1,[0,6],[6,6],[8,5],[11,6],[16,6]);patch('h',1,[4,6],[12,6],[8,5])
      road([8,10],[4,8],[4,6],[6,3],[8,2],[13,4],[12,6],[12,8],[8,10])
      road([4,6],[8,5],[12,6]);patch('h',0,[4,6],[12,6],[10,7],[8,5])
    }]
  })

  flight({
    theme:'moonwood',title:text('气球上的针脚','Running Stitches'),speaker:'sunwing',
    motif:text('沿谷护航','Balloon escort'),w:23,h:15,limit:12,hardLimit:10,enemyLimit:6,fieldCap:9,gold:[21,7],
    goal:text('12 回合内按①至④的顺序护送气球。每次敌军行动结束，目标格无敌人且相距一格内有我军，气球前进一站。连续三轮无人接应即败。',
      'Escort the balloon along 1–4 by round 12. At each round end, keep the next stop clear of enemies with an ally within one hex. Three consecutive missed stops end the flight.'),
    fail:text('气球连续三轮没能靠站，外皮裂开了。可站在站点旁一格接应。','The balloon tore after three delays in a row. Stand within one hex of the next stop.'),
    story:text('风把线轴从弥鹿手里扯了出去。他抓不住正在开裂的气囊，曦弦只好让沿谷的四家裁缝轮流接针。',
      'The wind snatched the spool from Miro. The canopy kept splitting. Lyren called on four tailors along the valley to stitch it up, one seam at a time.'),
    tip:text('每轮最多前进一站。即使占满四站也得等四轮。可在林中避箭，只要站点没被敌人踩住。',
      'The balloon travels one stop per round. Shelter in woods next to the stop and keep the actual mooring clear.'),
    routes:text('谷底大路绕湖。银羽隼走水面直切第三站，云帆弓手可悬停湖上，隔两格借侧风射北丘。提防林里射出的鹿背弓箭，把疾风露留给末站接应者。',
      'Cut across the lake to stop 3 with a falcon. Hover a Sailbow over water two hexes from the north ridge for a crosswind shot. Beware the Stag Archer firing out of the woods. Save wind dew for the last stop.'),
    outro:text('最后一针缝进了夹层。弥鹿摸出一道细长的划痕，像唱片上的音轨，末端粘着回音峡的黑砂。',
      'The last stitch snagged a grooved strip inside the lining. It looked like a musical score. Black sand from Echo Cut clung to the tip.'),
    home:[3,8],keep:[19,5],vets:[[3,10],[2,6]],
    recruits:wing,enemies:['archer','groveblade','stag'],
    allies:[['falcon',5,7],['gryphon',5,9],['tempest',4,6],['sunwing',4,10],['skybow',6,8]],
    enemy:[['briarbow',12,4],['groveblade',13,10],['infantry',15,5],['falcon',9,3],['archer',10,5]],guards:[['mage',18,10],['thornbow',15,6]],
    posts:[[7,10,0,'柳湾','Willow bend'],[9,4,0,'长针','Needle'],[14,7,0,'缎桥','Silk bridge'],[17,11,0,'补帆坞','Sail loft']],
    ambush:[[4,[['thornbow',13,12],['groveblade',11,11]]],[6,[['stag',16,3],['archer',17,3]]]],
    villages:[[7,5],[12,10],[16,6],[19,11]],fragments:[[8,9],[10,4],[15,10]],
    goods:[['prism',8,7],['cloak',7,8],['elixir',12,9],['bell',6,10]],vault:['hourglass',15,8],
    wards:[ward('fragment',[15,10],'mistlynx',{fragments:2,equipped:1,hp:86})],
    plan:[({fill,patch,line,road})=>{
      fill('f');patch('m',2,[0,0],[10,0],[22,14],[0,14]);line('.',1,[3,8],[6,11],[9,3],[15,4],[17,11],[20,8])
      patch('w',4,[10,7]);patch('w',3,[16,10]);patch('h',1,[8,7],[9,4],[14,7],[13,10],[17,11])
      road([3,8],[7,10],[8,7],[9,4],[12,4],[14,7],[17,11],[19,11],[19,5])
      road([7,10],[12,10],[14,7],[16,6],[19,5]);patch('f',0,[7,9],[9,5],[13,7],[17,10])
      patch('h',0,[8,7],[12,9],[15,8],[9,4],[13,10],[15,6]);patch('f',0,[12,4])
    }]
  })

  flight({
    theme:'ochre',title:text('峡谷里的双声道','Two Grooves in the Sand'),speaker:'tempest',
    motif:text('隔拍抽音','Split score'),w:19,h:17,limit:12,hardLimit:9,enemyLimit:6,fieldCap:9,gold:[22,6],
    goal:text('12 回合内依次演奏五个音。录音为白青赤白金。先奏奇数拍，再奏偶数拍。停在音柱即奏响并耗尽移动。错音重新计，白音可直接起头。',
      'Play all five notes by round 12. The recording runs white, jade, red, white, gold. Play the odd beats first, then the even beats. Landing sounds a note and spends all movement. A mistake resets the tune. White restarts it.'),
    story:text('黑砂在两道平行的槽里来回滚动，依次敲出白、青、赤、白、金。弥鹿发现两名歌者共用了一卷纸带，他们轮流唱，每人一句。',
      'Black sand clicked along two grooves. White, jade, red, white, gold. Miro found two singers on one strip of paper. They had taken turns, one note apiece.'),
    tip:text('先唱第一、三、五拍，再唱第二、四拍。最后要重回白柱，别让第一名演奏者一直堵住那里。',
      'Sing beats one, three, five, then two and four. Clear the white pipe so a second player can finish the tune.'),
    routes:text('首轮奏完前两音可惊走伏兵。穿过音柱不会误奏。岩壁会挡箭，贴墙等敌骑露面。赤柱下的火晶石能让雷云术士压住东口。',
      'Play the first two notes on round 1 to repel ambushers. Passing over a pipe is silent. Rock blocks arrows. Let the riders emerge, then use the prism below red to cover the east pass.'),
    outro:text('峡谷吐出了原声。有人把北航路的里程当成了货币，每一段路都能在秋市上拍卖。',
      'The valley gave back the original voice. Somebody was selling the northern route a mile at a time at the autumn market.'),
    home:[9,14],keep:[9,2],vets:[[7,14],[11,14]],recruits:wing,enemies:['infantry','rider','archer'],
    allies:[['falcon',9,11],['tempest',12,12],['gryphon',5,11],['sunwing',8,12],['archer',10,11]],
    enemy:[['archer',5,6],['rider',11,6],['ironwall',9,5],['infantry',10,6]],guards:[['archer',15,7],['mage',4,8],['archer',10,7]],
    posts:[[9,10,0,'白柱','White pipe'],[5,8,0,'青柱','Jade pipe'],[13,8,0,'赤柱','Red pipe'],[9,6,0,'金柱','Gold pipe']],
    ambush:[[2,[['rider',11,13],['archer',8,11],['mage',7,13],['groveblade',10,12]],null,2],[4,[['miner',4,11],['infantry',3,9]]],[6,[['falcon',15,11],['archer',14,11]]]],
    villages:[[11,9],[7,7],[9,4]],fragments:[[7,9],[11,7],[9,8]],
    goods:[['elixir',6,11],['prism',13,10],['purse',6,9],['cloak',11,10]],vault:['aurora',8,7],
    plan:[({fill,patch,line,road})=>{
      fill('h');patch('m',3,[0,0],[18,16],[18,0],[0,16])
      line('m',1,[3,4],[6,4],[7,5]);line('m',1,[11,5],[14,4],[17,4])
      patch('m',0,[6,7],[6,8],[12,7],[12,8],[8,8],[10,8],[7,11],[11,11])
      road([9,14],[5,11],[5,8],[9,6],[13,8],[13,10],[9,14]);road([9,14],[9,2])
      line('f',0,[5,9],[9,10],[13,9]);patch('h',0,[9,10],[13,8],[5,8],[9,6])
    }]
  })

  flight({
    theme:'autumn',title:text('按里出售的秋天','Autumn by the Mile'),speaker:'gryphon',
    motif:text('航权竞拍','Air rights'),w:30,h:19,limit:18,hardLimit:15,enemyLimit:10,fieldCap:13,gold:[36,14],
    defendKeep:true,
    goal:text('18 回合内争得 24 里航权并守住主堡。轮末按村旗发放，①②奇数回合每村 3 里，③④偶数回合每村 3 里。逆风村每村 1 里。敌方先得 25 里即败。',
      'Defend the keep and claim 24 miles by round 18. At round end each flag pays 3 miles at 1 and 2 on odd rounds or at 3 and 4 on even rounds. Other flags pay 1. Lose if the rival reaches 25 first.'),
    fail:text('对手先买断了航路。夺走一座高价风港能同时增收和断供。','The rival bought the route. Taking a premium port also cuts the rival’s income.'),
    story:text('拍卖人只认挂在风港上的旗子。风把哪一边的船送来，哪一边的航价便会翻成三倍。弥鹿在账本上认出了自己的签名。',
      'The auctioneer counted flags at the wind ports. The side receiving the traders tripled in value. Miro saw his own signature in the ledger.'),
    tip:text('远岸两港已有敌军。先分取两座空港，第三座只需在高价轮夺下。主堡沿河有一条近路。',
      'Two far ports are already hostile. Split to take the empty pair, then steal a premium port on its paying turn. Mind the river shortcut to your keep.'),
    routes:text('首轮向西逆风，先取披风和旅风靴。云帆弓手从河面侧射中丘，第 4 轮回防河道。西南砦弩卫能护住两格内的同伴，先拆散弩阵再让飞兵进港。',
      'Collect the cloak and boots before the wind turns west. Fire a Sailbow from the river at the central ridge and return for the round 4 raid. Split the southwestern Arbalist from nearby allies before flying into port.'),
    outro:text('签字的墨水还没干。弥鹿这三年究竟去了哪儿？契约附图把答案指向一座倒悬在天上的缆车房。',
      'The ink was still wet. Where had Miro been for three years? The deed showed an upside-down cable house in the clouds.'),
    home:[26,9],keep:[3,9],vets:[[26,7],[26,11]],recruits:[...wing,'miner','smith'],enemies:['rider','archer','mage','infantry','stag'],
    allies:[['falcon',23,6],['gryphon',22,11],['sunwing',23,11],['tempest',24,6],['skybow',23,9],['ironwall',22,7],['falcon',24,12]],
    enemy:[['archer',9,5],['wispwing',9,13],['infantry',16,9],['mage',12,11],['stag',15,5],['archer',13,5]],guards:[['thornbow',8,6],['boltguard',10,12]],
    posts:[[20,5,0,'银杏港','Ginkgo'],[9,5,0,'红枫港','Maple'],[20,13,0,'桦木港','Birch'],[9,13,0,'赤杨港','Alder']],
    ambush:[[4,[['falcon',20,8],['rider',19,9]]],[6,[['ironwall',10,6],['thornbow',11,4]]],[8,[['mage',22,15],['rider',23,15]]]],
    villages:[[20,5],[9,5],[20,13],[9,13],[6,9],[24,9],[14,9]],fragments:[[17,6],[15,12],[10,9]],
    goods:[['cloak',22,6],['boots',22,12],['prism',19,11],['bell',21,8],['purse',18,13]],vault:['crown',12,8],
    wards:[ward('fragment',[10,9],'galeowl',{gold:21,fragments:2,hp:88})],
    plan:[({patch,line,road})=>{
      patch('f',4,[5,5],[23,14],[14,1]);patch('h',3,[10,13],[21,5],[14,9])
      patch('m',2,[0,0],[28,0],[0,18],[29,18]);line('w',2,[17,0],[14,6],[15,12],[12,18])
      line('w',0,[4,9],[25,9]);road([26,9],[20,5],[9,5],[3,9],[9,13],[20,13],[26,9])
      road([3,9],[14,9],[26,9]);road([20,5],[19,9],[20,13]);road([9,5],[10,9],[9,13])
      patch('h',1,[15,5],[12,11],[18,13]);patch('f',1,[22,6],[8,6],[20,8],[11,12]);patch('h',0,[16,9],[15,12])
    }]
  })

  // A crank is safe to pull only when the opposite end is occupied.
  flight({
    theme:'zephyr',title:text('一根绳子的两端','Both Ends of a Rope'),speaker:'sunwing',
    motif:text('地空绞盘','Cable rescue'),w:23,h:17,realms:[0,2],limit:15,hardLimit:12,enemyLimit:7,fieldCap:11,gold:[29,10],
    goal:text('15 回合内松开两端天索。敌军回合结束时，有友军站在地表①绞盘，天空②③有且只有一端驻我军，便松开那一端。已松开的不再需要人。',
      'Free both cables by round 15. End a round with an ally on ground crank 1 and exactly one of sky ends 2 and 3 staffed by your army. That end releases. Empty it before pulling the other.'),
    story:text('天索穿过了云层。车厢里是空的，两只吊篮却被拉得笔直。弥鹿说同时拉动两端，绞盘会咬死。',
      'A cable vanished into cloud. The car was empty but both baskets hung taut. Pull both at once, Miro warned, and the crank will jam.'),
    tip:text('绞盘要有人，两端同时站人却会卡死。让先松开的队伍撤到高地掩护同伴。第二次也要守住地表绞盘。',
      'Keep the crank staffed. Both ends occupied means a jam. Move the first crew uphill to cover the second operation.'),
    routes:text('天空已有两名先遣兵。地表的铁盾卫能守绞盘，风梯旁可拾回春铃。东、西梯交叉通往对岸，可从敌人身后落地。',
      'Two scouts are aloft. Use the Iron Guard at the crank and the bell by the lift. The wind lifts cross, landing each team on the opposite shore.'),
    outro:text('绳头缠着一根烧焦的手套指。弥鹿认出妹妹弥蓝的针脚。她还活着，把一小撮火种包进了手套里。',
      'A charred glove finger hung from the cable. Miro knew his sister Luma’s stitches. She was alive. The glove held a tiny ember.'),
    home:[11,14],keep:[11,2],vets:[[9,14],[13,14]],recruits:wing,enemies:['archer','rider','falcon','infantry'],
    allies:[['ironwall',11,11],['sunwing',9,11],['tempest',13,11],['archer',14,12],['falcon',7,12],['gryphon',6,11,2],['sunwing',16,11,2]],
    enemy:[['infantry',11,6],['archer',14,6],['rider',6,7],['tempest',11,4,2],['infantry',16,5,2]],guards:[['ironwall',10,7],['falcon',6,4,2]],
    posts:[[11,8,0,'绞盘','Crank'],[6,6,2,'西篮','West basket'],[16,6,2,'东篮','East basket']],
    ambush:[[3,[['archer',4,6,2],['gryphon',7,4,2]],null,1],[5,[['mage',16,4,2],['falcon',17,6,2]],null,2],[6,[['stag',11,10],['archer',8,10]]]],
    gates:[['wind',[6,10],[16,12]],['wind',[16,10],[6,12]]],
    villages:[[6,8],[16,8],[11,5],[11,8,2]],fragments:[[7,9],[7,7,2],[15,8,2]],
    goods:[['bell',7,10],['prism',12,10],['cloak',6,10,2],['elixir',16,9,2]],vault:['phoenix',11,6,2],
    plan:[({patch,line,road})=>{
      patch('h',4,[11,8],[2,14],[20,14]);patch('m',2,[0,0],[22,0],[3,7],[19,7])
      line('w',1,[0,13],[7,10],[11,9],[16,10],[22,13]);patch('f',2,[7,6],[15,6])
      road([11,14],[6,10],[6,8],[11,2],[16,8],[16,10],[11,14]);road([11,2],[11,14])
      patch('h',0,[11,8],[10,7],[12,10],[14,9])
    },null,({strait,patch,road})=>{
      strait(1,[6,12],[6,6],[11,4],[16,6],[16,12]);strait(0,[6,9],[11,8],[16,9]);patch('h',2,[6,6],[16,6],[11,8])
      road([6,12],[6,6],[11,8],[16,6],[16,12]);patch('f',0,[6,7],[16,7])
    }]
  })

  flight({
    theme:'ember',title:text('不能渡水的火','A Flame Afraid of Water'),speaker:'gryphon',
    motif:text('护送火种','Keep the ember'),w:25,h:16,limit:14,hardLimit:11,enemyLimit:8,fieldCap:10,gold:[26,9],
    goal:text('14 回合内在①取火，同一队先到②加炭，再到③点炉。携火队每次移动后若落在水上或桥上，或携火队阵亡，火种立即退回①。',
      'Collect fire at 1 by round 14. The same unit must visit 2 to add coal, then light 3. Ending a move on water or a bridge, or losing the carrier, returns the ember to 1.'),
    story:text('手套里装着可以烤出隐形字的灯芯。谷里只剩一炉干炭，河上的水雾会打湿灯芯。弥鹿说，飞得过去和能落脚是两回事。',
      'The wick in the glove would reveal hidden writing. Only one bin of dry coal remained. River spray would ruin the wick. “Cross it if you like,” Miro said. “Just don’t stop.”'),
    tip:text('可以一口气飞过河。若画面停在桥上，火就会熄灭。取火和加炭都会用尽移动力，提前清理落脚点。',
      'Cross the river in one move. Even a bridge stop costs the ember. Taking fire and adding coal both spend all movement, so clear each landing first.'),
    routes:text('首轮用穿靴银羽隼取火，免遭伏击。云帆弓手在北河面隔三格侧射丘顶，避开砦弩卫的射程。绕南线可在两座石岛落脚，旅风靴能帮银羽隼一气越过主河。',
      'A booted falcon can take the ember on turn 1 and foil the ambush. Fire a Sailbow from the north channel at the hill three hexes away, beyond the Arbalist. Two southern islands give the falcon footing before crossing the main channel.'),
    outro:text('炉灰里浮出弥蓝的字迹。火光照不全，她在纸上抹了一层芦花浆，得让一道闪电穿过去才行。',
      'Luma’s handwriting emerged from ash. Firelight only revealed part of it. She had coated the paper with reed paste. Lightning would reveal the rest.'),
    home:[3,10],keep:[21,4],vets:[[2,8],[4,12]],recruits:wing,enemies:['archer','infantry','miner','mage'],
    allies:[['falcon',5,10],['gryphon',6,8],['tempest',5,7],['sunwing',5,11],['skybow',6,6],['ironwall',6,12]],
    enemy:[['archer',13,5],['mage',16,8],['rider',16,12],['falcon',15,4]],guards:[['boltguard',13,7],['archer',19,9],['thornbow',12,5],['runist',14,7]],
    posts:[[6,10,0,'炭灯','Wick'],[13,7,0,'炭棚','Coal shed'],[20,11,0,'解密炉','Cipher kiln']],
    ambush:[[2,[['outrider',4,8],['archer',6,9],['thornbow',7,10],['groveblade',5,12],['lamplancer',5,10],['wispwing',4,11]],null,0],[4,[['thornbow',13,10],['miner',14,11]]],[7,[['falcon',7,5],['gryphon',8,6]]]],
    villages:[[6,5],[12,10],[21,8],[19,13]],fragments:[[8,10],[13,6],[17,10]],
    goods:[['boots',5,9],['prism',7,6],['cloak',7,11],['elixir',13,8],['bell',9,12]],vault:['hourglass',17,11],
    plan:[({fill,line,patch,road})=>{
      fill('h');line('w',2,[9,0],[10,7],[8,15]);line('w',2,[17,0],[16,6],[18,15])
      patch('m',2,[0,0],[24,15],[13,1]);patch('f',2,[4,7],[21,10],[13,12]);patch('h',1,[13,7],[9,12],[17,10])
      road([3,10],[6,10],[9,12],[13,10],[17,10],[20,11],[21,4])
      road([6,10],[6,5],[13,5],[13,10]);road([13,5],[21,4]);road([16,8],[17,10],[19,13])
      patch('h',0,[9,12],[17,10],[13,7],[13,8],[7,6],[7,11],[12,5]);patch('f',0,[14,10])
    }]
  })

  flight({
    theme:'marsh',title:text('芦荡引雷人','The Reed Catchers'),speaker:'tempest',
    motif:text('雷井蓄能','Thunder wells'),w:32,h:20,limit:19,hardLimit:16,enemyLimit:10,fieldCap:14,gold:[38,16],works:true,defendKeep:true,
    goal:text('19 回合内给任意两座雷井各充电五次，守住主堡。轮末我方一级防御的井村消耗 1 金属充电一次，二级以上免费。夺井会拆防御，已充电量保留。',
      'Protect your keep and fully charge any two wells by round 19. Each held well with a palisade spends 1 metal per round end for 1 of 5 charges. Tier II or better charges for free. A capture removes defenses but keeps the charge.'),
    story:text('火烤出的信只有四个字，借雷回家。弥蓝当年曾在这里试飞，芦苇下三口井一直蓄着雷电。只要重新支起铁杆，她的船就能起飞。',
      'Four words emerged. “Bring me lightning, please.” Luma tested her first airship over these reeds. The three wells beneath them still hummed, waiting for new iron rods.'),
    tip:text('金属不足时优先给编号小的井充电。木石富余可改建石墙箭塔。充满的井能截断对应援军，失守也不掉电。',
      'Lower numbers spend metal first. Build stone towers if you have timber and stone to spare. A full well stays charged and cuts a wave of reserves.'),
    routes:text('首轮给一口井充电可吓退偷营队。北岸有石，南岸有木，东南有铁。南井旁的鹿背弓手擅长从林中射击，用风障近卫贴身护住采集队。第 6 回合留意北井后方。',
      'Charge a well in round 1 to repel the keep raid. Take northern stone, southern timber and southeast iron. Keep the Wind Guard beside gatherers facing the Stag Archer in the southern woods. Watch behind the north well on round 6.'),
    outro:text('雷井里的蓝光流上船舷，信纸上显出一片结冰的湖。弥鹿看到了妹妹留在湖面的手势。',
      'Blue light streamed up the hull. A frozen lake appeared on the letter, and Miro recognized the hand signals his sister had left on the ice.'),
    home:[4,10],keep:[27,9],vets:[[3,8],[3,12]],recruits:[...wing,'miner','smith'],enemies:['archer','miner','ironwall','rider','falcon'],
    allies:[['gryphon',10,6],['tempest',10,12],['sunwing',8,8],['falcon',9,14],['archer',8,6],['windward',10,10],['miner',8,14],['falcon',8,9]],
    enemy:[['ironwall',22,9],['archer',18,5],['briarbow',16,13],['mage',19,10],['archer',19,15],['falcon',14,6]],
    guards:[['smith',21,9],['archer',21,8],['boltguard',16,4]],
    posts:[[13,5,0,'北雷井','North'],[13,14,0,'南雷井','South'],[22,9,0,'东雷井','East']],
    ambush:[[6,[['rider',10,3],['thornbow',11,4]],null,0],[7,[['infantry',11,16],['mage',14,16]],null,1],
      [9,[['gryphon',15,9],['falcon',16,9]],null,2],[12,[['archer',21,14],['miner',20,13]]]],
    villages:[[13,5],[13,14],[22,9],[6,14],[17,9],[26,13],[25,5]],
    deposits:[['stone',9,5],['wood',9,15],['metal',15,15],['metal',19,7],['gem',15,4],['crystal',13,10],['stone',24,6],['wood',24,13]],
    fragments:[[12,7],[12,13],[18,9]],goods:[['bell',11,6],['prism',12,12],['cloak',11,14],['purse',8,12],['boots',10,7]],vault:['crown',19,11],
    wards:[ward('node',[19,7],'slagboar',{villages:3,hp:80,gold:24}),ward('fragment',[18,9],'shellback',{metal:3,equipped:1,fragments:2})],
    plan:[({fill,line,patch,road})=>{
      fill('w');line('f',3,[3,4],[4,10],[6,15]);line('.',3,[25,5],[28,10],[25,15])
      line('h',2,[8,5],[13,5],[18,5],[24,6]);line('f',2,[8,14],[13,14],[18,15],[24,13])
      line('h',2,[12,10],[17,9],[22,9]);patch('m',1,[4,6],[3,14],[25,10],[28,6])
      road([4,10],[9,5],[13,5],[18,5],[25,5],[27,9],[24,13],[19,15],[13,14],[9,15],[4,10])
      road([4,10],[17,9],[27,9]);road([13,5],[13,14]);road([18,5],[22,9],[19,15])
      patch('h',0,[9,5],[15,15],[19,7],[15,4],[13,10],[24,6],[21,8]);patch('f',0,[9,15],[24,13],[11,6],[12,12],[14,14],[15,14])
    }]
  })

  flight({
    theme:'frost',title:text('雁阵的缺口','A Gap in the V'),speaker:'falcon',
    motif:text('冰湖诱猎','Decoys on the ice'),w:19,h:15,limit:12,hardLimit:9,enemyLimit:7,fieldCap:10,gold:[24,10],
    goal:text('12 回合内救出两群雁。敌军行动后守住西林②和东林④，可分次。每片林还须击败对应猎手，或同时占住①和同侧诱饵位（西③、东⑤）引开猎手。两边可以用不同办法。',
      'Free both flocks by round 12. Hold west wood 2 and east wood 4 through the enemy reply, together or separately. In each wood defeat its hunter or staff both 1 and its decoy (west 3, east 5) to distract them. Mix both methods.'),
    story:text('船上的雷电一放，冻湖上出现了弥蓝的影子。两群雁被猎网困在林子里。她打了声唿哨，猎手们一齐看向冰面上的倒影。',
      'Lightning from the airship cast Luma’s shadow on the lake. Two flocks were netted in the woods. She whistled and the hunters turned as one to her reflection on the ice.'),
    tip:text('西幽影射手和东栗弓哨兵各守一片林。占住①和同侧诱饵位时，该猎手造成的普攻和该猎网守军承受的普攻伤害都降低 40%，不重复计算。援军不会接替猎手。',
      'The western Gloom Archer and eastern Thornbow each guard a wood. Staff 1 and its decoy to cut that hunter’s strikes and all strikes against the matching net by 40%. The effects do not stack. Recruits cannot replace them.'),
    routes:text('狮鹫取披风再上①，铁盾卫守③，银羽隼披上披风进西林。也可把披风给日翼使者，在平静的猞猁西侧水面映出假雁，腾出两人支援东林。风障近卫紧跟带火晶石的雷云术士，别让夜枭抓到落单者。西、东雁可分别截断第 2、3 轮伏兵。',
      'Hold 1 and 3 while a cloaked falcon enters the west wood. Or cloak a Sunwing on the water west of the calm lynx and send the two spare units east. Keep a Wind Guard beside the prism bearer to deny the owl a lone target. Free the west and east flocks to stop the round 2 and 3 raids respectively.'),
    outro:text('两行雁影拼成了一张航向图。弥鹿想起了当年的最后一班货。船莫名转了半圈，再也没离开这一天。',
      'The two formations drew a compass. Miro remembered that last flight. His ship had turned halfway round and never left that day.'),
    home:[9,12],keep:[9,2],vets:[[7,12],[11,12]],recruits:wing,enemies:['infantry','archer','falcon'],
    allies:[['ironwall',9,10],['gryphon',8,10],['falcon',6,10],['tempest',12,10],['sunwing',10,10],['windward',13,11]],
    enemy:[['archer',4,4],['mage',11,5],['lamplancer',9,6],['wispwing',15,7]],guards:[['thornbow',15,4]],
    posts:[[9,7,0,'唤雁丘','Calling hill'],[4,5,0,'西林猎网','West net'],[6,9,0,'西诱饵','West decoy'],[14,5,0,'东林猎网','East net'],[12,9,0,'东诱饵','East decoy']],
    ambush:[[2,[['archer',6,11],['rider',5,10]],null,1],[3,[['falcon',14,9],['tempest',13,10]],null,3]],
    villages:[[5,4],[13,4],[9,9]],fragments:[[7,7],[11,7],[9,5]],
    goods:[['cloak',7,10],['bell',11,10],['prism',13,9],['elixir',5,8]],vault:['aurora',8,6],
    plan:[({line,patch,road})=>{
      patch('m',2,[0,0],[18,0],[0,14],[18,14]);line('h',1,[4,4],[14,4]);patch('w',5,[9,7])
      patch('f',1,[6,5],[12,5],[6,9],[12,9]);patch('h',1,[9,7]);patch('.',1,[7,10],[11,10])
      road([9,12],[6,9],[6,5],[9,2],[12,5],[12,9],[9,12]);road([6,5],[9,7],[12,9])
      road([6,9],[9,7],[12,5]);road([9,12],[9,2]);patch('h',0,[9,7],[7,4],[10,4])
      patch('f',1,[4,5],[14,5]);patch('h',0,[4,4],[15,4],[11,7]);patch('f',0,[13,8])
    }]
  })

  flight({
    theme:'violet',title:text('不指北的罗盘','A Compass Without North'),speaker:'tempest',
    motif:text('风帆转舵','Turn the dial'),w:21,h:17,limit:14,hardLimit:12,enemyLimit:7,fieldCap:11,gold:[31,7],elites:['rider'],
    goal:text('14 回合内把罗盘从 0 依次转到 4、7、0。每轮末守住①舵轮并只驻一面帆。奇数回合②③④⑤分别转 +1、−1、−3、+3 格，偶数回合方向相反。八格首尾相接。停转累计 3 轮即败。',
      'Steer from 0 through 4, 7 and 0 in order by round 14. End a round with helm 1 and exactly one sail occupied. On odd rounds 2/3/4/5 turn +1/−1/−3/+3. Reverse on even rounds. The dial wraps every 8 steps. Lose after 3 stalls.'),
    fail:text('三次停转让船撞上了山壁。即使偏航也好过不动。','Three stalls drove the ship into the cliff. Turning the wrong way beats standing still.'),
    story:text('罗盘没有指针，风帆就是它的针。弥鹿摸到三处凹痕。先向南，再偏西北，最后才会找到真正的北方。',
      'The compass had no needle. Its sails did the pointing. Miro felt three notches. South first, then northwest. Only then would it show true north.'),
    tip:text('罗盘只有 0 到 7。走到 7 再加 1 就是 0。掌舵者不动，风向改变时撤走上一面帆的队伍。两面帆同时站人就会停转。',
      'After 7 comes 0. Keep a helmsman and clear the previous sail when switching. Two staffed sails stall the dial.'),
    routes:text('侧栏预报本轮转向。轻帆只转一格，重帆转三格。东帆靠近敌城，西帆有山挡箭，每个航向都可绕另一侧到达。',
      'Check the wind before committing. Light sails turn one step, heavy sails three. East sails face the keep. Western sails have mountain cover. Either bank can reach any heading.'),
    outro:text('罗盘缝里藏着三本飞行日志，写的都是今天。日志里三名试航员还在等救援，地点就在风暴正上方。',
      'Inside the compass lay three flight logs bearing today’s date. Three test pilots were still waiting for help above the storm.'),
    home:[10,14],keep:[16,3],vets:[[8,14],[12,14]],recruits:wing,enemies:['archer','mage','rider','ironwall'],
    allies:[['falcon',9,11],['tempest',13,11],['gryphon',7,10],['sunwing',10,12],['ironwall',10,11],['archer',13,12]],
    enemy:[['archer',14,7],['mage',12,5],['groveblade',6,7],['rider',17,9]],guards:[['ironwall',6,6],['archer',16,6],['thornbow',13,6]],
    posts:[[10,9,0,'舵轮','Helm'],[15,10,0,'东轻帆','East light sail'],[5,10,0,'西轻帆','West light sail'],[6,5,0,'西重帆','West heavy sail'],[14,5,0,'东重帆','East heavy sail']],
    ambush:[[4,[['rider',5,12],['thornbow',6,11]]],[6,[['falcon',14,12],['archer',16,11]]]],
    villages:[[8,7],[13,8],[4,6],[17,11]],fragments:[[9,8],[11,8],[10,5]],
    goods:[['cloak',8,10],['boots',6,10],['prism',13,10],['bell',11,11]],vault:['phoenix',10,6],
    plan:[({fill,patch,line,road})=>{
      fill('h');line('w',1,[0,7],[10,10],[20,7]);patch('m',2,[0,0],[20,16],[0,16])
      line('m',0,[8,4],[8,6]);line('m',0,[12,8],[12,10]);patch('f',2,[5,10],[16,7])
      road([10,14],[5,10],[6,5],[14,5],[15,10],[10,14]);road([5,10],[10,9],[15,10])
      road([10,14],[10,5],[16,3]);patch('h',0,[10,9],[5,10],[15,10],[14,5],[6,5],[9,8],[11,8])
    }]
  })

  flight({
    theme:'tide',title:text('最后三张座票','Three Seats Left'),speaker:'sunwing',
    motif:text('空岛撤员','Island evacuees'),w:26,h:18,realms:[0,2],limit:15,hardLimit:12,enemyLimit:9,fieldCap:13,gold:[32,16],defendKeep:true,
    goal:text('前 2 回合内须占过地表①安置村点亮信标，且至少一名试航员经风梯降落。15 回合内救出开局天空三人中的两人，并控制①。逾期、降落前折损两人或主堡失守即败。',
      'By round 2 take surface refuge 1 at least once to light the beacon and land a pilot via a lift. By round 15 land two of the three starting sky pilots and hold 1. Miss a deadline, lose two before landing or lose the keep to fail.'),
    fail:text('救援中断。前两轮既要占过①点亮信标，也要有试航员降落。若两人在降落前失联，同样失败。',
      'Rescue halted. Take 1 at least once and land a pilot by round 2. Losing two pilots before touchdown also ends the rescue.'),
    story:text('曦弦从三本日志里读出三种完全相反的天气。银羽隼、日翼使者和雷云术士各守一处空岛。风梯一次只能送下一队。',
      'Lyren read three impossible weather reports. A falcon, a Sunwing and a Stormcaller guarded separate isles. Each lift could lower one crew at a time.'),
    tip:text('进入地表即算救出。接应队伍别堵住风梯出口。即使换来新的同兵种，也无法代替原来的试航员。',
      'Landing counts immediately. Keep the lower exits open. A fresh recruit of the same type cannot count in place of a pilot.'),
    routes:text('北梯靠近弓手但离安置村近，南梯更安全。让地面狮鹫抢①，立刻把披风交给最慢的试航员。',
      'The north lift is exposed to archers but close to the shelter. The south is safer. Use a gryphon to take 1 and give the slowest pilot the cloak.'),
    outro:text('日历在脚下翻了三年。一名试航员带着弥蓝的口信。风暴北面还有一城难民，没人有能走过冰原的鞋。',
      'Three years fell away below the lifts. A pilot carried Luma’s message. A whole city was stranded beyond the storm without boots for the crossing.'),
    home:[4,9],keep:[22,9],vets:[[3,7],[3,11]],recruits:[...wing,'miner'],enemies:['infantry','rider','archer','falcon'],
    allies:[['gryphon',8,9],['ironwall',7,10],['tempest',7,7],['sunwing',7,11],['archer',8,8],
      ['falcon',19,5,2],['sunwing',17,12,2],['tempest',14,8,2]],
    enemy:[['rider',14,9],['mage',17,10],['archer',17,6],['falcon',12,12],['falcon',21,7,2]],
    guards:[['ironwall',16,8],['groveblade',17,11,2],['archer',17,5,2],['thornbow',19,8,2]],
    posts:[[13,8,0,'安置村','Refuge'],[8,4,2,'北风梯','North lift'],[7,13,2,'南风梯','South lift']],
    gates:[['wind',[10,6],[8,4]],['wind',[8,12],[7,13]]],
    ambush:[[4,[['falcon',17,6,2],['tempest',16,9,2]]],[5,[['stag',11,10],['archer',12,11]]],[8,[['infantry',15,7],['archer',16,6]]]],
    villages:[[13,8],[9,5],[15,13],[20,6],[10,10,2]],fragments:[[10,8],[12,9,2],[14,12]],
    goods:[['cloak',8,7],['boots',6,11],['elixir',16,7,2],['prism',10,9],['potion',11,12,2]],vault:['aurora',11,10,2],
    plan:[({fill,line,patch,road})=>{
      fill('w');line('f',3,[4,5],[4,12]);line('.',3,[20,5],[21,12]);line('h',2,[9,5],[13,8],[15,13])
      patch('.',1,[8,12],[11,10],[17,6]);road([4,9],[10,6],[13,8],[17,6],[22,9],[15,13],[8,12],[4,9])
      road([4,9],[13,8],[22,9]);patch('h',0,[10,8],[14,12],[10,9],[8,7])
    },null,({strait,line,patch,road})=>{
      strait(1,[8,4],[14,4],[19,5],[20,10],[17,12],[7,13],[10,10],[14,8],[8,4])
      line('h',1,[14,8],[17,12]);line('h',0,[14,8],[19,5]);patch('f',1,[12,4],[13,13])
      road([8,4],[14,8],[7,13]);road([19,5],[16,7],[17,12],[11,12],[7,13])
    }]
  })

  flight({
    theme:'dusk',title:text('八个没有名字的包裹','Eight Unmarked Parcels'),speaker:'gryphon',
    motif:text('前线工单','Winter orders'),w:34,h:21,limit:21,hardLimit:17,enemyLimit:12,fieldCap:15,gold:[38,18],works:true,defendKeep:true,
    goal:text('21 回合内保住主堡，在工坊新造四双旅风靴和四件影叶披风。每轮末，控制①邮站可寄一双靴，控制②邮站可寄一件披风。共寄八件。未控制的邮站每轮会丢一件待寄品。',
      'Protect your keep and craft four pairs of boots and four cloaks at a forge by round 21. Send eight parcels. Hold 1 to mail one crafted pair and 2 to mail one crafted cloak per round end. Unheld posts lose a waiting parcel.'),
    story:text('城里人把鞋和披风让给了孩子。弥蓝把订单寄给兄长，纸背的小字却写着别寄给我，分送两支先行队。',
      'The adults gave their boots and cloaks to the children. Luma sent the order to her brother. On the back she wrote, “Not for me. Send them to the two trail crews.”'),
    tip:text('只有本章在工坊打造的前四双靴和前四件披风会直接装箱，不进背包。每双靴要 3 木 1 金属，每件披风要 2 木 2 宝石。邮站失守每轮末损失一件对应待寄品，敌军得 6 金。',
      'The first four of each crafted here go directly into crates. Boots cost 3 wood and 1 metal. A cloak costs 2 wood and 2 gems. Each unheld post loses one waiting parcel per round end, giving the enemy 6 gold.'),
    routes:text('首轮抢下的邮站次轮派援军，第三轮南门有伏骑。东站南侧，根语师在林中会削弱反击。让云帆弓手从河面侧射丘上的法师，地面部队守邮路。西采宝石，东采木材，缺料去集市。',
      'Posts held in round 1 send help on round 2. Expect riders south on round 3. The Rootspeaker in the woods weakens counters. Fire a Sailbow from the river at the hill mage while ground troops cover the mail road. Gather gems west, timber east and trade for shortages.'),
    outro:text('第八个包裹里多了一根羽毛。弥蓝在羽管上划出三条短线，风暴以北的执政官正在把今天一页一页撕掉。',
      'The eighth parcel carried an extra feather. Three cuts on its shaft meant the magistrate beyond the storm was tearing today away, page by page.'),
    home:[16,4],keep:[17,17],vets:[[14,4],[18,4]],recruits:[...wing,'miner','smith'],enemies:['rider','archer','mage','ironwall','falcon'],
    allies:[['falcon',11,6],['tempest',20,6],['gryphon',22,7],['sunwing',14,7],['ironwall',16,7],['miner',10,5],['skybow',19,7],['groveblade',23,6]],
    enemy:[['infantry',8,12],['archer',10,13],['mage',24,12],['rootcaller',25,12],['falcon',18,12]],
    guards:[['ironwall',9,14],['thornbow',25,13],['smith',16,15]],
    posts:[[8,10,0,'西岭邮站','Boot post'],[25,10,0,'东河邮站','Cloak post']],
    villages:[[8,10],[25,10],[16,9],[11,16],[22,16],[27,6],[5,5]],
    deposits:[['gem',9,7],['wood',23,8],['wood',12,5],['metal',15,8],['stone',18,6],['crystal',20,10],['stone',13,15],['wood',22,14]],
    ambush:[[2,[['ironwall',11,7]],0],[2,[['archer',22,8]],1],[3,[['rider',14,8],['stag',18,8],['falcon',17,7]]],[4,[['rider',14,11],['stag',18,11]]],[6,[['miner',7,9],['archer',6,8]],null,0],
      [7,[['falcon',27,8],['tempest',26,9]],null,1],[11,[['rider',14,13],['mage',15,11],['thornbow',19,11]]]],
    fragments:[[10,8],[22,9],[17,12]],goods:[['purse',14,6],['cloak',12,7],['prism',21,8],['boots',20,7],['bell',16,8]],vault:['phoenix',16,12],
    wards:[ward('node',[20,10],'glowmoth',{buildings:3,gem:3,hp:90}),ward('fragment',[17,12],'mossbuck',{equipped:1,hp:90,metal:3})],
    plan:[({line,patch,road})=>{
      patch('h',6,[8,10]);patch('f',5,[25,7],[15,14]);patch('m',2,[0,3],[32,2],[3,19],[30,20])
      line('w',1,[25,0],[22,8],[24,13],[30,20]);line('w',1,[5,20],[10,14],[13,9],[10,0])
      line('m',0,[13,12],[15,11]);line('m',0,[18,11],[20,12])
      road([16,4],[8,10],[11,16],[17,17],[22,16],[25,10],[16,4]);road([16,4],[16,9],[17,17]);road([8,10],[16,9],[25,10])
      patch('h',0,[9,7],[15,8],[18,6],[20,10],[13,15],[10,8],[14,11],[15,11],[18,11],[19,11])
      patch('f',0,[23,8],[12,5],[22,14],[22,9],[26,9],[25,12]);patch('h',0,[24,12],[24,13])
    }]
  })

  flight({
    theme:'eclipse',title:text('风暴以北','North of the Storm'),speaker:'tempest',
    motif:text('双风合奏','Duet of winds'),w:34,h:22,realms:[0,2],limit:25,hardLimit:21,enemyLimit:13,fieldCap:16,gold:[45,21],defendKeep:true,court:true,
    goal:text('25 回合内守住主堡，左右各奏四拍即胜。每向最多领先另一向两拍。控制①后，奇数轮向右、偶数轮向左主动普攻命中并存活，每次交战记一拍。克制、击倒或曦弦在一格内改记两拍。执政官可不杀。',
      'Defend home and play four beats each way by round 25. Neither part can lead by more than two beats. Hold post 1. Strike right on odd rounds or left on even rounds. Hit and survive for one beat per combat, two for a favorable matchup, kill or Lyren within one hex. The magistrate can live.'),
    story:text('执政官把今天折了又折。只要时间停在大雪来临之前，北城的居民就不会冻死。弥蓝把八件空包裹扔到他脚下。人已经走了，你还在等谁？',
      'The magistrate had folded the day again and again. Time held before the first snow would spare his city. Luma cast eight empty parcels at his feet. “They’ve gone. Who are you waiting for?”'),
    tip:text('天空②在奇数轮导风，③在偶数轮导风。有人驻守时全军顺风普攻再加 15% 伤害。轮末同时控制①再补一拍。两层都能出手，正上正下、反击、技能不计拍。曦弦亲自出手也算领奏。',
      'Staff sky vane 2 on odd rounds or 3 on even rounds for +15% downwind strike damage on both layers. Hold it and post 1 at round end for a free beat. Vertical attacks, counters and skills cannot score. Lyren can conduct by attacking in person.'),
    routes:text('首轮守①截断偷营骑兵。砦弩卫与步兵相互掩护，飞兵别正面硬冲。让风障近卫贴身挡箭，雷云术士从林边顺风出手。风向变后从右侧出手。奏满一向可截援军，也能守驿城和风台让风自己奏完。',
      'Hold 1 in round 1 to stop the riders. The Arbalist shields the line from fliers. Keep a Wind Guard beside the Stormcaller against arrows and strike downwind from the trees. Attack from the right when the wind turns. Finish each part to stop raids or let the post and vanes play the duet.'),
    outro:text('最后一拍落下，法庭上方的雪终于落到了地上。第二天来了。弥鹿把妹妹的名字写回乘客簿，又在自己的年龄上加了三岁。曦弦看着一行雁飞向北方。这一次，天空只留下了一行雁影。',
      'On the final beat, the snow above the court reached the ground. Tomorrow came. Miro wrote his sister back into the passenger book and added three years to his age. Lyren watched the geese head north. Just one line of shadows crossed the sky.'),
    home:[5,16],keep:[28,5],vets:[[3,15],[6,18]],recruits:[...wing,'miner','smith','thornbow'],enemies:['mage','infantry','archer','rider','falcon','ironwall'],
    allies:[['gryphon',10,13],['tempest',11,14],['sunwing',9,14],['windward',10,12],['skybow',8,11],['falcon',9,16],
      ['falcon',19,13,2],['tempest',13,13,2],['sunwing',16,14,2]],
    enemy:[['infantry',16,10],['boltguard',18,10],['mage',22,11],['rider',24,11],['infantry',14,7],
      ['falcon',12,9,2],['sunwing',19,7,2]],
    guards:[['archer',27,7],['ironwall',26,6],['mage',29,7],['archer',19,9],['sunwing',17,8,2]],
    gates:[['wind',[8,14],[22,14]],['wind',[22,8],[10,14]]],
    posts:[[15,10,0,'北驿城','North post'],[22,6,2,'晨风台','Dawn vane'],[10,6,2,'暮风台','Dusk vane'],[28,5,0,'千日法庭','Court of Days']],
    villages:[[15,10],[12,15],[9,9],[20,14],[24,7],[25,13],[16,10,2],[21,12,2]],
    ambush:[[2,[['rider',9,15],['rider',8,18],['archer',8,17]],null,0],
      [4,[['falcon',11,15],['archer',12,14],['rider',10,16]],null,1],[4,[['archer',8,16],['mage',10,17]],null,2],[5,[['falcon',19,7,2],['archer',21,6,2]],null,1],[6,[['rider',11,16],['groveblade',12,17]]],
      [7,[['gryphon',12,8,2],['mage',9,7,2]],null,2],[9,[['archer',18,10],['ironwall',16,9]],null,1],
      [11,[['rider',21,13],['miner',19,14]],null,2],[14,[['mage',24,8],['archer',25,7]]]],
    fragments:[[12,11],[16,8,2],[23,10]],goods:[['prism',11,12],['cloak',12,13],['bell',9,13],['boots',15,13,2],['potion',20,11,2],['elixir',13,10,2]],
    vault:['crown',20,9],wards:[ward('fragment',[23,10],'sunscarab',{fragments:2,hp:90,attack:22})],
    plan:[({patch,line,road})=>{
      patch('h',4,[10,12],[15,7],[27,6],[24,15]);patch('f',3,[7,7],[22,11],[13,16])
      line('w',2,[4,0],[11,5],[16,11],[24,16],[33,18]);line('w',1,[0,11],[11,8],[19,8],[26,0])
      patch('m',2,[0,0],[2,20],[33,0],[33,21],[16,2]);patch('.',1,[15,10],[22,8],[19,11])
      road([5,16],[9,9],[15,10],[22,8],[28,5]);road([5,16],[12,15],[20,14],[25,13],[28,5])
      road([12,15],[15,10],[13,7],[9,9]);road([15,10],[20,14]);road([12,1],[11,5],[9,9]);road([19,2],[20,6],[22,8])
      road([7,6],[9,9]);patch('h',0,[12,11],[14,9],[17,10],[20,9],[15,15],[19,14],[18,10]);patch('f',0,[14,10],[14,11])
    },null,({patch,strait,line,road})=>{
      strait(1,[10,14],[10,6],[16,7],[22,6],[22,14],[16,14],[10,14])
      line('h',1,[10,6],[16,10],[22,6]);line('h',1,[10,14],[16,10],[22,14])
      patch('f',1,[10,8],[22,8],[16,13]);road([10,14],[10,6],[16,10],[22,6],[22,14])
      patch('h',0,[10,6],[22,6],[13,10],[19,7],[16,8])
    }]
  })


  const map=s=>M.mapOf(s)
  const marks=s=>map(s).landmarks
  const east=s=>s.round%2===1
  const vane=s=>east(s)?0:1
  const cell=(s,p)=>s.units.find(u=>M.distance(u,p)===0)
  const ally=(s,i)=>cell(s,marks(s)[i])?.side===0
  const owner=(s,i)=>s.villages[M.villageKey(marks(s)[i])]
  const ours=(s,i)=>owner(s,i)===0
  const own=s=>s.units.filter(u=>!u.side)
  const bit=(n,i)=>!!(n&(1<<i))
  const count=n=>[0,1,2].filter(i=>bit(n,i)).length
  const paid=(s,i)=>east(s)===(i<2)?3:1
  const order=[0,2,3,1,0]
  const gear=['boots','cloak']
  const course=[4,7,0]
  const turnBy=(s,i)=>[0,1,-1,-3,3][i]*(east(s)?1:-1)
  const compass=(angle,step)=>(angle+step+8)%8
  const sails=s=>[1,2,3,4].filter(i=>ally(s,i))
  const ready=(s,i)=>cell(s,marks(s)[i])?.side!==1&&own(s).some(u=>M.distance(u,marks(s)[i])<=1)
  // Windward cover is measured from the flag, not from an adjacent hex.
  // Position forecasts replace the moving unit rather than counting it twice.
  const upwind=(s,i,u)=>{
    const p=marks(s)[i]
    return (i?u.x>p.x:u.x<p.x)&&M.distance(u,p)<=2&&'hv'.includes(map(s).tiles[u.y][u.x])
  }
  const support=(s,i,actor)=>own(s).find(u=>u.id!==actor?.id&&upwind(s,i,u))
  const solo=u=>u.type==='leader'||u.gear==='cloak'
  const readable=(s,i)=>ally(s,i)&&(solo(cell(s,marks(s)[i]))||!!support(s,i))
  // Hunt leaders are identified by original muster order. A replacement
  // archer never inherits a defeated hunter's net.
  const hunter=(s,i)=>{
    const id=map(s).spawns.findIndex(u=>u.side&&u.type===(i?'thornbow':'archer'))+1
    return s.units.find(u=>u.id===id)
  }
  const staffed=(s,i,actor)=>{
    const staff=j=>own(s).some(u=>!M.distance(u.id===actor?.id?actor:u,marks(s)[j]))
    return staff(0)&&staff(2+2*i)
  }
  // Only the original guardian can lend aid. No pact record exists on older saves.
  const partner=s=>s.pact&&s.wild[s.pact.den].phase!=='angry'?M.pactUnit(s):undefined
  const scouts=(s,v)=>own(s).filter(u=>u.id!==v.id&&M.distance(u,v)===1)
  function reading(s){
    const owl=partner(s)
    return owl&&scouts(s,owl).some(u=>!u.acted&&(u.transport?.airborne||M.stats(u).mobility.fly)&&
      tailwind(s,u,owl)&&'hb'.includes(map(s).tiles[u.y][u.x]))
  }
  function conductor(s){
    const turtle=partner(s)
    return turtle&&scouts(s,turtle).some(u=>s.villages[M.villageKey(u)]===0)
  }
  function reflection(s,i,actor){
    const lynx=partner(s)
    if(!lynx||s.pact.ally||bit(s.quest.mask,i))return false
    return own(s).some(member=>{
      const u=member.id===actor?.id?actor:member
      return u.gear==='cloak'&&M.distance(u,lynx)===1&&map(s).tiles[u.y][u.x]==='w'&&
        (i?u.x===lynx.x&&u.y<lynx.y:u.x<lynx.x)
    })
  }
  const decoy=(s,i,actor)=>staffed(s,i,actor)||reflection(s,i,actor)
  const rescued=(s,i)=>ally(s,1+2*i)&&(!hunter(s,i)||decoy(s,i))
  const tailwind=(s,u,v)=>(v.x-u.x)*(east(s)?1:-1)>0
  function tactics(s,u,v,adj,from,to,add){
    if(s.chapter===11&&!u.side&&tailwind(s,u,v)){
      const p=marks(s)[1+vane(s)]
      if(!M.distance(u,p)||own(s).some(a=>a.id!==u.id&&!M.distance(a,p)))add(text('高空导风','Jet stream'),15)
    }
    if(!u.side||v.side)return
    if(s.chapter===0){
      const i=vane(s)
      if(!M.distance(v,marks(s)[i])&&support(s,i,v))add(text('上风掩护','Windbreak'),-25)
    }
    if(s.chapter===7)for(const i of [0,1]){
      if((hunter(s,i)?.id===u.id||!M.distance(v,marks(s)[1+i*2]))&&decoy(s,i,v)){
        add(text('冰面倒影','Ice decoy'),-40)
        return
      }
    }
  }
  const report=(...args)=>M.bookReport(...args)
  // Older saves tracked only fully released winds and a separate boss
  // objective. Preserve completed games and give a pending finale one beat.
  const beats=s=>s.quest.beats??[[0,0],[4,2],[2,4],[4,s.phase==='won'?4:3]][s.quest.mask]
  function playBeat(s,n,events){
    const i=vane(s),q=s.quest
    if(!q.beats){
      q.beats=beats(s)
      if(q.beats[1]<4)q.mask&=1
    }
    const cap=Math.min(4,2+q.beats[1-i])
    if(q.beats[i]>=cap)return
    q.beats[i]=Math.min(cap,q.beats[i]+n)
    if(q.beats[i]===4)q.mask|=1<<i
    report(events,(i?'向左 ':'向右 ')+q.beats[i]+'/4 拍',(i?'Left ':'Right ')+q.beats[i]+'/4 beats')
  }
  // Authored units always spawn before veterans. A replacement with the
  // same type must never count as an original pilot.
  const pilots=s=>map(s).spawns.flatMap((u,i)=>!u.side&&u.z===2?[i+1]:[])
  const carriers=s=>{
    if(s.chapter===5&&s.quest.carrier)return [s.quest.carrier]
    if(s.chapter!==9)return []
    return pilots(s).filter((id,i)=>!bit(s.quest.landed,i)&&s.units.some(u=>!u.side&&u.id===id))
  }
  const stranded=s=>count(s.quest.landed)+carriers(s).length<2
  const start=i=>[
    {mask:0},{step:0,stall:0},{step:0},{miles:[0,0]},{mask:0},{carrier:0,flame:0},
    {charge:[0,0,0]},{mask:0},{angle:0,legs:0,stalls:0},{landed:0,beacon:false},{made:[0,0],sent:[0,0]},{mask:0,beats:[0,0]}
  ][i]
  function init(s){s.quest=start(s.chapter)}
  function done(s,i){
    const q=s.quest
    switch(s.chapter){
      case 0:return bit(q.mask,i)
      case 1:return i<q.step
      case 2:return order.slice(0,q.step).includes(i)&&order[q.step]!==i
      case 3:return ours(s,i)
      case 4:return i?bit(q.mask,i-1):ally(s,i)
      case 5:return i<q.flame
      case 6:return q.charge[i]===5
      case 7:return i===0?ally(s,0):bit(q.mask,Number(i>2))
      case 8:return ally(s,i)
      case 9:return i===0?ours(s,0):count(q.landed)>=2
      case 10:return q.sent[i]===4
      case 11:return i===0?ours(s,0):i===3?progress(s).current===8:beats(s)[i-1]===4
    }
  }
  function progress(s){
    const q=s.quest
    switch(s.chapter){
      case 0:case 4:case 7:return {current:count(q.mask),required:2}
      case 1:return {current:q.step,required:4}
      case 2:return {current:q.step,required:5}
      case 3:return {current:q.miles[0],required:24}
      case 5:return {current:q.flame,required:3}
      case 6:return {current:[...q.charge].sort((a,b)=>b-a).slice(0,2).reduce((a,b)=>a+b),required:10}
      case 8:return {current:q.legs,required:3}
      case 9:return {current:Math.min(2,count(q.landed))+Number(ours(s,0)),required:3}
      case 10:return {current:q.sent[0]+q.sent[1],required:8}
      case 11:return {current:beats(s)[0]+beats(s)[1],required:8}
    }
  }
  function turn(s,events){
    const q=s.quest,v=vane(s)
    const mark=(slot,i)=>{
      if(bit(q.mask,slot))return
      q.mask|=1<<slot
      const name=marks(s)[i].name
      report(events,name.zh+' · 已完成',name.en+' secured')
    }
    switch(s.chapter){
      case 0:
        if(readable(s,v))mark(v,v)
        else if(!bit(q.mask,v))report(events,'旗语中断，检查上风处的接应队。','Signal lost. Check upwind cover.')
        if(s.round===2&&!q.mask)return ['lost','quest']
        break
      case 1:
        if(ready(s,q.step)){
          q.stall=0;q.step++
          report(events,'气球靠站 '+q.step+'/4','Balloon moored '+q.step+'/4')
        }else{
          q.stall++
          report(events,'气球滞留 '+q.stall+'/3','Balloon delayed '+q.stall+'/3')
          if(q.stall===3)return ['lost','quest']
        }
        break
      case 3:
        for(const i of [0,1,2,3])if(owner(s,i)!=null)q.miles[owner(s,i)]+=paid(s,i)
        report(events,'航权 '+q.miles[0]+' 里 · 敌 '+q.miles[1]+' 里','Air rights '+q.miles[0]+' · Rival '+q.miles[1])
        if(q.miles[1]>=25&&q.miles[0]<24)return ['lost','quest']
        break
      case 4:
        if(!ally(s,0))break
        if(ally(s,1)&&ally(s,2))report(events,'绞盘卡住了！撤出一端的队伍。','Jammed! Clear one of the two baskets.')
        else for(const i of [1,2])if(ally(s,i))mark(i-1,i)
        break
      case 6:{
        const stock=M.ecoStock(s,0)
        // The first low-tier well still needs real metal. A second may reuse that charge.
        const linked=conductor(s)&&!s.pact.used
        let spare=false
        for(const [i,p] of marks(s).entries()){
          const tier=M.fortLevel(s,p)
          if(!ours(s,i)||!tier||q.charge[i]===5)continue
          if(tier===1){
            if(spare){
              spare=false
              s.pact.progress++
              if(s.pact.progress===2)s.pact.used=1
              M.pactReport(events,'龟甲导电，'+p.name.zh+'省下 1 金属。','The shell powers '+p.name.en+' and saves 1 metal.')
            }else if(!stock.metal){
              report(events,p.name.zh+' 缺金属。',p.name.en+' needs metal.')
              continue
            }else{
              stock.metal--
              spare=linked
            }
          }
          q.charge[i]++
          report(events,p.name.zh+' 充电 '+q.charge[i]+'/5',p.name.en+' charge '+q.charge[i]+'/5')
        }
        // The first flash exposes the reed beds. Without it, a raiding party
        // slips onto the rear roads. Stationing a defender blocks that tile.
        if(s.round===1&&!q.charge.some(Boolean)){
          report(events,'雷井未亮，堡外芦苇丛里有伏兵！','The wells stayed dark. Raiders emerge from the reeds by the keep!')
          for(const [type,x,y] of [['rider',7,9],['thornbow',7,8],['mage',6,12],['falcon',6,11]]){
            const pos={x,y,z:0}
            if(cell(s,pos))continue
            const u=M.spawn(s,{...pos,type,side:1},true,events)
            events.push({kind:'recruit',id:u.id})
          }
        }
        break
      }
      case 7:
        for(const i of [0,1])if(rescued(s,i)){
          if(hunter(s,i)&&!staffed(s,i)&&reflection(s,i)){
            s.pact.progress|=1<<i
            M.pactReport(events,(i?'东':'西')+'猎手追着水影走远了。','The '+(i?'eastern':'western')+' hunter follows the reflection.')
          }
          mark(i,1+2*i)
        }
        if(s.pact?.progress&&q.mask===3)s.pact.used=1
        break
      case 8:{
        const set=sails(s)
        if(ally(s,0)&&set.length===1){
          q.angle=compass(q.angle,turnBy(s,set[0]))
          if(q.angle===course[q.legs])q.legs++
          report(events,'航向 '+q.angle+' · 已校准 '+q.legs+'/3','Heading '+q.angle+' · Fixed '+q.legs+'/3')
        }else{
          q.stalls++
          report(events,'须守舵轮且只驻一帆。停转 '+q.stalls+'/3','Staff the helm and one sail. Stalls '+q.stalls+'/3')
          if(q.stalls===3)return ['lost','quest']
        }
        break
      }
      case 9:
        if(!q.beacon||!q.landed){
          if(s.round===2)return ['lost','quest']
          report(events,'最后一轮，须点亮①并有一人降落。','Last chance to light 1 and land a pilot.')
        }
        break
      case 10:
        for(const i of [0,1])if(q.made[i]>q.sent[i]){
          if(!ours(s,i)){
            q.made[i]--
            s.gold[1]+=6
            report(events,marks(s)[i].name.zh+' 丢了一箱，敌方得 6 金。',marks(s)[i].name.en+' lost a parcel. Rival +6 gold.')
            continue
          }
          q.sent[i]++
          report(events,marks(s)[i].name.zh+' 寄出 '+q.sent[i]+'/4',marks(s)[i].name.en+' shipped '+q.sent[i]+'/4')
        }
        break
      case 11:
        if(ours(s,0)&&ally(s,1+v))playBeat(s,1,events)
        break
    }
  }
  function after(s,action,events){
    const q=s.quest
    if(s.chapter===5&&q.carrier&&!own(s).some(u=>u.id===q.carrier)){
      q.carrier=0;q.flame=0
      report(events,'护火队失散，返回①重新取火。','The carrier fell. Return to 1 for another ember.')
    }
    if(s.phase!=='playing')return
    if(s.chapter===9&&stranded(s)){
      s.phase='lost'
      s.reason='quest'
      return
    }
    if(s.side)return
    if(s.chapter===11&&action.kind==='attack'&&ours(s,0)){
      const u=own(s).find(a=>a.id===action.id)
      const hit=events.find(e=>e.kind==='strike'&&e.id===action.id&&e.damage>0)
      if(u&&hit&&tailwind(s,u,hit)){
        const v=s.units.find(a=>a.id===action.target)
        const led=own(s).some(a=>a.type==='leader'&&M.distance(a,u)<=1)
        const bonus=led||!v||M.matchup(M.stats(u).attacks[action.attack??0],v)>0
        playBeat(s,bonus?2:1,events)
      }else if(u&&hit&&u.x!==hit.x&&hit.z===0&&map(s).tiles[hit.y][hit.x]==='f'){
        const beetle=partner(s)
        if(beetle&&!s.pact.used&&M.distance(hit,beetle)<=2){
          const before=beats(s)[vane(s)]
          playBeat(s,1,events)
          if(beats(s)[vane(s)]>before){
            s.pact.used=1
            M.pactReport(events,'日轮把逆风的回声折成一拍。','The sun disc turns the headwind into a beat.')
          }
        }
      }
    }
    if(s.chapter===9&&!q.beacon&&ours(s,0)){
      q.beacon=true
      report(events,'①信标已点亮。胜利时仍需控制安置村。','Beacon 1 lit. Hold the refuge at the finish.')
    }
    if(s.chapter===10&&action.kind==='economy'&&action.op==='craft'){
      const i=gear.indexOf(action.type)
      if(i>=0&&q.made[i]<4){
        if(--s.bag[action.type]===0)delete s.bag[action.type]
        q.made[i]++
        report(events,marks(s)[i].name.zh+' 装箱 '+q.made[i]+'/4',marks(s)[i].name.en+' packed '+q.made[i]+'/4')
      }
    }
    if(!['move','travel'].includes(action.kind))return
    const u=own(s).find(u=>u.id===action.id)
    if(!u)return
    const i=marks(s).findIndex(p=>!M.distance(u,p))
    if(s.chapter===2&&i!==-1){
      const right=order[q.step]===i
      q.step=right?q.step+1:Number(i===order[0])
      u.mp=0
      report(events,(right?'回声吻合 ':'错音，重新起奏 ')+q.step+'/5',(right?'Echo matched ':'Restart tune ')+q.step+'/5')
    }
    if(s.chapter===5){
      if(u.id===q.carrier&&'wb'.includes(map(s).tiles[u.y][u.x])){
        q.carrier=0;q.flame=0
        report(events,'水雾打湿了灯芯，返回①重新取火。','The wick got wet. Collect a new one at 1.')
      }else if(q.flame===i&&(!q.carrier||u.id===q.carrier)){
        q.carrier=u.id;q.flame++;u.mp=0
        report(events,['火种在手，前往②加炭。','炭已加好，前往③。','炉火已燃。'][i],['Ember lit. Add coal at 2.','Coal loaded. Light 3.','Kiln lit.'][i])
      }
    }
    if(s.chapter===9&&action.kind==='travel'&&u.z===0){
      const n=pilots(s).indexOf(u.id)
      if(n>=0&&!bit(q.landed,n)){
        q.landed|=1<<n
        report(events,'试航员降落 '+count(q.landed)+'/2','Pilots landed '+count(q.landed)+'/2')
      }
    }
  }
  function valid(s){
    const q=s.quest,shape=start(s.chapter)
    if(s.chapter===11&&!Object.hasOwn(q,'beats'))delete shape.beats
    if(!shape||Object.keys(q).length!==Object.keys(shape).length||Object.keys(shape).some(k=>!Object.hasOwn(q,k)))return false
    const n=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max
    const vec=(v,length,max)=>Array.isArray(v)&&v.length===length&&[...v].every(i=>n(i,max))
    const end=s.side===1&&s.phase!=='playing'&&['timeout','quest','chronicle'].includes(s.reason)
    const elapsed=s.round-1+Number(end)
    const failed=s.reason==='quest'
    if(failed&&![0,1,3,8,9].includes(s.chapter))return false
    if(s.phase==='won'&&[0,1,3,4,6,7,8,10].includes(s.chapter)&&!end)return false
    switch(s.chapter){
      case 0:return failed?s.side===1&&s.round===2&&q.mask===0:n(q.mask,elapsed===0?0:elapsed===1?1:3)
      case 11:
        if(!Object.hasOwn(q,'beats'))return n(q.mask,elapsed===0?0:elapsed===1?1:3)
        return vec(q.beats,2,4)&&q.mask===Number(q.beats[0]===4)+2*Number(q.beats[1]===4)&&
          Math.abs(q.beats[0]-q.beats[1])<=2&&(s.round>=2||q.beats[1]===0)
      case 7:return n(q.mask,elapsed===0?0:3)
      case 1:return n(q.step,4)&&n(q.stall,3)&&q.step+q.stall<=elapsed&&failed===(q.stall===3)
      case 2:return n(q.step,5)
      case 3:{
        // Four fully occupied ports pay eight miles in total. Only a recorded
        // reroute can account for another two, even on the final round.
        const extra=s.pact?.used===1?2:0
        return vec(q.miles,2,33)&&q.miles[0]<=31+extra&&q.miles[1]<=32&&
          q.miles[0]+q.miles[1]<=8*elapsed+extra&&failed===(q.miles[1]>=25&&q.miles[0]<24)
      }
      case 4:return n(q.mask,3)&&count(q.mask)<=elapsed
      case 5:{
        const u=own(s).find(v=>v.id===q.carrier)
        return n(q.flame,3)&&(q.flame===0?q.carrier===0:!!u&&!'wb'.includes(map(s).tiles[u.y][u.x])&&(q.flame<3||!M.distance(u,marks(s)[2])))
      }
      case 6:return vec(q.charge,3,Math.min(5,elapsed))
      case 8:return n(q.angle,7)&&n(q.legs,3)&&n(q.stalls,Math.min(3,elapsed))&&failed===(q.stalls===3)&&
        (elapsed>q.stalls||!q.angle)&&(!q.legs||elapsed-q.stalls>=q.legs+1)&&(q.legs<3||q.angle===0)
      case 9:return n(q.landed,7)&&typeof q.beacon==='boolean'&&(q.beacon||!ours(s,0))&&
        failed===(stranded(s)||(elapsed>=2&&(!q.beacon||!q.landed)))
      case 10:return vec(q.made,2,4)&&vec(q.sent,2,Math.min(4,elapsed))&&q.sent.every((a,i)=>a<=q.made[i])
    }
  }
  function summary(s,T,L){
    const q=s.quest
    const status=ii=>ii.map(i=>winds[i]+(done(s,i)?'✓':'○')).join(' ')
    switch(s.chapter){
      case 0:return status([0,1])+' · '+winds[vane(s)]+(readable(s,vane(s))?T('可读',' ready'):T('缺人',' uncovered'))+
        (s.round<=2&&!q.mask?T(' · 2轮内首读',' · Read by R2'):'')
      case 1:return (winds[q.step]??'✓')+' · '+T('滞留 ','Delay ')+q.stall+'/3'
      case 2:return T('白青赤白金 · 先奇后偶','W J R W G · Odds first')
      case 3:return T('对手 ','Rival ')+q.miles[1]+'/25 · '+(east(s)?'①②':'③④')+' ×3'
      case 4:return status([0,1,2])+' · '+T('天空二选一','One basket')
      case 5:return ['① → ② → ③','② → ③','③','✓'][q.flame]
      case 6:return q.charge.map((x,i)=>winds[i]+x+'/5').join(' ')
      case 7:return [0,1].map(i=>winds[1+2*i]+(bit(q.mask,i)?'✓':rescued(s,i)?T('可救',' ready'):
        !hunter(s,i)||decoy(s,i)?T('进林',' enter'):T('猎手在场',' hunter'))).join(' · ')
      case 8:return T('航向 ','Dial ')+q.angle+' → '+(course[q.legs]??'✓')+' · '+(sails(s).length===1&&ally(s,0)?T('将到 ','Next ')+compass(q.angle,turnBy(s,sails(s)[0])):T('停转','Idle'))+' · '+T('误 ','Lost ')+q.stalls+'/3'
      case 9:return ((!q.beacon||!q.landed)?T('2轮内 灯','By R2 beacon ')+(q.beacon?'✓':'○')+T(' 首降',' pilot ')+(q.landed?'✓':'○')+' · ':'')+
        T('降落 ','Landed ')+count(q.landed)+'/2 · '+T('村','Refuge')+(ours(s,0)?'✓':'○')
      case 10:return T('靴 ','Boots ')+q.sent[0]+'/'+q.made[0]+T(' 披风 ',' Cloak ')+q.sent[1]+'/'+q.made[1]+T(' 寄/造',' sent/made')
      case 11:return status([0])+' · →'+beats(s)[0]+'/4 ←'+beats(s)[1]+'/4 · '+(east(s)?'②':'③')+(ally(s,1+vane(s))?'+15%':'○')
    }
  }
  function hint(s,i,T){
    const q=s.quest
    const held=ours(s,i)?T('我方','Ours'):T('未控制','Not held')
    const staff=ally(s,i)?T('驻军','Staffed'):T('待驻军','Unstaffed')
    const window=odd=>odd?T('奇数轮','Odd'):T('偶数轮','Even')
    switch(s.chapter){
      case 0:return window(!i)+' · '+staff+' · '+(support(s,i)?T('有掩护','Covered'):readable(s,i)?T('独读','Solo'):i?T('右侧缺接应','Cover from right'):T('左侧缺接应','Cover from left'))
      case 1:return q.step===i?(ready(s,i)?T('已接应','Covered'):T('待接应','Next')):''
      case 2:return T('停下奏响','Land to play')
      case 3:return held+' · +'+paid(s,i)
      case 4:return staff
      case 5:return i===q.flame?T('下一站','Next'):''
      case 6:return held+' · '+T('守备 ','Fort ')+(M.explored?.(s,marks(s)[i])===false?'?':M.fortLevel(s,marks(s)[i]))+' · '+q.charge[i]+'/5'
      case 7:{
        if(!i)return staff+' · '+T('配合③或⑤','Pair with 3 or 5')
        const wing=Number(i>2),u=hunter(s,wing)
        const info=!u?T('猎手已败','Hunter down'):decoy(s,wing)?T('已引开','Distracted'):
          M.explored?.(s,u)===false?T('猎手行踪不明','Hunter location unknown'):
          T('猎手 ','Hunter ')+(u.x+1)+', '+(u.y+1)
        return staff+' · '+info
      }
      case 8:return (i?(turnBy(s,i)>0?'+':'')+turnBy(s,i)+' · ':'')+staff
      case 9:return i?(!q.landed?T('第 2 轮内首降','First landing by R2'):T('从此下降','Descend here')):
        held+' · '+(q.beacon?T('已点灯','Beacon lit'):T('第 2 轮内点灯','Light by R2'))
      case 10:return held+' · '+T('待寄 ','Packed ')+(q.made[i]-q.sent[i])+' · '+q.sent[i]+'/4'
      case 11:return i===0?held:i===3?T('无需攻城','Siege optional'):window(i===1)+' · '+staff+' · '+beats(s)[i-1]+'/4'
    }
  }

  function front(s){
    const p=marks(s)
    switch(s.chapter){
      case 3:return p
      case 6:case 10:return p.filter((a,i)=>!done(s,i))
      case 9:return [p[0]]
      case 11:return [p[0]]
      default:return []
    }
  }
  function reserved(s,u){
    if(u.side)return false
    const p=marks(s),i=p.findIndex(a=>!M.distance(u,a)),q=s.quest
    if(s.chapter===0&&support(s,vane(s))?.id===u.id&&!done(s,vane(s)))return true
    if(s.chapter===1)return !!p[q.step]&&M.distance(u,p[q.step])<=1
    if(s.chapter===5&&u.id===q.carrier)return true
    if(s.chapter===9&&carriers(s).includes(u.id))return true
    if(i<0)return false
    switch(s.chapter){
      case 0:return !done(s,i)
      case 2:return true
      case 4:return !i||!done(s,i)
      case 7:
        if(!i)return [0,1].some(j=>!bit(q.mask,j)&&hunter(s,j))
        return !done(s,i)&&(i%2===1||!!hunter(s,Number(i>2)))
      case 8:return true
      case 11:return i<3&&(i===0||!done(s,i))
      default:return ours(s,i)&&front(s).includes(p[i])
    }
  }
  function funded(s){
    return s.chapter===6?s.quest.charge.filter(n=>n===5).length>=2:s.quest.made.every(n=>n===4)
  }
  function economy(s,quote){
    const q=s.quest,stock=M.ecoStock(s,0)
    const buy=cost=>{
      for(const [type,n] of Object.entries(cost)){
        if(stock[type]<n){
          const order=quote('buy',type)
          if(order)return order
        }
      }
    }
    if(s.chapter===6){
      const active=marks(s).filter((p,i)=>ours(s,i)&&!done(s,i))
      for(const p of active)if(!M.fortLevel(s,p)){
        const order=quote('fortify','village',{x:p.x,y:p.y,z:p.z})||buy(M.fortRanks[1].cost)
        if(order)return order
      }
      const metal=active.filter(p=>M.fortLevel(s,p)===1).length
      return buy({metal})
    }
    if(q.made.every(n=>n===4))return
    if(!M.economy.has(s,0,'forge'))return quote('build','forge')||buy({wood:3,stone:3,metal:2})
    for(const i of [0,1].sort((a,b)=>q.made[a]-q.made[b]))if(q.made[i]<4){
      const order=quote('craft',gear[i])||buy(M.economy.recipes[gear[i]].cost)
      if(order)return order
    }
  }
  // Every odd displacement on an eight-step dial is available. An even
  // nonzero displacement needs two turns. Prefer a sail already in place
  // unless it points away from an attainable one-turn target.
  function bestSail(s){
    const q=s.quest,delta=(course[q.legs]-q.angle+8)%8
    const options=[1,2,3,4].filter(i=>delta%2===0||compass(0,turnBy(s,i))===delta)
    const rate=i=>ally(s,i)?0:cell(s,marks(s)[i])?10:Math.abs(turnBy(s,i))
    return options.sort((a,b)=>rate(a)-rate(b))[0]
  }
  function ai(s){
    const p=marks(s),q=s.quest,c=s.chapter,units=own(s)
    const active=u=>!!u&&!u.acted&&u.mp>0
    const move=(u,a)=>({kind:'move',id:u.id,x:a.x,y:a.y,z:a.z})
    const eta=(u,a)=>{
      const d=M.distance(u,a)
      if(Number.isFinite(d))return d/M.stats(u).mp
      const gates=map(s).portals
      return 2+Math.min(...gates.map(g=>{
        const [from,to]=u.z===g.a.z?[g.a,g.b]:[g.b,g.a]
        return (M.distance(u,from)+M.distance(to,a))/M.stats(u).mp
      }))
    }
    const clear=(u,toward)=>{
      if(!active(u))return
      const options=M.moves(s,u.id,true).filter(a=>!p.some(b=>!M.distance(a,b)))
      const pick=options.sort((a,b)=>M.distance(a,toward)-M.distance(b,toward)||a.cost-b.cost)[0]
      if(pick)return move(u,pick)
    }
    const send=(u,dest)=>{
      if(!active(u))return
      const other=cell(s,dest)
      if(other?.side&&M.targets(s,u.id).includes(other.id))return
      return M.pursue(s,u,dest)
    }
    const free=units.filter(u=>!reserved(s,u)&&(u.type!=='leader'||units.length<=(c===7?3:2)))
    if((c===6||c===10)&&s.round<=2){
      const nodes=M.ecoMarkers(s).filter(a=>a.kind==='node')
      for(const type of (c===6?['metal','wood']:['wood','gem'])){
        if(nodes.some(a=>a.type===type&&a.side===0))continue
        for(const a of nodes.filter(a=>a.type===type&&a.side===undefined)){
          for(const u of free.filter(active).sort((u,v)=>M.distance(u,a)-M.distance(v,a))){
            if(u.mp===M.stats(u).mp&&M.distance(u,a)<=u.mp&&M.moves(s,u.id,true).some(b=>!M.distance(a,b)))return move(u,a)
          }
        }
      }
    }
    if(c===5&&q.carrier){
      const runner=units.find(u=>u.id===q.carrier)
      if(!active(runner))return
      const goal=p[q.flame],other=cell(s,goal)
      if(other&&!other.side&&active(other))return clear(other,goal)
      if(other?.side&&M.targets(s,runner.id).includes(other.id))return
      const field=M.routes(s,runner,[goal])
      const dry=a=>!'wb'.includes(map(s).tiles[a.y][a.x])
      const cost=a=>field.get(M.villageKey(a))?.cost??Infinity
      const next=M.moves(s,runner.id,true).filter(a=>dry(a)&&cost(a)<cost(runner)).sort((a,b)=>cost(a)-cost(b))[0]
      if(next)return move(runner,next)
      return
    }
    if(c===9&&count(q.landed)<2){
      for(const id of carriers(s)){
        const pilot=units.find(u=>u.id===id)
        if(!active(pilot))continue
        const link=M.portalAt(s,pilot)
        if(link?.can)return {kind:'travel',id}
        const gates=map(s).portals.slice().sort((a,b)=>M.distance(pilot,a.b)-M.distance(pilot,b.b))
        for(const g of gates){
          const block=cell(s,g.a)
          if(block&&!block.side&&active(block)){
            const action=clear(block,g.a)
            if(action)return action
          }
          if(cell(s,g.a)||cell(s,g.b))continue
          const action=send(pilot,g.b)
          if(action)return action
        }
      }
    }
    let goals=[]
    if(c===0){
      const i=vane(s)
      if(!done(s,i)&&ally(s,i)&&!support(s,i)){
        for(const u of free.filter(active)){
          const cover=M.moves(s,u.id,true).filter(a=>upwind(s,i,a))
            .sort((a,b)=>Number(map(s).tiles[b.y][b.x]==='v')-Number(map(s).tiles[a.y][a.x]==='v')||a.cost-b.cost)[0]
          if(cover)return move(u,cover)
        }
      }
      goals=[i,1-i].filter(j=>!done(s,j))
    }
    if(c===1&&!ready(s,q.step))goals=[q.step]
    if(c===2)goals=[order[q.step]]
    if(c===4){
      const ring=[1,2].find(i=>!done(s,i)&&ally(s,i))??[1,2].find(i=>!done(s,i))
      for(const i of [1,2])if(done(s,i)&&ally(s,i)){
        const action=clear(cell(s,p[i]),p[ring])
        if(action)return action
      }
      goals=[0,ring]
    }
    if(c===5)goals=[0]
    if(c===7){
      // Only the fastest scout can reach the west net before the first
      // ambush. Let another company fetch cover en route to the hill.
      if(s.round===1&&!q.mask){
        const scout=free.find(u=>active(u)&&!u.gear&&M.moves(s,u.id,true).some(a=>!M.distance(a,p[1])))
        if(scout){
          if(M.usable(s,scout,'cloak'))return {kind:'equip',id:scout.id,item:'cloak'}
          const cache=map(s).loot.find(t=>t.item==='cloak'&&M.lootAt(s,t))
          if(cache&&!cell(s,cache))for(const u of free.filter(a=>a!==scout&&active(a))){
            if(M.distance(u,cache)+M.distance(cache,p[0])>u.mp)continue
            if(M.moves(s,u.id,true).some(a=>!M.distance(a,cache)))return move(u,cache)
          }
        }
      }
      for(const i of [0,1])if(!bit(q.mask,i)&&!rescued(s,i)){
        goals=hunter(s,i)?[0,2+2*i,1+2*i]:[1+2*i]
        break
      }
    }
    if(c===8){
      const sail=bestSail(s)
      for(const i of sails(s))if(i!==sail){
        const u=cell(s,p[i])
        const action=!ally(s,sail)&&active(u)&&M.moves(s,u.id,true).some(a=>!M.distance(a,p[sail]))?
          move(u,p[sail]):clear(u,p[sail])
        if(action)return action
      }
      goals=[0,sail]
    }
    if(c===11)goals=[1+vane(s),2-vane(s)].filter(i=>!done(s,i))
    if(!goals.length)return
    if(units.length<=(c===7?3:2)){
      const hire=M.objectiveReinforcement(s,units.find(u=>u.type==='leader'))
      if(hire)return hire
    }
    const used=new Set()
    for(const i of goals){
      const goal=p[i]
      if(!goal)continue
      if(ally(s,i)){
        if(c===2||c===5)return clear(cell(s,goal),goal)
        continue
      }
      const choices=free.filter(u=>!used.has(u.id)).sort((a,b)=>eta(a,goal)-eta(b,goal))
      // A staggered arrival exposes the wings to the next raid. Assign
      // the healthiest unit that can actually land on the ice this turn.
      if(c===7&&!cell(s,goal)){
        const fliers=choices.filter(u=>active(u)&&M.moves(s,u.id,true).some(a=>!M.distance(a,goal)))
        fliers.sort((a,b)=>b.hp-a.hp)
        if(fliers.length)return move(fliers[0],goal)
      }
      const count=(c===11||c===4&&i>0||c===1)&&choices.length>=4?2:1
      for(const u of choices.slice(0,count)){
        used.add(u.id)
        const action=send(u,goal)
        if(action)return action
      }
    }
  }
  const broken=text('已失去接应。','Contact lost.')
  Object.assign(M.pactPlans??={}, {
    sky4:{
      type:'galeowl',title:text('听风换航线','A change of course'),
      valid:(s,p)=>p.used===0?p.progress===0:p.used===1&&p.progress>=1&&p.progress<=4&&s.quest?.miles?.[0]>=3,
      task:text('风鸮平静驻守或已入队。让另一名飞兵保留行动，守到轮末。站在风鸮邻格的山丘或桥上，奇数轮靠左，偶数轮靠右。',
        'With the owl calm or recruited, keep another flier on an adjacent hill or bridge through round end. Save its action. Stand left on odd rounds, right on even.'),
      reward:text('我方一座逆风港按顺风价结算，多得 2 里。全章一次。','One of your headwind ports earns the tailwind rate for 2 extra miles. Once per chapter.'),
      status:(s,p)=>p.used?text('已改航，额外获得 2 里。','Rerouted for 2 extra miles.'):!partner(s)?broken:
        reading(s)?text('已就位，守住逆风港。','In position. Keep a headwind port.'):
        east(s)?text('飞兵去风鸮左侧。','Fly left of the owl.'):text('飞兵去风鸮右侧。','Fly right of the owl.'),
      onRound(s,p,events){
        if(p.used||!reading(s))return
        const i=marks(s).findIndex((v,i)=>ours(s,i)&&paid(s,i)===1)
        if(i<0)return
        p.progress=i+1
        p.used=1
        s.quest.miles[0]+=2
        M.pactReport(events,'风鸮找到侧风，'+winds[i]+' 航权 +2 里。','The owl catches a crosswind. '+winds[i]+' earns 2 extra miles.')
      }
    },
    sky7:{
      type:'shellback',title:text('一线双井','Two wells, one current'),
      valid:(s,p)=>p.progress<=2&&p.used===Number(p.progress===2)&&p.progress<=s.round,
      task:text('青礁巨龟平静驻守或已入队。轮末另派一队守住与它相邻的我方村庄。要有两座未充满的一级井和至少 1 金属。',
        'With the turtle calm or recruited, hold an adjacent friendly village with another unit at round end. Have two unfinished tier 1 wells and at least 1 metal.'),
      reward:text('第一座井消耗金属后，第二座借龟甲导电，免费充一次。最多两轮。','Once the first well spends metal, the shell conducts a free charge to the second. Up to two rounds.'),
      status:(s,p)=>p.used?text('两次导电已用尽。','Both charges spent.'):!partner(s)?broken:
        text((conductor(s)?'已接地':'村中需驻军')+' · '+p.progress+'/2',(conductor(s)?'Grounded':'Staff the village')+' · '+p.progress+'/2')
    },
    sky8:{
      type:'mistlynx',stationary:true,title:text('冰面上的假雁','A false reflection'),
      valid:(s,p)=>p.progress<=3&&(p.progress&s.quest?.mask)===p.progress&&p.used===Number(!!p.progress&&s.quest?.mask===3),
      task:text('仅限猞猁平静驻守时。穿影叶披风停在它邻接的水面，西边水格骗西猎手，正北水格骗东猎手。另派一队守对应猎网至轮末。',
        'Only while the lynx guards peacefully. Hover in a Veil cloak on adjacent water, west for the west hunter or due north for the east. Hold the matching net with another unit through round end.'),
      reward:text('水影同时代替唤雁丘和同侧诱饵，享有相同减伤。救完该侧即失效。','The reflection replaces both the hill and the decoy with the same protection until that flock escapes.'),
      status:s=>s.quest.mask===3?text('两群雁已获救。','Both flocks safe.'):s.pact.ally||!partner(s)?broken:
        reflection(s,0)?text('西侧水影已成。','West reflection ready.'):reflection(s,1)?text('东侧水影已成。','East reflection ready.'):
        s.quest.mask===1?text('东侧需正北水影。','Use north water for the east flock.'):
        s.quest.mask===2?text('西侧需西边水影。','Use west water for the west flock.'):text('等待水面出现披风。','Awaiting a cloak over water.')
    },
    sky12:{
      type:'sunscarab',title:text('日轮反拍','A beat against the wind'),
      valid:(s,p)=>p.progress===0&&(p.used===0||p.used===1&&(s.quest?.beats?.[0]>0||s.quest?.beats?.[1]>0)),
      task:text('圣甲虫平静驻守或已入队。控制①后，逆风主动普攻命中它两格内地表森林中的敌人，攻击者须存活。',
        'With the scarab calm or recruited, control 1. Attack against the wind, hit an enemy in surface woods within two hexes of the scarab and survive.'),
      reward:text('逆风命中也记入本轮方向一拍，全章一次。不能突破两拍领先限制，满拍时保留机会。','Add one beat in this round’s direction, once. The two-beat lead cap still applies. A capped beat saves the chance.'),
      status:(s,p)=>p.used?text('反拍已奏。','Echo spent.'):!partner(s)?broken:!ours(s,0)?text('先控制①。','Secure 1 first.'):
        east(s)?text('向左命中，记右拍。','Hit left to score right.'):text('向右命中，记左拍。','Hit right to score left.')
    }
  })
  Object.assign(M.books.sky,{init,done,progress,turn,after,valid,front,reserved,ai,summary,hint,economy,funded,carriers,tactics})
})()
