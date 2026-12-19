# 接战时选择走法与风行香复盘

2026 年 12 月 18 日。可直接打开[连续协同离线试用版](inlet-team-web/f48f7058c842d6931976ccc5915b30abca32c958b50d4ac548ac5b0a7ef9b648/Mistvale-Inlet-Team.html)，在「超级 AI 托管」开启「大地图指挥」，手动切换六种方案。[断网浏览器验证](inlet-team-web/README.md)复现了 6661 的两条胜法。两局共 3,168 条全场指令、1,359 次本席选择，桌面两种布局均一致，没有外部请求。其余四种方案用独立打包脚本重算。试用版不含本文仍在训练的自动选择器与风行香修正，游戏默认 AI 没有改变。

## 固定范围的训练库

[合并索引](inlet-contact-index/87548a4c40b69d0f2c7755fc970597572cc77b94751a7f03ec8f67df81b6a85e/3a94976bb2d4324ba5bf1f232050b350be3754cc137fe31f19a16ee8edce0729/summary.json)含原先的 972 张图、37 张常规新图、42 张定向补图。它在[上一版索引](INLET-RALLY.md)上补入持续协同、困难图、接战选择与防守试验。本次快照包含 33 次困难席补搜、11 张接战图和 26 页防守试验，不含后来的风行香修正。每个席位都单独对原版重开。相同完整轨迹仅首次出现计权，所有来源保留，回合更少与损兵更低两种胜法可以共存。

| 统计 | 结果 |
| --- | ---: |
| 地图数 | 1,051 |
| 各席都分别有胜法 / 部分有胜法 / 尚无任何胜法 | 355 / 696 / 0 |
| 目标席位 | 3,148 |
| 首轮能赢 / 后续首次能赢 / 仍待解 | 2,094 / 62 / 992 |
| 至少一条原有最优胜法被严格改善的席位 | 100 |
| 记录 / 席内不同轨迹 / 其中胜局 | 24,007 / 18,337 / 6,054 |
| 不被同席其他胜法严格超过的轨迹 | 2,731 |

覆盖只表示历史上曾在这些席位上找到胜法。集中补搜过的困难席对照和同图择优结果都不能用来估计部署胜率。[增量目录](inlet-contact-index/87548a4c40b69d0f2c7755fc970597572cc77b94751a7f03ec8f67df81b6a85e)按已封存页数自动更新。每完成 18 张接战图、24 次困难席补搜或一整组防守试验，会检查是否到达下一个保存点。原始对局单独保留，索引只写有变动的席位。核验时会重建父快照，检查增量回放的请求、链接、终局和重复权重。

[旧胜局前 221 次访问](inlet/lessons/22f5a1f3aae9066d3f45f65f12eb7f12df9b73a5f0a0e3ba216b063929affbcc/polish/visit-221.json)共 743 次尝试，174 次改进获选，126 条原路线变好，其中 34 条多次变好。累计节省 188 回合、减少 380 损失。这里按被改进的原路线计数，可能仍落后于同席另一条路线。[困难图前 33 席](inlet/team-flow/658671fd86aca157f8692d9c3faf8f2bf68a3f1f400489c298cdab8978ca8e0f/visit-33.json)用了 99 次尝试，产生 79 条新轨迹，首次救回 9 席。两个队列分别更新。

## 实战选择与离线补搜

[同图轮座试验](inlet/contact-series/4e622b80734b3ede1b7d390cb9b121e3db624589b3d36b65f4cd3c18a4de72f7/plan.json)在第 184–210 批城镇限次、击倒敌将规则中排除最先定位问题的 6661，按固定顺序使用 323 张图、969 个席位。包含原版已赢的席位。每个席位用相同初始战斗随机流，对手始终为 V13.12。比较原版、集火突击、轮换齐射和提前集火。每个原版回合开头都用空回退试探。只有证明该方法一直不接管，或提前集火的额外窗口已经关闭，两条路径完全一致时才复用。

