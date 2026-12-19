# 雾河战记 · 角色威胁与增减益

[施法的收益和代价](matrix/3393efe7d4dccd42da96a1b49c625d98658eb8f23ab92e59b3b5dbac2aaf7977/effects/2be2a2c1d031bf67afb58d41c4cbaccbccb0de42db608a9cecf2a6ff1123a732/增减益对照.html) · [每个落点可接的施法](matrix/3393efe7d4dccd42da96a1b49c625d98658eb8f23ab92e59b3b5dbac2aaf7977/plans/ec9657a34b0b15628ac1fe02d3f0176764947ee25f48567fc5e4ecd518df98d2/走位与施法.html) · [完整对阵矩阵](matrix/3393efe7d4dccd42da96a1b49c625d98658eb8f23ab92e59b3b5dbac2aaf7977/角色威胁矩阵.html) · [先前的实战模型与难图记录](RACING.md)

这三份 HTML 都可断网打开。样本来自第七阶段的训练存档。这里的分数以我方当前可见站位的预期生命值差计量。正数对我方有利，负数对我方不利。单格、全队、行动变化各有不同含义。

## 先看谁能打到谁

[逐对预演](../../../scripts/mistvale-evolution-role-matrix.mjs)把每个可见友军和每个可见对手配对，另列已知守护者。点选一格可以固定配对再切换落点。预演使用双方当前装备、地形、光环、增减益、掩护、射程、视线、技能点和剩余生命。每个方向保留最优的单目标出手、反击、净伤、击倒及阵亡概率。已行动、射线不明、射程外和有能力出手但无利可图分开记录。

- 单方向净伤等于预计造成的伤害减预计承受的伤害。可选择不打。单格交锋净值等于我方当前可打的正净伤减敌方原地潜在正净伤。零分时仍可能双方都有高威胁。
- [整队分配](../../../scripts/mistvale-evolution-role-moves.mjs)为每一方单独贪心选取剩余净收益最大的攻击，每人最多出手一次，每个目标只计算剩余生命以内的伤害。全队攻防差等于我方分配所得减敌方分配所得。每次移动重算全队，避免漏掉友军失去掩护或对手换目标。
- 移动增量以同一局原 AI 的落点为参照。立刻出手和让 AI 重新规划可能导致不同的结局。双方的下一次移动、回合刷新、迷雾外单位、特殊格事件和多回合占点价值均未纳入静态分。

7-1 斐叶装备火晶石，距离柏柯均为四格。森林 (19,15) 先攻净伤 +18.73，草地 (20,16) 为 −9.56。加入敌方主动出手机会后的单格净值分别为 +18.73 和 −11.38。只指定走到草地，AI 随即移回森林才攻击。指定落地立即攻击，森林和草地的实际净伤分别为 +14 和 −13，两局分别在第 29 和 34 回合获胜，损失 38 和 61。单次实战不等于期望值。另一个静态攻防差最高的落点在重新规划后第 25 回合失败。

7-16 琪里从森林 (3,6) 改走有奥丹掩护的草地 (4,4)，地形和距离同时变化。主动攻击翠羽射手时预计阵亡概率从 51.16% 降到 16.67%。敌方仍优先攻击幽影射手。两边全队攻防差均为 −43.65。

## 把主动施法和已生效状态分开

[施法估值](../../../scripts/mistvale-evolution-role-effects.mjs)直接使用引擎计算当前有效状态。可以逐个移除定时状态重算边际贡献。不同效果可能相互作用，其边际贡献不能再加回已包含它们的分数。

主动施法比较三个局面。A 是行动前。B 是只扣除行动、剩余移力和技能点后的对照状态，游戏中不实际执行这一空操作。C 是按引擎规则施法后的局面。三者都重新分配目标。

- 行动代价取 B − A，体现如果施法会放弃哪一次出手。
- 技能收益取 C − B，包括增加的输出与减少的威胁，若技能附带治疗或净化则包含其即时影响。
- 总变化取 C − A。技能点按实扣除。尚未给下回合保留技能点定价，也没有把持续回合数直接乘入收益。

| 训练局与回合 | 动作 | 技能收益 | 行动代价 | 合计 | 施法后续局 | 改为直接攻击后续局 |
| --- | --- | ---: | ---: | ---: | --- | --- |
| 7-4，第 29 回合 | 观星指引，命中 +15 个百分点 | +3.14 | −0.63 | +2.51 | 35 回合胜 | 40 回合超时 |
| 7-34，第 25 回合 | 显形，敌闪避 −12 个百分点 | +5.07 | −0.62 | +4.45 | 26 回合胜 | 26 回合胜 |
| 7-89，第 22 回合 | 振奋，伤害 +20% | +5.31 | −10.27 | −4.97 | 32 回合负 | 26 回合负 |
| 7-4，第 38 回合 | 惑雾，敌命中 −15 个百分点 | +4.32 | −2.44 | +1.89 | 40 回合超时 | 40 回合胜 |

