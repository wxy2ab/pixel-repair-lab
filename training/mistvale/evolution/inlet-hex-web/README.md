# 六边形棋盘策略离线试用版

桌面浏览器直接打开 [Mistvale-Hex-Trial.html](38eec3f2c1cfb95ced044c3528198889e40236fba48ddded9a7beeb51f21fcaa/Mistvale-Hex-Trial.html)。约 51.2 MB，单文件可断网运行。进入支持大地图 AI 的对局，在超级 AI 托管中手动选择「六边形棋盘策略试用版」。默认 AI、正式游戏与既有 Grid 文件均未改动。

## 适用范围

仅限次城镇的六个分组使用 Hex，开放城镇继续由 Grid 处理。试用版使用 [SEARCH 冻结模型](../inlet/hex-choice/23d10a38678fae0aa7282df851f340d6ac07de6f09c82cbc1ae1656e0b636ee5/hex.json) 选中的 hex12，两组网络各取两个成员的均值。commit 规则和 0.08 门槛已固定，决策不依赖旧采购模型，部署时省略了它。只使用当前公开视图中的[地形通道](../inlet-hex-plane/README.md)、角色关系与经济状态。

1. 首回合该席首次行动前选择 caravan、foundry 或等待。前两条走经营路线，当即交给原 Grid 的执行器。
2. 等待时先交给 V13.12 行动。仅保留第一回合经济信息，到第五回合该席首次行动前重新观察局面，决定雇佣英雄、招募部队或继续 V13.12。中途接管、跳过第五回合或缺少必要观察时沿用 V13.12。
3. 原引擎负责各席位记忆、章节切换和合法行动检查。单独嵌入等价环境时可加载同目录的 `hex.js`，调用 `MistvaleHex.install(M)`，使用 `M.v1313Turn`。也可以每局每席创建 `const begin=MistvaleHex.driver(M)`，每轮调用 `const turn=begin(v)`，每步用最新公开视图调用 `turn.next(v)`。

## 回放结果

SEARCH 第 205 至 210 批共 144 图、432 席。与 V13.12 各胜 139 席，挽回 31 席、丢失 31 席，超时从 16 席增加到 28 席。结果取自已归档的同席分支，尚未证明新图胜率提升。

| 选择 | 席数 | 决策回合 | 首次改变原版指令的回合与席数 |
| --- | ---: | ---: | --- |
| caravan | 138 | 1 | 第 1 回合 132，第 3 回合 1，第 5 回合 1，全程相同 4 |
| foundry | 69 | 1 | 第 1 回合 64，第 2 回合 1，全程相同 4 |
| guild | 23 | 5 | 第 5 回合 23 |
| line | 18 | 5 | 第 5 回合 18 |
| base | 184 | 5 | 全程相同 184 |

隔离 VM 和离线 Chromium 各自核对了 432 次开局选择和 225 次第五回合选择。五条路线各取一条短回放，干预路线要求实际分叉，选样不看胜负。浏览器分别使用引擎地形经保护层遮挡和预先遮挡地形，逐条核对候选席动作、选路及执行记录，每端 960 条指令均一致，未观察到外部请求。测试没有启动新对局。

[构建清单](38eec3f2c1cfb95ced044c3528198889e40236fba48ddded9a7beeb51f21fcaa/manifest.json) · [逐席分叉](38eec3f2c1cfb95ced044c3528198889e40236fba48ddded9a7beeb51f21fcaa/branches-f43266c6d854318d3af66c57a9c352fe740f1bc6dc191d536ff7892885169218.json) · [浏览器回执](38eec3f2c1cfb95ced044c3528198889e40236fba48ddded9a7beeb51f21fcaa/browser-a9ff2fa011e867f0417a7967185b59bb88a278964e0b540cd10267b188a03777.json)

## 复核

在仓库根目录执行以下命令。完整浏览器复核需要本地 Chromium 和既有 SEARCH 归档。首次生成副本时去掉相应命令的 `--verify`，已有文件逐字节核对，不会覆盖。

```sh
node scripts/mistvale-evolution-inlet-hex-web.mjs --verify
node --test --test-isolation=none tests/mistvale-evolution-inlet-hex-web.test.mjs
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-hex-web-check.mjs --verify
```
