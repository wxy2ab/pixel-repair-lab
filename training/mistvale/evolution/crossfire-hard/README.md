# 接敌位置与火力分配的 8 席对照

固定训练档 1016 / 1024 的剩余 8 席。全部 34 次实验完成，32 次改变了轨迹，0 胜。未生成新总索引。34 条尝试及独立回放全部保留，未更改正式游戏。

[合并摘要](combined/15ce9e905269f3f3b17ac3e40d23823ffecce1f53fc0a6abcd99936f71972079/summary.json) · [逐局对照](combined/15ce9e905269f3f3b17ac3e40d23823ffecce1f53fc0a6abcd99936f71972079/rows.json) · [源局接战窗口](source/878da30129e20917d4423bdbb9c7e2df56b23ed58f7422c4e312ecf3f8fc23b8/rows.json)

## 结果如何解读

首次遭遇按本席行动开始至下次行动前发生的第一次敌我攻击或攻击技能计算，包含对手回合。7 席在这个周期开始时没有看见对手。三轮交换净值按这三次己方行动和对手回应中的直接战斗击杀数减阵亡数计算，含反击，不等于整场损失。固定窗口从原首战与分支启用两者中较晚的那轮起算。另给出双方各自从真实首战起算的 original 和 turn。时间及参数由旧训练档选择，策略只读己方当时的公开状态。

| 试验 | 改变 / 完赛 | 固定三轮净值改善 | 存活更久 |
|---|---:|---:|---:|
| [按可用射位分配击杀](review/7b4b487367c89f1b110dd1b7dd565f4ed8e731e2c79ba0aa347c9620e97746d5/rows.json) | 8 / 8 | 3 | 1 |
| [守交会点](review/5b0f11e79793dff296d4167e2880f50d14b2dc77a8e4e24bc34faa39d9fe7003/rows.json) | 6 / 8 | 5 | 1 |
| [保留强势开局后再收紧](review/69239d3c68950c5ec835a29a05f5718b025bc061188fe5a4c8f71879dce59773/rows.json) | 7 / 7 | 2 | 0 |
| [单人先行探路](review/362b7a156a0f862203d7a462f4873b78b7ed589291917e3fbece3da34db39aab/rows.json) | 6 / 6 | 1 | 0 |
| [对局部改善席继续调整](combined/15ce9e905269f3f3b17ac3e40d23823ffecce1f53fc0a6abcd99936f71972079/rows.json) | 5 / 5 | 4 | 0 |

在 32 条实际变化的分支中，9 条推迟首战，1 条提前，15 条固定三轮净值提高，其中 14 条却更早出局。整体 29 条更早出局，1 条时间相同，2 条延长存活，仅 1 条提升名次。2 条出现原定补动机会消失，使用当时真实局面的普通指挥继续，详见 unavailable。

- [1-20 原局](source/878da30129e20917d4423bdbb9c7e2df56b23ed58f7422c4e312ecf3f8fc23b8/1-20.json)对比[守位组](review/5b0f11e79793dff296d4167e2880f50d14b2dc77a8e4e24bc34faa39d9fe7003/1-20-gate.json)。第 15–17 回合净值从 −11 到 0，分别按实际首战起算仍从 −11 到 −2，但己方从第 30 回合出局提前到第 23 回合。相同三轮的招募从 8 次降到 0 次，英雄雇佣从 5 到 6 次。拦截第一次危险前进后，控制器排布阵线并结束回合，原队列后续的征兵、作战可能因此被截断。这是实现上的局限，不能把变化只归因于站位。
- [1-53 守位](review/5b0f11e79793dff296d4167e2880f50d14b2dc77a8e4e24bc34faa39d9fe7003/1-53-gate.json)把首战从第 10 回合推迟到 13，固定三轮净值从 −4 到 0，按各自首战看却是 −4 到 −7。只看固定窗口会奖励延战。相反，6-39 守位分支固定净值从 +14 降到 +8，但延长了 2 回合。
- 目前的命中与射位分配按敌人分别贪心估计，筛掉同一攻击者与同一射位的重复占用。每次只执行第一组的第一步，并以真实预览复核。仍未联合优化敌军完整回应、后续增援和任务剩余时间。早期结果不支持把这些规则直接固化。下一步值得检验保护招募和后续合法射击的干预，并把首战统计作为辅助信号。

## 复核

各组计划、逐局压缩指令和结果在 [合并计划](combined/15ce9e905269f3f3b17ac3e40d23823ffecce1f53fc0a6abcd99936f71972079/plan.json) 的 keys 及 link 指向的同级散列目录中。以下命令在仓库根目录执行。前两条可重新回放原局和四个主组，第三条核验五组完整哈希、前缀和统计。末条复现 1-20 的招募、雇佣和进攻次数。

```powershell
node scripts/mistvale-evolution-crossfire-hard-source.mjs --verify
node scripts/mistvale-evolution-crossfire-hard-review.mjs --verify --play
node scripts/mistvale-evolution-crossfire-hard-compare.mjs --verify
node --test tests/mistvale-evolution-crossfire-hard-planner.test.mjs
node --input-type=module -e "import {original} from './scripts/mistvale-evolution-crossfire-hard-source.mjs';import {sealed} from './scripts/mistvale-evolution-crossfire-hard-review.mjs';const {src,sample}=sealed('gate',original()).games.find(t=>t.row.id==='1-20');for(const {data} of [src,sample])console.log(['recruit','hireHero','attack'].map(kind=>data.trace.filter(([k,r,a])=>k===2&&r>=15&&r<=17&&a.kind===kind).length))"
```
