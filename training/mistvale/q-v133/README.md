# 雾河战记 V13.3 研判版 / Mistvale V13.3 Adaptive

浏览器按需启用，所有推理在本地完成。模型仅接管符合 V13.1 条件的 2–4 方大图，尺寸 3 或 4，单层地表战略或经营任务。版本间不共享学习状态。V13.1 的战略控制器和攻击网络保持原样，V13.3 另外学习对方的追击概率、两轮交战收益和整局方案。种子、地图编号、不可见部队、对手仓库、对手模型标识均不作为这些模型的输入。

## 为什么第一轮占优却没多赢

[逐局复盘](diagnosis/README.md) 以 V13.2 的确认集为诊断材料。648 局中 572 局行动完全一致，其余 76 局重放 V13.1 和 V13.2 共 152 次，首个不同命令之前的状态和行动前缀相同。其后有 61 局的对方回应改变，40 局的攻击或技能目标序列改变。对手选择会随我方布阵发生变化。

| 相对 V13.1 的平均变化 | 第一轮结束 | 第二轮结束，累计 |
| --- | ---: | ---: |
| 造成伤害 | +12.83 | +13.97 |
| 承受伤害 | +6.87 | +14.88 |
| 净交换 | +5.96 | −0.91 |
| 自身额外阵亡 | +0.18 | +0.36 |

第一轮净交换优势的地图重采样区间为 +2.10 至 +9.80。第二轮新增交换为 −6.87，区间 −12.03 至 −1.71。前移拉近交战距离，却没换来持续火力，次轮承伤仍在增加。第二轮累计的区间为 −7.13 至 +5.89。原先评分与第一轮实际交换的相关系数只有 0.089。首轮领主生命和金币收入平均分别多 1.51 和 0.16，没有观察到普遍的领主受损或经济拖累。混战还存在第三方获益、攻击顺序变化和随机结果分岔。

再次对有多次干预的 28 局只保留首次布阵，合计仍为 29/76，对照 32/76。限制次数没有修复首次选点。整体 315/648 对 318/648，胜率差的 95% 区间为 −2.0 至 +0.9 个百分点。样本支持前压后承伤回吐这个风险，不能证明长期胜率必然下降。

## 模型与数据

1. [响应模型](response/README.md) 在 180 张混合对手地图上训练 43 维逻辑回归，通过 72 张分离地图检验。主目标 48,420 个验证样本的 Brier 均方误差从常数基线 0.235420 降到 0.201323，对数损失从 0.663703 降到 0.582746。未追击指定目标包括改攻、移动后未接近及原地停留。只统计活到应答机会的单位。这是行为代理标签，不能直接读取主观意图。
2. [位置价值](train/fit.json) 来自 V13.2 训练区的 252 局原始 V13.1 对 V12.4 实战，逐局验证行动摘要和终局。每个座位结束时，按可见敌军的接近速度和威胁选最多四个接触目标。用独立棋盘重演实际攻击和技能，将反击、死亡和击杀一并记账。每名敌军的监督目标为第一轮对其净伤害，加第二轮净伤害的 60%，加双方净击杀乘 10，第二轮击杀同样折扣。斩首规则下对领主的伤害按两倍计。后续没有行动时不捏造还击。该目标是局部代理回报，胜负由整局模型另行检验。
3. [样本](train/contact.jsonl) 每行保留种子、地形、行动摘要、赢家和各回合分座次接触记录。数字组 `a`、`b` 分别来自原进路和替代进路，按火力、配合、阻挡、反击、暴露度排列。没有第二目标时也检查原地停留。试算重建候选位置，重新估算未追击概率 p。对两条进路的特征分别乘 `1−0.7p` 和 `0.3+0.7p`，保留交叉射界。它们是重叠特征的衰减系数，不能当成互斥事件概率。其余输入包括局部支援、距离、射程、脆弱性和概率交互项。带符号约束的岭回归学习权重。阻挡项本轮拟合为零，不额外奖励单纯挡路。
4. 按地图划分 201 张训练图、51 张开发验证图，分别为 32,603 和 9,285 次接触。两轮预测 RMSE 从旧公式的 27.520 降至 22.756，相关系数由 0.292 升至 0.388。用相同输入结构和固定平均概率重训为 22.762。开发验证曾用于改进概率组合，最终以独立新图对战判断泛化。误差改善主要来自整体重新估值，动态概率的独立增益有限。
5. [整局选择](dev/selection.json) 用 72 张地图轮换 216 个座位。用同图同座次胜负差训练，仍在场的超时给 0.06 分。按胜利条件和双人或多人分组并向总体收缩，按地图做六折验证。五个可选方案包括原版、单独走位、配合补员和成长、残局强化、全程按出手机会强化。另有三种独立对照。四类最终都选中 `surge`，其中斩首任务会额外考虑免费成长和补员。V13.1 得 107 胜，走位得 112 胜，完整方案得 120 胜，折外选择得 115 胜。开发集不作最终胜率。

