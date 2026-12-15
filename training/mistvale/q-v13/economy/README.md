# V13 经济与行军候选策略 / V13 supply controller

这里的 330 场是开发对局，参与过策略选择。每局仅一个席位使用 `M.v13SupplyTurn`，其余各自运行冻结的 V12.4。每张图轮换所有物理席位，平局记为未胜。这些数字仅描述经济候选单独驱动的结果。正式盲测在单独的地图范围评估完整模型。

The 330 development matches informed strategy selection. One seat runs `M.v13SupplyTurn` and each other seat runs frozen V12.4. Every physical seat on each map takes a turn as the challenger. Draws count as non-wins. The full policy receives separate blind evaluation.

| 场景 / Scenario | 胜局 / Games won |
| --- | --- |
| 双人领主，交易不限 / Open duel | 132/144 |
| 双人领主，每回合两次操作、一次交易 / Two actions, one trade | 31/48 |
| 双人领主，每回合一次操作、一次交易 / One action, one trade | 45/96 |
| 三方 / Three armies | 7/18 |
| 四方 / Four armies | 7/24 |

不限交易时优先发展交易所和矿井，积累可变现的物资。主攻手先配移动装备，以疾风露接近敌方领主，接战时改用连击、火晶石和锐眼药剂，保留物资争取云海号角追加攻击。单次操作限制会推迟风行香补给，矮人和海族在这种对局中特别弱。该候选最适合不限交易的双人领主战。

An exchange and mines fund a mobile ranged unit. Wind dew closes the gap, then flurry, a fire prism and keeneye tonic strengthen the volley. A sky horn can refresh the shooter. Tight town limits delay group refills, especially for the Forge and Tide armies. This controller is strongest in unrestricted leader duels.

## 复现 / Reproduction

在仓库根目录使用 PowerShell 运行以下命令。将 `--verify` 换成 `--write` 可重新生成相应文件。每个 JSONL 保存完整地图配置、挑战席位、资源使用统计、实战结果和动作流摘要，对应 JSON 保存脚本与候选策略的联合摘要、行数、胜局和数据摘要。双人第 0、1 批包含三种预算，第 2 至 5 批仅测试不限交易。

Run from the repository root in PowerShell. Replace `--verify` with `--write` to regenerate a block. JSONL records store map configuration, challenger seat, command statistics, outcome and action digest. JSON sidecars contain the sampler/controller digest, game and win counts and data digest. Duel blocks 0 and 1 cover all three budgets. Blocks 2 through 5 focus on unrestricted trade.

```powershell
node --test tests/mistvale-v13-economy.test.mjs
0..5 | ForEach-Object { node scripts/mistvale-v13-economy.mjs duel $_ 2 --verify }
node scripts/mistvale-v13-economy.mjs multi 0 2 --verify
```
