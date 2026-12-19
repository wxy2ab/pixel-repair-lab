# 固定三步协同的开发复测

沿用已使用过的第 51、52 批领主模式开发图，共 36 张、108 席。所有席位轮转，其他玩家使用 V13.12。对照为 Pivot 的 `stay` 原生轨迹。候选只在首次满足条件的攻击之后，调用固定的 `team` 策略，最多考虑三次己方后续攻击。没有引入训练选择器、重试或晋级。本组不能当作盲测。

原生候选从开局独立运行。部署时沿用同一组 Shared、意图权重、随机流与合法性检查。旧档的提案和结果只用于核验，不传给控制器。每席结束后，以原轨迹重建首次决策点及公开方案，再与实战中的日志比较，核对双方行动前缀。若没有实际改招，要求直到终局的指令和结果与对照完全相同。每席的两条轨迹都按引擎规则重放至终局。

## 已完成的配对结果

[汇总](4104392e5480229156439e800ed691f7e489f873c1d5943c66fc0d231f24f277/summary.json) · [分歧点和终局](4104392e5480229156439e800ed691f7e489f873c1d5943c66fc0d231f24f277/rows.json)

| 席位 | 原部署 | 小队协同 |
| --- | ---: | ---: |
| 双人 | 10/24 | 11/24 |
| 三人 | 11/36 | 12/36 |
| 四人 | 16/48 | 16/48 |
| 合计 | 37/108 | 39/108 |

翻胜 9 席，丢胜 7 席，净增 1.85 个百分点。按整图重采样的 95% 区间为 −3.70 至 +7.41 个百分点。超时从 8 次降至 7 次。78 席遇到决策点，70 席产生协同方案，59 席实际改变指令，双方军令修复均为零。已完成 `--repeat`，复核全部轨迹并重新决策 16 个胜负翻转席，结果一致。相同开发图上前一版固定追击曾赢 42 席。本批没有证据支持把固定协同升为默认。

## 运行

在仓库根目录执行。默认两个原生工作线程。标准输出与错误输出的首次后台记录为 `native.log` 和 `native.err`。

```powershell
node scripts/mistvale-evolution-sequence-eval-run.mjs --status
node --test tests/mistvale-evolution-sequence-eval-run.test.mjs
```

状态中的 `archived` 表示已写入的候选对局数，`sealed` 表示已完成汇总。若进程中断，确认 `running` 为假后运行以下命令，程序校验已有轨迹并补全缺席。加 `--smoke` 仅跑每种人数的首个席位，不提前输出胜负。

```powershell
node scripts/mistvale-evolution-sequence-eval-run.mjs --threads 2
```

封存后可用 `--verify` 只读核对完整数据。使用 `--repeat` 则同时重打所有翻胜、翻败或出现军令修复的候选局。无需同时运行。

```powershell
node scripts/mistvale-evolution-sequence-eval-run.mjs --verify
node scripts/mistvale-evolution-sequence-eval-run.mjs --repeat
```

## 如何看记录

[计划目录](4104392e5480229156439e800ed691f7e489f873c1d5943c66fc0d231f24f277/) 中的 `plan.json`、`weights.json` 固定方案及权重，`games/图号-零起席位.json.gz` 含候选的初始提案、逐次重规划、保留和实发指令、完整轨迹与终局。原局由同一计划内的 `baseline` 指向旧档。

整批核验完成后，`rows.json` 中的 `point` 表示首次机会，`proposed` 表示该时点形成的初始计划，`change` 表示首次实际分歧。原本也会执行的动作归入 `kept`，先执行的升级等非战斗命令归入 `delayed`。若移动后攻击不再合法，记录为 `cancelled`，未发出的攻击不计入 `sent`。

`summary.json` 内 `play.all.pairs.teamVsStaged` 给出配对得失及按人数分层、整图重采样区间。无机会或未改变原指令的席位仍计入总分母。另有按人数、批次、迷雾的分组描述。
