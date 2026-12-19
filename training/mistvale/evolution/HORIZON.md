# 雾河战记 · 同一局连续调整策略

后续实测见[按决策点比较策略与终局](RACING.md)。固定的 89 张图在[第六轮结算](observe/search/4ef11e8216ebbcbf4841167c3a39661a116a7dc9538df2f6af5032dd4d6c288b/windows/165467472a7267adb5faec73bda30205dd9826349577d09c2e149e44a9400056/history/efe95cfc56ba8a14abf6af759ecfdf1528594f23d72b06822bf66563ab8dc076.json)累计解出 8 张，包含第六轮新增的 3-35 与 6-100。下文保留各期原始结果。

[逐局看七种打法](horizon/7194b81fe5bb1a3f6cbbbbabdc4b86ff48466f84e028d19b583ac168a9c7c2f2/七案同局-前24块.html) · [当前未解图及已核验的新胜局](observe/search/4ef11e8216ebbcbf4841167c3a39661a116a7dc9538df2f6af5032dd4d6c288b/windows/165467472a7267adb5faec73bda30205dd9826349577d09c2e149e44a9400056/latest.json) · [断网实验版](horizon/7194b81fe5bb1a3f6cbbbbabdc4b86ff48466f84e028d19b583ac168a9c7c2f2/fit/495dfc2854ad0b0cf42230d9f3a58f454f8ccd3a21ea88660726ecc53da79545/before-12/Mistvale-Horizon.html) · [引擎组合实测](BOARD.md) · [上一轮单次改动](OBSERVE.md)

**搜索能继续改善同一张图。实时策略仍不能可靠判断该选哪一种打法。** 下面把三个问题分开看。一张图试很多次能否赢，限定搜索量能否更快找到胜局，AI 在新图只打一次能否赢。训练图上找到的最佳路线不能代替最后一项。

## 固定模型在新图只打一次

[按席位筛选救回、丢失和超时](horizon/7194b81fe5bb1a3f6cbbbbabdc4b86ff48466f84e028d19b583ac168a9c7c2f2/fit/495dfc2854ad0b0cf42230d9f3a58f454f8ccd3a21ea88660726ecc53da79545/before-12/evaluation/dev-5-6/独立对照.html) · [统计原表](horizon/7194b81fe5bb1a3f6cbbbbabdc4b86ff48466f84e028d19b583ac168a9c7c2f2/fit/495dfc2854ad0b0cf42230d9f3a58f454f8ccd3a21ea88660726ecc53da79545/before-12/evaluation/dev-5-6/summary.json) · [逐席决策](horizon/7194b81fe5bb1a3f6cbbbbabdc4b86ff48466f84e028d19b583ac168a9c7c2f2/fit/495dfc2854ad0b0cf42230d9f3a58f454f8ccd3a21ea88660726ecc53da79545/before-12/evaluation/dev-5-6/decisions.json)

预先指定前 12 批即 36 张训练图得到的模型，在不重合的开发批次 5 和 6 各打一遍。双人、三人、四人各 24 张地图，轮换全部物理席，固定其他各方为 V13.12。三个被测程序在相同地图、席位和战斗随机序列下比较。新模型 216 席均从头执行，含 34 席没有触发改动。没有使用开发结果重新选模型。

| 对局 | 基准 | 共享策略 | 新模型 | 新模型胜率 | 相对基准救回 / 丢失 | 目标 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 双人 | 24/48 | 26/48 | 26/48 | 54.2% | 6 / 4 | 70% |
| 三人 | 23/72 | 19/72 | 27/72 | 37.5% | 7 / 3 | 50% |
| 四人 | 23/96 | 28/96 | 27/96 | 28.1% | 15 / 11 | 40% |
| 合计 | 70/216 | 73/216 | 80/216 | 37.0% | 28 / 18 | — |

按人数分层，对整张地图配对重采样 10,000 次。相对基准的胜率差为 +4.63 个百分点，95% 区间为 0 至 +9.26。相对共享策略为 +3.24 个百分点，区间为 −2.78 至 +9.26。新模型 12 局超时，基准 7 局，共享策略 6 局。新模型 8 次超时集中在四人局。四人局还比共享策略少赢 1 席。尚不能认定稳定领先，未更换正式 AI。

## 一张未赢的图可以怎样反复改

