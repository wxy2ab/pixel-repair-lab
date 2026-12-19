# 王冠集火研究版

下载或直接打开[独立离线 HTML](./1ca4539ebb2dfe8dda32bc09a75fb6c06a22c4dc4c2467f532544c46eb2efbe2/Mistvale-Inlet-Crown.html)。进入采用领主胜利条件的随机战役，在「AI 托管」里打开「大地图指挥」，手动选择「王冠集火研究版」。可按界面说明使用「托管一回合」或「连续托管」。原游戏和此页默认选项保持不变。

## 决策范围

领主战每回合的第一条指令前，先看 V13.12 当前计划和可见敌将，再用原始 `driver('rush')` 检查能否提前集火。限次与开放城镇均适用。使用逐章自定义配置 `stages` 的战役和其他胜利条件沿用 V13.12。

- 估计击杀概率至少达到 60%，且首令确实改变时才可能介入。如果 V13.12 已提议攻击敌方主将，则保留原指令。
- 若计划涉及己方主将，预估损失风险超过 2.5% 时放弃。需要主将移动时，击杀概率须至少达到 90%。
- 每局最多启动一次。每条指令后重新读取公开局面及合法行动，重新计算走位和攻击。原控制器接回指挥时沿用其先前记忆。

[校验清单](./1ca4539ebb2dfe8dda32bc09a75fb6c06a22c4dc4c2467f532544c46eb2efbe2/manifest.json) 记录经过校验的原离线外壳、移除的旧策略、部署源码与文件摘要。新策略脚本 16,463 字节，整页 50,419,894 字节。`weights.json` 仅指定 `rush`，无新训练权重、地图答案或选招模型。

## 断网逐令复核

取已封存 [SEARCH 第 5 图回执](../inlet/crown-trial/e84b7c1830dc6ae6ca3934bbfc01985f867c7b0f49eeab9e80fd59fb5d82dfcc/map-5.json)，双人图 7335，限次城镇，无雾。两席各从初始状态独立重打。Chromium 离线页面只接收当前席位的公开局面和合法行动菜单，原生引擎运行 V13.12 对手并处理战斗。双方都自行生成每条指令。逐项核对原档的动作、时点、集火计划、介入指令、全局指令哈希和终局。[断网浏览器回执](./1ca4539ebb2dfe8dda32bc09a75fb6c06a22c4dc4c2467f532544c46eb2efbe2/browser-024c07e2f28e023c647c3c7ca11ee7ebcee376337645ca64c0b05048b4e9b099.json) 共核对 1,033 条指令，外部请求 0 次。

| 研究版席位 | 浏览器指令 | 对手指令 | 集火指令 | 同席原版 | 研究版 |
|---|---:|---:|---:|---|---|
| 0 | 123 | 73 | 6 | 第 30 回合败，损失 28 | 第 10 回合胜，损失 3 |
| 1 | 451 | 386 | 0 | 第 30 回合胜 | 全部 837 条指令与原版一致 |

席 0 第 10 回合，原版首令是单位 19 的 `bond`。研究版从第 179 条指令开始改用单位 5、6、13 依次移动与攻击。三击命中后，敌将生命从 48 依次降至 34、27、3。交还指挥后，V13.12 让单位 2 在第 196 条指令完成击杀。最初估算的 60.83% 是三次集火的击杀机会。这局获胜仍依赖后续的补刀。

该图已知有救回案例，验证用途是检查离线部署一致性。两个席位共用一张地图，没有覆盖战争迷雾，无法用来估计新图胜率。

另用全新的断网手机浏览器配置打开随机战役，核对「大地图指挥」初始关闭，手动点选研究版并执行「托管一回合」。研究版生成首回合全部 9 条指令，最后结束回合，次回合棋盘通过合法性检查。

## 复查命令

在项目根目录运行。去掉前两条命令的 `--verify` 可生成缺失的文件，已有文件只校验。

```powershell
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-crown-web.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-crown-web-check.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs --test tests/mistvale-evolution-inlet-crown-web.test.mjs
node --import ./scripts/mistvale-evolution-input-cache.mjs --test tests/mistvale-evolution-inlet-crown-web-ui.test.mjs
```
