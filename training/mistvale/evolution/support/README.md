# 战略改动的证据 / Evidence for strategy changes

使用前四阶段的训练记录，恢复 463 张图上 564 个已记录决策的完整菜单。每局只检查首次改动，没试过的选择列为缺失。未记录的决策无法复原。旧模型一行只作训练集诊断。新策略按地图分四折，单独留出各折用于检验。

The first four stages provide 564 recorded decisions on 463 training maps. Each reconstructed menu includes all legal options. Only the first change per game counts. Untested choices are missing. Unrecorded decisions cannot be recovered. The old model is an in-sample diagnostic. The new strategy uses four held-out folds grouped by map.

| 策略 / Policy | 改动 / Edits | 有记录 / Measured | 缺失 / Missing | 转胜 / Gained | 丢胜 / Lost |
| --- | ---: | ---: | ---: | ---: | ---: |
| 旧模型 / Refit 4 | 431 | 145 | 286 | 14 | 3 |
| 折外 / Held out | 20 | 14 | 6 | 0 | 0 |

证据不足，保留原策略。 / Evidence is insufficient. The original policy is retained.

[模型 / Model](model.json) · [各折与筛选依据 / Folds and selection](summary.json)

项目根目录复核命令 / Verify from the project root

```sh
node scripts/mistvale-evolution-support.mjs --verify
```