前八阶段有 1,024 张训练图。上次[第五轮结算](observe/search/4ef11e8216ebbcbf4841167c3a39661a116a7dc9538df2f6af5032dd4d6c288b/rescue/44ad8209edaa270e23c0ebfec971b423df08e3e4a46838217a4833d3dd5f4072/history/8ab1552c6b4a1441e0ea30ddb8a3f1be7f9fa3b6faa2b14594184a9a56829789.json)时，935 张有过胜局。固定剩余 89 张，第一轮解出 [4-44](observe/search/4ef11e8216ebbcbf4841167c3a39661a116a7dc9538df2f6af5032dd4d6c288b/windows/165467472a7267adb5faec73bda30205dd9826349577d09c2e149e44a9400056/step-1-4.json) 和 [6-112](observe/search/4ef11e8216ebbcbf4841167c3a39661a116a7dc9538df2f6af5032dd4d6c288b/windows/165467472a7267adb5faec73bda30205dd9826349577d09c2e149e44a9400056/step-1-7.json)，第三轮从更早的回合解出 [6-34](observe/search/4ef11e8216ebbcbf4841167c3a39661a116a7dc9538df2f6af5032dd4d6c288b/windows/165467472a7267adb5faec73bda30205dd9826349577d09c2e149e44a9400056/step-3-6.json) 和 [8-86](observe/search/4ef11e8216ebbcbf4841167c3a39661a116a7dc9538df2f6af5032dd4d6c288b/windows/165467472a7267adb5faec73bda30205dd9826349577d09c2e149e44a9400056/step-3-10.json)。[三轮 267 次试走结算](observe/search/4ef11e8216ebbcbf4841167c3a39661a116a7dc9538df2f6af5032dd4d6c288b/windows/165467472a7267adb5faec73bda30205dd9826349577d09c2e149e44a9400056/history/951e53add59fcd3b0c5f4ed34ce5d30dc85b690480f727d087e79430f68a803c.json)有 939 张赢过，85 张待解。包含只在一条战斗随机序列上赢过的地图。实时总数与剩余编号见页首清单。

| 地图 | 第一次找到的胜局 | 保留改动再搜索 | 回合与己方损失 |
| --- | --- | --- | --- |
| 4-44 | 第 12、13、14 回合，把三次招弓手换成雇科尔穆、尤诺、米澜 | [第 19、21、23 回合再雇维恩、墨羽、苔丝](observe/search/4ef11e8216ebbcbf4841167c3a39661a116a7dc9538df2f6af5032dd4d6c288b/windows/165467472a7267adb5faec73bda30205dd9826349577d09c2e149e44a9400056/step-2-4.json) | 28 回合损失 59 → 23 回合损失 46 |
| 6-112 | 第 18、20 回合雇佣 | [第 32、34 回合继续雇佣](observe/search/4ef11e8216ebbcbf4841167c3a39661a116a7dc9538df2f6af5032dd4d6c288b/windows/165467472a7267adb5faec73bda30205dd9826349577d09c2e149e44a9400056/step-2-7.json) | 48 回合损失 77 → 37 回合损失 43 |

[窗口搜索](../../../scripts/mistvale-evolution-horizon-windows.mjs)在已完成的父局中观察损失、主将受伤和可见压力，给改动留出提前量，也会回到更早的未试分支。只把开始回合和策略交给对局 AI。每次从开局重新执行，改完后由各方 AI 重新决策。新增胜局在另一个关闭排序缓存的工作进程里复跑，比对所有命令与终局。相同方案不重复计数，先争取获胜，再比较回合和损失。

4-44 在第 12 回合的第一笔招募要花 14 金。当时有 18 金，改雇科尔穆花 10 金、2 金属、2 石材，余 8 金。全军除主将外有 1 名掩护者、8 名射程至少三格的单位。后两笔在各自的新局面发生，尤诺用 14 金、2 金属、2 石材，米澜用 12 金、1 宝石、1 水晶。不能用三笔的金币差来代表总收益，材料、后续部署和存活时间都变了。

### 赢过一次之后，再试相邻方案

