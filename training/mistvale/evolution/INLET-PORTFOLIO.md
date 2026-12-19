# 旧胜局分支、补搜顺序与同阵营换图

2026 年 12 月 18 日。所有新实验都在 SEARCH 训练区进行。席位从 0 开始编号。固定原地图、初始随机状态和其他各方 V13.12，只更换一方的下令方式。按同图同席的完整指令去重，重复执行保留记录、训练权重为零。严格改善要求仍然获胜，回合与己方损失都不增加，且至少一项减少。

## 旧胜局能反复优化到什么程度

[主队列第 482 次访问](inlet/polish/d6b69ef6a1f8d20af811fb266b263464d81623a2656a0c604edb4de5c0937f66/visit-482.json)累计尝试 1,621 次，接受 356 次。259 条路线严格改善，72 条改善过多次。按路线累计减少 336 回合、损失 935。一个席位可以有多条原始路线。

- [7113 席 0 的逐令复核](inlet-fastprefix/polish/README.md)保留第 18、21 回合的掩护，第 19 回合改为推进，51 号走到 (6, 13) 后攻击 39 号。旧父局用 22 回合、损失 11。此前最好是 22 回合、损失 8。新方案同为 22 回合、损失 7。另两种执行为 23 / 13 和 24 / 17。四人图 6659 的三个方案均未超过原最佳。
- [自动回溯](inlet/polish-branches/d3add34df305f1bbc4173ed046db09981f861ef02915b325f2ca6924c1587506/plan.json)从主队列前 449 次访问中选了 40 条被后续方案超过的路线，排除上述两个手选任务。每次先固定至多三个未试过且首令不同的方案，再各自打完。只有超过这条路线后来的最佳成绩，才从新胜局继续，最多三代。排序用其他地图的历史和本轮较早结束的其他图，排除当前图的所有席位。
- [6767 席 2](inlet/polish-branches/d3add34df305f1bbc4173ed046db09981f861ef02915b325f2ca6924c1587506/visit-6.json)从 19 / 4 的父局出发。第 8 回合推进和轮换分别得到 28 / 8、20 / 5。第 14 回合推进得到 **16 / 4**，超过该路线后来的 18 / 4。系统又从新胜局尝试了三次，36 / 5、42 / 5、19 / 4 均未采纳。[全库核对](inlet-archive/branches/be7725edd64657c8b7ff7f7db85620d4159034dc84cd897b89fc3a03b843cf18/changes.json)显示另一条 early 路线已有 8 / 1，因此 16 / 4 只计为本路线改善。
- [快进原理与性能](inlet-fastprefix/README.md)说明了如何恢复各方记忆。每条分支核对切点前的指令、干预标记、观测，终局通过原生引擎逐令验证。每组首条分支和每条优于父局的分支还从开局完整重算，比较全部指令和回执。7113 最佳分支含一次验证的 CPU 时间从 4.41 秒降到 1.41 秒。计时样本只有一局。

## 没有胜法的席位如何补搜

[最新核验的未胜补录快照](inlet-archive/wave/ff1e41c038ed90440580ec10eb07d71f25611477aa738506772553005298ea76/summary.json)包含 1,197 张图、3,577 席。每张图都有至少一个席位能赢，405 张图所有席位都有胜法。仍有 1,131 席没有胜法。30,537 次尝试去重后有 23,293 条轨迹，7,949 条获胜。前 9 席补搜新增 3 席首胜，同一批图上待解数从 1,134 降到 1,131。不同快照可能多收了新地图，不能直接把两个待解总数相减当作本轮收益。[自动回溯补录](inlet-archive/branches/README.md)冻结在另一截面，单席新图也单独统计。

