# 24 图指定席位的 SEARCH 训练索引

[首份 24 席全覆盖快照](./53e8adb930a0b10cfc6a2838ba4ae99c8db1b2d8d767bf3061db545010b3fe31/summary.json)有 336 次尝试、279 条不同轨迹、43 条胜局。原版胜 4 席，补搜另得 20 席。最后一席 432575 / 2 的 [雇佣英雄与招募普通兵的成对回放](../INLET-OUTLOOK.md)也已核对。下方数字保留各历史截面，训练请取单份快照。

以 ground-recheck 的 [24 图封存索引](../inlet-ground-recheck/index/384b81c5d4aa11e2df78b530fbe970c52fef4a18413336730c88ea16891149c1/summary.json)为基准，读取 quartet、trio 和 patience 的已提交记录。每份快照完整包含父档案，使用时取一份即可。相同地图的其他席位不在这张表里。未发起新对局。

[首版](./f1a9d39f75690c43184ead33d0200b9aa6d73f237396f96a90d01e5c317be502/summary.json)含 271 次尝试、232 条唯一轨迹。[增量快照](./3cda3131bedb589304bff372ff5c4a4c87e8cfbdbd4cc976dca181dc14e1ad82/summary.json)另纳入 432557 席 2 顺次完成的四次尝试，只有一条是新轨迹，共 275 次尝试、233 条唯一轨迹、40 条胜局、21 个有解席位。两版都保留失败走法和重复尝试的来源。

## 读取

在仓库根目录用 Node ESM 读取。每条样本的唯一键来自地形摘要、指定席位和完整指令轨迹摘要。跨训练库合并也按此键去重。

```js
import {readSnapshot,examples,replay} from './scripts/mistvale-evolution-inlet-ground-ledger-index.mjs'
const key='3cda3131bedb589304bff372ff5c4a4c87e8cfbdbd4cc976dca181dc14e1ad82'
const {plan,records,signals,samples,summary}=readSnapshot(key)
const row=records.find(r=>r.i===432604&&r.seat===1)
const win=examples(row).find(a=>a.arm==='chase-0')
const prior=replay(row,win.continuation.control)
const current=replay(row,win.link)
const x=signals.find(f=>f.id===win.continuation.fork).x
```

- `samples` 每条不同轨迹一项，`label` 仅供监督训练。对单席用 `examples(record)`。完整尝试在 `record.attempts`，其中别名权重为 0。训练和验证按地图拆分，避免同图不同走法跨组。
- `plan.cut` 记录每个生产任务取到的进度。quartet 和 patience 只读取逐步扩展的 sealed-N 及对应回执。trio 每个 page-N 独立提交，按链核验，有总封条时再核验。第一版 reserve 只取成功封存的 page-1，之后无回执的异常局未计入。
- `switched` 是选择器决定切换的时刻，`trigger` 仅指回放中直接核对到的拦截命令或切换回合带同一决策标签的命令。没有这类通知时，仍可由 `diff` 核实轨迹是否改变。不能用切换次数代替执行次数。追击分支另用 `continuation` 保留相对原 march 的真实分歧，`fork` 指向指令发出前的公开观测。

## 更新和复核

生产任务继续运行时，重复执行第一条命令即可得到新快照，旧快照保持不变。第二条命令按给定快照的原始截面验证，忽略后续进度。

```sh
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-ground-ledger-index.mjs --snapshot
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-ground-ledger-index.mjs --verify 3cda3131bedb589304bff372ff5c4a4c87e8cfbdbd4cc976dca181dc14e1ad82
node --import ./scripts/mistvale-evolution-input-cache.mjs --test --test-isolation=none tests/mistvale-evolution-inlet-ground-ledger-index.test.mjs
```
