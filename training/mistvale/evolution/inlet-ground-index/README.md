# 新地形训练索引

每张图只收 `ground-bank` 预定的一个物理席位。仅限 SEARCH。原版全席回放只提供本席的对照，其他席没有进入分母。各分支按历史结果加试，胜法覆盖不能作为实时 AI 的独立胜率。

## 当前入口

[含第七对及集火补录](./ccaf6d7bc0a8a6b70bc4a903ca98c02e941516d667fd68efeee9918c0693e3be/summary.json) 的快照收了 14 张图、14 个指定席、142 次尝试，去重得 121 条轨迹，其中 19 条胜、4 条超时。共 61 个决策前局面。原版 3 席胜，加试又救回 7 席，原胜局里 1 席有严格改进。未解席为 432591/1、432579/1、432505/2、432580/2。此时第七对采购已结案，救援仅封到第六对。

后续优先执行以下命令，保留集火补录并同步更多已封页。测试同时核验早期快照和增补快照。

```powershell
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-ground-index-intercept.mjs --snapshot
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-ground-index-intercept.mjs --verify ccaf6d7bc0a8a6b70bc4a903ca98c02e941516d667fd68efeee9918c0693e3be
node --import ./scripts/mistvale-evolution-input-cache.mjs --test --test-isolation=none tests/mistvale-evolution-inlet-ground-index.test.mjs tests/mistvale-evolution-inlet-ground-index-intercept.test.mjs
```

第六个来源是 [集火主档](../inlet-ground-intercept/README.md)。432537/1 原始 35 条尝试、30 条不同败局全部保留。新增 6 次尝试，4 条不同轨迹，其中 2 胜 2 负。本席共 41 次尝试、34 条不同轨迹、32 条败局。第 7 回合两种胜法损失分别为 5 和 2，后者在双指标下占优。`intercept-3/4/5` 完整动作相同，只增加一条轨迹。先导运行、胜局重算及两次动态触发对照不再加权。增补模块校验原始回执和动态重算记录，未另起对局。

新增记录关联各自 `counter-0` 或 `counter-6` 母分支。`liveEquivalent` 标记在主档动态复算中直接对照的两条记录。`signal`、`hits` 和 `recomputed` 仅供复核。此处 `entry` 是允许重新判断的首步，动态方案有时要等数回合才真正发令。两个不同母分支第 7 回合的局面不可混同。相同母分支下，强调多段伤害与偏重远程的方案可使用同一个 `fork` 比较。

## 五来源历史快照重建与验签

在仓库根目录执行。无参数只读，`--snapshot` 固定当时已封存的页数，按内容摘要写入新目录。重复执行会核对同名内容，保留原快照。验签重走指定范围，不依赖今天的最新进度。只重放已保存的动作前缀，不执行对局策略。

```powershell
node scripts/mistvale-evolution-inlet-ground-index.mjs --snapshot
node scripts/mistvale-evolution-inlet-ground-index.mjs --verify 37535d52c8d4067b44ff6db8cad3894c48ee8a5e483fb68bb1cb98e669e74074
node --test --test-isolation=none tests/mistvale-evolution-inlet-ground-index.test.mjs
```

只接受修正采购的 `ground-play/0e1a588b…`、`ground-rescue`、`ground-retime`、`ground-line`、`ground-counter` 五个指定版本。脚本固定五份计划及后三份结案摘要。验证地图、席位、成对计划、策略选择顺序、回执、指令、终局和前缀摘要。先收完整 `map-n.json`，地形对照需额外有 `closed.json`。救援需有整对的 `pair-j.json`，即使文件夹已经有部分回放也等到封页。两条增长中的队列独立计数。新增生产者版本需要另外审核和固定来源。

## 如何使用

