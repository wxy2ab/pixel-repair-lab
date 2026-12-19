# 布阵与接敌实验

直接打开 [标准离线页](Mistvale-Maneuver.html) 或 [多人离线页](Mistvale-Maneuver-FFA.html)，选择“布阵与接敌实验”。两页均为独立副本，无需联网。游戏默认 AI 和原有页面保持不变。

使用冻结的意图预测模型 `1b7d1054…` 中的 `model.x`，包含三个输入为 43 维的树模型。运行 `staged(M,ctx,model.x,'both')`，结合队伍最近三次可见局面，在预警时尝试布阵，出现可验证的攻击线路后选择接敌和跟进攻击。其他行动交给 Shared。页面仅内联推断代码和参数，未附训练样本及比赛指令。

## 断网 Chromium 与原生引擎的逐令核对

选取两张已经使用过的四人开发图，各用第 1 席。Node 原生引擎生成本次核对所用的指令，在本地执行其他席位行动。页面仅逐帧接收本席观察，校验时屏蔽随机种子、其他席位的库存及操作记录。

|地图|核对区间|每页核对的本席指令|布阵|接敌|跟进攻击|
|---|---|---:|---:|---:|---:|
|第 32 批 1163，无雾|第 1 至 8 轮|68|0|5|2|
|第 31 批 1142，全雾|第 1 至 21 轮|41|15|20|6|

两页分别通过，数字不跨页累加。无雾样例包括 Shared 后续行动。全雾样例只检查每轮实验策略的指令及何时交回 Shared，交回后从下一轮再比对。全雾核对时使用已探索地形、公开的主堡朝向、可见守护者位置以及己方已知合法路径，未知区按不可通行处理。额外核对每条实验指令所在轮次、指令序号、阶段、角色和目标阵营。这两张图用于检查执行一致性，不能用来估计胜率。

## 复核

从仓库根目录运行以下命令。最后一条会按固定起点重放两局并在断网 Chromium 中分别打开两页，使用原生引擎，勿加载加速模块。

```powershell
node --test --test-concurrency=1 tests/mistvale-evolution-maneuver-export.test.mjs
node scripts/mistvale-evolution-maneuver-export.mjs --verify
node scripts/mistvale-evolution-maneuver-browser.mjs --verify
```

页面和模型指纹见 [导出清单](maneuver-portable.json)，策略指令及序列校验值见 [浏览器核对记录](browser-3cdbcb71041396cd3adc34ddf466d3e79dcc1ac6b457fe5629023b122a0d20b2.json)。
