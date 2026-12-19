# 布阵与临敌应变实验

直接打开[标准离线版](Mistvale-Council.html)或[多人适配版](Mistvale-Council-FFA.html)，在自训模型的位置选择“布阵与临敌应变实验”。两页都可离线使用。默认游戏和现役 AI 保持不变。

本次采用冻结模型 `7e56412c85178c6e5385a69b5e37412424f39486cfe01fd43ed597cce4c906d0`。第一层固定接受分阶段策略提出的布阵或接敌指令。若轮中出现新的接敌机会，第二层使用 96 棵树判断是否接管本轮剩余行动。未接管时沿用原来的指令安排。页面仅内联运行所需的控制器和模型参数。

## 断网浏览器核对

从已封存的训练图中，按实际决策路径挑选较早触发的无雾样例。选择过程不使用胜负。Node 根据实际对局指令推进棋盘，浏览器只接收当前己方可见的局面。每条己方指令独立核对原生策略、训练档案和浏览器输出。另核对每次选择的输入值、是否采纳、角色和目标阵营。下表使用从 1 起算的席位和原图号。

|训练批次|图号|席位|观察范围|核对指令数|关键选择|
|---|---:|---:|---|---:|---|
|4|154|2|第 1 至 13 轮|431|第 4 轮开始布阵|
|4|166|1|第 1 至 12 轮|217|第 6 轮布阵，第 8 轮拒绝接管|
|4|176|4|第 1 至 8 轮|81|第 4 轮直接进入接敌|
|7|280|2|第 1 至 12 轮|338|第 4 轮布阵，第 8 轮接管|

两页各核对 1,067 条己方指令，含 39 次布阵、27 次接敌和 24 次跟进攻击。样例重复用于两页，仅计一次。没有验证迷雾局或实际补盾分支。这里检验运行一致性，不能用来推算胜率。

## 复核

在仓库根目录用 PowerShell 运行。最后一条命令将使用未加速的 Node 引擎和断网 Chromium。可选的布尔开关测试在内存中进行，另覆盖第一层拒绝的情形。

```powershell
$env:MISTVALE_COUNCIL_PROBE='1'
node --test --test-concurrency=1 tests/mistvale-evolution-council-export.test.mjs
node scripts/mistvale-evolution-council-export.mjs --verify --key 7e56412c85178c6e5385a69b5e37412424f39486cfe01fd43ed597cce4c906d0
node scripts/mistvale-evolution-council-browser.mjs --verify --key 7e56412c85178c6e5385a69b5e37412424f39486cfe01fd43ed597cce4c906d0
```

详见[导出指纹](council-portable.json)和[浏览器核对记录](browser-cbfef7ea9e790b5b74a09c1645f57f11aadd41ccd32f7fcb21c1af854aec0c42.json)。
