# 《雾河战记》从交战前续算与实战学生训练

2026-12-19 · [浏览器离线实验版](inlet-splice-web/f6209ff19b17b888dc6c5d70263c1bb18b722f37e18352a108fc06012a5b5b66/Mistvale-Splice.html) · [协同站位](INLET-DUET.md) · [多人集火校准](INLET-CROSSFIRE.md) · [候选覆盖分析](INLET-SPLICE-COVERAGE.md) · [主将战整局搜索](INLET-REFUGE.md) · [进程故障恢复](INLET-SPLICE-WATCH.md)

## 新增实战分支

[第一批试验](inlet/splice-lab/dc9b01359a9605ceb9ce13e5b7dd6b80b3b6ce6437ba03e61db67bcc65f986e0/block-0/ticket.json)冻结同一份搜索权重，覆盖前六张 SEARCH 地图预选的 15 个席位。每个席位从同一初始局面单独开局，其他各方由 v13.12 控制。[整批记录](inlet/splice-lab/dc9b01359a9605ceb9ce13e5b7dd6b80b3b6ce6437ba03e61db67bcc65f986e0/closed-5.json)包含 43 次试走，30 次打完，8 次达到剪枝条件，5 次预算用完。搜索计入 76,813 条指令，另用 8,111 条指令从开局完整复验改善案例。两场败局转胜，三场原胜局合计少用 15 回合、少损失 56。这些是预选的搜索起点，不能用来估计胜率。

| 地图与席位 | 原先最好的起点 | 新终局 | 改动 |
| --- | --- | --- | --- |
| [468004 · 0](inlet/splice-lab/dc9b01359a9605ceb9ce13e5b7dd6b80b3b6ce6437ba03e61db67bcc65f986e0/block-0/468004-0/row.json) | 9 回合败，损失 3 | 9 回合胜，损失 1 | 第 7 回合 6 号改打 9 号弓手 |
| [468002 · 1](inlet/splice-lab/dc9b01359a9605ceb9ce13e5b7dd6b80b3b6ce6437ba03e61db67bcc65f986e0/block-0/468002-1/row.json) | 29 回合胜，损失 26 | 25 回合胜，损失 18 | 第 16 回合 40 号从打 17 号改成打 14 号 |
| [468000 · 1](inlet/splice-lab/dc9b01359a9605ceb9ce13e5b7dd6b80b3b6ce6437ba03e61db67bcc65f986e0/block-0/468000-1/row.json) | 36 回合胜，损失 55 | 30 回合胜，损失 35 | 第 20 回合 44 号从打 17 号改成打 48 号 |
| [468001 · 0](inlet/splice-lab/dc9b01359a9605ceb9ce13e5b7dd6b80b3b6ce6437ba03e61db67bcc65f986e0/block-0/468001-0/row.json) | 26 回合胜，损失 68 | 21 回合胜，损失 40 | 第 9 回合 6 号从打 17 号改成打 15 号 |
| [468005 · 2](inlet/splice-lab/dc9b01359a9605ceb9ce13e5b7dd6b80b3b6ce6437ba03e61db67bcc65f986e0/block-0/468005-2/row.json) | 49 回合败，损失 114 | 35 回合胜，损失 55 | 第 18 回合 102 号从打 56 号改成打 76 号 |

[468000 的前两轮](inlet/ladder-climb/499470035efaf1088963a5ac58fee25df14076761e6cc5ae8ee765ecb56c1575/map-0/rows.json)已将 1 号席从 55 回合、损失 112，改善到 51 回合、损失 77，再到 36 回合、损失 55。第三轮保留第 14、15 回合两次决策后继续搜索。三轮累计减少 25 回合和 77 损失。

468004 的原始 0 号席和原来的改招均落败。这轮先试第 9 回合，结果第 10 回合落败。接着试第 7 回合，跳过原先打 7 号首领的攻击，改打预估击杀率约 84.5% 的弓手，实际转胜。最终搜索计费为一次 501 条的原局回放，加上 64 条和 122 条续算，共 687 条。收录前另从开局重新决策 394 条，核对结果和完整轨迹。一个案例无法推导出优先攻击弓手的一般规则。

