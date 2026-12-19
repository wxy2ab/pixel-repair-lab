# 预备队实验版

双击 [Mistvale-Frontier.html](Mistvale-Frontier.html)，选择「预备队实验」。普通战役保持原规则，遇到多人评测视图才会安装多人英雄属性适配。[Mistvale-Frontier-FFA.html](Mistvale-Frontier-FFA.html) 为评测入口，预先安装相同适配，仍需评测程序提供多人地图与按席位轮转的公开视图。两个页面均不改变正式发布版。

下表是断网 Chromium 逐条对照 Node 封存指令的样本。使用开发图第一席的公开无雾视图。完整轨迹只在 Node 端用于重建局面，页面收到地图和当前视图，对手资源及指令点均已遮蔽。

| 开发图 | 核对到 | 每页己方指令 | 改令次数 | 观察 |
| --- | ---: | ---: | ---: | --- |
| 1118 | 第 8 轮 | 54 | 0 | 领主模式不限制部署 |
| 1124 | 第 19 轮 | 89 | 1 | 第 18 轮 6 号单位从原定 (9,27) 改去 (6,28) |
| 1163 | 第 12 轮 | 110 | 4 | 第 7 至 10 轮连续更改，继续核对到限制期结束后的回合 |

两页核对的是同样 253 条指令。所有改令均同步核查原动作、实际动作、角色与公开特征。样本只能验证上述前缀执行一致，不代表完整胜率或有雾场景也经过相同覆盖。

[导出摘要](frontier-portable.json) · [逐页校验记录](browser-94d791de681ac0c94aed8cf302909c5bc0ebed912947f716c2cf5641da0a595f.json)

在项目根目录依次复核。第二条只校验导出文件，第三条重新启动断网的本地浏览器校验。

```powershell
node --test --test-concurrency=1 tests/mistvale-evolution-frontier-export.test.mjs
node scripts/mistvale-evolution-frontier-export.mjs --verify
node scripts/mistvale-evolution-frontier-browser.mjs --verify
```
