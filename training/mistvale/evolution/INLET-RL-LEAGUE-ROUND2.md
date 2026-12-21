# 雾河战记　联赛训练第二轮

**12 月 21 日审查机更新**　T、C 和 C 宽已完成并复算，结果和下一轮见[联赛训练第三轮](INLET-RL-LEAGUE-ROUND3.md)。M 续跑没有安排。

2026 年 12 月 20 日。写给训练机上的操作者（人或 AI 代理）。变量、停止与续跑、打包的做法沿用[第一轮的手册](INLET-RL-LEAGUE.md)，判定沿用[评测规则](../EVALUATION-RULES.md)。第一轮的经过见[训练机任务表](INLET-RL-SCHEDULE.md)。

**这一轮不改任何脚本，只跑现有命令。** 它要回答两个问题：

1. M40 学到的偏好有没有实战价值。
2. 现在的输入特征和网络，能不能复现 v13.12 的指令。

## 第一轮的结果

审查机用回传包里的逐席记录把每一次评测重算了一遍，与训练机的数字全部一致。

| 项目 | 结果 | 读法 |
| --- | --- | --- |
| 量骰子，216 张图各 5 组骰子 | 只换骰子就换赢家的占 41.3%：双人 30.4%，三人 38.9%，四人 54.6%。30 次自身对照里没有一次的区间排除零 | 评测方法在训练机上是准的 |
| M40，8 组骰子，864 席 | 279 对 271，多赢 25 席、丢掉 17 席，差值 +0.93 个百分点，区间 −0.30 至 +2.15，`within noise` | 没有退步，也没有可确认的进步 |
| M40 改了多少 | 99.84% 的决策与 v13.12 相同，864 局里 613 局与对照逐步相同 | 网络只在约 0.16% 的决策上推翻了 v13.12 |
| M 的训练对局 | 抽样出手时对 v13.12 的胜率从 11.7% 升到约 30%，第 26 轮起持平。各席同样强时是 36% | 学会了少犯错，还没有学会比 v13.12 好 |
| M 的胜率预测 | 在新对局上解释 17% 到 21% 的胜负，对局前三分之一比一律猜平均胜率还差一点。在刚拟合过的那批对局上约 40% | 每轮只有两百来个席位的胜负可学，预测记住了这批对局 |
| D30，不带提示 | 108 席赢 2 席，v13.12 赢 34 席 | 单独的网络不能用 |
| D 的模仿 | 与 v13.12 首选一致的比例从第 9 轮起停在 21% 到 26%，训练时的拟合也只有 24% 到 26% | 不是练得少，是学不进去 |
| 候选里有没有 v13.12 的指令 | 网络每步只看随机抽出的一部分合法指令。不带提示时，v13.12 的指令出现在其中的比例：D 自己的局面上 64%，v13.12 的局面上 55%（上限 256） | 单独的网络再会学，也有约四成的决策选不到 v13.12 的指令 |
| 冻结的 Options（训练机的记录） | 348 对 341，+0.65 个百分点，区间 −0.83 至 +2.13 | 噪声内 |

M40 分人数是 49.0%、33.0%、23.4%，阶段目标是 70%、50%、40%。

D 的失败有两种可能的原因，第一轮分不开：输入和网络表达不了 v13.12；或者训练方式太苛刻。D 只在学习者自己走出来的局面上学，这些局面离 v13.12 的正常对局很远，标签又来自 v13.12 在回合中途的重新规划。实验 C 把这两种原因分开。

## 开始前

```powershell
$python = '.\.local-data\mistvale-rl\python\Scripts\python.exe'
$league = 'scripts/mistvale_rl_league.py'
$out = 'training/mistvale/evolution/rl-league'
$w = 4
```

`$w` 是对局进程数，第一轮用的是 4。空闲的核多了可以调大，在说明里写上实际用的数。

