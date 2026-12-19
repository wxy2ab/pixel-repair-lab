# 先判断来向，再比较接战位置

**同一敌军的作战方向比具体攻击顺序稳定。当前模型能利用部分方向信息，尚未证明职责和意图评分能明显提升搜索效率。** 在两批前推复盘中，新排序都比原排序多救回 2 张全席未胜图。只去掉排序中的意图特征，翻胜数没有改变。保留远处多方向预案，在可见接战区再评估具体走法。

[离线实验版与操作说明](tempo-browser/0bed0dd28028b0d326f30e74ea0274bed3d0cfb700f7de18057ad9f60dadc127/README.md) · [逐席胜法](tempo/index/087d711685ab109c36d74d970079ffd9d41c706873ade3afbb1afc49c2ce0018/rows.json) · [对手行动稳定性](tempo-direction/README.md) · [搜索对照](tempo/forward/ed176f5e9e7e5f2051e438050b0ffce4fcd845c288c515d4038b83d02259f0f8/summary.json) · [经济分支](tempo/vault/a228b7d6b957b9af0b241c9f2f56d4a71da9a31dad7f9e85660f71246a05c573/summary.json) · [固定难局](tempo-hard/README.md) · [上轮结果](SENTRY.md)

## 两个不同的问题

**我方调整站位后，敌方意图会不会变？** 在同图、同席、同随机流的两条线中，只改第一次前沿集结决策，从相同公开观察出发，让所有 AI 继续打。沿用四个敌方行动轮的定义。两名以上不同单位打我方算施压。否则两名以上打别家算转向第三方，单人打我方算试探，其余算安静。攻击未命中也计数。一次部署可以对应多个敌方阵营。

| 相同敌方在两条路上都发起过攻击 | V13.12，10、11、13 批 | Shared，14 批 |
| --- | ---: | ---: |
| 四轮内意图类别相同 | 118/124 | 39/43 |
| 四轮内全部攻击指令及顺序相同 | 35/124 | 21/43 |
| 两条路都打到我方，意图类别相同 | 76/79 | 22/24 |
| 两条路都打到我方，首条打我方的攻击完全相同 | 34/79 | 14/24 |
| 包含只在一条路出手的敌方，意图类别相同 | 119/145 | 40/46 |

只比较攻击和攻击技能。完全一致要求轮次、阵营、双方单位、坐标、层和具体攻击指令相同。两条路上都没出手的敌军没有放入上述分母。稳定性本身不能推出事前判断的准确率。[原生复放记录](tempo-direction/fa3a622a0a450a85ff0d272b50dba191372fe05db5cdfa9a8d7ef0a9c087d528/11352597ea58aee5f88cf980838066922fa3782789beeebed5063e8e640052dd.json)

**出手前，能否看懂主要敌军的意图？** 取部署时公开信息判定的主方向，对该阵营比较冻结模型的四类概率和真实行为。对照仅在 10、11 批按对局人数及部署方案统计四类频率，每类加 1。表中左、右两个数分别对应原部署和改变部署，同一时点只预测一次。各列中两条线不能当两份独立样本。这里只测已有集结机会，覆盖不到其它局面。

| 事前判断 | 第 13 批 V13.12，58 个时点 | 第 14 批 Shared，56 个时点 |
| --- | ---: | ---: |
| 对照猜对意图次数 | 31 / 26 | 36 / 34 |
| 冻结模型猜对意图次数 | 34 / 30 | 39 / 37 |
| 对照施压概率的均方误差 | 0.226 / 0.261 | 0.173 / 0.185 |
| 冻结模型施压概率的均方误差 | 0.199 / 0.230 | 0.165 / 0.173 |
| 对照区分施压与其他行为的 AUC | 0.619 / 0.582 | 0.653 / 0.617 |
| 冻结模型 AUC | 0.715 / 0.697 | 0.599 / 0.626 |

