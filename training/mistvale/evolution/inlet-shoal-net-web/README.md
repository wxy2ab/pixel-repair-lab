# 浅滩神经网络研究版

[打开独立离线 HTML](./44ea5e68b754f46d2a316c7ced84b02e7c1a092779f092618cb3cdce35026354/Mistvale-Inlet-Shoal-Net.html)，在对局设置里手动选择「浅滩神经网络研究版」。文件 50,802,471 字节。保留原入口和 [Shoal 研究版](../inlet-shoal-web/README.md)，没有替换正式模型。

## 参数和边界

首次行动前调用受保护公开视图上的 board。map 模型读取 27 个规则、阵营输入及 88 个棋盘输入，包括可见单位、地形路径、接战预测和采购条件。三张单隐层网络各有 24 个隐藏单元，按候选平均输出。统一阈值为 margin 0.015、cost 0.5、risk 0。采用未调参的 map 头，模型摘要为 `104956ba48036a1b6a54fcd17b131115042c9b804c9ba4e8ad680f0973518408`。不加载离线搜索器、阵营私有数据、训练回放或逐图选择表。

底层执行器和 player、selector 权重来自已封存的 Shoal，仍只在首回合选一次。没有棋盘观测、远征或中途接入时用 V13.12。基础场景为双人至四方单图领主战和歼灭战。部署总参数摘要为 `35cde6375ce592e3fc636d94409013ead7a3a516a29728bcd83d9d4951894c7b`。

## 断网复现

[完整浏览器回执](./44ea5e68b754f46d2a316c7ced84b02e7c1a092779f092618cb3cdce35026354/browser-df1f538986576c4c0b300098c7ed4342dba0a23cc912d893c6f587ebc564d8b4.json) 使用 SEARCH 第 205 至 210 批。648 份已封存的公开输入在浏览器内全部复现原始 map 决策。19 种被实际选中的开局各抽一条完整回放，尽量优先有战术分歧的短局。浏览器从当前公开画面重算所有 88 项棋盘特征，逐项核对，全部一致。3,588 条受控指令逐一吻合，0 次强制选招、0 次外部请求。对手动作按封存对局重放。只有这 19 条回放检验了浏览器的实时特征提取，其余席位检验的是模型推理。这些结果不能替代独立随机地图的胜率评测。

```powershell
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-shoal-net-web.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-shoal-net-web-check.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs --test tests/mistvale-evolution-inlet-shoal-net-web.test.mjs
```
