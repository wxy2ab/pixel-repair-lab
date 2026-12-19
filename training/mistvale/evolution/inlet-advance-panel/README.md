# Advance 双人领主战 DEV 抽样

这份清单只锁定地图和比较方式。没有运行对局，没有查看评测成绩。正式评测需另行预先冻结候选模型、运行版本和分析方案，不能用这里的地图调参。

## 已固定的样本

[抽样协议](protocol.json) 在抽样前写入。[地图清单](manifest.json) 的摘要为 `fb6d6a9d65c6765b2c39d1d5f9efb9a80209b3225b319c1dd5fffb3ac65ef891`。使用 rank-dev-1 第 15017 至 15080 批。每批按原顺序保留全部 4 张双人、限行动次数、领主制地图，原始地图编号和配置保持不变。64 批均未替换。今后的 DEV 分配应跳过这 64 个批次，后续编号从 15081 开始检查。

- [校验记录](verified.json) 中有 256 个不同种子、256 个不同地形，双方各轮换 256 席。战场与城市各 128 图。每回合 1、2、3、4 次行动分别为 163、26、32、35 图。明图、局部迷雾、完整迷雾分别为 96、91、69 图。
- 排除记录共含 36,919 个地形摘要和 28,411 个已登记种子。早期只保留地形摘要的记录还依赖 DEV 种子区间与 rank-dev-1 批次分配隔离。覆盖 continuation 历史、gap、prospect、pivot、ground、outlook、outlook-confirm、advance 两组训练图以及 Supply 预登记的 432 图。Supply 仅使用计划和预留凭据。

## 只读调用

在仓库根目录运行 `node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-advance-panel.mjs --verify`，可重新生成各批地形并逐项比对。常规读取使用 `queue()`，无需生成地图。以下预分配示例仅使用公开规则和己方阵营。

```js
import {queue} from './scripts/mistvale-evolution-inlet-advance-panel.mjs'
import {readModel,projected} from './scripts/mistvale-evolution-inlet-purse-frozen.mjs'
const {maps,key}=queue()
const models=readModel()
const jobs=maps.flatMap(m=>m.seats.map(seat=>({
  i:m.i,seat,arm:projected(models,m.config,seat)
})))
```

Purse 封存版本为 `acd8cca05658379439748b490ea0a6bbe709071c872aa35a28a7acdcf9da804f`。按上面顺序得到的 jobs 摘要为 `27b94088d7977617a7d7e891ca90866716eeb435851f76dc539531fcf6f32e66`。原版每图只需一次全席 V13.12 对局，以每个席位分别计分。Purse 预分配的 base 共 399 席，复用该图原版回执。另有 guild 54 席、caravan 17 席、foundry 42 席，需用 `liveModel(models,look,a=>actor('leaders/limited/2',a,{}))` 在已保护的实际视图下执行，并核对首回合选项与预分配一致。

如候选全部实跑，物理对局预计共 881 局，包含 256 局原版、113 局 Purse 和 512 局候选。原版和每个变体都须使用相同原生引擎、初始战斗随机流和受保护视图。分别把运行计划摘要传给 `runOne`，另存对局至评测目录。每个候选对照统计均保留全部 512 席，每图两席结成一组，不将重复使用的回执算作独立样本。
