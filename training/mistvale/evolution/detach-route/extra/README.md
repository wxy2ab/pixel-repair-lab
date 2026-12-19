# 歼灭残局中的领主集射

仅使用 search 训练地图和 V13.12 对手。接续 [上轮 90 席](../README.md) 的 689429bf 归档，剔除 14 个已有胜局，按此前实测指令量从小到大重打其余 76 席，保持地图、席位、对手及初始战斗随机流不变。策略读取与实战相同的公开视野，保留迷雾与建筑遮罩及真实动作校验。先运行公开的压力路线，再用 finish 检查本回合是否能用互不冲突的射位击倒可见领主。每次实际出手后按新的血量、阻挡、死亡重算。没有重打反向进军分支。

## 结果

[合并归档](./81085aae88d5397b0b7dea5daead6be079a3eb01583afe6729dff90987bffd2e/archive/5b2c6e47398c94ede37b6112c1c4641d8f1fc01354277f36c8a8e0895443bd0c/summary.json) 统计 648 席，[配对明细](./81085aae88d5397b0b7dea5daead6be079a3eb01583afe6729dff90987bffd2e/archive/5b2c6e47398c94ede37b6112c1c4641d8f1fc01354277f36c8a8e0895443bd0c/attempts.json) 含完整共同前缀摘要、首个不同指令及原局结果。比赛保留所有行动记录，胜局按无加速引擎全局重算后方可进入索引。

56 张图的 76 个未解席共 139,794 条实战指令，没有新增胜局，无修正动作。原 497/648 个已解席与 101 张全席有解的地图都未变化。三个批次均执行了无加速复算入口，新胜局复算队列为空。19 个席位发出真实集射攻击，其中 14 个席位有多人在同一轮打向同一目标。

| 人数 | 未解席 | 实际采用集射 | 多人集射 | 对原 sever 指令有变化 | 可单独比较集射 | 其中轨迹有差异 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 双人 | 7 | 0 | 0 | 0 | 7 | 0 |
| 三人 | 27 | 7 | 6 | 10 | 27 | 7 |
| 四人 | 42 | 12 | 8 | 17 | 25 | 0 |
| 合计 | 76 | 19 | 14 | 27 | 59 | 7 |

## 同步对照

在 51 席中，原策略没有触发斩首后换线补员，持续推进与原局的指令等价。对另 8 个三人席位采用上轮已另跑的 sustain 持续推进作为对照。余下 17 个四人席位缺该对照，既增加集射又去掉原补员，单列为复合变化。由败局筛选得到的覆盖不能估计独立新图胜率，也没有复查已赢样本的回退。

[实际效果](./81085aae88d5397b0b7dea5daead6be079a3eb01583afe6729dff90987bffd2e/effect/a21c64ae7d61b5e752eab261a8a581cdfa3871be0c08e037c5ef1656abd4b7df/summary.json) 仅追踪每席第一轮实发集射的首个领主目标。按相同席位和回合，在双方原始指令轨迹中重建到该回合结束指令之前。计入实际命令造成的伤害，排除开局已死目标与未进入该回合的对照。只有同一轮至少两人实际击打同一目标才记多人集射。战斗后标签仅用于离线核算。

19 席中的 18 席由集射命令直接击倒目标，但原控制策略在同一回合也击倒了同样 18 个目标。每个被斩首方还活着 4–9 名士兵。唯一没杀掉的是 379/2 第 4 回合，双方都留下 6 点生命。归因更清晰的 7 个独立干预中也是 6 次击倒、0 个额外目标。431/0 还是一个代价反例，双方都在第 4 回合击倒目标领主，新轨迹本方累计损失 1 名，原轨迹为 0。这一席还涉及取消补员，不能据此单独归咎于集射。

[漏检机会](./81085aae88d5397b0b7dea5daead6be079a3eb01583afe6729dff90987bffd2e/windows/b2d5c3f328e7278216d81fb682247fbe86a3a791f57dbb3ecdbceb3877d7586e/summary.json) 只统计完全没有 finish 提案的局，在原策略尚未发出各条 chief 命令时，用当时公开视野重查同一套集射门槛，排除轮首或刚用过风行香、药剂等原有检查点。仅记录第一条拟议命令有差异的机会，同一座位可能反复达到门槛。这里没有执行新命令，不能推定多杀或获胜。

