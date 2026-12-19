# 雾河战记　RL 联赛训练：审查结论与运行手册

2026 年 12 月 19 日。本文写给在训练机上执行的操作者（人或 AI 代理）。只想跑实验的话，直接看「在训练机上怎么跑」和「要回传什么」。

**先说结论。** 原 RL 的网络和梯度没有算错，对 v13.12 一盘不胜的原因在训练设计。新流水线逐项修正了这些问题，但**目前没有任何真实训练结果**：审查在另一台机器上完成，那台机器只做核对，没有跑训练。下面两组实验要回答两个问题：以 v13.12 为起点做强化学习能否超过它；这个网络单独能把 v13.12 学到几成。

## 审查发现

| 问题 | 证据 | 新流水线的处理 |
| --- | --- | --- |
| 数据量太小 | 每次更新 3 局，全程 108 局。一局实际只要 0.5 到 30 秒 | 常驻 Node 进程并行对局，每次更新约 150 到 400 局、5 万到 12 万个决策 |
| 优势估计噪声大 | 用「终局胜负 − V」给每条指令打分，V 几乎是常数，没有 GAE | 按回合衰减的 GAE（每回合 λ=0.9），V 用伯努利损失，全批优势归一化，PPO 裁剪加 KL 早停和回退 |
| 训练对手与评测对手不同 | 只做自对弈，评测却是对 v13.12 | 每批混合自对弈、历史检查点和 v13.12 |
| 评测太小 | 3 张图 9 个席位。0/9 的 95% 上界仍有 30% | 留出 36 张 SEARCH 图共 108 个席位，给出 Wilson 区间，并与「v13.12 自己坐同一席位、同图、同骰子」逐席配对 |
| 候选指令把好棋挡在外面 | 一次决策的合法指令通常有几百到上千条，见过 3,278 条，网络每次只看到采样出的 48 条。v13.12 实际下的指令出现在候选里的比例：48 条时 29% 到 36%（移动指令约 10%），128 条时 41% 到 49%，256 条时 55% 到 67%，512 条时 72% 到 85% | 候选上限可调，默认 128，最大 1024。带提示的模式保证 v13.12 的指令总在候选里 |
| 菜单表达不了 v13.12 的一部分买卖 | 菜单不允许在同一回合里买回刚卖出的资源（反过来也不行），每回合最多 24 笔买卖。第 36 图 v13.12 互打的一局里，2,112 条指令有 189 条是这样的买入，第 37、38 图一条也没有。把这些决策交给未训练的网络、其余全部照 v13.12 下，同一席位从 26 回合获胜变成 19 回合落败（单局观察） | 导师模式把 v13.12 的这类指令原样放进候选。封存的菜单文件没有改 |

旧实验存档的策略给 v13.12 实际指令的负对数似然为 3.5 到 5.2 nat，接近在候选里均匀乱选。

## 新流水线

只新增文件。没有修改任何已封存的脚本、归档目录和冻结的 Options 评测。所有输出写在 `training/mistvale/evolution/rl-league/`，该目录不进 git。

| 文件 | 作用 |
| --- | --- |
| [mistvale_rl_league.py](../../../scripts/mistvale_rl_league.py) | 编排：`preflight`、`train`、`eval`、`report`、`bundle` |
| [mistvale_rl_league_learn.py](../../../scripts/mistvale_rl_league_learn.py) | NumPy 学习器：GAE、PPO、模仿损失、信赖域 |
| [mistvale-rl-league-worker.mjs](../../../scripts/mistvale-rl-league-worker.mjs) | 常驻对局进程，一行 JSON 请求一局 |
| [mistvale-rl-league-policy.mjs](../../../scripts/mistvale-rl-league-policy.mjs) | 席位控制器：自己下、带 v13.12 提示下、旁听 v13.12 |
| [mistvale-rl-league-rollout.mjs](../../../scripts/mistvale-rl-league-rollout.mjs) | 二进制对局记录 |
| [test_mistvale_rl_league.py](../../../tests/test_mistvale_rl_league.py)、[mistvale-rl-league-rollout.test.mjs](../../../tests/mistvale-rl-league-rollout.test.mjs)、[mistvale-rl-league-toy-worker.mjs](../../../tests/mistvale-rl-league-toy-worker.mjs) | 测试，以及不依赖引擎的玩具对局进程 |

网络结构与原来相同：671 维局面、171 维指令、128 维隐藏状态、64 维指令投影。检查点仍是 `format: 1` 的 JSON。

两种带 v13.12 的模式：

