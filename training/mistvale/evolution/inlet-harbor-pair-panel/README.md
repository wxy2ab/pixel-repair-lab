# Harbor Pair 新开发面板

[地图清单](./manifest.json)与[封存回执](./verified.json)对应开发批次 15091–15100，按采样器原序保留 360 张地图、1,080 个席位，没有替换批次或地图。2、3、4 方各 120 张，战争与城市各 180 张，领主与歼灭目标各 180 张，三种迷雾各 120 张。

`queue()` 从 [harbor-pair-panel.mjs](../../../../scripts/mistvale-evolution-inlet-harbor-pair-panel.mjs) 导出，返回 `{key,maps}`。清单摘要为 `aa9a6ff86f78ef93c2b89f2e2707e76776bc98ff46c046982ab99da48fd262c0`。

[登记](./claim.json)和[抽样方案](./protocol.json)在生成前冻结。重建 Shoal 的排除集合，包含 Advance 全部 64 批的未使用地图。另排除 Shoal 的全部 360 张和后续共享它们的面板，合计 39,679 个历史地形和 31,171 个已知历史种子。Ferry 的 84 张训练面板属于已有排除范围。每批检查开发区间占用情况，任何重复均使整次登记失败。程序只生成地图，未运行控制器、读取比赛结果或访问测试集。

首次生成时，回执中的替换列表变量未正确引用，未写出清单。保留最初的[登记](./initial-claim.json)和[方案](./initial-protocol.json)。修复后的生成与复验要求两次登记除程序版本外完全相同，十个原批次完整复算通过。

```powershell
node --v8-pool-size=1 --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-harbor-pair-panel.mjs --verify
node --v8-pool-size=1 --import ./scripts/mistvale-evolution-input-cache.mjs --test --test-isolation=none tests/mistvale-evolution-inlet-harbor-pair-panel.test.mjs
```
