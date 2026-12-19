# 雾河战记 · 职责配合、换购与反复重搜

**职责配合能找到独有胜局，但本轮实战没有达到预期。** 在 180 张训练图的五种走法中，49 席只有职责配合分支能赢，29 席只有换购能赢。新模型在另外 72 张开发图上赢 75/216 席，上一版赢 83 席。没有替换默认 AI。

[逐席看五种结局和三回合购买记录](mandate-report/f1c967673ef04fcca75426c50a75d68b1d2eb69db37e3c85738d973a85e13843/五种结局与换购.html) · [三个固定难局的购买对照](SUPPLY.md) · [领主受威胁的预测与漏报](VIGIL-INTENT.md)

## 同一局怎样越搜越好

每张训练图让模型轮换全部席位。每个席位的地图、敌手与初始战斗随机状态保持不变，指令变化可能改变后续随机数的消耗。胜局优先，再比较终局回合，同回合优先低战损。每次保留旧轨迹。下文图号沿用存档的 i，席位从 1 开始显示，文件中的 seat 从 0 开始。

| 搜索进度 | 至少一席有解的图 | 每个席位都有解的图 | 有解席位 |
| --- | ---: | ---: | ---: |
| 五种走法 | 179/180 | 39/180 | 329/540 |
| 第 93 图各席再搜 12 次 | 180/180 | 40/180 | 331/540 |
| 五种走法都相同且都输的 48 席，各试两次 | 180/180 | 42/180 | 336/540 |
| 尚未赢的 204 席各试一个新选择 | 180/180 | 55/180 | 352/540 |

[前两轮重搜统计](mandate/71a24b5116cd1f7dec3b2dc5287c12c96904cbf0c540c1cfb94945899f02ee27/coverage/0a65d054cf1f229171800a2c2ddd064626c06c201c882699e110356798e21c87/summary.json) · [每席最优记录与历史](mandate/71a24b5116cd1f7dec3b2dc5287c12c96904cbf0c540c1cfb94945899f02ee27/coverage/0a65d054cf1f229171800a2c2ddd064626c06c201c882699e110356798e21c87/rows.json) · [204 席的进一步重搜](mandate/71a24b5116cd1f7dec3b2dc5287c12c96904cbf0c540c1cfb94945899f02ee27/coverage/0a65d054cf1f229171800a2c2ddd064626c06c201c882699e110356798e21c87/refine/c569e56cadc4ebdc48d68ed9266c5e4cf9134cf6d91b98c0d8d92575e8456e64/pass-1/summary.json) · [还待解决的 188 席](mandate/71a24b5116cd1f7dec3b2dc5287c12c96904cbf0c540c1cfb94945899f02ee27/coverage/0a65d054cf1f229171800a2c2ddd064626c06c201c882699e110356798e21c87/refine/c569e56cadc4ebdc48d68ed9266c5e4cf9134cf6d91b98c0d8d92575e8456e64/pass-1/remaining.json)。这是对训练图反复尝试后的累计覆盖。它与下文的 1,024 个固定训练任务分别统计。

204 次附加尝试的指令哈希均不同于各自已有的轨迹。新增 16 胜，其中 13 次来自优先补前排的招募候选，2 次来自集中推进，1 次来自招募雷云术士。优先补前排也占了最多尝试次数，125 次中赢了 13 次。不能由此得出每图都应先补前排的结论。[下一轮清单](mandate/71a24b5116cd1f7dec3b2dc5287c12c96904cbf0c540c1cfb94945899f02ee27/coverage/0a65d054cf1f229171800a2c2ddd064626c06c201c882699e110356798e21c87/refine/c569e56cadc4ebdc48d68ed9266c5e4cf9134cf6d91b98c0d8d92575e8456e64/pass-2/plan.json)已逐席核对，204 个选择都与上次不同，16 席保留胜局，接着试更晚的指令。

**第 93 图的两席都没触发接敌配合。** 双方用原 AI 都在第 34 轮超时，共享策略在第 2 轮改变建设，两席分别在第 10、18 轮落败。搜索因此退回更早的招募和推进决策。每次从目前保留的胜局继续尝试，较差的试局不覆盖旧胜局。