[未胜队列](inlet/pending-wave/0041cb4ab9422852864b5182af6068d831b709a56262e7a3e39f3f8e4ed1ce18/plan.json)以单独的训练库截面为起点，排除其他队列覆盖的地图，保留 298 张图的 410 个待解席位。先按 12 类规则轮换 36 席，优先处理不同地图，再回到同图其他席位。每席至少试两种执行，若都重复已有轨迹，继续试备用组合。首批后，跨图最近多次走法重复或持续无胜时改换组合，每三席保留一次原方案探索。所有新胜法从开局独立再打一局。

| 训练图和席位 | 已有不同走法 | 同一招募目标，两种停止条件 | 结果 |
| --- | ---: | --- | --- |
| [四方 432164 席 2](inlet/pending-wave/0041cb4ab9422852864b5182af6068d831b709a56262e7a3e39f3f8e4ed1ce18/visit-1.json) | 8 | 按前排缺口停止，按资金余量停止 | 50 回合超时，35 回合胜、损失 48 |
| [三方 432001 席 0](inlet/pending-wave/0041cb4ab9422852864b5182af6068d831b709a56262e7a3e39f3f8e4ed1ce18/visit-6.json) | 13 | 按前排缺口停止，按资金余量停止 | 23 回合负，32 回合胜、损失 33 |

[四方 432317 席 2](inlet/pending-wave/0041cb4ab9422852864b5182af6068d831b709a56262e7a3e39f3f8e4ed1ce18/visit-9.json)在两种协同集火方式下都获胜，分别为 47 / 85 与 46 / 82。

432164 的两条走法在第 5 回合建大厅，随后四回合各雇一名英雄。前 158 条指令完全相同。第 10 回合前排已有 5 人，按缺口停止的方案让原 AI 接手，另一方案预演下一笔支出后仍有 16 现金和 18 收入，直到第 12 回合又雇了三名英雄。[两条完整回放](inlet/pending-wave/0041cb4ab9422852864b5182af6068d831b709a56262e7a3e39f3f8e4ed1ce18/job-1/games)可以对照。这里无法单独分离多雇英雄、接手时机和后续指令各自的贡献。

[未触发的十个席位](inlet-dormant/README.md)另做诊断。历史 46 次干预都没有发出专属指令。9 个领主战席位的领主均在首次受击当回合阵亡，敌军能借道具连续移动 3 到 8 段。两个主动补防试验改变了站位，均未延长领主生存。即便有相邻盾兵，仍需逐方向检查能否真实屏护、是否为近战或法术、标记及连续攻击的影响。

## 相同指令预算下，如何决定再试哪一局

从 [184–200 批](inlet/portfolio-fit/d393052fa06da856713d8ff611c53110564ba1b2264d9f92fc08ca1517626226/plan.json)的 408 图、1,224 席学习，201–204 批 96 图用于校准，205–210 批 144 图、432 席用于历史回放。训练、校准、回放之间不共享地图编号和地形。这些图此前都参与过研发，后续方法参考过前面的结果。所有对照均为训练区诊断。

模型按整图分组，一半样本确定每棵树的分裂点，另一半估计叶子上的成功率与指令数。学习四个采购方案各自的效果、任意两个中至少一个有效的概率，以及每种先后顺序的预计消耗。第一个成功就停止。两方案联合成功率减去首选成功率，除以预估的额外指令数，得到补搜的优先级。已完成原局的购买和结局只给离线搜索器。出战候选在第一回合只见开局，第五回合才预演英雄与普通兵方案。

[同预算复算](inlet/portfolio-extend/d03f972e0494e38df06c6c9502457dd4139d577e8a6cab500936028f09efecf1/replay/report.json)按每席 2,400 条全局指令汇总预算，首轮做完再补搜。预算耗尽时，最后一盘的前缀扣费，未打完不计收益。每个结果来自实际对局，指令数不包含模型计算开销。

| 历史回放 | 293 个未胜席位，703,200 条指令 | 139 个原胜席位，333,600 条指令 |
| --- | ---: | ---: |
| 原排序 | 73 转胜 | 38 改善 |
| 新模型同时替换两次选择 | 63 转胜 | 43 改善 |
| 保留原方案，只改补搜排队顺序 | 79 转胜 | 43 改善 |
| 保留原首选，改补搜顺序和第二方案 | 80 转胜 | 41 改善 |