- 先回到 `main` 并 `git pull`。主线已经包含训练机提交的修复（超时、Windows 续跑、排期脚本），这次新增的只有本页和成绩表里的几行，脚本没有变。审查机在合并后的主线上跑过联赛和排期的测试，Python 44 项、Node 7 项全部通过。
- `git pull` 之后 `git status --short` 应该是空的。如果因为本地还有改动而拒绝执行，把报错和 `git status --short` 原样回传，不要用 `git stash`、`git checkout` 或 `git reset` 处理。
- 这一轮不要改 `scripts/mistvale-rl-league-*.mjs`、`scripts/mistvale_rl_league.py` 和 `scripts/mistvale_rl_league_learn.py`。M40、D30 和这一轮的结果要在同一份代码上比较。非改不可时先停下来回传。
- 各项依次跑，不要同时跑。第一轮的排期脚本只认第一轮的三组实验，已有实验目录时会拒绝启动，这一轮直接执行下面的命令。
- 第一轮的预检和 `noise` 仍然有效，不用重做。
- 训练用不会被会话超时杀掉的方式启动。中断后原样重跑同一条命令。

| 顺序 | 实验 | 估计用时（4 个进程） |
| --- | --- | --- |
| 1 | T：M40 再放开两档 | 2 小时 |
| 2 | C：在 v13.12 自己的局面上模仿 | 5 小时 |
| 3 | C 宽：同样的条件，网络加宽 | 6 小时 |
| 4 | M 续跑，用户决定后才做 | 12 到 15 小时 |

时间不够时省掉 C 宽。

## 实验 T：M40 再放开两档

训练时 v13.12 的指令占 0.95 的先验份额，所以网络要有很大的把握才会推翻它。评测时把 `--mentor` 调大，推翻所需的把握变小，被改动的决策变多。网络文件不变，训练不受影响。

```powershell
$m40 = "$out/mentor-a/iter-0040/policy.json"
& $python -B $league eval --run mentor-a --workers $w --policy $m40 --mentor 0.1 --eval_greedy 1 --eval_rivals v1312 --eval_dice 8
```

```powershell
& $python -B $league eval --run mentor-a --workers $w --policy $m40 --mentor 0.2 --eval_greedy 1 --eval_rivals v1312 --eval_dice 8
```

每条 864 个席位局，约 1 小时。对照对局上一轮已经存好，不会重打。两条都要显式给 `--policy`，这样 M 续跑之后评的仍然是第 40 轮的网络。

看 `vs v1312Greedy:` 一行和 `v1312Greedy: finds` 一行。行尾的 `follows` 应低于上一次的 0.998，`--mentor 0.2` 时更低。

| 结果 | 说明 | 下一步 |
| --- | --- | --- |
| 某一档是 `above v13.12` | 网络的偏好在更多决策上也成立 | 这一档是确认候选，见「确认」。两档都是时取 `diff` 大的 |
| 两档都是 `within noise` | 多改的决策看不出好处，也看不出坏处 | 不确认 |
| 某一档是 `below v13.12` | 把握较小的那些偏好是有害的 | 不确认，在说明里写明 |

这两次评测改动的对局比 M40 那次多，能分辨的差距会从 1.7 个百分点变粗，最多到 3 个百分点左右，以 `finds` 行为准。

## 实验 C：在 v13.12 自己的局面上模仿

v13.12 坐满所有席位，网络在旁边看，每一步预测它的指令。这是最宽松的条件：局面都是 v13.12 的正常对局，标签就是它实际下的指令。输入、网络和其余选项与 D 相同。训练图也是 M 和 D 用的那 282 张。

```powershell
& $python -B $league train --run clone-a --workers $w --memory_gb 1.5 --train_maps '36-83,90-323' --iterations 20 --games 120 --max_frames 120000 --bc 1 --teacher_value 1 --cap 256 --warmup 20 --mix 'teacher=1' --eval_every 10 --eval_greedy 1 --eval_rivals v1312
```

每轮约 15 分钟：采集约 10 分钟，更新约 4 分钟。每轮打到攒够 12 万条指令为止，约 90 局，出现 `the budget of 120000 frames was reached` 属正常。每轮一行，形如：

