# 三方全歼先驻守再追击

沿用 [24 席单席 SEARCH 基线](../inlet-ground-recheck/index/384b81c5d4aa11e2df78b530fbe970c52fef4a18413336730c88ea16891149c1/summary.json)，仅在 432580/2 和 432604/1 上补搜。新增 7 份完整回执，按同图同席的完整指令哈希去重后新增 6 条轨迹，其中 2 胜、4 负。两份胜局均由控制器从首轮另算一次，完整摘要一致。按既有困难图寻找胜迹的结果不能用于推算随机地图胜率。

## 对照结果

| 地图 | 控损与切换 | 结果 |
|---|---|---|
| 432580/2 | 旧驻守程序第 17 回合才迎战 | 第 18 回合我方出局 |
| 432580/2 | [march-0](./dd7a4fdffe355404f61ed7f899e02fe9797fc957f89a5f80ea7109396fe555bb/page-1.json)，近卫三格部署，第 13 回合转入普通 AI | 第 29 回合我方出局 |
| 432580/2 | [march-1](./dd7a4fdffe355404f61ed7f899e02fe9797fc957f89a5f80ea7109396fe555bb/page-3.json)，减少离城移动，第 15 回合转入普通 AI | **第 30 回合胜，损失 32** |
| 432604/1 | [march-0](./dd7a4fdffe355404f61ed7f899e02fe9797fc957f89a5f80ea7109396fe555bb/page-2.json)，第 9 回合迎战 | 我方第 24 回合出局 |
| 432604/1 | [march-1](./dd7a4fdffe355404f61ed7f899e02fe9797fc957f89a5f80ea7109396fe555bb/page-4.json)，第 10 回合迎战，一方第 14 回合出局 | 我方第 26 回合出局 |
| 432604/1 | [chase-0](./f590af782a6b2010badb58b1d714cf488f6925a2a72c74d1a1b5227834f473ad/page-1.json)，沿用 march-1，无雾下只剩一方敌军且我方兵数不低于对方时切为六人追击 | **第 20 回合胜，损失 30** |
| 432604/1 | [chase-1](./f590af782a6b2010badb58b1d714cf488f6925a2a72c74d1a1b5227834f473ad/page-2.json)，要求 1.3 倍兵力后才切换 | 第 19 回合触发，完整指令和 march-1 完全相同 |

432580 有局部迷雾，原版第 14 回合 153 金、8 人，事后复盘看到另外两方各有 17 人。第 16 回合敌军迫近。胜法从第 8 回合优先腾位补兵，至第 15 回合已有 15 人、33 金，14 名友军在主将五格内。第 19 回合主将一度只余 28 生命，随后逐步恢复。另两方分别在第 29、30 回合出局。迷雾下不会把敌军从可见视野消失当成战损。

432604 无雾。原版第 10 回合仅剩 5 人。较迟迎战的 march-1 在第 14 回合场上减为两方。第 17 回合我方 13 人、对方 12 人时，chase-0 与 march-1 的前 1680 条全局动作一致，随后将 93 号攻击 100 号改为 64 号前移。较晚的方案在第 19 回合 13 对 9 才触发，未改变实际走法。此例只证明较早追击有一条可行路线，较晚执行仍需换其他走法验证。

## 归档和复核

[先导目录](./5ffefef3f4bc24607122ceec862b1dc1205ebf96be9ee554bbf9283f951503d2/page-1.json)仅第一局完成。第二局第 7 回合，旧驻守器把友军移动点设为零模拟停驻，导致普通 AI 把真实局面下无效的风行香视为可用。引擎拒绝该动作，未形成完整回执，不计胜负。已保留先导档案。后续执行使用真实移动点，在准备阶段如普通 AI 拟过早离城则结束本回合。

每份计划的 `parent` 是上述基线。每一页的 `chain` 指向上一页的摘要，首页指向计划摘要。用 `plan.jobs[(n-1) % plan.jobs.length]` 取席位。用 `verified(join(dir,String(row.i)),digest(plan),job.map,row.seat,row.arm)` 读取回放，按 link 与终局轨迹哈希核对。追击页的 `continuation.finish` 为决策前位置，`continuation.branch` 为与 march-1 的真实首分歧，`diff` 始终比较原版。所有指令偏移从 0 开始。控制器仅使用当轮公开局面和既往公开观察。

在仓库根目录串行运行。测试复核三个目录与全部七份回执。两条验胜命令还会重算胜局。若需续跑，改为 `--run` 并递增页数，已封页会复核后跳过，march 上限 12 页，chase 上限 4 页。每次执行有限页后退出。

```powershell
node --import ./scripts/mistvale-evolution-input-cache.mjs --test --test-isolation=none tests/mistvale-evolution-inlet-ground-trio-policy.test.mjs
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-ground-trio-march.mjs --verify 4
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-ground-trio-chase.mjs --verify 2
```
