# Bay 开发对照库

本库只提供同图、同席的基准回放。候选策略在相同配置下重新开局，替换一个物理席位，其余席位继续独立决策。不能将基准回放的敌方走法、终局、地图编号或种子交给候选策略。对局分歧后随机数消耗也可能不同。

## 样本和隔离

[地图清单](manifest.json)冻结 12 批、432 张独立地形。14593 起连续选满 12 批会重复使用 Harbor 已预留的图，因此采用 14593 至 14600 和 14639 至 14642，完整跳过 14601 至 14638。每批保留 36 张图，按胜利条件只跑其中的 18 张领主图。其余 216 张歼灭图同样已预留。本库属于开发集，没有接触最终留出集，也不提供候选胜率。

- 选图先读取 Harbor 的[首轮开发清单](../harbor-eval/manifest.json)、[历史地形](../harbor-eval/excluded.json)、[双人复验清单](../harbor-eval/duel/manifest.json)和[后续开发清单](../harbor/development/714213b60bd684f82427ce565b42f8c550595cf008a2979299c3f0ba50c53e35/manifest.json)，核对摘要。
- [训练地图生成器](../../../../scripts/mistvale-evolution-routing-boards.mjs)仅重建第 43 至 100 批的初态。与前述地形并集去重得到 [17,076 项排除记录](excluded.json)，逐项核对新地形不重复。开发种子均属于区间 `[0x80000000, 0xc0000000)`，与训练种子分区。
- [开发地图生成器](../../../../scripts/mistvale-evolution-rank-boards.mjs)只按批号、规则和种族生成地图。每批每种人数的 6 张领主图中，无雾、部分迷雾、全迷雾各 2 张，城镇不限次 2 张、限次 4 张。所有物理席位都分配，席位从 0 计数。

|分组|双人图 / 席|三人图 / 席|四人图 / 席|合计图 / 席|
|---|---:|---:|---:|---:|
|[不限次](open/plan.json)|24 / 48|24 / 72|24 / 96|72 / 216|
|[限次](limited/plan.json)|48 / 96|48 / 144|48 / 192|144 / 432|
|合计|72 / 144|72 / 216|72 / 288|216 / 648|

## 运行及核验

使用[原生对照入口](../../../../scripts/mistvale-evolution-bay-control.mjs)和[已冻结的统一控制器](../../../../scripts/mistvale-evolution-toll-eval-control.mjs)。全部席位都用 `truce(base)` 与 Shared，各自持有独立记忆和选择器。策略看到的地图种子置零，启用[已知要塞过滤](../../../../scripts/mistvale-evolution-known-forts.mjs)，只过滤未探索的非己方要塞，保留引擎的合法路线判定。基准局所有席位的控制器相同，每图只运行一份全员对局即可取得各席结果。648 个可配对席位来自 216 局，做胜率区间估计时应按地图整体重采样。

每局写入前和压缩文件读回后，都用原生引擎[从初态逐令回放](../../../../scripts/mistvale-evolution-relief-eval-engine.mjs)，核对地形、战斗随机流初值、行动席位、轮次、军令、指令修正及终局。最终用地图清单顺序登记回放摘要。地图或记录缺失、控制器代码或权重变化、回放摘要不符都会报错。运行默认使用两个工作线程，依次执行不限次、限次。

两组已全部封存，见[运行日志](run-20261218-000811-526.log)。按各局压缩档案中 `receipt.n`、`receipt.orderCount` 和 `receipt.repairs` 相加，得到以下核验量。军令包含在行动数内。每局只计一次，未按席位重复累加。

|分组|行动数|军令数|指令纠错|核验证据|
|---|---:|---:|---:|---|
|不限次|36,777|763|0|[封存](open/verified.json) · [逐图摘要](open/records.json) · [权重](open/weights.json)|
|限次|242,194|7,113|0|[封存](limited/verified.json) · [逐图摘要](limited/records.json) · [权重](limited/weights.json)|
|合计|278,971|7,876|0|[六项测试](../../../../tests/mistvale-evolution-bay-control.test.mjs)全部通过|

## 复用

```js
import { setup, sealed, load } from './scripts/mistvale-evolution-bay-control.mjs'
const db = setup('open') // 限次使用 setup('limited')
const { records, seal } = sealed(db)
const map = db.maps[0]
const { game, receipt, link } = load(db, map)
```

`setup()` 同步返回 `{key,dir,plan,maps,tasks,weights}`，仅读取元数据和权重。每张地图有 `{index,i,players,config,terrain,seats}`，每个待配对席位有 `{index,i,players,seat}`。`sealed` 验证完整记录及所有压缩文件的摘要，`load` 读取单图档案，后者不能单独证明整个分组已经完成。需要候选重跑时使用同模块导出的 `native`、`game`、`check` 和 `control`，在每份原生运行时上先调用一次 `installKnownForts`。

## 复验命令

在仓库根目录运行。第一行只重建选图与历史地形核对，第二行对已保存的对照记录逐令复验。把第二行的 `--verify` 换成 `--repeat` 可让控制器重新决策，并比对整局摘要。删掉该参数可在中断时补齐尚未运行的图。不会覆盖已封存记录。

```powershell
node scripts/mistvale-evolution-bay-control.mjs --reserve --verify
node scripts/mistvale-evolution-bay-control.mjs --group both --threads 2 --verify
node --test tests/mistvale-evolution-bay-control.test.mjs
```
