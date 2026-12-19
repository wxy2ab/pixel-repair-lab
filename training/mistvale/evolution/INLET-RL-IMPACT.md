# 雾河战记　从局部收益到整局胜负

保留[搜索与终局强化学习](INLET-RL-OPTIONS.md)主线，同时用[指令级 PPO](INLET-RL-TEACHER.md)做冷启动对照。以下试验只在 SEARCH 训练域进行。诊断图可以反复检查，但用它找到问题、设计策略后，不能再把它当成新地图胜率的证据。没有更换发布模型。

## 先区分三种价值

1. 在给定公开历史、候选动作、后续策略与对手分布下，Q 是期望终局回报。配对续局给出一种抽样估计。一个种子的一次胜负不能确定该动作的真实胜率。多人局需按实际席位各自计分。
2. 同一单位的攻击换血、威胁解除和接下来三轮的战损是可核查的中间量。它们适合筛选候选和诊断失误。后续分支必须继续走完，再看局部收益能否换来胜局。
3. 这批 PPO 试验有状态价值 V 和动作分布，直接用席位是否获胜作为回报。超时没有赢家。整批没有胜者时跳过更新，学习方只有负例时拒绝更新。策略变化的平均 KL 上限为 0.035，超限从同一父模型和优化器状态减小学习率再试。通过这个检查仅代表数值更新在限度内。

## 冷启动和自打

[三组试验](rl/698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc/loop-a401f5979415a44487af9cb3/17/summary.json)截到前 18 批。三组各 57 局，起点和产生的指令数不同，不宜直接比较为胜率。

| 起点 | 从开局打 | 从开局打且有胜者 | 全部对局决出胜者 |
| --- | ---: | ---: | ---: |
| 随机权重，全程自打 | 57 | 0 | 0 |
| 随机权重，混入历史中盘 | 20 | 0 | 8 |
| 先示范再训练，混入历史中盘 | 20 | 3 | 19 |

[逐帧诊断](rl/698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc/stall-27ae6b4ca4c6274fb4c7.json)覆盖其中较早的 39 局冷启动记录。5,867 次主动结束回合里，5,851 次还有移动候选，5,487 次至少五个单位仍可行动。13 张共同地图上，按实际席位回合统计，冷启动、预训练、Shoal 的普通攻击次数均值分别是 0.044、0.560、2.086。技能和反击不计入指令数。57 局的 44,069 条决策足以说明当前探索效率低，无法外推更大算力下的纯 RL 上限。

[Tempo 候选与采样](../../../scripts/mistvale-rl-tempo.mjs)用公开信息给出行动先验。候选分层保留不同单位、指令与经济操作，把完整的对数先验一起交给训练端复算。网络从随机权重开始，没有复制强手的动作。手写先验会直接影响结果。在[三图同种子重放](rl/tempo-9a4474722a2666f0634715a2cbc0c6fdf271145d5717b917922949e1360eb1da/summary.json)中，原采样全部超时，共 18 条攻击指令。改采样后共 67 条，三局分别在第 16、6、8 轮结束。593 条决策的概率与状态价值均通过复算。

[36 批训练](rl/698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc/tempo-ppo-a9955d3b32140432219d/plan.json)共 108 张图、25,106 次策略决策，全部决出胜者，没有强制结束回合。36 批均接受了数值更新。48 局出现失将后的引擎托管。托管指令不进入 PPO，但能影响终局回报。这组实验衡量的是带规则的自打。

| 训练批次 | 对同先验初始网络，替换席胜数 | 对 v13.12，替换席胜数 |
| --- | ---: | ---: |
| 6 | [4/9](rl/698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc/tempo-ppo-a9955d3b32140432219d/5/rotation-initial.json) | [0/9](rl/698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc/tempo-ppo-a9955d3b32140432219d/5/rotation-v1312.json) |
| 12 | [4/9](rl/698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc/tempo-ppo-a9955d3b32140432219d/11/rotation-initial.json) | [0/9](rl/698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc/tempo-ppo-a9955d3b32140432219d/11/rotation-v1312.json) |
| 24 | [3/9](rl/698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc/tempo-ppo-a9955d3b32140432219d/23/rotation-initial.json) | [0/9](rl/698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc/tempo-ppo-a9955d3b32140432219d/23/rotation-v1312.json) |
| 36 | [3/9](rl/698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc/tempo-ppo-a9955d3b32140432219d/35/rotation-initial.json) | [0/9](rl/698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc/tempo-ppo-a9955d3b32140432219d/35/rotation-v1312.json) |

