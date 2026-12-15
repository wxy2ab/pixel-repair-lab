# 雾河战记 V13.1 / Mistvale V13.1

本次继续使用首版 V13 的战术网络、候选攻击搜索和指挥组件。新训练的模型在这些组件上选择一套可持续多回合的方案。输入取自地图公开规则和己方种族，不使用地图编号、种子、对方仓库或隐藏单位。进入同一关的下一回合或重读存档仍可作出相同选择。战术执行会重新检查当前视野、行动力、位置与可用物资。无限制地图继续使用原版 V13。V12.4、V13 的模型保持独立。

V13.1 adds a learned choice of strategic plans to the frozen V13 tactical network, search and controllers. The model sees public game rules and the player's faction. Its choices persist through a save by design. Legal actions and target selection are recomputed as the battle changes. V12.4 and V13 remain independently selectable.

## 训练安排

正式评测使用与训练不重合的种子区间。下表是训练过程，每行的所有候选在同一张图的同一座位对战独立运行的 V12.4 对手。每张图也会用首版 V13 打一次，以区分地图难度与策略收益。

| 批次 | 训练地图 | 对战局数 | 比较重点 |
| --- | ---: | ---: | --- |
| 0 | 54 | 378 | 经济路线、成队晋升、两种出击时机 |
| 1 | 60 | 300 | 领主在回合结束前是否离开主堡、撤退距离 |
| 2 | 108 | 432 | 交易规模、产业建设与补员 |
| 3 | 63 | 252 | 领主战中积攒风行香后集中进攻 |
| 4 | 99 | 693 | 腾空主堡招募格、增兵和延后出击 |
| 5 | 72 | 504 | 海族和云翼族的法师、远程兵与护卫 |
| 6 | 150 | 600 | 在六族、三种参战人数下复测主要方案 |
| 7 | 72 | 504 | 改变迷雾和限额组合，交叉测试两族混编 |
| 8 | 126 | 504 | 六族变换单项操作限制、交易限制及迷雾 |
| 9 | 180 | 1,260 | 六族双人战略领主战，比较七种出兵和补给方案 |
| 合计 | 984 | 5,427 | 包含候选搜索、同席基准和最终拟合对照 |

此外保留了 [经营实验](economy/README.md) 的 270 局和 [空中与水域实验](air/README.md) 的 246 局。这两组共 180 张图用于开发候选，不进入最终权重拟合。各历史批次都有独立源文件快照。主训练文件 `league/*.jsonl` 保存生成参数、座次、方案、每回合观察、行动计数、终局和逐指令 SHA-256。每个 `turns` 元组依次为回合、金币、金币收入、在场兵力、晋升人数、可见敌人数量和控制器内部序号。完整战局可由游戏引擎和种子重建。

## 策略与选择模型

- `prior` 调用原版 V13。不限操作的地图沿用其经济和机动方案。
- `c5` 用商都和市场提高收入，集中部队接受荣光花环晋升，保留防守兵力后再出击。
- `e0` 在城镇操作有限时权衡建造和整批交易，优先把可变现的富余产出换成部队。招募仍须满足原有的领主位置、金币、兵种与格子要求。
- `a2` 优先建设要塞、训练远程兵、保护领主并收复被夺的本土产业。
- `x0` 至 `x3` 进一步比较海族和云翼族的兵种结构。物理弓对部分飞行单位有优势，雷云术士可以减少暴露在这类克制下的兵力。护卫比例取决于现有编队和招募价格。
- `d0`、`d1` 分别尝试提前和延后集结，成队使用风行香，优先攻击可见领主。双人战略领主战还比较原版补给路线 `p0` 和要塞齐射 `p1`。后者不提供内部序号，回合记录最后一项为 `null`。
- `s` 和部分 `f` 为试验分支。提前抢攻、定时撤退和单纯增加在场人数都未稳定提高胜率。

训练器按同地图、同座次做两两回报差回归。胜利奖励为 1，剩余生命和取胜速度最多额外贡献 0.06，超时仍在场给 0.09。没有实战记录的候选对不产生梯度。模型用带 L2 正则的最小二乘拟合各方案的整体倾向和条件修正。每个条件的取值各自编码，按地图分成六折选择使用的输入和正则强度。相同地图的所有对局在同一折。验证选型只统计有全部对应候选的地图，模型最后用所有可配对数据重新拟合。分组详情见 [fit.json](league/fit.json)。这轮没有重训底层网络。

同一人数和城镇限额下，若某方案与首版 V13 至少有 20 张同图对照，且净损失超过胜负变化场数平方根的 1.28 倍，该条件下选到此方案时自动回到首版 V13。这个经验阈值也在每折训练数据上重新计算。只有验证总胜场没有下降才保留这项保护。它无法保证每张图都不退步。

