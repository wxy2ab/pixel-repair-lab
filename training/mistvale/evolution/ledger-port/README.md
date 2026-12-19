# 招募与补给的离线实验页

[打开试玩页](page/9b7fa50320a6b92dc29ffd720a685fce341338b07c4fbeb9c2d70672113132ef/Mistvale-Ledger.html) · [便携脚本](candidate/cdc44a827d0d71d7aefff17c24ec9dc4471d24007c4021602dedaa31c8014f7f/ledger.js) · [权重](candidate/cdc44a827d0d71d7aefff17c24ec9dc4471d24007c4021602dedaa31c8014f7f/weights.json) · [页面清单](page/9b7fa50320a6b92dc29ffd720a685fce341338b07c4fbeb9c2d70672113132ef/manifest.json)

实验品使用第 35 批训练结束后冻结的首局模型，未替换正式发布版。页面可以保存到本地直接打开。页面包含基础游戏、公开意图模型和分阶段指挥策略。仅当一场游戏首次出现符合条件的付款提案时，消费模型才参与选择。原控制器调用的 truce 选择被固定为 base，便携页直接使用它的分阶段行动与集火逻辑。

## 单独接入

独立脚本为 9,511 字节，内含三个各有 41 个特征的线性评分器和选择阈值。单独的权重文件为 2,449 字节。运行时无需再下载权重，无训练样本、对局编号、事后排序器或 Node 依赖。下例在已加载脚本且游戏引擎可用的页面执行，传入当前可见局面和基础策略正在考虑的真实指令。

```js
const api = globalThis.MistvaleLedger
const proposal = api.offer(MV, liveView, proposedAction)
const mode = api.select(proposal)
const { gains } = api.advise(proposal)
if (proposal?.choices.draft) {
  const features = api.ledgerVector(proposal, 'draft')
}
```

调用方负责维持每局一次的决定。base 保留原指令，draft 和 supply 采用对应的实时合法报价。save 让普通策略在 `api.hold(liveView, proposal.original.cost)` 的预算副本中重新规划，每条后续指令都要从当时的真实局面重新预留。这个副本不能作为下一回合的真实余额。只打分时可直接传入报价，无需加载游戏引擎。

## 断网实测

[纯策略测试](parity/5da9a7d2027729690909c50c53ecf3378133ac63f06b49e930dda5f0f7de4b44/summary.json)比对了第 33–35 批的 143 个训练报价、316 组特征向量及分数。隔离 JavaScript 环境和断网 Chromium 158.0.8127.108 的输出与原始 Node 实现逐项相等。网络请求为零。选择为 base 92 次、save 36 次、draft 11 次、supply 4 次。这里是训练输入的一致性检验，不能据此估计模型在新图上的胜率。

[双人局指令核对](page/9b7fa50320a6b92dc29ffd720a685fce341338b07c4fbeb9c2d70672113132ef/browser-9cb4560ba3925d6b3a88c1cc6f859ef60ffa0273fb1b52f6ba8fddfc330112a5.json)和[多人局指令核对](page/9b7fa50320a6b92dc29ffd720a685fce341338b07c4fbeb9c2d70672113132ef/multi-2e92164ddcb8cd8193cd7ad4c5335c5d7a6c6568a2ada24314d22a5d2619997c.json)覆盖 6 个无雾训练席位，共 216 条己方指令。从开局到这次付款所在回合结束，向浏览器提供每步公开棋盘，逐条核对已存实战和原生策略。页面没有收到预期动作，运行中未触发指令修复或网络访问。单独加载的便携脚本另行复算页面生成的候选报价及预算副本，并验证真实余额未变。

|训练图及席位|选择|触发时的实际行为|己方指令数|
|---|---|---|---:|
|1278 席 1|save|取消 skybow 招募，结束回合|24|
|1197 席 0|draft|从雇佣 odan 改成招募 archer|45|
|1278 席 0|base|按原方案招募 archer|25|
|1283 席 2|draft|从招募 archer 改为雇佣 feye|47|
|1288 席 2|save|预算副本仍余 27 金，再次选中原格的 tempest|34|
|1292 席 2|save|先移动单位 39|41|

save 表示预算预留。1288 的实例说明它仍可能选中同一笔开销。所有 4 个模型选择 supply 的真实样例都来自雾局，已核对其报价输入的特征、评分和选择，未对这些雾局执行整页逐步回放。多人局和双人局的复核范围止于选择所在回合，并未覆盖终局。

## 从仓库根目录复核

首次构建依次去掉下列命令中的 --verify 参数。最后三条会启动本机 Chromium 并断网运行。

```powershell
node --test tests/mistvale-evolution-ledger-port-planner.test.mjs
node scripts/mistvale-evolution-ledger-port-bundle.mjs --verify
node scripts/mistvale-evolution-ledger-port-page.mjs --verify
node scripts/mistvale-evolution-ledger-port-check.mjs --verify
node scripts/mistvale-evolution-ledger-port-browser.mjs --verify
node scripts/mistvale-evolution-ledger-port-multi.mjs --verify
```
