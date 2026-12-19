# River 训练前推与模块交互检查

## 26 期方案在 27 期新训练图上的表现

按既有训练排期选取全部 33 张对手为当期冠军的地图。每张图固定玩家席位、地图规则、对手权重与初始战斗随机状态。冠军采用原搜索根局，其他策略均走到终局。仅复用按公开规则可证实无差异的分支，或在原轨迹上验证全部干预均未触发的分支。统计不使用开发、竞技或盲测分区。

| 方案 | 胜 | 原负变胜 | 原胜丢失 | 超时 | 指令发生改变 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 冠军 | 10 | 0 | 0 | 5 | 0 |
| 单独拟合开局选择 | 12 | 4 | 2 | 3 | 22 |
| 单独附加经济方案 | 11 | 2 | 1 | 7 | 13 |
| 按原提交组合 | 10 | 4 | 4 | 5 | 25 |
| 组合后整局仅允许一次非默认开局选择 | 11 | 4 | 3 | 5 | 25 |

经济方案只对四方局生效。13 张四方图中冠军、单独拟合、单独经济、组合依次为 2、4、3、2 胜。给拟合方案加经济模块，训练编号 79 由负转胜，7、22、106 由胜转负，增加两次超时。拟合单用的净胜率差为 +6.1 个百分点，按整图重采样的 95% 区间为 −9.1 至 +21.2 个百分点。样本不足以确认稳定增益。

编号 7 的四方局，原版、单独拟合、单独经济都赢。单独拟合在第 22 轮首次把 direct 改成 buff，整局改 3 次。加经济模块后，首次变化到第 23 轮才发生，从 screen 改成 direct，整局改 10 次，最终输掉。将这类选择限制到一次后，该图恢复胜局。33 局有 17 局触发第二次选择并独立重打，另外 16 局核对所有菜单后复用。新增胜局仅此一张。这个限制属于事后探索，无法单独解释所有退化。这里的 opening 是策略菜单名称，可能在中后期触发。

- [逐图结果与菜单变化](ae2a79d6ce907fcf44a134ffb4a82357c6791661961a19a7e6d889c0646d21a8/rows.json)
- [训练前推与配对区间](forward/3078e08e1a28388e0b7a9e9c0a48dafa416a48a4737a966ab3ec5b67ff527182/summary.json)
- [限制一次的逐图对照](ae2a79d6ce907fcf44a134ffb4a82357c6791661961a19a7e6d889c0646d21a8/once/d526b5a01703468aeff5bc3b4a3d7c865c1f4771a6a042b38c0bac8a955b0bcb/rows.json)
- [第 74 号训练图的原生工作进程复算](smoke/a3de4a7bf5f762523b1f470f4272c4bfa82d42349a21e0107926512dc9cd8f5d/summary.json)

原训练入口把拟合模型赋给 candidate 后，若启用新经济模块则直接给 candidate.program 赋值。这也会改变随后保存的 fit.model。19 至 27 期中，22、26 期出现该情形，原冠军为无 program 的第 0 期模型。最早一次记录保留在 [初次采集](a6980249831d72257ad225a26a0f6d60b16609cf380105de09e5fbf4e786205e/plan.json)。其中含新模块的四方重复臂只供一致性检查。正式拆分先恢复拟合前父模型的 program，再检查能否精确重构原提交，四方局单独拟合臂均重打。

## 19 至 27 期的既有附加规则对照

[按期与对手的四折统计](admission/c735150fb918047228cb0090c338265a48b258c665a249802d17ec48e652b749/summary.json) 覆盖 1,152 张训练图。每期按人数和对手分层，整图分配四折，在三折选择当期预先声明的方案，在剩余一折查真实终局。经济方案和实验补丁均直接施加在冠军上。此项对照不能估计它们和新拟合模型组合的结果。

| 选择规则 | 对冠军 391 图 | 所有训练对手 1,152 图 | 全部超时增量 |
| --- | ---: | ---: | ---: |
| 沿用冠军 | 118 | 380 | 0 |
| 无条件采用经济方案 | 105 | 342 | +6 |
| 现有经济筛选 | 119 | 381 | +3 |
| 现有补丁优先、否则经济筛选 | 119 | 381 | 0 |
| 兼顾冠军对照的单条件经济选择器 | 128 | 401 | +4 |
| 收紧补丁条件、否则用单条件经济选择器 | 128 | 401 | 0 |

单条件经济选择器对冠军净增 10 胜，其中 8 胜集中在第 22 期。每期采用不同经济提议，折内重训能评估选择器在当期的表现，不能证明跨期迁移。第 20、27 期的 screen 补丁各在 128 张训练图中都没有改动任何指令。建议分别记录未触发次数、真实变更胜负及组合边际收益，在下一批训练图上确认后再决定是否值得继续投入。

## 调用与复核

```js
import {prepare,run} from './scripts/mistvale-evolution-compass-river-check.mjs'
const args={stage:28,threads:1}
const {status}=prepare(args)
if(!status.pending){
  const {summary,folder,paused}=await run(args)
  if(!paused)console.log(folder,summary.all)
}
```

stage 是前推使用的训练期，读取前一期冻结的拟合和实际提交，仅读取当期 planner 与 search。搜索文件未收齐时返回 pending，调用者在该阶段完成后再执行。默认 addon 为 submitted，重构实际选中模块，也可指定 experiment 强测前一期提议的补丁。若前一期提交的是独立补丁，submitted 与联合臂单独记账。冠军更新时，当前冠军作为对手和实际基线，原父模型仍是拆分的参照。若使用另一套目录，可传 dir 和实际 worker source，需保留相同配置、任务、哈希及阶段格式。

summary.all 的 submitted 比较实际提交与新冠军，addHead 和 addProgram 比较组合相对各单独臂的边际收益，interaction 为两个边际净胜数之差。disposition 仅作训练诊断。只有联合方案相对冠军和两个单独臂均净增胜局、且三组比较都通过原配对筛选时才标记 replicate-together，仍需独立验证。选择器与组合的多个比较未做多重校正。脚本不会修改晋级、默认权重或原训练目录。

```powershell
node --test tests/mistvale-evolution-compass-river.test.mjs
node scripts/mistvale-evolution-compass-river.mjs --verify
node scripts/mistvale-evolution-compass-river-once.mjs --verify
node scripts/mistvale-evolution-compass-river-transfer.mjs --verify
node scripts/mistvale-evolution-compass-river-check.mjs --stage 27 --verify
node scripts/mistvale-evolution-compass-river-check.mjs --stage 28
```

最后一行只查准备状态。在第 28 期 search 收齐后加 `--run --threads 1` 执行正式训练对照。第 27 期未采用新经济方案或实验补丁，该对照实际仅补 41 张图的拟合局。封存后用 `--verify` 复核。
