# Bastion 双人限次领主 SEARCH 训练索引

本目录只索引固定的 `advance-flow`、`advance-cover-run` 和 `advance-revisit` 三组搜索归档。三组共用 48 张图、每图双席、每批 8 图。只有三方相同批次的 `closed-N.json` 都存在，索引才校验该批并原子发布 `block-N.json`。六批及三方汇总全部验证完成后发布 `summary.json`。未封存的尾部数据不计入分母。

## 读取

从仓库根目录使用 Node.js。以下示例固定首批，之后的更新不会影响该批。

```js
import {readIndex,status} from './scripts/mistvale-evolution-inlet-bastion-index.mjs'

console.log(status()) // n、key、upstream、complete、following、stats
const db=readIndex(1,'e804783b80764550e0a060b8792f901601ba1fa6970e29ad9c3e5d5afcb124d9')
console.log(db.summary.total,db.summary.unresolved)
const sample=db.samples[0]
const seat=db.seat(sample.i,sample.seat)
const one=db.trace(sample.id) // 默认首个来源
console.log(sample.label,seat.frontier,one.data.trace[0],one.orders[seat.seat][0])
for(const [k,j] of sample.sources.entries()){
  const attempt=seat.attempts[j]
  console.log(attempt.ref,attempt.weight,db.trace(sample.id,k).data.hash)
}
```

`readIndex()` 读取最新完整批次，`readIndex(n,expectedKey)` 读取指定前缀并核对末端哈希。训练时请保存返回的 `summary.n` 和 `summary.key`。读取会检查每批哈希、前批链接、地图与席位唯一性、去重、胜局筛选以及累计统计。按需调用 `trace` 时会再次核对来源的请求、归档链接、地形、随机种子、逐指令 SHA-256、各席指令数、零修复回执、终局及本席订单偏移。全量来源复核使用下方的 `--verify`。本程序不调用引擎重演对局。

## 训练与计数

- `db.records` 每个图席一条。`attempts` 保留所有来源，`traces` 保存去重后结果，`frontier` 保存胜局中没有被其他胜局严格改善的轨迹哈希。改善要求仍获胜、回合数与己方损失都不增加、至少一项下降。`original` 指原始 base 胜局，`rescued` 指 base 未胜而有分支胜，`improved` 指原胜被严格改善。`summary.unresolved` 列出全无胜法的 [图号, 席位]。
- `db.samples` 按 [图号, 席位, 完整指令哈希] 去重。一场双席 base 对局共享文件，仍有两条不同视角的样本。`sources` 是本席 `attempts` 的下标，只有首个来源的 `weight` 为 1。`db.trace(id,k)` 中 k 指来源序号，从 0 开始。汇总 `total.files` 按归档链接去重，`total.unique` 按样本去重。
- `db.pairs` 中 `cover` 覆盖各席第四回合，`flow` 只包含公开触发 wave 的席位。每项的 `control` 与四个 `choices[].attempt` 均指同席尝试下标。按 `offset` 校验对照与分支此前的共同指令。flow 的对照可为 previous，cover 对照为 base。不同执行恰好走成同一轨迹时仍保留对照关系。
- `db.routes` 只针对 flow 已胜轨迹，标记为 `winner-selected`。保留 `job.aliases` 和没有可试动作的任务。每个 `attempts` 元素指向本席尝试，`from` 是父局归档链接，`before.hash` 是父局轨迹哈希。每次被采纳的改善会成为下一步父局。统计 `revisit.accepted` 的单位是改善步骤，`improvedRoutes` 是父路线，`seats` 是图席，`betterThanPairedFrontier` 是严格改善过至少一条配对胜局前沿的图席。
- 实时选策只用触发时公开的 `pair.x`。分支排序 `picks.order`、选择进入重试与否、胜负损失、完整回放、`point.loss` 等均仅适于离线分析。按图隔离双席与所有分支，按批次只用早期数据拟合。该索引统计的是搜索覆盖度，不能据此估算独立对战胜率。

## 核验与跟随

```powershell
node scripts/mistvale-evolution-inlet-bastion-index.mjs
node scripts/mistvale-evolution-inlet-bastion-index-follow.mjs --verify 1
node tests/mistvale-evolution-inlet-bastion-index.test.mjs
```

`--verify` 省略批号会复核所有已发布批次，重新核对三方计划、模型更新、回执、分支前缀及来源封存链。首批 8 图 16 席共有 115 次尝试、107 个文件、103 条去重样本。基线胜 7 席，搜索另救回 5 席，严格改善 5 个原胜席，余 4 席未解。首批 13 个旧胜父局中 4 个有可试动作，11 次尝试没有达成严格改善。

写入模式仅允许一个进程。`--snapshot` 收录当前共同封存的连续批次，`--follow` 还会每 15 秒检查下一批，全部完成或所等来源已停时退出。后台日志在本目录 `follow-*.out.log` 与 `follow-*.err.log`。重启时先检查 `status().following`，禁止重复启动。跟随期间可随时用只读 API 固定任意已发布前缀。
