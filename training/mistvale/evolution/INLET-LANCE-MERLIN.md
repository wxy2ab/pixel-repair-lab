# 《雾河战记》Merlin 自主采样、搜索和训练

2026-12-19 的 SEARCH 快照。**已有模型能从自己的对局中选择新走法，再用真实终局训练。最难的一步仍是让出战模型提前认出值得换招的局面。** 37 张配对图中，连续改位最多能救回 3 张。只用预算内结果学习的玩家实际救回 1 张，丢掉 1 张原胜。保留正式 v13.12。

这里使用自动标注、对局反馈和在线学习。人仍需检查新战术的实现、补充动作、修复异常、监督独立对战和发布。模型能够调整已有方案的优先级、何时启用和持续多久。没有自动编写新算法或自动替换正式模型。历史独立评测见 [Harbor](INLET-LANCE-HARBOR.md)。Merlin 没有使用该场独立评测做训练。

## 如何自动改进同一张图

1. [收集公开局面](../../../scripts/mistvale-evolution-inlet-lance-merlin-data.mjs)。全席 Shoal 的 SEARCH 原局提供真实走法。只记录前 20 回合可建模的地表移动。预测时使用行动者当时的受限视野和上次本方回合开始看到的位置。结算后才把后续攻击、被攻击、移出场和再次移动转成训练标签。同一局的多个移动有关联。
2. [滚动训练](../../../scripts/mistvale-evolution-inlet-lance-merlin-school.mjs)。先用 36 张图拟合、12 张图挑选轮次。此后每次先预测下一批 24 张完整地图，评分后再纳入训练。相同地图的全部席位留在同一批。保留首版模型作冻结对照。
3. [实际分支](../../../scripts/mistvale-evolution-inlet-lance-merlin-arena.mjs)。按人数、胜利条件、城镇行动限制轮换一席。地图、席位、开局和战斗随机数相同，其他席仍为 Shoal。第 3 至 20 回合在有合法替代走法时，尝试一次偏保护、一次偏进攻、连续最多四次改位。同一落点的一次性方案复用同局。改位后按当前棋盘重算本回合剩余行动。
4. [补齐中途停止的终局](../../../scripts/mistvale-evolution-inlet-lance-merlin-depth.mjs)。取连续改位分支，另试第二次、第三次改位后就停。每一对轨迹必须直到下一次改位才首次不同。实际只出现两次机会时，不假定还有第三次。
5. [限额训练](../../../scripts/mistvale-evolution-inlet-lance-merlin-budget.mjs)。先封存首次机会的选择和搜索顺序。玩家只用先前学到的权重和当下公开特征决定这局最多调整几次。搜索器还能看到已完成原局的结局与长度。单图指令上限为原局两倍，超出部分不能教给玩家。只按消耗扣费。首选连续三次没有改进时轮转探索。整个过程基于已实跑的分支库模拟预算，生成分支库另耗计算量。
6. [模型更新](../../../scripts/mistvale-evolution-inlet-lance-merlin-budget-learn.mjs)。已支付且跑完的结果同时用于学习搜索优先级和出战决策。若一次最多四步的方案到第二步后结束且再无机会，两个以上的上限都得到相同证据，每档每图只计一次。反过来，恰好付费跑完两次调整，不能假定之后没有新机会。出战模型保留不换招的选项。所有历史样本与失败版本按源代码版本独立保留。

胜负排在首位，超时算未胜。已有胜局要求回合、参战席损失均不增加，其中至少一项下降。每图首次改进与随后继续改进分开统计。搜索器从一次完成的原局重新尝试走法，玩家在新对局中没有读终局的权限。

## 同图多次调整的结果

[37 张图的原分支](inlet/lance-merlin-arena/ae05042a11e0a1914978c35c3646c14374cf6ffb9a83db48105831150c14fb13/closed-84.json)和[中途停止结果](inlet/lance-merlin-depth/6570fff52aa6d9b1ec9c5cb794543ce132f0efe9e50932b9a80cdea885d68d8a/closed-84.json)覆盖 468048 至 468084。32 张发生改位，实跑 72 个基础分支和 42 个中间终局。另有 4 张图在中间终局严格超过原方案及此前的全部候选。这 4 张没有新增翻盘。

每格依次为胜负、回合数和参战席损失。列名为允许改位的次数。表内用到的调整均从同一局面开始，停止后继续让 AI 打完。

