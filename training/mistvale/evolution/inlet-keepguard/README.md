# 提前保将与连续反击

三张既有 SEARCH 难图各找到一条胜局。合计 35 次开发试验，30 条是相对既有记录和此前试验的新轨迹。每次都检查完整回放，三个胜局另行从首轮重算决策并核对哈希，无指令修复。这里针对已知失利局做开发，不能据此估计未见地图上的胜率。

| 地图与席位 | 同开局原结果 | 获胜方案 | 回合 | 损失 | 关键动作 |
|---|---|---|---:|---:|---|
| 7875 席 1 | 第 9 轮败 | sortie-1 | 9 | 2 | 领主远离突破口，机动部队连续补给突进 |
| 432006 席 1 | 第 8 轮败 | escort-1 | 17 | 5 | 护卫占据射线，结阵扛住四次攻击 |
| 7599 席 0 | 第 10 轮败 | stock-2 | 9 | 8 | 预留两瓶风行香，同轮使用后再由原 AI 完成最后一击 |

## 对照与观察

[主档案](./8b7242253357dd830e6f7f8c7ae017c28677053a8498127cd9a202194815e0c8/summary.json)包含已封存 transfer 的六个原始对照、首轮 18 次实战结果及双方攻击领主和使用风行香的时间。每图两种开局分别跑撤离、反击、护卫三种策略。三个胜局的开局参数都是 `{until:3,radius:3,hire:'defend'}`。每个方案都留存原始压缩包和单独记录，主批次在对应地图目录下。

**7875** 的原局在第 8 轮只见两名敌兵，下一轮敌方两次使用风行香，首次攻击便在同轮击败领主。新方案第 7 轮在常规动作结束后把领主从 (3,15) 迁至 (0,17)，第 8 轮动用两瓶库存。骑兵在 (29,8) 打掉敌将 22 点生命，下一轮再次攻击获胜。己方领主全局未受击。仅做撤离的同开局对照延至第 10 轮落败。

**432006** 的原局在第 7 轮可见的最近敌人仍有 20 格远。第 8 轮敌人连续使用三瓶风行香，三人围杀领主。撤离和反击尝试均未能熬过该轮。护卫方案第 6 轮将 15、16 号派至 (4,5)、(3,5)，第 6、7 轮结阵。第 8 轮敌人的四次攻击将领主生命由 46 降至 38、30、18、12。随后重整、撤离并反攻，第 17 轮获胜。护卫和结阵一同变化，不能单独归因于其中之一。

**7599** 的护卫方案可延长战斗至 30 轮，但仍在长期消耗后失败。第 7 轮起原 AI 会逐轮使用风行香，部队分散在两座桥上。[第一批追加实验](./8b7242253357dd830e6f7f8c7ae017c28677053a8498127cd9a202194815e0c8/bridge-efba564c043eb753fb41646f1a49dcdc20634e4daf88455ef2d2b304806056ff/summary.json)八次均败。发现单次补给判断在有库存时会停止补货，影响了出击时机。保留第一批记录，另做[九次储备实验](./8b7242253357dd830e6f7f8c7ae017c28677053a8498127cd9a202194815e0c8/bridge-efba564c043eb753fb41646f1a49dcdc20634e4daf88455ef2d2b304806056ff/stock-559abd462048/summary.json)。第 7 轮先留一瓶，第 8 轮库存仍有一瓶时再制作一瓶，交回原 AI 后同轮连续使用，两次补给后 19 号弓手将敌将从 56 打至 28。己方领主随后撤至 (32,9)。第 9 轮再用一瓶，法师和两名弓手合击将敌将从 33 打到 0。自行指定弓手或机动单位先过桥，以及等待三、四瓶的方案均未获胜。

## 调用和限制

- `scripts/mistvale-evolution-inlet-keepguard-policy.mjs` 导出 `keepguard(q,mode)`，可选 `escape`、`sortie`、`escort`。第 6 至 14 轮根据公开敌兵、假设的多次补给范围和己方领主可用移动重新判断。进攻未知位置时只以公开出生点为探索方向，最终出手必须有可见目标和合法攻击。
- 护卫版把预留单位的移动力在基础 AI 视图中临时置零，可能造成其他地图的补给可用性误判。跨图使用需要用原始实时局面复核物品合法性。当前封存脚本仅为这批开发验证保留，尚未接入发布。
- `scripts/mistvale-evolution-inlet-keepguard-reserve.mjs` 导出 `reserve(q,{depth:2,lead:'base'})`，以全图可见为前提。获胜版在攒足库存后交给原 AI 选择过桥路径，另在行动末处理领主撤离。此模块包含训练驱动依赖，尚未做浏览器封装。

## 串行复核

在仓库根目录运行。保留上游训练档案时，去掉各脚本的 `--verify` 可按下列顺序重建缺失记录。

```sh
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-keepguard-play.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-keepguard-bridge-play.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-keepguard-reserve.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs --test --test-isolation=none tests/mistvale-evolution-inlet-keepguard.test.mjs
```