[失利记录](inlet/splice-lab/dc9b01359a9605ceb9ce13e5b7dd6b80b3b6ce6437ba03e61db67bcc65f986e0/block-0/468002-3/row.json)也保留。468002 的 3 号席新尝试 7 个分支，6 个完整终局均未获胜，最后一个预算耗尽。此类席位仍然需要继续寻优。

[第二批完成时](inlet/splice-lab/dc9b01359a9605ceb9ce13e5b7dd6b80b3b6ce6437ba03e61db67bcc65f986e0/closed-11.json)，前 12 图累计覆盖 29 个预选席位，28 个有候选。73 次尝试中 51 次完整结束、12 次剪枝、10 次耗尽预算。4 场败局转胜，6 场原胜局合计少用 28 回合、少损失 98。10 次改善均从开局复验。搜索和复验分别用了 155,756 和 24,059 条指令。

同一地图不同席位的目标有所区别。468008 的 [1 号席](inlet/splice-lab/dc9b01359a9605ceb9ce13e5b7dd6b80b3b6ce6437ba03e61db67bcc65f986e0/block-6/468008-1/row.json)从第 35 回合落败改为第 51 回合获胜，损失从 67 增至 141。应在这个胜局基础上再压低消耗。[2 号席](inlet/splice-lab/dc9b01359a9605ceb9ce13e5b7dd6b80b3b6ce6437ba03e61db67bcc65f986e0/block-6/468008-2/row.json)本来就能获胜，从 34 回合、损失 79 改善到 22 回合、损失 43。两席分别从开局重打，每局只替换一方。

## 先计算搜索的代价

[原搜索器](../../../scripts/mistvale-evolution-inlet-ladder-climb.mjs)给一次成功 +1，给试走丢胜 −1。实战中要承担丢胜的代价，离线搜索可以直接丢弃失败尝试。在前 44 图的 26 个首选不同的起点，学习排序首选改善 6 次、丢胜 2 次，最早机会首选改善 11 次、丢胜 8 次。前者的尝试更保守。新[排序器](../../../scripts/mistvale-evolution-inlet-splice-rank.mjs)分开学习救败和改善胜局，预测改进概率、节省幅度和指令开销。加入集火与放弃集火分别取决于更换后的实际目标和原目标。训练仅在完成整图或整批后更新。

[续算程序](../../../scripts/mistvale-evolution-inlet-splice-game.mjs)重放已有对局，重建每个实际席位的战略记忆，保留处理候选攻击前的棋盘、资源、迷雾、战斗随机状态和行动记录。替换一次攻击后丢弃原行动队列，由双方或多方从实际战局重新规划。模型只能读取当下公开信息。原局已赢时，若回合或己方累计损失已超出原胜局，或两项都已达到原值，后续不可能严格改善，可立即停止。原局输掉时不使用此条件。

### 等预算回放

[未剪枝](inlet/splice-budget/d0a15a00dae4d301d1d8e32e32628b1556415b4a031f72c40061c32623100866/closed-49.json)与[加入剪枝](inlet/splice-cut/108a14669697cac9306701493ac9b2078fad868e8cd46b02226b66abc905bced/closed-49.json)均取前 50 张图共 149 席。只比较每席首次拥有共同父局的决策。37 个起点有候选，其中 19 个有已验证的改善分支。每个起点独立分配原局两倍指令，合计上限 172,038 条。缓存方案先计入一次完整原局，再逐条计费至第一个严格改善、剪枝或预算耗尽。未完成分支不得使用最终结果。

| 尝试顺序 | 从头重打命中 | 复用棋盘命中 | 再加剪枝命中 | 剪枝后计费指令 |
| --- | ---: | ---: | ---: | ---: |
| 原学习排序 | 12 | 16 | 17 | 126,193 |
| 最早机会优先 | 14 | 18 | **19** | 127,281 |
| 新收益排序 | 12 | 17 | 17 | 128,391 |
| 新的单位开销收益排序 | 10 | 16 | 16 | 127,762 |