每次只换一个物理席位，其他席位全部由对手控制。三张固定图为 84、85、86，各有 2、3、4 个席位，同模型全员对照合计 3 胜。各批反复使用同一套图与随机流，不能把四行当成 36 个独立样本。

## 对哪段决策进行强化

主将离开主堡会关闭招募窗口。[守堡先验](../../../scripts/mistvale-rl-muster.mjs)保留招募类型多样性，优先让主将在安全时驻守，并加入撤离、回堡、友军掩护和分批移动的偏好。[同权重试验](rl/698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc/muster-9a551c13e918e96af71b/prior/summary.json)固定第六批权重、对手和战斗随机流。[原生回放](rl/698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc/muster-9a551c13e918e96af71b/audit-84ac0b4eb36a52ac9c/summary.json)在战斗结束后读取真实兵力，只用于复盘。

| 9 个席位合计 | 全员 v13.12 | Tempo | 守堡先验 |
| --- | ---: | ---: | ---: |
| 前五轮主将移动 | 0 | 39 | 0 |
| 前五轮招募与雇佣 | 35 | 9 | 33 |
| 前五轮建筑升级 | 22 | 0 | 10 |
| 首次交战时我方单位 / 本次对手单位 | 161 / 170 | 63 / 90 | 100 / 93 |
| 首次交战时主将两格内友军 | 33 | 2 | 19 |
| 本方先发起攻击的席位 | 4 | 2 | 2 |
| 交战起三轮我方击杀 / 阵亡 | 46 / 44 | 1 / 35 | 14 / 30 |
| 交战起三轮主动攻击 / 承受攻击 | 80 / 71 | 9 / 55 | 30 / 54 |
| 最终胜数 | 3 | 0 | 0 |

首次交战按该席第一次发起或承受普通攻击计。双方兵力是各自整支部队，不能直接当作局部人数优势。此后的三轮包含触发轮，统计所有与该席有关的普通攻击和反击，不含技能。不同策略的接战时间可能相差很多。开局经营和主将保护确实改善，但接战后仍经常被对面先手集火。

[第六轮换手](rl/698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc/muster-9a551c13e918e96af71b/cross-a06471a0481eb239e1/summary.json)将前五轮和之后的行动分别交给守堡策略或固定 v13.12。每次只替换一个席位，其他席位全部保持 v13.12。两个模型不互传记忆，切换前的每一步与对应原局完全一致。18 局都实际触发交接，没有超时或强制结束。

| 前五轮 | 第六轮起 | 双人 | 三人 | 四人 | 合计 |
| --- | --- | ---: | ---: | ---: | ---: |
| v13.12 | v13.12 | 1/2 | 1/3 | 1/4 | 3/9 |
| 守堡策略 | 守堡策略 | 0/2 | 0/3 | 0/4 | 0/9 |
| 守堡策略 | v13.12 | 2/2 | 1/3 | 2/4 | 5/9 |
| v13.12 | 守堡策略 | 0/2 | 0/3 | 0/4 | 0/9 |

守堡开局加 v13.12 后续相对全程 v13.12 翻胜 4 席、丢胜 2 席。固定第六轮会同时改变后续战斗、征兵、经济和技能决策，不等于精确隔离战术能力。样本只有三张已诊断的图。结论限于后续执行值得优先改进。

[新一轮训练](rl/698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc/muster-9a551c13e918e96af71b/plan.json)从初始网络重新开始，只用 54 张失将即败的地图，每两批插入一局由 v13.12 控制一个席位的对抗。对手指令不入训练集。首批 [108、109、113](rl/698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc/muster-9a551c13e918e96af71b/0/result.json) 三局有大量交战，5,854 次决策全部复核后仍为真超时。第二批仅固定对手赢了一局，因学习方没有正例，[该次更新被拒绝](rl/698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc/muster-9a551c13e918e96af71b/1/result.json)。

[交接训练](../../../scripts/mistvale_rl_handoff.py)专门处理这种停滞。在每局开始前设定 N，全席位用当前网络运行前 N 轮，此后各自交给从空记忆启动的固定 v13.12。网络只学习实际自主执行的指令，目标是交接后完整对局的胜负。每批三局，若至少两局决出胜者且更新被接受，下一批延长约一半，至少三轮。整批无胜者则缩短一半，最短两轮，其他情形保持不变。每个阶段的价值都依赖交接后策略，必须继续验证全程自主表现。

[同三局取前五轮](rl/698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc/handoff-402a2f9ba207a351e67c/0/result.json)的 380 条决策与原局特征、记忆、候选、概率和实际操作一致。分别于第 21、15、13 轮结束，三局都是 0 号席胜出，不能排除先手或地图效应。126 条正例，更新后 KL 为 0.00398，自主阶段延长到八轮。前五批分别从 5、8、12、18、27 轮交接，共 15 局里 14 局决出胜者、5 次更新通过。其中 12 局由 0 号席胜出，先手和地图偏差需要另测。训练中固定对手的席位只做抽样，不能替代全席轮换。

