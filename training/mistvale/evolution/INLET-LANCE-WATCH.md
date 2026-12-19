# Lance 搜索进程守护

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

五条任务都只读既定 SEARCH 归档。封存文件按执行序号从 `closed-0.json` 写至 `closed-359.json`。状态中的 `closed` 表示封存段数，`map` 是下一张原图编号，等待的是 Rung 的对应原图。跳过的地图也要封存。

| 任务脚本 | 固定参数 | 试点原图 |
| --- | --- | --- |
| lance-panel | `--follow convoy leaders` | 9、10、14 |
| lance-panel | `--follow stride leaders` | 9、10、14 |
| lance-run | `--follow bank leaders` | 9、10、14 |
| lance-window | `--follow volley leaders` | 9、10、14 |
| lance-market-loop | `--follow 360` | 10、21、26 |

试点之后按原图编号跳过已试点的图。原图 36 起进入 forward。前四条只对限额首领模式实战，Market 也接受限额歼灭模式。Volley 从第四段起允许未触发干预的座位复用原局。

`waiting` 表示等待上游，`running` 表示已具备输入，`finishing` 表示封存已满。等待时长、日志停更和进程挂起都不会触发重启。

## 安全条件

- 仅接管启动时存活的固定版本。核对脚本依赖、任务及 Rung 计划摘要、训练锁和进程身份、完整命令行、日志时间、标准输出首行的归档路径和空错误日志。两条 panel 分别核对策略子目录和锁。恢复时仅容许另一条命令与锁均匹配的 panel 并存。
- 只接受已持有的 Windows 进程句柄明确退出、退出码为 1、原错误文件中有唯一且与 Mistvale 调用栈和错误码相符的 EBUSY、EAGAIN、EMFILE、ENFILE 或 ETIMEDOUT。正常退出、人工中止、未知异常、断言失败、残留锁或已有同名进程都不会自动重启。
- 两次退避分别为 2 分钟和 10 分钟。每条线每个版本最多两次启动机会，启动前用独占新文件记账。守护重开不清除计数。上游未就绪时继续等。恢复前后都要检查进程冲突、锁、停止标记、代码版本、计划摘要、磁盘空间、封存链和下一项输入。
- 恢复前先检查本线封存链、Rung 票据、下一图未完成的票据与对局封装，再用原脚本的 verify 模式只读核验整个封存前缀，随后再次核查。校验可能很慢。恢复时由原程序复算并核对未封存内容。
- Market 额外核对历史状态与策略摘要、当前票据的权重及候选安排。如果未封存图已写入 retry、rows、player 或 state，转人工核查。尚无完整前缀、已封存 360 段、存在完成摘要或出现临时文件也阻止自动恢复。
- 合成测试及只读核查不包括真实故障退出、恢复校验回放或真实重启。

## 日志与停止

运行目录为 `training/mistvale/evolution/inlet/lance-watch/`。独占的 `watch.lock` 句柄保证互斥，文件存在本身不能证明守护仍在运行。查看 `events-<PID>.jsonl` 中的接管和退出记录，校验输出保存在 `*.verify` 和 `*.verify.err`。状态检查本身不报告另一份守护是否在线。

在守护目录放置 `STOP` 可停止守护。轮询间隔通常为 60 秒，正在校验时会等待校验结束后再检查。inlet、守护目录、任务及相关上游的目录和版本目录内的 `STOP` 或 `pause` 都能阻止相应恢复。移除标志不会自动接管已停止观察的任务。守护不会终止训练进程、删除锁或清理中间文件，训练程序自身只响应各自版本目录里的 `STOP`。
