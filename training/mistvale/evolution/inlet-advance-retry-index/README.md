# 已封存 SEARCH 训练索引

索引摘要 `4555800dffd73bca0c9482c3a61d843bc09ce2572caab19c2f63ebe2206ac397`。以 Outlook flow 含第六轮 revisit 的索引和 confirm 六批索引为基准。补齐 70 席指定失败重试和 91 席配对实验，两者交集 25 席，并集 136 席。其余 56 席保留原历史。这里只核对封存数据，未重新运行对局。

| 对象 | 合并前 | 合并后 | 新增 |
| --- | ---: | ---: | ---: |
| 以地图、席位、指令 SHA-256 去重的轨迹 | 644 | 899 | 255 |
| 其中胜局 | 344 | 441 | 97 |
| 已有胜法的席位 | 122 | 140 | 18 |
| 原版未胜后救回的席位 | 27 | 45 | 18 |
| 原版已胜后严格改善的席位 | 20 | 33 | 13 |

96 图、192 席中，44 图双方均有胜法，52 图仍有一席未胜。失败重试独有救回 10 席，配对实验独有救回 2 席，双方均救回 6 席。要求胜利且回合数和损失均不增加，其中至少一项减少。15 席压过此前至少一条未被支配的胜法，其中 13 席首次改善原胜，另 2 席进一步改善。

1251 个来源引用指向 1073 份不同实战文件。相同轨迹在两套新增候选中重合 24 条，其中 5 条已存在于旧历史。按历史、失败重试、配对对照和配对候选的顺序去重，分别新增 144、1、110 条，包含 22、1、74 条胜局。唯一新增的旧模型对照胜局归于对照。按来源顺序分摊的增量仅用于记账。

## 读取

```js
import {readIndex} from './scripts/mistvale-evolution-inlet-advance-retry-index.mjs'
const db = readIndex()
const pending = db.summary.unresolved
const q = db.pairs.find(p => p.cohort === 'matched-wave')
const r = db.seat(q.i, q.seat)
const options = q.choices.map(t => ({x:t.x, arm:t.arm, hash:r.attempts[t.attempt].hash}))
const sample = db.samples.find(s => s.added && s.label.win)
const one = db.trace(sample.id)  // 原始 one，包含 data、orders、observations
```

- [records](records.json) 每席一条。attempts 保留全部来源，weight 为该席首次出现时取 1，否则取 0。traces 为去重后的终局标签，frontier 是未被支配的胜局哈希。
- [samples](samples.json) 每条唯一轨迹一行。sources 是在该席 attempts 中的下标。trace(id, j) 返回第 j 个来源，核对请求、链接、地图、初始随机流、逐令哈希和回执。
- [pairs](pairs.json) 中 control 和 choices 的 attempt 都指向同席 attempts。failure-selected 仅含既往全败的 70 席，利用整局历史选两个时点，各试两种方案。只能用于离线搜索。matched-wave 含 91 个公开触发时点，候选与对照有相同指令前缀。对照复用 82 条原版和 9 条旧模型路径。playerEligible 仅表示候选输入可来自公开局面。对局策略只读 x，筛选原因、终局、来源、前沿和控制标签均须隔离。训练与验证至少按 stratum 整组切分，防止相同规则的两图及双方席位跨组。
- 配对样本对照共 66 胜，全用 together 有 61 胜，全用 sprint 有 59 胜。离线找到胜法的数量不能证明实际选策比对照强。样本来自定向 SEARCH，未评估泛化胜率。

仓库根目录执行以下命令可复核 [汇总](summary.json) 和 [封存来源](plan.json)。

```powershell
node tests/mistvale-evolution-inlet-advance-retry-index.test.mjs
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-advance-retry-index-build.mjs --verify
```
