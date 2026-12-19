# 432537 席位 1 的两条胜局

只用 SEARCH 训练图，沿用原始 V13.12 对手和双方相同的视野遮罩。未修改默认游戏、模型或队列。主结果目录为 [6f85ed06](./6f85ed0689bbc22c33b5c13aa15ee11de014320562c86f7f15c2e37ce271d7c6/summary.json)。先导目录 02b53249 的四次尝试均已包含在主结果的轨迹中，统计时只用主结果。先导摘要未提取带 command/ 前缀的事件，完整指令仍保存在原始压缩包。

## 原局与分支

五处训练档案的 35 条记录按完整指令哈希还原为 30 条败局。均从开局重放并核对终局，14 条伤过敌将。两条最接近胜利的反击在第 7 回合都差一点。主试验六次执行得到四种不同轨迹，两种胜、两种败。三份相同胜局仅算一次。这是针对已知败局的求解，不能推断随机图胜率。

| 原路线 | 改动 | 第 7 回合敌将生命 | 结果 |
|---|---|---|---|
| counter-0 | 原策略先分散再向 10 号发令 | 56 → 48 → 18 → 4 | 第 11 回合败 |
| intercept-0 | 优先强化不受反击的多段攻击者 8 号 | 56 → 50 → 10 → 0 | 第 7 回合胜，损失 5 |
| intercept-1 | 提早发令，仍优先强化远程 10 号 | 56 → 48 → 18 → 4 | 第 11 回合败 |
| intercept-2 | 只要有人够得着就发起集火 | 第 5 回合仅 8 号命中，56 → 28 | 第 6 回合败 |
| counter-6 | 原策略分散后仅强化 8 号 | 48 → 13 → 1 | 第 11 回合败 |
| intercept-3、4、5 | 分散前同时强化 8、10、15 号，前两人接敌 | 48 → 13 → 0 | 第 7 回合胜，损失 2 |

## 可执行方法

`scripts/mistvale-evolution-inlet-ground-intercept-team.mjs` 导出的 `team(q)(M,ctx,base,record)` 每回合从公开局面重估。传入 `{until:2,radius:0}` 或 `{until:3,radius:3,hire:'defend'}`，沿用原有两种防守开局。发现可见敌将后，估计风行香补充的移动、各武器可能打出的段数和遭反击的风险，按可获“奋进”增益的队员合计选人。至少两人预计能接敌才提前发令。移动和实际射击继续交给原控制器逐步核验。距离预算是乐观上界，未精确计算障碍和每个伤害修正。

两种开局使用同一动态触发规则，都在第 7 回合自行出击。repeat 脚本从首回合调用它，与两份固定时机胜局的完整决策、动作和结果逐项哈希比对，结果相同。这一步不增加样本数。获胜记录均由原执行器从首回合另行重算，无指令修复。

在仓库根目录串行复核。主脚本去掉 `--verify` 可在缺少本次结果时重建。上游五份训练档案必须可用。

```sh
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-ground-intercept.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-ground-intercept-repeat.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs --test --test-isolation=none tests/mistvale-evolution-inlet-ground-intercept.test.mjs
```
