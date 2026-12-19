# Shoal 逐令计费的原生搜索器

仅限 SEARCH 离线实验。复现 205–210 批中的指定案例，用于对照实战执行与历史计费逻辑。案例按已知的分支和命中类型挑选，不能估计命中率。没有使用独立评测的结果。

## 实战接口

```js
import {native} from './scripts/mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './scripts/mistvale-evolution-known-forts.mjs'
import {protectedView} from './scripts/mistvale-evolution-inlet-sight.mjs'
import {resolve,runPaid} from './scripts/mistvale-evolution-inlet-shoal-probe.mjs'

const M=native(),undo=installKnownForts(M),mask=protectedView(M)
try {
  const records=[]
  const result=resolve(M,mask,map,seat,config,model,rule,baseData,t=>records.push(t))
} finally {
  mask.close()
  undo()
}
```

- `map` 是新的 SEARCH 图，保留地图配置、地形指纹和全部席位。仅允许 SEARCH 种子。每个引擎安装一层防护。
- `baseData` 应传已完整核验的同图 V13.12 原局 `one.data`。调用者保证来源可信。接口核对地形、初始随机流、无修复、完整指令摘要和终局计数。原局已结算，返回的 `spent` 是新增的真实指令数，最高为原局的两倍。
- `config` 是冻结的 Grid 策略配置，形如原批次的 `plan.config`，与地图参数 `map.config` 分开。`model` 是 Shoal 模型，`rule` 传其 `ticket.chosen.search`。
- 单独调用 `runPaid(M,mask,map,seat,config,record)` 可取得供 `shoal-policy.search` 使用的同步 `(arm,available,stop)`。每条策略从零开局，分别初始化原版各席记忆。切换会丢弃上个分支的局内状态，不会复用任何后缀。

每条原生 `act` 成功后计入一笔，包含所有席位和结束回合命令。只有本席的指令被送到 `meter`。仅在非终局、指定回合的本席结束命令结算后把检查点交给 `stop`。没有下一名玩家的 AI 决策进入该检查点。截断时仅返回 `{paid}`，完整结束时才返回 `{paid,y}`。最后一笔恰好结算终局时保留终局。非终局检查点与预算耗尽同时发生时优先检查停止请求。

可选的 `record` 在每条分支结束或中止之后收到 `{arm,available,paid,why,points,one}`，用于单独封存。中止记录只含已付前缀和检查点，无 `one.data.result`。调度器没有读取记录器，不应将其中的对手指令传回决策器。新图调用时自行保留这些记录并执行正式入库的复核步骤。

## 原生与历史对照

| 图 / 席 | 计费和结果 | 总指令 |
| --- | --- | ---: |
| 7521 / 0 | caravan 第 25 回合 777 切换，guild 711 改善胜局 | 1,488 |
| 7515 / 1 | caravan 96 未命中，line 57 切换，guild 35 达上限 | 188 |
| 7476 / 0 | rider 463 超过原胜局回合数，surprise 19 达上限 | 482 |
| 7582 / 2 | 三人局 selector 找到胜法 | 340 |
| 7592 / 2 | 四人局 prior 找到胜法 | 487 |

共计 2,985 条真实指令。原生执行全程没有调用旧候选轨迹。执行结束后，核对每条指令、所有计费点、调度器返回值和已完局的终局。案例封存于 `38575a5a9dbe500796c2869586c53d07e02aa40ff4135b38c828608802c4cff5`。目录下按图和席位存放各段真实前缀或完整轨迹，`checked.json` 记录与历史档案的校验链接。

```powershell
node scripts/mistvale-evolution-inlet-shoal-probe.mjs --verify
node --test --test-isolation=none tests/mistvale-evolution-inlet-shoal-probe.test.mjs
```

`--verify` 由双方从头重新决策并只读核对。测试另查对手行动时截断、停止请求和预算上限同时出现、刚好结算终局的边界。
