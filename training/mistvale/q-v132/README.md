# 雾河战记 V13.2 预判版 / Mistvale V13.2 lookahead

V13.2 继续使用 V13.1 的战略选择和战术网络，另加一个从同图对照学习的选择器，控制何时为未来的位置收益改变走位。旧版本可单独使用。没有重训旧版神经网络，没有改兵种、经济、命中、迷雾或胜负规则。

## 估值

- `v132-routes.js` 根据可见敌人的当前位置、移动力、地形消耗、过水和驻停规则、可攻击目标、视线、备选路径和汇聚程度，估计接下来一到两个回合的落点。同一个敌人的备选落点共用一份权重。每条路径最多展开约 192 个节点。路线权重是启发式估计，无法读出对方真实意图。
- `v132-potential.js` 评估各落点的敌方第一击、反击、下一次己方输出、合击和封路。应用游戏的战斗预测，考虑地形、昼夜、闪避、暴击、双防、克制、掩护和夹击。考虑死亡概率，攻击同一个目标的收益受其剩余生命限制，一个射手在同时覆盖多路时取一条。伤害折算为等效生命，第二回合机会按 0.54 计入。当前预测只展开常规武器交换，不推演下一回合的购买、传送或主动施法。
- `v132-value.js` 提供独立的估值接口。对动作的增量按 `Q调整 = Q原值 + 权重 × (折扣 × Φ后 − Φ前)` 计算。同一回合内的走位折扣取 1，重复计算某一位置不会不断得分。终局直接按实际胜负评分。这里的 Q 是对有限步行动收益的估计，不等同于已经收敛的最优 Q。战术特征与已有威胁值可能部分重叠，因此对局中仅对可比较的候选动作应用差值。
- `v132-policy.js` 会优先保留当前计划已经能攻击的目标和武器射程。在可行的相邻射击点中计算立即交换、位置收益和敌人改变攻击目标的风险。对可完整观察、局部至多 9 名己方非领主和 6 名敌方非领主的接敌，若回合结束前还有机动余量且没有直接攻击机会，另试单人及双人阵位。推演对方行动和己方还击，与原地等待比较，收益不足就保持原位。推演在临时棋盘上使用期望伤害和击杀阈值，不读取真实随机数。迷雾图保留射击点选择，停用回合末的完整还击推演。
- 最终六折选型在各组都选择了 `post`。因此正式版本沿用 V13.1 的原定射击点，在有余力的小规模无雾接敌中比较伏击和原地等待。迷雾图沿用 V13.1 的对局决策。其余改换射击点的方案和对应数据均保留用于复验，详见 [训练选型](train/fit.json)。通用贪心排序可使用迷雾下的可见信息，原有 MiniMax 仍只支持引擎允许搜索的无雾双人场景。这些估值均不显示在游戏界面。

## 数据与验证

同一地图、初始状态、阵营、座位、随机种子各试 12 种方案。训练有 252 张图和 3,024 局，每种参战人数各 84 张，其他各席由 V12.4 独立控制。输入仅用公开地图条件，按地图分六折，比较按城镇限额、胜利条件等分组的收益。依据各候选相对 V13.1 的同席胜负变化估计优势，对小组向整体均值收缩，并惩罚波动。只有胜局有最多 0.04 的速度奖励，超时且仍在场得 0.08。交叉验证用于选择分组参数，不能当成独立对战结果。

| 方案 | 训练胜场 | 说明 |
|---|---:|---|
| prior | 144 | V13.1 |
| ambush | 131 | 回合末按路线收益主动布阵 |
| advance | 130 | 额外调整前进中的站位 |
| guard | 143 | 提高出击门槛 |
| combined | 140 | 补射和近卫布防，忽略改道 |
| counter | 137 | 补射和近卫布防，重估改道 |
| watch | 138 | 仅近卫布防，重估改道 |
| lane | 149 | 保留原攻击目标，选择更有后续价值的射击点 |
| cover | 154 | 严格限制额外暴露，保留更安全的射击点 |
| tempo | 144 | 保留移动力与推进距离，忽略预计会被消灭的目标 |
| reserve | 145 | 在 tempo 基础上严控暴露 |
| post | 148 | 保持原射击点，在局部接敌中推演回击 |

首轮使用表中前 9 组。选型时 157 胜，基线为 144 胜。首轮独立评测在另外 216 张地图上只取得 333/648，基线 V13.1 为 338/648，超时分别为 42 和 34 局。仅看提高当前射击点对后续交战的价值，可能多耗移动力或延迟推进。该轮对局存放在 `test/`，快照在 `first/`，不再作为最终评测。后续改进没有使用该轮终局作为训练样本。

修订版增加三个候选。tempo 和 reserve 保留原攻击目标，不能额外消耗移动力，也不能增加到最近可见敌方领主的距离。若当前没有可见敌方领主，就使用近期交战目标。按预期输出已经可以消灭的目标，不再影响后续进路评分。reserve 还限制额外暴露。post 保持原射击点，在无雾的局部接敌中搜索预先布阵。正式选择器只在这三个方案间选择。训练脚本通过 force 单独测每个组件。最终选中的 post 在训练中实际干预了 25 局，抢回 6 场、丢掉 2 场，超时从 17 场减至 16 场。

post 的候选排序先把位置收益差加到即时代价上，选取一组两人配合方案与几个单人替代方案。随后在临时棋盘上按敌方先行动、己方再还击的顺序模拟，允许临时改道。只接受比等待多出 3 点以上预期净交换收益的方案，最终排序使用 14% 初步评分和 86% 模拟收益。模拟不承诺对手按预计路线行动。实际执行第二人走位前会重新检查可达性。

