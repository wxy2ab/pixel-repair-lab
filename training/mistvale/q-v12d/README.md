# 雾河战记 V12.4 · 多方指挥与双人回归

[双语离线战报](../../../release/Mistvale-V12.4.html) · [游戏设置](../../../games/mistvale/SUPER-AI.md) · [V12.3 历史报告](../q-v12c/README.md)

## 新图成绩

V12.4 和旧版分别在相同物理位置对阵独立 V11。旧版双人用 V12.2，混战用 V12.3。V11 每席取自轮换中由它指挥同一族、同一位置的所有席次。多人对局只有一个赢家，某场任意 V11 赢一次不代表所有 V11 席位都赢。

| 组别 | V12.4 胜 / 平 / 负 | V12.4 胜率 | 旧版胜局 | V11 同席胜率 | 相对旧版胜率差的 95% 区间 |
|---|---:|---:|---:|---:|---:|
| 海族三方全歼 | 21 / 6 / 29 | 37.5% | 8/56 | 7.1% | +5.4 至 +39.3 个百分点 |
| 海族四方 | 19 / 10 / 22 | 37.3% | 14/51 | 4.6% | −5.9 至 +23.5 个百分点 |
| 亡灵四方 | 17 / 9 / 28 | 31.5% | 15/54 | 5.6% | −13.0 至 +18.5 个百分点 |
| 三个目标组合并 | 57 / 25 / 79 | 35.4% | 37/161 | 5.6% | +3.6 至 +21.3 个百分点 |
| 双人合计 | 117 / 7 / 36 | 73.1% | 116/160 | 22.5% | −1.9 至 +3.1 个百分点 |
| 三方合计 | 112 / 16 / 88 | 51.9% | 99/216 | 20.4% | +1.4 至 +10.2 个百分点 |
| 四方合计 | 133 / 40 / 115 | 46.2% | 126/288 | 13.3% | −1.4 至 +6.3 个百分点 |

在三个目标组中，新取得 39 个旧版未赢的开局，也有 19 个原本能赢的开局转为未胜。第 12 回合结束前（含第 12 回合）出局的次数从 33 降到 13。三方全歼海族减少最明确。两个四方组的差值区间都包含零。结果反映这一批新图，无法证明在所有地图上胜率必然提高。

| 重点组合 | 全雾 | 限额 1 / 1 | 全雾且限额 1 / 1 | 经营 | 战略 |
|---|---:|---:|---:|---:|---:|
| 海族三方全歼 | 6 → 13 / 42 | 3 → 9 / 26 | 3 → 6 / 22 | 3 → 13 / 29 | 5 → 8 / 27 |
| 海族四方 | 12 → 16 / 39 | 7 → 11 / 27 | 6 → 9 / 21 | 8 → 13 / 26 | 6 → 6 / 25 |
| 亡灵四方 | 13 → 15 / 41 | 4 → 7 / 29 | 3 → 6 / 20 | 9 → 12 / 28 | 6 → 5 / 26 |

表格以“旧版胜局 → 新版胜局 / 场数”表示。各列可能重叠。海族四方限两次操作从 4/9 降至 3/9。亡灵四方击败领主从 8/28 升到 11/28，全歼从 7/26 降到 6/26。在四方专门排除海族的亡灵组为 4/16 → 3/16，安排海族和亡灵必定同场的一组为 9/32 → 12/32，其余为随机阵容。还要检验亡灵面对不同阵容时能否稳定把兵力优势换成胜局。

| 使用同族同席时的胜率，V12.4 / V11 | 双人 | 三方 | 四方 |
|---|---|---|---|
| 晨辉人族 | 83.3% / 41.7% | 61.3% / 40.3% | 79.1% / 34.1% |
| 暮影亡灵 | 79.2% / 16.7% | 52.8% / 13.9% | 31.5% / 5.6% |
| 苔林精灵 | 87.5% / 20.8% | 65.6% / 40.6% | 51.0% / 19.0% |
| 熔炉矮人 | 70.8% / 25.0% | 51.6% / 27.4% | 64.6% / 15.3% |
| 潮汐海族 | 55.0% / 2.5% | 37.1% / 6.5% | 37.3% / 4.6% |
| 云翼族 | 75.0% / 41.7% | 58.3% / 4.2% | 16.3% / 3.9% |

