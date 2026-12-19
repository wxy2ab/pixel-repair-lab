# Bourse 第 195 批离线试用版

这是**实验包**。没有更改正式游戏或默认 AI，执行一致性也不代表胜率提高。试用时用桌面浏览器直接打开产物目录中的 `Mistvale-Inlet-Bourse-195.html`，在 AI 列表中选择「限次策略试用版」。运行页面无需服务器、网络或 Node。

[打开离线试用页](./63a615de9e9a02c9a0e54ab23a9423c212d20cd2f71b746413d042944477db2f/Mistvale-Inlet-Bourse-195.html) · [查看来源和校验值](./63a615de9e9a02c9a0e54ab23a9423c212d20cd2f71b746413d042944477db2f/manifest.json)

## 断网实测

第 194 批的 72 个限次席位用第 195 批模型选路，63 席选商队，9 席继续走基准。公会权重只在城镇行动额度至少为 3 时有正分，而这些席位在首轮已选择商队。本批未观察到第 5 回合转公会。第二行实际走到第 5 回合，并再次选择基准。

| 地图/席位 | 规则 | Grid 路线 | 试用版路线 | 核验指令 |
| --- | --- | --- | --- | ---: |
| 6985/0 | 三方领主限次 | 公会 | 商队 | 558 |
| 6995/2 | 四方全歼限次 | 商队 | 首轮基准，第 5 回合基准 | 1,166 |
| 7011/0 | 双方领主限次 | 基准 | 商队 | 283 |
| 6992/0 | 四方领主限次 | 战线 | 商队 | 1,393 |
| 6987/0 | 双方全歼限次 | 商队 | 商队 | 597 |
| 6991/0 | 三方全歼限次 | 基准 | 商队 | 521 |
| 6986/0 | 四方全歼不限次 | 短突袭 | 第 5 回合短突袭，第 7 回合停追 | 457 |

[实测记录](./63a615de9e9a02c9a0e54ab23a9423c212d20cd2f71b746413d042944477db2f/browser-b33be2b5ec725f4c209b311625d0848dcdf13d709343837ac447bb337c9f3013.json)中，独立脚本和断网 Chromium 的两种布局各精确通过 4,975 条决策，没有舍入差异或外部请求。另有 35 条自动残军指令未计入决策数。不限次六组参数均与父包一致，完整对局抽查覆盖其中的四方全歼。

## 参数来源

- [Grid 第 187 批父包](../inlet-grid-web/452f475139db29fd8dcdbd18d954a2956363bbc40eb771108f02238349853a2b/manifest.json) 提供整个离线页面、浏览器内核、不限次六组参数、原选择器和 V13.12 后备。
- [Bourse 第 195 批训练计划](../inlet/bourse/22eb1966c30d6e0c917a59d0f7c2390be7baded9ccb71bcf0decadc4909a65f9/195/2dcfc2ea203f28ab816d1f46f2a2603da3430f72bd71040f19c7a02307cf6892/plan.json) 由第 194 批封存摘要连接。导出时仅提取 `model.player.groups` 的六组限次权重。页面不打包试探历史、对局结果或训练档案。
- `bourse.js` 保留原 Grid 脚本，再由 `MistvaleBourse.install(MV)` 就地更新控制器持有的 `MV.v1313Model.weights.campaign.grid.groups`。基础索引仍为 187，限次来源在 `manifest.json` 的 `limited` 字段。独立集成时须先加载父包所需的游戏引擎和 V13.12，安装一次后再创建驱动。

## 复核方式

在项目根目录用 PowerShell 执行以下命令。去掉 `--verify` 可从封存输入生成缺失产物，已存在的文件只做核对。

```powershell
$model = '2dcfc2ea203f28ab816d1f46f2a2603da3430f72bd71040f19c7a02307cf6892'
node --test --test-concurrency=1 tests/mistvale-evolution-inlet-bourse-web.test.mjs
node scripts/mistvale-evolution-inlet-bourse-web.mjs --model $model --verify
node scripts/mistvale-evolution-inlet-bourse-web-check.mjs --model $model --verify
```

验证脚本需要本地 Chromium、Chrome 或 Edge。它只用第 194 批已付训练局，先按可达路线选样，再核对相同前缀、已存原生回放和本席逐令决策。浏览器每次只接收当前观测和合法菜单。原生布局与未知区域中性化布局分别计数，`exact` 记录逐项精确一致，`matched` 另允许原 Grid 校验器确认的概率舍入误差。自动残军按引擎回放，不计为策略控制的指令。
