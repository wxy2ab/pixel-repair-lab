// The illustration index is also the stable inventory key in saves.
export const labels={
  command:['统率','Command'],might:['武力','Might'],intellect:['智略','Intellect'],politics:['政治','Governance'],charm:['魅力','Charm'],
  arm:['武备','Arms'],seal:['信物','Insignia'],travel:['行装','Travel'],book:['城策','City charter'],
  cropPct:['田产','Crops'],taxPct:['税收','Tax'],craftPct:['工坊产出','Craft output'],research:['月研究','Research per month'],
  cash:['钱','Coins'],grain:['粮','Grain'],stone:['石','Stone'],wood:['木','Timber'],goods:['商品','Goods'],iron:['铁','Iron'],
  horse:['马','Horses'],science:['研究','Research'],rep:['信誉','Reputation'],order:['治安','Order'],approval:['民心','Approval'],health:['健康','Health'],
  regular:['在城实兵','Regulars at home'],loyalty:['出访者忠诚','Officer loyalty']
}
export const relics=[
  ['赤霄剑','Dawn Blade','arm',{might:8}],
  ['虎牙戟','Tiger Fang','arm',{might:5,command:4}],
  ['雕弓','Eagle Bow','arm',{might:4,intellect:5}],
  ['玄铁甲','Iron Scale','arm',{command:7}],
  ['虎符','Tiger Tally','seal',{command:8}],
  ['羽扇','Feather Fan','seal',{intellect:9}],
  ['玉印','Jade Seal','seal',{politics:8}],
  ['明珠冠','Pearl Crown','seal',{charm:8}],
  ['青骢马','Dapple Grey','travel',{command:4,charm:3}],
  ['赤兔驹','Red Hare Colt','travel',{might:5,command:3}],
  ['山河图','Atlas of Rivers','travel',{intellect:5,politics:4}],
  ['和氏璧','Jade of He','travel',{charm:6,politics:3}],
  ['青苗谱','Seed Manual','book',{cropPct:6}],
  ['市舶券','Trade Charter','book',{taxPct:5}],
  ['百工图','Guild Designs','book',{craftPct:10}],
  ['刻书版','Press Blocks','book',{research:1}]
].map(([zh,en,slot,bonus],id)=>({id,zh,en,slot,bonus}))

