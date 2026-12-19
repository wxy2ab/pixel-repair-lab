# River 训练的重复策略与强敌复核

**正式训练到第 40 期还没有策略晋级。** 对目前的分阶段对手，第 43 批四人训练局有改进迹象，双人和三人合计多出 8 个超时席位。新的批次先按人数冻结路线、实打代表对局，再采集对照。这个训练分支独立于正式 River，不会替换浏览器模型或消耗独立验收集。

## 同一条策略重复出现时，哪些对局需要重打

[第 1–40 期摘要链](audit/291f9ad24a62fff34aee727ca7b421f102eb3e05ffddcba22b0a0fc34be88bd0/result.json)记录了 5,120 场训练原局，同图反复搜索后，1,779 胜提高到 2,924 胜。不同候选在 2,560 场准入对照中合计 890 → 893 胜，转胜 257 席，丢胜 254 席，超时 162 → 166 席。搜索器只在第 3、9 期晋级。第 40 期训练 43 → 69 / 128，准入 25 → 25 / 64，超时双方各 4 席。[第 40 期报告](../river/stage-000040/summary.json)显示 7 席转胜、7 席丢胜。

从模型剔除期号和注释后，发现两组各六期实际参数相同。两种策略都只允许一次由 levy 改选 battery。按[策略评分](../../../../games/mistvale/v13-auto-policy.js)的入参顺序，a 是备选、b 是原选。按[局面特征](../../../../games/mistvale/v138-policy.js)，hall 表示己方建有大厅，risk 根据可见威胁的总攻击力与主将当前生命估算。

|条件|重复期号|原胜 → 候选胜|转胜 / 丢胜|额外超时|
|---|---|---:|---:|---:|
|没有大厅|4、7、24、30、31、34|117 → 131 / 384|48 / 34|+2|
|风险读数为 0|15、16、17、18、19、40|149 → 152 / 384|42 / 39|−3|

两行的地图不同，不能用净胜差判定哪条规则更好。这些准入汇总只用于核查。对照另取同一批训练图。

[模拟前检查](../../../../scripts/mistvale-evolution-harbor-river-distinct.mjs)给每份请求保留独立编号。仅当引擎、控制器及其依赖、地图生成配置和种子、地形、真实席位、对手签名与顺序、战斗随机流、实际模型参数全部一致，才共用一次模拟。只改变一个树阈值、一个判断字段或一个对手时都会保留新模拟。适用于确定性训练对局。对中局续走或随机策略，宿主还应把全部前缀状态、决策记忆和额外随机流放入输入。接收历史记录前，调用方须先核验原始文件、指令、运行环境和结果，再用 receipt 绑定这些证据。不能单凭期号、胜者或策略名称跳过对局。

[同局比较器](../../../../scripts/mistvale-evolution-harbor-river-pair.mjs)先读取这 12 期冻结模型，再给第 43 批全部 54 席生成 [648 份请求](pair/9f0a3c0f74c4fbb894d93e79092e983a30aba2af3714ca14dbc718dc3f001e16/plan.json)。实际有 108 个独立任务，540 份重复请求不再消耗模拟，也不重复计入成绩。两个模型即使在较早的对局中选择完全相同，仍各自跑完后面的新对局。每组用同样的对手和初始随机流，各实打 2、3、4 人地图各一张、全部 9 个席位。第 1 到第 6 组的 rows.json 和 summary.json 为累计记录，不能相加。每席保留首次策略修改、首次实际指令分歧和整局结果。改变指令可能改变后续随机数消耗。对比图来自已观察的训练分区，仅供诊断。

[同局对照第一组](pair/9f0a3c0f74c4fbb894d93e79092e983a30aba2af3714ca14dbc718dc3f001e16/block-1/rows.json)包含 1551、1555、1556 号图的 9 席。两种规则与原策略都拿到 2 胜。双方都在 1551 和 1556 号图的全部 6 席于第 5 回合把 levy 调整为 battery，当时大厅和风险特征都为 0。1555 号图的 3 席都未改令。两种规则在这 9 席产生了完全相同的实战指令。它们对其他局面仍可能有不同判断，因此后续所有地图仍要分别模拟。

## 对手有没有真正改变

[旧轨迹核验](signals/04a63bb5ac8c986945bb06708eb091e38f2e982136089225c1b70ba0fa2b1e1f/result.json)检查了第 0–13 批 504 张训练地图上的 1,512 条记录和 2,990,521 条原始指令。把空权重 V13.13 依次放到每个席位，其余用 V13.12，同图同随机流下 504 张图都出现整局指令哈希完全一致的现象，其中 23 张超时。这不能证明两个程序在所有局面中等价。

[第 43 批训练记录](trial/72dee8d94f18d3554e03556ccb5c2fa2b124a7f6ee231090027f68f2ca4b2875/summary.json)以分阶段部署、集火及 Shared 后备策略作为全体对手。每张地图先自战一次，再按物理席位分别换成原策略与单独的 Shared。共 18 张领主图、54 个配对席位、126 局，逐条原生重放通过，0 次军令修复。[首次指令分歧](signals/cabc996b0b92aefc40d473b7fc0aa3b3b80391fdc98671b7edde7b79b4e5db9b/result.json)显示分阶段对原策略改变了 53 / 54 席，其中 34 席在前 6 轮分歧。Shared 改变了 34 席，其中 21 席在前 6 轮分歧。