- **导师**（`--mentor 0.05`）。每次决策前先问 v13.12 这一步下什么。这条指令总在候选里，公开先验给它 95% 的份额。未训练的网络因此从 v13.12 的棋力起步：取最可能指令时，对局与 v13.12 自己下的逐字节相同。强化学习只需要学什么时候不听、改下什么。网络多一个 129 个参数的输出 `T`，学习在每个局面给 v13.12 的建议加多少分，限制在 ±3。成品需要 v13.12 同时在场。v13.12 本来就随浏览器发布（`games/mistvale/v1312-policy.js`），网络约 12 万参数。
- **模仿**（`--hint 1 --bc 1`）。先验不加成，只把 v13.12 在学习者自己走到的局面上会下的指令记作标签。用来测量这个网络单独能把 v13.12 学到几成。

`--games` 是每轮对局数的上限。已完成的对局攒够 `--max_frames` 个决策后不再开新局，所以对局变长时一轮的耗时不会跟着涨。

## 做过和没做过的核对

做过，全部在审查用的 macOS 机器上：

- 玩具对局上的测试：Python 24 项、Node 5 项。包括梯度与有限差分逐项比对、断点续跑、失败和失联的对局进程、中途停止、一次更新分多块载入。
- 玩具对局上的整套训练，各 16 轮：纯强化学习把正确指令的比例从 25% 提到 86%。导师模式从 86% 起步升到 99%，超过顾问自己的 90%；第 0 轮取最可能指令时，18 个席位的对局全部与顾问的对局相同。
- 真实引擎，逐局核对，最低优先级：
  - 存档的两局参考对局逐指令重放一致：v13.12 互打一局，旧策略对 v13.12 一局。存档来自 Windows，重放在 macOS。
  - 旁听 v13.12 不改变对局。
  - 未训练的网络加导师先验、每步取最可能指令，在第 36、37、38 图的 6 个席位上重放出 v13.12 互打的对局。
  - Node 与 NumPy 在真实对局帧上算出的概率相差不到 1e-5，含带 `T` 的导师对局。
  - 默认三张图的 `preflight` 完整通过一次。之后又改了几处，改完用单张图重跑通过。

没做过：

- 真实引擎上的任何一轮训练。按要求留给训练机。`train` 在真实引擎上的第一次运行就是下面的冒烟步骤。
- Windows 上的任何运行。

## 在训练机上怎么跑

在仓库根目录用 PowerShell。带逗号的参数值必须加引号，否则 PowerShell 会把它拆开。

```powershell
$python = '.\.local-data\mistvale-rl\python\Scripts\python.exe'
$league = 'scripts/mistvale_rl_league.py'
$out = 'training/mistvale/evolution/rl-league'
```

开始前确认三件事：

- 归档已按 [HANDOFF](../HANDOFF.md) 恢复并通过校验。对局进程启动时要读 `evolution/` 下的 `contact`、`duties`、`encounters`、`pressure`、`sentinel`、`inlet/shoal-release`、`inlet-selfplay-bank` 和 `rl`。
- 如果冻结的 Options 评测正在这台机器上跑，两边会互相拖慢。先问用户谁优先。并行时用 `--workers` 只占空闲的核。不要往 Options 评测的目录写任何东西，也不要用它的对局做训练或选择。
- 训练要跑几个小时。用不会被会话超时杀掉的方式启动，比如单独的终端窗口。被中断了就原样重跑同一条命令，它会从上一个完整的轮次接着跑。

### 1. 测试，约 20 秒

```powershell
& $python -B -m unittest tests.test_mistvale_rl_league
```

```powershell
node --test tests/mistvale-rl-league-rollout.test.mjs
```

应看到 `Ran 24 tests` 加 `OK`，以及 `pass 5`、`fail 0`。这些测试不启动游戏引擎。有失败时记下完整输出，仍然继续做预检：预检通过就往下跑，预检也失败就停下回传。

### 2. 预检，约 2 到 5 分钟

```powershell
& $python -B $league preflight
```

最后一行应是 `preflight passed`。预检做四件事：重放存档对局；确认导师模式在第 36、37、38 图上从 v13.12 的棋起步；测各种模式的速度和内存；确认学习器与对局进程算出同样的概率。它还打印三行 `plan`，给出每组实验每轮该打多少局、预计采集多少秒。

任何一项 `FAIL` 都先停下，直接做第 6 步打包回传。

### 3. 冒烟，约 5 到 10 分钟

```powershell
& $python -B $league train --run smoke --iterations 2 --games 24 --warmup 1 --mentor 0.05 --entropy 0.002 --mix 'self=0.3,past=0.2,v1312=0.5' --eval_every 1 --eval_maps 0-5 --eval_greedy 2 --eval_rivals v1312
```

