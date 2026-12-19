# 复搜胜局、补足遭遇场景与二次选招

2026 年 12 月 18 日。这里统计 SEARCH 训练回放，席位编号从 0 开始。独立的整图轮换结果见 [DEV 复核报告](INLET-DEV-MATCH.md)。下文各实验有重叠，不能相加。

## 24 张配对图的指定席位已全部找到胜法

[首份全覆盖快照](inlet-ground-ledger/53e8adb930a0b10cfc6a2838ba4ae99c8db1b2d8d767bf3061db545010b3fe31/summary.json)有 336 次尝试、279 条不同轨迹、43 条胜局，24 个指定席位中原版能赢 4 席，补搜新增 20 席。每张只指定一个席位，不能外推到所有起点或其他地图。所有结果都依赖固定初始随机状态。

最后取得胜利的是 432575 席 2。[第四组成对试验](inlet-ground-patience/cb71c8543f07dcc10e4560ac7f3cd5fe37ccb260d2334a1f6fba229d78a21b16/sealed-2.json)从第 4 回合开始调整花费，守城半径为 4，原定第 12 回合放行，近敌增多时允许提前迎击。两条路线在调整前的 205 条指令相同。英雄路线把原来的买水晶改成建英雄会馆。统计下表的 7 次购买只包括额外控制器发出的命令。

| 第 4 至 7 回合的花费选择 | 实际切换 | 终局 |
|---|---|---|
| 雇佣 7 名英雄 | 第 12 回合有 17 人，按时出发 | 第 31 回合获胜，损失 74，完整重算 4,170 条指令一致 |
| 招募 7 名普通兵 | 第 9 回合有 11 人，提前迎击 | 第 26 回合出局，损失 51 |

相同的放行规则在两条路线下产生了不同的接战时间。这次只证实第一种组合在此席位可行。第一组也曾优先雇佣英雄，当时并没有赢。仍保留其他执行结果和每对更新的下一次搜索建议。

## 一条胜局能否反复变好

[主队列第 547 次访问](inlet/polish/d6b69ef6a1f8d20af811fb266b263464d81623a2656a0c604edb4de5c0937f66/visit-547.json)累计尝试 1,841 次，采纳 408 次，改进 290 条原胜局路线，其中 83 条改进超过一次。按每条原路线的当前最好成绩，累计少用 373 回合、少损失 1,079 个单位。同一席位可以有多条原路线。

新双人图每完成 8 张，复搜队列会接收该批每条不同的胜利轨迹。它继承旧队列第 530 次访问时的选招统计。在旧局实际出现过的接战回合尝试补刀、掩护、推进和调整站位。选中后交给 AI 从头走完，复核分叉前指令与父局一致。只采纳仍然获胜、回合和损失都没有增加且至少一项下降的结果。采纳后以改好的局面继续搜索。连续失利时增加对其他回合和手段的尝试权重。每条路线先给 3 次尝试，改进后至少再给 2 次。没有可改变第一条指令的合法选项时跳过。

| 地图和席位 | 原胜局 | 首次改进 | 第二次改进 |
|---|---|---|---|
| [432642 / 1](inlet/outlook-revisit/e9b98264c665741ede68c101b2773bb51500d5e99718744a7dff42f00947df99/block-2/route-11/done.json) | 13 回合，损 7 | 第 12 回合掩护，13 回合损 6 | 第 9 回合掩护，11 回合损 6 |
| [432675 / 1](inlet/outlook-revisit/e9b98264c665741ede68c101b2773bb51500d5e99718744a7dff42f00947df99/block-3/route-13/done.json) | 14 回合，损 7 | 第 12 回合掩护，14 回合损 6 | 第 11 回合掩护，14 回合损 4 |

## 新图集中检验什么

先回放 108 张有城镇操作次数限制的双人领主图。过去只取主动结束回合的观测，漏了 37 个由己方直接取胜的回合起点。按物理席位的下一次行动划分风险窗口后共 2,683 条观测，42 次没能活到自己的下次行动。其中 32 次来自每轮城镇操作上限为 1 的战争模式，39 次领主仍在家，25 次对手多次用顺风补给。用这些终局事件作标签。实战只读当回合的己方资源、公开地形和可见敌军，不读对手背包或未探索区域中的敌人。

