# 神射突击离线实验版

直接打开 [Mistvale-Refuge-Marksman.html](inlet-refuge-web/c640e41b8233eb804db2f6d674b4b0ea7c0753333a2ca6c80fc4fcebeb92f43a/Mistvale-Refuge-Marksman.html)。在支持大地图模型的战场选择「神射突击研究版」，使用「均衡」「辅助培养」和「自动」目标，开启托管。单文件大小为 50,420,959 字节，其中策略脚本为 17,528 字节。正式版本保持原样。

该实验固定使用 [marksman](../../../scripts/mistvale-evolution-inlet-refuge-counter.mjs)。在以击败主将为目标且没有城镇行动次数限制的地图，第 4 回合部署突击队，第 5、6 回合按即时视野和可支付的资源寻找攻击机会。其他回合和没有候选指令时由 V13.12 决策。程序保留每一席自己的行动记忆，重新核对可见目标、地形、物资与射程。包内没有在线策略选择器或对局存档。

## 断网复验

使用 Chromium 158.0.8127.108 的离线环境打开本地 HTML。核验脚本载入轮换席位的裁判，仅向页面传入初始配置和席位。裁判保留地图生成及战斗所需的随机状态，控制器看到的配置种子已清零。两个对手分别运行独立的 V13.12。浏览器从开局开始生成指令，原生存档只在 Node 中用于核对。

| SEARCH 468004，席位 0 | 核对结果 |
| --- | --- |
| 三席指令 | 258、87、210 共 555 条，逐条一致 |
| 神射突击指令 | 第 4、5、6 回合分别 2、45、49 条，共 96 条，事件和顺序一致 |
| 直接攻击 | 第 5 回合 6 号、第 6 回合 3 号先后攻击 7 号 |
| 终局 | 席位 0 第 11 回合胜，损失 1 个单位，所有席位终局字段一致 |
| 外部请求、页面错误 | 均为 0 |

这是一场已知胜局的执行一致性检查。原先三席均为 V13.12 时席位 0 落败，此次只验证固定策略能复现归档胜局。它没有衡量主动选策、新地图胜率或迷雾地图的实战表现。

[打包清单](inlet-refuge-web/c640e41b8233eb804db2f6d674b4b0ea7c0753333a2ca6c80fc4fcebeb92f43a/manifest.json) · [核对记录](inlet-refuge-web/c640e41b8233eb804db2f6d674b4b0ea7c0753333a2ca6c80fc4fcebeb92f43a/check-50b44863aad7ae321728a794f62b9dbc56194f65b9efea82b0f44d849284b513.json)

## 复现

在项目根目录运行。打包只需要本地模板和源码。浏览器核验还需要相应的已封档 SEARCH 数据和本地 Chromium。

```powershell
node scripts/mistvale-evolution-inlet-refuge-web.mjs --run
node scripts/mistvale-evolution-inlet-refuge-web-check.mjs --run
node --test tests/mistvale-evolution-inlet-refuge-web.test.mjs
```

将打包命令的 `--run` 改为 `--verify` 可只读核对现有产物。核验命令的 `--verify` 会重跑一整局，并核对同浏览器版本的原始记录。
