# 1-125 三方歼灭战复盘

固定训练库从 1017/1024 增至 **1018/1024**。本次独立尝试 39 次，共 38 条不同完整指令轨迹，1 条取胜。之前的 95 条尝试和既有胜局保留在父索引。本次仅处理一张训练图，没有评测或上线。

[增量索引](../duties/d63582cdde3fa4be85b468d848d332d676b9b21248b40faaecdcfd77b21a73e4/recovery/8e8566191705fc8cffd384953396358896b45cbac8a35be1921c3497bdc5c3aa/summary.json) · [39 条记录及来源](recovery/8e8566191705fc8cffd384953396358896b45cbac8a35be1921c3497bdc5c3aa/receipt.json) · [胜局原生重跑证明](d887d672fff278732d66b52cbf3aaca0f13c54518189f33f37d76335ad09078d/proof-strike-1-1-125.json) · [胜局全指令与决策日志](d887d672fff278732d66b52cbf3aaca0f13c54518189f33f37d76335ad09078d/strike-1/1-125.json.gz) · [各分支统计](review/9c89cda11a2aba33705437bdcedf64fa998596a5ece926df3abd872edaec2477/rows.json)

## 调兵先后与另一侧的威胁

我方是席 1。席 0 起始城较远，席 2 较近。角色选择用当前可见的首领、兵力、射程、移动力和公开城址。召回试验优先选择沿远侧推进、仍有移动力、离主帅较远的单位，尝试改变其站位。暂缓时只约束原指挥的移动菜单，照常招募和攻击。下表的交战次数只算双方直接攻击或攻击技能，反击未重复计次。观测使用事后回放，未作为实时输入。

|分支|R21–30 两名对手互攻|同期两方攻击我方|终局|
|---|---:|---:|---|
|原局|55|39|R52 超时，席 0、1、2 分别剩 15、10、0 人|
|return-0，R21 起召回，R24 突击|10|74|我方 R31 出局|
|return-3，R22 起召回，R24 突击|48|37|我方 R39 出局|
|return-4，R22 起召回，尝试 R25 才突击|27|60|我方 R47 出局|
|wait-3，R23 起扩大撤回范围|42|60|超时，剩 24、1、0 人|
|tide-3 及三个同前缀变体|53|40|四条分支的结局不同|

R25 没有触发有效主动突击，return-4 与取消突击的 return-5 全程逐条相同。只延后指令的 wait-0 仍由普通指挥在 R24 攻击。没有观察到提前回调稳定促成双方互耗。另有 4 条沿边绕行的路线全部失败。

## 真正取得胜利的分叉

R28 和 R31 进行圣堂建设，R31 选五人向远侧推进，R32、R33 先后制造并使用风行香。R33 遭遇远方主帅时，三人都可以出手。先按当前伤害预估降序排列，每次攻击后依实际站位重算选项，每名可攻击单位只采用其当时首选射位。以下索引从 0 起算。六种次序只穷举这个受限窗口，未穷举所有走法。

[局部六种次序](review/9c89cda11a2aba33705437bdcedf64fa998596a5ece926df3abd872edaec2477/windows.json) · [胜局各轮交战及伤亡](review/9c89cda11a2aba33705437bdcedf64fa998596a5ece926df3abd872edaec2477/strike-1.json)

|动态选择|攻击者编号|敌主血量|实战结果|
|---|---|---|---|
|0,0,0|144、159、11|56→23→18→8|次轮回复至 13，追击落空，R40 我方出局|
|2,0,0|159、144、11|56→43→10→0|R50 我方出局，近方剩 18 人|
|2,1,0|159、11、144|56→43→35→0|R47 清空远方，R51 击杀近方主帅，R52 歼灭余部。我方剩 13 人、520 血|
|1,1,0|11、159、144|56→48→43→0|R50 也杀死近方主帅，但到 R52 仍有两名敌人共 40 血，超时|

四局共享前 2062 条指令。局部击杀后，按我方剩余总血量排序会选中 365 血的 2,0,0，实际胜局为 358 血的 2,1,0。搜索应保留多个达到同一击杀目标的方案，追踪第三方和敌方残部，继续完成整局。

## 随机性边界

在这 2062 条指令执行后，保持棋盘、行动和双方状态相同，额外替换 16 个配对战斗随机流，只观察接下来最多三次攻击。原流独立核对，未纳入下列统计。替换流没有进入胜局档案。

[随机性摘要](diagnostic/4f2eb6407220778b5cf8f886a9c2e4501aad566bea81c8ed1da49e8b5a910a98/summary.json) · [各次预测、动作和实际受击](diagnostic/4f2eb6407220778b5cf8f886a9c2e4501aad566bea81c8ed1da49e8b5a910a98/rows.json)

两种顺序分别击杀 7/16，双方同时成功 5 次，各自独占 2 次，同时失败 7 次。敌主平均余血默认 2.94、变体 5.81，我方平均余血默认 363.69、变体 352.44。这说明固定局获胜依赖特定战斗结果，证据不足以推广弱手先攻，也不能用这个局部样本估计整局胜率。

## 在仓库根目录复核

下列命令逐组检查。重跑胜局用原生引擎，禁用加速预载。review 默认核对存档，加 --replay 会将原局及 12 个代表分支在引擎里重新执行。若从头构建，则按前六条组命令顺序去掉 --verify，随后构建 review、random 与 seal。

```powershell
node --test tests/mistvale-evolution-truce-hard-planner.test.mjs
node scripts/mistvale-evolution-truce-hard-games.mjs --group return --verify
node scripts/mistvale-evolution-truce-hard-games.mjs --group wait --verify
node scripts/mistvale-evolution-truce-hard-wing.mjs --group scout --verify
node scripts/mistvale-evolution-truce-hard-wing.mjs --group tide --verify
node scripts/mistvale-evolution-truce-hard-flank.mjs --group edge --verify
node scripts/mistvale-evolution-truce-hard-strike.mjs --verify
node scripts/mistvale-evolution-truce-hard-strike.mjs --repeat
node scripts/mistvale-evolution-truce-hard-review.mjs --verify --replay
node scripts/mistvale-evolution-truce-hard-random.mjs --verify
node scripts/mistvale-evolution-truce-hard-seal.mjs --verify --key 69a15d77e432f8338ee8427af0e2ac580b889e657928c026caba3cfcb3ad57d6 --key bea3cc5a4bf3112ba7ee9e26fc8f564d9d9951b7b6ae6b384526d2f7955de9ef --key 5b0a72cabbaceec713ff75001ef236aaa4cfc2fd7b71d6404cc21ed3e3af5a50 --key 8df71a833505df1e1f1414c2d7775b86b290adddc16bd2ed1def1d4e8a63b1eb --key f1d9a63ca00af5ccfca11e5f07247b2d1ab69966776720301425ecdaa9995a39 --key d887d672fff278732d66b52cbf3aaca0f13c54518189f33f37d76335ad09078d
```
