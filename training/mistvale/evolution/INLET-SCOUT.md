# 《雾河战记》主将战的逐席复演与跨图训练

[后续选敌、编队和逐步训练结果](INLET-RIVAL.md)覆盖至 SEARCH 468095。适用的 17 张图共 52 席，逐席多次尝试均找到胜法，自动选招赢 24 席。另见[首次分歧分析](INLET-SCOUT-PREFIX.md)和[浏览器离线复核](INLET-SCOUT-SELECTOR-WEB.md)。

2026-12-19 · [逐席胜局索引](INLET-SCOUT-WINS.md) · [首次十二方案实验](INLET-REFUGE.md) · [逐席错选复盘](INLET-REFUGE-MISSES.md) · [自动选招离线版](INLET-REFUGE-SELECTOR-WEB.md) · [重组突击离线版](INLET-SCOUT-HUNT-WEB.md)

## 如何解读结果

[首批归档](inlet/scout-book/e2d1e2de7a121a20bb91b4cc59713663bcc4c4bfe008a82e2d22b169ab5c5bee/closed-0.json)覆盖 SEARCH 468000 到 468071 中 12 张符合条件的图，共 36 个席位。条件为击败主将获胜，城镇行动次数不受限。每次仅更换一方，其余各方运行 v13.12。每个座位单独重开，包含双人、三方、四方和两类迷雾。原生裁判保留对局随机状态，决策程序使用种子清零后的当前视野、可用物品及合法菜单。

| 同图同席逐步扩大搜索 | 首批 12 图 | 加入后续 3 张图后 |
| --- | ---: | ---: |
| v13.12 原局有胜法 | 12 / 36 | 15 / 46 |
| 保留原局，再试首批六种方案 | 28 / 36 | 34 / 46 |
| 再试六种出击时间、阵容和补给方案 | 32 / 36 | 40 / 46 |
| 换进攻方向，部分方案配合护卫 | 34 / 36 | 43 / 46 |
| 击杀后或下一回合重新分派队伍 | 36 / 36 | 46 / 46 |
| **依当时可见信息选招的胜局数** | **21 / 36** | **23 / 46** |

[扩展归档](inlet/scout-book/e2d1e2de7a121a20bb91b4cc59713663bcc4c4bfe008a82e2d22b169ab5c5bee/closed-85.json)中每个席位至少有一条真实胜局。搜索可以回看终局、多次试错，自动选招只使用本回合可见信息。扩展后仍有 23 个席位自动选招落败。两批数据都属于 SEARCH，不能据此推断目标胜率或对 Shoal 的成绩。

[首批每席胜法](inlet/scout-book/e2d1e2de7a121a20bb91b4cc59713663bcc4c4bfe008a82e2d22b169ab5c5bee/rows-0.json)、[468072](inlet/scout-book/e2d1e2de7a121a20bb91b4cc59713663bcc4c4bfe008a82e2d22b169ab5c5bee/rows-72.json)、[468080](inlet/scout-book/e2d1e2de7a121a20bb91b4cc59713663bcc4c4bfe008a82e2d22b169ab5c5bee/rows-80.json)和[468083](inlet/scout-book/e2d1e2de7a121a20bb91b4cc59713663bcc4c4bfe008a82e2d22b169ab5c5bee/rows-83.json)中的 file 从本目录下的 inlet 文件夹起算，指向原始压缩回放。按终局轨迹摘要去重，保留所有在回合数和损失上各有取舍的胜法。每席选择回合最少的代表，平手则取损失较低、指令较少的记录，交给原生引擎从开局逐条执行。首批 17,280 条，加入后共 22,784 条。另有[实战选择器从开局重算的 36 局](inlet/scout-audit/deb75365f8b2557e2bde5b6d8a1247e94aac6973da2bc19b253fc33f177ef1e4/summary.json)，共 19,070 条指令，无修复。

## 从失败中增加可执行策略

[换进攻方向](inlet/scout-lab/fac5e7cc954e1d8cfff032db34769baa2ad583da3db2f77c8c588a575ab73d86/closed-0.json)只处理十二种尝试都未胜的席位。轮流给每席一个机会，成功后在候选足够时再试两次。首批 4 席共 38 次、20,411 条指令，新增 2 席胜法。[重组队伍](inlet/scout-relay/e3d6bc1d22dd9774147e5d67fb6555118666e20b2849dc7ea09f37e68bcf1659/closed-0.json)接手剩余两席，尝试 27 次、15,150 条指令。所有新胜局均在写入时重新运行控制器并比对，难局搜索记录只用于提出候选和训练搜索排序。

