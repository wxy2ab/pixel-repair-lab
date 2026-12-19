# 限次地图的开局选择、反复补搜和新图训练

2026 年 12 月 18 日。实战每个席位只选一次开局。离线搜索可以在同图同席尝试多条路线，胜局还可以继续改。以下统计分开报告这三件事。

## 第 204 批时的复查

- [前 79 次访问](inlet/lessons/22f5a1f3aae9066d3f45f65f12eb7f12df9b73a5f0a0e3ba216b063929affbcc/polish/visit-79.json)改善 46 条旧胜局，其中 8 条多次改善。合计少损 125 人、少用 67 回合。已有 [18 张定向补图](inlet/lessons/22f5a1f3aae9066d3f45f65f12eb7f12df9b73a5f0a0e3ba216b063929affbcc/gap/map-18.json)和 [10 张常规图](inlet/lessons/22f5a1f3aae9066d3f45f65f12eb7f12df9b73a5f0a0e3ba216b063929affbcc/variety/map-10.json)完成索引。定向补图中，[前 17 张的补搜](inlet/gap-retry/1ea8f7e15b102a9c37398c0fdd6eb6ec6be1202b12a7bc1e03dc1127d2f0bbd8/map-17.json)在首轮未解的 28 席里找回 13 席。
- [第 200–204 批](inlet/purse/57c769399ac429ab8e7f6b81e570ce58b18c06b965f3233fc45408e8ca0d8428/batch-204.json)共 360 席。实战新首选 118 胜，原版 113 胜，当批 Grid 112 胜。相对 Grid 有 30 席转胜、24 席掉胜。新首选双人 44/80，三方 42/120，四方 32/160。这是后续训练图上的逐批预测，独立开发对照仍在进行。
- [第 201–204 批补搜](inlet/purse-reserve/c428b06b9a24fba86ab8983fad311ac85b77d9dbc41430c4a4e5775f32b94218/batch-204.json)各计 864 局，按历史收益解出 175 席、改善 10 席，轮流补搜解出 177 席、改善 8 席。指令受限时分别解出 171、172 席。四批累计每多解一席记 2 分，每多改善一席记 1 分，每次重复扣 0.04 分。相对得分为 −1.96，[第 205 批](inlet/purse-reserve/c428b06b9a24fba86ab8983fad311ac85b77d9dbc41430c4a4e5775f32b94218/ready-205.json)已自动选用轮流补搜，保留模型对照。
- 第 200–202 批的 216 席中，66 席首选失利但有别的路线能赢，78 席五路全败。一次行动的领主局 67 席全选原版，其中 25 席错过胜法。[改选试验](../../../scripts/mistvale-evolution-inlet-purse-switch.mjs)在连续三批同类局只用一种开局，且己方种族和详细局面两种模型各自多赢、超时都不增加时，分别试这两种模型和两者一致才切换的方案。第 203 批已在封存前产生，回算分别多赢 2、1、1 席。[第 204 批](inlet/purse-switch/cc061881976ad8c87d9d74e061a8a7b858c70b3491fb59aaa7843966d2060107/batch-204.json)提前固定选择，分别少赢 1、少赢 1 和持平。三种方案继续单独比较，没有上线。

在仓库根目录运行 `node scripts/mistvale-evolution-inlet-purse-status.mjs` 查看最新计数、未解原因、三种改选的后续表现和下一批补搜决定。独立评测只显示文件数量。

## 已有胜局还能改多少

[前 49 次访问](inlet/lessons/22f5a1f3aae9066d3f45f65f12eb7f12df9b73a5f0a0e3ba216b063929affbcc/polish/visit-49.json)从 [2,509 条起始轨迹](INLET-REVISIT.md)中选取。165 次尝试得到 162 条新轨迹，其中 141 条仍赢，39 次修改获选。30 条原胜局有改善，其中 6 条多次改善。合计少损 88 人、少用 52 回合。队列会优先选有改善空间且模拟便宜的局，不能按这个比例推算全部胜局。

[6767 图第 2 席](inlet/lessons/22f5a1f3aae9066d3f45f65f12eb7f12df9b73a5f0a0e3ba216b063929affbcc/polish/visit-48.json)原局 48 回合胜、损兵 6。第 13 回合调整掩护，改成 19 回合胜、损兵 4。保留这条命令，再改第 14 回合的掩护，得到 18 回合胜、损兵 4。多改第 12 回合反而要 45 回合、损兵 5。这一席贡献了总节省回合数里的 30 回合。

