# 遭遇点能提前几步算准

[并排查看两支队伍的遭遇](encounters/主力遭遇预测.html) · [首击路线预测](encounters/遭遇点预测-路线.html) · [最初的八种走法](encounters/遭遇点预测.html) · [此前的多步搜索](DUELS.md)

## 对搜索的建议

在地图上先保留三个可能交战区和原走法。让角色矩阵在各区估算敌方停留、接近时的收益，再用可达性和双方行动顺序安排当前移动。敌人位置变化或己方受损时应重新判断。现有精度不足以依据一个预测点丢弃其他可行首步。区域分数彼此可能重叠，不能相加当作总概率。

演示中的两个模型共用同一公开棋盘。左图预测首次交火，右图直接预测主力交战。点揭晓后再看双方实际位置和参与者。默认案例取两个模型相距较远的首个预测，选取时不看胜负。图中显示第 11 批有主力事件且提前 3～5 步的 281 个观察时点，来自 32 张图的 94 个席位。

## 怎么认定遭遇

- **第一击**取首次涉及本席位的玩家间普通攻击或攻击技能。任一方先攻都计，未命中也计。记录发动前两个单位的坐标，范围技能只算主要目标。野外守卫不参与。
- **早期主力交战**在首次交火所在的本席行动周期及后续两个周期内寻找。以每次真实交锋为中心，要求同一对手、双方端点各离中心至多 3 格、每方至少两个不同单位参战。先比较参与较少一方的人数，再比较总人数、交锋次数、紧密程度和出现时间。取获选中心的真实交锋作为目标。没有符合条件的交战时按无事件处理。
- **提前量**以本席行动机会为单位。这次行动至下次轮到我之前为第 1 步，含敌方回应。只评分首次交火前的回合开头，最多观察前 32 轮。后续两轮可以帮助事后确认队伍是否集结，不能用来做预测。第 11 批演示有 78 帧用到了五步以外的交锋来确认成员。
- **位置命中**必须预测对手正确，且预测的我方落点和敌方落点分别与实际位置相距不超过 3 个六边格。前三命中只要求其中一个候选同时满足这三项。两队中点接近仍可能判错。
- **评测隔离**用 search 0～2 共 108 图、324 席训练。预测特征来自最多三帧公开信息和相对行动顺序，未探索地形统一处理，回放的种子、指令、真实坐标和终局都不作为输入。新图整批保存预测后才回放取得标签。相同地图上的多个席位和连续时点有关联，比较用按人数分层、整图有放回抽样 10,000 次的配对区间。

## 为什么要拆开预测

[216 张开发图的交战记录](encounters/clusters/a997c1465ef5d2c27806fee6e659b90724a1002fd830ca190dcb57fbd4cfd007/summary.json)覆盖 648 席，其中 541 席出现早期主力交战。首击落在该区域内的只有 279 席，即 51.6%，按整图分层抽样 5,000 次的 95% 区间为 46.5%～56.4%。另有 53 席换了对手，209 席对手相同但位置偏离。这里的主力交战是首击附近三轮内的局部定义，不能代表整局最大规模战斗。

[首击预测](encounters/544e93d470dfb0d6d4c896ac28a052d2fb4d43edca2bb5714a67a9d042ae4ba6/fit/ce5f5f1fe116a76c6766190209de664db320b3fe03283e9f43e917391ff841a0/lanes/8ba47debc0bb849b5780ec195e620711be8013b7d3e6ccebccacb35489346797/evidence/5b1b3c77f2936a4a0fd0d84c39d88f2f25fc3bfbe599d7ad451e0342475a8d1a/summary.json)先看过 dev 8～10，再在 dev 5～7 共 108 张图上复测。后者有 3,837 个交火前观察时点。预计五步内会交火的预警中，91.2% 确实发生，召回率 90.4%。但在实际提前 3～5 步的 964 个时点里，直线外推命中 165 次，第一版 180 次，加入地形路径和行动顺序后命中 228 次，前三覆盖 506 次。双方都精确落在预测格上只有 2 次，双方误差至多 1 格有 84 次。新版与第一版的首选差异为 +4.98 个百分点，95% 区间为 −0.73 至 +10.87。