| 待解决席位 | 复演结果 |
| --- | --- |
| [468062 席位 3](inlet/scout-lab/fac5e7cc954e1d8cfff032db34769baa2ad583da3db2f77c8c588a575ab73d86/page-0/map-62/trial-3-2.json) | 最初六种双人突击都打 1 号敌将。改打 13 号，第 5 回合由 24 号和 21 号接力，第 11 回合获胜，损失 3。 |
| [468029 席位 0](inlet/scout-lab/fac5e7cc954e1d8cfff032db34769baa2ad583da3db2f77c8c588a575ab73d86/page-0/rows.json) | 两条新胜法分别是 10 回合损失 1、11 回合损失 2。归档采用前者，全部尝试仍可复查。 |
| [468016 席位 2](inlet/scout-relay/e3d6bc1d22dd9774147e5d67fb6555118666e20b2849dc7ea09f37e68bcf1659/page-0/map-16/trial-2-0.json) | 18 号和 17 号第 5 回合击败 1 号敌将。第 6 回合改由 15 号和 17 号攻击 7 号敌将，第 7 回合完成城建目标，损失 1。 |
| [468067 席位 1](inlet/scout-relay/e3d6bc1d22dd9774147e5d67fb6555118666e20b2849dc7ea09f37e68bcf1659/page-0/map-67/trial-1-22.json) | 重组的第 23 个尝试 hunt22 获胜。第 5 至 7 回合分别以 12 号、10 号、9 号为首。第 21 回合获胜，损失 4。离线 Chromium 从开局重算了 662 条指令和 124 条策略事件。 |

原本获胜的席位也保留再次优化的机会。468018 席位 0 从 6 回合损失 1 改为 5 回合零损失。468027 席位 0 从 7 回合缩至 5 回合，保持零损失。468062 席位 2 从 11 回合损失 1 改为 9 回合损失 1 或 10 回合零损失，两条都保留。

## 训练信号和实战选择

[局面采集](../../../scripts/mistvale-evolution-inlet-scout-feed.mjs)从原局获取第 4 和第 5 回合开始时各自可见的棋盘。[推演](../../../scripts/mistvale-evolution-inlet-scout-quote.mjs)复制当前视野，去掉种子和随机状态，重新计算移动消耗、城镇操作、物品、增益、攻击与反击。没有走过的未知路径不能算已打通，移动预测不预支捡取、占领或视野收益。第二枪假定双方仍存活，同人同武器的号角连射另按战斗分布估计。换人接力的伤害是近似值。

[实战选择器](../../../scripts/mistvale-evolution-inlet-scout-live.mjs)可以在第 4 回合部署，也可以让 v13.12 完成这一回合，第 5 回合再报价。第 4 回合只接收当时的观察。[训练](../../../scripts/mistvale-evolution-inlet-scout-learn.mjs)分别估计立即行动相对等待、延后行动相对原策略的得失。等待方案使用上一版模型实际会作出的选择。按人数保留单独的参考策略，在历史整图上反复取得净收益后才允许切换。

[首批对照](inlet/scout-fit/d72e9420f381373c09b4ed2b83ba6108ca0dd19930152a725713703e377c7bec/closed-71.json)中原十二方案模型赢 13 局，启用两阶段回归模型赢 14 局，固定的局面评分规则赢 16 局，按人数选择初始策略赢 21 局。最后一种方法在双人局等到第 5 回合复判，三方优先神射，四方优先协同突进。这是用首批结果制定的规则。首批 21 胜来自该规则，并未证明回归模型更强。[随后三张符合条件的图](inlet/scout-fit/d72e9420f381373c09b4ed2b83ba6108ca0dd19930152a725713703e377c7bec/closed-85.json)是 468072、468080、468083。10 席中基线赢 3 席，新选择器赢 2 席，救回 1 席、丢掉 2 席。两阶段回归模型单独使用时 0 胜。468083 的四席都选了协同突进，四席全败。[换进攻方向](inlet/scout-lab/fac5e7cc954e1d8cfff032db34769baa2ad583da3db2f77c8c588a575ab73d86/page-83/rows.json)后，席位 1 用 wing5 第 10 回合获胜。席位 0 在[第 13 次重组尝试](inlet/scout-relay/e3d6bc1d22dd9774147e5d67fb6555118666e20b2849dc7ea09f37e68bcf1659/page-83/map-83/trial-0-12.json)中用 hunt15 连续打击三个方向的敌将，第 9 回合获胜、损失 1。随后又找到另一条第 11 回合获胜的路径。原索引 84 起另记后续成绩。

