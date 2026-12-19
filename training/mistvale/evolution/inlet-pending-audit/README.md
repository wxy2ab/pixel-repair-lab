# SEARCH 未胜席位与待试走法

本次封存号为 `de92197a5bac747be877d0c919fecae5c9607deb22519b65a5718d97ddb5ebde`。只核对已有训练记录和排程，不做新实战，不改变任何训练器或浏览器版本。候选的胜负、地图编号、历史结局和去重证据只能用于离线选题。

## 1,109 席去了哪里

历史参照为 archive/extra 的 `3b532e25…`。原有 1,109 个未胜席位分布在 776 张图上。已有胜法的 7193、7459、7534 各为席位 1，剩下 1,106 席。后续地图带来 10 个新未胜席位，新截面共 1,116 席，分布在 781 张图上。这里的未胜只指由这个席位执行的已试方案都没有获胜，一张图可以有多个未胜席位。

已有 706 席出现在其他任务中，含 234 席同时出现在多条队列。按席位去除重合后，旧集合留下 400 席。加上新图的 10 席，可安排 **410 席，298 张图**。本次同图其他席已排队的限制没有额外删掉候选。

|其他队列|涉及未胜席位数|
|---|---:|
|开局与第五回合组合 pivot-forks|665|
|接触战 contact-series|204|
|补给窗口 supply-window|40|
|持续补给 supply-duration|40|
|改变第二次攻击目标 mix|41|

按封存进度保留这些预订。已结束但尚未并入快照的试验同样暂时保留，以免重复启动。统计的是任务清单，不能保证每个干预条件都会触发。polish 只作用于胜局。复刻与配对实验使用新地形，原图编号仅作来源，不因复刻而冻结原图。supply-recovery 从已存在的对局中重新选策，不占用额外席位。

## 哪些失败值得换思路

按既有策略分组，要求两组各有两个不同执行标签，四条完整命令轨迹互不相同，且均与基线不同。保存四条轨迹的来源页、标签与哈希。同一路径换名、与基线重合或两个组共用一条路径都不能凑足四条。分组是对实现的归类，不能保证策略在统计上独立。

|场景|可另排席位|满足两组各两条|至少半数轨迹 15 回合内非超时完局的领主战|
|---|---:|---:|---:|
|开放领主|133|33|127|
|开放歼灭|153|4|不适用|
|城镇限次领主|72|66|8|
|城镇限次歼灭|52|34|不适用|

共 137 席达到上述标准。另有 261 席至少一组有两条实现但未达到四条标准，2 席证据不足，10 席与基线完全相同。开放歼灭特别缺第二组执行，适合在突进之外尝试护卫或收尾。开放领主局的短局密集，适合优先验证提前掩护与避险。这里按整局时长分组，不能据此判定具体领主死亡时间。

- **执行没触发。** 432149、432153、432187、432179、432182、432186 共 10 席。核查 10 条基线与 46 条干预回执，干预脚本的指令列表全部为空。所有席位至少行动到第 6 回合。应先检查可用动作和触发条件，再评价战术。逐项证据见快照内的 `unchanged-receipts.json`。
- **多种走法都失败。** 432164 的席位 2 有 8 条不同轨迹，全部超时，含 cover、finish、relay、screen。建议用相同招募开局比较后续补前排与预留补给。432170 的席位 1 和 3 各有 5 条轨迹，均有 4 条超时。
- **先做一批可比试验。** `selected.json` 从胜利条件、城镇规则与人数构成的 12 组里各取 3 张图，每图一席，按失利类型和证据选择未使用过标签的双方案。36 席里 29 席已有两组各两条独立轨迹。新方案是否真正改变行动、是否能获胜需要实战验证。首批不能代表所有场景的胜率。

## 读取和重新生成

```js
import {read,choose,current} from './scripts/mistvale-evolution-inlet-pending-audit.mjs'
import {build} from './scripts/mistvale-evolution-inlet-unwon.mjs'
const key='de92197a5bac747be877d0c919fecae5c9607deb22519b65a5718d97ddb5ebde'
const {selected,candidates,audit}=read(key)
const later=choose(candidates,36,{reserved:selected})
const job=selected[0]
const drivers=job.arms.map(arm=>build(job.group,arm,{}))
```

`current()` 只读核对最新已封存的训练记录和本次列出的队列。`read(key)` 按指定截面读取，不重新探测排程。新任务预订的图应通过 `reserved` 传给下一次选择。以上接口没有并发认领功能，多个调度者应统一管理预订。仅在新实战前冻结清单，避免用新增结果反选原批次。

```powershell
node scripts/mistvale-evolution-inlet-pending-audit.mjs --snapshot
node scripts/mistvale-evolution-inlet-pending-audit.mjs --verify de92197a5bac747be877d0c919fecae5c9607deb22519b65a5718d97ddb5ebde
node scripts/mistvale-evolution-inlet-pending-audit-receipts.mjs --verify
node --test tests/mistvale-evolution-inlet-pending-audit.test.mjs
```
