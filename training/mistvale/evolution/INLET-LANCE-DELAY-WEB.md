# 《雾河战记》第五回合招募离线实验版

[下载单文件 HTML](inlet-lance-delay-web/d586e3c1325fa273d79dd9300690b407877c63b2d5f6880002e5602947ed7827/Mistvale-Lance-Delay.html) · [冻结策略](inlet-lance-delay-web/d586e3c1325fa273d79dd9300690b407877c63b2d5f6880002e5602947ed7827/policy.json) · [构建清单](inlet-lance-delay-web/d586e3c1325fa273d79dd9300690b407877c63b2d5f6880002e5602947ed7827/manifest.json)

本版保留 Shoal 的开局选择。当城镇操作限次且原计划为基础方案、优先雇佣英雄或补充常规兵力时，[控制器](../../../scripts/mistvale-evolution-inlet-lance-delay-live.mjs)会在第 5 回合首次下令前重新比较这三种方案。其他开局沿用 Shoal。正式 AI 保持原样。

## 何时改计划

三种方案的前四回合都由同一基础控制器执行。每个席位单独保存首回合的公开局面，在第 5 回合用当时的真实局面更新判断。两次各读 188 个公开字段，覆盖阵容、地形、正负状态、商店和资源。模型从中选用 104 个输入，包括 20 个规则及阵营特征、54 个当前局面特征、18 个相对开局的变化量和 12 个组合特征。遇到己方主将已不在场等缺失观察的情形，保留原方案。

[冻结模型](../../../scripts/mistvale-evolution-inlet-lance-delay-study.mjs)取自第 9 批，选用 `joint`，模型 JSON 正文 12,628 字节。每种方案有一组评分权重，候选比分必须高出原方案 0.025 才会改选。页面只保存公开信息计算方法和模型参数。地图编号、实战命令和对局结果留在核验端。

## 第 5 回合实际改变了什么

[断网浏览器记录](inlet-lance-delay-web/d586e3c1325fa273d79dd9300690b407877c63b2d5f6880002e5602947ed7827/check-2087df9c8ed8f7f8fc3e3f1d27ee7599b8790afa099c80c58396e812ff6bd182.json)选用已知会发生方案切换的双人 SEARCH 图 468030，1 号席，主将战，每回合城镇操作限 1 次。这是一项针对行为的检查，不能估算独立胜率。

前 32 条全局指令与全席 Shoal 一致。第 5 回合首令前，后手从基础方案改成优先雇佣英雄。原计划当回合只建大厅。新版先移动 12 号单位腾出空间，再建大厅，当回合额外雇佣了英雄 `redon`。支出变化由测试单独重建至第 5 回合末核对。

| 1 号席 | 回合数 | 损失 | 结果 |
| --- | ---: | ---: | --- |
| 原 Shoal | 26 | 41 | 负 |
| 第五回合招募版 | 48 | 73 | 超时，计未胜 |

本局雇佣英雄后多坚持了 22 回合，损失增加 32，没有翻胜。新版原生实战与离线 Chromium 的两次局面观察、最终选招、全部 2,185 条全局指令（含 987 条受控指令）、通知和终局逐项一致。原生回放零修补，浏览器无外部请求或脚本错误。

## 复核方法

[原生与浏览器核验器](../../../scripts/mistvale-evolution-inlet-lance-delay-web-check.mjs)用已封存的全 Shoal 对局重建第 1 和第 5 回合的公开视野。原生版和离线版各自从开局执行一次，每局只有 1 号席更换控制器，对手均为实时 Shoal。测试在 Chromium 158.0.8127.108 中启用断网环境，额外注入多人裁判和 Shoal 对手，不向页面传入预期指令。对局时地图种子只供裁判建图使用，给控制器的视野中已清零。

[四项测试](../../../tests/mistvale-evolution-inlet-lance-delay-web.test.mjs)还覆盖输入字段白名单、原方案回退和两端各 9 种方案切换。切换测试使用带偏置的固定参数和部分迷雾 SEARCH 片段，只核对程序行为。

以下命令依次验证已生成的单页、运行测试和重新进行整局对照。第三项需相同 Chromium 版本以复核环境记录。

```powershell
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-lance-delay-web.mjs --verify 9
node --import ./scripts/mistvale-evolution-input-cache.mjs tests/mistvale-evolution-inlet-lance-delay-web.test.mjs
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-lance-delay-web-check.mjs --verify 30 1 9
```