[复查全部候选](encounters/544e93d470dfb0d6d4c896ac28a052d2fb4d43edca2bb5714a67a9d042ae4ba6/fit/ce5f5f1fe116a76c6766190209de664db320b3fe03283e9f43e917391ff841a0/lanes/8ba47debc0bb849b5780ec195e620711be8013b7d3e6ccebccacb35489346797/diagnosis/2f34067c4a7fcb36aae65edbff427aac9e726e7e08da35805ab91107d0df8f37/summary.json)时，正确区域存在于 819/964 个时点的候选列表中。这是知道答案后才能计算的候选覆盖率。按互斥顺序分解如下。

| 结果 | 时点数 |
|---|---:|
| 首选正确 | 228 |
| 候选全部漏掉 | 145 |
| 有正确候选，首选选错对手 | 142 |
| 有正确候选，首选对手正确但落点偏离 | 449 |

首击版冻结排序对浮点同分略敏感。将两边综合得分先分别相加再相减，会使复测集 964 帧中的 6 个首选发生变化。历史报告保留原排序。主力版按预先计算好的综合值排序。

## 直接预测主力的检验

新模型用兵力、最近移动趋势、先后手、接近路线、第一和第二名单位的预计到达时间，分别估计五步内是否形成主力交战、交战时间、对手和条件位置。训练观察 3,827 次，其中 1,027 次五步内有符合条件的主力交战。对手模型单独在三方和四方图上拟合。预测位置时只用实际对手的训练样本，推理时再结合各对手的分值。

开发图 dev 5～10 已用于发现问题。在相同主力目标上，实际提前 3～5 步的 1,617 帧中，首击模型命中 420 次，主力模型 493 次。前三从 879 到 930。每席只取最早一帧时为 132/540 和 149/540。下方另列新图结果。

[三批新图的统一评分](encounters/544e93d470dfb0d6d4c896ac28a052d2fb4d43edca2bb5714a67a9d042ae4ba6/fit/ce5f5f1fe116a76c6766190209de664db320b3fe03283e9f43e917391ff841a0/lanes/8ba47debc0bb849b5780ec195e620711be8013b7d3e6ccebccacb35489346797/front/0a1938d092c00ee897ece4a294ed4b82279648065cdbe50a78f62469fa0d94d9/evaluation/8eafd2e99faa0904b47459a77031b7dd9a28ad1d854e92cd1f028f4a5e2871b2/summary.json)覆盖 dev 11～13 的 108 张图、324 个席位。共有 3,823 个尚未首次交火的观察时点。实际距主力交战 3～5 步的 812 帧来自其中 91 张图、271 个席位。这里先按真实时间选帧，下一段再按实际预警选帧。

| 同一主力交战目标 | 首击路线模型 | 主力模型 |
|---|---:|---:|
| 首选命中 | 257/812（31.7%） | 261/812（32.1%） |
| 前三覆盖 | 459/812（56.5%） | 495/812（61.0%） |
| 每席只取最早符合条件的帧，首选 | 82/271 | 81/271 |
| 同上，前三 | 154/271 | 156/271 |
| 提前 3～5 步时的平均绝对时间误差 | 1.06 步 | 0.64 步 |
| 五步预警精确率，阈值 0.5 | 63.2% | 89.4% |
| 五步预警召回率 | 94.0% | 75.8% |

直线外推首选命中 217/812。主力模型预测对手正确率 84.9%，双端误差取较大值，中位为 5 格，90 分位为 14 格。双端都不超过 1 格只有 43 帧，完全精确只有 1 帧。新旧模型首选差异 +0.49 个百分点，95% 区间为 −5.58 至 +6.60。前三覆盖差异 +4.43 个百分点，区间为 −0.62 至 +9.63。两个位置指标都还无法确认有稳定提升。预警精确率提高的同时，漏报也增多。

**从玩家当时能看到的信息出发**，每个席位只取首次预测概率至少 0.5 且预计在第 3～5 步交战的时点。用已封存的预报选定时点，评分时只考虑首次交火前发出的预报。这个补充分析是事后诊断。324 席中 71 席没有发出这样的预警。在[其余 253 次预警](encounters/544e93d470dfb0d6d4c896ac28a052d2fb4d43edca2bb5714a67a9d042ae4ba6/fit/ce5f5f1fe116a76c6766190209de664db320b3fe03283e9f43e917391ff841a0/lanes/8ba47debc0bb849b5780ec195e620711be8013b7d3e6ccebccacb35489346797/front/0a1938d092c00ee897ece4a294ed4b82279648065cdbe50a78f62469fa0d94d9/alerts/0ea88ab9a24beacdf50d804f1eaeed75e899c72d4a499379eb10ab3bfc674bae/rows.json)中，188 次五步内发生主力交战，178 次确实落在第 3～5 步。同时满足时间窗口、对手和两个位置要求的，首选 67/253（26.5%），前三 123/253（48.6%）。这些结果最接近仅凭第一条预警就决定当前移动的风险。

