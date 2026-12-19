# 五回合职责规划与难局复核

[对局索引](duties/d63582cdde3fa4be85b468d848d332d676b9b21248b40faaecdcfd77b21a73e4/recovery/4fc3a7b2eb2d5b19666322c9fa82cd348942af6a741d9d6cd773c8020ae02f6f/summary.json) · [新图对照](duties/d63582cdde3fa4be85b468d848d332d676b9b21248b40faaecdcfd77b21a73e4/joint-search/5cf58c30e0b169caf4e0c5757d105625aaef2d0f57002288fad6ba3d7ee6b17b/student/21f6dec29e4e3c2a594a45048b50cb703e7823ca026c34157ec0a345d6e2ae87/dev-19/4f6cdbcee4b4d671d4dcf0f22d3c131efebee5a8b1290152c47eabe113484db3/summary.json) · [普通离线版](joint-browser/07da1c33ae3b63e22d0dfd96f55868f830c938020823726392cd56f80730a981/Mistvale-Joint.html) · [多方竞技场版](joint-browser/07da1c33ae3b63e22d0dfd96f55868f830c938020823726392cd56f80730a981/Mistvale-Joint-FFA.html)

## 结论

截至这轮，1,024 个固定训练任务中有 **974** 个至少存在一份可复现胜局，之前为 963 个。新增 11 个，还剩 50 个。一个任务固定地图、座位、对手、初始随机状态。试过多次后保留最优胜局。这个比例不能用作新地图胜率。剩余任务只说明当前预算尚未搜到解。

**有证据支持连续规划和保留候选，尚无证据支持替换默认策略。** 最强的正例来自把资源预算和整队到达时间放在一起算。最明显的反例来自提前布阵时没估准对方的拦截能力，以及把一个回合的分数直接当成长期收益。

## 一个回合还是五个回合

只看上一轮仍未解的 [61 个任务](duties/d63582cdde3fa4be85b468d848d332d676b9b21248b40faaecdcfd77b21a73e4/recovery/056ca2dfac5a55bd99096c3cbac970a352a8e60731bae042a28b1eb666fbda2c/summary.json)。从原局找到首次接敌前的窗口，早期接敌的特例按首次大量减员和领主倒下时间调整。每个任务都试两条路线，由其余各方照常重新决策，一直打到终局。

| 搜索方法 | 任务 | 完整分支 | 翻胜任务 |
|---|---:|---:|---|
| [只干预一个回合](duties/d63582cdde3fa4be85b468d848d332d676b9b21248b40faaecdcfd77b21a73e4/joint-search/5cf58c30e0b169caf4e0c5757d105625aaef2d0f57002288fad6ba3d7ee6b17b/approach/f693297d8119bf85c8fb8bf4bdd69a58a8e1614fac12b3abbed954cecf083a3b/single/6cb87d6daa0c851e00607e1b00e2c85df8302e67096140bd43b147d4699a106b/summary.json) | 61 | 122 | 1，只有 1-65 |
| [最多五个己方回合](duties/d63582cdde3fa4be85b468d848d332d676b9b21248b40faaecdcfd77b21a73e4/joint-search/5cf58c30e0b169caf4e0c5757d105625aaef2d0f57002288fad6ba3d7ee6b17b/approach/f693297d8119bf85c8fb8bf4bdd69a58a8e1614fac12b3abbed954cecf083a3b/summary.json) | 61 | 122 | 5，另赢 1-94、6-55、8-40、8-76 |
| [从不同的减员窗口再搜](duties/d63582cdde3fa4be85b468d848d332d676b9b21248b40faaecdcfd77b21a73e4/joint-search/5cf58c30e0b169caf4e0c5757d105625aaef2d0f57002288fad6ba3d7ee6b17b/attrition/d0be81009b5c0c95b9c45b8c049739861631007623590906c1857859f88e52a2/summary.json) | 61 | 122 | 1，新解 1-123 |

单回合一组也能看原轨迹上多个时点，按替换后一个完整周期相对原行动的分数增量全局选两条。共筛过 824 个有变化的单回合方案。多回合一组在首窗展开 2,942 条不同的边，保留原轨迹和两条尽量不同的起手。56 个任务走满五层，另外 5 个到第三层就结束。两组终局数量相同，计算量不同，17 条完整轨迹重合。没有把这次对照当作等耗时比较。

