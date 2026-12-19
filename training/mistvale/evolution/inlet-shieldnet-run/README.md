# 首杀前护卫与补兵试验

**结果**　旧版八席全败。只调已有守卫没有翻胜。允许补招步兵、守住主堡并保留进攻预算的 keep 在 6850/1 首次翻胜，另七席仍败。这是训练难例中的一次救回，不能据此推断平均胜率提升，也尚未拆开招兵与留将的贡献。

## 取样和核验

沿用 #184–191 三方、四方不限次领主训练库。112 席中有 26 席全部旧走法未胜且 prior 没有进入首杀后接管。每批按图号、席位升序取首例，共三方五席、四方三席。每组先试 6746/3 和 6850/1 两个锚点，再扩展到相同六席。使用同图同席同对手，原生引擎与公开视野，检查指令偏移、回放摘要、零修复和终局。两组共 32 局、16,359 条全场指令。存活回合数是主将最后在场回合的合计，未按胜负或局长校正。

|方案|胜/8|累计存活回合|相对 prior 换轨迹席|我方攻击|击杀敌将|主将受非魔法远射时可屏护|
|---|---:|---:|---:|---:|---:|---:|
|prior|0|74|—|3|0|0/10|
|station|0|75|—|5|1|0/8|
|strict|0|73|—|4|1|0/9|
|pivot|0|75|4|5|1|0/8|
|pair|0|72|8|1|0|0/9|
|wall|0|73|6|5|1|1/7|
|keep|1|78|6|11|3|8/10|

屏护按实际攻击一刻引擎的 `canScreen` 检查。计数是射击次数，不能直接解释为免伤次数。第一组两方案在六席产生不同轨迹，16 局共 14 条唯一轨迹。第二组只在两个锚点分歧，16 局仅 10 条唯一轨迹。旧 renew、live 仅各有两席和一席，明细保留但不计作八席方案。

## 决策

[替代攻击位与护卫选择](../../../../scripts/mistvale-evolution-inlet-shieldnet-policy.mjs)在第 5–13 回合、首杀接管前重算。第 5 回合需警报，第 6 回合起也巡查。最多取五名可见敌军，兼顾各方。按公开地形、移动、射程、视线、预期伤害与反击枚举近战、物理远射、魔法。每层保留三个分散推进方向，最多假设八次补移，首次进入射程后最多再展开一层。能承受反击时给后续攻击 0.7 权重，随补移次数折减。雾下还在已探索地形加入假设袭击，公开出生位置只用于方向权重。

守卫占格可以拒止某个攻击位。只有物理远射可以获得屏护折扣。评分为最坏威胁加次强敌人的四分之一、全部替代攻击位均方根的 0.6 倍和调位代价。它用于排序，非精确伤害或概率。keep 主将 22 次受击有 20 次位置与类别落在候选中，仅 6 次连攻击者身份也匹配，不能把假设攻击位覆盖当作准确预测。

pivot 安排一名前排，pair 放宽到两人和第二圈，保留其余部队的旧控制器。两个锚点第 5 回合都只有一名合适步兵，挡单个方向未消除其他攻击位。[补员版](../../../../scripts/mistvale-evolution-inlet-shieldnet-garrison-policy.mjs)逐步加入有边际收益的前排，最多六名。wall 每轮最多招一人、支出上限 17，keep 最多两人、上限 32。双方均预留至少 70 进攻预算才招兵。keep 有两名守卫且仍能招兵时也保留主将位置。移动保留只作用于规划副本，补移后解锁，站位不替代攻击权。

## 两个锚点

- [6850/1 胜局原始包](../inlet-shieldnet-garrison/13b774b1faaccc5dfcf410da93ee401c830de6164f3e372c7cf6961c41084162/games/6850-1-keep.json.gz)共 693 条指令。第 5–7 回合分别招 2、2、1 名步兵，共 60 金。第 7 回合最高威胁估分约 34.24 降至 25.65。第 8 回合三次受击，主将生命 56 → 48 → 30 → 18，随后升级、晋升至 80。第 9 回合一次受屏护远射和两次魔法降至 24，第 10 回合魔法降至 9。后续再升级恢复。第 11 回合 9 号弓手配合号角双击，13 号敌将 56 → 5 → 0。第 12 回合晋升，第 13 回合再次双击，1 号敌将 56 → 24 → 0。四次非魔法远射均有屏护。记录链接摘要为 `835b0994293f3655a97a4045136ff45111817be0905b40ee67c0e7e1ebf18218`。
- [6746/3 败局原始包](../inlet-shieldnet-garrison/13b774b1faaccc5dfcf410da93ee401c830de6164f3e372c7cf6961c41084162/games/6746-3-keep.json.gz)第 9 回合三次相距两格的物理攻击都满足屏护，主将生命 54 → 39 → 14 → 0。wall 对应伤害链为 54 → 36 → 3 → 0。护卫确有站位效果，仍不足以扛住连续攻击。下一步需估算同一攻击者的连续伤害，检验能否提前压制或转移。

## 记录和复算

- 第一组有[选样](4cd2659608440a2ebaff857166e8ab52b8f36660e0aa3d7f8ba807e06e00e88b/plan.json)、[锚点](4cd2659608440a2ebaff857166e8ab52b8f36660e0aa3d7f8ba807e06e00e88b/anchors.json)、[逐席明细](4cd2659608440a2ebaff857166e8ab52b8f36660e0aa3d7f8ba807e06e00e88b/rows.json)、[统计](4cd2659608440a2ebaff857166e8ab52b8f36660e0aa3d7f8ba807e06e00e88b/summary.json)和[对照表](4cd2659608440a2ebaff857166e8ab52b8f36660e0aa3d7f8ba807e06e00e88b/paired.csv)。
- 第二组有[选样](../inlet-shieldnet-garrison/13b774b1faaccc5dfcf410da93ee401c830de6164f3e372c7cf6961c41084162/plan.json)、[锚点](../inlet-shieldnet-garrison/13b774b1faaccc5dfcf410da93ee401c830de6164f3e372c7cf6961c41084162/anchors.json)、[逐席明细](../inlet-shieldnet-garrison/13b774b1faaccc5dfcf410da93ee401c830de6164f3e372c7cf6961c41084162/rows.json)、[对照](../inlet-shieldnet-garrison/13b774b1faaccc5dfcf410da93ee401c830de6164f3e372c7cf6961c41084162/controls.json)、[统计](../inlet-shieldnet-garrison/13b774b1faaccc5dfcf410da93ee401c830de6164f3e372c7cf6961c41084162/summary.json)和[合并表](../inlet-shieldnet-garrison/13b774b1faaccc5dfcf410da93ee401c830de6164f3e372c7cf6961c41084162/paired.csv)。表中“实际调位”列按准备阶段全部发令计，包括招募和支付。
- 从仓库根目录单进程运行。入口只在加载脚本期间缓存相同源码，开局前恢复文件读写。传入 `--verify` 检验记录和回放，省略时续跑缺失局。六项测试涵盖替代位、魔法与近战、守卫互斥、只保留移动、招募与预算、无边际收益停止补员。

```powershell
node --no-maglev --v8-pool-size=1 --input-type=module -e "await import('./tests/mistvale-evolution-inlet-shieldnet.test.mjs'); await import('./tests/mistvale-evolution-inlet-shieldnet-garrison.test.mjs')"
node --no-maglev --v8-pool-size=1 scripts/mistvale-evolution-inlet-shieldnet-start.mjs --verify
node --no-maglev --v8-pool-size=1 scripts/mistvale-evolution-inlet-shieldnet-garrison-start.mjs --verify
```
