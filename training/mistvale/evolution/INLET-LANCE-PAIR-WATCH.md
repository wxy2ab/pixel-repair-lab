# Lance 独立对照与配对搜索进程守护

在仓库根目录使用 PowerShell 7。默认的 `Status` 只列出当前符合接管条件的活进程。`Test` 使用合成计划和模拟进程。两者都不会启动训练、回放或创建守护目录。

```powershell
./scripts/mistvale-evolution-inlet-lance-watch.ps1 -Mode Test
./scripts/mistvale-evolution-inlet-lance-watch.ps1 -Mode Status |
  Select-Object lane,owner,state,phase,closed,map,limit,stage,attempts |
  Format-Table -AutoSize
```

确认列出的任务后，可以启动一份隐藏的守护。

```powershell
$pwshPath = (Get-Command pwsh.exe -CommandType Application | Select-Object -First 1).Source
Start-Process -FilePath $pwshPath -WorkingDirectory (Get-Location).Path -WindowStyle Hidden -PassThru -ArgumentList @(
  '-NoProfile','-NonInteractive','-File','./scripts/mistvale-evolution-inlet-lance-watch.ps1','-Mode','Follow'
)
```

## 接管范围

只在启动时接管已经存活、参数为 `--follow 360` 的以下 SEARCH 进程。与原来的 Lance 守护使用不同的锁、日志和重试记录。

| 脚本 | 直接上游 |
| --- | --- |
| lance-control | ladder-loop 原图 |
| lance-pair-direct | lance-control 全席对照 |
| lance-fork | lance-pair-direct 封存试验 |

每项从 `closed-37.json` 连续封存到 `closed-359.json`。状态列 `closed` 统计这 323 段，`map` 为下一张原图号。已封存一段时，下一项为 38。上游未封存相应原图则显示 `waiting`，全部封存显示 `finishing`。上游尚未就绪、运行过慢或日志停更都不会触发重启。按批次写入 series、model 或 through 文件的 pair-study 和 depth-study 不在接管范围。

## 安全条件

- 核对固定源代码版本、相关计划文件摘要、进程与锁的身份和时间、Node 路径和完整命令、成对日志、标准输出首行的归档路径和空错误日志。
- 只接受已持有的 Windows 进程句柄明确退出、退出码为 1、原错误文件中有唯一且与 Mistvale 调用栈和错误码相符的 EBUSY、EAGAIN、EMFILE、ENFILE 或 ETIMEDOUT。正常退出、人工中止、未知异常、断言失败、残留锁或已有同名进程都不会自动重启。
- 两次退避分别为 2 分钟和 10 分钟。每条线每个版本最多两次启动机会，启动前用独占新文件记账。守护重开不清除计数。上游未就绪时继续等。恢复前后都要检查进程冲突、锁、停止标记、代码版本、计划摘要、磁盘空间、封存链和下一项输入。
- 恢复前检查封存链、Ladder 下一张原图的票据、直接上游和本地档案。按依赖顺序调用各任务的只读 `run('verify', 上界)`，上界使用原图号且不含该图。若准备恢复第 40 号图，已完成的本线核验到 39，相关的 control 和 pair-direct 上游核验到 40。比对核验前后的文件摘要。这一步可能耗时较长。
- 未封存的图最多允许一份匹配上游、图号与前序状态的 ticket，恢复时还需由原任务重算核对。若已产生分支对局、座位文件、行、模型或临时文件则转入人工检查。尚无完整封存段、已有总结、存在序号空洞或校验失败也会阻止自动恢复。守护不删除、不改写原归档。
- 合成测试及只读核查不包括真实故障退出、恢复校验回放或真实重启。

## 日志与停止

运行目录为 `training/mistvale/evolution/inlet/lance-watch/`。独占的 `watch.lock` 句柄保证互斥，文件存在本身不能证明守护仍在运行。查看 `events-<PID>.jsonl` 中的接管和退出记录，校验输出保存在 `*.verify` 和 `*.verify.err`。状态检查本身不报告另一份守护是否在线。

在守护目录放置 `STOP` 可停止守护。轮询间隔通常为 60 秒，正在校验时会等待校验结束后再检查。inlet、守护目录、任务及相关上游的目录和版本目录内的 `STOP` 或 `pause` 都能阻止相应恢复。移除标志不会自动接管已停止观察的任务。守护不会终止训练进程、删除锁或清理中间文件，训练程序自身只响应各自版本目录里的 `STOP`。
