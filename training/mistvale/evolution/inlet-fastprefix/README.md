# 从封存训练局复查晚段走法

适用于 V13.12 对手、同一地图和席位、分歧前控制器不变的 SEARCH 分支。基准脚本从已封存的 contact-series 和 polish 中选取五条分支。它检查搜索集种子域、计划、批次链、父子链接、引擎和对手版本，并从开局复验父局。独立评测数据没有参与。旧脚本、任务及存档保持原状。

## 计时

同一进程内交替先跑普通版和快进版。下表均为进程 CPU 毫秒。前缀列包含建局、更新记忆、原生执行、轨迹核对和切点审计。整局列再计入切点以后的实际决策和战斗。

|地图|人数|策略|雾|前缀指令／全部|普通前缀|快进前缀|普通整局|快进整局|
|---|---:|---|---|---:|---:|---:|---:|---:|
|7410|2|early|全雾|186／298|1594|218|2875|983|
|6651|2|caravan|明图|404／491|5016|469|5829|1797|
|6649|3|base|全雾|502／542|1797|406|2063|750|
|6689|4|base|全雾|758／843|1703|469|2297|1094|
|6804|2|line|全雾|205／277|905|234|1453|750|
|合计||||2055／2451|11015|1796|14517|5374|

合计前缀提速 6.13 倍，整局 2.70 倍。再给两种方法都计入父局一次、子局一次的原生逐令复验，CPU 用时为 18063 和 8967 毫秒，约 2.01 倍。含复验的实际经过时间合计为 27053 和 12790 毫秒。未计载入样本、JS 启动、写盘及把改进局从开局再跑全决策的额外开销。每个样本只跑一对，机器有其他负载，不能把这组晚分歧速度直接外推到整个搜索队列。

## 保留的状态

- 所有指令继续经过原生引擎，战斗随机数、回合和残局进度由引擎推进。2055 条前缀指令中，2029 条复用归档，另外 26 条由经济控制器重新决定。每一条都核对席位、回合与完整动作。
- V13.12 经由 V13.11 至 V13.9 把跨回合记忆交给 V13.8。仅在基线实际接管时，使用受保护的当时视野调用 V13.8 的回合构造函数。不能在经济操作之前提前更新，也不能只重放棋盘。分歧前跳过基线的其余选招。早期接战控制器的跨回合标记仍由控制器按原顺序生成。历史指令只在视野边界外取用。
- 两条路径对照了前缀共 142 次接管、整局记忆更新序列摘要、切点完整棋盘摘要与随机数、各席记忆和终局记忆。原生快照只剔除了进程内的场次句柄 ffaId。切点必须在指定席位的完整回合开始前。分歧后恢复所有席位的完整选招。
- 两条路径都与已封存子局逐令相同，整局对象摘要含观测和命令，也与原件相同。原生复验回执匹配，无修复。只记录审计摘要，未保存可读的内部棋盘或决策用隐藏状态。

## 接入方式

从仓库根目录执行 `node tests/mistvale-evolution-inlet-fastprefix.test.mjs` 可核对输入边界和封存结果，无需对局。重新测量使用 `node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-fastprefix-bench.mjs`。每次测量按结果摘要另存，原始记录见 [计划](cc7af38a11153ab76f5a411b8ac0301d87a781e89afd912682e323504263d060/plan.json) 和 [计时](cc7af38a11153ab76f5a411b8ac0301d87a781e89afd912682e323504263d060/timing-bbec609f9cbada6284808bf864db520d20bacc9a67fb765b2a5f62f76860cf69.json)。

新脚本可直接导入 [branch](../../../../scripts/mistvale-evolution-inlet-fastprefix.mjs)。调用方使用 native、installKnownForts 和 protectedView，并负责按 [基准](../../../../scripts/mistvale-evolution-inlet-fastprefix-bench.mjs) 认证上游 SEARCH 来源、控制器、引擎及父局回执。branch 的输入校验只检查种子域、地形、指令摘要、策略范围和分歧点等必要条件，不代替上游认证。

同一位置的三种编辑公用同一个父局。下例 parent 为已复验的归档对象，previous 是该局的完整编辑列表，proposals 的每项有 point、method 和 action。保持父局不变，逐个计算并先保存所有尝试，随后再更新最佳局。

```js
const siblings=proposals.map(({point:{round,offset},method,action})=>{
  const edits=amend(previous,{round,method})
  const {one,stats}=branch(M,mask,map,seat,{group,arm,edits},parent.one.data,offset)
  assert.deepEqual(one.data.trace[offset],[seat,round,action])
  const receipt=check(M,map,one,seat)
  assert.equal(receipt.repairs,0)
  assert.equal(receipt.hash,one.data.hash)
  return {one,receipt,stats,edits}
})
```

amend 来自 inlet-revisit-rank。每个候选保留父局已有的早晚编辑，只在尚未编辑过的一回合插入新规则。对准备接受的改善，沿用 polish 的完整重算要求，从开局用原控制器重跑并对照整局摘要。提优后从新父局重新提取 options。原生 check 证明指令合法与回执一致，控制器能否独立产生同一条轨迹需用完整选招另验。

每个候选都单独轻量快进，三个候选无需额外封装。大量同点分支可考虑 [turnCache](../../../../scripts/mistvale-evolution-inlet-polish-cache.mjs)，它以一次完整选招建缓存，目前只覆盖有限制路线。不能把其他场次的快照或旧后缀移植到新父局。固定接战方案使用 `{arm:'base',contact:'early'}` 等，和编辑列表互斥。

本次实测只有表内五个分支，polish 部分只有 leaders 的 finish 和 cover 单次编辑。其他受支持的策略、多次编辑的完整对局仍需对应复验。更换基线版本、增加持久状态或允许基线接管后再做额外干预时应重新检查记忆更新边界。开局即发生分歧时直接走原有完整决策路径。