应依次看到 `eval 0`、`iter 1`、`eval 1`、`iter 2`、`eval 2`、`finished`。`eval 0` 那一行里，`vs v1312Greedy` 的胜局数应等于 `base`，后面是 `+0 -0` 和 `follows 1.000`。有出入时按「运行中看什么」末尾的规则处理。

### 4. 实验 M：导师加强化学习，主实验

```powershell
$plans = (Get-Content "$out/preflight/preflight.json" -Raw | ConvertFrom-Json).plans
$gamesM = ($plans | Where-Object arm -eq 'mentor').games
if (-not $gamesM) { $gamesM = 144 }
& $python -B $league train --run mentor-a --iterations 40 --games $gamesM --mentor 0.05 --cap 128 --entropy 0.002 --kl_stop 0.015 --kl_max 0.03 --warmup 3 --mix 'self=0.3,past=0.2,v1312=0.5' --eval_every 5 --eval_greedy 1 --eval_rivals v1312
```

前 3 轮只训练胜率预测，`signal False` 属正常。每 5 轮在留出图上评测 108 个席位。

按审查机的速度估计（10 核，最低优先级），每轮约 6 到 7 分钟：采集约 3 分钟，更新约 3 分钟。40 轮加评测约 5 小时。训练机上以预检 `plan` 行的 `collectSeconds` 为准。

`eval 10` 出现后，先做一次第 6 步，把包发回来。打包不影响训练，训练继续跑。

40 轮跑完后，再按训练时的抽样方式评一次：

```powershell
& $python -B $league eval --run mentor-a --eval_greedy 0 --eval_rivals v1312
```

### 5. 实验 D：纯模仿，诊断用

```powershell
$gamesD = ($plans | Where-Object arm -eq 'imitation').games
if (-not $gamesD) { $gamesD = 384 }
& $python -B $league train --run imitate-a --iterations 30 --games $gamesD --max_frames 120000 --hint 1 --bc 1 --cap 256 --warmup 30 --mix 'self=0.4,past=0.1,v1312=0.5' --eval_every 10 --eval_greedy 1 --eval_rivals v1312
```

`--warmup 30` 让 30 轮全部只做模仿和胜率预测，不做强化学习，所以 `signal` 一直是 `False`。学习者越像 v13.12，对局越长，估计每轮会从约 4 分钟涨到约 8 分钟，之后由 `--max_frames` 封顶。结束后再评一次不带提示的单独网络：

```powershell
& $python -B $league eval --run imitate-a --hint 0 --eval_greedy 2 --eval_rivals v1312
```

M 和 D 依次跑，不要同时跑。时间不够时只跑 M。

### 6. 打包回传

```powershell
& $python -B $league bundle --policies 1
```

打印出的 `feedback-日期-时间.zip` 就是要回传的文件，通常几 MB。运行中途也可以执行。

### 停止和续跑

```powershell
New-Item -ItemType File "$out/mentor-a/STOP"
```

当前这一轮结束后停下。续跑前删掉 `STOP`，再执行同一条 `train` 命令。选项已存在 `config.json` 里，只有 `--run` 和 `--iterations` 必须再给。直接关掉窗口或按 Ctrl+C 也可以，未完成的那一轮续跑时重做。

## 运行中看什么

```powershell
Get-Content "$out/mentor-a/train.log" -Tail 5 -Wait
```

每轮一行，每次评测一行。下面是格式示例，数字是编的：

```text
iter 7: past 29 win 11/45 (par 13.2) | self 43 | v1312 72 win 20/72 (par 22.5) | frames 118000+0 | explained 0.071 entropy 0.290 kl 0.0042 clip 0.031 nll 0.048 agree 1.000 follows 0.951 | accepted True signal True | collect 170 s fit 160 s
eval 5: vs v1312Greedy: 38/108 = 0.352 [0.268, 0.446] (2p 12/24 3p 13/36 4p 13/48) base 36 +5 -3 follows 0.991
```

两者之间还有进度行和 `update lr=…` 行，是采集和更新的细节。出现 `the budget of … frames was reached after … games` 表示这一轮攒够了决策、没有打满对局数，属正常。