模型在这几组的分类命中、施压概率平均误差有所改善。Shared 原部署上的施压排序反而低于对照。第 13 批模型预计约 16 次施压，改部署后实际有 23 次。对手和地图同时变化，不能把差异全部归因于对手。下一步要同时考虑我方部署如何改变敌方接战机会。[逐时点概率与标签](tempo/pressure/135a1443845c1ec2c8b2ce50642b56c66989c3e556d68c6a47538ade9bf91ab9/rows.json) · [结果与排序复查](tempo/pressure/135a1443845c1ec2c8b2ce50642b56c66989c3e556d68c6a47538ade9bf91ab9/summary.json)

## 哪些信息对搜索有用

[实验计划](tempo/plans/c70fe13244b8c4b8855b9d2b5397c38bfb37ce7f67997af510d9a8cc948e835d/plan.json)先确定 12、8、9、10、11 批为初始数据，再按 13、14、15、16 顺序做前推复盘。第 13 批的对局采集与编写程序有重叠，运行排序前已能看到部分汇总。这里报告训练回放，不作为独立开发评测。第 14 批改为 Shared 对手。

每批 36 张地形，双人、三人、四人各 12 张，轮换 108 席。原局均采用分阶段策略。只把回合结束时赢下的完整对局计作胜利，超时不能获胜。主预算为每批救败、改善胜局各 25,000 条指令，包含各方从开局执行的公共前缀。余额不足时扣到零，不返回终局标签。取得首胜后可降低其它座次优先级。对已经赢过的座次，只有更快获胜、或同轮获胜且损失更低才替换。

1. [实战决策](../../../scripts/mistvale-evolution-tempo-signals.mjs)只看对应决策点的公开特征。按地图人数、职责、周围能到场的队友、地形和局部战斗风险估计原局胜率、败转胜与胜转败的条件概率。原局胜率用之前所有有机会的父局计算。干预效果只用实际尝试过的分支估计。不同打法家族分开复盘，不能把各自的收益相加。
2. [复盘搜索](../../../scripts/mistvale-evolution-tempo-search.mjs)另可使用原局结果、同图其他座次原局胜负、改令时距原局终点的时间、历史成功率和指令开销。首次救图按预估收益和花费排队，已失败的近似走法降权，所有候选仍可重试。开局过快崩盘时，改变部署往往来不及，接战动作有不同的统计。前五批里，原局落败且集结后不足十轮就结束的 24 个方案均未翻胜。
3. [学习循环](../../../scripts/mistvale-evolution-tempo-cycle.mjs)每轮先封存上轮模型，再回放下一批。新模型只根据自己在两份主预算内买到的完整分支更新。对照组包括不更新、获得全部旧标签、去地图信息、去公开战术信息，以及旧搜索器。分开保存各自的选择、花费与胜局。归档中的后验结果只用于审计、上限和对照。

每格依次为救回的全席未胜图数及新增获胜座次数。原排序使用旧系统在当批开始前选定的队列。

| 25,000 条救败预算 | 第 13 批 V13.12 | 第 14 批 Shared |
| --- | ---: | ---: |
| 原局全席未胜图 | 8 | 7 |
| 用尽现有候选能救回的上限 | 5 / 19 | 3 / 21 |
| 原排序 | 1 / 5 | 1 / 3 |
| 按历史成功数与开销之比排序 | 2 / 7 | 1 / 3 |
| 新排序 | **3 / 3** | **3 / 5** |
| 新排序去掉同图其它座次信息 | 2 / 3 | 2 / 4 |
| 新排序去掉公开战术评分 | 3 / 3 | 3 / 6 |
| 新排序冻结前五批参数 | 3 / 3 | 3 / 5 |
| 新排序读取之前全部分支训练 | 3 / 3 | 3 / 5 |

[各预算完整结果](tempo/forward/ed176f5e9e7e5f2051e438050b0ffce4fcd845c288c515d4038b83d02259f0f8/blocks.json)包含 10,000 和 50,000 条指令的对照。改善旧胜局的单独预算下，新排序改善 4、5 席，原排序改善 6、4 席。第 13 批救图优先损失总翻胜数后，又加入[分段分配预算](../../../scripts/mistvale-evolution-tempo-balance.mjs)，在第 14 批救 2 图、翻 4 席，还没有理由替代主队列。