57 席的 502 个额外决策点中，有 37 个决策点、7 席达到了门槛，只有 4 席的首条提议会与原指令不同，均为四人。双人 7 席的 39 个额外点全部未过阈值。以下四例在原实战回合结束前已击倒该目标。此处只检查了 chief 所在的进攻阶段，未穷举其他移动窗口。

| 地图/席位 | 回合 | 目标 ID | 原指令结束后领主 HP | 该阵营剩余单位 |
| --- | ---: | ---: | ---: | ---: |
| 314/2 | 7 | 7 | 0 | 9 |
| 314/3 | 8 | 1 | 0 | 9 |
| 377/3 | 6 | 1 | 0 | 12 |
| 374/2 | 4 | 7 | 0 | 5 |

在歼灭规则下，原策略已有足够的斩首能力时，继续调整首攻者的边际收益有限。下一步可保留现有进攻并平行比较优先压制高输出残兵、保本方领主、转向另一仍可补员阵营的方案。按同一前缀分支，用实际终局验证。

## 本地复核

从仓库根目录运行以下命令。默认校验不重跑 AI 对战，效果核算按已存指令重建局部盘面。

```powershell
node --test --test-isolation=none tests/mistvale-evolution-detach-route-extra.test.mjs
node scripts/mistvale-evolution-detach-route-extra-archive.mjs --verify
node scripts/mistvale-evolution-detach-route-extra-effect.mjs --verify
node scripts/mistvale-evolution-detach-route-extra-windows.mjs --verify
```

独立生成各批和复算其中所有新增胜局的命令如下。已有相同记录会校验并复用。

```powershell
node --import ./scripts/mistvale-v13-fast.mjs scripts/mistvale-evolution-detach-route-extra.mjs --k pressure --from 0 --to 40
node scripts/mistvale-evolution-detach-route-extra.mjs --k pressure --from 0 --to 40 --repeat
node --import ./scripts/mistvale-v13-fast.mjs scripts/mistvale-evolution-detach-route-extra.mjs --k pressure --from 40 --to 60
node scripts/mistvale-evolution-detach-route-extra.mjs --k pressure --from 40 --to 60 --repeat
node --import ./scripts/mistvale-v13-fast.mjs scripts/mistvale-evolution-detach-route-extra.mjs --k pressure --from 60 --to 76
node scripts/mistvale-evolution-detach-route-extra.mjs --k pressure --from 60 --to 76 --repeat
node scripts/mistvale-evolution-detach-route-extra-archive.mjs
node scripts/mistvale-evolution-detach-route-extra-effect.mjs
node scripts/mistvale-evolution-detach-route-extra-windows.mjs
```

复查上表四席原指令的实际结果时，最后两列依次为领主 HP 与剩余单位数。

```powershell
@'
import {replay} from './scripts/mistvale-evolution-detach-route-extra-effect.mjs'
import {setup,inspect} from './scripts/mistvale-evolution-detach-route-extra.mjs'
import {source,id} from './scripts/mistvale-evolution-detach-route-games.mjs'
import {input} from './scripts/mistvale-evolution-council-games.mjs'
import {read} from './scripts/mistvale-v13-auto-jobs.mjs'
const db=setup(),get=input()
for(const a of read('training/mistvale/evolution/detach-route/extra/81085aae88d5397b0b7dea5daead6be079a3eb01583afe6729dff90987bffd2e/windows/b2d5c3f328e7278216d81fb682247fbe86a3a791f57dbb3ecdbceb3877d7586e/rows.json')){
 const x=a.offers.find(t=>t.different)
 if(!x)continue
 const task=db.jobs.find(t=>id(t)===a.id),src=source(get,task),{game}=inspect(db,task,src,'pressure')
 const check=replay(src.proof.row,game.data,x.round,x.target)
 console.log(a.id,x.round,x.target,check.end.theirs,check.end.opponent)
}
'@ | node --input-type=module
```
