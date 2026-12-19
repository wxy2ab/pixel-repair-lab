# 多人局公开阵营距离复核

只使用封存的 SEARCH 184–210 批。按图从同一份 `base` 逐令回放到本席当轮第一条指令之前。首轮覆盖全部三、四人图，第 5 轮仅覆盖原 `shoal-window` 已包含的所有行动受限和不限次歼灭三、四人图。共回放 648 张图。没有生成新对局或读取 DEV。

| 公开时点 | 三方 | 四方 | 有效席位 | 三项中任一计数改变 |
| --- | ---: | ---: | ---: | ---: |
| 第 1 回合 | 972 | 1,296 | 2,268 | 0 |
| 第 5 回合 | 810 | 1,080 | 1,890 | 0 |

这 4,158 个观测的三个字段全部保持原值。构造两支近邻敌军的测试可以触发误计，后续接战和其他图库不应据此免检。

## 核对方法

原有 `spatial` 将可见敌人合并后计算邻近保护。复核分别按合并阵营和原阵营计算三项，排除单位自身。第一项统计两格内有前排的远程单位，第二项统计两格内有治疗者的前排，第三项统计两格内有治疗者的任意单位。只有附近存在其他阵营的合格单位且本阵营没有同类单位时，计数才会改变。这三项只描述几何距离，不保证实际能够护卫或治疗。

每个时点检查原档链接、指令前缀摘要和偏移以及原三项计数。每批 JSON 中的 `team.units` 仅记录当前公开地面敌军的相对阵营、格号、前排、远程和治疗标识。`changed.json` 按批次、图、席位和回合列出全部受影响行与跨阵营证据。`summary.json` 记录分人数、迷雾、回合与各字段误计个数。统计中同一张图的不同物理席位单独计数。

## 使用

```js
import {read} from './scripts/mistvale-evolution-inlet-shoal-allies.mjs'
const r1=read(184,1)
const r5=read(184,5)
```

返回原读取顺序，保留双人局和空行。仅修正所选 R1 或 R5 的主字段 `x`。嵌套的 `r6`、`r7` 保留旧值，不在本次审计范围。新决策入口可在同一受保护公开视图中调用纯模块 `mistvale-evolution-inlet-shoal-allies-view.mjs` 的 `corrected(x,teams(M,v))`。部署时需要使用匹配的特征和模型版本。

```powershell
node scripts/mistvale-evolution-inlet-shoal-allies.mjs --verify
node --test --test-isolation=none tests/mistvale-evolution-inlet-shoal-allies.test.mjs
```

目录 `1da57837e7f9689cdcf6e0713809bf88d7baeb01de7d549565d47e316748170b`。汇总摘要 `dc9de41461ffd52fcb23afc257efea2f4748f7288c28c5f5a1025abfc23e1733`。
