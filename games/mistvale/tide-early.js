// Tidekin campaign I–IV. Each inlet has a dry way around it as well as a
// shorter swim. All three numbered locations are in story order.
;(() => {
  'use strict'
  const {draw,text,ward,tide}=globalThis.MV.tideKit

  // I. A horseshoe coast with two wrecks. The crossing at the north is
  // watched. A second rescuer can wade straight through the southern lagoon.
  draw({
    theme:'dawn',title:text('两只空甲','Two Empty Shells'),speaker:'coral',
    w:16,h:12,realms:[0],mission:'tide',limit:9,hardLimit:7,enemyLimit:5,fieldCap:6,gold:[17,0],
    motif:text('双礁救生','Reef rescue'),
    goal:text('9 回合内接回 ①② 的两名生还者。到礁上接人，送回 ③ 避难村。每队只可带一人。',
      'Pick up both survivors at ① and ② and return them to shelter ③ by round 9. Each unit can carry one survivor.'),
    story:text('涨潮钟响了，海面却往后退了整整一里。两头巨甲龟游回来，背上的缰绳都断了。澜汐，北礁有人在挥灯！南面也有一盏！',
      'The flood bell rang and the sea drew back a mile. Two shellbacks swam home with broken harnesses. Lansi, a lantern on the north reef! Another to the south!'),
    tip:text('救援队倒下，生还者退回原礁。让澜汐、卫队、重甲、祭司或佩戴回春铃者守③，载人队到邻格就能交人。山丘上的敌军隔格射击伤害 +45%，穿披风或紧邻上述护卫则变为 −20%。',
      'A fallen party loses its passenger. Station Lansi, a line, armor, healer or bell bearer on ③ to take passengers from adjacent teams. Enemy hill shots at range 2+ deal +45% damage. A cloak or an adjacent escort of these types turns that into −20%.'),
    routes:text('东岸山头能夹击潭心。巨甲龟守北栈桥，卫士取披风绕桥。南岸弓骑擅射被缠住的人，接应队可在林间等候，取南礁西侧疾风露折返。第 4 回合南岸来敌。',
      'The east ridge covers the lagoon. Hold the north pier with a shellback and skirt it with a cloaked guard. The southern Range Rider targets engaged units. Wait in the trees and use wind dew west of the reef to return before the round 4 raid.'),
    outro:text('捞上来的是两个守钟人。一人说自己敲了退潮，另一人赌咒听见的是涨潮。两枚钥匙都还挂在他们颈上。上游的双闸却已开了。',
      'Both survivors kept the bell. One swore he rang for ebb. The other heard flood. Both keys still hung around their necks, yet the twin gates upriver stood open.'),
    recruits:[...tide,'archer'],enemies:['infantry','archer','rider'],
    home:[2,7],keep:[13,3],vets:[],
    allies:[['tidelance',4,4],['coral',3,8],['siren',4,8],['turtle',4,5]],
    enemy:[['rider',10,3],['outrider',12,8],['archer',11,5]],
    guards:[['infantry',8,2],['archer',11,4],['runist',10,4],['infantry',11,6]],
    ambush:[[4,[['rider',13,10],['archer',12,10]]]],
    gates:[],fragments:[[4,3],[6,8],[5,5]],goods:[['elixir',7,9],['cloak',5,3],['bell',3,9]],
    vault:['phoenix',5,7],wards:[],
    villages:[[4,6],[12,6],[11,10]],
    posts:[[7,2,0,'北礁灯','North light'],[10,9,0,'南礁灯','South light'],[4,6,0,'避难村','Shelter']],
    deposits:[['wood',2,4],['stone',2,10],['metal',5,9],['gem',10,2],['crystal',11,9]],
    plan:[({patch,line,road})=>{
      patch('f',2,[1,3],[13,9]);patch('h',1,[4,1],[11,2],[12,4],[2,10])
      line('m',0,[0,1],[0,0],[2,0]);line('m',0,[15,7],[15,10])
      line('w',1,[7,0],[8,4],[9,8],[8,11]);patch('w',3,[8,6])
      patch('.',0,[5,5],[5,7],[6,8],[7,9],[8,2],[10,9],[11,9])
      road([2,7],[4,6],[4,4],[5,3],[7,2],[10,2],[13,3])
      road([13,3],[12,6],[12,8],[10,9],[11,10]);road([2,7],[3,9],[5,9],[7,9])
      patch('h',0,[7,2],[10,9],[11,5],[11,4],[10,4],[11,6]);patch('f',0,[5,3],[3,8],[2,4],[6,9],[11,9])
    }]
  })

  // II. Two long sluices and a central signal post. Forests on the west
  // punish armor, while a ridge of archers covers the shallow eastern bank.
  draw({
    theme:'moonwood',title:text('水线上的刻痕','Notches at High Water'),speaker:'tidelance',
    w:19,h:15,realms:[0],mission:'tide',limit:10,hardLimit:8,enemyLimit:7,fieldCap:8,gold:[22,6],
    motif:text('两度合闸','Twin sluices'),
    goal:text('10 回合内完成两次合闸。偶数回合敌军行动结束时，①② 均挂我旗且有友军站在 ③ 岗亭即计一次，可间断。',
      'Close the sluices twice by round 10. At the end of an even enemy turn, fly both flags ①② and station an ally at ③. The two holds need not be consecutive.'),
    story:text('老树干上有十二道新刻痕。每逢涨潮，闸缆就朝刻痕滑一格。守钟人说，只要把两轮涨潮都锁在闸外，就能露出水下操缆的绞盘。',
      'Twelve fresh notches scar the old tree. At each flood the cable slips down one notch. Keep two floods out, say the bell keepers, and the submerged winch will surface.'),
    tip:text('只占闸村还不够。让巨甲龟留在岗亭，祭司站在水里为它疗伤。偶数回合再抢旗也来得及，只要撑到敌军行动结束。',
      'Leave the shellback at the post and heal it from the water. You can take a flag on an even turn if it stays yours through the enemy reply.'),
    routes:text('西闸林道有披风，东闸水道旁有火晶石。第 3 回合西林有人绕后，第 5 回合东岸有弓手。首轮若错过合闸，先保住一翼再夺另一翼。',
      'Find a cloak by the west woods and a prism by the east channel. Watch for a western flanking party on turn 3 and bows in the east on turn 5. If a flood slips through, secure one wing before retaking the other.'),
    outro:text('绞盘上没有人，只有一圈缠紧的鱼筋。绞盘每转一圈就扯动山顶的一口小钟。缆绳尽头的铜牌，刻着铸潮官乌铎的印记。',
      'No one worked the winch. A loop of fishing line ran up the hill to a little bell that rang with every turn. A brass tag on the line bore the seal of Udor, the Tidewright.'),
    recruits:[...tide,'thornbow','groveblade'],enemies:['groveblade','archer','infantry','stag'],
    home:[9,12],keep:[9,2],vets:[[6,12],[12,12]],
    allies:[['turtle',9,10],['tidelance',6,10],['siren',12,10],['coral',8,11],['tidelance',11,10]],
    enemy:[['groveblade',4,4],['stag',6,4],['ironwall',12,4],['archer',15,4]],guards:[],
    ambush:[[3,[['groveblade',2,9],['archer',2,8]]],[5,[['thornbow',16,7],['infantry',15,8]]]],
    gates:[],fragments:[[4,7],[10,9],[14,8]],goods:[['cloak',5,9],['prism',13,9],['bell',9,9],['potion',6,6]],
    vault:['aurora',10,7],wards:[ward('node',[16,10],'sporeling',{gold:25,gem:3,hp:95})],
    villages:[[4,6],[14,6],[9,8],[9,4]],
    posts:[[4,6,0,'西闸','West sluice'],[14,6,0,'东闸','East sluice'],[9,8,0,'守潮岗亭','Watch post']],
    deposits:[['wood',5,10],['stone',12,11],['metal',7,8],['gem',11,8],['crystal',16,10]],
    plan:[({fill,patch,line,road})=>{
      fill('f')
      patch('m',1,[1,2],[17,2],[2,13],[16,13])
      patch('.',2,[9,2],[9,11]);patch('h',2,[15,5],[14,9]);patch('h',1,[8,5],[10,5])
      line('w',1,[0,6],[4,6],[6,9],[9,10],[12,9],[14,6],[18,6])
      line('w',0,[6,0],[6,5],[4,6]);line('w',0,[12,0],[12,5],[14,6])
      patch('.',1,[9,8],[4,6],[14,6]);patch('.',0,[11,10],[12,10],[6,10])
      road([9,2],[9,8],[9,12]);road([9,2],[4,4],[4,6],[4,8],[9,12])
      road([9,2],[14,4],[14,8],[9,12]);road([4,6],[9,8],[14,6])
      patch('h',0,[15,4],[8,5],[13,5],[12,11]);patch('f',0,[4,4],[5,9],[5,10],[16,10])
      patch('.',0,[10,7],[10,9],[13,9],[7,8],[11,8],[9,9],[2,8],[16,7],[15,8])
    }]
  })

  // III. The courier who knows the climb knows nothing of the coast.
  // Between them, a narrow rendezvous overlooked by a patrol.
  draw({
    theme:'ochre',title:text('一封信，两行脚印','Two Trails in the Salt'),speaker:'siren',
    w:23,h:16,realms:[0],mission:'tide',limit:11,hardLimit:9,enemyLimit:4,fieldCap:8,gold:[18,0],
    motif:text('盐滩换手','Relay at the salt flats'),
    goal:text('11 回合内在 ① 取密信，在 ② 驿站交给相邻友军，再由接信者送到 ③。优先交给剩余移动力最高的友军。信使阵亡须重来。',
      'Collect the letter at ①, hand it to the adjacent ally with the most movement at ②, then have that ally reach ③ by round 11. A fallen carrier resets the relay.'),
    story:text('铜牌的背面是一串账房暗记。山路的向导只肯送到晒盐棚。往后那一段要潜进船厂，得换一个没在关卡露过脸的人。澜汐，我认得接头的船匠。',
      'The tag bears a bookkeeper’s cipher. Our guide will carry the ledger as far as the drying shed. Beyond it, we need a face the sentries have never seen. Lansi, I know the shipwright who can read it.'),
    tip:text('取信、到驿站都耗尽移动。敌人对信使的普攻伤害 +30%。藏进树林、穿披风，或紧邻澜汐、卫队、重甲、祭司或回春铃携带者，可把加成变成 −35%。先移动护卫，让快兵接信。',
      'Collecting and reaching the shed spend all movement. Enemies deal +30% strike damage to the courier. Woods, a cloak or an adjacent escort such as Lansi, line, armor, a healer or a bell bearer turn this into −35%. Move guards first so the fast runner gets the letter.'),
    routes:text('盐脊射手看守直路。沿南弧水道分出接应队，西岸旅风靴留给第二棒。第 4 回合有巡兵切入驿站北侧，派巨甲龟守南桥。',
      'Marksmen watch the salt ridge. Send a relay party along the southern channel and save the western boots for the second runner. A patrol arrives north of the shed on turn 4. Hold the southern bridge with a shellback.'),
    outro:text('船匠把账本倒过来。纸上那些像鱼骨的细线，原来是船底的龙骨。乌铎把整支救生船队改成了撞闸的冲船。最后一页上，十二艘已经下水。',
      'The shipwright turned the book upside down. The fishbones on the page were keels. Udor had turned our rescue fleet into rams for breaking the gates. The last page marked twelve already afloat.'),
    recruits:[...tide,'archer','miner'],enemies:['infantry','miner','rider','archer'],
    home:[3,4],keep:[12,3],vets:[[5,3],[2,6]],
    allies:[['tidelance',5,5],['coral',4,6],['siren',4,7],['turtle',6,6],['tidelance',3,6]],
    enemy:[['miner',10,6],['archer',17,5]],
    guards:[['archer',10,7],['thornbow',15,8],['ironwall',18,5]],
    ambush:[[4,[['stag',11,8],['archer',13,8]]],[7,[['infantry',20,7],['mage',18,8]]]],
    gates:[],fragments:[[5,8],[11,12],[18,11]],goods:[['boots',5,7],['potion',9,9],['elixir',16,11],['cloak',6,8]],
    vault:['hourglass',14,12],wards:[ward('fragment',[18,11],'mistlynx',{fragments:1,attack:28,hp:90})],
    villages:[[7,4],[9,10],[19,9],[16,3]],
    posts:[[6,7,0,'账房暗格','Hidden ledger'],[13,11,0,'晒盐棚','Drying shed'],[20,5,0,'船匠暗门','Shipwright’s door']],
    deposits:[['wood',2,7],['stone',6,4],['metal',8,9],['gem',15,11],['crystal',18,9]],
    plan:[({fill,line,patch,road})=>{
      fill('h')
      line('m',1,[7,0],[19,0],[22,2]);line('m',0,[8,1],[8,5]);line('m',1,[12,5],[13,6])
      patch('m',1,[1,1],[21,13]);patch('.',2,[3,4],[12,3],[20,5],[13,11])
      patch('f',1,[5,7],[18,8]);line('w',2,[0,11],[6,11],[10,14],[15,14],[20,10],[22,10])
      patch('m',0,[0,0],[22,0]);line('w',1,[0,15],[19,15],[22,15])
      line('w',0,[8,11],[10,9],[14,9],[18,10]);patch('.',1,[9,10],[16,11],[19,9])
      road([3,4],[7,4],[9,6],[12,3],[16,3],[20,5])
      road([3,4],[6,7],[9,10],[13,11],[16,11],[19,9],[20,5]);road([9,6],[11,8],[13,11]);road([16,3],[16,7],[16,11])
      patch('f',0,[2,7],[6,8],[18,9]);patch('h',0,[10,7],[15,8],[16,6],[6,4])
      patch('.',0,[8,9],[9,9],[11,12],[14,12],[15,11],[18,11],[18,8],[20,7])
    }]
  })

  // IV. The east yard is fortified. Taking the two other yards and building
  // defenses is a viable alternative to a costly race through the narrows.
  draw({
    theme:'autumn',title:text('最后十二根龙骨','The Last Twelve Keels'),speaker:'turtle',
    w:29,h:19,realms:[0],mission:'tide',limit:18,hardLimit:15,enemyLimit:10,fieldCap:12,gold:[43,18],
    motif:text('封锁船台','Shipyard blockade'),
    goal:text('18 回合内拆完 12 艘冲船。每轮敌军行动后，我方每座船厂拆 1 艘，敌方每座造 1 艘。敌军先造满 15 艘即败。',
      'Dismantle 12 rams by round 18. After each enemy turn, each yard we hold dismantles one and each enemy yard builds one. Lose if the enemy builds 15 first.'),
    story:text('先头船已经到了双闸下游。船匠知道怎样抽出锁住龙骨的销钉，可他得有船台。拿下一座就能动手，拿下两座，工人们说不定能赶在下一批冲船前收工。',
      'The first rams have reached the lower gates. The shipwright can pull the locking pins from their keels, but he needs a slipway. A second yard could finish the work before the next fleet arrives.'),
    tip:text('敌人开局控制南、东两厂。先夺空着的西厂，抢木石加固，再切断南厂补给。两厂在手时，守成也能赢。',
      'The enemy starts with the south and east yards. Claim the free western yard, fortify it with timber and stone, then take the southern yard. You can win by holding two.'),
    routes:text('南线巨甲龟穿靴赶路，珊瑚弩手可从外海射守厂戟卫。北线海妖用火晶石破重甲。第 4 回合前占住南厂可截断林道伏兵。第 5 回合西厂北侧登陆，第 8 回合南湾告急。',
      'Boot the shellback and fire a Reef Archer from the sea at the southern sentinel. Use the prism on a Siren against northern armor. Hold the south yard before turn 4 to stop a woodland raid. Expect landings north of the west yard on turn 5 and in the south bay on turn 8.'),
    outro:text('最后一根龙骨沉下去时，木头里竟传来一声钟响。船匠撬开夹层，掉出一撮白盐和一枚空心钟舌。印泥还没干。仿造潮钟的作坊就在地下盐井。',
      'The last keel rang as it sank. From a hidden cavity the shipwright shook out salt and a hollow clapper. The seal was still wet. Someone was casting false tide bells in the salt mine below.'),
    recruits:[...tide,'archer','ironwall','smith','thornbow'],enemies:['rider','infantry','mage','archer','ironwall'],
    home:[3,11],keep:[24,4],vets:[[2,9],[2,13]],
    allies:[['tidelance',6,9],['foamrider',7,12],['turtle',6,13],['siren',5,9],['coral',5,12],['reefbow',5,13],['turtle',5,8]],
    enemy:[['ironwall',12,4],['archer',16,6],['mage',18,9],['ironwall',15,10],['stag',19,13],['miner',20,11]],
    guards:[['gravepike',14,15],['outrider',16,14],['ironwall',23,9],['runist',24,8]],
    ambush:[[4,[['outrider',10,15],['groveblade',12,15]],null,1],
      [5,[['groveblade',6,2],['rider',7,2],['archer',8,2]]],
      [8,[['gryphon',18,16],['tempest',17,16]]],[11,[['siren',20,7],['tidelance',21,7],['turtle',21,8]]]],
    gates:[],fragments:[[8,7],[11,12],[16,9]],goods:[['prism',6,7],['boots',7,13],['purse',8,11],['bell',11,14],['elixir',19,10]],
    vault:['crown',13,10],wards:[ward('fragment',[16,9],'slagboar',{equipped:1,buildings:3,hp:95}),
      ward('node',[17,6],'stormrook',{capital:2,gem:4,gold:21,hp:90})],
    villages:[[8,5],[14,15],[23,9],[5,15],[13,8],[21,4],[24,14]],siege:[23,9,'market'],
    posts:[[8,5,0,'西厂','West yard'],[14,15,0,'南厂','South yard'],[23,9,0,'东厂','East yard']],
    deposits:[['wood',6,8],['stone',7,10],['metal',10,13],['gem',12,14],['crystal',13,7],
      ['stone',9,5],['wood',11,15],['metal',19,5],['crystal',17,6],['wood',23,5],['stone',23,12]],
    plan:[({fill,patch,line,road})=>{
      fill('w')
      patch('.',5,[3,10],[24,5]);patch('f',3,[6,4],[3,14],[24,12]);patch('h',3,[14,9],[21,5])
      line('.',1,[4,10],[8,5],[13,4],[18,5],[23,5]);line('.',1,[3,12],[7,13],[14,15],[18,15],[24,12])
      line('.',1,[13,8],[18,9],[23,9]);patch('.',2,[14,15],[23,9])
      patch('m',1,[1,7],[1,15],[14,3],[26,2],[26,13])
      line('w',0,[11,6],[9,9],[13,13]);line('w',0,[17,12],[20,11],[23,11])
      road([3,11],[8,5],[13,4],[21,4],[24,4]);road([3,11],[5,15],[14,15],[24,14],[23,9],[24,4])
      road([8,5],[13,8],[14,15]);road([13,8],[16,9],[23,9]);road([5,15],[7,13],[13,10])
      patch('f',0,[6,8],[11,15],[23,5],[6,2],[8,2],[12,15],[13,15]);patch('h',0,[7,10],[9,5],[16,14],[19,5],[23,12])
      patch('.',0,[17,6],[6,7],[8,7],[8,11],[10,13],[11,12],[11,14],[12,14],[13,7],[13,10],[19,10],[18,16],[17,16],[18,9])
    }]
  })
})()
