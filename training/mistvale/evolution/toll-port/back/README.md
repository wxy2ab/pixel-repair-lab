# 领主回城离线试验

**候选仍在开发，未上线。** 双击[独立页面](981bd0e70e8516c8f2cb3ec55f89b6dd8e8fe065fbb7d04e7822ac4eab1d6f21/Mistvale-Toll-Back.html)，在大地图托管中选择「领主回城实验」。[独立 JS](981bd0e70e8516c8f2cb3ec55f89b6dd8e8fe065fbb7d04e7822ac4eab1d6f21/back.js) 及[冻结权重](981bd0e70e8516c8f2cb3ec55f89b6dd8e8fe065fbb7d04e7822ac4eab1d6f21/weights.json)随包保存。[清单](981bd0e70e8516c8f2cb3ec55f89b6dd8e8fe065fbb7d04e7822ac4eab1d6f21/manifest.json)记录来源和文件校验值。旧页面、官方策略和旧档案均未修改。

本版直接嵌入 `toll-back.mjs` 的 `back` 和 `returnPlan`。领主因避险主动移动后，接下来最多四轮检查普通移动能否回城。必须有足够资金、可用招募格、合法路径，且回去后受击风险满足门槛。回城后继续使用真实棋盘重算决策，不预先指定招募。控制器保留 checked 军令校验与 Shared 回退。

`MistvaleTollBack.driver(M,ctx,{intent},record)` 采用第 42 批冻结的危险、胜势两头。历史回放用 `MistvaleTollBack.control(M,ctx,{intent,player},record)`，从 `toll-recruit.setup().jobs` 提取该局对应的第 41 批权重，只传两个公开预测头。浏览器没有收到历史指令、胜负、战斗随机数或模型训练记录。

## 对照范围

第 42 批训练图 1518，席位 1，无雾双人局。这里的翻胜相对原避险策略 toll，更早的基础策略本来也能赢。原避险与回城分支使用完全相同的地图、对手和战斗随机数，回城前逐指令相同。第 19 轮回城起算，五轮内雇佣与招募指令从 0 次变成 12 次。这组对照只说明完整分支在该局的行为，无法由此推断一般胜率或单次招募的独立作用。

Node 原控制器、无 Node 接口的隔离脚本与断网 Chromium 页面对拍。历史第 41 批与冻结第 42 批各核对 533 条完整己方指令，均与封存轨迹一致。两者都在全局偏移 604 由 7 号领主执行回城，目标为 (3, 13, 0)。外部请求为零。[指令摘要和回城证据](981bd0e70e8516c8f2cb3ec55f89b6dd8e8fe065fbb7d04e7822ac4eab1d6f21/browser-0151851ab69df74b05ea5e6577835192e3d782a25f8f2156bfe2751ee048ac03.json)。

这是有意挑选的一场训练回放，第 42 批模型已经见过该训练批次。没有据此评估泛化、雾战或多人对局。此次离线导出与测试不读取新开发图的对战结果。

## 复验

在仓库根目录执行以下命令，不启用引擎加速器。

```powershell
node --test --test-concurrency=1 tests/mistvale-evolution-toll-port-back.test.mjs
node scripts/mistvale-evolution-toll-port-back.mjs --verify
node scripts/mistvale-evolution-toll-port-back-browser.mjs --verify
```
