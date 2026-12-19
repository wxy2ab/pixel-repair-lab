# 三个反复失利席位的补搜

只在 SEARCH 里选择三张已知困难图。[逐席结果](./catalogue/7832a4b5367d80bc6883e187076aa214e624b7ff98ada2d65875a9ebe221cd93/summary.json)保留原有 22 条败迹。本轮 34 次新尝试形成 34 条不同轨迹，7 胜、27 负、无超时。七条胜法均从开局再次运行控制器，重新核对完整动作、通知、观察与终局。重算不增加训练权重。选择过地图与参数，这些数字不能估计新地图胜率。

| 图 / 席 | 新尝试 | 胜迹 | 同时兼顾回合与损失的最佳走法 |
|---|---:|---:|---|
| 432591/1 | 7 | 3 | surge-2，第 12 回合胜，损失 13 |
| 432579/1 | 5 | 2 | surge-1，第 17 回合胜，损失 32 |
| 432505/2 | 22 | 2 | next-1，第 8 回合胜，损失 1 |

## 接战发生了什么

前两张是相同种族、城镇歼灭规则及席位的一对地图，作战区掩体密度约为 18.5% 和 52.5%。原版分别在第 14、10 回合被远程敌人打掉主将。两张图改试第 7 回合的五人突击，比较同一回合先为邻接单位发「奋进」或等队员接敌后再发。后两种方案均从上回合开始避免耗掉命令点。

- 432591 的初版突击把敌将 56 点生命打到 9，敌将次回合恢复并成长到 80。相同进军方向下，先集体强化的 surge-0 依次打到 40、13、5、0，等接敌后强化的 surge-1 只打到 7，最终落败。换另一侧接近时两种执行都赢。最快的 surge-2 第 7 回合已经击败敌将，到第 12 回合才消灭残部。
- 432579 在原方向恰好相反，分散前强化最终落败，等接敌的 surge-1 在第 9 回合打掉敌将，用第 17 回合、损失 32 的成绩超过初版的第 18 回合、损失 35。只有一对地形，不能把差异都归因于掩体密度。
- 432505 是三方全视野领主战。原版在第 7 回合被同一名弓手两次攻击，主将生命 56 → 26 → 0。三轮近卫部署后第 6 回合先击败一方，随即连续突击的 surge-0 把第二敌将打到 15，下一轮对方恢复到 65，我方最终败北。next-1 在公开局面确认敌将从两名减为一名后，给普通控制器一个回合。它执行了攻击、晋升、给主将用药和结阵。第 8 回合重新突击，21、17 号先后打出 56 → 20 → 0。另一个分支 next-4 先移向集结位置，最终也取胜。next-0、next-2 等采用同类动作仍输。

## 全部 24 席的合并结果

[上游最终基线](../inlet-ground-index/b2e64f19ac74ba4921497ad8812e3d0d660fe2e29220db58a87046ced6780079/summary.json)的标识为 `b2e64f19ac74ba4921497ad8812e3d0d660fe2e29220db58a87046ced6780079`。12 对采购与 12 对救援均已结案。[合并快照](./index/384b81c5d4aa11e2df78b530fbe970c52fef4a18413336730c88ea16891149c1/summary.json)的标识为 `384b81c5d4aa11e2df78b530fbe970c52fef4a18413336730c88ea16891149c1`。原有 216 次尝试去重为 180 条，增补后 250 次尝试去重为 214 条，含 35 条胜迹、5 条超时。原版 4 席胜，搜索另救回 14 席，仍未解决 432580/2、432604/1、432545/0、432557/2、432575/2、432581/2。此处只统计指定席的搜索覆盖。

## 训练读取

新增模块 `mistvale-evolution-inlet-ground-recheck-attach.mjs` 从最近一次已核验的地形单席快照读取，校验原席位、来源链接和全部旧败迹后追加本轮记录。未改动上游进程、它的增补链和任何旧快照。`project(baseKey)` 可以锁定历史基线。直接读取 `project()` 会跟随最新已封存进度。重复读取不会再次累计样本。

```js
import {project,examples} from './scripts/mistvale-evolution-inlet-ground-recheck-attach.mjs'
const {summary,records,signals}=project()
const publicById=new Map(signals.map(f=>[f.id,f.x]))
for(const r of records)for(const sample of examples(r)){
  const observation=publicById.get(sample.frames.opening)
  const result=sample.y
  // 同一席、同一完整动作哈希只进入一次。
}
```

[本轮细目](./catalogue/7832a4b5367d80bc6883e187076aa214e624b7ff98ada2d65875a9ebe221cd93/records.json)中 `curves[link]` 记录主将损血、击败顺序及终局伤亡，供离线复盘。`replay.file` 相对 `training/mistvale/evolution/inlet`，`replay.key` 和 `link` 可核对原回执。前缀偏移从 0 开始，排除分歧动作本身。训练特征只取 `signals[].x`，候选是否触发、首次分歧、战斗经过、结果与原策略来源均为事后标签。整对地图应划入同一数据分组。实际战斗只看公开视野和当轮资源。三方二次切换仅适用于无雾局，避免把视野内消失当成已击败。

## 复核

```powershell
node scripts/mistvale-evolution-inlet-ground-recheck-attach.mjs --snapshot
node scripts/mistvale-evolution-inlet-ground-recheck-attach.mjs --verify 384b81c5d4aa11e2df78b530fbe970c52fef4a18413336730c88ea16891149c1
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-ground-recheck-catalogue.mjs --verify 7832a4b5367d80bc6883e187076aa214e624b7ff98ada2d65875a9ebe221cd93
node --import ./scripts/mistvale-evolution-input-cache.mjs --test --test-isolation=none tests/mistvale-evolution-inlet-ground-recheck-search.test.mjs
```

上述复核读取压缩回执、重放动作、核验终局与去重。若需重新计算胜局，用下列参数替换 `<脚本>`、`<图>`、`<数量>`，逐条执行 `node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-ground-recheck-<脚本>.mjs --verify <图> <数量>`。

| 脚本 | 432505 | 432591 | 432579 |
|---|---:|---:|---:|
| play | 6 | 3 | 3 |
| surge | 8 | 4 | 2 |
| next | 8 | 未试 | 未试 |
