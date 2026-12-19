# 雾河战记 · 双人突击离线实验

[打开离线试用页](8a870d19cdc059a903ceedc2751b1d0efad50ef30ba1ada2ae7259758c9df9d9/Mistvale-Harbor.html)　·　[独立策略脚本](8a870d19cdc059a903ceedc2751b1d0efad50ef30ba1ada2ae7259758c9df9d9/harbor.js)　·　[冻结权重](8a870d19cdc059a903ceedc2751b1d0efad50ef30ba1ada2ae7259758c9df9d9/weights.json)　·　[构建清单](8a870d19cdc059a903ceedc2751b1d0efad50ef30ba1ada2ae7259758c9df9d9/manifest.json)　·　[断网复核记录](8a870d19cdc059a903ceedc2751b1d0efad50ef30ba1ada2ae7259758c9df9d9/browser-a4a11cf7abe10bf21dd5696e4c5d8c27f452de2244774dfec65801cd116aacb1.json)

本机打开 HTML 即可。使用双人、领主胜利、城镇操作不限次的大地图，在自动行动面板打开「大地图指挥」，选择「双人突击实验」。前两回合可逐轮执行观察。首回合沿用原计划，第二回合起按当前视野分组前移，目标在第六轮发力。第三方参战、城镇限次等情况沿用原有分阶段部署和集火策略，两条路线都保留 Shared 后备和军令合法性检查。此页独立于正式游戏，未更新在用冠军。

- 完整页面 50,862,077 字节，内嵌游戏、引擎、意图参数和 Shared 分类器。运行时无需 Node、联网或旁边的 JSON 文件。
- 独立脚本 430,597 字节，内置三组意图树。宿主每方每局调用一次 `MistvaleHarbor.driver(M, ctx)`，每轮把当前视图传给返回函数，每次按棋盘最新状态调用 `turn.next(view)`。引擎、公开视图、真实合法移动、`ctx.notify` 与 Shared 的 `ctx.fallback` 由宿主提供。射击落点评估与号角补动检查使用修正后的视野规则。权重文件 395,652 字节，含意图和 Shared 参数，与开发复测冻结参数的摘要一致。
- 移动端界面测试在 390 × 844 断网 Chromium 上通过游戏菜单启用试验选项，实际执行两轮自动行动，第 1 轮无突击接管，第 2 轮实施分段前移，两次均通过游戏的棋盘有效性检查。

## 完整指令核验

从[首组开发图](../harbor-eval/panel-0/visible/a8943227072511957064246b2c260c81f16f8bf692d31d3522df19d414f4f1a5/summary.json)和[双人扩展组](../harbor-eval/duel/visible/f4dcec73d5e8536e7b86570c1e98ac61fd4ce56cadc6e7ec319e91d86236158a/summary.json)按雾况、是否启用、是否补动和视野修正有无改变行动选出 7 个席位。仅核验运行一致性，这些样例不增加胜率测试样本数。

| 图号/席位 | 规则 | 领主在场的己方指令 | 其中突击计划接管 |
| --- | --- | ---: | ---: |
| 525660/0 | 双人无雾 | 158 | 40 |
| 525660/1 | 双人无雾 | 119 | 31 |
| 525762/0 | 双人部分雾 | 189 | 33 |
| 525666/0 | 双人全雾 | 103 | 23 |
| 526071/1 | 双人全雾 | 161 | 63 |
| 525645/0 | 双人无雾，每轮限 1 次城镇操作 | 267 | 0 |
| 525652/0 | 三方无雾 | 128 | 0 |
| **合计** | | **1,125** | **190** |

原生控制器、无 Node 接口的脚本隔离环境、离线 Chromium 均与归档操作、接管通知和突击记录逐条一致。525762/0 的全局指令偏移 192、526071/1 的偏移 264 正是视野修正改变过决策的位置。浏览器外部网络请求为零。脚本比对不含领主阵亡后的残局接管。

验证时 Node 负责推进对局。浏览器仅接收当前公开观察。雾内未知地形用不可通行占位符遮蔽，城镇保留公开槽位编号。引擎给当前可行动单位的合法侦察路径包含坐标、移动成本及其经过格，也提供避开已知致命据点时的合法目标。浏览器不接收敌方行动或参考答案。测试工具曾误删通向雾区的合法格，另有一处复制配置导致原生路径菜单未生效。改为传递真实菜单并保留引擎对当前配置的关联后重跑，未改控制器或原有对局记录。

## 复核

在仓库根目录执行，不启用加速脚本。

```powershell
node scripts/mistvale-evolution-harbor-port.mjs --verify
node --test --test-concurrency=1 tests/mistvale-evolution-harbor-port.test.mjs tests/mistvale-evolution-harbor-port-ui.test.mjs
node scripts/mistvale-evolution-harbor-port-browser.mjs --verify
```
