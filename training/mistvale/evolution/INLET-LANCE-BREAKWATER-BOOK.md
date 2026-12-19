# Breakwater 复盘胜局和待探索席位

[脚本](../../../scripts/mistvale-evolution-inlet-lance-breakwater-book.mjs) · [回归测试](../../../tests/mistvale-evolution-inlet-lance-breakwater-book.test.mjs) · [历史反例复核](../../../scripts/mistvale-evolution-inlet-lance-breakwater-evidence.mjs) · [初始清单](inlet/lance-breakwater-book/5dea48365d52875a8a468ce446387962d338b6a09e13d17a4ddc6386c2f17eb4/base.json)

只处理 SEARCH。沿用 [panel(9)](../../../scripts/mistvale-evolution-inlet-lance-breakwater-source.mjs) 的 205 至 210 批与序列 1 至 9，限定第 5 回合可选择招募、五个开局均未胜的 **182 图、258 席**。旧图上搜索到的胜法可以用来研究触发条件。实战中玩家看不到终局，不能直接查图号选择胜法，也不能凭这里的数字估算新地图胜率。

## 首次封存样例

[前 36 步](inlet/lance-breakwater-book/5dea48365d52875a8a468ce446387962d338b6a09e13d17a4ddc6386c2f17eb4/progress-35.json) 中有 29 次搜索实际改变指令，新增 2 个历史档案没有胜法的席位。此时共 33 席有解，225 席仍待探索。59 条去重胜局中有 36 条位于各席的帕累托前沿，3 席保留了多个前沿方案。这是一个固定进度点，后续以最新完整事件链为准。

| 原图和物理席位 | 新策略 | 首条不同指令所在回合 | 胜利回合 | 损失 |
| --- | --- | ---: | ---: | ---: |
| [7534，席 1](inlet/lance-breakwater-book/5dea48365d52875a8a468ce446387962d338b6a09e13d17a4ddc6386c2f17eb4/entry-8.json) | base → screen | 13 | 32 | 24 |
| [7462，席 0](inlet/lance-breakwater-book/5dea48365d52875a8a468ce446387962d338b6a09e13d17a4ddc6386c2f17eb4/entry-21.json) | base → stride | 5 | 32 | 33 |

## 如何复查

在项目根目录运行。查询命令只读已发布的记录。

```powershell
node --import ./scripts/mistvale-evolution-input-cache.mjs ./scripts/mistvale-evolution-inlet-lance-breakwater-book.mjs --status
node --import ./scripts/mistvale-evolution-input-cache.mjs ./scripts/mistvale-evolution-inlet-lance-breakwater-book.mjs --pending
node --import ./scripts/mistvale-evolution-input-cache.mjs ./scripts/mistvale-evolution-inlet-lance-breakwater-book.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs --test --test-concurrency=1 ./tests/mistvale-evolution-inlet-lance-breakwater-book.test.mjs
```

`read()` 返回同一版本的一致前缀。用 `through` 和 `key` 记录引用的是哪一次进度。`through` 表示已处理的调度步数，包含策略已获胜且完成一次复搜后跳过的步骤，实际新增对局数见 `summary.played`。每个 `entry-N.json` 都带上一条记录的摘要、上游封存摘要及本席合并后的摘要。每满 12 步保存一份 `progress-N.json`。

```js
import {read} from './scripts/mistvale-evolution-inlet-lance-breakwater-book.mjs'
const {key,through,summary,seats,pending}=read()
const unsolved=pending.filter(t=>t.type==='rescue')
const needNewTactics=unsolved.filter(t=>t.status==='expand')
const options=seats.flatMap(t=>t.wins.filter(y=>t.frontier.includes(y.hash))
  .map(y=>({i:t.i,seat:t.seat,rounds:y.rounds,losses:y.losses,sources:y.sources})))
```

## 合并和改进标准

- 历史档案首先复核 31 席、57 条胜局。复核时按同图、同实体席位、同战斗随机数起点，对照原生指令、终局、修补数和回执。历史脚本中的 `keep` 是旧选择。这里统一以 Harbor 实际的 `both` 路线为父局，重新计算第一条不同指令，保留原试验的参考路线。即使两个父局都输了，首次分歧也可能不同。
- 新数据只接收 [sweep](../../../scripts/mistvale-evolution-inlet-lance-breakwater-sweep.mjs) 已连续封存的 `closed-N`。逐步复算排序、原对局成本、选择承诺、结果摘要和搜索器状态。逐条打开相应的原始记录及父局，核对指令哈希、战斗随机数、零修补、第 5 回合前缀和首处分歧。没有模拟或重打对局。未完成的尝试不计入。
- 同席同一条完整指令轨迹只算一次。每条胜局的 `sources` 保留各个方案及对应凭据，`file` 以 `training/mistvale/evolution/inlet` 为基准。不同席位的相同轨迹不相互替代。复用同一胜局出现不一致的终局或分歧位置时拒绝合并。
- `wins` 保留全部胜法，`frontier` 保存帕累托前沿的轨迹哈希。仅当另一个胜局回合与损失都不增加、至少有一项更低时，才把该胜局移出前沿。相同成绩的不同执行方式都保留。原优化器未接受的权衡方案也进入比较。每次实测含失败的结果与第一条分歧保存在 `attempts`。
- `summary.afterR5` 只计至少有一条胜局与 Harbor 原局完整对齐到第 5 回合结束的席位。它说明命令历史一致，不能保证控制器内部记忆相同。实际切换仍需按原生规则复验。
- `summary.added` 是 sweep 独有的翻胜席数，`overlap` 是两边都找到胜法的席数。`solved = history + added`，不把相同席的第二条胜法计成又解一席。
- `pending` 中未解席优先，其余为可继续优化的胜局。每行 `remaining` 从当前父局的六个战术中剔除已经实际试过的。即使旧档案有同名战术，也可能是另一种执行方式。`scheduled` 表示还有未试方案，`revisit` 表示上游已停止复搜但仍有剩余方案，`expand` 表示本轮菜单已遍历，需要新方案。清单本身不触发对局。

## 启动与续接

版本目录为 [inlet/lance-breakwater-book/5dea48365d52…](inlet/lance-breakwater-book/5dea48365d52875a8a468ce446387962d338b6a09e13d17a4ddc6386c2f17eb4)。首次运行生成 `base.json` 和 `plan.json`。同一版本只允许一个写入进程。`--follow` 每 20 秒检查新增封存，在上游完整封账或本目录出现 `STOP` 时退出。一次性追到当前已封存进度用 `--run`。重启时先核对已有事件链和原始提交再接续，无须重打任何对局。`--verify` 会额外从最初的原始轨迹完整复查已经合并的范围，耗时高于日常查询。

```powershell
node --import ./scripts/mistvale-evolution-input-cache.mjs ./scripts/mistvale-evolution-inlet-lance-breakwater-book.mjs --follow
```