| 地图 | 原局 | 一次 | 两次 | 三次 | 四次 |
| --- | --- | --- | --- | --- | --- |
| [468048](inlet/lance-merlin-depth/6570fff52aa6d9b1ec9c5cb794543ce132f0efe9e50932b9a80cdea885d68d8a/closed-48.json) | 胜 30 / 38 | 超时 40 / 69 | 胜 27 / 28 | 胜 33 / 43 | 胜 31 / 37 |
| [468050](inlet/lance-merlin-depth/6570fff52aa6d9b1ec9c5cb794543ce132f0efe9e50932b9a80cdea885d68d8a/closed-50.json) | 胜 44 / 74 | 负 41 / 97 | 胜 34 / 56 | 胜 31 / 45 | 胜 33 / 50 |
| [468076](inlet/lance-merlin-depth/6570fff52aa6d9b1ec9c5cb794543ce132f0efe9e50932b9a80cdea885d68d8a/closed-76.json) | 超时 45 / 73 | 超时 45 / 63 | 负 41 / 85 | 胜 38 / 54 | 无新机会 |
| [468080](inlet/lance-merlin-depth/6570fff52aa6d9b1ec9c5cb794543ce132f0efe9e50932b9a80cdea885d68d8a/closed-80.json) | 负 9 / 2 | 负 12 / 5 | 胜 10 / 1 | 无新机会 | 无新机会 |

在 [468080 的指令](inlet/lance-merlin-arena/ae05042a11e0a1914978c35c3646c14374cf6ffb9a83db48105831150c14fb13/closed-80.json)里，18 号单位在第 8、9 回合连续改位。只尝试一次会错过这张图。直接在所有有机会的图上使用连续改位，37 张从 16 胜变为 15 胜，翻回 3 张、丢掉 4 张原胜。原先的自动选择过于保守，37 张均沿用原局。

### 同样的预算上限，怎样选择先搜哪条路线

[限额结果](inlet/lance-merlin-budget/0b2065f6e59d085bce49da0116542b7ab843a961ccb4c5f5ddf7cc85c006b491/closed-84.json)的三组各有 98,850 条指令可用。这里比较连续改位次数。前两组是固定顺序。第三组根据已支付的历史结果动态排序。实际消耗会因同一轨迹复用、机会不足、提前耗尽而不同。

| 次数顺序 | 实际消耗 | 完整分支 | 截断 | 改进图 | 其中翻盘 | 额外连续改进 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 从 1 到 4 | 89,565 | 49 | 28 | 6 | 1 | 0 |
| 从 4 到 1 | 84,797 | 47 | 25 | 10 | 3 | 2 |
| 学习排序 | 84,799 | 45 | 26 | 8 | 2 | 2 |

学习排序超过从短到长，也落后于从长到短。另一个实验在保护、推进、连续三个方案间排序，使用完整分支库学习，等上限诊断中改进图从固定顺序的 8 张增至 11 张。两个实验的策略、学到的分支和费用不同。

[限额训练的出战模型](../../../scripts/mistvale-evolution-inlet-lance-merlin-student.mjs)在 16 张图换招，严格改进 4 张。它把 [468082](inlet/lance-merlin-budget/0b2065f6e59d085bce49da0116542b7ab843a961ccb4c5f5ddf7cc85c006b491/closed-82.json) 的 61 回合败局变成 56 回合胜局，损失从 112 降至 38。也把 [468061](inlet/lance-merlin-budget/0b2065f6e59d085bce49da0116542b7ab843a961ccb4c5f5ddf7cc85c006b491/closed-61.json) 的 26 回合胜局打成了 30 回合败局。两局均用之前的模型从第一回合重新运行并核对全部指令哈希。合计仍为 16 胜。这些地图已经用于研究与检查实现，不能据此推算独立随机图胜率。

## 地图、接战和路径成本

[局面编码](../../../scripts/mistvale-evolution-inlet-lance-merlin-field.mjs)有 73 个输入，覆盖可见地形、攻防、正负状态、友军位置、兵种、治疗、敌方距离和接近趋势。[路径输入](../../../scripts/mistvale-evolution-inlet-lance-merlin-cost-view.mjs)再加 24 项，包括合法路径的移动代价、剩余行动力、占领和据点止步、拾取及补充移动力的可能性。特征是局部汇总，不包含完整的未来棋盘。装备、光环与技能的部分影响按移动前实际状态估算。接战方向按射程、移动力和敌方最近可见位移估计，地形绕行与敌方选择仍有误差。

