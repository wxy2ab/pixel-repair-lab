# 雾河战记 · 连续改进、分时出击与护卫

从仓库根目录运行 `node scripts/mistvale-evolution-inlet-advance-status.mjs` 查看进度。这个命令只读，独立评测只显示已完成的地图数。各项训练可分别从已封存处继续，不需要停掉其他任务。

## 旧图与新图分开计数

|范围|指标与读取位置|
|---|---|
|旧胜局持续优化|沿用 `polish`。一条胜利路线可以多次变好，`changed` 数改善过的路线，`accepted` 数接受的修改，`multiple` 数得到多次改善的路线。|
|两组旧双人图|96 张，192 个席位。原有档案能解 122 席。两批补搜合并后能解 140 席，获得 899 条独立轨迹。后续采购、护卫及组合试验由 `archive` 实时汇总。|
|新双人图|48 张，96 席。沿用前两组规则，更换种子与地形。主动出击与延后出击已完成。胜局复搜与护卫试验分别记在 `repeat`、`defense`。|
|多人新图|三方和四方各 24 张，覆盖城镇限额、地图大小、迷雾和资源各档，每图一个指定席位。见[图库分层](inlet-advance-bank/README.md)与[多人配对](inlet-ground-transfer/README.md)。|
|独立双人评测|[256 张独立图](inlet-advance-panel/README.md)，双席轮换，对手 V13.12。预先锁定原版、Purse、旧预警及新的提前行动模型。未完成前不解读胜率。|

`archive.solved` 表示这个席位至少有一条经验证的胜法。同一地图两个席位分开计算。所有补搜都允许读旧局结果。对局中的行动控制器只读取当前可见信息。按败局筛选过的样本训练补搜顺序，无法直接用来估计玩家胜率。

## 哪些策略有效

- [旧档合并](inlet-advance-retry-index/README.md)中的 70 个未赢席位，换时机后解决 16 个，其中 15 个原先没有警报。配对出击试验又独立补了 2 个。用地图、席位、完整指令哈希去重，同时保留所有来源和失败记录。
- 432744 后手从第 6 回合开始优先补常规兵，第 11 回合获胜。提前到第 5 回合会输。相同两种时机改成雇英雄都输了。
- 主将早亡的 19 席，单换采购的 76 次尝试全败。对比贴身结阵、转移主将及两种准备时机，救回 3 席。432615 后手提前布防可第 10 回合无损胜利，晚两回合准备则第 13 回合损失 3 个单位获胜。第 432780 图先手靠提前转移获胜。
- 剩余 16 席将各自旧尝试中的采购与布防时机组合，新增 1 席。432735 先手单改采购的 4 种走法与单改防守的 4 种走法全败。第 6 回合调整采购、第 7 回合起留守，补兵与雇英雄都能在第 22 回合获胜，分别损失 12 和 13 个单位。两条胜局均留档，前者代价更低。这里的防守起点借用了原局最后一次行动时间，只能用于离线搜索。
- 新图 432966 后手连续改进了 4 次，从 35 回合损失 57，到同回合损失 56、55、53，最后 30 回合损失 35。每次从最近接受的胜局继续分叉，原路线保留。详见[胜局复搜](inlet-advance-revisit/README.md)与[该局的实际分叉](inlet-advance-revisit/a6b99110beb23ae559379dc9e6d51e7ab27218fb419b4ba0a804dca311ba2c8f/block-3/route-16/done.json)。

## 为什么保留旧版默认策略

[历史配对](inlet/advance-fit/43f355c22b8a470577d45636dd34e569532197edb09de620b58184142b846fa5/result.json)在 91 个提前行动机会中同时保留原胜、原败。两个立即出发方案合计可以救回 8 席。只用前 43 例拟合的选择器在后 48 例里救回 1 席、丢 5 席，原 35 胜降到 31 胜。旧预警本身已见过这些图，这是训练诊断。两批共 91 例拟合的候选仅供独立评测及[浏览器离线试用](inlet-advance-web/frozen/README.md)。浏览器断网检查覆盖 91 次选择、12 个实际下令局面的首令，完整指令核对使用宿主规则与隔离 VM。未切换游戏默认 AI。

