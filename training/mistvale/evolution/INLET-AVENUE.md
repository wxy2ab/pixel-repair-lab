# 旧胜局复搜和接战意图的实测

2026 年 12 月 18 日。以下数字仅来自 SEARCH 训练库。席位编号从 0 起。同图同席固定初始状态及对手 V13.12。一次复搜可以尝试多条路线，实时出战只能选一条。各队列可能覆盖同一局，请分别看数字。

## 进度和范围

在仓库根目录运行下面的只读命令，查看最近封页、进程锁、接战误差和未解清单。它不会打开独立对战的结果。输出中的 `count` 按队列分别表示访问次数、地图数、完整的 12 图批次数或索引增补次数。长任务在机器和进程存活时持续工作，各有已登记的终点。

```powershell
node scripts/mistvale-evolution-inlet-avenue-status.mjs
```

- [旧胜局主队列截至第 518 次访问](inlet/polish/d6b69ef6a1f8d20af811fb266b263464d81623a2656a0c604edb4de5c0937f66/visit-518.json)尝试 1,735 次，接受 379 次，276 条原路线有严格改进，其中 77 条改进超过一次。严格改进指继续获胜，回合数和己方损失都没有增加，且至少一项减少。按每条原路线的最佳成绩累计少用 351 回合、少损失 995 个单位。
- [旧父局回溯](inlet/polish-branches/d3add34df305f1bbc4173ed046db09981f861ef02915b325f2ca6924c1587506/visit-30.json)处理 30 条路线的 114 次分支，6 条再次超过后来最佳成绩。[未胜席位补搜](inlet/pending-wave/0041cb4ab9422852864b5182af6068d831b709a56262e7a3e39f3f8e4ed1ce18/visit-44.json)已访问 44 席，122 次尝试救回 6 席。保留所有执行，重复轨迹不能当成额外样本。
- [广覆盖新图截至第 99 张](inlet/variety/07bb9bea9c3973cd3d12dfb277e82bef8cc7b6458ba53d017a187b72ca11c1dc/map-99.json)共 297 席。另一组[固定阵营、席位和规则再换地形](inlet/ground-play/0e1a588b0e44bec1a9ff4b720d9f057d40ac1a2e5fa43d2c0e794a2e7996a297/plan.json)有 12 对、24 张。[单席索引的第 7 次增补](inlet-ground-index/follow/step-7.json)已纳入 21 个指定席的 189 次尝试，去重后 157 条轨迹，关联 88 个决策前局面。原版赢 4 席，搜索另救回 10 席。新图对应的 7 席仍未解，救援结果可能晚于首批采购对照入库。后续见[连续增补说明](inlet-ground-index/follow/README.md)。

## 两次从失败中找到胜局

[432537 席 1](inlet-ground-intercept/README.md)原来有 30 条不同败局。把奋进提前到队伍分散前，优先强化多段攻击且反击风险较低的队员，等至少两人有机会接敌再行动。两种防守开局都能动态复现第 7 回合获胜，分别损失 5 和 2 个单位。原先只等一人就打的方案第 6 回合落败。

[另四图的同策略验证](inlet-ground-intercept-transfer/README.md)中，两种开局共八次都败。432009 的两局都触发集火，实际没有人在当轮攻击敌将。检查后发现移动预算计入了可能获得的补给。[新增的 16 次执行](inlet-ground-relay/a5dd9f6ef2c5e47ed3ffa7e34b1b41e911df27e3324f31c555a0441bee740b91/summary.json)有一次真正解开 432009 席 1。第 9 回合制作和使用风行香，22、26、25 号顺次攻击敌将，胜局损失 6 个单位，开局重算通过。[同一局的三个对照](inlet-ground-relay/README.md)中，购买原料前交还原 AI 会输，使用风行香之后交还原 AI 则同轮获胜、损失 7。单独跳过奋进会输。两条胜法都已复算。其余三图仍未解决。这是针对已知失败做的修复，不能从开发样例推断跨图胜率。

[接战分叉控制器](INLET-JUNCTION.md)在两种走法仍产生相同指令时保留各自的队列和决策记忆。真正分叉时重新读取当时的公开局面。四张雾图六次重算核对 2,933 条指令，尚未验证选策胜率。

[四个救援席位的独立补录](inlet-ground-relay-index/README.md)保留 24 条历史败迹，29 局新增实验去重后增加 18 条轨迹，共 42 条，关联 20 个决策前公开局面。该补录与 24 张配对地形图分别统计。

## 怎样预测接战

