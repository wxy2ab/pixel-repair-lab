# V12.2 对 V11 ｜ Direct league

此目录保存限额单挑和多方自由混战的实际对局。打开 [离线战报](../../../release/Mistvale-V12.2.html) 可按阵营数、视野、玩法、胜利条件、限额、种族、出生位和赛果筛选。玩家端默认仍为 V11。

## 独立测试

| 对局 | 地图数 | V12.2 胜 / 平 / 负 | V12.2 胜率 | V11 每席胜率 | 胜率差 95% 区间（百分点） |
|---|---:|---:|---:|---:|---:|
| 2 方 · 全部 | 48 | 53 / 5 / 38 | 55.2% | 39.6% | 3.1 至 29.2 |
| 2 方 · 全雾 | 32 | 36 / 2 / 26 | 56.3% | 40.6% | 0 至 31.3 |
| 3 方 · 全部 | 24 | 29 / 9 / 34 | 40.3% | 23.6% | 4.9 至 27.8 |
| 3 方 · 全雾 | 20 | 25 / 8 / 27 | 41.7% | 22.5% | 6.7 至 31.7 |
| 3 方 · 1+1 | 12 | 15 / 7 / 14 | 41.7% | 19.4% | 8.3 至 34.7 |
| 3 方 · 经营 | 12 | 15 / 5 / 16 | 41.7% | 22.2% | -1.4 至 37.5 |
| 3 方 · 全歼 | 12 | 12 / 5 / 19 | 33.3% | 26.4% | -11.1 至 25 |
| 3 方 · 全雾 1+1 | 11 | 14 / 6 / 13 | 42.4% | 19.7% | 7.6 至 36.4 |
| 3 方 · 全雾经营 | 10 | 14 / 5 / 11 | 46.7% | 18.3% | 10 至 45 |
| 3 方 · 全雾全歼 | 10 | 11 / 4 / 15 | 36.7% | 25% | -6.7 至 30 |
| 3 方 · 经营与全歼 | 6 | 6 / 3 / 9 | 33.3% | 25% | -22.2 至 38.9 |
| 3 方 · 全雾 1+1 经营与全歼 | 3 | 4 / 2 / 3 | 44.4% | 16.7% | 16.7 至 50 |
| 4 方 · 全部 | 24 | 37 / 16 / 43 | 38.5% | 14.9% | 13.5 至 33.3 |
| 4 方 · 全雾 | 20 | 32 / 10 / 38 | 40% | 15.8% | 12.5 至 35.4 |
| 4 方 · 1+1 | 12 | 21 / 9 / 18 | 43.8% | 12.5% | 18.8 至 44.4 |
| 4 方 · 经营 | 12 | 20 / 7 / 21 | 41.7% | 14.6% | 13.9 至 41 |
| 4 方 · 全歼 | 12 | 20 / 9 / 19 | 41.7% | 13.2% | 16.7 至 41 |
| 4 方 · 全雾 1+1 | 10 | 18 / 8 / 14 | 45% | 11.7% | 20 至 47.5 |
| 4 方 · 全雾经营 | 10 | 17 / 3 / 20 | 42.5% | 16.7% | 10 至 42.5 |
| 4 方 · 全雾全歼 | 10 | 18 / 6 / 16 | 45% | 13.3% | 18.3 至 45 |
| 4 方 · 经营与全歼 | 6 | 10 / 4 / 10 | 41.7% | 13.9% | 9.7 至 48.6 |
| 4 方 · 全雾 1+1 经营与全歼 | 3 | 7 / 1 / 4 | 58.3% | 11.1% | 33.3 至 75 |

主测试中，三个对局规模的每席胜率都高于 V11，双人图全部为 1+1。经营和全歼分组各含背景条件不同的 12 张图。三方全歼的差值区间跨过零，不能断定有稳定优势。全雾、1+1、经营和全歼叠加的分组各只有三张图。单挑、三方和四方分别有 5、9、16 局平局，需要继续改善收尾能力。

每局只有一方使用 V12.2，其他席位都运行原版 `M.v11Turn`，保留搜索，互为敌人。每张地图轮换 V12.2 的全部出生位，种族和出生位置绑定，资源、起始兵力规则、规则限制和胜利条件一致。平局、超时不计胜。V11 每席胜率等于该组 V11 的胜场数除以 V11 总参赛席次。三方局每局算两个 V11 席次，四方局算三个。分组可能重叠，不能把百分比相加。区间来自按地图重采样的 5,000 次自助法估计。同一张地图内的换边局一起抽样。

### 同图历史回归

两批旧图保持原始席位和相同的 V11 对手。第一批 20 局从 11 胜 1 平 8 负提高到 15 胜 0 平 5 负。第二批 24 局从 9 胜 5 平 10 负提高到 17 胜 1 平 6 负。合计从 **20 胜 6 平 18 负提高到 32 胜 1 平 11 负**。这些旧图不计入新图表现。

### 补充测试 · 六个种族两两换边

主测试之后，使用同一份冻结权重补测 90 张新图。每对种族 6 张，每张轮换双方，各种族在每个版本下均指挥 30 局。所有对局均为 1+1，地图种子使用 `balanced-duels/v12b/` 加编号的哈希单独产生。包含 120 局全雾对战，其中 76 胜 6 平 38 负。下表两列都是该版本指挥行内种族时的战果，胜、平、负按顺序排列。

