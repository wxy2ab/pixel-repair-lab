# Harbor 五臂训练对照

范围仅限 SEARCH。这里有意复用已经观察过的强对手训练局，只能用于拟合策略和对照搜索开销。胜率不可计入独立前瞻，后续整图划分时也要隔离同一地形、席位和分支。

## 采样

按 96 项固定任务表处理 468000 至 468095。任务号 `idx` 从 0 开始，地图号 `j` 是编号减去 468000。

| idx | 上游封签 | j |
| --- | --- | --- |
| 0–17 | Lance Pair Direct 37–54 | 37–54 |
| 18–54 | Lance Market 0–36 | 10、21、26，随后按升序跳过这三张 |
| 55–95 | Lance Pair Direct 55–95 | 55–95 |

非城镇限额图只封存索引。其余地图按玩家数分别轮换一个物理席位，从 0 开始，无论 Shoal 的原始选择和终局如何，均补齐 base、guild、line、caravan、foundry。每个地形只有一个受试席位。统计时按地形分组，五局属于同一组。

每个任务先核对上游 SEARCH 计划、封签、对照来源和地图，再固定席位。完整局按原 Shoal 对照、Market 的 trials 或 Pair Direct 的 log、剩余本地补局的顺序确定来源。所有其他席位均使用同一冻结 Shoal。复用时校验请求摘要、轨迹、终局及开局特征。补局仅调用 marketGame 和 auditMarket，不按胜负提前停止。相同行动轨迹可以对应不同策略名，估计有效改令数时须按终局轨迹 hash 去重。

## 读取

```js
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {root,read,limit} from './scripts/mistvale-evolution-inlet-lance-harbor-fill.mjs'
for (let idx=0;idx<limit;idx++) {
  if (!existsSync(join(root,'closed-'+idx+'.json'))) break
  const row=read(idx)
  if (!row.view) continue
  const {j,terrain,seat,view,results,stamp}=row
}
```

`stamp` 是当前任务封签的摘要。无限额图只返回 `{j,terrain,stamp}`。完整记录含 `view.c`、原 Shoal 开局 `view.incumbent`、首回合行动前的 188 项公开特征 `view.x` 和 base 分支第 5 回合首次行动前的同构 `view.now`。五臂的首回合前缀相同。只有 base、guild、line 共享第 5 回合前缀。若席位未到该回合，三条轨迹须完全相同，此时 now 为空值，应跳过该中局样本。

开局模型只可使用 c、x 和 incumbent。now 只用于尚未提前建造的第 5 回合选择。即使 incumbent 为 caravan 或 foundry，也提取实际 base 的 now，供延迟路径学习，不得当作已建造局的观测。五个终局标签 `results[arm]` 包含 win、winner、timeout、rounds、losses、actions、hash。地图和席位编号、文件摘要、终局只能用于分组、审计和标签。

## 运行和检查

在仓库根目录运行。已有跟随进程时不要重开。版本目录位于 `training/mistvale/evolution/inlet/lance-harbor-fill/<revision>`。写入进程持有 trainer.pid，读取到同目录 STOP 后在当前局结束或等待间隙退出。恢复时沿用相同版本与任务表，已有封签只读，未封签的完整局逐一复核后复用。

```powershell
node --import ./scripts/mistvale-evolution-input-cache.mjs --test tests/mistvale-evolution-inlet-lance-harbor-fill.test.mjs
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-lance-harbor-fill.mjs --verify 2
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-lance-harbor-fill.mjs --follow 96
```

末尾数字是任务数量。只读核验须指定已封存的数量，逐局重放已有命令并对照全部封签，不生成新对局。跟随模式遇到上游缺页会等待，检测到内容不一致则报错退出。补局原件位于 `map-<j>/games`，复用局保留在原目录。`map-<j>/panel.json` 中的 proof 记载来源及首个差异位置。