[12 张定向补图](inlet/lessons/22f5a1f3aae9066d3f45f65f12eb7f12df9b73a5f0a0e3ba216b063929affbcc/gap/map-12.json)共 170 条按席记录，去重后 110 条轨迹，37 条获胜。基线及四种中盘变化全部失败的 20 席又做了[第二轮补搜](inlet/gap-retry/1ea8f7e15b102a9c37398c0fdd6eb6ec6be1202b12a7bc1e03dc1127d2f0bbd8/map-12.json)，80 次尝试新增 74 条轨迹，8 席找到了胜法，12 席仍未解。432002 第 1 席改雇佣英雄后 27 回合胜、损兵 31，改招兵后 43 回合胜、损兵 84。432000 第 1 席和 432003 第 1 席都只有商队开局能赢。追加样本只用于离线搜索诊断。

[432001 第 1 席](inlet-sanctum/README.md)另做了 10 种走法，仍无胜法。突进曾让敌将只剩 3 血，换到同类另外五席却从两胜退到零胜。这套走法保留在实验档。[快照加速试验](inlet-polish-cache/README.md)的 9 条分支复核了 6,818 条指令，含重建和复核预计节时 9.7%，当前正式队列未启用该加速。

## 一次开局能赢多少

[第 184–199 批](inlet/purse/57c769399ac429ab8e7f6b81e570ce58b18c06b965f3233fc45408e8ca0d8428/batch-199.json)的 384 张限次训练图共有 1,152 席。每次只替换一个席位，其余席位用 V13.12。相同对局随机流下比较原版、雇佣英雄、招兵、商队、建设。每批先固定模型，再读本批结果。历史数据也用于选择模型结构，下表属于探索性结果。

| 人数 | 席数 | V13.12 胜 | 当批 Grid 胜 | 新首选胜 |
| --- | ---: | ---: | ---: | ---: |
| 双人 | 256 | 117 | 127 | 125 |
| 三方 | 384 | 121 | 120 | 131 |
| 四方 | 512 | 116 | 123 | 141 |
| 合计 | 1,152 | 354 | 370 | 397 |

[拟合器](../../../scripts/mistvale-evolution-inlet-purse-fit.mjs)按人数平衡地图权重，学习各开局相对原版的收益，胜记 1，超时扣 0.18。城镇一次行动时只用额度和胜利条件，多次行动时再用己方种族、人数、富裕度、模式和雾。相对当批 Grid 新得 106 胜、丢 79 胜，超时 107 → 104。双人仍少 2 胜。更细的局面特征、等到第 5 回合再决定、按近期表现选模型分别得到 385、377、374 胜。现有样本不足以否定延迟决策或更细局面分析。

[第 200 批](inlet/purse/57c769399ac429ab8e7f6b81e570ce58b18c06b965f3233fc45408e8ca0d8428/batch-200.json)在开局规则固定后收到。72 席中新首选赢 22 席，当批 Grid 赢 21 席，原版赢 23 席。当前证据不足以支持更换默认 AI。这里的当批 Grid 会随训练变化，与独立对照固定使用的第 187 批 Grid 有区别。

## 同样预算下能解多少席

先按每席三次请求比较，连重复请求也计费。旧 Grid 覆盖 627 席，新首选加固定两次覆盖 639 席，新首选加自适应两次覆盖 641 席。后两者改善原首选胜局分别为 126、117 席。单独更换两次尝试的排序，收益很小。

[按实际对局调度](../../../scripts/mistvale-evolution-inlet-purse-pool.mjs)利用同图所有席位的全原版对局完全相同这一点。每批 24 图共 72 席，先付 24 局原版，再付每席两条非原版路线，保留固定三次请求的全部结果。核对原版的指令摘要、胜方、回合、超时和指令数，损兵按席保留。再付 48 局，每改一个席位都算一局。总量 216 局。只要已有胜法，就保留它。新胜法必须严格改善至少一条当前未被其他胜法超越的记录，回合、损兵不能有一项增加。平手、重复或只改善已淘汰记录均不给分。

