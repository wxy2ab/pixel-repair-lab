# 第五回合换招、旧胜局复查和成对补图

2026 年 12 月 18 日。以下只统计搜索训练图。每次只换一个席位的指挥，保留地图、阵营、席序和对手。不同席位能够分别获胜。这里的胜局覆盖率不能用于判断独立随机对战是否达标。

## 单条路线输过，换一种执行方式还有机会吗

[7218 图，席位 1](inlet/pivot-forks/a771452e70895e0d22aa82fa7ce6a09ae310b6decd45c5a1c0fd4d42db2102d1/job-18/record.json)是双人全歼图，每回合城镇操作上限为 3。此前原版、英雄优先、补兵优先、市场优先、市场加采石场五条不同轨迹全败。新搜索保留前四回合的建设，改写第五回合以后的命令。[换招前的评分和局面](inlet/pivot-forks/a771452e70895e0d22aa82fa7ce6a09ae310b6decd45c5a1c0fd4d42db2102d1/job-18/plan.json)首先推荐建英雄大厅，其次推荐招步兵。

| 同一开局第 5 回合以后的走法 | 结果 | 回合 | 损兵 |
| --- | --- | ---: | ---: |
| 优先英雄 | 负 | 20 | 25 |
| [优先补兵](inlet/pivot-forks/a771452e70895e0d22aa82fa7ce6a09ae310b6decd45c5a1c0fd4d42db2102d1/job-18/games/7218-1-line.json.gz) | 胜 | 27 | 46 |
| 交还原版 | 负 | 16 | 22 |

首回合建市场、建采石场并升级采石场。第 5、6、7 回合依次招步兵、祭司、步兵。单用这两种策略都没能赢，换了衔接方式才赢。[第 18 次复查](inlet/pivot-forks/a771452e70895e0d22aa82fa7ce6a09ae310b6decd45c5a1c0fd4d42db2102d1/visit-18.json)包含三条轨迹的校验记录。这一席验证了组合搜索能补缺，排序器仍把胜法放在第二位。

## 自动优化的范围

截至[原队列第 308 次复查](inlet/lessons/22f5a1f3aae9066d3f45f65f12eb7f12df9b73a5f0a0e3ba216b063929affbcc/polish/visit-308.json)，1,029 次尝试中采纳 230 次，改进 169 条原路线，其中 45 条改进多次。各条路线的改进累计节省 237 回合、减少损兵 551。另一个早期批次补试队列的前 20 条都试出了不同走法，其中 5 条刷新纪录。两份统计分别保留。

- [原有胜局复查](INLET-PROSPECT.md)保留每次改进前后的记录。同一席位的胜法可以反复优化。获胜且回合与损兵均不增加、至少一项减少，才计严格改进。无法直接比较的胜法可以同时保留。
- [组合搜索队列](inlet/pivot-forks/a771452e70895e0d22aa82fa7ce6a09ae310b6decd45c5a1c0fd4d42db2102d1/plan.json)从固定快照提取 1,944 个限行动席位，1,259 个已有胜法，685 个暂未找到。先交替处理两个队列，再对每席换另一种经营开局，总计 3,888 次计划访问。第 5 回合前与已试方案完全一致的前缀会跳过。每个新前缀尝试三条后续路线。排序用已经完成的原局、实际开局后的可见局面和过去同类搜索成绩。每条新胜局从开局再打一次核对。每席按完整轨迹去重。不同路线在相同条件下的成绩各自保留，合成相同轨迹时只有一份训练权重。
- [早期 45 批复查](relay/fresh/README.md)独立运行。1,315 条已确认胜局中，918 条是各图当前最佳。先补 232 条此前未得到不同后续走法的最佳，优先处理其中 58 条首次获胜的记录。该系列沿用回合、损兵、指令数依次比较的旧规则。[第 43 批第 118 图](relay/fresh/polish/7bc901b1f6794000b2c82b5d3d2eebb48c3d6b039238a35c7c6fa4a3347b313c/visit-4.json)同为 27 回合，损兵 28 降至 26，指令 983 降至 968。[当前进度](relay/fresh/polish/7bc901b1f6794000b2c82b5d3d2eebb48c3d6b039238a35c7c6fa4a3347b313c/progress.json)单独统计。
- [新汇总的固定截面](inlet-pivot-ledger/acee9b9fb47799cb6b14734334e4d3467d5d9bee6dbfd976098af57ec1502bba/75af73c59ce10b7399521252bd9a56b807ab0dc34d51948c5d157c6f649e6c00/summary.json)合入组合搜索前 21 次访问、第一对新图和 9 张场景复本。1,088 张图，3,255 席，19,562 条不同轨迹，6,541 条获胜轨迹。369 张图全席有胜法，719 张只有部分席有胜法。[仍待解的 1,022 席](inlet-pivot-ledger/acee9b9fb47799cb6b14734334e4d3467d5d9bee6dbfd976098af57ec1502bba/75af73c59ce10b7399521252bd9a56b807ab0dc34d51948c5d157c6f649e6c00/pending.json)按地图号、从零开始的席号记录。这里的分母随新图增加。汇总通过原始轨迹和来源链接重建，不重复加入以同一批原始对局计算的选招成绩。

