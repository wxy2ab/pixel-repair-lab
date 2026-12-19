# 《雾河战记》主将战集火与夹击离线实验版

[直接打开离线 HTML](inlet-lance-defer-web/3e1fdec69df3d63736d26d51b6acf769c7be5327b6d225767dd1b0416f6e467d/Mistvale-Lance-Defer.html) · [版本与源码摘要](inlet-lance-defer-web/3e1fdec69df3d63736d26d51b6acf769c7be5327b6d225767dd1b0416f6e467d/manifest.json) · [控制器源码](../../../scripts/mistvale-evolution-inlet-lance-defer.mjs)

这个版本在冻结的 Shoal 上加入一次夹击判断，只对城镇操作限次的主将战生效。下载单个 HTML 即可断网运行。正式 AI 和上一版集火页面保持原样。

## 何时保留原计划

首次出现集火机会时，若近战单位预计要承受的反击达到自身当前生命的 45%，[夹击判断](../../../scripts/mistvale-evolution-inlet-lance-pincer.mjs)会查找能走到敌方主将另一侧的支援者。它用公开局面重算两人就位后的交战结果，要求预计伤害比无支援时至少多 1，击杀概率至少 30%，预计反击损伤降至原方案的四分之一以内，且综合得分更高。

如果符合条件，控制器将这一整回合交给 Shoal 自主执行，避免集火动作打乱既定经济和调度。它不会强制执行预估的夹击。以后各回合仍可集火，同一局只在首次机会做这次判断。

## 断网浏览器复验

| SEARCH 图与物理席位 | 原 Shoal | 旧集火方案 | 本版表现 | 受控席指令 / 全局指令 |
| --- | --- | --- | --- | ---: |
| [468026，四方，0 号席](inlet-lance-defer-web/3e1fdec69df3d63736d26d51b6acf769c7be5327b6d225767dd1b0416f6e467d/check-25b11138bc8063aa56d0463f276e2cff3fb3ad86aee8159ff86d5af12cfd0324.json) | 32 回合胜 | 37 回合负 | 第 25 回合保留原计划，32 回合胜 | 927 / 2,266 |
| [468019，三方，2 号席](inlet-lance-defer-web/3e1fdec69df3d63736d26d51b6acf769c7be5327b6d225767dd1b0416f6e467d/check-0229162c7ace6337223268a47047414055abc57e1144a6839e44f1748f9dd548.json) | 39 回合负 | 37 回合胜 | 第 20 回合首次开火，37 回合胜 | 950 / 2,066 |

第一局是设计本规则时参考的失败案例。新版本与 Shoal 的原胜局逐令相同，损失 57，旧集火方案损失 91。第二局没有满足夹击条件，集火控制器发出 17 条指令，其中 10 条开火，保留了原先的翻胜。两例都是已知训练图，不能用来估计独立胜率。

[核验器](../../../scripts/mistvale-evolution-inlet-lance-defer-web-check.mjs)读取已封存的 SEARCH 记录，核对首个决策时点、干预前缀和原生回放。第一局有独立的 `defer` 重打记录。第二局的原生研究档案在首次判断相同时沿用 `volley` 的已封存对局。

Chromium 158.0.8127.108 在两个独立断网上下文中打开 HTML。测试另行注入多人裁判和原 Shoal 对手，页面中的实验控制器从头实时决策。两局共 4,332 条全局指令、开局选择、干预通知和终局均与封存记录一致。原生回放零修复，浏览器无外部请求、无页面错误。测试图编号、落点和对局结果均未写入新增策略。

## 在项目根目录复核

前两项分别校验已有打包产物和执行三项测试。第三项会在断网 Chromium 中串行重新执行两局并核对原报告，需要相同的浏览器版本。

```powershell
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-lance-defer-web.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs tests/mistvale-evolution-inlet-lance-defer-web.test.mjs
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-lance-defer-web-check.mjs --verify
```
