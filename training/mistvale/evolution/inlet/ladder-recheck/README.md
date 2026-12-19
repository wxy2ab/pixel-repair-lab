# Ladder 首次攻击对照

固定使用 `selfplay-attack-feed` 已封存的第 0–4 页，共 30 张 SEARCH 图、90 席。每一页只用此前完整页训练，各页开测前分别有 0、17、35、53、70 条去重标签。冷启动席、未触发席、所有失败和超时都保留。按动作实际落地的轨迹计分，别名不重复计入。每种方法都按相同地图和座次统计。

**这次只检查原 Shoal 对局中首次符合条件的攻击。** 接受替换时同一单位换目标或武器，本回合剩余动作重新规划，下一回合交还原控制器。拒绝时记原局结果。Ladder 仅能在第 21 回合及之前替换。完整 Ladder 可以继续寻找下一次机会和友军配合，本对照不评估这两项。未重新运行对局，没有独立新图胜率结论。

## 对照结果

| 方法 | 实际换招席 | 胜 | 救回 | 丢胜 | 双胜严格改进 | 超时 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Shoal | 0 | 31 | 0 | 0 | 0 | 2 |
| trade | 57 | 29 | 5 | 7 | 3 | 5 |
| protect | 75 | 27 | 7 | 11 | 5 | 7 |
| Watchtower | 16 | 33 | 2 | 0 | 1 | 2 |
| Watchtower 截止第 21 回合 | 16 | 33 | 2 | 0 | 1 | 2 |
| Ladder 仅用胜负差 | 18 | 31 | 1 | 1 | 2 | 4 |
| Ladder 有符号评分 | 13 | 31 | 0 | 0 | 1 | 2 |

救回和丢胜均相对 Shoal。严格改进指两边都胜利时，回合与损失均不增加且至少一项下降。Ladder 有符号评分优先用胜负差，同胜时额外奖励或惩罚严格优劣，系数为 0.12。仅用胜负差的对照保留相同训练权重、正则和阈值。

| 分组 | 席位数 | Shoal 胜 | trade 胜 | protect 胜 | Watchtower 胜 | Ladder 胜 | Ladder 换招 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 双方 | 20 | 10 | 10 | 8 | 12 | 10 | 4 |
| 三方 | 30 | 8 | 8 | 11 | 8 | 8 | 6 |
| 四方 | 40 | 13 | 11 | 8 | 13 | 13 | 3 |
| 首次机会早于第 10 回合 | 15 | 9 | 3 | 5 | 9 | 9 | 1 |
| 第 10–19 回合 | 56 | 19 | 21 | 17 | 20 | 19 | 11 |
| 第 20 回合起 | 9 | 1 | 3 | 3 | 2 | 1 | 1 |
| 无可控机会 | 10 | 2 | 2 | 2 | 2 | 2 | 0 |

人数与时段分别分组，不合并求和。晚期 9 席中有 4 席超过 Ladder 期限。两种学习头只有 6 席选了不同动作，胜负差来自两张双人图。

- 7641 图 0 席第 21 回合，旧头给 trade 与 protect 的分数分别为 0.09756、0.09596，选择了获胜的 trade。Ladder 评分 0.05974、0.07101，选中败局。移除有符号项也会选 protect。
- 7677 图 0 席第 17 回合，旧头给 trade 的分数为 0.07807。Ladder 给 0.01457，低于 0.04 阈值，保留原败局。仅用胜负差的分数为 0.04300，可命中这次替换。

这里的分数是线性模型预测值。样本尚小，无法断言加入有符号项改善了总体胜率或一定导致退化。

## 复核

快照为 `3420ae7921dcbc95d8e86f20a04f605059644b6b00f56ad3b8576c7877028c83`。`tickets.json` 保留训练前缀摘要、每页模型和输入回执。`rows.json` 保留所有席位的动作、实际命中路线、轨迹链接和终局。`summary.json` 含总计、分人数、时段、页次及 Ladder 与各方法的配对差异。原 Watchtower 和两个固定打法的结果同时与封存的 Active 记录逐页核对。

```powershell
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-ladder-recheck.mjs --write
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-ladder-recheck.mjs --verify 3420ae7921dcbc95d8e86f20a04f605059644b6b00f56ad3b8576c7877028c83
node --import ./scripts/mistvale-evolution-input-cache.mjs --test tests/mistvale-evolution-inlet-ladder-recheck.test.mjs
```