## 改招后能多赢吗

用 dev 11～13 每批 36 张随机地图，每图轮换所有席位，对手固定为 V13.12。每次实验只替换一个席位。原策略使用 V13.13 空增量权重。共享策略按已学菜单选择，固定分流策略在二者首次出现分歧时决定沿用哪一套。后三批开发图不参与该选择器拟合。

协同策略沿用分流策略，使用**首击路线模型**检查两人计划与候选区是否吻合。预估最多四次己方移动，反向搜索采用实际地形消耗，矩阵分别估计敌方停留和接近时的收益。只改一组最多两条当前指令，第二条在执行前再查合法性。该实验没有让主力预测模型直接控制棋局。未来站位按假设估值，未对所有单位逐步展开完整极小极大树。

| 人数 | 席位 | 原策略 | 共享策略 | 固定分流 | 分流加协同 |
|---|---:|---:|---:|---:|---:|
| 双人 | 72 | 36 | 37 | 37 | 34 |
| 三方 | 108 | 31 | 39 | 39 | 35 |
| 四方 | 144 | 33 | 30 | 31 | 34 |
| 合计 | 324 | 100 | 106 | 107 | 103 |
| 超时 | 324 | 27 | 19 | 21 | 26 |

[逐批对照和翻转清单](rendezvous/direct/c44230c8642b925a05fcf2f64c6566dd6f6c5732b01911e5b110512268d1117e/pooled/summary.json)中，相对固定分流，协同策略改动 92 席，翻胜 8 席，丢胜 12 席。第 11 批净增 3 胜，第 12、13 批分别减少 2 胜、5 胜。合计差异 −1.23 个百分点，配对 95% 区间为 −3.70 至 +1.23。固定分流相对原策略为 +2.16 个百分点，区间为 −0.93 至 +5.25。这批开发图不承担最终盲测。

[按改招实际时机复盘](rendezvous/direct/c44230c8642b925a05fcf2f64c6566dd6f6c5732b01911e5b110512268d1117e/impact/1eb1d78788542768776f4ecbe080cbb683a8f3f5beb7ef5b3ab77339c28f5d20/summary.json)发现，协同策略只检查己方是否出手，敌方先攻后仍可能介入。92 次改招中，59 次在首次交火后，翻胜 3 席、丢胜 10 席。33 次在交火前，翻胜 5 席、丢胜 2 席。按照未改招对照局的第一击计算，33 次中 29 次只提前 1～2 步，4 次提前 3～5 步。后者都没有改变胜负。这 4 次无法说明提前数步安排走位的整体价值。前述提前量与命中情况只用于事后分析，实际选择时看不到这些标签。

[修正后的受损判断](rendezvous/direct/c44230c8642b925a05fcf2f64c6566dd6f6c5732b01911e5b110512268d1117e/screen/4d7692ef507f2e7e20f623d6aec487c0dad0443033f818457e9d4306e1202613/summary.json)在我方结束行动时记录己方仍存活单位，下次行动前发现有人掉血或消失，就停止首击前的协同改招。已按新规则从第一回合重打全部 92 个可能有差异的席位，并逐条确认最终指令与已验证的一条分支完全相同。其他 232 个席位无可取消的改招，沿用原始结果。这批数据中，全部 59 次过晚介入都被取消，保住 10 胜，也错过 3 次翻胜。其他地图上的未命中攻击、治疗或非玩家造成的损失都可能影响这种判断。

修正后共 110 胜、20 超时，分人数为 37/72、39/108、34/144。相对固定分流多 3 胜，配对差异 +0.93 个百分点，95% 区间为 −0.62 至 +2.47。该规则来自前两批诊断，第 13 批对照和修正后均为 37 胜，改动 13 席，翻回 1 席、丢掉 1 席。还需要在后续新图上检验。

[离线会师实验版](rendezvous/Mistvale-Rendezvous.html)仅包含固定分流。它复用浏览器原有策略，在首次菜单分歧时按人数、指令种类和城镇模式选定一套策略。预测、协同改招及受损判断都仍在实验中。游戏默认 AI 未替换。

