# 接战后按下一条指令分组选策

2026 年 12 月 18 日。仅使用封存的 SEARCH 对局。新增[接战控制器](../../../scripts/mistvale-evolution-inlet-junction-policy.mjs)、[只读回放](../../../scripts/mistvale-evolution-inlet-junction-replay.mjs)和[测试](../../../tests/mistvale-evolution-inlet-junction.test.mjs)。现有模型、队列和归档保持原样。

## 何时需要再次选择

[旧接战选择器](../../../scripts/mistvale-evolution-inlet-contact-policy.mjs)在第一次可能干预时选定整局走法。实际对局中，不同方案可能先移动同一个人、发同一条军令，几轮后才有不同的射击或轮换选择。

截至[前向训练第 121 张图](inlet/contact-forward/bd773a008d35110b9ec1008ed419f212a4334849ff29962b782f52547dffc550/step-120/closed.json)，只统计其中先冻结模型再开打的 115 图、344 席。原版赢 113 席，旧现场选择器赢 109 席，四种方案中至少一种能赢的有 151 席。最后一项需要事后比较。在三种接战方案都能立即介入的 212 席中，focus 与 early 的完整轨迹均相同。focus 与 paired 有 41 席连首次干预的指令都相同，但这 41 席中有 37 席后续走法不同，8 席胜负不同。数据来自训练区，不能换算为独立胜率。

新控制器同时保留 base、focus、paired、early。每个存活方案在当前公开视野提出下一条合法指令。实际指令只有一种时直接执行，保留所有同令方案的内部队列。出现多种指令时，选择器返回一个仍存活的方案名，执行该方案的指令，同时保留提出相同指令的全部方案。下一步重新比较。回合结束后照常换人，轮到本席时再用最新视野计算。已走出不同指令的方案不能重新并入。

例如第 7414 图席 1 的分组过程如下，指令偏移从零开始。

|回合|全局指令偏移|可选方案组|本次固定复查|
|---|---:|---|---|
|17|386|base 或 focus、paired、early 的共同军令|选后者，40 号发出奋进|
|17|387|focus、early 或 paired|取 focus 所在组，重新观察到军令已用|

## 调用约定

与现有 game 的 driver 接口兼容。调用者使用与训练一致的 V13.12、installKnownForts、protectedView 和 checked，逐次向 next 提供最新视野，种子清零。每局、每席单独创建状态。下例演示一个固定偏好，便于重现原轨迹。

```js
import {player} from './mistvale-evolution-inlet-junction-policy.mjs'
const build=player(({x,options})=>{
  const offered=options.flatMap(t=>t.arms)
  return offered.includes('focus')?'focus':offered[0]
})
const one=game(M,mask,map,seat,build)
```

- 选择器只能读取独立副本中的 x 和 options。x 包括人数、回合、己方阵容、可见威胁、剩余军令和集火机会。flags 标明三个干预控制器在当前这一步是否主动发令。options 包括本组候选名、指令种类和单位类型。攻击可见敌军时还可见目标类型、生命和距离。输入不含地图编号、种子、随机数、单位编号、归档指令、终局或未探索敌军。不同指令可能具有相同的简略描述，以组内的方案名区分。选择器返回的名字必须在某个选项里。
- 原策略外层提交的单份有状态基线不足以复现多条接管历史。这里专用 M.v1312Turn。只有上次记忆是同一份、且本回合在同一指令位置接管，才能共用一次基线决策。不同位置的接管从各自先前记忆复制并独立推进。设置 `{share:false}` 关闭共享，供对照。此控制器不适用于任意自定义基线。
- 只提交最终指令与实际参与的干预方案，不向外传递淘汰方案的预演事件。observations 对真实分叉每处记录一次 x、options、picked，外层另附偏移。需要学习时，可以用共同前缀与同一选择历史对应的训练局补充终局标签。比较一个尚有多个候选的组时，应固定后续选法，或使用其他地图拟合的后续策略。事后从组内挑最好的终局会偏向候选较多的组。

## 实测复查

[来源计划](inlet/contact-series/4e622b80734b3ede1b7d390cb9b121e3db624589b3d36b65f4cd3c18a4de72f7/plan.json)核对到第 91 页的固定链摘要。四图均为限次领主战，按初始地图、对手版本、战斗随机状态、席位和轨迹链接核对。下表的固定偏好用于检查能否重现原始路径。

|图／席位|迷雾|复算方式|分叉位置|核对指令|
|---|---|---|---|---:|
|7515／0|局部|全席重新决策，偏好 base|整局无分歧，选择器调用零次|94|
|7414／1|完整|目标席重新决策，偏好 focus|同回合偏移 386、387|1332|
|7420／2|局部|目标席分别偏好 focus、paired|第 13 回合偏移 353 先分组，第 16 回合偏移 502 再分组|587、594|
|7155／1|完整|全席重新决策，偏好 early。另关闭共享重算目标席|第 8 回合偏移 87，base 与 focus 同组，paired、early 各自一组|163、163|

六次复算共核对 2933 条指令，包含同一路径的两种复算。每次均从开局使用原生引擎，对照全部指令、指令摘要、战斗结果和原生复验回执，修复数为零。仅重算目标席时，其他席的已封存指令在策略边界之外逐令重放，任何偏离立即停止。另做了隐藏敌军变化、命令目标和武器变化、回合间记忆隔离、无效选择等单元测试。五项测试均通过。

从仓库根目录运行 `node --import ./scripts/mistvale-evolution-input-cache.mjs tests/mistvale-evolution-inlet-junction.test.mjs`。仅查看复查分组可运行 `node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-junction-replay.mjs`。没有本地样本时，测试跳过真实回放项。

当前验证的是何时可以重新选、重选后能否保持真实轨迹和可见性。没有拟合新的选策权重，没有测量大批量运行成本或证明胜率提升。无法恢复先前已经淘汰的方案，也没有处理接战之前就失利的情况。
