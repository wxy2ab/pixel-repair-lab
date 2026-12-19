# 雾河战记 · 自动选敌与队伍重组

2026-12-19 · [历史预测对照](INLET-RIVAL-ABLATION.md) · [按规则重训](INLET-RIVAL-SPECIALIZE.md) · [重组方案逐图回放](INLET-RIVAL-HUNT.md) · [首次分歧诊断](INLET-SCOUT-PREFIX.md) · [侦察选策离线版](INLET-SCOUT-SELECTOR-WEB.md)

本轮用 SEARCH 历史与后续搜索队列进行开发。正式模型、独立开发对局和盲测均未更换。实验中的对手均运行 v13.12，未衡量对 Shoal 或人类高手的胜率。

## 从终局生成监督信号

[提取程序](../../../scripts/mistvale-evolution-inlet-rival-data.mjs)从 184–210 批回放了 972 张不同地形的原局，得到 2,916 个本方第 4 回合首次决策前的视野。裁判保留战斗随机状态，观察者清除种子，只按当前可见兵力、已知据点、移动力和射程估算的接战时间、本方经济、规则、原顺序和公开行动顺序构造 [45 维输入](../../../scripts/mistvale-evolution-inlet-rival-view.mjs)。相对阵营号用于计算先后手和对应目标。胜负、单位编号和历史指令均不进入评分。原局母档与[回放索引](inlet/rival-data/72940b6a657525f8f09318c3f636059cbd6ad92f05d929bee02215ff653226ff/summary.json)保留。

[模型](../../../scripts/mistvale-evolution-inlet-rival-learn.mjs)分别估计两件事。一项预测本席开始第 4 回合后至第 11 回合结束，谁会第一个对我方主将发出直接攻击指令。反击和其他损伤不计。另一项预测哪位对手会赢。两项都允许没有这样的对手，训练按图等权。对局结果在决策之后作为标签，属于有自动反馈的自我对弈。没有人工标注每步好坏。

前 684 图训练，后 288 图做[历史检查](inlet/rival-fit/5735deaecfaccc64be730f3465f14851c41c1395de461dd0471926ae6d23f5d3/report.json)。多人局 672 席中发生首袭的 101 席，按原排序、公开先手、通用模型分别有 42、60、64 席首选与实际来袭者一致。允许模型报无人时，只有 29 席正确点名。预测敌方赢家也没有明显超越公开先手。三方、四方表现不同，详见[配对重采样和输入消融](INLET-RIVAL-ABLATION.md)。针对多人不限次主将战的[专用模型](INLET-RIVAL-SPECIALIZE.md)减少了漏报，但增加误报，直接用它的首选目标比通用模型少赢一席。检查结束后另存[全部历史重拟合权重](inlet/rival-fit/5735deaecfaccc64be730f3465f14851c41c1395de461dd0471926ae6d23f5d3/model.json)，不把重拟合结果计入留出成绩。

## 同局换方向

[对照档案](inlet/rival-panel/2c9dee48f51be27c52b41c46579f85220c33c01f09efeeee9e5cb069a9b4dcd0/closed-90.json)取 468000 至 468090 中全部三方、四方、不限城镇行动次数的主将战。11 图 39 席。每席只改变一方。三方沿用 marksman，四方沿用 pair，各试每个公开目标。目标不同可以改变具体队员、路线和补给。共有 39 份原方向记录和 63 份改向记录。[核对程序](../../../scripts/mistvale-evolution-inlet-rival-loop.mjs)打开各方向存档，核对同一席位、战斗随机状态、首次策略指令前缀、指令及终局，累计 67,755 条指令。首两图的 7 席也实跑了自动选择器。其余回顾按选择匹配对应档案。

| 每局只能选一次或允许复演 | 三方 15 席 | 四方 24 席 | 合计 |
| --- | ---: | ---: | ---: |
| v13.12 自战 | 5 | 6 | 11 |
| 原方向 | 7 | 8 | 15 |
| 对手中本轮顺序最早者 | 7 | 4 | 11 |
| 预测会最先攻击我方主将的对手 | 8 | 7 | 15 |
| 预测最可能获胜的对手 | 6 | 4 | 10 |
| 预测最不可能获胜的对手 | 7 | 5 | 12 |
| 按之前地图学到的改向收益 | 7 | 7 | 14 |
| 经整图比较后实际选择的方向 | 7 | 8 | 15 |
| 事后统计任一方向能胜 | 8 | 13 | 21 |

