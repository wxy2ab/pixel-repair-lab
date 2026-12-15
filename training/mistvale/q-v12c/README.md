# 雾河战记 V12.3 · 海族与三方全歼 / Tidekin and three-way elimination

[双语离线战报 / Offline report](../../../release/Mistvale-V12.3.html) · [使用说明 / Controls](../../../games/mistvale/SUPER-AI.md)

## 为什么调整珊瑚弩手

限额统一为每回合一次城镇操作、最多一次交易。交易也会占用那次操作。每个对照组 30 张图，每张图海族与对方换位，共打两局。五个对手种族各占 12 局。双边控制器相同，比较时固定种子、地图尺寸、资源档位和迷雾。

| 双方指挥 | 地形 | 原规则胜 / 平 / 负 | 新规则胜 / 平 / 负 | 从水面发起的普攻占比，原 → 新 |
|---|---|---|---|---|
| 同一夹击策略 | 原生 | 7 / 1 / 52 | 19 / 1 / 40 | 72/1732 → 103/2374 |
| 同一夹击策略 | 水域改平地 | 5 / 0 / 55 | 14 / 4 / 42 | 0 → 0 |
| 同一夹击策略 | 中段平地加水道 | 3 / 2 / 55 | 20 / 7 / 33 | 108/1740 → 215/2778 |
| V11 | 另 30 张原生图 | 5 / 8 / 47 | 9 / 18 / 33 | 49/2246 → 86/3334 |

夹击使用 `v12Fortress(s,2)`。原生图按阶段只降价时 10 胜，降价并加晋升射程时 16 胜。正式规则只改珊瑚弩手，所有玩家与 AI 公用。招募价 17 → 15 金，基础 7×3 → 8×3，物防 1% → 5%，潮线狙手射程 3 → 4。31 金开局可以一次买两名。保留水射陆的命中奖励、两栖移动和山地代价。用 V11 试过再加 5 点闪避和降低山地代价，仍为 9 胜，平局升至 27 局。早期试验在工作线程内切换方案时可能残留闪避字段，已改为逐项清除并完整重跑 240 局，表格只取重跑结果。

增设水道没有单独消除劣势。地形试验同时改变了双方通行条件，不能据此推断每个新增水格的价值。双方用同一指挥也可能有共同的战术盲点。V11 在新规则下依然少从水面出手，单独提高水面出手频率又可能错过集火领主的机会。调整只缓解了这些受限大图上的差距，其他地图和玩家水平上的平衡仍需观察。

## 训练与独立评测

- 在 176 张原生训练图上轮换 430 个挑战席，其他席各自运行原 V11。双人 110 张、三方全歼 48 张、其他多人 18 张，每个开局完整跑完所有候选。首批 980 + 720 + 198 局，再为海族的 50 个双人开局各补 3 局，首轮共 2,048 局。第二轮增加 400 局海族专项，总计 2,448 局、276 张训练图。海族实验另有 420 + 360 + 180 + 240 局，均不参与拟合。
- 每项候选是一整局的指挥策略。对局中的移动、交易和攻击仍由策略根据当前可见局势实时决定。选项模型估计终局回报。负局为 −1，未决局存活为 −0.25、已淘汰为 −1，胜局为 1，加快胜、保兵、领主存活分，最多另加 0.15。按地图分六折，所有席位和选项始终同折。只用训练折拟合先验和局部加权回报，验证胜局相差不超过一场时偏向特征更少的方案。单个分组也允许统一选择一种策略。
- 输入只取公开规则、己方兵种、初始城堡间距、经济和迷雾配置。没有地图编号、种子、对方隐蔽坐标或测试成绩。V12.2 在新规则下另跑完整配对组。选择旧策略的局必须与同席旧版逐指令摘要一致。训练、测试分别检查种子和地形摘要，无交叠。独立评测为同一生成器下的新地图，未覆盖故事战役、人工地图或人类对手。
- 每次一席挑战者，其余席均为相互敌对的 V11。对局适配器轮换物理席位。全歼战里领主死亡后，各席残军共用同一套指挥，经营战还须完成建筑和工程要求。玩家模式的领主阵亡判负逻辑保持原样。整局无人胜出计平，包括挑战者已出局时的超时，分母包含所有平局。按种族比较时只取该族席位。置信区间按整图有放回抽样 5,000 次，反映这一批图的波动。
- `shore-*.json` 保存平衡对照，`train-*.jsonl` 是训练记录，`fit.json` 记录验证折结果和摘要，`baseline.jsonl` 与 `test.jsonl` 分别是 V12.2 和 V12.3，`evaluation.json` 为分组分析。动作统计中的 `hire` 统计普通招兵，`water` 和 `shore` 分别为从水上普攻及从水上向非水域普攻，`screen` 为攻击瞬间有己方近战或重甲在相邻前格。均不作为实际伤害或胜因的直接证明。

## 战绩与读法

下表列出 V12.3 在同图轮换席位后的赛果。V11 按每席平均，V12.2 在同一规则下使用同一挑战席重赛。三方全歼包含在三方总计内。双人任务均为战略领主战。

