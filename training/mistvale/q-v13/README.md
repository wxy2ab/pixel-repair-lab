# 雾河战记 V13 离线试验版 / Mistvale V13 offline preview

保留 V11、V12.4 的权重与原游戏战斗规则。V13 只在玩家选中后生效。游戏打开本地 HTML 即可推理，浏览器中没有训练依赖、外部权重请求或调试评分。大地图指挥沿用原有单层、33×25 或 41×31、两至四方、战略或经营模式的适用范围。小图用于训练。剧情战役与多层地图继续走原有指挥链。

V13 uses a tactical policy and value network, a strategic value network and a paired comparison ensemble. The offline game embeds all inference code and weights. Large map command is opt-in on single-layer 33×25 and 41×31 war and city maps. V12.4 remains separately selectable.

## 冻结后的结果 / Held-out results

在 216 张独立地图上换位对战 648 场。V13 每局只占一席。V12.4 的对照胜率取自同图、同种族、同席位的其他场次，各席独立决策。超时场次计入分母。胜率和差值各自四舍五入。

| 对局 | V13 获胜 | V13 胜率 | V12.4 同席胜率 | 差值及 95% 置信区间（百分点） | 超时 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 双人 | 81/144 | 56.3% | 39.6% | +16.7 [0.0, 33.3] | 6 |
| 三方 | 75/216 | 34.7% | 31.3% | +3.5 [−4.9, 11.6] | 6 |
| 四方 | 88/288 | 30.6% | 21.6% | +8.9 [2.3, 15.9] | 13 |
| 合计 | 244/648 | 37.7% | 28.8% | +8.8 [3.2, 14.2] | 25 |

全雾且每回合限一次操作和一次交易时，V13 胜 130/324，领先 13.1 个百分点。不限制操作时领先 29.9 个百分点。分项限次、每回合两次操作、云翼族三组分别落后 10.8、5.6、3.7 个百分点。三方、经营和未见过的规则组合仍有较大不确定性。分组用于诊断，样本有限，未做多重比较校正。开发集优势为 19.5 个百分点，不能据此推断其他地图上的表现。

The held-out comparison rotates V13 over every seat. Each matched baseline averages V12.4 outcomes in the same seat with the same faction on the same map. The strongest evidence of improvement is in four-way games and full fog with one town action and one trade. Three-way games, new limits and Skywings need further testing. The offline report is in `release/Mistvale-V13.html`.

## 模拟与三阶段战术训练

[模拟器基准](speed/README.md) 记录 14 局、15,706 条真实指令。Node 侧用内存加载钩子优化地表移动、属性缓存和候选过滤，原版 55.781 秒，加速版 31.627 秒，约 1.76 倍。每场都比对冻结回放的指令摘要和终局。速度受机器、并发和地图影响。设置环境变量 `MISTVALE_V13_FAST=0` 可以关闭。正式保留集直接使用原始引擎。

| 课程 | 尺寸 | 尝试局面 | 有多个候选的局面 | 候选动作 | 开发集贪心损失 | 开发集模型损失 |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 平地 | 7×6 | 18,000 | 18,000 | 108,000 | 12.99 | 6.06 |
| 复杂地形与装备 | 10×8 | 18,000 | 17,984 | 107,318 | 23.87 | 15.33 |
| 小队协同与训练 | 15×11 | 12,000 | 11,761 | 68,528 | 17.85 | 13.78 |

- `micro/*.jsonl.gz` 每行保存生成种子、双方种族和候选。候选依次为发动者 ID、目标 ID、落点 x 和 y、攻击序号、搜索收益乘 100 后四舍五入的整数、44 维输入。根据种子和课程能还原地形、队伍、装备、受伤状态和时段。数据文件以解压内容计算 SHA-256。
- 每个单位最多筛选六个目标，比较站定攻击、利用掩护和近距离射击。训练评估每局最多六个起手，用同一组独立随机流推演，第一课看对手应答，后两课增加友军接力。使用引擎交战结算函数 `M.fight`，只模拟交战和落点，不模拟整张图的经济、迷雾或行军事件。搜索深度和宽度都有限，标签是局部估计。
- 损失指同一局面搜索候选中最高收益与所选动作收益的平均差。收益按双方剩余生命、地形闪避、射程、经验和终局奖励估算，单位为内部评分。贪心按单次交战收益排序。这里的损失不能直接换算为胜率。
- 以地图种子尾数 7 留出开发局面。前期试验 `pilot/` 另存 32 维模型、源码快照和同一批局面的初版样本。该版小队损失为 18.39，加入接力、占位冲突和领主风险后降到 13.78。两版复用小地图，统计局面时只计一次。
- 最终网络为 44 → 32 → 16 → 2，输出短期收益和相对最优起手的分差。不同阶段以固定比例回放先前课程。有效候选合计 283,846，其中 255,400 用于拟合，余下用于开发验证。部署时，网络与命中、反击、击杀、暴露风险、领主安全和第二步兼容性共同决定攻击。

## 大地图、对照搜索与自我对弈

| 数据文件 | 完整对局 | 用途 |
| --- | ---: | --- |
| `macro/duel.jsonl`、`macro/multi.jsonl` | 504 | 168 张地图各比较三种行动方案，对手席位独立运行冻结 V12.4 |
| `macro/self.jsonl` | 360 | 270 局全席自我对弈，90 局加入 V12.4。每席独立探索，记录 25,777 个有领主的回合 |
| `macro/front-0.jsonl`、`macro/front-1.jsonl` | 810 | 同图分别比较要塞、商都、行军补给和集结出击的多种执行方式 |
| `macro/reserve-0.jsonl`、`macro/reserve-2.jsonl` | 918 | 306 张图逐图比较原方案和两种轮换守军方式 |
| [经济专项](economy/README.md)、[多方机动专项](siege/README-v13-siege.md) | 498 | 独立的候选策略开发对局，不计入上面 2,592 局 |

