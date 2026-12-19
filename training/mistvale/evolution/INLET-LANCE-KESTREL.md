# Kestrel 自主搜索与分阶段学习

2026-12-19，第 11 批完成。两套模型可以从实际终局更新。搜索器在同样的指令预算下找到了更多有效走法。出战模型仍然经常错过这些走法。保留现有正式版本，继续用后续地图检验。

## 什么可以自动完成

1. [数据读取](../../../scripts/mistvale-evolution-inlet-lance-kestrel-source.mjs)只消费已核对的 SEARCH 批次。每批 24 张限城镇行动的地图，每种人数各 8 张，轮换 72 个席位。每次只改变一席，其他席使用 V13.12。原路线由 Shoal 选择。
2. [开局模型](../../../scripts/mistvale-evolution-inlet-lance-kestrel-choice.mjs)在第一回合读公开地图、兵力、城镇和资源信息。选择商队、铸造或共同开局。共同开局可以等到第 5 回合，按当时可见的局面在沿用原版、优先英雄、补充部队中调整。走生产路线时不允许偷看共同开局的未来。细节见[双人机会](INLET-LANCE-KESTREL-DUEL.md)和[多人机会](INLET-LANCE-KESTREL-GAP.md)。
3. [搜索报价](../../../scripts/mistvale-evolution-inlet-lance-kestrel-schedule.mjs)使用已完成原局的长度和结果、过去方案的代价与改善概率及模型提议。[预算分配](../../../scripts/mistvale-evolution-inlet-lance-kestrel-pool.mjs)按人数与胜利条件把四张图放在一起。共享原版对局前核对终局，只按席位分别计算损失。超过限额的尝试扣掉消耗，不能回传终局。历史回放核算的是模拟可用指令预算，生成完整候选库还有额外成本。
4. [训练](../../../scripts/mistvale-evolution-inlet-lance-kestrel-train.mjs)在批次开始前固定方案，随后只把已支付的完整分支和已知原局交给对应的学习器。所有候选的结果另作对照。部分地图完成一轮改进后仍可再次分配预算。翻盘必须实际获胜。已有胜局的回合与损失两项都不得变差，至少一项严格改善。改进席位每席最多计一次，额外的连续改善单列。
5. [两阶段反馈](../../../scripts/mistvale-evolution-inlet-lance-kestrel-credit.mjs)把原方案到首选方案、首选方案到第 5 回合方案分开比较。按人数、目标、路线变化和城镇限制共享经验。近期失利累积时撤回相应窗口的换招，搜索继续观察这些方案。只有两端都有结果且轨迹不同才记账。分组间允许共享先验。
6. [对阵 Shoal 的补局](../../../scripts/mistvale-evolution-inlet-lance-kestrel-transfer.mjs)复用相同地图与席位的已验对局，缺的走法由引擎重新打完。前 96 张中的 63 个限额席位仅做初始化。其余 264 张按原轮换顺序继续，每张符合条件的图选择一席。先固定提案与是否允许改动，再补足五种终局、打分、更新并保存模型。搜索排序连续三次首选未改善会轮转探索。这里完整训练需要五个终局，另算两倍原局指令下的搜索诊断。

目前的闭环会选择、校准和回退已有方案。角色职责、接战区域和经济特征来自已有的游戏模型与参考表。自动生成全新战术、重写算法、进程崩溃后自动修复代码和无人审批发布均未实现。

## 限额搜索

grid 184–200 用于预热，201–204 用于校准。历史对照包含 grid 205–210 和 series 1–9，共 360 张图、1,080 席。第 10 批先试跑，第 11 批用于观察冻结后的方案。选择具体规则时看过历史结果。所有这些数字都属于 SEARCH。

| 历史方法 | 改进席位 | 翻盘 | 原胜改善 | 额外连续改善 | 截断次数 | 截断消耗 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 同报价、逐图限额 | 382 | 263 | 119 | 21 | 355 | 378,471 |
| 四图共享、固定阈值 Wave | 412 | 283 | 129 | 5 | 90 | 92,770 |
| 四图共享、动态阈值 Relay | 410 | 278 | 132 | 16 | 90 | 93,898 |
| Relay 上增加首选验证优先级 | 412 | 279 | 133 | 19 | 90 | 100,775 |

各方法上限为 4,435,628 条指令。逐图限额实际用去 4,429,406 条。固定阈值在历史多人组始终优先翻盘。动态阈值按本组最近一次转化情况与过去的移动平均中位数比较，60 个多人组中 27 组允许继续打磨胜局。对逐图法净增 28 席，按四图组重采样的区间为 15 到 41。动态阈值比固定阈值少 2 个改进席位，多 11 次连续改善。三四人合计 301 个改进席位，较上一轮 Starling 的 300 席只多 1 席。

第 11 批同为 315,658 条指令，逐图 27 席，Wave 与 Relay 各 29 席。Relay 找到 19 个翻盘和 10 个原胜改善。五个候选合计只有 20 个原败席能翻盘。其余 30 个未胜席在这五种走法内仍未找到解。六个四图组不足以判断长期收益。

## 搜索结果能否变成实战胜利

| 方案 | 历史 1,080 席 | 第 10 批 72 席 | 第 11 批 72 席 |
| --- | ---: | ---: | ---: |
| 原计划 Shoal | 334 | 26 | 22 |
| Relay 直接换招 | 366 | 24 | 19 |
| 分阶段判断是否换招 | 346 | 25 | 24 |
| 额外优先验证拟采用的首选，再分阶段判断 | 347 | 24 | 24 |

