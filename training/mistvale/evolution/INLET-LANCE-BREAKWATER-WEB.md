# 前排屏护与远程集火离线实验版

[打开单文件 HTML](inlet-lance-breakwater-web/c28dd8369fdf6e5f4f7b3382a7c810f052cc1d1387b119bbe32ad2791a68ead7/Mistvale-Breakwater.html) · [构建清单](inlet-lance-breakwater-web/c28dd8369fdf6e5f4f7b3382a7c810f052cc1d1387b119bbe32ad2791a68ead7/manifest.json) · [断网 Chromium 核对记录](inlet-lance-breakwater-web/c28dd8369fdf6e5f4f7b3382a7c810f052cc1d1387b119bbe32ad2791a68ead7/check-ca08b18e3a26eaebbfe01435b6e8be0004ae7ddc094c43dc0a94605712e0b66d.json)

SEARCH 三方图 7534 的 1 号席在先前的 base、guild、line、caravan、foundry 五种开局试验中都没赢。此次保留该席已选中的 V13.12 经济方案 base，在城镇限次局启用固定策略 `screen`，其余两席继续使用原版 V13.12。原生引擎和断网 Chromium 分别从开局重算，全部 1,605 条指令、6 次干预事件、终局都与封存胜局一致。

| 1 号席配置 | 获胜席位 | 回合数 | 本席损失 | 全局指令 |
| --- | ---: | ---: | ---: | ---: |
| 原经济方案 base | 0 | 24 | 16 | 1,216 |
| base 加 screen | 1 | 32 | 24 | 1,605 |

这局的关键差别落在远程攻击顺序上。第 13 回合，57 号单位和 21 号单位先后攻击 35 号目标。第一次接管的指令与原版相同，第二次才开始分歧，此前 414 条相同。第 14 回合两名射手攻击 5 号目标，第 15 回合再执行两次远程攻击。6 次干预均没有移动盾兵。这个例子支持复现候选策略，无法单独证明胜利来自地形、前排掩护或某一次射击。对局选自已知翻胜样本，不能据此估计独立胜率。

## 使用范围

[战术模块](../../../scripts/mistvale-evolution-inlet-lance-breakwater-guard.mjs) 从第 6 回合到第 40 回合最多介入 3 个回合，每回合最多 3 条指令。优先检查有方向的物理远射掩护，随后根据公开视野、地形、当前兵种配合与引擎反击预估安排射击。每次按当前状态重算。没有可取的行动时继续执行原控制器。

[导出器](../../../scripts/mistvale-evolution-inlet-lance-breakwater-web.mjs) 复用 V13.12 页面、视野保护、指令校验和独立记忆。页面采用固定的经济底座和战术组合，没有训练数据、特定地图的部署表、实战指令或结果。独立的 `alarm` 撤位预警策略和其他开局选择器均未接入此页。文件大小为 50,418,211 字节，不替换正式 AI。

## 复查

[核验脚本](../../../scripts/mistvale-evolution-inlet-lance-breakwater-web-check.mjs) 校验封存的第 8 号试验、原经济方案和历史指令后，重新执行原生对战。浏览器端只给裁判初始配置和受控席号。Chromium 158.0.8127.108 在断网状态产生的三席指令数依次为 619、549、437。零指令修复、零页面错误、零外部请求。完整指令摘要为 `820887f0bc8d1776d4e6cdebb66eb9b2b224783f16166f5ffdf49685d96a4027`。

```
node --import ./scripts/mistvale-evolution-input-cache.mjs --test tests/mistvale-evolution-inlet-lance-breakwater-web.test.mjs
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-lance-breakwater-web-check.mjs --verify
```

浏览器版本更新会改变核验记录的摘要。使用 `--run` 可保留原记录并生成包含新版本号的报告。
