# 英雄塔防 · 烽火之誓

在仓库根目录执行 `npm run build:hero-towers`，双击生成的 [release/hero-towers/index.html](../../release/hero-towers/index.html) 即可离线游玩。此 HTML 已包含游戏、美术、音乐、3D 网格和第三方许可。浏览器须支持 WebGL 2。

开发时使用 `npm run dev`，然后打开 `/games/hero-towers/index.html`。主站运行 `npm run build` 时，也会构建到 `dist/games/hero-towers/index.html`。在主站选择「小游戏 → 完整游戏 → 英雄塔防」进入独立游戏。开始页可以返回小游戏，目录中的「经典选关」保留原来的关卡与自由模式。

## 玩法

- 故事模式从风车渡口开始，20 章共 80 关。白马骑士标出当前章节，点城堡可以查看其他章节。绿旗标记已经通关的章节。点已过的关卡可查看战报、重玩和提升星级。星星的样子写明在哪档难度得来：易是空心的，中是金色，难是五彩宝石，超难在宝石外再镶一圈金边和珍珠。换到更高的难度再打，低难度的星星仍会保留。第 80 关胜利后可读终章。
- 大地图上没打过的城堡、支线和挑战是灰色图标，打赢后变成彩色，一眼能看出打到了哪里。
- 大地图默认呈现羊皮卷底色。移动鼠标、触碰地图或用 Tab 聚焦图标，附近的地形会恢复彩色。移开鼠标或抬手后，地图渐渐褪回纸色。主线沿大陆城堡前进，支线和挑战在群岛航海图上各有十个任务点。
- 大地图的关卡卡片和开局卡片都有「敌情总览」。每根柱子代表一波，高矮表示兵力，颜色表示需要的应对：蓝色是空中，橙色是重甲，紫色是魔抗，红色是泥怪和火怪合体，灰色是普通步兵。开局卡片还写明每类敌人第几波登场、哪波最多，以及哪些塔能对付它们。点任意一根柱子可以看这一波的兵种和人数。
- 特殊兵种循序渐进登场。每一类先来一小队探路，之后逐波增加，中间留出攒钱换塔的时间。主线每波的空军大致不超过四成。
- 每一波的收入大致相同，从第一波起就够再起一座塔或者升一次级，不用干等最后的首领。最后一个首领倒下、后面没有援军时，残兵会溃逃，几秒内就能收兵。
- 主线越往后越难。前几关可以随意尝试，后期要看敌情配塔，带上成长过的英雄和星辉工坊。难和超难派出同样的兵种，人数更多、更耐打，首领更早成群出现。敌人挤成一团会互相遮挡，英雄的范围技能一次命中超过 4 个时伤害变小，成群的敌人要靠塔来清。支线、挑战和无尽模式不受这条影响。
- 每一关最少有一种没见过的新敌军，大多数关有两三种。第 24 关起陆续登场的 72 种新兵各会一招：同归于尽的火药桶小鬼、会倒转沙漏的木乃伊、一层套一层的套娃、撑伞挡箭的护卫。开局卡片的「新登场」写明他们的本事和破法，以后还会跟着别的军团回来。
- 老对手会越打越强。同一种敌人每隔几关升一级军衔，从新兵、老兵、精锐到王牌，臂章画在血条旁。每升一级，生命和伤害都提高一截，再添一点专长：跑得更快、护甲更厚、更不怕减速，或者法术更强。本关谁刚升了军衔，开局卡片会写明。
- 列队的敌人会躲。落点有预警的大招砸下来之前，队伍会往圈外跳开，跳不出去的就地伏低，少受三成伤害。等招数落完，他们再归队。躲过一次要喘几秒，减速、定身和眩晕能让他们躲不开，埋在土里的地雷也躲不开。越往后，反应过来的人越多。
- 防御塔每升一级，塔身都会变高变宽，底座也跟着扩大，专精后最大。体积只改变外观，射程不变。
- 第 16 关起不再有新塔，敌人换成专门训练来对付塔的「克星军团」。克星共 19 种，每关来一到三种，相邻两关各不相同。开局卡片的「本关克星」写明它的本事、被它克制的塔和能克它的塔。建造菜单里，塔旁的红色下箭头表示这关有它的克星，绿色上箭头表示它正好克制这关的敌人。
- 每种塔至少有三种克星，后期没有哪种塔能单独守住一关。能打到天上的塔也分两路：铁羽鹰不怕箭弩和火箭，噬法蛾不怕法术，防空要两样都备。百炼傀儡和无瑕武圣几乎没有破绽，得几种塔和英雄配合。
- 塔手会先打自己伤得了的敌人，射程里只剩克星时才硬打。所以混着建几种塔，各打各的对手，比把金币堆在一种塔上划算。
- 第 5 波起，敌方军师会定期放乌鸦查看防线。一种塔占去造塔金币的 38% 以上，他就派它的克星加入下一波，堆得越多，来得越多，也越频繁。头一回派来的飞行兵只有一小队，看到了就补几座能打到天上的塔。卡片会写明他盯上了哪种塔、降到多少才收手。如果各种塔都不超过三成，探子找不到破绽，会丢下一袋金币。
- 第 21 关起，一场战斗按首领波分成两到四幕，每幕换一支军团主攻。军团两两相反，没有哪种塔能从头用到尾：

  | 军团 | 打不动它的塔 | 相反的军团 | 打不动它的塔 |
  | --- | --- | --- | --- |
  | 铁甲军团 | 兵器 | 破法军团 | 法术 |
  | 巨像军团 | 轻击 | 化劲军团 | 重击 |
  | 虫潮军团 | 单点 | 疾风军团 | 范围 |
  | 幽影军团 | 远射 | 长枪军团 | 近身 |
  | 铁羽军团（会飞） | 兵器 | 月蛾军团（会飞） | 法术 |

  打不动的塔对打着旗号的兵只剩两到五成伤害，其余的塔反而多打四成。整场的顺序写在开局卡片和大地图的关卡卡片上，可以提前安排。