```text
iter 3: teacher 89 | frames 0+121034 | explained n/a entropy n/a kl n/a clip n/a nll 2.900 agree 0.310 follows n/a | accepted True signal False | collect 610 s fit 230 s
```

没有学习者的席位，所以 `explained`、`entropy`、`kl`、`clip`、`follows` 都是 `n/a`，`signal` 一直是 `False`。数字是编的。

第 0、10、20 轮各有一次评测，评的是单独的网络对 v13.12。预计是 `below v13.12`，它不是这个实验的读数。

读数是**新对局上的一致率**：把 v13.12 的指令和随机抽出的约 255 条其他合法指令放在一起，网络的首选恰好是它的比例。`iter` 行里的 `agree` 是更新之后在同一批对局上量的，会偏高。新对局上的数存在 `metrics.jsonl` 里，中途想看可以用：

```powershell
Get-Content "$out/clone-a/metrics.jsonl" | ForEach-Object { $r = $_ | ConvertFrom-Json; if ($r.it) { '{0,3}  agree {1:N3}  nll {2:N3}' -f $r.it, $r.games.teacher.taught.agree, $r.games.teacher.taught.nll } }
```

判读用第 16 到 20 轮的平均值，开跑前定好：

| 新对局上的一致率 | 说明 | 下一步 |
| --- | --- | --- |
| 0.70 以上 | 输入和网络能表达 v13.12 的大部分决策，D 的失败主要出在训练方式 | 审查方写分阶段的模仿，并让网络看到全部合法指令。单独的网络这条路继续 |
| 0.50 到 0.70 | 能表达一部分 | 看 C 宽有没有明显提高 |
| 0.50 以下 | 输入或网络不够 | 单独的网络先停。先改输入和网络，以这个一致率为基准 |

对比：D 在自己的局面上是 0.21 到 0.26。每局的统计里带有按指令种类分开的一致率，会随压缩包回传，审查机用它看是哪一类决策学不进去。

旁观 v13.12 席位的对局在预检的 `follow` 一项里打过 9 局，那时另有一个学习者的席位。所有席位都是 v13.12、整轮只打这一类是第一次，在审查机上只用玩具对局验过流程。第 1 轮报错就停下回传。

## 实验 C 宽：同样的条件，网络加宽

```powershell
& $python -B $league train --run clone-wide --workers $w --memory_gb 1.5 --train_maps '36-83,90-323' --iterations 20 --games 120 --max_frames 120000 --hidden 512 --action 128 --bc 1 --teacher_value 1 --cap 256 --warmup 20 --mix 'teacher=1' --eval_every 10 --eval_greedy 1 --eval_rivals v1312
```

隐层从 128 加到 512，指令嵌入从 64 加到 128，参数约 70 万。更新会慢一倍左右。开头会打印 `initial network from init(1618)`，这是因为存档里的初始网络宽度不同，属正常。

它与 C 的差别只有宽度。一致率比 C 高出 0.10 以上，说明容量是瓶颈之一。差不多，说明瓶颈在输入特征。

这个宽度没有在真实引擎上跑过。第 1 轮报错，或单轮超过 40 分钟，就停掉它，其余照常回传。

## 实验 M 续跑：用户决定后才做

M 到第 40 轮时还没有稳定：按最可能指令出手的对局从第 15 轮起才开始偏离 v13.12，偏离还在增加。续跑到第 100 轮是这条路线的最后一次检验，开跑前定好读法。

能腾出 12 个进程时，每轮打三倍的对局。每轮可学的胜负多了，胜率预测不容易只记住这一批：

```powershell
& $python -B $league train --run mentor-a --workers 12 --iterations 100 --games 360 --max_frames 400000
```

每轮约 15 分钟，60 轮约 15 小时。12 个进程通常占 8 到 12 GB 内存，对局记录每轮约 2 GB，更新后删除。

只有 4 个进程时原样续跑，60 轮约 12 小时：

```powershell
& $python -B $league train --run mentor-a --workers $w --iterations 100
```

