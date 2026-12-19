# Inlet Ray 公开视野修正实验

[下载单文件离线版](cf7b0dc87be5997eb71fc23df44f38fd7f08ffbea0e7d9c74ef3254a054fa31e/Mistvale-Inlet-Ray.html)。在浏览器打开后，进入托管，打开大地图选项，选择“突袭与调度·视野修正实验”。[构建清单](cf7b0dc87be5997eb71fc23df44f38fd7f08ffbea0e7d9c74ef3254a054fa31e/manifest.json)中的 HTML 大小为 50,510,969 字节，策略脚本为 107,530 字节。仅供实验，正式游戏和旧包保留原样。

## 规则与边界

- 保留第 174 批击杀后调度模型和四方不限次全歼突袭。突袭在第 5、6 回合尝试，其他时间交给 V13.12。领主局的击杀后调度只用于三、四方不限次局。限次局由 V13.12 控制。
- 每次作决定时，在原有公开视野上加装 [coverSight](../../../../scripts/mistvale-evolution-inlet-sight.mjs)。远程射线只走已知地形，未知格在射线检查中视为山地。引擎能找到一条已知通路时仍可射击。近邻不受影响。每条指令前重新取当前可见面，退出或发生异常时恢复引擎函数。
- 主入口、突袭条件和击杀调度入口按当前章节规则选择。断网测试覆盖根配置三方领主转四方全歼，以及四方全歼转三方、领主、限次。仍有一项兼容边界。旧领主开局模块 [force](../../../../scripts/mistvale-evolution-estuary-force.mjs#L19)、[contact](../../../../scripts/mistvale-evolution-estuary-contact.mjs#L38) 和 [scout](../../../../scripts/mistvale-evolution-estuary-scout.mjs#L69) 内部读取根胜利规则。根配置为全歼而本章改为领主时，部分开局动作可能回退 V13.12。下表训练局都是单章。
- 旧包验证与胜率不能直接移用。新包只在四张指定训练图检查实现一致性。该样本不足以推断胜率、全规则正确性或对人类玩家的强度。

## 新规则下的独立核对

从[训练计划](cf7b0dc87be5997eb71fc23df44f38fd7f08ffbea0e7d9c74ef3254a054fa31e/training/e5ab39ef75f37c000cbd4306190cc3dc49e1158740eda35a8932bdcbeefcde9e/plan.json)读取地图、席位和规则，四局所有席位均启用相同观察器，其他席位均为 V13.12。原生参考从头开局，保留胜负和逐令记录。四局共 8,522 条全桌指令，未发生修补。独立脚本和断网 Chromium 两页分别复核候选席主将存活时的 1,292 条指令。主将阵亡后的 25 条残部指令由引擎执行，已计入整局回放。

| 批次 | 地图 / 席位（从 0 起） | 本席走法 | 本席核对指令 | 本席受阻查询 / 全桌受阻查询 |
| --- | --- | --- | ---: | ---: |
| 141 | 5108 / 0 | 四方全歼突袭 | 433 | 0 / 21 |
| 151 | 5443 / 0 | 第 7 回合选择 chase | 130 | 0 / 0 |
| 152 | 5500 / 1 | 第 8 回合选择 wheel | 239 | 0 / 0 |
| 184 | 6625 / 2 | 三方限次全歼，V13.12 | 490 | 3 / 74 |

受阻次数按查询计数，同一次决策可多次查询同一目标。6625 / 2 本席在第 18 回合拦截一次、第 20 回合拦截两次，均是 `inReach` 查询，独立脚本和原生参考逐项相同。这次使用同图同席的离线默认走法。原训练报错的 caravan 走法未进入本包。

[原生参考汇总](cf7b0dc87be5997eb71fc23df44f38fd7f08ffbea0e7d9c74ef3254a054fa31e/training/e5ab39ef75f37c000cbd4306190cc3dc49e1158740eda35a8932bdcbeefcde9e/summary.json) · [原始回放](cf7b0dc87be5997eb71fc23df44f38fd7f08ffbea0e7d9c74ef3254a054fa31e/training/e5ab39ef75f37c000cbd4306190cc3dc49e1158740eda35a8932bdcbeefcde9e/games/) · [浏览器逐令核对结果](cf7b0dc87be5997eb71fc23df44f38fd7f08ffbea0e7d9c74ef3254a054fa31e/browser-ad1bdb96d18a4c21c47dc8e73568ba15a517d09d4dc358063c017fb254df83fb.json)

两页分别提供真实地形和未知格清空的地形，经同一观察器交给策略，各 1,292 条动作与分支全部一致，外网请求为 0。两页各 1,291 条记录逐字段相等。唯一差异都在 5443 / 0 第 6 回合、全桌偏移 253 的命中概率，原生为 0.21222851842436655，浏览器为 0.21222851842436657。测试只允许防守记录的命中和死亡概率有不超过 `Number.EPSILON` 的偏差，动作不做容差处理。

另用真实引擎射线和合成棋盘检查未知中间格下的 `inReach`、`preview`、`targets`，验证探明空地后放行、山地仍遮挡、无雾和相邻目标正常、抛错后解除屏蔽。断网手机页面也通过实际托管菜单走完首回合，共 31 条指令。

## 复核命令

在仓库根目录依次运行。浏览器核对会重放归档并逐令执行候选，使用本地 Chromium。

```powershell
node --v8-pool-size=1 scripts/mistvale-evolution-inlet-ray.mjs --verify
node --v8-pool-size=1 scripts/mistvale-evolution-inlet-ray-games.mjs --verify
node --v8-pool-size=1 scripts/mistvale-evolution-inlet-ray-browser.mjs --verify
node --v8-pool-size=1 --test --test-concurrency=1 tests/mistvale-evolution-inlet-ray.test.mjs
```