[实战选择器](../../../scripts/mistvale-evolution-inlet-contact-model.mjs)在有方法第一次能介入时选择如何指挥剩下的对局。用当前公开局面描述可集火目标、主将威胁、屏护和治疗、可见兵力、反击、军令与有效射程。按相同地图上相对原版的胜负和超时差异学习。单次选择不会读取地图编号、随机种子、未探索敌人或终局。离线搜索器另学两类补搜，原局输了优先寻求胜利，赢了则要求回合与损兵均不增加，至少一项改善。搜索每席计原局和一次追加，重复走法仍计入预算。

[逐图训练](inlet/contact-learn/419fe823a1d3624e73fc6de8c83d49844b170bfee5ac511f6511625308cd0c35)先封存参数，再读取下一张的结果。若该张图已开始，只作训练。[提前封存](inlet/contact-forward/bd773a008d35110b9ec1008ed419f212a4334849ff29962b782f52547dffc550)在第 n 张闭合时冻结第 n+3 张的策略，防止对局进程比模型写入更快。前六张已开始，重启也不会重新分类。根据最近 18 张真正提前封存的训练图比较常规、积极、保守与短窗口模型。至少 3 张出现收益差异且累计净收益大于波动估计，才支持优先使用相应版本。常规版在至少 6 张中有至少 3 张出现差异且净收益为负、尚无替代版本获支持时退回原版。其他版本继续学习，可在后续重新入选。该流程维持训练候选，未自动上线。

| [第 7–11 张，5 张前瞻训练图](inlet/contact-forward/bd773a008d35110b9ec1008ed419f212a4334849ff29962b782f52547dffc550/step-10/closed.json) | 结果 |
| --- | --- |
| 每席只能选一次 | 原版 5/14，自动选择 4/14，三种固定协同各 5/14 |
| 每席可以多试一次 | 自动补搜与轮换各解出 6 席，自动补搜另改善 1 席 |
| 实际执行量 | 自动补搜 28 局、30,674 条指令，轮换 28 局、31,480 条指令 |

[4 局实战重算](inlet/contact-proof/a99d6c374fb72f0915eef80dc636f48f52674d6dc710465c0fb112b9db89c577/summary.json)从开局让控制器现场选择，核对接管时刻、特征、方案、全部指令摘要和终局。其中 7460 席 2 转胜，席 3 转负。这几例的训练轨迹可复现。选择器没有稳定赢过原版，仍需扩大样本。[更大范围的布阵试验](inlet/rally-margin/a0961ab2d3d9ceeb25d478be8971952fe8dc381bc52ba904a07a27f290706852/map-203.json)在排除调试批次后共 392 席，宽搜索 18 席改变、1 席转胜、1 席转负，保守接管只改变 1 席。两者和原版都是 129 胜。

## 早期防守与风行香

[实际接管审计](inlet-team-audit/README.md)发现第 14 回合以前已经可能出现可集火目标。[提前介入](inlet/contact-examples/6bad6ba6f98b1b0d7bec38d0cc82b38fc32acf87877e758f6f10a46cd11610ce/case-6832.json)在 6832 席 1 的第 13 回合触发，当回合出局。延迟版第 14 回合才介入，第 31 回合获胜。7254 席 1 的提前版也只从第 10 回合多撑到第 11 回合。固定开火时机无法适应所有局面。

[防将风险与用物审计](inlet-early-threat/README.md)按整图划分训练、校准和检查。三四人检查样本的轮首模型发出 41 次报警，捕获 4 次出局。双人轮末只捕获 9 次中的 2 次。其余 7 次最近敌人还在 14–25 格外，敌方后来均使用 2–3 份风行香和奋进。样本很少，且这一发现已用于改进算法，后面在这些图上的新试验都按诊断处理。