| 第 93 图 | 首个胜局 | 进一步改进 | 最后保留 |
| --- | --- | --- | --- |
| 第一席 | 首轮弓手换墓园戟卫，第 25 轮胜，战损 31 | 第二轮再招墓园戟卫，第 5 轮招弓手 | 第 11 轮胜，战损 8 |
| 第二席 | 首轮珊瑚弩手换巨甲龟，第 31 轮胜，战损 41 | 改试雾歌海妖，接着改试潮汐卫士，第 16 轮胜，战损 12。再调整推进方向 | 第 14 轮胜，战损 6 |

[24 次逐项改动和终局](mandate/71a24b5116cd1f7dec3b2dc5287c12c96904cbf0c540c1cfb94945899f02ee27/reopen/0f0da067371e11b3c54440a4327e4877546aa469a47011225efabf4a2beffb6f/rows.json)中有 11 个胜局，全部用关闭加速的引擎重新决策，原指令与结果均一致。第 93 图说明了接敌前的决定足以改变结果，单图不能证明墓园戟卫在所有阵容中更好。

**相同对局容易被误算成多次探索。** 48 席的五条原轨迹哈希相同且全部失败。把招募、推进方向、编队和建设纳入更早的选择后，96 条重搜轨迹都变化，第一次救回 4 席，第二次又救回 1 席。第 135 图第二席两次都在第 12 轮胜，第二次战损从 3 降到 1。所有获胜席位已关闭加速重跑。[48 席对照](mandate/71a24b5116cd1f7dec3b2dc5287c12c96904cbf0c540c1cfb94945899f02ee27/stalled/1417b0190538c729f4b1c184271a2da9fe40b4439fbf6c70b211337bcb7ecc57/rows.json)

## 角色分工和购买分别贡献了什么

| 在同一份训练局上增加可选走法 | 单独胜场 | 累计有解席位 |
| --- | ---: | ---: |
| 共享策略 | 177 | 177 |
| 第一次能执行协同时介入 | 191 | 245 |
| 放过第一次，在下次能执行时介入 | 188 | 278 |
| 还原共享策略改动前的 AI | 171 | 300 |
| 招募与雇佣之间跨类换购一次 | 190 | 329 |

表中的累计数随加入顺序变化。单独去掉两条职责分支会少 49 席，其中 14 席只有立即介入能赢，23 席只有延后能赢，另 12 席两种时机都能赢。去掉换购会少 29 席。449 席有合法换购，429 席在换购当轮及随后两轮的招募与雇佣数量组合发生变化。相对共享策略，换购救回 76 席，也丢掉 63 席。其他 91 席没有合法机会，沿用原路线。

换购只改第 3～16 轮首次两种都付得起的指令。对比可见兵种构成、火力、前排缺口、恢复能力、当前库存、材料价值和购买后的补给余量。按引擎扣费，丢弃原队列，再让 AI 走到终局。后续仍可能补买原兵种。没有把同一次换购的所有后续变化都归功于新兵种。

## 实战与搜索分开评价

第 0～2 批的 108 张训练图用于拟合，实战模型与上版选时机模型用同样的训练图。第 3 批候选在比较前锁定，固定用它跑开发图。第 22、23 批共 72 张新开发图，对手为 V13.12，各人数 24 张图，完整轮换。结果尚未经过大规模独立盲测。

| 只走一次 | 双人 48 席 | 三方 72 席 | 四方 96 席 | 合计 216 席 |
| --- | ---: | ---: | ---: | ---: |
| 原 AI | 23 | 23 | 21 | 67 |
| 共享策略 | 22 | 28 | 31 | 81 |
| 上一版选时机 | 23 | 27 | 33 | 83 |
| 新候选 | 22 | 26 | 27 | 75 |
| 新候选胜率 | 45.8% | 36.1% | 28.1% | 34.7% |

新候选相对上版翻胜 10 席，失胜 18 席，差值为 −3.70 个百分点。按人数分层、整图重抽样 10,000 次的 95% 区间为 −7.41 到 +0.46 个百分点。两批分别少 3 和 5 胜。样本不足以确认稳定差异，实测方向不支持升级。[开发对照](mandate/71a24b5116cd1f7dec3b2dc5287c12c96904cbf0c540c1cfb94945899f02ee27/league/b36ae0895e01e34ec8b4c422c393d0edd812c8e36e32d7403a26ef5982337802/dev/bdcf748c07fea7f14438c5d6756306a8275a82c0c07faa84dff233c8aa7baf8f/summary.json)

