# 雾河战记 AI 换机交接

2026 年 12 月 19 日，上海时间。**正式游戏仍用 v13.12。先继续冻结的 Options 评测，再决定是否扩大训练。** 目前没有独立实战证据支持用新教师替换正式模型，也没有完成大型教师到浏览器小模型的蒸馏。

**12 月 19 日晚补充。** 审查之后新增了两份文件，后续实验先读它们。[评测规则](EVALUATION-RULES.md)规定什么结果才算进展。[RL 联赛训练手册](evolution/INLET-RL-LEAGUE.md)给出新训练流水线的运行步骤和要回传的内容。

## 这次保存了什么

- Git 中有训练与评测源码、测试、研究记录、[关键结果和校验值](handoff-20261219.json)、[最初研究目标](AI-TRAINING-PROMPT.md)，以及 [V13 自动训练到第 5 阶段的记录](q-v13-auto/main/index.html)。该支线连续五个阶段未获采纳，以 `oscillating` 停止，仍用第 0 阶段。研究目标文档只用作背景。
- 另带一个 **`Mistvale-Handoff-20261219.zip`**。旧机存放在仓库的 `release` 下。包含 `training/mistvale/evolution` 和 `evolution-arena` 的对局、地图、运行记录、权重、离线网页和历史脚本，另有原版 `release/Mistvale.html`、两套浏览器调试文件以及训练脚本和游戏 JS 的原始字节。研究记录中的本地数据链接需解压后使用。
- 归档清单于 15:23 左右生成。共 405,068 个文件，解压约 18.1 GB，最长相对路径 410 字符。旧机仍有独立的训练、跟随和评测进程。清单固定后逐个读取文件，未做全盘同时冻结。**新旧机器后续的进度各自独立**。不要把两边的输出目录互相覆盖。未打包进程号、锁、停止标记、临时文件、普通运行日志、Python 环境或依赖缓存。解压不会启动任务。

## 在新机上恢复

本次 ZIP 为 13,140,822,393 字节。已在本机的独立检出目录抽取 5,128 份关键文件，恢复原来的 RL 指纹和 73 图、292 局的评测进度，未造成已跟踪源码差异。新机请解压整个包。

以下命令适用于 Windows PowerShell。在全新目录操作，保留旧机原件。使用支持 ZIP64 的文件系统和解压工具，存放包的磁盘需支持大于 4 GB 的单文件。建议使用短路径、启用 Windows 长路径并在新仓库盘预留至少 35 GB。将示例中的 ZIP 路径换成实际位置。

```powershell
$zip = 'E:\Mistvale-Handoff-20261219.zip'
$dest = 'D:\mv'
if (Test-Path -LiteralPath $dest) { throw 'Choose a new directory' }
git clone -c core.longpaths=true -c core.autocrlf=true https://github.com/wxy2ab/pixel-repair-lab.git $dest
if ($LASTEXITCODE) { throw 'Clone failed' }
Set-Location -LiteralPath $dest -ErrorAction Stop
py -3.12 -B scripts/verify-mistvale-handoff.py --zip $zip
if ($LASTEXITCODE) { throw 'ZIP checksum failed' }
```

校验通过后将包解压到仓库根目录。必须让包里的 `scripts` 和 `games/mistvale` 覆盖这次全新检出的同名文件。旧版 RL 对源码原始字节取哈希，Git 自动换行会让同一模型落到不同的实验目录。若以后主分支有更新，先检出本次交接对应的提交再解压。请勿在有自己改动的工作目录执行覆盖操作。

```powershell
if ((Get-Location).Path -ne $dest -or (git status --porcelain)) { throw 'Use a clean, new checkout' }
& 'C:\Program Files\7-Zip\7z.exe' x $zip -aoa
if ($LASTEXITCODE) { throw 'ZIP extraction failed' }
git status --short
node --version
npm ci
py -3.12 -m venv .local-data\mistvale-rl\python
$python = '.\.local-data\mistvale-rl\python\Scripts\python.exe'
& $python -m pip install numpy==2.5.5
& $python -B scripts/verify-mistvale-handoff.py
if ($LASTEXITCODE) { throw 'Restore verification failed' }
```