从[首批公开特征](inlet/avenue-data/a357b6c21f72182e1faf9e939ebc9d7bf050ef74a26b26fb7194c55441b288d7/summary.json)到[普通攻击标签](inlet/avenue-audit/6f075d56cd5c18be55b6ef18a2fb430b23a91d4d438c0ddfcf0841bc495b1496/summary.json)逐条核对原始指令前缀、地形和初始战斗状态。第 184 至 210 批限次城镇共 648 张图，所有 1,944 席都能走到第 5 回合。647 席看不见敌方领主，其中 12 席能看到敌军，635 席看不见任何敌方作战单位。

[到达时间估算](../../../scripts/mistvale-evolution-inlet-avenue-view.mjs)按兵种和已探索地形计算五轮机动范围，处理跨回合剩余移动力、只能通过不能停留的格子和远程视线。未知格按代价 2 估计，不赋予地形优势。看不到某方部队时，仅用公开出生点估计该方来向，不凭空加战力。评估前排、治疗、远程、机动和领主能否赶到。这是地表通路估计，省略了动态占位、运载及未来道具变化，不能直接拿作合法行动指令。

从各席第 5 回合首令开始数五个完整行动轮，记录首次普通攻击中本方参战单位的位置，包含被打，不含单独的技能伤害。先转回物理席位，再归属攻守双方。同场攻击可能对应两个席位。第 10 回合在本席行动之前的攻击仍在该窗口中。所有标签只允许用于拟合、评估和已有终局的离线搜索。

两军五回合内都有可能到达的区域在 1,898 席存在。实际仅 117 席发生普通攻击，其中 94 席为双人领主战。等速相向的候选区域仅在其中 35 席距本方交火点三格以内。局面在两军前进速度、留守与直扑主城的选择上差异很大。

[意图模型及误差记录](inlet/avenue-aim/72f710f8376036ff6feeb8c56958d26db62bc10ba7bd0dca85d0f2631f241b9e/summary.json)给守己方主城、突袭敌方主城和途中交火三种假设评分。模型用己方离开主城的程度、可见敌军靠近程度、距离、视野、地形和兵种到达时间，预测实际交火位置属于哪一类。新候选在主城和相连方向上分散选点。走廊位置只是待查区域，落点仍需游戏引擎验证。第 184 至 200 批拟合，第 201 至 204 批校准，第 205 至 210 批回看。此前开发已用过这些地图和部分结果。

| 数据 | 早期接战席数 | 相向接近 | 三种意图等权 | 学习意图排序 |
|---|---:|---:|---:|---:|
| 96 张校准图 | 20 | 6 | 12 | 12 |
| 144 张回看图 | 27 | 4 | 16 | 19 |
| 首 60 张续接训练图 | 7 | 2 | 3 | 2 |

后三列按原方案的候选数量上限，只看前三个位置，距实际交火点不超过三格计一次命中。用全部等预算候选，回看图三种方案分别命中 4、25、26 次，续接图是 2、6、6 次。覆盖多种意图的作用更稳定。近期样本中学习的排序没有超过等权，不能据此删掉其他分支。对每张旧图至多取 12 个候选，未预测到交火区域时也保留在分母内。

## 模型和搜索器分别学到了什么

[时间、采购和搜索对照](inlet/avenue-fit/3af2690d9537fed0957488cdcca1514fda73130a5f9e826236d0676da198c6a6/replay/report.json)覆盖 144 张图的全部 432 席。先按地图分组交叉拟合近期接战概率，再结合两套第 5 回合公开采购预演。模型决定是否从原版切到雇英雄或招兵。按预测概率 0.15 分组，较高组有 22/53 席发生普通攻击，较低组为 5/379。这个分组可以帮助安排搜索精力，不能推定具体某一局必然接战。

| 实时方案 | 胜 | 超时 | 原败转胜 | 原胜转败 |
|---|---:|---:|---:|---:|
| V13.12 | 139 | 16 | 0 | 0 |
| 原采购预演 | 150 | 21 | 27 | 16 |
| 加入地形与协同到达时间 | 149 | 27 | 24 | 14 |
| 结合接战概率 | 146 | 21 | 26 | 19 |
| 结合接战概率，提高切换门槛 | 146 | 17 | 9 | 2 |

[校准后固定的选择](inlet/avenue-fit/3af2690d9537fed0957488cdcca1514fda73130a5f9e826236d0676da198c6a6/ticket.json)仍为 V13.12。额外的接战位置模型单独跟踪误差，尚未作为出战剪枝条件。对提高门槛的候选，重新执行原版、雇英雄和招兵各一局，7384/0、7385/2、7388/0 的 5,202 条指令与归档完全相同。游戏默认设置不变。

离线搜索允许读取原局终局、成交记录和真实交火。需要在查看备选结果前排定优先级。为每对执行路线学习首次成功率、首试失败后再试能增加的成功率和对应指令成本。按预期单位指令收益分配预算，胜局与败局分开排队。每席最多两次，命中即止，预算用完的残局计成本且不计成功。

