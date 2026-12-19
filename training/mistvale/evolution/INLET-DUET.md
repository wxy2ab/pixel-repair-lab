# 《雾河战记》换目标、协同站位与停止判断

[后续实验 · 从交战前续算与实战学生训练](INLET-SPLICE.md) · [故障恢复范围更新](INLET-DUET-WATCH.md)

2026-12-19 · [上一轮的连续换招](INLET-RUNG.md) · [资源分配实验](INLET-QUOTA.md) · [固定权重离线实验版](inlet-duet-guard-web/ca57498a91970d90af752247711b479eeb94b6b19aa8709d56f6f0e72b9103a0/Mistvale-Duet-Guard.html)

## 实际进展

训练程序在 SEARCH 中自动选取可执行动作，从相同初始局面重开、打完分支，分别学习实战选择和搜索顺序。每张图的全部席位用开局前的权重，结束后再加入本图反馈。每次只替换一席，其他席位使用冻结的 Shoal，并保留相同的地形、初始状态和战斗随机流。实际动作由各方自行决定。一个席位代表一次独立重开，同图各席的结果有关联。

| 逐图更新的策略 | 前 14 图共 41 席获胜数 |
| --- | ---: |
| 原始 Shoal | 14 |
| 只调整攻击目标 Rung | 19 |
| 只调整协同站位 Space | 14 |
| 结合调整目标和站位 Duet | 20 |
| 加入另一种落点选择 | 21 |

[第一组对照](inlet/duet-loop/0a84342327b27292391ad9c34cdc9771b14de5df09bd63ddee6782410feca8c8/closed-13.json)和[备用落点对照](inlet/duet-second-loop/5060547da5cfb9aadc4a1de3c18aab93ec7b63e280e081d464880b7b848c9dc7/closed-13.json)按实战当时的选择统计，未从试走中挑选最佳结果。相对原始策略，联合方案救回 7 席，原有胜局未丢。前 6 图参与了方法设计。其后 8 图共 23 席，原始策略赢 8 席，两种联合方案均赢 12 席。备用落点只在前 6 图实际触发了一次，无法据此确定稳定增益。

**这些是训练图上的滚动成绩。** 不能作为一个固定模型的胜率，也不能据此宣称超越 v13.12、达到多人胜率目标或达到人类高手水平。单独的 [Ladder 固定候选](inlet/ladder-release/b7bdfc3a802873fb4535c2832b70fcfc9bf178c562ec7addc0b0227ccaeb95ec/candidate.json)正按另一份计划跑 360 局基准和 1,080 局候选。它和此处的 Duet 权重不同。评测未封存时，进度脚本只取计数。

## 先选战术，再用终局学习

[联合策略](../../../scripts/mistvale-evolution-inlet-duet-policy.mjs)在第一次可换位射击时，比较调整攻击目标和改变射击位置的价值。若更早或同一时刻已经换了目标，则继续原有的换招计划。否则按队友射击机会、自身风险和已完成对局的配对收益选择。独立的 [备用站位策略](../../../scripts/mistvale-evolution-inlet-duet-second.mjs)只在赛前模型确实选中不同位置时介入。已有配对收益为负时暂停介入，最多使用最近 128 个配对样本。

[站位搜索](../../../scripts/mistvale-evolution-inlet-stance-play.mjs)在可见的合法路线内换位，用原武器打原目标。若抵达后不能攻击，重新规划。试走只改一次和最多改四次两种执行方式，若后续没有分歧则共享同一场实战记录。只有搜索器能利用事后探索的其他起点。联合重算要求实战分支在切换前共享相同指令前缀，分支结束后按实际终局计分。前五图 14 席另从头运行了联合策略，实际指令与归档一致。

- [468000，0 号席](inlet/stance-factor/f1c2588628dee8791067e16b54e4f07ed1a1b1eafa7e247f60b89688c9dfd311/summary.json)的原局和仅重置行动队列都在 28 回合赢，损失 44。换位一次后变成 40 回合、损失 92。剩 1 点生命的弓手从 (4,15) 走到 (4,14)，能致命的火线虽由 5 条减到 4 条，被击倒的估计概率仍接近 1。它还挡住了队友的射击点。队友攻击同一目标的预估击杀率由 30.90% 降至 3.53%。[阵地记录](inlet/stance-space/80531f84b099c12ce627956ed7069a6cc45494b3225a62cbc85488581ee9d17e/map-0/frames.json)保留了这次估计。
- [468002，0 号席](inlet/stance-play/e8c02b56ef8640b64e3166df21353a0015ba0f4d90d7696ed98bb7ac922bfe62/map-2/events.json)第 19 回合换位后，自身地形防御从 50 降至 30，击杀率估计由 46.24% 升至 94.04%，自身阵亡率由 52.85% 降至 5.94%。[实际分支](inlet/stance-loop/3470d8b1abe8001f497a97f45f0868c52544e39df7184fc84825ca7377394db0/map-2/rows.json)中原局第 38 回合输，改一次后第 29 回合赢，允许反复换位又在第 31 回合输。
- [468005，3 号席](inlet/stance-loop/3470d8b1abe8001f497a97f45f0868c52544e39df7184fc84825ca7377394db0/map-5/rows.json)第 20 回合用同一武器打同一目标。两处地形防御均为 45，选 (36,10) 时第 38 回合输，选 (34,9) 时第 49 回合赢。后者有相邻治疗支持，预估击杀率更高，自身风险也更大。单次对局无法把胜利归因于其中某一个因素。
- [468007](inlet/duet-loop/0a84342327b27292391ad9c34cdc9771b14de5df09bd63ddee6782410feca8c8/map-7/rows.json)的 0 号席第 17 回合调整攻击目标，32 回合败变成 33 回合胜。另开一局替换 1 号席，换位后由 32 回合、损失 40 改善为 30 回合、损失 32。

