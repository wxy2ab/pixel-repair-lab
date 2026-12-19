# 433032 / 0 的装备与军令配合

仅供 SEARCH 离线复盘。双人限城镇操作、全迷雾、领主战，席 0 对阵 V13.12。已知旧局失败，按旧局终点选最接近取胜的父局。这个实验能验证同图同席分支，不能估计新图胜率。没有修改正式游戏、默认 AI、旧脚本或旧归档。

## 从旧局定位失误

- hex-rescue reserve 第 5 轮 `delay` 只有 4 号矿道探路者攻击过敌将，48 → 36，敌将终局生命 46。
- tide-scout 第 6 轮 `escort` 的两名探路者在第 8 回合都吃到了“奋进”，敌将生命 48 → 27 → 13。回合切换时恢复到 18，升级后为 19。4 号被杀。15 号仍在 (31,7)，紧邻敌将。
- 第 9 回合原走法在双方全局指令序号 117 以 6 号为中心发“奋进”，受益者是 3、6、17，均不在敌将身边。15 号没有增伤，命中三击，敌将 19 → 7，回合结束恢复到 12。背包里有火晶石，直到攻击结束后才交给 6 号。我方主将随后被击杀。

## 真正的同一局面对照

四条走法的前 117 条指令完全相同，序号从 0 开始。第 9 回合第一个不同决定出现在风行香制作完成后。攻击者都是 15 号，攻击位置、目标、武器和前三次命中均相同。

| 走法 | 15 号获得的增益 | 原生预估本次攻击击杀概率 | 实际各击伤害 | 攻击后敌将生命 | 终局 |
| --- | --- | ---: | --- | ---: | --- |
| escort | 无 | 0.13% | 4、4、4、0 | 7 | 败 |
| order | 奋进 | 14.05% | 5、5、5、0 | 4 | 败 |
| gear | 火晶石 | 14.05% | 5、5、5、0 | 4 | 败 |
| joint | 火晶石与奋进 | 58.02% | 7、7、5 | 0 | 胜 |

`gear` 保留原来的 6 号军令。`joint` 先给 15 号装备火晶石，重读公开局面，再以该单位为中心发令。末击按剩余生命记录，提前结束。第 9 回合第 120 条指令获胜，己方只损失 1 人，主将剩 48 生命。概率由原生 `preview` 和 `exchangeOdds` 估计单场交战，表中的实测均使用同一个固定随机流。

## 接口、边界与复核

`scripts/mistvale-evolution-inlet-tide-reach-policy.mjs` 导出 `reach(M,v,mode='joint')`。在 `protectedView` 内使用当前相对席 0 的公开视图。无建议时返回 `undefined`，有建议时只执行 `.action`，重新获取视图后再查。该函数在复制的公开单位、背包和军令池中投影装备及发令，限当下原地即可攻击的可见敌将。要求尚可发“奋进”，投影击杀率至少 10% 且高于现状。阈值是研究参数。三种模式均未覆盖先移动再攻击、其它装备或指挥点不足的情况。实际攻击由旧控制器决定，预估收益未必兑现。

```powershell
node scripts/mistvale-evolution-inlet-tide-reach.mjs --run
node scripts/mistvale-evolution-inlet-tide-reach.mjs --verify
node --test --test-isolation=none tests/mistvale-evolution-inlet-tide-reach.test.mjs
```

归档版本 `abc36d39ec94e9f23f0573098256148e46bf9b42a7b5fa183863ae366faaaf35`。计划锁定两个旧档的来源、模型、引擎、对手和版本。`controls.json` 包含两条对照的真实伤亡和生命变化。三份分支记录与 `games/*.json.gz` 一并保留。`--verify` 逐令检查并完整重决策 escort 和三条分支。旧 delay 用原始指令回放。测试还核对共同前缀、实际命令、未公开敌将与视图未变。

```js
import {root,inputs} from './scripts/mistvale-evolution-inlet-tide-reach.mjs'
import {verified} from './scripts/mistvale-evolution-cairn-arena.mjs'
import {digest} from './scripts/mistvale-evolution-inlet-purse-data.mjs'
const {plan,ref,old}=inputs()
const {one,receipt,link}=verified(root,digest(plan),plan.map,0,'joint')
```

`one.data.trace` 是胜局原始指令。原父局和更早的旧局分别为 `ref.one.data.trace`、`old.one.data.trace`。
