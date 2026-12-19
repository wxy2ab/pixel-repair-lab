# 52 个未胜席位的增量索引

训练读取本目录的新索引。原始 advance-rescue 的 done.purchases 漏掉了带 command/ 前缀的订单。这里单独修复来源归因，原始归档、训练进程及历史目录全部保持不变。索引只处理以往未胜的 SEARCH 席位，不能用于估计泛化胜率。

## 调用

```js
import {status,readIndex} from './scripts/mistvale-evolution-inlet-advance-rescue-index.mjs'
const state = status()
const db = readIndex(state.n)
const latest = db.panels.at(-1)
const corrected = latest?.results.map(t => ({arm:t.arm, purchases:t.purchases, label:t.y}))
const newSamples = db.samples.filter(t => t.rescueAdded)
const first = newSamples[0]
if (first) {
  const r = db.seat(first.i,first.seat)
  const source = r.attempts[first.sources[0]]
  const one = db.trace(first.id)
  console.log(source.purchases,one.data.hash)
}
```

- status() 只读最近的完整页，n 是已封存的四方案对照组数。remaining 是仍未胜的席位数。stage 1 对所有 52 席尝试，stage 2 只对第一轮未胜席位尝试。complete 要求原始完整汇总与索引核对一致。following 和 producerAlive 分别表示索引和生产任务的存活状态。
- readIndex() 默认读取最新连续页，可传页数固定训练快照，0 表示原始 192 席。训练时记录 summary.n 和 summary.key。records、samples、seat(i,seat) 和 trace(id,sourceIndex) 沿用 [旧索引](../inlet-advance-retry-index/README.md) 的约定。pairs 保留原有两套样本，新增的四方案比较来自 panels。每行 results[j].attempt 为对应席位 attempts 中的下标。相同地图、席位和指令哈希只获得一次总训练权重。
- purchases 是策略亲自发出的资源指令，严格匹配 command/conversion 和 command/growth。每条记录含物理指令 offset、回合、阶段、具体 action 和分类 kind。sell 是卖出资源，buy 才是购买资源。hero 记录实际雇佣，troop 记录普通招募，build、upgrade 和 capital 分别记录建造、升级与主城发展。建造大厅或卖出资源筹款均不能直接计为雇佣成功。command/clear 只移动腾位。
- economy 包括上述指令以及普通 AI 接手后的己方经济指令，未带订单标记的 stage 为 null。每页 baseline 为同席原局经济记录。统计 stats.tagged 和 stats.economy 分别按全部尝试计数，同一轨迹的重复执行也计入操作次数。用于轨迹训练时应选 samples 或 weight 为 1 的 attempts。cash 仅在来源明确记录时保留，不能据此断言具体成交成本。
- 每组都核对父局、历史哈希、预排顺序、前缀、物理席位、回执、全局指令哈希、订单及累积信用。未重算对局。直接读取早期局面时需另外提取当时的公开观察，不能把行动后的结果、实际采购清单或基于失败的筛选标签输入实战决策。

## 验证与跟随

首 33 组封存摘要为 `5efa1cdd5b4914d602b1111fadda10e34053569a36f1126b1e13f548b08727b9`。132 个分支共恢复 744 条带标记的资源指令，包含英雄 62 次、普通兵 250 次、建造 61 次及卖出资源 371 次。第 28 组 432744 席 1 的 line-6 分支在指定窗口招了两名 thornbow，11 回合取胜。line-5 同席落败。guild-5 建造了大厅但没有实际雇佣，guild-6 则实际雇佣了 durn。

在仓库根目录运行以下命令。前三行均只读。最后一行只用于跟随进程已退出、生产任务仍在运行时恢复，不要重复启动。

```powershell
node scripts/mistvale-evolution-inlet-advance-rescue-index.mjs
node tests/mistvale-evolution-inlet-advance-rescue-index.test.mjs
node scripts/mistvale-evolution-inlet-advance-rescue-index-follow.mjs --verify 33
node scripts/mistvale-evolution-inlet-advance-rescue-index-follow.mjs --follow
```

跟随进程约每 10 秒检查一次，只接收原始 done 已出现的完整组。补录已完成批次可使用 --snapshot，复核当前全部已收录页可使用 --verify。生产任务正常封存后，跟随进程写入最终 summary.json 并退出。