[修正后的历史回算](inlet/purse-reserve/c428b06b9a24fba86ab8983fad311ac85b77d9dbc41430c4a4e5775f32b94218/batch-199.json)比较 16 批。基础 2,688 局能解 639 席。表中每行都增加 768 局。「改善」只计追加尝试改善了基础胜法的席数。最后一列在各批基础指令数的 120% 处截断，跨过上限的整局不计，后面的局也不能跳着挑。

| 补搜目标 | 走法选择 | 解出席数 | 改善 | 指令数 | 限指令解出 |
| --- | --- | ---: | ---: | ---: | ---: |
| 每三次一次改胜局 | 轮流 | 696 | 25 | 7,109,062 | 680 |
| 每三次一次改胜局 | 历史收益 | 708 | 33 | 7,258,973 | 689 |
| 每六次一次改胜局 | 轮流 | 707 | 15 | 7,103,822 | 691 |
| 每六次一次改胜局 | 历史收益 | 715 | 19 | 7,242,757 | 698 |
| 每两次一次改胜局 | 轮流 | 685 | 39 | 7,117,498 | 671 |
| 每两次一次改胜局 | 历史收益 | 700 | 44 | 7,286,077 | 681 |

每三次一次改胜局时，排序比轮流多解 24 席，也漏掉对方能解的 12 席。16 批里 7 批更多、6 批相同、3 批更少。全五路合计只能解 726 席，剩余 426 席需要菜单外的走法。过去四批落后就自动退回轮流的版本解出 702 席，第 191 批回退错失 6 席，尚未证明这个回退条件可靠。

这是在完整训练表上按购买顺序逐条揭示结果的预算模拟。学习排序仍使用较早批次完整五路标签。实际收集全表要花更多对局。先前版本把同成绩的不同走法也记作进步，[原档及源码](inlet/purse-reserve/53c21c93306f8f1e54b36fb46e7940c2b4827fbbe57a0a3592f80981f1896420)单独保留，以上使用重新拟合的修正版。补搜的后续检验从第 201 批开始。

## 后续训练和独立检验

- [新图接续训练](../../../scripts/mistvale-evolution-inlet-purse-stream.mjs)跟随 1,080 张常规图。其中 720 张限次图共 2,160 席，每 12 张先封存全部开局选择和补搜模型，再读取逐图结果。下一组拟合时加入这 12 张的完整五路记录。起点取第 200 批开打前模型。其余 360 张继续由常规图队列处理。第一个窗口用于核对接入，第二个窗口起单列后续表现。[最初 4 张限次图](inlet/purse-stream/d2f1c881bc91e65856b5329c9080a7edb73ad656a0f9b346d4e5fd2d420fd446/map-5.json)共 12 席，新首选 4 胜，原常规图选路 5 胜，全表能解 8 席。
- [独立开发对照](inlet-purse-panel/verified.json)预先锁定了第 14987–15004 批，648 图、1,944 个轮换席位。主比较为 1,296 个限次席位与固定 Grid 第 187 批。786 席需要新打，510 席与原版完全相同，648 个不限次席位仍用 Grid。复用部分核对原对局和指令。全部新旧配对封存前不报告胜率，不以中途结果改参数。
- [离线试用包和核验](inlet-purse-web/README.md)在断网浏览器验证了 9 场训练局，本席共 8,226 条决策，两种布局均逐条相符。当前未更换正式 AI。

从仓库根目录核验固定截面。训练进程运行期间无需重复启动。

```powershell
node --test --test-concurrency=1 tests/mistvale-evolution-inlet-purse*.test.mjs
node scripts/mistvale-evolution-inlet-purse.mjs 204 --verify
node scripts/mistvale-evolution-inlet-purse-reserve.mjs 204 --verify
node scripts/mistvale-evolution-inlet-purse-switch.mjs 204 --verify
node scripts/mistvale-evolution-inlet-purse-stream.mjs 10 --verify
node scripts/mistvale-evolution-inlet-purse-panel.mjs --verify
```

中断时可分别恢复。前三项依赖上游配对训练，第四项依赖常规新图，第五项等待开发对照的全套旧记录后才汇总。

```powershell
node scripts/mistvale-evolution-inlet-purse.mjs 210 --follow
node scripts/mistvale-evolution-inlet-purse-reserve.mjs 210 --follow
node scripts/mistvale-evolution-inlet-purse-switch.mjs 210 --follow
node scripts/mistvale-evolution-inlet-purse-stream.mjs 1080 --follow
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-purse-match.mjs --run
```