### 伏击小图

每个局面都没有直接射击机会。用真实移动与攻击规则结算敌方行动及己方还击，每种布阵使用相同的 6 个随机种子，比较己方与敌方生存者剩余 HP 总和之差。每组 96 张图，含单桥、双路、林地、开阔地各 24 张。第二组增加高地，改变敌方行动顺序及优先攻击目标。局部实验不含经济和长期任务，使用固定战术脚本。各格是相对原地等待的平均净 HP 变化。

| 对手 | 单人贪心 | 双人候选搜索 | 加入敌方回击和己方还击推演 |
|---|---:|---:|---:|
| 初始脚本 | −6.09 | −10.63 | +4.17 |
| 改变顺序和攻击偏好 | −3.11 | −7.54 | +2.36 |

第二组 35 张图改变站位，21 张改善、12 张变差、2 张持平。初始脚本与推演用的对手模型相近，第二组仍未覆盖所有对手。存档见 [第一组](drills/positions.jsonl) 和 [第二组](drills/other-positions.jsonl)。

### 整局对战

正式评测使用 216 张独立地图。双人、三方、四方各 72 张，新旧两版各自打遍每张图的全部座位，均为 648 局。其他位置均由 V12.4 分别控制。V12.4 同席胜率先在同图同座位的其余换位对局上取平均，再跨座位加权。超时计入总局数，不计胜。置信区间按地图分参战人数进行 4,000 次配对重采样。标准引擎全程关闭训练加速。

| 组别 | V13.2 | V13.1 | V12.4 同席胜率 | 相对 V13.1 变化及 95% 区间，单位为百分点 |
|---|---:|---:|---:|---:|
| 双人 | 94/144 | 96/144 | 31.3% | −1.4 [−3.5, 0] |
| 三方 | 107/216 | 108/216 | 23.1% | −0.5 [−3.7, +2.8] |
| 四方 | 114/288 | 114/288 | 17.0% | 0 [−2.4, +2.1] |
| 全部 | 315/648 | 318/648 | 22.2% | −0.5 [−2.0, +0.9] |

V13.2 有 41 局超时，V13.1 有 40 局。504 局含迷雾的对战逐条指令与 V13.1 一致。144 局无雾对战中，V13.2 赢 67 局，V13.1 赢 70 局。新模型实际改变了 76 局指令，新增 12 个胜局，丢失 15 个胜局。仅做单人调整的 52 局中各为 8 个。涉及双人协同的 24 局中分别为 4 个和 7 个。该分组按局内行为事后统计，不能单独推断双人行动的因果效应。短期净 HP 改善还没有转化为可靠的整局胜率增益，因此 V13.2 保留为独立可选试验版。

正式报告见 [新模型对战](confirm/final.json)、[原模型对战](confirm/prior.json)、[独立性与文件审计](audit.json) 和 [可离线打开的双语战报](../../../release/Mistvale-V13.2.html)。两轮测试采用不同的地图，胜场没有合并计算。

## 复现 / Reproduction

Node 24.14.1，仓库或解压的训练包根目录。以下命令只读，切换到 `--write` 可在副本上重建。训练与报告可分开复验。

```sh
node scripts/train-mistvale-v132.mjs --verify
node scripts/benchmark-mistvale-v132.mjs --verify
node scripts/benchmark-mistvale-v132.mjs --validation --verify
node scripts/arena-mistvale-v132.mjs confirm prior 72 8 --summary --verify
node scripts/arena-mistvale-v132.mjs confirm final 72 8 --summary --verify
node scripts/audit-mistvale-v132.mjs --verify
node scripts/report-mistvale-v132.mjs --verify
```

要完整重放正式对战，移除两条正式命令中的 `--summary`。训练重放可用下列 PowerShell 命令。

```powershell
foreach ($arm in 'prior','ambush','advance','guard','combined','counter','watch','lane','cover','tempo','reserve','post') {
    node --import ./scripts/mistvale-v13-fast.mjs scripts/arena-mistvale-v132.mjs train $arm 84 8 --verify
    if ($LASTEXITCODE) { throw $arm }
}
```

独立使用通用估值接口的 Node 示例。传入已有引擎局面和候选动作。网页已内置这些模块。

```js
import {M} from './scripts/mistvale-v132-runtime.mjs'
await import('./scripts/mistvale-ehp-runtime.mjs')
await import('./games/mistvale/ehp-six.js')
const s=M.createExpedition({seed:13203,size:0,sides:2,mode:'war',victory:'leaders'})
const actions=M.moves(s,1).map(({x,y,z})=>({kind:'move',id:1,x,y,z}))
const greedy=M.v132Value.rank(s,actions,{samples:4,discount:.95,weight:.6})
const search=M.v132Value.search(s,{depth:2,width:4,replies:2,samples:1,discount:.95,weight:.6})
```

V13.2 is an offline extension of V13.1. The prior network stays frozen. The selected strategy keeps its firing orders and uses a short reply search to compare coordinated staging with holding in small, fully observed encounters. Fog games retain V13.1 decisions. The two sets of tactical trials are separate from the held-out full games. On 216 fresh maps, V13.2 won 315 of 648 seat rotations against V12.4. V13.1 won 318 under identical conditions. The paired difference of −0.5 percentage points (95% interval −2.0 to +0.9) gives no evidence of a full-game improvement.