- `plan.json` 保存截点、来源、链尾和三份输出摘要。目录名是计划的 SHA-256。报告摘要对 `summary.json` 去掉 key、cut、frames 后计算。摘要均按 JSON.stringify 计算。
- `records.json` 数组中每个对象对应一个指定席。按 `map.from` 和 `pair` 把同源两图放在同一训练或验证分组。保留 `map`、`model`、执行次序、完整参数 `q`、`arm`、来源、链接与 `control`。反击与先前防守比较，其余与原版比较。同图同席按完整行动哈希合并，`attempts` 里重复尝试仍保留、权重为 0。用 `hash` 关联 `traces` 的胜负、超时、回合、伤亡及动作总数。胜局的 `frontier` 同时考虑回合及伤亡，严格改进要求两项均不增加且至少一项下降。
- 回放位于 `training/mistvale/evolution/inlet/` 加上 `attempt.replay.file`。用 `verified` 和 `replay.key`、`map`、`replay.actor`、`arm` 校验。所有偏移均是 `one.data.trace` 中从 0 开始的全局动作序号。每个 `firstTurns` 元组依次为回合及该席首动作位置，`actions` 列出实际招募和雇佣，`notified`、`observations` 关联指令通知及回放观测。通知数量和策略引发的真实变化分开统计，限制移动也能改变走法。`diff` 保存首次与对照不同的指令。
- `signals.json` 用 `frames.opening`、`entry`、`fork` 关联 `id`，依次对应首个己方动作前、允许开始执行前、首次实际分歧前。未轮到本席行动或无分歧的相应值为空。前缀严格排除该步，两个分支共用之前的动作。只用 `x` 作为局面特征，重建时使用与对局一致的视野限制。距离 99 表示没有相应可见敌人，威胁用机动和射程的距离下界，未确保存在通路。主将缺席时仅保留基础字段。
- 时间、分支和目标的选取可能已利用历史终局，`fork` 也只有事后才知道。学习实时选策优先对齐同一 `opening` 或相同的 `entry`，保留无变化的结果。不要把种子、全图统计、档案标识、是否触发、终局、事后选的行动时机或分支成功率当成观测。只在全部指定席均有的原版与四个采购分支上做无缺项比较。按补救或改进任务单独比较后续加试。
- `coverage` 按思路区分采购、射程优先突击、机动优先突击、护卫、协同、驻守及三类反击。时间、轴向、护卫移动、资源保留、驻守半径及母分支等变化计作执行变体。`single` 表示本席只有一个变体，`same` 表示多变体形成同一轨迹，`unchanged` 表示都与对照相同。原版单列。相邻回合试投属于时机变化，仍由同一套代码决策。

## 集火补录前的历史截点

[前六对](./37535d52c8d4067b44ff6db8cad3894c48ee8a5e483fb68bb1cb98e669e74074/summary.json) 共 12 个指定席、126 次尝试、109 条不同轨迹。其中 16 条胜、1 条超时。固定测试重建这份快照。

[增补第 13 席](./b979d08887a46b1a0f5c1c25acbc2970519ab157b84a09648a4f9fbe33e008f8/summary.json) 共 131 次尝试、114 条不同轨迹、17 条胜、3 条超时，关联 56 个决策前局面。原版 3 席胜，加试另救回 6 席，原胜局中 1 席严格改进，4 席仍未解。新增的 432562/2 只有原版赢，两条英雄路线均超时。此时第七对尚未封存，不列入跨图对照。

| 图 / 席 | 尝试 | 轨迹 | 胜轨迹 | 观察 |
|---|---:|---:|---:|---|
| 432519/1 | 15 | 13 | 5 | 4 条首批战术救援都赢，提前机动突击再添 1 条 |
| 432507/1 | 15 | 13 | 1 | 仅机动优先提前到第 5 回合突击获胜，第 6 回合原方案失利 |
| 432537/1 | 35 | 30 | 0 | 轮到本席第 5 回合前已输，4 条采购均未接管。另有 8 条驻守和 12 条反击，仍未胜 |
| 432546/1 | 5 | 3 | 2 | 补兵两版同轨，均在第 8 回合获胜，伤亡从 6 降到 4。英雄两版同轨，均输 |

第 3 对的补兵偏好相反。432573/1 只有填补缺口的版本赢，432564/1 只有留钱版本赢。432591/1、432579/1、432505/2、432508/2 各自只试过一个射程优先时机和一个机动优先时机，其中 432505/2 的机动优先甚至与原版同轨。可像 432507/1 一样先向前或向后挪一回合再比较，保留已胜的 432508/2 对照。