|人数|地图 / 席位|原胜 / 超时|Shared 胜 / 超时|分阶段胜 / 超时|
|---|---:|---:|---:|---:|
|2|6 / 12|5 / 0|4 / 0|5 / 2|
|3|6 / 18|5 / 0|3 / 3|4 / 6|
|4|6 / 24|2 / 1|4 / 0|6 / 0|
|合计|18 / 54|12 / 1|11 / 3|15 / 8|

[分组对照](cycle/afd90e1bb82a16546122fff3f23f1f594165f0ba9f58e54ef6bcfa249a58e84c/result.json)中分阶段救 8 席、丢 5 席，超时增加 7 席。分阶段的 8 席超时来自三张自战地图 1554、1555、1558。同图席位共享轨迹，实际是三场超时。四人只有六张图，不能从中认定胜率提高。三种执行接口在[同一训练席位](probe/9fd466865a16af81445f427682863a5265a14af2bcd9397bf843cbfaf0ca0855/result.json)分别重打，与对应原档的指令、干预和结果相同。

## 怎样接入下一批训练

[串行训练入口](../../../../scripts/mistvale-evolution-harbor-river-forward.mjs)在读入新一批标签前，先验证上一批生成的 [第 44 批策略](stream/6de7bae4c7739b4f3fa864d24c4eafee2c064a77ceac793c44abc40441ec56dc/policy.json)。新对手的记录不能沿用上一对手的准入状态，第 44 批下发的三个分组均为原策略。每批依次执行以下步骤。

1. 核对对手、代码、冠军、权重、分区与批号。预先写入全部席位方案和每种人数的代表席位，按批轮换地图与座位。已采集的历史批次不能倒填成前推试验。
2. 先用真实宿主部署接口跑三局，再按同一训练协议采集 126 局。每个专家都只能看到自己当时的观察。代表局用独立执行得到的完整指令、随机流、干预和结果核对，不重复计分。
3. 汇总双人、三人、四人的胜负、超时、首次差异及策略变化。当前路由评分只使用事先指定的专家。先前已通过和未通过的方案仍留在档案中。若两个专家同一分组同时合格，维持基准，等待直接比较。
4. 按[前推门槛及超时回退](README.md)写下一批策略和本批收据。每个人数组每期 6 图，两个不重叠的 24 图窗口最快在第 50 批结束后达到，最早第 51 批试用。触发回退后，冷却期和证据窗重新开始。通过训练筛查后仍需独立对照与正式晋级验证。

第 44 批的[预先分配](forward/ba119e6f978005394e9ce54089f077d527f7c6a6df45a7df5cd9d3be654e69dc/44/plan.json)指定 1584/0、1585/0、1589/0，三局完整指令分别有 119、1,808、2,721 条，均与后续抽样哈希匹配。后续是否完成，以每批 result.json 的可复验收据为准。第 44–51 批的两线程采集与两组旧模型的一线程同局对照有独立锁与记录，均不改动 River 主进程。

[第 44 批收据](forward/ba119e6f978005394e9ce54089f077d527f7c6a6df45a7df5cd9d3be654e69dc/44/result.json)已核对三局代表席位的完整指令、干预和终局。本批 54 席原策略 13 胜、5 席超时，Shared 15 胜、4 席超时，分阶段 17 胜、2 席超时。四人组原策略仅胜 1 / 24，两个备选各胜 6 / 24。双人组原策略胜 7 / 12，两个备选各胜 5 / 12。[第 45 批下发记录](stream/749f182e0bb237e792abc304cd23f309587ef4effcbabec315a259cef4a8f2c0/policy.json)仍在三个分组使用原策略。两批合计每组 12 张不同的图，仍不足一个完整准入观察窗。

## 验证方法

在仓库根目录用原生 Node 运行。第 43 批已复验的命令如下。

```powershell
node --test --test-concurrency=1 tests/mistvale-evolution-harbor-river.test.mjs tests/mistvale-evolution-harbor-river-forward.test.mjs tests/mistvale-evolution-harbor-river-distinct.test.mjs
node scripts/mistvale-evolution-harbor-river-audit.mjs --through 40 --verify
node scripts/mistvale-evolution-harbor-river-games.mjs --index 43 --verify --threads 2
node scripts/mistvale-evolution-harbor-river-signals.mjs --verify
node scripts/mistvale-evolution-harbor-river-signals.mjs --index 43 --verify
node scripts/mistvale-evolution-harbor-river-stream.mjs --through 43 --verify
node scripts/mistvale-evolution-harbor-river-probe.mjs --index 43 --verify
```

新实验的核验只针对已经有完整结果的前缀。下面分别以第一组和第 44 批为例。复核时用已封存的最大组号或批号替换上限，去掉 --verify 则按已落盘的完整前缀续算。

```powershell
node scripts/mistvale-evolution-harbor-river-pair.mjs --through 1 --verify
node scripts/mistvale-evolution-harbor-river-forward.mjs --through 44 --threads 2 --nativeCheck --verify
```
