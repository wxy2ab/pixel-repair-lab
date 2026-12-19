# 领主模式强对手开发对照

[新图清单](./manifest.json) · [既有地形摘要](./excluded.json) · [第一组控制计划](./panel-0/control/plan.json) · [冻结参数](./panel-0/control/weights.json)

这组实验考察在随机领主图上，仅替换一席决策器能否增加胜局。其余各席固定运行 `truce(base)`，即带视野遮挡的分阶段策略、收尾策略和 Shared 回退。所有席位均执行同版 `checked` 军令校验。模型、回退行为和合法性约束沿用[上一轮对照](../toll-eval/README.md)，地图和战斗全部重新生成。

选择这一对手的依据是[已有配对证据](../sentry-rivals/68939d52b74a0f50da63917519a278db0d49cfdc3f24ddde228e302bd000913a/对手审计.md)中分阶段策略对 Shared 的表现，以及近两组相同控制器的开发复测。现有数据无法证明它在所有规则下最强。这里仅使用领主胜利条件和一条战斗随机流，不代表发行版 V13.12 的正式验收，也不衡量人类水平。该目录不会替换游戏默认 AI。

## 样本如何确定

采集前固定 14601 至 14612 十二个开发批次。全体 432 个地形摘要互异，且避开此前记录的 13,980 个训练、开发与预留地形摘要，包括 Toll 的两组。生成器将地图种子约束在 `[0x80000000, 0xc0000000)`，与正式验收分区隔离。排重不读取正式验收图或战绩。地形摘要比较采用引擎生成的地块数组，不检验旋转、镜像下的近似相似度。

|组号|批次|用途|
|---|---|---|
|0|14601–14604|本轮全部 72 张领主图|
|1|14605–14608|四人不限次领主图前 8 张|
|2|14609–14612|四人不限次领主图后 8 张|
|双人扩展|14613–14638|[另行锁定的 52 张双人不限次领主图](duel/manifest.json)|

第 0 至 2 组各有双人、三方、四方各 24 张领主图，分别对应 48、72、96 个物理席位。每种人数下无雾、局部迷雾、全迷雾各 8 图，城镇不限行动 8 图、限次 16 图。扩展组的 936 张地形已与先前 14,412 个地形摘要排重，每批取两张双人不限次领主图。地形选择只依赖预先公布的规则。没有出现干预机会的席位仍计入分母。

## 如何复验

在仓库根目录运行以下命令。原生引擎无需加载加速器。三项核验均不训练模型、不生成新的战斗结果。

```powershell
node --test tests/mistvale-evolution-harbor-eval-control.test.mjs
node scripts/mistvale-evolution-harbor-eval-maps.mjs --verify
node scripts/mistvale-evolution-harbor-eval-control.mjs --block 0 --threads 3 --verify
```

去掉最后一行的 `--verify` 可在尚未封存时接续采集，换成 `--repeat` 可从头重打全部控制图比对整份记录。每图各席位策略相同，且各有独立记忆，因此只打一场完整自战即可读取该图全部席位的对照。受试席位更换时固定原席位、种族、开局与初始战斗随机状态。不同指令可能改变后续随机抽取。统计时同一地图上的席位必须一起重采样。

每份 `panel-0/control/games/<地图号>.json.gz` 包含请求摘要、完整原生指令、实发军令、纠错记录、终局和回放回执。复核从棋盘初态按顺序重放每条指令并核对终局，随后校验全部回执摘要。控制采集日志仅列任务计数和校验摘要，候选冻结前不揭晓控制战绩。

## 实测结论

**双人提前部署值得继续检验，四人第 5 轮蓄力的优势没有在新图上复现。** [双人方案](../../../../scripts/mistvale-evolution-harbor-driver.mjs)从第 2 轮开始分段接近，第 6 至 8 轮尝试集中出击。 下表使用限制射击预估视野后的版本。控制组与候选组都从头对局至终局，每对固定地图、席位、种族和战斗初始随机状态。救回表示控制组未胜而候选组胜，丢失则相反。胜率差的 95% 区间用[配对统计脚本](../../../../scripts/mistvale-evolution-campaign-stats.mjs)按人数分组，整张地图连同所有席位一起重采样 10,000 次。所有区间都包含零。

