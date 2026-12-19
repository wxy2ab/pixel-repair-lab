# 四席接力实验离线训练补录

[固定快照](./97c8eacc07c0d8f4a03dbecea8e47a50c018a9ffc40f26253c8b6a4f83cb7964/summary.json) 只涉及 SEARCH 中按 pending-wave 第 17 页截面选取的四个席位，与新地形 24 席队列分开。保留 54 个历史来源，包括重复别名，去重后是 24 条败局。迁移实验 8 局和关闭集火的 2 局各添一条不同败迹。接力主试验 16 局仅增加 5 条不同轨迹，事后对照 3 局再添 3 条。合计 83 个来源，42 条轨迹，其中 40 负 2 胜。

| 席位 | 原有败迹 | 累计轨迹 | 胜迹 |
|---|---:|---:|---:|
| 432009/1 | 7 | 18 | 2 |
| 7599/0 | 7 | 10 | 0 |
| 7875/1 | 5 | 7 | 0 |
| 432006/1 | 5 | 7 | 0 |

432009/1 的 strict-1 与 charge-delegate 均在第 9 轮胜，损失分别为 6 和 7。两条都保留，严格改进只留前者在 frontier。补给前偏移 246 交回原 AI 会输，偏移 249 交回原 AI 会赢，在同一位置跳过奋进会输。三个对照来自已知胜局，只用于同局归因。其他三席仍未解。此组结果不能估计独立地图胜率。

[记录](./97c8eacc07c0d8f4a03dbecea8e47a50c018a9ffc40f26253c8b6a4f83cb7964/records.json) 内按席位及完整轨迹哈希去重。attempts 的 weight 仅首次出现为 1，hash 可关联 traces。replay.file 相对 training/mistvale/evolution，保留请求 key、物理席、原始标签和回执链接。control 对应比较对象的 link。diff.offset 是从 0 开始的全局指令位置。

[20 个公开局面](./97c8eacc07c0d8f4a03dbecea8e47a50c018a9ffc40f26253c8b6a4f83cb7964/signals.json) 可通过 frames.opening、entry、fork 的编号关联首个己方动作前、候选可接管的首回合、真实分歧发生前。重放时仅执行此前的存档指令，双方前缀必须完全相同。只用 x 作公开观测。是否分歧、历史哈希、计划来源、地图标识、获胜记录和事后选取的时机只供离线关联。同图同席必须在同一数据分组。

在仓库根目录核验。读取已存回执，不启动新对局。

```powershell
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-ground-relay-index.mjs --verify 97c8eacc07c0d8f4a03dbecea8e47a50c018a9ffc40f26253c8b6a4f83cb7964
node --import ./scripts/mistvale-evolution-input-cache.mjs --test --test-isolation=none tests/mistvale-evolution-inlet-ground-relay-index.test.mjs
```
