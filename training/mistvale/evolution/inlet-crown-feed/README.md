# 第一次有机会攻击敌将

只回放已封存的 SEARCH 第 184–210 批 Grid 领主图。每图是一盘 V13.12 全席原局。计划覆盖 486 图、1,458 席，按批次和人数拆成 81 页，每页 6 图。版本目录为 `470115768ca0135ea489c6c44ec19c802e270c36926737e379471ab7c858f547`。采集首先处理第 203、201、202、204 批的双人图，然后继续双人、三方和四方的其余页。仅有 `page-批次-人数.json` 的页才可读取，全部完成时写入 `summary.json`。

## 双人诊断

201–204 批的 24 张双人图共 48 席，741 个有己方指令的回合。其中 35 席出现过公开攻击敌将的机会。每个己方回合只取首个机会，故表格计数单位为回合。

|出现时点|机会数|实际攻击首选敌将|首选敌将阵亡|对首选将的攻击指令|
|---|---:|---:|---:|---:|
|首令前|65|33|12|73|
|后续指令前|36|29|10|61|
|合计|101|62|22|134|

初次扫描击杀估计为零的 58 个窗口里，实际有 9 次在本回合击杀。估计至少 0.5 的 17 个窗口里有 10 次击杀。当前扫描只考虑当时公开可用的普通攻击和背包中的再动，实际后续决策还可能移动、腾位、购买、制作、施法或获得新视野。它估计的攻击组合和原 AI 最终选择的行动可以不同。以上只是这批 SEARCH 原局的观察结果。

**7332 的 0 号席**在第 7 轮从偏移 205 开始行动。偏移 210 才首次出现可攻击敌将的机会，`step=5`。首选敌将为 7 号，生命值 48。公开方案中只有 6 号单位一次移动后攻击，预计伤害 11.68，击杀估计为零，背包中还没有号角或沙漏。实际该回合后续发出 3 条攻击敌将的指令并击杀。不能用后续出现的道具修补当时的公开输入。

## 接口和字段

```js
import {ready,readPage,readDuels,read,status,stats} from './scripts/mistvale-evolution-inlet-crown-feed.mjs'
console.log(status())
const rows = [201,202,203,204].flatMap(readDuels)
console.log(stats(rows))
const row = rows.find(t => t.i === 7332 && t.seat === 0)
console.log(row.points[0])
if (ready(203,3)) console.log(stats(readPage(203,3)))
if ([2,3,4].every(n => ready(203,n))) console.log(stats(read(203)))
```

- `readPage(index,players)` 返回该页所有席位。每行包含 `i,index,seat,players,terrain,limited,link,base,turns,points`。没有机会的席仍保留，`points` 为空。未轮到行动的回合不生成虚构样本。训练、校准、回顾按地图整体分割，始终保留同图所有席和回合的关联。
- `points` 逐轮排序，`points[0]` 为该席首次机会。仅对第 1–30 轮有真实行动的回合采样，从首令前开始，每次执行下一条原始指令前重新观察，首次可攻击即停止本轮扫描。`step` 为本轮已执行的己方指令数，`offset` 为全局已执行指令数，均从 0 开始。首令干预只能使用 `step===0` 的样本。
- 可训练输入为 `x` 的 117 个有限数值，含兵种、地形、阵型、支援、移动能力、状态增减益、装备与对敌主的预计威胁。用 `board(M,v,options)` 从公开视图构造。`options` 保存当时 `scan(M,v)` 的可见方案，目标按预计击杀概率排序。`x.topProb/topHp/topDamage/topShots` 属于第一项。单位 ID 仅用于和回放关联。
- 标签 `y.attacks` 只计从该点开始到本次己方回合结束，显式以首选敌将为目标的普通攻击指令数。多段打击仍计一条。`y.killed` 为该将是否在己方非结束指令中阵亡，含技能。`y.targets` 分解各可打敌将的攻击次数、阵亡及剩余生命。`y.allAttacks/allKilled` 还涵盖之后才出现的敌将。结束指令触发的野怪反击和下家开局效果不记为己方击杀。
- `turns` 按实际己方回合记录首令偏移、总指令数、对将攻击次数和击杀数，用于核对遗漏。它与 `base`、`y`、回放链接、地图 ID 等均不得进入决策输入。

## 运行和复核

```powershell
node scripts/mistvale-evolution-inlet-crown-feed.mjs --status
node scripts/mistvale-evolution-inlet-crown-feed.mjs --read 203 2
node scripts/mistvale-evolution-inlet-crown-feed.mjs --verify 203 2
node tests/mistvale-evolution-inlet-crown-feed.test.mjs
```

查看状态后，若采集器未运行，可用 `node scripts/mistvale-evolution-inlet-crown-feed.mjs --run` 续接。进程锁在版本目录，遇同目录的 `STOP` 文件会在页间停机。每张封页绑定上游批次摘要、数据哈希、字段哈希及计数。普通续跑只读校验已封页。完整复验用 `--verify`，可附批次和人数。复验会在每个尚未开窗的指令前都调用受保护扫描，不使用快速路径的公开敌将可见性预筛选。每次扫描内部对多个目标共享移动菜单，不跨指令复用可能已经失效的合法走位或预览。