每条边开始前恢复引擎、随机状态、各方控制器记忆及过去的公开观察。先走完我方回合，再让其余各方行动，直到轮到我方、我方出局或游戏结束。职责候选包括先把输出移到射位再让盾上前、侧翼牵制与主队配合、多人集火、守卫领主、治疗跟进，以及根据三种预测遭遇区域布阵。没有给输出单位增加攻击后撤退的规则。每步都在实际局面上检查行动是否合法。抵达下一决策点后重新分配，未强制每个单位五回合内固定同一职责。

这是对固定对手进行的有限宽度搜索。没有穷举所有合法行动，也没有假设对手每步都作最坏反制。同一周期的指令完全相同会合并，可能丢掉未来会分化的搭档记忆。选起点可用原局之后发生的事件，训练时评估可以看各方总兵力。实际出手只用当前可见信息，浏览器没有使用这些事后标签。

## 哪些步骤有作用

- [1-94](duties/d63582cdde3fa4be85b468d848d332d676b9b21248b40faaecdcfd77b21a73e4/joint-search/5cf58c30e0b169caf4e0c5757d105625aaef2d0f57002288fad6ba3d7ee6b17b/approach/f693297d8119bf85c8fb8bf4bdd69a58a8e1614fac12b3abbed954cecf083a3b/checks/1-94/1ef70d68c2c7f7551752271e205f95530efca8cb8ce692ebbe0238d46613fdf8/summary.json) 第 4 回合原策略评分约 −249，立即竖盾墙约 −163。保留原路线使第 6 回合的集火有机会出现。第 8 回合 19 号先落在 (27, 5)，25 号再到 (27, 6) 掩护并保持位置。只保留其中一步都输，两步完整执行在第 18 回合赢。这里的 hold 是保住阵位，限制额外移动。
- [6-55](duties/d63582cdde3fa4be85b468d848d332d676b9b21248b40faaecdcfd77b21a73e4/joint-search/5cf58c30e0b169caf4e0c5757d105625aaef2d0f57002288fad6ba3d7ee6b17b/approach/f693297d8119bf85c8fb8bf4bdd69a58a8e1614fac12b3abbed954cecf083a3b/checks/6-55/0ace674b52ed1516318a772bfe956520929bdcda16117c1b88eb36d8366a1b75/summary.json) 第 13、14 回合侧翼与主队配合，第 15 回合交还原策略，第 16、17 回合连续集火。原局第 29 回合负，完整方案第 52 回合胜。逐次取消四次干预，得到三负、一次超时。它和 1-94 的胜路起手都被单回合搜索选中，第一轮对手回应相同，只做这一步仍然输。
- [8-40](duties/d63582cdde3fa4be85b468d848d332d676b9b21248b40faaecdcfd77b21a73e4/joint-search/5cf58c30e0b169caf4e0c5757d105625aaef2d0f57002288fad6ba3d7ee6b17b/approach/f693297d8119bf85c8fb8bf4bdd69a58a8e1614fac12b3abbed954cecf083a3b/checks/8-40/2d1f03ab782b7a1340f0415868f7d1a6373b2722a174e9b03ae51249480956ee/summary.json) 在同一轮最终评分 31.19 的第一候选输了，11.36 的第二候选赢了。其第一处改动在单回合总榜仅第 12。8-76 的胜路起手排第 4。
- [完整路径审计](duties/d63582cdde3fa4be85b468d848d332d676b9b21248b40faaecdcfd77b21a73e4/joint-horizon/c311c22fd1fcaf7980992d76e4a546f77c2640474558935185bad0600542b9b8/summary.json) 独立回放首窗 183 条控制和候选轨迹，共 376,463 条指令。可从轨迹恢复的 651 条边，重新计算的战术和局势分都与存档相同。其余 2,291 条边只验证了数字约束和排序。61 个任务有 22 个至少一条分支赢了或提高淘汰名次。名次以严格早于己方淘汰的对手数计算，仅多活一轮不计入。
- [随机性复核](duties/d63582cdde3fa4be85b468d848d332d676b9b21248b40faaecdcfd77b21a73e4/joint-search/5cf58c30e0b169caf4e0c5757d105625aaef2d0f57002288fad6ba3d7ee6b17b/approach/f693297d8119bf85c8fb8bf4bdd69a58a8e1614fac12b3abbed954cecf083a3b/checks/) 保留地图、座位及原对手，只改战斗随机数，让所有 AI 重新作决定。1-94 用 8 组，其余四个首窗胜局各用 2 组。原策略一共赢 2/16，按相同回合重发原胜局职责的方案赢 0/16。一些新局根本没有可执行的相应动作。后续的 [1-123](duties/d63582cdde3fa4be85b468d848d332d676b9b21248b40faaecdcfd77b21a73e4/joint-search/5cf58c30e0b169caf4e0c5757d105625aaef2d0f57002288fad6ba3d7ee6b17b/attrition/d0be81009b5c0c95b9c45b8c049739861631007623590906c1857859f88e52a2/checks/1-123/38d5dfffde8bfdb8d5df57ea2d99f7df92739eaf966319fba010b65515b156d7/summary.json) 原局第 38 回合获胜，同样换两组随机数后双方均未赢。这六局全部逐一取消过原胜路的单次干预，原随机数下没有一条删减方案保持胜利。样本来自挑选过的胜局，各图样本数也不同，不能外推总体胜率。