[协同站位估算](../../../scripts/mistvale-evolution-inlet-stance-space.mjs)将射击特征从 34 项扩为 50 项。给最多 3 名队友分配对附近 4 个目标的射击机会，同一位置只能占一次，剩余生命和击杀收益也不能重复计算。该估算只覆盖局部可见威胁，无法推断所有敌军行动。

## 固定权重能否保住旧胜法

[回归程序](../../../scripts/mistvale-evolution-inlet-duet-recall.mjs)每到第 10 张图使用这张图开局前的同一份权重，重打此前最近 4 个从输转赢的席位。每次从初始局面开局，不提供旧指令。表内为胜负及回合数／损失数。

| 地图与席位 | 原先各自的滚动胜法 | 训练 9 图后统一权重 | 同版加入上一图学到的停止判断 |
| --- | --- | --- | --- |
| 468007 · 0 | 胜 33／60 | 胜 33／60 | 胜 33／60 |
| 468005 · 3 | 胜 49／108 | 胜 55／123 | 胜 55／123 |
| 468002 · 0 | 胜 29／32 | 胜 29／32 | 胜 29／32 |
| 468001 · 1 | 胜 34／75 | 败 23／50 | 胜 25／49 |

[未加停止判断](inlet/duet-recall/8df90346a65c08849700ba6e9284a246d874d7ff0723ba3ab48b11dc7662dd82/checked-9.json)时，468001 第 10 回合对 12 号和 32 号改了攻击目标。第 11 回合又让 12 号由打 39 号改成打 36 号，丢掉胜局。[接入停止判断](inlet/duet-guard/93a45ba64d6b53ba3c086eff6082ff4ba8f8a45f12e0225fd801f506fa4be6d5/checked-9.json)保留前两次改动，取消第三次，恢复为之前已找到的更短胜法。468005 仍退步。复查是对已参与学习的旧题进行的诊断，4 席全胜不代表能泛化。

[离线验证](inlet-duet-guard-web/ca57498a91970d90af752247711b479eeb94b6b19aa8709d56f6f0e72b9103a0/check-2848caacb0bb843ccc86ef5c1382478afcce604bc2498dde4321a4ab9ff2882a.json)在断网 Chromium 中独立运行 468001。测试提供轮席裁判和原始 Shoal 对手，三方自行产生 2,583 条命令，受控方产生 1,197 条。全部命令、开局、事件及终局与原生复查一致，无外部请求和页面异常。[模型清单](inlet-duet-guard-web/ca57498a91970d90af752247711b479eeb94b6b19aa8709d56f6f0e72b9103a0/manifest.json)记录的是 6,708 字节的附加权重，完整游戏页另含原版模型、规则和资源。此前还分别在不同权重下验证了 [468001](inlet-duet-web/1752ca19688833e117ec90f28be7db171da8cab17518c1a368ebe0e96686c09a/check-032aeb70d108c20520e30af632a44057573067397c204665113cacbc0dc00162.json)、[468002](inlet-duet-web/436079c257067affe363c8b6e457530367df75b899e761030df44e014ea2043b/check-64db12e134ef42931a1c1974a5d328fb8689595f0de2003e17afb28c9e58a42c.json) 和 [468005](inlet-duet-web/cec8a413c516d8a9cf19dd04d8d3bb6dc98bb85db1e5f30e0e18292e9eba6515/check-fe68adf5101534d2604d405c47f3d68a868fbf40d743e8863dfd859916e2e3b4.json)。

## 修复旧题后还要检查新题

