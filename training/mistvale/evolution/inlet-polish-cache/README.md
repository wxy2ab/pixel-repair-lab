# 从完整回合续算已归档胜局

**可用于同一胜局的多次搜索。** 三个有雾训练席、九条已封分支都复现了原来的全局指令、原生回执和胜负。只比较已建好缓存后的分支决策，耗时从 108.25 秒降到 48.54 秒。把每个胜局的首次建档成本及现有验收步骤计入，估算提速约 1.11 倍。尚未接入正在运行的搜索。

## 实测

从第 184 批训练记录选取已封存的第 4、7、8 次访问，覆盖商队、英雄招募和补兵。每次包含三条分支，全部实测，包括未被接受的候选。使用单进程串行测试，交替安排从头重算和快照续算的先后次序。

| 训练图/席位 | 任务 | 首次重建指令 | 三条分支完整指令 | 续算指令 | 重建耗时 | 从头耗时 | 续算耗时 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 6651/0 | 商队，双人 | 571 | 1,731 | 717 | 19.14 秒 | 41.59 秒 | 15.65 秒 |
| 6648/0 | 雇英雄，双人 | 510 | 1,689 | 713 | 9.54 秒 | 30.62 秒 | 17.63 秒 |
| 6638/3 | 补兵，四方 | 1,210 | 3,398 | 1,160 | 17.51 秒 | 36.04 秒 | 15.26 秒 |
| 合计 | 9 条分支 | 2,291 | 6,818 | 2,590 | 46.19 秒 | 108.25 秒 | 48.54 秒 |

每局先重算原始胜局，再对首个分叉点做一次不改令恢复，检查完全一致。后者只用于测试，不计入生产成本。每条分支用无缓存的原程序独立决策，并比较完整记录、所有阵营的轨迹、目标席发令记录、观测和胜负。再把续算生成的完整指令交原生引擎，从初始棋盘逐令验证，6,818 令零修令。两个胜局有改进被采纳，后续分别出现了在更早和更晚回合重新分叉的情况。6638/3 的第二条分支仅重算 38 条指令，复用 1,021 条。

* 只计分支决策，实际耗时比为 2.23 倍。计入首次重建后，少重算 1,937 条指令，减少 28.4%，耗时比为 1.14 倍。
* 维持现有验收标准，九条分支的原生全量复放耗时 6.28 秒。两个采纳项按现有流程还要额外复放核验并从头重决策。用本次各自实测的完整复放及从头决策时间估算，这部分共 24.21 秒。两种方案计入相同验收后，约为 138.74 秒与 125.22 秒，减少 9.7%。以进程 CPU 时间计算分别约为 66.28 秒和 58.55 秒。
* 这是一次单机对照，启动编译、其他进程负载和垃圾回收会影响时间。未计候选点提取、策略排序、压缩或磁盘写入。单分支、早期改令或频繁跨任务切换时，重建可能抵消节省。三个病例没有覆盖三方、明图、原指挥或矿业。

## 哪些策略可以用

仅限训练集的限次模式。当前白名单为 V13.12 原指挥、`guild`、`line`、`caravan` 和 `foundry`。这些招募、建设和战术干预控制器的队列只在当前回合有效，跨回合的决策记忆都在各方模型的 `memory` 中。其他策略如果在闭包里保存进攻阶段、目标或预算，必须先能完整恢复这些状态。

快照只能在创建它的模拟器实例内使用。保存时点在被测席每回合决策器初始化以前，从第 5 回合开始。快照包含引擎棋盘、各方视野和库存、战斗随机流、命令与损失统计，以及每个席位的独立记忆副本。这些数据只在搜索器里用，控制器只能通过 `protectedView` 查看自己的局面。恢复时丢弃改令处及以后的旧指令、观察和后续快照。回合中途、残军自动接管或失去主将后的缺失时点不可恢复。

## 接入方式

沿用当前已安装已知堡垒保护与全席遮罩的引擎，先检查 `supported(group,arm)`。不支持的分支保留原流程。已有胜局只有指令和结果，缺少每一方的决策记忆，首次使用需要完整重算一次，逐项核对原档，随后在同一任务的多次尝试间复用。

```js
import {turnCache} from './scripts/mistvale-evolution-inlet-polish-cache.mjs'

const cache=turnCache(M,mask,map,seat,group,arm)
try {
  let parent=cache.prime(item.one,edits)
  let points
  for (;;) {
    points??=options(M,mask,map,seat,parent.one.data,parent.edits)
    const proposal=suggest(model,group,terminal(parent.one.data,seat),points,attempts)
    if (!proposal) break
    const candidate=cache.branch(parent,proposal)
    const receipt=check(M,map,candidate.one,seat)
    // The caller records this trial, updates attempts and model, and
    // independently confirms an accepted win with a fresh decision run.
    if (recordAndConfirm(parent,candidate,proposal,receipt)) {
      parent=candidate
      points=null
    }
  }
} finally {
  cache.close()
}
```

上例中的 `recordAndConfirm` 代表调用方已有的归档、模型更新和复验逻辑。候选记录仍使用完整 `one`，可以逐令复放，保存时只需原策略、编辑序列、原生回执和轨迹。不要把快照串行化写入游戏文件。建议在同一父局内复用候选点，只有接受改进后才重新提取。拒绝后保持旧父局。切换任务时关闭缓存，重新启动时从已封存的当前最佳胜局重建。

## 复核

* [固定来源和分支清单](3c9c70137bf5858290df7b780f9e68cae1c570c970f3a4d18daef2f7dca59a73/plan.json)
* [每一分支的轨迹摘要、原生回执与原档链接](3c9c70137bf5858290df7b780f9e68cae1c570c970f3a4d18daef2f7dca59a73/rows.json)
* [时间原始读数和计算口径](3c9c70137bf5858290df7b780f9e68cae1c570c970f3a4d18daef2f7dca59a73/timing.json)
* [汇总和文件摘要](3c9c70137bf5858290df7b780f9e68cae1c570c970f3a4d18daef2f7dca59a73/summary.json)

在仓库根目录执行。复核会重算九个分支，校验结果并显示本次时间，原计时文件保持不变。

```powershell
node --test --test-concurrency=1 tests/mistvale-evolution-inlet-polish-cache.test.mjs
node scripts/mistvale-evolution-inlet-polish-cache-bench.mjs --verify
```