| 回看任务 | 原调度 | 预先选定的新调度 | 两者指令预算 |
|---|---:|---:|---:|
| 严格改进 139 个胜局 | 38 | 44 | 333,600 |
| 救回 293 个原败席 | 73 | 76 | 703,200 |

新调度保留旧方法的首选路线，并学习第二条路线和尝试次序。它对胜、败两组分别实际触及 135 席和 288 席，未轮到的也计入分母。自由更换首选的另一候选改进了 49 个胜局，却只救回 64 个败局。回看只重排已有分支，不能把这些成绩重复计为新轨迹。

[同一批任务的顺序检查](inlet/avenue-order/f62248d0cca1eaa1ddb8e61c6391ae356225ad402ad9a8c476cf6c24ec5ba4e7/summary.json)把 144 张图逐一轮换到队首。同一张图所有席位一起移动。新方法每次比基础调度多改进 3 到 9 个胜局。此前[另一版调度的 allocate 方案](inlet/portfolio-extend/d03f972e0494e38df06c6c9502457dd4139d577e8a6cab500936028f09efecf1/summary.json)同样预算下改进 40 个、救回 81 个。分人数按整图有放回抽样 240 次，新方法对比 allocate 在旧胜局上 186 次领先、26 次持平、28 次落后，在救败局上却有 210 次落后。因此两个任务应分别选方案。轮换和重采样只是敏感性检查，不能看成额外独立比赛。

例子是三方全歼图 7465 席 1。两个开局第 1 回合都在 (29, 2) 招募 tempest。原版先建学院，第 2 回合建市场，第 3 回合升级市场。另一方案依次建市场、升级市场、升级主城。新调度在规定预算内选到第二条胜法。[从开局重新执行](../../../scripts/mistvale-evolution-inlet-avenue-example.mjs)确认，原版 37 回合胜、损失 56，新方案 28 回合胜、损失 24。两局共 2,567 条指令与各自归档一致。这是整套后续决策的差异，不能把收益全部归功于市场。

[浏览器离线推理包](inlet-avenue-web/README.md)大小 13,174 字节，由宿主提供公开输入，手动试用较高门槛的方案。断网复核覆盖全部 432 席、1,296 个意图分数和 5,162 个候选点，未包含原局结果、备选终局或离线搜索器。

## 后续数据怎样自动接入

[持续训练](inlet/avenue-flow/631cb81b6a51f35aa28c1fbd05d7d4777ba60757874647989cd363d07412eecc/plan.json)从 1,944 席起步，接续广覆盖队列中限次城镇的 720 张图。每 12 张图封一批，核对所有席位，保留决策前输入、离线标签、模型、决定、扣费记录、源摘要和父链。第 b 批的模型只用至 b−2 批的结果，保留一整批时间提前固定方案。每次用最近最多八批重新选择，至少观察三批且两批正收益，出战选项不得增加总超时，连续三批不增益就退回基准或其他合格候选。该流程在后台对照，未经独立验证不会改默认玩家。

- [头五批](inlet/avenue-flow/631cb81b6a51f35aa28c1fbd05d7d4777ba60757874647989cd363d07412eecc/closed-5.json)来自已经启动的 60 张图，180 席，选择器和基准都赢 55 席，超时 12 对 13。复搜同为改进 14 个、救回 27 个。[第七批](inlet/avenue-flow/631cb81b6a51f35aa28c1fbd05d7d4777ba60757874647989cd363d07412eecc/block-7/panel.json)在上游开打前已经固定。
- [接战位置跟踪](inlet/avenue-monitor/0f277bd09659c0748313d7cb8e80b088c346aa9dca4eac621d6e1b5112d7c2a2/plan.json)单独冻结位置模型。登记时有 66 张图已开打，只要一批中有这样的图，整批计入回看。只读取已封页的 SEARCH 结果。即使是开打前固定的训练图预测，也不计入独立比赛胜率。

## 复核与恢复

以下是只读复核，使用项目原生 Node 环境，训练归档需要在本机。实时后台无需为复核中断。

```powershell
node --import ./scripts/mistvale-evolution-input-cache.mjs --test tests/mistvale-evolution-inlet-avenue.test.mjs
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-avenue-data.mjs 210 --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-avenue-audit.mjs 210 --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-avenue-fit.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-avenue-replay.mjs
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-avenue-example.mjs
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-avenue-order.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-avenue-aim.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-avenue-flow.mjs 5 --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-avenue-monitor.mjs 5 --verify
```

若机器重启而上游已恢复，确认对应任务未运行后，用 `60 --follow` 分别替换最后两行的 `5 --verify`，在两个终端依次启动训练和位置跟踪。两者按封页和模型摘要续接，至第 60 批结束。上游关闭时随之退出，单席索引另按[索引说明](inlet-ground-index/follow/README.md)恢复。没有安装系统开机自启任务。
