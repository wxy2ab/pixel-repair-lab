# 奋进时机研究版

桌面浏览器直接打开 [Mistvale-Tide-Trial.html](19a1922031823179edb6cd1ab0f78289b5f8e6497cffa527841450bb514b32ab/Mistvale-Tide-Trial.html)，在支持大地图 AI 的对局中手动选择超级 AI 托管下的「奋进时机研究版」。单文件约 50.4 MB，可断网运行。正式游戏和默认 AI 入口未改动。

## 何时介入

只有当前章节的胜利目标为领主战、城镇行动次数有限时才启用。第五回合开始观察，随后在第 6 至 18 回合每轮首次行动前重估各个敌方的意图。模型根据公开兵力、集结方向、地形通行及相邻回合的变化，估计未来五次行动期间的接战、进攻和主将风险。未见到敌方主将时可能以公开出生地作为方向参考，无法确认对方仍在当地。

每席每局只判断第一个符合条件的提前奋进机会。综合分达到 0.42 时先发一条奋进，随后从最新局面开始使用同一份 V13.12 席位记忆。低于门槛、没有机会或超出适用范围时，全部指令由 V13.12 决定。原版也可能主动使用奋进。综合分包含额外加减项，可能超过 1，不能解读为胜率。

页面使用已核验的 Grid 离线游戏外壳和原有公开视图保护。已完整移除 Grid 的执行脚本和参数。新脚本不调用 Grid 或 Hex 选路，仅复用六边形邻接计算。团队意图参数经 \`loadModel('teams')\` 验证后嵌入，9,902 字节，含参数的 \`tide.js\` 为 27,562 字节。独立宿主需要相同游戏引擎和 V13.12，加载脚本后调用 \`MistvaleTide.install(M)\`，由 \`M.v1313Turn\` 管理席位生命周期。

## 离线一致性

从已封存 SEARCH 原版回放按顺序选取四种情形，不按胜负筛选。以真实引擎验证到候选回合结束。前缀逐步比对原版存档，放行后的该回合逐步比对训练使用的冻结控制器。两张离线 Chromium 页面分别由引擎遮蔽地形和预先遮蔽地形，均完成 740 条候选席指令核对。命令、控制器启动次数和意图记录一致，数值最大误差为 0，外部网络请求为 0。

| 地图 / 席 | 场景 | 回合 | 分数 | 插入奋进 | 核对指令 |
| --- | --- | ---: | ---: | ---: | ---: |
| 7384 / 1 | 限次领主战，全雾 | 14 | 0.897653 | 1 | 156 |
| 7481 / 1 | 限次领主战，全雾 | 16 | 0.397230 | 0 | 287 |
| 7385 / 0 | 限次消灭战 | 18 | 1.022787 | 0 | 183 |
| 7427 / 3 | 不限次领主战 | 7 | 0.427839 | 0 | 114 |

后两行的分数只由验证器计算，用来确认即使分数高，研究版在适用范围外仍不介入。该检查仅验证部署一致性，未推断实战胜率。

[构建清单](19a1922031823179edb6cd1ab0f78289b5f8e6497cffa527841450bb514b32ab/manifest.json) · [浏览器回执](19a1922031823179edb6cd1ab0f78289b5f8e6497cffa527841450bb514b32ab/browser-52b0d3eabab2a7927917e1b88eba11b533508ff01b354684db017c704868569b.json)

## 复核

在仓库根目录执行以下命令。浏览器核对需要本地 Chromium 和已封存的 SEARCH 回放。首次构建可去掉 \`--verify\`，生成器只新建缺少的文件。

\`\`\`sh
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-tide-web.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs --test --test-isolation=none tests/mistvale-evolution-inlet-tide-web.test.mjs
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-tide-web-check.mjs --verify
\`\`\`
