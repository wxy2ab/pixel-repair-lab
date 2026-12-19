# 经济开局后的接战分支

仅用于限次城镇领主图。允许 `base`、`guild`、`line`、`caravan` 和 `foundry`。各开局重新实走到第一条可用提案，接战时间由当前开局独立决定。所有物理席的 V13.12 记忆均通过结构化克隆保存。四种经济策略的临时计数、腾位状态和控制器只在当前回合有效，因此可在新回合首令前重新构造。若将来加入有跨回合私有状态的策略，需要另存对应状态。

## 7155 的 1 号席

这是第 198 批双人 SEARCH 小图。Grid 上五种经济开局单独执行都在第 9 轮落败。原版开局接 `paired` 也在第 9 轮落败。把 `line` 补兵开局和 `paired` 协同集火结合后，第 10 轮获胜，损失 2 个单位。独立从第一令执行和从快照恢复的完整 206 令一致，指令哈希为 `9f3946541f68a50352ec5f94be522437f83bb66ce52d7f6cbc0084be53c0498c`。

|开局|首次接战前指令|实测控制器|后续指令|终局|
|---|---:|---|---:|---|
|原版|87|paired|75|第 9 轮败|
|guild|92|early|64|第 9 轮败|
|line|91|paired|115|第 10 轮胜|
|caravan|89|paired|56|第 9 轮败|
|foundry|91|paired|57|第 9 轮败|

原版和补兵方案第 8 轮都先由 9、12 号单位依次攻击 5 号敌人。补兵方案第 5–7 轮各出售 3 单位物资并招募一名 `boltguard`。首次接战时，补兵方案有 11 名己方单位、8 名远程和 1 名主将邻接护卫，原版为 9、6、0。补兵方案在两次集火后还继续招募，最后由 12 号单位击中敌方 1 号单位。这组对照说明相同的接战首令可以对应很不同的后续结果，尚不能归因到某个单独单位或一次采购。

测试用固定输出的评分头强制选择指定控制器，触发时机、观察、动作及结算仍通过真实 `driver` 和 `runOne`。此处没有检验学习模型能否自行选中胜法。实际记录保存在 `e4edd853eac48a743122c8e0567469f971ed8a88867c139e21adb1546259f487/` 的计划、汇总及五份 `games/*.json.gz`。读取用 `verified(dir, key, map, 1, 'line-paired')`，其中 `key` 为该子目录名。

## 调用及复核

```js
import {start} from './scripts/mistvale-evolution-inlet-ford-opening-fork.mjs'
// M 先安装 installKnownForts，mask 为 protectedView(M)，config 为 Grid 策略配置。
const trial = start(M, mask, map, seat, 'line', config)
try {
  let paid = trial.prefix.length
  if (trial.contact) {
    const {x,z} = trial.contact
    const branch = trial.run('paired', 200)
    paid += branch.paid
    console.log(x.round, Object.keys(z).length, branch.result, paid)
  } else {
    console.log(trial.result, paid)
  }
} finally {
  trial.close()
}
```

无提案时 `prefix` 包含整局指令，直接返回 `result`。有提案时 `prefix` 不含接战首令，`x,z` 均从受保护视图计算。每次 `run` 都恢复同一快照，`base` 继续原经济控制器，其余可选 `focus`、`paired`、`early`，底层仍执行该开局。预算按全部席位的实际指令计，默认为无限。截断时没有 `result`。头段只需计一次，重复运行也需计入每次的 `paid`。

运行 `node tests/mistvale-evolution-inlet-ford-opening-fork.test.mjs`。两项测试均通过。另一个样本是第 184 批 6654 的 1 号席，原版和 `guild` 均无提案并完整复现 Grid。7155 验证了五种原始路线和五个组合控制器，含回合中途截断、交替恢复和超过终局的预算。两图均已用于调试，不能用作独立评测。
