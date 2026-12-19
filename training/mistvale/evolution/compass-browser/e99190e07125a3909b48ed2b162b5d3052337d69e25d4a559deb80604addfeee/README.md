# 后援行军实验版

- [单机页面](Mistvale-Compass.html)
- [多人页面](Mistvale-Compass-FFA.html)
- [版本摘要](compass-portable.json) · [断网验收](browser-21ca762e7364439e8ae52d3dcfb9f43fd4543a27c065a06f7152134bab7bcb39.json) · [实验报告](../../COMPASS.md)

打开对应的 HTML 文件即可离线运行。页面内的策略标记为「后援行军实验」。这是第 11 批封存的独立实验版本，包含早期意图判断、按职责部署、接战行动和后期增援选择。训练档案、离线搜索器以及之后试验的动态会合点均未嵌入。正式游戏的默认 AI 保持原样。

两个页面分别用断网 Chromium 跑过六个席位，来自五张训练图。每页与 Node 和训练记录比对 3,079 条指令。三席无雾，核对指定回合内该玩家的 2,895 条指令。三席有迷雾，只核对交回 Shared 前的 184 条策略指令。两次验收结果一致，不能据此保证所有迷雾局整局相同。冻结模型覆盖维持原令、无机会、就近增援和分路。侧翼会合另外用强制选择的试验规则核对，本次冻结模型未在验收席位上选用。

在仓库根目录复验

```powershell
node scripts/mistvale-evolution-compass-export.mjs --verify
node scripts/mistvale-evolution-compass-browser.mjs --verify
```
