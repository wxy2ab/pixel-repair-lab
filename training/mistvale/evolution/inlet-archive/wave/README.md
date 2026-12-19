# 未胜席位与胜局分支补录

[本次快照](993447d2ec513442b7883b3aedc5a3af46a31904d2817c99ff7f0a68c7420049/summary.json)基于 SEARCH 训练库，纳入 pending-wave 前 4 个完整访问页和 fastprefix/polish 的 6 条分支。只读存档，未打新对局。

- **432164 第 2 席首次获胜。** 原库无胜迹。guild-cover 超时，guild-reserve 在 35 回合获胜，损失 48。该席已从[待解清单](993447d2ec513442b7883b3aedc5a3af46a31904d2817c99ff7f0a68c7420049/pending.json)移除。
- **7113 第 0 席严格改进。** g162s3 在第 19 回合改用 advance。相同 22 回合下，损失从原库最优 v8 的 8 降到 7。该席此前已改进过，所以全库“曾改进席位”总数仍为 252。
- 6659 第 2 席三条新胜迹均为 33 回合、损失 39，未超过已有的 33 回合、损失 38。6714 第 1 席、6767 第 0 席、7156 第 2 席的 12 次尝试都重复已有轨迹。

共增加 20 份实战回执，按同图同席完整轨迹去重后新增 8 条，其中 7 条为胜迹。重复回执保留来源，权重为 0。全库 1,184 图、3,538 席、30,010 次尝试、22,833 条独立轨迹、7,779 条独立胜迹，待解席位从 1,120 降为 1,119。[逐席对照](993447d2ec513442b7883b3aedc5a3af46a31904d2817c99ff7f0a68c7420049/changes.json)和[新增回执索引](993447d2ec513442b7883b3aedc5a3af46a31904d2817c99ff7f0a68c7420049/additions.json)可核对来源与胜负。

## 复核和追加

[输入清单](993447d2ec513442b7883b3aedc5a3af46a31904d2817c99ff7f0a68c7420049/plan.json)锁定基础库、mix 前 15 页、未胜队列页数、连续校验链及胜局分支摘要。只处理连续闭合的 visit 页。复核包含原对局关联、分支前缀和首个动作、订单、完整轨迹、终局和已有独立重打的摘要。未完任务目录不会提前计入。后续追加从基础库和完整来源重建，生成新摘要目录，不会再次拼接上一批新增记录。

```powershell
node scripts/mistvale-evolution-inlet-archive-wave.mjs --verify 993447d2ec513442b7883b3aedc5a3af46a31904d2817c99ff7f0a68c7420049
node --test --test-isolation=none tests/mistvale-evolution-inlet-archive-wave.test.mjs
node scripts/mistvale-evolution-inlet-archive-wave.mjs --snapshot
```

脚本无参数时只读。通过导出的 `project()` 读取最新合并记录，或将旧 `plan.json` 对象传给 `project(plan)` 复原固定版本。仅供离线训练与复盘。
