# 领主任务中的城镇限次与提前行动

[汇总与完整胜局信息](review/9f4f209049aa7ca78b453e8de20b265227cb36039f7bee758c32f05f9317acd3/summary.json) · [全部分叉、支出和终局](review/9f4f209049aa7ca78b453e8de20b265227cb36039f7bee758c32f05f9317acd3/detail.json) · [历史训练档](../toll/archive/5013e23ec4393218690b6730d69ec7ba142e0dc09b0ab98d630b152a17a18d93/summary.json)

训练档共有 540 席，原有 491 席曾胜。49 个未解席中，仅对首次己方观察显示城镇每轮操作数受限的 35 席继续搜索。共试走 214 条，实际改变 214 条，与席位一起去重得 214 条指令轨迹，新增 8 个有证据的胜席。与原始快照单独合并后为 499/540。这个总数未计入其它并行实验。

| 方法 | 归档 | 新胜席位 | 读取接口 |
| --- | --- | --- | --- |
| 双路分工 | [5 轮](0c1cb990b1d3ca4dc5d75515305b591602563075681d50af517ecb390d87b7a7/through-5/summary.json) | [8 席](0c1cb990b1d3ca4dc5d75515305b591602563075681d50af517ecb390d87b7a7/through-5/rows.json) | games.book(5) |
| 提前反攻 | [2 轮](e32bc10f935a3a48e6667b23d84d30b9789b88943a66aa777eba48e899458fe2/through-2/summary.json) | [0 席](e32bc10f935a3a48e6667b23d84d30b9789b88943a66aa777eba48e899458fe2/through-2/rows.json) | next.book(2) |

## 新胜局

指令编号从 1 起计，含其他玩家的命令。程序的 first.offset 从 0 起算。真正分叉指从原始 staged 轨迹第一次出现不同指令，对应的回合可能比接管时间晚。出击轮指预定发起突击的轮次，补动只计当轮实际用掉的风行香。

| 地图与席位 | 玩家数 | 每轮城镇操作 | 完整轨迹 | 分叉轮 / 指令 | 首个变化 | 出击轮 / 补动 | 获胜轮 | 证据 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1197/1 | 2 | 3 | [harbor-hard-1](0c1cb990b1d3ca4dc5d75515305b591602563075681d50af517ecb390d87b7a7/harbor-hard-1/1197-1.json.gz) | R3 / 35 | sell stone → upgrade market 2 | 10 / 3 | 10 | [复算](0c1cb990b1d3ca4dc5d75515305b591602563075681d50af517ecb390d87b7a7/harbor-hard-1/proof-1197-1.json) |
| 1411/1 | 3 | 1 | [harbor-hard-1](0c1cb990b1d3ca4dc5d75515305b591602563075681d50af517ecb390d87b7a7/harbor-hard-1/1411-1.json.gz) | R3 / 42 | upgrade market 1 → upgrade market 2 | 15 / 2 | 15 | [复算](0c1cb990b1d3ca4dc5d75515305b591602563075681d50af517ecb390d87b7a7/harbor-hard-1/proof-1411-1.json) |
| 1455/1 | 2 | 3 | [harbor-hard-2](0c1cb990b1d3ca4dc5d75515305b591602563075681d50af517ecb390d87b7a7/harbor-hard-2/1455-1.json.gz) | R2 / 28 | upgrade market 2 → build sanctum | 8 / 2 | 8 | [复算](0c1cb990b1d3ca4dc5d75515305b591602563075681d50af517ecb390d87b7a7/harbor-hard-2/proof-1455-1.json) |
| 1511/3 | 4 | 1 | [harbor-hard-2](0c1cb990b1d3ca4dc5d75515305b591602563075681d50af517ecb390d87b7a7/harbor-hard-2/1511-3.json.gz) | R2 / 41 | build market → build sanctum | 12 / 4 | 58 | [复算](0c1cb990b1d3ca4dc5d75515305b591602563075681d50af517ecb390d87b7a7/harbor-hard-2/proof-1511-3.json) |
| 1266/1 | 2 | 4 | [harbor-hard-4](0c1cb990b1d3ca4dc5d75515305b591602563075681d50af517ecb390d87b7a7/harbor-hard-4/1266-1.json.gz) | R3 / 40 | build quarry → build sanctum | 9 / 7 | 19 | [复算](0c1cb990b1d3ca4dc5d75515305b591602563075681d50af517ecb390d87b7a7/harbor-hard-4/proof-1266-1.json) |
| 1248/1 | 2 | 1 | [harbor-hard-5](0c1cb990b1d3ca4dc5d75515305b591602563075681d50af517ecb390d87b7a7/harbor-hard-5/1248-1.json.gz) | R2 / 20 | build academy → upgrade sanctum 1 | 9 / 4 | 9 | [复算](0c1cb990b1d3ca4dc5d75515305b591602563075681d50af517ecb390d87b7a7/harbor-hard-5/proof-1248-1.json) |
| 1309/2 | 3 | 4 | [harbor-hard-5](0c1cb990b1d3ca4dc5d75515305b591602563075681d50af517ecb390d87b7a7/harbor-hard-5/1309-2.json.gz) | R2 / 49 | upgrade market 2 → buy crystal | 8 / 3 | 14 | [复算](0c1cb990b1d3ca4dc5d75515305b591602563075681d50af517ecb390d87b7a7/harbor-hard-5/proof-1309-2.json) |
| 1446/1 | 2 | 1 | [harbor-hard-5](0c1cb990b1d3ca4dc5d75515305b591602563075681d50af517ecb390d87b7a7/harbor-hard-5/1446-1.json.gz) | R2 / 22 | build academy → upgrade sanctum 1 | 9 / 1 | 9 | [复算](0c1cb990b1d3ca4dc5d75515305b591602563075681d50af517ecb390d87b7a7/harbor-hard-5/proof-1446-1.json) |

