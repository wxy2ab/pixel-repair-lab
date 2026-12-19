# 能跨地图使用的前压策略

[训练总览](README.md) · [失败对局搜索](SEARCH.md) · [和招募组合](RESIDUAL.md) · [选择记录](sortie/river-1-all/fair/selection.json) · [实验版 HTML](../../../release/Mistvale-Sortie-Trial.html)

在第四、第五阶段的失败对局中，连续前压有时能打破僵局。这一轮用第一阶段的全部 128 张训练地图搜索出发时机。原本能赢的对局也参加比较，避免一种选择虽然救回败局，却丢掉更多原有胜局。

## 怎么搜索一条规则

出发前先检查可见局势。己方需要有学院、至少 5 个非首领单位、至少 1 个能移动的远程单位和可追踪的目标。可见敌人的移动距离加射程再加两格能碰到己方首领时，不发起前压。第一次达到所选条件后，最多连续三个己方回合主动靠近目标。每次行动后重新读取局面，其余操作交回原控制器。每局最多启动一次。

| 条件 | 行动 |
| --- | --- |
| 小队就绪 `advance` | 非首领单位不超过 7 个，至少 1 名可动远程单位有四分之三以上生命，最近可见敌人距己方首领至少 15 格。没有可见敌人时用公开的初始据点估算距离 |
| 集结 `squad` | 至少 7 个非首领单位、2 名可动远程单位时前压 |
| 储备 `stock` | 可变现资源达到 110 时前压 |
| 接敌 `deployed` | 至少 2 名可动远程单位，按距离和移动力估算最快的单位不超过 2.5 轮可进入射程 |
| 补给 `supply` | 补给建筑走分支 1 且至少三级，可变现资源达到 80 时前压 |
| 加急 `rush` | 同类补给建筑、可变现资源达到 135，允许使用恢复移动力的道具 |

[规则定义](../../../scripts/mistvale-evolution-sortie-rules.mjs)允许所有地图使用同一条件，也可以按公开的地图规则分成两组，各自选择一个条件或维持原策略。去掉重复的恒定规则后共 342 种。每条非空分支至少要在 12 张训练图触发才参加排名。按胜局净增排序时，对丢胜、增加超时、胜负波动和过多分支扣分。规则不读取种子、地图编号、对手私有资源或后续结果。

第一次触发之前，所有候选与原策略执行相同的指令。因此只要出发点和操作相同，整段后续就能复用。每个条件只取首次触发，不能在看过胜负后改用更晚的触发点。这批图一共触发 590 次，合并为 490 条不同的后续，实际模拟 854,400 条指令，另用 246,381 条指令重放原局。见[原始分支表](sortie/river-1-all/summary.json)。

## 迷雾与公平性

审查发现旧模拟器过滤堡垒时使用了村庄坐标键，漏掉了包含地层的堡垒键。旧避损筛选还会在真实棋盘上预判未知堡垒的伤害。人工构造的小局能改变 AI 选择的落点。

[修正](../../../scripts/mistvale-evolution-known-forts.mjs)对所有评测席位和实验版控制器生效。保持实际占位、路径阻挡和游戏结算，只在控制器视图和避损判断中隐藏未探索的敌方堡垒。已分别测试未探索、已探索、自有、无雾及分层坐标，离线 Chromium 也验证了真实伤害仍然发生。

初始有堡垒或任一对局路径建造过堡垒的迷雾图均重新运行，共 24 张，另用 278,910 条指令。核对原局、触发点及所有后续，整批指纹与修正前一致。这个结论只覆盖[本轮数据](sortie/river-1-all/fair/summary.json)。旧训练环境及其他历史实验没有改写。

## 能发现的赢法与能实际执行的策略

| 第一阶段训练图 | 胜局 | 相对原局 |
| --- | ---: | ---: |
| 原策略 | 39/128 | — |
| 每张图查看所有结果后取胜局 | 72/128 | +33 |
| 用整批数据选出一条规则再回看同一批 | 48/128 | +9 |
| 五折交叉验证，每一折重新选规则 | 43/128 | +4 |

整批选出的规则只在城镇操作每回合限一次时启用小队前压。49 局发生改变，13 局转胜、4 局丢胜、超时从 5 局降为 4 局。交叉验证中，5 折有 4 折选中这项规则，合计 9 局转胜、5 局丢胜。按地图重采样，胜率变化的 95% 区间为 −2.34 至 +8.59 个百分点。各折使用不同规则，不能把这些结果当作同一玩家在独立对战中的胜率。选择文件中 `inSample.promote` 是训练内统计值，不能据此替换玩家。

## 先试哪条分支

在 89 张原策略未赢的训练图上回看试走次序。每张图最多试 N 次，动作上限为原局全部指令数的 0.75 × N 倍。超过剩余预算的试走计费且不算成功。对照按条件定义顺序依次尝试。固定次序从 720 种排列中选取。按开销选择时，用其他地图上实际费用与原后缀长度的比例，估算当前分支在剩余预算内转胜的机会。两个自适应方案都按五折分离选择与核算。

