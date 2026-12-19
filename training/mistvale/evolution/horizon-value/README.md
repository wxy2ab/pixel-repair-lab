# 真实对战短推演的分支价值

只使用训练区的既有原局与分支。地图编号、席位、对手指令、行动偏移、当前局还能持续几轮、终局标签均不进入评分函数。每个对照组固定地图、我方席位、原有 V13.12 对手和初始战斗随机流。改变动作可能改变后续随机数消耗，不能理解为每次攻击的掷骰也完全同步。

## 接入

在待比较分支的同一己方回合开始时，取引擎已经遮蔽的本席视图。下例中的 `live` 为第一条己方命令发出前的 `g.view()`。实际搜索应先单独处理已经获胜、出局或超时的分支，再为剩余分支打分。相同分数保留探索机会。

```js
import {measure} from './scripts/mistvale-evolution-race-view.mjs'
import {value} from './scripts/mistvale-evolution-horizon-value-model.mjs'
import {frozen} from './scripts/mistvale-evolution-horizon-value-fit.mjs'
const {model} = frozen()
const score = value(model, measure(M, live))
```

分数越大，搜索优先级越高，数值本身没有校准成胜率。`measure` 和 `value` 可分别内联，权重是 JSON。使用实际拥有完整状态的训练引擎时，仍须把敌方库存和雾中不可见的单位遮蔽后再计分。此实验没有把分支评分器接入正式 AI。

## 如何比较

- 拟合使用 search-0、1 的 72 张训练图。逐回合模型从已完成分支读取己方回合初的公开观测，配对模型只在同一个分支起点后第 3、5、7 轮比较胜负有别的未决局面。各地图按人数平分权重，席内轨迹或配对均分，避免分支多的地图主导模型。两组线性系数固定各占一半。
- 验证使用 search-2、3、4 的 108 张不重叠训练图。每席汇总共享策略、立即行动、延后行动、原控制器和更换购买类型的记录，先按整局轨迹哈希去重。只回放保存的指令，不重新试走任何 AI。两批都来自训练区，不能据此预估独立对战胜率。
- `split` 以同图同席两条轨迹首个不同的真实命令所在轮为起点。`contact` 以原共享策略首次与其他玩家交战前一轮为起点。`early` 进一步只纳入该起点时已经发生分歧的配对。后两种时钟用于回顾性分析，现场决策没有未来首战时间。比较点是各起点再过 3 或 5 个己方回合。
- `pending` 只比较截止时都还可以行动、最终恰有一条获胜的分支。分数相同给半分。`includingResolved` 另纳入截止前已经知道胜负的记录，已胜优先、已败排后。每席内部的配对先求均值，再按同图有效席位取均值，最后等权平均地图。区间由按人数分层整图有放回抽样 5,000 次得到，差值也用同一批地图。
- `retention` 按共享策略的首战时钟比较同席候选。只在全部未决且最后既有胜局也有败局的组中计算保留一条和两条时留住胜局的概率。保留两条要求至少三条互异轨迹。同分按等可能抽取计算。不同策略在截止时可能共用同一前缀，绝不使用未来结局打破同分。该实验只说明旧分支的排序，未测量额外模拟成本、硬剪枝后的新策略表现或其他对手的可迁移性。

## 复核

在仓库根目录单线程依次执行。常规复核会核对已存观测、地图分离、重新拟合的系数及评估统计。最后一条可选，逐局从原始指令重建所有验证帧，耗时较长。首次生成时去掉 `--verify`，先生成观测，再执行拟合和评估。

```powershell
node --test --test-concurrency=1 tests/mistvale-evolution-horizon-value.test.mjs
node scripts/mistvale-evolution-horizon-value-fit.mjs --verify
node scripts/mistvale-evolution-horizon-value-eval.mjs --verify
node --import ./scripts/mistvale-v13-fast.mjs scripts/mistvale-evolution-horizon-value-data.mjs --verify
```