## 计算补给何时值得存

[失败原因](duties/d63582cdde3fa4be85b468d848d332d676b9b21248b40faaecdcfd77b21a73e4/joint-audit/5b088c216ca486e66a4845a03faa8b18b580f474cdf49f0babccd58e8e74c462/summary.json) 中，61 局全部失去领主，59 局领主倒在己方据点，36 局首次被直接攻击的同一周期就倒下。[道具与移动记录](duties/d63582cdde3fa4be85b468d848d332d676b9b21248b40faaecdcfd77b21a73e4/joint-audit/5b088c216ca486e66a4845a03faa8b18b580f474cdf49f0babccd58e8e74c462/mobility/89f6c8c040d84e44a695aec6651c3c0787119a744e1fc6eba97b1188d48a096c/summary.json) 中，22 局出现补充行动力后跨越常规威胁距离的攻击，其中 17 局打向领主，12 局直接致命。事后统计不能直接作为玩家输入。

在原始 69 个困难任务上跑完 [提早投入](duties/d63582cdde3fa4be85b468d848d332d676b9b21248b40faaecdcfd77b21a73e4/trials/045d342b2ac5d1fda5b0609302b58c8ffdce8b27b4c7c88049c4de517a7273b7/early/hard/summary.json)、[攒够再出发](duties/d63582cdde3fa4be85b468d848d332d676b9b21248b40faaecdcfd77b21a73e4/trials/045d342b2ac5d1fda5b0609302b58c8ffdce8b27b4c7c88049c4de517a7273b7/bank/hard/summary.json)、[根据可见局面动态计算库存](duties/d63582cdde3fa4be85b468d848d332d676b9b21248b40faaecdcfd77b21a73e4/trials/236c7577ba95de8ee4efcc936a2a844beba1f3924075520cb0b478ae1360cf66/reach/hard/summary.json)。分别改变 29、29、28 局，赢 0、2、3 局。后两者共有的胜局为 7-88。8-11 早已有更快的侧翼解，按同图优先短局、再少损失、最后少干预的规则保留原解。主策略接管后仍可主动使用道具，不能把后续所有动作都归给补给规划。

- [7-88 对照](joint-bank-check/7-88/8bf8a64d5df56714c51c56c86fc1bf85adf59765c09ed236b7c0874dad185f98/rows.json) 第 7、9 回合各放两次顺风落败。第 9 回合连放四次后，15、9、17、14 号把对方领主生命从 48 依次打到 21、9、1、0。八组新随机数中完整方案 6 胜，原策略、提前投入和每回合最多 3 次均为 0 胜。对照组在第 4 次顺风前的指令完全相同，少这一次就无人打到领主。两场未赢的完整方案最后一击后分别还差 7 和 1 点伤害。
- [动态库存计算](../../../scripts/mistvale-evolution-joint-reach.mjs) 从可能射位反向算不同单位的地形移动成本，对未知地块只加估算代价。比较现有库存、建造与制作上限、资源买卖价、可用生产、等待回合、能同时到位的队员、预期输出及反击。每回合重算，未写死四次。7-88 的八组新随机数和固定储备方案指令完全相同。8-13 也在第 20 回合取胜。
- [8-93 反例](duties/d63582cdde3fa4be85b468d848d332d676b9b21248b40faaecdcfd77b21a73e4/trials/236c7577ba95de8ee4efcc936a2a844beba1f3924075520cb0b478ae1360cf66/reach/hard/games/68.json.gz) 同样在第 5 回合升级、买水晶、制作道具，从零基指令 77 起分歧。动态方案在看不到敌人时让 13、4、3 号提前一轮前出，13 和 4 号被击败，3 号仅剩 3/24 生命。[保留路线](duties/d63582cdde3fa4be85b468d848d332d676b9b21248b40faaecdcfd77b21a73e4/trials/045d342b2ac5d1fda5b0609302b58c8ffdce8b27b4c7c88049c4de517a7273b7/bank/hard/games/68.json.gz) 让队伍多等一轮，最后由原 AI 接管并在第 7 回合获胜。当前路径按累计行动力估算，未逐段核对每次遇到高成本地块时剩余行动力能否用完。风险模型还需要估计敌人从雾区进入集结路线的时间，并核对多名输出能否占到互不冲突的射位。

