# Avenue 离线推理试用

把 [mistvale-avenue.js](mistvale-avenue.js) 放到本地页面旁边，引入 `<script src="./mistvale-avenue.js"></script>`。这是一个普通浏览器脚本，13,174 字节，可离线使用。只新增全局对象 `MistvaleAvenue`，调用者自行决定是否采用建议。无需复制游戏 HTML，也不需要在浏览器里安装 Node 或联网加载权重。

试用固定为 **guarded**。原校准程序选择的是 **base**。游戏默认 AI 和原训练配置均保持原样。适用范围为城镇有操作次数限制的 2 至 4 方对局，使用本席第 1 回合记录和第 5 回合开始时的公开信息。本包不读取棋盘、生成采购报价或下发命令，宿主须提供这些公开特征。

## 直接试用

加载脚本后可在页面控制台运行下列合成示例。此处将未指定的标量填成零只是为了展示接口。实际接入应由受保护的观察接口生成每个特征。

```js
const api = globalThis.MistvaleAvenue
const values = (name, known) => Object.assign(
  Object.fromEntries(api.schema[name].split(' ').map(k => [k, 0])),
  known
)
const input = {
  rule: 'leaders', race: 1,
  invest: {round: 1, players: 2, team: 6, cash: 40},
  enlist: {
    x: values('x', {round: 5, players: 2, size: 40, rich: 2, actions: 2,
      capital: 1, team: 8, cash: 36, gold: 22, income: 6, ranged: 3, free: 2,
      approach: 4, gap: 25}),
    stats: values('stats', {walls: 1, powerNow: 150, far: 2})
  },
  offers: {
    guild: {metrics: values('metrics', {bodies: 1, cost: 16, cash: 6, used: 2, power: 30})},
    line: {metrics: values('metrics', {bodies: 1, cost: 9, cash: 13, used: 1, left: 1, guards: 1, power: 18})}
  },
  avenue: values('avenue', {found: 1, eta: 2, pressure: 1, exposed: 1}),
  intent: values('intent', {out: 3, behind: 5, farthest: 8, front: 14, danger: 2}),
  field: {w: 40, h: 38, home: {x: 5, y: 4}, rivals: [{x: 30, y: 20}]},
  zone: [{x: 15, y: 11}, {x: 17, y: 13}]
}
const result = api.decide(input)
console.log(result.arm, result.chance, result.intent, result.sites)
```

示例输出为 `base`，接战估计为 0.384009845，共 9 个候选点，首个为 (15, 11) 的 cross。改变两种报价或威胁信息后可再次调用 `api.decide(input)`。示例没有取自实战档案。

## 输入和输出

`api.schema` 列出六组所需数值字段。传入真实数据时，保留现有特征单位，开关使用 0 或 1。超出字段列表的属性不会送入模型。缺值、非有限数、回合不符、无城镇次数限制或坐标越界会报错，宿主可维持原有控制器。

|输入|如何得到|
|---|---|
|`rule`、`race`|当前规则 leaders 或 eliminate，本席阵营索引 0–5|
|`invest`|第 1 回合 [look](../../../../scripts/mistvale-evolution-inlet-grid-view.mjs) 的 invest 快照，仅用 round、players、team、cash|
|`enlist.x`、`enlist.stats`|第 5 回合本人开始行动前的 [inspect](../../../../scripts/mistvale-evolution-inlet-pivot-view.mjs)|
|`offers.guild.metrics`、`offers.line.metrics`|同一时点的 [preview](../../../../scripts/mistvale-evolution-inlet-supply-view.mjs)，使用两个独立的公开副本预演。failed 表示该方案预演失败|
|`avenue`、`zone`|[corridor](../../../../scripts/mistvale-evolution-inlet-avenue-view.mjs) 的 summary 和最多 12 个按顺序排列的地表坐标。无预测区域时 zone 传空数组|
|`intent`|由 [disposition](../../../../scripts/mistvale-evolution-inlet-avenue-intent.mjs) 基于己方和可见敌军计算的行军状态|
|`field`|地表宽高 w、h，本席公开出生点 home 和对手公开出生点数组 rivals，只使用零起算的 x、y。采用奇数列偏移六边格。不要传入未探索地形、隐藏单位或种子|

所有动态特征均来自本席公开视野。第 5 回合前已经出局、未取得投资快照或不符合规则时直接保留原 AI。宿主仍需按当前规则校验实际下单的合法性。

- `arm` 为 base、guild 或 line，分别表示维持原版、优先英雄、优先普通兵。guarded 使用实时 intent 方案的系数，切换门槛为 0.095。
- `chance` 估计原版继续执行时，从第 5 回合本席开始，随后五轮内出现涉及本席的普通攻击的可能性。该值参与采购推理。
- `intent` 分别给出 defend、raid、cross 的倾向分，表示更接近己方出生点、敌方出生点或其他区域。三个值分别截断，没有归一化为总和 1。
- `sites` 给出最多 12 个不同的候选接战位置，按顺序排列。每项含 x、y 和类别 k。若要与旧区域保持相同候选预算，取 `result.sites.slice(0, input.zone.length)`。这些位置是接战假设，不能视为合法移动指令。地点排序由独立的意图模型完成，不直接改变采购选择。

## 校验

脚本 SHA-256 为 `b4000b5d2fdb6556f387967747616ae4b7ddf2fc8b42a563a3a4a36721c25b3a`。只导出了 [Avenue Fit](../../../../scripts/mistvale-evolution-inlet-avenue-fit.mjs) 的 39 个接战系数、两组各 162 个采购系数、guarded 门槛和 [Avenue Aim](../../../../scripts/mistvale-evolution-inlet-avenue-aim.mjs) 三组各 22 个意图系数。原始观测、实战标签、搜索器、重试排序与轨迹均不随 JS 发布。

[验证记录](verification.json)对应第 205–210 批 SEARCH 历史回放，共 144 张图、432 席。逐项核对 432 次采购选择、432 个接战估计、1,296 个意图分数与 5,162 个候选点的位置、类别及顺序，全部与归档一致。372 席维持原版、40 席选英雄、20 席选普通兵。测试使用禁网的本机 Chromium 内核浏览器，禁止网络连接并拦截请求，记录到零请求、零页面错误。另在禁用动态代码生成的隔离环境中复核相同输入。该结果验证移植一致性，不能推算独立对战胜率。

在有完整本地训练档案的仓库根目录运行以下命令。构建使用 esbuild 的 browser 平台，检查命令需要本机 Chromium、Chrome 或 Edge。两个命令都使用只读校验模式。

```powershell
node scripts/mistvale-evolution-inlet-avenue-web.mjs --verify
node scripts/mistvale-evolution-inlet-avenue-web-check.mjs --verify
```
