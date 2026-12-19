# 双人城镇斩将后的工程收尾

从 [Ferry SEARCH](inlet/ferry-panel/725cfde93f8430c39d321e5aba18d84747cfd45bccd29583611d5088e6a2b419/summary.json) 选取已知击倒敌将却超时的三个开局。原局都只做完商路第一级。每场重新从开局运行同一开局控制器，对手固定 V13.12。两个版本都经原生回放检查，零修补。表中前缀计入两方全部指令。

| 图 / 席 | 开局 | 敌将倒下 | 相同前缀 | 开始接手 | 采购与完工 | 原局 → 新局 |
|---|---|---:|---:|---:|---|---|
| 7194 / 0 | arrow | 5 | 127 | 13 | 1、3、1 颗宝石，续建商路 | 42 超时 → 18 胜 |
| 6939 / 1 | arrow | 6 | 122 | 6 | 5 木材、1 宝石，建灯塔 | 47 超时 → 8 胜 |
| 7056 / 0 | column | 6 | 107 | 6 | 5 木材、1 宝石，建灯塔 | 41 超时 → 7 胜 |

这三例按败因挑选，只能证明修复在已知场景生效。已有胜局仍需另测，也不能从这些结果推算独立地图胜率。没有改写原归档或线上策略。

## 接入与边界

[finish(build)](../../../scripts/mistvale-evolution-inlet-lance-sortie-finish.mjs) 保留原控制器的 `(M, ctx, base, record) => turn` 接口。每场每席单独实例化，输入须为己方在第零位的公开视图。文件无 Node 依赖。仅在双人城镇斩将且有工程时启用。无雾时要确认敌军已清空。有雾时还要求刚才对可见敌将发动普通攻击，同回合紧接着仍能观察该格，且敌方单位全部消失。未亲眼见证的反击杀敌、技能击杀可能漏触发。多方混战保持原策略。

建筑数与剩余各阶段前提必须都达标，随后按完整材料账单挑选采购批次较少的路线。已有路线沿用。每次只提交原生报价允许的操作，保留后续阶段材料，额度不足时等下一轮。金币和产量极低、回合余额很短时仍可能超时。内部 `finishOrder` 只负责算账，外部应通过 `finish` 使用击杀校验。

## 只读复核

```powershell
node --test tests/mistvale-evolution-inlet-lance-sortie-finish.test.mjs
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-lance-sortie-finish-check.mjs
```

核验入口固定 SEARCH 计划摘要、引擎和对手版本，核对原局封签及首条接管指令之前的完整轨迹。输出三行含版本、终局、前缀摘要及收尾动作的 JSON。淘汰记录仅参与事后断言。首次核验版本为 `6f34116bc2d8c9098dbfea780344d4f6cd047aa82a3aedae38beb9dabc67fb30`。
