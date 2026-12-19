# 第三轮双人复核和多人城市全歼训练地图

仅使用 SEARCH 12025–12028 批，事先检查对应的 routing 搜索目录未被占用。两套训练地图共 96 张，计划控制 144 席。建库只生成初始局面，没有运行对局，不能以此估算胜率。

- `duels` 保留 48 张图的两席。按原顺序复用 outlook 的 design，逐图对照 outlook 和 outlook-confirm 两轮配置，只有种子变化。
- `groups` 依次取三方和四方图各 24 张。每图仅训练 `seat` 指定的一席。`seats` 为校验所需的完整席位表。两种人数分别轮转，三方每席 8 张，四方每席 6 张。
- 多人全歼按人数、城镇开放或严格限 1 次、尺寸 3 或 4、无雾或部分雾或全雾交叉分成 24 组，每组 2 张，受控席不同。每种人数的三档资源各 8 张。沿用原 SEARCH 抽取的种族和排列。

用 continuation 的历史排除表及续批，加上 gap、prospect、pivot、ground、outlook 和 outlook-confirm 库，合并得到 27,883 个历史种子、36,391 个地形摘要。新图与两张排除表均无交集。两套合并后编号、种子、地形摘要均为 96 个唯一值。仅排除完全相同的地形，未判定旋转或镜像等价。

[清单](5148ac67d48ed401c6a7d5d2861585e9b3ab1ac57c3a548d1a67b16810a08522/manifest.json) 和 [回执](5148ac67d48ed401c6a7d5d2861585e9b3ab1ac57c3a548d1a67b16810a08522/verified.json) 的清单摘要为 `6f907dc3ea00350f61682b952493b21209c0754ef248f9b36352e6c1b5e07a33`。独立进程调用 `queue()` 重建并比对清单、回执，分套及合并均已通过 `validate`。从仓库根目录可执行以下命令复核。

```sh
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-advance-bank.mjs --verify
```

```js
import {queue} from './scripts/mistvale-evolution-inlet-advance-bank.mjs'
const {duels,groups,key}=queue()
```
