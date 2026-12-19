# Lance Harbor 独立开发图

本轮为冻结的 Harbor `both` 模型预留完整 DEV 面板。抽签器仅生成开局并核对档案，没有执行玩家决策或读取对战结果。模型版本、对手与评估方法应由评估计划另行锁定。地图指纹不包含模型权重，也不能证明任何胜率。首次评估后若据此调参，后续同图结果只能作回顾分析。

[抽签脚本](../../../scripts/mistvale-evolution-inlet-lance-harbor-panel.mjs) · [测试](../../../tests/mistvale-evolution-inlet-lance-harbor-panel.test.mjs) · [批次声明](inlet-lance-harbor-panel/claim.json) · [历史范围](inlet-lance-harbor-panel/cut.json) · [名单](inlet-lance-harbor-panel/manifest.json) · [校验摘要](inlet-lance-harbor-panel/verified.json)

## 固定名单

`rank-dev-1` 按生成器原顺序取第 15111 至 15120 批，地图序号 543996 至 544355。每批均为 36 图、108 席。零替换，地图指纹为 `6f74ac38948da811d510cc9f49bb05cebd516039aaab23977615fc80a62bad4f`。

| 人数 | 地图 | 实体席位 | 主将 / 歼灭 | 无限制 / 混合 / 严格 |
| --- | ---: | ---: | ---: | ---: |
| 双人 | 120 | 240 | 60 / 60 | 40 / 40 / 40 |
| 三人 | 120 | 360 | 60 / 60 | 40 / 40 / 40 |
| 四人 | 120 | 480 | 60 / 60 | 40 / 40 / 40 |
| 合计 | 360 | 1080 | 180 / 180 | 120 / 120 / 120 |

每批同人数的 12 图中，每个实体席位轮到每族两次，阵营组合互异。战争与城镇、胜利条件、地图尺寸各分成两组，每组 6 图。迷雾、资源、经营限制各分成三组，每组 4 图。每种限制下两种胜利条件各 2 图，混合限制的行动额度 1 至 4 各出现一次。另核对二元因素两两组合、二元与三元因素交叉，以及整批三元因素两两组合的频数。城镇项目与建筑数量沿用采样器原始分配，无额外配平。

## 排重与使用

1. 确认分配目录 `routing/dev/batch-<批号>` 和同名 JSON 均未占用。先封存连续批号与排重范围，已存在的同名文件必须与重建值一致。发现历史冲突时终止，不换图。
2. 复用 Harbor Pair 的 `inventory()` 与校验，纳入其全量 360 图。重建 Ladder 抽签时的排重集合，确认种子、地形摘要和数量一致。核对 [Ladder 名单](inlet-ladder-arena-panel/manifest.json) 的固定指纹，再排除第 15101 至 15110 批全部 360 图。
3. 在 Ladder 原有范围上新增自博弈第 1 至 3 页合计 108 图，以及 River 第 64 至 67 阶段的搜索与竞技场共 768 图。即使未对战也纳入。最终排除 **33,379 个已知种子、41,887 个历史地形**。早期部分资料仅存地形摘要，不能据此推断有同等数量的原始种子。新图种子位于 `[0x80000000,0xc0000000)`，与 SEARCH 种子区间分离。
4. 评估开始和封存前均调用 `queue()`，核对返回的 `key` 与本页指纹一致。每次检查已登记自博弈页标识与 River 阶段是否回退，再校验抽签后新增的页和阶段，发现重复种子或地形即停止。该检查只覆盖已发布的自博弈页与已建立的 River 阶段，其他分配器新增独立面板时仍须显式互查。新页不改变本次指纹。

```js
import {root,queue} from './scripts/mistvale-evolution-inlet-lance-harbor-panel.mjs'
const {key,maps,live}=queue()
```

`root` 指向 `training/mistvale/evolution/inlet-lance-harbor-panel`。`maps` 每项包含 `index,i,terrain,config,players,seats`。`live` 记录核验时看到的 River 阶段和自博弈页指纹。初始地图由通用采样器构造，采样器的 `v1312` 标识只用于输入兼容性检查。

## 复核

本次串行测试 6 项全部通过。只读重建所得地图指纹及两项排重摘要均与首次封存一致。

在项目根目录运行以下命令。测试只查名单、分层及拒绝异常输入的行为。`--verify` 以 BelowNormal 优先级只读重建历史集合与全部初始地图，逐项核对已封存文件。`--reserve` 已执行，无须重复抽签。

```powershell
node --import ./scripts/mistvale-evolution-input-cache.mjs --test --test-concurrency=1 ./tests/mistvale-evolution-inlet-lance-harbor-panel.test.mjs
node --import ./scripts/mistvale-evolution-input-cache.mjs ./scripts/mistvale-evolution-inlet-lance-harbor-panel.mjs --verify
```
