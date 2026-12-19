# 集结军令的独立开发复测

固定 `concert(..., 'form', ...)`，考察我方原本准备发出冲锋军令时，更换集结中心及协同进攻能否改变终局。每席从开局独立运行一次，其他席位全程由 V13.12 实时控制，双方沿用同一初始战斗随机流、地形、阵营、规则和座次。没有按胜负筛选席位或在失败后重试。

共 36 张领主图，双人、三方、四方各 12 张。全席轮换共 108 席。第 51、52 批此前已用于 Pivot 等开发对照。开发图有使用历史，不能用于正式盲测结论。本组不回填训练，不调整默认 AI。

## 证据与统计

[计划目录](a0d6d16cf25466d491b9f2a88be0b196ad536785faf5155f97b71fbbcdb92e88/) 中，`plan.json` 绑定脚本与依赖、引擎、开发地图分配及原始对照。候选只接收 `weights.json` 中的意图模型和 Shared 策略。原部署对照来自 [Pivot 的 stay 存档](../pivot/arena/b8cf7f9dc70ca364e66068cfd845b24ba7383f2b5e770e443359bd1d387d54ff/)，读取时会核对原始请求和轨迹摘要。

候选完整记录在 `games/图号-零起席位.json.gz`。每条记录有军令提案、原动作、实发序列、合法性复查和全局轨迹。核对时先将每次实际干预与日志及通知对齐，再从干预前的公开局面重建提案。无干预时，整个轨迹和终局必须与原部署一致。有干预时，保留第一条实际变化前的完整前缀摘要。两臂均由引擎逐令回放至终局。

全组完成后才生成 `rows.json` 与 `summary.json`。看战绩时使用 `play.all.pairs.formVsStaged` 的翻胜、翻败、净胜和 95% 配对区间。所有未改变指令的席位也进入分母。超时不算赢。区间按人数分层，整图连同全部席位重采样 10,000 次。另有分人数、批次和雾况的描述。

| 字段 | 单位与含义 |
| --- | --- |
| `active`、`changed` | 有自定义指令的席位数、与对照轨迹不同的席位数 |
| `windows`、`sustained` | 发生干预的己方回合总数、跨多个回合干预的席位数 |
| `regrouped`、`charges` | 先移动集结的回合数、实际发出冲锋军令的回合数 |
| `twoShooters` | 至少两名不同单位在军令控制器指挥下实际攻击的回合数 |
| `cancelled` | 计划中有后续动作因当前局面不允许而取消的回合数 |

`rows.json` 的 `windows` 数组保留该轮真实受令者和由新控制器发起攻击的单位编号。普通控制器接手后的其他攻击不会并入该计数。

## 运行与复核

首次后台运行的日志为 `native.log` 和 `native.err`。在仓库根目录运行下列命令查看进度或执行合成测试。归档数量 `archived` 包括等待核验的席位，`sealed` 为真表示最终汇总已写入。

```powershell
node scripts/mistvale-evolution-concert-eval-run.mjs --status
node --test tests/mistvale-evolution-concert-eval-run.test.mjs
```

若进程退出且未封存，使用下列命令接续。运行器核对所有已存记录，只补齐缺失的候选游戏。默认使用两个原生工作线程。

```powershell
node scripts/mistvale-evolution-concert-eval-run.mjs --threads 2
```

封存后可按需要选择下列一条命令。`--verify` 只读复核存档和全部统计。`--repeat` 还从头运行所有胜负翻转或军令修复席位的两臂控制器，去掉旧对照仅记录状态的观察器，并要求完整指令与终局一致。不要并行运行两条核验命令。

```powershell
node scripts/mistvale-evolution-concert-eval-run.mjs --verify
node scripts/mistvale-evolution-concert-eval-run.mjs --repeat
```