- 两幕之间是「换防」，趁这时把打不动的塔「改建」成别的塔。等级、专精和技能按塔价折算，多退少补。按 R 依次查看该换的塔，按数字键选新塔。换成克制这支军团的塔叫「对症改建」，这一幕里伤害再加五成。
- 同一种塔从第三座起，石料和工匠不够用，建造、升级和专精都贵 25%，每多一座再贵 25%。
- 第 21 至 56 关考验规划：换防约 40 秒，等路上清空才开始计时。第 57 关起考验手速：换防只有十几秒，敌人不等人。各种塔还会在战斗中蓄力，亮起后可以下「战令」放大招，Q 放最合适的一个，6 至 9 和 0 指定。塔的种类越多，战令越多。战报会写出改建次数和手速。
- 战斗中卖塔和改建默认退还六成。用星星升级工坊的「拆建」，每级多退 8%，升满后全额退还。
- 第 16 关起，每张主线地图都有一处别处见不到的「本图新意」，65 张地图各不相同：
  - 机关 27 处：撬下巨石堵路，拔掉木桩放滚木，落下千斤闸，引爆火药桶，借海浪或雷电杀敌。
  - 谜题 11 处：按顺序敲钟，听音敲水晶，辨认说真话的宝箱，找出药水配方，解开后领取资源或强力法术。
  - 神兽 11 处：向灵龟和九尾狐买祝福，等白鹿停下时讨一份祝福，献金请金龙出手，拿鱼请企鹅冲锋。
  - 盟军 6 处：雇佣兵团，买下海盗旧炮，给空弩位补人，让镜湖映出你最贵的塔。
  - 工程 8 处：派人下矿，投资铸金坊，重修风车，浇灌古树，早投入早受益。
  - 救援 2 处：在火场救人，赶在魔卵孵化前封印它们。