## 分辨搜索、评分和执行的问题

**剪枝和停止时点。** 原先最后两条都选高分。重查 3-121 的[消耗战窗口](duties/d63582cdde3fa4be85b468d848d332d676b9b21248b40faaecdcfd77b21a73e4/joint-search/5cf58c30e0b169caf4e0c5757d105625aaef2d0f57002288fad6ba3d7ee6b17b/attrition/d0be81009b5c0c95b9c45b8c049739861631007623590906c1857859f88e52a2/games/3-121.json.gz)，第 10～13 回合依次护主、盾墙、按首选区域布阵、再顶盾。第 14 回合交回原策略的评分只有 −54.66，继续集火得 76.50。两条不同起手在最后一轮都用了完全相同的集火指令及对手回应，各在第 30 回合落败。补试[少干预一轮的路线](duties/d63582cdde3fa4be85b468d848d332d676b9b21248b40faaecdcfd77b21a73e4/joint-search/5cf58c30e0b169caf4e0c5757d105625aaef2d0f57002288fad6ba3d7ee6b17b/widen/3dc5986b1b0a77a57719d91a0713a31d5cdaa79781a00f167273b667ed62712b/games/3-121.json.gz)，同一条前缀保留到第 13 回合，最终第 43 回合获胜。这表明高估了眼前一轮的变化，也暴露出仅按起手保持差异可能选到相同的后续行动。

[补搜程序](../../../scripts/mistvale-evolution-joint-widen.mjs)从两次搜索树恢复尚未打到底的路径。合并相同干预，去掉尾部仅执行默认策略的回合，允许在任意一轮停止干预。优先考虑未试起手，使用实战终局、淘汰次序和存活时长训练小型树模型。每轮每个未解任务最多试一条新路径，再把已经验证的结果带入下一轮。胜局移出这组补搜，已用尽路径的任务仍列为未解。训练输入来自两个窗口和单步对照，独立的动态补给分支在最后合并。该模型可用离线评估信息，仅用于给搜索分支排序。

| 轮次 | 启动时已有不同终局样本 | 补试 | 本轮新解 |
|---|---:|---:|---|
| [1](duties/d63582cdde3fa4be85b468d848d332d676b9b21248b40faaecdcfd77b21a73e4/joint-search/5cf58c30e0b169caf4e0c5757d105625aaef2d0f57002288fad6ba3d7ee6b17b/widen/91e8d4c14d8c14495e5e050a8976167f5e77694d178b3716fa4aa30427496e65/summary.json) | 329 | 53 | 无 |
| [2](duties/d63582cdde3fa4be85b468d848d332d676b9b21248b40faaecdcfd77b21a73e4/joint-search/5cf58c30e0b169caf4e0c5757d105625aaef2d0f57002288fad6ba3d7ee6b17b/widen/3dc5986b1b0a77a57719d91a0713a31d5cdaa79781a00f167273b667ed62712b/summary.json) | 382 | 51 | 3-121 |
| [3](duties/d63582cdde3fa4be85b468d848d332d676b9b21248b40faaecdcfd77b21a73e4/joint-search/5cf58c30e0b169caf4e0c5757d105625aaef2d0f57002288fad6ba3d7ee6b17b/widen/6f43b60709a314c263b3bd43e9b372b0987808da301234b691173c9f9605e589/summary.json) | 433 | 50 | 7-53 |
| [4](duties/d63582cdde3fa4be85b468d848d332d676b9b21248b40faaecdcfd77b21a73e4/joint-search/5cf58c30e0b169caf4e0c5757d105625aaef2d0f57002288fad6ba3d7ee6b17b/widen/0cca9ca3ef14ad03c014a4dfe59968eb06a320d458f22204abdeef36f56c20f9/summary.json) | 483 | 49 | 无 |