**这些数字是同一批已打完分支的重算。** 19 次是现有候选能达到的上限。未解决的席位、未尝试的其他走法和多步组合均不在这个上限中。新排序器还没有稳定超过固定顺序，实战搜索保留最早机会优先。第 51 张图起在记录的 `later` 字段单列后续结果。

[468035 的 0 号席](inlet/splice-cut/108a14669697cac9306701493ac9b2078fad868e8cd46b02226b66abc905bced/closed-35.json)原先 33 回合、损失 58。第一条试走到第 28 回合已损失 59，提前停下。重建用 2,456 条，第一条续算用 1,347 条，第二条仅用 60 条，合计 3,863 条，预算 4,912 条。最终同为 33 回合，减少 2 损失。

### 续算结果和实测耗时

[核对记录](inlet/splice-check/c956112db7d05e67f6e07a231e786a59cd849a57c2beaed5279c88bcab4b49e0/summary.json)覆盖 3 张 SEARCH 图的 5 个席位、11 个分支。续算结果与独立从开局重打的 11 份轨迹及终局记录全部相同，核对包括对手行动和通知。完整对局共 19,047 条指令，续算部分 4,845 条，另需重建共享局面。

[计时记录](inlet/splice-check/c956112db7d05e67f6e07a231e786a59cd849a57c2beaed5279c88bcab4b49e0/wall-time.json)中，重建共享局面用 129.805 秒，续算用 137.281 秒，合计 267.086 秒。从开局重打用 346.626 秒，样本内节约约 23%。468036 的 0 号席反而从 57.829 秒增加到 62.494 秒。这里只做了一次串行计时，其他训练进程在运行，单独的归档检查和文件读写未计时。

## 搜索结果怎样教给实战模型

[实战学生模型](inlet/splice-teach/f78353c154c2e8de52a6d0182c3b4cff859ea813f7f9a0567c58b226aae0d9e6/a6313a1c0849709f37060f79edb5d6d51650ced6a91deb2868ee21d60a697f7a/receipt.json)根据改招前后的胜负变化训练。它只用决策时能看到的 49 项特征，输入不含地图编号和未来结果。先冻结前 48 图的版本，再冻结加入首批两条新样本的版本。滚动版在每张新图所有席位完成对照后更新，另从已完成的整批搜索中补充样本。

第一批 30 个完整终局有 2 个已计入初始快照，468000 的 1 号席有多次改招，无法将收益全部归到最后一个决策，保留给多步研究。[下一批训练记录](inlet/splice-forward/48d12690f52bc9f4eeee09804921f0f1662ba794155cd06c8ef9035d6339aba5/map-53/ticket.json)自动加入另外 27 条。剪枝和用尽预算的分支不贴胜负标签。

[前十图对照](inlet/splice-forward/48d12690f52bc9f4eeee09804921f0f1662ba794155cd06c8ef9035d6339aba5/closed-57.json)覆盖 468048 至 468057。每次仅换一个席位，其余为 v13.12。决策一致时复用同轨迹的终局，不同且无记录时由游戏引擎打完。表中各列是胜局数。

| SEARCH 范围 | 席位 | v13.12 | 加样本前冻结 | 加两条后冻结 | 滚动训练 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 前六张调试图 | 18 | 5 | 6 | 6 | 6 |
| 后四张 | 11 | 4 | 3 | 3 | 4 |
| 合计 | 29 | 9 | 9 | 9 | 10 |

滚动版相对 v13.12 救回两局，丢掉一局。加入两条样本前后的冻结版在这十图选出的走法完全一致。调试图之后还没有净增胜场，也不能把搜索中的救败数直接算作实战模型的提升。

[浏览器复验](inlet-splice-web/f6209ff19b17b888dc6c5d70263c1bb18b722f37e18352a108fc06012a5b5b66/check-ec7876fb7708e2dd91b815d23c66fadfe1d1c80536e94f2948aa2358b384a2f3.json)使用离线 HTML，内含游戏、v13.12 和冻结的 49 项模型。Chromium 中 468004 的 0 号席控制 176 条指令，各方共 394 条指令与本地引擎一致，另检查了两次局部迷雾决策。外部请求和浏览器报错均为零。旧冻结版也能选到本局的关键攻击，因此不能用此例证明新增样本有效。