[更激进的分配方式](inlet/portfolio-extend/d03f972e0494e38df06c6c9502457dd4139d577e8a6cab500936028f09efecf1/replay/stats.json)救回 81 席，但 37 席没有轮到。当前自动比较只允许先遍历首轮的排法。首选全换的方案在不限制总预算时也落后，最多两次救回 99 席，原排序为 103 席。

[顺序与抽样检验](inlet/portfolio-sensitivity/73b49cf3824fd8c03000f2a159f40cd2cdd9841a0e11e664f98e0c0510865366/summary.json)以整张图为单位。变更第二方案的排法在原顺序多救 9 席、少救 2 席。144 个循环起点均有增长，每次多 1 至 9 席。固定人数构成、按图有放回抽样 240 次，221 次增长、9 次持平、10 次下降。旧胜局只改排队顺序时 225 次增长、6 次持平、9 次下降。拆为每 12 张图一批，补搜 5 批提升、6 批持平、1 批下降。重排和重抽都未引入新的独立地图。

[实战候选](inlet/portfolio-fit/d393052fa06da856713d8ff611c53110564ba1b2264d9f92fc08ca1517626226/replay/report.json)在历史回放中从原版 139 胜、16 超时变为 137 胜、21 超时。只在第五回合调整得 140 胜，但只改过一次选择。正式 AI 保持原样。

[每批更新](inlet/portfolio-flow/2d7ba8a946865b8246105cce325e955ca101d767c11d4fc01bb0f71e8d9818c4/closed-5.json)跟随 720 张限次图，每 12 图冻结一轮模型，结果落盘后再训练。最近 8 批至少两批增加收益并通过波动惩罚才改变排法，连续 3 批无优势则退回原排序。前 60 张图开始时已有上游记录，按回顾统计。实际自动选择的补搜与原排序打平，分别救回 27 席、改善 14 席。出战候选共 58 胜，原版 55 胜，均 13 超时。新排序在这些小批次尚未显示稳定增益。

## 补充 24 张新地图

[生成清单](inlet-ground-bank/872f9076b5948d4094ed1b7f7bd8782fcb57cb1deb02596f6f8c2a33bd0b14ad/manifest.json)按双人、三方、四方，领主战或全歼，限次或不限次，选择 12 个曾经没有胜法的训练席位。每席新建两种地形。保留阵营和出场顺序、目标席位、迷雾、规模、城镇规则、资源丰富度及最近的敌方席位。使用预留 SEARCH 批次 12014–12016，剔除已使用的种子和地形，包含此前那 48 张成对地图。

选图时计算我方领主到最近敌将之间的区域。把经过该格相对于直达距离多绕不超过 3 格的地块纳入，统计林地与丘陵占比。12 对图的差值最小为 12.0 个百分点，平均为 33.6 个百分点。只在选图阶段读取完整地形，玩家和排序器都看不到这些数据。换种子会同时改变其他地形和战斗随机过程，不能将胜负直接归因于掩护占比。

[原始对照](inlet/ground-play/74fb90671272bb587457a2138354e6e1423662dbb59d45ad7001f62b10cd44b6)中，限次采购控制器在不限次图上直接回到原版。两图各五种方案实际只有一条轨迹，已将这批结果和原脚本单独保留。修正后，[成对运行器](inlet/ground-play/0e1a588b0e44bec1a9ff4b720d9f057d40ac1a2e5fa43d2c0e794a2e7996a297/plan.json)分别学习限次和不限次地图。每一对先固定选路，再打完两张图的五种方案，原版和四种采购都做。不限次图第 2 至 9 回合可采购，按阵容补位或设资金门槛。限次图第 5 至 12 回合可采购，按阵容或余额决定何时交还原版。两种规则下的执行细节不同。