| 组别 | 地图 | V12.3 胜 / 平 / 负 | 胜率 | V11 每席 | V12.2 | V12.3 相对 V12.2 的胜率差，95% 区间 |
|---|---:|---:|---:|---:|---:|---:|
| 双人 | 80 | 113 / 7 / 40 | 70.6% | 25.0% | 73.1% | −6.9 至 +1.9 个百分点 |
| 三方全歼 | 36 | 57 / 12 / 39 | 52.8% | 18.1% | 40.7% | +3.7 至 +20.4 个百分点 |
| 三方总计 | 42 | 69 / 14 / 43 | 54.8% | 17.1% | 41.3% | +5.6 至 +21.4 个百分点 |
| 四方 | 12 | 21 / 10 / 17 | 43.8% | 11.8% | 39.6% | −4.2 至 +12.5 个百分点 |

按相同种族席位统计，下表每格为 V12.3 / V11 胜率。海族双人首批 40 局中，V12.3 指挥海族对阵其他种族的 V11 为 24 胜、1 平、15 负。V11 在下表的海族胜率取自席位互换后由 V11 指挥海族的另 40 局。两种统计回答的问题不同。

| 种族 | 双人 | 三方全歼 | 四方 |
|---|---|---|---|
| 晨辉人族 | 87.5% / 45.8% | 66.7% / 36.1% | 100% / 37.5% |
| 暮影亡灵 | 66.7% / 20.8% | 27.8% / 0% | 12.5% / 4.2% |
| 苔林精灵 | 70.8% / 33.3% | 66.7% / 33.3% | 62.5% / 16.7% |
| 熔炉矮人 | 79.2% / 37.5% | 66.7% / 27.8% | 50% / 8.3% |
| 潮汐海族 | 60.0% / 10.0% | 22.2% / 11.1% | 12.5% / 0% |
| 云翼族 | 66.7% / 12.5% | 66.7% / 0% | 25.0% / 4.2% |

三方全歼用 V12.3 指挥比 V12.2 多拿下 20 场，也丢掉了 7 场原本能赢的对局。全雾 47/90 对 37/90，经营 31/54 对 25/54，双限额 1 / 1 时 30/54 对 20/54。平局从 22 降至 12。海族三方全歼仅 4/18，四方海族与亡灵各 1/8。四方每族只有 8 个挑战席，不能由个别胜局推断稳定优势。

### 拆分规则和指挥

`tidekin.json` 记录主评测中相同海族开局的两种规则和两版指挥。对手始终为 V11，所有席位同时切换规则。主评测之外补了 138 局旧规则对照。

| 海族挑战席 | 原规则 V12.2 | 原规则 V12.3 | 新规则 V12.2 | 新规则 V12.3 |
|---|---:|---:|---:|---:|
| 双人 | 15/40 | 16/40 | 28/40 | 24/40 |
| 三方全歼 | 1/18 | 0/18 | 1/18 | 4/18 |
| 其他混战 | 0/11 | 0/11 | 3/11 | 2/11 |

保持同一控制器，改规则让双人海族多赢 8 至 13 局。保持新规则，首批双人海族用新版指挥少赢 4 局。训练中的两种偏好抢水位和重甲的策略也只有 7/50 和 5/50，旧版为 30/50。水面射击和前排掩护增加并没有换来更多胜局。当前海族双人更重视招募成本、号角储备与出击时机。全雾时用补给纵队，其余场景沿用旧版。三方全歼按资源档位选择保守集结或加固据点。其余双人按限额决策，其他多人组的最终拟合均选择调整射位和应急补员。

### 单独复测海族双人

首批双人海族结果触发了第二轮训练，因此不再把这 40 个开局当作补训后的独立测试。保留 `pilot/` 的首版样本摘要、权重、拟合代码和结果。补训使用 100 张新图，每图比较 4 种策略，与原 50 个海族开局的同 4 种策略合并训练。分折验证取得 93/150，旧版为 85/150。门槛设为至少多赢 3 场。其余模型头不读补训样本。虽然参数改变，两版最终对主评测的 334 局指令摘要完全相同。首批退步仍然存在。

另用 80 张从未训练或选型的新图做最终复测，五个对手种族各 16 张，海族先后手各半。表中 V11 为海族对面的实际对手。新旧指挥各打一遍，不与主评测合并。

| 海族组别 | V12.2 胜局 | V12.3 胜局 | 旧版未赢、新版赢 | 旧版赢、新版未赢 |
|---|---:|---:|---:|---:|
| 全部 | 49/80 | 54/80 | 11 | 6 |
| 全迷雾 | 26/48 | 31/48 | 11 | 6 |
| 一次城镇操作、一次交易 | 19/40 | 26/40 | 9 | 2 |
| 全迷雾且双限额 1 / 1 | 8/23 | 15/23 | 9 | 2 |

