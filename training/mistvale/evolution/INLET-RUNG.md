# 《雾河战记》连续换招训练和胜局回归

[后续实验 · 换目标、协同站位与停止判断](INLET-DUET.md)

2026-12-19 · [对照复盘](inlet-rung-replay/Mistvale-468000.html) · [离线实验页](inlet-rung-retain-web/a1d5ecc1633f4530b41ffe1852fd6a77bc7ff0638d904929856b72f0ade2be23/Mistvale-Rung-Retain.html) · [上轮实验](INLET-LADDER.md) · [首次攻击风险对照](inlet/rung-risk/README.md)

## 从一次真实退步学到了什么

新训练线在 SEARCH 地图上让所有席位都用冻结的 Shoal。比较时只替换一席，从相同开局和战斗随机流重开。每个席位独立重开，不能把同图不同席位的胜利当成同一终局。

三方图 468001 的 1 号席出现了两种有效路线。第一条要等到第三次改动才转胜。第二条在同一回合连续换两次目标就能转胜，再换一次反而丢胜。

| 决策版本 | 结局 | 回合 | 损失 |
| --- | --- | ---: | ---: |
| 全席 Shoal | 败 | 18 | 37 |
| 第 10 回合只改第一次攻击 | 败 | 34 | 74 |
| 接着在第 14 回合换目标 | 败 | 24 | 55 |
| 以上两步后，第 17 回合再换一次 | 胜 | 34 | 75 |
| 改走第二条路线，第 10 回合换两次，第 11 回合又改一次 | 败 | 23 | 50 |
| 第二条路线只保留第 10 回合的两次改动 | 胜 | 25 | 49 |

[开局前模型与试走](inlet/rung-loop/06272e6f8e0d5918be4f4e5cc5b113fbe22b6f9f3faafbefebfbc72850974823/map-1/seat-1.json)保存了第一条实战路线和第二条路线改两次的分支。[更新后复查](inlet-rung-credit-web/43c2214f0f27fffa90004e72d0242d6f9d452b3d5a54b7cc0c61e283ee906db9/terminal-44479476b8baf732e60a85dea9081b421f497a8daabed803b8de710e046ce7f3.json)确认新模型在指令 616、618、773 处改动。重训改变了第二次换招的时机。此时只给早先实战路线分配长期收益，仍无法保证下一版保胜。

[回归检查](inlet/rung-retain/cd504ef0e3f9c17ebc4fe25f1859d181034fd2983f643f1effd4949f66282b9f/map-1/rows.json)从原记录里找到前两次指令和全局前缀都相同的更优路线。它调整了停止判断的权重，保留第 10 回合 12 号改打 23 号、32 号改打 25 号的决策，放弃第 11 回合第三次改动。重新开局后全部指令与短路线一致。[浏览器实测](inlet-rung-retain-web/a1d5ecc1633f4530b41ffe1852fd6a77bc7ff0638d904929856b72f0ade2be23/check-31569eec71d644fba353773997c6ac23d621faf69ff656b0a6a5cf05a707e9fe.json)在断网 Chromium 内加载单文件 HTML，测试程序提供轮席裁判和其他方的原始命令。全局 2,583 条指令，受控席位自主决定 1,197 条，动作、汇报和终局全部一致。另比对 14 条换招评分输入和 13 次停止判断，无外部请求或页面异常。网页内没有这张地图的动作表。

**这是参与修正的训练案例。** 可以证明确实修复了这次退步，无法估计独立新图胜率。尚未把这一模型放进默认游戏。此次离线页固定使用前两张图完成后的实验权重。旧版和失败记录均单独保留，包括较早一次诊断接口被开局函数覆盖的未通过包。

## 五张图的实战与搜索

[前五张训练图](inlet/rung-loop/06272e6f8e0d5918be4f4e5cc5b113fbe22b6f9f3faafbefebfbc72850974823/closed-4.json)共 14 席。全席 Shoal 和只改第一次均为 5 胜，允许继续改动后为 6 胜。其中后续换招救回 1 席，另有 1 席同胜改进、2 席同胜恶化。只把双胜时回合与损失均不增加、至少一项下降计为严格改进。搜索在 13 处有候选的决策里试走 22 条分支，找到 5 处改进。这里的模型每图都在更新，比较结果属于滚动诊断。

