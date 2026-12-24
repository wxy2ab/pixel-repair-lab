# 龙爪军团 · 首版自动对战基线

当前版本请看[攻坚与双阵营百胜](siege/README.md)。下文保留首版记录。[上次速攻调整](rebalance/README.md)重打同样的两条蓝方百胜路线，分别在第 1 战、第 10 战首次失利。

[数值和战场清单](audit.md)覆盖 75 场战斗、14 个兵种、32 座设施、99 项研究及全部技能。这里的战绩由真实 Battle、Commander 与 playOut 计算。每次决策先执行敌军指挥官，再执行玩家指令或托管，最后推进一个 1/15 秒的固定步。两方都按正式价格建造、维修、召唤和研究。脚本不调用隐藏宝箱，不给资源或改血量，不直接指定胜者。任务失败时在命中失败条件的那一拍停止。

## 两条独立的连续百胜

两条记录都是蓝方、普通难度、随机初始地形、双路开局。每场结束后仅在胜利时前进到下一场。第 5、10、25 战的精锐与会战按正式游戏规则进入。每场新建 Battle，重置建筑、部队、科技、冷却和计时。下表的时长是整条远征累计战斗秒数，不计整备与暂停。

|种子|整备选择|连续胜场|摧毁核心最后一击|核心燃烧决胜|时长|同屏人数峰值|
|---|---|---:|---:|---:|---:|---:|
|[2026](march-2026-0-scout.jsonl)|斥候引路，路线数轮换|100|99|1|12209|1689|
|[8451](march-8451-0-raid.jsonl)|驿道运晶，保持两路|100|100|0|11163|1476|

第一条记录始终只有初始 360 龙晶和 10 战略点，每次整备只换路线、避天气。第二条从第二战起可获得游戏明示的一次性 60 龙晶补给。两条路线各有一场持续到 540 秒之后，第二条在燃烧中由攻击终结。

复现蓝方突击时，花完开局战略点换取空投、封营、苍狼突袭和巨像压阵。按地图定义中的建筑位顺序，先在第 3、1 号位建苍狼骑营，第 2、4 号位建爪兵和风弩营。多路图选中间路线，双路取下路。攒钱升级核心后按建筑位顺序把四座兵营升至三级。第 85 秒交给托管。脚本在开局同一拍下达多道合法订单，手动操作的时间差会影响实际结果。两条完整记录展示同一套开局对普通难度很强，不能据此推断其他种子或所有难度都能连胜。

## 战役、任务和对照样本

原版基线采用 [check 3 6 55](../data/baseline.txt)，未改原版经济表。每关使用三个独立验证种子。以下独立版复测使用正式关卡种子和种子加 37 的变体。所有实战样本连同失败局一并保存。

|档案|策略|结果|
|---|---|---|
|[教学与主线](story-1-55-pilot.jsonl)|按亮起的教学指令操作，完成后托管。主线从头托管|教学 10/10，蓝方主线 33/50，红方主线 29/50|
|[支线与挑战](story-56-75-pilot.jsonl)|仅托管，逐拍检查任务|27/40，蓝方 13/20，红方 14/20|
|[支线与挑战补测](dispatches.jsonl)|对 58、60、64、69、71、75 先手动下单再交接|6/6，合并托管覆盖 20/20 正式种子|
|[主线速攻](story-6-55-raid.jsonl)|仅正式种子，蓝方双狼骑、红方爆弹纵队，85 秒转托管|蓝方 23/25，红方 22/25|
|[其他战术](tactics.jsonl)|对速攻失败关单独回放。尝试延后封营、混编、低频操作、玩家与托管交接|保留全部尝试|
|[赤城反制](counter.jsonl)|针对重兵和空军尝试断粮、分路和对空火力|保留全部尝试|
|[千爪叩关初测](foundry.jsonl)、[防守反击](forge.jsonl)、[核心投资](economy.jsonl)|第 46 关以阵地防御争取经营时间|三批分别为 0/5、1/5、4/5|

主线两方的 50 个正式种子都至少有一条合法胜局。速攻失败的五关中，21 和 25 可先每四秒操作一次，35 秒交托管，90 至 135 秒接管后再交还。47 和 51 可在赤城爆弹纵队成形后再封营。46 关的经济反击用王都拨款、夜袭敌营、火烧粮道和熔岩压阵开局。依次建两座爆弹坊和两座焰喉炮台，优先为核心投资，最后交托管。此方案在 293.67 秒击破蓝方核心。另一条双炮三爆弹再研究铸兵的路线持续至 663.67 秒，最终赤城核心仅余 13% 耐久。