[4-44 的 36 局](horizon-prefix/4-44/92600433db6395b07bf7e46fe941b40e95d91b621a7be27322b830a6d40ebdc5/summary.json)保持第 12 回合首改前的历史与世界状态一致，从第 911 条指令之前分叉。原序列复现存档，再换 8 条战斗随机序列，每条分别限制可改雇的次数。英雄按分叉后的合法机会重算，所有上限均实际达到。三次以后的第二轮改进没有计入本表。

| 改雇上限 | 原序列结果 | 己方损失 | 另 8 条序列胜局 |
| --- | --- | ---: | ---: |
| 0 | 20 回合负 | 34 | 0 |
| 1 | 22 回合负 | 51 | 1 |
| 2 | 22 回合负 | 52 | 0 |
| 3 | 28 回合胜 | 59 | 0 |

第 7 条新序列只换第一次能赢，换到第二次又输了。第 6、7 条序列都雇到了原本赢过的三位英雄，仍然失败。不能把三连雇写成通用规则。

把第 19 回合开始的[第二轮改动也放进相同的 8 条新序列](horizon-prefix/4-44/92600433db6395b07bf7e46fe941b40e95d91b621a7be27322b830a6d40ebdc5/extension/f8f2a30ee103916ce58e2a1e5e38f99d14205dc9b49940e9e2c707bc863a6b0f/summary.json)，7 条实际追加了雇佣，第 3 条在 25 回合翻胜，其余 7 条未赢。[第三轮](observe/search/4ef11e8216ebbcbf4841167c3a39661a116a7dc9538df2f6af5032dd4d6c288b/windows/165467472a7267adb5faec73bda30205dd9826349577d09c2e149e44a9400056/step-3-4.json)将第二段的起点改为第 15 回合，原序列同样 23 回合胜、损失 46，全席命令由 2,624 降到 2,622。这条提前雇佣的新路线未做随机复测。

下面两组复测从**开局**改变战斗随机序列，双方都重新决定行动，地图和各席位置不变。都因原序列翻胜才被选中，只能说明特定局面。

| 训练图和席位 | 原序列的分叉 | 另 8 条序列原方案胜 | 新方案胜 |
| --- | --- | ---: | ---: |
| [2 的 0 号席](horizon/7194b81fe5bb1a3f6cbbbbabdc4b86ff48466f84e028d19b583ac168a9c7c2f2/streams/343373ae27d9335388f9e85b4eacfdfab8c2c35b6f7364fa06b030034f65604d/2-0-line/through-8.json) | 第 1、3 回合各花 20 金把弓手改为法师，34 回合负、损失 84 → 28 回合胜、损失 36 | 1 | 5 |
| [4 的 2 号席](horizon/7194b81fe5bb1a3f6cbbbbabdc4b86ff48466f84e028d19b583ac168a9c7c2f2/streams/343373ae27d9335388f9e85b4eacfdfab8c2c35b6f7364fa06b030034f65604d/4-2-growth/through-8.json) | 从建伐木工坊、买宝石、买石材换成建学院、建英雄铸坊、升级英雄铸坊，22 回合负 → 29 回合胜 | 1 | 1 |

两组各 8 对均实际多次改变决策。第一组救回 4 局，未丢原胜局。第二组两边在同一条序列获胜。每笔项目估计 5 回合回本，依然缺少稳定胜率收益。

### 哪一笔建筑投资开始有效

6-34、8-86 均为四人训练图，对手 V13.10，与上面的独立开发图分开。两图各做 36 局，从开局更换战斗随机序列，保持同图、同席、相同 AI 和相同随机序列配对。表内排除最初找到胜法的序列。每一步都按各自分叉后的局面重新计算，下面列出原序列实际发生的购买。

| 训练图 | 首改 | 再改 | 第三次改动 | 原方案、允许改 1 / 2 / 3 次各自的胜局数 |
| --- | --- | --- | --- | --- |
| [6-34](horizon-prefix/6-34/fcd8455ea506a85e9e98ec95914f12c26dfe38df0b34a672a1e36f6979f4cd4b/summary.json) | 集市改学院 | 升级采石场改建英雄铸坊 | 建造改为升级学院 | 0/8、0/8、3/8、3/8 |
| [8-86](horizon-prefix/8-86/fcd8455ea506a85e9e98ec95914f12c26dfe38df0b34a672a1e36f6979f4cd4b/summary.json) | 集市改学院 | 升级采石场改升级伐木工坊 | 建造改为建英雄铸坊 | 0/8、0/8、0/8、4/8 |

