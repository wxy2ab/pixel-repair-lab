# 集火、保将与重新分配搜索次数

后续进展见[旧胜局反复改进、失效动作核查与补图](INLET-REVISIT.md)。

2026 年 12 月 18 日。新走法增加了能解的席位，搜索排序仍有波动。训练中反复读同一局的成绩和冻结模型在新图上的胜率分开报告。

## 哪些局原来的全部方案都赢不了

[停滞原因和残军扣除口径](INLET-STALL-AUDIT.md) · [合并索引与分组统计](inlet/register/75dab48cd1bff956bffc365ae6ad8b4682b90c63af29bfef0089339db4a78cd8/summary.json) · [逐席胜法](inlet/register/75dab48cd1bff956bffc365ae6ad8b4682b90c63af29bfef0089339db4a78cd8/rows.json) · [344 个待解席位](inlet/register/75dab48cd1bff956bffc365ae6ad8b4682b90c63af29bfef0089339db4a78cd8/pending.json)

| 训练范围 | 席位 | 原候选至少一胜 | 计入补搜 | 有至少两条不同胜局轨迹 |
| --- | ---: | ---: | ---: | ---: |
| 第 184–191 批 | 864 | 584 | 591 | 375 |
| 第 184–193 批 | 1,080 | 727 | 736 | 463 |

第一个区间上次补搜到 587 席，这次新解 4 席。第二个区间包含第一个区间。合并索引检查了 118 次额外实战的 276,312 条指令、初始随机流、地形、胜者、回合、损失、指令哈希与原生复放凭据，按同席完整轨迹去重。索引合并[清单](inlet/register/75dab48cd1bff956bffc365ae6ad8b4682b90c63af29bfef0089339db4a78cd8/plan.json)中列出的实验。单个胜局存在多种叫法，只记一条。旧目录中的结果原样保留。

### 持续进攻却无法结束战斗

[第 14 回合起的集火规则](../../../scripts/mistvale-evolution-inlet-salvo-policy.mjs) · [十席难局全记录](inlet/salvo/eda6e32771cfb0223d896f862885abb12af83ea1fac413c1cf5eec1bdfec649a/rows.json) · [十席预排对照](inlet/salvo/ebdd3fa6712dc9fb43b3e73c320a471fb885374419880e7ee02c1551c68d9751/rows.json)

第 184–193 批每批取一个限次难局。按地图和席号顺序，选原有五路均未赢且至少有一条活到超时的席位，取菜单中第一条满足条件的路线。当局开局与前 13 回合完全保留。另按批号轮换人数、胜利规则和席位，从对应组第一张图用普通开局做对照。抽样规则不看胜负，数量很小。这两组各跑两种新执行，均由引擎走到终局。

| 接战时的决策 | 难局胜 / 改变轨迹 | 预排胜 / 改变轨迹 |
| --- | ---: | ---: |
| 原路线 | 0 / — | 2 / — |
| 尝试先用奋进，再交还指挥 | 0 / 0 | 3 / 4 |
| 判断奋进收益，随后优先集火 | 5 / 10 | 3 / 8 |

只允许站在合法射位的现有单位出手。至少两人能打到同一个敌人才协调。逐个武器计算预计伤害、击杀、反击损失和阵亡风险。发令中心可以是两名射手之间的其他友军。对加伤前后的交换价值再算一次，检查军令点、受益人数和主将安全。实际命中、落空或目标阵亡后重新算。每回合最多接管三次攻击，其他动作由原控制器处理。

| 训练席 | 首次集火回合 | 原超时回合 | 新胜利回合 | 剩余单位 |
| --- | ---: | ---: | ---: | ---: |
| 6632/2 | 20 | 50 | 40 | 23 |
| 6831/1 | 18 | 57 | 45 | 31 |
| 6847/1 | 22 | 39 | 37 | 24 |
| 6917/1 | 19 | 50 | 25 | 26 |
| 6968/3 | 18 | 55 | 53 | 26 |

这五局的共同点是接在英雄优先路线后，集火模块没有发出奋进令。所选十席中英雄优先占六席，另四席是普通或招兵路线。起始路线由超时条件筛选，不能把 5/6 推广为英雄优先的胜率。只调军令在十席全未触发，无法评判其潜力。预排组的两个版本都多赢了 6844/1，该席原有招兵路线已经赢过。超时下降也要检查出局时间，6665/1 两个版本都提前出局。

### 同一接战点拆开验证

[执行逻辑](../../../scripts/mistvale-evolution-inlet-breach-policy.mjs) · [按历史胜负更新的策略与搜索器](../../../scripts/mistvale-evolution-inlet-breach-fit.mjs) · [逐批接入](../../../scripts/mistvale-evolution-inlet-breach.mjs)