[全程自主诊断](rl/698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc/handoff-402a2f9ba207a351e67c/probe-2cad87b7b865c579/plan.json)预设第 3、6、18 批检查点。另用 87、88、89 号图轮换，每次一席运行网络，其余用 v13.12，全程取消教师交接。失将后的托管仍遵照游戏规则。[第 3 批](rl/698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc/handoff-402a2f9ba207a351e67c/probe-2cad87b7b865c579/3/summary.json)为 0/9。等守堡训练完成同先验初始权重的对战后，脚本会配对统计翻胜和丢胜。


## 用战斗预览改进攻击选择

[180 张原生回放](rl/impact-data-361147ae70683563707a1681c393c5c12258f7697f854893fe990f4645eba5ab/through-180.json)取自全席 Shoal。29,970 条普通攻击中符合分析条件的有 29,960 条。保留出手前的公开特征、伤害和击杀预期，以及引擎结算后的实损。排除凤凰复活等不适用的样本。[离线标签](rl/impact-data-361147ae70683563707a1681c393c5c12258f7697f854893fe990f4645eba5ab/labels-1c67c76a0162bd560f92086381233898d33712242d7fd21c507382ed98843f71/through-180.json)单独保存结算前完整模拟器的期望，不进入玩家输入。回放和分支都在同一规则下完成。

[拟合器](../../../scripts/mistvale_rl_impact.py)按整张图分五折预测基础局面价值，从超出预期的伤害和击杀中估计边际价值。[校正模型](rl/impact-ad79ac5930d515a955/180/labels-029a3448670da9/report.json)用真实结算前的条件期望去中心化训练残差，避免系统性迷雾偏差混入随机波动。一个目标是自己获胜，另一个是从本击到当前席回合结束，余下普通攻击与反击造成的净击杀。后一项不计敌方下个回合的报复或整局经济。

留后 60 张图，使用已经发生的交战偏差时，局部净击杀的均方误差由 2.060 降到 1.988，终局误差由 0.17550 降到 0.17540，后者的按图重抽区间包含零。这里测量事后解释能力。出手前的选择效果另用完整续局检查。

### 先选再揭示终局

[冻结路由](rl/impact-review-e900ee50f5415d663a/commit.json)后才解码对应胜负。[完整结果](rl/impact-review-e900ee50f5415d663a/summary.json)来自未与 180 张拟合地形重叠的另一套 SEARCH 数据。211 张图共 553 个有已测试替代攻击的席位，每席只改第一次符合条件的攻击。各席为一名 Shoal 面对其他 v13.12 玩家。未测动作没有结果标签，也不计为失败。浏览器可用的 [JS 评分](../../../scripts/mistvale-rl-impact-play.mjs)和 Python 选择完全一致。

| 选择规则 | 公开预期去中心化，胜数 | 校正后胜数 | 校正后翻胜 / 丢胜 |
| --- | ---: | ---: | ---: |
| 保持原操作 | 209 | 209 | 0 / 0 |
| 终局增益大于 0 | 206 | 210 | 15 / 14 |
| 终局增益大于 0.01 | 203 | 209 | 8 / 8 |
| 局部增益大于 0.15 | 194 | 193 | 28 / 44 |
| 同时满足终局大于 0，局部大于 0.15 | 211 | 211 | 6 / 4 |

校正后双条件策略共换 53 手，胜率差为 +0.36 个百分点。按玩家数分层、按地图整体重抽 10,000 次的 95% 区间为 −0.73 至 +1.46 个百分点。单看换血少了 16 胜，差值区间为 −5.78 至 +0.004 个百分点。各项区间均含零。也不能把同一批数据中表现最佳的规则视作独立验证。

### 预览误差来自哪里

9,197 次无雾预览与引擎预期一致。20,763 次迷雾预览里，6,061 次至少一项不同。对 [14、17 号图的归因回放](rl/impact-explain-4814005ca920cb4c060af65acd2a84620e2afb557d614091461c4b93c330484e/report.json)发现两类问题。

- 公开投影隐藏了敌军编成，导致已经探索到的传承建筑可能按默认阵营计算。用已知传承类型在隔离实验中纠正了 34 次预览。原生结算没有发现同样的问题。正式运行时尚未改动。
- 另有 569 次涉及未探索的主城、传承或支援。可用公开信息估计其影响，并持续按局面重算。不能让玩家读取真实隐藏值。

