# Sentry 出击时机与城市工程离线实验版

[打开单文件 HTML](inlet-lance-sentry-web/ccaf0587015c9fd930520c31535f834d31fbe2e227861d390926aed8af8ac34c/Mistvale-Sentry.html) · [构建清单](inlet-lance-sentry-web/ccaf0587015c9fd930520c31535f834d31fbe2e227861d390926aed8af8ac34c/manifest.json) · [离线模型](inlet-lance-sentry-web/ccaf0587015c9fd930520c31535f834d31fbe2e227861d390926aed8af8ac34c/plan.json)

在“出击时机与工程研究版”中，双人城镇行动限次的击败领袖战会在开局选一次方案，若选用突击，第三回合再看一次出发时机。两种开局都可在敌方出局后接管城市工程。其他受支持规则沿用 V13.12。只新增实验包，正式 AI 保持原样。

## 断网实战

这四场来自已知的 SEARCH 对局，均用于训练或调试，**未进入独立评测**。每场只替换一个物理席位，对方固定 V13.12。表中的对照采用相同出发方案、未加工程收尾的走法。

| 训练图和席位 | 第一回合 | 第三回合 | 开始收尾 | 对照结果 | 新结果 | 本席损失 | 双方指令 |
| --- | --- | --- | --- | --- | --- | ---: | ---: |
| [8304 / 1](inlet-lance-sentry-web/ccaf0587015c9fd930520c31535f834d31fbe2e227861d390926aed8af8ac34c/check-b96f6503ca71b1ce717ba9d26f59b2f6856a65a5522e4967f35489b79288db1a.json) | arrow | column | 第 17 回合 | 第 24 回合胜 | 第 20 回合胜 | 1 | 256 |
| [8022 / 1](inlet-lance-sentry-web/ccaf0587015c9fd930520c31535f834d31fbe2e227861d390926aed8af8ac34c/check-6e448e00cd73ef1314af4161e3dde61fda270269657a6736b5587c316015cc30.json) | arrow | column | 未触发 | 第 17 回合胜 | 第 17 回合胜 | 0 | 188 |
| [7194 / 0](inlet-lance-sentry-web/ccaf0587015c9fd930520c31535f834d31fbe2e227861d390926aed8af8ac34c/check-7df60e935f736e4b902ec9f7179efb25a4a158480cd0792e4bbc2f4fbd8261ec.json) | arrow | arrow | 第 13 回合 | 第 42 回合超时 | 第 18 回合胜 | 0 | 137 |
| [7194 / 1](inlet-lance-sentry-web/ccaf0587015c9fd930520c31535f834d31fbe2e227861d390926aed8af8ac34c/check-df87befdcae2581c9ded6e662a392ea1f135c481351782a9492b669ff0e6410b.json) | base | 沿用原版 | 第 16 回合 | 第 31 回合胜 | 第 18 回合胜 | 6 | 391 |

8304 与 8022 始终用 `arrow` 分别会在第 23 和第 17 回合失利。原版 V13.12 在这两席分别为第 29 回合负、第 37 回合胜。因此改用 `column` 在两例里都救回了突击方案的失利，相对原版只新增一场胜利。8304 先走了与封存纵队一致的 247 条指令，再接管工程，购买 5 份和 3 份木材及 1 颗宝石，完成商路。7194 的另一席验证了保留原版作战也能从收尾受益。不能由这些特选对局推算新图胜率。

## 选招和收尾

- [开局模型](../../../scripts/mistvale-evolution-inlet-lance-sortie-fit.mjs) 来自 84 张图、168 条记录。此版本按己方种族选招，种族 5 用 `arrow`，其他用 `base`。压缩为 12 个评分后逐条核对开局选择。
- [第三回合决策](../../../scripts/mistvale-evolution-inlet-lance-sortie-timing.mjs) 使用 [through-378](inlet/lance-sortie-pace/c1990d36d266689a298cefca8a0f13d0ae56fa49ef728d6bacc39787e6bf212c/through-378.json) 的 31 项权重。己方该回合第一条指令前，用可见兵力、地形、威胁、行军时间和经济特征打分。严格高于 0.025 才换成 `column`。8304 和 8022 分别在全局第 28、26 条指令后得到 0.48626、0.21763，7194 的 0 号席在第 25 条后得到 −0.33167。三席选择与当时逐图更新的模型一致。
- 冻结模型已见过这些历史数据。重算全部 39 条出发决策时，有 8 条由原先的 `arrow` 改成 `column`，其中初训 6 条、试验 1 条、历史观察 1 条。这不能替代逐图训练期间先决策后更新的原始成绩。
- [工程收尾](../../../scripts/mistvale-evolution-inlet-lance-sortie-finish.mjs) 在有工程目标、建筑与各阶段前提齐备后按合法报价采购。雾中还要求亲眼看到普通攻击后敌将从可见位置消失，且场上无其他敌人。未目击的击杀可能错过触发。玩家从未读取裁判记录的出局回合。

## 模型与复查

| 内容 | SHA-256 |
| --- | --- |
| 开局模型 | `187bc2b017e5f0424700adbf812e61a8f886ce4917720e6f28b4da20cda7e375` |
| 出发时机 | `917c2b123ecce87f99419c296febedc800743ad266dac1c2d700e6ae43fe5345` |
| 合并离线参数 | `f9368f9f221ab2d1276e0b408250eff89f1f4bcbe89ffbe92b224e16af1c6d1f` |

[导出器](../../../scripts/mistvale-evolution-inlet-lance-sentry-web.mjs) 只装入 821 字节参数、执行器、视野保护和原游戏，整页 50,426,021 字节。策略没有地图标识、回放、训练样本或胜负标签。

[核验脚本](../../../scripts/mistvale-evolution-inlet-lance-sentry-web-check.mjs) 从开局分别运行原生完整模型和断网 Chromium 158.0.8127.108 中的压缩版。浏览器裁判只接收初始游戏配置和席号，交给决策器的视图清除种子，按己方视角遮蔽。逐条核对全部 972 条指令、选招时点、接管事件及终局，均一致。零修复、零外部请求、零页面错误。

在项目根目录运行 [5 项测试](../../../tests/mistvale-evolution-inlet-lance-sentry-web.test.mjs) 和四局实机复核。单独核对一局可在第二条命令后追加 `8304/1` 等席位。浏览器版本改变时用 `--run` 新存报告。

```powershell
node --import ./scripts/mistvale-evolution-input-cache.mjs --test tests/mistvale-evolution-inlet-lance-sentry-web.test.mjs
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-lance-sentry-web-check.mjs --verify
```

