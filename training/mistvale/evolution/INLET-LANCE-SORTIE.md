# Sortie 在开局和第 3 回合选招

[上轮复盘](INLET-LANCE-BREAKWATER.md) · [突击战术审计](INLET-LANCE-SORTIE-AUDIT.md) · [机动和护送执行器](INLET-LANCE-SORTIE-POLICY.md) · [城镇收尾](INLET-LANCE-SORTIE-FINISH.md) · [离线实验版](INLET-LANCE-SORTIE-WEB.md)

目标是把复盘时找到的好走法变成对局中能提前选出的策略。以下结果均来自 SEARCH。正式 AI 保留 v13.12。Harbor 的独立对战仍使用此前冻结的选手，监督脚本只读那批对局的进度。

断网 Chromium 已在图 7674 的两个席位上分别自动选择开局，1 号席用突击在第 8 回合零损失获胜，0 号席保留原方案在第 25 回合获胜。两局合计 903 条指令与原生记录一致。离线实验版只包含冻结的第一回合选招，下面的第 3 回合改选、城镇收尾和针对 Shoal 的在线训练都未装入该版本。

## 原来五种开局都没赢的 258 席

[合并后的固定快照](inlet/lance-sortie-vault/e70686ed1d421f061d4b8951daed209cdcff7fbe68c00101eb1d5fa98fb88840/16b20db25d33d69e4b62d5603ec357a9869334c7d3764bbc435b0a0c518e90ce.json) 从 Breakwater 已有的 34 席胜例出发，加入双人搜索与选招实验中另外找到的 3 席，合计 **37 席有胜法，221 席待解**。按同一席的完整指令去重，共 63 场胜局，其中 40 条路线在回合和损耗两方面没有被同席其他路线同时超过。

| 地图和本席 | 首次改变指令 | 原局回合 / 损失 | 新胜局回合 / 损失 |
| --- | --- | ---: | ---: |
| 7683，0 | 第 1 回合改用纵队方案 | 22 / 41 | 5 / 0 |
| 7785，1 | 第 6 回合近城整队 | 33 / 50 | 22 / 14 |
| 8304，1 | 第 1 回合改用纵队方案 | 41 / 92 | 24 / 1 |

[胜局合并脚本](../../../scripts/mistvale-evolution-inlet-lance-sortie-vault.mjs) 核对来源、地图、随机流、物理席位、未修补的指令和终局。对新增三条路线从开局重新执行并核对整局。两个任务发现同一场胜局只计一次。原账本按原实验继续统计，合并视图中已解席位转为继续改善的候选。这里的 37 席是可以逐图找到胜法的数量，不能当成模型在陌生图上的胜率。

快照之后的[第 125 次搜索](inlet/lance-breakwater-book/5dea48365d52875a8a468ce446387962d338b6a09e13d17a4ddc6386c2f17eb4/entry-124.json) 又解出四方全歼战 7619 的 2 号席。第 16 回合第一次改变指令，30 号单位攻击 27 号目标，原先是 46 号单位移动。原局 49 回合落败、损失 108，新局 31 回合获胜、损失 53。合并进度因此变为 **38 席有胜法、220 席待解**。查询脚本按各路最新完整记录重新计算。

## 怎样在第一回合选择

[训练器](../../../scripts/mistvale-evolution-inlet-lance-sortie-fit.mjs) 读取 84 张双人限次领袖战，两席各试基线、强调射程的 `arrow` 和较早出发的 `column`。两席确定选择后才允许更新。玩家用同阵营的配对胜负变化，惩罚替代方案造成的超时和不确定性。局部估分还参考行动顺序、雾况、经济、接近距离、手头兵力和沿途地形。自动选择器按此前净收益选择一项，也可以保留原计划。测试中修正了一个选型错误，保守方案失利时曾错误清除其他已有正收益的候选。修复前的记录保留。

| 对局中一次选定 | 训练过程 168 席 | 后续 38 张训练图 76 席 |
| --- | ---: | ---: |
| 原版 v13.12 | 80 | 36 |
| 仅按同阵营历史差值 | 85 | 36 |
| 加入局面相似度 | 83 | 36 |
| 保守条件 | 80 | 35 |
| 自动选择 | 84 | 36 |

[训练阶段](inlet/lance-sortie-fit/1ac858b293bf511b50c4cba88819472359ddc59c08e69eb9d96cfaa83ba0fec8/summary.json) 中，全部强制使用两种突击方案，分别只有 35 和 19 胜。但 5 号阵营的 26 席中，强调射程的突击方案由 7 胜提高到 14 胜。这一组是回顾数据时发现的，不能据此断言它能跨图泛化。自动选择在训练中挽回 5 席、丢掉 1 席。以相同预算复盘两种走法，固定次序翻胜 21 席，学习排序翻胜 20 席，改善原胜局均为 16 席。没有依据把此次排序替换为默认搜索器。

[后续 38 图快照](inlet/lance-sortie-transfer/98d5e4c3793062aeae9eecd2de92d684e0852d728ee6b38705bce571da849ac4/closed-377.json) 覆盖 Variety 前 378 张图中符合规则的双人对局，最先观察过的 4 张单列。未改选的席位仍纳入统计。自动选招挽回 4 席、丢掉 4 席，超时由 4 次降到 2 次。冻结版本实际选中按阵营的规则，只在 5 号阵营用 `arrow`。5 号阵营 11 席由 6 胜变为 6 胜，`column` 有 5 胜。在 1 号阵营的 11 席里，原版 1 胜，两种方案均为 0 胜。飞行单位的收益依赖具体兵种和执行方式。

## 第 3 回合再决定出发时机

