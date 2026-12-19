# 四席 SEARCH 训练快照

[本次快照](./dd1f22ab5ae789a59bdeaa722123055daceb7573e4d337e252181493068636e5/summary.json)完整包含上一版四席 relay 索引。训练时用这一版覆盖上一版的同一批席位。两份快照直接拼接会重复计入旧数据。

| 地图与席位 | 尝试 | 不同轨迹 | 胜局 | 非支配胜局 |
|---|---:|---:|---:|---:|
| 432009 / 1 | 34 | 18 | 2 | 1 |
| 7599 / 0 | 36 | 29 | 1 | 1 |
| 7875 / 1 | 17 | 13 | 1 | 1 |
| 432006 / 1 | 31 | 12 | 1 | 1 |
| 合计 | 118 | 72 | 5 | 4 |

在仓库根目录用 Node ESM 读取。样本 ID 由地形摘要、物理席位和完整轨迹摘要共同计算。跨索引并入时继续按这个 ID 去重。

```js
import {readSnapshot,replay} from './scripts/mistvale-evolution-inlet-keepguard-index.mjs'
const key='dd1f22ab5ae789a59bdeaa722123055daceb7573e4d337e252181493068636e5'
const {samples,records,rescues,signals}=readSnapshot(key)
for(const result of rescues){
  const row=records.find(r=>r.i===result.i&&r.seat===result.seat)
  const before=replay(row,result.control.link).data.trace
  const after=replay(row,result.link).data.trace
  const observation=signals.find(t=>t.id===result.fork).x
  console.log(result.arm,observation,before[result.offset],after[result.offset])
}
```

- `samples` 每条唯一轨迹一项，`label` 是终局监督标签。若直接读取 `records[].attempts`，只给 `weight === 1` 的记录计权。保留的重复尝试仅用于追溯。
- `signals` 的 `x` 是发出该条指令前的公开数值观测。训练划分应以地图为组，回放路径、完整地图配置、分叉结果和终局标签不作为实时特征。
- `rescues` 是三条新增胜局指向同开局旧败局的对照引用，不额外计权。7599 的 `matched` 还指向相同储备量与执行方式下的过桥旧败局。分叉偏移从 0 开始，前缀不含第一次不同的指令，两个后缀均包含它。

复核命令只读取封存数据并回放已有动作，不生成新对局。

```sh
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-keepguard-index.mjs --verify dd1f22ab5ae789a59bdeaa722123055daceb7573e4d337e252181493068636e5
node --import ./scripts/mistvale-evolution-input-cache.mjs --test --test-isolation=none tests/mistvale-evolution-inlet-keepguard-index.test.mjs
```