离线排序会把前一方案已能解决的历史样本移出下一方案的收益估计。首批最多试 4 个方案时，旧排序命中 15 次严格改进，先试神射和协同、再用互补排序命中 19 次。按首次命中即停回算原生指令数，从 64,912 降至 56,646。两次尝试的预算下，单独学习排序命中 13 次，固定前两项命中 15 次，暂时保留固定起步。此处是已有轨迹的预算回算，不含收集候选所用的完整计算时间。

## 将难局胜法送回训练

[自动归档](../../../scripts/mistvale-evolution-inlet-scout-book.mjs)在首批给出 4 个新候选，分别为 hunt0、hunt22、wing1、wing5。[跨图复试](../../../scripts/mistvale-evolution-inlet-scout-transfer.mjs)只接收上一张完整地图及更早发现的方案。三方和四方分开学习。方案在新地图轮换全席，与该图原选择器的结果逐席配对。每轮按过往平均净增益、尝试次数和对局成本选择下一项。入选者也会继续试打。累计至少 3 张同人数的图，至少 2 张整图净增胜场，且扣除波动后的平均收益大于零才可切换。降回门槛以下时恢复原选择器。门槛是试验规则，不具备统计显著性的含义。

[首次跨图记录](inlet/scout-transfer/3d6a6ac47cd37b46c0fde509ce65b3cf084bcd93b99da829950d7c11e387bbf1/closed-80.json)中，hunt0 在 468080 的四席赢 2 局，原选择器赢 1 局。具体为救回 2 席、丢掉 1 席。它还没有因这张图的表现获得晋级。跨图复试按原索引从 90 开始单列后续结果。

## 覆盖其他规则

[局部进攻试验](../../../scripts/mistvale-evolution-inlet-scout-sortie.mjs)覆盖全歼、主将战和城镇行动受限的地图。第 3 至 36 回合寻找首次满足条件的可见敌将，分别考察直接集火与使用补给追击。控制器最多出手两次，随后交回 v13.12。没有机会的席位也保留。实战模型只看报价，搜索模型可以在原局已结束后按是否胜出分别估计改进机会和成本。两者在整张图完成后更新。

[首批 12 张训练图](inlet/scout-sortie/33341ced153733a7ad9a6936478ef7c754f16410cdcfbe184bfb5a700d502718/closed-11.json)共 28 席，其中 16 席触发机会。已执行 23 个分支，基线 12 胜，自动选择 14 胜。搜索另找到 6 个可以改善的原胜局。前 10 张图事先检查过接战机会，后续按原索引 90 起单列。这些图与主将战样本有重叠，统计分开保留。

## 复核和运行边界

[前缀核验](../../../scripts/mistvale-evolution-inlet-scout-integrity.mjs)会逐图核对源记录、开局选择、模型、搜索队列、所有候选、视野与指令摘要。前 86 个 SEARCH 段已核对 15 张有效地图、552 条十二方案轨迹、46 局实战路径和 56 次观察。另用原生引擎回放了前 72 段的观察、36 局自动选择和逐席代表胜法。执行下面的命令可以分开复核。工作目录为仓库根目录。

```powershell
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-scout-integrity.mjs --verify 86
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-scout-feed.mjs --verify 72
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-scout-fit.mjs --verify 72
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-scout-audit.mjs --replay
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-scout-lab.mjs --verify 72
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-scout-relay.mjs --verify 72
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-scout-book.mjs --verify 86
```

[原有五条 Chance 和 Refuge 训练线的进程守护](INLET-REFUGE-WATCH.md)与[七条 Scout 任务的独立守护](INLET-SCOUT-WATCH.md)均已启动。Scout 各线有版本目录、进程锁和检查点。守护只重试符合条件且校验通过的瞬时故障，正常等待上游时不会重启。使用 `--follow` 的任务到 360 个 SEARCH 段结束，不具备系统重启后的自动启动能力。正式游戏与独立评估使用的冻结模型未被替换。
