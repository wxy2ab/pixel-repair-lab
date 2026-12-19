# 《雾河战记》Splice 搜索实验的故障恢复

[守护脚本](../../../scripts/mistvale-evolution-inlet-splice-watch.ps1)只接管启动时能确认身份的五种 SEARCH 进程。与 [Duet](INLET-DUET-WATCH.md) 和 Rung 各自持有独立监控锁。它不会启动缺席的实验、终止存活进程或接管独立评估。

## 五种任务与进度

`maps` 表示完整提交覆盖的地图数量，复验接口使用这个数量。`nextMap` 表示首个尚未提交的地图索引。未提交区间可能已有部分席位打完。

| 训练脚本后缀 | 起点 | 提交间隔 | 提交示例 | 复验入参 |
| --- | ---: | ---: | --- | ---: |
| splice-budget | 0 | 1 | closed-0 至 closed-64 | 65 |
| splice-cut | 0 | 1 | closed-0 至 closed-64 | 65 |
| splice-lab | 0 | 6 | closed-5、closed-11 | 12 |
| splice-forward | 48 | 1 | closed-48 至 closed-64 | 17 |
| splice-timing-series | 72 | 1 | closed-72、closed-73 | 2 |

[复验脚本](../../../scripts/mistvale-evolution-inlet-splice-preflight.mjs)核对自博弈、Ladder 及各自上游训练计划的版本、数据划分和来源摘要。检查提交顺序与摘要链，调用对应脚本的 `run('verify', maps)` 复验全部完整提交。lab 还核对未提交批次中的已完成席位、队列、动作记录及截断分支。遇到缺失、冲突或版本不一致，转为 `review`。

timing-series 总共 36 张图。它可能在第一张图开始前长时间等待 forward 写完索引 72。空进度仅允许此任务在确认退出、释放锁、目录仅含原始计划时恢复。此时单独验证冻结训练凭据、模型、原始样本与 forward 前缀，避免提交无效的零长度复验。已达到上限的任务不会重启。

## 操作

在项目根目录使用 PowerShell 7。前两条命令只运行[模拟测试](../../../tests/mistvale-evolution-inlet-splice-preflight.test.mjs)与读取存活进程。

```powershell
& ./scripts/mistvale-evolution-inlet-splice-watch.ps1 -Mode Test
& ./scripts/mistvale-evolution-inlet-splice-watch.ps1 -Mode Status | Format-Table
```

首次启动使用以下命令。

```powershell
$pwsh = (Get-Process -Id $PID).Path
$observer = Start-Process -FilePath $pwsh -WindowStyle Hidden -PassThru -WorkingDirectory (Get-Location).Path -ArgumentList @(
  '-NoProfile','-NonInteractive','-File','./scripts/mistvale-evolution-inlet-splice-watch.ps1','-Mode','Follow'
)
$observer.Id
```

在 `training/mistvale/evolution/inlet/splice-watch/` 中查看 `events-<PID>.jsonl`，同时核对实际系统进程。事件仅记录接管、退出与重试。该目录放入 `STOP` 可让守护退出，它不主动停止训练。完整复验期间可能需要等待。监控目录、inlet、任务目录或版本目录的 `STOP` 或 `pause` 都会阻止再次启动。

## 重试边界

- 接管时核对训练锁、进程身份、命令、时间、空错误日志、输出首行和 SEARCH 计划。约每分钟轮询一次。进度慢或无日志不触发重启。
- 只有持有的 Windows 进程句柄确认退出、退出码为 1，且错误日志中只有一个可识别的 EBUSY、EAGAIN、EMFILE、ENFILE 或 ETIMEDOUT 错误，才考虑恢复。断言失败、取消、磁盘不足与不明确故障均需单独诊断。
- 仅在原 PID 未被重用、训练锁已释放、没有同名工作进程、无暂停标记、剩余空间至少 5 GiB、版本与引擎文件校验通过时才允许恢复。不会自动删除残留锁。每个任务每个版本至多重试两次，分别等待 2 分钟和 10 分钟，次数记录在监控目录中。重开守护不能清零。
- 2026-12-19 只读检查识别了五个存活句柄。全部拒绝存活进程重启和模拟的写锁冲突，六项 Node 测试与 PowerShell 错误分类测试通过。未故意中断真实训练或执行故障重启，未配置开机自启动。