学院花 4 木材、2 石材、2 宝石，英雄铸坊花 3 木材、2 石材、1 金属。6-34 的学院升级还需 2 金属、3 宝石，估计 6 回合回本，复测没有多赢。8-86 的伐木工坊升级花 4 石材、1 金属，估计 7 回合回本，单独加上这一步没有多赢。两组都在加入英雄铸坊后首次出现翻胜。建造会同时改变后续行动、资源和对方反应。两张已知胜图还不足以推出普遍的建筑优先级。

### 同图分别改变建筑、雇佣和两者

[第四轮又解出 7-56](observe/search/4ef11e8216ebbcbf4841167c3a39661a116a7dc9538df2f6af5032dd4d6c288b/windows/165467472a7267adb5faec73bda30205dd9826349577d09c2e149e44a9400056/step-4-8.json)。[四轮 356 次试走后的清单](observe/search/4ef11e8216ebbcbf4841167c3a39661a116a7dc9538df2f6af5032dd4d6c288b/windows/165467472a7267adb5faec73bda30205dd9826349577d09c2e149e44a9400056/history/b2bf3bf58be8a5dc1123f0a099861d2b495befd5b1f3a3c9151dfe659f6da353.json)含 940 张有过胜局的图，84 张仍未解。[7-56 的四路配对记录](horizon-prefix/7-56/ef6ba723499898776e874e3fc465459024022e6e1b3981a74f20c98d5b80f0a1/summary.json)共 36 局，沿用原先的三方地图、2 号席与前一阶段对手。每次都固定从第 1 回合起考虑投资，从第 16 回合起考虑改雇，控制好两组的决策时间。没有开放的改动交给原 AI 正常处理。

| 开放的改动 | 原序列的实际决策 | 原序列终局 | 新序列胜局 |
| --- | --- | --- | ---: |
| 无 | 原方案 | 26 回合负，损失 21 | 0/8 |
| 只改建筑 | 第 1 回合建集市，第 2 回合升级集市，第 4 回合建英雄铸坊 | 27 回合负，损失 19 | 0/8 |
| 只改雇佣 | 第 16、17 回合雇科尔穆、墨羽 | 22 回合负，损失 9 | 1/8 |
| 两者都改 | 前述三笔投资后，第 16、17 回合改雇尤诺、维岚 | 29 回合胜，损失 19 | 0/8 |

各组在新序列均有真实改动。投资会改变后续能买什么。只在选中这张图的原序列观察到组合翻胜，换序列后还丢掉了单独改雇的一局。适合保留在逐图方案库，不能作为稳定的组合收益。

### 交易还是补给

[第 5 轮结算](observe/search/4ef11e8216ebbcbf4841167c3a39661a116a7dc9538df2f6af5032dd4d6c288b/windows/165467472a7267adb5faec73bda30205dd9826349577d09c2e149e44a9400056/history/aa22bf2986c22ccd62572c9ca477b936fdc0954596771d73e9bd51b2fb4a9f8f.json)累计试走 445 次，有 941 张图赢过，83 张待解。6-112 在第 36 回合增加[前后排协同](observe/search/4ef11e8216ebbcbf4841167c3a39661a116a7dc9538df2f6af5032dd4d6c288b/windows/165467472a7267adb5faec73bda30205dd9826349577d09c2e149e44a9400056/step-5-7.json)，仍在第 37 回合胜，损失由 43 降到 42。新增胜图 [6-4](observe/search/4ef11e8216ebbcbf4841167c3a39661a116a7dc9538df2f6af5032dd4d6c288b/windows/165467472a7267adb5faec73bda30205dd9826349577d09c2e149e44a9400056/step-5-6.json) 经历了三个阶段。先调整集市与英雄铸坊，再在第 19 至 21 回合由招募日翼使者改成雇尤诺、索尔、洛凯，这条路线仍然失败。随后在第 22 回合开启补给策略。

[6-4 分步复测](horizon-prefix/6-4/9d03da50e18d710a249764cfd1cce3d890b73115f4ba08d065f1337d7b62e006/summary.json)保留前两段改动，只在原随机序列上比较是否优先制药。每次红莓药水用 2 木材、1 水晶。两次干预都处于敌人可能接近主将的局面。表中只列强制改动，AI 可以继续自行决定制作和使用。

