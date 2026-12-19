# 432545 席位 0 · 四方完整迷雾领主战

这张 SEARCH 图的原始 ground 索引有 9 次尝试，去重为 6 条，均未获胜。原版领主在第 8 回合被席 3 的单位 24 连击出局。新实验保持地图、席位、对手、随机初值和原生规则不变，只更改受保护视野下的席 0 开局决策。每次用原生引擎完整决策、逐令回放，修复数为零。4 个获胜配置均再次完整重决策，摘要相同。

| 编号 | 保留行动的回合数 | 开局动作 | 接战集火模块 | 结果 |
| --- | ---: | --- | --- | --- |
| 0 | 3 | 半径 3 组阵并补防御兵 | 开 | 第 8 回合出局 |
| 1 | 5 | 原地经营 | 开 | 第 10 回合胜，零损 |
| 2 | 2 | 原地经营 | 开 | 第 8 回合出局 |
| 3 | 5 | 半径 3 组阵并补防御兵 | 开 | 第 9 回合出局 |
| 4 | 3 | 半径 3 组阵并补防御兵 | 关 | 与 0 逐令相同 |
| 5 | 5 | 原地经营 | 关 | 与 1 逐令相同 |
| 6 | 6 | 半径 2 组阵 | 开 | 第 10 回合胜，损 1 |
| 7 | 4 | 原地经营 | 开 | 第 12 回合胜，损 2 |

8 个配置去重后有 6 条新轨迹，3 条获胜。最佳的 1 和 5 同为 576 条指令。首 28 条与原版相同，第 29 条从移动改为结束回合。前五回合保留 AI 的经济、装备及攻击决策，只限制主动移动。第 5 回合招弓手，第 6 回合雇用 odan 并开始移动，第 9、10 回合我方单位 3 分别对 19、7 各攻击两次。另两席在第 9 回合出局，最后对手第 10 回合出局。集火模块未发出 intercept 指令，关闭该模块得到了相同轨迹。证据支持把等待时长作为混战搜索参数，尚不足以证明在其他地图上等待五回合也有收益。

原始 [逐项汇总](cfeafd41bc4d7900e2a0f2dec7212cd0db7e9609d9b778df72a121a7d941a0cb/sealed-8.json) 与 [完整实战](cfeafd41bc4d7900e2a0f2dec7212cd0db7e9609d9b778df72a121a7d941a0cb/games/) 已保存。每次完成一条即写 sealed-N。运行时可把 8 改为 1 至 8，已存档项复核后续跑。以下命令分别检查归档、续跑和完整复核。

```powershell
node --import ./scripts/mistvale-evolution-input-cache.mjs tests/mistvale-evolution-inlet-ground-quartet-play.test.mjs
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-ground-quartet-play.mjs --run 8
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-ground-quartet-play.mjs --verify 8
```