[道具规则](../../../games/mistvale/items.js)规定风行香给同层每个未结束行动且移动力不足的友军补满移动力。最初的保留补给版按单个单位消耗次数估计敌军，并在己方主将反复使用时截停最后一份。两项判断都有误。保留这份历史实现用于复核。[修正版](../../../scripts/mistvale-evolution-inlet-incense-policy.mjs)按同层共同补移估计威胁。己方任一仍能行动的队员补移后可能打到可见敌将时，保留原指令。具体走法和命中交给原策略及引擎判定。

- [7503 的两席](inlet/incense-matches/75f095ad67d0bea86ae13e160c712085308874c585dc599f5cfd511dd3a29f39/map-1.json)分别对原版取胜。席 0 的第 9 回合，1 号使用最后一份风行香，16 号移动后击倒剩 6 血的敌将。修正版保住原有 131 条指令并救回席 1。
- [7527 的两席](inlet/incense-matches/75f095ad67d0bea86ae13e160c712085308874c585dc599f5cfd511dd3a29f39/map-2.json)说明修正机制后仍有代价。首次防守干预从第 8 回合提前到第 7 回合，席 0 原先能在第 11 回合赢的补搜方案改为第 10 回合出局。席 1 保持获胜，损失从 3 减到 2。这里同时改变了多处行为，不能单独归因于某项调整。

[原保留补给版全部 24 张双人训练图](inlet/burst-matches/25664d1c7a5ac0526a0c785ce76610fb3e925ed69fa7e920397f2b2432d6ebee/summary.json)轮换 48 席，原版 23 胜，保留补给 19 胜，救回 1 席、丢失 5 席。仅预警和仅掩护都为 23 胜。[修正后的前 9 张同类训练图](inlet/incense-matches/75f095ad67d0bea86ae13e160c712085308874c585dc599f5cfd511dd3a29f39/map-11.json)共 18 席，另两张指定样例单独统计。原版 9 胜，两种修正版各 8 胜，早期出局从 6 次减少到 4 次。避免早期出局仍不能保证整局获胜。这一窗口优先重打曾改变胜负的图，不能当作随机样本。

## 运行与复核

以下命令在仓库根目录执行。新开局和补搜任务在本机分开运行，同一个任务只启动一份。训练任务有固定预算，结束后不无限重启。独立随机对战的分席结果未参与学习、策略选择或本报告。

```powershell
node scripts/mistvale-evolution-inlet-contact-index.mjs 3a94976bb2d4324ba5bf1f232050b350be3754cc137fe31f19a16ee8edce0729
node scripts/mistvale-evolution-inlet-contact-forward.mjs 5 --verify
node scripts/mistvale-evolution-inlet-contact-proof.mjs --verify
node scripts/mistvale-evolution-inlet-incense-matches.mjs 1 --verify
node --test --test-concurrency=1 tests/mistvale-evolution-inlet-contact.test.mjs tests/mistvale-evolution-inlet-contact-index.test.mjs tests/mistvale-evolution-inlet-team-audit.test.mjs tests/mistvale-evolution-inlet-early-threat.test.mjs tests/mistvale-evolution-inlet-team-flow.test.mjs tests/mistvale-evolution-inlet-team-web-controllers.test.mjs tests/mistvale-evolution-inlet-team-web.test.mjs tests/mistvale-evolution-inlet-incense.test.mjs
```

下列是各任务需要恢复时的独立入口。索引的 `readIndex(key)` 返回合并后的每席记录。原始第 184–210 批、[地图训练接续](inlet-relay/README.md)和[前序实验](INLET-RALLY.md)仍可单独复核。

```powershell
node scripts/mistvale-evolution-inlet-contact-series.mjs 323
node scripts/mistvale-evolution-inlet-contact-learn.mjs 323 --follow
node scripts/mistvale-evolution-inlet-contact-forward.mjs 323 --follow
node scripts/mistvale-evolution-inlet-contact-index.mjs --follow
node scripts/mistvale-evolution-inlet-incense-matches.mjs 26
```
