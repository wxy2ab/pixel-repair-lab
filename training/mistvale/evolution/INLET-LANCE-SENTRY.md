# Mistvale · 模型何时改走，搜索预算怎样分配

本轮研究双人击败领袖战。用游戏规则产生结果，模型在两席都完成后学习。这里所有“救回”都指对同一张训练图、同一物理席位替换一方的结果。不能把两席分别重打取得的胜局相加当成一局里有两个赢家，也不能将改进率换算成独立竞技胜率。

## 同样的指令数能多找几个胜法

[84 张图的观测](inlet/lance-sentry-panel/a6433b2eb589dd283ba93e8bb86f27aa98d9b362b37f91a2286e6e5cfd7b4ca3/summary.json)来自封存的 V13.12 对局。用原生引擎重放双方第 4、6 回合的公开信息，核对地图、初始随机状态、原序列前缀及全部原特征。原本 80 席胜、88 席未胜。在全量 12 种替代路线中，有 65 个未胜席至少有一个能获胜的替代方案。仍有 23 席在这个候选集合中没有找到胜法。

[第一批试验](inlet/lance-sentry-study/bc500d86a1d10b7a1f88242921526371d0bd2c2998772a0fcc7c050fc1ad1607/summary.json)与[保底分配试验](inlet/lance-sentry-donate/8eeb80835584d0bb318c01c7b525c102ecd07271499c1b175ed1b6e654e0c747/summary.json)都按原序逐图测试。每行总额 233,684 条指令。计量按历史分支的实际长度模拟，包含未走完的尝试。产生全量探索数据和训练模型的开销另计。下表衡量对已有分支库的利用效率。

| 搜索方法 | 挽救未胜席 | 改进原胜席 | 至少改进一次 | 后续再次改进 | 完成分支 |
|---|---:|---:|---:|---:|---:|
| 平分，败局自适应、胜局查表 | 33 | 30 | 63 | 8 | 316 |
| 共享预算和前缀，交替搜索 | 37 | 29 | 66 | 2 | 361 |
| 先搜到首胜 | 43 | 15 | 58 | 2 | 382 |
| 根据过往成绩逐图选分配方法 | 35 | 23 | 58 | 4 | 346 |
| 保底后转借，各自付前缀 | 37 | 31 | 68 | 3 | 336 |
| 保底后转借，共用前缀 | 37 | 31 | 68 | 2 | 348 |
| 平分，胜局用 Ferry 自动排序 | 33 | 31 | 64 | 7 | 311 |
| 上一行保底后转借，共用前缀 | 36 | 34 | 70 | 2 | 348 |

[预算算法](../../../scripts/mistvale-evolution-inlet-lance-sentry-escrow.mjs)先为每席保留原局两倍的指令额度，直到第一次改进或达到原限额。再把可用余额分给未完成的尝试，优先处理尚未胜出的席位。有暂停进度时只付剩余费用，走到终局前读不到胜负。跨席复用仅限同一盘原局的公共指令前缀，不共享任一替代路线的后续。原已获胜时，回合和损失都不能增加，至少一项严格下降。后续改进必须优于上次改进。

[逐图核对程序](../../../scripts/mistvale-evolution-inlet-lance-sentry-donate.mjs)验证每席原额度内直到第一次改进的顺序、前缀、实付和结果完全一致。相对第一行，第六行保留全部 63 个原有改进，新增 [7464 后手延后出击](inlet/lance-sentry-donate/8eeb80835584d0bb318c01c7b525c102ecd07271499c1b175ed1b6e654e0c747/closed-26.json)、[7161 后手侦察](inlet/lance-sentry-donate/8eeb80835584d0bb318c01c7b525c102ecd07271499c1b175ed1b6e654e0c747/closed-31.json)、[6870 先手诱敌](inlet/lance-sentry-donate/8eeb80835584d0bb318c01c7b525c102ecd07271499c1b175ed1b6e654e0c747/closed-60.json)、[7158 先手据守](inlet/lance-sentry-donate/8eeb80835584d0bb318c01c7b525c102ecd07271499c1b175ed1b6e654e0c747/closed-68.json)四个胜法，并改进了 [6909 后手的原胜局](inlet/lance-sentry-donate/8eeb80835584d0bb318c01c7b525c102ecd07271499c1b175ed1b6e654e0c747/closed-56.json)。保底只保证第一次改进。集中转借会减少同席反复优化的机会。另一个胜局排序从 64 提升到 70，比较时需使用相同的原始排序。