| 补给改动 | 现金与实际使用 | 终局 |
| --- | --- | --- |
| 无 | 第 22 回合卖 5 石材，11 金到 16 金。下一回合才用药 | 第 35 回合负，损失 24 |
| 仅第 22 回合优先制药 | 保留 11 金，主将用药从 58 血到 74 血。第 24 回合卖 5 金属 | 第 34 回合负，损失 36 |
| 第 22 和 24 回合都优先制药 | 第 24 回合保留 7 金，若卖金属原可达到 22 金。主将用药从 58 血到 76 血。第 28 回合才卖 5 金属 | 第 47 回合胜，损失 50 |

最后一条路线从第 22 至 27 回合每回合都实际用药。这个例子说明可以比较延迟交易与即刻治疗的代价。多赢一次并没有同时减少损失，也没有证据支持所有图都这样用药。

## 这四种能力目前能做到什么

1. **地形。** [全图空间特征](../../../scripts/mistvale-evolution-observe-space.mjs)汇总各层已探索的地格、实际地形适应、路线、掩护和威胁。[接战落点](../../../scripts/mistvale-evolution-horizon-position.mjs)另算敌人通向友军的局部陆路。候选格位于最短路上时，以经过此格的已知最短路条数除以全部可能最短路条数，给通向主将和后排的路线加权。未知格可作为绕路可能，不能用来证明有射线或能拦住敌人。最多算六步，未模拟全部兵种移动代价、占位、跨层和下一轮绕路，不能保证是必经之路。
2. **兵种。** 前排看物理射线上的有效掩护，后排看射程、视线、高地和暴露，攻击看可集中火力的目标、预期攻击和主将威胁。引擎小图中，步兵掩护让弓手预期反击承伤从 14.46 降到 10.63，近战夹击让输出从 18.94 提到 26.11。实际落点评分用近似火力，仍有误差。按人数补齐三类兵仅作为实验对照。训练中因数量均衡而首改招募的 189 席，原来赢 57 席，连续补兵后赢 53 席。
3. **资源。** [预算](../../../scripts/mistvale-evolution-observe-budget.mjs)区分现金、五种材料、产量、买卖价、建造交易次数与补给。 [投资](../../../scripts/mistvale-evolution-horizon-spend.mjs)按卖价折算材料机会成本。净增产按当下产量、交易限制和库存折价，估计回本期为成本除以净增产再向上取整。净增产乘以剩余回合与 8 的较小值，再减成本，要求为正。主将有近身威胁或缺至少 12 点生命时限制投资。预留方案会尝试制作补给、改卖富余材料或落实升级，不能保证后续每回合都留足材料。领地易手、行动机会与未来需求没有精确估值。
4. **局面和模型。** [策略选择](../../../scripts/mistvale-evolution-horizon-policy.mjs)读取 12 个基本量、40 个空间量和 45 个经济量。已探索地图的汇总会丢失位置、单位对应关系和后续行动顺序。未知格、未见的敌人、地图种子和未来结果不作为输入。训练树尝试其中 27 项，最多两层。训练目标是同席胜负变化减去 0.1 倍超时变化，每张图权重相同，按地图扣除不确定性代价。局面分数有变化不保证启用的树真的使用这些变化。

**落点评分怎样变化。** 用拦截、协作、预计攻击、0.4 倍对敌方主将的攻击和 0.22 倍地形闪避相加，减去与自身生命有关的风险、致命暴露和偏离原落点的代价。风险用当前暴露火力加 0.18 倍可能接近的火力，再乘以 0.48 加上 6 除以当前生命与 8 的较大值。总分至少提高 4.5，且不能丢掉原有全部射击机会、降低对敌方主将的预计攻击或新增更严重的致命暴露。系数属于启发式估计，不能当作胜率。

### 移动一格，模型能察觉吗

对[36 张图学到的版本](horizon/7194b81fe5bb1a3f6cbbbbabdc4b86ff48466f84e028d19b583ac168a9c7c2f2/fit/495dfc2854ad0b0cf42230d9f3a58f454f8ccd3a21ea88660726ecc53da79545/sensitivity/before-12.json)复用第七阶段 128 对同一单位、相邻且移动消耗相同的真实合法落点。地形、防御和闪避各有 128 对发生变化，97 个观测量中有 128 对至少一项变化，允许分裂的 27 项中也有 128 对至少一项变化。实际启用的策略树却只有一个叶子，均选优先雇佣。128 局都已在第 1 回合选定策略，即使在第 5 回合强制重新评估也没有一对改选。具体招哪位英雄仍由当时的合法选项、阵容与库存决定。

