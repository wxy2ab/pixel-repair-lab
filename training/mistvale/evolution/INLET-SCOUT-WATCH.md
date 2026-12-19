# Scout 搜索实验进程守护

在仓库根目录使用 PowerShell 7。自测只运行合成计划和模拟进程。默认的 `Status` 只检查可接管的存活任务，不执行训练或回放，也不创建运行目录。

```powershell
./scripts/mistvale-evolution-inlet-scout-watch.ps1 -Mode Test
./scripts/mistvale-evolution-inlet-scout-watch.ps1 -Mode Status |
  Select-Object lane,owner,state,phase,closed,limit,endpoint,nextMap,stage,attempts |
  Format-Table -AutoSize
```

确认列出的任务后，启动一份隐藏的守护。

```powershell
$pwshPath = (Get-Command pwsh.exe -CommandType Application | Select-Object -First 1).Source
Start-Process -FilePath $pwshPath -WorkingDirectory (Get-Location).Path -WindowStyle Hidden -PassThru -ArgumentList @(
  '-NoProfile','-NonInteractive','-File','./scripts/mistvale-evolution-inlet-scout-watch.ps1','-Mode','Follow'
)
```

## 如何读状态

`closed` 和 `limit` 以封存文件计数。`endpoint` 是当前已完成前缀的校验参数，右端不含该项。`nextMap` 是下一张图的原始编号，整页任务则显示页起点。`running` 表示已满足直接上游条件。`waiting` 表示仍有必要输入未到。`pending-label` 表示 fit 已有观察、可能仍在执行实战选择，尚缺当前图的候选标签。

| 任务 | 文件编号及阶段 | 下一项直接依赖 |
| --- | --- | --- |
| scout-feed | 从 0 到 359 | selfplay-loop 同号图 |
| scout-fit | 360 项，先走 54、18、27，跳过已走图。72 至 83 单列，84 起进入 forward | scout-feed 原图编号和 refuge-retry 序号 |
| scout-lab | 289 页，第 0 页包含前 72 段，随后从 72 到 359 | refuge-retry 本页最后一个序号 |
| scout-relay | 同 lab | scout-lab 同页 |
| scout-book | 同 lab | scout-relay 同页和 scout-fit 本页最后一个序号 |
| scout-transfer | 读取 book 第 0 页，再从 72 到 359，共 288 项。90 起进入 forward | scout-book 同号页 |
| scout-sortie | 360 项，先走 60、4、18、9、45、66、30、27、1、0，余下依序补齐。原图 90 起进入 forward | selfplay-loop 原图编号 |

## 故障处理边界

- 只接管启动时已经运行的这七种 `--follow` 任务。核对 12 份固定源码版本，逐项核对相关 SEARCH 计划摘要、封存编号、唯一训练锁、完整命令行、进程路径和启动时间、启动日志首行及空错误日志。通过 Windows 进程句柄判定退出。等待、日志静止、任务耗时都不会触发重启。
- 只有退出码为 1 且原错误文件中只有一条明确带有 Mistvale 调用栈及相符错误码的 EBUSY、EAGAIN、EMFILE、ENFILE 或 ETIMEDOUT 才可能恢复。正常退出、未知故障、主动中断、残留锁、已完成、无完整前缀和磁盘不足均不重启。不处理挂起进程或接管前已经退出的任务。
- 退避分别为 2 分钟和 10 分钟。每线每版本最多启动两次，启动前用独占文件记账，重开守护不会重置。上游不足时继续等待。校验前后重新检查锁、冲突进程、源码、计划、停止标记、提交链和下一项输入。临时文件或无法验证的局部结果会阻止恢复。
- 仅在确认需恢复时，串行调用该任务原有的只读 `run('verify', endpoint)`。fit 还调用 `scout-integrity` 核对已封存前缀，book 和 transfer 则连同下一页的已封存 fit 输入一起核对。校验可能耗时较长。任何失败或不确定状态均转人工排查。自测和只读状态检查不覆盖真实进程退出及原生校验。
- 记录目录为 `training/mistvale/evolution/inlet/scout-watch/`。独占的 `watch.lock` 句柄防止多开，文件本身可能一直存在。`events-<PID>.jsonl` 记录接管、退出和恢复。`*.verify` 和 `*.verify.err` 保存校验输出。`Status` 本身不报告另一份守护是否已启动。
- 在守护目录放置 `STOP` 可停止守护。轮询通常每 60 秒一次，正在校验时等待校验结束再检查。inlet、对应训练线、相关上游及其版本目录中的 `STOP` 或 `pause` 会阻止相应恢复。守护不会终止训练进程、删除锁或清理中间文件。训练程序自身只响应各自版本目录里的 `STOP`。移除标志不会自动重新接管已放弃的任务。
