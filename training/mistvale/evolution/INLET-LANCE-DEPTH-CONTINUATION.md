# Depth 的批次校验与恢复

2026-12-19，独立版本[恢复程序](../../../scripts/mistvale-evolution-inlet-lance-depth-continuation.mjs)已完成第 10、11 批。[旧版第 9 批](inlet/lance-depth-study/9b4ac65b1b6858ca127880c906d875850be6b55819ac6e838ce196c38330d510/through-9.json)与原脚本保留。原 pair-report 仍读取旧目录。续跑结果请看下面的文件。

## 原因与修复

原程序在第 10 批把两份范围不同的摘要作了相等比较。[路由数据](../../../scripts/mistvale-evolution-inlet-lance-routing-study.mjs)的摘要 `2aeaad18…` 来自整批 36 张图、108 席的预报记录。[Pair 数据](../../../scripts/mistvale-evolution-inlet-lance-pair-data.mjs)只取有城镇行动限制的 24 张图、72 席，按席位加入开局观测与 Shoal 原选项，封存为 `9aa4e2cc…`。后者才是逐席对照的输入。

恢复程序调用 Pair 的原始读取流程，同时核对整批上游凭据和限额席位摘要。先从 360 张历史图重建第 9 批状态，比对原始封存，再用每批开始前的市场模型重算每个席位的原搜索顺序、预算消耗与终局。每席均须匹配 Pair 的记录。每张图只用先前地图的调度经验选择方案，再按旧实验规则更新。原始候选库中的五种对局已预先实战完成，以下费用是回放的预算上限。

## 核验结果

| 批次 | 原逐席改进 | 同图共享改进 | 上限减少 5% 后改进 | 原指令上限 | 缩减上限 |
| --- | ---: | ---: | ---: | ---: | ---: |
| [10](inlet/lance-depth-continuation/e2187069fe9e1e8b385e42475ffaeb9fbf2efaa61d4e372d182156f5c1fafd74/through-10.json) | 12 | 13 | 11 | 313,448 | 297,764 |
| [11](inlet/lance-depth-continuation/e2187069fe9e1e8b385e42475ffaeb9fbf2efaa61d4e372d182156f5c1fafd74/through-11.json) | 21 | 22 | 22 | 315,658 | 299,863 |

每个改进席位只计一次。两批同图共享共多改进 2 席，其中第 11 批多救回 1 席。缩减预算时与逐席方法合计持平。两批均为 SEARCH 的历史回放，调度器会从多种已模拟调度结果中学习，未测独立胜率。

[回归测试](../../../tests/mistvale-evolution-inlet-lance-depth-continuation.test.mjs)两项通过，覆盖错误摘要、前后权重错位、父链异常、席位调换、标签变化及只读重建。在仓库根目录运行以下核验。

```powershell
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-lance-depth-continuation.mjs --verify 11
node --import ./scripts/mistvale-evolution-input-cache.mjs --test tests/mistvale-evolution-inlet-lance-depth-continuation.test.mjs
```

后续可在 Pair 写完下一批模型后按批运行 `--run 12` 等命令，也可用 `--follow 30` 持续等待。工作目录独立加锁，发现同目录的 `STOP` 后停止新增批次。本次仅执行至第 11 批，未启动常驻进程。
