# 多人城市全歼图的采购与接管

**暂不替换默认策略。** 新模型按原顺序每图只用此前结果训练，48 席赢 17 席，原版 15 席，旧选策 14 席。但只用前 24 图训练、冻结后看第二批时，新模型与原版同为 8 胜，落后旧选策 1 胜。下一组新图应保留「开放城镇优先英雄后放行，限次城镇保留原版」作为简单对照。

## 原任务已完成

进程 25348 已退出。[权威收据](../inlet-ground-transfer/series/fee779ed84c66bb7543b36bc1ad719ca04cb05eaa6eea2d4ce9462ed9471f19d/summary.json)及 48 页封存链通过原脚本 --audit。每图只评指派席，三方和四方各 24 图。原版加四种执行共 240 条不同轨迹，82 条获胜，18 图五路均未胜。旧版单选开放城镇 10/24 对原版 8/24，限次城镇 4/24 对原版 7/24。原任务无需修复。未封存的早期失败目录未用于训练。

## 本轮训练

先按原图基线回放至开放城镇第 4 轮或限次城镇第 5 轮的首条本席指令。五路此前每一条指令必须完全相同。按受保护视图提取兵力、盾线、远程、资金与收入、招募空位、资源缺额、敌距及公开规则。48 席当时都没有 10 格内敌军，10 席没有空招募格。四种执行的 192 条新首令与归档一致，48 条委托原版的首令直接取自基线。后续收益来自已完成的真实分支，本次没有新对局。

按城镇规则分别拟合岭回归，学习同图相对原版的胜负收益，超时额外扣 0.2。每种执行的收益给自己 60% 权重，另外各 20% 给同资源方向或同阵型的执行。保守方案再扣除 0.75 个同席配对收益标准误及一个样本的余量，剩余优势不足则交还原版。这是小样本启发式，未将其当成置信保证。两次搜索另学六对组合相对固定组合的增益，任一路获胜只记一次，不另加原版。

| 对照 | 逐图胜 / 超时 | 接管 / 救回 / 丢胜 | 冻结后 24 图胜 | 整组留出胜 | 逐图两次搜索命中 |
|---|---|---|---:|---:|---:|
| 原版，搜索用固定组合 | 15 / 1 | 0 / 0 / 0 | 8 | 15 | 22 |
| 旧开局相似度 | 14 / 0 | 44 / 5 / 6 | 9 | 17 | 23 |
| 仅按城镇规则 | 14 / 0 | 41 / 5 / 6 | 9 | 17 | 22 |
| 加当前公开特征 | 13 / 0 | 42 / 4 / 6 | 9 | 19 | 22 |
| 加保守接管条件 | 17 / 1 | 11 / 4 / 2 | 8 | 18 | 22 |

整组留出每次排除同人数、城镇规则、尺寸、雾的两张图，用余下 46 图训练。逐图与整组留出均共 48 图。各列按同一训练集重算对照。原始汇总在设计方法前已知，所有结果都属 SEARCH 回顾分析。保守方案保留了原版 432935 席 3 的超时，搜索未超过旧版。

## 能转移的经验

- 新方案在四方开放图 5/12 对原版 2/12，四方限次图 2/12 对原版 3/12。三方两类均与原版持平。开放城镇固定 guild-release 13/24，救 6 丢 1。限次城镇同一路线 7/24，救 3 丢 3。事后只在开放图用它能得 20/48，不能据此直接推广。
- 同为购买英雄，两种阵型在 48 图的采购首令全部一致，仍有 10 图胜负相反。432902 席 0 用 guild-picket 在第 11 轮转入拦截，第 22 轮胜，guild-release 第 7 轮放行、第 16 轮败。432908 席 2 恰好相反，前者第 26 轮败，后者第 29 轮胜。
- picket 的主动试探记录只出现于开放图 3 条分支，限次图为零。当前数据更能比较集结半径、放行时机与补给组合，尚不足以判断诱敌策略本身。下一步应额外记录采购结束至首次接敌之间的可用机动力、敌方侧翼和盾线空位，针对同一采购前缀比较多种释放时点。

## 复核与接入

[数据摘要](data/61375117612344b9b8d4577557b3d0511687eabf01b85b3a42a758aa2d3badca/summary.json) · [完整分组统计](fit/58528e906a109ac46cfebe5056597f675dfe99458803400967897bf0d4207105/summary.json) · [执行对照及逐图改判](contrast/890ac92208034c53ecdfbe7176cec35bf67ecd886a6240d8e7aec4c20042e2ab/summary.json) · [全 48 图训练的候选权重](fit/58528e906a109ac46cfebe5056597f675dfe99458803400967897bf0d4207105/model.json)

从 `scripts/mistvale-evolution-inlet-tide-ground-fit.mjs` 导入 `actor` 与 `readModel`，将 `actor(readModel())` 作为受保护的 runOne 驱动使用。每席独立初始化，复用同一个原版记忆。权重只供下一批训练对照。搜索端在同一时点用 `decide(model,x).pair` 读取两条候选。

```powershell
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-ground-transfer-play.mjs --audit
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-tide-ground-data.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-tide-ground-fit.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-tide-ground-contrast.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs --test --test-isolation=none tests/mistvale-evolution-inlet-tide-ground.test.mjs
```
