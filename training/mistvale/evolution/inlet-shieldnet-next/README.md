# 后续训练席位复测

**结论**　keep 目前不宜接入正式对局。可完整配对的 13 席里，prior 与 keep 各赢 9 席，翻胜 1 席也丢掉 1 席。另有一次非法补移指令使对局中断。最初的[保将难例试验](../inlet-shieldnet-run/README.md)说明这条路线能解个别局，尚无总体胜率提升证据。

## 取样和执行

先写入[原始清单](f7135a077561c9b4da81ffec598918443f084151f7aff575535b0dc43aa8e76a/plan.json)，再读取对照胜负。选择 #192、193 各批三方和四方不限次领主中编号最小的一张，完整轮座，同席复用已核实的原始 prior，对手与地图不变，候选始终用原样 keep。四图碰巧都是明图。这里是后续训练图，小样本，同一图各席有关联，不能推断独立开发或迷雾表现。

|批次与图|人数|原版胜席|keep 胜席|完整轨迹改变席|未完席|
|---|---:|---|---|---|---|
|192 · 6928|3|0、2|0、1、2|1、2|无|
|192 · 6944|4|0、1|0|0、1|3|
|193 · 6952|3|0、2|0、2|0、1、2|无|
|193 · 6974|4|0、1、2|0、1、2|0、1、2、3|无|

- 14 席原版 9 胜 5 负。候选 9 胜 4 负，1 席失败无终局。13 份配对中 11 席完整动作轨迹发生变化。原版共 7,929 条全场指令，候选 8,018 条。主将累计存活回合从 128 到 130，击杀敌将数从 20 到 21。我方出手次数从 63 降到 59，主将受到非魔法远射时满足屏护的次数从 20/40 降到 16/39。
- [6928/1](f7135a077561c9b4da81ffec598918443f084151f7aff575535b0dc43aa8e76a/games/6928-1-keep.json.gz)与原局前 216 条指令一致。第 5–7 回合补招 2、2、1 名步兵，主将受非魔法远射 4 次全有屏护。原局主将止于第 9 回合，新局第 12 回合获胜。
- [6944/1](f7135a077561c9b4da81ffec598918443f084151f7aff575535b0dc43aa8e76a/games/6944-1-keep.json.gz)前 339 条指令一致。第 5 回合留将并补两名步兵，主将三次非魔法远射均无屏护。原局第 13 回合获胜，候选第 7 回合出局。两例中均还有原始控制器的其他行动，不能单独归因于补招。

## 失败与恢复

第七席 6944/3 第 9 回合原生引擎拒绝指令 `{"kind":"use","item":"elixir","id":24}`。该席原版落败。[中断记录](../inlet-shieldnet-next-resume/43406d2c37813e27c0202b5ae1ca6ca3ee1df09116002e9f0714f6ebae1aa4a0/failure.json)按原生报错整理，首次运行中断时没有写出该局完整轨迹或终局，未将其当作负局或重试到成功。[道具规则](../../../../games/mistvale/items.js)会检查可补移条件，[锁位实现](../../../../scripts/mistvale-evolution-inlet-shieldnet-policy.mjs)在规划副本把已锁守卫的移动点置零。满移动点的守卫因此可能在副本中被误判为需要使用疾风露。缺少失败瞬间快照，尚不能断定这就是此次错误的唯一原因。后续应将移动禁令与实际移动点分开，并在发令前按真实可见局面核验道具。

[续算入口](../../../../scripts/mistvale-evolution-inlet-shieldnet-next-resume.mjs)沿用[初始程序](../../../../scripts/mistvale-evolution-inlet-shieldnet-next.mjs)与[原策略](../../../../scripts/mistvale-evolution-inlet-shieldnet-garrison-policy.mjs)，核验已完成的六局，不改原档。保留中断席的原版记录，只补算 #193 的剩余七局。记录中的 origin 指明原始指令所在目录。[续算清单](../inlet-shieldnet-next-resume/43406d2c37813e27c0202b5ae1ca6ca3ee1df09116002e9f0714f6ebae1aa4a0/plan.json)、[全部对照](../inlet-shieldnet-next-resume/43406d2c37813e27c0202b5ae1ca6ca3ee1df09116002e9f0714f6ebae1aa4a0/controls.json)、[13 局明细](../inlet-shieldnet-next-resume/43406d2c37813e27c0202b5ae1ca6ca3ee1df09116002e9f0714f6ebae1aa4a0/rows.json)、[配对 CSV](../inlet-shieldnet-next-resume/43406d2c37813e27c0202b5ae1ca6ca3ee1df09116002e9f0714f6ebae1aa4a0/paired.csv)及[汇总](../inlet-shieldnet-next-resume/43406d2c37813e27c0202b5ae1ca6ca3ee1df09116002e9f0714f6ebae1aa4a0/summary.json)保存在新目录。

仓库根目录下运行以下命令复核完整的 13 局与全部原版。失败记录只作保留，续算不会复演失败。单独运行不带参数的 `scripts/mistvale-evolution-inlet-shieldnet-next-start.mjs` 会再次尝试原始第七席并可能报错。

```powershell
node --no-maglev --v8-pool-size=1 scripts/mistvale-evolution-inlet-shieldnet-next-resume-start.mjs --verify
```