[第十三图完成时](inlet/splice-forward/48d12690f52bc9f4eeee09804921f0f1662ba794155cd06c8ef9035d6339aba5/closed-60.json)共 38 席，v13.12 赢 12 局，两个冻结版各赢 11 局，滚动版赢 13 局。剔除调试图后的 7 图 20 席，四者分别赢 7、5、5、7 局。[下一张图的训练记录](inlet/splice-forward/48d12690f52bc9f4eeee09804921f0f1662ba794155cd06c8ef9035d6339aba5/map-61/ticket.json)已自动接入第二批 19 条样本。两批共新增 46 条。新增数据的效果要从接入以后的地图看。

## 何时应该继续等待

468050 四方局 2 号席原先第 57 回合超时。滚动模型第 21 回合就改了目标，第 47 回合落败。搜索找到的胜法要等到第 35 回合。原线性模型即使见过该例，仍在第 3,238 条附近提前行动。新模型加入局面与攻击特征的交叉项，比较同一次攻击下的不同选择，并把胜招出现前继续等待加入训练。

[从开局复验](inlet/splice-timing/8d0a57e8f0cdf4ec7732839bdc90e6ab5cb19544e8f73a1678f25720f11e0e4b/41c9ca5278cba93132d96e7b2615da59383c2067b03343768c193bb608533344/replay.json)时，新模型独立决策，第 35 回合由 206 号把攻击目标从 7 号换成 292 号，第 52 回合胜、损失 123。全部 5,096 条指令与搜索轨迹一致。

[训练与按地图分组的检查](inlet/splice-timing/8d0a57e8f0cdf4ec7732839bdc90e6ab5cb19544e8f73a1678f25720f11e0e4b/41c9ca5278cba93132d96e7b2615da59383c2067b03343768c193bb608533344/receipt.json)覆盖 51 图 153 席。训练内已知的 18 个可救回席位，原模型命中 11 个，新模型命中 18 个。按图分六组逐组留出时，能与已打完分支匹配的选择中，旧版救回 5 局、丢 4 局，新版救回 5 局、丢 5 局。另有 50 和 51 个选择没有对应终局，不能推算输赢。当前能确认它学会了训练案例的出手时机，在新图上的价值仍待检验。

[36 张后续地图的对照计划](inlet/splice-timing-series/16766a48b264579c7815171c93f02d783fbbb395c644e8469bbc3f8ed50bc77d/plan.json)在 468072 至 468107 逐席比较 v13.12、前 51 图训练的 49 项与 289 项冻结模型。无对应终局的选择实际打完。该实验使用 SEARCH 图，和独立评估分开。289 项模型仍在本地引擎中验证。

## 运行和故障范围

[只读进度](../../../scripts/mistvale-evolution-inlet-splice-report.mjs)汇总已完成的地图、正在尝试的席位、后续对照和独立评估的完成数量。已有 11 条训练线接入[守护脚本](INLET-DUET-WATCH.md)。预算回放、剪枝回放、续算搜索、滚动训练、时机对照共五条线使用 `--follow` 等待各自的上游，已由[独立守护脚本](INLET-SPLICE-WATCH.md)跟踪。新开的主将战和战斗随机性试验尚未纳入。未设置开机服务，不自动改写源代码或替换默认 AI。

在仓库根目录执行以下命令可检查进度、回放和测试。复演会占用计算资源。

```powershell
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-splice-report.mjs
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-splice-budget.mjs --verify 50
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-splice-forward.mjs --replay 2
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-splice-web-check.mjs --verify 2
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-splice-timing.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-splice-check.mjs --verify 36 1 6
$files = Get-ChildItem -LiteralPath tests -Filter 'mistvale-evolution-inlet-*.test.mjs' | Where-Object Name -Match 'inlet-(splice|crossfire)' | ForEach-Object FullName
node --import ./scripts/mistvale-evolution-input-cache.mjs --test --test-concurrency=1 $files
```
