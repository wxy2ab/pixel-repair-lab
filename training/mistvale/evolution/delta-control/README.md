# Delta 不限次领主开发对照

**72 张图，216 个可配对席位。** 所有席位使用同一个原生 `truce(base)` 控制器和 Shared 后备策略，分别持有自己的状态。每张图只需一局全员对照。后续评估按物理席位替换一个控制器，以同一配置和初始战斗随机流重开，其他玩家独立决策。席位之间共享地形和对照局，估计区间时应以整图为单位重采样。

本组仅用于开发。没有接触最终留出集，没有用对局结果筛图，也不包含候选胜率。

## 选图与排重

[对照脚本](../../../../scripts/mistvale-evolution-delta-control.mjs)按 [开发图生成器](../../../../scripts/mistvale-evolution-rank-boards.mjs)固定 14643 至 14654 共 12 批，每批整批预留 36 张。每批双人、三人、四人各 12 张，按领主胜利条件各保留 6 张，再按城镇不限次规则各选中 2 张。每图种族互异，全部物理席位从 0 开始登记。余下 144 张限次领主图与 216 张歼灭图都已预留，本轮没有对战。

|人数|每批选中|12 批合计图数|可配对席位|无雾 / 部分迷雾 / 全迷雾图数|
|---|---:|---:|---:|---:|
|双人|2|24|48|9 / 5 / 10|
|三人|2|24|72|5 / 8 / 11|
|四人|2|24|96|6 / 8 / 10|

每批领主图在各人数下的三种迷雾各有 2 张，进一步筛选不限次后不再等量。合计无雾 20 张、部分迷雾 21 张、全迷雾 31 张。分人数比较时应同时查看迷雾条件。

[排除清单](excluded.json)共 18,660 项，逐项核对新地形不重复。

- 继承 [Bay 历史地形](../bay-control/excluded.json) 17,076 项，其中训练图排除到第 100 批。
- 加入 [Bay 预留清单](../bay-control/manifest.json)全部 432 张，包括仅预留的图。
- 使用[训练图生成器](../../../../scripts/mistvale-evolution-routing-boards.mjs)补入第 101 至 132 批初始地形 1,152 张。开发种子限定在 `[0x80000000, 0xc0000000)`，与训练种子分区。

[本组地图清单](manifest.json)保存追加训练地形和开发批次的来源摘要。[对照计划](open/plan.json)绑定地图清单与[权重](open/weights.json)，和 [Bay 对照](../bay-control/open/plan.json)使用相同的控制器和权重。策略收到的地图种子置零，各席共用[已知要塞过滤规则](../../../../scripts/mistvale-evolution-known-forts.mjs)。

## 核验与复用

每局写入前以及从压缩文件读回后，均用[原生回放](../../../../scripts/mistvale-evolution-relief-eval-engine.mjs)从初态执行到终局，核对地形、战斗随机流、席位、轮次、指令、军令和纠错记录。两工作线程完成后，按预先固定的地图顺序封存。

[运行日志](run-20261218-010013-396.log) · [逐图摘要](open/records.json) · [全组封存](open/verified.json) · [测试](../../../../tests/mistvale-evolution-delta-control.test.mjs)

按各图 `receipt` 中的 `n`、`orderCount`、`repairs` 统计，军令已计入行动数。核验按实际对局计数，没有按席位重复累加。

|人数|行动数|军令数|指令纠错|
|---|---:|---:|---:|
|双人|10,141|102|0|
|三人|11,060|280|0|
|四人|17,419|468|0|
|合计|38,620|850|0|

六项测试全部通过，覆盖选图排重、种子和规则、线程限制、训练与开发隔离、控制器与各席分配、整组和逐图摘要。重新生成地图及排除清单后，摘要与封存版本一致。另用 `--repeat` 让所有控制器从头决策，72 局完整对局摘要逐一相符。

```js
import { setup, sealed, load } from './scripts/mistvale-evolution-delta-control.mjs'
const db = setup() // 等价于 setup('open')
const { records, seal } = sealed(db)
const { game, receipt, link } = load(db, db.maps[0])
```

`setup` 仅读元数据和权重，返回 `{key,dir,plan,maps,tasks,weights}`。`sealed` 校验整组清单和回放摘要，`load` 仅读指定地图。回放和终局仅用于事后检查，不能提供给临场策略。

在仓库根目录可逐项复验。最后一行重跑全部控制器决策并比较完整摘要。

```powershell
node --test tests/mistvale-evolution-delta-control.test.mjs
node scripts/mistvale-evolution-delta-control.mjs --reserve --verify
node scripts/mistvale-evolution-delta-control.mjs --threads 2 --verify
node scripts/mistvale-evolution-delta-control.mjs --threads 2 --repeat
```
