# River 重复策略的预登记复测

本轮只用独立开发地图。**正式盲测没有启动，结果不用于训练，也不会自动晋级。** [复测入口](../../../../scripts/mistvale-evolution-sequence-river-run.mjs)不能从命令行更换候选、对手、种子、预算或停止规则。

## 复测对象

River 第 7、24、30、31、34 期在同一版本、同一冠军下提交过完全相同的活跃控制器，签名为 `466310ab396a65dd0ba3da1f43b0821ae7802b32b2085e8b6a63e5fb4e6f962d`。阶段编号和说明不参与签名。历史 320 组配对中候选 110 胜、冠军 95 胜，翻胜 39、丢胜 24。历史数字只说明复测动机，不计入本次样本。

- 冻结第 34 期实例。没有英雄会馆，原方案选择 levy 时，最多一次改用优先补远程兵的 battery。对照使用同版本的 River 第 0 期空头冠军。
- 对每个被测席位，各从开局进行两场独立比赛，唯一变化是该席位用冠军或候选。其他席位在两场中都采用同一类冻结对手。全部玩家依据当前局面重新决策。每席每局重新建立记忆。物理席位、初始战斗流、对局规则、地图和资源保持一致，视图清除地图种子。
- 主比较为其余各席使用分阶段策略，部署和接触阶段均启用，常规阶段交还 Shared。另设其余席位全为 Shared、全为 V13.12 两组辅助比较。Shared 和意图模型来自[既有冻结对手包](../sentry/league/6ad05d72fbb10df7e7f6aa5bde0cacb5f20ba45cebf43ba15cd5ef1c7d69ab7f/model.json)，复测只取策略和意图参数。
- 所有席位共用敌方未探索防御设施遮罩、军令合法性检查，以及雾图动态调用 v12Orders.volley 时的[已知射位检查](../../../../scripts/mistvale-evolution-relief-public.mjs)。只在本次工作进程中安装。环境与较早的历史模拟有差别，不能合并旧结果。动态调用的检查不构成对所有旧引擎分支的完整视野审计。

## 固定分区和统计

[登记计划](./44a243fca03adbe605cb9240ac127adf93194f7cf9313fe1dc1c2acab06549a6/plan.json)使用 [arena.schedule](../../../../scripts/mistvale-evolution-arena.mjs#L27) 的 dev 分区和独立面板号 15971。地图种子高两位固定为 10。训练种子低于 2³¹，最终盲测高两位为 11。本轮不调用最终登记或读取盲测对局。按原开发排程构造时面板号和地图序号共同确定唯一输入，常规 rank-dev 批次另用不同序号段。108 张新地图的地形哈希已互相去重并排除 River 第 1–34 期已记录的地形。

| 人数 | 地图 | 每类对手配对数 | 三类对手总局数 |
| --- | ---: | ---: | ---: |
| 双人 | 36 | 72 | 432 |
| 三人 | 36 | 108 | 648 |
| 四人 | 36 | 144 | 864 |
| 合计 | 108 | 324 | 1,944 |

领主战 44 图、歼灭战 64 图。无雾、部分雾、全雾各 36 图。每图所有席位全轮转，三组共享地图，独立样本单位为地图。每组按席位计算总体胜率，人数分别报告。超时、平局均为未胜。只在全部配对齐全时生成总报告，按整图带回全部席位做 4,000 次配对重采样。主比较要求胜率差的 95% 区间下界大于零，至少 6 图净增胜，超时不增加，每回合攻击量达到冠军的 97%。仅终局得分改善不算通过。辅助比较不决定主结果。即使主比较通过也不代表已经达到目标胜率。

## 冒烟和启动记录

2026 年 12 月 17 日首次登记后，首张开发图的残兵回合重放计数被拒，未接受任何对局。原因是把当轮相对阵营当成绝对席位。[原计划、失败记录及修补前源码](./5f5021b38a5ab2c8e57bc53468eee00db85f6645ba623a5380c4e682e4e38738/preflight/README.md)已保留。第二版重新登记时逐字段断言，除代码摘要外全部内容必须与第一版一致。继续使用同一张图和同一方案。

[加速冒烟](./44a243fca03adbe605cb9240ac127adf93194f7cf9313fe1dc1c2acab06549a6/smoke.json)与[未加速从头重算](./44a243fca03adbe605cb9240ac127adf93194f7cf9313fe1dc1c2acab06549a6/native-smoke.json)均完成。第一张双人无雾图上轮换两席，三组对手，合计 6 对 12 局。12,058 条指令中被测席位发出 5,760 条，后者对应记录中的 commands。6 对均出现指令变化，军令修复 0 次。未加速逐局重算的完整记录摘要全部与加速归档一致。冒烟已包含在固定样本内，只计一次，单图不能用于判断胜率。

本机冒烟阶段双线程加速约 43 秒，原生单线程复算约 82 秒。按双人短局简单外推约 2 小时，实际还有三人、四人、雾图和长局，宜为全量预留数小时。18:08:18 启动双线程隐藏任务，启动时 PID 为 620。分支按单局压缩归档。启动后已确认锁号、进程实际命令和新增文件。进度日志的分母是此次剩余的 1,932 局，状态命令的分母是 1,944 局。请以当前状态为准，已退出的进程号可能被系统复用。

[标准输出](./44a243fca03adbe605cb9240ac127adf93194f7cf9313fe1dc1c2acab06549a6/20261217-180818.out.log) · [错误日志](./44a243fca03adbe605cb9240ac127adf93194f7cf9313fe1dc1c2acab06549a6/20261217-180818.err.log) · [对局目录](./44a243fca03adbe605cb9240ac127adf93194f7cf9313fe1dc1c2acab06549a6/games/)

## 命令

在项目根目录运行。第一条可在运行中只读查看进度。第二条只做小型单元测试。

```powershell
node scripts/mistvale-evolution-sequence-river-run.mjs --status
node --test --test-concurrency=1 tests/mistvale-evolution-sequence-river-run.test.mjs
```

已有固定登记、冒烟与原生核验记录。若任务停止且尚未完成，确认当前没有同一面板的运行者后使用以下命令续跑。运行器核对源码、权重、地图清单和已有对局摘要，仅派发缺少的局。相同目录只允许一个生产者。

```powershell
node --import ./scripts/mistvale-v13-fast.mjs scripts/mistvale-evolution-sequence-river-run.mjs --run --threads 2
```

复核顺序如下。第一条核对冒烟轨迹，第二条从开局重新计算该批全部玩家行为。第三条在全量完成后重放所有指令并校验 rows.json、summary.json，不会补打缺失对局。

```powershell
node scripts/mistvale-evolution-sequence-river-run.mjs --smoke --verify
node scripts/mistvale-evolution-sequence-river-run.mjs --native-smoke --verify
node scripts/mistvale-evolution-sequence-river-run.mjs --run --verify
```