| 样本 | 地图 | 原胜局 → 新胜局 / 席次 | 救回 / 丢失 | 胜率差，百分点 | 95% 区间，百分点 |
|---|---:|---:|---:|---:|---:|
| [第 0 组全部领主图](panel-0/visible/a8943227072511957064246b2c260c81f16f8bf692d31d3522df19d414f4f1a5/summary.json) | 72 | 69 → 71 / 216 | 5 / 3 | +0.93 | −0.93 至 +2.78 |
| 其中启用新策略的双人不限次图 | 8 | 8 → 10 / 16 | 5 / 3 | +12.50 | −12.50 至 +37.50 |
| [双人不限次扩展组](duel/visible/f4dcec73d5e8536e7b86570c1e98ac61fd4ce56cadc6e7ec319e91d86236158a/summary.json) | 52 | 52 → 58 / 104 | 20 / 14 | +5.77 | −1.92 至 +14.42 |
| 双人不限次两组合计 | 60 | 60 → 68 / 120 | 25 / 17 | +6.67 | −1.67 至 +14.17 |
| [四人不限次完整组](../harbor-four/a896a28d48f2433bd7671337dfdc903cbc47c6eb9ac62761899b863f16d4509d/summary.json) | 16 | 16 → 14 / 64 | 12 / 14 | −3.13 | −12.50 至 +6.25 |

第 0 组的 16 个启用席位是其 216 席的子集，余下 200 席直接复用控制轨迹。该组两版各有 12 席超时。双人合计取[主组逐席记录](panel-0/visible/a8943227072511957064246b2c260c81f16f8bf692d31d3522df19d414f4f1a5/rows.json)和[扩展逐席记录](duel/visible/f4dcec73d5e8536e7b86570c1e98ac61fd4ce56cadc6e7ec319e91d86236158a/rows.json)中 `active` 为真的行，两个批次地形不重叠，参数与对手相同。该汇总只用于描述，不能把主组与其子集再次相加。120 次双人对局都从第 2 轮开始改变指令，双方均无超时。按图统计，新策略在 16 张图上两席均胜，36 张只胜一席，8 张两席都未胜。合计胜率为 56.7%，仍低于 70% 的双人目标。

[四人方案](../../../../scripts/mistvale-evolution-harbor-four-trial.mjs)把第 5 轮作为准备期，第 6 至 8 轮尝试集中出击。[前 8 张](../harbor-four/a896a28d48f2433bd7671337dfdc903cbc47c6eb9ac62761899b863f16d4509d/interim/summary.json)从 8 胜增到 11 胜，后 8 张从 8 胜降到 3 胜。完整结果为 21.9%，新增一次超时（525926 号图 2 号席）。[逐席记录](../harbor-four/a896a28d48f2433bd7671337dfdc903cbc47c6eb9ac62761899b863f16d4509d/rows.json)显示 58 席最早在第 5 轮改令，6 席在第 6 轮改令。只有 48 席真的执行了预留资源的回合结束指令。遇到直接威胁或可接战机会时，控制器可能提前交回原策略。不能把这组结果都归因于一次储蓄动作。

## 四人组为何先手更多却少赢两席

用[首次交锋回放](../../../../scripts/mistvale-evolution-harbor-contact.mjs)分别从 64 个控制组席位和 64 个候选组席位观察，逐令核对至终局。下面的资源折价包括可变卖的库存。首次攻击指我方第一次用普通攻击打到任一敌方主将，同轮击杀指该目标在这次己方行动阶段内死亡。

| 条件 | 原策略 | 蓄力出击 |
|---|---:|---:|
| 第 6 轮开局资源折价达到 175 | 0 / 64 | 28 / 64 |
| 全场第一次针对主将的普攻由我方发起 | 16 / 64 | 53 / 64 |
| 我方曾普攻过敌将 | 39 / 64 | 59 / 64 |
| 其中首次攻击的当轮击杀该主将 | 27 / 39 | 20 / 59 |
| 其中当轮击杀后最终胜利 | 15 / 27 | 9 / 20 |
| 其中当轮未击杀后最终胜利 | 1 / 12 | 5 / 39 |