| 交叉验证选型 | 有完整对照的地图 | 首版 V13 | 新模型未加保护 | 新模型加保护 |
| --- | ---: | ---: | ---: | ---: |
| 人族、亡灵、精灵、矮人 | 247 | 133 | 147 | 152 |
| 海族、云翼族 | 144 | 26 | 66 | 66 |
| 限次双人战略领主战 | 180 | 67 | 102 | 100 |

交叉验证用于选型。前两组使用批次 0 到 8，保留保护规则。最后一组单独使用批次 9，选用未加保护的权重，只接管限次双人战略领主战。开发集复用相同的 54 张图，加入保护前为 82/162，之后为 81/162。初版开发输出与模型快照见 `arena/first/`。

### 首轮评测与补训

首轮 216 张图上，V13.1 赢 309/648，首版 V13 赢 262/648。分为双人 81/144、三方 99/216、四方 129/288。双人战略领主战只赢 27/72，对手赢 37 场，另有 8 场超时。首版 V13 在相同位置能赢 38 场。完整记录、首轮脚本、权重与离线战报保存在 [pilot](pilot/)。

这批图用于定位问题，此后归入开发数据。针对双人战略领主战另生成 180 张训练图，每张图分别试七套方案。单次操作与交易各限一次的 90 张图中，固定补给路线赢 50 场，延后集结赢 46 场。其余 90 张限次图中，前者赢 31 场，后者赢 48 场。拟合时考虑了种族、尺寸、富饶程度、迷雾和操作限制。补训前后的另两组权重保持一致。开发集复测为 84/162，三方和四方共 126 局的完整指令摘要均未改变。

批次 9 同图比较所有候选，操作上限为 1、2、3 时分别使用了 60/30、30/0、0/60 个先手/后手位置。这个相关性可能干扰模型对操作上限的判断。正式评测和追加检验均交换所有座位。正式评测中 1 次操作与 1 次交易的地图全部是全迷雾，因此另用 24 张新图交叉测试三档迷雾和三种限额。追加检验固定地形、阵营、出手顺序和资源配置，每种组合让 V13.1 先后手各打一次，对手始终为 V12.4。不同组合复用同一批地图，结果单独报告。

最终评测重新生成 216 张地图，种子从 7.1 亿至 7.4 亿之间抽取。地图参数独立重排，每一方都轮换首发位置。按地图做 4,000 次有放回抽样，同图的所有座位一起抽，分别保持两、三、四方地图数不变，据此估算 95% 区间。V12.4 的同席胜率是各座位在其他换位对局中由 V12.4 指挥时的平均胜率，每个座位只计一份权重。超时计入总局数，各方都不计胜。不合并首轮评测与本轮结果。

The model estimates matched differences in final returns with regularized least squares. Six-fold selection groups all trials of one map in the same fold. A regression check can fall back to V13 when a strategy loses ground in repeated comparisons at the same side count and town budget. The model keeps the original V13 controller for unrestricted maps.

## 独立评测 / Held-out results

两版各自对战 V12.4。每个新版本在每张图只控制一个座位，其余各方分别由 V12.4 独立控制。正式测试没有使用训练加速器。各项差值从未舍入的原始数值计算。

| 分组 | V13.1 胜场 | 首版 V13 胜场 | V12.4 同席胜率 | V13.1 领先 V12.4 的百分点及 95% 区间 |
| --- | ---: | ---: | ---: | ---: |
| 全体 | 315/648 | 240/648 | 22.4% | +26.3 [20.9, 31.7] |
| 双人 | 99/144 | 83/144 | 27.8% | +41.0 [25.0, 56.3] |
| 三方 | 88/216 | 73/216 | 26.6% | +14.1 [5.8, 22.5] |
| 四方 | 128/288 | 84/288 | 16.4% | +28.0 [20.8, 35.3] |
| 全雾且操作与交易各限 1 次 | 157/324 | 123/324 | 22.5% | +25.9 [17.6, 34.2] |
| 经营 | 142/300 | 113/300 | 19.3% | +28.0 [21.0, 34.9] |
| 全歼 | 140/300 | 118/300 | 20.2% | +26.5 [18.9, 34.5] |

V13.1 在 191 个位置保住旧版胜局，新赢 124 局，丢掉 49 局。净增 75 胜，配对差值为 +11.6 个百分点，95% 区间为 +7.4 至 +15.7。双人战略领主战新图中，V13.1 为 41 胜、30 负、1 超时，首版 V13 赢 33 局。新旧版本都在同一批 108 局无限制地图上取得 50 胜。

