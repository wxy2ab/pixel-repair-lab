// The Silent Rings. Forest formations, clues and supplies recover the names
// trapped in Arved's counting machines. All chapter positions are authored.
;(() => {
  'use strict'
  const M=globalThis.MV
  const {drawBook,text,ward,grove}=M.tideKit
  const chapter=spec=>drawBook('grove',{realms:[0],gates:[],wards:[],guards:[],recruits:grove,
    enemies:['infantry','archer','rider'],...spec})

  // I. Two almond-shaped copses joined by a risky road. The safer option
  // is to keep both fronts in supporting distance and lean into the trees.
  chapter({
    theme:'moonwood',title:text('少了半句的歌','Half a Song'),speaker:'dryad',motif:text('双声和鸣','Duets'),
    w:16,h:12,limit:9,hardLimit:7,gold:[17,2],enemyLimit:6,fieldCap:8,
    story:text('一株桦树替一个家族记住名字。今天，唱到母亲的名字时，两棵树都只唱了半句。青翎把耳朵贴上树干。另一半还在，只是需要有人应和。',
      'Each birch kept a family’s names. Today both birches sang only half of Mother’s name. Aelin listened against the bark. The other half was still there, waiting for an answering voice.'),
    goal:text('9 回合内让两棵树分别唱完。敌军行动后，树上要有一队友军，紧邻的森林里还要有另一队。两棵树可以分开完成。',
      'Restore both voices by round 9. Survive an enemy turn with an ally at a marked tree and a second ally on adjacent forest. Each duet counts permanently.'),
    tip:text('两棵树都算森林。林中结伴有精灵加成。两树都没唱完时，大路与平地上的我军受普攻 +45%。一棵树唱完就会让追兵迷路，赶快转场。',
      'Both trees count as woods. Pair elves there to boost their attacks. Until one duet is complete your forces on roads and plains take 45% more strike damage. Finish either song to confuse the pursuers.'),
    routes:text('西边大路看着近，敌骑却能沿路冲进树后。两队占林，把花灵留在两者之间。北枝的披风能帮前排挡住弓手。',
      'The west road lets riders reach your rear. Put pairs under cover and keep the dryad between them. Give the northern cloak to the unit facing the archer.'),
    outro:text('母亲的名字回来了。树却又唱了半句别人的话。“白鹿从来不会往回走。”',
      'Mother’s name returned. Then came a fragment in a stranger’s voice. “A white stag never walks backwards.”'),
    home:[2,6],keep:[13,5],vets:[],
    allies:[['groveblade',4,4],['thornbow',4,7],['dryad',4,5],['stag',3,8]],
    enemy:[['rider',9,6],['infantry',9,9],['archer',11,3]],
    guards:[['archer',11,7],['infantry',10,2],['mage',11,6],['ironwall',10,4]],
    ambush:[[3,[['rider',6,1],['archer',8,1]],null,0],[4,[['miner',7,10],['infantry',9,10]],null,1]],
    villages:[[5,6],[11,5],[11,9]],
    posts:[[8,2,0,'北桦','North birch'],[7,8,0,'南桦','South birch']],
    fragments:[[4,2],[8,6],[5,9]],goods:[['cloak',5,3],['bell',5,7],['potion',6,6]],vault:['phoenix',6,5],
    plan:[({patch,line,road})=>{
      patch('m',1,[0,0],[15,0],[15,11]);line('w',0,[0,10],[6,10],[14,11])
      patch('f',3,[6,3],[6,8]);patch('h',2,[11,3],[12,8])
      road([2,6],[5,6],[9,6],[13,5]);road([13,5],[11,9],[10,10],[7,10])
      patch('f',1,[8,2],[7,8]);patch('.',0,[6,9],[4,9],[11,10],[0,11],[1,11],[2,11],[3,11],[4,11],[5,11],[6,11])
      road([3,9],[3,11]);patch('w',0,[13,11],[12,11],[11,11],[10,11],[9,11],[8,11])
    }]
  })

  // II. Read the hoofprints in reverse, crossing the fords on successive
  // turns. The correct trace can be taken by four different companies.
  chapter({
    theme:'ochre',title:text('蹄印朝西','Hooves Point West'),speaker:'stag',motif:text('倒读鹿迹','Backward trail'),
    w:20,h:15,limit:12,hardLimit:9,gold:[16,4],enemyLimit:6,fieldCap:8,
    story:text('红泥上，一串蹄印从旱泉通到灰桥。鹿蹄下却绑着木板，前后倒着钉。路旁记事石写道，昨天从井到桥，过松，再登崖。我们得从它离开的地方查起。',
      'Hoofprints ran from a dry well toward a grey bridge. Someone had nailed the wooden hoof-shoes on backwards. A stone recorded yesterday’s route. Well, bridge, pine, cliff. We must start where it ended.'),
    goal:text('12 回合内倒着重走昨天的四站。每轮只能查一站，任意队停格调查。第三轮末暴雨冲掉山路，至少查出前两站，否则丢失线索。',
      'Retrace yesterday’s four stops in reverse by round 12. Only the first stop on a marker each round counts. Find the first two prints before rain washes the trail away at the end of round 3.'),
    fail:text('雨水抹去了蹄印。派鹿骑抢先上崖，另留一支小队在松林接应。','Rain erased the prints. Ride up the cliff and leave another company in the pines.'),
    tip:text('石头记下的正序是井、桥、松、崖。调查要反过来。可以让不同队在下一处附近等候，穿过标记不停下来不会调查。',
      'Read the stone backwards. Its forward order was well, bridge, pine, cliff. Stage a fresh team near the next stop. Passing through a marked hex does not search it.'),
    routes:text('查明崖顶和孤松后，我军从山丘或森林发动克制普攻，额外 +35%。让鹿背弓手沿孤松向东穿林，射击林外的骑兵。避开旱井铁卫，留给剑客绕后夺井。',
      'After the cliff and pine prints, favorable matchups from woods or hills add 35% strike damage. Send the Stag Archer east from the pine to shoot riders from the tree line. Slip a swordsman past the armored well guard.'),
    outro:text('井底是一双木鹿蹄，还有三块烙了税官印的木楔。原来有人想让我们一路追出森林。',
      'In the well lay a pair of wooden hooves and three wedges bearing the tax collector’s brand. Someone wanted our scouts out of the forest.'),
    home:[3,10],keep:[16,3],vets:[[2,8],[5,12]],
    allies:[['stag',6,7],['thornbow',5,8],['groveblade',6,11],['dryad',4,7],['briarbow',4,9]],
    enemy:[['rider',11,8],['outrider',13,6],['infantry',15,10],['groveblade',8,2]],
    guards:[['archer',10,4],['ironwall',15,11]],
    ambush:[[5,[['stag',16,12],['archer',17,10]],null,0],[8,[['falcon',11,7]]]],
    villages:[[4,4],[7,9],[12,4],[17,9]],
    posts:[[7,10,0,'孤松','Pine'],[14,11,0,'旱井','Well'],[8,4,0,'鹰崖','Cliff'],[11,7,0,'灰桥','Bridge']],
    fragments:[[6,3],[6,12],[12,8]],goods:[['boots',5,7],['prism',6,5],['potion',8,9],['cloak',9,11]],vault:['hourglass',12,10],
    plan:[({patch,line,road})=>{
      patch('m',2,[0,0],[19,14],[18,0]);patch('h',3,[9,4],[14,10])
      line('w',0,[10,0],[11,7],[10,14]);line('w',0,[11,8],[18,8],[19,9])
      line('f',1,[2,9],[5,5],[7,3]);line('f',1,[4,12],[9,10])
      road([3,10],[7,9],[11,7],[16,3]);road([7,9],[8,4],[12,4],[16,3])
      road([3,10],[8,12],[14,11],[17,9],[16,3]);patch('h',1,[8,4],[11,7]);patch('f',0,[7,10],[5,7],[6,5],[9,11],[8,9],[9,9],[10,9])
    }]
  })

  // III. A hex pincer can be made on any of three axes, including diagonals.
  chapter({
    theme:'autumn',title:text('拔楔的人','The Wedge Pullers'),speaker:'groveblade',motif:text('对向拔楔','Opposed pairs'),
    w:19,h:17,limit:11,hardLimit:9,gold:[21,8],enemyLimit:7,fieldCap:9,
    story:text('树根上插着两枚倒钩楔。硬拽会撕开整棵树。木匠把绳头递给青翎，自己绕到了树背后。',
      'Two barbed wedges held the roots apart. A straight pull would split the trunk. The carpenter handed Aelin one end of the rope and walked around the tree.'),
    goal:text('11 回合内拔出两枚木楔。敌军行动后，楔旁须有两支友军隔着楔正对站立。三条对轴任选一条，两处可分开完成。',
      'Pull both wedges by round 11. End an enemy turn with allies on two opposite neighbors of a wedge. Any of the three axes works. The two sites can be cleared separately.'),
    tip:text('站在楔上不算。最容易看清的是同列正上和正下两格。两边拉绳的人都要活到敌军行动结束。',
      'The center hex does not count. Try the two neighbors directly above and below in the same column. Both must survive the reply.'),
    routes:text('西楔上下都是密林，弓手可在南侧林中紧跟鹿骑，掩护两人拔楔，截断第三回合的西路来援。东楔朝敌一侧有断崖，优先用上下两格或西北和东南。',
      'Cover the west wedge from both forest hexes, with an archer in the trees just behind the stag. Pull it early to stop the turn-three raid. Cliffs narrow the eastern approach. Try north and south or northwest and southeast.'),
    outro:text('楔子里冒出了蜂蜜味。细细的铜管绕过树根，穿进南边的果园。收税人按桶在数一片林子的声音。',
      'The wedges smelled of honey. Fine copper pipes curled south into the orchards. The collector was counting the forest’s voices by the barrel.'),
    home:[9,14],keep:[9,2],vets:[[6,13],[12,14]],
    allies:[['groveblade',6,11],['stag',7,12],['dryad',9,11],['groveblade',12,12],['thornbow',11,11],['thornbow',8,12]],
    enemy:[['infantry',4,4],['rider',10,6],['rider',13,3],['mage',11,3],['archer',6,4]],
    guards:[['archer',15,6],['miner',11,5]],
    ambush:[[3,[['archer',3,9],['rider',4,6]],null,0],[5,[['groveblade',16,9],['stag',15,9]],null,1]],
    villages:[[4,11],[15,12],[9,7],[7,4],[12,4]],
    posts:[[5,6,0,'西楔','West wedge'],[13,5,0,'东楔','East wedge']],
    fragments:[[7,10],[11,9],[10,5]],goods:[['cloak',7,11],['prism',10,10],['bell',8,11],['potion',13,10]],vault:['aurora',9,9],
    plan:[({patch,line,road})=>{
      patch('m',2,[0,0],[18,0],[0,16],[18,16]);patch('h',3,[14,6],[5,5])
      line('m',1,[9,8],[9,10]);patch('f',3,[5,9],[13,9])
      road([9,14],[4,11],[3,7],[9,2],[15,6],[15,12],[9,14])
      road([9,14],[9,11],[7,9],[9,7],[9,2]);road([9,11],[11,9],[9,7])
      patch('m',0,[14,4]);patch('f',1,[5,6]);patch('f',0,[13,4],[13,6],[12,4],[14,5])
      patch('h',0,[5,6],[13,5],[15,6],[10,10])
    }]
  })

  // IV. Each consecutive harvest improves that orchard, up to three.
  // Defending a mature orchard beats trading all three every turn.
  chapter({
    theme:'dawn',title:text('一桶春天','A Barrel of Spring'),speaker:'dryad',motif:text('果园养蜂','Orchard hives'),
    w:28,h:18,limit:17,hardLimit:13,gold:[34,18],enemyLimit:9,fieldCap:12,defendKeep:true,
    story:text('管子尽头，蜂群在一口空桶上结成了团。只要把蜂箱搬回旧果园，蜜里就能重新长出花香。每换一次主人，蜜蜂都得从头认路。',
      'At the end of the pipes, a swarm clung to an empty barrel. Return the hives to their orchards and the scent of flowers will return to the honey. Each change of hands costs the bees their bearings.'),
    goal:text('17 回合内保住主堡，收满 30 桶蜜并同时保有两座满产果园。每轮敌军行动后我方果园出蜜，连续持有的第一、二、三轮起分别出 1、2、3 桶。易手后重算。',
      'Protect the keep and gather 30 barrels with two mature orchards by round 17. Each held orchard yields 1, then 2, then 3 per round after the enemy acts. A change of owner restarts growth.'),
    tip:text('城防反击可以拦下残兵，护住蜂箱。守牢两片成熟的果园每轮就有六桶。村旗易手的一刻，蜂群就会飞散。',
      'A palisade can repel a wounded intruder. Two mature orchards give six barrels per round. Losing a flag scatters that swarm immediately.'),
    routes:text('果园开始出蜜后，从该园两格内的森林向桥面普攻 +25%。北坡隔水掩护，根语师留在南林，第 4 回合贴身攻击无法近战反击的砦弩卫。抢东园时提防珊瑚弩手。',
      'After an orchard produces honey, strikes from woods within two hexes of it onto bridges gain 25%. Cover the river from the north ridge. On turn four, close in from the south woods with a Rootspeaker to deny the arbalist a counter. Watch for the Reef Archer at the east orchard.'),
    outro:text('第三十桶蜜底沉着一枚黑色种子。青翎把它掰开，里面响起矿工的咳嗽声。河的源头就在他们脚下。',
      'A black seed lay at the bottom of barrel thirty. Aelin split it open and heard a miner cough. The source of the river was under their feet.'),
    home:[4,8],keep:[24,12],vets:[[4,5],[4,11]],recruits:[...grove,'ironwall','archer','smith'],
    allies:[['groveblade',7,8],['thornbow',6,5],['dryad',6,9],['stag',8,6],['rootcaller',8,12],['miner',6,11],['thornbow',7,10]],
    enemy:[['rider',14,5],['infantry',16,9],['reefbow',18,7],['siren',19,10],['falcon',16,13],['rider',16,3]],
    guards:[['mage',21,10],['archer',18,4]],
    ambush:[[4,[['stag',5,14],['boltguard',7,14]]],[7,[['rider',13,2],['archer',16,4]]],[10,[['falcon',10,12],['stag',10,9]]]],
    villages:[[9,7],[14,5],[19,10],[10,13],[23,4],[21,14]],
    posts:[[9,7,0,'西梨园','Pear orchard'],[14,5,0,'北桃园','Peach orchard'],[19,10,0,'东杏园','Apricot orchard']],
    fragments:[[10,5],[12,12],[18,10]],goods:[['cloak',8,7],['prism',9,4],['bell',8,11],['purse',7,12],['boots',10,8]],vault:['crown',16,10],
    deposits:[['wood',6,6],['stone',8,10],['metal',12,6],['gem',16,8],['crystal',18,12],['stone',21,11],['wood',21,7]],
    wards:[ward('node',[18,12],'lanternbee',{villages:3,hp:90,gold:24})],
    plan:[({patch,line,road})=>{
      patch('m',2,[0,0],[27,17],[27,0]);patch('h',3,[14,4],[20,13]);patch('f',3,[8,8],[7,14],[21,7])
      line('w',1,[12,0],[12,8],[15,11],[14,17]);line('w',0,[15,11],[19,8],[25,8],[27,6])
      road([4,8],[9,7],[14,5],[23,4],[24,12]);road([4,8],[10,13],[18,12],[19,10],[24,12])
      road([9,7],[12,8],[16,8],[19,10]);road([14,5],[16,8],[16,13],[21,14])
      patch('f',1,[9,7],[19,10]);patch('f',0,[10,6],[11,9],[14,6]);patch('h',0,[10,5],[12,12],[12,6],[18,12],[16,8],[21,11])
    }]
  })

  // V. Both mine vents vent poison at the surface. The final spring
  // needs a healthy drinker, so healers matter after the descent too.
  chapter({
    theme:'frost',title:text('没有倒影的泉','A Spring Without Reflections'),speaker:'miner',motif:text('净水试饮','Clean water'),
    w:22,h:16,realms:[0,1],limit:16,hardLimit:13,gold:[28,8],enemyLimit:7,fieldCap:11,
    story:text('泉里映不出一个人影。每隔一会儿，黑雾就从两道矿井喷上来。老矿工提起半杯水，又放回去。“等井里干净了，我要看着自己的脸喝。”',
      'The spring reflected no faces. Black gas escaped from two mine shafts at intervals. An old miner filled half a cup, then put it back. “When the shafts are clean I’ll drink to my own reflection.”'),
    goal:text('16 回合内分别停在地下①②封井，再让一队生命至少八成的友军在地表③撑过敌军行动。每逢双数回合我方收兵时，每口未封的井对地表平地、道路和桥上的我军造成 6 点伤害，最低留 1。',
      'Stop on both vents below, then survive a reply at surface spring ③ with 80% HP by round 16. On even turns, each open vent costs allies on surface meadow, road or bridge 6 HP at the end of your move, down to 1.'),
    tip:text('地下队伍不用折返。把伤员藏在高地、林地或村庄，地表留一队带回春铃照看试饮者。先在泉边待命也行。',
      'The mine teams need not return. Shelter on hills, in woods or in villages. Keep the bell and a fresh volunteer by the spring. The volunteer may arrive early.'),
    routes:text('两支井下先遣队各有一条近路。西井绕过熔岩，东井的守军怕法术。泉西的山头能替花灵拦下东来的骑兵。',
      'The two mining parties have separate short paths. Skirt the western lava and use magic against the eastern guard. Hold the hill west of the spring against riders.'),
    outro:text('水面浮出了老人的脸。倒影先于他开口，轻轻数到十一。矿洞里的三块石头也跟着响了起来。',
      'The miner’s face appeared. His reflection spoke first, counting softly to eleven. Three stones answered from the hollow.'),
    home:[3,4],keep:[18,11],vets:[[2,7],[5,3]],recruits:[...grove,'miner','smith','runist'],
    allies:[['groveblade',6,5],['dryad',5,7],['thornbow',7,4],['stag',6,7],['miner',7,10,1],['runist',13,6,1],['groveblade',8,9,1]],
    enemy:[['rider',15,6],['archer',14,9],['infantry',16,7],['miner',11,10,1]],
    guards:[['archer',14,6],['smith',8,5,1],['ironwall',16,10,1],['ironwall',18,8,1]],
    ambush:[[4,[['runist',6,7,1],['miner',10,9,1]],null,0],[6,[['ironwall',15,9,1],['smith',17,6,1]],null,1],[7,[['rider',9,3],['archer',11,3]]]],
    villages:[[6,9],[15,10],[18,5],[11,8,1]],
    posts:[[7,5,1,'西气井','West vent'],[16,9,1,'东气井','East vent'],[11,6,0,'镜泉','Mirror spring']],
    gates:[['cave',[6,8],[5,10]],['cave',[12,4],[14,4]]],
    fragments:[[8,4,0],[9,8,1],[13,9,1]],goods:[['potion',8,5],['bell',7,7],['prism',12,6,1],['cloak',6,9,1]],vault:['aurora',10,7],
    plan:[
      ({patch,line,road})=>{
        patch('m',2,[0,0],[21,0],[0,15],[21,15]);patch('h',3,[6,9],[11,6],[17,5]);patch('f',2,[6,4],[15,10])
        line('w',0,[0,11],[9,9],[14,7],[21,7]);road([3,4],[6,8],[11,6],[18,5],[18,11])
        road([6,8],[6,9],[10,11],[15,10],[18,11]);road([3,4],[12,4],[11,6])
        patch('h',0,[11,6],[8,5],[10,6],[9,3]);patch('f',0,[7,7],[10,7])
      },
      ({patch,line,strait})=>{
        strait(1,[5,10],[6,6],[7,5],[11,8],[14,4],[16,9],[11,10],[5,10])
        patch('h',1,[8,5],[13,6],[16,9]);patch('w',1,[8,8],[14,8])
        line('r',0,[5,10],[7,10],[11,8],[16,9]);patch('.',0,[9,8],[8,9],[13,9],[6,7],[17,6])
      }
    ]
  })

  // VI. Overshooting loops back to zero. Alternating fixed-value stones
  // permits a short route with revisits, or a longer journey via cover.
  chapter({
    theme:'violet',title:text('沉默的十一拍','Eleven Silent Beats'),speaker:'thornbow',motif:text('石琴余音','Stone chimes'),
    w:18,h:16,limit:11,hardLimit:9,gold:[14,12],enemyLimit:6,fieldCap:8,
    story:text('石琴的刻度到十一就没有了。两下接着三下，五下接着三下，风一吹全乱了。青翎发现，有一块石头从不肯连响两次。',
      'The stone chime had just eleven marks. Two beats, three, five, then three. A gust scattered the rhythm. Aelin noticed the stones would never sound twice in succession.'),
    goal:text('11 回合内敲出恰好十一拍，再停到④。①加二、②加三、③加五。敲③须有友军站在①或②应和，或由佩火晶石者敲响。停格耗尽移动，同石不能连敲，超额清零。',
      'Reach eleven beats and stop at ④ by round 11. Stones ①②③ add 2, 3 and 5. For ③, either staff ① or ② or wear a Fire prism. Stops end movement. Repeats are silent. Overshooting resets the score.'),
    tip:text('零拍时敌军在湖区先声夺人，普攻山丘以外的目标 +55%。先在林中起调。双岸合奏时，湖边两块林地琴石上的友军受普攻 −40%。',
      'At zero beats, enemy strikes against targets off hills deal 55% more. Start in the woods. While both banks are staffed, companies on the two forest stones take 40% less strike damage.'),
    routes:text('二拍石有林地掩护，五拍石离敌弓很近。三拍石在湖西，是最好的接应地。第四回合敌人从南桥绕行。',
      'The two-beat stone has cover. The five-beat stone is exposed to bows. Stage by the three-beat stone west of the lake. Expect a southern raid on turn 4.'),
    outro:text('最后一拍落定，芦苇下升起一面铜镜。镜中有一队人，嘴巴张着却发不出声音。他们在对岸等船。',
      'At the last beat a copper mirror rose from the reeds. People stood in it, mouths open in silence. They were waiting across the water.'),
    home:[3,8],keep:[15,4],vets:[[2,6],[3,11]],
    allies:[['groveblade',5,6],['stag',5,9],['thornbow',6,7],['dryad',4,10],['stag',4,5]],
    enemy:[['archer',12,7],['rider',12,11],['infantry',10,3],['mage',13,5]],
    guards:[['archer',14,9],['ironwall',10,12],['runist',12,2],['groveblade',11,2]],
    ambush:[[4,[['rider',8,13],['infantry',6,12]]],[7,[['thornbow',8,2],['stag',6,3]]]],
    posts:[[7,4,0,'二拍石','Two beats'],[6,10,0,'三拍石','Three beats'],[11,8,0,'五拍石','Five beats'],[12,4,0,'铜镜','Mirror']],
    villages:[[5,4],[8,8],[12,12],[14,6]],fragments:[[7,6],[8,11],[13,7]],
    goods:[['boots',6,6],['elixir',5,10],['cloak',7,9],['prism',10,5]],vault:['hourglass',10,9],
    plan:[({patch,line,road})=>{
      patch('m',2,[0,0],[17,15],[0,15]);patch('h',2,[12,5],[13,10]);patch('f',2,[6,4],[5,11])
      patch('w',3,[9,8]);line('w',0,[9,0],[9,5],[10,11],[10,15])
      road([3,8],[7,4],[12,4],[15,4]);road([3,8],[8,8],[11,8],[12,4]);road([3,8],[6,10],[8,13],[12,12],[11,8])
      patch('f',1,[7,4],[6,10]);patch('h',0,[7,6],[10,5],[11,8],[10,9],[13,7]);patch('.',0,[8,11],[8,2],[11,9])
    }]
  })

  // VII. Three distinct companies must march. Each destination offers only
  // two beds. A single promoted scout cannot run the entire evacuation.
  chapter({
    theme:'tide',title:text('三家人的渡口','Beds Across the River'),speaker:'stag',motif:text('分渡安置','Separate shelters'),
    w:25,h:17,limit:15,hardLimit:12,gold:[22,11],enemyLimit:8,fieldCap:10,
    story:text('失语的人在西岸的柳树上挂出三条围巾。两座村庄各能收留两户。孩子们一认准谁牵着他们，就再也不肯换手。',
      'Three scarves hung on a west-bank willow. Each village had room for two families. Once a child took a hand there was no changing escorts.'),
    goal:text('15 回合内用三支不同的队伍，从①柳渡各接一户，送到②或③。每村至多两户。护送队阵亡，这户人家会返回渡口。',
      'By round 15 have three different teams each pick up one household at ① and escort it to ② or ③. Each village has two beds. A lost family returns to the ferry.'),
    tip:text('一队只能领一次人。渡口和村口都要及时让开。第二户进同一村庄前，记得先把上一支护送队移到旁边。',
      'Each team may escort once. Clear the ferry and both doors promptly. Move a previous escort aside before dispatching a second family.'),
    routes:text('先从柳渡接人，空手登东岸会遭 +45% 伏击。北线在山坡射击悬停的飞弓，南线让鹿背弓手借林掩护。护送队在林中、穿披风或紧邻英雄，受远程普攻 −40%。',
      'Collect a family first or take 45% more strike damage on the east bank. Shoot the Sailbow from the north ridge or escort families through the south woods with a Stag Archer. Escorts in woods, cloaked or beside a hero take 40% less ranged strike damage.'),
    outro:text('安顿好最后一户，母亲悄悄塞给青翎一把小小的镰刀。刀背刻着她失去的名字，还有卖出这个名字的集市。',
      'The last mother pressed a small sickle into Aelin’s hand. Its spine bore the name she had lost and the market where it had been sold.'),
    home:[3,8],keep:[21,8],vets:[[3,5],[3,11]],
    allies:[['stag',6,7],['groveblade',6,9],['thornbow',8,6],['dryad',7,10],['briarbow',9,11],['stag',5,8]],
    enemy:[['rider',15,4],['infantry',15,12],['archer',13,6],['mage',16,10],['skybow',14,8]],
    guards:[['reefbow',17,5],['ironwall',18,12]],
    ambush:[[5,[['rider',5,11],['archer',6,13]]],[8,[['siren',13,10],['falcon',13,5]]]],
    posts:[[7,8,0,'柳渡','Willow ferry'],[16,4,0,'北棚村','North shelter'],[16,12,0,'南棚村','South shelter']],
    villages:[[16,4],[16,12],[8,4],[7,12],[18,8]],
    fragments:[[10,5],[9,12],[15,8]],goods:[['boots',6,8],['potion',8,9],['cloak',7,7],['prism',9,6],['elixir',10,11]],vault:['phoenix',12,12],
    plan:[({patch,line,road})=>{
      patch('f',3,[7,12],[16,12]);patch('h',3,[9,5],[15,5]);patch('m',2,[0,0],[24,16],[23,0])
      line('w',1,[12,0],[11,7],[13,13],[12,16]);line('w',0,[13,8],[18,7],[24,4])
      road([3,8],[7,8],[9,5],[16,4],[21,8]);road([7,8],[9,11],[16,12],[21,8])
      line('f',0,[9,12],[10,11],[11,12]);patch('h',0,[10,5],[13,6],[13,5],[9,6],[15,8],[12,12])
      patch('f',0,[7,8],[7,7],[6,8],[16,11],[13,10],[14,11],[15,11])
    }]
  })

  // VIII. Each controlled market exchanges different ingredients. Orders
  // require three districts, with extra exchanges possible in any one.
  chapter({
    theme:'ember',title:text('名字的标价','The Price of a Name'),speaker:'groveblade',motif:text('赎回名册','Buy the records'),
    w:32,h:21,limit:21,hardLimit:17,gold:[42,15],enemyLimit:11,fieldCap:14,defendKeep:true,works:true,reserve:11,
    story:text('税吏把刻着名字的铜牌拆成六匣，分散在三家交易所。他们认契约不认刀剑。青翎收起剑，第一次对商人行了个礼。',
      'The clerks scattered six cases of nameplates between three exchanges. They would honor contracts but not blades. Aelin sheathed her sword and bowed to a merchant for the first time.'),
    goal:text('21 回合内保住主堡，建市场，赎回六匣。三所各至少一匣。每轮敌军行动后，每处我方交易所自动兑一匣，①收 5 木、②收 5 石、③收 2 宝石。',
      'Keep the castle, build a market and redeem six cases by round 21. Use all three exchanges at least once. Each held exchange trades once per round after the reply for 5 wood at ①, 5 stone at ② or 2 gems at ③.'),
    tip:text('三家都要兑过，但不必长期分兵。任何一家最多兑四匣。市场一倒交易暂停，已赎回的匣子不丢。哪家更容易守，就让哪家多兑几回。',
      'Each shop has up to four cases. Protect the market to keep trading. Redeemed cases are safe. Trade with all three shops but do most of the trading at your best defended one.'),
    routes:text('首轮建市场后买木材，留足 5 木守住①，兑匣可断西路伏兵。第八回合前再兑宝石匣，能断东路。根语师沿南林接近，用近战魔法对付盾卫，再让鹿骑进市。',
      'Build the market, buy timber and hold ① with 5 wood on turn one to stop the western raid. Trade gems before round 8 to stop the eastern one. Send the Rootspeaker through the south woods to strike the Iron Guard with melee magic before moving a stag in.'),
    outro:text('铜牌上六个不同的姓氏，都押着同一个手印。押印的人叫阿维德。青翎听过这个名字，母亲从前有位叫阿维德的学生。',
      'Six family names, one thumbprint. Arved. Aelin knew that name. Her mother had once taught a boy called Arved.'),
    home:[5,14],keep:[26,5],vets:[[5,11],[7,16]],recruits:[...grove,'miner','runist','smith','archer'],
    allies:[['stag',10,12],['groveblade',9,13],['dryad',7,12],['thornbow',8,10],['miner',9,16],['rootcaller',8,14],['thornbow',11,15],['stag',6,10]],
    enemy:[['archer',18,6],['rider',15,7],['ironwall',23,11],['mage',20,9],['rider',21,14],['stag',11,5],['outrider',16,12]],
    guards:[['infantry',22,10],['runist',24,12]],siege:[23,11,'market'],
    ambush:[[2,[['ironwall',6,9],['boltguard',7,8]],null,0],[4,[['rider',6,6],['infantry',9,6]]],[8,[['stag',19,15],['archer',21,13]],null,2],[12,[['mage',14,5],['rider',12,7]]],[16,[['ironwall',17,17],['falcon',18,16]]]],
    posts:[[10,9,0,'木券市','Timber exchange'],[15,15,0,'石券市','Stone exchange'],[23,11,0,'宝石市','Gem exchange']],
    villages:[[10,9],[15,15],[23,11],[7,5],[13,4],[18,8],[23,17],[26,14]],
    fragments:[[13,9],[16,13],[22,12]],goods:[['purse',8,12],['prism',11,10],['cloak',12,14],['boots',8,15],['bell',14,14]],vault:['crown',19,12],
    deposits:[['wood',8,11],['stone',11,16],['gem',18,11],['metal',13,7],['crystal',22,15],['wood',23,6],['stone',25,10]],
    wards:[ward('node',[22,15],'shadefox',{villages:3,capital:2,gold:20})],
    plan:[({patch,line,road})=>{
      patch('f',4,[9,9],[25,14]);patch('h',4,[15,16],[24,6]);patch('m',2,[0,20],[31,0],[0,0],[30,20])
      line('m',1,[13,2],[17,4],[21,6]);line('w',1,[0,16],[10,18],[15,11],[19,10],[24,15],[31,16])
      road([5,14],[10,9],[13,4],[18,8],[26,5]);road([5,14],[15,15],[23,11],[26,5])
      road([10,9],[15,15],[18,8],[23,11]);road([15,15],[23,17],[26,14],[26,5])
      patch('f',1,[8,11],[11,10],[23,6]);patch('h',0,[11,16],[18,11],[13,7],[22,15],[25,10],[21,13])
      patch('f',0,[20,13],[21,12],[22,11]);patch('.',0,[16,13],[19,12],[22,12],[14,14],[13,9],[19,15],[18,16])
    }]
  })

  // IX. Guard positions are bound to their starting hex, not to the
  // current occupant. Lure a watchman away, defeat it, then take the seal.
  chapter({
    theme:'dusk',title:text('不眠的印官','The Sleepless Clerks'),speaker:'thornbow',motif:text('夺印潜行','Seal hunt'),
    w:24,h:18,limit:16,hardLimit:13,gold:[27,13],enemyLimit:8,fieldCap:10,
    story:text('税塔的三名印官从不换班。有人看守铜牌，有人保管旧地图，还有人把日出的方向盖在一张空白纸上。',
      'Three watchmen never left their towers. One kept the nameplates, one the old maps and one stamped the direction of sunrise on blank paper.'),
    goal:text('16 回合内击败三处原守卫，再让友军停在各自的印台。守卫被引开时不能偷印。每夺一印就切断该塔的伏兵。',
      'By round 16 defeat the original tower guards, then occupy each seal. Luring the guard away is not sufficient. Each seal taken cancels that tower’s ambush.'),
    tip:text('先对付西边两塔，抢在第三、五回合敌军出发前封印。可以把守卫引离印台，等它倒下后再踏进去。',
      'The first two towers dispatch raiders on turns 3 and 5. Draw each guard into a fight and then occupy its seal when it falls.'),
    routes:text('让鹿背弓手在火晶石旁的林缘射下磷火夜枭。南塔由根语师贴林缠住盾卫，铭文师从后方施法。两队汇合后再夹击东塔。',
      'Shoot the Wisp Owl with a Stag Archer from the trees by the Prism. Have the Rootspeaker entangle the southern Iron Guard beside the woods while a Runecaster fires from behind. Rejoin for a pincer on the eastern tower.'),
    outro:text('三枚印合在一起，是一只向上飞的鸟。鸟腹藏着一张薄纸，上面只有一句话。“老师，你还记得去年下的雨吗？”',
      'The three seals printed a soaring bird. A strip of paper hid in its belly. “Teacher, do you still remember last year’s rain?”'),
    home:[4,9],keep:[20,8],vets:[[3,6],[3,12]],recruits:[...grove,'runist','ironwall','mage'],
    allies:[['briarbow',7,5],['rootcaller',6,7],['stag',7,11],['dryad',6,10],['runist',7,12],['ironwall',7,9],['thornbow',6,6]],
    enemy:[['archer',13,6],['rider',14,10],['rider',13,12],['infantry',15,5],['archer',16,12]],
    guards:[['wispwing',10,4],['ironwall',10,13],['runist',17,9],['mage',18,7],['thornbow',16,10],['rider',12,13]],
    ambush:[[3,[['falcon',8,2],['archer',11,3]],null,0],[5,[['ironwall',8,14],['miner',10,15]],null,1],[8,[['runist',15,9],['stag',14,8]],null,2]],
    posts:[[10,4,0,'晨印','Dawn seal'],[10,13,0,'暮印','Dusk seal'],[17,9,0,'夜印','Night seal']],
    villages:[[8,8],[13,4],[13,14],[19,12]],
    fragments:[[9,3],[9,14],[14,9]],goods:[['prism',8,5],['cloak',8,11],['bell',7,10],['potion',9,9],['elixir',14,11]],vault:['phoenix',15,8],
    plan:[({patch,line,road})=>{
      patch('m',2,[0,17],[0,0],[23,17],[23,0]);patch('h',3,[10,4],[10,13],[17,9]);patch('f',3,[7,6],[7,12],[14,9])
      line('m',0,[11,6],[12,9],[11,11]);road([4,9],[10,4],[13,4],[17,9],[20,8])
      road([4,9],[10,13],[13,14],[17,9]);road([4,9],[12,9],[17,9])
      patch('f',1,[8,5],[8,11]);patch('f',0,[9,12],[9,13]);patch('h',0,[10,4],[10,13],[17,9],[15,8])
    }]
  })

  // X. Rain falls on one branch per round in a known cycle. A team
  // may wait in a cloud. A second crew must hold the common cistern.
  chapter({
    theme:'zephyr',title:text('去年的雨','Last Year’s Rain'),speaker:'dryad',motif:text('逐云接雨','Catch the rain'),
    w:24,h:18,realms:[0,2],limit:16,hardLimit:13,gold:[28,13],enemyLimit:8,fieldCap:11,
    story:text('那一年，林子里整整一年没有下雨。青翎在风梯尽头看见三片厚厚的云。它们还在等地上的人把水缸揭开。',
      'There had been a whole year without rain. At the top of the wind lift Aelin found three heavy clouds. They were waiting for someone below to open the cistern.'),
    goal:text('16 回合内接齐三场雨。第 1 轮起按①②③循环下雨，敌军行动后须有友军站在当轮的天空云台，同时我方控制地表④水缸村。',
      'Collect all three rains by round 16. From round 1 the rain cycles through sky posts ①②③. End the enemy turn on the active sky post while holding surface village ④.'),
    tip:text('云台要站人，水缸村只看旗色。错过一场雨，三轮后还会再来。留住天空的先遣队，安排地表的快兵尽早上梯。',
      'Clouds need a garrison, the cistern only a flag. Each shower returns three rounds later. Reinforce the advance party early.'),
    routes:text('东侧风梯通向③，西梯在①旁。中云台两边是山脊，弓手能从这里掩护两翼。第 5 回合水缸村后会有人来夺旗。',
      'Climb the east lift for ③ and the west for ①. Archers on the ridges around the middle cloud cover both wings. The cistern faces a rear attack on turn 5.'),
    outro:text('第三场雨落在林子里，树干多出了一圈苍白的年轮。雨水冲去泥土，一条埋了整年的防火沟露了出来。',
      'The third shower left a pale ring in the trees. The rain washed away the earth and revealed a firebreak buried for a year.'),
    home:[11,14],keep:[12,3],vets:[[9,15],[13,15]],recruits:[...grove,'sunwing','falcon'],
    allies:[['groveblade',10,11],['dryad',12,12],['stag',8,11],['thornbow',13,11],['falcon',16,12],['thornbow',7,8,2],['sunwing',12,10,2],['groveblade',16,9,2]],
    enemy:[['rider',10,6],['infantry',15,6],['archer',12,5],['falcon',9,4,2],['gryphon',15,5,2],['infantry',12,6,2]],
    guards:[['archer',18,5,2],['mage',13,7]],
    ambush:[[4,[['falcon',5,5,2],['archer',8,7,2]],null,0],[5,[['stag',8,10],['groveblade',9,10]]],[7,[['gryphon',18,9,2],['tempest',17,7,2]],null,2]],
    posts:[[6,6,2,'朝云','Dawn cloud'],[12,7,2,'午云','Noon cloud'],[17,5,2,'暮云','Dusk cloud'],[11,9,0,'水缸村','Cistern']],
    gates:[['wind',[7,12],[5,8]],['wind',[17,11],[18,7]]],
    villages:[[11,9],[5,6],[17,8],[9,10,2],[15,8,2]],fragments:[[13,10,0],[8,6,2],[16,8,2]],
    goods:[['boots',9,11],['cloak',10,10],['bell',12,11],['prism',8,8,2],['potion',14,9,2]],vault:['aurora',11,8,2],
    plan:[
      ({patch,line,road})=>{
        patch('m',2,[0,0],[23,17],[23,0],[0,17]);patch('h',4,[11,8]);patch('f',3,[7,10],[16,10])
        line('w',0,[0,8],[11,9],[23,7]);road([11,14],[7,12],[5,6],[12,3],[17,8],[17,11],[11,14])
        road([11,14],[11,9],[12,3]);patch('f',1,[10,10],[12,11])
      },null,
      ({patch,strait,road})=>{
        strait(1,[5,8],[6,6],[9,4],[12,7],[15,5],[17,5],[18,9],[12,10],[5,8])
        patch('h',1,[10,7],[14,7]);road([5,8],[12,7],[18,7]);patch('.',0,[8,6],[9,10],[13,9],[15,8],[12,6])
      }
    ]
  })

  // XI. Adjacent fires can be smothered in one round. A woodland
  // line protects it without leaving valuable units on exposed roads.
  chapter({
    theme:'marsh',title:text('火线上的空位','A Gap in the Firebreak'),speaker:'groveblade',motif:text('截断火线','Fire line'),
    w:34,h:19,limit:16,hardLimit:13,gold:[42,24],enemyLimit:12,fieldCap:14,defendKeep:true,
    story:text('沟里有一条烧焦的斗篷。母亲曾在这里救过一批人，却没能叫回最后一个孩子。阿维德把那一年从每个人的记忆里抽走了。火又沿着旧路来了。',
      'Mother’s burnt cloak lay in the ditch. She had saved a crowd here, yet the last child never answered. Arved had taken that year from every living memory. Fire was coming back along the same road.'),
    goal:text('16 回合内守住主堡，灭掉五处火头。每轮敌军行动后，火头旁至少两格森林有友军驻守，即可永久灭火。第 9 轮结束前至少灭三处，否则火烧入城。',
      'Protect the keep and extinguish all five fires by round 16. Each fire needs allies in two neighboring forest hexes through the enemy reply. Extinguish at least three by the end of round 9 or the city burns.'),
    fail:text('第九轮结束时还有三处火头，风把火带进了城。','Three fires were still burning after round 9. The wind carried them into town.'),
    tip:text('别站在火头上。找相邻两处火头之间的森林，站一次就能帮两边。先处理中央三处，再派队去两翼。',
      'Never stand on a fire. A forest between two fires helps both. Tackle the three in the middle before spreading to the wings.'),
    routes:text('②③④两两共用林地。第二轮末若②还在燃烧，敌军就会借烟摸到主堡后方。让鹿背弓手从②南林掩护，携铃铁匠驻守③以南的村庄。东翼第三轮有伏兵，西翼第五轮有弓骑。',
      'The center fires share forest neighbors. If ② is still burning after round 2, raiders use the smoke to slip behind your keep. Cover ② from the south woods with a Stag Archer and station a smith with the Bell in the village south of ③. Expect eastern raiders on turn 3 and a Range Rider in the west on turn 5.'),
    outro:text('余火熄灭。斗篷下，青翎找到刻在石头上的一行字。“如果你还记得我，到老树下喊一声。”',
      'The embers died. Beneath the cloak a sentence was carved in stone. “If you remember me, call my name beneath the old tree.”'),
    home:[17,15],keep:[17,3],vets:[[14,16],[20,16]],recruits:[...grove,'archer','ironwall','smith'],
    allies:[['groveblade',13,12],['briarbow',14,12],['dryad',16,12],['stag',10,12],['stag',24,12],['groveblade',21,12],['thornbow',19,12],['smith',17,12],['groveblade',18,13]],
    enemy:[['rider',9,5],['rider',22,5],['mage',15,6],['archer',19,6],['wispwing',12,6],['infantry',24,7],['rider',16,6]],
    guards:[['archer',6,6],['runist',27,6]],
    ambush:[[3,[['ironwall',16,17],['archer',18,17]],null,1],[3,[['groveblade',28,9],['archer',27,10]],null,4],[5,[['outrider',5,9],['stag',7,11]],null,0],[10,[['gryphon',20,13],['mage',22,13]]]],
    villages:[[8,12],[25,12],[14,5],[21,5],[17,11]],
    posts:[[7,8,0,'西岗','West'],[15,9,0,'低枝','Bough'],[17,9,0,'树冠','Crown'],[19,9,0,'倒木','Snag'],[26,8,0,'东崖','East']],
    fragments:[[9,10],[22,9],[18,7]],goods:[['boots',11,11],['prism',15,12],['cloak',20,11],['bell',17,13],['purse',18,12]],vault:['aurora',16,11],
    plan:[({patch,line,road})=>{
      patch('m',2,[0,0],[33,0],[33,18],[0,18]);patch('h',3,[7,6],[26,6],[17,9])
      line('w',0,[0,12],[8,13],[17,13],[23,12],[33,12]);line('f',2,[5,9],[16,9],[28,9])
      road([17,15],[8,12],[7,8],[17,3],[26,8],[25,12],[17,15]);road([17,15],[17,3])
      patch('f',1,[7,8],[15,9],[17,9],[19,9],[26,8]);patch('h',0,[7,8],[15,9],[17,9],[19,9],[26,8])
      patch('f',0,[18,12],[20,11],[11,11],[14,10],[20,10])
    }]
  })

  // XII. The northern wedges keep the machine humming. The final duet
  // only counts after the enemy's court is empty and both ropes are free.
  chapter({
    theme:'eclipse',title:text('记住我的名字','Remember My Name'),speaker:'dryad',motif:text('唤醒年轮','Return the rings'),
    w:35,h:23,limit:24,hardLimit:20,gold:[42,25],enemyLimit:12,fieldCap:16,defendKeep:true,court:true,
    story:text('阿维德一直守着火里走失的弟弟的名字。他让整片森林和他一起忘掉那一年。如今他坐在老树对岸，手里捏着第三枚木楔。“拔掉它，你们也要记起火。”',
      'Arved had kept his lost brother’s name and made the whole wood forget the year of the fire. Across the river he held the third wedge. “If you pull it, you will remember the fire too.”'),
    goal:text('24 回合内守住主堡，在①②各以两队正对拔楔，再到③古树轮唱。敌军行动后，树心一队领唱，环林两个未唱过的位置各站一队。每轮唱一节，唱两节唤醒阿维德。若他战死，须唱满三节送别。',
      'Defend home by round 24. Pull wedges ①② with opposite neighbors. Then hold ③ and two unused forest hexes beside it through the enemy turn. One verse per round. Sing two to wake Arved, or all three to mourn him if he falls.'),
    tip:text('歌手可换位再唱。环林从正北起顺时针取前两处新站位。英雄或佩回春铃者在树心时，相邻歌队受普攻 −40%。若在环林领护，树心也能获得保护。两楔各能截断一路增援。',
      'Singers can move between verses. The first two new positions clockwise from north count. A hero or Bell bearer in the center shields ring singers against strikes (−40%). On the ring they shield the center. Each wedge cuts off one flank of reinforcements.'),
    routes:text('根语师贴着北楔东林对付铁卫，南路用穿靴鹿骑绕过飞弓。若走挽歌路线，古树正南的宝箱守卫能替你唱最后一节的一个声部。若已收服或击败它，就要自己补位。',
      'Engage the Iron Guard from the woods east of the north wedge with a Rootspeaker and send a booted rider past the southern Sailbow. On the elegy route the treasure guardian just south of the tree can sing a final part, unless already recruited or defeated.'),
    outro:text('青翎喊出了那个孩子的名字。母亲的声音从西枝传来，阿维德在东枝应和。新年轮里有哭声，有咳嗽，有一阵笑。这一回，没有哪一句少了一半。',
      'Aelin called the child’s name. Mother sang from the west branch. Arved answered from the east. The new ring held tears, coughing and a burst of laughter. This time every voice finished its song.'),
    home:[4,12],keep:[30,10],vets:[[3,9],[4,15]],recruits:[...grove,'runist','ironwall','smith','mage','archer'],
    allies:[['rootcaller',9,8],['thornbow',8,9],['dryad',7,10],['runist',8,7],['stag',9,16],['groveblade',8,15],['thornbow',9,14],['dryad',7,14],['ironwall',10,11]],
    enemy:[['ironwall',14,6],['archer',16,5],['skybow',15,14],['mage',16,15],['rider',20,9],['rider',22,15],['infantry',18,12],['archer',20,11]],
    guards:[['ironwall',28,10],['mage',28,11],['archer',30,13],['runist',26,8]],
    ambush:[[4,[['ironwall',12,5],['archer',14,7]],null,0],[5,[['rider',15,19],['stag',13,18]],null,1],
      [7,[['falcon',9,10],['mage',10,13]]],[9,[['mage',14,5],['archer',16,6]],null,0],
      [11,[['groveblade',16,16],['thornbow',17,17]],null,1],[15,[['rider',23,10],['archer',24,11]]]],
    posts:[[12,6,0,'北根楔','North wedge'],[14,17,0,'南根楔','South wedge'],[19,11,0,'古树','Old tree'],[30,10,0,'阿维德','Arved']],
    villages:[[8,6],[10,17],[16,10],[22,6],[23,15],[27,13]],
    fragments:[[10,7],[11,15],[21,11]],goods:[['boots',9,15],['prism',9,7],['bell',8,13],['cloak',11,11],['purse',6,12],['potion',16,11]],vault:['crown',19,12],
    deposits:[['wood',7,9],['stone',10,15],['metal',13,8],['gem',16,17],['crystal',22,12],['wood',25,12],['stone',27,8]],
    wards:[ward('village',[23,15],'mistlynx',{villages:3,equipped:1,promoted:1})],
    plan:[({patch,line,road})=>{
      patch('m',3,[0,0],[34,22],[34,0],[0,22]);patch('h',4,[14,5],[28,9]);patch('f',4,[13,17],[8,10],[19,11],[26,15])
      line('w',1,[15,0],[17,10],[18,14],[19,22]);line('w',0,[17,11],[22,10],[24,0])
      road([4,12],[8,6],[12,6],[22,6],[30,10]);road([4,12],[10,17],[14,17],[23,15],[30,10])
      road([4,12],[16,10],[19,11],[30,10]);road([12,6],[19,11],[14,17])
      patch('f',1,[12,6],[14,17],[19,11]);patch('h',0,[12,6],[14,17],[13,8],[16,17],[22,12],[27,8])
      patch('f',0,[13,6],[13,7],[7,9],[10,15],[25,12],[16,11],[21,11],[19,12])
    }]
  })


  const posts=s=>M.mapOf(s).landmarks
  const own=(s,p)=>s.villages[M.villageKey(p)]===0
  const at=(s,p)=>s.units.find(u=>!M.distance(u,p))
  const ally=(s,p)=>at(s,p)?.side===0
  const ground=(s,p)=>M.atLayer(s,p.z).tiles[p.y]?.[p.x]
  const around=p=>M.neighbors(p.x,p.y,p.z)
  const woods=(s,p)=>around(p).filter(h=>ground(s,h)==='f')
  const count=mask=>[1,2,4,8,16].filter(n=>mask&n).length
  const has=(mask,i)=>!!(mask&(1<<i))
  const sum=a=>a.reduce((n,v)=>n+v,0)
  const king=s=>s.units.some(u=>u.side&&u.type==='leader')
  const guard=(s,p)=>s.units.some(u=>u.side&&u.guard&&!M.distance(u.guard,p))
  const paired=(s,p)=>ally(s,p)&&woods(s,p).some(h=>ally(s,h))
  function axes(p){
    const cells=around(p)
    return cells.slice(0,3).map((q,i)=>[q,cells[i+3]])
  }
  const opposite=(s,p)=>axes(p).some(axis=>axis.every(q=>ally(s,q)))
  const number=i=>'①②③④⑤'[i]
  const trail=[2,0,3,1]
  const notes=[2,3,5]
  const echo=s=>posts(s).slice(0,2).some(p=>ally(s,p))
  const prices=[['wood',5],['stone',5],['gem',2]]
  const carriers=s=>s.quest.riders??[]
  const chorus=s=>s.quest.chorus??0
  const voices=s=>around(posts(s)[2]).filter((p,i)=>!has(chorus(s),i))
  const verses=s=>(6-voices(s).length)/2
  const voice=(s,p)=>ally(s,p)||!king(s)&&verses(s)===2&&!!M.wildAt?.(s,p)
  const score=s=>voices(s).filter(p=>voice(s,p))
  const notesNeeded=s=>king(s)?2:3
  const ringStatus=s=>around(posts(s)[2]).map((p,i)=>has(chorus(s),i)?'✓':voice(s,p)?'●':'○').join('')
  const outro=s=>s.chapter===11&&!king(s)?text(
    '第六根枝条垂下时，母亲的声音独自唱完了末句。青翎把兄弟俩的名字刻在同一圈年轮里。明年春天，两朵白花会在同一天开放。',
    'When the sixth branch bowed, Mother finished the last line alone. Aelin cut both brothers’ names into the same ring. Next spring two white flowers would open together.'):undefined
  const service=(t,i)=>!t.cases[i]||t.cases[i]<4&&sum(t.cases)+t.cases.filter(n=>!n).length<6
  const initial=i=>[
    {mask:0},{trail:0,searched:0},{mask:0},{honey:0,growth:[0,0,0]},
    {mask:0,drink:0},{beat:0,last:0,heard:0},{riders:[],served:[],beds:[0,0]},
    {cases:[0,0,0]},{mask:0},{mask:0},{mask:0},{mask:0,song:0}
  ][i]
  function init(s){s.quest=initial(s.chapter)}
  function done(s,i){
    const t=s.quest
    switch(s.chapter){
      case 1:return trail.indexOf(i)<t.trail
      case 3:return t.growth[i]===3
      case 4:return i===2?!!t.drink:has(t.mask,i)
      case 5:return i===3?!!t.heard:t.beat===11||t.last===i+1
      case 6:return i===0?t.riders.length+t.served.length===3:t.beds[i-1]===2
      case 7:return !!t.cases[i]
      case 9:return i===3?own(s,posts(s)[3]):has(t.mask,i)
      case 11:return i>=2?!!t.song:has(t.mask,i)
      default:return has(t.mask,i)
    }
  }
  function progress(s){
    const t=s.quest
    const [current,required]=[
      ()=>[count(t.mask),2],()=>[t.trail,4],()=>[count(t.mask),2],()=>[Math.min(t.honey,30)+Math.min(2,t.growth.filter(v=>v===3).length),32],
      ()=>[count(t.mask)+t.drink,3],()=>[t.beat+t.heard,12],()=>[t.served.length,3],
      ()=>[sum(t.cases),6],()=>[count(t.mask),3],()=>[count(t.mask),3],
      ()=>[count(t.mask),5],()=>[count(t.mask)+(t.song?notesNeeded(s):verses(s)),2+notesNeeded(s)]
    ][s.chapter]()
    return {current,required}
  }
  function mark(s,i,events,zh,en){
    if(done(s,i))return
    s.quest.mask|=1<<i
    M.bookReport(events,number(i)+' '+zh,number(i)+' '+en)
  }
  function shock(s,events){
    if(s.chapter!==4||s.round%2||s.quest.mask===3)return
    const amount=6*(2-count(s.quest.mask))
    let hit=0
    for(const u of s.units)if(!u.side&&!u.z&&'.rb'.includes(ground(s,u))){
      u.hp=Math.max(1,u.hp-amount)
      hit++
    }
    if(hit)M.bookReport(events,'矿雾伤及 '+hit+' 队，每队 −'+amount,'Fumes hit '+hit+' companies for '+amount+' HP')
  }
  function after(s,a,events){
    const t=s.quest,c=s.chapter,p=posts(s)
    if(c===3)for(const [i,h] of p.entries())if(!own(s,h))t.growth[i]=0
    if(c===6){
      const alive=t.riders.filter(id=>s.units.some(u=>!u.side&&u.id===id))
      if(alive.length<t.riders.length){
        t.riders=alive
        M.bookReport(events,'有一户失去护送，回到柳渡。','A family lost its escort and returned to the ferry.')
      }
    }
    if(s.phase!=='playing'||s.side||!['move','travel'].includes(a.kind))return
    const u=s.units.find(v=>!v.side&&v.id===a.id)
    if(!u)return
    const i=p.findIndex(h=>!M.distance(u,h))
    if(i<0)return
    if(c===1&&t.searched<s.round){
      t.searched=s.round
      if(i===trail[t.trail]){
        t.trail++
        M.bookReport(events,'找到一枚新蹄印。','A fresh hoofprint.')
      }else M.bookReport(events,'旧蹄印。下一轮再查。','An old print. Search again next round.')
    }
    if(c===4&&i<2)mark(s,i,events,'气井已封','Vent sealed')
    if(c===5){
      if(i===3){
        if(t.beat===11)t.heard=1
        else M.bookReport(events,'铜镜还没听满十一拍。','The mirror needs eleven beats.')
      }else if(t.beat<11){
        u.mp=0
        if(i===2&&!echo(s)&&u.gear!=='prism')M.bookReport(events,'五拍石无应答。先站住①或②，或带火晶石。','No echo. Staff ① or ② first or bring a Prism.')
        else if(t.last===i+1)M.bookReport(events,'刚敲过这块，请换一块。','Play a different stone next.')
        else{
          t.last=i+1
          t.beat+=notes[i]
          if(t.beat>11)t.beat=0
          M.bookReport(events,t.beat?'石琴 '+t.beat+'/11':'超过十一，节拍清零。',t.beat?'Chime '+t.beat+'/11':'Overshoot. Score reset.')
        }
      }
    }
    if(c===6){
      if(i===0&&!done(s,0)&&!t.served.includes(u.id)&&!t.riders.includes(u.id)){
        t.riders.push(u.id)
        M.bookReport(events,'接到一户，送往②或③。','Family aboard. Continue to ② or ③.')
      }else if(i>0&&t.riders.includes(u.id)){
        if(!done(s,i)){
          t.beds[i-1]++
          t.served.push(u.id)
          t.riders=t.riders.filter(id=>id!==u.id)
          M.bookReport(events,'一家人安顿好了。','A family has settled in.')
        }else M.bookReport(events,'这边住满了，请去另一村。','No more beds here. Try the other village.')
      }
    }
  }
  function turn(s,events){
    const p=posts(s),t=s.quest,c=s.chapter
    if(c===0)for(const [i,h] of p.entries())if(paired(s,h))mark(s,i,events,'和鸣成功','Duet complete')
    if(c===1&&s.round===3&&t.trail<2)return ['lost','quest']
    if(c===2||c===11)for(const i of [0,1])if(opposite(s,p[i]))mark(s,i,events,'木楔已拔','Wedge pulled')
    if(c===3){
      for(const [i,h] of p.entries())t.growth[i]=own(s,h)?Math.min(3,t.growth[i]+1):0
      t.honey+=sum(t.growth)
      if(sum(t.growth))M.bookReport(events,'蜂蜜 +'+sum(t.growth),'Honey +'+sum(t.growth))
    }
    if(c===4&&t.mask===3&&ally(s,p[2])){
      const u=at(s,p[2])
      if(u.hp*5>=M.stats(u).hp*4)t.drink=1
      else M.bookReport(events,'生命低于八成，无法试饮。','Restore the volunteer to 80% HP.')
    }
    if(c===7&&M.economy.has(s,0,'market')){
      const stock=M.ecoStock(s,0)
      for(const [i,[resource,cost]] of prices.entries())if(own(s,p[i])&&service(t,i)&&stock[resource]>=cost){
        stock[resource]-=cost
        t.cases[i]++
        M.bookReport(events,number(i)+' 赎回一匣铜牌。',number(i)+' A case redeemed.')
      }
    }
    if(c===8)for(const [i,h] of p.entries())if(ally(s,h)&&!guard(s,h))mark(s,i,events,'夺印成功','Seal recovered')
    if(c===9){
      const i=(s.round-1)%3
      if(own(s,p[3])&&ally(s,p[i]))mark(s,i,events,'接到雨水','Rain gathered')
    }
    if(c===10){
      for(const [i,h] of p.entries())if(woods(s,h).filter(q=>ally(s,q)).length>=2)mark(s,i,events,'火头已灭','Fire out')
      if(s.round===9&&count(t.mask)<3)return ['lost','quest']
    }
    if(c===11&&t.mask===3&&ally(s,p[2])&&score(s).length>=2){
      const ring=around(p[2])
      for(const q of score(s).slice(0,2))t.chorus=chorus(s)|(1<<ring.findIndex(h=>!M.distance(h,q)))
      M.bookReport(events,'古树轮唱 '+verses(s)+'/'+notesNeeded(s),'Old tree verse '+verses(s)+'/'+notesNeeded(s))
      if(verses(s)===notesNeeded(s))t.song=1
    }
  }
  function valid(s){
    const t=s.quest,c=s.chapter,k=initial(c),keys=Object.keys(k)
    if(c===11&&Object.hasOwn(t,'chorus'))keys.push('chorus')
    if(keys.length!==Object.keys(t).length||keys.some(name=>!Object.hasOwn(t,name)))return false
    const n=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max
    const arr=(a,len,max)=>Array.isArray(a)&&a.length===len&&a.every(v=>n(v,max))
    const end=s.side&&['chronicle','quest','timeout'].includes(s.reason)
    const rounds=s.round-1+Number(end)
    const amount=[2,0,2,0,2,0,0,0,3,3,5,2][c]
    if(amount&&!n(t.mask,(1<<amount)-1))return false
    if(amount&&c!==4&&!rounds&&t.mask)return false
    // A save already beyond the new rain check may come from the old trail.
    if((s.reason==='quest')!==(c===10&&rounds>=9&&count(t.mask)<3||c===1&&!!end&&rounds===3&&t.trail<2))return false
    switch(c){
      case 1:return n(t.searched,s.round)&&n(t.trail,Math.min(4,t.searched))
      case 3:return arr(t.growth,3,Math.min(3,rounds))&&n(t.honey,rounds*9)&&
        sum(t.growth)<=t.honey&&t.growth.every((v,i)=>!v||own(s,posts(s)[i]))
      case 4:return n(t.drink,1)&&(!t.drink||t.mask===3&&end&&ally(s,posts(s)[2]))
      case 5:return n(t.beat,11)&&t.beat!==1&&n(t.last,3)&&(!t.beat||!!t.last)&&n(t.heard,1)&&
        (!t.heard||t.beat===11&&ally(s,posts(s)[3]))
      case 6:{
        if(!Array.isArray(t.riders)||!Array.isArray(t.served)||!arr(t.beds,2,2)||sum(t.beds)!==t.served.length)return false
        const ids=[...t.riders,...t.served]
        return ids.length<=3&&new Set(ids).size===ids.length&&ids.every(id=>n(id,s.nextId-1)&&id>0)&&
          t.riders.every(id=>s.units.some(u=>!u.side&&u.id===id))
      }
      case 7:return arr(t.cases,3,Math.min(4,rounds))&&sum(t.cases)+t.cases.filter(v=>!v).length<=6
      case 9:return t.mask<1<<Math.min(rounds,3)
      case 11:{
        // Legacy victories used only mask and song. A mid-chapter save
        // continues with the wedges it has already pulled.
        if(!Object.hasOwn(t,'chorus'))return n(t.song,1)&&(!t.song||end&&t.mask===3&&!king(s)&&paired(s,posts(s)[2]))
        if(!n(t.chorus,63)||t.mask!==3||!n(verses(s),Math.min(rounds,notesNeeded(s))))return false
        return t.song===Number(verses(s)===notesNeeded(s))&&(!t.song||end&&paired(s,posts(s)[2]))
      }
      default:return true
    }
  }

  function summary(s,T){
    const t=s.quest,p=posts(s)
    const flags=ids=>ids.map(i=>number(i)+(done(s,i)?'✓':'○')).join(' ')
    switch(s.chapter){
      case 0:return flags([0,1])+T(' · 林中两队',' · Tree + woods')
      case 1:return (t.searched===s.round?T('本轮已调查','Searched'):T('倒读 · 井桥松崖','Reverse well, bridge, pine, cliff'))+(t.trail<2?T(' · 3轮查两站',' · 2 by round 3'):'')
      case 2:return flags([0,1])+T(' · 正对两侧',' · Opposite sides')
      case 3:return T('蜜 ','Honey ')+t.honey+'/30 · '+T('满产 ','Full ')+t.growth.filter(v=>v===3).length+'/2'
      case 4:return flags([0,1])+(t.mask===3?T(' · ③生命 ≥80%',' · ③ HP ≥80%'):T(' · 双数矿雾 −',' · Even fumes −')+(2-count(t.mask))*6)
      case 5:return t.beat===11?T('前往④铜镜','Enter ④'):T('节拍 ','Beats ')+t.beat+'/11'+(t.last?T(' · 刚敲',' · Last ')+number(t.last-1):'')
      case 6:return T('在途 ','En route ')+t.riders.length+' · ②'+t.beds[0]+'/2 ③'+t.beds[1]+'/2'
      case 7:return (M.economy.has(s,0,'market')?T('市场✓ ','Open '):T('缺市场 ','Build market '))+t.cases.join(' / ')
      case 8:return flags([0,1,2])+T(' · 清守卫后站定',' · Hold seals')
      case 9:return number((s.round-1)%3)+T('降雨 · 水缸',' rain · Tank')+(own(s,p[3])?'✓':'○')
      case 10:return s.round<=9?T('第9轮结束前灭三处','3 by round 9')+' · '+flags([0,1,2,3,4]):flags([0,1,2,3,4])
      case 11:return flags([0,1])+(king(s)?T(' 唤醒 ',' Wake '):T(' 挽歌 ',' Mourn '))+ringStatus(s)
    }
  }
  function hint(s,i,T){
    const t=s.quest,h=posts(s)[i]
    const flag=own(s,h)?T('我方','Ours'):T('未控制','Not held')
    switch(s.chapter){
      case 0:return T('树上 + 邻林','Tree + woods')
      case 1:return T('倒读足迹','Read backwards')
      case 2:return T('相对两格','Opposite sides')
      case 3:return flag+T(' · 产蜜 ',' · Honey ')+t.growth[i]
      case 4:return i===2?T('试饮 ≥80%','Drink ≥80%'):T('停格封井','Seal here')
      case 5:return i===3?T('十一拍后进入','Enter at 11'):'+'+notes[i]+(i===2&&!echo(s)?T(' · 需①或②应和或火晶石',' · Staff ①/② or wear Prism'):'')
      case 6:return i===0?T('每队限一次','Once per team'):t.beds[i-1]+'/2'
      case 7:return flag+' · '+T(M.ecoResourceNames[prices[i][0]].zh,M.ecoResourceNames[prices[i][0]].en)+' ×'+prices[i][1]+' · '+t.cases[i]+'/4'
      case 8:return guard(s,h)?T('守卫仍在','Guard alive'):T('站到印台','Hold seal')
      case 9:return i===3?flag:T('降雨 ','Rain ')+[i+1,i+4,i+7,i+10,i+13,i+16].filter(r=>r<=M.mapOf(s).limit).join('/')
      case 10:return T('邻格森林 ','Woods ')+Math.min(2,woods(s,h).filter(q=>ally(s,q)).length)+'/2'
      case 11:return i<2?T('正对拔楔','Opposite sides'):i===2?T('北起顺时针 ','Clockwise from N ')+ringStatus(s):king(s)?T('保全 · 两节','Spare · 2 verses'):T('送别 · 三节','Mourn · 3 verses')
    }
  }

  function front(s){
    const p=posts(s)
    if(s.chapter===3)return p
    if(s.chapter===7)return p.filter((q,i)=>service(s.quest,i))
    if(s.chapter===9)return [p[3]]
    return []
  }
  function funded(s){
    return M.economy.has(s,0,'market')&&s.quest.cases.some(v=>v>=2)
  }
  function economy(s,quote){
    if(!M.economy.has(s,0,'market'))return quote('build','market')
    const stock=M.ecoStock(s,0)
    for(const [i,[type,n]] of prices.entries())if(service(s.quest,i)&&own(s,posts(s)[i])&&stock[type]<n){
      const buy=quote('buy',type)
      if(buy)return buy
    }
    for(const type of ['mill','quarry'])if(!M.economy.has(s,0,type)){
      const build=quote('build',type)
      if(build)return build
    }
  }
  // Search scores rather than replay a fixed solution. A manual start can
  // overshoot or strand the score at ten, and then a reset is necessary.
  function nextNote(t){
    const queue=[{beat:t.beat,last:t.last}],seen=new Set()
    for(const {beat,last,first} of queue){
      if(beat===11)return first
      const key=beat*4+last
      if(seen.has(key))continue
      seen.add(key)
      for(const [i,n] of notes.entries())if(last!==i+1)queue.push({beat:n+beat>11?0:n+beat,last:i+1,first:first??i})
    }
  }
  function stations(s){
    const p=posts(s),c=s.chapter,t=s.quest
    const army=s.units.filter(u=>!u.side&&u.type!=='leader')
    const value=q=>{
      const v=at(s,q)
      if(v)return v.side?-200:500
      return (ground(s,q)==='f'?4:0)-Math.min(20,...army.map(u=>M.distance(q,u)))
    }
    const axis=h=>axes(h).filter(pair=>pair.every(q=>'.bhrfv'.includes(ground(s,q)))).sort((a,b)=>sum(b.map(value))-sum(a.map(value)))[0]
    const best=h=>woods(s,h).sort((a,b)=>value(b)-value(a))[0]
    if(c===0)return p.filter((q,i)=>!done(s,i)).flatMap(h=>[h,best(h)])
    if(c===2||c===11){
      const targets=p.slice(0,2).filter((q,i)=>!done(s,i)).flatMap(axis)
      if(c===11&&!targets.length)return [p[2],...voices(s).filter(v=>!M.wildAt?.(s,v)).sort((a,b)=>value(b)-value(a)).slice(0,2)]
      return targets
    }
    if(c===4&&t.mask===3)return [p[2]]
    if(c===8)return p.filter((q,i)=>!done(s,i)&&!guard(s,q))
    if(c===9)return [(s.round-1)%3,s.round%3,(s.round+1)%3].filter(i=>!done(s,i)).map(i=>p[i])
    if(c===10){
      const targets=[]
      for(const i of [2,1,3,0,4]){
        if(done(s,i))continue
        const row=woods(s,p[i])
        const score=q=>value(q)+(targets.some(v=>!M.distance(v,q))?100:0)
        targets.push(...row.sort((a,b)=>score(b)-score(a)).slice(0,2))
      }
      return targets
    }
    return []
  }
  function reserved(s,u){
    if(u.side)return false
    if(s.chapter===11&&king(s)&&M.distance(u,posts(s)[3])<=7&&M.distance(u,posts(s)[2])>2)return true
    // If the next chime is still occupied, hold runners within a march of
    // the mirror. Reaching it early exposes them to both northern guards.
    if(s.chapter===5&&s.quest.beat<11&&ally(s,posts(s)[nextNote(s.quest)])&&
      M.distance(u,posts(s)[3])<=M.stats(u).mp)return true
    if(carriers(s).includes(u.id))return true
    if(front(s).some(q=>!M.distance(q,u)&&own(s,q)))return true
    return stations(s).some(q=>!M.distance(q,u))
  }
  function ai(s){
    const t=s.quest,p=posts(s),c=s.chapter
    const army=s.units.filter(u=>!u.side)
    const free=army.filter(u=>!reserved(s,u)&&(u.type!=='leader'||army.length<=2))
    const ready=u=>u&&!u.acted&&u.mp>0
    const eta=(u,q)=>{
      const dist=u.z===q.z?M.distance(u,q):20+Math.min(...M.mapOf(s).portals.flatMap(g=>[g.a,g.b]).map(h=>M.distance(h,u)))
      return dist/M.stats(u).mp
    }
    const off=(u,q)=>{
      if(!ready(u))return
      const place=M.moves(s,u.id,true).filter(a=>!p.some(b=>!M.distance(a,b)))
        .sort((a,b)=>M.distance(a,q)-M.distance(b,q)||a.cost-b.cost)[0]
      if(place)return {kind:'move',id:u.id,x:place.x,y:place.y,z:place.z}
    }
    const send=(u,q)=>{
      if(!ready(u))return
      const v=at(s,q)
      if(v===u)return off(u,q)
      if(v?.side&&M.targets(s,u.id).includes(v.id))return
      if(v&&!v.side&&M.distance(u,q)<=3&&!reserved(s,v)){
        const clear=off(v,q)
        if(clear)return clear
      }
      return M.pursue(s,u,q)
    }
    if(c===6){
      const doors=p.slice(1).filter((q,i)=>!done(s,i+1))
      for(const id of t.riders){
        const u=army.find(a=>a.id===id)
        const q=doors.sort((a,b)=>eta(u,a)-eta(u,b))[0]
        const order=send(u,q)
        if(order)return order
      }
      if(done(s,0))return
      const occupant=at(s,p[0])
      if(occupant&&!occupant.side)return off(occupant,p[0])
      for(const u of free.filter(u=>!t.served.includes(u.id)).sort((a,b)=>eta(a,p[0])-eta(b,p[0]))){
        const order=send(u,p[0])
        if(order)return order
      }
    }
    const hit=[]
    if(c===1&&t.searched<s.round)hit.push(p[trail[t.trail]])
    if(c===4)hit.push(...p.slice(0,2).filter((q,i)=>!done(s,i)))
    if(c===5){
      const note=t.beat===11?3:nextNote(t)
      if(note===2&&!echo(s)){
        const soloist=free.find(u=>ready(u)&&u.gear==='prism'&&M.moves(s,u.id,true).some(a=>!M.distance(a,p[2])))
        if(soloist)return send(soloist,p[2])
        // Repeating the previous forest note is silent but restores an echo.
        hit.push(p[t.last===1?0:1])
      }else hit.push(p[note])
    }
    const goals=[...hit,...stations(s).filter(q=>!ally(s,q))]
    if(!goals.length&&c!==6)return
    if(army.length<4){
      const reinforcements=M.objectiveReinforcement(s,army.find(u=>u.type==='leader'))
      if(reinforcements)return reinforcements
    }
    const used=new Set()
    for(const q of goals){
      const v=at(s,q)
      if(v&&!v.side&&hit.includes(q)){
        const leave=off(v,q)
        if(leave)return leave
      }
      const ranked=free.filter(u=>!used.has(u.id))
        .sort((a,b)=>eta(a,q)-eta(b,q)||b.mp-a.mp)
      // Save fast scouts for the exposed chimes across the lake. Check
      // actual paths here and underground, where ridges distort distance.
      if(c===5&&t.beat===0)ranked.sort((a,b)=>M.stats(a).mp-M.stats(b).mp)
      if(c===5||c===4&&q.z===1||c===11&&t.mask===3){
        const swift=ranked.find(u=>u.z===q.z&&ready(u)&&M.moves(s,u.id).some(v=>!M.distance(v,q)))
        if(swift)return {kind:'move',id:swift.id,x:q.x,y:q.y,z:q.z}
      }
      const u=ranked[0]
      if(!u)break
      used.add(u.id)
      const order=send(u,q)
      if(order)return order
    }
  }
  function tactics(s,u,v,adj,from,to,add,attack){
    const t=s.quest
    switch(s.chapter){
      case 0:
        if(u.side&&!t.mask&&'.r'.includes(to))add(text('林外追兵','Exposed pursuit'),45)
        break
      case 3:
        if(!u.side&&from==='f'&&to==='b'&&posts(s).some((p,i)=>t.growth[i]&&M.distance(p,u)<=2))
          add(text('果林封桥','Orchard barrage'),25)
        break
      case 1:
        if(!u.side&&t.trail>=2&&'fh'.includes(from)&&M.matchup(attack,v)>0)add(text('识破鹿迹','Trail advantage'),35)
        break
      case 5:
        if(u.side&&!t.beat&&to!=='h')add(text('先声夺人','First note'),55)
        if(u.side&&ally(s,posts(s)[2])&&at(s,posts(s)[2]).id!==v.id&&posts(s).slice(0,2).some(p=>!M.distance(v,p)))
          add(text('隔湖合奏','Lake chorus'),-40)
        break
      case 11:{
        const tree=posts(s)[2]
        if(u.side&&M.distance(v,tree)<=1&&adj.protectors.some(a=>(a.hero||a.gear==='bell')&&
            (!M.distance(v,tree)||!M.distance(a,tree))))add(text('古树守歌','Canopy choir'),-40)
        break
      }
      case 6:
        if(!u.side)break
        if(!t.riders.length&&!t.served.length&&v.x>=13)add(text('东岸伏击','East bank ambush'),45)
        if(attack.range==='ranged'&&t.riders.includes(v.id)&&(to==='f'||v.gear==='cloak'||adj.protectors.some(a=>a.hero)))
          add(text('保护家眷','Shelter the families'),-40)
    }
  }
  // A wild helper has to stay at its post. Taking its treasure, wounding
  // it, or recruiting it trades away that particular route.
  function quiet(s){
    const guard=M.pactGuard(s)
    if(guard&&s.wild[s.pact.den].phase==='waiting'&&guard.hp===M.stats(guard).hp)return guard
  }
  const beside=(s,u,g)=>u&&!u.side&&g&&M.distance(u,g)===1&&ground(s,u)==='f'
  const bellRinger=s=>s.units.find(u=>u.gear==='bell'&&beside(s,u,quiet(s)))
  const courier=(s,p)=>s.units.find(u=>!u.side&&u.id===p.progress)
  const broker=s=>s.units.find(u=>u.gear==='cloak'&&beside(s,u,quiet(s)))
  const marshSpring={x:8,y:12,z:0}
  Object.assign(M.pactPlans??={},{
    grove1:{
      type:'briarhart',stationary:true,title:text('鹿角上的回声','An antler’s echo'),
      task:text('让满血的荆冠鹿平静守宝。一队驻①，另一队佩回春铃，守在鹿旁的森林直到敌军行动结束。',
        'Leave the wild Briarhart calm and unharmed. Hold ① and station a second ally with the Verdant bell in woods beside the hart through the enemy turn.'),
      reward:text('鹿角传来第二声，①不必再派邻队。②仍需两队合唱。',
        'The echo replaces the second singer at ①. The southern tree still needs a local duet.'),
      valid:(s,p)=>!p.progress&&p.used<=1&&(!p.used||has(s.quest?.mask,0)),
      status:s=>done(s,0)?text('① 已唱完','① Complete'):bellRinger(s)?text('铃声已到，守住①','Bell ready · hold ①'):text('等待林间铃声','Awaiting the bell'),
      onRound(s,p,events){
        const tree=posts(s)[0]
        if(done(s,0)||!ally(s,tree)||paired(s,tree)||!bellRinger(s))return
        p.used=1
        s.quest.mask|=1
        M.pactReport(events,'荆冠鹿传回铃音，①和鸣成功。','The hart echoes the bell. Duet ① complete.')
      }
    },
    grove4:{
      type:'lanternbee',stationary:true,title:text('逆风送粉','Against the wind'),
      task:text('让霓彩蜂满血、平静守岗。派一队在①停步采粉，再到蜂旁林中守至轮末。此时须保有①，且③尚未归我方。',
        'Leave the wild bee calm and unharmed. Stop at ① to gather pollen, then hold woods beside the bee through the enemy turn. Own ① but not ③ at delivery.'),
      reward:text('额外得 3 桶蜜，仅一次。新到①的队伍会接替送粉。仍须两园满产。',
        'Gain 3 extra honey once. The last ally to stop at ① takes over delivery. Two full orchards are still required.'),
      valid:(s,p)=>p.progress<s.nextId&&!s.units.some(u=>u.id===p.progress&&u.side)&&
        p.used<=1&&(!p.used||p.progress>0&&s.quest?.honey>=3),
      status(s,p){
        if(p.used)return text('花粉已送到','Pollen delivered')
        const u=courier(s,p)
        if(!u)return text('到①采粉','Gather pollen at ①')
        const name=M.stats(u).name,pos=' · '+(u.x+1)+','+(u.y+1)
        return text('携粉 '+name.zh+pos,'Courier · '+name.en+pos)
      },
      after(s,p,a,events){
        if(p.used||s.side||a.kind!=='move'||p.progress===a.id||at(s,posts(s)[0])?.id!==a.id||!quiet(s))return
        p.progress=a.id
        M.pactReport(events,'已采花粉，送往霓彩蜂旁的森林。','Pollen gathered. Carry it to the woods beside the Lantern Bee.')
      },
      onRound(s,p,events){
        const sites=posts(s)
        if(p.used||!own(s,sites[0])||own(s,sites[2])||!beside(s,courier(s,p),quiet(s)))return
        p.used=1
        s.quest.honey+=3
        M.pactReport(events,'霓彩蜂循香回巢，蜂蜜 +3。','The bee follows the scent home. Honey +3.')
      }
    },
    grove8:{
      type:'shadefox',stationary:true,title:text('林间的第四张柜台','The fourth counter'),
      task:text('紫影狐须满血、平静守岗。建市场并在①②各兑过一匣后，让身披影叶披风的友军守在狐旁林中，轮末备好 4 宝石。③须在我方控制之外。',
        'Keep the wild fox calm and unharmed. Build a market and trade at ① and ②. While ③ is outside your control, end the round with a Veil cloak wearer in woods beside the fox and 4 gems in stock.'),
      reward:text('自动支付 4 宝石，代赎③的第一匣。亲自夺下③只需 2 宝石一匣。',
        'Automatically pay 4 gems for the first case from ③. Capturing ③ costs only 2 gems per case.'),
      valid:(s,p)=>!p.progress&&p.used<=1&&(!p.used||[0,1,2].every(i=>s.quest?.cases?.[i]>0)),
      status(s){
        if(done(s,2))return text('③ 已兑过','③ Redeemed')
        const settled=[0,1].filter(i=>done(s,i)).length,gems=M.ecoStock(s,0).gem
        return text('已兑 '+settled+'/2 · 宝石 '+gems+'/4','Exchanges '+settled+'/2 · Gems '+gems+'/4')
      },
      onRound(s,p,events){
        if(p.used||done(s,2)||!done(s,0)||!done(s,1)||own(s,posts(s)[2])||!M.economy.has(s,0,'market')||!broker(s))return
        const stock=M.ecoStock(s,0)
        if(stock.gem<4)return
        stock.gem-=4
        s.quest.cases[2]++
        p.used=1
        M.pactReport(events,'紫影狐带来③的一匣铜牌，宝石 −4。','The fox brings a case from ③. Gems −4.')
      }
    },
    grove11:{
      type:'sporeling',camp:{x:5,y:10,z:0,terms:{gold:16,wood:5,hp:100}},title:text('一囊湿雾','A pocket of mist'),
      task:text('先收服青孢精，让它停在①南边的村庄吸水，再独自守在①或⑤旁的森林直到敌军行动结束。',
        'Recruit the Sporeling and stop it in the village south of ① to gather water. Have it hold woods beside ① or ⑤ alone through the enemy turn.'),
      reward:text('湿孢雾可单独扑灭一处边火，仅一次。中间三处仍需双人，九轮限期不变。',
        'Douse one outer fire solo, once. The middle fires still need pairs. The round 9 deadline stands.'),
      valid:(s,p)=>p.progress<=Number(!!p.ally)&&(!p.used||p.progress===1&&[1,5].includes(p.used)&&has(s.quest?.mask,p.used-1)),
      status:(_,p)=>p.used?text('已扑灭 '+number(p.used-1),'Doused '+number(p.used-1)):p.progress?text('已吸水 · 去①或⑤','Water ready · ① or ⑤'):text('须先到村中吸水','Gather water in the village'),
      after(s,p,a,events){
        if(p.progress||!p.ally||a.id!==p.ally||a.kind!=='move'||at(s,marshSpring)?.id!==p.ally)return
        p.progress=1
        M.pactReport(events,'孢子吸足了水，可独自扑灭①或⑤。','The spores are soaked. Douse ① or ⑤ alone.')
      },
      onRound(s,p,events){
        if(!p.ally||p.used||!p.progress)return
        for(const i of [0,4]){
          if(done(s,i))continue
          const line=woods(s,posts(s)[i]).filter(h=>ally(s,h))
          if(line.length!==1||at(s,line[0]).id!==p.ally)continue
          p.used=i+1
          s.quest.mask|=1<<i
          M.pactReport(events,'湿孢雾扑灭了火头'+number(i)+'。','Spore mist put out fire '+number(i)+'.')
          break
        }
      }
    }
  })
  Object.assign(M.books.grove,{init,done,progress,turn,after,valid,front,reserved,ai,summary,hint,economy,funded,shock,carriers,tactics,outro})
})()