按新模型实际选择分组，相对上一版的得失分别为沿用共享策略 1 得 3 失，立即介入 2 得 0 失，延后 0 得 1 失，还原原 AI 5 得 8 失，换购 2 得 6 失。后两组共净少 7 胜。分组由模型选择，局面难度不一致，只可用于定位问题。

离线重搜从相同的共享策略出发。两边各有 123 个可重试败局，每席额外走完一局，保留更好结果。固定顺序优先立即介入，然后还原原 AI，再换购。学习排序还可选延后，能读取已结束的原局记录。固定顺序覆盖 109 席，学习排序覆盖 107 席，7 得 9 失，差值的 95% 区间为 −4.63 到 +2.78 个百分点。学习排序有 31 次选择延后，只救回 2 局，其中一次重试的整局动作实际未变。

[逐项计费](mandate-cost/094bf9431d1b9aa45ef0939928bac7853a8d3b6ec720bad985913446ec80cd42/summary.json)计入全部席位指令，固定顺序共 704,439 条，学习排序共 711,976 条，多 1.07%。两边重试次数相等，选择范围和指令成本有区别。两批新增胜例涉及的 26 个席位已关闭加速重新决策，另逐局核验了两批全部档案。

## 固定难局里，哪里出了问题

[固定训练档案](duties/d63582cdde3fa4be85b468d848d332d676b9b21248b40faaecdcfd77b21a73e4/recovery/cd9687608e48f8c34b182768474f96b1c16dfcdd754f868e15177874a535fc92/summary.json)按原地图、对手、我方席位和初始战斗随机状态逐项记账。[三条购买新胜线](SUPPLY.md)让记录从 978 升至 981/1,024，余下 43 个任务分别尝试两种真实购买，保留换购整轮的指令，从下一轮重新观察阵容，第一次能执行协同时接管最多五轮。对照为同一笔购买后由原策略继续到终局。

- [86 组对照](mandate-chain/245a1056ef7fbea2098cd50e48643e174e8c46d3880cbb92fa8627ec2ed2800d/rows.json)中 63 条改变了行动，新增胜局为 0。31 个任务两条都触发，1 个只触发了一条，11 个两条都没触发。触发时距购买的中位数为 5 轮。
- 63 条改变里，59 条在两边都记录了出局回合。配合后 28 条推迟出局，23 条提前，8 条不变。另 3 条由出局变成超时仍存活，1 条从超时仍存活变成出局。全部按未胜处理。
- [23 条未触发路线的剪枝对照](mandate-chain/245a1056ef7fbea2098cd50e48643e174e8c46d3880cbb92fa8627ec2ed2800d/unpruned/9b19a192667cdccf2bfa7f7d11bdada1a6ca5ab3cb624e485b1ac36453239990/summary.json)保持威胁条件和五轮窗口，取消分数门槛和每次只试前两种配合的限制。17 条开始行动，14 条之前被分数挡住，3 条排在前两项之外。17 条都用未加速引擎重新决策，没有一条翻胜。其余 6 条仍未发出配合指令。

**把开局也纳入搜索后又新增一胜。** 对两种购买都没触发职责配合的 11 个任务，还原原局全套菜单并核到终局，再各试两次早期改动。[22 次尝试](mandate-opening/f12c5e308c4701970e62063d899e61046ba5a4d5c7f07c37ff0bdfdafd793c31/rows.json)救回了 8-88，固定训练任务从 981 升至 [982/1,024，余下 42 个](duties/d63582cdde3fa4be85b468d848d332d676b9b21248b40faaecdcfd77b21a73e4/recovery/714f8388262ba07c1a31284901acf7669e09ad1cb80f0b8888162b6f94765403/summary.json)。

8-88 是三方领主局，第三席有战争迷雾。原路线第 15 轮才尝试换购。把搜索提前到第 1 轮的第 21 条全局指令，双方都在 (38, 3) 招兵。此时己方 6 个单位，尚未看见敌军。

