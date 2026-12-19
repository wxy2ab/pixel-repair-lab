# #107 四方明图 3860/2 的首杀后军需准备

[实战汇总](index.json) 含 10 种收尾方案和 6,140 条经过原生回放的指令。9 条胜局均通过 protectedView 和原 observer 从头重决策，完整 one 的摘要相同。全部胜局都在第 10 回合结束，均损失 4 个单位。台账仅新增 1 个已解训练席位。重复在同一图、同一席位调整方案，不能据此推断新地图胜率。

## 对照触发

[原始 8 场记录](../inlet-bridge-surge-v2-transfer/f6805813a76236ecfa7b73629d0334d3b663e9c7c00b2c41aa45d060523cf577/rows.json) 中，8 场都在第 510 令完成首杀。surge 根据已确认击杀数量和 q.after 判断是否接管，q.count 决定接应角色数量。实战与代码相符。新方案的 [plan.json](5d6c88135ae9fac9be2d6192f842e7633ad4b27362d959230be418c12a99bb75/plan.json) 留存逐项复核后的 triggers 和原记录 link。

| 原候选 | q.after | 首条追击令 | 是否进入调度 |
|---|---:|---|---|
| transfer-1、2、3、4、8 | 1 | 第 9 回合第 547 令 | 是 |
| transfer-5 | 2 | 无 | 否 |
| transfer-6、7 | 1 | 第 8 回合第 511 令 | 是 |

transfer-6 第 9 回合把末将从 56 血打到 29。射后仍有 92 可变现资源，但圣所尚未开放号角。直到第 10 回合才升级圣所，第 11 回合合成号角，第 12 回合才第一次使用。晚两轮才出手给了对方恢复与成长的机会。

## 解决方法

[候选记录](5d6c88135ae9fac9be2d6192f842e7633ad4b27362d959230be418c12a99bb75/rows.json) 采用同一张原始训练图、固定战斗初始条件和三名 V13.12 对手，所有席位均使用保护视野。策略只依据己方攻击后已看得见的领主是否消失、已探索位置、公开规则、建筑和现有资源作决定。未读未来战斗结果或随机流。

stock 是原 transfer-1 的直接对照。前 510 令与原始路线一致。在第 8 回合确认首杀后，第 511 至 516 令筹措建筑材料，第 517 令将圣所升级到 4 级。第 9 回合预先备好号角，骑兵用 3 瓶行军药接敌。第 579 令攻击使敌将 56→29，第 580 令使用号角，第 581 令再攻 29→0，余资 44。按出手前的实际局面估算，第一击直接致死概率约 0.07%，第二次交战的条件击杀概率约 47.54%。两次攻击都不受反击。第 10 回合确认终局，游戏共计 595 令。

另有立即出击、预留军令、骑兵换晋升分支、接应者提前开动等变体。唯一失败项 cache-flex 没有在出击前买号角，双人移动和投入消耗了预算，第 9 回合未能补出二击。

## 台账与验证

[原 observer 独立取证](dea6fb0e8d5b359f24ad0da3dc4d7fb7db9c3a03dfa704682276e45740ee8fb5/rows.json) 封存 stock 的原生实战和回放。该局的 595 条指令以及完整决策记录都与保护视野下的同名方案相同。取 get(dir,'rows')[0]，通过 verified(dir,r.key,get(dir,'plan').map,r.seat,r.arm) 验证原生凭据。r.prior 对应修改视野后的主记录 link。

```powershell
node scripts/mistvale-evolution-inlet-tandem-stock-run.mjs --verify
node scripts/mistvale-evolution-inlet-tandem-stock-legacy.mjs --verify
node scripts/mistvale-evolution-inlet-tandem-stock-audit.mjs --verify
```