同席比较按挑战者轮换后实际指挥的军队统计。例如双人海族 40 局中，V12.4 赢 22 局，对面其他种族 V11 赢 18 局。轮换后由 V11 指挥海族时，它只赢 1/40。两组条件不同。同席优势不能理解为海族能赢下 97.5% 的对局。四方样本包含较多海族和亡灵，难度构成与 V12.3 旧图也不同。不要直接跨报告比较总体胜率。所有评测均为同一地图生成器的未见种子，不能外推到手工战役、不同生成器或人类对手。

## 典型对局

这些例子都来自全雾且限额 1 / 1 的评测开局。每组选取一个改进和一个退步案例。以下数据直接来自 `baseline.jsonl`、`test.jsonl`，不参与训练或选型。

| 种族与目标 | 种子 | 席位 | 原版 V12.3 → V12.4 |
|---|---:|---:|---|
| 海族三方经营全歼 | 324768849 | 1 | 第 33 回合出局 → 第 32 回合胜利，阵亡从 81 降到 47 |
| 海族三方战略全歼 | 324579172 | 1 | 第 31 回合胜利 → 第 52 回合仍未全歼，阵亡从 41 增到 100 |
| 海族四方经营全歼 | 320640966 | 2 | 第 12 回合出局 → 第 31 回合胜利 |
| 海族四方战略全歼 | 323669181 | 1 | 第 30 回合胜利 → 第 31 回合出局，整局超时 |
| 亡灵四方经营领主战 | 326198302 | 3 | 第 27 回合出局，整局超时 → 第 36 回合胜利 |
| 亡灵四方战略领主战 | 325488459 | 1 | 第 33 回合胜利 → 第 28 回合出局，整局超时 |

## 为什么双人退步

在 V12.3 的 160 个双人挑战席中，V12.2 有 117 胜，V12.3 有 113 胜。相同规则下，非海族合计胜局没有变化，海族从 28 胜降到 24 胜。复盘还包括上一轮补测的 80 张海族图。对两批共 29 组胜负变化重播了 58 局，并核对从开局到终局的全部指令摘要。记录见 `duel-diagnosis.json`。

不限额的海族全雾领主战是主要退步来源。13 个历史席位中，V12.2 有 12 胜，V12.3 有 5 胜。8 场由胜转负的旧版指挥在前六回合合计建设 160 次、交易 394 次，均在第 8 或 9 回合首次使用云海号角、同回合攻到敌方领主并取胜。新版纵队在前六回合只建设 59 次、交易 1 次。其中 6 场在落败前一直没用号角，交回合时手里还有 4 至 6 个。限一次操作时，过多交易会挤占建设，11 场由未胜转为获胜的纵队都在首次用号角的回合攻击到了领主。

新版只用历史训练记录 `train-duel`、`train-reserves`、`coast-train` 拟合双人策略。150 对相同席位按是否全雾和城镇操作次数分组，至少 15 个开局、净增至少 3 胜、胜局变化方向的单侧 90% Wilson 下界高于一半才允许切换。它是选择规则，不代表最终胜率的统计显著性。全雾限 1 和 2 次两组入选。训练席位从 85 胜增至 98 胜。其他所有双人场景沿用 V12.2。同图历史记录回测分别为 117/160 和 57/80。历史两批用于诊断，与新图成绩分开。

## 多人训练如何进行