其余选项存在 `config.json` 里，不用再给。日志里会出现一行 `changed options`，属正常。

第 70 和第 100 轮各用 8 组骰子评一次：

```powershell
& $python -B $league eval --run mentor-a --workers $w --policy "$out/mentor-a/iter-0070/policy.json" --eval_greedy 1 --eval_rivals v1312 --eval_dice 8
```

```powershell
& $python -B $league eval --run mentor-a --workers $w --policy "$out/mentor-a/iter-0100/policy.json" --eval_greedy 1 --eval_rivals v1312 --eval_dice 8
```

结论只看第 100 轮那一次，第 70 轮只看趋势：

| 第 100 轮的评测 | 下一步 |
| --- | --- |
| `above v13.12` | 确认候选，见「确认」 |
| 其他 | 「在 v13.12 上逐条指令改」这条路线到此为止，记入成绩表，不再加轮数 |

停下回传的条件与第一轮相同：连续 5 轮 `accepted False`，超过 20% 的对局失败，单轮超过 30 分钟（三倍对局时 45 分钟），内存或磁盘吃紧。

## 确认

只有 8 组骰子的评测是 `above v13.12` 时才做，其他情况跳过。每个候选用一批从未用过的图，只评一次。

这一轮由训练机自己做的确认最多一次，用第 900 到 905 页。先登记。排期脚本里的登记函数除了地图库自己的排重，还会与三个较新的独立评测面板按种子和地形排重：

```powershell
& $python -B -c "import sys; sys.path.insert(0, 'scripts'); import mistvale_rl_league_schedule as q; q.register_confirmation()"
```

它会先等到空闲内存有 8 GB，期间每 30 秒打印一行 `waiting-memory`。最后一行应含 `registered`。再评一次，`--policy` 和 `--mentor` 与开发评测相同，共 1,296 个席位局：

```powershell
& $python -B $league eval --run mentor-a --workers $w --policy $m40 --mentor 0.1 --eval_greedy 1 --eval_rivals v1312 --maps 32400-32615 --eval_dice 2
```

上面写的是实验 T 的 `--mentor 0.1` 一档。候选是另一档时换成它的值。候选是 M 续跑的第 100 轮时，把 `--policy` 换成 `"$out/mentor-a/iter-0100/policy.json"`，去掉 `--mentor`。

这几页已经用过之后又出现第二个候选时，不要在同一批图上再评，回传后由审查方安排新的页。

登记函数没有在真实的地图库上跑过。登记失败就不要再试，把报错原样写进说明。

## 要回传什么

1. 压缩包：

   ```powershell
   & $python -B $league bundle --policies 1
   ```

2. 几句话的说明：
   - 跑了哪几项，各用了多久，用了几个 `--workers`，同时还有什么在跑。
   - 实验 T 两次评测的 `vs v1312Greedy:` 行和 `finds` 行，各标明 `--mentor` 的值。
   - 实验 C 和 C 宽：最后 3 行 `iter`，全部 `eval` 行，有没有失败或超时的对局。
   - M 续跑做了的话：用的是哪条命令，第 70 和第 100 轮评测的那两行。
   - 做了确认的话：登记是否成功，确认评测的那两行。
   - `git rev-parse HEAD` 和 `git status --short` 的输出。
   - 这一轮改过的代码。应该没有，有的话写明改了什么、从哪一步开始生效。
   - 任何看着不对的地方。

## 这一轮之后

| 结果 | 之后做什么 |
| --- | --- |
| T 或 M 续跑通过确认 | 「v13.12 加残差网络」成立。写浏览器导出，再把导师换成 Shoal |
| T 和 M 续跑都没有通过 | 这条路线停下。逐条指令的小修正在几千局的规模上学不出可确认的好处 |
| C 的一致率高 | 单独的网络可行，问题在训练方式。下一轮做分阶段的模仿 |
| C 的一致率低 | 先改输入和网络。每次改动用实验 C 的一致率衡量，几小时一轮，不受骰子影响。一致率上去之前不做强化学习 |
