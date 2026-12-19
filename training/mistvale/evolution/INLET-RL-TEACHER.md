# 雾河战记　自对弈教师实验

建议把“搜索产生同局面的不同走法，历史对局预训练，真实终局继续强化学习”作为主线。纯开局自对弈保留为对照。蒸馏的前提是教师已经能在独立对战中稳定取胜。此次只做了小型教师原型和离线推理验证。

## 可以回答的问题

现有规则引擎能从同一局面分叉，给定后续策略、视野、对手、胜利规则和接管规则后，用终局估计一个动作的价值。对玩家能见到的历史 h，目标可以写成

```text
Q(h,a) = E[本席最后获胜的指示量 | 看见 h，先执行 a，后续按指定策略走]
估计差值 = 各配对续局中 (采用 a 是否获胜 − 采用 b 是否获胜) 的均值
```

一次固定棋盘的实验只对该局真实隐藏状态和固定战斗随机流成立。变化的是后续策略的随机采样流。要推广为玩家所见局面的 Q，需要对与公开历史一致的多个隐藏状态、战斗随机流、对手策略和局势重复采样。训练网络的价值头是 V，给局面预测胜率。PPO 以终局回报减 V 估计优势，另外用分支实战估计 Q。没有训练出能直接精确计算任意走法 Q 的网络。

## 三条训练路线

使用同一套原生引擎、[公开视野编码](../../../scripts/mistvale-rl-observe.mjs)、[候选指令](../../../scripts/mistvale-rl-menu.mjs)和[循环网络](../../../scripts/mistvale-rl-actor.mjs)。每席独享记忆。671 维局面、171 维动作、128 维隐藏状态、64 维动作投影，合计 121,601 个参数。棋盘压缩为 3×3 分区摘要，加友军和敌军汇总、全局变化、动作位置、局部属性和目标特征。压缩损失了逐格布局和一部分协同关系，也看不到迷雾里未公开的信息。

| 路线 | 初始化 | 自对弈起点 | 首批有胜者的局数 | 首批模型决策 | 获胜席位的决策 |
| --- | --- | --- | ---: | ---: | ---: |
| pure | 随机 | 全部从开局 | 0 / 6 | 3,913 | 0 |
| scratch | 同一随机网络 | 3 个开局和 3 个历史中盘 | 1 / 6 | 3,594 | 86 |
| warm | 5 张历史图模仿后 | 与 scratch 同起点 | 3 / 6 | 10,927 | 2,697 |

[首批清单](rl/698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc/loop-a401f5979415a44487af9cb3/0/schedule.json)和[结果](rl/698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc/loop-a401f5979415a44487af9cb3/0/summary.json)均为 SEARCH。历史示范来自 Shoal 的自对局。预训练图为 102、94、53、48、49，历史动作留出图为 50。开局对照用 60、61、62，接战课程为 93、94、95，分别在第 7、6、19 回合接手。94 同时用于示范和中盘训练。接手时清空模型记忆，之后完全由当前网络选指令，沿用引擎的残部规则。前缀不计入 PPO。随机组的三个共同开局复用同一份真实轨迹，不能算两份独立证据。

首批三组记录的自打时间分别为 42.4、48.1、181.9 秒，预训练另计。截至[第四批](rl/698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc/loop-a401f5979415a44487af9cb3/3/summary.json)，每组各跑 15 局。pure 的 11,158 条决策全部来自超时局，未能更新。scratch 有 2 局、warm 有 4 局分出胜负，各更新两批。两组各自的 6 局开局自打中，分出胜负的局数分别为 0 和 1。自打有胜者只表示采到了训练信号。计算量、示范经历和接手位置都可能影响结果。这轮没有等算力比较两种方法的最终上限，也没有测量大型教师。

[训练器](../../../scripts/mistvale_rl_fit.py)按物理席位切成 12 步窗口。策略和价值共享编码，PPO 用记录时的隐藏状态、实际抽样菜单、动作对数概率和终局胜负。对数概率与价值和 Node 对不上会中止。纯超时批次不更新，混合批次内超时回报为零。长局对梯度贡献更多。当前还有按对局均衡采样、保持跨窗记忆以及分开分析超时和战败的改进空间。

## 对战和候选筛选

三张训练域诊断图 84、85、86 各自换遍 2、3、4 个席位，其他席位固定 v13.12。每种方法共 9 局，均败。只对单个早期检查点和少数地图有意义。pure 首批没更新，沿用相同随机初始权重的实战结果。