第 69 关改为预置攻城坊与四点军令，74 关增加预置龙巢。复测后 69 在两个种子上均需手动干预，74 的正式种子已可全程托管获胜。[原关卡对照](before-adjustment-69-74.jsonl)保留了 4 个调整前的托管失败局。

[自由对战对照](compare.jsonl)在双桥、三路、山口、双重王城和草原上分别使用不同种子和指挥官，每种策略让两方各打五局。普通难度每四秒最多下一单胜 9/10，手动与托管交接胜 10/10，全托管胜 6/10，纯防御胜 0/10，纯龙巢胜 1/10，突击胜 9/10。专家突击胜 5/10。纯防御没有依赖核心燃烧获胜的样本。唯一纯龙巢胜局在双重王城持续 602.6 秒，黑龙摧毁了对方的其他设施后才命中核心。

开局一次投入全部战略点在普通难度占优。遇上实际停产并且对面集结了重兵，指挥官现在会根据自己的偏好花战略点反制。专家指挥官还会在对面大军仍然健在时动用第二支预备队。主线突击从调整前的 48/50 降至 45/50。专家自由战小样本从 4/10 升至 5/10，效果取决于地形和编成。投资预备队将减少后续可用点数。没有调低对手经济或削弱核心来换取连胜。

普通托管的失败样本分别在[蓝方首战](march-2026-0-pilot.jsonl)和[红方第五战](march-2026-1-pilot.jsonl)。调整前的记录以 before-counter 或 before-reserves 为前缀，其中有赤城突击在第 27 战遭遇侧路反推的失败样本。仅将这些文件用于前后对照。

## 数据口径

每个 JSONL 文件一行一局。stage 为阵营内的关卡号或远征场次，n 为原始关卡编号。side=0 表示蓝方，side=1 表示红方。sides 固定先蓝后红。shifts 记录敌方开局、集结信号、成行或放弃的时刻和路线，路线从零编号。burning 表示进入燃烧阶段，reason 则记录最终一击或附加目标失败。failed 包含失败时刻和目标原因。

opening 记录前 45 秒出现的设施，包括预置设施。start 为开局龙晶，earned 取引擎的经济收入与击败奖励，召唤拨款和拆除退款单独作用于钱包。spent 含维修，repairs 为自动维修与手动锤修的实际支出。advance 是战线离本方基准的最远距离，开局约 35 米。army 按士兵实例编号变更采样，极少数在同一拍生成并消失的单位可能遗漏，精确总产量以 made 为准。aids、skills、research、ruined、razed 分别记录援助次数、含绝境的技能次数、已完成研究、己方建筑位损失和对敌设施破坏数。core 为终局核心剩余耐久比例。

## 运行命令

在仓库根目录执行。每条命令只重写对应输出文件。check 模式仅打印原版结果。远征遇到首败立即结算。

```sh
node --import tsx scripts/tune-dragon-claw.mjs check 3 6 55
node --import tsx scripts/audit-dragon-claw.mjs
node --import tsx scripts/bench-dragon-claw.mjs story 1 55 2
node --import tsx scripts/bench-dragon-claw.mjs story 56 75 2
node --import tsx tests/dragon-claw-dispatches.mjs
node --import tsx scripts/bench-dragon-claw.mjs story 6 55 1 raid
node --import tsx scripts/bench-dragon-claw.mjs tactics 21 25 46 47 51
node --import tsx scripts/bench-dragon-claw.mjs counter 46 51
node --import tsx scripts/bench-dragon-claw.mjs foundry 46
node --import tsx scripts/bench-dragon-claw.mjs forge 46
node --import tsx scripts/bench-dragon-claw.mjs economy 46
node --import tsx scripts/bench-dragon-claw.mjs compare 5
node --import tsx scripts/bench-dragon-claw.mjs march 2026 0 pilot
node --import tsx scripts/bench-dragon-claw.mjs march 2026 1 pilot
node --import tsx scripts/bench-dragon-claw.mjs march 2026 0 scout
node --import tsx scripts/bench-dragon-claw.mjs march 8451 0 raid
node --import tsx --test tests/dragon-claw-expedition.test.ts tests/dragon-claw-resume.test.ts
```