[训练与排程](../../../scripts/mistvale-evolution-inlet-rival-policy.mjs)对同一局面不同目标的胜负和胜局质量作差。最多使用同人数此前 48 张图。实战改向要求相对原方向至少净增 2 席，净改善的图数至少比净退步的图数多 2 张，且超时不增加。搜索顺序可先试历史上少用至少 2 次尝试的候选。搜索与实战分开记分。这些是训练期筛选条件，不能证明独立优势。

## 分拆出击、初始目标和换敌

[执行方案](../../../scripts/mistvale-evolution-inlet-rival-arms.mjs)与[同局复演程序](../../../scripts/mistvale-evolution-inlet-rival-factor.mjs)比较以下七种走法。每次都从开局走完，已有的原方向、v5、hunt0 档案经核对后复用。比较时逐条检查共享前缀。

| 方案 | 与哪种走法比较 | 改了什么 |
| --- | --- | --- |
| column | v13.12 | 第 4 回合按人数派出 marksman 或 pair |
| wait | column | 第 4 回合交还原控制器，第 5 回合再交给相同类型的队伍 |
| v5 | wait | 同样等到第 5 回合，换双人突击、移动与强化方式 |
| wing3 | v5 | 攻击第 2 顺位目标 |
| rally | v5 | 第 6 回合起重新选敌和选队员，至第 13 回合 |
| hunt0 | wing3 | 第 6 回合起同样重组 |
| focus | hunt0 | 第 5 回合开火后，重组时优先追击仍然可见的首个敌将。未开火、目标消失或已击杀时没有这项优先 |


[首 91 张图中的 11 张适用图](inlet/rival-factor/8b6bf2322fac6c4c2825c368bca62135334118c97915b41b9cb31dc691e0552e/closed-90.json)上，除 column 外，其余六种方案均与 v13.12 核对到本席第 5 回合首次行动前。v5 与 rally、wing3 与 hunt0、hunt0 与 focus 各对核对到本席第 6 回合首次行动前。

| 人数 | column | wait | v5 | wing3 | rally | hunt0 | focus | 七种尝试有胜法 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 三方 15 席 | 7 | 5 | 6 | 4 | 8 | **10** | **10** | 14 |
| 四方 24 席 | **8** | 3 | 4 | 2 | 3 | 3 | 2 | 16 |

- 三方局把 wing3 的第 6 回合改为 hunt0，5 张图中 4 张增胜、1 张持平，同席救回 7 胜、丢掉 1 胜。四方局同一变化只净增 1 胜。
- 保持最初目标的优先级有机会改变决策。39 席里 37 席在第 5 回合实际开火，15 席在后续首次重组时转向原敌将，18 席全局轨迹有变化，救 1 丢 2。四方局此前发现的 13 个过早换敌案例中，继续优先追击可见首敌后从 1 胜变为 0 胜。该规则只调整可见目标的排序，没检验丢失视野后继续追踪。
- [四方额外对照](INLET-RIVAL-COLUMN.md)直接保留 column 的前半段，把接手时间分别推到第 6 和第 7 回合。原先 8 胜，提前接手 3 胜，推迟接手 5 胜。新增两种变体都没覆盖此前七种方案共同失败的席位。频繁出击不能作为有效配合的替代指标。

每张图开打前根据同人数最近至多 32 张已封存图安排下次尝试。实战候选需有至少 4 图，同席净增至少 3 胜，改善图数比退步图数多至少 2，且每图超时均不增加。首批图结束时，下一张三方图选择 hunt0，四方仍选 column。首批历史图的逐图选择均为 column。后续结果可撤销实验晋级。此项晋级只用于 SEARCH。

[下一张适用三方图 468094 的预先选择](inlet/rival-factor/8b6bf2322fac6c4c2825c368bca62135334118c97915b41b9cb31dc691e0552e/map-94/ticket.json)先选了 hunt0。[三席结果](inlet/rival-factor/8b6bf2322fac6c4c2825c368bca62135334118c97915b41b9cb31dc691e0552e/closed-94.json)显示 hunt0 赢 0 席，column 赢 1 席。加入这张图后，hunt0 累计 10 席、column 8 席，净增 2 席，低于 3 席的门槛。系统已将下一轮三方候选恢复到 column，仍会继续试其他执行方案。正式游戏不受影响。

### 搜索花费与胜法覆盖

用[轨迹核对脚本](../../../scripts/mistvale-evolution-inlet-rival-impact.mjs)从 column 开始，失败后依次尝试 wait、wing3、rally、hunt0、focus。自适应排程按历史尚未解决的席位数和救回一席的指令开销重排。两边都模拟找到首胜即停。v5 作为已有额外对照，未放进这五次重试，原局也单独记分。