**实现诊断。** 去掉公开战术评分仍保留原始候选生成，它本来就用了角色和意图。另做一次同模型、同候选对照，只去掉集结评分里明确表示方向、分兵和方向与支援组合的统计。25,000 条预算内的尝试分别有 11/12 和 16/16 相同，两个预算尾部都含打不完的路线。两批救图与翻胜均未改变。这个结果说明评分对候选选择影响太小，不能据此排除意图对生成候选有用。仅看实战中是否采纳集结，完整模型分别 36、36 胜，去掉这些显式意图特征后 36、35 胜。

[新的部署分支](../../../scripts/mistvale-evolution-tempo-reserve.mjs)把意图用于生成不同落点。沿用原先获准布防的角色，在没有实际射击接触的条件下，比较前出拦截和保留机动支援两种方案。集火压力集中且高于转向第三方的倾向时，优先前出。多路威胁或方向不清时，比较从当前位置支援两条通道的代价。地形移动成本、治疗与前排距离、当前暴露和射程都参与选位。用最多四个后续移动轮的行程估计，不展开敌方四轮指令树。仅在两种落点不同的第一次机会改一条指令，随后回到原控制器。[成对运行器](../../../scripts/mistvale-evolution-tempo-lanes.mjs)逐条核对前缀，连同原部署都保留。


**首组出现退步。** [第 12 批前 12 席](tempo/lanes/eaec40777932cf9a7d819e259333c00bfef449f27a205afe41065b9b474af5f8/12/12/rows.json)只用于排查，包含 4 张完整地图和下一张图的 1 个座次。11 个位置有不同选择，意图规则选了 10 次预备支援、1 次拦截。原部署 4 胜，固定拦截 4 胜，固定预备支援 2 胜，意图规则 2 胜，三条线合起来能赢 5 席，没有给旧档增加首胜。433 图 2 号席的诱敌单位前出才翻胜，434 图 0 号席前出能保胜，435 图 1 号席两条新线都败。把低置信度一律解释为应该留守，会削弱本应机动的单位。

[后续选择器](../../../scripts/mistvale-evolution-tempo-respond.mjs)允许保持原部署，按职责、支援和通道到达时间统计各改法相对原局的净胜负变化。每 12 席封存一次，下一组先用上一轮参数选择。只把完成全席轮换的地图放进更新。首组用于初始化，新的选择结果从第 13 席开始计分。此实验消费已完成的配对路线，未接入正式 AI。

## 同一局换一次经济决策

原有的[双人局策略回顾](tempo-duel/README.md)显示第 5 轮从建厅切换到优先补远程时，很多败局能翻胜。248 个案例中原胜局只有 10 个，直接用翻胜数会高估实战效果。为减少这种选择偏差，本轮用六批完整的双人训练图重新测试，保持同一个对手 V13.12。

在第 5 轮第一次要建大厅时，检查当前合法的优先补兵命令。如果当下能直接招射程至少 3 的普通兵，就先招这一名，然后按剩余资源让原控制器重算。没有机会的座次保留原结果。首条分歧之前，双方指令必须完全相同。翻胜、丢胜和刷新纪录都从开局再打一遍。额外对照让该单位所属一方延续优先远射策略，到下一次常规选策略的时机为止，期间不禁止任何合法动作。

| 配对范围 | 原打法 | 先招一名后重算 | 持续补兵，推迟建厅 |
| --- | ---: | ---: | ---: |
| 12、8、9 批全部 72 席 | 41 | 43 | 另测实际改令的 21 席 |
| 上述实际改令的 21 席 | 12 | 14 | 11 |
| 六批全部 144 席 | 79 | 78 | 未跑全 |

