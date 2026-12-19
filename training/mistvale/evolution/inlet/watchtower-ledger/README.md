# SEARCH 历史全败席的胜局合并

快照 `31323c5ee294f0d6c6e8180d951197560062c447e52a8075527d3108baf43a2b` 只回答这些地图的指定席位有没有已归档的胜法。席位从 0 编号。全败表示原始候选全败。同一图的其他席位可能已经赢过。

| 集合 | 地图 | 席位 | 旧记录已解 | 本轮额外已解 | 合并已解 | 未解 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Jetty 固定集合 | 151 | 230 | 32 | 1 | 33 | 197 |
| 更早的 Grid 定向补充 | 3 | 3 | 0 | 3 | 3 | 0 |
| 合计 | 154 | 233 | 32 | 4 | 36 | 197 |

本轮 Project 共 17 场，其中 8 场来自上述全败席。8548/0 新增一席，8076/0 原有 Ford 胜法。额外补充的 7040/2、7330/2、7369/1 各计一席，7369/1 两个开局都能赢。旧记录列只覆盖 Jetty 已收录的胜局，额外三席与原样本分开，不能断言它们在所有其他历史实验都没赢过。

旧版 Trial 仅纳入已写完的 15 个席位报告，其中 14 条实际分支，4 条来自全败席，未增加胜局。旧版扫描会将主将阵亡后的自动攻击纳入候选。这批未满页记录只用于核查历史覆盖，不用于评估策略。后续 Active 实验不在这个快照内。

70 条胜局证据按同图同席的指令散列合并为 60 条独立轨迹，涉及 36 席、32 张图。其中 22 张图的入表席位均有解，另 10 张图仍有其他入表席位未解。历史集合含额外预算下的解，不能据此推算固定预算、独立新图或任一策略的胜率。

## 复核

从仓库根目录执行下列命令。第一条核验指定快照，不读取之后新增的对局。第二条按当前已写完的记录保存新快照，保留旧目录。第三条检查去重、座次、地图及零修复校验。

```powershell
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-watchtower-ledger.mjs --verify 31323c5ee294f0d6c6e8180d951197560062c447e52a8075527d3108baf43a2b
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-watchtower-ledger.mjs --write
node --import ./scripts/mistvale-evolution-input-cache.mjs --test tests/mistvale-evolution-inlet-watchtower-ledger.test.mjs
```

`summary.json` 固定旧任务编号、Project 与 Trial 的输入文件及其哈希。`rows.json` 按地图和席位保留每条轨迹的终局、来源和证据链接。`maps.json` 逐图列出已解与未解的目标席。脚本重新核验旧档，按原始指令核对胜者与零修复回执。Ford 只保存分支后缀，脚本拼接原前缀，逐条回放获胜指令做校验。整个过程不调用策略重新下棋。
