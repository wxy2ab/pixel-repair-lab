# 固定追击的开发复测

36 张图全部轮座，原部署赢 37/108，固定追击赢 42/108，超时从 8 席降至 3 席。10 席翻胜，5 席翻败，净增 4.63 个百分点。整图分层重采样的 95% 区间为 −1.85 至 +11.11 个百分点。已有开发使用历史，结论仍有不确定性。

共 78 席出现提案，75 席实际追击，67 席改变指令轨迹。108 席双方轨迹均已复核，15 席翻转已从开局重算追击方案。没有被阻止的追击或新策略军令修复。

[分组结果](c1f77f12261388807ed8174f2a4df8fb8a9d46c1744f8d496648dc8c3adc160b/summary.json) · [每席指令差异](c1f77f12261388807ed8174f2a4df8fb8a9d46c1744f8d496648dc8c3adc160b/rows.json) · [同图正反例及训练对照](../CROSSFIRE.md)

第 51、52 批的 36 张领主地图和 108 个轮换席位已有开发使用历史。与预备队评测复用同一个 Pivot `stay` 原局对照，其他席位由 V13.12 在当前战局中重新决策。这里不做盲测、模型更新或自动晋级。

唯一新臂直接调用 `crossfire-games.simulate` 的 `hunt`。每席从第一轮开始，原生引擎、同战斗随机流。运行器只传入相同的 Shared 和意图模型，不向决策器提供旧指令、胜负、选择权重或重试机会。

## 运行与复核

首次运行的标准输出和错误输出在 `native.log`、`native.err`。在项目根目录先查运行状态。状态中的 `archived` 是已保存的候选轨迹数，全部核对通过才会生成 `summary.json`，此时 `sealed` 为真。

```powershell
node scripts/mistvale-evolution-crossfire-trial-run.mjs --status
node --test tests/mistvale-evolution-crossfire-trial-run.test.mjs
```

若作业已退出且尚未完成，执行下列命令接续。每次启动都会核对来源，只补缺少的轨迹。进程锁在计划目录的 `trainer.pid`，程序会处理已退出进程的锁。

```powershell
node scripts/mistvale-evolution-crossfire-trial-run.mjs --threads 2
```

完整复核使用下列命令。第一条只回放轨迹。第二条包括相同检查，还会重新从第一轮运行胜负翻转或出现军令修复的候选席位。两条命令任选一条，不同时运行。

```powershell
node scripts/mistvale-evolution-crossfire-trial-run.mjs --verify --threads 2
node scripts/mistvale-evolution-crossfire-trial-run.mjs --repeat --threads 2
```

## 证据

[计划目录](c1f77f12261388807ed8174f2a4df8fb8a9d46c1744f8d496648dc8c3adc160b/) 的 `plan.json` 锁定来源、地图、顺序和模型摘要。`games/地图号-零起席位.json.gz` 保存每局的日志、实发动作与轨迹。所有席位完成后，`rows.json` 记录各席决策点、首个实际差异、双方轨迹摘要和终局。`summary.json` 按人数、批次和雾况给出配对结果，按人数分层并整图重采样。

首次提案可能只有掩护机会。无提案或只有掩护时，要求全程指令与原局完全一致。有追击机会时，从原局单独重建攻击完成后的首次提案，核对当时的计划、实发指令和全部此前动作。提案、追击、实际射击、改变轨迹、改变胜负分别统计。两臂均以原生引擎逐指令复核至终局。