## 两张重复搜索的新胜图

[历史训练库的胜局索引及剩余 69 张图](rendezvous/recovery/292137ed13f29dffefed5dbf86149c2115eb126061b1a694836feedb66d9be49/summary.json)核验 71 张难图的 131 份实战分支，实际有 63 局指令改变。新增两张胜图，累计从 953/1,024 提高到 955/1,024。该数允许反复尝试多种策略，只要有一场胜局就计入。关闭加速和排序缓存独立重打三次，命令和终局与日志相同。

| 训练图 | 改动及实际遭遇 | 原局 | 新局 |
|---|---|---|---|
| 2-119 | 第 7 轮把首名成员落点从 (39,6) 改到 (38,7)，同轮先攻。预测我方与敌方各偏差 0、1 格，时间晚估两步 | 第 67 轮超时，损失 173 | 第 48 轮胜，损失 47 |
| 6-19 | 第 6 轮从升级大厅改为先移动，当轮先攻。原局第 9 轮首次遇袭 | 第 11 轮负 | 第 24 轮胜 |

第一张同时验证了强制试招和预测筛选能复现同一胜路。第二张来自调整行动时机的独立实验。两张都在改招当轮交战，因此不能证明提前 3～5 步的落点预测已可靠。

## 复核和复现

命令在仓库根目录用 PowerShell 运行。需已有对应训练目录和完整分支日志。已封存结果按模型和脚本摘要分目录存放。复核过程会对比校验值和实际指令，缺少原始数据时不能只靠摘要还原对局。

```powershell
$files = (Get-ChildItem tests/mistvale-evolution-rendezvous-*.test.mjs).FullName
node --test --test-concurrency=2 $files
foreach ($k in 'evidence','diagnose','clusters','front-stats','alerts','front-report','confirm','impact','screen-eval','export') {
  node --import ./scripts/mistvale-v13-fast.mjs "scripts/mistvale-evolution-rendezvous-$k.mjs" --verify
  if ($LASTEXITCODE -ne 0) { throw "Verification failed for $k" }
}
node scripts/mistvale-evolution-rendezvous-recover.mjs --verify
```

以下按依赖顺序列出生成方式，训练和评测均不读取最终盲测集。首击模型、主力模型的标签只从基准策略回放中取得。正式比较使用完整的 36 张地图批次，并轮换 108 个席位，不按对局结果删选。

```powershell
function Invoke-RendezvousJob([string]$Module) {
  node --import ./scripts/mistvale-v13-fast.mjs "scripts/mistvale-evolution-$Module.mjs" @args
  if ($LASTEXITCODE -ne 0) { throw "Failed $Module" }
}
Invoke-RendezvousJob routing-games --split search --index 0 --count 3
Invoke-RendezvousJob routing-games --split dev --index 1 --count 13
Invoke-RendezvousJob rendezvous-gate
foreach ($i in 10..13) { Invoke-RendezvousJob rendezvous-gate --index $i }
Invoke-RendezvousJob rendezvous-observe --group train
Invoke-RendezvousJob rendezvous-outcomes
Invoke-RendezvousJob rendezvous-learn
Invoke-RendezvousJob rendezvous-lane-fit
Invoke-RendezvousJob rendezvous-front-fit
foreach ($i in 5..13) {
  Invoke-RendezvousJob rendezvous-observe --group "dev-$i"
  if ($i -le 10) { Invoke-RendezvousJob rendezvous-lane-fit --group "dev-$i" }
  Invoke-RendezvousJob rendezvous-front-fit --group "dev-$i"
  if ($i -ge 11) { Invoke-RendezvousJob rendezvous-direct --index $i }
}
Invoke-RendezvousJob rendezvous-forecast --group dev-10
Invoke-RendezvousJob rendezvous-report
Invoke-RendezvousJob rendezvous-lane-report
foreach ($k in 'evidence','diagnose','clusters','front-stats','alerts','front-report','confirm','impact','screen-eval','export') {
  Invoke-RendezvousJob "rendezvous-$k"
}
Invoke-RendezvousJob rendezvous-squad --group hard --arm probe
foreach ($arm in 'early','rush') { Invoke-RendezvousJob rendezvous-tempo --group hard --arm $arm }
node scripts/mistvale-evolution-rendezvous-recover.mjs
```