- 海族三方全歼、海族四方、亡灵四方各取 72 个训练席。四方含两个目标种族同场及各自面对其他三族的对局。共 168 张新图、216 个目标席，每席 4 种完整策略直接对战 V11，合计 864 局。`core-multi` 保存 V12.3 与通用防守方案，`learn-sea` 和 `learn-dusk` 保存各自两种专用战术。
- 海族比较近城集结及外圈截击。弩手根据实有金币补员，前排留出招募空间。亡灵比较射手与戟卫保护近城、夜枭集中推进。兵力薄弱时会考虑昼夜。未调整单位、价格、地形和 V11 权重。
- 训练单位是一种指挥方案的一整局。每个候选在同一张图、同一对手、同一出生位置上获得一份终局回报。胜局基础分 1，加上存活、低损和速度奖励，最多 0.13。战败或已出局为 −1，超时仍存活为 −0.42。按地图分六折，比较固定方案和按一至两个公开开局条件分组的方案。样本不足的组回到总体均值，其余组对样本均值做收缩。验证结果接近时优先选择较少的条件。交叉验证或全量拟合胜局低于 V12.3 时保留原策略。每回合仍依据已探索地图、可见敌人和本方资源执行具体命令。
- 其他多人席位固定调用 V12.3。相同决策路径的 343 个席位在基线里标为 `reused:true`，没有多算一遍实战。双人独立运行 V12.2、V12.3、V12.4，三个目标组各自独立运行 V12.3 和 V12.4。对没有切换的独立对局核验指令摘要。
- 全部新图在确定模型前生成赛程，训练和评测使用不同的种子区间，并校验地形不重复。输入不含地图编号、种子、未探索的对手位置或隐藏资源。主评测为 80 张双人图、72 张三方图、72 张四方图，共 224 张，每个物理座位轮流由挑战者指挥，得到 664 个挑战席。其余座位独立运行 V11，彼此敌对。另取 100 张全雾双人专项图，双方座次和兵种不变，分别由 V12.2 和 V12.4 指挥海族，旧版不限额验证逐指令相等。
- 评测胜率分母包含平局。整局无人取胜时，即使某席已出局，战报也记为平局。训练回报会区分这种情况。全歼联赛中所有阵营失去领主后都用同一套残军控制器，经营地图还要完成建筑和工程目标。故事战役中领主死亡的玩家判负逻辑未改。对版本差异按整图抽样 3,000 次，描述 95% 区间，不将一张图上的多个轮换席位当成独立地图。

## 双人独立结果

| 组别 | V12.4 | V12.2 | V12.3 |
|---|---:|---:|---:|
| 主评测双人，80 张图轮换先后手 | 117/160 | 116/160 | 116/160 |
| 其中海族席位 | 22/40 | 21/40 | 18/40 |
| 其中不限额 | 25/26 | 25/26 | 21/26 |
| 其中城镇操作与交易各限一次 | 56/82 | 55/82 | 56/82 |

V12.4 直接对战 V11 是 117 胜 7 平 36 负，胜率 73.1%。V12.2 对照为 72.5%。同图同席从未胜到胜 3 局，反向 2 局，抽样波动足以影响结论。相对 V12.2，海族多胜 1 局，其他五族完全沿用旧指挥。相对 V12.3，部分种族的胜场仍有下降。双人经营或全歼的指挥没有变化，这两类没有计入双人领主战评测。

另做的 100 张独立地图均为全雾海族双人领主战，5 种对手各 20 张，先后手各半。限一次操作时 16/40 → 20/40，新赢 11 局、丢掉 7 局。限两次时 27/40 → 30/40，新赢 3 局。不限次时 19/20 → 19/20，逐条指令一致。两个版本每局其余席位均由 V11 指挥。专项共 69 胜 31 负，未并入主评测。

## 选型依据

| 训练组 | V12.3 | 通用备选 | 专用方案一 | 专用方案二 | 六折验证 |
|---|---:|---:|---:|---:|---:|
| 海族三方全歼 | 19 | 18 | 26 | 15 | 26 |
| 海族四方 | 15 | 17 | 20 | 11 | 18 |
| 亡灵四方 | 19 | 24 | 25 | 18 | 27 |

各行分母为 72。海族两个专用候选依次为近城守备、外圈截击，亡灵依次为近城射手与戟卫、集结夜枭。通用备选在三方加强射位选择，在四方采用先守后攻。海族三方全歼最终采用近城守备，海族四方根据是否经营和操作额度选方案，亡灵四方在经营图用先守后攻、战略图用射手与戟卫守备。夜枭方案在少量开发旧图中表现较好，扩大训练样本后未入选。验证折用于选型，和独立地图的最终结果分开报告。