## 局内选择能否跟上搜索

[局面向量](../../../scripts/mistvale-evolution-inlet-lance-sentry-field.mjs)加入主将周围的防线、掩护、治疗、可见威胁、双方预计到达时间和增益状态数量。到达时间是基于距离、射程和移动力的近似值，未对所有障碍和技能做穷举。状态计数也没有刻画每项增益或减益的强度。

[决策模型](../../../scripts/mistvale-evolution-inlet-lance-sentry-policy.mjs)在训练时分别学习原路线胜率、原本会输时改变走法的挽救率、原本会赢时被改坏的概率。局内只接收当前回合的公开信息。候选收益估计为 `(1 − 原胜率) × 挽救率 − 原胜率 × 丢胜率`。每轮两席的策略同时锁定，之后才用这张图的结果更新。

| 逐图测试 | 胜局 / 168 | 挽救 | 丢胜 | 超时 |
|---|---:|---:|---:|---:|
| 保持 V13.12 | 80 | 0 | 0 | 8 |
| 第 4 或 6 回合按风险改走 | 83 | 9 | 6 | 6 |
| 只在第 6 回合改走 | 85 | 8 | 3 | 7 |
| 直接预测改走的净收益 | 77 | 9 | 12 | 10 |
| 逐图自动选择 | 81 | 3 | 2 | 6 |

单独看原胜率预测，第 6 回合均方误差 0.22883，仅按此前同席胜率估计为 0.22695，增加参数没有改善这项整体指标。第 6 回合方案净增 5 胜，按地图成对重抽样的 95% 区间为 −1 到 +12，且选择方案用过这批图。不能据此认定模型已经变强。

[冻结模型](inlet/lance-sentry-study/bc500d86a1d10b7a1f88242921526371d0bd2c2998772a0fcc7c050fc1ad1607/player.json)用于[另一批地形不重复的训练图](../../../scripts/mistvale-evolution-inlet-lance-sentry-transfer.mjs)。第 0 至 382 号在冻结前已有原局，独立记为 `early`。第 383 号以后单独记为 `main`。每个符合条件的双人限次领袖局都检查双方。选择保持原样时沿用原局，选择干预时从开局真实重打到结束，核对分叉方和完整前缀。

[前 383 个地图编号的封存结果](inlet/lance-sentry-transfer/ef6e1e1ea1f81b0c9c84cbb386b8928822af634bd6ecb582c8efeeac80698934/closed-382.json)共 42 张符合条件，84 席。24 席选择改走，其中 22 席实际改变了指令。胜场 40 → 40，后手 18 → 19，超时 4 → 2。后手 7605、7674 转胜，7971 后手和 8088 先手丢胜。[冻结后首张符合条件的训练图](inlet/lance-sentry-transfer/ef6e1e1ea1f81b0c9c84cbb386b8928822af634bd6ecb582c8efeeac80698934/closed-384.json)是 7884，双方各替换一次，合计仍为一胜。这个样本不足以判断泛化收益。

## 预警、护将与反击

[逐局诊断](INLET-LANCE-SENTRY-THREATS.md)发现，连续用疾风露或风行香补满移动点可以跨过常规预警范围。奋进军令每击加 2 点伤害，急行军令恢复移动，两项分开处理。用 84 张 Ferry 训练图拟合，在 22 张不同的 Shoal 训练图上检查首次打将前的 638 次己方回合开始观测。正样本是紧接的敌方回合发出全局第一条攻击我方主将的指令。这里没有把主将主动攻击时吃到反击算成同一事件。