- 点地图上的标记、技能栏旁的图标或按 M 打开本图新意，按 U 让英雄过去动手。图标外圈是蓄力或歇息的进度，变亮时正是用它的好时机。
- 无尽模式第 5 波起有军师查看防线，第 12 波起有克星军团。每局还会从 25 处新意里抽一处放进战场。
- 城堡失守后，战报会列出冲进城门的敌人、能对付它们的塔，以及手里还没用上的金币、技能点和工坊星星。获胜后可以直接进入本章的下一关，新的一章从大地图开始。
- 大地图可以切换「主线」「支线」「挑战」。主图会为每类任务标出最早已开放又未完成的一场。信卷代表支线，交叉双剑代表挑战。点灰色任务能预览战斗目标和开放条件。
- 10 个支线在主线第 2、10、18、26、34、42、50、58、66、74 关后开放。10 个挑战在第 8、16、24、32、40、48、56、64、72、80 关后开放。主线从第一关算起，连续通关到指定关卡即可，难度和星级不限。经典选关的旧进度有缺口时可先补齐缺关。
- 每场可选任务都有独立的路线、塔位和场景，以及固定的难度、塔种和守城条件。可带上主线培养的英雄，工坊加成停用，新增经验与技能加点只在本场生效。胜利后可重读回信、挑战更高星级。任务星级单独记录，跳过全部可选任务也能完成主线。
- 主线、支线、挑战和无尽模式布防或战斗时，连续点左上角的心形图标 11 下，本场增加 999,999 金币。相邻两次点击间隔需小于两秒，每满 11 下可再领一次。
- 点地图上的城堡、顶栏城堡按钮或按 C 打开城堡面板，按 U 升级。每场从边境堡垒起步，依次花费 2,800、5,800、10,800 金币升级为铁卫城楼、王家要塞和天穹王城。二级起自动向城门前的单个目标射箭，满级每 2.2 秒造成 24 点物理伤害。城堡不增加生命，也不占用塔位。
- 主线第 5 关起有混编增援。第 6、15、27、41、57 关依次加入盾枪先锋、猎法者、翔空翼骑、攻城号手和暮影督军。第 12 关起，基础生命至少 70、护甲至少 10% 的正规军拥有一次前锋格挡，首次受击若为物理伤害就会减免 55%。可以用快箭消耗格挡或用魔法攻击，敌情手册列出场上还剩多少人能格挡。
- 无尽模式可选 8 种地形、1 至 4 路进攻和 4 档难度，也可以随机抽取地形和路线。「换张地图」会重新生成道路与塔位。敌军数量、生命和攻击逐波增长，第 5、15、25 等波出现小首领，第 10、20、30 等波出现大首领。无尽模式可以使用故事中培养的英雄和工坊升级，本局获得的经验仅对本局有效。
- 无尽模式第 21 波起，每波都有协同进攻。第 36、61、86、111 波起分别增至两、三、四、五队。在下一波面板点「敌情」可暂停，查看各队的出发时间、路线和反制方式。第 51 波起有弩手空降，第 71 波起有封塔队，第 91 波起飞骑与空降骑手夹击。第 101 波后仍有新战技。
- 无尽新战局前期提高普通兵赏金，随后随波次降低单兵赏金。首领保留原赏金。自动布防会在塔位及升级用尽后用余款升级城堡。已保存的旧战局沿用原来的波次、技能和经济规则。
- 九位英雄分别成长。通关第 3 关招募火焰刺客绯岚，适合灼烧和收割。第 8 关招募飞龙领主苍隼，擅长击退和对空。第 16 关招募暗影统领夜铎，擅长召唤和汲取。每次升级都有特效，5、10、15 级会逐步穿戴新装备，外观本身不加属性。英雄选择页可以查看四个阶段的造型。
- 每位英雄有四招和一条飞龙，四招里有两招是他独有的，标着「专属」。例如晨星骑士策马冲阵、立盾拦路，星辉法师把敌人冻成冰块再敲碎，圣光祭司把敌人感化过来，荒野召唤师化身巨熊。九位英雄没有一招重复，等级、技能点和加点都分开记，换一位英雄就要重新练起。
- 技能放得比以前慢。天降流星要歇 48 秒，升满后 37 秒，其他范围技能大致在 25 到 50 秒之间。小招用来应急，清兵主要靠塔。
- 战前选择和战斗建造时可查看各塔用途与短板。箭塔克轻甲，普攻独立射击，游侠的副箭伤害为主箭的 50%。箭雨最多命中 5 人，毒云持续 2 秒并同时影响至多 4 个地面目标。魔法塔优先照顾前排重甲，3 级起有一枚 45% 伤害的副弹，暗影专精的汲魂暗球最多弹两次，每跳减半。元素塔未专精时，雷击只额外跳一次，保留 45% 伤害。
- 炮塔、炸弹塔、爆炸鼠巢适合地面密集路段。气球投弹仅对地溅射，火箭优先追踪空军。地震塔靠近弯道，巨弩对准直道。塔升级和专精会改变发射、飞行或命中特效。连续击退会逐次减半，反复定身、眩晕也会缩短持续时间。
- 主线第 17 关和无尽第 12 波起会遇到吞爆重卫，替周围同伴承担 55% 溅射，盾量是自身最大生命的 1.4 倍。主线第 33 关和无尽第 24 波起会遇到折域术士，缩小附近爆炸半径 32%。同类光环不叠加。眩晕或击杀护卫能解除保护。魔法塔优先打重卫，箭塔优先射术士，英雄技能可以直接处理它们。
- 战斗中按 I 或点「敌情」可暂停，查看即将到来的军团、场上敌人的技能和状态图例。再次按 I 或按 Esc 返回。新战术从主线第 10 关起逐步开放。看见蓄力法阵时，眩晕施法者或一击打掉其最大生命的 12% 可打断。治疗、召唤、封塔和加速这些法术也要起手一秒，施法者脚下亮出法术的范围，头顶的圆环填满才放，这一秒里同样能打断。专注中的远程兵也会被近战拦截打断。
- 铸甲护盾只抵挡物理伤害，隔魔帷幕使友军少受 30% 魔法伤害。电抗会额外削减雷击伤害，可以换成奥术弹。毒抗降低毒伤，灼烧依然有效。相同路线上的敌军会错开施法，给守军留出反击时间。
- 主线第 11 关起，部分波次会有多排轻兵分路进攻。增援轻兵有同型普通兵 40% 的生命，赏金和经验各为 10%。每个击杀都计入连斩。无尽模式从第 6 波起追加混编队，第 16 波起再扩充轻兵队列，第 23 波起每 5 波有一次军团突击。第 5 波的小首领和第 10 波的大首领仍按原节奏出现。
- 风旗先锋在主线第 37 关、无尽第 23 波登场，可带 7 名地面同伴冲锋。灵泉祭司从主线第 49 关、无尽第 28 波起会净化 4 名受伤友军，可在净化后补上持续伤害。雷铠统帅从主线第 61 关、无尽第 33 波起出现，半血后带 5 名近卫狂暴。留一次重击打断他的战吼。
- 旧战斗存档按当时的阵容、塔规则、英雄技能和冷却继续。重新开战后使用新版兵种、技能和军团。英雄换了技能后，花在旧技能上的点数会退回来。
- 敌人和自己的士兵倒下后会变灰，原地留下一处贴着地面的残迹，躺五秒再慢慢沉下去。怎么倒看是谁打的：被炮弹掀飞，被箭射得仰倒，骷髅散架，飞行敌人坠落，战车翻倒。
- 点空塔位建造，点地面调动英雄，点树木或矿石采集金币。准备好后点「第一波出发」。键盘可用 WASD 移动、T 切换塔位、数字 1 至 5 施放技能、空格提前发兵、P 暂停。
- 快跑会在地面留下擦痕，过水留下涟漪，高速飞行会拉出双道拖尾。3 秒内击杀至少 6 个敌人可触发连斩提示。从第五章（第 17 关）起，最终波的大首领首次现身时，战场会短暂震动。开启系统的「减少动态效果」后，震动和拖尾会关闭。
- 主菜单的奖杯通往「成就殿」。103 项成就分为狩猎、战技、工事、英雄、战役、无尽和探索七类。可按类别、状态或关键词查进度。「解锁历程」按本地日期汇总数量，并显示每项的解锁时刻。探索成就在解锁前只显示线索。
- 在第 2 关「苹果园小径」找桥东边的紫金果树，连续点它 5 次即可解锁「谁在敲门」。两次点击间隔不要超过 1.2 秒。
- 升级城堡可得三项成就：升到 2 级是「有钱任性」，3 级是「富可敌国」，4 级是「我的城堡真好看」。奖励是三套城堡外观，依次为「鎏金堡」「琉璃宫」和「云上童话」，城墙、城楼和门前的摆设都会换新。
- 成就各有一件外观奖励，共 36 款英雄皮肤、36 款防御塔皮肤、3 套城堡外观、16 种击杀特效和 12 种英雄光环。点成就下方的奖励，或打开「成就殿」右上角的「奖励库」，即可预览、领取和装备。旧档已解锁和补认的成就同样可领取。奖杯上的数字表示还有多少件待领取。
- 在「奖励库」选择「传奇皮肤」可查看带金冠的 13 款英雄皮肤和 12 款防御塔皮肤。完成 80 个主线关卡可领取骑士「黑曜王卫」，在难或超难通过 5 个不同主线关卡可领取火焰塔「幽蓝心火」。皮肤尚未解锁时，也能拖动旋转、对比原装，点「攻击」或「施法」试招。
- 原有六位英雄各有六套成就武器与装束，骑龙时也会带上自己的武器与冠饰。新加入的三位使用各自的成长造型。每种防御塔有两款不同的塔身装饰与武器。攻击和施法有日轮、霜晶、星月、荆棘、落樱和龙翼六个主题。传奇皮肤还会出现悬剑、光轨等效果。奖励库可搜索成就名、物品名、武器、特效主题、英雄或塔。
- 点「一键领取」可领取所有达标的奖励，保留当前装备。每位英雄和每种可建造的塔分别保留一套皮肤，城堡用一套外观，所有英雄共用一款光环，全场共用一款击杀特效。点已装备的外观可卸下。装备会在进入或恢复战斗时生效，保存在本机浏览器。领取皮肤不会提前开放英雄和塔，所有外观均不改变战斗数值。
- 首次操作后播放音乐。曲子首尾交叠淡化，循环时没有断点。配乐与音效可以分别开关。暂停菜单也可调整声音。
- 主线、无尽和可选任务各保留一个未完战场。支线和挑战共用可选任务存档。开始布防、每波开始和暂停时自动保存，暂停后可选「保存并返回主菜单」。读档后先停在暂停页，选择「继续」恢复控制。战斗结算后会清除该局快照，保留主线和任务的星级以及无尽最高到达波次。
- 存档保存在当前浏览器本地。同一站点上的经典选关与独立游戏共享英雄、星级和关卡记录。离线版用固定位置的同一文件打开，换浏览器、换地址或清除网站数据可能无法读到原存档。读档按固定时间步复演指令，长局要等上几秒，进度条会显示重演到第几波，也可以随时取消。为防异常数据阻塞，单局存档最多支持 24 小时模拟时间和 20 万条压缩后操作。
- 老存档中的未完战斗继续使用原有波次，新开战斗采用调整后的兵力。成就殿会根据旧档中的通关、星级、英雄等级和无尽纪录补认成就。首次恢复旧战场时，还会补认该场战斗能回放验证的成就。补认时间单独标明。旧档没有记录的击杀和探索行为从新版开始累计。

