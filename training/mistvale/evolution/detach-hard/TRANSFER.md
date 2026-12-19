# 留位齐射转移到其余 11 席

从 [2-80 纳入后的固定训练索引](../duties/d63582cdde3fa4be85b468d848d332d676b9b21248b40faaecdcfd77b21a73e4/recovery/c335d181c0cc48cf22a903667e2d59e51ce4903063296688970afd7e37191c21/summary.json) 出发，单进程检查 11 席，6 次完整分叉，4 条不同指令轨迹，0 胜。固定训练覆盖仍为 1013/1024，未增写总档。这批包含按已有结果挑选的窗口，不能估计独立胜率。

## 自动选择

[归档候选与采样方法](transfer-scan/2c29e256fe8f8b3bafe2da7b0f13ad67a6026b20e498e37f834b92b5697e568a/plan.json) 包含每席一个早先挑选的亲本，以及近 6 个增量版本中这 11 席的既有尝试，共 65 条。先筛实际打过敌领主的指令，再将 11 个亲本和另外 12 条有攻击的轨迹在真实引擎逐条回放。[公开观测指标](transfer-scan/2c29e256fe8f8b3bafe2da7b0f13ad67a6026b20e498e37f834b92b5697e568a/rows.json) 每次在己方开轮、普通攻击领主前、风行香或移动补给后，检查可见敌领主、几何射程、合法射击格和两步移动后的匹配人数。

每条轨迹按匹配人数、几何可达人数、最近距离选最强窗口。保留开轮或补动后预测至少有 3 个射手的位置。每席优先可出手人数较多的窗口，数量相同时参考旧局同一轮目标最低生命。实时行动沿用 [2-80 的匹配规划器](../../../../scripts/mistvale-evolution-detach-hard-planner.mjs)，只用公开观察重新计算射手、目标与落点。已完成对局中的敌方指令、全场兵力和生命变化只供事后对照。

- 1-20、1-119、2-103、4-65、6-39 的所选亲本在采样时点看不到敌方领主。1-74、1-125 在最近一次可见时，按一段移动加射程仍分别差至少 1、6 格。1-53 最多匹配 1 名射手。采样未覆盖每个中间移动后的瞬间。
- 2-52、7-26、5-50 符合条件。每席从开局恢复相同的上游指挥，保留到分叉前的全部真实指令。对照两种排序，output 按预期伤害，reach 按预期伤害除以射程。行动后按真实棋盘重新决策，当轮剩余动作交给重新初始化的常规控制器，后续回合沿用原指挥。此切换也可能改变后续行动，因此不能把所有差异都归给射手排序。

## 真实战果

表中括号是零起算的第一条不同指令。兵力和战损都以原席位计。两个排序在 7-26 与 5-50 分别产生相同的指令哈希。

|席位与窗口|亲本领主受击后生命|output 受击后生命|reach 受击后生命|我方出局回合与排名|
|---|---|---|---|---|
|2-52 第 18 轮（1136）|[20 → 10 → 0](transfer-replay/3a1d38487f696d7a5a5e8783803d42ce40c1a52ac05bb3be81e70762f719e1bd/2-52-parent.json)|[43 → 34 → 18 → 0](transfer-replay/3a1d38487f696d7a5a5e8783803d42ce40c1a52ac05bb3be81e70762f719e1bd/2-52-output.json)|[43 → 34 → 26 → 10 → 0](transfer-replay/3a1d38487f696d7a5a5e8783803d42ce40c1a52ac05bb3be81e70762f719e1bd/2-52-reach.json)|均第 23 轮、第二|
|7-26 第 21 轮（1334）|[34 → 26 → 14 → 6](transfer-replay/3a1d38487f696d7a5a5e8783803d42ce40c1a52ac05bb3be81e70762f719e1bd/7-26-parent.json)|[31 → 26 → 21 → 9](transfer-replay/3a1d38487f696d7a5a5e8783803d42ce40c1a52ac05bb3be81e70762f719e1bd/7-26-output.json)|[同 output](transfer-replay/3a1d38487f696d7a5a5e8783803d42ce40c1a52ac05bb3be81e70762f719e1bd/7-26-reach.json)|均第 29 轮，从第二退到第三|
|5-50 第 16 轮（2404）|[38](transfer-replay/3a1d38487f696d7a5a5e8783803d42ce40c1a52ac05bb3be81e70762f719e1bd/5-50-parent.json)|[46 → 22 → 22](transfer-replay/3a1d38487f696d7a5a5e8783803d42ce40c1a52ac05bb3be81e70762f719e1bd/5-50-output.json)|[同 output](transfer-replay/3a1d38487f696d7a5a5e8783803d42ce40c1a52ac05bb3be81e70762f719e1bd/5-50-reach.json)|从第 20 轮延到第 21 轮，均第四|

**2-52 的问题在另一支军队。** 第 18 轮开局，席位 0 有 24 人，席位 1 有 6 人，我方席位 2 有 15 人。原局与两条试验都杀掉了席位 1 的领主，原局只用 3 人，新增分支分别用了 4、5 人。席位 0 在第 20 轮杀死我方领主，三条轨迹均损失 36 人。

**7-26 与 5-50 的问题包括未击杀后的恢复。** 7-26 原局目标剩 6，下一轮恢复到 19 后被我方击杀。新分支目标剩 9，[敌方实际指令](8ca46b939be8402d9ec3e903ba08ce6f3b7838b0a98f8e793771d4b124368df4/output/7-26.json.gz) 包含一次进阶和 3 次经验升级，下一次我方行动时生命为 80。5-50 的 [完整指令](8ca46b939be8402d9ec3e903ba08ce6f3b7838b0a98f8e793771d4b124368df4/output/5-50.json.gz) 中，3 人射击后目标剩 22，最后一击实际伤害为 0。接下来可查到治疗、一次进阶、5 次经验升级，下一轮目标生命已到 82。我方累计损失从 64 升至 67。

这两例支持将“目标可能在回应期进阶”和“另一方足以歼灭我方”加入下一步判断。尚未分离每种恢复来源的独立贡献，也没有证明进阶由特定攻击顺序触发。策略应依据当前公开状态估计，不能把事后观察到的对手升级动作视为预知事实。

## 复核

[试验参数](8ca46b939be8402d9ec3e903ba08ce6f3b7838b0a98f8e793771d4b124368df4/plan.json) · [全部分叉](8ca46b939be8402d9ec3e903ba08ce6f3b7838b0a98f8e793771d4b124368df4/rows.json) · [复盘索引](transfer-replay/3a1d38487f696d7a5a5e8783803d42ce40c1a52ac05bb3be81e70762f719e1bd/rows.json) · [单独回执](transfer-replay/3a1d38487f696d7a5a5e8783803d42ce40c1a52ac05bb3be81e70762f719e1bd/summary.json)

```powershell
node scripts/mistvale-evolution-detach-hard-survey.mjs --verify --replay
node scripts/mistvale-evolution-detach-hard-transfer-report.mjs --verify
node --test --test-concurrency=1 tests/mistvale-evolution-detach-hard*.test.mjs
```

第一条重放筛中的 23 条旧档，第二条核对 3 条入选亲本、6 条分叉的完整指令和终局，第三条核实筛选、重复路线、敌方恢复指令与 2-80 原有证据。
