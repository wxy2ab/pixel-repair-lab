# 雾河战记　联赛第八轮：换掉对手，看优势还剩多少

2026 年 12 月 25 日。写给训练机上的操作者（人或 AI 代理）。判定沿用[评测规则](../EVALUATION-RULES.md)。上一轮见[联赛第七轮](INLET-RL-LEAGUE-ROUND7.md)。

## 这一轮做什么

网页最强的一档「深度推演」比 v13.12 多赢 16.3 个百分点。可是到现在为止，真实对局里的对手都是 v13.12，它在推演里假定的对手也是 v13.12。真人不会照 v13.12 下，三四人局里的其他 AI 也会推演。

**这一轮把对手换成三种它没料到的，看优势还剩多少。同时试一个新版本：推演时给对手随机换打法，不再假定他们都是 v13.12。**

操作者只做四步：拉代码、跑测试、跑预检、跑一条 `all`，然后把压缩包和几句说明发回来。`all` 用 8 个进程估计 10 小时，可以随时中断和续跑。这一轮不训练网络，**也不用登记新图**。

## 怎么量

确认图第 935 到 939 页，也就是图 33660 到 33839，共 180 张，从没用过，二、三、四人图各 60 张。每张图的每个席位都参加，一共 540 席。每个席位有三种打法：

| 名字 | 打法 |
| --- | --- |
| `base` | v13.12 |
| `lean` | 网页现在的「深度推演」：每条开局推演 2 盘，留 6 条各再加 2 盘，再留 3 条各加 4 盘。推演里的对手都是 v13.12 |
| `mix` | 盘数和骰子都与 `lean` 相同。只是每组骰子下，给每个对手从同一份菜单里随机抽一条开局。同一组骰子下，所有开局面对的是同一批对手 |

真实对局里的对手有四种，席位事先都不知道是哪一种：

| 名字 | 对手 | 为什么要它 |
| --- | --- | --- |
| `plain` | v13.12 | 与前几轮一样，用作参照 |
| `thinkers` | 其他席位也用 `lean`，各打各挑出来的开局 | 网页三四人局里的 AI 就是这样 |
| `strangers` | 每个对手从菜单里随机抽一条开局，开局走完由 v13.12 接手 | 陌生的开局。`mix` 料到会有这一类 |
| `outsiders` | 每个对手从头到尾一种菜单上没有的风格：v13.12 每次选战略计划都选同一种，或者一直用旧版 AI v13、v13.2、v13.4 | 两种选手都没料到，最接近陌生人 |

每个席位的三种打法在四种对手下各打 3 盘，骰子相同，也没有被推演用过。两个席位要的是同一盘棋时只打一次。

## 判读，开跑前定好

`report.md` 开头的表会直接给出两个读数。

| 读数 | 过线 | 没过线 |
| --- | --- | --- |
| `mix`，后三种对手平均，`mix` 与 `lean` 比 | `PASS`：95% 区间下限大于 0，网页的推演改用 `mix` | `FAIL`：网页保持现状 |
| `holds`，后三种对手分开看，`lean` 与 v13.12 比 | `PASS`：三个区间的下限都大于 0，优势不是只对 v13.12 才有 | `FAIL`：至少有一种对手，看不出比 v13.12 强。报告的表会写明是哪一种 |

`WAIT` 表示打完的图还不到九成。对 `plain` 的结果不设线。报告还会给出每种对手下，`lean` 保住了多少对 v13.12 的优势，只供分析。

`mix` 那个读数的区间半宽估计 1.6 到 2.0 个点。真实收益是 2 个点时，过线的机会是五到七成；3 个点时超过八成。所以没过线不等于没有好处，只说明好处多半不大，不值得换。

## 新文件

没有改封存的脚本、归档目录和游戏引擎。

| 文件 | 作用 |
| --- | --- |
| [mistvale_rl_league_cast.py](../../../scripts/mistvale_rl_league_cast.py) | 全部命令：`preflight`、`think`、`games`、`report`、`bundle`，以及依次跑完后四步的 `all` |
| [mistvale-rl-league-cast-worker.mjs](../../../scripts/mistvale-rl-league-cast-worker.mjs) | 对局进程 |
| [mistvale-rl-league-cast-maps.mjs](../../../scripts/mistvale-rl-league-cast-maps.mjs) | 用归档的生成规则算出新图，不打对局 |
| [mistvale-rl-league-player-worker.mjs](../../../scripts/mistvale-rl-league-player-worker.mjs) | 第六轮的对局进程。现在可以给每个对手指定打法，不指定时与以前相同 |
| [mistvale-rl-league-choice.mjs](../../../scripts/mistvale-rl-league-choice.mjs) | 加了给对手抽开局的 `draw` |
| [test_mistvale_rl_league_cast.py](../../../tests/test_mistvale_rl_league_cast.py)、[mistvale-rl-league-cast.test.mjs](../../../tests/mistvale-rl-league-cast.test.mjs) | 测试。玩具对局进程与前几轮共用一个文件 |

