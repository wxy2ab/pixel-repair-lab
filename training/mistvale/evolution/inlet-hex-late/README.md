# 主将行动结束后的风险样本，第 15–22 轮

与 [7–14 轮统计](../inlet-hex-audit/README.md)同一批 324 张 SEARCH 限次领主地图。只回放已归档的 V13.12 基线指令，无新增对局。当前采集目录为 [714ec6a5](714ec6a5fe8f74e451b999d66c8a083031ac61f0d9ed434de890308a1d39d385/)，逐批写入 batch-184 至 batch-210，所有页面校验完成才发布 summary.json。

## 读取与训练

在仓库根目录可按下列方式读取完整数据。readLate 拒绝未封存或校验不一致的记录。

```js
import {readLate} from './scripts/mistvale-evolution-inlet-hex-late.mjs'
import {vector, families, risk} from './scripts/mistvale-evolution-inlet-hex-vector.mjs'
const {source,train,cal,test}=readLate()
const examples=train.flatMap(g=>g.points.map(t=>({
  v:vector('surge',t.x),hurt:+(t.damage>0),killed:t.killed,weight:24/g.points.length
})))
```

数据按地图完整分组，train 为 184–200 批，cal 为 201–204 批，test 为 205–210 批。每图含 i、terrain、players 和 points，未到第 15 轮的图保留空数组。合并前一窗口时先校验同一分组内的 i 和 terrain，再拼接同图 points，并重新计算该图权重。只将 x 作为模型输入。观察从 corridor-view.observe 直接采集，保留真实轮次。旧 bastion-sense 拒绝超过第 14 轮的向量，hex-vector 只放宽至第 22 轮，前 7–14 轮的 7,386 窗乘四种向量与旧版逐项一致。未用延伸向量冒充已训练的后期模型。

观察在本席发出 end 前完成，使用已保护的公开视图和清零的种子。标签包含本席 end 当中可能发生的野怪反击，统计至该席下次行动前、出局或终局的正伤害 strike 与 skill 事件。orders 是被普通攻击点名的次数。按主将 ID 记账，事件造成伤害与否和最终阵亡分别记录。每页 receipts 包含原轨迹摘要、归档链接和自身 end 事件。复核包括逐指令席位和轮次、最终完整 result 与该席最后一次行动。验收要求双人、三方、四方分别有 39、89、113 条阵亡标签。

## 在仓库根目录检查

```powershell
node scripts/mistvale-evolution-inlet-hex-late.mjs --status
node scripts/mistvale-evolution-inlet-hex-late.mjs --check
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-hex-late.mjs 210 --run
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-hex-late.mjs 210 --verify
```

依次为看进度、检查全部封存摘要、断点续采、按原始指令重算复核。采集与重算共用进程锁，每次只能运行一个。中断时已保存页面不会覆盖，重新执行 --run 自动跳到未完成批次。当前目录下可放 STOP 文件，在下一未完成页前退出。首版 5e4b3109 因旧向量校验拒绝第 15 轮而终止，未产出页面，仅保留计划与日志。
