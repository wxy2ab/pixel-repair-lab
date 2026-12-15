# V13.1 限次经营实验 / V13.1 capped economy trials

这是候选策略开发数据。两批共 90 张训练图、270 局。每图固定出生位置、阵容、经济和胜利条件。让首版 V13 和两种候选各指挥同一席一次，其余各席均由 V12.4 独立指挥。选取的地图编号在 550000000 至 554999999 区间。这些对局只用于开发，正式胜率以独立换位评测为准。

## 如何把生产转为战力

- 首轮实验比较两种调度方式。第一种在市场能支持整批交易后，将剩余资源换成远程部队。第二种将新兵聚集在邻格，用荣光花环让多名新兵同时获得晋升经验。
- 第二批优先把深层矿井升至矿车井道，并把石墙堡升至铁卫城。两处合计每回合产出 5 份金属，满足按 5 份整批出售的条件。出售时根据现有库存、生产和升级需要预留材料，受攻时可降低最低交易额。普通招募仍按金币和城堡空位进行。每次决策都按当前地图的余下次数询价。
- 两条路线都会检查领主伤势、可用护具、远程组合、兵种晋升和经营目标。战术执行沿用 V13 的集结、拦截、搜索和移动。第二批更换了集结和出击节奏，因此跨批成绩同时受地图和战术影响。

| 批次与子集 | V13 | 整批交易 | 集体晋升 |
| --- | ---: | ---: | ---: |
| 初版，36 图 | 14 | 15 | 16 |
| 修订版，54 图 | 19 | 24 | 20 |
| 修订版，每回合 1 次操作，9 图 | 4 | 4 | 3 |
| 修订版，每回合 2 次操作，27 图 | 12 | 11 | 11 |
| 修订版，每回合 3 次操作且分项限次，18 图 | 3 | 9 | 6 |

表内为获胜局数。所有地图每回合至多交易一次。分项限次地图还限制建设、制造、训练各一次。修订版在每回合两次操作的地图上，第八回合平均兵力由 9.42 提升至 12.67，收入由 14.27 提升至 16.56，胜场仍少了一局。云翼族在第二批的 9 张图上三种策略都没有取胜。各组样本小，种族、地图和座次分布有相关性。对每种情况都应先与原策略比较再决定是否启用。

## 复验 / Reproduction

在训练包根目录运行，推荐 Node 24.14.1。脚本自动载入 Node 加速器。以下命令使用每批保存的候选源码，重建全部三组对局并逐字比较数据。末尾的 3 是并行线程数。在单独副本中使用 `--write` 会改为从游戏源码采样并保存一批新数据。

Run from the training kit root under Node 24.14.1. Each batch stores its controller source, raw records and summary. The simulator rotates private information to the acting side. Every map uses one fixed seat for three runs against V12.4 opponents. These paired games are development data only. The second batch prioritizes metal production, trading surplus for immediate reinforcements, and optional group promotions. The audit compares command hashes, outcomes and the complete data files. Use a separate copy for new sampling.

```sh
node --test tests/mistvale-v131-economy.test.mjs
node scripts/explore-mistvale-v131-economy.mjs 0 36 3 --verify
node scripts/explore-mistvale-v131-economy.mjs 1 54 3 --verify
```

每行 `arm` 表示控制器。−1 为首版 V13，0 为整批交易，1 为集体晋升。每行记录地图配置、地形摘要、座次、指令摘要、终局、招募、出售、集体晋升和攻击次数。每个 `stats.early` 元组依次保存回合、金币、每回合收入、己方在场人数。达到第 4、8、12 回合且领主仍在场的席位有对应记录。
