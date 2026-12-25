# 雾河战记　联赛第九轮：补上暮影的数值，训练一个挑开局的小网络

2026 年 12 月 26 日。写给训练机上的操作者（人或 AI 代理）。判定沿用[评测规则](../EVALUATION-RULES.md)。上一轮见[联赛第八轮](INLET-RL-LEAGUE-ROUND8.md)。

> **12 月 26 日补记，先看这条。** 写好这张运行单以后，网页对手模式又加了[行军与补给两条规则](../rival/README.md#行军与补给)，默认经营次数也改成每回合 3 次。本轮的对局配置只带 `even`，量的仍是旧规则。
>
> - **还没开跑：先不要跑**，等适配新规则的运行单。
> - **已经在跑：让它跑完**，跑完之前不要 `git pull`。结果照样能说明网络会不会挑开局，但胜率不能当作网页对手现在的强度。

## 这一轮做什么

第八轮留下两件事。一是种族差距比哪一轮 AI 改进都大，暮影亡灵最弱，主要因为它的通用兵和领主数值偏低。二是「深度推演」每次要推演 55 盘才定开局，等得久。

**这一轮先把暮影的数值补齐，再用推演的结果训练一个小网络，让它开局前就圈出值得推演的几条。** 要回答三个问题：

1. 数值补齐以后，各族的胜率差还剩多少。
2. 网络圈定开局、只推演 16 盘，能不能保住「深度推演」的强度。
3. 有网络帮忙，菜单就能加长。推演盘数不变，换上加长的菜单，能不能比「深度推演」更强。

操作者只做四步：拉代码、跑测试、跑预检、跑一条 `all`，然后把压缩包和几句说明发回来。`all` 用 8 个进程估计 25 小时，可以随时中断和续跑。**不用登记新图，也不用自己启动训练**，训练是 `all` 中间的一步，只用 CPU，几分钟就完。

### 改了什么数值

暮影亡灵与晨辉人族共用五种兵的编号和价钱，加上领主，基础生命和伤害却低一截。这套数值来自战役，在那里它是给玩家打的敌军。

对局里现在两边一样强：这五种兵和领主的生命、伤害、次数、治疗和移动都取晨辉人族的数值，名称、暴击、双防和昼夜加成仍是暮影自己的。战役和其他模式不变。对局配置里带 `even: true` 才生效，所以前几轮的记录用新代码仍能逐字重放。

规则变了，**这一轮的胜率不能和前八轮直接比**，v13.12 自己的基线也在这一轮重新量。

### 加长的菜单

「深度推演」平均从 15.5 条开局里挑。这一轮的菜单多了七条，平均 22.5 条，都是旧版 AI 或 v12 里的单一打法。它们下到第 11 回合，第 12 回合起由 v13.12 接手。

| 名字 | 是什么 |
| --- | --- |
| `old/v12d`、`old/v12b`、`old/v11` | 三个 v13 之前的 AI |
| `old/response` | v12 的三方打法，先争下身边的地盘再推进 |
| `old/isolation` | v12 的三方打法，等别人先打起来，把火力留给落单的部队 |
| `old/citadel` | v12 的四方打法，先攒两回合兵再出击 |
| `old/fork` | v12 的快速钳形进攻 |

审查机先用看过的图试过。城镇行动受限的三、四人局里，`old/v12d`、`old/response`、`old/isolation`、`old/fork` 在 56 个席位的真实对局中，平均比 v13.12 多赢 10.9 ± 6.5 个百分点，用的是旧数值。二人局和不限行动的局只推演过 4 个席位，多半不如 v13.12，要靠网络学会什么时候用。试过没用、已经去掉的有两类：路线与战略计划的组合，以及把进攻类路线放进限额局。

## 怎么量

`all` 依次做这几步：

| 步骤 | 做什么 |
| --- | --- |
| `races` | 2,880 张训练图，每席都是 v13.12，打完整局。有暮影的图用旧数值和新数值各打一次 |
| `collect` | 5,040 张训练图，每张取一个席位，从菜单里抽 16 条开局，用同一组骰子各推演 16 回合。每 16 个席位里约有一个用两组骰子，用来量推演本身的噪声 |
| `train` | 用这些推演训练网络。先在没见过的图上比较六种设置，再用最好的一种训练最终的网络，另外只用一半席位再训练一次，看多收数据还有没有用 |
| `think` | 288 张新图的 864 个席位，各用四种办法挑开局 |
| `games` | 这些开局打真实对局，每张图 6 组骰子 |

训练图是第 300 到 439 页，图 10800 到 15839。新图是确认图第 940 到 947 页，图 33840 到 34127，从没用过，二、三、四人图各 96 张。

每个席位有五种打法，对手都是 v13.12，图和骰子都相同：

| 名字 | 打法 | 每席推演盘数 |
| --- | --- | --- |
| `base` | v13.12 | 0 |
| `net` | 网络说哪条好就用哪条 | 0 |
| `quick` | 网络先留 8 条各推演 1 盘，留 4 条各加 1 盘，再留 2 条各加 2 盘 | 约 16 |
| `lean` | 网页现在的「深度推演」，不用网络，菜单也没有加长 | 约 55 |
| `deep` | 加长的菜单各推演 1 盘，再按网络和推演的综合分留 10、5、3 条往下推演 | 约 55 |

网络只看开局条件：人数、各族的席位、战争还是城镇、目标、迷雾、地图大小、资源多少、行动次序、城镇限额和工程。它不看种子，也不看骰子。网络的分数和推演的结果按噪声大小加权合并，推演得越多越听推演的。

四种办法共用推演：两种办法要同一盘时只打一次。真实对局的骰子没有被推演用过。

## 判读，开跑前定好

`report.md` 开头的表会直接给出三个读数。

| 读数 | 过线 | 没过线 |
| --- | --- | --- |
| `deep`，与 `lean` 比 | `PASS`：95% 区间下限大于 0，网页的「深度推演」换成它 | `FAIL`：「深度推演」不变 |
| `quick`，与 `lean` 比 | `PASS`：区间下限大于 −3 个百分点，网页中间那档「推演」换成它，盘数从约 40 减到 16 | `FAIL`：不能确定损失小于 3 个点，中间那档不变 |
| `net`，与 v13.12 比 | `PASS`：区间下限大于 0，网页不用等的「常规」档可以用网络挑开局 | `FAIL`：「常规」档不变 |

`WAIT` 表示打完的图还不到九成。

主要读数是 `deep`。三个读数各管网页的一档，线都在开跑前定好，不会从里面挑最好的一个，所以与评测规则第 7 条「一次只确认一个候选」不冲突。

−3 这条线是这样来的：第六轮里，「推演」比当时的「深度推演」低 3.3 个点。`quick` 只要不比「深度推演」低 3 个点，就不会比它要替换的那一档弱，盘数还不到一半。

三件事先说清楚，免得事后找理由：

- 两种推演选手之间的差，区间半宽估计 1.6 到 1.9 个点。`deep` 的真实收益是 2 个点时，过线的机会大约一半。所以没过线不等于没有好处。
- `quick` 估计比 `lean` 低 0.5 到 2 个点。它的目的是省时间，不是更强。
- 判断棋盘的价值网络没有见过数值补齐后的对局，可能低估暮影。报告里 `Fair` 那张表按种族列出推演答应的胜率和实际胜率，只供分析。

种族那张表不设线，只看补齐前后各族差多少。

## 新文件

没有改封存的脚本和归档目录，也没有改 `engine.js` 和 `units.js`，旧模型的审计会核对这两个文件的指纹。补齐数值的代码单独放在 `even-match.js`，第一场带 `even` 的对局开始时才生效。网页文件有改动，所以要续跑归档里的旧实验，仍按[交接文档](../HANDOFF.md)回到它们自己的提交。

| 文件 | 作用 |
| --- | --- |
| [even-match.js](../../../games/mistvale/even-match.js) | 对局里补齐暮影的数值，网页和对局进程用同一份 |
| [mistvale_rl_league_guide.py](../../../scripts/mistvale_rl_league_guide.py) | 全部命令：`preflight`、`races`、`collect`、`train`、`think`、`games`、`report`、`bundle`，以及依次跑完后七步的 `all` |
| [mistvale_rl_league_worth.py](../../../scripts/mistvale_rl_league_worth.py)、[mistvale-rl-league-worth.mjs](../../../scripts/mistvale-rl-league-worth.mjs) | 小网络的训练和读取，只用 `numpy`，不用 PyTorch |
| [mistvale-rl-league-guide-worker.mjs](../../../scripts/mistvale-rl-league-guide-worker.mjs) | 对局进程 |
| [mistvale-rl-league-choice.mjs](../../../scripts/mistvale-rl-league-choice.mjs) | 加了七条开局和网络引导的挑法 `guided` |
| [mistvale-rl-league-player-worker.mjs](../../../scripts/mistvale-rl-league-player-worker.mjs) | 认得新开局和 `even` 标记，`mistvale-rl-league-guess.mjs` 里也为标记改了一行。没有标记时与以前相同 |
| [test_mistvale_rl_league_guide.py](../../../tests/test_mistvale_rl_league_guide.py)、[mistvale-rl-league-guide.test.mjs](../../../tests/mistvale-rl-league-guide.test.mjs)、[mistvale-even-matches.json](../../../tests/fixtures/mistvale-even-matches.json) | 测试，和审查机用真引擎打的几盘样本 |

审查机做过的核对，都在 macOS 上，引擎用网页游戏里的那一份，对局进程就是上面这些文件，没有改动：

| 核对 | 结果 |
| --- | --- |
| 第八轮的记录，新进程重打一遍 | 12 类对局各取一个席位，`lean` 的整套推演和 6 局真实对局，指纹、胜负、回合和挑中的开局全部相同 |
| 对局里的新数值 | 16 张有暮影的图，用 `even` 标记，与直接把数值表换掉相比，整局和 8 回合推演逐条指令相同。没有暮影的图，带不带标记都一样 |
| 挑法 | JavaScript 和 Python 各写了一份，300 组随机情形里，挑中的开局和要求的推演全部相同 |
| 网络 | 同一个网络由 JavaScript 和 Python 各读一遍，1,199 个席位的分数最多相差千万分之五 |
| 训练图里的开局 | 同一类对局的菜单是固定的。按计划里的随机数，每一类的每条开局都会被抽到 163 次以上，网络不会遇到没见过的开局 |
| 预检 | 六项全部通过，用的是第八轮的真实记录 |
| 缩小的完整一轮 | 用第八轮已经看过的 3 张图，从 `races` 到 `bundle` 七步一次跑通，没有失败的项。9 个席位的选择与各自的推演相符，46 局真实对局与选择相符 |

没有核对的：完整的样本量，以及在新图上的任何对局。用时按第八轮的记录折算。

## 开始前

**在第八轮的那个工作目录里跑。** 预检要拿第八轮的记录核对新进程。

```powershell
$python = '.\.local-data\mistvale-rl\python\Scripts\python.exe'
$guide = 'scripts/mistvale_rl_league_guide.py'
$out = 'training/mistvale/evolution/rl-league'
```

- 把这个工作目录更新到最新的 `origin/main`，例如 `git pull --ff-only origin main`。拉取被本地改动挡住时，把报错和 `git status --short` 原样回传，不要用 `git stash`、`git checkout` 或 `git reset` 处理。
- 只在这个目录里拉取。同一台机器的其他检出可能还在跑旧任务，它们会核对游戏文件，代码一更新就会停。
- `$out/r8` 要在，里面的 `plan.json`、`maps.json`、`preflight.json`、`think.jsonl`、`games.jsonl` 和 `networks/all.json` 也要在。被清理掉的话，把第八轮最终的压缩包解压回 `$out/r8`。
- 不要登记任何新图。
- 不要同时跑其他联赛命令。磁盘留 1 GB。前几轮实测，8 个对局进程合计最多占 5.4 GB，单个超过 1.5 GB 时程序会自己换掉它。`train` 那一步只有一个 Python 进程，占用很小。
- 内存监控照旧：可提交内存的余量低于 1 GB 时停，回到 8 GB 以上并保持 10 分钟后再续跑。旧任务停不停由用户决定，操作者不要自行停。

### 1. 测试，约 3 分钟

```powershell
& $python -B -m unittest tests.test_mistvale_rl_league tests.test_mistvale_rl_league_schedule tests.test_mistvale_rl_league_playouts tests.test_mistvale_rl_league_player tests.test_mistvale_rl_league_replan tests.test_mistvale_rl_league_cast tests.test_mistvale_rl_league_guide
```

```powershell
node --test tests/mistvale-rl-league-rollout.test.mjs tests/mistvale-rl-league-features.test.mjs tests/mistvale-rl-league-playouts.test.mjs tests/mistvale-rl-league-player.test.mjs tests/mistvale-rl-league-replan.test.mjs tests/mistvale-rl-league-cast.test.mjs tests/mistvale-rl-league-guide.test.mjs
```

应看到 `Ran 130 tests` 加 `OK`，以及 `pass 45`、`fail 0`。有失败就停下，把完整输出回传。

### 2. 预检，约 6 到 10 分钟

```powershell
& $python -B $guide preflight
```

它核对六件事：第八轮的记录和网络在不在；训练图和新图是不是审查机算的那些、新图有没有人用过；新的对局进程能不能逐字重打第八轮的推演和对局；补齐数值的对局和七条新开局，打出来与审查机的样本是否相同；小网络能不能训练；一个缩小的完整流程能不能走通。最慢的几盘排在最前面，所以前几分钟只有零星的 `round 8 …/… games`，是正常的。

最后两行应是 `preflight passed` 和 `use 8 workers. A playout takes … times as long as in round 8.`。后一个数超过 1.5，说明机器比第八轮时忙，用时要按比例加。出现 `FAIL` 就停下，把 `$out/r9/log.txt` 回传。预检没过时 `all` 会拒绝开跑。

### 3. 正式跑

```powershell
& $python -B $guide all
```

用不会被会话超时杀掉的方式启动。

| 步骤 | 项数 | 8 个进程的用时 |
| --- | --- | --- |
| `races` | 4,302 局 | 估计 1.5 小时 |
| `collect` | 5,040 席，约 8.6 万盘推演 | 估计 10 小时 |
| `train` | 六种设置，再加最终的网络 | 估计 5 到 15 分钟 |
| `think` | 864 席，约 7 万盘推演 | 估计 8.5 小时 |
| `games` | 1,728 项，约 1.5 万局 | 估计 4.5 小时 |
| `report`、`bundle` | | 不到 1 分钟 |

中断后原样重跑同一条命令，已经打完的不会重打，最多丢掉每个进程手里的那一项。想限定时间就加 `--hours`：

```powershell
& $python -B $guide all --hours 8
```

8 小时后不再开新的项，还没轮到的步骤会写 `not started, the time is up`。以后不带 `--hours` 再跑一次，会接着打完并重新出报告。

`collect` 有一成以上的席位没有结果时，`train` 会说 `the network has to wait`，后面几步也跟着等，`all` 最后写 `finished with problems in: …`。先原样重跑一次 `all`，还是这样就打包回传。

## 跑的时候看什么

```powershell
Get-Content "$out/r9/log.txt" -Tail 5 -Wait
```

每打完一项多一行，形如：

```text
[02:14:51] collect 1570/5040, 0 failed, 3.1 h, about 6.9 h left
```

数字是编的。

**`train` 会打印六行 `train: {…} explains …% of the differences between the openings`。** 审查机估计最好的一行在 15% 到 25% 之间。六行都低于 5%，说明网络几乎没学到东西，照样往下跑，在回传时写明。

**过程中不要打开 `games.jsonl` 或提前跑 `report` 来决定停不停。** 看着结果决定加样本或停下，等于又在挑骰子。图数、骰子数、网络的设置和判定线都不要改。

**这 288 张新图的对局和推演永远不能拿来训练。** 训练图的可以。

出现下列情况就停下，做一次打包并回传：

- 预检有 `FAIL`。
- 日志里出现 `too many failures`，或 `rows hold other picks`、`rows hold other games`、`is not the network that this run has trained`。
- 内存或磁盘吃紧。

跑得比上表慢不用停，随时可以中断再续跑。

**有席位失败时不要自己停，也不要让监控脚本按 `failed` 的行数去停。** 每一项会自动再试一次，两次都不行就跳过，后面的照常打。失败太多时，程序会自己结束并打印 `too many failures`，只看这一行。

任何时候都可以单独打包，不影响正在跑的命令：

```powershell
& $python -B $guide bundle
```

## 要回传什么

1. 压缩包，`all` 最后一步会打印路径，形如 `$out/r9/round9-r9-日期-时间.zip`，估计 5 到 10 MB。里面有计划、训练图和新图的记录、全部推演、每一局的结果、训练好的网络、报告、日志、环境信息和代码改动。
2. 几句话的说明：
   - `report.md` 的全文。
   - 预检最后两行，实际用了几个进程。
   - `races`、`collect`、`train`、`think`、`games` 各用了多久，中断过几次、原因是什么，同时还有什么在跑。
   - 日志里六行 `train: {…} explains …`，和 `train: done with …` 那一行。
   - 日志里所有带 `failed`、`FAILED` 或 `FAIL` 的行，但 `0 failed` 的不用。
   - 运行中内存的最高占用。
   - `git rev-parse HEAD` 和 `git status --short` 的输出。
   - 这一轮改过的代码。应该没有，有的话写明改了什么、从哪一步开始生效。
   - 任何看着不对的地方。

## 这一轮之后

三个读数各管网页的一档，互不影响，过线的换，没过线的不动。换档只需要把训练好的网络放进网页，它几百 KB，浏览器里算一次几毫秒。

种族那张表决定下一步先做什么。补齐以后暮影仍然明显垫底，就去查它的 AI 为什么用不好夜战。熔炉矮人在四人图上仍只赢一成左右，就去查它是不是追不上也跑不掉。

选手对真人有多强仍然没有量过。这要看网页里真人与「深度推演」的对局，那边已经会自动留底，可以一次导出。