| 玩家 | 对 v13.12 获胜 | 备注 |
| --- | ---: | --- |
| [随机初始](rl/45a439a05f92c31c920fc698b0e0b28f98649eeca19f3d41cfe912975b13b295/probe/40d0f40e0f3cd590463d2a79/check.json) | 0 / 9 | 不使用历史示范 |
| [仅预训练](rl/45a439a05f92c31c920fc698b0e0b28f98649eeca19f3d41cfe912975b13b295/probe/c7cabe9c8d80fc068be16f89/check.json) | 0 / 9 | 逐项贪心，54 次移动、22 次普通攻击 |
| [预训练后先选类别](rl/698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc/group-731d35538f6be5f4/c7cabe9c8d80fc068be16f89) | 0 / 9 | 308 次移动、38 次普通攻击 |
| [预训练后加学习筛选并先选类别](rl/698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc/ranked-428cc6b89f33b274/c7cabe9c8d80fc068be16f89) | 0 / 9 | 553 次移动、25 次普通攻击 |
| [中盘课程首轮 PPO](rl/698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc/loop-a401f5979415a44487af9cb3/0/rotation.json) | 0 / 9 | scratch |
| [预训练加中盘首轮 PPO](rl/698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc/loop-a401f5979415a44487af9cb3/0/rotation.json) | 0 / 9 | warm |

原抽样每种类别至少一个候选，再补至最多 48 个。每项减去同类个数的自然对数，防止大类占据全部概率。逐项贪心会让有大量目的地的移动类吃亏。[类别贪心](../../../scripts/mistvale-rl-group.mjs)先汇总同类概率再选类内最高。增加出手次数仍未赢下对照。

预训练期间为了计算示范损失，会把合法但抽样遗漏的目标补回菜单。在[这种条件下](rl/698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc/pre-3c92faae74a86ae14b3845316cc4a3b05c4fe793a9cf38436c93c52b6df43e68-numpy/check.json)，第 50 图动作命中率从 6.81% 升到 22.27%，但预测终局的 Brier 误差从 0.2514 升至 0.3086。这个动作指标不能代替自然采样下的表现。

[新筛选器](../../../scripts/mistvale_rl_propose.py)只用五张训练图的同类竞争样本，按动作类别拟合线性打分。[留出图实测](rl/698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc/proposal-a9c6812abe3ac068/recall-d757a2e40744d47b.json)两边行动前都看不到参考答案，保持各类名额相同。逐步回放教师走过的局面，对比参考动作进入菜单和最终被选中的比例。

| 第 50 图 | 分层随机 | 学习筛选 |
| --- | ---: | ---: |
| 全部参考动作入围 | 785 / 3,099 | 1,752 / 3,099 |
| 移动入围 | 111 / 1,099 | 685 / 1,099 |
| 经济入围 | 20 / 275 | 53 / 275 |
| 攻击入围 | 146 / 293 | 188 / 293 |
| 逐项贪心最终命中 | 298 / 3,099 | 312 / 3,099 |
| 类别贪心最终命中 | 258 / 3,099 | 274 / 3,099 |

新筛选器需要对完整菜单计算轻量评分。入围率提高了 31.2 个百分点，逐项贪心最终命中只增加约 0.45 个百分点，攻击命中甚至从 46 降至 25。下一步重点在动作优劣比较。由于增加了处理时间且尚无胜率增益，保留此实验，不替换自动训练中的抽样器。

## 一次会误导训练的高 Q

从第 93 张 SEARCH 图第 7 回合起点分叉，复用之前 209 条指令。该图也参加了拟合，实验只检查估值机制。双方都用 warm 的首轮 PPO 权重，每对使用相同的后续采样种子。先做 8 对，再扩到 32 对，均使用同一战斗随机流。对比的是两条指定的合法首步，之后可以自行再升级或进攻。

| 我方首步 | 标准规则 32 次 | 其中前 8 次 | 前 8 次改为主将阵亡后由我方网络继续指挥 |
| --- | ---: | ---: | ---: |
| 主将 1 攻击弓手 9，参数 `attack=1` | 19 胜 13 负 | 6 胜 2 负 | 0 胜 6 负 2 超时 |
| 消耗资源升级主将 1 | 7 胜 18 负 7 超时 | 1 胜 6 负 1 超时 | 0 胜 7 负 1 超时 |

[32 对归档](rl/698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc/q-01d4adab3da3-e81dbc78d16a/summary-32.json)中，仅攻击获胜 16 对，仅升级获胜 4 对，两边都赢 3 对，两边都没赢 9 对。按终局胜负定义，动作 Q 的样本估计为 0.594 和 0.219，差 37.5 个百分点。当前 V 头输出 0.146，它不直接预测指定动作的 Q。这一个局面的数值不能代表整个模型的校准情况。

攻击使主将生命从 13 降为 0，弓手从 16 降为 10。该图要求全歼，主将死亡后自动切换为[残部脚本](../../../scripts/mistvale-free-for-all.mjs)。直接进攻的 19 个胜局全部经历了接管，升级后 7 个胜局中也有 6 个经历了接管。因而这个 Q 包括脚本帮助。[控制方式对照](rl/698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc/q-01d4adab3da3-e81dbc78d16a/ablate-fa646d2813d1428e)只改我方主将死亡后的控制者，敌方和胜负规则不变。该诊断数据单独存放，不纳入训练或正式成绩。前 8 对的结果提示接管会显著影响结论，无法据此宣称任意地图上主将主动送死划算。

