# 单席索引连续增补

任务从已验的 [14 席快照](../ccaf6d7bc0a8a6b70bc4a903ca98c02e941516d667fd68efeee9918c0693e3be/summary.json) 继续。首次检查写出 [16 席、救援 7 对](../735725ecfc5472e09d0199b38fc7c51ff9965b63397a61dadd59b94ec65017ce/summary.json) 的 [第 1 次增补](./step-1.json)。后续状态以脚本输出为准。范围、轨迹去重与公开特征沿用[主索引说明](../README.md)。432537/1 的两条集火胜法和此前全部尝试随每次增补保留。

## 查进度

在仓库根目录执行。状态命令只读索引和增补记录，不加载对局执行器。`key` 对应上一级目录下的快照。`active` 反映本任务的进程锁，`done` 反映两条上游队列及全部索引已通过终检。进程启动到取得锁之间可能有短暂延迟。

```powershell
node scripts/mistvale-evolution-inlet-ground-index-follow.mjs --status
Get-Content -LiteralPath training/mistvale/evolution/inlet-ground-index/follow/events.ndjson -Tail 5
```

## 暂停和恢复

在本目录创建空文件 `STOP` 可让索引进程在当前检查完成后退出。不会停上游训练。恢复时先撤下该标记，再从仓库根目录运行以下命令。已完成会直接返回，已有进程持锁会报错并保留原进程。

```powershell
$node = (Get-Command -Name node.exe).Source
$job = Start-Process -FilePath $node -ArgumentList @('--import','./scripts/mistvale-evolution-input-cache.mjs','scripts/mistvale-evolution-inlet-ground-index-follow.mjs','--follow') -WorkingDirectory (Get-Location).Path -WindowStyle Hidden -PassThru
$job.PriorityClass = 'BelowNormal'
Get-Process -Id $job.Id | Select-Object Id,PriorityClass,StartTime
```

如只需手动检查一次，可在后台任务未运行时执行第一行。第二行运行轻量单测。第三行取最新快照，第四行从六个原始来源独立复核该快照并重放已保存的动作前缀。

```powershell
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-ground-index-follow.mjs --once
node --test --test-isolation=none tests/mistvale-evolution-inlet-ground-index-follow.test.mjs
$state = node scripts/mistvale-evolution-inlet-ground-index-follow.mjs --status | ConvertFrom-Json
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-ground-index-intercept.mjs --verify $state.key
```

## 封存、故障与完成

- 每 30 秒检查一次修正版 `ground-play` 与 `ground-rescue` 的已封页、成对结案和两份完结摘要。没有变化时跳过回放，几次封页可以合为一个截点。发现新增截点才按指定范围完整重建一次，核对旧席位、尝试、信号和上游摘要链，保持此前的搜索证据。不会启动新对局。上游暂停时会继续等候。
- 完整快照写入以摘要命名的目录，通过核对后才追加 `step-N.json`。中途退出后再次运行，先验证每份快照和增补链，再从上一个完整记录恢复。遇到缺页、原证据变化或摘要冲突即停止，保留此前快照。查 `events.ndjson` 的 `error` 行、最后成功的 `last`、尝试范围 `attempt` 与异常堆栈。先核对损坏的上游文件，再复跑。不要删改旧增补记录绕过校验。
- 达到 24 个指定席、12 对采购、12 对救援，并核实两个上游的 `summary.json` 后，重新校验整条已落盘索引链，写 `done.json`，释放锁退出。若最后一步中断，再次运行会补终检。完成表示指定来源归档完毕，未解席仍列在 `unresolved`。其他追加实验须单独审查来源，暂未并入。
