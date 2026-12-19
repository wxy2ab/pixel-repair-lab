# Shoal 中局二次决策样本

仅限已封存的 SEARCH 184–210。按每批原始 Grid 顺序保留 72 个限次席位和 18 个不限次歼灭席位，合计 2,430 条。第 5 回合是这两个集合中所有候选共用的固定决定时点。没有按结果、是否交火或实际分歧早晚删席。每份 `x` 均取本席该回合发出第一条命令之前的真实局面。未进入窗口或已无主将则 `x=null`。

| 对局范围 | 决定轮次与来源 | 可选完整策略 | 注意 |
| --- | --- | --- | --- |
| 所有限次 | 第 5 轮 base | base、guild、line | 先前只能运行普通 base |
| 不限次歼灭 | 第 5 轮 base | base、late、needle、raid、relief | 可以继续等到第 6 轮，或先投入短突袭 |
| 不限次歼灭 | 第 6 轮 base | base、late、relief | 第 5 轮仍由原版行动才能使用 |
| 不限次歼灭 | 第 7 轮 raid | raid、needle | 第 5–6 轮已执行突袭方可使用 |

第 6 轮和第 7 轮属于两条不同分支，不能直接把任一分支的后续观测放进第 5 轮预测。不要将 `offset`、`prefix`、归档链接或实际分歧轮次当作公开模型特征。

## 读取与实战接入

```js
import {read,arms,board} from './scripts/mistvale-evolution-inlet-shoal-window.mjs'
const rows=read(184)
for(const {i,seat,group,x,r6,r7} of rows){
  const names=arms(group,5)
  // x is from round 5. r6?.x and r7?.x belong to different histories.
}
```

轻量公开观察接口也可直接从 `mistvale-evolution-inlet-shoal-window-view.mjs` 导入 `board(M,v)`。在保护视野内调用。它与原首轮观察器共用空间计算和关系表，保留同一商店特征与 188 个键的顺序，只移除了首轮限制。没有改写真实的轮次。原版使用的公共观察边界会去除地图种子，商店查询使用原观察器的公开价格逻辑。

- 限次的 `release` 和 `enlist` 在第 5 轮前只委托 base。第 5 轮可以装入所选外层控制器，保留同一席原版记忆。不要等到本轮已有城镇操作再切换。
- `late` 和 `relief` 在第 6 轮才启动 `sweep`。选择继续等待时，不应在第 5 轮执行 `raid`。
- `raid` 和 `needle` 共用前两轮突袭配置。若计划第 7 轮再决定，从第 5 轮起直接创建长版 `needle`。到第 7 轮若选短版则把后续控制权交还既有 base，否则继续同一实例。保留目标锁定、待确认击杀和已排除阵营。原参考实现见 `scripts/mistvale-evolution-inlet-grid-player.mjs` 的 `liveDriver`。第 7 轮冷启动长版会丢失这些内部状态。

## 复验

`plan.json` 和每个 `page-N.json` 固定搜索来源、视图结构、原始分支收据和同席两两首次分歧。若两条路径全程一致，分歧为 null。每席只在固定窗口对照所有参与方的完整历史指令前缀。观察由原生引擎回放到相应时点，未执行新的对局。未重新运行全部控制器，不能把“相同历史”理解为“可随时任意初始化控制器”。

```powershell
node scripts/mistvale-evolution-inlet-shoal-window.mjs --verify
node --test --test-isolation=none tests/mistvale-evolution-inlet-shoal-window.test.mjs
```

封存目录 `ca95bebb0e8f422682316ce84f060f5c4973447fe7fdd64e61560e24fd86b65b`。汇总摘要 `7dac66e2bf7afee4e07de622d4312f28e1eb5f17fcb0c6beca93867c965611d0`。第 5 轮有 2,430 个有效视图，第 6、7 轮各有 486 个，三个窗口均无缺失。

## 首次指令分歧

1,944 个限次席位中，三个候选最早在第 5 轮分歧的有 1,941 席，第 6 轮和第 7 轮各 1 席，另有 1 席整局相同。486 个不限次歼灭席位的五个候选均在第 5 轮出现分歧。其中沿用原版的三路全部在第 6 轮出现分歧。两条突袭路线有 407 席在第 7 轮分歧，20 席在第 8 轮分歧，22 席在第 9 轮分歧，37 席全程相同。以上仅用于事后核对固定决策时点。统计时 `raid/needle` 和 `needle/raid` 属于同一对。