第 11 批中，直接换招赢回 2 席，丢掉 5 席。编号 8492、8149、7640、7967 在第一回合改道后输掉，7829 的席位 1 于第 5 回合从原版改成补兵后输掉。前三个案例只有原走法能赢。限额搜索观察到了这 5 次失误中的 4 次。优先验证首选后观察到全部 5 次，有明确反馈的首选方案变化从 24/26 升到 25/26。这里的验证优先级实验沿用 Wave 的原始报价和 Relay 的分组调度，只单独更新自己观察到的分阶段收益。

首选方案变化与开局路线变化分开统计。第 11 批中，7829 的席位 0 从补兵改选原版，第 5 回合又改回补兵。前四回合动作相同。剔除这一次后，真正改变开局路线的 25 席中，有明确反馈的从 23 增至 24。历史样本的 471 次首选变化中有 89 次沿用共同开局，实际开局改道的反馈覆盖从 323/382 增至 351/382。

分阶段判断在第 11 批保住 5 局，同时保留 2 个翻盘，与该批 V13.12 的 24 胜持平。它在历史样本上保住 36 局、错过 56 局，过于保守。这个改动是在查看第 11 批后设计的，只有从第 12 批起才作新图观察。第 11 批其他同期自动选手 Study、Wave 分别赢了 24 和 23 席。不能用当批成绩事后决定当批出战者。

[逐图实验](inlet/lance-kestrel-study/d983cd8abba7cfe2178df7b89b8c5a304b65a0beefb76a9beb079f09d8927fda/through-11.json) · [四图共享](inlet/lance-kestrel-wave/ec531dce4cd534b0314be3335c872dafb19a42d26329d28953a70e3b7f2717f9/through-11.json) · [动态分配](inlet/lance-kestrel-relay/457f8fa13d03dbdd6308184d031e06150cb988e1d6328b0a2f1ed4c3b607ef64/through-11.json) · [分阶段对照](inlet/lance-kestrel-counter/a19321b78cc6b63d779cbd0d6cd7b26a22a8bf38ed267bdb7d10373860e6a067/through-11.json) · [补局计划](inlet/lance-kestrel-transfer/00863e7402eae3be0289b801484701b01b6959198da1d067eca4c24d20f9f6f3/plan.json)

## 开局的角色矩阵能提供多少信号

[角色矩阵](../../../scripts/mistvale-evolution-role-matrix.mjs)对超过当前技能或武器射程的单位对提前返回。[地形与阵型特征](../../../scripts/mistvale-evolution-inlet-bastion-field.mjs)只统计可见敌军。对 grid 184–210 和 series 1–11 的公开输入逐项重算，两个观察窗口各有 2,736 条记录。第 5 回合为共同开局的观察窗口。

| 可用信号 | 第 1 回合 | 第 5 回合 |
| --- | ---: | ---: |
| 存在可见敌军 | 1,846 | 1,860 |
| 即时矩阵有净威胁或不利配对更多 | 0 | 7 |
| 估计敌人不到 3 回合可接近领袖 | 793 | 919 |
| 有孤立友军 | 0 | 559 |
| 预计接战区域有防御地形 | 565 | 785 |

开局时矩阵能提供兵种、防御、地形和增益信息。单看当前射程内的交战风险，几乎无法区分不同开局。按距离、速度和射程估计的接近时间更早产生信号，仍需考虑路径、双方移动和掩护。信号出现频次不能直接证明它能提高胜率。

## 检查与复现

从仓库根目录用 PowerShell 运行。进度报告检查等待、缺页、长时间无进展、模型与对应批次，从预热记录复算补局的轮换席位、队列、提案、得分和模型更新。独立对战仅显示计数。运行记录与模型按源码版本隔离。既有进程仍在运行时只用只读命令。

```powershell
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-lance-kestrel-report.mjs
foreach ($stage in 'study','wave','relay','counter') {
  node --import ./scripts/mistvale-evolution-input-cache.mjs "scripts/mistvale-evolution-inlet-lance-kestrel-$stage.mjs" --verify 11
}
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-lance-kestrel-transfer.mjs --verify 107
$files = Get-ChildItem -LiteralPath tests -Filter 'mistvale-evolution-inlet-lance-kestrel*.test.mjs' | ForEach-Object FullName
node --import ./scripts/mistvale-evolution-input-cache.mjs --test --test-isolation=none $files
```

[进度报告](../../../scripts/mistvale-evolution-inlet-lance-kestrel-report.mjs)默认在上游就绪后连续 5,400 秒未推进时报警。各阶段用独立进程运行。前四项以 `--follow 30` 跟进第 30 批为止，补局以 `--follow 360` 跟进索引 359 为止。补局的 `--verify 107` 包含索引 96–106。任务因中断退出后可以在同一版本重新运行相同的跟进命令，已有证据必须一致。每个版本目录的 `STOP` 文件用于请求停止，该文件存在时不自动启动新任务。

[浏览器离线试验版](inlet-lance-kestrel-web/f9ff3a3030eb53e51d0c2c1ff9aaa246dd3a9c18482d9673a8467179d0aa8cfd/Mistvale-Lance-Kestrel.html)冻结 Relay 第 10 批模型，不包含后来增加的换招判断。63 个样本通过精简参数一致性检查，另用断网 Chromium 回放 8 局、18,479 条指令，终局与原生引擎相符。[离线验证记录](inlet-lance-kestrel-web/f9ff3a3030eb53e51d0c2c1ff9aaa246dd3a9c18482d9673a8467179d0aa8cfd/check-94b0f52460068fef16bfde3cd3ff177fd2de65ef4c7cde0fcd455de337c5ad67.json)

[Harbor 对 Shoal 的独立评测](INLET-LANCE-HARBOR.md)已经结束。360 张独立随机图的结果属于冻结的 Harbor 模型，未用于上述训练。Kestrel 的独立胜率仍待测定。