- [风险模型](inlet/outlook-fit/87e602311c1707f4ce96bf138675600e59726b3e4d36fa83f286e3dea86c7c0d/summary.json)用 68 图拟合、16 图定阈值、24 图回看。分别估算被击败、己方立即取胜、敌人连用补给的概率。24 图的 587 个回合中，9 次告警覆盖 9 次即时失败中的 4 次，另有 5 次漏报。没有打断己方当回合的制胜动作。只看常规射程会发出 46 次告警，覆盖其中 2 次失败。
- [历史试走](inlet/outlook-trial/3dc1caeaef7d41dc3c565e904aed26d8e86565e49aaea7b3a3cbb9e8f76402c9/summary.json)对 40 图 80 席中的 12 个告警席位，比较出击、护卫、先集结再突进、尝试急行后突进。两个突进版本在 10 席走出了不同轨迹。回看 24 图时均多赢 3 席，校准 16 图时均多赢 1 席又丢了 2 席。两批结果均留存。
- 首次运行在 7572 席 1 暴露了非法顺风指令。原地驻守的规划视图将移动力设成 0，实际引擎里仍有满移动力。现在先在真实公开局面核对道具能否使用，丢弃未执行指令的通知并回退原 AI。保留中断目录，不将它混入完整重跑的 [护卫回放](inlet/outlook-play/508ae80d408468fcd99d94625f398cae58d504826ddea7dd8799a507f857bc65/7572-1/escort.json)。
- [首轮 48 张新图](inlet-outlook-bank/2890674e4893ca8c128ed4419a5e90d156e09cb5752a63f556d5424b8e0658fe/manifest.json)每 8 张覆盖两种尺寸、三种迷雾的 6 张战争限 1 图，再加城市限 1、战争限 2 各一张。每图两席分别替换，其余玩家保持 V13.12。每批开局前冻结风险、实战选择和搜索顺序，只用此前完成的批次更新。某个执行方式至少救回两张不同地图，且预计收益超过门槛，才允许在首次告警时替换原 AI。后续仍逐回合重算风险。连续两批实战退步会暂停干预，搜索退步则退回固定配对，同时继续采样并更新模型。

## 搜索与直接出战分开计

[首轮封存结果](inlet/outlook-flow/594f7577c794399dcc6482905b2fc90fe284961c6f4dcae5d11bcf15ffcdd967/summary.json)共 96 席，40 席告警。原 AI 胜 47 席，逐批更新的实时选择胜 50 席，救回 6 席、丢掉 3 席。双方各有 2 席超时，均计入分母。这里的地图刻意集中在早期突袭场景，不能推算随机图胜率。

| 搜索条件 | 改进席位 | 解释 |
|---|---:|---|
| 固定护卫、出击 | 8 | 最多两次，成功即停，18,310 条追加指令 |
| 学习排序 | 11 | 救回 9 席，改好旧胜局 2 席，16,717 条追加指令 |
| 固定集结突进、出击 | 15 | 看完整批结果后选出的搭配 |
| 四种都试 | 17 | 这四种走法在当前告警范围内能找到的全部改进 |

四种走法实际都跑完用于监督，表中前两行是按预先选好的顺序计算的前两次表现，预算按尝试次数对齐。实际生成训练标签的成本更高。旧排序的 11 次改善全部来自第一选。新的选择器对第二选只奖励第一选失败后独自救回的局，结合相似局面和全部历史的覆盖率，另扣执行成本。连续两批低于固定集结突进、出击组合时，下一批先回到这个固定组合。

[第二轮 48 图](inlet-outlook-confirm-bank/34fe7d3d68905fb7fe42a156175a271b290bb57b3e40252af47e2ecabf5b49f3/manifest.json)逐图对应第一轮，只换随机种子，重新去除旧地形、旧种子。比较新排序、原排序、两组固定搭配，保留 `second` 表示第二选独自增加的改进数。两轮均为训练开发用途。

## 第二轮和未胜补搜

[第二轮全部结果](inlet/outlook-confirm/7f7592d4d0f950248df2a5df778861395795227d3dbcc97b4ad5191cd6e8c95d/summary.json)覆盖 48 张新图、96 席，原版 48 胜，实时模型 55 胜，救回 9 席、丢掉 2 席，双方都没有超时。第二轮在首轮完成后又拟合了模型。两轮的图和模型都变了，不能把两轮胜场差全归到算法上。