[公开预览模型](../../../scripts/mistvale-rl-fog.mjs)混合原预览与敌城分别为三级、四级要塞的两种假设。按回合阶段、自己的城级和玩家数分层，子组向父组收缩。权重直接拟合各预览的误差，没有把预测权重解释成真实城级的概率。敌城已知时沿用原预览。

前 120 图 5,545 次未知敌城交战用于拟合。[后 60 图](rl/fog-e3f3e62bd2a5ed55a2/120/test-180.json)有 31 图出现同类交战，共 3,058 次。JS 与 Python 最大数值差为 0。按地图重抽的四项实损误差改善区间均大于零。

| 指标 | 原估计合计 | 调整后合计 | 实际 | 单次均方误差变化 |
| --- | ---: | ---: | ---: | ---: |
| 打出伤害 | 65,626 | 63,216 | 63,114 | 23.43 → 21.17 |
| 承受伤害 | 23,266 | 26,386 | 26,130 | 23.63 → 20.34 |
| 击杀 | 1,754 | 1,603 | 1,601 | 0.0969 → 0.0828 |
| 反击阵亡 | 221 | 283 | 301 | 0.0406 → 0.0346 |

[实战试验](rl/fog-e3f3e62bd2a5ed55a2/120/arena-ac66626b5f6725fd81/summary.json)使用 180 至 191 号新图、其他席位全为 Shoal。只在公开校正明显改变相对收益时换一次攻击，重新规划余下操作。未触发的席位沿用经逐步复核的原局。36 席中 10 席触发，11 胜变成 12 胜。唯一翻胜来自 [182 号图第 2 席](rl/fog-e3f3e62bd2a5ed55a2/120/arena-ac66626b5f6725fd81/182/routes.json)，从 0 起编号。第 11 轮单位 56 改打 47，原先目标为 10。基线同一场四人超时被四次配对复用，不能当成四张独立获益地图。此前一版因误覆盖原攻击指令被引擎拒绝，修正后按新版本重跑并补了攻击者编号回归测试。

作为交叉检查，[原 Duet 三人试验](rl/duet-check-bb84bf6ad82860b0f7b40b7f93ba3ec7994498fa1174028d75dc35248011e5b8/summary.json)的 12 图 36 席由 11 胜降到 10 胜，翻一丢二，超时从 3 席增到 8 席。继续保留对照和旧策略。

## 复核和续跑

在仓库根目录运行。依赖已封存的 SEARCH 原局、地图、初始模型和 NumPy。每组使用独立目录，历史脚本及输入版本受指纹约束。已运行的任务不用重复启动。将空文件 `STOP` 放在对应训练目录可请求在下一检查点停下。恢复时移走自己设置的标记，再运行同一命令。轮换对战可能先完成当前整组。后台诊断用 `--follow` 等待未完成的训练检查点。

```powershell
$env:OPENBLAS_NUM_THREADS='1'
$env:OMP_NUM_THREADS='1'
$env:MKL_NUM_THREADS='1'
python -B scripts/mistvale_rl_stall_report.py --save
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-rl-tempo-run.mjs
python -B scripts/mistvale_rl_tempo.py 36
python -B scripts/mistvale_rl_muster.py 18
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-rl-muster-report.mjs
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-rl-muster-cross.mjs
python -B scripts/mistvale_rl_handoff.py 18
python -B scripts/mistvale_rl_handoff_probe.py --follow
```

下列核验只用训练域资料。战斗预览和单次攻击价值分别拟合，后者不使用迷雾混合表。各组效果不能相加。

```powershell
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-rl-impact-data.mjs 180 --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-rl-impact-labels.mjs 180
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-rl-impact-cities.mjs --verify
python -B scripts/mistvale_rl_impact.py 180
python -B scripts/mistvale_rl_impact_center.py
python -B scripts/mistvale_rl_impact_review.py
python -B scripts/mistvale_rl_fog.py
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-rl-fog-arena.mjs
$tests=Get-ChildItem tests/mistvale-rl-*.test.mjs | ForEach-Object FullName
node --import ./scripts/mistvale-evolution-input-cache.mjs --test --test-isolation=none $tests
python -B -m unittest discover -s tests -p 'test_mistvale_rl*.py'
```

## 提升判据

只把能在同条件整局配对中复现的改善作为升级依据。重复训练域探针可用来定位缺陷。选择好策略并冻结后，再用未参与选择的新地图、交换席位、多种对手与随机流做大样本验证。正式胜率、浏览器蒸馏后的强度损失与人类高手对局仍待验证。保留[已有的离线研究版](rl/options-release-v1/browser/Mistvale-Options.html)，本轮没有把实验模型发布给玩家。