## 实战选招与离线补搜分开考核

[27 批决策快照](inlet/pivot-data/51c98ce13f5132c16e0bd76bdbab1c2f6b67a7a6ff89fa7ea00c8641036ace05/summary.json)包括 648 张图，每席五条策略结果。第 184 至 200 批用来拟合，201 至 204 批用于选方案，205 至 210 批的 144 张图、432 席留出。所有席位按整张图划分。第一回合可选两种经营开局或沿用原版。沿用原版时，第五回合可继续、优先英雄或优先补兵。拟合第一回合时用四折按图交叉预测第五回合会做的选择。实战模型只使用当时的可见局面，离线补搜可以额外读取已完成原局的胜负。

| [留出段](inlet/pivot-fit/11cb4c1737b1e69c0150e172c943ce4e2807347555144849c8def4f9e00247ef/summary.json) | 获胜或有胜法的席位 | 救回原败局 | 严格改善原胜局 |
| --- | ---: | ---: | ---: |
| 原版一次 | 139 | 0 | 0 |
| 提前选定的新模型一次 | 137 | 39 | 29 |
| 原版后固定追加英雄路线 | 201 | 62 | 35 |
| 原版后固定追加补兵路线 | 181 | 42 | 23 |
| 原版后固定追加市场路线 | 195 | 56 | 35 |
| 原版后固定追加市场与采石场 | 169 | 30 | 14 |
| 原版后按学习结果追加一次 | 209 | 70 | 31 |

[逐席选择](inlet/pivot-fit/11cb4c1737b1e69c0150e172c943ce4e2807347555144849c8def4f9e00247ef/choices.json)中，学习补搜与固定追加英雄相比，多解 31 席，也漏了对方能解的 23 席。等次数下共用 1,775,426 对 1,787,040 条指令。学习补搜多解 8 席，优化已有胜局少 4 席。这是训练样本上的差异，仍需后续地图复验。

实战选招救回 39 席又丢掉 41 席，超时从 16 升到 31。双人 47 对 47，三方 50 对 46，四方 40 对 46。选择市场优先的 185 席合计少赢 7 席，多超时 12 次。这个分组由模型挑选，不能外推为市场策略总体较差。日常游戏保留原版默认 AI。[离线试用版和断网核验](inlet-pivot-web/README.md)可手动选择新模型。[第六回合接管试验](inlet-sixth/README.md)另用一组对局测试了延后决策。

[实际购买记录](inlet/pivot-audit/2807719bdce60ebfb5f284f286a2eb149b92b7f63756b656471a4df07bf6d6ce/summary.json)逐令核对第 5 至 12 回合。在 432 席中，英雄路线有 419 席由该控制器实际雇到英雄。算上交回原版以后的采购，362 席比原版雇得多，47 席相同，23 席更少。补兵路线有 429 席实际招兵更多。按实际购买划分属于赛后诊断，不能作为开局输入。

例如 [7399 图席位 0](inlet/pivot-audit/2807719bdce60ebfb5f284f286a2eb149b92b7f63756b656471a4df07bf6d6ce/batch-205.json)在这段时间内，原版雇 1 名英雄，29 回合损兵 37 获胜。优先英雄雇到 8 名，26 回合损兵 20 获胜。优先补兵则招 8 个普通单位，29 回合损兵 40 获胜。反过来，[7559 图席位 2 和 3](inlet/pivot-audit/2807719bdce60ebfb5f284f286a2eb149b92b7f63756b656471a4df07bf6d6ce/batch-209.json)五种方案中都只有补兵路线能赢。这两席离线选对了，实战模型都沿用原版而落败。

## 成对补图和持续训练

从 410 张至少有一席英雄与补兵路线胜负不同的旧图中，选出 24 张规则和阵营顺序只有一份的地图。覆盖 2 至 4 方、两种胜利条件、每回合 1 至 4 次城镇操作。每张各生成两张补图，固定所有配置项，仅换搜索种子，并保留目标席最近的敌方席号。[补图清单](inlet-pivot-bank/2b47bf8e6a6661fc5dc7fb5a3b1467104b1427a095ffc6eed6dd1495141db9dd/manifest.json)含 48 张、144 席，[重建结果](inlet-pivot-bank/2b47bf8e6a6661fc5dc7fb5a3b1467104b1427a095ffc6eed6dd1495141db9dd/verified.json)确认与先前训练地形和种子去重。连同排队中的地图，训练池由 2,335 张增至 2,383 张。