## 决策边界

对原定的射击移动，在邻近两格内最多精算三个位置，保留原本能攻击的目标及招式，排除未探索路径和丢失原有占领收益的替代位置。两侧都进入候选名单的敌人才计入差值，避免敌人被挤出前四就算已消灭。保留一定即时交换和地形权重。预先布阵只考虑有接应、风险受限、没有现成攻击的单兵行动，最后两个后续回合不足时放弃。对已排入队列的攻击才考虑消耗强化资源，并逐指令复查城镇限额。玩家正常界面不显示内部评分。

`M.v133Value.rank(s,actions,options)` 和 `M.v133Value.search(s,options)` 分别向贪心和 MiniMax 接入训练后的潜在收益，保留原终局判定、折扣和根节点抵消。大图实战使用局部候选搜索，不逐回合运行整图 MiniMax。冻结后单独修正了通用搜索适配器的返回类型。`test/controller.js` 留存评测时源码，审计要求与发布版仅此一行不同。开发期两次控制器快照保留在 `dev` 中。

## 独立测试

| V13.3 和 V13.1 分别对 V12.4 | 对局 | V13.3 胜 | V13.1 胜 | 同席胜率差，百分点 | V12.4 对 V13.3 的折算胜率 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 双人 | 144 | 102 | 106 | −2.8 | 22.2% |
| 三方 | 216 | 107 | 90 | +7.9 | 23.6% |
| 四方 | 288 | 120 | 110 | +3.5 | 16.9% |
| 合计 | 648 | 329 | 306 | +3.5 | 20.3% |
| 全迷雾 | 324 | 171 | 155 | +4.9 | 18.5% |
| 操作和交易各一次 | 324 | 169 | 152 | +5.2 | 18.9% |
| 斩首 | 348 | 191 | 174 | +4.9 | 19.9% |
| 全歼 | 300 | 138 | 132 | +2.0 | 20.8% |

216 张新图分别换位。整体新增 78 胜、丢 55 胜，差值按地图、分参战人数重采样 4,000 次，95% 区间为 +0.2 至 +6.9 个百分点。V13.3 合计 329 胜、280 负、39 超时。六族每族 108 局，依照种族编号，V13.3 比 V13.1 分别多赢 6、−2、11、6、−6、8 局。海族和亡灵仍是弱项。分类结果有交叉，样本量小，不能直接外推到所有地图。

| V13.3 直接对 V13.1 | 对局 | V13.3 胜 | 对手胜 | 超时 | V13.3 胜率 | V13.1 同席折算率 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 双人 | 72 | 31 | 31 | 10 | 43.1% | 43.1% |
| 三方 | 108 | 19 | 34 | 55 | 17.6% | 15.7% |
| 四方 | 144 | 22 | 37 | 85 | 15.3% | 8.6% |
| 合计 | 324 | 72 | 102 | 150 | 22.2% | 18.6% |

