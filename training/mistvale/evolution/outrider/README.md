# 领主模式的连续进攻复盘

在[前序训练档案](../duties/d63582cdde3fa4be85b468d848d332d676b9b21248b40faaecdcfd77b21a73e4/recovery/4aeb165f171e6fe55e274031997e2f470f1004e92053a55748e8b6d908caa3a7/summary.json)的 38 个未解席位中，10 个以击败其他领主为目标。本批为其中 **3 个席位找到胜局**，共 7 条不同获胜轨迹。7 条均在关闭排名缓存、未加载加速模块的独立进程中重新对战，核对完整指令、事件、逐回合日志与结果的哈希。另 7 席仍未解决，分别为 2-88、2-106、3-49、3-67、4-81、5-44、6-90。

这些是对固定训练图的多次尝试，采用相同地图、阵营座次、对手与初始随机状态。后续分支根据旧局选取已成功的前缀及重搜时点。分支内只用当前可见状态、公开出生地与合法命令。迷雾下允许向未探索的公开起点侦察，落点的未知地形不参与评分。没有读取开发或盲测对局。此处的胜局数不能换算为独立地图的胜率。

## 哪一步起了作用

| 训练席位 | 原局 | 首次在进攻中淘汰一方的分支 | 保留首杀并改进后续 |
| --- | --- | --- | --- |
| 6-45 | 第 22 回合出局 | 第 10 回合击败第一名对手，第 13 回合获胜 | 首次成型即胜，战损 9，存活 6 |
| 3-27 | 第 17 回合出局 | 第 8 回合六次攻击淘汰一方，第 31 回合出局 | 保留至第 8 回合末，第 12 回合获胜，战损 5，存活 11 |
| 5-106 | 第 22 回合出局 | 第 10 回合八次攻击淘汰一方，第 26 回合出局 | 保留至第 10 回合末，第 17 回合获胜，战损 4 |

- **6-45** 的[普通突进](eb537a41550569b49c000d870d572357f1df8295574e0c92d6dcef3c82ee24eb/wave/6-45.json.gz)已能在第 4 回合开始攻击敌方领主。第 5 回合第二击前对方只剩 19 点生命，到第 6 回合下一击前已有 81 点。[胜局](4ed1e07f1ca849ef209829a1dd378ee9949870a2784e87b9cde7961cfdb30329/storm/6-45.json.gz)第 4 至 7 回合投资建筑，第 8 和第 9 回合各制造一瓶风行香，第 9 回合连续用掉两瓶，第 10 至 13 回合逐回合再造再用。第 10 回合由 9 号和 11 号两次攻击击败 13 号。第 12 回合 39 号出击，第 13 回合 25、42、37 号连续攻击击败 1 号。
- **3-27** 的[第一条联动分支](4ed1e07f1ca849ef209829a1dd378ee9949870a2784e87b9cde7961cfdb30329/storm/3-27.json.gz)虽然取得首杀，后续第二次进攻分散在多个回合。[获胜分支](0f2068251126d6f7a3273c39071d34ad2de3817c72d70312e97b2feebbd70c3c/regroup-1/3-27.json.gz)在第 9 和第 10 回合储备物资，第 11 回合连续补充四次全队移动，首次攻击第二名领主，第 12 回合再补一次移动，五次攻击结束对局。另一个分支[坚持到了第 37 回合](0f2068251126d6f7a3273c39071d34ad2de3817c72d70312e97b2feebbd70c3c/regroup-3/3-27.json.gz)，依然落败。只按出局时间选父节点会漏掉关键进展。
- **5-106** 的[首杀分支](4ed1e07f1ca849ef209829a1dd378ee9949870a2784e87b9cde7961cfdb30329/storm/5-106.json.gz)及第一轮四个后续计划都未获胜。下一轮允许接着使用先前储备的物品，调整集结时长与行进方向。[获胜例](c4c28e7cf5d003582d08fe9d1cb6a25431ba90ec6223b2f7211c0d381fcc3566/pursuit-0/5-106.json.gz)第 17 回合连用五瓶风行香，五次攻击前对方生命依次为 56、41、32、18、10，当回合结束比赛。[失利例](c4c28e7cf5d003582d08fe9d1cb6a25431ba90ec6223b2f7211c0d381fcc3566/pursuit-4/5-106.json.gz)第 15 回合先用四瓶，当回合只攻击一次，最终第 24 回合出局。该组同时改动了储备量、时点和路径偏好，现有对照不能把翻盘单独归因于第五瓶。

