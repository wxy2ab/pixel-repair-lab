# Inlet 独立开发地图

第 14933–14956 批共 864 图、2,592 席。每批 36 图，每图预留完整轮座，预定对手为 V13.12。本次仅封存初始地图，无对战结果。

[完整清单](manifest.json) · [封存摘要](verified.json) · [分组及交叉分布](distribution.json) · [排除清单](excluded.json)

全库包含 432 张城市图和 432 张战争图。击败领主和歼灭各 432 图。不限次、混合限次、严格限次各 288 图。无雾、局部雾、全雾各 288 图。模式、城镇限制、胜利规则、人数和雾型的 108 种组合均有样本。

下表仅列出不限次领主子集。每格为地图数 / 席位数。

| 人数 | 无雾 | 局部雾 | 全雾 | 总计 |
| --- | ---: | ---: | ---: | ---: |
| 双人 | 14 / 28 | 13 / 26 | 21 / 42 | 48 / 96 |
| 三方 | 14 / 42 | 15 / 45 | 19 / 57 | 48 / 144 |
| 四方 | 15 / 60 | 12 / 48 | 21 / 84 | 48 / 192 |
| 总计 | 43 / 130 | 40 / 119 | 61 / 183 | 144 / 432 |

排除 29,376 个地形摘要，包括 [Tideline 继承的 27,744 项](../tideline-maps/excluded.json)、[Tideline 全部 864 张图](../tideline-maps/manifest.json) 和 [River 第 47–50 期的 768 张预留图](river-47-50.json)。继承项已覆盖 [River 第 46 期](../tideline-maps/river-46.json) 和 [routing 至第 180 批](../tideline-maps/routing-133-180.json)。River 后四期的预留按当前调度配置计算，每期含 128 张搜索图与 64 张竞技图。未使用对局结果或最终留出集。

通过[脚本](../../../../scripts/mistvale-evolution-inlet-maps.mjs)的同步 `sealed()` 读取 `{key,maps}`。在仓库根目录运行以下命令，分别检查分布和隔离，并按生成规则复核本次新增地图。

```powershell
node --v8-pool-size=1 --test --test-concurrency=1 tests/mistvale-evolution-inlet-maps.test.mjs
node --v8-pool-size=1 scripts/mistvale-evolution-inlet-maps.mjs --verify
```