| 同组 96 席的离线重试规则 | 严格改进或救回 | 第二次独自命中 | 追加指令 |
|---|---:|---:|---:|
| 旧学习排序 | 14 | 3 | 13,779 |
| 新互补排序 | 16 | 3 | 13,336 |
| 固定集结突进、出击 | 16 | 3 | 13,386 |
| 固定护卫、出击 | 8 | 7 | 14,902 |

新排序救回 13 席、改善原胜局 3 席。四种全跑共能改进 17 席。36 席告警中 28 席采用集结突进、出击，另 8 席改用其他组合。新排序和强固定组合改进的是同一批席位，额外 50 条指令的差异很小。未命中的 432759 席 1 只有护卫能取胜。两种排序的第二选均独自命中 3 席，这一批多出的 2 个改进来自第一选。

[第二轮训练快照](inlet-outlook-confirm-index/81b41bd163ff05c321898913c334e6003468e4313c04746d2d4cc3c79a66aab9/summary.json)分 6 个文件。逐批验证历史拟合结果与出战前冻结的模型一致。各 `block-N.json` 的 `records[].traces` 是同席去重后的终局，`attempts` 保存全部来源，`heads` 是包含该批之后的下一版候选参数。第二轮有 240 次尝试、212 条不同轨迹、93 条胜局，62 席找到胜法。最终候选还没有做独立轮换评测。

[第一轮含全部胜局复搜](inlet-outlook-index/2b1a3a031919ba5fee3df548271aed7443ceccaf2e9465a73b16b0b6c28f8fe2/summary.json)覆盖 97 条不同的种子胜局，其中 68 条有可供改变的合法分支。完成 202 次复搜，采纳 32 次，改善 27 条路线，4 条多次改善，累计减少 37 回合、77 个单位损失。合并原四种走法后共有 458 次尝试，432 条唯一轨迹、251 条胜局，仍为 60 席有解。较早截面勿与其重复入库。

[双人补搜](inlet/outlook-retry/18dd97363300e98ca1a1cb158e7eaa54f651138db5725bb308c512abb4c85411/plan.json)专门接收第一轮 36 席和第二轮 34 席仍未获胜的记录。其中 40 席从未告警，30 席已尝试告警走法。按旧局公开信息另选威胁较大和己方能形成射程优势的回合，各试两种走法，强制介入只持续一个回合。每席只把此前未出现的轨迹计入新增训练样本，按两类触发历史分别更新尝试顺序。离线选回合不计入实时成绩。[432618 席 0](inlet/outlook-retry/18dd97363300e98ca1a1cb158e7eaa54f651138db5725bb308c512abb4c85411/seat-1/done.json)原本没有告警，第 7 回合出击和护卫均败，第 8 回合两种突进均以损失 2 获胜。这里时间和动作同时改变，不能判断哪一个因素单独起效。

[多人阶段快照](inlet-ground-ledger/d591e0bf136ede3aef27f91f5dd9f538ce6f0dc76914e244b97f79ddd73b4038/summary.json)共 328 次尝试、271 条轨迹、42 条胜局，23 席有解。432575 席 2 截至该截面有 45 次尝试，32 条不同轨迹均未胜。之后的[成对补搜](inlet/patience-loop/640f951cb24497357bbf5d7191e742684722ca06b690af6e68b4c7c38cb8a330/pair-1.json)对齐开始回合、防守半径、放行回合和出击方式，每对分别优先雇佣英雄或招募普通兵。首对各发出 6 条对应购买命令，均未胜。根据此前的实际胜负、轨迹重复、对手出局顺序、剩余敌军生命值安排下一对。后两项只影响搜索顺序，不能把败局标成胜局。当前范围为 16 对，出现两条不同的新胜局可提前结束。每 4 对、找到新胜局或到达终点时更新多人索引。

以下是第二轮归档、两个补搜队列的续跑入口。进程已在工作时只需查状态。

```powershell
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-outlook-confirm-index.mjs 6 --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-outlook-retry.mjs 70 --run
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-ground-patience-loop.mjs 16 --run
```

## 多人局追击时机

