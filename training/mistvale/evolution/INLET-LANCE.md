# 雾河战记 · 由真实对局驱动搜索和训练

2026-12-19 · [断网实验版](inlet-lance-web/30192666cda2eebac9ecf4bf0dba79136d9555d308fdb67eca0e88fe3a909c96/Mistvale-Lance.html) · [浏览器对照记录](inlet-lance-web/30192666cda2eebac9ecf4bf0dba79136d9555d308fdb67eca0e88fe3a909c96/check-bb5a41162c4c6c0e385c7d34da1df416b07ad6682228951dd5e3d177afdd077c.json) · [运行监督](INLET-LANCE-WATCH.md) · [开局历史对照](INLET-LANCE-ROUTING.md)

这里的胜负由游戏裁判给出，每一步无需人工标注。实战选招和离线搜索分别学习。记录搜到的最好走法，也记录实战模型在看见本局结果前能否选中它。本批全部属于 SEARCH，正式版仍为 V13.12。下文数字不能视作独立地图胜率。

## 一局试多种资源方案

[开局训练程序](../../../scripts/mistvale-evolution-inlet-lance-market-loop.mjs)从 Rung 的完整全席 Shoal 对战出发。限定城镇有操作次数上限，涵盖主将战和歼灭战。每次只替换一席，其他席位独立运行冻结的 Shoal。通过 [实战裁判](../../../scripts/mistvale-evolution-inlet-lance-market-game.mjs)重打到终局。复核开局可见棋盘、命令分歧、引擎回放和零修复记录。

1. [初始化](../../../scripts/mistvale-evolution-inlet-lance-market-warm.mjs)核验 360 张历史限次图的 1,080 席，分别把原开局和另外四种开局的结果配对，一共 4,320 个训练对。这些历史对手为 V13.12，每对权重设为 0.12。新对手为 Shoal，每对权重为 1。权重是实验取值。
2. [选招模型](../../../scripts/mistvale-evolution-inlet-lance-market-learn.mjs)读取首回合本席首次下令前的棋盘和公开规则。保留冻结的地图网络，再叠加按方案学习的线性修正，使用接战距离、附近掩体、增减益、协同、英雄资源缺口、可招远程兵等信息。实战模型在整图开跑前锁定，输入中没有随机种子、图号、真实结局和未探索情报。主要目标为相对原版的胜负变化，额外考虑超时和胜局效率。
3. [搜索顺序](../../../scripts/mistvale-evolution-inlet-lance-market-schedule.mjs)分别向翻败为胜和低消耗获胜学习。胜局要求回合数和阵亡数都不增加，至少一项减少。五个方案为原生经营、优先雇佣英雄、优先招兵、商队和矿业。每席试实战首选、固定历史规则和搜索优先方案，去掉重复项。整图第一批结束后优先给尚未赢过的席位再试一个未跑方案。连续四张有效图没有改善时，提高探索权重，最多追加两局。出现改善后恢复正常预算。
4. 同一地图所有席位跑完后才更新三组模型，为下一张图保存权重。每张图保留开局票据、追加名单、全部对局、分数、实战权重及完整学习状态。断点续跑时检查封存链。实战参数可单独导出，推理还要配合原有地图网络和棋盘特征提取器。

前三张为 468010、468021、468026。9 席共做了 16 次不同开局的重打。全席 Shoal 原局 3 胜，固定历史规则 2 胜，实战首选 3 胜，保留所有已跑方案后能在 5 席找到胜局。[封存结果](inlet/lance-market-loop/7916daca65034de61ae999194b2f7776bd347cdd0c48f8859ab65e62b5fd1a79/closed-2.json)显示实战首选多了一次超时。两次新胜局仍未被首选命中。

在 [468021 对照](inlet/lance-market-loop/7916daca65034de61ae999194b2f7776bd347cdd0c48f8859ab65e62b5fd1a79/map-21/rows.json)中，先手按原方案优先雇佣英雄，第 35 回合落败，模型改走原生经营也没赢。商队第 22 回合获胜。同图后手优先雇佣英雄能赢，改商队却输。两席的替换试验各自对抗原版对手，不能合并为一局的结果。

## 留下原来的经营，只改接战

核心比较取 Rung 编号 0 至 34 中全部限次主将战，共 12 图、36 席。每个席位均与本席原局配对。原局包括四个超时席位，均按未胜计。相同初始战斗随机状态不保证分歧后每次攻击抽取相同的随机数。

