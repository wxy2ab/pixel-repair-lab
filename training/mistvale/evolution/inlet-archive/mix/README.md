# 双人集火组合与商队突击补录

[最新固定切点](./cbd3a14c7da96468651bff0eb4dce2bbacb3eadeaaa1eeff24a171df465a11fe/summary.json)读取到 mix 第 0–13 页，含 7611 试验图和 13 张击败敌将补图。原库使用 `archive-extra.project()`，固定了 83 张寻解图、65 个采购窗口和 41 批接管时长试验。[完整输入清单](./cbd3a14c7da96468651bff0eb4dce2bbacb3eadeaaa1eeff24a171df465a11fe/plan.json)记录原库版本、每页摘要和连续校验链。全部来自 SEARCH 档案，只用作离线搜索和训练。

## 核验结果

- mix 共 190 个路线位置，已有 114 项对照，34 项直接沿用另一条路线，实际新增 42 份对局回执。另有 7611 第 0 席商队路线的 2 份突击实战回执。旧对照和别名不重复入库。
- [新增实战](./cbd3a14c7da96468651bff0eb4dce2bbacb3eadeaaa1eeff24a171df465a11fe/additions.json)共 44 份，按同图同席完整指令去重后新增 25 条轨迹，其中 9 条胜迹。其余 19 份保留出处，训练权重为 0。原库 1,180 张图、3,526 席，补录后尝试从 29,736 增至 29,780，独立轨迹从 22,612 增至 22,637，独立胜迹从 7,691 增至 7,700。尚无胜局的席位仍有 [1,114 个](./cbd3a14c7da96468651bff0eb4dce2bbacb3eadeaaa1eeff24a171df465a11fe/pending.json)。
- 以同图同席所有旧胜局为准，回合与损失均不增且至少一项下降，才算严格改进。22 席收到真实新回执，只有 432008 第 2 席改写旧成绩。[逐席对比](./cbd3a14c7da96468651bff0eb4dce2bbacb3eadeaaa1eeff24a171df465a11fe/changes.json)保留补录前后全部未被其他路线超越的胜迹。

| 地图 / 席 | 对照与新实战，括号为回合 / 损失 | 全库结论 |
| --- | --- | --- |
| 432008 / 2 | 旧 advance（45 / 82），redirect（40 / 77），commit（35 / 47） | 两次都提高，最终保留 commit，减少 10 回合和 35 损失 |
| 432002 / 0 | relay（29 / 24），redirect（29 / 21），commit（29 / 22） | 全库已有 focus（27 / 18），保持原成绩 |
| 432003 / 1 | redirect（31 / 41） | 全库已有 focus（30 / 36），保持原成绩 |
| 7611 / 0 | relay（30 / 42），commit（31 / 47），redirect 未胜 | 保留 relay。商队第 44 回合突击与第 45 回合集火也均在 47 回合超时，损失均为 86 |
| 7611 / 1 | relay（33 / 33），redirect（33 / 37），commit 未胜 | 保留 relay |

其中 `local` 只比较试验内对照。mix 比原版、relay、screen 三条控制都好的 5 条胜迹只对应 3 个席位。逐条判断最终是否保留看 `kept`，若该记录最终保留，`beats` 会列出被它严格超越的旧胜迹。已存在等价轨迹的回执不会再次获得权重。不同切点的原库也可能在增长，新增量只能相对同一切点的 `before` 计算。

## 复核与接入

```powershell
node scripts/mistvale-evolution-inlet-archive-mix.mjs --verify cbd3a14c7da96468651bff0eb4dce2bbacb3eadeaaa1eeff24a171df465a11fe
node --test --test-isolation=none tests/mistvale-evolution-inlet-archive-mix.test.mjs
```

导入 `scripts/mistvale-evolution-inlet-archive-mix.mjs` 的 `project()` 获取合并后的 `records`、`pending`、本次新增的 `additions` 和 `changes`。传入已存的 `plan.json` 对象可重建固定版本。脚本无参数时只读，`--snapshot` 固定新切点，`--verify` 按指定切点复核。旧的 [13 页切点](./4f3abd892dc67280caadde90a384e4cc9b0d64f7d75bb440e6cd9b4eb9815dd2/summary.json)也保留供回归测试。

校验从原库重建，核对冻结计划、选路顺序、共享对照、地形、战斗初值、订单、分支前缀、指令哈希与终局。每份实战都必须对应原有压缩记录，未封页的席位暂不纳入。不会重新模拟决策，也未使用独立评测数据。
