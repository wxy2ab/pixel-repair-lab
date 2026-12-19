# 《雾河战记》双人主将诊断版

[离线运行](Mistvale-Jetty-Duel.html) · [打包清单](manifest.json) · [原生命令复核](vm-51cec4ab61df478fa5bcd211363f0fd8603f5757d3f26b99368e48a6013290eb.json) · [Chromium 断网验证](browser-d1022d670aed5d72240a99ed4fd2d31340b86a3c8ba52f97a0ea99f424c64604.json)

本版用五个旧 SEARCH 败局调整了策略分支。这五局只用于检查打包程序能否复现开发时的行为，不能证明新地图胜率或泛化能力。正式游戏和默认 AI 未变。

直接用浏览器打开 HTML，进入单图远征并打开「托管」。手动启用大地图模型，选择「双人主将诊断版」，再点「托管一回合」。托管会保存游戏。

| 规则 | 采用的路线 |
| --- | --- |
| 双人主将，无雾 | refuge，储备补给、保护主将，按抵达时间组织攻势 |
| 双人主将，有雾 | west，侧翼行军，侦察到主将后按能赶到的队伍决定出击 |
| 其他规则 | base，沿用 V13.12 |

离线页内已含执行代码，不需要单独下载 JS。打包器使用本地 esbuild 和已签名的旧页面外壳，替换了原有选策代码及模型参数。浏览器不加载训练回放或对局结果。

- 18 种人数、目标和雾区组合的分支与原生一致。用独立 VM 逐令核对五条存档的被测方行动，7608、7779 分别 85、93 条，7818、7875、8301 分别 108、66、84 条，共 436 条全部相同。
- 实际 Chromium 断网运行普通远征，通过托管菜单选择诊断版。双人主将部分雾、三方主将、四方主将、双人主将无雾、双人歼灭五种情形首轮分别执行 9、26、34、9、8 条指令，均合法进入下一回合，共 86 条，未发出外部请求。

在项目根目录复验，第三条需要与出具收据时相同的 Chromium 版本。

    node scripts/mistvale-evolution-inlet-jetty-web.mjs --verify
    node scripts/mistvale-evolution-inlet-jetty-web-check.mjs --verify
    node scripts/mistvale-evolution-inlet-jetty-web-browser.mjs --verify

换浏览器版本时可将第三条的 --verify 改为 --run，以新增独立收据的方式保留本次记录。