新版 54 胜 1 平 25 负，旧版 49 胜 4 平 27 负。海族对人族、亡灵、精灵、矮人、云翼族分别赢了 9、12、10、11、12 局。对云翼族比旧版少赢 2 局。新图全雾但非 1 / 1 的一组从 18/25 降为 16/25。80 张图只净增 5 胜，仍有抽样波动，不能宣称在所有细分场景稳定领先。

## 复验 / Reproduction

Node.js 24.14.1。解压训练包并在根目录运行以下命令。常规核验从训练样本重新拟合并检查评测文件，不需要重跑全部对局。

```sh
node scripts/train-mistvale-v12c.mjs --verify
node scripts/audit-mistvale-v12c.mjs --verify
node scripts/report-mistvale-v12c.mjs --verify
node --test tests/mistvale-q-v12c.test.mjs tests/mistvale-v12-tide.test.mjs tests/mistvale-triad.test.mjs tests/mistvale-q-v12c-report.test.mjs
node scripts/league-mistvale-v12c.mjs replay duel train 162707261 1 standard
node scripts/league-mistvale-v12c.mjs replay triad test 190719676 1
node scripts/league-mistvale-v12c.mjs replay wide test 194862473 1
```

重跑所有对局可用以下命令。数字为工作线程数，支持 1 至 16。对现有文件用 `--verify` 比对输出。需要生成新记录时用 `--write`，建议先另存一份原始记录。先拟合，再评测。重播 `train` 的第一批样本需附策略名，`baseline` 和 `test` 只需池名、组名、种子和从 1 开始的席位，末尾可加 `--trace` 打印指令。补充训练组用 `sample-mistvale-v12c-reserves.mjs` 整组重播。

```sh
node scripts/shore-mistvale-v12c.mjs study 8 --verify
node scripts/shore-mistvale-v12c.mjs extra 8 --verify
node scripts/shore-mistvale-v12c.mjs transfer 8 --verify
node scripts/shore-mistvale-v12c.mjs mirror 8 --verify
node scripts/league-mistvale-v12c.mjs train duel 8 --verify
node scripts/league-mistvale-v12c.mjs train triad 8 --verify
node scripts/league-mistvale-v12c.mjs train wide 8 --verify
node scripts/sample-mistvale-v12c-reserves.mjs 8 --verify
node scripts/coast-mistvale-v12c.mjs train 8 --verify
node scripts/train-mistvale-v12c.mjs --verify
node scripts/league-mistvale-v12c.mjs baseline duel 8 --verify
node scripts/league-mistvale-v12c.mjs baseline triad 8 --verify
node scripts/league-mistvale-v12c.mjs baseline wide 8 --verify
node scripts/league-mistvale-v12c.mjs test duel 8 --verify
node scripts/league-mistvale-v12c.mjs test triad 8 --verify
node scripts/league-mistvale-v12c.mjs test wide 8 --verify
node scripts/compare-mistvale-v12c.mjs duel 8 --verify
node scripts/compare-mistvale-v12c.mjs triad 8 --verify
node scripts/compare-mistvale-v12c.mjs wide 8 --verify
node scripts/coast-mistvale-v12c.mjs test 8 --verify
node scripts/audit-mistvale-v12c.mjs --verify
node scripts/report-mistvale-v12c.mjs --verify
```

## English notes

Both sides use the same rules. The Reef Archer costs 15 gold, deals 8×3 damage, has 5% physical defense and can promote to a range-four Tidewatch. Mobility and evasion stay unchanged. The controlled study includes 1,200 matches. A preliminary mirror run could retain an evasion field across treatments and was discarded. The published mirror set contains the corrected 240 games.

Training uses 2,448 complete games on 276 generated maps across two stages. Each arm plays the same physical seat against independent V11 opponents. Six-fold cross-validation groups the alternatives and all seats of a board together. A regularized estimator of terminal return chooses the opening plan from public features. The tactical driver responds to visible contacts and available resources. Refit with the first command above. The longer block reruns the simulations and checks all records. Use `--write` on a separate copy to regenerate files. The replay command accepts the pool, split, seed, one-based seat and, for first-pass training, the plan name.

The evaluation rotates all 334 seats on 134 additional maps with V12.2 and V12.3 separately. V11's rate is per opposing seat. An unresolved game counts as a draw for every seat, including eliminated armies. When an army loses its lord in elimination games, the league uses a common fallback for its surviving units. City goals still apply. The matched legacy-rules rerun adds 138 games on the same 69 Tidekin seats. These tests measure transfer to new maps from the same generator. They do not establish human-level strength or performance on handcrafted campaigns.

On the first 40 Tidekin duels, V12.2 and V12.3 won 15 and 16 games with legacy stats and 28 and 24 with updated stats. This drop motivated the 400-game refinement. The V12.3 deployment still chose the same plans on the initial panel. On 80 fresh Tidekin maps, V12.3 won 54, drew once and lost 25. V12.2 won 49. In three-way elimination the challenger won 57/108 games, up from 44/108. Tidekin won only 4/18 of those elimination games. Results are mixed at faction and scenario level.