[行动时机实验](../../../scripts/mistvale-evolution-inlet-lance-sortie-pace.mjs) 限定第一回合已自动选择 `arrow` 的席位。第 3 回合己方首条指令前，估计第一名和第三名队员到敌将或已知出生点的时间、近两轮可到达人数、远射和飞兵数量、我方领袖受威胁程度和近卫人数。用同一前缀的两场实际终局学习是否改用 `column`。两条路线开局指令一旦不一致就报错。战斗结果只在提交选择后用于更新下一张图。

前 378 张原始图已用于定位问题，另标为历史观察。索引从 378 起的新增图单独累计。这个实验只比较已有两条路线。它无法在第 3 回合重新选择完全不同的开局资源分配。

[第 3 回合的回顾记录](inlet/lance-sortie-pace/c1990d36d266689a298cefca8a0f13d0ae56fa49ef728d6bacc39787e6bf212c/through-378.json) 中，26 席用来初训，最初看过的 2 席计入试验组。另 11 席默认突击 6 胜，固定纵队 5 胜，按阵形决定 8 胜。两条路线至少有一条能赢的是 9 席。样本很小，且已用于分析。两次改选的[原生重打](inlet/lance-sortie-pace-check/bab64004a228419b7e3944cd7af8333ec4e319aecd7849f0993d57613dc8c311/8756f14f720057a2c648e5afe5c1ede469b14d0e8f06cd8e974f6b0901386da1.json) 都复现了完整指令与胜局。

| 地图和席位 | 原版 v13.12 | 固定突击 | 第 3 回合改选后 |
| --- | --- | --- | --- |
| 8304，1 号席 | 29 回合负 | 23 回合负 | 24 回合胜，损失 1 |
| 8022，1 号席 | 37 回合胜 | 17 回合负 | 17 回合胜，零损失 |

8304 的两个表格使用不同的原局对照。早先的五开局实验记录了已选的雇佣路线，选招实验对照为原版 v13.12。8022 只保住了原胜局。这两次改选相对固定突击多赢两场，相对原版多赢一场。

## 在强对手下训练和搜索

[训练循环](../../../scripts/mistvale-evolution-inlet-lance-sortie-loop.mjs) 复用全员 Shoal 的对照局，每次只换一个物理席位，领袖战双人两席都测，三人和四人按人数分别轮换一席。玩家在读取原局结果前先按当前可见局面选招。搜索器已知原局结果，按照前面试过的走法和剩余预算调整下一个选择。若连续四席没有改进，提高对样本不足方案的探索权重。每席预算为原局指令的两倍，未算完的路线不给搜索器终局标签。额外补齐所有走法才训练，试验成本另计。强对手训练只给旧对手经验 0.45 的初始权重。

[开始的 5 张诊断图](inlet/lance-sortie-loop/80691cdc3b46eaa0f86b8a044d06ca4d32f65038672f460ef2d37081f8caa056/closed-4.json) 共 8 席，28 场替换实跑。固定和学习排序各用 15,392 条指令，均只改善一场原胜局，没有救回败局。强制使用机动突击是 0 胜，护送推进是 1 胜，自动选择保留原方案的 4 胜。两个执行器都还需要改进。三方、四方样本很少，不能根据这几张图否定兵种协同的思路。

468021 的 1 号席原本 35 回合获胜、损失 51。新胜法为 16 回合零损失或 15 回合损失 1。[查询脚本](../../../scripts/mistvale-evolution-inlet-lance-sortie-report.mjs) 保留每席互有取舍的路线，重复轨迹只计一次。首次改进成本按找到第一条改进时累计支出计算，没改进的席计完整支出。

[后续 468027 的 1 号席](inlet/lance-sortie-loop/80691cdc3b46eaa0f86b8a044d06ca4d32f65038672f460ef2d37081f8caa056/map-27/seat-1.json) 中，机动突击将 13 回合失利改为 12 回合获胜，损失由 8 减到 1。其他三种替代方案都失败。此时自动玩家仍选择原开局，这个胜例属于搜索器。到这张图为止，强行使用机动突击的 10 个双人席位只赢 1 场，挽回 1 席、丢掉 5 席。

## 城镇收尾

当双人领袖战只剩我方且建筑够用时，按剩余阶段核算缺料和可成交的报价。雾中先确认对方领袖在可见格受到攻击后消失。三场指定超时局都恢复胜利，这三个席位单独报告，不计入上面的三条新胜例。[扩大复查](../../../scripts/mistvale-evolution-inlet-lance-sortie-city.mjs) 选取全部 32 张有工程目标的历史城市图，两席各回放基础路线和两种突击路线。任何指令发生变化，都从头重打验证。只要在对手尚未出局时介入就报错。

[完整结果](inlet/lance-sortie-city/9e502eb770be8808aecd226512e9ccf77aad8fc6f5c32ef5d47fbc6b314cfc31/summary.json) 共 192 条路线，改变了 41 条，胜局由 48 增加到 51。排除最初的 3 张诊断图，另 174 条路线中触发 33 次，保住原有 43 胜，没有新增翻胜。28 场用时更短、15 场持平，合计少用 240 回合，所有原胜局损失均未增加。

## 复查命令

在仓库根目录运行。完整重打的胜局核验会新增按内容命名的快照。其他查询和验证仅读取已封存的记录。

```powershell
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-lance-sortie-report.mjs
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-lance-sortie-vault.mjs --prove
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-lance-sortie-fit.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-lance-sortie-pace-check.mjs --prove
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-lance-sortie-loop.mjs --verify 1
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-lance-sortie-transfer.mjs --verify 43
```