[浏览器核验](../../../scripts/mistvale-evolution-horizon-browser.mjs)用断网 Chromium 读取封存的离线文件。训练图 2 的 0 号席逐条一致，模型 671 条，主将阵亡后由残军控制器接手 22 条。全席共 3,226 条命令到达相同终局。这一检查只验证浏览器和训练程序一致。

## 已完成对局的七种改法

[全部 24 批明细](horizon/7194b81fe5bb1a3f6cbbbbabdc4b86ff48466f84e028d19b583ac168a9c7c2f2/七案同局-前24块.html)含 72 张训练图，双人、三人、四人各 24 张，每张轮换所有席位，共 216 席，与上方 72 张独立开发图分开。其他席使用固定 V13.12。原方案让被测席用冻结基准。七个程序各自从同一原局分出，首次实际改动前的命令逐条对齐。程序从第一次改动起计五回合，每个己方回合最多改一次，合计至多三次。没有合法改动的程序沿用原局。下表只列实际干预的 1,331 个分支，胜负比较均在同一批席位内，不能相加。

| 程序 | 实际改动的席位 | 原胜 | 改后胜 | 救回 | 丢失 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 补兵种缺口 | 200 | 62 | 61 | 26 | 27 |
| 招募改雇英雄 | 178 | 53 | 64 | 27 | 16 |
| 把守要道 | 172 | 53 | 51 | 14 | 16 |
| 前后排协同 | 165 | 52 | 57 | 17 | 12 |
| 优先增产 | 216 | 66 | 58 | 22 | 30 |
| 预留补给或材料 | 200 | 64 | 55 | 14 | 23 |
| 改招一次后尝试掩护 | 200 | 62 | 63 | 22 | 21 |

预留方案按首次改动原因细分，54 席先做补给，由 14 胜变 16 胜。145 席先保升级，由 50 胜变 39 胜。另 1 席改卖富余材料，前后均未胜。触发场景不同，不宜直接比较两个子组。

### 占住要道后应不应该留守

[留守对照](horizon/7194b81fe5bb1a3f6cbbbbabdc4b86ff48466f84e028d19b583ac168a9c7c2f2/stay/73a0e1a63a17a11c2e6cfa729e58c53b836d7284cb8309326d1a214600f6fb56/through-11.json)只覆盖前 12 批的 108 席。原把守程序改动了 195 次落点，其中 104 次同一单位在该回合再次移动。对涉及的 69 席从开局重跑，直到它准备离开时才干预。只在规划视图中把该单位的剩余移动力设为零，仍允许原地攻击。再次提出移动时，才在规划视图标记已行动。实际命令始终按原引擎规则执行。其余 39 席保留原结果。

总计阻止 107 次移动，其中 3 次需要进一步限制。允许离开赢 34 席，尝试留守赢 33 席。留守救回 4 席，丢掉 5 席。以下两局均只有一次留守干预。之后对手和己方都重新决定行动，不能把终局归因于一次伤害变化。

| 同局位置 | 允许离开 | 留守 |
| --- | --- | --- |
| [图 23 的 3 号席](horizon/7194b81fe5bb1a3f6cbbbbabdc4b86ff48466f84e028d19b583ac168a9c7c2f2/stay/73a0e1a63a17a11c2e6cfa729e58c53b836d7284cb8309326d1a214600f6fb56/through-7.json)，第 17 回合 | 弓手 37 从 (29,12) 移到 (29,13)，攻击 35，29 回合负 | 留在高地 (29,12)，仍攻击 35，36 回合胜 |
| [图 22 的 2 号席](horizon/7194b81fe5bb1a3f6cbbbbabdc4b86ff48466f84e028d19b583ac168a9c7c2f2/stay/73a0e1a63a17a11c2e6cfa729e58c53b836d7284cb8309326d1a214600f6fb56/through-7.json)，第 12 回合 | 单位 45 从 (24,23) 移到 (21,21)，攻击 40，29 回合胜 | 留在 (24,23)，改攻 2，37 回合负 |

