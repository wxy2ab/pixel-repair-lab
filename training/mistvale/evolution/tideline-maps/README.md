# Tideline 独立开发地图

第 14909–14932 批共 864 张地图，预定与 V13.12 对战。每批 36 图，双、三、四方各 12 图，完整轮座共 108 席。这里只生成地图并核验初始地形，没有对战成绩。

[完整清单](manifest.json) · [封存摘要](verified.json) · [交叉分布](distribution.json) · [排除地形](excluded.json)

城市和战争各 432 图，击败领主与歼灭各 432 图。城镇不限次、混合限次、严格限次各 288 图。无雾、局部雾和全雾各 288 图。合计 2,592 席。以下是其中不限次且以击败领主为胜利条件的子集，单元格列出地图数 / 席位数。

| 人数 | 无雾 | 局部雾 | 全雾 | 合计 |
| --- | ---: | ---: | ---: | ---: |
| 双人 | 13 / 26 | 19 / 38 | 16 / 32 | 48 / 96 |
| 三方 | 15 / 45 | 14 / 42 | 19 / 57 | 48 / 144 |
| 四方 | 17 / 68 | 11 / 44 | 20 / 80 | 48 / 192 |
| 合计 | 45 / 139 | 44 / 124 | 55 / 169 | 144 / 432 |

共排除 27,744 个地形摘要，包含 [Estuary 历史排除库](../estuary-maps/excluded.json) 的 24,096 项、[Estuary 全部预留图](../estuary-maps/manifest.json) 的 1,728 项、[River 第 46 期](river-46.json) 的 128 张搜索图与 64 张竞技图，以及 [routing 第 133–180 批](routing-133-180.json) 的 1,728 张训练图。未读取对局结果或最终留出集。

[封存脚本](../../../../scripts/mistvale-evolution-tideline-maps.mjs) 的同步 `sealed()` 返回 `{key,maps}`。在仓库根目录用第一条命令检查清单，第二条命令按原规则重新生成新增地形并核对摘要。

```powershell
node --v8-pool-size=1 --test --test-concurrency=1 tests/mistvale-evolution-tideline-maps.test.mjs
node --v8-pool-size=1 scripts/mistvale-evolution-tideline-maps.mjs --verify
```