本次环境为 Node 24.14.1、Python 3.12.5、NumPy 2.5.5。可选的 PyTorch 测试需要另装兼容版本。验证程序核对旧实验指纹 `698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc`、17 份关键文件、15 份结果、180 张图的落点数据链和未完成评测的文件数。若失败，先找出路径、版本、换行或拷贝问题，保留已有对局。不要改目录名或改写封存记录来绕过校验。

## 首先接续独立评测

Options 按 2、3、4 人各 120 张地图冻结。每图跑一盘全 Shoal 对照，再依次只替换一个席位。清单中已有 **73/360 张完整地图和 292/1,440 局**。只查看进度，全部结束前不打开胜负明细，也不用其中的游戏训练或选择策略。

```powershell
$arena = 'scripts/mistvale-rl-options-arena.mjs'
$cache = './scripts/mistvale-evolution-input-cache.mjs'
node --import $cache $arena --status
```

确认目录后缀为 `ff9c4b00525b7901180d8e577d75479ef89fc0c38b7ff9936c9bcb0fe91337b3`，新机未启动时 `alive` 和 `stop` 都应为 `false`。若目录不同或缺盘，先核对恢复结果。续跑需保留 5 GiB 以上可用空间。选定一台机器作为这组结果的来源，避免两台机器重复做同一轮。若决定在新机接手，可在旧机该评测目录放入空文件 `STOP`，等 `--status` 显示 `alive=false`。这个标记只控制本项评测，其他跟随进程各自独立。

```powershell
node --import $cache $arena --run
```

该命令复查已有记录并补齐缺局。全部完成后再执行 `node --import $cache $arena --verify`。完整终局报告应包含 1,080 个替换席位。超时、从未改选的席位也要计入。不会自动发布。要试玩冻结实验版，可以直接打开解压后的 `training/mistvale/evolution/rl/options-release-v1/browser/Mistvale-Options.html`。

## 已经得到的结果

| 问题 | 已有证据 | 下一步判断 |
| --- | --- | --- |
| 反复搜索能消灭无胜图吗 | [Options](evolution/INLET-RL-OPTIONS.md) 的 432 张图中，有胜席的地图从 376 张提高到 432 张。1,296 个席位中有 781 个找到胜法，515 个仍未胜 | 允许回看结局再选方案，能说明搜索覆盖率。还需要单次出战评测判断实战强度 |
| 已完成的独立对战有多强 | [Harbor 对 Shoal](evolution/INLET-LANCE-HARBOR.md) 由 351 胜增至 363 胜，翻盘 22 席、丢胜 10 席，超时从 30 增至 41。双人 119/240，三人 121/360，四人 123/480 | 49.58%、33.61%、25.63% 均低于 70%、50%、40% 的阶段目标。这是 Harbor 的结果，Options 还在评测 |
| 纯 RL 目前卡在哪里 | [指令级 PPO](evolution/INLET-RL-TEACHER.md) 随机初始化全程自打 57 局全部超时。加入 Tempo 行动先验后 108 局都有胜者，但第 6、12、24、36 批对 v13.12 的同组诊断均为 0/9 | 采到终局信号后，策略仍缺乏跨图对抗能力。当前实验不能判定纯 RL 的理论上限 |
| 把开局交给守堡策略有用吗 | [三图交叉试验](evolution/INLET-RL-IMPACT.md) 中，守堡五轮再交给 v13.12 得 5/9。另一批 12 张 SEARCH 图对 Shoal，类似开局接管只得 4/36，全 Shoal 基准为 12/36，救回 2 席、丢掉 10 席。训练交接策略第 18 批独立整局探针仍为 0/9 | 地图和对手都变了，不能单独归因于换图。先按资源、接战距离、主将安全拆分执行条件，再验证。暂不推广固定五轮的切换 |
| 落点评分能改善实战吗 | 前 60 图的 29,877 个落点用于训练，随后 60 图的 23,136 个落点上六项预测误差均降低。另做 12 图 36 席整局配对，26 席改变走法，12 胜到 13 胜，救回 3 席、丢掉 2 席，双方均无超时 | 小样本净增一胜。训练域诊断可能复用相同地图，不能当作独立评测。先复盘改变结局的五席 |

