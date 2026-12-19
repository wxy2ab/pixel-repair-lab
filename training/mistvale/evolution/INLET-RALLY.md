# 搜索优化进展与协同突击实验

2026 年 12 月 18 日。可在[浏览器离线版](inlet-rally-web/fc3deaa7bc4e8fb4e9239b9186777f80b9a288625b182e0dddef9785655e0aa6/Mistvale-Inlet-Rally.html)选择「协同突击试用版」。它用 V13.12 加宽范围布阵 `spread`。新版保守接管 `margin` 仍在测试，正式 AI 未变。[断网核验](inlet-rally-web/README.md)覆盖 3 局、1,883 条全场指令，浏览器重算本席 843 次决策，与原生试验一致。复杂局面下同步搜索可能增加等待时间。

## 自动优化到哪一步

- [旧胜局队列](INLET-REVISIT.md)从第 184–197 批抽出 2,509 条不同胜局。改动仍获胜、回合和损失均不增加，且至少一项下降，才接纳为下一次改进的起点。同行动重新出现不增加样本权重。前 [169 次访问](inlet/lessons/22f5a1f3aae9066d3f45f65f12eb7f12df9b73a5f0a0e3ba216b063929affbcc/polish/visit-169.json)共试 578 次，得到 574 条新轨迹、505 胜，接纳 138 次改进，改善 100 条原路线，其中 27 条多次改善。合计节省 131 回合、313 损失。单条路线改善后仍可能落后于同席其他路线。
- [补图清单](inlet-gap-bank/manifest.json)涵盖 40 个缺失场景，每个场景 2 张不同地形。按人数、胜利条件、城镇限制、战争模式、大小、视野、资源丰富度区分。首 33 张补图和 27 张常规新图已进第一份快照。补图中第一轮所有方案皆败的席位再分组补搜。每种思路保留不同的执行方案。
- [接续训练](inlet-relay/README.md)在第 184–210 批完整的 972 张图、2,916 席上初始化。后续目标为 1,080 张常规图，每 18 张更新一次开局选择和补搜顺序。已开局的地图标为仅供训练，后续组的决策先封存再读结果。旧胜局优化、补图和对照试验各有独立队列，只有相应控制器读取的记录会进入下一版模型。
- 这些自动任务都有预算和终点。它们能依据历史结果改变下一次搜索，不能自行发明任意新战术。原始记录按版本保存，任何补搜胜局都不会自动替换游戏的默认 AI。

## 去重与统计

[第一份覆盖快照](inlet-coverage/6cdd5799c612c1675f865ccb7bca2025910819c8b757338a0afb4adf5110d6a2/summary.json)从 [9 类搜索来源](inlet-frontier/1f773d7d62b3690f6aa7e08d1828ebee746ac8314f971b491cf45fb4126c0b61/plan.json)开始，补齐早期集火 `salvo`、接战 `breach` 和已封存的保守接管记录。补入 `breach` 后，4 个原先被列为待解的席位找回了已有胜局。这一版只统计计划中列出的来源，后续结果另存新快照。

| 项目 | 数量 |
| --- | ---: |
| 地图 / 目标席位 | 1,032 / 3,091 |
| 各席都找到过胜法 / 部分席找到 / 暂无目标席找到 | 339 / 692 / 1 |
| 尝试记录 / 席内不同轨迹 / 其中获胜 | 20,626 / 17,507 / 5,730 |
| 在回合及损失两项上不被其他胜局严格超过的轨迹 | 2,646 |
| 首轮有解 / 补搜首次有解 / 仍待解 | 2,054 / 42 / 995 |
| 至少一条原先最优胜法被严格改进的席位 | 76 |

同图换席会另开一局，其他席沿用对手 AI。重复的同图、同席、同完整轨迹只记一次，保留所有来源和原始回放链接。回合与损失一优一劣时两条都留下，同分异路也保留。每个席位可能靠不同的方案获胜，因此覆盖数不能用作单一 AI 的胜率。[待解清单](inlet-coverage/6cdd5799c612c1675f865ccb7bca2025910819c8b757338a0afb4adf5110d6a2/pending.json)按图和席编号。地图种子、已知失败时刻、完整终局和行动哈希只供离线定位与核验。

