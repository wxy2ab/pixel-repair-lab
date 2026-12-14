# 雾河战记 V12.1 · 限额对战和多方指挥

在游戏内开启「大地图指挥」，点「V12.1 挑战者」。默认仍为 V11。只接管单层 33×25、41×31 随机战略或经营图。故事战役、解谜和跨层地图保持原有托管。浏览器推理不联网，存档只记录正常动作。

## 实战记录如何读

双人直接交手时，玩家方和对手方都拥有独立的资源、建筑、背包和迷雾。每张图用同一开局打两次，只交换控制器。同一张图的两局可能相关，不能把它当成两张独立地图。到时间仍未分出胜负计平。训练、旧图回归和未见图分开公布。

[双人逐局记录](duel.jsonl) 和 [分组报告](duel-report.json) 使用种子 95000000 至 95000059，共 60 图 120 局。每个预算组含 12 图，六族均有先后手，8 图为全迷雾。城镇限额包含交易，招兵不消耗该额度。

| 每回合城镇操作 / 交易 | 胜 | 平 | 负 | 无阵亡胜局 |
|---|---:|---:|---:|---:|
| 1 / 1 | 9 | 5 | 10 | 1 |
| 2 / 1 | 18 | 2 | 4 | 2 |
| 3 / 2 | 15 | 1 | 8 | 6 |
| 仅限交易 1 次 | 21 | 1 | 2 | 12 |
| 限额合计 | 63 | 9 | 24 | 21 |
| 均不限次 | 24 | 0 | 0 | 14 |

限额的 48 张图中，V12.1 两侧都获胜 19 张，两侧都落败 2 张。全迷雾限额局 42 胜、6 平、16 负。每回合只有一次城镇操作的组仍然胜负相近。胜率以全部场次为分母。

限额组按双方各自的实际回合统计，V12.1 每回合交易 0.16 次、制作 0.55 次，V11 分别为 0.50 和 0.20 次。V12.1 场均阵亡 8.50 名，V11 场均 12.24 名。交易按指令次数计，无论单次买卖的是一个还是五个单位。阵亡按实际死亡事件统计，全军因领主阵亡而退场不等于全部阵亡。

[旧图回归](previous.json) 重放上一版的 48 张限额图，逐一核对地图哈希。同一批对手 V11，旧 V12 为 40 胜 16 平 40 负，V12.1 为 69 胜 3 平 24 负。旧图仅作回归，新图成绩另外计算。

## 多方与任务验证

同一开局分别由 V12.1 和 V11 控制玩家方，对抗原版电脑。每版每图只算首战，超时计负。此处不能推断两个版本在混战中直接交手的胜率。大胜须同时满足回合消耗不超过 40%、己方阵亡不超过 1 名、领主生命剩余至少 75%。

[常规组逐局指令](wide.jsonl) 与 [分组报告](wide-report.json) 使用独立种子 98000000 至 98000095，关闭随机中立与边境机制。下表各行按不同维度分组，存在重叠。

| 场景 | V12.1 胜场 | V11 胜场 | V12.1 大胜 | V11 大胜 |
|---|---:|---:|---:|---:|
| 全部 | 91/96 | 92/96 | 10 | 9 |
| 两方经营或全歼 | 18/18 | 18/18 | 2 | 2 |
| 三方 | 33/36 | 34/36 | 7 | 6 |
| 四方 | 40/42 | 40/42 | 1 | 1 |
| 经营 | 45/48 | 45/48 | 6 | 5 |
| 全歼 | 46/48 | 46/48 | 4 | 4 |
| 全迷雾 | 68/72 | 69/72 | 5 | 5 |
| 有配额 | 67/72 | 68/72 | 3 | 2 |

全迷雾四方 32 图各胜 31 场。常规组 V12.1 有 4 场超时、1 场领主阵亡。种子 98000011 在每回合一次城镇操作和一次交易的三方图中，V11 胜出，V12.1 超时。

[附加极限组](frontier.json) 使用种子 99000000 至 99000047。都是全迷雾，开启随机中立与边境机制，每回合仅 1 次城镇操作、1 次交易。三方 V12.1 胜 23/24，V11 胜 24/24。四方 V12.1 胜 20/24，V11 胜 18/24。合计为 43/48 与 42/48，总阵亡为 708 与 876，大胜为 1 与 2。V12.1 伤亡较少，但用时更长。48 场总回合为 1213 与 1181。

