# 提前发令的迷雾对照

仅供 SEARCH 离线研究。采用已封存的 hex-rescue reserve 6 轮，选取 432948 / 1 获救后仍未有胜法的 5 席，另取原 3 个胜局作保留对照。原轨迹按主动攻击主将次数、敌将终局生命、己方损失排序，先试接敌次数多的。使用原始指令回放选择首个能触发建议的父局。每个位置优先检查 approach，再检查 pressure。控制器在真实对局中从头计算。筛选用了历史结果，不能当作未见图评估。

## 使用

```js
import {early} from './scripts/mistvale-evolution-inlet-tide-strike-early-policy.mjs'
const proposal=early(M,v,'approach')
```

在 `protectedView` 内给当前己方相对席 0 的公开视图，每次准备发令前重算。返回 `undefined` 或 `{action,ids,target,point,hp,power,refill}`，由调用者决定是否执行 `action`。只读取公开局面，使用当前可用指挥点和原生 `recipients`。不读取种子、回放或敌方隐藏位置。

- `approach` 要求至少两名未行动的远程队员在同一发令范围，按移动余量、射程和至多一次风行香估计可能到达敌将的位置。敌将不可见时只使用公开出发点，此时 `target='spawn'` 且 `hp=null`。
- `pressure` 放宽为包括近战兵和可见敌军。可见敌将、公开出发点、可见敌军分别标记为 `lord`、`spawn`、`contact`。
- `ids` 只列目标附近预计有机会参战的受令队员。`power` 是无防御、全命中的普通攻击名义总和，未估计命中、阵形、反击或真实路径，不是击杀概率。发令本身通过原生合法性检查。

## 实测

| 图 / 席 | 原走法 | 首次目标 | 原局与新局主动攻击主将次数 | 原局与新局敌将终局生命 | 结果 |
| --- | --- | --- | --- | --- | --- |
| 432936 / 1 | nova | 可见部队 | 2 → 2 | 45 → 45 | 败 |
| 433032 / 0 | delay | 可见部队 | 1 → 1 | 46 → 46 | 败 |
| 432993 / 1 | surge | 可见部队 | 0 → 0 | 54 → 54 | 败 |
| 432969 / 0 | surge | 可见部队 | 0 → 0 | 54 → 54 | 败 |
| 433011 / 1 | swing | 出发点 | 7 → 7 | 82 → 81 | 败 |
| 433008 / 0 | gather | 出发点 | 4 → 4 | 0 → 0 | 胜 |
| 432909 / 1 | nova | 可见部队 | 3 → 3 | 0 → 0 | 胜 |
| 432987 / 1 | gather | 可见部队 | 4 → 3 | 0 → 0 | 胜 |

次数只统计控制器记录的 `step='hit'`，不计反击或交给原版后的其它攻击。5 席重试均为 pressure，原胜局中只有 433008 使用 approach。8 席均触发，轨迹哈希全部变化。去掉本席军令后，表中前 4 局和第 6 局的双方指令与原局完全相同。3 个原胜局均保住，新增 0 个胜局。这批迷雾局没有一次首次触发是针对可见敌将。未证明提前发令能解决侦察、逼近和持续压制的问题。未启用作默认策略。

## 归档

```powershell
node scripts/mistvale-evolution-inlet-tide-strike-early.mjs --run
node scripts/mistvale-evolution-inlet-tide-strike-early.mjs --verify
node --test --test-isolation=none tests/mistvale-evolution-inlet-tide-strike-early.test.mjs
```

归档目录 `118a6043a6770df96107f468c476a4d27e5696c00c2831d8ec95ea9cc4f63cb8`。全组计划与每席的 `plan.json`、`done.json`、`games/*.json.gz` 连成可校验链。新走法均逐令验证，改走法后仍获胜的 3 局另做完整重决策。可在该目录放置 `STOP`，下一席前终止。`--verify` 只读重做父局和新局决策。

```js
import {join} from 'node:path'
import {root,inputs} from './scripts/mistvale-evolution-inlet-tide-strike-early.mjs'
import {verified} from './scripts/mistvale-evolution-cairn-arena.mjs'
import {get,digest} from './scripts/mistvale-evolution-inlet-purse-data.mjs'
const {map,i,seat}=inputs().queue[0]
const dir=join(root,i+'-'+seat),p=get(dir,'plan')
const {one,link,receipt}=verified(dir,digest(p),map,seat,p.arm)
```