| 预警方式 | 报警 | 命中 / 22 | 误报 | 后手命中 / 20 |
|---|---:|---:|---:|---:|
| 至少一名可见敌兵在移动加射程范围内 | 78 | 12 | 66 | 10 |
| 放宽到两倍移动加射程 | 176 | 16 | 160 | 14 |
| [可见兵力、守军与队形变化](inlet/lance-sentry-alarm/63e651a850941b90fe4f706948f0593df80fe86ad8bed46a49a1190a0a648cba/summary.json) | 139 | 16 | 123 | 14 |
| [再加地图大小、城镇限次和敌方预计出击轮次](inlet/lance-sentry-clock/87a5bfb1b7083c39f7481544b6b17176fbda34a8c13454be87fa3810ad44629a/summary.json) | 144 | 20 | 124 | 18 |

两版模型均按训练图上常规警报次数选阈值，不在 Shoal 上重新选阈值。报警次数在新图上不相同。平均精度从 0.253 提升到 0.467，出击时机的特征设计参考过这批训练图的诊断，尚需全新地图验证。124 次误报意味着预警只能作为候选排序的研究依据，本版未将它直接接入出兵指令。

[护将循环](../../../scripts/mistvale-evolution-inlet-lance-sentry-loop.mjs)对每张符合条件的 Shoal 训练图分别换掉一个物理席位，比较[留守和调位](INLET-LANCE-SENTRY-VETO.md)。[联合训练](../../../scripts/mistvale-evolution-inlet-lance-sentry-react.mjs)在同图同席再试[集火和控场](INLET-LANCE-SENTRY-COUNTER.md)。4 种方案全部打完才能更新[玩家选择和搜索顺序](../../../scripts/mistvale-evolution-inlet-lance-sentry-choice.mjs)。局内选择保持原策略或改走，离线搜索可利用已结束原局的胜负计算单位开销的首次收益。统计区分建议优先尝试的单条路线开销、探索全部四条路线的总开销和去重后的轨迹数。同一路线的两次相同结果不会被当作两种不同走法。

旧版在 468054 的第 6 回合误将留守视为移动点耗尽。[失败日志](inlet/ch-lance-sentry-loop-20261219102811589.err)和[旧控制器](inlet/lance-sentry-loop/13319fc0fa1f3f02a95399e06f6edd751d879afdb4226243ec84c20e453b441a/veto.mjs.txt)保留，未完成局不参与训练。修正后从真实棋盘复核所有移动补充类提议，必要时放弃本回合的临时留守限制，使用真实局面重排剩余动作。[回归实战](inlet/ch-lance-sentry-repro-20261219104210898.log)完整执行 277 条指令，原生引擎复查零修补。[新版护将](inlet/lance-sentry-loop/a9a4d0ba188d2e67d41d291277f0ac26fff30e2268d822cb6eaafc424748ea9e/plan.json)和[新版联合训练](inlet/lance-sentry-react/62274795ad4eb8ec23834b9fc58c8cee054566fc670c64af61a7ef554bb42d8f/plan.json)各自重跑旧样本，不混用失败版本的训练结果。

## 运行与复查

[状态检查脚本](../../../scripts/mistvale-evolution-inlet-lance-sentry-report.mjs)会重算已经封存的选择、搜索建议、进度摘要和联合模型。竞技场只读完赛数量与进程健康信息。在项目根目录用以下命令检查。输出中的 `waiting` 指等待上游完成新图。

```powershell
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-lance-sentry-report.mjs
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-lance-sentry-study.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-lance-sentry-donate.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-lance-sentry-repro.mjs
```

后台任务 `sentry-loop`、`sentry-react` 用 `--follow 360`，`sentry-transfer` 用 `--follow 1080`。输入未封存时等待，退出后同一版本可继续。已有封存序列逐项核验，遇到不一致即报错。程序不会自行修补非法游戏动作或替换正式 AI。研究版浏览器入口和断网验证见[离线说明](INLET-LANCE-SENTRY-WEB.md)。离线版只带已冻结的第 3 回合突击选择与城市工程收尾，不含本轮尚在验证的第 6 回合模型、预警和护将实验。
