# 雾河战记 · 接战预测、发令与难图复盘

**48 张指定双人难图的 96 个先后手都已找到胜法。** 每个席位允许参考过去的失败、重复试走和留下最好结果。实战模型只走一次，在新图上的表现要单独看。默认 AI 仍为 V13.12。

## 独立开发图上的表现

[Advance 试验](inlet-advance-match/0eda5e047110bb10889da13b60f4527b77850782bb99ed2045647c50e76a0267/summary.json) 已封存。双人、限次城镇、领主胜利规则，256 图各换边，共 512 席。一次只替换一方，对手为 V13.12。未改动作的席位照计，超时视为未胜。共核对 1,393 份物理回执，对应四种方案的 2,048 个同席结果。区间用整图配对复采 10,000 次。

| 策略 | 胜席 | 胜率 | 超时席 |
| --- | ---: | ---: | ---: |
| V13.12 自战 | 248 | 48.44% | 16 |
| Purse | 259 | 50.59% | 10 |
| Outlook | 261 | 50.98% | 15 |
| Advance | 261 | 50.98% | 14 |

Advance 相对原版转胜 19 席，丢掉 6 席，净增 2.54 个百分点，95% 区间为 +0.78 至 +4.49。相对 Outlook 仅改变 15 席的指令，救回和丢掉各 1 席，区间为 −0.59 到 +0.59。分组复盘发现净增集中在战争模式、每轮一次城镇操作的后手。这个事后切片不能作为同一批上的选策依据。此试验没有评估 Tide。

[较早的综合 DEV](INLET-DEV-MATCH.md) 中，Purse 在双人、三方、四方分别达到 53.24%、38.12%、31.13%。地图与本次不同，仍低于 70%、50%、40% 的目标。两批都不能证明纯神经网络独立超过原版。候选策略在特定窗口接管，其他指令仍由原有控制器处理。

## 每轮重估对方意图和接战区域

[训练摘要](inlet/tide-intent/b89d107d3ca9801f362688c3248c938b00fab9e556134489c54e702708583240/summary.json) 覆盖 648 张限次 SEARCH 图、1,944 席，训练 408 图，校准 96 图，回顾留出 144 图。训练集按批号做四折交叉拟合。回放各席前 18 轮的首令前局面，使用 34,020 个观察窗口，逐敌方阵营得到 76,372 条记录。同图各席一起分组。后续普通地面攻击只用作监督，计入未命中，未覆盖全部主动技能。

- [棋盘采样](../../../scripts/mistvale-evolution-inlet-tide-board.mjs) 读取已知地形、公开出生点、可见单位位置、剩余生命、射程、移动力、护甲、治疗、装备与正负效果。保留对手分组，未知地形单独编码。单位和加成仍有汇总损失。地下、乘载和迷雾后的敌情不能直接读取。
- [每个敌方的 88 个输入量](../../../scripts/mistvale-evolution-inlet-tide-field.mjs) 描述可见兵力、前线、地面通行、主将压力、移动趋势和其他战线。[轻量模型](../../../scripts/mistvale_tide_intent.py) 分别学习未来五次行动来袭、两次内来袭、攻击我方主将、与其他方交战及我方反攻。通行距离是近似值，实际出令须另查引擎合法行动。99 条样本在 JS 和 Python 之间最大绝对误差约 7.11 × 10⁻¹⁵。
- 留出 16,959 个敌方观察窗口。来袭对数损失由混合敌军的 0.3410 和邻近特征的 0.3053 降到按阵营建模的 0.2513，越低越好。
- [接战区域概率图](inlet-tide-zone/README.md) 另用两个小网络预测多种可能落点。5,240 个实际出现来袭的窗口中，三格内命中从原连续点的 30.92%、取整对照的 37.88% 提高到 43.80%。相对取整的增益为 5.92 个百分点，整图复采区间 +3.55 到 +8.28。第 2 至 5 次行动才接战的窗口只有 36.34% 命中。保留多个走法，只用预测图排序和部署。改变我方动作后，原先的接战标签也可能改变。

## 判断收益从哪里来

[各阶段的成对结果](inlet/tide-report/07a6f5a2138b132218a114273cc58f88b0809b3de3a4162e84fab04e8235dedf.json) 仅来自已封存数据。

| SEARCH 回顾 | 同席对照 | 新方案 | 结论 |
| --- | --- | --- | --- |
| 首轮与第 5 回合选策，432 席 | V13.12 赢 139，简化经济模型赢 133 | 加意图赢 134，超时 29，原版超时 16 | 第 5 回合 960 个敌方窗口只有 22 个后续发生来袭，太早判断交战的收益有限 |
| 至多两次离线补搜，432 席 | 冻结表改进 123，Hex 改进 118 | 意图模型预排两次改进 112，失败后改排第二次改进 106 | 改了 49 个第二选择，收益下降。累计指令不超过原局的两倍才记改进 |
| 第 6 到 18 回合首个符合条件的奋进机会，216 席 | 原版 70 胜，遇机会直接发令 72 胜 | 接入评分后也是 72 胜 | 74 次机会放行 72 次。相对原版 4 救 2 失，超时 5 增至 7，胜率差区间 −1.39 到 +3.24 个百分点 |
| 第 15 到 22 回合阵型干预，216 席 | 原版 70 胜 | 指令改变 70 席，65 胜 | 1 救 6 失，暂不启用 |