## 复现

用 Node.js 24.14.1 在解压后的训练包根目录运行。以下命令会从训练日志重新拟合、审计各席真实赛果和校验战报。完整重放需更长时间。

```sh
node scripts/train-mistvale-v12d.mjs --verify
node scripts/audit-mistvale-v12d.mjs --verify
node scripts/report-mistvale-v12d.mjs --verify
node --test tests/mistvale-q-v12d.test.mjs tests/mistvale-shoal.test.mjs tests/mistvale-dusk.test.mjs tests/mistvale-q-v12d-report.test.mjs
```

全量复跑用下列命令。`--verify` 比对已有文件，在另存的工作副本使用 `--write` 可生成新数据。线程数支持 1–16，结果按赛程排序。先生成权重再跑测试。压缩包保留历史训练数据，双人训练需要 V12.3 的三份训练记录。

```sh
node scripts/diagnose-mistvale-v12d.mjs 4 --verify
node scripts/league-mistvale-v12d.mjs core multi 8 --verify
node scripts/league-mistvale-v12d.mjs learn sea 8 --verify
node scripts/league-mistvale-v12d.mjs learn dusk 8 --verify
node scripts/train-mistvale-v12d.mjs --verify
node scripts/league-mistvale-v12d.mjs baseline duel 8 --verify
node scripts/league-mistvale-v12d.mjs baseline multi 8 --verify
node scripts/league-mistvale-v12d.mjs test duel 8 --verify
node scripts/league-mistvale-v12d.mjs test multi 8 --verify
node scripts/stress-mistvale-v12d.mjs 4 --verify
node scripts/audit-mistvale-v12d.mjs --verify
node scripts/report-mistvale-v12d.mjs --verify
```

单局复播按原始记录所在文件选择模式和策略名。席位从 1 开始，原始 JSONL 里的 `seat` 从 0 开始。加 `--trace` 打印指令。混战对照的复用记录用 `test` 和 `release` 重放。

```sh
node scripts/league-mistvale-v12d.mjs replay duel test 319480167 2 release
node scripts/league-mistvale-v12d.mjs replay multi baseline 324768849 1 prior
node scripts/league-mistvale-v12d.mjs replay multi test 324768849 1 release
node scripts/league-mistvale-v12d.mjs replay multi test 320640966 2 release
node scripts/league-mistvale-v12d.mjs replay multi test 326198302 3 release
```

## English summary

The V12.4 multiplayer selector trains on 864 complete games from 168 maps. Three separate groups cover three-way Tidekin elimination, four-way Tidekin and four-way Duskborn. Each group has 72 training seats and four matched plans per opening. Other multiplayer armies keep V12.3. The duel gate fits 150 historical training pairs. It admits the supply column only in full-fog Tidekin leader duels with one or two town actions. All other two-army matches use V12.2. Unit stats are the same for all players.

The main panel rotates all 664 seats of 224 new maps. Each challenger faces independent V11 opponents. For unchanged multiplayer seats, the same controller result is reused and labeled in the baseline. In elimination games the league applies the same remnant logic to every army after lord death. All seats count as drawn when a game has no winner. A separate 100-map stress panel excludes the training and main boards. The first command block verifies saved samples, the second replays the simulations. Use Node.js 24.14.1 and run from the training archive root.

On the 224-map panel, the 160 duel seats produced 117 wins, versus 116 for both V12.2 and V12.3. The separate stress panel produced 69 wins, versus 62 for V12.2. Tidekin three-way elimination improved from 8 to 21 wins out of 56. Four-way Tidekin improved from 14 to 19 out of 51, and Duskborn from 15 to 17 out of 54. Duskborn four-way elimination slipped from 7 to 6 out of 26. The four-way improvements and the duel delta have uncertainty intervals spanning zero. These results do not establish universal dominance over V11 or guarantee future wins.
