# 训练接续与封存

本目录独立消费已经结束的搜索训练对局，不启动游戏，也不改正式 AI。原训练进程照常生成格局全表、配对记录、限次模型和 variety 对局。接续进程需要原进程继续产出，原进程中断时它会等待，可以先后重启两边。

## 运行

在仓库根目录运行。默认只读预检。

```powershell
node scripts/mistvale-evolution-inlet-relay-flow.mjs --check
node --test --test-concurrency=1 tests/mistvale-evolution-inlet-relay-flow.test.mjs
```

正式接续只需启动一次，崩溃后运行同一命令。每 15 秒检查一次缺少的输入，直到末页和下一版模型都封存完成。单次处理现有输入可把 `--follow` 换为 `--run`。只读重算已有接续归档使用 `--verify`，遇到未封存部分会给出等待状态。

```powershell
node scripts/mistvale-evolution-inlet-relay-flow.mjs --follow
```

首版目录名为 `d77a809a5e926aa3e568d27c09faf9534a6b36d25759e27534b0f5f6dea0ea12`，由接续脚本及模型依赖的内容决定。预检和测试没有启动正式训练。

## 样本与时间

- 只接受固定的搜索训练源。逐批验证第 184–210 批 grid、paired 和 purse 的计划、全表摘要、原策略预测与前后模型链接。第 210 批及 `ready-211` 全部到齐，才会用 972 张图的 2,916 席训练首版。其中 1,944 席为限次。预检只能在内存里试算已有的完整前缀。
- 使用 variety 的真实 1,080 页顺序，首三页来自第 217、238、240 批。每 18 页一组，共 60 组。每个模型只学习前面已整组结束的页。训练时钟从 211 到 271，地图原批号另存为 `source`。
- 先落盘 `group-NN/model.json` 和 `plan.json` 的全组决策，再检查各页目录或封存标记是否存在。已有目录的整页记入 `trainOnly`。将这个边界写入 `ready-N.json`，以后重启不重新划分。到冻结后才启动的页记入 `forward`，这些仍是训练数据。两类记录均可用于下一组训练。第一版封存前预检看到的页不具备前瞻资格。
- 读取完整页时校验原生归档的计划、对局结果摘要、前页链接、地图、席位与全部走法。采用格局全表中已付费的结果，不新增实战或逐令复验。`base` 是原始默认指挥，`original` 是 variety 当时预测，`player` 是接续流预测。增减和轨迹变化相对 `original`，`any` 是尝试所有方案后能胜的席数。单席替换结果不能视为所有席同时替换时的胜率。
- 限次沿用紧限额 quota、宽限额 army 及附加搜索 fitExtra。不限次根据规则分组，沿用 variety 的 learn 对已见公开场景生成出战与搜索顺序，未见组合回退到同组公共先验。部署预测只传公开规则和自己的种族。限次搜索预算在已封完整记录中模拟，`prospective` 单独在前瞻子集分配，避免已知页占用该子集的名额。训练时保留全部方案。
- 每组的 `pages.json` 保存原始对局摘要，`report.json` 保存对照统计与限次搜索分配，`closed-N.json` 链接前次封存。最后 18 页训练完仍会额外冻结 `ready-60.json` 和 `group-60/model.json`，这时应包含 2,052 张图、6,156 席，其中限次 4,104 席。

## 下一库接入

完成日志中的 `key` 是 `handoff.json` 摘要。转移到另一处只需保留 `handoff.json`、`state.json` 和 `group-60/model.json` 的相对目录结构。下一库应固定该摘要，另设独立训练目录，并用 `state.history` 中的地图编号、种子和地形摘要排除重复。恢复训练还需要完整历史，单次开局预测只依赖模型。

```js
import {loadRelay} from './scripts/mistvale-evolution-inlet-relay-flow.mjs'
import {choose, commit, train} from './scripts/mistvale-evolution-inlet-relay-model.mjs'

const {model,state,key}=loadRelay(directory,expectedHandoffDigest)
const choice=choose(model,publicRules,ownRace)
const nextPlan=nextMaps.map(m=>commit(model,m))
// 冻结 key 和 nextPlan，完成下一组全部实战并用 observe 汇总后再训练
const nextModel=train([...state.history,...newObservations],state.index+1)
```

`publicRules` 提供 sides、victory、mode、size、fog、richness 与可选 townLimits。下一组用 `observe(map, rows, state.index, choices.map(t=>t.player))` 创建记录，`rows` 需含该图全部合法走法、全部席位的终局结果。迁移到正式玩家仍需另行验证。

## 首次预检

第 205 批闭合时，预检实际读取第 184–205 批共 792 张图、2,376 席。1,584 个限次席位重拟合的两套模型参数与原档 `ready-206` 一致。已核对 variety 的前 14 个完整页，另有 1 页已开始。5 项合成测试检查首组门槛、断点、边界固定、缺席和摘要损坏、末组与封存后模型、公开推断。最终实际第 210 批和第 1,080 页的数据仍需等待上游。
