# hunt0 多人局回顾实验

实验范围取自 [rival-panel](inlet/rival-panel/2c9dee48f51be27c52b41c46579f85220c33c01f09efeeee9e5cb069a9b4dcd0/plan.json) 已封档的 SEARCH 前缀，从 selfplay-loop 编号 0 到 90。依照原有条件纳入全部三人、四人、击败主将且没有城镇行动次数限制的地图。共 11 张、39 席。策略已有历史搜索发现记录，样本可能与发现、调试和筛选过程重合。**以下数字仅供回顾，不作为独立评估或晋级依据。**

## 对战方法

- 每个席位独立从开局运行一次，其他席位各自使用 V13.12。实验运行 [scout-transfer 使用的同一工厂函数](../../../scripts/mistvale-evolution-inlet-scout-pool.mjs) 创建固定的 `hunt0`，所有地图和席位使用相同配置。
- 前四回合保留原版动作。第 5 回合由 `wing3` 以 `v5` 方案优先向第二个可选对手推进，第 6 回合切换至 `hunt`，偏好远程，按当前首选目标重组，持续至第 13 回合。没有配置主动储备号角。其余行动回到 V13.12。
- 两组参照均取自已封档的同图、同席记录。原版指全部席位使用 V13.12 的一场对局，按每个席位读取结果。当前方案指三人用 `marksman`、四人用 `pair`，各自按平常优先顺序选择目标。没有根据终局挑选最有利的对手。
- 运行前核对 91 个上游封档的串联摘要、地图票据、地形和输入来源。每席检查参照对局的请求与内容哈希、初始战斗状态、终局、零修复记录，以及试验与各自原版对局在首次干预前的全部指令。试验命令需和同一位置的引擎记录逐条一致。所有轮换结束后，再以原生规则回放新档案并重算汇总。

## 同席结果

| 人数 | 地图 | 全席 V13.12 | 当前方案 | hunt0 | 相对当前转胜 / 转败 | 胜席增加 / 持平 / 减少的地图 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 三人 | 5 | 5/15 | 7/15 | 10/15 | 5 / 2 | 3 / 1 / 1 |
| 四人 | 6 | 6/24 | 8/24 | 3/24 | 2 / 7 | 1 / 1 / 4 |
| 合计 | 11 | 11/39 | 15/39 | 13/39 | 7 / 9 | 4 / 2 / 5 |

三人图中，hunt0 比 marksman 多赢 3 席。它在 468016 和 468046 上全席获胜，在 468004 上却丢掉两场原胜局。四人图中，hunt0 比 pair 少赢 5 席。各地图等权后，三人图平均差为 +20.0 个百分点，四人图为 −20.8 个百分点，全部为 −2.3 个百分点。39 席中，hunt0 相对全席 V13.12 转胜 7 席、转败 5 席。新对局共 25,738 条指令，468083 席位 0 超时，按未胜计。

**建议保留 hunt0 作为三人局的试走方案。四人局暂不扩大使用。** 三人实际只有 5 张图，需要用后续未参与选策的整图确认。同一地图的多席试走彼此相关。

### 胜出席位

席位从 0 开始，每个数字代表该席单独受控时获胜。点击地图编号可查看同席的终局和指令摘要。