| 整图回顾 | 固定顺序 | 自动顺序 |
| --- | ---: | ---: |
| 原方向与一次追加搜索内找到胜法 | 18 | 21 |
| 原方向与两次追加搜索内找到胜法 | 21 | 22 |
| 用完五次重试可解决的席位 | 28 | 28 |
| 三方追加尝试次数 | 25 | 19 |
| 四方追加尝试次数 | 64 | 65 |
| 追加指令总数 | 60,200 | 58,361 |

自动排程总共少试 5 次，四方反而多试 1 次。计入 v5 后找到 30 席胜法，再计入原局共 32 席。更大的 Scout 候选库另有其他胜法。实际消融收集跑完了所有方案，表内不代表机器已经节省这些耗时。

## 怎样自动生成步骤训练对照

[提取器](../../../scripts/mistvale-evolution-inlet-rival-lessons.mjs)把本席 8 条对局按所有玩家已经发出的指令分组。每次实际命令首次不同时，从开局重新执行到该位置并采集本席公开视野。对相同动作的多种延续保留各自结果。有胜局的分支优先于尝试过但没赢的分支。两边都有胜局时，要求一路胜法在回合与损失两方面均不差，至少一项更好。未找到胜法仍允许以后继续搜索。

[首批记录](inlet/rival-lessons/f64ee98de130635105b13a2d3731f852461df457c3767095cf3a5db992a5225f/closed-90.json)有 187 个分歧点，101 个有偏好标签，共 128 对胜负比较和 31 对胜局质量比较。68 个动作各有成功与失败的延续。标签包含整条后续方案的影响，不能单独证明第一条命令必胜。

[小模型](../../../scripts/mistvale-evolution-inlet-rival-choice.mjs)对仍与前缀一致的候选方案分组，按当前公开特征和提议同一命令的策略集合评分。每张图的选择固定后才加入该图标签，最近 48 图从头拟合 96 个参数，质量比较权重为胜负比较的四分之一。分叉时只沿已选分支继续。每版训练权重、选择与对应实际对局保存在[逐图归档](inlet/rival-distill/c1742b76702c037bcd6b969e1b1db690a189193fb9f00b3e0ea053830101c87b/closed-90.json)。

首批 39 席走过 116 次选择，三方赢 6 席、四方赢 5 席，比 column 救 3 丢 7。共有 11 张独立地形，分支之间高度相关。该模型只有粗略视野与提案组特征，未编码候选落点的掩护、接战地形或射击交换。成绩不足以替代实战版。完整策略提案树仍在离线档案中重建，尚未移植到浏览器。

[加入 468094 后](inlet/rival-distill/c1742b76702c037bcd6b969e1b1db690a189193fb9f00b3e0ea053830101c87b/closed-94.json)已有 42 席、[202 个分歧点](inlet/rival-lessons/f64ee98de130635105b13a2d3731f852461df457c3767095cf3a5db992a5225f/closed-94.json)、109 个可比较分歧点，134 对胜负和 37 对质量标签。分支模型 12 胜，column 16 胜。同期覆盖双人及多人、允许使用更多方案的 [Scout 归档](inlet/scout-book/e2d1e2de7a121a20bb91b4cc59713663bcc4c4bfe008a82e2d22b169ab5c5bee/closed-95.json)共 17 张主将图 52 席，多次搜索每席都找到胜法，实战条件自动选招赢 24 席。二者使用的候选范围与人数不同。

## 运行与复核

[只读进度与复算](../../../scripts/mistvale-evolution-inlet-rival-status.mjs)核对来源、每张图之前可用的训练记录、选择与权重。数字参数 91 表示仅检查编号 0 至 90。省略时检查最新已封存的连续段。底层轨迹与分支检查另用下列命令。

```powershell
node scripts/mistvale-evolution-inlet-rival-status.mjs
node scripts/mistvale-evolution-inlet-rival-impact.mjs
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-rival-loop.mjs --verify 91
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-rival-lessons.mjs --verify 91
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-rival-distill.mjs --verify 91
```

panel、loop、factor、lessons、distill 五条独立进程使用 `--follow` 依次接收完整上游，最多处理 360 张 SEARCH 图。编号 108 起另列后续结果。每条线各自有版本目录、进程锁、封存记录和 STOP 文件检查，重新执行同版本可续跑。五条 Rival 线已有[独立守护器](INLET-RIVAL-WATCH.md)，与 [Scout 守护器](INLET-SCOUT-WATCH.md) 分别运行。已核对运行身份与模拟故障，未做真实故障重启试验。缺少首个决策点、上游校验异常或存储不足可能中止实验，需要排查。程序没有系统开机自启动，也不会自动替换正式 AI。
