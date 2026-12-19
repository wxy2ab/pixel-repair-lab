# 侦察选策离线实验版

直接打开 [Mistvale-Scout-Selector.html](inlet-scout-selector-web/23e867844e059edb4b152b2acdfb9049a9e412e4660ae75ecbd0ab51d2e22ccb/Mistvale-Scout-Selector.html)。在支持大地图模型的战场选择「侦察选策研究版」，采用「均衡」「辅助培养」和「自动」目标，开启托管。单文件为 50,436,002 字节。正式版本保持原样。

## 冻结范围与正式选策

本次只用 SEARCH 流水线 `scout-fit` 的 `closed-0` 至 `closed-85`。按源码的顺序先处理 468054、468018、468027，再依次处理 468000 至 468085 中的其余地图。86 张图中有 15 张满足击败主将且没有城镇行动次数限制的条件，共 46 个席位。每张有效地图加入拟合前，都先核对其历史赛前模型、选择、观测和整图记录。

对 2、3、4 人战场分别调用 [prepare(rows,n).policy](../../../scripts/mistvale-evolution-inlet-scout-learn.mjs)。三组均选择了 `seeded`。正式代码按人数比较候选规则在历史地图上的净收益，候选至少在两张同人数地图上达到要求且总收益超过门槛，才可能取代该默认规则。

三组完整策略各自包含 12 组、每组 33 个拟合系数，保存在 [policies.json](inlet-scout-selector-web/23e867844e059edb4b152b2acdfb9049a9e412e4660ae75ecbd0ab51d2e22ccb/policies.json)。当前正式分支没有使用这些系数，故页面只嵌入 [73 字节专家配置](inlet-scout-selector-web/23e867844e059edb4b152b2acdfb9049a9e412e4660ae75ecbd0ab51d2e22ccb/model.json) 和策略代码。将来某一人数正式启用 `learned` 时，导出程序会保留该人数的系数。离线页面运行时只做推理，不存训练地图、选招记录、搜索顺序或胜负标签。

## 实机逻辑

- 双人局第 4 回合保留 V13.12 行动，第 5 回合重新观测。如果看得见对方主将，在公开棋盘副本上分别检查三种突击方案能否接战、要付多少资源、第一击及后续攻击的收益和风险。没有合适的方案时可以继续 V13.12。
- 三人局在第 4 回合选择 `marksman`，四人局选择 `pair`。这是当前默认规则按人数分派的结果。它们会按实时局面重算移动、补给和攻击，但这一版不会在同人数的不同地图上根据特征改选另一种开局。缺少有效观测时按原逻辑等待或保留 V13.12。
- 预估时不掷战斗结果，也不提前取得占领、探索或拾取收益。第二击是假设交战双方仍存活时的预估。所有正式命令仍由实际规则执行。

## 核验

按当前冻结策略回算全部 46 个席位，10 席等待第 5 回合观测。精简前后各个观测时点的票选相同，编译后的策略也复现了全部实际决策路径。以下对局来自同一 SEARCH 前缀，用于核验执行一致性，不用于估算独立胜率。

原生引擎使用完整的 `prepare(rows,n).policy`，Chromium 158.0.8127.108 在断网环境使用精简策略。二者均从初始局面生成命令，其他席位各自运行 V13.12。浏览器核验器只传入裁判、初始配置、席位和是否在首次干预后停止的标志。策略观测、方案名称和动作均由页面自行计算。

| 地图 / 席位 | 范围 | 实际选择 | 全席命令 | 受控席命令 |
| --- | --- | --- | ---: | ---: |
| 468054 / 0，双人 | 完整对局 | 第 4 回合等待，第 5 回合选 v3 | 210 | 133 |
| 468004 / 0，三人 | 开局至首次策略干预 | 第 4 回合选 marksman | 166 | 55 |
| 468011 / 0，四人 | 开局至首次策略干预 | 第 4 回合选 pair | 254 | 64 |

双人局第 4 回合观测到三份早期预估，第 5 回合重新计算 v3、v4 和 v5 的预估。两端的观测内容、选招时点、29 条策略指令和终局一致。席位 0 第 7 回合获胜，损失 0 个单位。三人和四人局逐条核对至第一个策略动作执行完成，没有推断其后续胜负。三次检查均无外部请求或页面错误。

[拟合摘要](inlet-scout-selector-web/23e867844e059edb4b152b2acdfb9049a9e412e4660ae75ecbd0ab51d2e22ccb/receipt.json) · [打包清单](inlet-scout-selector-web/23e867844e059edb4b152b2acdfb9049a9e412e4660ae75ecbd0ab51d2e22ccb/manifest.json) · [浏览器核对记录](inlet-scout-selector-web/23e867844e059edb4b152b2acdfb9049a9e412e4660ae75ecbd0ab51d2e22ccb/check-990d59a8cb0550fccc360143bc2f4d9ccb48cb26688c541ead84444aac5c5659.json)

## 复现

```powershell
node scripts/mistvale-evolution-inlet-scout-selector-web.mjs --run
node scripts/mistvale-evolution-inlet-scout-selector-web-check.mjs --run
node --test tests/mistvale-evolution-inlet-scout-selector-web.test.mjs
```

第一条命令从封档重建并导出模型。第二条命令会重新拟合，再逐局运行原生和离线 Chromium 核验。将 `--run` 改为 `--verify` 可以只读核对现有产物，其中实机核验要求相同浏览器版本。
