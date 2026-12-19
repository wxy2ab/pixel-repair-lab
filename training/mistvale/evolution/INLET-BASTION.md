# 雾河战记 · 地图、角色表与决策时机

2026 年 12 月 18 日。以下区分实际单次选择、离线反复搜索、预警预测。网页默认 AI 没有变动。

## 哪个模型超过了 V13.12

[独立开发对照](INLET-DEV-MATCH.md)共 648 张随机图，每图轮换全部席位。每局只替换一席，其他席使用 V13.12，超时计未胜。冻结的 Purse 在双人、三方、四方分别胜 230/432、247/648、269/864，同席 V13.12 为 204、205、204 胜。总体 746/1,944 对 613/1,944，差值 +6.84 个百分点，按地图配对的 95% 区间为 +5.30 至 +8.44。该组与 Grid 样本有重叠。

Purse 学习选用已有策略，保留 V13.12 的执行能力。这个成绩不能归给独立接管整局的神经网络。尚无本次新模型独立超越该基准的结论。游戏默认入口、V13.12、[Purse 离线试用版](inlet-purse-web/README.md)各自独立。

[冻结模型](../../../scripts/mistvale-evolution-inlet-purse-frozen.mjs)在限次图仅选一次开局。[输入](../../../scripts/mistvale-evolution-inlet-purse-policy.mjs)在每轮只能操作一次时，仅保留胜利条件与限次项。其余限次图还用己方阵营、人数、资源、模式和雾。底层执行会查看地图与对战预估。选策层无法用这些细节区分许多相反的案例。184–199 批训练内的 720 个单次操作席位，357 个全歼席全选商队，363 个领主席全沿用原版。商队在全歼席转胜 67、丢胜 31。

## 同地图重训对照

从 [648 张限次 SEARCH 地图](inlet/bastion-see/1b6fd8522c08400d80eb58bb6dc7bcea2b433a56ab3a8554d7808433b4d8e6b1/summary.json)逐令重放，在本席第 1、5 回合第一次行动时取受保护视图。第 1 回合可以投资或保留选择，第 5 回合才决定优先英雄、补兵或沿用原版。两条晚决策路线校验其与原局的指令前缀。等待的训练收益由四折整图交叉预测估计。按玩家数加权使每张图的总权重相同。相同岭回归、相同分组、相同阈值逐步加入输入。

- 规则组看公开规则、阵营与人数。局面组增加现有的局部经济、部队、招募报价等。地形组再加入已探索区域的城墙、桥梁、道路、村庄、山林、出入口及可能接战带。角色组再加入[角色矩阵](../../../scripts/mistvale-evolution-role-matrix.mjs)的队形、装备、增减益、治疗、双向输出、反击和主将风险等汇总。
- [地图特征](../../../scripts/mistvale-evolution-inlet-bastion-field.mjs)按可见格统计，接战带用直线格距近似，水域按障碍粗估。未保留全部格子的空间排列，尚未按每个兵种的涉水、飞行、绕路成本推算到达时间。
- 第 184–200 批 1,224 席拟合，201–204 批 288 席校准，205–210 批 432 席回放。[校准选择](inlet/bastion-fit/5dfa16b6102ff1e3ca5e14d7b0956368c00822a21a82066ffeab6769a3b86d3c/ticket.json)选中地形组。另取后续已启动的 [84 张 SEARCH 图](inlet/bastion-forward/6b1f80af24739f8284de99b68e2e49bca94767982abf3ea801614d93ba066749/closed-7.json)单列，所有原版和变体终局均来自归档实战。组合控制器按选路查询结果，未对每个模型重新运行整局。这两组都是回顾分析。

| 方案 | 144 图，432 席，胜 / 超时 | 84 图，252 席，胜 / 超时 |
| --- | ---: | ---: |
| V13.12 | 139 / 16 | 74 / 29 |
| Purse 固定 | 132 / 32 | 74 / 15 |
| 规则 | 132 / 25 | 69 / 26 |
| 局面 | 135 / 31 | 80 / 19 |
| 局面与地形 | 138 / 37 | 79 / 22 |
| 再加角色表 | 135 / 32 | 77 / 22 |
| 前四回合沿用原版，第五回合用局面 | 148 / 23 | 79 / 20 |
| 前四回合沿用原版，第五回合加地形和角色表 | 148 / 25 | 83 / 22 |
| 追加已封存样本重新拟合两阶段模型 | — | 81 / 19 |

[回放明细](inlet/bastion-fit/5dfa16b6102ff1e3ca5e14d7b0956368c00822a21a82066ffeab6769a3b86d3c/summary.json)中，第五回合才介入的角色组转胜 30、丢胜 21，第二组转胜 21、丢胜 12。两组相对原版的胜率差分别为 +2.08 和 +3.57 个百分点，[按人数分层、整图配对抽样 10,000 次](inlet/bastion-interval/2842217f11c15577ae27d7f687b9b2c41f1f1830c6494a4dcabb1e1916347c7a.json)的 95% 区间分别为 −0.69 至 +4.86 和 −0.40 至 +7.94。相对同在第五回合决策的局面组，多赢 0、4 席。不同变体为探索性比较，没有多重检验校正。只推迟决策也会缩小可选策略集，尚不能断言哪个因素是原因。

## 接战时预测主将风险

1,944 个开局观察中，双方可直接交手且存在净收益差的观察为零，第五回合仅 9 个。负面结果提示需要改变决策时机。用 324 张限次领主图第 7–14 回合的 7,423 次观察重训预警模型，前 252 图拟合，后 72 图回放。标签是本席下次行动前，其他席位是否至少一次下令普通攻击本席主将。不含技能、实际命中次数或实际伤害。

