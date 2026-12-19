# Chance 与 Refuge 的 SEARCH 进程守护

在仓库根目录用 PowerShell 7 运行。默认的 `Status` 只列出当前符合条件的活进程。它不判断是否已有守护在运行。`Test` 只用合成计划和模拟进程，不启动对局。

```powershell
./scripts/mistvale-evolution-inlet-refuge-watch.ps1 -Mode Test
./scripts/mistvale-evolution-inlet-refuge-watch.ps1 -Mode Status | Format-Table -AutoSize
```

确认列出的进程属于本次实验后，启动一份隐藏的守护。

```powershell
$pwshPath = (Get-Command pwsh.exe -CommandType Application | Select-Object -First 1).Source
Start-Process -FilePath $pwshPath -WorkingDirectory (Get-Location).Path -WindowStyle Hidden -PassThru -ArgumentList @(
  '-NoProfile','-NonInteractive','-File','./scripts/mistvale-evolution-inlet-refuge-watch.ps1','-Mode','Follow'
)
```

| 训练线 | 参数 | `closed` 计数与 `nextMap` 的关系 | 等待的上游 |
| --- | --- | --- | --- |
| chance-run | `--run` | 共 71 个决策，按 `jobs[k].j` 查地图 | 固定样本 |
| chance-series | `--follow` | 42 张图，文件编号从 66 到 107 | splice-forward |
| refuge-run | `--follow` | 从 0 到 359，包括按规则跳过的图 | selfplay-loop |
| refuge-all | `--follow` | 从 0 到 359 | refuge-run |
| refuge-retry | `--follow` | 文件编号按 k，地图按 `order[k]`，先跑 54、18、27 | refuge-all |

守护只接管启动时已存活且符合固定版本的进程。它核对源码依赖、计划文件 SHA256、唯一 `trainer.pid`、Node 路径、完整命令行、启动时间、空错误日志以及对应输出日志首行的目录。其他训练线不会由它启动。日志不增长、等待上游或耗时很长都不会触发恢复。

## 停止与检查

运行记录位于 `training/mistvale/evolution/inlet/refuge-watch/`。独占的 `watch.lock` 文件句柄用于互斥，文件本身可能长期存在。`events-<PID>.jsonl` 记录接管和退出、故障及恢复事件。若要停止守护，可在该目录放置 `STOP`。守护通常每 60 秒检查一次。在校验过程中收到停止标志时，会等校验完成再检查，随后放弃启动。

在 inlet、守护、训练线及其版本目录、已纳入检查的上游目录发现 `STOP` 或 `pause` 后，守护放弃相应的恢复。它不会终止任何进程、删除锁或清理中间文件。训练脚本自身响应其版本目录的 `STOP`。解除标志不会自动接管已经放弃的进程。

## 故障边界

- 以已持有的 Windows 进程句柄确认退出。退出码为 0 且计数达上限、有 summary 时记为 `completed`，其他正常退出记为 `ended`。不重启正常退出或已经封存全部工作项的任务。
- 仅退出码 1 且同一份错误日志明确指向单个 EBUSY、EAGAIN、EMFILE、ENFILE 或 ETIMEDOUT 的 Mistvale 调用栈时进入退避。非预期错误、断言、主动中断、版本变化、残留锁、磁盘不足或校验失败均停止自动恢复。先等 2 分钟，再次故障等 10 分钟。每个版本最多两次，启动前以独占新文件持久记账。
- 退避结束后仍缺下一张上游地图时继续等待。恢复前后重复检查进程冲突、计划及代码版本、停止标志和剩余空间。要求至少一个完整提交，验证连续编号、哈希链、下一项来源和残留文件，调用原脚本的 `run('verify', 已完成数)` 校验整个已完成前缀，可能耗时较长。`*.verify` 和 `*.verify.err` 保存该次校验输出。只有校验成功且仍满足安全条件才用原参数恢复。
- 合成测试和只读检查不包含真进程崩溃、完整回放或实际重启。不会尝试复活在接管前已退出的任务，也不会自动处理死锁或无响应进程。