- [三路对照](tempo/vault/304ffa6058a2b22a47b8983244aa9eaa0ae3744236dbf17305d199687c2329f5/samples.json)中，三条路取最好有 17/21 席能赢。分别有 1、2、1 席只有其中一条路线能赢。这个上限需要事后知道各路结果。后两条方案的差异包含持续招兵、雇佣和其他经济决策，不能单独归因于建造时间。
- [完整双人对照](tempo/vault/a228b7d6b957b9af0b241c9f2f56d4a71da9a31dad7f9e85660f71246a05c573/samples.json)中有 79 席原来第 5 轮会建大厅，41 席实际改令，全部在同轮补建。改令的 41 席从当轮全部雇英雄降到 4 席雇英雄。先招一名共翻胜 5 席、丢胜 6 席。它可以提供新的搜索候选，不作为默认选择。
- **318 图 1 号席**的首个改变是第 46 条指令，编号从 0 计为 45。[实付流水](tempo/prices/ca67ff10f5a8cd9847606b6c590806a4b4dd00f825927944cce773bc88c1d974/rows.json)显示建厅扣 2 木、2 石，不扣金币。原线建厅后雇 Bran 花 13 金、2 木、1 金属，剩 3 金。新方案在持有 16 金时先用 14 金招弓手，建厅后仍有 2 金，次轮再雇 Redon。21 个对照的招募报价全部与实付相同。原局第 43 轮败，损失 82 人，新线第 34 轮胜，损失 18 人。继续补兵到第 10 轮才建厅的路线却输掉这局。[两种招募记录](tempo/economy/640ac0a5f9ad62bb38486dce587a0fa0e8130aba4b4010f5ecfe881894266011/8/2/rows.json) · [延后建造](tempo/economy/640ac0a5f9ad62bb38486dce587a0fa0e8130aba4b4010f5ecfe881894266011/delay/e8c06e1393857a297d19ad9aef144b1a81e68c31847f10f88242ae92c373c6d1/rows.json)
- **453 图**的 0 号席靠同轮招兵加建厅翻胜，1 号席同样改动由胜转败。两席改成延至第 11 轮建厅都失败。**450 图 1 号席**却只在延至第 10 轮建厅的对照中获胜。[完整对照](tempo/economy/640ac0a5f9ad62bb38486dce587a0fa0e8130aba4b4010f5ecfe881894266011/delay/b48abc291bf56058c896a5ee28bfd8feeb22e699dbec20356ca0333f98152560/rows.json)

## 可复查的进度

- [固定胜法索引](tempo/index/087d711685ab109c36d74d970079ffd9d41c706873ade3afbb1afc49c2ce0018/summary.json)以重复搜索第 300 次及前三批经济对照为界。216 张图都至少有一席能赢，68 张图所有座次都有胜法，425/648 席有胜法，仍有 **223 席没赢过**。其中 [424 席](sentry/atlas/e4fb12ae1337700038bbf87999a4047d57af96939856dc31e9b69daddeec4f82/summary.json)来自已有档案、前 300 次重试和三批射击配合，经济分支独增 318 图 1 号席。429 图 1 号席第一轮没解决，第二轮主动施压在第 9 轮获胜。后续批次、其它对手、固定难局分别存档，不把各档数字相加。索引只回答历史上能否找到胜法，不能用作在线胜率。
- [固定难局](tempo-hard/README.md)保持 1,012/1,024。针对 4 席尝试 24 场，23 条有效分支没有新增胜局。2-80 补了 12 名前排，面对 43 次物理远射没有一次触发掩护。改打强敌或近敌可改变敌方发展和存活时长，仍未赢。更换圣堂路线要提前买金属并放弃补动。即便第 17 轮给领主回血 20，仍没活到第 18 轮。一次直接改升级因资源不足沿用母局，旧脚本尾部断言失败，独立复放已核实零分歧，未计入有效分支。
- [共享前缀实验](tempo-speed/2efa065f958e8c2c84cc83bcaaed8ed16789885b58e31e3116962254aeccbc44/说明.md)保留双方控制器记忆和未执行队列。4 对选定样例两轮交替计时约省 28.6%。[完整 54 对](tempo-speed/prefix/44b40aa090317ee449b96808200deb8790978cd4c6f3879d36567dcd21089671/说明.md)的 31.6% 是可少执行的指令占比，实际速度仍取决于分歧位置。当前仅支持固定 Shared 对手的单席训练，未给搜索预算打折。
- [离线实验版](tempo-browser/0bed0dd28028b0d326f30e74ea0274bed3d0cfb700f7de18057ad9f60dadc127/Mistvale-Tempo.html)封存于第 13 批学习之后，只装入公开意图模型及射击、护卫两类统计。第 13、14 批原分阶段策略分别获胜 36、34 席。按各批之前的模型决定是否修改首次射击，分别获胜 40、36 席，始终联合行动则有 42、38 席。第 13 批用来更新导出的模型，第 14 批才是这一版的后续检验。两份 HTML 在断网 Chromium 中分别核对相同的 1,155 条指令，无雾 1,021 条，迷雾 134 条只到交还基础 AI 之前。[核验明细](tempo-browser/0bed0dd28028b0d326f30e74ea0274bed3d0cfb700f7de18057ad9f60dadc127/browser-021e60ea5472591c8a7ba3d8bfde51a0406bc582cdab6d10189614134fde4235.json)
- 目前没有足够证据把实验模型换成正式 AI。未用这些训练回放推算对最强对手的独立随机图胜率，未做相对人类高手的结论。先前启动的大规模复测对应上一轮候选，单列报告。

