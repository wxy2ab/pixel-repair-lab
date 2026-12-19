# Rival 搜索进程守护

在仓库根目录使用 PowerShell 7。默认的 `Status` 只列出当前符合接管条件的活进程。`Test` 使用合成计划和模拟进程。两者都不会启动训练、回放或创建守护目录。

```powershell
./scripts/mistvale-evolution-inlet-rival-watch.ps1 -Mode Test
./scripts/mistvale-evolution-inlet-rival-watch.ps1 -Mode Status |
  Select-Object lane,owner,state,phase,closed,limit,stage,attempts |
  Format-Table -AutoSize
```

确认列出的任务后，可以启动一份隐藏的守护。

```powershell
$pwshPath = (Get-Command pwsh.exe -CommandType Application | Select-Object -First 1).Source
Start-Process -FilePath $pwshPath -WorkingDirectory (Get-Location).Path -WindowStyle Hidden -PassThru -ArgumentList @(
  '-NoProfile','-NonInteractive','-File','./scripts/mistvale-evolution-inlet-rival-watch.ps1','-Mode','Follow'
)
```

## 接管范围

五条线都按原始地图编号连续写入 `closed-0.json` 至 `closed-359.json`。未入选的地图也会封存。`closed` 计入已完成段数，同时指向下一项。所有输入均限于既定 SEARCH 版本。

| 任务 | 输入和断点 |
| --- | --- |
| rival-panel | 等 selfplay-loop 同号原局。合格图还需要 scout-fit 按自身顺序封存的参考图，原图 4 对应 Scout 序号 7。 |
| rival-loop | 可以先用 panel 的公开票据预测，最终等待同号封存。第 4、11 张和从 108 起的图可有原生实战文件。 |
| rival-factor | 等 loop 同号封存。编号小于 91 时复用 hunt0 试点文件，v5 始终使用 refuge-retry 档案。 |
| rival-lessons | 等 factor 同号封存。合格图有 `rows-j.json`，保留命令分歧前的观察。 |
| rival-distill | 等 lessons 与 factor 对应的封存。核对选择、前一轮权重和当前权重摘要。 |

`waiting` 表示等待必要输入。`pending-reference` 和 `pending-panel` 表示已有部分输入，训练进程仍可能在计算。`running` 表示直接输入已到。`finishing` 表示已经写完全部段。持续等待、日志不增长、进程挂起或耗时很长都不会触发恢复。

## 安全条件

- 守护只接管启动时已经存活的五种 `--follow` 任务。核对 12 份固定源码版本、当前任务和相关上游的计划文件 SHA256、唯一训练锁及时间、Node 路径、完整命令行和进程启动时间。Rival 不输出目录首行，因此额外核对成对日志的时间、各任务的首行格式和空错误日志。
- 只接受已持有的 Windows 进程句柄明确退出、退出码为 1、原错误文件中有唯一且与 Mistvale 调用栈和错误码相符的 EBUSY、EAGAIN、EMFILE、ENFILE 或 ETIMEDOUT。正常退出、人工中止、未知异常、断言失败、残留锁或已有同名进程都不会自动重启。
- 两次退避分别为 2 分钟和 10 分钟。每条线每个版本最多两次启动机会，启动前用独占新文件记账。守护重开不清除计数。上游未就绪时继续等。恢复前后都要检查进程冲突、锁、停止标记、代码版本、计划摘要、磁盘空间、封存链和下一项输入。
- 确认需要恢复后，使用原脚本只读 `run('verify', 已封存段数)` 校验整个前缀，可能耗时较长。拒绝临时文件、意外编号、无法确认的分支或损坏的对局封装。未封存的选择、行或对局还要由原训练程序按正常续跑逻辑复算并比对。守护不会自行改写记录。
- distill 在发布 `closed-j.json` 后才写入合格图的 `weights-j.json`。若异常恰好发生在两次写入之间，原程序无法直接续跑。此时转入 `review` 并保留现场。没有完整前缀、已到 360 段、存在完成摘要或校验未通过也会阻止恢复。
- 合成测试及只读核查不包括真实故障退出、恢复校验回放或真实重启。

## 日志与停止

运行目录为 `training/mistvale/evolution/inlet/rival-watch/`。独占的 `watch.lock` 句柄保证互斥，文件存在本身不能证明守护仍在运行。查看 `events-<PID>.jsonl` 中的接管和退出记录，校验输出保存在 `*.verify` 和 `*.verify.err`。状态检查本身不报告另一份守护是否在线。

在守护目录放置 `STOP` 可停止守护。轮询间隔通常为 60 秒，正在校验时会等待校验结束后再检查。inlet、守护目录、任务及相关上游的目录和版本目录内的 `STOP` 或 `pause` 都能阻止相应恢复。移除标志不会自动接管已停止观察的任务。守护不会终止训练进程、删除锁或清理中间文件，训练程序自身只响应各自版本目录里的 `STOP`。
