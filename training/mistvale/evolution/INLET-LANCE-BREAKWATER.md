# Breakwater 自动复盘和训练

[上一轮 Harbor](INLET-LANCE-HARBOR.md) · [查询当前进度](../../../scripts/mistvale-evolution-inlet-lance-breakwater-report.mjs) · [胜局账本](INLET-LANCE-BREAKWATER-BOOK.md) · [历史败局诊断](INLET-LANCE-BREAKWATER-DIAGNOSE.md) · [离线实验版](INLET-LANCE-BREAKWATER-WEB.md)

系统在 SEARCH 地图上自己选择复盘位置、运行替代方案、用真实终局更新搜索顺序和对局策略。搜索器知道已结束的原局结果，玩家只能看到行动时的公开信息。两者分开计分。实验记录与正式模型独立保存，暂时保留 v13.12。

## 怎样找回没有赢法的席位

[样本选择](../../../scripts/mistvale-evolution-inlet-lance-breakwater-source.mjs) 复核了 360 张有城镇操作限制的历史训练图。1,080 席中有 620 席可以保留当前开局，在第 5 回合重新考虑招募。限定这 620 席，原始路线有 427 席未胜。其中 107 席可以靠改招募获胜，另外 62 席在已有方案里只有从首回合改经济路线才赢。余下 258 席分布在 182 张地图，试过的五种开局全部未胜。下文只在这 258 席内统计找到赢法的进度。

[搜索器](../../../scripts/mistvale-evolution-inlet-lance-breakwater-search.mjs) 按玩家人数和胜利条件分层排队。第一轮在同一席上尝试两类不同方案。后续再访时优先补足未试动作，连续失利时增加探索。六种候选覆盖推进、护送、屏护、集火、储备和侧翼。各次尝试先记录选择，再由引擎执行。只有实际赢下来的路线才进入胜局账本。已有胜局时，回合数和损失都不变差且至少一项改善才算严格改进。本轮每席首次翻胜后至多再试一次。其他有取舍的胜法仍保留供后续复盘。

[前 48 次尝试的固定快照](inlet/lance-breakwater-book/5dea48365d52875a8a468ce446387962d338b6a09e13d17a4ddc6386c2f17eb4/progress-47.json) 中，历史档案找回 31 席，新搜索新增 3 席。合并后 34 席有胜法，224 席还没有。60 条去重胜局里有 37 条各自的回合数和损失没有被其他胜法同时压过。48 次搜索中 39 次真正改变了行动，合计 63,756 条引擎指令。这是对选定败局的追查，不能用来估计随机地图胜率。

| 地图和席位 | 第一次真正改动 | 原局回合 / 损失 | 胜局回合 / 损失 |
| --- | --- | ---: | ---: |
| [7534，席 1](inlet/lance-breakwater-book/5dea48365d52875a8a468ce446387962d338b6a09e13d17a4ddc6386c2f17eb4/entry-8.json) | 第 13 回合，调整远射顺序 | 24 / 16 | 32 / 24 |
| [7462，席 0](inlet/lance-breakwater-book/5dea48365d52875a8a468ce446387962d338b6a09e13d17a4ddc6386c2f17eb4/entry-21.json) | 第 5 回合，推进 | 21 / 22 | 32 / 33 |
| [8642，席 1](inlet/lance-breakwater-book/5dea48365d52875a8a468ce446387962d338b6a09e13d17a4ddc6386c2f17eb4/entry-41.json) | 第 16 回合，集中射击 | 22 / 21 | 33 / 41 |

7534 保留了前 414 条指令。六次接管都是远程攻击，没有移动盾兵。离线浏览器和原生引擎从开局算出的 1,605 条指令逐条一致。三场新胜局均付出了更高损失，后续还可以尝试降低代价。

## 搜索顺序与玩家决策分开验证

[双人历史对照](inlet/lance-breakwater-duel/d4bd27c156077d7d4606e1510e75c01e0a33c327290259157cf20d4b9ceea811/summary.json) 使用同一批 84 张图、168 席和 12 种替代路线。每张图两席选完后才训练。每个搜索器每席允许原局两倍的指令，复用的前缀只付一次。预算用完看不到未跑完的结果。各方法均用去 233,684 条指令。重复改善指第一次成功以后又严格改进的次数，未重复计入改善席数。