## 从未胜对局提取行动

[第 200–204 批复盘](inlet/closure-survey/b5eacf4c8e30cf51bf596a7006e21eb0f642d79c2998e7bfb6ce59a002ecdebe/summary.json)中有 62 个城镇限次、击败敌将规则下五种开局均未胜的席位。308 条去重轨迹中，40 条对局超时，只有 22 条超时时目标席仍存活。44 席至少一次攻击到敌将，24 席曾把某位敌将打到 10 血以内。多人局中这未必是最后一名敌将。

[前 38 席](inlet/closure/24b84aceabe6cde361112bd74781b80ee1be94ec6d9f3c4ec319ec05c472fa59/visit-38.json)进行了 152 次不同尝试，救回 10 席，再严格改善 1 次。例如 7210 图席 2 先在第 20 回合第 17 步优先击杀，随后在新胜局的第 21 回合第 21 步调整齐射，两次均在 21 回合获胜，损失从 25 降到 24。步骤从 0 计。[另一张图 432006](inlet-stranded-watch/README.md)的转移和预警仍未救回主将。当前防御估计漏掉了挡路单位被击倒后，第二名攻击者能利用同一格的情况。

## 同一接战点的不同走法

[432012 图席 0](inlet/rally/923c97f147a50c96b6b727053bbcf2a3f43e5ce5d0580972710d2731e1f2fd8e/15/records.json)是从[人工定位的失败窗口](inlet-stranded/README.md)得到的训练例。新的[通用控制器](../../../scripts/mistvale-evolution-inlet-rally-policy.mjs)只看当前可见局面。它尝试原地发令、先动一人和先动两人，为射手分配互不冲突的格子。每条指令前复核视线、路径、军令覆盖和敌将状态，计划失效则交回原控制器。

原局前 166 条指令相同。第 9 回合敌将剩 48 血。宽搜索考察 318 个布局，让 14 号走到 (5,18)、13 号走到 (4,19)，以 13 号为中心发动奋进，再让 5 号就位。合计预期伤害从 46.17 升到 58.65。预期伤害不等于击杀概率。

| 执行方案 | 布局上限 | 原战斗随机流 | 同一接战处更换 32 组后续随机流 |
| --- | ---: | --- | ---: |
| V13.12 原版 | — | 负 | 8 胜 |
| 先远后近 wing | 96 | 胜 | 25 胜 |
| 先近后远 point | 96 | 负 | 20 胜 |
| 先远后近 spread | 512 | 胜 | 29 胜 |
| 先近后远 press | 512 | 胜 | 28 胜 |

[配对诊断](inlet/rally-repeats/f5cc77d7bb702181fe6b6f10e883fa604af2e10385a9dfe72553d76640508394/summary.json)中每组五条分支在首处分歧前由引擎换用同一个随机流，AI 看不到随机数。共 160 局走至终局，零超时，所有胜局都在该回合结束。此实验只衡量单一接战点的敏感性，未纳入训练或独立测试。

## 能否迁移

扣除 432012 整图，[另 31 张补图](inlet/rally/923c97f147a50c96b6b727053bbcf2a3f43e5ce5d0580972710d2731e1f2fd8e/page-32.json)共 89 席。宽搜索改变 3 席，原版 28 胜，宽搜索 29 胜。另在第 205–206 批训练图中，7382 图席 0 由败转胜，7397 图席 2 由胜转败。后一局敌将仅余 16 血，原地发令预计伤害 21.90，重新布阵只提高到 23.33。

新增[保守规则](../../../scripts/mistvale-evolution-inlet-rally-margin.mjs)。如果原地方案的预测伤害已达到有效生命，且换位带来的增量不超过原先多出的伤害，本回合保留原指令，下一回合重新判断。这是从已知失败提出的假设。前两批均归入调试，207–210 批另计，全部仍属搜索训练。

