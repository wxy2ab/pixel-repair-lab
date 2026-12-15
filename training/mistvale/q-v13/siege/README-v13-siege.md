# 多方领主战候选 / Multi-army commander option

在交易和城镇操作不限的领主战中，优先升级交易所、矿井、学院和风之庭院，为一名远程部队支付机动、训练和再行动费用。每次攻击后重新检查可见目标。转向下一支军队前预留足够物资，按威胁安排领主转移，经营地图还需满足胜利工程要求。

Open-market investment funds repeated ranged attacks. The controller updates its target after each strike, reserves supplies before switching fronts, moves the lord away from pressure and checks building and project requirements in city games.

四批开发对局共 48 张地图，轮换每个座位对战独立运行的 V12.4。三方获胜 31/72，四方获胜 42/96。全雾分别为 17/36、23/48。结果用于筛选候选策略，不能代替完整 V13 的独立测试。

All seats rotate against independent V12.4 players on 48 development maps. The candidate won 31/72 three-way and 42/96 four-way games, including 17/36 and 23/48 in full fog. These batches support option selection. Evaluate the full policy separately on fresh maps.

Each JSONL row records the exact config, challenger seat, economy counters, result and action digest. To verify the saved games from the repository root, use the commands below. Replace `--verify` with `--write` to regenerate a batch.

```powershell
node --test tests/mistvale-v13-siege.test.mjs
0..3 | ForEach-Object { node scripts/mistvale-v13-siege.mjs $_ 2 --verify }
```
