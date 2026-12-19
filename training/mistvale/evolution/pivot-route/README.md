# 歼灭模式中的目标重选

**56 张图的 76 个未解席中，380/1 与 485/3 两席新获胜，均为四人。** [最终索引](./432c9cd93cca724bcc3b764bff652b16fe9bb355062320669c7197e56dfe1039/archive/d7193ff1eb41953bb73cc75911379e50580fd1428b237bd9ecaa01031f981396/summary.json) 从 497/648 个已解席增加到 499/648，全席有解的图从 101 增加到 103，歼灭未解席余 74 个。[165 条实战记录](./432c9cd93cca724bcc3b764bff652b16fe9bb355062320669c7197e56dfe1039/archive/d7193ff1eb41953bb73cc75911379e50580fd1428b237bd9ecaa01031f981396/attempts.json) 共 343,818 条指令，按席位和完整指令哈希去重后有 160 条轨迹。消融中四次重现已经有原生凭证的胜轨，故共六条胜局记录，但只有两个新增胜席。

训练组固定对手 V13.12，起点为 [上轮 76 席](../detach-route/extra/README.md) 的 5b2c6e47 归档。所有轨迹使用原地图、原始席位、相同初始战斗随机流及不变对手，从第一回合真实执行到终局。新胜局在无加速环境下重算整局并深比较指令和日志，另用 sentry-atlas 的 evidence 在原生引擎复验。失败轨迹全部保留。

## 击倒领主后的首次转接

旧 sever 方案由进攻列发出攻击指令后，在下次决策点观察到该领主消失且其格已探索，才会转回原有控制器并按阵容补员。在 76 个未解席中，25 个出现此触发点。其余 51 席只表示此控制器未触发，可能仍有其他攻击击倒领主。延续实验以 25 个已触发席为固定集合。每条分支都核对截至该次攻击以及后续可能插入的其他方指令，三种方案从原触发点开始接管。各方案只使用当时公开的队伍、地形、法定移动、可见目标和已知敌方出生点。

- 转攻 raid 按第三名战斗单位抵达时间、威胁本方领主的敌军数量和守军规模，为其他可能补员的阵营排序。最多持续至触发轮后的第六轮。可边行进边储备风行香，发现贸易往返循环时交回常规控制器。
- 回防 ward 优先清除靠近本方领主的可见威胁，根据射程、攻击、治疗和生命排序，并把空闲单位调回领主身边。接下来四轮继续根据防护、治疗与射程缺口补员。
- 清剿 sweep 在原阵营可见残兵中优先打击低生命、高输出单位。追击范围限制在两回合机动与武器射程内。回防与清剿都允许常规控制器继续下达剩余合法命令。

[25 席合并索引](./fcb220a1f21e1429d2dd8c37953be59b9cd7b26e1b56d09e95ab12e29f227716/archive/9201a43a0bc451fbbd96dcd26e13fecc4f765e6e2fc34b909ab2745f2c983736/summary.json) 与 [75 条实战明细](./fcb220a1f21e1429d2dd8c37953be59b9cd7b26e1b56d09e95ab12e29f227716/archive/9201a43a0bc451fbbd96dcd26e13fecc4f765e6e2fc34b909ab2745f2c983736/attempts.json) 共有 24 张图、136,187 条指令。75 次尝试全部改变实战指令，同一席的三条分支无重复，未触发指令纠正。

| 方案 | 胜局 | 发出专属攻击的席数 | 发出专属招募的席数 | 使用风行香的席数 |
| --- | ---: | ---: | ---: | ---: |
| 转攻 | 0/25 | 18 | 25 | 23 |
| 回防 | 2/25 | 21 | 19 | 0 |
| 清剿 | 0/25 | 25 | 0 | 0 |

表格只计分支实际接管后发出的专属指令，不含交还常规控制器后的行动。

| 席位 | 共同前缀 | 分支实际行动 | 原局 | 回防后 |
| --- | ---: | --- | --- | --- |
| 485/3 | 240 条，第 3 回合 | 5 次移动、6 次攻击，无额外招募 | 20 回合败，损失 45 | 24 回合胜，损失 49 |
| 380/1 | 258 条，第 4 回合 | 9 次移动，无额外攻击和招募 | 26 回合败，损失 67 | 39 回合胜，损失 118 |

两条新胜轨都没有降低整局战损。380/1 的原控制器在击杀后曾额外招募一次，回防分支也更早结束补员窗口。无法把胜利单独归因于射击、走位或经济中的某一项。

### 三轮内的代价与终局

[三轮回放](./fcb220a1f21e1429d2dd8c37953be59b9cd7b26e1b56d09e95ab12e29f227716/audit/3b3b21333fb62ddfbd2a29dfb9ee168ed6e2250a5ad50d15690e1f9cf4be164a/rows.json) 把首领被击倒后的盘面和完整战斗流做快照，逐条执行各条已封存指令，到第三个后续己方回合开始时读取盘面。25 个原局和每种续局都走到了该时点。下表给出相对原局的总差，阵营残兵只计第一位被击倒的领主所属阵营。所有战斗后标签只用于离线核算。

| 续局 | 本方累计损失差 | 本方现存单位差 | 己方领主 HP 差 | 目标阵营残兵差 | 其他对手在场领主数差 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 转攻 | +47 | −31 | −143 | +51 | 0 |
| 回防 | −5 | +7 | −34 | +41 | 0 |
| 清剿 | +17 | −17 | −10 | −11 | 0 |