| 执行策略 | 胜席 | 翻胜 | 丢胜 | 超时席 | 新打局数 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 冻结 Shoal | 11 | 0 | 0 | 4 | 12 局全席对照 |
| 第 2 回合开始压进 stride | 3 | 1 | 9 | 3 | 36 |
| 第 3 回合起行军并购补给 convoy | 1 | 0 | 10 | 4 | 36 |
| 储备顺风再出发 bank | 2 | 0 | 9 | 4 | 36 |
| 有联合击杀机会才接管 volley | 13 | 3 | 1 | 3 | 19 |
| 尝试先走夹击搭档 pincer | 13 | 3 | 1 | 3 | 1 |
| 发现安全夹击时保留原版整回合 defer | 14 | 3 | 0 | 3 | 1 |

[行军](../../../scripts/mistvale-evolution-inlet-lance-policy.mjs)和[储备方案](../../../scripts/mistvale-evolution-inlet-lance-bank.mjs)表现差。储备方案会提前购买三份物资，可能挤占预算，也只要求两人可受益就可能花掉顺风。36 席中没有一席由该模块发出集火指令，原版仍可正常攻击。这些结果只检验了具体实现。

[联合选位](../../../scripts/mistvale-evolution-inlet-lance-contact.mjs)用矩形指派算法为可行动单位分配不同的合法攻击格，允许放弃出手。以预期伤害、击杀概率、反击代价、阵亡风险和地形评分，每条指令后重新计算。总预期伤害是筛选条件，无法保证击杀。对手每回合都会根据实际局面重新行动。

[回放筛选](../../../scripts/mistvale-evolution-inlet-lance-window.mjs)只在首条干预之前复用原局。13 席触发，全部重打。前三图还重打了 6 席未触发样本，结果逐条一致。其余 17 席沿用完整原局。后两种夹击方案仅修改首次干预，35 席走相同控制路径，只有一席需要各自重打。两种修正均根据同一场丢胜设计，仍需在后续地图检验。

### 468026 的转折点

第 25 回合，敌方主将剩 20 点生命。原版弓手 145 先移到 (1,1)，单位 142 再到 (3,2) 夹击。引擎给出的近战击杀概率从约 0.18% 提升到 38.8%，预期反击伤害为零。原版实战击杀，攻击者保留 39 点生命。直接集火改为在 (4,1) 出手，虽然也击杀了主将，攻击者仅剩 1 点生命。全局由胜转负。

[夹击计算](../../../scripts/mistvale-evolution-inlet-lance-pincer.mjs)用双方真实可见状态和引擎公式重新估计两步站位。重打后复现了原版三条指令，但偏移 1807 重新接管时先移动别的部队，原版此时强化弓手并雇佣英雄。第一版修正仍输，不能仅据此断定哪一步决定了终局。[保留整回合](../../../scripts/mistvale-evolution-inlet-lance-defer.mjs)在首次干预存在低反击夹击时交回原规划器，之后的回合仍允许再次接战。本例完整操作与对照一致，第 32 回合重新获胜。见[夹击记录](inlet/lance-pincer/33e425c051c2d945a08411e25baa9ec56fc14c89d4cecd19d272136b98b0dd72/closed-0.json)和[整回合对照](inlet/lance-defer/fc261217a1f028690328e17459917ff5b78ac4e609f02c36de646e32a8ae40af/closed-0.json)。

## 运行与核验

首批接战分析在编号 35 前截止，开局模型按编号 36 分隔。两条后续序列均为自动补样的 SEARCH 图。开局与接战是分开的试验，不能相加。浏览器页面使用冻结 Shoal 和 volley，尚未合并开局训练或夹击修正。断网 Chromium 完整对照 468019 的 2 号席，三席合计 2,066 条指令、通知和终局相符，无网络请求。只做了一场完整浏览器对局。

主实验和两个夹击变体均按前 360 个上游编号运行。等待时检查新封存，遇到 STOP 文件退出。五条主实验由独立守护监听，两个夹击变体可按封存进度续跑，尚未接入自动重启。守护不负责系统开机自启。新增控制器和权重仍需独立轮换全席对战后才能评估是否值得发布。

在仓库根目录读取[实时汇总](../../../scripts/mistvale-evolution-inlet-lance-report.mjs)，或按需核对已有封存。

```powershell
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-lance-report.mjs
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-lance-market-loop.mjs --verify 3
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-lance-window.mjs --verify volley leaders 35
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-lance-defer-study.mjs --verify 1
./scripts/mistvale-evolution-inlet-lance-watch.ps1 -Mode Status
```