| 图与目标席 | 原版 | 干预结果 |
| --- | --- | --- |
| [432519 席 1](inlet/ground-rescue/0f4252a2eaf723bd7f6f32618c2fdd0d554555dfde584fe54cd470d86d58bc77/pair-1.json) | 第 7 回合负 | 四种采购都负。两种抢攻、两种保将协同全部第 6 回合胜，最低损失 0 |
| [432507 席 1](inlet/ground-retime/7fd9fded4b090e8cbc32c58736a0f3f44ca2ad7341e2adcc6fbaa3b69a7c3c6f/432507/closed.json) | 第 7 回合负 | 四种采购和第一轮四种战术均负。机动突击从第 6 回合提前到第 5 回合，第 7 回合胜、损失 1 |
| [432537 席 1](inlet/ground-counter/caa8109d5939caea01a6a4f480b7a041175df43966f0c5ba64f8b3cdab9159cd/summary.json) | 第 5 回合负 | 敌方先手，原采购控制器还来不及启动。经过提前突击、保将、调整时机、布防和反击，共 30 条不同轨迹，仍未获胜 |
| [432546 席 1](inlet/ground-play/0e1a588b0e44bec1a9ff4b720d9f057d40ac1a2e5fa43d2c0e794a2e7996a297/pair-2/432546/data.json) | 第 8 回合胜、损失 6 | 补普通兵第 8 回合胜、损失 4。雇英雄第 16 回合负。两种停止条件分别产生同一走法 |
| [432573 席 1](inlet/ground-play/0e1a588b0e44bec1a9ff4b720d9f057d40ac1a2e5fa43d2c0e794a2e7996a297/map-5.json) | 第 38 回合负 | 按前排缺口决策，雇英雄 26 / 13，补兵 30 / 33。按资金余量决策，分别第 28、20 回合负 |

前四张图以修正版本为准，共 70 次尝试，59 条独立轨迹。只对之前未胜的目标席位展开[成对补搜](../../../scripts/mistvale-evolution-inlet-ground-rescue.mjs)，先试两个突击和两个保护领主的执行。后续[调整时机](inlet/ground-retime/7fd9fded4b090e8cbc32c58736a0f3f44ca2ad7341e2adcc6fbaa3b69a7c3c6f/summary.json)、[短距离布防](inlet/ground-line/ceb78d1ba158ab3105589541694876705fc7a5a269537a2720a4c1455db3022d/summary.json)和按历史首次攻击敌将的时间试反击，是针对首两对图的追加实验。432537 的八种布防中最长坚持到第 13 回合，两个分支能打到敌将，但从这些分支第 6 或 7 回合改为反击，十二次都没有获胜。调时机有时足够，遇到先遣队过早阵亡的局面仍需改善接战前的位置和火力分配。

## 运行与复核

主队列、补搜、回溯、成对地图和按批训练各自保留结果，已完成的页重启时核对，尚未结束的对局不提前计分。新队列在后台低优先级运行，按已列出的任务量封存，不会自动替换正式 AI。成对补搜依赖上游，若上游提前结束，需在上游恢复后续跑。原有独立随机赛未启封，不用部分结果挑模型。[浏览器离线试用](inlet-supply-web/README.md)仍为原冻结版本。

从仓库根目录用下列命令复核当前已经封存的前缀。前四张新图的五类采购选择、三席的首轮战术、后续时机和防守追加实验均从开局重打核对。训练目录中的完整实验包含本地模型和压缩回放。

```powershell
node scripts/mistvale-evolution-inlet-archive-wave.mjs --verify ff1e41c038ed90440580ec10eb07d71f25611477aa738506772553005298ea76
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-portfolio-fit.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-portfolio-extend.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-portfolio-sensitivity.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-portfolio-flow.mjs 2 --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-pending-wave.mjs 1 --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-polish-branches.mjs 1 --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-ground-bank.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-ground-play.mjs 4 --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-ground-rescue.mjs 2 --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-ground-retime.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-ground-line.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-ground-counter.mjs --verify
```
