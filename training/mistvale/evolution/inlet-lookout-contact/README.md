# 首次接战时是否应该换策

使用已封存的 SEARCH 对局比较同席继续原走法和改变战术的结果。没有启动新对局。只覆盖有限城镇行动、击杀主将规则。新分布每 36 张地图中有 12 张具备完整的实战分支，保留其中所有 36 个席位。旧分布从 v13.12 进入接战，新分布从 Ford 实际已选开局进入接战。两种分布分开统计。

## 输入和匹配

- Lookout 的 interim 版只用旧批次 184–191。接战模型使用 192–200 的 324 席，201–203 的 108 席只用于校准统一门槛。旧批次 204–210 和新分布 1–6 只供历史对照。
- 同地图、同席、同地形匹配，校验原走法的完整终局、轨迹链接和来源封条。分支取已选开局对应的路径。以当前指令执行前的偏移计数，分支位置为 spent 减一。只用不晚于首次干预的最近一次当事方公开观测，可包含同回合首令前观测。无点或无接战时，两种模型都继续原走法。
- 核心版用接战当下 32 个公开特征估计继续走的胜率。Lookout 版仅替换这一概率，使用最近观测中的 301 个公开字段。两者共用每种战术对原败局的救回率、对原胜局的破坏率、新增超时风险和门槛。采用概率加权的救回收益，扣除 1.1 倍丢胜风险与 0.25 倍新增超时风险，超过 0.10 才换。干预只发生一次。运行时不查看原终局。

## 已观察到的差异

旧分布 [204–210 完整留出](beb8f00667481cff99ad118fb64009712903de4939c65848cdf66b99578c0f9e/closed-reserved-210.json) 共 84 图 252 席，继续原走法 82 胜，核心版 83 胜，Lookout 版 84 胜。Lookout 救回 7 席、丢掉 5 席，超时从 5 增至 8。相对原开局胜率差为 +0.794 个百分点，95% 区间为 −1.587 到 +3.175 个百分点，尚不能确认有稳定收益。

新分布前两块 24 图 72 席，继续原走法 22 胜，核心版 23 胜，Lookout 版 19 胜。Lookout 救回 1 席、丢掉 4 席，较继续原走法多 4 次超时。整图配对自助抽样 95% 区间为 −9.722 到 +1.389 个百分点。

在有观测的 67 席中，Lookout 对继续原开局的预测合计 20.20 胜，实际 20 胜。但它选择换策的 12 席中只预测原开局能赢 2.73 席，原开局实际可赢 7 席，换后仅赢 4 席。4 次丢胜中有 3 次用的是同回合首令前观测。即使整体胜率接近，仍需单独检查会触发换策的局面。以上是首两块的历史诊断，不能当成独立盲测或发布依据。

## 复核与追加

[档案](beb8f00667481cff99ad118fb64009712903de4939c65848cdf66b99578c0f9e/)中的 ticket.json 保存门槛与校准表。每页 closed-historical-N 或 closed-reserved-N 的 now 为当页，all 为该分布的累计，不要重复相加。报告的 a 为干预方胜局，b 为对照胜局。每张独立地图的所有席位一同重采样，按人数分层。

从仓库根目录依次运行。--run 追加完整页，--verify 只复核已封存页。将 --run 换为 --follow 可持续等待上游，读完 6 块和 7 页后退出，也可在档案目录放置 STOP 文件停止。

```sh
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-lookout-contact.mjs --run
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-lookout-contact.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-lookout-contact-review.mjs
node tests/mistvale-evolution-inlet-lookout-contact.test.mjs
```