| 地图 | 人数 | 全席 V13.12 | marksman 或 pair | hunt0 |
| --- | ---: | --- | --- | --- |
| [468004](inlet/rival-hunt/ad2d48db3f5d1b7cd60f549facdc3e0ce2b76442f20a67d4fd3a3e7b8e9fd390/map-4/rows.json) | 3 | 2 | 0、1、2 | 2 |
| [468011](inlet/rival-hunt/ad2d48db3f5d1b7cd60f549facdc3e0ce2b76442f20a67d4fd3a3e7b8e9fd390/map-11/rows.json) | 4 | 3 | 0、1 | 无 |
| [468016](inlet/rival-hunt/ad2d48db3f5d1b7cd60f549facdc3e0ce2b76442f20a67d4fd3a3e7b8e9fd390/map-16/rows.json) | 3 | 0 | 0 | 0、1、2 |
| [468029](inlet/rival-hunt/ad2d48db3f5d1b7cd60f549facdc3e0ce2b76442f20a67d4fd3a3e7b8e9fd390/map-29/rows.json) | 4 | 2 | 1、3 | 无 |
| [468046](inlet/rival-hunt/ad2d48db3f5d1b7cd60f549facdc3e0ce2b76442f20a67d4fd3a3e7b8e9fd390/map-46/rows.json) | 3 | 1 | 0、2 | 0、1、2 |
| [468053](inlet/rival-hunt/ad2d48db3f5d1b7cd60f549facdc3e0ce2b76442f20a67d4fd3a3e7b8e9fd390/map-53/rows.json) | 4 | 1 | 0 | 无 |
| [468062](inlet/rival-hunt/ad2d48db3f5d1b7cd60f549facdc3e0ce2b76442f20a67d4fd3a3e7b8e9fd390/map-62/rows.json) | 4 | 2 | 0、2 | 2 |
| [468067](inlet/rival-hunt/ad2d48db3f5d1b7cd60f549facdc3e0ce2b76442f20a67d4fd3a3e7b8e9fd390/map-67/rows.json) | 3 | 0 | 0 | 0 |
| [468080](inlet/rival-hunt/ad2d48db3f5d1b7cd60f549facdc3e0ce2b76442f20a67d4fd3a3e7b8e9fd390/map-80/rows.json) | 4 | 3 | 0 | 1、3 |
| [468083](inlet/rival-hunt/ad2d48db3f5d1b7cd60f549facdc3e0ce2b76442f20a67d4fd3a3e7b8e9fd390/map-83/rows.json) | 4 | 2 | 无 | 无 |
| [468088](inlet/rival-hunt/ad2d48db3f5d1b7cd60f549facdc3e0ce2b76442f20a67d4fd3a3e7b8e9fd390/map-88/rows.json) | 3 | 1 | 无 | 0、2 |

### 失败线索

四人局 24 席都有第 5 回合的突击攻击，但只有 3 席最终获胜。18 席在第二次突击攻击时更换了目标阵营。其中 13 席在第二次攻击所在回合结束时首个目标阵营仍未出局，这 13 席只有 1 席胜出。下一步可在相同开局上对比“继续追击首个主将”和“重组后重新选敌”，检验换敌时机。当前统计无法说明提前换敌导致失败。

三人图 15 席中有 13 席第 5 回合发起突击攻击。468067 席位 1 和 2 的策略没有记下直接攻击，均未胜。若第一个被攻击的阵营在第 5 回合结束前已经出局，三人图有 5 席符合且全部获胜，四人图也有 5 席符合，但只胜 1 席。这种统计包含敌方之间的交战，无法认定由我方完成击杀。

以上突击统计仅取 `orders[seat]` 中标为 `strike` 的事件，不包含回到 V13.12 之后的普通攻击。按第 5 回合事件的 `opponent` 或之后事件的 `focus` 加上受控席位，对人数取余得到实际阵营编号，再以原生结果 `outAt` 核对阵营退出回合。若退出回合与第二次攻击回合相同，不计入该回合结束后仍在场的组。

## 复核

[脚本](../../../scripts/mistvale-evolution-inlet-rival-hunt.mjs) · [版本配置](inlet/rival-hunt/ad2d48db3f5d1b7cd60f549facdc3e0ce2b76442f20a67d4fd3a3e7b8e9fd390/plan.json) · [汇总与各图变化](inlet/rival-hunt/ad2d48db3f5d1b7cd60f549facdc3e0ce2b76442f20a67d4fd3a3e7b8e9fd390/summary.json) · [运行与复核日志](inlet/rival-hunt/ad2d48db3f5d1b7cd60f549facdc3e0ce2b76442f20a67d4fd3a3e7b8e9fd390/verification.txt)

```powershell
node scripts/mistvale-evolution-inlet-rival-hunt.mjs --verify
```

`--verify` 只读复核。首次执行 `--run` 会从头对战并自动复核，已封存的任务可直接复用。对战与复核均在一个进程中串行运行。