中盘发令分组结果依次为 23/48、23/72、26/96，原版为 23/48、23/72、24/96。仅四方净增 2 席，证据有限。对同一战略应比较多个实际执行。[同图采购分叉](inlet-tide-pairs/README.md) 记录 816 条分支，去重后 810 条。[多人采购对照](inlet-tide-ground/README.md) 的后半组为 8 胜对 8 胜。

## 难图从 90 席到 96 席

[全量索引](inlet/tide-status/cd50651a1811d7f7537b1b7b3e82da885b29ea60ec50301275e318450c84723f.json) 引用前 90 席的固定快照。新增胜局按地图、物理席位、战斗随机流、指令摘要、终局、零修复核对。重复胜法只计一个席位。以下均为搜索过程中挑出的解，先手为席 0。

| 新解 | 回合 | 己损 | 有效改动与对照 |
| --- | ---: | ---: | --- |
| [432948 后手](inlet-tide-strike/README.md) | 7 | 2 | 把奋进提前到分散前，三名弓手都获得加成 |
| [433032 先手](inlet-tide-reach/README.md) | 9 | 1 | 只发奋进或只装备火晶石都剩 4 血，联用击杀 |
| [432969 先手](inlet-tide-crossing/README.md) | 6 | 0 | 修正一看到敌主就跳过迂回的问题，两种南侧集结执行都胜，同时改了招募与补给 |
| 432993 后手 | 9 | 8 | 侦察配合区域预测取胜，同样部署换回公开起点中点且铺平概率后失败 |
| 432936 后手 | 22 | 13 | 第五次改走左翼，去掉区域预测依然获胜 |
| [433011 后手](inlet/tide-finish/43408b85881b9107a452436198f9adfd21a6d3be08a4349efc1d40927c919f93/summary.json) | 9 | 2 | 先招够飞兵，再安排主将离城和两次急行，在敌将升级前补上最后一击 |

六次部署迭代共 27 条不同执行。三份已有胜法统一改用侦察后只保住一份。保留旧胜法作候选，禁止用一次改动覆盖整份档案。

433011 的十组专项试验共 585 次，去掉发令记录后按双方实际指令去重为 369 条。最初的 volley 汇总漏记了有前缀的干预标签，索引从原始 command/volley 日志重取了次数，保留原始档案。另做七条定向对照。前 55 条指令一致，包含保留学院、升级圣所、将第 5 回合招募推迟至第 6 回合。主将先留在城堡上完成招募，随后可出发。第 6 到 8 回合内，两次急行的三种组合都赢了，留守、离城无急行、三种单次和连续三次均败。第 6、8 回合急行的路线用四份风行香，敌将生命按 48 → 33 → 28 → 19 → 14 → 10 → 1 → 0 变化。双方共执行 143 条指令。其他地图需要重算行动力、城镇预算和风险。

[分叉样本](inlet/tide-examples/c5d9dfb7cd6afda9b7538521cbe72c9ce9b0c4a48d168d78155133e80f4055d9/summary.json) 从六图 21 局得到 13 个不同分叉局面和 25 对完整后续走法。[等权数据](inlet/tide-lessons/5de11f93f8b5beaf80ce46ea2a699e188622de527daa25a4e965287b8f9d5e29.json) 每图总权重 1，图内先按不同前缀等分再按配对等分。单图贡献的 18 对不能算 18 张独立地图。终局和存档引用单列在 target，首个不同指令无法单独解释胜负。该小样本保留给后续策略学习，尚未加入本轮已冻结模型。

## 持续训练与回退

[输入计划](inlet/tide-feed/7630be0a6ee21e7eaeed683c273830360d7fa3a7b977944b67be6e87c7a38218/plan.json) 跟随新图生成任务，预计 60 批、每批 12 图。只在整批封存后提取反馈。[训练循环](../../../scripts/mistvale-evolution-inlet-tide-cycle.mjs) 使用已结束的所有分支监督，单独计分严格预算内的两次搜索。已救回却被实战模型丢掉、旧胜变负及未解决的席位在下一批训练加权。最近八批用于选策，连续两批退步时回退到原版或冻结表，继续拟合并保存全部历史。

截至[第 9 批](inlet/tide-flow/3794a836a29fc0c8dd1f4939785f0690720ac169094ef2ac0021831ebae041cc/closed-9.json)，108 图 324 席均属回顾。实战循环 94 胜，原版 97，固定表 105。补搜改进 90 席，固定表 93。第 10 批实战回退原版。[提前两批冻结的投票](../../../scripts/mistvale-evolution-inlet-tide-lead.mjs) 保留独立对照，[带回退的投票](../../../scripts/mistvale-evolution-inlet-tide-guard.mjs) 还会检查自身连续两次退步。第 11 批已锁定回退。统计前瞻结果还要查[写盘后核对记录](inlet/tide-witness/a4d5a7ecc4deef9af90e32ef0eb50dd7d575396ab5eba4d40516919b4ae7de5d/witness-11.json)，上游已开打或缺少记录的批次都按回顾处理。

## 复核和试用

[离线研究版说明](inlet-tide-web/README.md) 包含单文件入口。只提供限次城镇领主战的奋进时机候选，未加载难图专用行动或上文的专项训练数据。正式游戏保持原状。

在项目根目录执行以下命令。status 只核对现有档案。mobilize 与 finish 会让双方从头重新决策。

```powershell
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-tide-status.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-tide-report.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-tide-examples.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-tide-lessons.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-tide-mobilize.mjs 1 --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-tide-finish.mjs --verify
python -B scripts/mistvale_tide_intent.py --verify
```
