# 出击选招离线实验版

[打开单文件 HTML](inlet-lance-sortie-web/0f3b2dbe038e70d251c0b5e7f45266f352edfc78d36ff9f52ca57ef825a97bff/Mistvale-Sortie.html) · [构建清单](inlet-lance-sortie-web/0f3b2dbe038e70d251c0b5e7f45266f352edfc78d36ff9f52ca57ef825a97bff/manifest.json) · [模型评分](inlet-lance-sortie-web/0f3b2dbe038e70d251c0b5e7f45266f352edfc78d36ff9f52ca57ef825a97bff/plan.json)

在已封存的 SEARCH 双人图 7674，选择器为 1 号席自动选用 `arrow`，第 8 回合零损失获胜。同席原版 V13.12 在第 25 回合落败，损失 31。选择器放在另一席时自动保留 `base`，双方沿用 V13.12。这张图的地形未进入拟合用的 84 张图，选它的目的在于复核已知结果。两局只能说明执行器能复现这两种选择，不能据此估计独立胜率。

| 浏览器受控席 | 自动选择 | 获胜席 | 终局回合 | 全局指令 | 其中由冲刺策略发出 |
| --- | --- | ---: | ---: | ---: | ---: |
| [1 号席](inlet-lance-sortie-web/0f3b2dbe038e70d251c0b5e7f45266f352edfc78d36ff9f52ca57ef825a97bff/check-81179a8d20b997165ff6da6573b24018fba69e0c016340cfff16de50899d3a48.json) | arrow | 1 | 8 | 130 | 83 |
| [0 号席](inlet-lance-sortie-web/0f3b2dbe038e70d251c0b5e7f45266f352edfc78d36ff9f52ca57ef825a97bff/check-ea6541ef2366a63c6380fbc4f804714a059ff1773f2d0e4cacf1d329e9cd8952.json) | base | 0 | 25 | 773 | 0 |

## 离线执行范围

在页面中选用“出击选招研究版”。只在城镇行动次数受限的双人击败领袖战里，根据首回合己方公开信息选一次方案。其余支持场景沿用 V13.12。复查时每局只替换一席，对手始终使用 V13.12，双方的决策记忆分开。正式版本保持原样。

[冻结模型](../../../scripts/mistvale-evolution-inlet-lance-sortie-fit.mjs) 的摘要是 `187bc2b017e5f0424700adbf812e61a8f886ce4917720e6f28b4da20cda7e375`。本次冻结时自动生效的是 `faction` 评分，在双人局仅按本方种族分组，同种族内不会再按地形、敌情或先后手细分。这限制了开局选择器的适应能力。

[导出器](../../../scripts/mistvale-evolution-inlet-lance-sortie-web.mjs) 用[原评分器](../../../scripts/mistvale-evolution-inlet-lance-sortie-pick.mjs) 计算 6 种族各自的 `arrow` 与 `column` 分数。支持权重不足 4 的分数置零，候选必须严格超过原方案的零分，正分相同优先 `arrow`。压缩前后全部 168 条训练记录的选招相同。种族 0 至 4 选 `base`，种族 5 选 `arrow`。构建时确认 6 组都没有选中 `column`，因而仅打包[冲刺控制器](../../../scripts/mistvale-evolution-inlet-ferry-economy-sprint.mjs)的 `arrow` 参数。以后若换用其他评分方式或选中 `column`，当前导出器会拒绝该模型。

12 个评分占 259 字节，加入控制器和视野保护的脚本共 16,043 字节。包含画面、规则和 V13.12 的整页共 50,419,476 字节。页面未嵌入训练样本、搜索记录、目标地图、实战命令或结局。

## 核验方式

[核验脚本](../../../scripts/mistvale-evolution-inlet-lance-sortie-web-check.mjs) 检查 SEARCH 上游封存记录、任务及两席原始对局，再让原生玩家独立计算开局视图和方案、走完全局。Chromium 158.0.8127.108 断网打开本地 HTML，裁判只接收初始配置和受控席位。玩家通过带视野保护的入口读取已清除种子的当前局面。浏览器、原生与封存三者的全局指令、控制事件和终局一致。两次均无指令修复、外部请求或页面错误。

[4 项测试](../../../tests/mistvale-evolution-inlet-lance-sortie-web.test.mjs) 覆盖选招、场景限制、局内固定选择和离线包重建。在项目根目录依次执行以下命令。更换浏览器版本后使用 `--run` 可保留旧报告并生成新报告。

```
node --import ./scripts/mistvale-evolution-input-cache.mjs --test tests/mistvale-evolution-inlet-lance-sortie-web.test.mjs
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-lance-sortie-web-check.mjs --verify 1
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-lance-sortie-web-check.mjs --verify 0
```

