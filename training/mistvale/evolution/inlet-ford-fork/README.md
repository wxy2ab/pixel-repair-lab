# 首次接战的原生分支

`scripts/mistvale-evolution-inlet-ford-fork.mjs` 只需要当前引擎、受保护视图、原图、物理席位和接战前指令数。接战偏移来自同图同席已核验的 `ford-feed` 行。没有接战的席位没有可用分叉点。准备函数检查该偏移确实是指定席位的回合起点，并要求此时己方主将存活。首次触发的判定沿用上游，准备函数不再自行寻找接战机会。

```js
import {prepare} from './scripts/mistvale-evolution-inlet-ford-fork.mjs'
// M 已安装 installKnownForts，mask 为 protectedView(M)，由调用者统一管理。
const fork = prepare(M, mask, map, row.seat, row.offset)
let paid = fork.prefix.length
try {
  for (const arm of ['paired', 'early']) {
    const branch = fork.run(arm, 100)
    paid += branch.paid
    if (branch.result) {
      const all = [...fork.prefix, ...branch.trace]
      console.log(arm, all.length, branch.result.winner)
    }
  }
} finally {
  fork.close()
}
```

前缀由各席 V13.12 按真实规则从初局下到目标偏移，所有决策经过受保护视图并隐藏种子。首令前保存引擎快照和所有物理席的独立记忆，不注入档案指令、记忆或终局。每次 `run` 都从这一位置重新开始，恢复全体记忆并为目标席创建新的 `base`、`focus`、`paired` 或 `early` 控制器。其余席仍用 V13.12。调用结束后仅 `close` 释放此局，不卸载外层共享视图。

预算按所有物理席实际执行的指令计，每条轨迹元素为 `[seat, round, action]`。头段只付一次，首次和重复分支均按实际续走的 `paid` 计费。默认预算或 `Infinity` 走到终局，超出终局的额度不扣。零预算返回空后缀。中途截断不返回 `result`，不应计作自然超时或失败。允许重复执行别名以核验一致性，实际搜索是否跳过同解由调用端决定。

## SEARCH 复核

运行 `node tests/mistvale-evolution-inlet-ford-fork.test.mjs`，2 项测试通过。两张短局均为双人图，仅核对控制器和计费，未据此推断胜率或多人复现率。

|图与席位|首令提案标记|共用头段|原版续走|常规集火续走|配合续走|提前集火续走|
|---|---|---:|---:|---:|---:|---:|
|7155 / 1|011|87|60|60|75|76|
|7410 / 0|111|209|81|70|70|70|

8 个完整分支拼回头段后的指令序列摘要与原档相同，逐项终局一致。7155 的集火分支全程未介入，7410 的提前与常规集火同解。测试还覆盖了中间插入其他分支后重复执行、0 令、3 令、终局前少一令、恰好走完、超过终局 999 令、无上限、回合中途建点拒绝，以及释放后禁止续走。