[配对地图原始结果](inlet-ground-index/b2e64f19ac74ba4921497ad8812e3d0d660fe2e29220db58a87046ced6780079/summary.json)是 24 张图、每图只指定一席。原版能赢 4 席，首次补搜后共 15 席有解。[第二轮](inlet-ground-recheck/README.md)多找到 3 席，之后分场景继续尝试。这里的“有解”仅表示找到了完整胜局，未证明同图任意起点都能赢。

- [432545 / 0](inlet-ground-quartet/mistvale-evolution-inlet-ground-quartet-report.md) 最好方案前五回合限制移动，第六回合出发，第十回合零损胜。关闭集火后全部 576 条指令相同。
- [三方全歼](inlet-ground-trio/README.md) 432580 / 2 先腾位补兵，第 15 回合出发。432604 / 1 在剩一方、第 17 回合 13 对 12 时转入追击。晚到第 19 回合才切换的版本实际与原败局同轨。
- [432581 / 2](inlet-ground-patience/996618352ce074b924235cda8ea58644e78d3d19f492de3393fbd74ab2f618fc/sealed-4.json) 第 7 回合起补远程兵，记录到 7 条增援招募，第 14 回合集结 20 人后出发，第 34 回合胜，损失 44。两个限制追击距离的设置都没有拦截移动，轨迹相同。不能将胜利归功于追击距离。
- [432557 / 2](inlet-ground-patience/51cf3bc1cffa1772eb2a8d553a43c25cc38cef354a5952252c7c3b881a45b88d/sealed-2.json) 第 8 回合遇到一名近敌，先由小队处理，主力到第 10 回合才放行，第 23 回合胜，损失 32。
- 432575 / 2 在第 5 到 8 回合只有 10、12、12、8 金，原本的 24 金补兵门槛从未满足。调低至 8 金后，仍没有新增的预备队招募指令。保留各方案的真实分叉供继续诊断。

[四个保将难例](inlet-keepguard-index/README.md)另有 118 次尝试、72 条唯一轨迹、5 条胜局，四席都找到胜法。它们不计入这 24 张图的分母。

## 训练数据和运行方式

[第一轮中间截面](inlet-outlook-index/3344bf3d679aa742869cbb3d137700512670a668eed573be2319f3098b81659b/summary.json)合并了前三批的胜局复搜，保留 344 次尝试，按同图同席完整指令去重后有 318 条轨迹，156 条获胜。四种走法的并集及原胜局一共覆盖 60 席，另 36 席仍缺胜法。实时选择、限两次复搜、所有分支的并集要分别解读。

两个索引分别由 [双人训练索引](../../../scripts/mistvale-evolution-inlet-outlook-index.mjs)和[多人补搜索引](../../../scripts/mistvale-evolution-inlet-ground-ledger-index.mjs)维护。用 `readSnapshot(key)` 读取一次完整截面，训练读取 `samples`，`records` 保留所有重复执行和回放来源。同一队列中的新快照包含旧记录，请用最新的一份。终局、回放指令和原局失误只能用于离线监督。已采纳的胜局会用控制器从头独立重算并比对完整轨迹。

在仓库根目录查看各队列最新封存进度。实时工作进度可能领先于每 8 图才更新的训练索引。第二轮的 `maps` 是完成的图数，`totals` 只计完整批。状态命令不启动引擎，也不读取独立对战。

```powershell
node scripts/mistvale-evolution-inlet-outlook-status.mjs
```

以下命令按顺序复核历史标签和第一轮，并可在工作进程退出后从已保存的记录续跑。已在运行的队列无需重复启动。每个队列有边界，工作机或进程停止时不会在云端继续。第二轮完成后仍保留全部决策前输入和走法标签。

```powershell
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-outlook-data.mjs 210 --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-outlook-flow.mjs 48 --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-outlook-revisit.mjs 6 --follow
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-outlook-index.mjs --follow
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-outlook-confirm.mjs 48 --run
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-ground-ledger-index.mjs --snapshot
```

[离线建议包](inlet-outlook-web/outlook-web-guide.md)使用第一批开打前的公开观察模型。断网浏览器核对过 1,005 个历史局面。该包只提供风险和选招建议，游戏宿主负责保护可见视图和执行合法指令。没有替换默认 AI。
