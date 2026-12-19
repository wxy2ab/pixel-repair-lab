# #118 训练席 4271/3 的第二次击杀后收尾

同一张四方全雾领主图，同一个席位。沿用原始三名 V13.12 对手、地图和战斗初始条件。只新增 8 种收尾执行，实测 3 种获胜，台账计 1 个新解席。没有读开发集或改动正式 AI。单局内的成功不能用来估计新图胜率。

## 证据

1. [原方案重决策](2a0b0363e066e97853c6e616a0dff5e370ddd423b8cbb50ded57916f06823e3c/summary.json) 对照 inlet-march/02fa2e7a8ae4b5eb701ba61b87681b3e626232ad39785e023b392977bcc1c06c 的 plan-8-column。原 observer 与 protectedView 都复现 974/974 条命令，完整 one 也一致。
2. [8 条新路线](04204ded39f0d2c47062f9b47598e03dea7798b421a3c2657d4ae9041add1150/rows.json) 全部从第 1 回合重新决策。所有席位共用 protectedView，8 条轨迹均与基线不同，均保留到第 8 回合第 570 令第二次击杀为止的共同前缀。6,966 条命令通过原生回放且无修复，胜局另做独立重决策并核对完整 one。
3. [原 observer 独立复验](79bc96814b937c1d14e0af2052906895f25ffcdd1ae4cc2cffd9014c8eb72c61/rows.json) 三场从头运行，共 2,249 条动作与新视野一致。原生回放、结果和完整 one 的摘要全部相等。台账可选 pursue 一条，用同目录 plan.json 的 map 和各行的 key、seat、arm 调用 cairn-arena.verified(dir,key,map,seat,arm)。返回值 link 应等于行内 link，prior 指向新观察器对应行的 link。
4. [逐次射击和资源审计](07dc5127d5538235b497cba368e1e6e87f6d35a28df9db67fa2e60a00e0023d0/diagnostics.json) 根据归档重放，在实际攻击前通过保护视野计算 preview 和 exchangeOdds。n 从 1 开始，rows 的 offset 从 0 开始。funds 包含可变现资源。表中击杀概率只对应当时的一次完整攻击，未使用战斗随机流。

## 决策和结果

触发依据为两名不同的公开可见敌将受到己方攻击后消失，且原位置仍可观察。实战决策不接收地图编号、回放动作、固定敌将编号、随机数或后续结果。所有指令都经宿主校验。

| 执行 | 首处分歧 | 末将实际血量变化，按回合 | 结果 | 己方损失 |
|---|---:|---|---|---:|
| 原局 | — | R9 56→49，R10 57→1 | R25 负 | 6 |
| stride | 721 | R9 56→49，R10 57→1 | R25 负 | 6 |
| reserve | 603 | R9 56→47，R10 55→0 | R10 胜 | 4 |
| relay | 603 | R9 56→47，R10 55→0 | R10 胜 | 4 |
| pursue | 571 | R9 56→0 | R9 胜 | 2 |
| cache | 571 | R10 56→48→40 | R20 负 | 6 |
| train | 571 | 未再攻击末将 | R20 负 | 6 |
| pair | 571 | 未再攻击末将 | R25 负 | 6 |
| trainpair | 571 | R10 56→44 | R21 负 | 6 |

原局第 8 回合用 4 瓶行军药推动祭司，随后把军令给了暂未受直接威胁的己方主将。reserve 和 relay 省下防御军令，第 9 回合让祭司冲锋，预览伤害从 8×4 提至 10×4，实际多打 2 点。末将到第 10 回合剩 55 血，法师 14×4 的普通满命中可以击杀。单次击杀概率从 41.96% 增至 61.62%。relay 还多走了一步，少用 1 瓶药。只多走这一步的 stride 仍败。

pursue 在第二次击杀后立即晋升法师，保留当回合的 64 可变现资源和军令。第 9 回合开局有 187 可变现资源，连续使用 9 瓶行军药追到射位，再给法师冲锋。第 710 令法师面对 56 血末将，预览 22×4，单次击杀概率 92.80%，实际当场获胜。提前攒号角、再建学院强化射术、双人同时追击等变体均未成功。值得在更多地图验证追击所需资源、射击前后血线与对方下一次恢复窗口的联合估值。

## 验证命令

在仓库根目录顺序执行。已封存记录只读校验。原对局与胜局另做独立重决策。

```powershell
node scripts/mistvale-evolution-inlet-finish-origin.mjs --verify
node scripts/mistvale-evolution-inlet-finish-run.mjs --verify
node scripts/mistvale-evolution-inlet-finish-legacy.mjs --verify
node scripts/mistvale-evolution-inlet-finish-audit.mjs --verify
```