第 194–210 批每批提前指定一张限次图，以英雄优先开局走全部席位。出现双人可集火的第一个回合，分别测仅改军令、保留军令评估并集火、去掉军令和加伤预期再集火。每个分支检查触发前所有人的完整指令相同。预排席用于估计实际玩家的收益。另取一席五条旧路线全未赢且尚存活的超时局，只更新补搜顺序。每批先封存模型，再读成绩。补搜按第一方案失败时其他走法的收益选择备选，连续三批首选未能翻胜会增加对少用方案的尝试。未被选中的候选照样完整运行以供后续分析，另计成本。

[6995/0 的分支记录](inlet/breach/7ca90a97da367e671c5e69b446ac52e230e9377735218f35b3b61102aa5b0c2f/194/4a2ac23fc872ed7a12a38061ddd4ed3f33325180632c26badb7a8f93da6ea0ec/5c1c24d8d363c1ed3ccafcabf4e0bb54b8ab84a38d6641d85e0d0a84d604d203/case-6995-0.json)给出一个不同例子。第 17 回合，原英雄路线和只用奋进的版本都在第 34 回合结束且未胜。直接由 26 号攻击 48 号的版本第 37 回合未胜。先对 46 号发奋进，再让 26 号攻击 48 号，第 18 回合由 46 和 43 号接连攻击 35 号，最终第 48 回合胜。该席在其他原路线中有胜局。单个案例只验证这种组合有时有用。

同图的 [6995/1](inlet/breach/7ca90a97da367e671c5e69b446ac52e230e9377735218f35b3b61102aa5b0c2f/194/4a2ac23fc872ed7a12a38061ddd4ed3f33325180632c26badb7a8f93da6ea0ec/5c1c24d8d363c1ed3ccafcabf4e0bb54b8ab84a38d6641d85e0d0a84d604d203/case-6995-1.json)恰好相反。原路线第 50 回合胜，仅评估军令时轨迹不变。第 18 回合存在直接威胁，集火两版都在第 37 回合未胜，轨迹相同。这里也没有触发额外的奋进。局面是否紧急和能否真正给射手增益，值得分开估计。

### 资源与保将

[跨八批重试建造顺序](inlet-foundry/README.md)。商队开局的 8 席中，原版 2 胜，改升英雄会馆 3 胜，多赢 2 席、丢 1 席。6743/1 是新增胜席。再尝试建采石场仅 3 席真的多走了一条路。6743/1 和 6844/1 在第 6 回合库存完全相同，却一席翻胜、一席更早出局。

[首杀前协防](inlet-shieldwatch-run/README.md) · [按引擎射线确认屏护](inlet-shieldwatch-strict/README.md) · [跨回合续留](inlet-shieldwatch-renew/README.md)。三、四方不限次领主难局的八席均未解。预测到正确射位时，原指挥仍可能把护卫调走。6850/1 续留护卫后出现了符合引擎判定的远程屏护，主将仍先受两次贴身攻击。这说明有执行缺陷，也要处理近战威胁和多方向突入。魔法攻击不适用该屏护。

[取消两回合上限后再看 6746/3](inlet-shieldwatch-renew-live/README.md)。20 号护卫到第 8 回合仍然守在 (37,2)，敌军 3 号改从 (38,5) 连射四次，避开旧的二格射位 (36,3)。主将仍于第 9 回合阵亡。下一步需要比较各套布阵留下的最危险可达射位，并分别估计近战、物理远射和魔法威胁。包括续留复核在内，这 8 席共做 35 场补试，核验 18,572 条指令。

## 同样的搜索次数可以多解多少席

[跨席分配](../../../scripts/mistvale-evolution-inlet-reinvest.mjs) · [第 196 批及累计逐席记录](inlet/reinvest/fe37a9ac8793b9ad5b76244a80ddbedc128b9182eacdce836187382b8bbd7c98/batch-196.json) · [胜局质量保护](../../../scripts/mistvale-evolution-inlet-retain.mjs) · [保留与取舍统计](inlet/retain/f6de263c5c7dfa1e51a3a61fb3a242ddaa1b272b85dd61ccbb6a162ad2ce5d28/batch-196.json)

第 184–196 批共 468 张图、1,404 席。用同一套逐批实战模型、相同的已付参考局与初次实战，逐次查询封存候选表。每个版本都追加 2,808 次搜索。预先生成全表和训练模型的费用另计，两个候选最后走出相同轨迹仍消耗两次。各版本只能在已完成尝试后读取对应成绩，未选分支只用于事后计算上限和下一批训练。全表中 946 席有胜法。