## 训练停滞与修正

- [原实验](../../../scripts/mistvale_rl_loop.py)按每批结果更换地图和接战回合，复试曾因策略变化而更换胜者的局面。纯开局组的选图独立于历史中盘的成败。这个循环能调整训练局面，还不能自行发明战术或保证持续提升。
- [父子策略复算](rl/698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc/loop-a401f5979415a44487af9cb3/0/trust-b10896140520c8a4.json)在每个训练窗口使用相同起始记忆和记录的所有候选，测量更新前后两个动作分布的 KL 散度。warm 训练期间的分批均值没有超过 0.035，更新结束后全批复算为 0.04342，超过参考值。
- [新分支](../../../scripts/mistvale_rl_guard.py)保留相同的首批数据、父模型、优化器状态和训练顺序，自动拒绝超限的检查点并以较小学习率重试。[实测记录](rl/698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc/guard-9d5b12aa235d8874f322/0/result.json)中，学习率从 0.0003 降至 0.00015 后，全批 KL 为 0.02667，允许继续训练。后续专门在击败主将即可获胜的图上训练，避免残部脚本代打。[第二批](rl/698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc/guard-9d5b12aa235d8874f322/1/result.json)有 2 局分出胜负、1 局超时，复算超限后再次减半学习率，KL 从 0.03756 降至 0.01874。若所有尝试都超限或全批超时，则保留父模型。KL 约束只限制一次更新偏离原策略的程度，不能代替胜率验收。
- 发布仍需冻结候选，在独立生成的随机地图上与最强对手换席对战。双人、三方、四方分别统计，超时纳入分母。迄今没有通过 70%、50%、40% 的目标，也没有进行人类对照。模型保存在实验目录，未发布，未蒸馏。

## 离线验证与复验

[离线打包](../../../scripts/mistvale-rl-browser.mjs)只打包策略库，需宿主提供引擎、保护视野和单独的权重。浏览器与 Node 对少数整数的自然对数存在末位舍入差异，打包时固定训练端使用的类别偏置表。使用真实 Chrome 158 禁网运行两图各两个连续决策，[首轮 PPO 校验凭证](rl/698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc/loop-a401f5979415a44487af9cb3/0/warm/browser/receipt-fbbe9d3b3a5c3d3bc99bd0933fa40106673340aa1053713df27a066a825b24ec.json)中编码、候选和指令一致，记忆和预测最大绝对误差 4.44×10⁻¹⁶。[降低学习率后的检查点](rl/698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc/guard-9d5b12aa235d8874f322/0/trial-1/browser/receipt-fcf99da99ffebc8481bdb2d60cfecba6eecf96454afd4ad8d390f6f57251d973.json)也通过了相同检查。未测整场延迟和大教师的浏览器性能。

在仓库根目录用 PowerShell 执行。原始数据已保留。迁移仅修复 Windows 管道退出，复核了每条采集轨迹，未改变权重或决策。下列命令查看已封存批次和运行测试。实测 Node 29 项通过，Python 18 项通过，4 项依赖可选的 PyTorch 环境，尚未运行。

```powershell
python -B scripts/mistvale_rl_monitor.py
python -B -m unittest discover -s tests -p 'test_mistvale_rl*.py'
$tests = Get-ChildItem tests/mistvale-rl-*.test.mjs | ForEach-Object FullName
node --import ./scripts/mistvale-evolution-input-cache.mjs --test --test-isolation=none $tests
```

当前原实验上限为 48 批，带全批变化检查的实验上限为 16 批。二者均用 CPU 和 NumPy，按批次落盘。相同实验通过文件锁避免重复写入。若需暂停，在[本轮目录](rl/698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc)创建空文件 `STOP`，运行中的对局会先结束。移走该文件后可按以下命令从归档继续。无须在运行中重复启动。

```powershell
python -B -u scripts/mistvale_rl_loop.py --through 48
python -B -u scripts/mistvale_rl_guard.py 16
```

如在全新环境重建实验，先用 [bootstrap](../../../scripts/mistvale_rl_worker.py) 的 `bootstrap` 参数生成历史数据和初始开局，再运行 [预训练](../../../scripts/mistvale_rl_pre.py) 与 [首次配对采集](../../../scripts/mistvale_rl_seed.py)。复验行动价值和接管影响可使用以下命令。命令会核验现有归档，缺失的记录才会补跑。

```powershell
$root = 'training/mistvale/evolution/rl/698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc'
$pre = (Get-Item "$root/pre-*/policy.json").FullName
$episode = (Get-Item "$root/first-*/warm/93/episode.json").FullName
$model = "$root/loop-a401f5979415a44487af9cb3/0/warm/policy.json"
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-rl-q.mjs $model $pre $episode $root 32
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-rl-ablate.mjs $model "$root/q-01d4adab3da3-e81dbc78d16a" 8
```
