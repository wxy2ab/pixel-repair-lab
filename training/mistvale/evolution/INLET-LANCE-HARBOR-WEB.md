# 第五回合三方案预览离线实验版

[直接打开单文件 HTML](inlet-lance-harbor-web/521ba2d2a6c0c1d8059271c5b8498830bf2d3ee68493c93ee59686363278cdf3/Mistvale-Lance-Harbor.html) · [模型清单](inlet-lance-harbor-web/521ba2d2a6c0c1d8059271c5b8498830bf2d3ee68493c93ee59686363278cdf3/manifest.json) · [断网实机核对](inlet-lance-harbor-web/521ba2d2a6c0c1d8059271c5b8498830bf2d3ee68493c93ee59686363278cdf3/check-2d7456e5e7f63e0a3a2da4b371ff9b1c3704272291d4b7d8d97c1227db0eaf09.json)

这个实验版在已封存的 SEARCH 图 468118 上复现了一次改选翻胜。三方对战中只有第 2 号席使用新模型，另两席均运行冻结 Shoal。三个席位在首回合的开局选择均为 `base`。

| 第 2 号席 | R5 选招 | 结局 | 回合数 | 本席损失 | 全局指令数 |
| --- | --- | --- | ---: | ---: | ---: |
| 原 Shoal | base | 0 号席胜 | 44 | 9 | 1,293 |
| 三方案预览 | guild | 2 号席胜 | 35 | 39 | 1,966 |

两条轨迹前 56 条指令相同。新模型在第 5 回合本席的首条指令将建造 hall 改成移动腾位。胜利以较高的部队损失为代价。该样本按已知改选分支选取，只能验证控制器行为和浏览器复现，不能据此估算独立胜率。

## 接入方式

[实机控制器](../../../scripts/mistvale-evolution-inlet-lance-harbor-live.mjs) 每局每席独立创建。在已有的视野保护和指令检查内使用 `harborPlayer(M,ctx,base,record,weights,policy)`。独立驱动可使用 `harborController(M,mask,model,weights,policy,record,notify)`。两者共用 `harborCore`，避免重复套用视野保护。

- 开局仍由冻结 Shoal 根据本席公开配置选招。只有城镇限次、原开局为 base、guild 或 line 的席位参与第 5 回合改选，其他有效开局沿用原控制器。
- R1–4 按同一开局执行。只为预览维护一份隔离的本席记忆。R5 首令前读取最新视图并生成 [三方案预览](INLET-LANCE-HARBOR-PREVIEW.md)。缺少观察或连续记忆时保留原选择。
- 模型读取开局及当前的两份 188 项公开观察，以及 104 项预览。事件 `{stage:'routing',window:'delay',round:5,c,x,incumbent,now,arm,projection}` 每席最多产生一次。预览在不确定动作处截断，真正的后续指令由选中的原控制器逐步产生。
- [导出器](../../../scripts/mistvale-evolution-inlet-lance-harbor-web.mjs) 从 `frozenPolicy(9)` 读取冻结版本 `both`。棋盘、扩展及共享三个评分模型分别使用 104、167 和 61 项特征，组合权重为 0.5、0.3、0.2。相对原开局的分差须超过 0.025 才换招。模型 JSON 为 37,891 字节，完整 HTML 为 50,700,666 字节。
- 只向页面加入公开推理代码和检查过的权重。历史结果、地图编号、实战指令及候选档案均不传给控制器。模型摘要为 `0ca8a1fe001fbf2bca294a3e2703a696bfc5d2e0f565c95d978668e308896e59`。实验版单独归档，未改变正式页面或默认 AI。

## 验证方法

[实机核对脚本](../../../scripts/mistvale-evolution-inlet-lance-harbor-web-check.mjs) 先用受保护的历史共同前缀独立提取预览，再启动全新原生对战。原生对战结束后核对 delay-arena 已封存的同方案实战档案。随后 Chromium 158.0.8127.108 在断网状态打开本地 HTML，仅传入开局配置和席号，以冻结 Shoal 作为对手重新执行整局。

受控席产生 834 条指令。已验证原生及浏览器的改选事件、104 项预览、全部 1,966 条指令、通知与终局相同。原生结果与封存的 guild 分支一致。指令修复、外部请求及页面错误均为零。

[自动测试](../../../tests/mistvale-evolution-inlet-lance-harbor-web.test.mjs) 的三项检查均通过，包含无效参数、非目标路线、缺失前缀和正确改选。导出文件已重新构建并逐字节核对。以下命令可分别执行测试、验证文件和复查完整对战。若浏览器版本变化，核对报告摘要也会变化，此时使用 `--run` 另存报告。

```
node --import ./scripts/mistvale-evolution-input-cache.mjs --test tests/mistvale-evolution-inlet-lance-harbor-web.test.mjs
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-lance-harbor-web.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-lance-harbor-web-check.mjs --verify 118 2
```