## 战场与首领

开始页的「首领图鉴」收录 40 位小首领、34 位大首领、60 位关底首领和 20 位章末首领。主线、无尽和任务中的真实登场都会解锁，提前现身也算。仅查看来袭预告不会解锁。已收录的首领可查看两个阶段的模型、行进、普攻、施法和变身，还可拖动旋转、滚轮或双指缩放、切换俯视角、暂停和双击复位。

按章节、类别或关卡号查找，未遭遇的条目会提示主线关卡和波次。名称和技能只能搜索已解锁的首领。旧进度通过击杀记录、通关时确定出场的首领和读取战斗存档时的回放补登。仅凭无尽模式最高波次无法恢复随机遭遇。收录进度与击杀成就分开保存。

20 位章末首领各有两套全身模型、武器和动作。其他首领沿用各自在战斗中的模型和二阶段武装。美术开发用的双形态对照工具见[本地建模说明](../../models/hero-towers/README.md)。

80 关主线和 20 项支线挑战各有固定的路线。战前看入口、汇合点和城门，先找能打到两段道路的塔位。海岸、矿坑与城墙会随路线布局，洞口和地震改道会开放新通道。旧战斗存档仍用原来的道路、塔位和首领规则，重新开战使用新地图。

- 每位首领生命值降至一半时转换形态，替换强招，移速提高 10%，普通攻击间隔缩短。复活不会重置阶段。20 章的压轴首领各有专属的第二阶段机制。
- 预警条显示技能名、剩余时间、打断所需伤害和应对办法。地面法阵标记真实作用区域，锁定后不会跟随英雄。重叠的落点只会结算一次伤害。冲锋在首领抵达时命中。
- 蓄力时集中输出可以打断。小首领、大首领、关底首领和章节首领分别需打掉最大生命的 20%、15%、12% 和 11%。眩晕也能打断小首领。蓄力时小首领最高 1.5 倍速，其余首领最高 1 倍速，结束后恢复玩家选择的速度。
- 召唤师和首领身边最多跟着 6 个自己喊来的兵，清掉一些他们才会再喊。投掷巨人背着 6 个小鬼，扔完就只能自己走。
- 首领在路上撑过 80 秒会力竭，头上直冒汗：他喊不来援军，挨打越来越疼，血条旁写着加了多少。再难缠的首领，守得住就耗得倒。
- 灯湖蛛后的网命中守军才会孵化幼蛛。九尾妖狐会跃向最远的印记，另外两处留下狼影。魔王的「终焉四印」会同时标记英雄、两座主力塔和魔王脚下，命中守军还能回血。提前调整集结点、移开英雄能避免给它补血。
- 按 I 查看首领两阶段招式和攻城技。冰封、碎石可以反复点击清除，封印需要金币解除。