## 能否更快找到胜局

[24 批搜索对照](horizon/7194b81fe5bb1a3f6cbbbbabdc4b86ff48466f84e028d19b583ac168a9c7c2f2/fit/495dfc2854ad0b0cf42230d9f3a58f454f8ccd3a21ea88660726ecc53da79545/through-23.json)中，原本的 150 个未胜席位，旧的单次改动救回 48 席，七种多回合方案救回 69 席。共有 36 席两边都能赢，12 席仅旧方案能赢，33 席仅新方案能赢。合并能救回 81 席。这个数字允许试完全部候选。

限制每个未胜席的指令量，按全席命令累计，包含从开局复跑的前缀。超出余额的尝试耗尽预算，不能查看结果，不能继续。每批先用此前的数据冻结排序，再按已完成档案核算，当前批整批结束后才可学习。随机对照是从合并候选中无放回随机排列的精确期望。

| 每席上限相对原局 | 旧排序救回 | 新排序救回 | 随机排列期望 |
| --- | ---: | ---: | ---: |
| 一倍 | 9 | 11 | 11.50 |
| 两倍，主要比较 | 25 | 28 | 28.75 |
| 四倍 | 41 | 49 | 49.32 |

两倍上限合计 634,864 条命令，旧排序用掉 587,566 条，新排序用掉 585,701 条。搜索空间更大，但尚未证明排序优于随机。24 批逐批先选一路再看终局，基准 66 胜，自动选择 72 胜，救回 22 席、丢掉 16 席。这里每批模型不同，不能当作固定模型在新图上的胜率。最后一批拟合后，[第 24 批离线模型](horizon/7194b81fe5bb1a3f6cbbbbabdc4b86ff48466f84e028d19b583ac168a9c7c2f2/fit/495dfc2854ad0b0cf42230d9f3a58f454f8ccd3a21ea88660726ecc53da79545/before-24/portable.json)与[预先指定的第 12 批模型](horizon/7194b81fe5bb1a3f6cbbbbabdc4b86ff48466f84e028d19b583ac168a9c7c2f2/fit/495dfc2854ad0b0cf42230d9f3a58f454f8ccd3a21ea88660726ecc53da79545/before-12/portable.json)的模型与 HTML 哈希均相同。没有再记一次开发图胜场。

[逐席检查预算内未命中的原因](horizon/7194b81fe5bb1a3f6cbbbbabdc4b86ff48466f84e028d19b583ac168a9c7c2f2/fit/495dfc2854ad0b0cf42230d9f3a58f454f8ccd3a21ea88660726ecc53da79545/diagnosis/first-24.json)。两倍上限下，150 席中 28 席已经搜到，51 席至少有一种方案在限额内能赢，但没有按时搜到。2 席所有赢法都太长。69 席试完现有程序也没有赢法。前 51 席需要改善选择顺序，后 69 席需要产生新的候选。这里用已知结果计算上限，不会把最快胜路透露给排序器。

后 12 批训练图另行检查两项改进。[预算内重排](../../../scripts/mistvale-evolution-horizon-budget.mjs)比较两种方案在相同历史图上的互补胜局，计入两次试走所需的成本，在一次真实失败后用剩余指令重新排序。[遇到合法机会再选](../../../scripts/mistvale-evolution-horizon-offer.mjs)只看当前可执行动作，允许放弃本次机会，等待其他方案。训练时以继续等待后续雇佣的实际收益为对照，每个程序只有第一次机会，接受后仍执行该程序。两者按批先预测再学习，独立开发图不回流。