## 方法和边界

1. 储备期先尝试圣堂、制造风行香或用市场二支补宝石。可用时给英雄绑定远程攻击。主路和副路各有出发时间、待机距离和行军偏向。储备视图只限制己方已保留的行动，实际库存、合法移动和伤害结算均由引擎决定。出击轮尽量让两路都移动后再统一补动。
2. 每一轮只在尚未取胜的席位上尝试，沿用旧地图与战斗随机流，复算时从开局重新决策。第二组把原来败局最后一次己方行动作为提前出发的上限。这个时间来自旧档，属于复盘搜索参数，不能作为实时预测准确率。当前分支只按即时公开视图下令。
3. 在公开移动与攻击预览后下令，沿用 checked 和共享策略回退，原对手为 v1312。0 次命令修复。每个胜局在无加速模块、无属性缓存的原生运行环境中再次完整决策，逐项比对轨迹、事件、日志和终局，再对保存指令做一次引擎回放。其余未胜席也保留实际完整对局。
4. 不同轮次改变了出击时点、经营、方向和分兵，也可能改变随机数使用的顺序。这里记录在固定训练局面中找到了哪些解法，尚未证明随机新局上的胜率提升。

在所有试走中，34 条在预定出击轮之前已失去己方后续行动机会。28 条的首次实际分歧位置与规划器首次下令位置不同。8 条胜轨中有 8 条在出击轮使用了风行香，5 条在预定出击轮结束了己方最后一次行动。

## 复核

从仓库根目录执行。下列 games 和 next 脚本分别导出同名的 book 函数。book 返回的 dir 下为各 arm 名目录，文件名是地图号-席位.json.gz，解压后指令在 game.data.trace。下列命令核对分叉、证据和收据。将相应对局命令的 --verify 改为 --repeat 可再次由 AI 从开局重打胜局。

~~~powershell
node --test tests/mistvale-evolution-harbor-hard-planner.test.mjs
node scripts/mistvale-evolution-harbor-hard-games.mjs 5 --verify
node scripts/mistvale-evolution-harbor-hard-next.mjs 2 --verify
node scripts/mistvale-evolution-harbor-hard-audit.mjs --next 2 --verify
~~~