[第一次训练](inlet/bastion-alert/793b91b36c2af26ea45465dfbb949e88b0a4875a0e16102038308852a12de76c/summary.json)在稀少事件上出现过大的参数更新，角色组对数损失达到 7.45。[修正版](../../../scripts/mistvale-evolution-inlet-bastion-stable.mjs)对相同训练目标回退步长，只接受降低带正则项损失的更新。相同 1,639 个留出局面中 29 个发生目标事件。以下为[重算结果](inlet/bastion-stable/10cc288b8b1c4622d715dfb2c65145b738da0f7202e0bdc531e18d0cf0f92763/summary.json)。

| 输入 | 风险最高 164 个局面覆盖事件 | 平均精确率 | 对数损失 |
| --- | ---: | ---: | ---: |
| 接近度、射程、机动、护卫等 | 26/29 | 0.512 | 0.04874 |
| 再加地形 | 26/29 | 0.487 | 0.04810 |
| 再加角色表 | 27/29 | 0.511 | 0.04602 |

后续 84 图里有 958 个同类局面、18 次事件。固定接近度模型在最高风险的 96 个局面覆盖 16 次，固定角色组覆盖 15 次。角色组的增量没有稳定复现。排序覆盖指标不代表实战胜率。下一项应对每个候选行动比较执行前后的真实通路、保护变化和被集火风险，再按当时可见情况决定是否值得干预。

## 旧胜局和无解席位

[合并索引](inlet-bastion-index/README.md)连接初搜、旧胜局重搜和四种布防。同一席位重复走出同条轨迹只算一次。48 张双人图的 96 席共 791 次尝试，692 条不同轨迹。原版胜 47 席，另救回 25 席，原胜 24 席严格改善。严格改善需保持胜利，回合和损失都不增加且至少一项下降。

- [布防规则](inlet/bastion-gate/summary.json)只用第 4 回合公开局面。最先 16 张图用于诊断，选择规则得 21/32，原策略 15/32。后续 32 张图单列，原版 32/64，已有策略 34/64，按局面选布防 36/64，固定延迟护卫 30/64，学习版布防 28/64。此次只有两席相对已有策略转胜。
- [重试对照](inlet/bastion-retry/summary.json)在后续 64 席中，先看第一条失败记录再决定第二条，严格改善 14 席。同样首选、提前固定第二条的对照改善 12 席，原调度 15 席，固定两种走法 18 席。没有证据支持全局替换。另在 [432 个经济选路席位](inlet/bastion-economic/1d5dfb6b23cdf9a3bd8decf57ffb90ec7f6822f55cff497067895b4525efa0e8/summary.json)上，自适应第二次选择从 152 席降到 146 席，差额全部出在旧胜局。
- [等预算复核](inlet/bastion-bank/6f5c985e430038a19819a9ec0d15e685abf913f61b899e7ca38db486201fcfd8/summary.json)把救败和旧胜局分池，平均每席 2,400 条游戏指令。所有席位先试一次，剩余预算按历史失败组合和预计成本排序。原顺序分别改善 73、38 席，重排后 78、41 席。已存的 [另一种重排](../../../scripts/mistvale-evolution-inlet-portfolio-control.mjs)分别改善 79、43 席。调度程序继续对照这些方法，截断局照计已花指令，未打完不计改善。
- [432927 的执行冲突](inlet/bastion-post/f48aab686d0450180813febf838d4b4c9e4b4383a07955e778a6b14e6529b9fa/seat-1/done.json)发生在外撤分支。第 10 回合把指令留给奋进，原本当回合落败改为获胜。留守分支做同样修改仍败。该图已有其他胜法。
- 索引之外的[主将训练实验](inlet/bastion-lord/2349e2cde6769c5e7a1876fa0b6e3190534c6f166cccf1455de75a602c1b8bc3/seat-6.json)救回 432939 的席位 1。第 8 回合用强健代替伐木坊，单用强健和次回合再精炼披风都从第 10 回合落败变为第 11 回合获胜。[后续 64 席](inlet/bastion-lord-follow/27fd86890adec12e1e8c19469565b8001a88510a1d43f3bd46c646184dc6580f/summary.json)仅触发 1 席，胜负没有改变，不能推断所有无解图都可用这条规则解决。

## 持续训练与复核

[跟随程序](../../../scripts/mistvale-evolution-inlet-bastion-forward.mjs)沿用已排定的 720 张限次训练图。每批 12 张，固定模型和更新模型的权重先于读结果封存，每 6 批用历史全量和已封存新图重训。先前已启动的批次单独累计。独立评测进度只读文件计数，未解封的成绩不参与选模。新模型尚未接入正式网页。[独立离线布防控制器](inlet-bastion-web/README.md)另有断网和逐令对照。

从仓库根目录复核已封存结果。校验跟随程序时指定已封批数。若后台中断，可分别把两个跟随程序的参数改为 `60 --follow` 续跑。

```powershell
node scripts/mistvale-evolution-inlet-bastion-status.mjs
node scripts/mistvale-evolution-inlet-dev-match-audit.mjs
node scripts/mistvale-evolution-inlet-bastion-fit.mjs --verify
node scripts/mistvale-evolution-inlet-bastion-stable.mjs --verify
node scripts/mistvale-evolution-inlet-bastion-interval.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-bastion-forward.mjs 7 --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-bastion-stream.mjs 7 --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs --test --test-concurrency=2 tests/mistvale-evolution-inlet-bastion*.test.mjs
```
