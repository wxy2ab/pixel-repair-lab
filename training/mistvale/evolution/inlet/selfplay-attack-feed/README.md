# 自动攻击偏好训练数据

`scripts/mistvale-evolution-inlet-selfplay-attack-feed.mjs` 导出 `root` 和同步函数 `read(b)`。本版 `root` 是 `training/mistvale/evolution/inlet/selfplay-attack-feed/25a19e8fcb5634c49439c915890051465ee4f57e9571f7e1a91fb0856d219433`。只消费 Watchtower Active 中已封存的 SEARCH 页，共 36 页，`b` 从 0 开始。每页 6 张完整地图、18 个物理席位。脚本只读上游，不选择候选、不启动 AI 对局。

```js
import {root, read} from './scripts/mistvale-evolution-inlet-selfplay-attack-feed.mjs'
const {rows, labels, pairs, receipt} = read(0)
console.log(root, receipt.stats, labels[0]?.v.length)
```

读取前可检查 `root/closed-<b>.json` 是否存在。`read(b)` 先核对本页及之前各页与上游的回执链，再校验本页所有文件摘要。缺页或内容不匹配时抛出异常。每页只在所有数据写完且核对通过后生成回执。

## 数据语义

- `rows` 保留全席位。每条有 `i,seat,terrain,players,arm,empty,remnant,first,prefix,from,results,links`。地图与席位是连接键。`first` 给出原攻击、候选、实际命令偏移和可见局面估计。`prefix` 是分叉前整段全局命令的摘要。`from` 指向实际执行的策略，`links` 连接原生轨迹。原开局均败的席位标记为 `empty`。主将死亡后由引擎接手的动作标记为 `remnant`，同无候选席位一样保留覆盖记录，均不产出标签。
- `labels` 按同一席位、同一决策中真实执行的不同替换攻击各存一条。每条有 `i,seat,k,aliases,v,w,won,delta,better,preference,b,y`。`k` 是实际执行的策略，`aliases` 列出所有命中同一动作的策略名，包括自身。`b`、`y` 分别为原局和替换终局，含命令散列、胜者、胜负、超时、回合、损失、命令数。`won` 是原局是否胜出，`delta` 是换招后是否获胜减原局是否获胜。`better` 标出原败转胜或同胜时回合与损失无一变差且至少一项更好。`preference` 换招更优取 1，原局更优取 -1。双败及两种胜法各有取舍均取 0，保留两条终局。双败不能作为原方案更优的证据。
- `pairs` 按原行动与不同换招之间的全部无序组合各存一条，字段为 `i,seat,left,right,w,delta,preference`。右侧更好取正，`shoal` 是原局。通过 `rows.results` 查找两边终局。候选池中未执行的动作不提供终局标签。
- 两种标签表各自按席位给出总权重 `3/players`，再按该席的替换数或组合数均摊为 `w`。训练时分开使用，避免重复计权。可直接给线上学习头的输入是 `labels[].v` 的 33 个局面与差值特征。索引、轨迹、终局、原局是否胜出等留作分组、检验或监督。按整图分组，滚动评估时先用更早页训练，冻结模型后才打开当前页。

原局与替换局在同一地图、同一席位及相同命令前缀下，由同一个单位更换第一次符合条件的攻击。换招后本回合剩余动作会重新规划，下一回合交还原策略。偏好反映这一整段后续效果，不能归因于即时伤害。所有分支按真实终局计分，未限制相同的指令开销。

## 运行与复核

在仓库根目录运行。同步与持续跟进共用写锁，二选一。持续跟进时每 15 秒检查下一页，发现 `root/STOP` 文件会在页间退出。验证不持写锁。指定数字时表示从第 0 页起验证的页数。

```powershell
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-selfplay-attack-feed.mjs --run
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-selfplay-attack-feed.mjs --follow
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-selfplay-attack-feed.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-selfplay-attack-feed.mjs --verify 1
node --import ./scripts/mistvale-evolution-input-cache.mjs --test tests/mistvale-evolution-inlet-selfplay-attack-feed.test.mjs
```

`--verify` 从原始回执、命令轨迹和封存页重建数据，校验原局与分支零修复、同前缀、攻击替换及别名，回放到原决策点判定主将是否仍在场，并在迷雾边界内重算候选。页 0 的回执散列为 `9388391260019a86bb23be7b11b3b4f29b93056cfb25036c87bbb5a7f94e1e3b`。15 个决策点产生 17 个独立换招、19 对比较。换招负转胜 2 条、胜转负 2 条、双胜 4 条、双败 9 条。每条是一次具体执行结果，这些次数不能代表新图胜率。