export const routes={
  court:['听讼亭','Court of Appeals','辨证词、查账册，断案恢复秩序。','Weigh testimony and restore order.'],
  bandit:['郊外驿道','Outlying road','查探匪踪，带兵进剿或设法劝降。','Hunt bandits or negotiate surrender.'],
  inn:['竹里客舍','Bamboo inn','寻访在野之士，或听取乡贤建议。','Seek talent or consult local elders.'],
  ruins:['古城遗址','Old city ruins','辨认遗物，寻访兵器与传世城策。','Recover heirlooms and city charters.']
}
// delta is paid or awarded once upon resolution. Gates are checked again
// against current inventory, the assigned officer and available garrison.
const choice=(zh,en,delta,options={})=>({zh,en,delta,...options})
const card=(zh,en,story,translation,...choices)=>({zh,en,story,translation,choices})
export const encounters={
  court:[
    card('湿了的仓单','A waterlogged receipt',
      '仓吏称昨夜洪水冲走官粮，递来一张水渍斑斑的仓单。河岸的泥是湿的，仓门下那道去冬新画的白灰线却丝毫未动。',
      'The keeper blames a flood for lost grain. River mud is wet, but a chalk line across the storehouse threshold remains intact.',
      choice('追查仓吏的私账','Audit the keeper',{grain:145,order:3,rep:1},{need:{intellect:70},credit:true}),
      choice('请船户当堂作证','Summon the boatmen',{cash:-60,order:2,approval:2},{credit:true}),
      choice('据仓单核销','Accept the damage claim',{order:-2,approval:-1})),
    card('一田两契','Two deeds, one field',
      '两家皆称祖田为己有。旧契刻着县令的私印，新契用的却是去年才启用的公印。两份文契都落款在八年前。',
      'One field has two deeds. Both date back eight years, yet the second bears a seal introduced just last year.',
      choice('以新印为准','Favor the new seal',{cash:35,approval:-3}),
      choice('传唤新契的代书人','Question the second scribe',{order:4,approval:1,rep:1},{credit:true}),
      choice('量地划界，分给两家','Resurvey and split the field',{cash:-75,approval:4},{need:{politics:65},credit:true})),
    card('短了一斗','Short measure',
      '商贩和米农都喊冤。两边的斗口一样宽，商贩的量斗敲起来却有两重回声。',
      'A vendor and a farmer dispute a grain sale. The measures have equal rims. The vendor’s measure gives a hollow double knock.',
      choice('拆去商斗夹底','Remove the false bottom',{goods:9,order:2,rep:1},{credit:true}),
      choice('扣押米农的车','Seize the farmer’s cart',{grain:65,approval:-3}),
      choice('官制样斗分给全市','Issue standard measures',{wood:-16,approval:2,order:3},{need:{politics:72},credit:true})),
    card('井边传言','The bitter well',
      '里正指认一名过客投毒。问诊后才知，苦味比过客进城早了三日。井北染坊近日挖通暗渠。',
      'A traveler stands accused of poisoning the well, yet the bitterness predates his visit by three days. The northern dye works just opened a drain.',
      choice('封染坊暗渠，清井','Close the drain and clean the well',{stone:-10,health:5,order:2},{credit:true}),
      choice('逐走过客','Exile the traveler',{health:-2,order:-2}),
      choice('替过客平冤，改建水道','Clear his name and reroute water',{cash:-120,wood:-12,health:6,rep:1},{need:{politics:70},credit:true}))
  ],
  bandit:[
    card('烽烟下的车队','Smoke on the ridge',
      '辎车在山口被围。贼众以烟为号，林间另有马蹄声。车队愿以护具相酬。',
      'A convoy is surrounded. Smoke signals betray a second band in the trees. The caravan offers armor for its rescue.',
      choice('绕林截断援兵','Outflank reinforcements',{grain:-85,order:4},{need:{regular:80,command:72},relic:3,credit:true}),
      choice('垒起路障守住车队','Build barricades',{wood:-15,goods:12,order:2},{need:{regular:45},credit:true}),
      choice('交钱换回人质','Ransom the hostages',{cash:-80,approval:2,order:-1})),
    card('盐路伏弩','Ambush on the salt road',
      '盐商说每逢正午必有伏弩。残箭都从同一侧射来，崖后有条樵夫小径。',
      'Crossbows strike the salt road at noon. Arrows come from one side, where a woodcutter’s path circles the cliffs.',
      choice('带轻兵循小径突袭','Raid by the hidden path',{grain:-65,order:3},{need:{regular:60,might:68},relic:2,credit:true}),
      choice('布假车引蛇出洞','Send a decoy cart',{wood:-12,iron:9,order:3},{need:{intellect:72},credit:true}),
      choice('护送商人改道','Escort a detour',{cash:55,order:-1})),
    card('荒寨里的饭烟','Hearths in the stockade',
      '寨门悬着刀，锅里只有野菜。寨主愿交出兵械，但求家眷有顿饱饭。',
      'Blades hang from the gate, but the cooking pot holds only weeds. The leader offers his arms if the families are fed.',
      choice('开仓纳降','Feed them and accept surrender',{grain:-180,order:3,rep:1},{need:{charm:65},relic:1,credit:true}),
      choice('夺门缴械','Storm the gate',{grain:-55,iron:14,order:2,approval:-1},{need:{regular:90,command:65},credit:true}),
      choice('劝离山寨','Offer safe passage',{grain:-45,approval:1})),
    card('马铃夜响','Bells in the dark',
      '夜盗马群的匪徒把铃铛挂在羊身上，真马蹄印一路向西。守军来请示去向。',
      'Horse thieves put bells on sheep. Hoofprints lead west, away from the sound.',
      choice('西行追缉马贼','Ride west after the thieves',{grain:-80,horse:3,order:2},{need:{regular:60,might:66},relic:8,credit:true}),
      choice('派人封住驿口','Seal the road stations',{cash:-80,horse:4,order:2},{credit:true}),
      choice('循铃声追赶','Follow the bells',{order:-1}))
  ],
  inn:[
    card('棋局未终','An unfinished game',
      '客舍角落有人在棋盘上摆兵阵，一枚弃子便断了敌军粮道。那人提出先听治城的打算。',
      'A traveler sacrifices a stone to cut the enemy’s supply line. Before entering service, the stranger wants to hear your plans.',
      choice('以经世之策延请','Recruit with a civic plan',{cash:-165},{need:{politics:70},recruit:true}),
      choice('以厚礼求贤','Present a generous retainer',{cash:-300},{recruit:true}),
      choice('只请教棋理','Study the game instead',{science:3})),
    card('桥头留书','A letter by the bridge',
      '桥头贴着十条减赋建议。落款之人正在店中，愿为百姓出仕，但盼官府先送粮给贫户。',
      'Ten proposals for tax relief hang by the bridge. Their author would serve if you help the poor first.',
      choice('开仓赈济，延请入府','Provide relief and recruit',{cash:-120,grain:-200,approval:1},{need:{charm:62},recruit:true}),
      choice('由府署出资赈济','Finance relief and recruit',{cash:-280},{recruit:true}),
      choice('抄录建议留存','Copy the proposals',{science:2,approval:1})),
    card('失主的腰牌','The lost token',
      '邮卒拾得一枚旧军牌。寻到主人时，才知道对方曾随军行遍六郡，熟记各处险要。',
      'A courier returns an old army badge. Its owner knows every pass in six counties and could train new scouts.',
      choice('亲自校场相邀','Invite after a field drill',{cash:-175},{need:{command:70},recruit:true}),
      choice('送马备礼','Offer mounts and a retainer',{horse:-3,cash:-110},{recruit:true}),
      choice('请绘山川要图','Commission a field atlas',{cash:-130},{relic:10})),
    card('老医者的药箱','An elder’s medicine chest',
      '乡里在野能人都已离去。客舍有位老医者愿留下行医一季，又想带些药材回乡。',
      'No local candidate is available. A traveling healer offers a season of care in exchange for supplies.',
      choice('拿药材换医术','Exchange herbs for medical lore',{goods:-12,health:5,science:2}),
      choice('延请坐诊','Hire the healer',{cash:-135,health:6,approval:2}),
      choice('奉茶送行','Share tea before parting',{loyalty:2}))
  ],
  ruins:[
    card('封泥下的剑匣','The sealed sword case',
      '石室中一口木匣埋在倒梁下，匣尾露出一截红穗。石墙上还有古法淬火的线刻。',
      'A red tassel peeks from a case pinned by a fallen beam. The wall bears a diagram of ancient tempering techniques.',
      choice('移梁取剑','Lift the beam',{grain:-60},{need:{might:65},relic:0}),
      choice('拓印冶铁法','Copy the tempering diagrams',{goods:-8},{relic:14}),
      choice('回收废铁','Collect scrap iron',{iron:8})),
    card('荒圃石碑','The orchard stele',
      '荒圃碑面刻着早年选种之法，碑下又压着尚未腐坏的木版。入夜前只能带走一样。',
      'A ruined orchard holds a stone guide to seed selection and a surviving woodblock press. There is time to carry out one.',
      choice('辨认古字，录下选种法','Transcribe the seed manual',{cash:-80},{relic:12}),
      choice('修补散落的刻版','Restore the printing blocks',{wood:-28},{need:{intellect:70},relic:15}),
      choice('采回旧种','Gather heirloom seed',{grain:130})),
    card('古关市的地窖','Cellar of the customs post',
      '荒废的关市地窖里，一只铜箱装着旧商券，旁边有被土裹住的印钮。',
      'An old customs cellar holds a box of trade licenses and a mud-caked seal.',
      choice('清点旧券开设新市','Restore the old trade license',{cash:-100},{relic:13}),
      choice('清洗印钮辨明真伪','Authenticate the seal',{goods:-12},{need:{politics:72},relic:6}),
      choice('按官价回收铜箱','Sell the empty chest',{cash:85})),
    card('渡口沉舟','The sunken boat',
      '枯水露出半条沉船，舱里有密封的文书筒，船头嵌着圆玉。水涨前只够取回一件。',
      'Low water exposes a wreck. A sealed map case lies below deck and a round jade is set into the prow. The tide is turning.',
      choice('雇潜夫取下圆玉','Hire divers for the jade',{cash:-170},{relic:11}),
      choice('搭浮桥取回图卷','Build a pontoon to the maps',{wood:-18},{relic:10}),
      choice('拆解旧船','Salvage the hull',{wood:26}))
  ]
}

