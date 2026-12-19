# 第五轮采购离线试用

桌面浏览器可直接打开[角色矩阵版](174f9ac2e845032e762e9fbcd4250658234c7e5d2da6b10e5a674ce3e652df6a/Mistvale-Corridor-matrix.html)或[局部特征版](7b2a06eed9692f950c9d3041ffa6032766be477cec988116d602eb090be9e86a/Mistvale-Corridor-local.html)。每个 HTML 约 50.5 MB，单文件断网运行。在支持大地图 AI 的对局中手动选择超级 AI 托管的「第五轮采购试用版 matrix」或「第五轮采购试用版 local」。正式游戏和默认 AI 均保持原样。

## 使用范围

两版均沿用已锁定的 Grid 浏览器引擎、公开视图和 V13.12 席位记忆。只替换限次城镇的六组分派，开放城镇仍由原 Grid 负责。仅装入 [Bastion 拟合归档](../inlet/bastion-fit/5dfa16b6102ff1e3ca5e14d7b0956368c00822a21a82066ffeab6769a3b86d3c/)中对应模型的 draft 权重和 0.02 门槛，首轮模型不参与。原实验校准选中的是 terrain，这两个强制等到第五轮的事后对照仅供试用。

第 1 轮该席首次行动前记录公开经济信息。前 4 轮由原版下令。第 5 轮该席第一次下令前观察公开局面和两种采购的首令预览，局部版使用 134 项特征，矩阵版加入当时的地形和角色关系，共 187 项。没有首轮记忆、跳过第五轮或观察不可用时沿用原版。英雄路线 guild、补兵路线 line 可在第 5 至 12 轮先腾位、交易或建造，再按需要增员，余下行动交回同一原版控制器。

嵌入其他等价宿主时可加载对应目录的 `corridor.js`，调用 `MistvaleCorridor.install(M)` 后使用 `M.v1313Turn`，或为每个席位每局创建 `const begin = MistvaleCorridor.driver(M)`，每轮调用一次 `const turn = begin(v)`，每次用最新公开视图调用 `turn.next(v)`。宿主须提供等价的 Mistvale 引擎、V13.12、当前席位可见信息和合法行动菜单。只需核对选路时可用 `MistvaleCorridor.draft({rule,race,invest,enlist,field})`，其中 enlist 只有 x、stats，局部版 field 为 null。

## 已验证的范围

SEARCH 第 205 至 210 批共 144 图 432 席。每席将原版与选中分支的第 5 轮首令偏移、此前所有席位指令的摘要、归档签名、终局和可用的预览首令逐一核对。两个浏览器版各自的 432 个选路均与原生推理、隔离 VM 及封存选择一致。下表按相同席位已完成的分支统计，没有重新开局。

| 模式 | 原版 / 英雄 / 补兵 | 首次改令第 5 / 6 轮 | 胜 | 救回 / 丢胜 | 超时 |
| --- | --- | --- | --- | --- | --- |
| V13.12 | 432 / 0 / 0 | 0 / 0 | 139 | 0 / 0 | 16 |
| matrixDraft | 227 / 139 / 66 | 191 / 14 | 148 | 30 / 21 | 25 |
| localDraft | 244 / 135 / 53 | 176 / 12 | 148 | 29 / 20 | 23 |

所有选中采购路线的席位都改了实际指令。首次改令为出售、雇英雄、移动、招募、建造的次数，矩阵版依次为 37、45、72、33、18，局部版依次为 34、43、70、22、19。两版有 52 席选路不同，其中各自独胜 6 席，另 40 席胜负相同。两版都增加了超时。数据来自已有 SEARCH 归档，不能据此断言在全新地图上优于原版。

逐令核对按每版每种路线选一份最短实战轨迹，采购要求真的改令，不以胜负筛选。浏览器断网且无外部请求。原始与隐藏区域替换后的两份视图都与归档逐令一致。仅由目标席位现场推理，其他席及残军用引擎回放。样本均为双人图，三、四方仅核对选路和归档分支。

| 模式 | 补兵图 / 席 | 英雄图 / 席 | 原版图 / 席 | 本席逐令总数 |
| --- | --- | --- | --- | --- |
| [矩阵版回执](174f9ac2e845032e762e9fbcd4250658234c7e5d2da6b10e5a674ce3e652df6a/browser-85b22666295d42229450f6061669b528ee07e17dbb5bbeecc82e6f178ccfff96.json) | 7389 / 0 | 7410 / 1 | 7515 / 0 | 566 |
| [局部版回执](7b2a06eed9692f950c9d3041ffa6032766be477cec988116d602eb090be9e86a/browser-7b65fae6939b577f342b3b794ac0959818b5a58c1b722132bb4d69ba8584c786.json) | 7536 / 0 | 7410 / 1 | 7515 / 0 | 776 |

同目录的 `branches-*.json` 给出每席的原始归档指针、首次差异、接管次数与结果。运行以下命令复查，最后一条需要本地浏览器及原始 SEARCH 档案。

```powershell
node --test --test-isolation=none tests/mistvale-evolution-inlet-corridor-web.test.mjs
node scripts/mistvale-evolution-inlet-corridor-web.mjs --verify
node scripts/mistvale-evolution-inlet-corridor-web-check.mjs --verify
```