| 使用搜索次数的方式 | 能解席数 | 净增 | 继续改善原有胜局 | 额外模拟总指令 |
| --- | ---: | ---: | ---: | ---: |
| 每席固定两次 | 869 | — | 155 | 5,323,773 |
| 同图调剂 | 892 | 23 | 144 | 5,294,349 |
| 整批按轮次补搜 | 908 | 39 | 142 | 5,329,043 |
| 整批按历史收益补搜 | 909 | 40 | 142 | 5,340,432 |
| 保护原胜局后按历史收益补搜 | 880 | 11 | 155 | 5,380,535 |
| 保护原胜局后按轮次补搜 | 883 | 14 | 155 | 5,306,990 |

跨席调剂保留首次尝试。第二次用在尚未找到胜法的席位，以及实战模型已赢但仍未改进的席位。节省的次数允许其他席位继续第三、第四次，直至无候选可试。历史排序根据旧批次中已尝试方案都失败时的剩余收益和重复率打分。轮流补搜按当前尝试次数及菜单顺序安排。两者只差一席。前十二批还是轮流补搜多一席，尚不能断言学习排序胜出。

继续改善要求追加走法相对搜索前所有已知胜局，在回合数和损失上都不增加且至少一项减少。整批调剂虽然保住所有已覆盖席位，却有 36 个原有胜席会漏掉至少一条未被其他记录全面超越的走法。**保护版给已有胜法的席位保留原来两次优化机会**，只在原先所有方案均败且首试成功后转移第二次机会。结果中上述取舍降到零。保护范围是搜索前已经能赢的席位，首次刚翻胜的席位可能少一次继续优化的机会。第 197 批起另列后续成绩。

## 实战策略和独立检验

[资源模型的逐批核对](inlet/bourse/22eb1966c30d6e0c917a59d0f7c2390be7baded9ccb71bcf0decadc4909a65f9/batch-195.json) · [代码](../../../scripts/mistvale-evolution-inlet-bourse-model.mjs) · [离线试用版与执行核验](inlet-bourse-web/README.md)

资源模型让不同人数、不同胜利规则的相似城镇额度共享证据。第 1 回合选择投资时，以普通开局过去实际可选择的第 5 回合方案作为参考。第 184–195 批的 864 个限次席位中，原逐批选路 279 胜，合并额度估计 282 胜，加城市差异 281 胜。后一种相对原版多赢 50、丢 48，超时从 86 增至 91。给同一起始实战两次补搜，沿用原排序能覆盖 501 席，换新排序只有 494 席。未替换正式 AI。这里与第 184–191 批全部规则的 864 席是不同样本。

独立开发图仍使用更早冻结的 Grid。前两批各 36 张新图，对手为 V13.12。[第 14,981 批](inlet-grid-match/25a19a736a36e3bb7216a0e8053da9b71726c97a9a78bb04ef66c9ba83f2a9e2/batch-14981.json)和[第 14,982 批](inlet-grid-match/25a19a736a36e3bb7216a0e8053da9b71726c97a9a78bb04ef66c9ba83f2a9e2/batch-14982.json)合计双人 27/48，三方 23/72，四方 25/96。总计 Grid 75 胜、Ray 80 胜、V13.12 对照 71 胜。还未达到目标。这些成绩不包含本次新增政策。

## 复核

从仓库根目录执行。以下命令只核对已经完成的批次。

```powershell
node scripts/mistvale-evolution-inlet-register.mjs --verify
node scripts/mistvale-evolution-inlet-salvo.mjs rescue --verify
node scripts/mistvale-evolution-inlet-salvo.mjs panel --verify
node scripts/mistvale-evolution-inlet-reinvest.mjs 196 --verify
node scripts/mistvale-evolution-inlet-retain.mjs 196 --verify
node scripts/mistvale-evolution-inlet-bourse.mjs 195 --verify
node --test --test-concurrency=1 tests/mistvale-evolution-inlet-bourse.test.mjs tests/mistvale-evolution-inlet-salvo.test.mjs tests/mistvale-evolution-inlet-breach.test.mjs tests/mistvale-evolution-inlet-reinvest.test.mjs
```

[基础训练和后续任务](INLET-EXECUTION.md#复核与继续运行)中断后先恢复上游。新的四个独立任务按需分别启动。Breach 每批先预定模型，逐席落盘，运行时长取决于终局回合和单位数量。

```powershell
node scripts/mistvale-evolution-inlet-bourse.mjs 210 --follow
node scripts/mistvale-evolution-inlet-breach.mjs 210 --follow
node scripts/mistvale-evolution-inlet-reinvest.mjs 210 --follow
node scripts/mistvale-evolution-inlet-retain.mjs 210 --follow
```