最值得保留的反例是 380/1。第 7 回合开始时，清剿方案本方损失 2、存活 6、敌方残兵 0，回防则损失 3、存活 5、敌方残兵 5。二者领主均为 56 HP，另两位对手领主仍在场。按这些指标剪掉短期较差的路线，会删除三条续局中唯一胜线。训练排序可把三轮指标作为特征，仍应保留不同战略目标的代表分支打完。

## 把干预点提前

25 个已触发席中所有原局的最终获胜方都另有领主，正面压力阵营可能并非最需要先打的对象。为兼顾没有上述触发点的 51 席，启动更早的独立分支。存在两条可行主攻方向时，比较同一组公开意图评分，让原策略选择压力最高的一家，让新策略选择压力较低的一家。两者必须具有相同候选及评分，并保持至选向轮首的所有动作相同。若首次实际使用风行香时还没有选向，则保留包括这次补给在内的所有动作，此后直接交回常规控制器。常规控制器仍可使用补给。两类干预分别计数。

[提前选向的实战索引](./efc0b9e1631eefbe37801b0d1a9d2dcbdb88c213f091c8ec6de9db7e63592e1e/archive/30b665cecd122cdfe1a1d22b15101e75e6cd2b1917c700e1dd207ea35f85079e/summary.json) 记录 68 次反向选择和 8 次第一次补给后交还控制器。均未直接获胜。原有 25 个切换点中有 19 席在改变方向后不再触发，另外 51 个未切换席中有 6 席新触发。对 334/2、460/1、473/3、374/3、299/3、299/1 六条早期分支，分别从新的同一击杀前缀继续回防，均未获胜。

## 可复核的分支消融

[实验明细](./432c9cd93cca724bcc3b764bff652b16fe9bb355062320669c7197e56dfe1039/rows.json) 还包括两个胜席各四个对照。前四轮仍执行与完整回防相同的角色缺口招募逻辑，关闭拦截或召回后允许其余动作照常执行。延长补员只把额外补员机会从击杀后四轮延到五轮。标为重现的控制器会从开局独立执行至终局，所有指令、日志和结果与已无加速复算的原回防胜轨完全一致，并保存对应的原生凭证引用。

| 席位 | 同时关闭拦截和召回 | 只开近身拦截 | 只开兵力召回 | 完整回防并延长补员 |
| --- | --- | --- | --- | --- |
| 485/3 | 败 | 重现胜轨 | 败 | 重现胜轨 |
| 380/1 | 败 | 败 | 重现胜轨 | 重现胜轨 |

485/3 的 5 次移动用于为近身拦截寻找攻击位置，380/1 的 9 次移动则是将单位调回本方领主附近。延长补员机会在这两个样本上均未改变行动，不能解释翻胜。结论来自两个已筛选的原胜局，只能判明固定起点的动作依赖。

训练席位是按过去多条路线失败筛选出来的，这里的新增胜局统计是事后择优覆盖，只说明存在这些胜法。不能由此估计换对手、换地图或更换战斗随机数后的胜率。没有替换游戏默认模型。

## 复核

从仓库根目录执行以下只读校验。只有新增胜局做了无加速全程重决策，其他轨迹核对请求与内容哈希、行动统计和共享前缀。

```powershell
node --test --test-concurrency=1 --test-isolation=none tests/mistvale-evolution-pivot-route-policy.test.mjs tests/mistvale-evolution-pivot-route-layer.test.mjs
node scripts/mistvale-evolution-pivot-route-archive.mjs --verify
node scripts/mistvale-evolution-pivot-route-audit.mjs --verify
node scripts/mistvale-evolution-pivot-route-entry-archive.mjs --verify
node scripts/mistvale-evolution-pivot-route-layer-archive.mjs --verify
```

以下命令可从封存训练输入恢复实验。已有记录会读回校验。带 --repeat 的命令会重新运行有新增胜轨的控制器，并核对与已有原生凭证完全相同的复现轨迹。

```powershell
node --import ./scripts/mistvale-v13-fast.mjs scripts/mistvale-evolution-pivot-route-games.mjs --k raid --from 0 --to 25
node scripts/mistvale-evolution-pivot-route-games.mjs --k raid --from 0 --to 25 --repeat
node --import ./scripts/mistvale-v13-fast.mjs scripts/mistvale-evolution-pivot-route-games.mjs --k ward --from 0 --to 25
node scripts/mistvale-evolution-pivot-route-games.mjs --k ward --from 0 --to 25 --repeat
node --import ./scripts/mistvale-v13-fast.mjs scripts/mistvale-evolution-pivot-route-games.mjs --k sweep --from 0 --to 25
node scripts/mistvale-evolution-pivot-route-games.mjs --k sweep --from 0 --to 25 --repeat
node scripts/mistvale-evolution-pivot-route-archive.mjs
node scripts/mistvale-evolution-pivot-route-audit.mjs
node --import ./scripts/mistvale-v13-fast.mjs scripts/mistvale-evolution-pivot-route-entry.mjs --k fork --from 0 --to 51
node scripts/mistvale-evolution-pivot-route-entry.mjs --k fork --from 0 --to 51 --repeat
node --import ./scripts/mistvale-v13-fast.mjs scripts/mistvale-evolution-pivot-route-entry.mjs --k fork --from 51 --to 76
node scripts/mistvale-evolution-pivot-route-entry.mjs --k fork --from 51 --to 76 --repeat
node scripts/mistvale-evolution-pivot-route-entry-archive.mjs
node --import ./scripts/mistvale-v13-fast.mjs scripts/mistvale-evolution-pivot-route-layer-games.mjs
node scripts/mistvale-evolution-pivot-route-layer-games.mjs --repeat
node scripts/mistvale-evolution-pivot-route-layer-archive.mjs
```