表内各项独立取整。7-89 点选潮线狙手 #81 对杜恩 #69。原局下一击的预计击杀率从 84.97% 升至 99.44%，而贪心分配优先让狙手攻击海瑟 #70。角色价值、集火次序和击杀时机可以改变决策。9 例均核对过投影矩阵与引擎实际施法后的矩阵。8 例还可替换为施法者当前最佳普通攻击，目标可能改变。两组强制首条指令后均重新规划。[17 条续局](matrix/3393efe7d4dccd42da96a1b49c625d98658eb8f23ab92e59b3b5dbac2aaf7977/effects/2be2a2c1d031bf67afb58d41c4cbaccbccb0de42db608a9cecf2a6ff1123a732/summary.json)逐条复跑一致，未对不同随机序列估计胜率。

## 搜索和模型可用的数据

3 个局面的 367 个已知路径落点都有[移动特征](matrix/3393efe7d4dccd42da96a1b49c625d98658eb8f23ab92e59b3b5dbac2aaf7977/moves.json)，共 21 维。先抽取候选再打到终局。[14 条移动续局](matrix/3393efe7d4dccd42da96a1b49c625d98658eb8f23ab92e59b3b5dbac2aaf7977/summary.json)和[9 条落地立即攻击续局](matrix/3393efe7d4dccd42da96a1b49c625d98658eb8f23ab92e59b3b5dbac2aaf7977/fixed/4fa8a89b5283da7706b43f9287bc7283485d94694e8630750516695555faa03e/summary.json)分开保存。前缀指令、地图、席位、初始随机序列均相同。分叉后随机数消耗可能变化。同一条指令执行完，重新规划也可能改变后面的队列。

[组合搜索](matrix/3393efe7d4dccd42da96a1b49c625d98658eb8f23ab92e59b3b5dbac2aaf7977/plans/ec9657a34b0b15628ac1fe02d3f0176764947ee25f48567fc5e4ecd518df98d2/summary.json)先固定当前视野，给每个普通落点枚举任意一名友军可追加的一次增益或减益，也允许不施法。原步同样给一次机会。349 个落点共枚举 3,611 种施法。7-1 的 130 个普通落点中，128 个能提高静态分。7-16 没有可施放的增减益。7-4 的 2,291 种追加施法没有提高当时的静态分。另 18 个特殊落点需要先结算事件，未计算追加施法。此批组合只做静态比较。

[施法候选数据](matrix/3393efe7d4dccd42da96a1b49c625d98658eb8f23ab92e59b3b5dbac2aaf7977/effects/2be2a2c1d031bf67afb58d41c4cbaccbccb0de42db608a9cecf2a6ff1123a732/effects.json)提供 14 维特征，保留技能性质、作用人数、成本、输出和威胁两方向的变化。移动和施法特征都不带续局标签。正式实战模型尚未训练这些输入。新地图需要以相同计算预算比较原搜索和加入这些候选的搜索，保留既有胜路以及静态分不高但有关键击杀的分支。

当前主动技能枚举只覆盖可确定生效的增益和减益。独立治疗、伤害技能的溅射、命中后驱散的后续价值、技能点跨回合使用和改变装备后再行动尚未完整估值。引擎会缓存野外守护者类型，新的轮换视图需要由宿主在遮蔽种子前初始化守护者。模型不能读取种子。

## 复现与校验

在仓库根目录使用已有训练档案。以下命令只核对。把前三个续局试验的 `--verify` 换成 `--repeat` 可以完整复跑，其他命令保持不变。

```powershell
node --import ./scripts/mistvale-v13-fast.mjs scripts/mistvale-evolution-role-study.mjs --verify
node --import ./scripts/mistvale-v13-fast.mjs scripts/mistvale-evolution-role-commit.mjs --verify
node --import ./scripts/mistvale-v13-fast.mjs scripts/mistvale-evolution-role-effect-study.mjs --verify
node --import ./scripts/mistvale-v13-fast.mjs scripts/mistvale-evolution-role-plans.mjs --verify
node --import ./scripts/mistvale-v13-fast.mjs scripts/mistvale-evolution-role-export.mjs --verify
node --import ./scripts/mistvale-v13-fast.mjs scripts/mistvale-evolution-role-effect-export.mjs --verify
node --import ./scripts/mistvale-v13-fast.mjs scripts/mistvale-evolution-role-plan-export.mjs --verify
```