[新图 6 批](inlet/advance-spread/summary.json)按每 8 图先冻结模型、再比赛、最后更新。只在先前批次的模拟选择净增胜、超时不增加时才让未过筛的提前出击方案参与下一批训练决策。滚动实战选择与旧预警都是 49/96 胜，V13.12 自对局参考为 47/96，含超时。两次搜索预算下，原排序命中 5 次严格改善，固定顺序命中 7 次，尝遍四种走法也只能命中 7 次。原排序两次都选了立即出发的不同军令，漏掉 432948 和 432954 的延后出发。现在默认让第二次搜索覆盖另一个出发回合，除非同类胜负条件下已有至少两张图支持同一时机的互补走法。回放比较可追平固定顺序。规则在完成第 35 张图时记录，单列最后 8 张图，三种顺序都没有命中，仍待新图验证。

护卫跨图试验完整覆盖这 96 席，不按原胜负挑图。实战模型在第 4 回合读公开局面，比较留守、外撤各两种时机，按最新可见射线、地形、队形和可能的连续补给重算位置。搜索器还可利用原局胜负、回合数来排序。实战和搜索各自连续两批退步时，下一批分别退回原版或固定搜索。试验不会修改独立评测中已冻结的模型。

[护卫首批 8 图](inlet/advance-cover/bf848d756c3ee0d37afa28e246541dc843b3639eff0631bf82e28e2c68fbfec1/closed-1.json)没有先前配对样本，实战沿用原版，7/16 胜。每席两次搜索得到 4 次改善，完整四种执行得到 8 次。432918 的原局超时，两个席位分别只有较晚留守的方案能赢。第二批已经载入首批 16 个席位的配对样本。

进度中的 `archive.procurement` 逐轮分组。首轮按原局结局区分，11 回合内且损失不超过 2 个单位为 `raid`，其他 15 回合内结束的为 `contact`，其余为 `attrition`。分组用于离线排程。第二轮只选择首轮采购未能取胜的席位，不宜直接比较两轮胜率。各组 `byArm` 可能包含同席不同胜法，`rescued` 只数首次解决的席位。

## 数据和复核

- [统一旧图读取器](../../../scripts/mistvale-evolution-inlet-advance-catalog.mjs) 的 `catalogue()` 合并最新完整采购页与防守、组合分支。`catalogue(37,true)` 固定前 37 页，逐条核验防守分支，共 1,173 条独立轨迹，146 席已解。`seat(i,seat)` 查候选和不被其他胜局同时压低回合与损失的路线，`trace(id)` 提取实际对局，`unresolved` 给出剩余席位。
- [采购增量索引](inlet-advance-rescue-index/README.md)的 `panels[].results[].purchases` 根据实际下令记录重建。原始生产日志中这个数组因为漏识别 `command/` 前缀而为空，读取器保留原日志并修复统计。另有 `economy` 包含原版接管后的全部操作。
- [时间选择记录](inlet/advance-spread/plan.json)与同目录的 `block-1.json` 至 `block-6.json` 包含批次模型、每席选择、同局去重结果以及指令档案链接。搜索成功要求从败到胜，或保持胜利且回合、损失均不增加并至少一项下降。两次搜索的成本累计到第一次成功为止，完整配对的其余对局只提供标签。
- [独立评测计划](inlet-advance-match/0eda5e047110bb10889da13b60f4527b77850782bb99ed2045647c50e76a0267/plan.json)在比赛前记录训练来源和比较方式。512 个席位全部计入分母，超时不计胜。复用确实选择原版的采购对照，其余独立运行，共 1,393 场。完成后按整张地图配对重采样 10,000 次。

从仓库根目录核验历史记录和完整新图出击批次。校验不需要重启后台进程。

```powershell
node scripts/mistvale-evolution-inlet-advance-status.mjs
node scripts/mistvale-evolution-inlet-advance-catalog.mjs
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-advance-fit.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-advance-audit.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs --test tests/mistvale-evolution-inlet-advance.test.mjs tests/mistvale-evolution-inlet-advance-recovery.test.mjs
```

[采购补搜](../../../scripts/mistvale-evolution-inlet-advance-rescue.mjs)用 `104 --run` 继续两轮，第二轮只对仍然无胜的采购任务试更早的建筑和资源路线。[护卫试验](../../../scripts/mistvale-evolution-inlet-advance-cover-run.mjs)用 `48 --run`，独立评测用 [advance-match](../../../scripts/mistvale-evolution-inlet-advance-match.mjs) 的 `--run`。这些入口沿用上述 Node 缓存参数，按各自目录保存进度，已有活动进程时无需再次启动。