另取 108 张地图，每局一个 V13.3 指挥官，其余一至三个座位各自运行 V13.1。折算方法是对每个地图和座位计算旧版指挥该位置时的平均胜率，再以挑战者场次为权重合并。多人总胜场还会受到对方席位更多的影响。超时全计入分母，不按剩余生命判胜。V13.3 同席领先 3.6 个百分点，95% 区间为 −0.2 至 +7.5，直接对战的双人没有净提升。超时局中 29 局 V13.3 已出局，49 局 V13.3 拥有最多或并列最多的剩余生命。仍需改进强敌守城和最后一支军队的追击。

开发组的概率消融保留相同的经营和攻击规则，改用训练集平均未追击概率并重新拟合位置权重。216 局中动态概率 120 胜、固定概率 125 胜。

[新图消融](test/ablation.json) 也重跑了全部 648 局，211 局行动发生变化。动态概率 329 胜，固定概率 325 胜，新增 21 胜、丢掉 17 胜。差值 +0.6 个百分点，95% 区间为 −1.2 至 +2.3。两批结果方向相反，暂时无法证明动态概率单项能稳定提高胜率。整版还改进了出手前强化、布阵的风险限制和补员，不能把相对 V13.1 多赢的 23 局全部归因于概率模型。

[新图轮换结果](test/final.json) · [直接对战分项与校验摘要](audit.json) · [离线战报](../../../release/Mistvale-V13.3.html)

## 复现

在仓库或训练包根目录运行，Node 24。所有采样脚本保留地图参数、座位、行动摘要和实际结果。主测试采用原始引擎。训练、直接对战和概率对照使用已有的 Node 加速器。按原始引擎重放三个参战人数的开发对局，同时核对行动哈希和终局。用 `--verify` 复核，换成 `--write` 重建相应文件。已有采样可跳过重跑对局。

```powershell
node scripts/diagnose-mistvale-v133.mjs 3 --summary --verify
node scripts/train-mistvale-v133-response.mjs --verify
node scripts/train-mistvale-v133.mjs --verify
node scripts/select-mistvale-v133.mjs --verify
node scripts/ablate-mistvale-v133.mjs --summary --verify
node scripts/ablate-mistvale-v133.mjs --test-panel --summary --verify
node scripts/arena-mistvale-v133.mjs test prior 72 1 --summary --verify
node scripts/arena-mistvale-v133.mjs test final 72 1 --summary --verify
node scripts/arena-mistvale-v133.mjs head final 36 1 --summary --verify
node scripts/audit-mistvale-v133.mjs --verify
node scripts/report-mistvale-v133.mjs --verify
node --test tests/mistvale-v133-*.test.mjs
```

重新采样追击数据参见 [响应模型说明](response/README.md)。完整重跑其余对局可使用以下命令。保留包内的策略权重作为初始化，开发组按对应快照执行，选型在测试开始之前完成。

```powershell
node --import ./scripts/mistvale-v13-fast.mjs scripts/sample-mistvale-v133.mjs 7 --verify
foreach ($arm in 'prior','line','reserve','combined','press','surge') {
    node --import ./scripts/mistvale-v13-fast.mjs scripts/arena-mistvale-v133.mjs dev $arm 24 6 --verify
}
node --import ./scripts/mistvale-v13-fast.mjs scripts/trial-mistvale-v133-growth.mjs --verify
node --import ./scripts/mistvale-v13-fast.mjs scripts/trial-mistvale-v133-valor.mjs --verify
node --import ./scripts/mistvale-v13-fast.mjs scripts/ablate-mistvale-v133.mjs --verify
node scripts/arena-mistvale-v133.mjs test prior 72 6 --verify
node scripts/arena-mistvale-v133.mjs test final 72 9 --verify
node --import ./scripts/mistvale-v13-fast.mjs scripts/arena-mistvale-v133.mjs head final 36 5 --verify
node --import ./scripts/mistvale-v13-fast.mjs scripts/ablate-mistvale-v133.mjs --test-panel --verify
```

V13.3 learns a next-activation non-pursuit probability, a two-cycle combat return and a full-game policy choice. It improves the aggregate result against V12.4 on rotating seats. The direct V13.1 comparison includes many timeouts, and its overall paired interval crosses zero. No claim of universal superiority is supported.