## 复查和续跑

在仓库根目录用原生 Node 运行。数据缓存可以用上游已封存训练批次重建并核对。下列命令分别复查双模型更新、预算对照、预测误差、经济行动、胜法归档和离线导出。

```powershell
node --test --test-concurrency=1 "tests/mistvale-evolution-tempo-*.test.mjs" "tests/mistvale-evolution-sentry-*.test.mjs"
node scripts/mistvale-evolution-tempo-plan.mjs --verify
node scripts/mistvale-evolution-tempo-data.mjs --count 7 --verify
node scripts/mistvale-evolution-tempo-cycle.mjs --count 7 --verify
node scripts/mistvale-evolution-tempo-retrain.mjs --count 7 --verify
node scripts/mistvale-evolution-tempo-report.mjs --count 7 --verify
node scripts/mistvale-evolution-tempo-pressure.mjs --verify
node scripts/mistvale-evolution-tempo-economy.mjs --count 6 --verify
foreach ($i in @(12, 8, 9)) { node scripts/mistvale-evolution-tempo-delay.mjs --index $i --verify }
node scripts/mistvale-evolution-tempo-vault.mjs --count 6 --verify
node scripts/mistvale-evolution-sentry-atlas.mjs --count 3 --through 300 --verify
node scripts/mistvale-evolution-tempo-prices.mjs --verify
node scripts/mistvale-evolution-tempo-index.mjs --verify
node scripts/mistvale-evolution-tempo-lanes.mjs --count 1 --limit 12 --verify
node scripts/mistvale-evolution-tempo-respond.mjs --through 12 --verify
node scripts/mistvale-evolution-tempo-port-browser.mjs --verify
```

下列任务均有界。按依赖顺序分别运行，正在运行时无需重复启动。搜索器等待 Sentry 原生复验封存，后续两项分别等待上游模型和分预算复查结果。第 15、16 批继续检验对手变化后的选择。经济分支先完成六批双人局，再按三人和四人依次扩展。部署试验按 12 席为单位保留结果。

```powershell
node scripts/mistvale-evolution-tempo-cycle.mjs --count 9 --follow
node scripts/mistvale-evolution-tempo-retrain.mjs --count 9 --follow
node scripts/mistvale-evolution-tempo-report.mjs --count 9 --follow
node scripts/mistvale-evolution-tempo-economy.mjs --count 18
node scripts/mistvale-evolution-tempo-vault.mjs --count 18 --follow
node scripts/mistvale-evolution-tempo-lanes.mjs --count 1
node scripts/mistvale-evolution-tempo-respond.mjs --through 108 --follow
```