**为什么不再登记。** 归档的登记程序会核对网页游戏的文件，网页一更新，它就拒绝登记。第七轮因此绕了一次远路。这一轮由驱动程序自己把图算出来，存进 `r8/maps.json`，再核对三件事：180 张图的指纹与审查机算的相同；第 920 和 934 页重算一遍，与图库里登记的逐条相同；新图没有出现在图库、旧评测和 `confirm.jsonl` 里。

审查机做过的核对，都在 macOS 上，引擎用网页游戏里的那一份，真实对局只用以前几轮看过的图：

| 核对 | 结果 |
| --- | --- |
| 第七轮的记录，新进程重打一遍 | 12 类对局各取一个席位，`lean` 的整套推演和两局真实对局，指纹、胜负、回合和挑中的开局全部相同 |
| 把对手指定成 v13.12 | 同样 12 个席位，推演逐盘相同。所以 `mix` 与 `lean` 的差别只来自对手的打法 |
| 七种菜单外的风格 | 在 12 类对局上各打一局，84 局都能打完。每种风格都有 9 局以上与对手是 v13.12 时不同 |
| 同一盘棋，从哪个席位打都一样 | 从不同席位的会话里打，或者像网页那样每席各开一个会话，71 局混合打法的真实对局逐条指令相同 |
| `mix` 的推演要花多少时间 | 22 张图上的 132 对推演，`mix` 用时是 `lean` 的 0.83 倍（95% 区间 0.73 到 0.97）。上面的用时按两者相同估计 |
| 新图 | 第 920 和 934 页在 macOS 上重算，72 张的规则与第七轮实际用的完全相同。地形要到训练机上，由预检与图库核对 |
| 走完整条流程，小样本 | 3 张第七轮用过的图，`all` 从推演、真实对局、报告到打包全部走通：18 次挑选、180 局，没有失败，复核 0 处不符。样本太小，胜负没有意义 |

没有核对的：540 席的完整样本量，以及在新图上的任何对局。用时按第七轮的记录折算。

## 开始前

**在第七轮的那个工作目录里跑。** 预检要拿第七轮的记录和已登记的图核对。

```powershell
$python = '.\.local-data\mistvale-rl\python\Scripts\python.exe'
$cast = 'scripts/mistvale_rl_league_cast.py'
$out = 'training/mistvale/evolution/rl-league'
```

- 把这个工作目录更新到最新的 `origin/main`，例如 `git pull --ff-only origin main`。拉取被本地改动挡住时，把报错和 `git status --short` 原样回传，不要用 `git stash`、`git checkout` 或 `git reset` 处理。
- 只在这个目录里拉取。同一台机器的其他检出可能还在跑旧任务，它们会核对游戏文件，代码一更新就会停。
- `$out/r7` 要在，里面的 `trial.jsonl`、`plan.json`、`preflight.json` 和 `networks/all.json` 也要在。被清理掉的话，把第七轮最终的压缩包解压回 `$out/r7`。
- 图库 `training/mistvale/evolution/inlet-selfplay-bank` 里要有第 920 和 934 页。
- **不要登记第 935 到 939 页。** 归档的登记程序和旧版本的副本这一轮都用不着。
- 不要同时跑其他联赛命令。磁盘留 1 GB。第七轮实测，8 个对局进程合计最多占 5.4 GB，单个最多 0.7 GB。这一轮应该差不多，单个超过 1.5 GB 时程序会自己换掉它。
- 内存监控照第七轮的做法：可提交内存的余量低于 1 GB 时停，回到 8 GB 以上并保持 10 分钟后再续跑。旧任务停不停由用户决定，操作者不要自行停。

### 1. 测试，约 3 分钟

```powershell
& $python -B -m unittest tests.test_mistvale_rl_league tests.test_mistvale_rl_league_schedule tests.test_mistvale_rl_league_playouts tests.test_mistvale_rl_league_player tests.test_mistvale_rl_league_replan tests.test_mistvale_rl_league_cast
```

```powershell
node --test tests/mistvale-rl-league-rollout.test.mjs tests/mistvale-rl-league-features.test.mjs tests/mistvale-rl-league-playouts.test.mjs tests/mistvale-rl-league-player.test.mjs tests/mistvale-rl-league-replan.test.mjs tests/mistvale-rl-league-cast.test.mjs
```

应看到 `Ran 117 tests` 加 `OK`，以及 `pass 38`、`fail 0`。有失败就停下，把完整输出回传。

