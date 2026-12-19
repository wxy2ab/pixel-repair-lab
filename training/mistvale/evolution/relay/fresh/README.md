# River 第 9 批起的搜索胜局索引

入口是 `scripts/mistvale-evolution-relay-fresh-index.mjs`。在项目根目录运行下面的命令即可更新。脚本只改写本目录里的最新索引指针，批次页和历史索引按内容摘要保存。原来的第 1 至 8 批索引保持原样。

```powershell
node scripts/mistvale-evolution-relay-fresh-index.mjs
node scripts/mistvale-evolution-relay-fresh-index.mjs --verify
node --test tests/mistvale-evolution-relay-fresh.test.mjs
```

第一条命令只重新检查有新确认回执的批次。加 `--follow` 可以每 30 秒检查一次，在原搜索循环退出后结束。第二条命令从原始训练档案完整复核当前索引，在有新回执到达时仍按保存的版本核验。两种方式都不会发起新对局。

## 可收录的记录

* 只接受自第 9 批起的连续 `confirmed/focus/river-N` 档案。按原训练任务生成规则逐条核对 `river/stage-*/search` 中的地图、席位、对手、低半区种子和命令哈希。第一条任务的摘要确定模型与规划器的组合，所有后续任务都必须匹配。训练原档的完整摘要和每局输入共同决定批次指纹。无需打开包含评测结果的阶段汇总。
* 每一代的计划必须连接上一代，确认报告需匹配本代完整记录。只收录原随机流下已由原流程复放确认的首次胜利和严格改进。按回合数、损失和指令数依次比较。核对每份单局回执、压缩轨迹、策略选择、原始输入和结果链接。本索引复核已有证明，不会重新模拟战斗。
* `tasks` 是进入后续搜索候选名单的地图数。原搜索已排除的 `previous` 单独记为 `excluded`，不计入本轮新增胜局。`solved` 是有确认胜局的地图数，`improvements` 是同图后续严格改进数，二者之和为 `wins`。`remaining` 是尚无确认胜局的在搜地图数。失败搜索保留在原目录。重复地图、轨迹哈希或链接将阻止发布。

## 消费方式

从入口模块导入 `loadIndex()` 读取当前快照，或传入历史摘要读取旧快照。每个 `pages[].records[]` 对应一张图，按改进顺序保存 `wins`。其中 `path` 相对于 `training/mistvale/evolution/relay/`。`wins.at(-1)` 是该图目前最好的已确认方案。训练时按地图分组拆分样本，避免把同图的多条记录作为独立地图。索引没有更换现有训练器的输入。

## 补试第 9 至 53 批的最佳胜局

固定使用索引 `a385a729e8001a9c5d7853464811c0af08afc127278bdd55cc4beab5cb8d1134`。918 个当前最佳方案里有 227 个在最后一代才得到，另有 6 个的后续尝试都重复了原走法。扣除已由 Pulse 单独试过新走法的 9-35，剩 232 个。先试其中 58 个首次获胜后未见新走法的方案。各组按原局总指令数、批次和图号升序处理。

```powershell
node scripts/mistvale-evolution-relay-fresh-polish.mjs --preview
node scripts/mistvale-evolution-relay-fresh-polish.mjs
node scripts/mistvale-evolution-relay-fresh-polish.mjs --verify
node --test tests/mistvale-evolution-relay-fresh-polish.test.mjs
```

第一条命令只核对队列。第二条命令用单个低优先级进程执行或恢复。每图按原对手、席位、种子和最后一代选策模型挑选不同方案。出现与已知轨迹相同的指令哈希就换方案重试，候选耗尽会列入 `exhausted`。找到一条不同轨迹后转到下一图。第三条命令会重新模拟已封存的尝试，耗时与原搜索相近。

结果单独保存在 `polish/<任务摘要>/`。每次尝试都留存压缩轨迹和逐令复放回执。只有获胜且在回合数、损失、指令数的依次比较中严格占优，并且从开局重新决策得到同一链接时才更新这份结果中的 `winner`。未获采纳的图仍引用原索引的路径，采纳的新路径相对于本次任务目录。依次读取 `plan.json`、`progress.json`、`visit-N.json` 可以追踪目前进度和对照结果。完成时另写 `summary.json`。此任务不回写原有确认记录或训练模型。
