# 雾河战记 · Mistvale

双击单文件版 `Mistvale.html` 即可离线游玩。使用源码包时，先完整解压，保留脚本和 `art` 文件夹，再打开 [index.html](index.html)。首次进入就是「晨雾渡口」。点左上角标题或章节图重看任务。

## AI 编剧

点顶栏羽毛笔或从战役菜单打开「AI 编剧」。直接点[第十三响](examples/story-map.json)可试玩无需交战的矿井谜案。选[逆流邮路](examples/story-campaign.json)可体验三章连续故事。两份剧本随游戏提供，无需联网或密钥。

1. 选「单张地图」或 2–8 章的「连续战役」。写下主角、地点、冲突和希望玩家做的事，也可点「换个灵感」。玩法与难度可以每章交给模型决定，也可以锁定。种子控制地图生成，重新请模型创作可能得到不同剧本。
2. 展开「模型连接」。可直连兼容 Chat Completions 的服务，或在仓库根目录执行 `node games/mistvale/author-server.mjs`，打开 [本机版](http://127.0.0.1:8787/)。完整源码包解压后在游戏目录执行 `node author-server.mjs`。详见[模型接入与隐私说明](AI.md)。也可复制提示词交给其他 AI，再粘贴 JSON。
3. 点「生成剧本」。游戏会校验任务字段并试建每章的可选路线。预览时可切换地表、地下和天空，点地点名会跳到对应层。点第二章以后的「上章选择」对比实际地形和任务变化。「展开剧情」会提前透露结局。可以手动编辑 JSON 或让 AI 按新要求改稿。改稿会发送原剧本和修改要求。
4. 「从头开始」始终从第一章出发。预览与改稿不改变战局。用「导出剧本」分享开局，用菜单里的「导出存档」分享当前进度。草稿只在本页保留，刷新前请导出。导入剧本和导入存档是不同的入口。

### 任务、选择和传承

点战场上方的「任务」或章节图打开手记。追踪金边旗帜可定位地标和护送队。第一处成功会揭示新线索。托管会自行探索，随时可以从手记补读。要在回合期限内同时达成地标任务和本图的战斗、经营或解谜目标。

| 地标任务 | 规则 | 下章开局奖励 |
| --- | --- | --- |
| 接力探访 | 先到 ①，再到 ②，允许换队 | 疾风露 |
| 护送 | 同一队停在 ① 再到 ②，途中阵亡可派人回 ① 接应 | 勇气勋章 |
| 双点驻守 | 两支队伍同时停在两处，完成后可以撤走 | 红莓药水 |

过关后先选一项传承，再选至多两名老兵。领主与这些老兵保留晋升、经验、属性、技能和装备精炼，装备回到背包。选择可改变下一章的桥位和任务类型。向导提高移动，铸师提高每击伤害，医师每回合治疗，管家发放开局补给，守望者增加生命。能力从下一章起持续生效，包括新兵，同类最多叠加三次。建筑、工程、库存和藏宝图碎片不跨章。

### 自写或调整剧本

以示例 JSON 为模板。根对象包含无符号 32 位整数 `seed`、标题 `title`、简介 `summary` 和 `chapters` 数组。文本推荐使用 `{"zh":"中文","en":"English"}`，也接受纯文本。不要写入 HTML。剧本只能选用游戏已有的规则与资源。校验能检查字段与地图构建，剧情是否合理、战斗是否平衡仍需试玩。

- 每章的 `title`、`opening`、`turning`、`ending` 控制标题、开场、线索与结尾。`mode` 和其他战局选项沿用下文随机战役的设置。
- `biome` 可取 `wood/ridge/tide/moor`，`start` 可取 `nw/ne/sw/se`，`crossing` 可取 `north/center/south/twins`。地图引擎按这些约束布置道路、据点、通道和三层地形。
- `quest.kind` 可取 `visit/escort/hold`。`quest.sites` 恰有两项，每项指定名字 `name`、层级 `z`（地表 0、地下 1、天空 2）和区域 `zone`（`nw/n/ne/w/center/e/sw/s/se`）。
- 非末章 `choices` 恰有两个选项，每项含名称 `name`、后果 `next` 和不同的 `perk`（`scout/smith/healer/steward/warden`）。可加 `"route":{"crossing":"twins","kind":"visit"}`，覆盖下一章的桥位和地标任务。下一章的开场和线索应适合两条路线。末章用空数组。

## 第一回合怎么走

1. 点蓝色底圈的森林游侠，再点北面的村庄。占领新村会升旗，耗尽移动点，仍可攻击或施放技能。离开后旗帜一直保留到敌人进村。
2. 选银辉领主，点「振奋」，再点高亮的王国步兵并确认。重新选中获得加成的步兵，沿亮格走到南桥。点红色目标查看「交战预测」，选攻击方式，再点「发起攻击」。
3. 领主留在主堡时，点「招募」，选兵种，再点金色的空城墙格。新兵下回合行动。安排好队伍后，点「结束回合」。
4. 每回合基础收入 3 金，每座村庄另加 3 金。己方回合开始时，驻村恢复 8 点生命，驻主堡恢复 5 点，与相邻友军的治疗取最高值。白昼我军基础伤害提高约 25%，夜晚敌军获得相同加成。

**领主阵亡即失败。** 经验满后点「选择晋升」，选一条路线并回满生命。过关时领主自动随行，另可选最多两名幸存老兵，保留经验和晋升。

## 交战、技能与行军

选中部队，点面板上的兵种类别，查看每种攻击的相克、地形加成与移动消耗。「种族图鉴」里还能对比两条晋升路线。

- **射程与反击**　近战只能打邻格。远程包括魔法，通常能打 2–3 格，翠林神射手最远 4 格。反击必须同为近战或同为远程，且够得着对手。险峰挡住视线，攻击和主动技能都不能跨层。
- **每击伤害**　距离每多一格，伤害修正减 12 个百分点。擅长的地形加 15%，不利地形减 15%，主堡给守军 20% 防护。游侠在林地或山丘开弓有额外伤害，弓箭对飞行兵再加 30%，对重甲则减 25%。动手前比较预测里的双方数字。
- **命中**　预测显示每击伤害、次数和初始命中率。每击分别判定，魔法额外增加 8 个百分点，初始命中率限于 60%–98%。落空后，该单位在本次交战中的下一击命中率提高 20 个百分点，最高 100%。
- **主动技能**　技能名旁的数字是可选目标数。点技能，再点高亮目标确认。不能对自己施放，确认后必定生效，施法者结束行动。圣光祭司的「圣光祈祷」能隔两格治疗并清除减益。友军增益持续本回合和下个己方回合，敌军减益覆盖其下次行动回合。同一属性不能重复施加同类状态。
- **被动光环**　自动影响同层范围内的其他友军，同一属性取最强光环。先把有「盾阵」的友军移到前排身旁，再看交战预测。

**过河前先看通行方式。** 桥梁只耗 1 点。水格周围至少有四格水域时，该格属于深水。双箭头表示只能穿过。「循桥」不能下水。「涉浅」只能穿过浅水，必须用一次移动走到岸上。「两栖」和「悬停」能停在深浅水域。「飞渡」须在陆地落脚。地下熔岩只允许飞行部队穿越，谁都不能停在上面。

## 三层地图与藏宝图

每章都有地表、地下和天空。左上角的层级按钮只切换视野。点「藏宝图」查看碎片或入口的位置。让单位站到入口上，至少留下 1 点移动力，再点金色传送按钮。出口要空着。

| 通道 | 双向连接 | 传送后 |
| --- | --- | --- |
| 矿道 | 地表 ↔ 地下 | 扣 1 移动点，可以继续走 |
| 风梯 | 地表 ↔ 天空 | 耗尽移动点，仍可攻击 |
| 裂隙 | 地下 ↔ 天空 | 本回合行动结束 |

**无人看守的物品停格即取。** 每层有一片卷轴，集齐三片后，点「藏宝图」里的「定位」找到红叉。收服或击败宝箱守护者即可获得秘宝。若提前击败它，仍要集齐三片并让友军站上宝箱格。新章节会更换藏宝图。背包里的物品随队保留，已穿戴的装备过关时退回背包。

点「背包」选择使用者。钱袋立即增加 12 金，药水恢复 18 点生命，疾风露补满未结束行动单位的移动力，勋章增加 8 点经验。靴子、披风、火晶石和回春铃分别提升移动、闪避、伤害和治疗。每队只能穿戴一件装备。

| 秘宝 | 用法 |
| --- | --- |
| 万军王冠 | 装备后，全军每击增加 2 点伤害。多顶不叠加。 |
| 不死鸟之羽 | 装备者受致命一击时消耗羽毛，恢复一半生命并结束本次交战。 |
| 逆流沙漏 | 消耗一次，让已行动的单位重新移动和攻击。 |
| 极光圣杯 | 消耗一次，让三层所有友军各恢复 24 点生命。 |

### 秘境守护者

在「战役菜单 → 自由选关」选一章，打开「守护设置」。分层地图可点选地点，也可按村庄、固定产地、碎片、散落物资筛选。点异兽头像添加或更换守护者，勾选条件并填入数值，最后点「按设置开始自由局」。每处可选一种异兽，至少设一项条件，所有条件要同时达到。只能设置没有开局驻军、增援和传送通道的地点。

| 守护地点 | 收服成功 | 击败守卫 |
| --- | --- | --- |
| 村庄 | 异兽入队并占领，每回合 +3 金币 | 进村后占领 |
| 固定产地 | 异兽入队并控制产地，按回合产出 | 派兵进驻后开始生产 |
| 藏宝图碎片 | 异兽入队，立即获得碎片 | 立即获得碎片 |
| 散落物资 | 异兽入队，立即收取物资 | 立即收取物资 |

可组合的费用有金币、木材、宝石、石料、金属和水晶。交涉者的生命比例、最高一轮基础伤害、晋升、装备，以及己方主城等级、建筑数、村庄数、已收集碎片数只用于判定。碎片守护者最多要求两片，避免要求交出它本人看守的那一片。费用仅在成功收服时扣除。

主线首章默认保持教学路线通畅。第 2 至第 12 章共增加 27 个守护点。每章原有的三名宝物守护者始终保留。散落物资按开局批次配置，补给刷新不会重生已解除的守卫。旧存档沿用开局时的配置，重试本章也会保留配置。

金色菱形标出中立守护者。点地图上的异兽，或按 `T` 打开「藏宝图」，在「秘境守护者」中查看位置、战利品和收服条件。查看和路过不会激怒它们，全歼目标也不计入它们。

1. **想收服**，先选还能行动的友军，检查它的生命、晋升和装备是否达标。部分守护者还看重村庄、主城等级或物资。达标后走到邻格，看到「确认收服」再点。只有标着「收服扣除」的项目会消耗。交涉者结束行动，异兽在原地入队，下回合可用。
2. **想交战**，进入射程后查看预测。条件不足或相隔超过一格时，按「确认交战」会直接攻击。幸存的守护者保留伤势并变为红色叹号。此后每次我方回合结束，它会攻击射程内的一名友军，直到被击败或收服。

普通战利品在收服或击败时立即获得。想带走宝箱旁的异兽，在有城建的章节可提前培养一名老兵。让他晋升、穿上装备，保持至少 85% 生命，并让一项攻击的基础伤害乘以次数达到 26。集齐三片藏宝图后再去交涉。纯解谜章节按面板要求准备金币和村庄。

收服的异兽可穿装备、晋升，也能占用一个老兵名额随行。荆冠鹿能疗伤净化，熔甲豚保护邻军，雾爪猞猁削弱防护，澜鳞蛟降低敌人闪避，琉光蛾降低敌人命中，雷羽鸦提高邻军命中。

## 主线十二章

从右上角「战役菜单」打开「自由选关」。点章名预览目标、地图大小、回合期限和行军建议。地图默认显示我方主堡所在层，点「地表」「地下」「天空」切换，点通道标记可看另一端。旗帜标出双方主堡，数字对应图下的地标名称与坐标。点三角或「开始自由局」才会开局，主线进度保留。

战局中点章节图或打开「战役简报」可重看分层预览。按 `G` 或点左下角的折叠地图图标查看本层全图，点选区域放大。点目标栏查看进度和战报，再点编号地标跨层定位。第 4 章接信后还能点「定位信使」。同层有多个同类通道时，藏宝图列出各自的出入口坐标。

**第 1、5、9 章占村后要守到敌方回合结束。第 2、11 章只要敌军踏入我方主堡就会失败。**

| 章节 | 过关条件 | 行军建议 |
| --- | --- | --- |
| 1 晨雾渡口 | 控制地表两村 | 游侠先去北村，步兵占南桥。旗帜保留到敌军进村，可以调游侠回援。 |
| 2 月影森林 | 守住月林主堡 8 回合 | 在西侧岔路布置弓手。第 6 回合前占住北林、南溪的援兵格，能挡住对应伏兵。 |
| 3 赤砂断崖 | 击败东部赤砂堡的统领 | 南线有村庄补给。正面被山脊挡住时，走西井下地，再从东井绕到敌后。 |
| 4 枫叶急递 | 同一队依次停在 ① 取信、② 盖印、③ 送达 | 先派快兵到 ①，其他队伍提前清空终点。信使阵亡后要回 ① 重新领信。 |
| 5 冻湖三灯 | 同时控制三层各一座灯村 | 海族走湖面，另两队分走西侧矿道和东南风梯。地下和天空之间可经裂隙互援。 |
| 6 余烬铸城 | 主城至少三级，同时控制至少 3 座建筑和 2 座矿村 | 先建伐木工坊和采石场，别把施工机会全用在升级建筑上。南北各派一队守矿村。 |
| 7 五铃苇泽 | 让五盏铃灯同时亮起 | 停在铃台会翻转本灯和相邻编号的灯，路过无效。①③④ 在地表，② 在地下，⑤ 在天空。 |
| 8 悬空琴庭 | 同时驻守天空三个琴座，连续守过两个敌方回合 | 从天空出发，先上左右两翼，再让第三队从中岛向北。中途有一座空出就要重新计时。 |
| 9 珊瑚群港 | 控制七港中的任意五座 | 沿北链争夺①②③。海族可驻守深水，分一队到⑦白沙港，保护通往主堡的栈桥。 |
| 10 倒悬晶城 | 击败地下西北角的统领 | 从地下出发。北路受阻时，走南路村庄补给，或从工棚升井上地表，经旧城井返回地下。 |
| 11 日落长墙 | 守住南门主堡 12 回合 | 第 4、7、10 回合开始前依次控制西、东、中哨村，可获得援军。让出南门两侧的友军出发格。 |
| 12 黑日之心 | 开启地下和天空两座印台，并击败黑曜王庭的统领 | 三项目标顺序不限。分兵去北井和南梯，印台一旦开启即可撤离。两队可从东侧通道回地表合围。 |

<details>
<summary>第 7 章提示 · 查看初始灯阵的一种解法</summary>

若还没有触发过铃台，分别停在 ②、③、④ 各一次即可，先后不限。误触时可以离开再回来，翻转同一组灯两次就会复原。

</details>

## 开启随机战役

点顶栏骰子或菜单中的「随机战役」。选模式、难度和起始盟族，点章节名和层级预览地图。圆点是部队，白方块是通道，紫菱形是机关，小方块是产地。点「换一张」重掷种子，满意后点「开启战役」。

第一次可以用 **种子 2026、3 章、标准地图、常规难度、苔林精灵**。想先熟悉三层探索，选解谜模式。想体验全部目标，选混合模式并开启建设目标。

| 模式与示例配置 | 过关条件 |
| --- | --- |
| [战略](examples/war.json) | 保护己方领主，击败所有对手。 |
| [解谜](examples/puzzle.json) | 没有敌对阵营，可绕开中立守护者。解开所需数量的前置机关，再破解三界星盘。 |
| [经营](examples/city.json) | 击败对手，同时控制足够数量的建筑。 |
| [混合](examples/mixed.json) | 完成战斗与解谜目标。勾选建设目标时，还要满足建筑数量。 |

战斗局有 2–4 个阵营，包含你和电脑对手。各方都会争夺村庄、产地和建筑，电脑之间也会交战。选「击败领主」时，领主倒下会使该敌方全军退场。选「全歼部队」时，失去领主的敌方残部仍会行动。**你的领主一旦阵亡，两种规则下都算失败。**

### 读写配置

在骰子面板填入种子 `2026`，点「四章示例」就能体验[巡游战役](examples/tour.json)。第一章带云翼族解开石印，第二章与矮人共建三期工程，第三章率海族清剿残军，第四章和精灵一起应对三方混战、城建与机关。

选中顶部章名可预览地表、地下和天空，点「单独配置本章」即可为这一章另选模式、难度和目标。标有 ✦ 的章节可恢复通用配置。种子和总章数始终全程共用。

「读配置」可以载入上表的 JSON。「存配置」可分享相同种子和设置，让别人从同一张地图开局。若要带走当前战局，请用「导出存档」。自写的配置至少包含 `seed` 和 `mode`，例如 `{"mode":"puzzle","seed":2026}`。

| 字段 | 可选值 |
| --- | --- |
| `seed`、`length` | 种子为 0–4294967295 的整数，长度 1–8 章 |
| `mode`、`mixedCity` | `war`、`puzzle`、`city`、`mixed`。混合模式用 `true` 或 `false` 开关建设目标 |
| `size` | 0 紧凑 17×13，1 标准 21×16，2 辽阔 25×19 |
| `difficulty` | 0 悠闲，1 常规，2 险境。难度影响开局兵力、金币与谜题复杂度 |
| `race` | 0 晨辉人族，2 苔林精灵，3 熔炉矮人，4 潮汐海族，5 云翼族 |
| `sides`、`victory` | 2–4 个阵营，`leaders` 击败领主，`eliminate` 全歼部队 |
| `richness` | 1 稀缺，2 丰饶，3 富足 |
| `guarding` | `treasure` 仅守宝物、`varied` 混合条件、`tribute` 资源赎买、`valor` 勇武考验、`civic` 城建要求。新建随机战役预选混合条件，旧配置省略此项时仅守宝物 |
| `puzzles`、`buildings` | 前置机关 1–3 处，建筑目标 2–6 座 |
| `project` | 经营或含建设的混合局可选 `off` 无工程、`either` 局内二选一、`trade` 万里商路、`beacon` 星辉灯塔 |
| `stages` | 可省略，或按章填写与 `length` 等长的数组。每项为 `null` 继承通用设置，或只写本章要覆盖的选项，例如 `{"mode":"puzzle","puzzles":2}`。不能在此重写 `seed`、`length` 或 `stages` |

「中立守护」可按章设置，地图预览中的金色菱形标出额外守护点。AI 编剧也能在每章填写 `guarding`。除「仅守宝物」外，优先各保护一座村庄、一处产地、一处散落物资和一张碎片。纯解谜地图没有产地和物资，只保护村庄与碎片，条件为 36 金币和满生命。例子见[守护者远征](examples/guardians.json)。

### 军令与托管

随机战役和故事战役有敌军时，每个己方回合可发布一次军令。开局 2 点，之后每回合恢复 1 点，控制至少两座村庄时恢复 2 点，最多存 5 点。军令覆盖选中的单位和相邻友军，先集结再下令。

- **结阵**消耗 2 点，闪避增加 15 个百分点。**奋进**消耗 3 点，每击伤害增加 2，反击也有效。两者持续到己方下回合。
- **急行**消耗 2 点，为还没结束行动的队员恢复最多 3 点移动力。让前锋走到矿道入口再用急行，可以省下一轮等待。
- **救护**消耗 3 点，每队恢复最多 12 点生命。把几支伤兵集中到一个单位周围，一次就能救护多队。

打开「AI 托管」可以预览下一步。选「执行一步」、代打当前回合或持续到本章结束。AI 会花费资源、施放技能、使用道具和解谜。它能免费收服已满足条件的异兽，迎战已激怒的守护者，或清除挡住必需目标的守卫。若要支付赎金，请先手动收服。托管期间仍会自动存档。点「接管部队」或按 `Esc` 停止托管。如果对手正在行动，等本轮对手走完即可手动操作。

四方混战时，先留一队守住主堡附近的通道出口，再让骑兵抢村。全歼局中，派快兵追击残部，别把队伍都留在敌堡。

### 资源与城镇

除纯解谜外，主线和其他战局都可按 `E` 打开「城建」。停在林场、石场、铁矿、宝石矿或晶脉上就能占领产地。地表找金属，地下找宝石，天空找水晶。每回合结算产出。散落的资源包停格即取，每 3 回合补充一次。敌军踏上你的产地或已建建筑会夺走所有权。

每回合最多执行两次经营操作，**新建、升级建筑和升级主城合计最多一次**。先建伐木工坊和采石场，木石充足后建集市降低买价。缺一种材料时可直接买入，也可卖掉多余材料换金币。

点「主城」查看升级用料。升到二、三、四级分别要控制至少 1、3、5 座建筑。主堡被敌军占领时，要先夺回。二级选定路线后无法改选，升级后的收益替代上一级，基础木材、石料每回合仍各产 1。

| 主城路线 | 四级时每回合额外产出 | 四级效果与用途 |
| --- | --- | --- |
| 要塞 | 4 石料、3 金属 | 防护 +10%，每击基础伤害 +1 |
| 圣泉 | 4 木材、3 水晶 | 主动治疗 +6，防护 +5% |
| 商都 | 11 金、2 宝石、1 金属 | 适合持续招募、交易与特训 |

六种建筑各有两条分支，升二级时选定。主城二级解锁三级建筑，主城三级解锁四级建筑。升级后保留已解锁的配方。占领敌方建筑时保留等级和分支，也计入建筑目标。升级原有建筑不会增加数量。

学院提供属性和技能特训，每队各选一项。想让游侠的第一项攻击多打一击，选迅击学派的「连击」。想让全部攻击每击伤害加 2，选凝神学派的「凝神」。锻坊可制作装备并为已穿装备的队伍精炼一次，换装后仍有效。圣堂可配制消耗品。

开启三期工程时，点「城建」查看各期用料和前置条件。商路先建伐木工坊，再建集市并升级。灯塔从采石场起步，接着建圣堂并升级。还可用控制任意 2、3、4 座建筑分别满足各期前置条件。每回合至多推进一期，消耗一条经营指令，仍能在同一回合建造一次。开工即选定路线。商路完工后每回合额外收入 11 金、1 金属、2 宝石。灯塔完工后每回合额外收入 2 金、1 水晶、1 宝石、2 金属，三层友军各恢复至多 5 点生命。

建筑、材料和工程随本章结算。跨章保留老兵的经验与晋升、装备和未用道具。AI 编剧中的故事战役还会保留随行者的特训。点任务栏可定位各方领主、查看战报。`A` 打开托管，`E` 打开城建，`P` 查看解谜手册。

### 四种机关

在「解谜手册」中定位机关，派兵停在发光格上。记录布局后，队员可以离开，随时从手册继续。每处机关有三级提示，解开可得 8 金。

| 机关 | 起手方法 |
| --- | --- |
| 风语石碑 | 点两块石符交换位置。先把「紧挨着」的符号当作一组，再核对左右与间隔。 |
| 回声灯阵 | 每次点击切换自身和上下左右。确定第一排后，每看到一盏暗灯就点它正下方的灯。 |
| 月泉水脉 | 顺时针转动水渠，让左上角的水流遍全图。先排除会把水引出边界的方向。 |
| 三界星盘 | 从已解石印的读数和两条加法线索推算目标。点任一盘，它和下一盘都前进一步，天空会带动地表。 |

## 操作与存档

拖动平移，滚轮或双指缩放，点按或拖动小地图定位。大地图可点「全图」，也可一路缩小到全景。全景中，圆点是部队，塔楼是主堡，彩色圆环是通道，编号旗是地标。**点全景中的区域只会放大**，进入近景后再点格子下令。各层分别记住视角。点「复位视角」回到本层初始画面，点所选部队的头像可定位。右上角可切换语言、声音和动画速度。

| 快捷键 | 操作 |
| --- | --- |
| `N` / `R` / `U` | 下一队 / 招募 / 下一条指令前撤销刚才的移动或传送 |
| `1` / `2` / `3` | 查看地表 / 地下 / 天空 |
| `B` / `T` | 背包 / 藏宝图 |
| `A` / `E` / `P` | AI 托管 / 领地经营 / 解谜手册 |
| `+` / `-` / `G` | 放大 / 缩小 / 本层全图 |
| `空格` / `Esc` / `?` | 结束回合 / 取消 / 玩法指南 |

浏览器允许时，每次行动后自动保存。**主线、自由局、随机远征、故事战役各有一个存档。** 单图故事和连续故事共用故事存档。用「返回主线」继续原战役。「重试本章」恢复本章开局阵容。

**旧版存档**　载入旧版主线或自由局时，当前章沿用原来的地图与目标。主线过关进入下一章时才改用新布局。想直接体验同一章的新地图，可从「自由选关」开始新局。已有自由局时，请先导出要保留的进度。

移动游戏文件、切换浏览器或清理数据前，先从菜单分别导出要保留的存档。导入 JSON 时，检查确认框中的目标存档名称，确认后才会替换。若浏览器限制存储，请在离开前手动导出。

六族角色、头像与场景插画使用内置图像工具原创制作，详见[美术提示词](art/PROMPTS.md)。六种异兽及各自两种晋升形态的战场像素图和头像由 [Canvas 脚本](beasts.js) 绘制。

## 本地复测

使用完整仓库时，可在仓库根目录运行以下命令。单章示例里的 `7` 是章节编号，`2026` 是随机种子。

| 用途 | 命令 |
| --- | --- |
| 托管试玩主线第 7 章，逐步校验存档 | `node scripts/simulate-mistvale.mjs --suite classic --chapters 7 --seed 2026 --verify` |
| 批量试玩主线、随机战役和内置故事 | `node scripts/simulate-mistvale.mjs --batch --verify` |
| 验证守护者交涉与旧档迁移 | `node --test tests/mistvale-wild.test.mjs` |

## English quick start

Open **AI Writer** via the quill. Try [The Thirteenth Chime](examples/story-map.json) or [Letters Against the Current](examples/story-campaign.json) offline. To generate a new story, describe a single map or a 2–8 chapter campaign. Follow the [model setup guide](AI.md) for a direct connection or local bridge. You can also copy the prompt to a chat model and paste its JSON. Revision sends the full script with your changes. Preview every realm and previous choice, edit the JSON, or export your draft before reloading. Validation checks supported rules and builds each route. Test the result for narrative consistency and balance.

Open **Quest** to locate the numbered flags and read discoveries. Visit both in order for a relay, use the same unit for an escort or occupy both together for twin posts. Losing an escort requires a fresh pickup. Also meet the map’s other goals. The next chapter grants Wind dew, a Valor medal or a Berry tonic respectively. Choose a perk and up to two veterans after winning. Choices can change the next bridge and quest. Army bonuses persist, including for recruits, and stack up to three times each. The lord and returning veterans keep training in story campaigns. **Export JSON** shares a starting script. **Export** in the campaign menu preserves progress.

Open `Mistvale.html` offline, or extract the entire source folder and open [index.html](index.html). Use the upper-right menu to switch to English. **Peoples** shows the six peoples and the wild beasts. Dawnfolk face the Duskborn. Moss Elves favour forests, Forge Dwarves hills and Tidekin both shallow and deep water. Skywings fly over water and lava but slow down in woods. Open a unit’s profile to check where it can land. Wading and flying across require enough movement to reach dry ground in one command.

Select a blue-ringed unit and a lit hex to move. Keep your lord in the keep to recruit on a gold rampart. Losing your lord ends the battle. Promote at full experience and carry up to two veterans alongside the lord.

Tap a red target to compare forecasts. Melee requires adjacency. Ranged attacks, including magic, can reach 2–4 hexes depending on the attack. Peaks block sight. Each extra hex lowers the damage modifier by 12 percentage points. A counter needs matching melee or ranged attacks and sufficient reach. Initial hit chances range from 60% to 98%. Missing gives that unit a 20-point bonus on its next strike in the same fight, capped at 100%.

Tap a skill, choose a highlighted target and confirm. Active skills always work, target another unit and end the caster’s action. Try **Inspire** on the Footguard before crossing the southern bridge. **Healing prayer** heals and clears debuffs from up to two hexes away. Passive auras affect other nearby allies on the same layer. Only the strongest aura per stat applies.

Use **Treasure** to locate passages. Stand on an entrance with at least one move left and tap the gold button. The exit must be clear. Tunnels cost one move. Wind lifts spend all movement but allow an attack. Rifts end the unit’s turn.

Collect one scroll per realm to reveal the red cross. Recruit or defeat the guardian to claim the relic. If you defeat it early, visit the chest with all three pieces. Use **Bag** to choose a recipient. Each unit wears one item. The Crown of Hosts boosts allied strikes, the Phoenix plume prevents one death, the Hourglass grants another action and the Aurora chalice heals all allies. Unused supplies and gear carry over.

In **Chapters**, choose **Guardians** to set up a free game. Select an available site on any layer and pick a beast. Combine one or more fees and requirements per site. Gold and the five materials are paid upon recruitment. Health percentage, best base attack total, promotion, equipment, capital rank, buildings, villages and fragments are eligibility checks. The original three treasure guards remain in place. Your choices persist through saves and retries.

Recruiting a village or deposit guardian immediately claims that site. After defeating one, move a unit in to claim it. Both outcomes grant protected fragments and loose supplies immediately. Only the opening batch of loose supplies can have guards.

Open **Treasure** with `T` and inspect **Wild guardians**. These neutral creatures ignore passersby and never count towards elimination. Select an ally with an action left, meet the terms and move adjacent. Check that the button reads **Confirm recruitment**. Only entries marked **Pay** are spent. Your envoy ends its action and the beast can act next turn, wear gear, promote and travel as a veteran. **Confirm attack** starts combat even when you qualify from a distance. An angry guardian keeps its wounds and attacks one ally in reach at the end of each of your turns until defeated or recruited.

Drag to pan and pinch or scroll to zoom. Tap or drag the minimap to reposition the view. Press `G` for an overview of the current layer. On large maps you can also choose **Overview** or zoom all the way out. Dots mark units, towers mark keeps, rings mark passages and numbered flags mark landmarks. Tap an area to zoom in, then give orders. Each layer remembers its own view. **Reset view** restores the starting camera.

Use `1/2/3` to view Surface, Depths or Sky, `N` for next unit, `R` to recruit, `U` to undo a move or passage before the next action, `B` for Bag, `T` for Treasure, `A` for Autoplay, `E` for Town, `P` for Shrines and Space to end the turn.

### Campaign routes

Open **Chapters** in the campaign menu and select a title to preview its objective, time limit and route. The preview opens on your home layer. Switch tabs or tap a passage to see the other end. Match the numbered pins to the names and coordinates below. Choose ▶ or **Start free play** to play in a separate slot. Reopen **Briefing** during a battle to check the maps. Tap the objective bar to see progress and locate numbered landmarks or the chapter 4 courier.

| Chapter | Objective and approach |
| --- | --- |
| 1 Mistwake Crossing | Hold both surface villages through an enemy turn. Send the ranger north and infantry to the south bridge. |
| 2 Moonshade Forest | Keep foes out of your keep for 8 rounds. Occupy the ambush hexes before round 6 to stop reinforcements. |
| 3 Redglass Canyon | Defeat the eastern lord. The two wells connect below the ridge and offer a flanking route. |
| 4 The Amber Dispatch | Stop at 1, 2 and 3 in order with the same courier. If the courier falls, collect the letter again at 1. |
| 5 The Glass Lake | Hold all three beacon villages through an enemy turn. Send Tidekin across the lake and scouts through the tunnel and lift. |
| 6 Emberworks | Reach capital tier III while holding three buildings and two mining villages. Claim the northern and southern mines early. |
| 7 Five Bells Fen | Light all five lamps. Stopping on a bell toggles it and its neighbours by number. Find 2 below and 5 in the sky. |
| 8 Skyharp Court | Start in the sky. Keep all three pedestals occupied through two consecutive enemy turns. Leaving one vacant resets the count. |
| 9 The Coral Ports | Hold any five of seven ports through an enemy turn. Contest the three northern ports and send Tidekin to Whitesand (7) to protect the pier to your keep. |
| 10 The Inverted City | Start underground and defeat the lord in the northwest. Use the surface road between the wells to bypass the central cliffs. |
| 11 The Sunset Wall | Keep enemies out of Southgate for 12 rounds. Hold the west, east and central outposts before rounds 4, 7 and 10 respectively to call reinforcements. Leave their arrival hexes clear. |
| 12 Heart of the Eclipse | Activate the seals in the Depths and Sky and defeat the lord at the Obsidian Court in any order. The seals stay active, so both teams can return via the eastern gates. |

### Towns and capitals

Every battle except a pure puzzle offers two town actions per turn. Only one can build or upgrade a structure or your capital. Hold 1, 3 and 5 buildings to upgrade the capital to tiers II, III and IV respectively. Reclaim an occupied keep first. Tier II locks your path. Choose **Citadel** for protection and later damage, **Haven** for stronger active healing or **Guild** for income. Higher tiers replace previous benefits.

Each of the six buildings also locks one of two branches at tier II. Capital tiers II and III unlock building tiers III and IV. Upgrades preserve earlier recipes. Captured buildings retain their tier and branch. Train one attribute and one skill per unit at the academy. The forge crafts gear and offers one tempering per unit. The sanctum makes supplies.

### Random expeditions

Enter seed `2026` and choose **Four-chapter tour** to play the [guided route](examples/tour.json) from a peaceful puzzle through a building project, an elimination battle and a mixed finale. Select a chapter and use **Customize chapter** to give it separate rules. A `stages` array has one entry per chapter, either `null` for shared settings or overrides excluding `seed`, `length` and `stages`.

City objectives can require a three-stage `project`. Choose `off`, `trade` for the trade route, `beacon` for the healing beacon, or `either` to decide in play. Each stage takes one town action and you may advance once a turn. Meet the listed prerequisites or hold 2, 3 and 4 buildings respectively. The first investment locks your route. Materials, construction and training last for the chapter. Gear, supplies, experience and promotions travel with the party.

Tap the dice or choose **New expedition** from the menu. Preview any chapter and realm, then choose **Embark**. For a repeatable start try seed 2026 and three chapters. Use **Import** in the generator to open [War](examples/war.json), [Puzzles](examples/puzzle.json), [City](examples/city.json) or [Mixed](examples/mixed.json). Export settings to share a starting map, or export a save from the game menu to keep your progress.

- **Settings.** JSON requires `seed` (0–4294967295) and `mode` (`war`, `puzzle`, `city`, `mixed`). Choose `length` 1–8, `size` 0–2 from Small to Large, `difficulty` 0–2 from Relaxed to Hard, and `race` 0 Dawnfolk, 2 Moss Elves, 3 Forge Dwarves, 4 Tidekin or 5 Skywings.
- **War.** Choose `sides` 2–4 including your army. Each computer fights independently. Set `victory` to `leaders` to rout each army by defeating its lord or `eliminate` to hunt every last unit. Protect your own lord in either case.
- **Puzzles.** Explore without rival armies. Stop at a glowing shrine to record it in the journal. Swap runes, light the lanterns or connect the channels. Complete any `puzzles` 1–3 seals, then use the readings and sums to solve the astral lock. Turning one dial advances the next as well.
- **City.** Defeat all rivals and hold `buildings` 2–6 structures. Choose `richness` 1–3. Occupy production sites or collect resource caches. Start with a sawmill and quarry. Trade for missing materials. Captured structures count towards the goal.
- **Mixed.** Combine combat and puzzles. Set `mixedCity` to `true` to add the building objective or `false` to leave it out.
- **Guardians.** Set `guarding` per chapter in expeditions and AI Writer stories. Choose `treasure` (original guards only), `varied` (mixed terms), `tribute`, `valor` or `civic`. The latter four add guards for a village, fragment, deposit and cache where available. In puzzle-only chapters, guards require 36 gold and full health. See [Guardian expedition](examples/guardians.json).

Issue one order per turn in expeditions with rivals. Start with 2 points and regain 1 each turn, or 2 with at least two villages, up to 5. Gather allies around the selected unit. Hold fast and March cost 2 points. Rally and Surge cost 3. Use **Autoplay** for a single step, one turn or the rest of the chapter. It can spend supplies, use skills and items and solve shrines. It can recruit a guardian for free, fight an angry guardian or challenge one blocking a required objective. Handle paid recruitment manually. Press `Esc` or **Take control** to resume manual play after any opposing turns.

The campaign, free play, expeditions and AI Writer stories each have one local autosave when storage is allowed. Back up each slot separately before moving files or changing origins. Check the destination shown before confirming an import.

Old campaign and free-play saves keep their current layout and objective. The campaign switches to the new layout when you advance to the next chapter. To try the revised version of your current chapter, start a free game after backing up any free-play progress you want to keep.

### Local playtests

From the repository root, run `node scripts/simulate-mistvale.mjs --suite classic --chapters 7 --seed 2026 --verify` to replay chapter 7 with save validation after each action. Use `node scripts/simulate-mistvale.mjs --batch --verify` to sample the campaign, expeditions and bundled stories. Run `node --test tests/mistvale-wild.test.mjs` for guardian encounters and old saves.