| 8-88 对照 | 第 1 轮 | 第 2 轮 | 第 4 轮 | 结果 |
| --- | --- | --- | --- | --- |
| 原 AI | 招风障近卫 | 建市场，招雷云术士 | citadel | 第 18 轮出局 |
| 首次改动 | 以 22 金招金喙狮鹫 | 建市场，未招雷云术士 | citadel | 第 37 轮胜，战损 39 |
| 从胜局继续改 | 同上 | 同上 | haven | 第 18 轮出局 |

[胜局回放](joint-wins/bb76fb0e76476e38eb7a28a424702aab5941fef4d476d6ff590c04df3ef0e7e5.json.gz)已关闭加速复现。战损更低的失败分支没有覆盖胜局。原局和改局后续的购买与行动一起变化，不能据此认定某一兵种或建筑在其他图上也占优。

**判断。** 可以定位两处实现问题。第一，等待接敌才开始搜索，可能错过前几轮决定阵容的关键指令。第二，模型先选两种方案再检查可执行性，会漏掉有合法走法的其他职责。两项都能靠对照验证。预测到一个交战区便安排角色、只改一次购买然后等到接敌，这套具体办法也有局限。即使取消两项剪枝，仍未让固定难局出现新胜局。目前无法据此排除更早的诱导、轮换、补给与多组协同。

## 下一轮如何利用结果

[实战选择器](../../../scripts/mistvale-evolution-mandate-policy.mjs)只看到本步公开信息和已放弃的选择。最先接受一次配合、延后、取消原改动或换购后锁定该分支。候选从真实指令开始分叉。终局和其他分支收益只在离线重搜或训练时使用。

[共同训练](../../../scripts/mistvale-evolution-mandate-forward.mjs)逐批先封存候选，再生成该批训练图。每批 36 图、108 席。实战端按胜场提升且不增加超时来决定是否更新，搜索端单独评估。若连续不提升，会分别切换风险权重、树的叶节点大小和探索偏好，不自动发布到浏览器。第 3 批未升级，第 4 批实战由 34 增至 37 且超时不变，搜索由 51 降至 50，沿用原搜索器。[第 4 批记录](mandate/71a24b5116cd1f7dec3b2dc5287c12c96904cbf0c540c1cfb94945899f02ee27/league/b36ae0895e01e34ec8b4c422c393d0edd812c8e36e32d7403a26ef5982337802/stage-4/summary.json)

[从实战模型自己的对局重搜](../../../scripts/mistvale-evolution-mandate-feedback.mjs)用前 3 批完整轨迹初始化。以后只用当前实战策略与现任搜索器实际选中的对照训练。先列出实战承诺前确实见过的机会，首轮试完才允许用其真实结果选择第二次。已赢的局也允许缩短回合或降低同回合战损。两次结果按胜局优先保留。没试过的对照不赋正负标签。这里只是按时间顺序重算历史批次，后续第 5、6 批另行前瞻检验。

| 训练复盘 | 相同首局胜场 | 固定顺序一次 / 两次 | 学习顺序一次 / 两次 | 固定首次、只学第二次 |
| --- | ---: | ---: | ---: | ---: |
| 第 3 批 | 38 | 53 / 59 | 51 / 62 | 53 / 61 |
| 第 4 批 | 34 | 52 / 61 | 47 / 57 | 52 / 57 |

[按实际分支回馈](mandate/71a24b5116cd1f7dec3b2dc5287c12c96904cbf0c540c1cfb94945899f02ee27/rehearse/69c67d82304b20bf68d793ba689f4f90f548c09d3822f03a7928d7ed3c5b0a7a/stage-4/summary.json)与[只替换第二次](mandate/71a24b5116cd1f7dec3b2dc5287c12c96904cbf0c540c1cfb94945899f02ee27/rehearse/69c67d82304b20bf68d793ba689f4f90f548c09d3822f03a7928d7ed3c5b0a7a/second/cd2707910a2ce0abd914b3de3681ff80b2b7f53d704417b672b6a5cebcc4f8e0/stage-4/summary.json)都未稳定超过固定顺序。第 3、4 批各有 90、93 次首轮和 89、90 次次轮机会，两组都对同一首局计费。若事后知道各分支胜负，按承诺前可见的选择最多能解 64 和 67 席。五种完整走法的并集是 66 和 69 席。后两项属于事后上限，不能当成模型成绩。