## 源码与检查

- 页面和规则与[王国塔防](../kingdom-towers/README.md)共用，画面各画各的。[Game.tsx](Game.tsx) 是页面外壳，[edition.ts](edition.ts) 列出两个游戏不一样的部分，[main.tsx](main.tsx) 填上英雄塔防的标题、插画、战场和图鉴模型。[BattleScreen.tsx](../../src/web/minigames/hero-towers/BattleScreen.tsx) 是战斗界面，通过 [battleView.ts](../../src/web/minigames/hero-towers/battleView.ts) 的接口接上 [HeroTowers.tsx](../../src/web/minigames/hero-towers/HeroTowers.tsx) 给出的 Three.js 画面。改动规则、页面或战斗界面后，两个游戏都要跑一遍。
- 进度、奖励和设置存在浏览器里，键名都经过 [realm.ts](../../src/web/minigames/hero-towers/realm.ts) 的 `mine()`，王国塔防在里面用自己的前缀，两边互不影响。新增要保存的内容时也这样写。
- 运行 `node --import tsx scripts/bench-hero-towers.ts 2 8 both` 对比 18 种四级塔和 55 条满技能专精。脚本按同一塔位和相同预算分别测量六种敌人，输出击杀率、每千金有效伤害、实际削血百分比与延误秒数。直道数据适合定位异常，最终以主线和任务回放核对。
- 调整英雄外形、成长装备或排列后，运行 `node scripts/build-hero-towers-portraits.mjs` 生成[英雄头像图集](../../src/web/minigames/hero-towers/portraits.webp)和[克星头像图集](../../src/web/minigames/hero-towers/rivals.webp)。末尾加 `tricks` 只重做[新兵头像图集](../../src/web/minigames/hero-towers/tricks.webp)，加 `troops` 只重做[老兵头像图集](../../src/web/minigames/hero-towers/troops.webp)。图集里的次序是 [enemies.ts](../../src/web/minigames/hero-towers/enemies.ts) 的 `TROOP_ORDER`，增减兵种后要更新这个名单，再给两个游戏都重拍一次。
- [rivals.ts](../../src/web/minigames/hero-towers/rivals.ts) 写明每种克星的数值、图鉴和克制关系，[rivalArts.ts](../../src/web/minigames/hero-towers/rivalArts.ts) 是它们的本事，[rivalWaves.ts](../../src/web/minigames/hero-towers/rivalWaves.ts) 安排每关的军团和军师。`node --import tsx scripts/hero-towers-counters.ts` 实测每种塔对每种克星的效果。
- [hosts.ts](../../src/web/minigames/hero-towers/hosts.ts) 写明十支军团的兵种和克制关系，[acts.ts](../../src/web/minigames/hero-towers/acts.ts) 安排每关的分幕、兵力和换防时间，[warOrders.ts](../../src/web/minigames/hero-towers/warOrders.ts) 是 18 种塔的战令。[ActPanels.tsx](../../src/web/minigames/hero-towers/ActPanels.tsx) 是相应的界面。
- [tricks.ts](../../src/web/minigames/hero-towers/tricks.ts) 写明 72 种新兵的数值、招数、破法和登场关卡，[trickArts.ts](../../src/web/minigames/hero-towers/trickArts.ts) 执行招数，[trickVfx.ts](../../src/web/minigames/hero-towers/trickVfx.ts) 是画面。[grades.ts](../../src/web/minigames/hero-towers/grades.ts) 管军衔，[evade.ts](../../src/web/minigames/hero-towers/evade.ts) 管躲避和归队，[brewing.ts](../../src/web/minigames/hero-towers/brewing.ts) 管法术的起手和打断，[fallen.ts](../../src/web/minigames/hero-towers/fallen.ts) 画倒下的敌人。
- [signatures.ts](../../src/web/minigames/hero-towers/signatures.ts) 写明英雄的专属技能，[heroArts.ts](../../src/web/minigames/hero-towers/heroArts.ts) 执行，[heroArtsView.ts](../../src/web/minigames/hero-towers/heroArtsView.ts) 是画面。其余技能、冷却和每位英雄的四招在 [hero.ts](../../src/web/minigames/hero-towers/hero.ts)。
- 地面上的瞄准圈和法阵都用 [laid.ts](../../src/web/minigames/hero-towers/laid.ts) 的材质画，不会被道路盖住。
- [ratings.ts](../../src/web/minigames/hero-towers/ratings.ts) 按难度分别保存星级，[Stars.tsx](../../src/web/minigames/hero-towers/Stars.tsx) 画出四种星星。旧存档里的星星记在通过的最高难度上。
- [wonders.ts](../../src/web/minigames/hero-towers/wonders.ts) 定义每张地图的新意，[wonderWorks.ts](../../src/web/minigames/hero-towers/wonderWorks.ts) 执行它的效果，[wonderPlay.ts](../../src/web/minigames/hero-towers/wonderPlay.ts) 是谜题规则，[wonderView.ts](../../src/web/minigames/hero-towers/wonderView.ts) 负责画面。