| 排序方法 | 原未胜 88 席翻胜 | 原胜 80 席改善 | 改善席数 | 重复改善次数 |
| --- | ---: | ---: | ---: | ---: |
| Ferry 原搜索器 | 22 | 31 | 53 | 6 |
| 参考表 | 26 | 30 | 56 | 5 |
| 估算尝试成本 | 28 | 22 | 50 | 14 |
| 根据已试结果重新排序 | 33 | 24 | 57 | 9 |

按整张图配对重抽 20,000 次。新排序相对 Ferry 在原未胜席上多救回 13 席、少救回 2 席，净增 11 席的 95% 区间为 4 到 18。对原胜席净少改善 7 席，区间为 −14 到 0。合起来净增 4 席，区间为 −5 到 13。总体优势还不确定。玩家在对局中没有复盘机会，自动选择仍为原来的 80 胜。

[迁移实验](../../../scripts/mistvale-evolution-inlet-lance-breakwater-forward.mjs) 在另一条 SEARCH 序列中按事先约定的规则筛选 120 张地形未重复的双人领袖图。原局未赢时使用动态排序，原局赢了继续采用 Ferry。每四图轮换一席，额外跑齐 12 种方案，再训练玩家和搜索器。额外样本和多个搜索器共用的实际分支单列计数。报告中的指令预算仅比较调度决策，实际生成样本的成本还包括完整分支。这里的对手是 v13.12。

[首张合格图 7674 的分支记录](inlet/lance-breakwater-forward/57d8689d85706607551b51a7f93f35d7ce094a8ab74c39f4236cd86745d53ba2/map-7674/rows.json) 展示了同一席连续改进。席 1 原局 25 回合落败，先尝试第 6 回合筑防仍未赢。从首回合调整经济和出发时间，`arrow` 在第 8 回合零损失获胜，`column` 又提前到第 7 回合，仍为零损失。参考表也找到了这两条路线，并且额外改善了席 0。该图各排序器预算均为 3,092 条指令，共生成 11 条不同分支，完整轨迹长度之和为 8,559。玩家表现只在事先轮定且完整尝试所有方案的席位上统计，按尝试前提交的决定评分，单列在 `transfer.player`。首图没有轮到这种席位。

两种胜法的前 27 条指令相同。首回合都建造了 `sanctum`，招募两名 `falcon`。第 3 回合，`arrow` 结束行动，`column` 继续移动 9、10、11、14、15 号等单位。席 1 首次攻击 1 号目标的时间从第 7 回合提前到第 6 回合。这是同一开局不同执行节奏的具体例子。整个方案还包含其他差异，不能把胜负单独归因于其中一步。

## 哪些改动暂时没有推广

[接战模型](inlet/lance-breakwater-study/17f084ac51c6cf3b227548f558c799327484960eaba3eb5b3a41219afba9f631/summary.json) 使用 753 席按批次分成五组做交叉验证，胜局从 242 提高到 250。冻结后，在接下来的 216 席历史留出数据中，改动挽回 4 席、丢掉 7 席，胜局从 72 降到 69，超时从 9 增至 16。保留原策略和失败实验。这个结果只能说明当前触发和执行方案没有稳定收益。

[主将预警实验](../../../scripts/mistvale-evolution-inlet-lance-breakwater-watch.mjs) 使用另一组全员 Shoal 的 SEARCH 对局。原败局中阵亡的 247 名主将里，219 名在致命轮前已有可见威胁。双人局提前看到威胁的只有 21/39，三人和四人分别为 90/91、108/117。每张图先按规则轮换指定一席，在第一次符合条件时记录选择，再尝试可执行的撤离或拦截。分别学习能否活到下一次行动和整局能否取胜。未触发的席位也进入统计，重复路线另计。

独立评测沿用 Harbor 冻结方案，在 360 张新图上逐席替换对手，共 1,440 局。监督脚本只读完成数量和运行状态，不用中途成绩选策略。上述搜索实验均没有参加这批独立评测。

## 查询与复查

从仓库根目录运行以下只读命令。进度报告检查连续封存、账本跟进、决策记录和进程状态。完整重算可将支持的任务从 `--verify` 改为 `--replay`，只指定已完成的范围。

```powershell
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-lance-breakwater-report.mjs
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-lance-breakwater-study.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-lance-breakwater-duel.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-lance-breakwater-sweep.mjs --verify 24
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-lance-breakwater-watch.mjs --verify 8
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-lance-breakwater-forward.mjs --verify 7
```