| 每图最多试走 | 默认顺序 | 训练选出的固定顺序 | 按开销选择 |
| --- | ---: | ---: | ---: |
| 1 次 | 3 | 2 | 4 |
| 2 次 | 18 | 7 | 18 |
| 3 次 | 25 | 25 | 24 |
| 4 次 | 30 | 28 | 25 |

每图 2 次时，[按开销选择](sortie/river-1-all/fair/pacing.json)用 248,197 条指令，默认用 313,426 条，减少约 20.8%。4 次时它少找回 5 局。[固定次序](sortie/river-1-all/fair/order.json)在训练内最多找回 31 局，交叉验证只有 28 局。这两种方案暂不替换默认顺序。费用估算是在同一张分支表中按真实费用截取前缀，独立开发对战另行统计。

## 换地图后的表现

先冻结[候选](sortie/river-1-all/fair/candidate.json)。用它直接从初始地图重打 128 局，不强制搜索动作。全席位合计 248,075 条指令，逐条与[分支表的预测](sortie/river-1-all/fair/replay/summary.json)相同。

然后在[独立开发对战](../evolution-arena/sortie-101/summary.json)中，每种人数新生成 12 张地图，每图使用一个战斗随机流。先全席用 V13.12 跑一遍，再逐席换入候选，其余玩家维持 V13.12。总共实跑 36 局对照、108 局候选。配对时同一张地图的不同席位共享对照。两边都使用修正过的迷雾视图。

| 人数 | V13.12 同席 | 候选 | 转胜 | 丢胜 |
| --- | ---: | ---: | ---: | ---: |
| 双人 | 12/24 | 13/24 | 3 | 2 |
| 三方 | 12/36 | 10/36 | 0 | 2 |
| 四方 | 12/48 | 12/48 | 1 | 1 |
| 合计 | 36/108 | 35/108 | 4 | 5 |

胜率差为 −0.93 个百分点，按地图配对重采样的 95% 区间为 −4.95 至 +2.94 个百分点。超时从 0 局增至 1 局。这个规模无法确认优势，保留原冠军。未动用最终验收图。

[逐局比对](../evolution-arena/sortie-101/transfer.json)显示，47 局触发，出发前的全席位指令与对照相同。另 61 局没有触发，整局完全相同。第 2、3、19 回合各有 42、4、1 局触发。9 次胜负变化都在第 2 回合启动，分布于 7 张图，其中 2 张图在不同席位各有一得一失。

[后续行动统计](../../../scripts/mistvale-evolution-sortie-followup.mjs)只比较从第 15 回合起同一受测席位在两局都还行动的回合。共 557 对，普通攻击从 2,840 降到 2,637 次，雇英雄从 816 降到 745 次。三方的 282 对回合中，攻击从 1,393 降到 1,187 次，雇英雄从 402 降到 338 次。这是对已经发生的对局做的诊断，不能由此确定因果。后续修改应使用训练图另做对照。

## 离线试玩

在[实验版](../../../release/Mistvale-Sortie-Trial.html)中选随机远征，把每回合城镇经营总次数设为 1，在大地图的托管选项里选「前压实验」。满足首领安全和小队就绪等条件才会启动。其余设置下使用原控制器。离线 Chromium 测试覆盖了真实界面、六回合己方命令和随机状态。这个文件单独导出，原版 HTML 保持不变。

## 复核与复跑

在仓库根目录执行下列 PowerShell 命令。复核读取已有数据，检查来源、对局指纹和候选的选择过程。去掉训练表、复盘和对战命令的 `--verify` 可在缺失数据时计算并保留结果。换开发地图时使用新名字和新种子。

```powershell
$candidate = 'training/mistvale/evolution/sortie/river-1-all/fair/candidate.json'
node --import ./scripts/mistvale-v13-fast.mjs scripts/mistvale-evolution-sortie-grid.mjs --stage 1 --verify
node --import ./scripts/mistvale-v13-fast.mjs scripts/mistvale-evolution-sortie-fair.mjs --verify
node --import ./scripts/mistvale-v13-fast.mjs scripts/mistvale-evolution-sortie-select.mjs --verify
node --import ./scripts/mistvale-v13-fast.mjs scripts/mistvale-evolution-sortie-replay.mjs --verify
node --import ./scripts/mistvale-v13-fast.mjs scripts/mistvale-evolution-sortie-order.mjs --verify
node --import ./scripts/mistvale-v13-fast.mjs scripts/mistvale-evolution-sortie-pacing.mjs --verify
node --import ./scripts/mistvale-v13-fast.mjs scripts/mistvale-evolution-sortie-arena.mjs --name sortie-101 --candidate $candidate --seed 101 --maps 12 --streams 1 --threads 7 --verify
node --import ./scripts/mistvale-v13-fast.mjs scripts/mistvale-evolution-sortie-transfer.mjs --name sortie-101 --verify
node scripts/mistvale-evolution-sortie-followup.mjs --name sortie-101 --verify
node scripts/mistvale-evolution-slices.mjs --name sortie-101 --verify
node scripts/mistvale-evolution-sortie-export.mjs --candidate $candidate --out release/Mistvale-Sortie-Trial.html
```