const task=(zh,en,objective,translation,months,reward,penalty,goal)=>({zh,en,objective,translation,months,reward,penalty,goal})
// Each board opens with one local expedition and one long-term commission.
export const missions={
  justice:task('明镜高悬','A clear verdict','成功断案 1 次','Resolve 1 dispute correctly',3,5,{rep:-2,order:-2},1),
  patrol:task('驿道平安','Safe passage','成功剿匪或招降 1 次','Defeat or pacify 1 bandit group',3,4,{rep:-2,order:-3},1),
  find:task('逸才入府','An uncommon recruit','通过客舍成功聘请 1 人','Recruit 1 traveler through the inn',4,7,{rep:-2},1),
  collect:task('残卷重光','Salvage expedition','从遗址取回 2 件宝物','Recover 2 relics in the ruins',4,9,{rep:-2,approval:-2},2),
  journeys:task('四方杂记','Travel journal','在 3 种不同去处办完探访','Finish visits to 3 different places',5,8,{rep:-2},3),
  relief:task('一仓济乡','Feed the villages','交付 550 粮与 15 木','Deliver 550 grain and 15 timber',3,12,{rep:-2,approval:-2},1),
  works:task('兴修百工','Craft revival','完工 1 项新建或升级工程','Finish 1 construction or upgrade',5,14,{rep:-2},1),
  market:task('市船归帆','Market flotilla','外贸有效成交累计 360 文','Earn 360 in qualifying foreign trade',6,13,{rep:-2},360),
  study:task('开馆授徒','Start a school','每月研究收入累计 12 点','Produce 12 research points',6,15,{rep:-2},12),
  guard:task('选锋卫城','Veteran guard','委托地月末实兵至少 140 人','Station 140 regulars in the host city at month end',5,2,{rep:-2,order:-2},140),
  battle:task('破阵扬威','Break the line','赢得 1 场战斗','Win 1 battle',6,1,{rep:-2},1),
  pact:task('歃血为盟','Stand together','新增 1 个盟友','Forge 1 new alliance',6,6,{rep:-2},1),
  goodwill:task('乡里安居','A peaceful town','委托地连续 2 个月末民心与治安均达 70','Keep approval and order at 70 in the host city for 2 consecutive months',6,11,{rep:-2,approval:-2},2),
  equip:task('铸兵呈礼','Supply the armory','交付 26 铁与 65 木','Deliver 26 iron and 65 timber',3,0,{rep:-2,order:-2},1),
  stable:task('骏马归厩','The stud farm','交付 8 马与 120 粮','Deliver 8 horses and 120 grain',3,9,{rep:-2},1),
  road:task('驿站补给','Resupply the post','交付 35 商品与 12 石','Deliver 35 goods and 12 stone',3,10,{rep:-2,approval:-1},1)
}
export const supplies={relief:{grain:550,wood:15},equip:{iron:26,wood:65},stable:{horse:8,grain:120},road:{goods:35,stone:12}}
