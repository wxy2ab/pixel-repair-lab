# 集结与冲锋实验

浏览器打开 [Mistvale-Concert.html](./4a607b39b0230aa6e12105a05ca3af2e19e670c30b69dc8770a72df312bdd567/Mistvale-Concert.html)，在大模型菜单选择「集结与冲锋实验」。单个 HTML 可复制到离线机器，不需要旁边的 JSON。此页单独提供试用，正式游戏和默认 AI 保持原样。

固定使用 `concert-play` 的 `form` 方案。原指挥官即将发动冲锋时，若存在另一名中心单位或一次有利的集结移动，且有至少两名预期受益的攻击者，才会改发军令。每回合最多介入一次，随后最多安排三次攻击。每次移动后重查攻击条件，剩余指令交回原策略。页面只携带 Shared 与意图模型，未包含回放、测试成绩、搜索或按图挑选代码。[打包记录](./4a607b39b0230aa6e12105a05ca3af2e19e670c30b69dc8770a72df312bdd567/portable.json) 可核对模型和页面摘要。

## 断网检查

Chromium 在离线模式加载本地文件，逐条调用页面实际回合接口。Node 负责重放已封存的其他席位指令，浏览器只收到当前我方公开局面及无雾地形，未收到期待动作或对手的指令记录。核对所有我方在任领主指令、首次改招的建议与原令、各阶段实际派发的动作，以及重放到终局的结果。

| 训练图 / 席位（从 0 计） | 人数 | 回合 | 我方指令 | 实际介入 |
|---|---:|---:|---:|---|
| 1196/2 | 4 | 26 | 583 | 集结移动、冲锋、两次移动后攻击 |
| 1240/2 | 3 | 30 | 621 | 更换冲锋中心、两次移动后攻击 |

[桌面窗口](./4a607b39b0230aa6e12105a05ca3af2e19e670c30b69dc8770a72df312bdd567/offline-search-desktop-98ed3b69e1e0af884a4e8bb2126e0d81efb9cacdc4e6f14458a1d32fd6005c25.json)和[手机尺寸触控模拟](./4a607b39b0230aa6e12105a05ca3af2e19e670c30b69dc8770a72df312bdd567/offline-search-mobile-98ed3b69e1e0af884a4e8bb2126e0d81efb9cacdc4e6f14458a1d32fd6005c25.json)各核对同一组 1,204 条指令，全部一致。两次检查共用轨迹，不能算作更多独立对局。检查仅覆盖无雾公开帧，未验证全部迷雾模式或真机触控。

### 开发对照复现

[开发对照](../concert-eval/a0d6d16cf25466d491b9f2a88be0b196ad536785faf5155f97b71fbbcdb92e88/summary.json)封存后，在实际改招且攻击的无雾样本中按轨迹最短选取双人局 [1854/0](./4a607b39b0230aa6e12105a05ca3af2e19e670c30b69dc8770a72df312bdd567/offline-dev-desktop-98ed3b69e1e0af884a4e8bb2126e0d81efb9cacdc4e6f14458a1d32fd6005c25.json)，未按胜负挑选。桌面断网浏览器复现 8 回合全部 87 条我方指令。第 8 回合第 94 至 98 号指令（从 0 计）中，6 号先移动至 (22, 11)，发动冲锋并攻击 8 号，随后 2 号移动至 (24, 13) 并攻击 12 号。

此前使用过的 36 张开发图轮换全部 108 席，原策略和实验版各胜 37 局、各超时 8 局。13 席实际改招，3 席翻胜、3 席翻负。按地图重采样的配对胜率差 95% 区间为 −4.63 至 +4.63 个百分点。这组开发结果没有显示整体提升，未做正式盲测。

## 从仓库根目录复核

```powershell
node --test tests/mistvale-evolution-concert-port.test.mjs
node scripts/mistvale-evolution-concert-port.mjs --verify
node scripts/mistvale-evolution-concert-browser.mjs --verify
node scripts/mistvale-evolution-concert-browser.mjs --mobile --verify
node scripts/mistvale-evolution-concert-browser.mjs --dev --verify
```

去掉 `--verify` 可根据相同的冻结源重新生成缺失产物。浏览器脚本依赖本地 Playwright 和可用的 Chromium、Chrome 或 Edge。每次重新打包按源码、模型和 HTML 摘要分目录保存，复核模式不写入证据。