[首版网络结果](inlet/lance-merlin-school/124c7fb11eb09163a94723b76ae8f3570e07312543100a43629ba84e7b47de25/through-144.json)和[联合模型结果](inlet/lance-merlin-cadence/4303b226195ab22a925c4955ccc917203099d0ab841f2e18c3368dd24152a209/through-144.json)。前 144 张原局产生 38,654 个移动样本，前 48 张用于起步。下表统计其后 96 张、24,800 次移动，报告概率均方误差，越小越好。距离参考还使用直接威胁、能否移动后接近、血量、能否攻击及敌人可见性。一次移动可能紧接着另一次移动。[联合模型](../../../scripts/mistvale-evolution-inlet-lance-merlin-joint.mjs)将本回合行动拆成五类互斥路径，再分别预测移出场时间及后续接战。

| 事件 | 距离参考 | 首版滚动 | 联合模型 | 联合加路径 |
| --- | ---: | ---: | ---: | ---: |
| 下次己方行动前被攻击 | 0.121710 | 0.100653 | 0.100356 | 0.098802 |
| 本回合发出攻击指令 | 0.045795 | 0.039862 | 0.039131 | 0.037566 |
| 下次己方行动前移出场 | 0.114048 | 0.092115 | 0.093504 | 0.092320 |
| 三回合内移出场 | 0.210454 | 0.172473 | 0.174077 | 0.175429 |
| 三回合内接战 | 0.157584 | 0.118869 | 0.118640 | 0.120064 |
| 五回合内接战 | 0.122786 | 0.084601 | 0.083464 | 0.084038 |
| 本回合再次移动 | — | — | 0.104901 | 0.083139 |

同一单位在时间窗内发出或受到普通攻击指令就算接战，不保证命中。移出场包括阵营战败时一起消失的单位。按物理席位轮转计时，终局结束观察。首版各项独立预测，666 次存在超过 0.05 的事件概率矛盾，联合模型降至 0。加路径后再次移动的误差下降约 21%，三回合内移出场与接战的预测略差。用于初筛的 11,896 次移动中，当回合发出攻击的 657 次里有 630 次先再次移动。这个筛选集合比最终允许改位的集合更宽。

前 144 张的标签分布曾用于设计第二版。此后批次另列在 `future`，每批都先预测再训练。上述精度改善不能直接换算为胜率。地形、协同和伤亡的换算权重仍有人工设定部分。

## 先输出，再让盾兵上前

[三种执行方式](../../../scripts/mistvale-evolution-inlet-lance-merlin-company-run.mjs)分别为只改原单位落点、主动调盾、优先调盾否则改位。最多改两个回合，不替换普通攻击指令。[调盾器](../../../scripts/mistvale-evolution-inlet-lance-merlin-escort.mjs)以可见敌方非魔法攻击方向为依据，从至多两个友方前排、四个合法落点中选择。区分当前射线与预计一至两轮内可能接近的方向。只要盾兵与后排各有合适的行动顺序，就不要求后排打完还能移动。

[首批 11 图](inlet/lance-merlin-company/ab3f50f035f2477a29fa2999039a345b79ac27cedf130bd34ca737e69ce4bdb2/closed-58.json)完成 33 个分支、43,953 条指令。原局 6 胜，三种执行方式各 5 胜，各丢一局。完全相同的对局去重后有 9 次调盾，全部针对预计接战方向。4 次保持至下一位对手首令前。4 次盾兵又移动，2 次被保护者又移动，二者有重叠。[468056](inlet/lance-merlin-company/ab3f50f035f2477a29fa2999039a345b79ac27cedf130bd34ca737e69ce4bdb2/closed-56.json) 的 46 号盾兵保护 1 号单位，在两个实际交锋中提供掩护，一次只有它能挡，最终仍输。

[留守实验](inlet/lance-merlin-hold/d1c800c5cd615d13385937bf3100892ab7d1081a1e1d9843ec80ca0bd43b7422/closed-58.json)等到同一盾兵再次接到移动指令时才尝试保留位置，照常允许攻击，移动补充指令按真实棋盘核对。只需要补打 3 张图。盾兵再次移动从 4 次降到 0，保持从 4/9 升至 7/9。实际触发掩护仍为两次。普通补位 5 胜，留守 6 胜，与最初 Shoal 的 6 胜持平。