[按机会选择的复核](horizon/7194b81fe5bb1a3f6cbbbbabdc4b86ff48466f84e028d19b583ac168a9c7c2f2/fit/495dfc2854ad0b0cf42230d9f3a58f454f8ccd3a21ea88660726ecc53da79545/offers/506fbce809d21b3ee86e29f137efbceeae1d0376150d666588300244f9f87b5d/through-11.json)从开局独立运行 9 席，放弃了 39 个决策时点，2 席最终接受改动，7 席没有改动。全席合计 28,886 条命令，实际选项、选择时点、修改命令和终局均与逐步读取原局机会的预测相符。这一批用于调试。后半段[12 批新机会的对照](horizon/7194b81fe5bb1a3f6cbbbbabdc4b86ff48466f84e028d19b583ac168a9c7c2f2/fit/495dfc2854ad0b0cf42230d9f3a58f454f8ccd3a21ea88660726ecc53da79545/offers/506fbce809d21b3ee86e29f137efbceeae1d0376150d666588300244f9f87b5d/through-23.json)中，108 席选雇佣 62 次、前后排协同 11 次、招募后掩护 12 次、把守 5 次、保留原方案 18 次。新规则 31 胜，基准 32 胜，原先的选路模型 33 胜。同期[两倍预算重排](horizon/7194b81fe5bb1a3f6cbbbbabdc4b86ff48466f84e028d19b583ac168a9c7c2f2/fit/495dfc2854ad0b0cf42230d9f3a58f454f8ccd3a21ea88660726ecc53da79545/replan/ff92068532fdf4a0f4b52620f89c77121ca6c2eee570a530987eaa3d7509d89c/through-23.json)在 76 个未胜席中救回 12 个，原先的联合排序救回 15 个，随机排列期望 16.02 个。两项改动均保留为实验。

## 连续搜索与复核

运行 `node scripts/mistvale-evolution-horizon-status.mjs` 查看当前快照。它读取最近完成的整批对照和已核验的难图清单。重启核验时，早期批次输出的计数可能较小，快照不会被早期结果覆盖。

实验有明确的预算。七种程序的训练对照共 24 批。第 4、8、12、16、20、24 批后的搜索模型各用于一轮难图尝试。每轮都从同一批 89 张图里寻找没试过的策略，已赢的图仍能改进。训练和难图搜索各有独立进程锁。要从中断处接续，按下面顺序运行对应任务。已完成的批次会校验并复用。

```powershell
node --import ./scripts/mistvale-v13-fast.mjs scripts/mistvale-evolution-horizon-games.mjs --count 24 --threads 6
node scripts/mistvale-evolution-horizon-fit.mjs --count 24 --follow
node scripts/mistvale-evolution-horizon-budget-test.mjs --count 24 --follow
node scripts/mistvale-evolution-horizon-offer-fit.mjs --count 24 --follow
node --import ./scripts/mistvale-v13-fast.mjs scripts/mistvale-evolution-horizon-rescue.mjs --until 6 --threads 3 --follow
```

在仓库根目录运行。每个批次包括三张完整轮换图，编号从 0 开始。保留训练、核验、失败和各阶段的模型文件。已封存实验的源码版本变化会生成新的目录。

```powershell
node scripts/mistvale-evolution-horizon-compare.mjs --count 24
node scripts/mistvale-evolution-horizon-diagnose.mjs --count 24 --verify
node scripts/mistvale-evolution-horizon-examples.mjs --count 24 --verify
node scripts/mistvale-evolution-horizon-fit.mjs --count 24 --verify
node scripts/mistvale-evolution-horizon-streams.mjs --i 2 --seat 0 --arm line --streams 8 --verify
node scripts/mistvale-evolution-horizon-streams.mjs --i 4 --seat 2 --arm growth --streams 8 --verify
node scripts/mistvale-evolution-horizon-prefix.mjs --verify
node scripts/mistvale-evolution-horizon-extend.mjs --verify
node scripts/mistvale-evolution-horizon-growth.mjs --id 6-34 --verify
node scripts/mistvale-evolution-horizon-growth.mjs --id 8-86 --verify
node scripts/mistvale-evolution-horizon-factor.mjs --verify
node scripts/mistvale-evolution-horizon-supply.mjs --verify
node scripts/mistvale-evolution-horizon-eval.mjs --n 12 --index 5 --count 2 --verify
node scripts/mistvale-evolution-horizon-review.mjs --verify
node scripts/mistvale-evolution-horizon-stay.mjs --count 12 --verify
node scripts/mistvale-evolution-horizon-offer-replay.mjs --j 11
node scripts/mistvale-evolution-horizon-sensitivity.mjs --n 12 --verify
node scripts/mistvale-evolution-horizon-browser.mjs --n 12
node --import ./scripts/mistvale-v13-fast.mjs --test --test-concurrency=1 tests/mistvale-evolution-horizon-*.test.mjs
```
