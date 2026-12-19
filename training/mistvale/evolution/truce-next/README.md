# 5-50 四方歼灭战，击杀两名领主后何时转向

固定训练库 **1018/1024 → 1019/1024**。4 次从开局执行的试验，2 胜 2 败，只有 1 个新增获胜席位。两条胜局均移除排序缓存后从头重算，完整指令、结果和决策记录的散列与试验一致。母局及全部胜败记录保留。没有接触开发或独立评测图，没有部署新策略。

[1019 增量索引](../duties/d63582cdde3fa4be85b468d848d332d676b9b21248b40faaecdcfd77b21a73e4/recovery/3cd21a592833feb96d4e1fdce6680cc262038c0490581ae66c123800d0f317cb/summary.json) · [归档回执](recovery/3cd21a592833feb96d4e1fdce6680cc262038c0490581ae66c123800d0f317cb/receipt.json) · [母局与四条分支](review/49d4ae6c21f1ce05786edca16027f0828b121c861eb38e1802d88fabf454f8a9/rows.json) · [完整试验参数](e00a31a66848c562ab5ddad32ba44acba45123fee53cb2c7779d5e6cc9d7bfae/plan.json)

## 历史筛选

沿 1018 父链中连续带 attempts 的增量档扫描了 347 次尝试，共 305 条分席去重轨迹。均核对原训练席位、地形、战斗流和指令散列。只对我方主动攻击敌方主将的候选执行逐条回放，核对实际扣血、击杀和终局。反击击杀、环境伤害及更早未列在该系列档案内的试验不在统计内。

|训练席|尝试|主动击中或攻击敌主的局数|直接击杀至少一名敌主|终局超时|我方存活到超时|
|---|---:|---:|---:|---:|---:|
|1-20|56|1|0|0|0|
|1-53|58|4|1|0|0|
|1-119|61|1|0|8|0|
|2-103|53|0|0|10|0|
|4-65|63|6|1|0|0|
|5-50|56|5|1|0|0|

[筛选明细](audit/0310627824001cd4f1e5cdf751431bccdea47b42b97190a48f014fa1165ed959/rows.json) · [分席统计](audit/0310627824001cd4f1e5cdf751431bccdea47b42b97190a48f014fa1165ed959/summary.json)

1-53 的 muster 在 R11 击杀一主，R27 输给席 0。4-65 的 maneuver-fixed-spear 在 R20 击杀一主，R24 输给席 0。5-50 的 curtain-7 在 R15、R17 连杀两主，R24 输给席 2。选择第三种局面继续搜索。近似限时清场的 18 局实际均是我方已经出局，另外两家打到时限。

## 同一对局的复核

我方是席 0。五条轨迹都由同一指挥器从开局按实时状态决策。R15 我方 38 号击杀席 1 主将，R17 我方 74 号击杀席 3 主将。R18 和 R19 开始时，母局均未看到剩余主将，目标为公开城址。接管后每轮最多选 5 人先行，距离、机动、射程、血量、前一轮队员和侧翼方向共同排序，近主帅的两名人员留给原指挥。每次移动或补给后重新检查当前射位、号令和实际库存，随后交回原指挥。没有照抄母局后续指令。

|分支及回放|接管时间|对席 2 主将的实际结果|最终结果|
|---|---|---|---|
|[母局](review/49d4ae6c21f1ce05786edca16027f0828b121c861eb38e1802d88fabf454f8a9/curtain-7.json)|沿原策略|未攻击，R22 我方主将阵亡|R24 败，席 2 余 24 人|
|[dash-0](e00a31a66848c562ab5ddad32ba44acba45123fee53cb2c7779d5e6cc9d7bfae/dash-0/5-50.json.gz)|R18 正向|R21 压至 13 血|R26 败，席 2 余 23 人|
|[dash-1](e00a31a66848c562ab5ddad32ba44acba45123fee53cb2c7779d5e6cc9d7bfae/dash-1/5-50.json.gz)|R18 反向|R21 压至 18 血|R29 败，席 2 余 24 人|
|[dash-2](e00a31a66848c562ab5ddad32ba44acba45123fee53cb2c7779d5e6cc9d7bfae/dash-2/5-50.json.gz)|R19 正向|R20 击杀|R26 胜，我方余 19 人、717 血|
|[dash-3](e00a31a66848c562ab5ddad32ba44acba45123fee53cb2c7779d5e6cc9d7bfae/dash-3/5-50.json.gz)|R19 反向|R21 击杀|R28 胜，我方余 15 人、610 血|

[较快胜局原生重算证明](e00a31a66848c562ab5ddad32ba44acba45123fee53cb2c7779d5e6cc9d7bfae/proof-dash-2-5-50.json) · [另一胜局原生重算证明](e00a31a66848c562ab5ddad32ba44acba45123fee53cb2c7779d5e6cc9d7bfae/proof-dash-3-5-50.json)

R18 接管的两局均在这轮制造 3 份、使用 4 份风行香，升级学院 1 次。R19 接管的两局保留了母局 R18 的 2 次雇佣英雄、3 次招募、2 次学院升级、号令和战斗。后来完成击杀的 84 号单位这轮学了连击、用了锐眼药剂、训练活力并升级。R19 制造 4 份风行香，使用 3 份。用量包含交回原指挥后的操作。

R18 开始，距目标城址最近五人分别为 14、18、20、28、29 格。母局 R19 开始反而是 17、22、23、24、26 格。两时点手中均有一份风行香。dash-2 先由 151 号在 R19 将敌主从 57 打到 37。R20 对方回复至 57，152 号与 84 号接力打到 25、0。另一胜局在 R21 依靠六次攻击清掉 57 血。两条路线都要继续清剿残部 6 至 7 轮。

**可复用的搜索建议**是把前一阶段取得的击杀保留为共同前缀，同时搜索即时转向和继续整备一轮。估值加入可补动次数、仍能出手的人数、带技能的队员是否能共同抵达以及剩余清场时间。仅看领跑者离城多远，会丢掉本次两条胜局。多方面状态在 R18 同时变化，尚未做随机流配对或单独消融，不能归因为某一件道具，也不能推断晚一轮普遍有利。

## 复核命令

在仓库根目录按顺序单进程执行。首次构建时去掉 --verify。已有档案可以直接执行以下命令。--repeat 从开局重新决策两条胜局，--replay 则重新执行五局已存指令。

```powershell
node --test tests/mistvale-evolution-truce-next-planner.test.mjs
node scripts/mistvale-evolution-truce-next-audit.mjs --verify
node scripts/mistvale-evolution-truce-next-raid.mjs --group dash --verify
node scripts/mistvale-evolution-truce-next-raid.mjs --group dash --repeat
node scripts/mistvale-evolution-truce-next-seal.mjs --verify --key e00a31a66848c562ab5ddad32ba44acba45123fee53cb2c7779d5e6cc9d7bfae
node scripts/mistvale-evolution-truce-next-review.mjs --verify --replay
```