结果索引里的 `coverage`、`harbor`、`coldStart`、`cross`、`mixed`、`handoff`、`zoneHoldout`、`zoneArena` 保存上述汇总与原始位置。更早的实验从[研究目录](evolution/README.md)查阅，旧版进度页在解压后的 `evolution/river/index.html`。

## 接下来的研究顺序

1. **先复盘，再增加算力。** 以公开观察、己方席位、后续策略和对手分布为条件，用换招后的整局终局回报估计 Q。同一局面保留母局，切换资源分配、兵种协同或阵型。每种策略采多个执行方案，固定其余席位，配对比较翻盘、丢胜、超时与计算量。单条战损和一次胜负都不足以确定 Q。
2. **检验落点模型的局限。** [落点窗口](../../scripts/mistvale-rl-zone.mjs) 只统计到己方下次行动前的普通攻击和反击，未覆盖全部技能、连续移动和多回合协同。[改选器](../../scripts/mistvale-rl-zone-choice.mjs) 每席只改首个合格落点，保留原有可攻击目标。已有 180 图、95,477 次移动、81,345 个有效落点。120 图的权重已保存，尚无对应的 `test-180.json`。恢复后可用 `& $python -B scripts/mistvale_rl_zone.py 120 180` 复算，若环境不同导致封存结果冲突，请先在副本排查。
3. **继续用整回合方案做配对。** [拦截、护卫和火力配合](../../scripts/mistvale-rl-tactical.mjs) 与[迷雾下阵营识别](../../scripts/mistvale-rl-heritage.mjs) 已有原型和测试。还需验证逐轮重估接战区、输出后盾兵补位、延缓交战与多人储备等策略。不能把一个执行方案失败归结为整类策略无效。
4. **保留搜索示范和终局强化学习两条证据。** 用历史胜局预训练教师，同时留从零自打的对照组。教师在未参与筛选的地图、多对手和换位条件下稳定获胜后，再蒸馏并比较浏览器模型的胜率、速度和体积。正式版暂时保持不变。

## 回归检查

日常的 `npm test` 保留交接前的测试范围。新增的研究套件用 `npm run test:mistvale:research`，覆盖 Evolution 和 RL 的 942 个 Node 测试文件。部分依赖 ZIP 中封存的真实对局，恢复完成后再执行，整套耗时较长。

本次交接抽查使用以下命令。RL、Harbor、V13 自动训练三个 Node 测试组分别通过 80、38、19 项。Python 通过 71 项，可选的 PyTorch 测试跳过 4 项。未运行研究套件全量回归。

```powershell
$tests = Get-ChildItem tests/mistvale-rl-*.test.mjs | ForEach-Object FullName
node --import ./scripts/mistvale-evolution-input-cache.mjs --test --test-isolation=none $tests
$harbor = Get-ChildItem tests/mistvale-evolution-inlet-lance-harbor*.test.mjs | ForEach-Object FullName
node --import ./scripts/mistvale-evolution-input-cache.mjs --test --test-isolation=none $harbor
& $python -B -m unittest discover -s tests -p 'test_mistvale_rl*.py'
& $python -B -m unittest discover -s tests -p 'test_mistvale_hex*.py'
& $python -B -m unittest discover -s tests -p 'test_mistvale_tide*.py'
$v13 = Get-ChildItem tests/mistvale-v13-auto*.test.mjs | ForEach-Object FullName
node --test $v13
```
