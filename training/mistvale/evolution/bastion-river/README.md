# River 的跨期候选筛选

可以接入下一版训练器的是候选队列。用雾和人数限制招募决策的替补在另一批训练图上失败，已记为淘汰。现有训练进程、封存脚本和默认模型保持原样。所有实证仅使用同冠军训练对照，未打开开发、竞技评估、盲测对局。读取 River 各期摘要是为了核验签名链和确定当时的冠军，筛选不用摘要中的评估得分。

## 重复提交

现有主链在提交前只把完整候选与当前冠军比较。变异器和实验表对组件做过去重，river-distinct 也能报告重复。新增队列沿用它的完整控制器签名，按模拟器版本和当期冠军再次分组。组件部分重合只作记录，同一批次也只保留一个相同提案。

[第 1–33 期逐期判定](history/474df6505bc27dd24c6a9b237184e5c1e88f1d0cc76311c83a2fcbedc9d263df/history.json)中，16–19、24、30、31 共 7 期与此前完整策略相同。另有 10 期策略头相同但完整签名有变化，含第 32、33 期，都保留为新候选。第 4、7 期的相同策略跨过了一次代码升级，分开处理。这里统计的是实际历史顺序中可标记的重复数，换过候选后的未来可能不同。签名不能识别所有写法不同、行为等价的树。

## 同冠军训练对照

第 30、31 期的完整策略相同。尚无英雄会馆且基线选中 levy 时，切换到优先补远程兵、跳过优先建馆的 battery 方案，每局最多改一次。[第 31 期训练筛选](fit/48ae24d8ab7bfe668c94628ae1af3127daf0f101bccc0e57dfbb60987a55ef07/summary.json)用第 30 期提交的原模型，先比较 12 个固定条件，无一合格。看到这一结果后扩展到最多两个条件，累计 [69 个候选](fit/48ae24d8ab7bfe668c94628ae1af3127daf0f101bccc0e57dfbb60987a55ef07/comparisons.json)。保留改变和撤销至少各 4 条实际指令轨迹、至少翻胜 2 图、净胜超过原提案与冠军、超时不增加的策略。2 个合格，按净胜、丢胜、额外超时、改变轨迹的数量排序，封存首选“有雾且超过两人”。这是探索性选型，训练内有多次比较偏差。

[第 32 期独立训练复查](check/383fece50d83625b4ba9b97a8bbf354a98c12d2e03db3b8fe5fe21e230449316/summary.json)只测封存首选，用第 31 期提交的同一完整策略。两组的模拟器、冠军、对手和原策略签名一致。地图种子及地形哈希互不重复，每张图一个分配席位。以下翻胜和丢胜均相对冠军。

| 训练批 | 图数 | 冠军胜 | 原策略胜 | 原策略翻胜 / 丢胜 | 替补胜 | 替补翻胜 / 丢胜 | 替补额外超时 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 31 选型 | 48 | 18 | 15 | 3 / 6 | 19 | 2 / 1 | 0 |
| 32 复查 | 54 | 16 | 19 | 6 / 3 | 16 | 2 / 2 | +2 |

第 32 期中替补允许 31 图干预，26 图实际改变指令。与原提案相比翻胜 1 图、丢胜 4 图。双人局的原提案从第 31 期 17 图中净输 3 张变成第 32 期 18 图中净赢 2 张。把“上一批表现差”固化成禁用条件很容易丢掉下一批的收益。当前证据不支持直接部署替补，也不足以断定原策略稳定有效。后续应把同一模型跨批复测列为独立测量，优先测试新候选。

**如何复用对局。** 这里只允许空白冠军、一次纯策略干预、非负阈值。把开局就确定的公开条件加在每棵树的最外层，关门时所有投票为零，开门时每轮的所有选择维持原样。全局按这一条件复用同图同席的完整指令，不能这样拼接随回合变化的条件，否则第一处拒绝后仍可能在后面触发。原模型与冠军样本均经 compass-river-check 逐条验签。第 32 期还在原生引擎重放所选完整轨迹 98,852 条指令，核对全部 303 次非平凡策略菜单与终局。按人数和开关两侧取首个指令有差异的可用样本，5 图重算己方全部 5,437 条指令，结果完全一致。余下指令和对手使用封存轨迹。详见[逐图记录](check/383fece50d83625b4ba9b97a8bbf354a98c12d2e03db3b8fe5fe21e230449316/traces.json)。

## 下一轮入口

未来的独立训练器组装完提案、尚未分配对局时，调用 [queue.choose](../../../../scripts/mistvale-evolution-bastion-river-queue.mjs)。传入按训练证据预排序的完整候选数组，每个 stage 必须为上一封存期加一。可同时传入纯拟合、独立规则和联合版。已知失败替补要显式传入对应复查凭据。示例在项目根目录的 ES 模块中执行。

```js
import {ledger} from './scripts/mistvale-evolution-bastion-river.mjs'
import {choose,receipt} from './scripts/mistvale-evolution-bastion-river-queue.mjs'
const prior = ledger()
const key = '383fece50d83625b4ba9b97a8bbf354a98c12d2e03db3b8fe5fe21e230449316'
const result = choose({prior, proposals, receipts:[receipt(key, prior)]})
```

- `training-screen` 仅返回下一条待实打的 `weights`，仍需新图对照。
- `request-different-policy` 返回空权重。应切换拟合目标或变异分支，不能把不同模型记成冠军的相同结果。
- 仅指定 `replicate:true` 且缺少新候选时，允许 `explicit-replication` 重测已有策略。已确认失败的替补不会自动重试。
- 凭据与原引擎、冠军和历史期绑定。变更时会拒绝不匹配的凭据。队列快速核对本地记录，完整输入和重放核验另见下方命令。

[演示](demo/8d498e091fbfb589d9174d864faab7a7bdd4cd135723e331cd24f895400cbb8c/summary.json)把两份旧权重的期号临时设为 34，正确标出重复及前推失败并请求换策略。这是离线接口示例，未读取或改写实际第 34 期提案。当前 River 代码有指纹约束，不能直接热插入。未来版本应把选项列表与决策一并纳入运行指纹，单独保存复测日志。

## 复核

```powershell
node --test --test-concurrency=1 tests/mistvale-evolution-bastion-river.test.mjs
node scripts/mistvale-evolution-bastion-river.mjs --through 33 --verify
node scripts/mistvale-evolution-bastion-river-check.mjs --fit 31 --check 32 --verify
node scripts/mistvale-evolution-bastion-river-queue.mjs --through 33 --receipt 383fece50d83625b4ba9b97a8bbf354a98c12d2e03db3b8fe5fe21e230449316 --demo --verify
```

独立复查会先重算第 31 期筛选并核对已封存权重，再打开第 32 期。新训练批可用 `mistvale-evolution-bastion-river.mjs --fit N` 封存候选，再用 `mistvale-evolution-bastion-river-check.mjs --fit N --check M` 复核后一期。要求两批存在同原策略、同冠军的完整 Compass 训练对照，缺少证据即中止。脚本不会发起新对局或晋级。