两个面板合计，两个版本均胜 134/144，均有 11 场大胜。V12.1 的总阵亡从 V11 的 2128 降至 1955。未证明多方胜率领先。以上均为特定生成器、规模和规则上的结果，不代表所有随机图或剧情战役。

[首版开发记录](development/) 保留第一轮的三种打法、权重、采样脚本、模型拟合脚本、432 场训练记录、首测的评测脚本和战报。曾在种子 96000000 起的 96 张图上获胜 88 场，V11 为 92 场。种子 97000000 起的 48 张全迷雾极限图上，首版 44 胜，V11 为 39 胜。这些数据用于发现过早增援的风险，未混入新版独立测试。双人指挥器在两轮间没有改动。

## 训练和复现

- 双人限额组使用 [96 张训练图](budget.jsonl)，种子 88200000 至 88200095。每图各试四套方案，双方各一次，共 768 局完整对战。冻结的 V11 仍使用完整搜索，动作按原引擎结算。每行包含配置、开局哈希、席位、输入、方案、战果、操作计数和指令摘要。
- 四套方案分别侧重尽早制作风行香、领主跟队、从安全侧翼提前集结、建设市场和要塞持续补兵。每次行动都重新检查库存、剩余操作和视野。交易按批次消耗次数，开战前若主城受威胁则先考虑守护、治疗和击退来敌。
- [拟合记录](budget-fit.json) 使用完整对局的回报拟合四种方案的价值。胜利基础分为 1，另按速度、阵亡和领主生命加分，平局为 −0.15，失败为 −1。用地图距离、迷雾类型、资源和配额、己方兵种等 15 项公开特征做核岭回归。按开局分八折选择核权重和正则强度，同图的两席和所有方案始终在同一折。选型时为 126/192 胜，使用全量训练样本拟合后在训练数据上重选为 150/192 胜。两者都不能当作独立战绩。
- [多方与任务分支](wide/README.md) 有独立的数据、训练器和三套打法。双人战略击败领主且没有配额时，使用[上一版 V12](../q-v12/README.md) 的进攻模型。V11 及历史 V12 仍可单独运行。
- `v12x-policy.js` 负责选择分支。运行时不读训练文件、战报、地图种子或对手私有库存来选择策略。大地图沿用游戏的合法移动范围和公开起始要塞作为侦察目标。

在项目根目录或解压后的训练包根目录，使用 Node.js 24。以下命令重拟合权重并核对已保存的指令。评测的 `--audit` 回放原指令，`--verify` 重新运行双方决策并逐局比较。要重新生成数据，用 `--write` 替换 `--verify`。脚本按相对路径写入，建议在副本中操作。

```powershell
node scripts/train-mistvale-v12-budget.mjs --verify
node scripts/train-mistvale-v12-wide.mjs --verify
node scripts/evaluate-mistvale-v12x.mjs 8 duel --audit
node scripts/evaluate-mistvale-v12x.mjs 8 wide --audit
node scripts/report-mistvale-v12x.mjs --verify
node --test tests/mistvale-q-v12x.test.mjs tests/mistvale-q-v12-wide.test.mjs tests/mistvale-q-v12x-results.test.mjs
```

以下命令从头模拟训练与测试。前两项耗时较长。训练指令用于验证配对数据，可先运行再重拟合权重。

```powershell
node scripts/sample-mistvale-v12-budget.mjs 8 --verify
node scripts/sample-mistvale-v12-wide.mjs 8 --verify
node scripts/compare-mistvale-v12x.mjs 8 --verify
node scripts/evaluate-mistvale-v12x.mjs 8 duel --verify
node scripts/evaluate-mistvale-v12x.mjs 8 wide --verify
node scripts/frontier-mistvale-v12x.mjs 8 --verify
```

## English summary

Enable Large map command, then choose V12.1 Challenger. V11 remains the default. The challenge model covers single-layer large war and city expeditions. For restricted leader duels, it learns four opening values from 768 complete games against V11. On 48 fresh limited maps with both colors, it recorded 63 wins, 9 draws and 24 losses. The single-action group remained close. The unrestricted head retains the original V12 model. The three-option model for multiple armies, city missions and elimination is trained separately. Those tests compare first attempts against the original computer opponents on matched starts. Timeouts count as losses in those tests. The offline report allows filtering by objective, budget and fog. No result here measures the story campaigns or human play.