| [前 72 张调试图](inlet/rally-margin/a0961ab2d3d9ceeb25d478be8971952fe8dc381bc52ba904a07a27f290706852/map-72.json) | 席位 | 改变轨迹 | 胜 | 新增胜 / 丢失胜 | 超时 |
| --- | ---: | ---: | ---: | ---: | ---: |
| V13.12 | 216 | 0 | 69 | — | 8 |
| 宽搜索 | 216 | 14 | 69 | 1 / 1 | 9 |
| 保守接管 | 216 | 6 | 70 | 1 / 0 | 9 |

当局部搜索能挽回一次失利，却只改变少量对局，而且新规则来自同一批已知地图时，无法推断整体胜率大幅上升。接管时机和触发范围需要继续检验。

## 最后一张未找到胜法的图

[扩大后的快照](inlet-coverage/70c6ce489f79bf7f62441fc23f41bede8e0fff35ef213898faf19c53eaebb720/summary.json)覆盖 972 张原图、28 张常规新图与 35 张定向补图。唯一没有任何目标席获胜的是三人明图 6661，采用城镇限次、击败敌将规则。三席共用的基准局在第 39 回合超时，席 2 剩 19 个单位，席 0 剩 2 个。席 2 的部队先攻向另一名敌将，大部分单位离最后一名敌将太远。[改变关键回合的 24 次尝试](inlet/uncovered/79809e681124f404de1939d322d87443ea25d75cb2d1ad6b0c04d90d2675a3fa/map-1.json)全部未胜。

第二轮从开局运行[六种连续协同方案](inlet/uncovered-team/7587c10f6cb445de47ff04c68794e9be5a2fcf42ea4d2c4a0f94311db3a208b0/plan.json)，每回合按当时可见局面重新安排战术。三席分别对原版，每条都用相同游戏种子。两条胜法都从开局重新决策核验，再独立逐令回放。对照中既改变介入时长也改变了战术组合，无法凭这一张图区分二者各自的作用。

| 席位与记录 | 和原局的首次分歧 | 实际执行 | 结局 |
| --- | --- | --- | --- |
| [席 2，focus](inlet/uncovered-team/7587c10f6cb445de47ff04c68794e9be5a2fcf42ea4d2c4a0f94311db3a208b0/6661/team1.json) | 前 326 条指令相同。第 16 回合改为 47 号攻击 57 号 | 第 17 回合 23 号发奋进，59 和 56 号集火。第 25 回合击倒第一名敌将。最后 109、92、114 号把敌将生命从 50 打到 34、4、0 | 第 30 回合胜，损失 37 |
| [席 1，paired](inlet/uncovered-team/7587c10f6cb445de47ff04c68794e9be5a2fcf42ea4d2c4a0f94311db3a208b0/6661/team12.json) | 前 694 条指令相同。第 19 回合改由 67 号先攻击 17 号 | 第 20、25 回合调整集火顺序，第 26 回合击倒一将。最后 80、85 号把另一名敌将生命从 54 打到 14、0 | 第 31 回合胜，损失 31 |

把这 [18 次对照](inlet/uncovered-team/7587c10f6cb445de47ff04c68794e9be5a2fcf42ea4d2c4a0f94311db3a208b0/map-1.json)纳入[新训练索引](inlet/team-flow/658671fd86aca157f8692d9c3faf8f2bf68a3f1f400489c298cdab8978ca8e0f/pilot/summary.json)后，**1,035 张训练图均至少有一席有胜法**。341 张各席都能分别找到胜法，694 张只有部分席位有胜法。3,099 席中 2,059 席原本有解，44 席补搜首次获胜，996 席仍待解。共 21,269 条尝试，17,631 条席内不同轨迹，其中 5,775 条胜局。严格改善原有最优胜法的有 76 席。[同期旧胜局队列](inlet/lessons/22f5a1f3aae9066d3f45f65f12eb7f12df9b73a5f0a0e3ba216b063929affbcc/polish/visit-178.json)已访问 178 条路线，尝试 605 次，104 条路线改善，27 条多次改善。