原本只练换招的 [Rung 停止对照](inlet/rung-stop/b4ff5876b4e4d0f64a17fab0b1ff51b3ccff470020c7278657d79392a9f929ba/closed-13.json)在前 14 图错过 5 个可救回的败局。为检查是否过早收手，另取联合策略的 41 席，限定只在已经接受上一次改动后，判断是否进行最后一次追加换招。19 席具备这一机会。每个终局均来自相同前缀下真实走完的分支，对比复用存档，未为每个方案重新开局。以下各组只用此前图的样本。

| 规则 | 胜局 | 相对放行少赢 |
| --- | ---: | ---: |
| 保留联合策略原有的所有追加选择 | 21 | 0 |
| 直接使用上张图得到的停止权重，只管最后一次追加 | 15 | 6 |
| 同时学习保留胜法和减少回合、损失 | 17 | 4 |
| 限定为只有丢胜才教模型叫停 | 19 | 2 |
| 上述最后一项经历史表现筛选后使用 | 21 | 0 |

[前两种停止方案](inlet/duet-caution/6519901e65797b72902a3bc66bee265464164fab6cb2ceab5d7865529ca975df/closed-13.json)和[只保护胜负的方案](inlet/duet-survival/5a1d41ebd9b7137fa45fe45a1de80a391e381b8f4333a321ec92d1d3d33a1f69/closed-13.json)均保留。筛选程序逐图记录若启用新策略会发生的结果，最多使用过去 128 图，每图以席位数归一化。只有累计净增胜局为正且训练约束能同时满足，才允许它影响下张图的实验选择。这 14 图共采纳 0 次。训练前 20 图单列为诊断期，之后另存滚动成绩。该筛选只涉及最后一次追加换招，不能保证发现所有策略退步。

## 搜索效率

[前 10 图的换位搜索](inlet/stance-loop/3470d8b1abe8001f497a97f45f0868c52544e39df7184fc84825ca7377394db0/closed-9.json)共 29 席，20 席存在候选。额外实打 49 局，执行 115,972 条指令、103 次换位。搜索找出 7 次严格改善，含 3 次转胜和 4 次改善原胜局。实战选择只救回 2 席，另丢 1 胜。胜局改善要求回合和损失均不增加，至少一项下降。

[协同站位排序](inlet/stance-space/80531f84b099c12ce627956ed7069a6cc45494b3225a62cbc85488581ee9d17e/closed-9.json)用相同两种已完成分支和相同预算上限重算，固定顺序命中 4 次，计入 72,559 条指令。学习排序命中 5 次，计入 69,120 条。完整探索的实际开销没有因此减少。

[连续改进旧胜局](inlet/ladder-climb/499470035efaf1088963a5ac58fee25df14076761e6cc5ae8ee765ecb56c1575/closed-43.json)另用 v13.12 对手。44 图共 131 席，33 个可继续搜索的起点中 17 个至少改进一次，累计采纳 21 次改动，减少 30 回合和 92 损失。104 次试走中 15 次丢胜，均未采纳。[相同预算上限对照](inlet/rung-budget/3c046b45cae3380ed5ece9f1181e652c3c0a4f41e101a51699082c56c8e75ffc/closed-43.json)中学习排序、最早机会、自适应分别命中 11、12、11 次，计入指令 130,132、118,886、125,074 条。仍缺少排序器稳定领先的证据。

## 运行、恢复和复验

本轮发现旧训练脚本把浮点负零写入 JSON 后，逐项回验会把 0 和负零判作不同而中断。[规范化处理](../../../scripts/mistvale-evolution-inlet-stance-canonical.mjs)只合并正负零，仍拒绝非有限值。[旧站位脚本](inlet/stance-loop/11233a7ebdfe6d1d365774de01d2a645c145f33c925c1cfb74ab1751c6f1e9fb/stance-loop.mjs.txt)和[旧协同脚本](inlet/stance-space/cb4151f19fb3669903fb181cf6a237ec7d20a440f61da2eaa578a2473f217c57/stance-space-train.mjs.txt)单独留档。复用已存实战，前五图 14 席、24 个标签、5 版权重一致。

[进度检查](../../../scripts/mistvale-evolution-inlet-duet-report.mjs)只读取已经写完的图和回归报告。各训练程序用 `--follow` 追踪上游，检查版本、先前提交和停止标志。不要并发启动同一任务。新增的[故障恢复脚本](INLET-DUET-WATCH.md)已接管 11 条训练线，独立评估和未列入的进程仍需单独检查。未设置开机服务，未自动改写源代码或替换默认游戏 AI。

在项目根目录可运行以下检查。序号 9 指第十张图开局前，参数 10 或 14 指检查的地图数量。

```powershell
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-duet-report.mjs
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-duet-recall.mjs --verify 10
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-duet-guard.mjs --verify 10
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-duet-caution.mjs --verify 14
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-duet-survival.mjs --verify 14
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-duet-guard-web.mjs --verify 9
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-duet-guard-web-check.mjs --verify 9 --map 468001 --seat 1
```