六族总体胜率都高于相同种族和座位的 V12.4。云翼族从 12/108 提高到 40/108，潮汐海族从 18/108 提高到 26/108。海族四方仅赢 6/48，三方全歼仅赢 3/20，后者领先 V12.4 的区间为 −10 至 +17.5 个百分点。超时从首版 V13 的 22 局增至 36 局，其中 35 局仍有多方军队在场，另 1 局已出局。平均招募量从 28.5 提高至 40.2，平均对局长度从 24.6 增至 26.9 回合。

### 双人战略领主战追加检验

表中为 V13.1 胜 / 负 / 超时。每格 24 张图换位共 48 局。分项限次组共 3 次操作，交易、训练、建造、制作各限 1 次。每次交易也消耗一次操作。

| 迷雾 | 1 操作 1 交易 | 2 操作 1 交易 | 分项限次 |
| --- | ---: | ---: | ---: |
| 全雾 | 28 / 20 / 0 | 27 / 17 / 4 | 34 / 14 / 0 |
| 局部 | 19 / 28 / 1 | 25 / 22 / 1 | 33 / 12 / 3 |
| 无雾 | 32 / 16 / 0 | 29 / 19 / 0 | 30 / 16 / 2 |

追加检验合计 257 胜、164 负、11 超时。先手 139/216，后手 118/216。局部迷雾下每回合只有一次操作时仍落后。该检验复用地形，不能把 432 局当成 432 张独立地图。

On 216 fresh maps, V13.1 won 315 of 648 seat rotations. V12.4 won 22.4% of the matched seats. V13.0 won 240 of 648 equivalent games against V12.4. Timeouts rose from 22 to 36. Tidekin multiplayer and partial-fog duels under a single action remain weaknesses. The extra 432 duels on 24 other boards are reported separately.

详见 [正式汇总](arena/test-summary.json)、[同席变动](arena/test-paired.json)、[终局分析](arena/test-diagnosis.json)、[双人追加检验](arena/duel-challenge.json) 和 [训练数据审计](audit.json)。

## 复现 / Reproduction

在仓库或解压的训练包根目录用 Node 24.14.1 运行。下列操作只验证已有内容。前两项分别复验本轮与前一轮的模型权重。主训练重放和早期试验重放需要较长时间。可将并行数 8 改成 1 到 16。新实验建议使用训练包副本，仅在要写入新数据或新权重时将主训练或拟合命令末尾改成 `--write`。

Run in the repository or the extracted training kit with Node 24.14.1. Verification is read-only. The first two commands refit the current and prior models respectively. Replaying every game takes longer. Use a separate copy to record new experiments.

```sh
node scripts/run-mistvale-v131.mjs fit 8 --verify
node scripts/run-mistvale-v13.mjs fit 8 --verify
node scripts/run-mistvale-v131.mjs league 8 --verify
node scripts/run-mistvale-v131.mjs explore 8 --verify
node scripts/simulate-mistvale.mjs --super --v131 --suite random --size 4 --mode city --victory eliminate --sides 3 --town-actions 1 --town-trade 1 --fog all --verify --json
```

第一组独立评测让 V13.1 指挥一席，其余每席使用 V12.4。第二组让首版 V13 在相同地图、相同阵容、相同座次替换 V13.1，其他条件不变。每张图轮换全部座位。各方各自行动，迷雾、背包、资源和限额独立。全歼模式失去领主后所有参赛者使用相同的残兵控制。正式评测关闭训练加速器。

```sh
node scripts/arena-mistvale-v131.mjs test duel 72 8 --verify
node scripts/arena-mistvale-v131.mjs test three 72 8 --verify
node scripts/arena-mistvale-v131.mjs test four 72 8 --verify
node scripts/arena-mistvale-v131.mjs test duel 72 8 --reference --verify
node scripts/arena-mistvale-v131.mjs test three 72 8 --reference --verify
node scripts/arena-mistvale-v131.mjs test four 72 8 --reference --verify
node scripts/arena-mistvale-v131.mjs summary test --reference --verify
node scripts/arena-mistvale-v131.mjs summary test --paired --verify
node scripts/arena-mistvale-v131.mjs replay test duel 711924129 1
node scripts/challenge-mistvale-v131.mjs summary --verify
node scripts/challenge-mistvale-v131.mjs play 8 --verify
node scripts/audit-mistvale-v131.mjs --verify
node scripts/diagnose-mistvale-v131.mjs --verify
node scripts/report-mistvale-v131.mjs --verify
```

如需复验开发集，用 `dev` 替换前三条的 `test`，把 72 改为 18。训练脚本不读取开发或正式竞技场结果。正式地图公布后，后续调参应重新划分新的留出地图。离线战报位于 `release/Mistvale-V13.1.html`。在完整仓库中使用 `node scripts/package-mistvale.mjs` 重新生成单文件游戏，再用 `pwsh -NoProfile -File scripts/package-mistvale-v13.ps1 -VerifyTests` 更新并校验两个压缩包。
