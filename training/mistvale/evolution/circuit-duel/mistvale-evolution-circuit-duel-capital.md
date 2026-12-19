# 双人前推检验，第一次改动是否应该换建筑

**第 10–13 批 96 个双人席位中，候选赢 49 席，Shared 赢 42 席，原版赢 47 席。** 与 Shared 相比，48 张整图里有 8 张改善、1 张退化、39 张持平。与原版相比只多 2 胜，整图 4 张改善、2 张退化。证据支持保留这条规则继续检验，尚未替换任何默认策略。

## 先确定规则，再读取后续训练批次

[第 0–9 批历史](mistvale-evolution-circuit-duel.md) 的 240 席中，Shared 的首次实际修改有 58 次涉及建筑。按完整对局计，换掉原建筑的策略相对原版 7 得 15 失。按这一现象冻结两条规则。

- **主规则**在一整局里等待 Shared 第一次想改变原方案。如果这次要换建筑，就保留原选择，并让原版控制余下整局。如果第一次是其他修改，整局都继续使用 Shared。
- **窄规则**只在第一次改动为 `citadel → haven` 时回到原版。其他情形保留 Shared。
- 不额外设回合门槛。前推的 24 次建筑触发全部在第 2–4 轮。触发不等于禁止建造，原版仍会合法地建造、升级或招募。

[冻结计划](capital/219902ba266a280c62e4b8a7bc481bf784f5272ee372ba53037a8dfa9e08b9f6/plan.json) · [候选签名](capital/219902ba266a280c62e4b8a7bc481bf784f5272ee372ba53037a8dfa9e08b9f6/seal.json) · [历史统计](capital/219902ba266a280c62e4b8a7bc481bf784f5272ee372ba53037a8dfa9e08b9f6/summary.json) · [前推统计](capital/219902ba266a280c62e4b8a7bc481bf784f5272ee372ba53037a8dfa9e08b9f6/forward/c2624eb5b8b6f6538effb18a412bd7bfb818232ec5a2a4d225065639bba8a920/summary.json) · [逐席证据](capital/219902ba266a280c62e4b8a7bc481bf784f5272ee372ba53037a8dfa9e08b9f6/forward/c2624eb5b8b6f6538effb18a412bd7bfb818232ec5a2a4d225065639bba8a920/cases.json) · [在线复现](capital/219902ba266a280c62e4b8a7bc481bf784f5272ee372ba53037a8dfa9e08b9f6/forward/c2624eb5b8b6f6538effb18a412bd7bfb818232ec5a2a4d225065639bba8a920/repeated.json)

| 训练批 | 双人图 | 原版 | Shared | 主规则 | 窄规则 | 主规则触发 | 相对 Shared 增胜 / 失胜 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 12 | 12 | 12 | 12 | 12 | 5 | 1 / 1 |
| 11 | 12 | 11 | 9 | 11 | 10 | 6 | 2 / 0 |
| 12 | 12 | 12 | 11 | 13 | 12 | 6 | 3 / 1 |
| 13 | 12 | 12 | 10 | 13 | 13 | 7 | 3 / 0 |
| 总计 | 48 | 47 | 42 | 49 | 47 | 24 | 9 / 2 |

第 10、11 批读取已有训练记录。第 12、13 批用相同的 `routing-games` 环境、对手 v1312、原始战斗流和地图生成规则，在[独立目录](capital/219902ba266a280c62e4b8a7bc481bf784f5272ee372ba53037a8dfa9e08b9f6/matches/468d040d087a1eae2b4a8b384331f25d94c1d0c3debc172a10cc91ba3f98590f/summary.json)中仅补齐 48 个双人席位。前推图与先前 120 张训练图的地形哈希没有交叉。

主规则对 Shared 增加 7.29 个百分点。按图合并双方席位后预定双侧符号检验 p = 0.0391，只有 9 张图提供非平局信息。窄规则整图 6 好 1 差，p = 0.125。主规则对原版的整图检验 p = 0.6875。不能将同图两席视作两个独立地图样本。譬如第 12 批 456 图，主规则在 0 席失胜、1 席增胜，整图持平。

## 逐条确认能够在线复现

在每个席位创建一次 `driver(policy, 'capital')`，跨回合保留这一个函数。其在线决策仅读取原选择器给出的菜单下标、当前菜单类型和参与人数。窄规则另读菜单公开的建筑类型。任何标签、地图哈希、对手未来行动和整局结果都在选择器之外。

1. 对照两条原始记录的战斗随机流和地形。从原版菜单顺序重新计算 Shared 第一次提出非零改动的时点，核对此前的菜单、完整行动前缀和该菜单本身。
2. 对 24 次建筑修改逐一核对决定偏移和双方第一条实际不同的指令。逐菜单重放两条规则，保持跨回合记忆，确认整局选择和指令都可复用。
3. 将所有 24 个触发席用原生引擎和在线选择器重新走到终局，使用无编译加速、无额外排名缓存的独立进程。其中 19 席也触发窄规则，同步在相同现场菜单上核实两个选择器的每次返回。检查完整序列化菜单、动作哈希和终局。原生现场菜单中有部分未定义的空属性，按落盘时的 JSON 规则序列化后比较。
4. 可对照 [372 图 0 席](capital/219902ba266a280c62e4b8a7bc481bf784f5272ee372ba53037a8dfa9e08b9f6/forward/c2624eb5b8b6f6538effb18a412bd7bfb818232ec5a2a4d225065639bba8a920/10/online/372-0.json) 与 [384 图 1 席](capital/219902ba266a280c62e4b8a7bc481bf784f5272ee372ba53037a8dfa9e08b9f6/forward/c2624eb5b8b6f6538effb18a412bd7bfb818232ec5a2a4d225065639bba8a920/10/online/384-1.json)。两者均在第 3 轮想把 `citadel` 换成 `haven`，拒绝后前者转胜，后者转负。这条规则还会改变整局后续决策，不能把所有差异都归因于该建筑的单项收益。

## 复核命令

在仓库根目录运行，以下命令只校验既有数据。移除最后一条的 `--verify` 并使用 `--repeat` 时，仅对缺失在线回执的触发席重新运行，不覆盖旧回执。

```powershell
node tests/mistvale-evolution-circuit-duel-capital.test.mjs
node scripts/mistvale-evolution-circuit-duel-capital.mjs --verify
node scripts/mistvale-evolution-circuit-duel-capital-games.mjs --verify
node scripts/mistvale-evolution-circuit-duel-capital-check.mjs --verify
```