[7-53](duties/d63582cdde3fa4be85b468d848d332d676b9b21248b40faaecdcfd77b21a73e4/joint-search/5cf58c30e0b169caf4e0c5757d105625aaef2d0f57002288fad6ba3d7ee6b17b/widen/6f43b60709a314c263b3bd43e9b372b0987808da301234b691173c9f9605e589/games/7-53.json.gz) 恰好要推迟介入。窗口从第 14 回合开始，前四回合全部交给原策略，第 18 回合才安排输出和盾兵保持阵位，第 31 回合获胜。在这个训练组内，四轮共补试 203 条路径，解出 2 个先前没赢过的任务。补搜新增的胜局说明提前剪掉的候选里还藏着解。没有和相同数量的随机补试直接对照，因此不能把增量全部归因于学习排序。程序能继续检查已展开的前缀，不能自行发明树外的新行动。原来最容易误导排序的还有“当轮没死”一项。单步对照有 6 条路线因暂时躲开出局而得到超过 50 万的分差，最终全部落败。

**遭遇点。** [新图复盘](duties/d63582cdde3fa4be85b468d848d332d676b9b21248b40faaecdcfd77b21a73e4/joint-search/5cf58c30e0b169caf4e0c5757d105625aaef2d0f57002288fad6ba3d7ee6b17b/student/21f6dec29e4e3c2a594a45048b50cb703e7823ca026c34157ec0a345d6e2ae87/dev-19/contact/a9a18a315b30027278def78016d5718961a888d6ea0503432ac2374acb80ec9e/summary.json)从 84 个实际触发位的首次干预前恢复同一份公开输入，分别核对原局与改变行动后第一次至少双方各两人参与的局部交战。以三个周期内发生的交战聚类，中心落在未来五个己方周期、对手正确、双方位置误差均不超过三格才算命中。原局有 64 席的交战落在窗口内，首选区只中 16 席，前三中 35 席。改变行动后窗口内变成 71 席，首选中 25 席，前三中 45 席。改变行动会改变实际遭遇点，不能拿后者声称预测精度提升。

地图 713 的第 2、3 号物理席位（从 0 编号）在原局和变招局均命中首选区域，结果两席都由胜转负。第 2 号席位只干预第 14 回合，45 号先走到 (37, 27)，14 号到 (37, 26) 掩护。即使交战区域正确，具体占位、接管时机和后续对手反应仍会影响结果。

**给浏览器用的策略。** 只按公开局面预估不同职责方案一个完整周期的相对收益、能否改变指令、可能的负收益。它与上面的终局补搜模型分开训练。按整张地图四折留出，[735 个决策点](duties/d63582cdde3fa4be85b468d848d332d676b9b21248b40faaecdcfd77b21a73e4/joint-search/5cf58c30e0b169caf4e0c5757d105625aaef2d0f57002288fad6ba3d7ee6b17b/student/21f6dec29e4e3c2a594a45048b50cb703e7823ca026c34157ec0a345d6e2ae87/plan.json) 中，同样最多尝试两个职责选项，固定顺序有 294 处能得到正增量，模型排序为 306 处，全部尝试为 429 处。实际部署候选还加了启用门槛，尝试次数从 1,423 降至 747，保留 176 处正增量。这里衡量的是短期局势分，且只在已展开的局面上评估。

## 新地图表现

[开发组 19](duties/d63582cdde3fa4be85b468d848d332d676b9b21248b40faaecdcfd77b21a73e4/joint-search/5cf58c30e0b169caf4e0c5757d105625aaef2d0f57002288fad6ba3d7ee6b17b/student/21f6dec29e4e3c2a594a45048b50cb703e7823ca026c34157ec0a345d6e2ae87/dev-19/4f6cdbcee4b4d671d4dcf0f22d3c131efebee5a8b1290152c47eabe113484db3/rows.json)未参与拟合。36 张地图，每种人数各 12 张，全席位轮换，对手使用 V13.12。每个策略和原共享策略在完全相同的地图、席位与初始战斗随机数下配对。右侧两列是离线各试两局后保留较好结果，不能当单局胜率。未读取最终测试组。