实际改进主要来自**保留已经取得局部成果的失败轨迹，重搜下一个目标的行动**。整队恢复移动力要依赖事先升级建筑、准备原料、跨回合完成交易。若只在准备进攻的当天询价，城镇行动上限可能不足以同时买齐并制造。新分支按真实报价分别做准备。下一步值得优先比较同一回合有几名单位能够抵达、形成有效攻击并在敌人下次恢复前完成目标。

## 计数和证据

表中的攻击席次按新控制器实际发出针对敌方领主的普通攻击统计，含保留的前缀。共 44 次正式试局，44 个不同指令哈希，37 败 7 胜。

| 正式组 | 尝试 | 攻击席次 | 使用风行香 | 胜局 | 归档 |
| --- | ---: | ---: | ---: | ---: | --- |
| wave，招募后向近处集结 | 10 | 7 | 0 | 0 | [wave.json](eb537a41550569b49c000d870d572357f1df8295574e0c92d6dcef3c82ee24eb/wave.json) |
| harry，小队骚扰并拦截接近的威胁 | 10 | 7 | 0 | 0 | [harry.json](eb537a41550569b49c000d870d572357f1df8295574e0c92d6dcef3c82ee24eb/harry.json) |
| storm，跨回合备货后集中推进 | 10 | 9 | 10 | 1 | [storm.json](4ed1e07f1ca849ef209829a1dd378ee9949870a2784e87b9cde7961cfdb30329/storm.json) |
| regroup，两张已取得首杀的图各试四个后续 | 8 | 8 | 8 | 1 | [step-4.json](0f2068251126d6f7a3273c39071d34ad2de3817c72d70312e97b2feebbd70c3c/step-4.json) |
| reserve，对仍未获胜的 5-106 继续试六个后续 | 6 | 6 | 6 | 5 | [step-6.json](c4c28e7cf5d003582d08fe9d1cb6a25431ba90ec6223b2f7211c0d381fcc3566/step-6.json) |

每组同目录下 `<arm>/<id>.json.gz` 保存完整对局，解压为 `{link,data,log}`。每项的 `link` 都按 `digest([row.key,data,log])` 重算。胜局各有 `proof-<arm>-<id>.json`，保存原生复验的 `{key,link}`。后两组另核对了从开局至首杀回合结束、所有阵营全部命令的逐条一致性。

[两图试跑](eb537a41550569b49c000d870d572357f1df8295574e0c92d6dcef3c82ee24eb/pilot.json)与 wave 复用相同记录，未重复计数。试验开发版 `outrider-pursuit` 的首个参数在第 17 回合收到结束回合的命令，内部却先记下拟使用的风行香，命令偏移 393 的校验拦住了该条。该组随即停止，首条原运行在落盘前被拒。以原脚本复现后隔离保存[拒绝原因](f63a2f2c259af4eda567cd3a477b0f77a3d044cd2cc9a3907ed0f31e89e19569/rejected.json)和[完整复现轨迹](f63a2f2c259af4eda567cd3a477b0f77a3d044cd2cc9a3907ed0f31e89e19569/rejected.json.gz)，没有作为胜负样本。修正后的 `outrider-reserve` 在普通控制器提议移动或使用风行香时拦截等待，不再覆盖已记录的自定义行动。未启动的其他参数不计。包括 7 条原生重算、一次被拒和一次复现，总计 53 次单线程完整运行。

## 复核

从仓库根目录执行，均为只读核验。

```powershell
node --test tests/mistvale-evolution-outrider-policy.test.mjs
node scripts/mistvale-evolution-outrider-games.mjs --phase wave --verify
node scripts/mistvale-evolution-outrider-games.mjs --phase harry --verify
node scripts/mistvale-evolution-outrider-campaign.mjs --phase storm --verify
node scripts/mistvale-evolution-outrider-regroup.mjs --until 4 --verify
node scripts/mistvale-evolution-outrider-reserve.mjs --until 6 --verify
node scripts/mistvale-evolution-outrider-rejected.mjs --verify
```

如需重新实战复验七条胜局，分别启动以下独立进程。

```powershell
node scripts/mistvale-evolution-outrider-campaign.mjs --phase storm --repeat
node scripts/mistvale-evolution-outrider-regroup.mjs --until 4 --repeat
node scripts/mistvale-evolution-outrider-reserve.mjs --until 6 --repeat
```
