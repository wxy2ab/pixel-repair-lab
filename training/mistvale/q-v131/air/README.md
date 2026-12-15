# 云翼族和潮汐海族的候选战术 / Skywings and Tidekin trials

每个地图种子和首发座位固定。相同对局分别由原版 V13 和候选策略指挥目标席位，其余席位各自运行 V12.4。覆盖双人、三方和四方地图，含全雾单次操作及多项限次。此处为选型实验，共 90 张训练图、246 局。各组地图不同，胜场只适合在同组对照。正式成绩见独立评测。

| 组 | 地图 | 原版 V13 胜局 | 同席候选胜局 |
| --- | ---: | ---: | --- |
| 0 | 36 | 6 | 快速集中晋升 9，先发展再晋升 8 |
| 1 | 30 | 4 | 两个绕行抢攻方案各 2，均撤回 |
| 2 | 24 | 0 | 要塞防御与收复产业 7 |

快速集中晋升依靠圣堂英灵殿路线，用荣光花环让多名邻接的单位同时获得晋升经验，转职后领主通过组合借用远程攻击。先发展方案优先提高金币来源。要塞方案优先保障远程兵和领主，战斗后检查是否有机会收复被夺的本土产业。出手前会根据当前地形、射程、反击风险和可衔接的攻击重新评分。样本有限，第三组中云翼族只赢下 2 场，潮汐海族赢下 5 场。不能由此推断全部地图上的改进。

Each group uses identical openings and seats for the original V13 and the candidates. Every other army is controlled independently by V12.4. Groups use different training maps. The two direct rush candidates in group 1 were rejected. In the release candidate library, index 2 means protecting the capital and recapturing town sites. The number 2 in historical group 1 refers only to that group's archived rush experiment. Live inclusion is decided separately by the parent model.

每组的 JS 文件保存当时的策略代码。JSONL 按行保存地图生成参数、座位、候选编号、行动摘要、战果和晋升统计。JSON 保存参数和文件摘要。以下命令从各自的代码快照复验。使用 Node 24.14.1。

Each replay loads the corresponding JS snapshot. JSONL rows store map parameters, seats, command hashes, outcomes and promotion counts. The JSON manifest records the inputs and file hashes. Run with Node 24.14.1.

```sh
node --import ./scripts/mistvale-v13-fast.mjs scripts/explore-mistvale-v131-air.mjs 0 36 -1,0,1 3 --verify
node --import ./scripts/mistvale-v13-fast.mjs scripts/explore-mistvale-v131-air.mjs 1 30 -1,2,3 3 --verify
node --import ./scripts/mistvale-v13-fast.mjs scripts/explore-mistvale-v131-air.mjs 2 24 -1,2 3 --verify
node --test tests/mistvale-v131-air.test.mjs
```