| 模式 | 席位 | 共享策略 | 原职责 | 新策略 | 共享＋原职责 | 共享＋新策略 |
|---|---:|---:|---:|---:|---:|---:|
| 双人 | 24 | 12 | 13 | 10 | 16 | 13 |
| 三方 | 36 | 14 | 14 | 13 | 19 | 16 |
| 四方 | 48 | 13 | 12 | 15 | 17 | 20 |
| 总计 | 108 | 39 | 39 | 38 | 52 | 49 |

新策略相对共享策略挽回 10 局、丢掉 11 局，超时由 4 局增加到 7 局。分人数分层，整图配对重采样 10,000 次，胜率差的 95% 区间为 −11.1 至 +9.3 个百分点。两次试跑覆盖率比原职责组合低 2.8 个百分点，区间为 −9.3 至 +4.6 个百分点。四方局方向值得在更多新图上检验。暂不更换默认策略。

[接管时长对照](duties/d63582cdde3fa4be85b468d848d332d676b9b21248b40faaecdcfd77b21a73e4/joint-search/5cf58c30e0b169caf4e0c5757d105625aaef2d0f57002288fad6ba3d7ee6b17b/student/21f6dec29e4e3c2a594a45048b50cb703e7823ca026c34157ec0a345d6e2ae87/dev-19/stop/9d2f1cbc9fb127b450da684bff086928eb8004766063459e7b064c55304ff6d0/summary.json)是在看到这批开发结果后追加的诊断。固定相同的首次干预、同回合交接和下一次干预前的对手回应，分别只改一个回合与允许最多五个回合。前者 29 胜，后者 38 胜，66 个席位实际出现了后续动作，挽回 12 局、丢掉 3 局。配对差为 +8.3 个百分点，整图重采样区间为 +1.9 至 +14.8。双人 10 → 10，三方 10 → 13，四方 9 → 15。该对照只说明启动同一个计划后跟进有价值。与原共享策略的 39 胜相比，首次介入损失还没有补回。需要在新地图重新检验启动条件和停止条件。

[停滞训练的独立修复](river-refresh/next/d0826e55785be76ca472a6fe014dd1c20914243db8c8580dc7ae344fa5f1d4aa/summary.json)也给出类似信号。第 18、19 期重复候选原有 84/256 胜，三轮拟合达到 85、86、87 胜，跨期留出验证为 85、75、79 胜。在未参与这轮拟合的第 20 期，冻结的首轮候选 51/128 胜，超过原重复候选的 48 胜，仍低于不切换的 52 胜。重新生成了拒绝首次切换后才出现的后续候选，避免把拒绝错误标为整局不切换。未覆盖原训练成果。

## 核验和继续试跑

普通离线版沿用现有游戏菜单。多方版额外支持竞技场传入按席位转换的可见棋盘，需要竞技场提供观察帧。正式多方页面在训练样例中与独立 Node 模拟器连续 120 个己方动作一致，覆盖首次干预和交回原控制器。这里没有声称所有地图的整局浏览器结果都通过。浏览器新增排序参数为 303,374 字节，不含搜索树、对局回放或动态补给分支。

在仓库根目录运行。下方复核命令读取已封存结果。需要从已有搜索树补试时，可给 widen 增大 passes 并省略 --repeat，之后用相同轮数生成 archive。增大轮数只探索尚未尝试的合法前缀，旧记录仍保留。

```powershell
node scripts/mistvale-evolution-joint-games.mjs --window approach --repeat --threads 2
node scripts/mistvale-evolution-joint-games.mjs --window attrition --repeat --threads 2
node scripts/mistvale-evolution-joint-single.mjs --repeat
node scripts/mistvale-evolution-joint-bank-games.mjs --group hard --mode bank,early --repeat
node scripts/mistvale-evolution-joint-reach-games.mjs --group hard --repeat
node scripts/mistvale-evolution-joint-widen.mjs --passes 4 --repeat
node scripts/mistvale-evolution-joint-archive.mjs --passes 4 --verify
node scripts/mistvale-evolution-joint-fit.mjs --verify
node scripts/mistvale-evolution-joint-export.mjs --verify
node scripts/mistvale-evolution-joint-compare.mjs --verify
node scripts/mistvale-evolution-joint-contact.mjs --verify
node scripts/mistvale-evolution-joint-stop-check.mjs --verify
```
