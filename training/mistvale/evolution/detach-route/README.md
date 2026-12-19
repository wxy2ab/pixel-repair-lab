# 歼灭战中先夺主动，再补员

仅使用 search 训练图，固定对手 V13.12。起点是[已核验主库](../relief/archive/03412aced31ffbb1a8c900ca6dac6f24f6851e28cd0b74ddf8b4423216fd4448/summary.json)，其中 165 席尚无胜轨。先根据[两轮重搜记录](../relief/ledger/d912458f4d71021d39ce942fa9563686c73391564e5982805dfabbeee678ef1a/summary.json)区分规则，取两轮均失败的全部 90 个未解歼灭席位。双人 13、三方 27、四方 50。按旧轨指令数从少到多分三批，全部从初始状态开始。地图号或旧局结果不传给实时控制器。

## 可以复用的决策

[detach](../../../../scripts/mistvale-evolution-detach-route-policy.mjs) 接收 M、团队接口、冻结意图模型、分支名和日志。主分支 `sever` 用公开视野下的集结、招募与风行香补给选择出发时机。多人在满足候选数量、行程和压迫分差要求时倾向先打高压方。双人没有选择对手的分支。

歼灭规则要求消灭所有敌军。敌方领主倒下后，该军由统一的残部逻辑接管。集结分支直接命令攻击领主后，若原格已探索且视野中不再有该目标，就停止专门突击并将控制权交还 Shared。接下来五回合每回合开始最多补一名普通兵，按公开价格、缺少的掩护/治疗/远程、同类数量、机动、射程与攻击力重排可招募选项，保留至少 2 金。之后 Shared 仍可自行买卖或招募。该切换是可观测事件，不能把没有触发切换的席位理解为都没杀过领主。

`sustain` 仅取消上面的切换和额外补员，保持原集结方案至其正常退出。固定在三方局触发切换的子集做同前缀对照，先确定席位再看新分支终局，逐局校验直至该次攻击结束、引擎随机流与下一己方指令之前的完整前缀。它检验整套切换的联合作用，未单独拆开补员和交还控制权。

## 实战结果

[主分支汇总](66b53f527414cbf706ba7629d8bf39b6967bed5ebd8fc8762649c1f47dd75704/archive/689429bf2d7334defb96d7f4bd20c550045c8eff3ca443fff5fa9b5f0b1857f2/summary.json) · [全部 90 席的尝试](66b53f527414cbf706ba7629d8bf39b6967bed5ebd8fc8762649c1f47dd75704/archive/689429bf2d7334defb96d7f4bd20c550045c8eff3ca443fff5fa9b5f0b1857f2/attempts.json) · [并入原始库的 648 席索引](66b53f527414cbf706ba7629d8bf39b6967bed5ebd8fc8762649c1f47dd75704/archive/689429bf2d7334defb96d7f4bd20c550045c8eff3ca443fff5fa9b5f0b1857f2/rows.json)

| 人数 | 未解席位 | 触发切换 | 切换后胜 | 全部新胜 |
|---|---:|---:|---:|---:|
| 双人 | 13 | 5 | 5 | 6 |
| 三方 | 27 | 8 | 0 | 0 |
| 四方 | 50 | 25 | 8 | 8 |
| 合计 | 90 | 38 | 13 | 14 |

共 65 张图，175,940 条各方指令，未含复算。主库 483 → 497 席有解，全席有解 92 → 101 图。下列实例均为搜索训练成果。席位经过失败筛选，不能当作独立对战胜率。触发切换与首领已倒下高度相关，仅凭分组统计无法确定切换本身的因果收益。

