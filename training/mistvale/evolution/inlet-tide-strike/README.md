# 432948 / 1 的“奋进”时机

仅供 SEARCH 离线研究。固定双人领主战，席 1 对阵 V13.12，迷雾关闭。研究者先读过败局，选定原本能打到领主的走法，再搜索发令时机。这里新增一条胜法，不能据此估计独立对战胜率。没有修改正式游戏或默认模型。

## 原局和两个真实分支

来源是 `inlet/hex-wing/97e3f473812332bc2d32f6de24f2932d05c3bfb88b42ff6833411b6e407761b7/pass-1/432948-1` 的 `hold`。脚本检查 SEARCH 图库、来源收据、全局轨迹哈希和原局完整重决策。下表的指令序号从 0 开始，包含双方所有行动。

| 方案 | 第 7 回合发令序号 | 得到加成的弓手 | 敌方主将连续受击后生命 | 终局 | 我方损失 |
| --- | ---: | --- | --- | --- | ---: |
| 原局 hold | 87 | 9 | 48 → 30 → 18 → 10 | 第 9 回合败 | 7 |
| 射击前靠拢 pair | 88 | 9、14 | 48 → 30 → 12 → 4 | 第 9 回合败 | 7 |
| 出发前发令 depart | 81 | 9、14、17 | 48 → 30 → 12 → 0 | 第 7 回合胜 | 2 |

原局第 7 回合指令 80 制作风行香 `tailwind`，81 起三名弓手散开，86 恢复移动，87 发令。按原生 `games/mistvale/tactics.js` 规则，“奋进”只覆盖发令当时相邻的友军和中心单位，每击加 2。弓手 14 和 17 未受益，分别命中 3 次和 2 次，少了恰好 10 点伤害。敌将在我方回合结束后恢复到 15，随后升级到 16，下一次我方结束回合到 21。三弓已在敌方第 8 回合全灭。第 9 回合敌军击杀我方主将。

新胜局把原指令 87 移到 81，至胜利为止其余 93 条指令逐项对应。三次射击仍在 (27,12)、(28,14)、(29,10)，命中的位置与原局相同，最后一次攻击因击杀提前结束。己方主将终局剩 46 生命。原局和两条分支均用原生模拟，保留随机流与公开视野边界。指令执行无修复。胜局另从头完整重决策，核对全部指令、记录和终局。

## 复核与读取

```powershell
node scripts/mistvale-evolution-inlet-tide-strike.mjs --run
node scripts/mistvale-evolution-inlet-tide-strike.mjs --verify
node --test --test-isolation=none tests/mistvale-evolution-inlet-tide-strike.test.mjs
```

`--run` 复用同一版本的已封存文件，`--verify` 只读重决策全组。目录 `112e4f765b2f28e2f1c09f3da7124f09745c12af76fea1b454b2437849ba6dc6` 中有计划、原局审计、两条分支收据、原始指令和汇总。脚本对审计结果的使用限于赛后复盘。

```js
import {root,inputs} from './scripts/mistvale-evolution-inlet-tide-strike.mjs'
import {verified} from './scripts/mistvale-evolution-cairn-arena.mjs'
import {digest} from './scripts/mistvale-evolution-inlet-purse-data.mjs'
const {plan,ref}=inputs()
const {one,receipt,link}=verified(root,digest(plan),plan.map,1,'depart')
```

对照原指令 `ref.one.data.trace` 与新走法 `one.data.trace`。另见 [5 席迷雾重试和 3 席保留对照](../inlet-tide-strike-early/README.md)。