积蓄资源确实增加了出手机会，但首次交锋的当轮击杀数减少了 7 次。即便当轮击杀，四人局还可能输给另一方。后两行按交战后的情况分组，不能用来估计提前攻击的因果收益。下一轮可以在开火前比较同轮完成击杀的概率、补给消耗，以及剩余敌军对我方主将的威胁。

<details>
<summary>重新计算四人首次交锋表</summary>

在仓库根目录的 PowerShell 中执行。输出每组的两个数依次为符合条件的最终胜局数和席位数。`first.out` 是全场首次普攻敌将，`outgoing` 是我方曾普攻敌将，`finish` 按当轮是否击杀拆分，`treasury` 按第 6 轮资源是否达到门槛拆分。

```powershell
@'
import {join} from 'node:path'
import {design} from './scripts/mistvale-evolution-harbor-four-trial.mjs'
import {get} from './scripts/mistvale-evolution-harbor-eval-maps.mjs'
import {native} from './scripts/mistvale-evolution-harbor-eval-control.mjs'
import {encounter,describe} from './scripts/mistvale-evolution-harbor-contact.mjs'
import {packed} from './scripts/mistvale-evolution-jobs.mjs'
import {installKnownForts} from './scripts/mistvale-evolution-known-forts.mjs'
const M=native(),{maps,dir}=design(),rows=get(dir,'rows')
installKnownForts(M)
for(const arm of ['base','harbor']){
  const labels=rows.map(({i,seat,results})=>{
    const {config}=maps.find(t=>t.i===i)
    const file=arm==='base'?'control/games/'+i:'games/'+i+'-'+seat
    const {game}=packed(join(dir,file+'.json.gz'))
    return {win:results[arm].win,...encounter(M,{proof:{row:{config,seat}}},game.data)}
  })
  console.log(arm,JSON.stringify(describe(labels)))
}
'@ | node --input-type=module
```

</details>

## 迷雾修正改变了哪一局

旧版射击评分可能把看不见的落点或途经未知格的路径列入比较。[双人候选入口](../../../../scripts/mistvale-evolution-harbor-select.mjs)仅在启用席位使用[视野限制](../../../../scripts/mistvale-evolution-harbor-clear.mjs)，要求预测射击时落点和路径已知，射线只能经过公开的格子。实际移动仍由引擎验证。未启用席位和对手保持原策略。修正后从开局重打所有 120 个启用席位，旧版另行运行诊断，核对它与旧档的完整轨迹一致。

[主组旧档](panel-0/trial/7b9f7b7937cc03d3e1d5513d8dc033c4f1a14a20bc670059b70ef05fc5dbcc36/summary.json)与[扩展旧档](duel/trial/a31052f35f82b6034276d67004f26e61cb414d5827757d3a1aa42205e89708d2/summary.json)共 22 席出现过上述可疑候选，11 席发出了不同的实际指令，只有 1 席胜负改变。全雾图 **526788 的 0 号席** 在第 7 轮首度分歧。13 号单位原先走到 (4, 11)，修正后改到 (3, 9)。旧版第 20 轮胜，修正版第 9 轮败，原控制组也在第 9 轮败。[修正后的完整记录](duel/visible/f4dcec73d5e8536e7b86570c1e98ac61fd4ce56cadc6e7ec319e91d86236158a/games/526788-0.json.gz)保留了两种评分的诊断。这里核查的是本次新增的射击和射程判断，不能据此证明游戏的所有旧决策路径都满足视野约束。

## 复验候选

以下两条原生复验命令均已通过，四个测试文件共 12 项通过。复验会从初态重放保存的行动、比对终局、摘要与应有的重打回执。若要重新运行策略生成指令，将 `--verify` 换为 `--repeat`。双人脚本重打全部启用席并重新收集旧版诊断。四人脚本对实际胜者改变、超时变化或存在军令纠错的配对重打双方。

```powershell
node scripts/mistvale-evolution-harbor-eval-visible.mjs --both --verify --threads 2
node scripts/mistvale-evolution-harbor-four-trial.mjs --verify --threads 2
node --test --test-concurrency=1 tests/mistvale-evolution-harbor-eval-control.test.mjs tests/mistvale-evolution-harbor-eval-trial.test.mjs tests/mistvale-evolution-harbor-eval-visible.test.mjs tests/mistvale-evolution-harbor-four-planner.test.mjs
```
