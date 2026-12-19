# 双人领主 SEARCH 败局追踪

六批 Bastion 同图同席归档与 post、lord、lord-follow 全部封存。48 图 96 席有 73 席至少赢过一次，新增 432939/1，尚余 23 席。1,201 次尝试对应 1,027 个物理文件，按图、席、完整指令哈希去重后共 878 条轨迹，447 条胜局。此处允许赛后多次尝试，不能估算独立实战胜率。

原始 base 胜 47 席，另救回 26 席，24 个原胜席被严格改善。回合与损失均不增加且至少一项降低才算严格改善。补搜没有新增首次改善原胜的席位，另有 432954/1、433035/0 改善了原有非劣胜法。前两批 7 个未胜席的两路领主训练在 432939/1 都以 11 回合、损失 2 获胜。后四批双席比较中只有一席实际触发，两路均无新增胜席。post 的每个分支相对各自的 guard 或 evade 原方案比较，组内翻胜可能与其他方案已有胜路重合。

## 未赢的 23 席

先按敌方领主剩余生命从低到高选一条，平手先保己方领主，再看双方部队生命值。这是搜索线索，无法推断真实胜率。兵数沿用引擎 survivors。终局信息只用于赛后诊断。

|图/席|来源与路线|回合|我/敌主 HP|我/敌兵数|我/敌损失|不同轨迹|其中超时|
|---|---|---:|---|---|---|---:|---:|
|432957/1|flow/previous|10|0/16|0/8|1/2|8|0|
|432936/1|flow/sprint|8|0/35|0/8|2/1|7|0|
|433008/0|flow/together|9|0/39|0/10|7/0|11|0|
|432906/0|flow/sprint|8|0/42|0/9|2/0|7|0|
|433032/0|post/guard-late-always|9|0/43|0/8|2/2|8|2|
|432996/1|flow/sprint|8|0/45|0/10|3/0|9|0|
|433005/0|flow/base|10|0/45|0/16|6/0|9|0|
|433026/1|post/evade-late-always|8|0/46|0/11|1/0|8|0|
|433023/1|flow/previous|11|0/47|0/10|11/2|10|0|
|432915/1|cover/guard-early|10|0/48|0/9|1/0|5|0|
|432948/1|post/guard-late-always|9|0/48|0/10|1/0|9|0|
|433002/1|cover/guard-early|9|0/48|0/12|1/0|8|0|
|432909/1|flow/base|11|0/48|0/13|8/1|6|0|
|432993/1|cover/guard-early|8|0/54|0/16|4/1|7|0|
|433014/0|cover/guard-late|22|0/54|0/14|29/23|7|0|
|432969/0|cover/evade-early|9|0/54|0/17|10/3|7|0|
|432987/1|flow/base|10|0/56|0/11|1/0|8|0|
|432945/0|cover/evade-late|14|0/56|0/17|12/14|5|1|
|433017/1|cover/guard-early|34|0/56|0/22|55/49|3|0|
|432963/0|flow/base|14|0/57|0/8|11/6|8|0|
|432966/0|cover/evade-late|35|0/57|0/12|61/57|3|0|
|433011/1|cover/guard-early|21|0/57|0/30|14/3|7|0|
|432921/0|cover/guard-early|26|0/79|0/23|42/19|5|0|

## 读取与校验

```js
import {readLedger} from './scripts/mistvale-evolution-inlet-corridor-ledger.mjs'
const db=readLedger()
const {i,seat,hash}=db.pending[0]
const row=db.seat(i,seat)
const one=db.trace(i,seat,hash) // 第四个参数选择同轨迹的来源，从 0 开始
console.log(db.summary.unresolved,row.traces,one.data.result)
```

`node scripts/mistvale-evolution-inlet-corridor-ledger.mjs --verify` 从源归档重新校验。核对地图、随机流起点、席位、轨迹与回执哈希、下单偏移、领主训练或保留指令的分歧，未重演引擎。`node tests/mistvale-evolution-inlet-corridor-ledger.test.mjs` 复查全部后续来源和未赢席位。此版本固定对应完整六批。

