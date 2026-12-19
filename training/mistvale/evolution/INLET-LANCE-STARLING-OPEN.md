# Starling 三方和四方不限次领袖战

[合并程序](../../../scripts/mistvale-evolution-inlet-lance-starling-open.mjs) · [冻结范围](inlet/lance-starling-open/ef15a52ae2186906de860070fc714bd5d7fa7350ae00411ae73d087597acd57e/plan.json) · [回测和未解列表](inlet/lance-starling-open/ef15a52ae2186906de860070fc714bd5d7fa7350ae00411ae73d087597acd57e/summary.json) · [复核测试](../../../tests/mistvale-evolution-inlet-lance-starling-open.test.mjs)

**下一批试走优先考虑 468109 的 1、2 号席。** 在同一批 15 张 SEARCH 图上，三份全席档案覆盖 52 席，合并后仍有 7 席没有胜法。额外核对两份只补难局的档案，又找到其中 5 席的胜法。未启动任何新对局。其他席始终是 V13.12，结果不代表对 Shoal 的表现，也不能推算独立地图胜率。

## 哪些方案可以比较

共同范围锁定为原始索引 0 到 134。仅纳入三、四人不限次击败领袖战，每图全部物理席位一并处理。三组数据分别是 [Scout 的 12 种部署和补给方案](../../../scripts/mistvale-evolution-inlet-scout-fit.mjs)、[Rival 的目标轮换](../../../scripts/mistvale-evolution-inlet-rival-panel.mjs) 和 [Rival 的重组对照](../../../scripts/mistvale-evolution-inlet-rival-factor.mjs)。Scout 有独立处理顺序，按票据中的原始地图索引和物理席关联。每张图只对应一个地形和一份全员 V13.12 的基线。

程序检查上游封存链、任务、原始压缩记录摘要、战斗随机流起点、地图地形、全局指令摘要、玩家席位、零修补以及该席第 4 回合之前的公共前缀。核对干预事件在原指令中的位置。对第 5 回合再出发的重组方案还检查第 5 回合前缀，并确认两组重组方案各自在第 6 回合之前一致。这里做的是原始记录一致性检查，没有重新启动引擎对战。

三方的默认目标方案叫 `marksman`，四方叫 `pair`。它们在重组对照中都叫 `column`，在目标面板中都是排名第 0 的方案。三处的终局与来源链接必须一致。`v5` 同样只算一次。另加非默认目标、五种重组以及原版后，三方有 19 个可执行选项，四方有 20 个。共 1,016 个席位与方案组合，按**同图同席的完整指令摘要**去重得到 934 条轨迹。其中 84 条胜局在各自席位上没有被另一胜局同时以更少回合或损失、另一项不增加的方式超过。

## 选招和搜索结果

| 对局 | 图数 | 席数 | 原版胜 | Scout 胜 | 新盲选胜 | 原败可救 | 任一换招可能丢掉的原胜 | 全方案未解 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 三方战争 | 4 | 12 | 4 | 6 | 3 | 7 | 4 | 1 |
| 三方城市 | 4 | 12 | 4 | 4 | 2 | 5 | 4 | 3 |
| 四方战争 | 3 | 12 | 3 | 4 | 3 | 9 | 3 | 0 |
| 四方城市 | 4 | 16 | 4 | 5 | 4 | 9 | 4 | 3 |
| 合计 | 15 | 52 | 15 | 19 | 12 | 30 | 15 | 7 |

新盲选按地图原始顺序，使用同人数、更早的完整地图。按第 4 回合公开的己方阵形和敌方目标特征相似度，估计每个选项相对原版的净胜负变化，再扣除不确定性。分数均不为正时保留原版。整图所有席位选完并评完才加入历史。只给模型 31 项己方特征及每个目标的 45 项特征。上游的事后威胁者、胜者、超时、地图编号、其他席选择和本局标签均未作为输入。首版救回 4 席、丢 7 席，**不宜替代原版或 Scout**。三方和四方各只有 8、7 张图，且这些方案的设计已经参考过历史对局。

离线搜索允许知道已经完成的原局。每席额外花费最多原局两倍的全局指令。试走若超出余额，扣完余额且不提供终局。即使事后发现与已有轨迹重复，也照常收费。原败以翻胜为目标，原胜要求仍获胜且回合和损失至少一项降低、另一项不升。

| 顺序 | 救回原败 | 改善原胜 | 消耗指令 | 指令上限 |
| --- | ---: | ---: | ---: | ---: |
| 默认目标优先，再换目标和重组 | 13 | 2 | 48,544 | 56,352 |
| 参考历史相似度、成功率、代价和此前失败的方案 | 13 | 2 | 48,782 | 56,352 |

学习排序未提高总命中数。事后单独查最便宜的胜法，30 个可救席位都有一路不超过原局 1.5 倍，19 席有一路不超过原局成本。但学习排序的 13 次翻胜全来自第一手，17 个遗漏中有 16 个只完整付得起一次尝试。比如 [468029 的 0 号席](inlet/lance-starling-open/ef15a52ae2186906de860070fc714bd5d7fa7350ae00411ae73d087597acd57e/map-29/decisions.json) 只有第三个目标 `rank2` 可胜，需 624 条指令，实际先试 `pair` 再试 `rally`。下一步宜分别衡量第一手命中和首轮失败后仍能负担一次不同试走的概率。测试时保留相同预算，按地图整组比较救回和丢胜。

## 难局补查

[补充测试](../../../tests/mistvale-evolution-inlet-lance-starling-open.test.mjs) 在完整对照结束后，核对 Scout Lab 和 Scout Relay 额外封存记录的同图同席基线、原始游戏链接、指令摘要、终局及零修补。两批只在部分败局补试，未混入选招或预算回测。

| 三档案未解席位 | 补查结果 |
| --- | --- |
| 468062 / 3 | wing1、wing2 胜 |
| 468067 / 1 | [hunt22 胜](INLET-SCOUT-HUNT-WEB.md) |
| 468083 / 0 | hunt15、hunt19 胜 |
| [468109 / 1 和 2](inlet/lance-starling-open/ef15a52ae2186906de860070fc714bd5d7fa7350ae00411ae73d087597acd57e/map-109/labels.json) | 两批补试仍未胜 |
| 468112 / 2 | hunt7、hunt3、hunt2 胜 |
| 468113 / 2 | hunt15 胜 |

468109 是三方城市图，两席原版均在第 10 回合落败、只损失 1。建议先查己方领袖遇袭前一回合的可见威胁和邻接保护，再配对试走提前布防与保留机动兵突袭。仅凭终局损失不能判定具体死因。

每图的 [commit](inlet/lance-starling-open/ef15a52ae2186906de860070fc714bd5d7fa7350ae00411ae73d087597acd57e/map-109/commit.json) 保存公开特征和盲选，单独的 [labels](inlet/lance-starling-open/ef15a52ae2186906de860070fc714bd5d7fa7350ae00411ae73d087597acd57e/map-109/labels.json) 保存去重轨迹的终局、方案别名及来源凭证，[decisions](inlet/lance-starling-open/ef15a52ae2186906de860070fc714bd5d7fa7350ae00411ae73d087597acd57e/map-109/decisions.json) 保存回测和每席胜局前沿。不能将后两个文件送进当前地图的选招器。

```powershell
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-lance-starling-open.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs --test tests/mistvale-evolution-inlet-lance-starling-open.test.mjs
```

