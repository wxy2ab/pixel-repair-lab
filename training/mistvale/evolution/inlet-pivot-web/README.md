# 第五回合调配离线试用版

在桌面浏览器打开[单文件 HTML](bfd102201981de26336116bb4d3d0d2f84ec0d9d6016146f4fb1b9c6e027bd6e/Mistvale-Inlet-Pivot.html)，进入支持大地图 AI 的对局，在超级 AI 托管的模型列表里手动选择「第五回合调配试用版」（Turn five draft trial）。只需这一份 HTML，断网可用。试用版不更改正式游戏，也不自动启用。

## 在哪些局面决策

- 城镇操作限次的图，第一回合可以选择市场升级优先（caravan）、市场加采石场（foundry），或先按 V13.12 正常走。如果先走原版，第五回合首次行动前根据当前可见局面重新评估雇佣英雄（guild）、补充兵种（line）、保持原版（base）三条路线。中途才接入且缺少开局决策时沿用原版。
- 城镇操作不限次的图，沿用[已有 Grid 试用版](../inlet-grid-web/452f475139db29fd8dcdbd18d954a2956363bbc40eb771108f02238349853a2b/manifest.json)的六组指挥策略。继续使用每席独立记忆、已探索区域视野和合法指令检查。战役以本章的胜负规则和种族为准。
- 嵌入的是[已冻结的推理参数](../inlet/pivot-fit/11cb4c1737b1e69c0150e172c943ce4e2807347555144849c8def4f9e00247ef/player.json)，不附带训练地图和终局记录。新决策部分只含四组数值权重和选择阈值。对照训练图尚未证明它优于 V13.12。这个包适合看走法和检查执行，未升级为默认策略。

## 一致性检查

第 184–210 批搜索训练图共有 1,944 个限次席位。按存档公开观测重算，其中 807 席进入第五回合决策。最终选择市场升级优先 846 次，市场加采石场 291 次，英雄路线 178 次，补兵路线 73 次，保持原版 556 次。第 205–210 批 432 席的选择与[冻结选择清单](../inlet/pivot-fit/11cb4c1737b1e69c0150e172c943ce4e2807347555144849c8def4f9e00247ef/choices.json)一一相同。

另选每种选择下较短的完整训练轨迹和一张不限次图。完整引擎共回放 2,070 条指令。只把当前可见局面与合法菜单发送到浏览器，独立脚本和断网 Chromium 都从开局重算受测席位的选择与行动，其他席位按原记录回放。

| 地图 / 席 | 视野 | 原 Grid → 试用版 | 本席决策 | 原生布局精确吻合 | 未知地形中性化后精确吻合 |
| --- | --- | --- | ---: | ---: | ---: |
| 7284 / 1 | 明图 | base → guild | 156 | 156 | 156 |
| 6940 / 2 | 全雾 | guild → line | 295 | 295 | 295 |
| 7515 / 0 | 局部雾 | base → base | 59 | 59 | 59 |
| 6708 / 1 | 局部雾 | base → caravan | 100 | 100 | 100 |
| 6810 / 1 | 明图 | base → foundry | 67 | 67 | 67 |
| 6636 / 1 | 全雾 | prior → prior | 82 | 82 | 82 |

两种布局各 759 次决策全部精确匹配，无外部网络请求。六局均为击败敌将规则，完整浏览器回放不覆盖全歼局或实际战役切章。全歼局的选路在上述训练清单中核验，战役规则另做脚本测试。详见[浏览器核验记录](bfd102201981de26336116bb4d3d0d2f84ec0d9d6016146f4fb1b9c6e027bd6e/browser-9bd08d17071e2a9f6889137c8f742773cc7ba812f79cb5903cb0ef0bfa7fb270.json)与[版本和文件摘要](bfd102201981de26336116bb4d3d0d2f84ec0d9d6016146f4fb1b9c6e027bd6e/manifest.json)。

在仓库根目录运行以下命令。最后一项使用本机可用的 Chromium、Chrome 或 Edge。

```powershell
node scripts/mistvale-evolution-inlet-pivot-web.mjs --verify
node --test tests/mistvale-evolution-inlet-pivot-web.test.mjs
node scripts/mistvale-evolution-inlet-pivot-web-check.mjs --verify
```