- [357/1](66b53f527414cbf706ba7629d8bf39b6967bed5ebd8fc8762649c1f47dd75704/sever/357-1.json.gz) 用两份风行香，第 8 回合触发切换，随后额外招募 wispwing、archer、infantry、gravepike。对方由残部控制器接管 12 回合，最终第 20 回合我方剩余 14 人取胜。
- [366/1](66b53f527414cbf706ba7629d8bf39b6967bed5ebd8fc8762649c1f47dd75704/sever/366-1.json.gz) 没有专门的击倒后切换，仍在第 32 回合胜出。该胜局不能归功于额外补员。
- 图 329 的 [1 号席](66b53f527414cbf706ba7629d8bf39b6967bed5ebd8fc8762649c1f47dd75704/sever/329-1.json.gz)与 [3 号席](66b53f527414cbf706ba7629d8bf39b6967bed5ebd8fc8762649c1f47dd75704/sever/329-3.json.gz)均在集结后夺得首个击倒机会。前者第 54 回合才打完，后者第 32 回合获胜。第一次突击成功后仍有很长的后续作战。

26 席在自定义控制范围内消耗超过 5 份风行香，全部没有触发切换，且全部失败。消耗次数随战局变化，不能直接得出第六份风行香有害的结论。可在下一轮于连续补给未换来射击机会时，尝试提前收队或转向其他前线。

## 击倒领主后继续进攻的对照

[三方逐席结果与分歧前缀](66b53f527414cbf706ba7629d8bf39b6967bed5ebd8fc8762649c1f47dd75704/follow/cf4fb06b24cd8cb131f3c3f634f0ef521131b6bcf5b6a9074aa9fb8f628a7ff2/rows.json) · [合计 98 局的完整索引](66b53f527414cbf706ba7629d8bf39b6967bed5ebd8fc8762649c1f47dd75704/archive/aef739a060c01917103e192f067daca4f2e54973692d256f39712ef22214ea22/summary.json)

三方局满足切换条件的 8 席，继续突击与转入补员都为 0 胜。8 条后续轨迹均改变，总指令从 7,795 变成 5,613。5 席更早落败，不能把更少的命令或更小的损失当作改进。三方这类失败应进一步检查首个击倒前的兵力分布，以及对剩余敌军的防御，当前结果不足以说明哪个因素决定了失败。

## 接口与复核

主库 summary.json 的 added 给出增量 id、arm、score、witnessed。rows.json 包含原有和新增凭证，summary.hash 是其摘要。attempts.json 逐席记录动作数、触发回合、额外招募、耗用的风行香及残部行动回合。elapsed 为累计回合数。训练侧载入时从 [归档脚本](../../../../scripts/mistvale-evolution-detach-route-archive.mjs) 导入 run，调用 `run(['sever-0-24','sever-24-56','sever-56-90'], true)`，返回 key、dir、rows、attempts、stats。合并时按同对手、地图与席位去重，旧胜局不降级。

以下命令从仓库根目录串行执行。首次寻优使用 mistvale-v13-fast，原生复算不加载该模块。--repeat 对本批所有胜局重新调用全部玩家从头实打，要求游戏数据、日志与指令逐项一致。--verify 用 sentry-atlas.evidence 从原始地图和战斗流逐指令复核新增胜轨。补充对照的 --verify 会重新验证主档及补充档。

```powershell
node --test --test-isolation=none --test-concurrency=1 tests/mistvale-evolution-detach-route-policy.test.mjs
node --import ./scripts/mistvale-v13-fast.mjs scripts/mistvale-evolution-detach-route-games.mjs --k sever --from 0 --to 24
node scripts/mistvale-evolution-detach-route-games.mjs --k sever --from 0 --to 24 --repeat
node --import ./scripts/mistvale-v13-fast.mjs scripts/mistvale-evolution-detach-route-games.mjs --k sever --from 24 --to 56
node scripts/mistvale-evolution-detach-route-games.mjs --k sever --from 24 --to 56 --repeat
node --import ./scripts/mistvale-v13-fast.mjs scripts/mistvale-evolution-detach-route-games.mjs --k sever --from 56 --to 90
node scripts/mistvale-evolution-detach-route-games.mjs --k sever --from 56 --to 90 --repeat
node scripts/mistvale-evolution-detach-route-archive.mjs --batches sever-0-24,sever-24-56,sever-56-90 --verify
node --import ./scripts/mistvale-v13-fast.mjs scripts/mistvale-evolution-detach-route-follow.mjs
node scripts/mistvale-evolution-detach-route-follow.mjs --repeat
node scripts/mistvale-evolution-detach-route-follow.mjs --verify
```