第一阶段的网络为 45 → 24 → 12 → 4。输入包括时限、城建限制、资源、当前和可移动后攻击范围内的威胁、近似有效生命、局部支援、敌方可见兵力、晋升比例、探索比例及领主状态。前三个输出是行动价值，第四个是局面价值。初始监督来自整局折扣回报。自我对弈阶段用冻结上轮网络的后继局面值与完整回报混合，重新训练时回放先前对照局。每 4 张自我对弈地图中 1 张引入 V12.4，其余各席用自有模型。探索率为 25%。记录包含公开特征、选择、回合、终局和整场命令流摘要。

第二阶段将上述 45 个输入和 4 个冻结输出送入三个独立初始化的 49 → 24 → 12 → 10 网络。针对同图同席的三条续局训练相对回报，屏蔽没有实际执行的分支。九个候选评分配合一个局面估计，使用平均值和较保守的下界选择。每个己方回合重算，回合内重新检查可见目标、补给、合法攻击和剩余预算。部分行为由规则约束。不限操作的领主战使用专项机动方案。全歼战由分组交叉验证选定留守方案，执行时用战术网络和局部搜索反击。部分指挥动作复用前代的移动、经营和收尾规则。

最后一层按地图进行六折比较。每图的三种选择始终位于同一折，候选分组有最小样本与改进门槛。`macro/reserve-fit.json` 保存各分组的训练内比较。306 个局面中原控制器胜 122 个，按胜利条件选出的组合交叉验证胜 135 个。分组也使用了这批数据选型，因此正式判断以来自另一批地图的结果为准。

## 复现 / Reproduction

在仓库根目录或解压后的训练包根目录，使用 Node 24.14.1。训练器使用 JavaScript、确定性初始化、ReLU、Huber 损失和 Adam 更新。已保存每个阶段的权重，可直接对已有数据重新拟合。保留随包初始文件，采样时会加载游戏脚本。以下命令默认只做一致性校验。用 `--write` 替换 `--verify` 会写入对应数据，建议在训练包副本中做新实验。参数 8 表示并行工作线程数，允许 1–16。

Run from the repository or extracted training kit using Node 24.14.1. The first command refits from saved data. The second rebuilds the main curriculum and compares its data and weights. The third replays the economic and siege trials. Use a separate copy with `--write` to record a new run. The arena is separate from fitting.

```sh
node scripts/run-mistvale-v13.mjs fit 8 --verify
node scripts/run-mistvale-v13.mjs curriculum 8 --verify
node scripts/run-mistvale-v13.mjs auxiliary 8 --verify
node scripts/benchmark-mistvale-v13.mjs --verify
node scripts/simulate-mistvale.mjs --super --v13 --suite random --mode city --victory eliminate --size 3 --sides 4 --fog all --town-actions 1 --town-trade 1 --verify --json
```

主课程按顺序采样、拟合和导出，脚本列出每批参数。单步可运行 `node scripts/sample-mistvale-v13.mjs self 360 8 --verify` 复验自我对弈，或 `node scripts/sample-mistvale-v13-reserve.mjs 3 66 8 --write` 在新的训练地图上生成另一批候选数据。不要把保留集加入重训。若已查看过本轮保留集，下一次模型选型应再留出新的地图区间。

## 独立评测 / Independent evaluation

`scripts/mistvale-v13-maps.mjs` 将正式评测、开发集和训练集分离。每 6 张图轮换六族和物理座次。每局只有一个席位使用 V13，其余各自使用 V12.4。两方、三方、四方都使用同一套热座规则和各自的视野、仓库、收入、城镇次数及出生阵容。全歼模式失去领主后，各方使用相同的残兵指挥，直至最后一兵阵亡。经营模式还要完成规定建筑和工程。正式集增加分项限次组合，以及全雾单次操作与六建筑目标组合。超时计入总局数。不同规模汇总时，按相同地图和相同席位对齐对手成绩。置信区间按地图整组重采样 4,000 次。

`arena/first/` 和 `arena/second/` 为调整过程中保留的首版和第二版开发结果，使用不同的控制器摘要。两批开发地图有重叠，不合并计分。`arena/dev-*` 用最终发布策略复跑开发集。`arena/test-*` 是冻结后独立运行的一次性评测。JSONL 记录配置、座次、行动摘要、终局和军队统计。完整的逐指令回放可由种子按需还原。将下方回放命令中两个数字换为相应记录的 `config.seed` 和 `seat + 1`。

```sh
node scripts/arena-mistvale-v13.mjs test duel 72 8 --verify
node scripts/arena-mistvale-v13.mjs test three 72 8 --verify
node scripts/arena-mistvale-v13.mjs test four 72 8 --verify
node scripts/arena-mistvale-v13.mjs replay test duel 513825403 1 --trace
node scripts/arena-mistvale-v13.mjs summary test --verify
node scripts/audit-mistvale-v13.mjs --verify
node scripts/report-mistvale-v13.mjs --verify
```

`node scripts/package-mistvale.mjs` 生成单文件游戏。在完整仓库中运行 `pwsh -NoProfile -File scripts/package-mistvale-v13.ps1 -VerifyTests`，可在保留旧版档案的同时更新两个压缩包。开发版浏览器测试另外需要仓库的 Playwright 环境。
