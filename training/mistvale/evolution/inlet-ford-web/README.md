# 渡口接战研究版

[独立离线 HTML](./e6d9013d4e6efa1009bfd2e11b67b84ad9a156107fc5dfa854c335be7262e96e/Mistvale-Inlet-Ford.html) 可直接打开。对局设置中手动选择「渡口接战研究版」。单文件 50,593,513 字节，策略脚本 190,083 字节。保留原游戏入口与默认策略。

## 启用时点

限次城镇领主战中，轮到本席行动时，先按公开信息检查三个控制器能否提出实战命令。没有提案时继续使用该席原有的 V13.12 记忆。首次有提案时，比较原地集火、移动后攻击、掩护、恢复与威胁等信息，一次决定后续使用 base、focus、paired 或 early。开放图、歼灭战及远征仍使用 V13.12。战术控制器可在后续多回合继续行动。

策略输入为 32 项初始特征和 64 项战术特征。移动模拟检查可见路径、地形和真实占位，按单位与落点排除重复进攻机会。输入估算并不保证协调走法始终可行。保留原始 moveTuned 权重包，mix 为 0，决策只采用岭回归分值，阈值为 0.065。未携带训练回放、逐图答案或离线调度器。

## 复现实验

[校验清单](./e6d9013d4e6efa1009bfd2e11b67b84ad9a156107fc5dfa854c335be7262e96e/manifest.json) 中模型摘要为 `5169199fd23161e6dfffcd4bb21534433103730c3e86dcba3573ba0d00af387b`。

[断网浏览器回执](./e6d9013d4e6efa1009bfd2e11b67b84ad9a156107fc5dfa854c335be7262e96e/browser-3ca0dea4239041623e871143a94a0d95c5055c7abdd42e69707cccfa55c0afef.json) 记录两类检查。

- 在 SEARCH 第 1 至 24 批训练和校准样本上，648 席已封存的公开特征选择全部复现，含 base 549、focus 61、paired 22、early 16。
- [额外模型核验](./e6d9013d4e6efa1009bfd2e11b67b84ad9a156107fc5dfa854c335be7262e96e/head-cd629bb11e10d4ecf5069f18f9af6f6e41cf776c2f56090183cd7c08cfa166b6.json) 在第 25 至 33 批完整封存后另行执行。243 席全部复现 moveTuned 选择，含 base 194、focus 29、paired 8、early 12。两组浏览器推理共覆盖 891 席。
- 从原始接战队列已封存的前 300 图、900 席，按 2 至 4 人、三种雾设置及首轮提案模式 011 或 111 分成 18 层，每层按最早出现的指令偏移取样。另补一条实际触发 paired 的原局，合计 19 条接战记录。真实浏览器从首回合开始逐令重放，核对首次决策时机、公开输入、64 项新增特征和接战或首次干预回合结束前的每条指令。另查 6948 席 0 整局都未触发、7380 席 0 开放图前两回合。共核对 1,797 条受控指令，外部请求为零。

| 地图 | 席位 | 首次介入 | 执行 | 该回合介入指令 |
|---|---:|---:|---|---:|
| 7410 | 0 | 14 | focus | 4 |
| 7411 | 2 | 10 | early | 1 |
| 6784 | 2 | 12 | early | 2 |
| 7096 | 1 | 16 | paired | 2 |

实际执行检查只向页面提供当前席位的公开棋盘及合法行动菜单，对手按原档行动。所有分支均由冻结权重自然选择。原始战斗估算允许最多 1e-12 的浮点差异，新增 64 项舍入特征、选择和指令均要求完全一致。回放验证部署一致性，不能据此推断新图胜率。

## 复查命令

在项目根目录执行。去掉打包命令的 `--verify` 可在同一内容寻址目录生成试验版。程序只比对已经存在的文件。

```powershell
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-ford-web.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-ford-web-check.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-ford-web-head.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs --test tests/mistvale-evolution-inlet-ford-web.test.mjs
```