[进一步改进 204 席](../../../scripts/mistvale-evolution-mandate-refine.mjs)按每轮每席最多一次额外对局运行。以早期改动的兵种或行动、人数和发生阶段统计成功率，局面停滞时提高较少尝试的选项权重。失败会留下记录，已赢的席位只在上次承诺的指令之后继续改进。每轮先写候选清单，全部对局结束才更新下一轮统计。[首轮计划](mandate/71a24b5116cd1f7dec3b2dc5287c12c96904cbf0c540c1cfb94945899f02ee27/coverage/0a65d054cf1f229171800a2c2ddd064626c06c201c882699e110356798e21c87/refine/c569e56cadc4ebdc48d68ed9266c5e4cf9134cf6d91b98c0d8d92575e8456e64/pass-1/plan.json)与[前瞻训练入口](mandate/71a24b5116cd1f7dec3b2dc5287c12c96904cbf0c540c1cfb94945899f02ee27/forward/dda87d7c83ca1cfbc19f6c14bbf73499c743ee11a973496a35b37edc72c53c71/search-5/plan.json)独立保存。未结束的批次不计入本报告。

## 浏览器与复验

[普通离线实验版](mandate-browser/a8afcef0be16520b5cc1c6607411b99e44d26a5f4d7f9739d7ac96467cc175d5/Mistvale-Mandate.html) · [多人离线实验版](mandate-browser/a8afcef0be16520b5cc1c6607411b99e44d26a5f4d7f9739d7ac96467cc175d5/Mistvale-Mandate-FFA.html) · [模型与页面指纹](mandate-browser/a8afcef0be16520b5cc1c6607411b99e44d26a5f4d7f9739d7ac96467cc175d5/mandate-portable.json)

浏览器实验版对应开发对照中赢 75 席的候选。多人版在离线 Chromium 中检查了 4 张无雾训练图的第 1 席，从开局到首次改动当轮结束，99 条指令与 Node 一致。普通版核对了文件摘要。未声称所有浏览器、战争迷雾和整局都一致。

在仓库根目录复验已封存的部分。后续批次只在各自的 summary.json 生成后计入。

```powershell
node scripts/mistvale-evolution-mandate-data.mjs --index 0,1,2,3,4 --verify
node scripts/mistvale-evolution-mandate-games.mjs --group search-0,search-1,search-2,search-3,search-4 --repeat --threads 3
node scripts/mistvale-evolution-mandate-forward.mjs --until 4 --verify
node scripts/mistvale-evolution-mandate-arena.mjs --index 22,23 --verify
node scripts/mistvale-evolution-mandate-arena.mjs --index 22,23 --repeat --threads 3
node scripts/mistvale-evolution-mandate-arena.mjs --aggregate --verify
node scripts/mistvale-evolution-mandate-cost.mjs --indices 22,23 --verify
node scripts/mistvale-evolution-mandate-report.mjs --verify --browser
node scripts/mistvale-evolution-mandate-browser.mjs --verify
node scripts/mistvale-evolution-mandate-chain-archive.mjs --verify
node scripts/mistvale-evolution-mandate-unpruned.mjs --repeat
node scripts/mistvale-evolution-mandate-refine.mjs --until 1 --repeat --threads 3
node scripts/mistvale-evolution-mandate-opening.mjs --repeat
node scripts/mistvale-evolution-mandate-opening-archive.mjs --verify
node scripts/mistvale-evolution-mandate-reopen.mjs --repeat
node scripts/mistvale-evolution-mandate-stalled.mjs --repeat
node scripts/mistvale-evolution-mandate-coverage.mjs --verify
```

续跑命令如下。已有活动进程时沿用该进程。第 5、6 批前瞻训练和三轮改进分别有独立的进程锁和存档。新生成的改进记录可用最后一条命令关闭加速复验胜局。

```powershell
node --import ./scripts/mistvale-v13-fast.mjs scripts/mistvale-evolution-mandate-forward.mjs --until 6 --threads 3
node --import ./scripts/mistvale-v13-fast.mjs scripts/mistvale-evolution-mandate-refine.mjs --until 3 --threads 3
node scripts/mistvale-evolution-mandate-refine.mjs --until 3 --repeat --threads 3
```