|种族|V12.2|V11|
|---|---:|---:|
|晨辉人族|26 / 3 / 1|15 / 2 / 13|
|暮影亡灵|21 / 2 / 7|9 / 1 / 20|
|苔林精灵|22 / 0 / 8|9 / 5 / 16|
|熔炉矮人|23 / 4 / 3|14 / 1 / 15|
|潮汐海族|6 / 0 / 24|3 / 0 / 27|
|云翼族|18 / 0 / 12|5 / 0 / 25|
|总计|116 / 9 / 55|55 / 9 / 116|

这些对局独立保存在 `balanced.json`，与主测试的 96 局双限额对战合计 169 胜 14 平 93 负。两批胜率有差异。海族在相同条件下虽有进步，绝对胜率仍很低。

## 实验方法

- 单挑使用 72 张训练图。每图 2 个席位、4 种打法，共 576 局，对手为 V11。地图目标为击败敌方领主，每回合只能操作一次、交易一次。一笔交易也占用一次操作。比较集结、齐射、夹击和补给远征。要塞线路先发展集市、学院、主城和木材商行，以每回合收入征兵。受到直接威胁时优先保护领主，出击时可以连续使用储备的风行香。
- 多方使用 24 张三方训练图和 24 张四方训练图，轮换所有席位，4 种打法共 672 局。比较要塞补给、早期拦截、提前投资工程和主动包围。根据目标处理建筑门槛、分回合购买材料、领主威胁和残余单位搜索。包含 1+1、2+1、3+2 和无限额地图。
- 每局从同一份初始状态分配不同席位的视野、物品、招募池、经济和阵营。所有操作由游戏引擎执行。对战适配器按相同规则结算所有阵营，在全歼模式下要击败最后一名士兵。失去领主后各方统一使用残军控制器，使用回合数保存在 `result.remnantTurns`。经营图还须满足指定建筑数与工程阶段。游戏本身的单人胜负规则保持不变。
- 以开局为状态、整套打法为动作，用真实终局收益拟合两个独立的 Q 函数。胜利得 1 分，按损失、回合和领主生命最多加 0.1 分。战败、被淘汰后其余阵营拖平为 −1，仍存活的平局为 −0.12。使用核岭回归，按整图做六折交叉验证选择距离权重与正则强度。同图各席与各打法从不跨折。模型仅读取公开地图参数、城堡间距离及己方可招兵种的统计属性。决定开局后，每条指令均根据当前战况重新检查。训练在 Node.js 中完成，浏览器本地推理，逐步战术仍由执行器负责。
- 训练种子从 101000000 和 101100000 开始，独立测试种子从 111000000 和 111100000 开始。两组包含六个种族和 33×25、41×31 两种地图。96 张测试图的 264 局均为一次性对战，无重试。主实验 216 张地图和补测 90 张地图均通过地形哈希去重。测试集中有 40 张全雾混战图。结果不外推至全部自制地图、不同引擎或人类玩家。
- 主训练和测试 JSONL 每行记录地图配置、席位、方案、输入、开局哈希、各席控制器调用次数、城镇与作战计数、终局和逐指令 SHA-256。JSON 席位从 0 开始。离线战报与复播命令从 1 开始。终局估值和内部指令不会在游戏的正常界面展示。

## 复现 ｜ Reproduce

在源码或解压后的训练包根目录使用 Node.js 24。下列命令使用 10 个工作线程，可在 1 至 16 之间选择。`--verify` 重算并比对现有输出。要生成数据则改用 `--write`。复训只需要两份训练集与元数据，可跳过采样。完整对战耗时较长。

```sh
node scripts/sample-mistvale-v12b.mjs 10 duel --verify
node scripts/sample-mistvale-v12b.mjs 10 melee --verify
node scripts/train-mistvale-v12b.mjs --verify
node scripts/evaluate-mistvale-v12b.mjs 10 duel --verify
node scripts/evaluate-mistvale-v12b.mjs 10 melee --verify
node scripts/regression-mistvale-v12b.mjs 10 --verify
node scripts/balanced-mistvale-v12b.mjs 10 --verify
node scripts/audit-mistvale-v12b.mjs --verify
node scripts/report-mistvale-v12b.mjs --verify
node scripts/replay-mistvale-v12b.mjs 111100000 1
node scripts/replay-mistvale-v12b.mjs 101000000 1 pincer --trace
node --test tests/mistvale-ffa.test.mjs tests/mistvale-fortress.test.mjs tests/mistvale-q-v12b.test.mjs tests/mistvale-q-v12b-report.test.mjs
```

The two policies fit the expected return of four opening plans each using matched games against unmodified V11 opponents. Each test map rotates one V12.2 army through every seat. The remaining V11 armies also fight each other. Win rates include every draw in the denominator. The report compares each version per participating seat, with absolute results for the lone challenger. Elimination requires defeating all surviving troops. After losing a lord, every army uses the same fallback controller. City games additionally require the specified construction and project goals.

The model uses public opening features and the player's recruitment pool. Six-fold tuning groups every seat and option on each training map together. Test maps are excluded from fitting. The bootstrap intervals resample whole maps. These results describe the tested map generator and opponents. They do not establish performance against human players or arbitrary custom maps.

Use Node.js 24 from the archive root. Run the commands above with `--verify` to compare against saved data or `--write` to regenerate. Workers can range from 1 to 16. The replay CLI uses the one-based seat shown in the dashboard. Add a plan name for training games. The optional `--trace` flag prints each command and the town action counts before it.
