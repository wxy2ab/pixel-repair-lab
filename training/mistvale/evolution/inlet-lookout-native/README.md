# 原生逐指令搜索执行器

[执行器](../../../../scripts/mistvale-evolution-inlet-lookout-native.mjs) · [一致性测试](../../../../tests/mistvale-evolution-inlet-lookout-native.test.mjs) · [参照特征清单](../inlet/lookout-data/de614d48acd71a012c35d74bd5de5b01df167a6695cb39b3d0ecb8bc81bbf016/features.json)

调用方负责安装原生引擎、已知要塞适配和公共视野掩码。在同一组 M 和 mask 上为每条策略调用 `stream(M,mask,map,seat,actor(group,arm,config))`。迭代器可以在任意两个指令间暂停，交替执行时各自保留原生地图、每个席位的 AI 记忆、当前回合决策器以及上次采样的局面。

- 一次有效的 `.next()` 先推进一条全局指令，随后返回 `{command,point,y}`。任何阵营的指令都计费。只有实际结束的一步附带终局 y。
- 仅在被测席位的指定回合第一次出令前观察公开局面。该条指令成功执行后，才向搜索器发出 point。此时 spent 为累计指令数，等于原始指令位置加一。point.x 按已锁定的 301 项顺序保存为对象。非采样指令的 point 为 null。
- 放弃尚在运行的分支时，在调用方的 finally 里调用迭代器的 `.return()`。最后一条事件发出前，该局资源已释放。所有分支关闭后才可关闭共享 mask。

## 原生和封存轨迹核对

四个迭代器按指令交替运行，合计 2,160 条真实指令和 13 个观测点。指令及终局逐项比对已封存的 [Variety SEARCH](../inlet/variety/07bb9bea9c3973cd3d12dfb277e82bef8cc7b6458ba53d017a187b72ca11c1dc/plan.json)，每次观测比对 [Lookout 分支](../inlet/lookout-branches/b8c356c7f37c2ed40648f42e30d50d6dd6b7353de6dc6278745974e027b87c7c/plan.json)的累计消耗、回合及所有 301 项特征。

| 地图 | 座次 | 方案 | 迷雾 | 指令 | 观测点 |
| --- | ---: | --- | --- | ---: | ---: |
| 7821 | 0 | band | 局部 | 343 | 2 |
| 7821 | 1 | surprise | 局部 | 246 | 1 |
| 8415 | 1 | base | 无 | 471 | 4 |
| 8642 | 3 | line | 全图 | 1,100 | 6 |

两项测试通过。覆盖同图不同座次、跨图交错、全歼中失去主将后的残军、隐藏地形和战斗种子、终局释放，以及提前关闭一个分支后继续另一分支。该检查验证确定性与生命周期，未评估胜率。

    node --import ./scripts/mistvale-evolution-input-cache.mjs --test --test-reporter=spec tests/mistvale-evolution-inlet-lookout-native.test.mjs
