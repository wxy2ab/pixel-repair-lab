# 雾河战记策略复训 / Mistvale policy refit

使用第 1 至 4 阶段的 512 张训练图。每次换招都与保留相同前缀、随后按原策略走完的结果比较。2432 次试走中，86 次回到更早的决策，29 次重新选择同一决策。修正后，48 条收益的正负或零值发生变化，19 条胜负变化标签得到修正。去掉 91 条重复记录后保留 2341 条样本。

The refit uses 512 training maps from stages 1–4. Each edit is compared with the original policy continuing from the same prefix. Of 2432 trials, 86 rewound to an earlier decision and 29 revisited the same decision. Correcting the reference changed 48 gain signs, including changes to or from zero, and 19 win labels. Removing 91 duplicates left 2341 examples.

| 决策 / Decision | 模型 / Model | 阈值 / Margin | 改动地图 / Maps changed | 净增胜场 / Net wins |
| --- | --- | ---: | ---: | ---: |
| 战略 / Strategy | prior | 0.015 | 240 | 8 |
| 开局 / Opening | 保留原策略 / Unchanged | — | — | — |
| 支援 / Assist | prior | 0.005 | 94 | 2 |

按地图分四折，每类决策只统计每张图上首次有记录的改动。各行可能覆盖相同地图，不能相加。整局表现仍需在新地图上评测。

Four folds hold out entire maps. Each decision type counts only its first measured change per map. Rows can overlap and cannot be added. Full games on new maps still need evaluation.

[模型 / Model](model.json) · [训练样本 / Samples](examples.json.gz) · [诊断 / Diagnostics](summary.json)

从项目根目录复核 / Verify from the project root

```sh
node scripts/mistvale-evolution-warmup.mjs --verify
```