[后续自动补搜](inlet/team-flow/658671fd86aca157f8692d9c3faf8f2bf68a3f1f400489c298cdab8978ca8e0f/plan.json)排除 6661，从同规则的未胜席中按固定顺序选出 72 张不同的训练图，每种人数 24 张，每图一席。每次学习前先封存三种执行方案，其中两个来自同一类，另一个来自其他类。每种人数分别根据先前两种执行合计能否救回该席、两者是否重复调整次序，并给试验次数少的类别保留机会。未参与的席位不作负样本。每次尝试封存回放和更新后的席位记录，整批结束另存汇总。此队列关注难例，只用于离线搜索。

## 搜索预算和实战选择

[第 201–210 批等局数比较](inlet/purse-reserve/c428b06b9a24fba86ab8983fad311ac85b77d9dbc41430c4a4e5775f32b94218/batch-210.json)在已完成的全表上模拟同一预算，每种分配各用 2,160 局。固定轮换找到 428 席胜法、升级 22 席，均衡分配找到 429 席、升级 36 席，自动选择找到 430 席、升级 32 席。换成指令上限后，依次为 413、417、417 席有解。自动分配在解题数上的增量小，胜局改进数仍低于均衡分配。

[第 200–210 批限次训练图](inlet/purse/57c769399ac429ab8e7f6b81e570ce58b18c06b965f3233fc45408e8ca0d8428/batch-210.json)按实际可选的一条方案计算，792 席中 V13.12 为 252 胜，上一版 Grid 为 247 胜，混合模型 251 胜，仅按兵力选开局的版本 254 胜。独立的 648 张图、1,944 席对照评测还在进行，完成前只查看归档进度，不读取分席胜负。当前没有充分证据表明模型已超过原版或达到双人 70%、三人 50%、四人 40% 的目标。

## 复核与续跑

以下命令在仓库根目录运行。带摘要的索引命令只读重算相同范围。不传摘要会将新近完成的页编入另一份快照。闭合页由内容摘要校验，旧实验不覆盖。索引保存标签和原始归档引用，未把回放中的隐藏信息、已知干预时刻或人工换随机流写入策略观测。

```powershell
node scripts/mistvale-evolution-inlet-coverage.mjs 70c6ce489f79bf7f62441fc23f41bede8e0fff35ef213898faf19c53eaebb720
node scripts/mistvale-evolution-inlet-closure-audit.mjs 33
node scripts/mistvale-evolution-inlet-rally-repeats.mjs --verify
node scripts/mistvale-evolution-inlet-uncovered.mjs --verify
node scripts/mistvale-evolution-inlet-uncovered-team.mjs --verify
node scripts/mistvale-evolution-inlet-team-flow.mjs 0 --verify
node --test --test-concurrency=1 tests/mistvale-evolution-inlet-frontier.test.mjs tests/mistvale-evolution-inlet-coverage.test.mjs tests/mistvale-evolution-inlet-team-flow.test.mjs tests/mistvale-evolution-inlet-closure-assault.test.mjs tests/mistvale-evolution-inlet-closure-audit.test.mjs tests/mistvale-evolution-inlet-rally.test.mjs tests/mistvale-evolution-inlet-rally-series.test.mjs tests/mistvale-evolution-inlet-relay-flow.test.mjs
```

重启时各任务从已封存的记录接续，同一任务只启动一份。独立进程分别使用以下命令。协同接管比较依赖已封存的整图试验，训练接续依赖常规新图生产。启动和停止条件见[接续说明](inlet-relay/README.md)。

```powershell
node scripts/mistvale-evolution-inlet-relay-flow.mjs --follow
node scripts/mistvale-evolution-inlet-rally-series.mjs 216 --follow
node scripts/mistvale-evolution-inlet-rally-margin-series.mjs 216 --follow
node scripts/mistvale-evolution-inlet-team-flow.mjs 72 --follow
```