- [剧情](../../src/web/minigames/hero-towers/story.ts) 按原关卡编号编排，[进度地图](Atlas.tsx) 使用同一章序。经典目录的通关 ID 来自 [关卡 JSON](../../levels/minigames/hero-towers)。
- [任务表](../../src/web/minigames/hero-towers/quests.ts) 用独立 ID 识别可选任务，`unlock` 对应主线解锁门槛。[地图图标](MapArt.tsx) 由内联 SVG 绘制。
- [无尽生成器](../../src/web/minigames/hero-towers/endless.ts) 使用独立的地图与波次随机序列。[战场存档](../../src/web/minigames/hero-towers/checkpoint.ts) 记录战局初值和成功执行的操作。
- [动作与震动](../../src/web/minigames/hero-towers/motion.ts) 控制首领出场反馈。[成就目录](../../src/web/minigames/hero-towers/achievementCatalog.ts) 定义目标和线索，[战斗记录](../../src/web/minigames/hero-towers/achievements.ts) 累计数据并去除重复读档的计数，[成就殿](Hall.tsx) 展示进度。
- [奖励表](../../src/web/minigames/hero-towers/rewards.ts) 使用成就 ID 保存领取和装备记录。[奖励库](Rewards.tsx) 与战场共用[皮肤模型](../../src/web/minigames/hero-towers/skins.ts)、[城堡外观](../../src/web/minigames/hero-towers/castleSkins.ts)、[武器和施法特效](../../src/web/minigames/hero-towers/skinCombat.ts)和[击杀特效与光环](../../src/web/minigames/hero-towers/finisher.ts)。修改 [Sculta 模型](../../models/hero-towers)后，先运行 `npm run models:build` 和 `npm run models:check`。调整物品样式或排列后，用 `node scripts/build-hero-towers-wardrobe.mjs` 从实际模型和特效重建[缩略图](art/wardrobe.webp)。脚本使用 Playwright，设置 `PLAYWRIGHT_CHANNEL=chrome` 可选用本机 Chrome。
- `node --import tsx scripts/hero-towers-endless-run.ts --seed=719 --lanes=1 --difficulty=normal --waves=105` 用真实引擎逐帧自动布防，输出每波收支、兵力、施法、漏怪和首领击杀数的 CSV。默认使用初始骑士、空工坊。加 `--legacy` 可对照最早的无尽规则，加 `--norivals` 可对照没有克星军团和本图新意的规则。换波时可能仍有敌人在场，`onRoad` 为当时存活敌人数，`bossKills` 为实际累计击杀的首领数。
- 运行 `node --import tsx scripts/hero-towers-economy.ts --all --seeds=3` 可以对照增援前后每关的敌数、总生命、预算、单塔投入、同预算混编测试和各专精普攻首击击杀率。
- [敌情总览](../../src/web/minigames/hero-towers/outlook.ts) 从波次表整理兵种分布，[pacing.ts](../../src/web/minigames/hero-towers/pacing.ts) 控制特殊兵种的登场节奏，[strength.ts](../../src/web/minigames/hero-towers/strength.ts) 是每关的难度倍率。规则和调参方法见[小游戏说明](../../MINIGAMES.md#英雄塔防的关卡与平衡)。
- `node --import tsx scripts/check-hero-towers-balance.mjs planner 1-80 normal 8,9` 让会看敌情的玩家带着正常进度的英雄和工坊打完主线，输出每场的结果和每二十关的胜率。第一个参数换成 `fresh`、`seasoned`、`flak`、`stubborn`、`settled`、`slow`、`devoted:ballista`、`towers` 或 `hero` 可以换玩家，难度可选 `easy`、`normal`、`hard`、`expert`。末尾加 `noacts` 对比没有分幕的规则，加 `norivals` 对比没有克星和新意的规则，加 `before` 对比重排波次之前的规则，加 `legacy` 对比首发版。关卡写 `quests` 可模拟支线和挑战。
- `node --import tsx --test "tests/hero-towers*.test.ts"` 检查关卡、剧情、无尽波次、读档、成就和特效。
- `npx playwright test tests/hero-towers-standalone.browser.spec.ts tests/hero-towers-atlas.browser.spec.ts tests/hero-towers-quests.browser.spec.ts tests/hero-towers-achievements.browser.spec.ts tests/hero-towers-rewards.browser.spec.ts tests/hero-towers-wonders.browser.spec.ts tests/hero-towers-acts.browser.spec.ts tests/hero-towers.browser.spec.ts` 检查新旧入口、任务解锁、成就殿、奖励领取、本图新意、分幕与改建、各难度的星星、读档和浏览器操作。

## 视听素材

需要在其他机器上重做或补齐的插画和音乐列在[素材修复清单](ASSET-REQUESTS.md)，做好后放进 [art](art) 就会生效。

使用内置 ImageGen 生成三张原创插画，发布文件在 [art](art) 目录，以 WebP 压缩并保留标题的透明通道。Sound 生成 [冒险主题](art/oath.mp3)、[战斗主题](art/siege.mp3) 与 [首领号角](art/horn.mp3)，战斗的短音效使用项目原有音效系统。

### [开场插画](art/keyart.webp)

Use case: illustration-story. Ultra wide 16:9 landscape full bleed original video game title screen background key art, NO TEXT OR UI. Exuberant high-quality hand-painted stylized cel shaded fantasy action illustration, like prestigious illustrated adventure RPG box art, confident ink shapes, richly colored edges, graphic light and shadows, impeccable character faces and silhouette, stylized proportions, charming and resolute. Strict asymmetric layout for a title menu. All major action is on the RIGHT 60%. LEFT 40% is uninterrupted deep indigo teal shaded distant clouds/smoke, a few tiny orange sparks with very subtle distant blue mountains in deep shadow, low contrast, quiet and dark for overlaying UI later.
On RIGHT a close-up dynamic female adult knight with fierce bright blue eyes and tousled golden hair streaming back, wearing heavy silver plate armor with gilded star accents, cobalt tabard and a long scarlet scarf billowing in wind. Huge and prominent, head near x=70%, y=31%. She leans into a heroic charge, in three-quarter profile facing diagonally left toward center, gleaming white silver sword slashing out toward lower center, on her other arm a foreshortened massive sapphire shield bearing gold sun-star insignia cropped by right edge. Behind her in middle distance slightly to the left an emerald hooded archer draws a bow, white stone blue-roofed fantasy defense towers and flying red pennants rise in the middle from a steep green mountain fortress; high in the luminous golden sky a small silhouette of a dark winged dragon. Along bottom edge a furious battle far below with goblin silhouettes and arcs of bright fiery projectiles. Sweeping motion, dramatic low camera, golden late afternoon rim light against blue sky, sunburst through clouds, strong cool turquoise and warm tangerine color contrast, expressive painterly brushwork. No lettering, no logos, no symbols on background, no border, no interface. 2048x1152.

### [标题](art/logo.webp)

A finished spectacular Chinese fantasy game logo alone on a truly transparent background. Landscape, wide, tight crop to logo. Typography reads EXACTLY four Chinese characters "英雄塔防" clearly and boldly, in ONE SINGLE horizontal line from left to right, nothing else. Extremely bold expressive, slightly rising, forward-slanting, chunky custom hand lettered simplified Chinese brush strokes like an action fantasy game title, beveled brilliant warm creamy yellow at top down to saturated orange gold at bottom of letters, glinting bright gold edges, heavy dimensional indigo navy extrusion with dark outline for legibility. Subtle small embellishments integrated BEHIND the lettering include pointy golden wing tips on both ends, a small symmetrical gold and blue shield with eight-point gold star at bottom center, a little rich red flowing banner as flourish below the four characters. Wide compact silhouette about 3:1, lettering fills 90 percent of design. Super clean sharp cel-shaded vector style professional branding. No English, no tiny text, no extra marks or floating particles. All four hanzi must be accurate, legible and unobstructed. Transparent background everywhere outside the tight logo contour.

### [大陆地图](art/atlas.webp)

Use case: illustration-story. 3:2 landscape fantasy game illustrated world map background asset, hand painted storybook strategy game cartography with crisp, exquisite small-scale details and distinct regions. Full bleed, no UI, no words, no place names, no letters, no paths or route markers, no dots, no flags, no compass, no border. A single massive island continent occupying almost whole image with uneven coastline surrounded by a little turquoise blue sea around edges. Straight overhead bird's eye view, like hand-painted miniature fantasy locations on a relief map. Landscape flows continuously. At lower left emerald grassy meadows with a tiny windmill, a village, castle, woods. At lower middle a mountain pass with small snowy peaks, then a red sandstone oasis. At bottom right a royal walled city on coast. Middle right marshy lakes, mountains and turquoise icy peaks, middle center ocean bay and islands, tiny sailing ship. At center left amethyst caves and at upper left a lava volcano with streams of fire. Upper mid enchanted forest with huge tree, a purple wizard's tower and red maple woods. Upper right sea strait and mountains, at the very top right a menacing spiky dark fortress and amber lava in purple shadow realm. Interesting tiny details, rivers, crags, sinuous shorelines, cast shadows in blues, old illustrated adventure map look. Colorful saturated pigments with deep lush greens and aquamarine oceans, varied values, warm sunlit patches. No white margins. Entire map seen flat from directly above, no horizon.
