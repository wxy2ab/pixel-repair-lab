# 《雾河战记》训练进程故障恢复

[守护脚本](../../../scripts/mistvale-evolution-inlet-duet-watch.ps1)仅接管启动时已经在运行、身份可核对的 SEARCH 进程。它不会自动接管后来从别处启动的任务。与[原守护脚本](../../../scripts/mistvale-evolution-inlet-rung-watch.ps1)分开运行。

| 监控范围 | 进度口径 |
| --- | --- |
| stance-loop、stance-space-train | 每图一条。前者同时核对 stance-play 和 stance-loop 两个数据目录，后者实际目录为 stance-space |
| duet-loop、duet-second-loop、duet-caution、duet-survival | 每图一条 |
| duet-recall、duet-guard | 每十张图一条，`checked-9.json` 表示前十张 |
| rung-credit、rung-retain、rung-budget | 每图一条 |

没有接管独立评估、旧守护已负责的进程和 quota-study。quota-study 的持续模式在中途缺少完整复验所需的阶段报告。

## 只读检查

在项目根目录用 PowerShell 7 执行。

```powershell
& ./scripts/mistvale-evolution-inlet-duet-watch.ps1 -Mode Test
& ./scripts/mistvale-evolution-inlet-duet-watch.ps1 -Mode Status | Format-Table
```

`Status` 显示当前可接管的进程和已提交进度。要确认常驻守护是否还在，核对实际系统进程和 `training/mistvale/evolution/inlet/duet-watch/events-<PID>.jsonl` 的启动记录。守护平时只记录接管、退出和重试事件。单靠日志或锁文件无法证明进程存活。

## 启动与停止

首次启动可执行以下命令。独占的 `watch.lock` 防止两个实例同时接管。

```powershell
$pwsh = (Get-Process -Id $PID).Path
$observer = Start-Process -FilePath $pwsh -WindowStyle Hidden -PassThru -WorkingDirectory (Get-Location).Path -ArgumentList @(
  '-NoProfile','-NonInteractive','-File','./scripts/mistvale-evolution-inlet-duet-watch.ps1','-Mode','Follow'
)
$observer.Id
```

在 `training/mistvale/evolution/inlet/duet-watch/` 建立 `STOP` 文件可让守护退出。它不主动终止训练或复验。每分钟检查一次，完整复验期间可能等待更久。若要抑制再次启动，在相应训练目录、其版本目录、inlet 或 duet-watch 下保留 `STOP` 或 `pause`。各训练程序自行决定何时响应自己的停止标志。

## 何时允许重试

- 只有已持有的 Windows 进程句柄确认退出且退出码为 1，才检查匹配启动时间的原始错误日志。仅接受单一且含来源堆栈、错误码一致的 EBUSY、EAGAIN、EMFILE、ENFILE 或 ETIMEDOUT。长时间没有新进度不会触发重启。
- 要求原 PID 未被重用、写锁已完全释放、没有同类进程、无暂停标记、磁盘至少有 5 GiB 可用空间，并核对程序、依赖、训练计划和引擎版本。[复验脚本](../../../scripts/mistvale-evolution-inlet-duet-preflight.mjs)要求至少一个连续完整提交，用原训练器的 `verify` 模式验证全部已提交数据。未完成的部分由原训练器按其自身的校验规则续跑。
- 复验失败、锁残留、出现断言或数据损坏、进程身份不明等情况进入 `review`，不自动删锁或改写成果。重试分别等待 2 分钟、10 分钟。每个任务的同一版本最多尝试两次，启动前在监控目录独占写入次数记录，重开守护也不会清零。
- 已测试错误分类、任务白名单、提交序号、独立短进程退出码和真实活跃任务的冲突锁拒绝路径。没有故意中断训练来验证真实重启，也未设置开机自启动。
