# 集火时机研究版

打开[独立离线页面](./45a86ddebe1973fa9366ed32fa68b487baafb91e750186708acfb7cb610a7d5c/Mistvale-Inlet-CrownGate.html)，进入采用领主胜利条件的随机战役。在「AI 托管」中打开「大地图指挥」，手动选择「集火时机研究版」，再选「托管一回合」或「连续托管」。保留默认入口和原版 AI。

## 首次集火的选择

每个席位保留 V13.12 的独立记忆。在一局中首次出现符合 `rush` 条件的回合首令时，用当前公开棋盘估计「保留原版行动，本回合内击杀该敌将的概率」。只有预计集火击杀概率比这个估计高出 **超过 4 个百分点**，才让 `rush` 接手本轮集火。否决后执行原版已提出的指令，余下整局沿用原版。放行后每条集火指令都根据最新可见局面重算，结束后交还原版。适用 2、3、4 方、限次和开放城镇领主战。逐章自定义配置和其他胜利条件保留原版。

[打包清单](./45a86ddebe1973fa9366ed32fa68b487baafb91e750186708acfb7cb610a7d5c/manifest.json) 绑定 [SEARCH 第 184–204 批训练计划](../inlet/crown-forecast/5a2cf7c4053724621ac277e734850dfb1f886b4875a58b56cb1f29420ecf82d2/plan.json) 及 2、3、4 方各自的第 205 批前冻结凭据。每个人数只加载 `model-205.context`，各含 24 项系数及归一化参数。三组[权重](./45a86ddebe1973fa9366ed32fa68b487baafb91e750186708acfb7cb610a7d5c/weights.json)合并摘要为 `7def2b0af0da5fe3d256318b9d08c67d99a9e266863df366a2ad9ce152adfa64`。策略脚本 23,950 字节，整页 50,427,389 字节。未打包训练记录、地图答案或其他候选策略。

## 浏览器验证

[离线回执](./45a86ddebe1973fa9366ed32fa68b487baafb91e750186708acfb7cb610a7d5c/browser-22c382902fbd7b569e1e8b52f85ec55b86d4e64a4dca28fe0709be748ea5dfb9.json) 使用已封存的 crown-guard 第 1–39 图，按固定链尾复核。19 个公开机会中，双人放行 12/13，三方 2/2，四方 3/4。各组所有裁决与原生记录一致，预测值容差为 1e-14。另选有原生完整门控记录的两席，用断网 Chromium 的真实页面决策，原生引擎重算对手与战斗。页面仅接收当下公开视图和合法行动菜单，所有指令、介入时机、分支、终局均严格匹配，外部请求为零。

| 图与席 | 条件 | 集火 / 保留估计 | 实际选择 | 浏览器 / 对手指令 | 结果 |
|---|---|---|---|---|---|
| 7335 席 0 | 无雾，第 10 回合 | 60.83% / 43.44% | 放行，6 条集火指令 | 123 / 73 | 三击后敌将余 3 点生命，原版接手补刀。第 10 回合胜，损失 3。原版第 30 回合败，损失 28 |
| 7320 席 1 | 部分雾，第 13 回合 | 64.66% / 64.17% | 否决，0 条集火指令 | 273 / 227 | 与原版 500 条指令完全相同。第 14 回合胜，损失 11。[原档立即集火](../inlet/crown-guard/2b03bbcc02c22c8cb68a5978afc0ab8415d9c29dcd4bffc2b3691bda4fa33379/rows-2.json)第 13 回合胜，损失 10 |

否决示例表明该门槛也会错过提速减损的机会。两局均为双人训练图，三、四方仅验证了公开特征到裁决的一致性，未据此推断新图胜率。另在断网手机视口确认默认关闭大地图指挥，手动切换研究版后，首回合实际托管 9 条指令并通过次回合棋盘合法性检查。

## 复查

项目根目录依次执行。去掉前两条命令的 `--verify` 可生成缺失的输出，已有文件只校验。

```powershell
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-crown-gate-web.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-crown-gate-web-check.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs --test tests/mistvale-evolution-inlet-crown-gate-web.test.mjs
node --import ./scripts/mistvale-evolution-input-cache.mjs --test tests/mistvale-evolution-inlet-crown-gate-web-ui.test.mjs
```