[原停止规则](inlet/rung-stop/b4ff5876b4e4d0f64a17fab0b1ff51b3ccff470020c7278657d79392a9f929ba/closed-4.json)保留了 5 胜，漏掉 1 个可救回席位。使用前两张图定位原因后，固定长期收益系数 0.8。[后续三图](inlet/rung-credit/1c867180cfe330b4117b8a028d5cbce77e8a4429a39b8fa2b43fcfdbffe808b8/closed-4.json)共 9 席，原规则和长期收益模型分别接受 3 和 6 个动作，两者均为 3 胜和 1 次同胜改进。还看不到胜率优势。胜局回归修正是后续独立步骤，未对这 9 席统一做修正后固定版本对战。

[另一张图的交互复盘](inlet-rung-replay/Mistvale-468000.html)使用较早的 V13.12 对手。点击席位、换招和对照分支，可查看公开地形、攻击与反击预览、实际扣血和终局。两次重放均核对 13 份轨迹共 38,976 条指令。[浏览器验证记录](inlet-rung-replay/offline.json)覆盖 36 个局面，均能切换全图和局部。该图在旧对手下，0 号席从败局救回后又两次改进，最终 42 回合、损失 83。切换为[全席 Shoal](inlet/rung-loop/06272e6f8e0d5918be4f4e5cc5b113fbe22b6f9f3faafbefebfbc72850974823/map-0/seat-0.json)后原局已经 28 回合获胜、损失 44，新模型连改三次后为 43 回合、损失 97。这两场对手和实际动作不同，不能把差值单独归因给某一种战术。

## 自动更新方法

1. [训练入口](../../../scripts/mistvale-evolution-inlet-rung-loop.mjs)只接收已提交的 SEARCH 地图。第一段来自 Ladder 在该图开局前的首次攻击模型，至第 21 回合为止。后续动作使用前面整图的标签。第一处改动后可在同回合重新评估下一击，首次决策始终未触发时由第 22 回合开始评估。最多再换两次目标或武器。每次从真实新局面重新规划剩余指令。
2. [公开策略](../../../scripts/mistvale-evolution-inlet-rung-policy.mjs)的 55 个特征含原先 33 项交换指标，还包括当前格防御、附近防御角色和治疗、能支援目标的未行动友军、可见敌方射程、阵营与前次行动关系。射程和附近支援是局部估算。模型没有看全图隐藏敌情，没有接管所有移动、建筑、生产和外交。
3. [训练器](../../../scripts/mistvale-evolution-inlet-rung-learn.mjs)对照同一父局，分别预测救回、丢胜、同胜改进和同胜恶化。它使用有界线性评分，尚未校准为真实概率。实战只用实时选出的动作和首次固定机会。离线搜索还能参考已结束父局的胜负，分开训练救败、改胜排序。三图无改进后在还有预算时增加跨阶段候选，连续两图后续丢胜多于救回时提高风险惩罚。每个席位均额外运行不带动作限制的完整控制器，还原实际选择。
4. [停止模型](../../../scripts/mistvale-evolution-inlet-rung-stop-learn.mjs)只使用已经执行到终局的连续分支。每次决定继续或放弃余下改动，停止后保留原控制器的队列。原来按上版停止规则回推收益，冷启动时很容易把早期必要步骤标为零。[长期收益](../../../scripts/mistvale-evolution-inlet-rung-credit.mjs)给不同长度的真实终局做加权平均。对败、败、败、胜的三步路线，分数由 0、0、1 变成 0.64、0.8、1。不会在多个终局中挑最高分来当实战表现。
5. [胜局回归](../../../scripts/mistvale-evolution-inlet-rung-retain.mjs)检查本张图上全席 Shoal 与未加停止判断的实战策略胜负不同的席位。用新权重再打一遍，匹配可复用的较短分支。只有改动列表、首次分歧、之前的全部动作和战斗初态都能对上才可作为目标。以最小步长逐项修正线性停止评分，保留最近 128 条纠正约束。约束不兼容或任一目标轨迹不一致就放弃该次修正。该机制只覆盖有合适短分支的回归，对历史所有胜局没有保证。

## 搜索在相同预算下的表现

[前 24 张训练图的对照](inlet/rung-budget/3c046b45cae3380ed5ece9f1181e652c3c0a4f41e101a51699082c56c8e75ffc/closed-23.json)来自 [Climb 多次改进](inlet/ladder-climb/499470035efaf1088963a5ac58fee25df14076761e6cc5ae8ee765ecb56c1575/closed-23.json)。[预算脚本](../../../scripts/mistvale-evolution-inlet-rung-budget.mjs)对每席只取首次共同起点，在同一批已执行的分支上模拟三种尝试顺序。每席最多花费原胜局指令数的两倍，找到严格改进就停止。超出预算的分支按剩余指令数计费，不能拿到终局标签。这里的节省是回算值，采集全体分支的实际耗时没有减少。