地形指标取目标席至最近对手之间的中段，允许偏离几何最短距离两格。排除水和山地后，统计森林与丘陵的比例。两图平均相差 40.8 个百分点，最小 18.2 个百分点。这个指标只用来选图。它不能指明敌人的真实路线，换种子还会改变其他局面因素。

| 第 6813 图的 0 号席及其复本 | 原版 | 优先英雄 | 优先补兵 |
| --- | --- | --- | --- |
| [原图](inlet/pivot-data/51c98ce13f5132c16e0bd76bdbab1c2f6b67a7a6ff89fa7ea00c8641036ace05/batch-189.json) | 21 回合 / 损 16 | 25 回合 / 损 12 | 负 |
| [432297，林丘 11.1%](inlet/pivot-pairs/d9f378c464585a58a7d2723b19e84ef1be284ea22aa8fb0073a60584712daaaa/pair-1/432297/seat-0.json) | 17 回合 / 损 5 | 22 回合 / 损 7 | 35 回合 / 损 36 |
| [432291，林丘 75%](inlet/pivot-pairs/d9f378c464585a58a7d2723b19e84ef1be284ea22aa8fb0073a60584712daaaa/pair-1/432291/seat-0.json) | 20 回合 / 损 12 | 负 | 负 |

[成对训练](inlet/pivot-pairs/d9f378c464585a58a7d2723b19e84ef1be284ea22aa8fb0073a60584712daaaa/closed-1.json)在对局前冻结两张图共用的模型和选择规则。各席比较五条路线，目标席再试同一经营前缀接英雄、接补兵。相同前缀跳过。两张都封存才更新模型。额外走法不进入只允许补一次的成绩。

[常规新图训练](inlet/pivot-stream/b71720dd797b0060a7785a618bed373283c35f4fc104f91900f39cb87d368200/plan.json)按入队顺序只取 720 张限行动图，每 12 张重新拟合。实战用最近至多 6 组的同图得失，至少 3 组后才允许换选招模型。超时增加、未多赢或收益不足以超过按图估算的波动时，不选该候选。无合格候选就回到原版，同时继续训练。补搜分别比较救回和优化，某项固定路线比学习选择多成功至少两次，下一组的这一项改用固定路线。所有切换只作用于训练比较。

前三组在封存模型前已有部分地图开打，全部归作[历史复算](inlet/pivot-stream/b71720dd797b0060a7785a618bed373283c35f4fc104f91900f39cb87d368200/closed-3.json)。36 图 108 席，原版 34 胜，追加一次救回 20 席、严格改善 11 条胜局。[第 4 组](inlet/pivot-stream/b71720dd797b0060a7785a618bed373283c35f4fc104f91900f39cb87d368200/block-4/plan.json)才开始记录事先冻结的前向结果。两类结果单独累计。

## 复核与恢复

在项目根目录执行。固定截面的命令只核验已有数据。逐令重打可给组合搜索和成对补图附加 `--again`。重建购买清单需要读取整批压缩轨迹。

```powershell
node scripts/mistvale-evolution-inlet-pivot-fit.mjs --verify
node scripts/mistvale-evolution-inlet-pivot-audit.mjs --verify
node scripts/mistvale-evolution-inlet-pivot-bank.mjs --verify
node scripts/mistvale-evolution-inlet-pivot-forks.mjs 18 --verify
node scripts/mistvale-evolution-inlet-pivot-pairs.mjs 1 --verify
node scripts/mistvale-evolution-inlet-pivot-stream.mjs 3 --verify
node scripts/mistvale-evolution-inlet-pivot-ledger.mjs 75af73c59ce10b7399521252bd9a56b807ab0dc34d51948c5d157c6f649e6c00
```

下列命令分别恢复原有队列，运行中的任务无需再次启动。常规新图训练依赖上游 `variety` 的封存结果。汇总监听组合搜索、成对补图和场景复本，每次更新写新截面，历史结果保留。训练有固定队列上限，进程退出后可从已封存记录接续。

```powershell
node scripts/mistvale-evolution-inlet-pivot-forks.mjs 3888 --run
node scripts/mistvale-evolution-inlet-pivot-pairs.mjs 24 --run
node scripts/mistvale-evolution-inlet-pivot-stream.mjs 60 --follow
node scripts/mistvale-evolution-inlet-pivot-ledger.mjs --follow
```