| 读数 | 含义 | 正常情况 |
| --- | --- | --- |
| `win a/b (par c)` | 学习者在该类对局中的胜席数。`par` 是各席同样强时的期望 | 仅供参考，训练图上的胜率不算成绩 |
| `explained` | 胜率预测比「一律猜平均胜率」好多少，1 为全对 | 前几轮在 0 附近，10 轮内应明显大于 0 |
| `entropy` | 学习者决策的熵 | 导师模式起步估计在 0.3 到 0.4 |
| `kl`、`accepted` | 本轮更新的幅度，是否被接受 | `kl` 不超过 `--kl_max`，`accepted True` |
| `signal` | 本批是否做了策略更新。需要过了预热，并且同时有赢席和输席 | 实验 M 第 4 轮起为 `True` |
| `nll`、`agree` | v13.12 的指令在学习者那里的负对数似然，以及与学习者首选一致的比例 | 实验 D 的主要读数：`nll` 应下降，`agree` 应上升 |
| `follows` | 学习者实际采纳提示的比例 | 实验 M 起步约 0.95 |
| `vs v1312Greedy` | 留出图上每步取最可能的指令 | 实验 M 第 0 轮应等于 `base`，`+0 -0` |
| `vs v1312` | 留出图上按训练时的方式抽样出手 | 实验 M 会略低于 `Greedy` |
| `base`、`+`、`-` | v13.12 自己坐同样席位的胜局数，学习者多赢和丢掉的席位 | 要看的是 `+` 是否稳定超过 `-` |

阶段目标沿用 HANDOFF：双人 70%、三人 50%、四人 40%。v13.12 自己的水平约为 50%、33%、25%。

出现下列情况就停下并打包回传，不要自行调参：

- 预检有 `FAIL`。
- 实验 M 的 `eval 0` 里 `+` 与 `-` 合计超过 3 个席位。合计 1 到 3 个时继续跑，在说明里记下。
- 训练自己中止。超过 20% 的对局失败时会这样，原因在 `errors.jsonl` 和 `logs/worker-*.log`。
- 连续 5 轮 `accepted False`。
- 单轮超过 30 分钟，或内存、磁盘吃紧。

资源：默认开「核数 − 1」个对局进程，最多 16 个。审查机上每个进程占 0.3 到 1.0 GB，超过 3 GB 会自动换新。学习器另需 `--memory_gb`（默认 4）加约 2 GB。内存不到 24 GB 时用 `--workers 6 --memory_gb 2`。对局记录每轮更新后删除，估计实验 M 每轮约 0.6 GB，实验 D 后期约 1 到 2 GB。磁盘留 10 GB 以上。

## 要回传什么

1. 第 6 步的压缩包。里面有环境信息、代码指纹和改动、预检结果、每组实验的配置、逐轮指标、评测逐席结果、每局统计、日志尾部、报告和最新的网络。
2. 几句话的说明：
   - 跑了哪几步，各用了多久。
   - 哪条命令失败了，连同它的完整输出。
   - 机器的核数和内存，用了多少个 `--workers`，同时还有什么在跑。
   - 改过哪些代码，为什么。
   - 任何看着不对的地方。

操作者可以自行修正只跟环境有关的小问题，例如路径或编码，限于上表列出的新文件，改动要写进说明。不要修改已封存的脚本和归档目录。不要不加说明地改超参数。

## 结果怎么读

| 看到的现象 | 说明 | 下一步 |
| --- | --- | --- |
| M 的 `Greedy` 行 `+` 稳定多于 `-`，胜率高于 `base` | 强化学习找到了比 v13.12 好的走法 | 延长训练，加大评测图数，再写浏览器导出 |
| M 的 `follows` 升到接近 1，`Greedy` 行一直 `+0 -0` | 策略收敛回 v13.12，探索不够 | 提高 `--mentor`，或换探索方式 |
| M 的 `Greedy` 行 `-` 持续多于 `+` | 更新不稳，或熵把策略推离 v13.12 | 降学习率，调 `--entropy` |
| D 的 `agree` 升到较高水平 | 网络能表达 v13.12 的大部分决策 | 从模仿结果出发做不带导师的强化学习 |
| D 的 `agree` 很早停在低位 | 3×3 分区的粗特征不够用 | 先改特征和网络，再谈单独部署 |

## 已知限制

- 浏览器导出还没写。现有的 [mistvale-rl-browser.mjs](../../../scripts/mistvale-rl-browser.mjs) 只认识原来的网络。导师模式的成品还需要 Tempo 先验、v13.12 的提示和 `T`。等实验 M 有正面结果再做。
- 这里的评测是开发指标，用的是 SEARCH 图 0 到 35。训练不使用这些图，也不使用探针图 84 到 89。最终结论仍以冻结的独立评测为准。
- 108 个席位的区间约 ±9 个百分点，双人只有 24 个席位。要确认是否达到 70%、50%、40%，需要更多留出图。
- 模仿模式下，v13.12 的指令不在菜单里时，这一步没有标签。每局统计的 `hints.missed` 按指令种类记了次数。导师模式下这类指令记在 `hints.outside`。
- 菜单每回合有指令数上限。v13.12 某回合想下得更多时，带导师的席位会提前结束回合，计入 `forced`。第 36、37、38 图 v13.12 互打的对局里没有出现。