共 72 席，22 席有符合条件的胜局，21 席可继续尝试，18 席的两种首选不同。各方案可用指令总上限 98,398。每张图的选择只用以前整张图学到的权重。

| 首选方法 | 首次命中 | 预算内改进 | 计费指令 | 省下回合 | 减少损失 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 模型排序 | 4 | 8 | 85,781 | 23 | 49 |
| 最早机会 | 10 | 10 | 70,693 | 27 | 70 |
| 岭回归在两者中选择 | 7 | 9 | 76,406 | 25 | 56 |

前 24 图里最早机会领先。之后的 SEARCH 数据单列在 `later`。[接下来七张](inlet/rung-budget/3c046b45cae3380ed5ece9f1181e652c3c0a4f41e101a51699082c56c8e75ffc/closed-30.json)有 3 个符合条件的起点，模型排序命中 3 个，最早机会 0 个，自适应选择 1 个。三次改进合计只省下 5 损失。31 图累计为 11、10、10 个，但模型排序在回合、损失和指令用量上仍落后于最早机会。只凭这几个样本不能判定排序器稳定领先，保留三条路线。

若允许在改进后再改同一局，前 24 图实际试走 69 次，5 次丢胜，11 个起点累计接受 14 次改进，减少 29 回合和 80 损失。34 个有候选的决策点中，模型首选命中 5 次，最早机会命中 12 次。[扩到 31 张图](inlet/ladder-climb/499470035efaf1088963a5ac58fee25df14076761e6cc5ae8ee765ecb56c1575/closed-30.json)后共 92 席，24 个可继续尝试的起点中，14 个至少改进一次，累计接受 17 次，减少 29 回合和 85 损失。79 次试走中也有 7 次丢胜，均未采纳。

[协同攻击样例](inlet/ladder-loop/293200d1abd10f4ee89555a86d13a49aafd805aca3e5d32193b8d3242cc72d80/map-21/rows.json)中，468021 的 0 号席原局 30 回合损失 53，首次换招后 26 回合损失 39。第 24 回合改由队友接手变为 27 回合损失 46，继续集火则得到 25 回合损失 36。两者都未被当时的实战模型采用。这个例子反映了候选已找到、实战选择仍然错过的差距。

[只换第一次攻击的风险对照](inlet/rung-risk/README.md)覆盖 66 图 198 席。Shoal 共 75 胜，Watchtower 72 胜，Ladder 首攻 70 胜，增加风险判断后 73 胜。后者替换 13 席，未救回败局，丢掉 2 胜。此实验没有开启后续协同，不能直接外推为连续换招的结果。

## 监控与复验

[进度脚本](../../../scripts/mistvale-evolution-inlet-rung-report.mjs)核对 SEARCH 逐图提交顺序和哈希链。独立开发对战只读取计数，训练与调参均不读取未结束对战的胜负。Ladder 满 36 张图后按原计划固定候选，独立开发对照包括 360 局基准和 1,080 局轮席候选。Rung 在单独的训练目录里更新，不改动这次评估的候选或规则。独立开发对照仍需后续大规模新图验证。

[守护脚本](../../../scripts/mistvale-evolution-inlet-rung-watch.ps1)跟踪 ladder-loop、ladder-climb、rung-loop 和 rung-stop 四个进程，核对启动时间、命令、工作目录、日志与进程句柄。进程确定退出且退出码为 1，日志确认 EBUSY、EAGAIN、EMFILE、ENFILE 或 ETIMEDOUT 时，最多在 2 分钟和 10 分钟后各重试一次。重启前还须有完整提交、依赖版本相同、没有活跃的同任务进程、无停止标志、空余至少 5 GiB，并通过已完成前缀复验。已测试错误分类、实际进程识别与前缀复验，未主动杀掉训练进程模拟故障。

该守护程序不会按耗时杀进程，不会自动修代码、替换游戏模型或设置开机启动。上游自博弈另有守护。长期收益、胜局回归、预算对照和独立评估各自运行，异常退出时需单独检查原因和已存结果，再恢复对应任务。

在项目根目录可以运行以下只读检查。

```powershell
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-rung-report.mjs
& ./scripts/mistvale-evolution-inlet-rung-watch.ps1 -Mode Status
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-rung-web-check.mjs --verify 2 --multi --retain
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-rung-retain.mjs --verify 2
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-rung-budget.mjs --verify 24
```