### 2. 预检，约 6 到 10 分钟

```powershell
& $python -B $cast preflight
```

它核对六件事：第七轮的记录和网络在不在；新图是不是审查机算的那一批、有没有人用过；新的对局进程能不能逐字重打第七轮的推演和对局；把对手指定成 v13.12 时，推演是否一字不差；七种菜单外的风格在每一类对局上能不能开打；一个缩小的完整流程能不能走通。最慢的几盘排在最前面，所以前几分钟只有零星的 `round 7 …/132 games`，是正常的。

最后两行应是 `preflight passed` 和 `use 8 workers. A game takes … times as long as in round 7.`。后一个数超过 1.5，说明机器比第七轮时忙，用时要按比例加。出现 `FAIL` 就停下，把 `$out/r8/log.txt` 回传。预检没过时 `all` 会拒绝开跑。

### 3. 正式跑

```powershell
& $python -B $cast all
```

用不会被会话超时杀掉的方式启动。它依次做四步：

| 步骤 | 做什么 | 8 个进程的用时 |
| --- | --- | --- |
| `think` | 540 个席位各用两种方式推演，挑开局，共 1,080 项 | 估计 5.5 小时 |
| `games` | 180 张图各用 3 组骰子打真实对局，共 540 项，约 1.5 万局 | 估计 4.5 小时 |
| `report` | 出报告 | 不到 1 分钟 |
| `bundle` | 打包 | 不到 1 分钟 |

中断后原样重跑同一条命令，已经打完的不会重打，最多丢掉每个进程手里的那一项。想限定时间就加 `--hours`：

```powershell
& $python -B $cast all --hours 8
```

8 小时后不再开新的项。以后不带 `--hours` 再跑一次，会接着打完并重新出报告。`think` 没全部打完时，`report` 里还没有对局结果，这是正常的。

## 跑的时候看什么

```powershell
Get-Content "$out/r8/log.txt" -Tail 5 -Wait
```

每打完一项多一行，形如：

```text
[02:14:51] think 157/1080, 0 failed, 0.8 h, about 4.7 h left
```

数字是编的。`think` 的一项平均要一个进程算 2.5 分钟，`games` 的一项平均 4 分钟，最慢的都要 20 分钟左右。

**过程中不要打开 `games.jsonl` 或提前跑 `report` 来决定停不停。** 看着结果决定加样本或停下，等于又在挑骰子。图数、骰子数和判定线都不要改。

**这 180 张新图的对局和推演永远不能拿来训练。**

出现下列情况就停下，做一次打包并回传：

- 预检有 `FAIL`。
- 日志里出现 `too many failures`，或 `rows hold other picks`、`rows hold other games`。
- 内存或磁盘吃紧。

跑得比上表慢不用停，随时可以中断再续跑。

**有席位失败时不要自己停，也不要让监控脚本按 `failed` 的行数去停。** 每一项会自动再试一次，两次都不行就跳过，那张图不计入结果，后面的照常打。失败太多时，程序会自己结束并打印 `too many failures`，只看这一行。

任何时候都可以单独打包，不影响正在跑的命令：

```powershell
& $python -B $cast bundle
```

## 要回传什么

1. 压缩包，`all` 最后一步会打印路径，形如 `$out/r8/round8-r8-日期-时间.zip`，估计 1 到 2 MB。里面有计划、180 张图的记录、每个席位的推演、每一局的结果、网络、报告、日志、环境信息和代码改动。
2. 几句话的说明：
   - `report.md` 的全文。
   - 预检最后两行，实际用了几个进程。
   - `think` 和 `games` 各用了多久，中断过几次、原因是什么，同时还有什么在跑。
   - 日志里所有带 `failed`、`FAILED` 或 `FAIL` 的行，但 `0 failed` 的不用。
   - 运行中内存的最高占用。
   - `git rev-parse HEAD` 和 `git status --short` 的输出。
   - 这一轮改过的代码。应该没有，有的话写明改了什么、从哪一步开始生效。
   - 任何看着不对的地方。

## 这一轮之后

| `mix` | `holds` | 下一步 |
| --- | --- | --- |
| `PASS` | `PASS` | 网页的推演改用 `mix`。蒸馏也以它为老师 |
| `FAIL` | `PASS` | 网页不变，以 `lean` 为老师开始蒸馏 |
| 都行 | `FAIL` | 先弄清输给哪种对手、为什么，再定蒸馏什么 |

蒸馏的目标是让浏览器不推演也能挑出差不多好的开局，把等待从十几秒降到几乎没有。训练数据要在训练图上另外生成，不能用这一轮的确认图。

选手对真人有多强仍然没有量过。这要看网页里真人与「深度推演」的对局，那边已经会自动留底，可以一次导出。