- [468051](inlet/lance-merlin-hold/d1c800c5cd615d13385937bf3100892ab7d1081a1e1d9843ec80ca0bd43b7422/closed-51.json) 原局胜 29 / 37，普通补位胜 27 / 34，留守胜 33 / 52。即使保持了两次，代价也过高。
- [468057](inlet/lance-merlin-hold/d1c800c5cd615d13385937bf3100892ab7d1081a1e1d9843ec80ca0bd43b7422/closed-57.json) 原局胜 40 / 58，普通补位超时 47 / 96，留守胜 25 / 23。留守修复了普通补位丢掉的原胜，也改善了原局。这里没有发生实际挡箭，收益可能来自后续部队走位或行动顺序。
- [468058](inlet/lance-merlin-hold/d1c800c5cd615d13385937bf3100892ab7d1081a1e1d9843ec80ca0bd43b7422/closed-58.json) 三种均未取胜。继续检查被保护者是否会离开、留守会不会错失输出，并保留主动移动的方案。

## 扩展样本复查

截至 12 时 35 分，下列结果包含前面的样本，不能与前表相加。

- [43 张原分支](inlet/lance-merlin-arena/ae05042a11e0a1914978c35c3646c14374cf6ffb9a83db48105831150c14fb13/closed-90.json)中有 37 张触发改位。固定搜索顺序改进 8 张，完整分支学习排序改进 12 张。两者在模拟上限内各用 98,504 条指令。[中途停止](inlet/lance-merlin-depth/6570fff52aa6d9b1ec9c5cb794543ce132f0efe9e50932b9a80cdea885d68d8a/closed-90.json)另补 50 个终局，5 张找到比此前所有候选都好的走法，没有新增翻盘。
- [43 张限额训练](inlet/lance-merlin-budget/0b2065f6e59d085bce49da0116542b7ab843a961ccb4c5f5ddf7cc85c006b491/closed-90.json)中，从短到长、从长到短、学习排序分别改进 7、11、10 张，分别救回 1、3、2 张。共同上限 116,344 条指令，分别消耗 105,047、99,808、99,810 条。出战玩家在 21 张换招，5 张严格改善，其中 1 张翻盘。同时丢了 1 局原胜，与 Shoal 均为 19 胜。
- [15 张编队对照](inlet/lance-merlin-company/ab3f50f035f2477a29fa2999039a345b79ac27cedf130bd34ca737e69ce4bdb2/closed-62.json)中 Shoal 8 胜，只改位、只补盾和混合均 6 胜，自动启用 7 胜。[留守](inlet/lance-merlin-hold/d1c800c5cd615d13385937bf3100892ab7d1081a1e1d9843ec80ca0bd43b7422/closed-62.json)在这 15 张中相对只补盾改变 5 局，7 胜。补位保持从 6/14 提升到 12/14，实际掩护交锋仍为 2 次。改善编队保持没有带来超过 Shoal 的胜率。

## 复核、监控和离线运行

[四条训练链的健康报告](../../../scripts/mistvale-evolution-inlet-lance-merlin-report.mjs)检查训练、改位、深度、路径模型，区分上游等待、可用输入积压和异常停滞。[补位复盘](../../../scripts/mistvale-evolution-inlet-lance-merlin-company-report.mjs)逐图验证模型、搜索顺序、终局和掩护事件。限额训练与留守有各自的校验命令。以下命令在项目根目录运行，编号上限不含该编号。

```powershell
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-lance-merlin-report.mjs
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-lance-merlin-budget.mjs --replay 83
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-lance-merlin-company-report.mjs --until 59 --rows
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-lance-merlin-hold-run.mjs --replay 59
```

七个跟随任务分别使用 `school`、`cadence`、`arena`、`depth`、`budget`、`company-run`、`hold-run` 的脚本和 `--follow 360`。已完成任务用封存记录续算。每张图或每批训练保存模型、输入来源和累计摘要。当前版本按各模块导出的目录读取。已保留负零比较异常、同一单位保护自己的空位、初次就位就被拦截三次调试期间的旧目录。旧结果不混入现版本。另有[较早的搜索深度实验续算记录](INLET-LANCE-DEPTH-CONTINUATION.md)。

[离线体验](inlet-lance-merlin-web/3fa8652e0878b1d461aae0f83bc454e59b05018704474dbd3c0afe11ad20c480/Mistvale-Lance-Merlin.html)使用前 48 张训练出的首版连续改位模型。[离线 Chromium 复核](inlet-lance-merlin-web/3fa8652e0878b1d461aae0f83bc454e59b05018704474dbd3c0afe11ad20c480/check-b8dc73c6546b3092f4d4b34f6b85c1ee8b2e1a837997f12734f45f215437578a.json)在双人、三人、四人各一张训练图上完成 4,661 条指令，包含 12 次改位，与原生运行一致。此包未加入后续的限额玩家、路径模型或盾兵留守。
