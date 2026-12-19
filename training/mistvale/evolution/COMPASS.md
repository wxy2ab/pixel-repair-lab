# 换打法后，先判断哪边会来，再决定在哪里接应

**同一阵营往往仍会来袭，具体出手组合更容易变。现在的薄弱环节是把方向变成合适的站位，以及决定值不值得改令。** 第 39、40 批开发对战，原分阶段策略和加入后军调度的模型各赢 74/216。默认 AI 没有切换。反复搜索的固定任务累计有 1,010/1,024 席曾经取胜。[固定任务总档](duties/d63582cdde3fa4be85b468d848d332d676b9b21248b40faaecdcfd77b21a73e4/recovery/20ee2aeb38ded6bfc7f4a419d0dfaca95875a0fb9938778e6a935578f59649f1/summary.json) · [上轮报告](CIRCUIT.md) · [离线实验版](compass-browser/e99190e07125a3909b48ed2b162b5d3052337d69e25d4a559deb80604addfeee/README.md)

## 同一局面，只换一个对手的策略

第 39、40 批共 72 张图。每图先让所有席位使用相同的 Shared 策略，再轮流只把一个席位换成分阶段策略。216 组里有 212 组实际出现不同指令。以其余玩家为观察者，回到第一条不同指令前最近一次己方轮初，从最近三次公开观察估计未来四轮的压力。只看变化发生后的首次受击。第 4 轮以前的观察不计。分歧位置只用于事后比较，在线模型不知道什么时候会改变打法。

[同局记录](compass-arena/shift/5d5dd6a2ac6a903bd1ece43ff9cd649b81bd16cec558076ff87eb2451a12ba79/games.json) · [统计](compass-arena/shift/5d5dd6a2ac6a903bd1ece43ff9cd649b81bd16cec558076ff87eb2451a12ba79/summary.json) · [对照算法](../../../scripts/mistvale-evolution-compass-shift.mjs)

以下只列三方和四方。轮初双方都没有找到当前可执行或移动后可执行的普通攻击，归入远处。该判定不穷举技能、未探索地形或先腾位置再发动的配合。同图不同席位相互关联，不能当成独立抽样。

| 观察条件 | 窗口 | 两条路线都受击 | 首个来袭阵营相同 | 两个受击点相距至多 4 格 | 同阵营、同出手者和目标 | 再要求同轮、同位置和同指令类别 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 远处，所有观察 | 348 | 87 | 81 | 80 | 65 | 54 |
| 远处，至少一条路线由改打法的阵营先出手 | 37 | 28 | 22 | 23 | 15 | 8 |
| 已可接战，所有观察 | 23 | 15 | 15 | 13 | 10 | 8 |
| 已可接战，至少一条由改打法的阵营先出手 | 8 | 6 | 6 | 4 | 2 | 1 |

最后四列都以两边都受击的窗口为分母。第 2 行的 28 组来自 14 张图，其中 21 组同时满足来袭阵营一致、受击点相距不超过四格。这里的四格指两个目标所在格的六角距离。末列仍允许不同技能细节。接战样本很少，无法据此假定具体下一步已足够可靠。两种打法共享基础逻辑，对抗其它进化路线仍需复测。

例如第 1415 图，席位 2 在第 5 轮的视野里看不到席位 1 的部队。两次都是席位 1 在第 8 轮先攻击这名观察者。原线为 27 号攻击 18 号，受击点在 (31, 15)。改线为 37 号攻击 29 号，受击点在 (29, 15)。压力排序都把席位 1 放在首位，但其概率仅 12.5%，没有达到出动阈值。

## 模型能猜对来向，站位离接战点有多远

上表衡量两种打法的相似度。以下另算模型的预测表现。模型学习的“压上”指四轮内至少两名不同单位攻击我方，另分向第三方施压、单人试探和其它情况。用其压力排序预测最先来袭的一方是一项额外检验。348 个远处窗口里，改线后发生攻击的有 99 个，首选阵营正确 **79/99**。没有把没受击的 249 个计成正确预警。

原前排目标点取主堡通向首选方向的路径第 5 步，路径较短则取终点。新估计按已知地形、移动力和射程，比较双方前队与第二名支援者的抵达时间，分别赋权 35% 和 65%。在先头单位通向目标的路线上取双方到达均较早、时间差较小的格子。这是检验集结方向的参考点。实际动作仍需通过引擎检查，并考虑地形、搭档和当前危险。

| 改线后受击的多人远处窗口 | 次数 | 主堡四格内 | 原前排目标四格内 | 新会合点四格内 |
| --- | ---: | ---: | ---: | ---: |
| 全部 | 99 | 34 | 17 | 32 |
| 达到预警阈值 | 68 | 14 | 14 | 30 |
| 预警且来袭阵营判断正确 | 54 | 10 | 13 | 30 |
| 预警且看得到首选方向的敌人 | 41 | 9 | 10 | 21 |

预警阈值通过的 183 个窗口里只发生 68 次受击。全体 99 次受击中，新点的距离上中位数为 10 格，原前排目标为 7 格。只有在预警且方向正确的子集，新点的上中位数才从 6 格降到 4 格。这个子集依赖事后真值，实战不能据此筛选。提前两轮观察时，25 次受击里新旧点分别覆盖 7、5 次。开发图用于诊断，后续部署方案要用其它地图复验。[预测点](compass-arena/zones/f6161b92eadeac6461c3025537fcf58316b8ea73df382ebdd74a8b623667eda9/predictions.json) · [距离明细](compass-arena/zones/f6161b92eadeac6461c3025537fcf58316b8ea73df382ebdd74a8b623667eda9/rows.json) · [分组核对](compass-arena/zones/f6161b92eadeac6461c3025537fcf58316b8ea73df382ebdd74a8b623667eda9/summary.json)

### 把会合点用于实际行动

另用第 12 批 36 张训练图、108 个轮换席位，对手为 v1312。只调整分阶段策略本来就要派出的单位。主方向敌人可见、新旧点相距至少三格、当前没有普通交火机会时才改。前排往会合点靠，弓手、治疗和输出单位偏后。保留同伴与地形得分，限制脱离支援和暴露风险。每轮至多换两次落点，至多连续三轮，移动后重新查接战机会。估计点只供评分，每一步仍从实际可走的格子挑选。

[实际动作](compass/muster/549fe275184707f9403f339f761a03038d6e5b8f7be313d436f4b48715eb5410/rows.json) · [分组区间](compass/muster-series/fbd22a92c7f0ce280a6c6d1c9f8a1b01c86b36e0d1dba2c17acd758039183b24/12/summary.json) · [19 席原生复算](compass/muster/549fe275184707f9403f339f761a03038d6e5b8f7be313d436f4b48715eb5410/verified.json) · [站位规则](../../../scripts/mistvale-evolution-compass-muster.mjs)

| 人数 | 原策略 | 改站位 | 救回 | 丢掉 |
| --- | ---: | ---: | ---: | ---: |
| 双人 | 13/24 | 8/24 | 1 | 6 |
| 三方 | 13/36 | 19/36 | 6 | 0 |
| 四方 | 12/48 | 16/48 | 5 | 1 |
| 合计 | 38/108 | 43/108 | 12 | 7 |

共 62 席有相应部署指令，57 席实际改线，超时从 7 增到 8。胜率净增 4.63 个百分点，按人数分层、整图重采样的 95% 区间为 −1.85 到 +12.04 个百分点。433 图席位 2，第 6 轮让 16 号治疗单位移到 (8, 28)，原来是 (4, 27)。第 8 轮首要方向改变，14 号输出单位改往 (3, 23)。从第 35 轮出局变为第 27 轮取胜，阵亡 45 降到 27。另有 438 图，两方轮换登场都从胜变为未胜。新规则还改变了站位偏好和风险限制，不能把全部变化归给到达时间。

只在三、四方启用可在本批得到 48/108，这是看到结果后挑选的规则。已将第 12 批设为起点，[后续计划](compass/muster-series/fbd22a92c7f0ce280a6c6d1c9f8a1b01c86b36e0d1dba2c17acd758039183b24/8/plan.json)依次复跑训练批 8、9、10、11、13，先固定选择再走终局，按整图检查不重叠。每批同时保留无条件改线、只改多人局、按以往人数分组累计净胜选用的对照。另按之前每条指令救回的席位数排重试顺序。旧批次已用于其它策略实验，这组只能验证新改法的可重复性。

### 在另一批训练图复验

[训练批 8 的首次复验](compass/muster-series/fbd22a92c7f0ce280a6c6d1c9f8a1b01c86b36e0d1dba2c17acd758039183b24/8/summary.json)已完成。新站位用于全部人数时从 48/108 变为 47/108。双人 15→12，三方 16→19，四方 17→16。预先规定只用于多人时为 50/108，和上一批数据自动选出的用法一致。比原线救回 6 席、丢掉 4 席，净差的整图重采样 95% 区间为 −2.78 至 +7.41 个百分点。双人两批都退步，三方两批都改善，四方未重复首批增益。[原生复算](compass/muster/a04816c4abbd7113eacd472ff72cd477dc793fe0be97441e18819cd633ac6293/verified.json)覆盖 15 席胜负变化。

[两批的分支比较](compass/options/ddcf9d429a6fc12ab96e9d68507915586bd47ab6850e9a07ccbc88123844577b/8/summary.json)按相同原局、席位、地形和轨迹摘要合并。两个训练批共 216 席，原策略赢 86 席。同时试接战落点、后军就近或分流以及新会合点，原胜局保留，另有 31 席至少存在一条获胜路线，合计 117/216。**其中 15 席只有新会合点救回**，第 12 批 10 席，第 8 批 5 席。这个上限不能当作自动选择的实战成绩，也不计入固定难局总档。

[分支预算回放](compass/options/ddcf9d429a6fc12ab96e9d68507915586bd47ab6850e9a07ccbc88123844577b/8/runs.json)只用第 12 批估计每种人数、每种改法的单位指令收益。第 8 批预算分别为一万、两万五千、五万条指令时，全选项学习排序救回 0、3、6 席，短局优先救回 2、3、5 席。这个比较是在看到两批终局后设计的，属于回顾性诊断。该排序粗略按人数和分支种类分组，同组内偏好短局。还没有证明能持续领先。

## 搜索怎样在多个时机之间选

同一个父局先跑完，原有胜局一直保留。对未胜局，可提前回到接战时换一个能打到相同目标的落点，也可在后期让后军就近增援、分路或侧面会合。每条路线从头实际出令，核对改令前的指令、初始地形和战斗随机状态。某路线获胜就停止这个席位的重试。生产对局只读当前公开观察，离线调度器能利用已完成父局的长度、伤亡和是否超时。

[第 8 至 11 批](compass/repertoire/2cc33ee31943b05ff5a35cb269bbe2197c459cf80c27ec1983f83e52b72d3f1b/11/summary.json)共 432 席，对手为 v1312。分阶段策略赢 175 席。剩余 257 席中有 129 席至少存在一种可试的改法。换接战落点救回 30 席，后期调动救回 2 席，重叠 1 席。全部尝试并保留原胜局，合计可达 206/432。把落点改法直接用到每局会丢掉另外 30 个胜局，仍是 175 胜。**分支有用和能在实战中选对分支是两件事。**

每批只用之前批次的完整记录拟合成功概率和指令成本。下表是回放已记录的分支，每批上限 25,000 条全场指令，计入重开后走到改令点的消耗，未完成的分支不计胜负。原局搜索和生成模型的开销没有计入。不同策略用相同上限，候选用完可提前停止。

| 训练批 | 只试后期 | 只试接战，短局优先 | 依次尝试 | 全部短局优先 | 学习排序 |
| --- | ---: | ---: | ---: | ---: | ---: |
| [9](compass/repertoire/2cc33ee31943b05ff5a35cb269bbe2197c459cf80c27ec1983f83e52b72d3f1b/9/summary.json) | 1 | 4 | 2 | 4 | 2 |
| [10](compass/repertoire/2cc33ee31943b05ff5a35cb269bbe2197c459cf80c27ec1983f83e52b72d3f1b/10/summary.json) | 0 | 4 | 3 | 3 | 4 |
| [11](compass/repertoire/2cc33ee31943b05ff5a35cb269bbe2197c459cf80c27ec1983f83e52b72d3f1b/11/summary.json) | 0 | 2 | 1 | 2 | 4 |
| 合计 | 1 | 10 | 6 | 9 | 10 |

第 11 批另做[实际限额运行](compass/pilot/987a3b9ca4bf3a50c25221cca29e67b8c9bed96cc94d3bab49deed4179f49b7c/schedule.json)。只从父局生成机会，直到发出第 25,000 条指令。14 局走完，最后一局发出 506 条指令后中断。赢回 414/0、425/2、410/2、421/0。所有已完成分支与[先前逐局档案](circuit/trials/b2459bf6866f9b8cb046a264a5955b147aef0fe25cbeb7f330435038225167c8/rows.json)指令摘要一致，[不加速重跑](compass/pilot/987a3b9ca4bf3a50c25221cca29e67b8c9bed96cc94d3bab49deed4179f49b7c/verified.json)也一致。该批已经做过完整搜索，这一遍检验调度与扣费，未增加独立样本。

例如 [421/0 胜局](compass/pilot/987a3b9ca4bf3a50c25221cca29e67b8c9bed96cc94d3bab49deed4179f49b7c/games/421-0-safer.json.gz)，第 18 轮 33 号弓手从 (7, 14) 先挪到 (8, 15)，仍然攻击 12 号，均打出 23 点伤害。原线上该单位在下一次己方行动前阵亡，改线存活。整局从第 26 轮输、阵亡 43 人，变为第 25 轮赢、阵亡 29 人。另一个 414/0 的出手者两条线都阵亡，整局仍由输转赢。局部收益不宜作强制剪枝。

第 10 和 11 批的两类后期路线都没救回原败局，且接战改线有效。[第 12 批的预先计划](compass/follow/2813a158b55b3c4ebd108acc4209622afd65775691261cfa48439e0483ed5637/search/12/plan.json)因此把后期优先级乘以 0.25，仍保留重试。连续两批的条件消失后解除降权。第 12 批基线和后期策略已跑完，[第 11 批冻结模型](compass/cycle/70eb7e1932141ca16d7ced2b049fce401cc8047ffdfae8087d549c0874f54093/12/summary.json)恰好改了两席，38 胜变为 40 胜。两席都在第 447 图，分别是席位 0 和 1，[原生核验](compass/games/f37fc978388db80a048dfca45bb386fa23003ab51b672553913aa476f8cf3b88/verified.json)通过。两套后期路线救回的是相同两席。这也说明不能彻底删去近期失效的一类策略。

第 12 批[实际限额运行](compass/pilot/731312b3341e79d077d57863433c9f9db4907fce2fb3665e1e86a70c21056b3e/schedule.json)从 33 个有机会的未胜席位中选取分支，完整跑完 13 局，救回 454/1、450/1、460/2、453/0，四席均通过换接战落点获胜。该预算没有覆盖刚才的两个 447 席位。前两批停滞并不保证下一批也没有收益。新会合点另行试验，未纳入这次预算。[第 12 批完整复核](compass/follow/40da032851b03e37685b2bd106242f4e8f5b3f1e9156f09c7c7fd46dfaaa1bb9/search/12/summary.json)显示，同额预算下短局优先能救回 5 席，学习排序少救回 1 席。两种排序的实际选择见[预算回放](compass/repertoire/2cc33ee31943b05ff5a35cb269bbe2197c459cf80c27ec1983f83e52b72d3f1b/12/runs.json)。恢复后期分支收益后，[第 13 批](compass/follow/40da032851b03e37685b2bd106242f4e8f5b3f1e9156f09c7c7fd46dfaaa1bb9/search/13/plan.json)已自动取消降权。

[第 13 批后军策略](compass/cycle/70eb7e1932141ca16d7ced2b049fce401cc8047ffdfae8087d549c0874f54093/13/summary.json)三次改令，仍为 36/108。第 8 至 13 批逐批使用上一版预测，累计 249/648，原分阶段策略也为 249/648。后期替代路线间或能救回个别败局，实战选择尚未带来持续净增益。集结点验证和多方案预算比较在单独的训练支线上继续。

## 后军调动与开发对战

[训练循环](compass/cycle/70eb7e1932141ca16d7ced2b049fce401cc8047ffdfae8087d549c0874f54093/11/summary.json)把训练批 4 至 7 合成第一组，之后逐批先预测、再用实际终局更新实战选择和重试排序。第 14 轮之后，剩余 3 至 14 轮内，才会根据后军到达时间、战区缺口、领主压力考虑调动。三种决定为保留原线、就近增援、分路或侧面会合。选择器对两套替代方案分别估计相对原线的收益。第 11 批冻结版使用的目标权重为胜负 89%、减少损失 8%、更快取胜 3%，后两项做有界变换。最高增益不超过 0.055 就维持原令。搜索器可参考原局损失及第一次失败结果再次排队。

- 训练批 4 至 11 共 288 图、864 席，80 席存在调动机会，其中 41 席满足侧面会合条件。原线赢 365 席，两种改法全部尝试且只留胜局，最多增 7 席。按整批留出后再挑选表现最好的规则为 366 席，含筛选偏差。
- 第 8 至 11 批逐批用前一版决定，赢 173/432，原线 175/432。[兵力筛选](compass/balance/41721ee3c46d5b8510f9da5fb0248c7e90e008180eba7ae6690aad3e93520f97/forward.json)在第 4 至 7 批选取阈值，要求己方非领主生命总和 ÷（可见敌人生命总和 + 1）大于 0.8。后四批改令从 33 次减少到 22 次，仍救回 2 席、丢 4 席。单独压低调动频率没有解决选错的问题。

[开发图清单](compass-arena/manifest.json)排除历史与预留地形 9,468 张。冻结第 11 批模型后再评估第 39、40 批，按相同地图、席位、规则、初始随机状态和其余玩家策略比较，超时计未胜。每种人数有 24 张图。该开发集已经用于诊断选点，不能再用来确认新站位是否改善独立胜率。[逐席终局](compass-arena/candidate/ce4f22a691b07eee87fa36a964143fad6d2909c7bc2eeb0b50b2ae0a5338b0cf/rows.json) · [配对报告](compass-arena/candidate/ce4f22a691b07eee87fa36a964143fad6d2909c7bc2eeb0b50b2ae0a5338b0cf/summary.json) · [原生复核](compass-arena/candidate/ce4f22a691b07eee87fa36a964143fad6d2909c7bc2eeb0b50b2ae0a5338b0cf/verified.json)

| 人数 | Shared | 分阶段 | 加入后军调度 | 调度模型胜率 | 假定触发的未胜局全部赢下 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 双人 | 23/48 | 24/48 | 24/48 | 50.0% | 26/48 |
| 三方 | 23/72 | 24/72 | 24/72 | 33.3% | 26/72 |
| 四方 | 19/96 | 26/96 | 26/96 | 27.1% | 37/96 |

相比分阶段策略，新增调度有 18 次机会、16 次维持原令、2 次真正改令，净胜增量为零。1426 图席位 2 从败变为超时，1430 图席位 1 仍败。强制分别试两套替代调度，15 个原本未胜的机会均未救回。右列为保持其它席位不变时的理论上限，均不足以达到 70%、50%、40% 的目标。

相比 Shared，调度模型救回 39 席、丢掉 30 席，净增 4.17 个百分点。按人数分层整图重采样一万次，95% 区间为 −2.31 至 +10.65 个百分点。领主模式净增 0 席，歼灭模式净增 9 席。Shared、分阶段、调度模型分别超时 25、11、12 次。该对照尚未覆盖全部强敌和独立盲测，没有证据表明已经达到人类高手水平。

## 运行时修复

第一次连续运行在第 12 批完成实际指令和全量分支后，第二次调用重复安装排序缓存，导致自动比较中断。现已在退出时释放缓存，包括异常退出。[修复前的源文件与核对记录](compass/archive-first-pilot/)保留。修复后重新运行[第 11 批](compass/pilot/987a3b9ca4bf3a50c25221cca29e67b8c9bed96cc94d3bab49deed4179f49b7c/schedule.json)和[第 12 批](compass/pilot/5c07043e0dc073ab149178ba13c0dde4fd718974d8322f504071e816f2973f51/schedule.json)，按顺序对照两份任务清单、开局、完整和中断轨迹，分别 [25,000 条](compass/archive-first-pilot/equality-11.json)和 [25,000 条](compass/archive-first-pilot/equality-12.json)全部一致。

## 主训练线与剩余难局

第 22 至 27 期从原始训练样本重新拟合并逐期核对提交摘要。第 [22](compass/separated/97c5a08e6aa6b2c42267e45e1c08f01a88bdf40db1aa3d4a17ac490a1b5cddd9/22/summary.json)、[26](compass/separated/97c5a08e6aa6b2c42267e45e1c08f01a88bdf40db1aa3d4a17ac490a1b5cddd9/26/summary.json) 期的旧拟合副本包含了新经济方案。旧训练器在拟合结果上直接追加策略，导致单独读取这个文件无法还原纯拟合方案。新的[分离脚本](../../../scripts/mistvale-evolution-compass-separate.mjs)保留四份独立副本，未改写正在运行的训练器或历史数据。

[第 26 期拆分实验](compass-river/compass-river.md)使用下一期 33 张训练图，冠军、纯拟合、经济方案和组合分别赢 10、12、11、10 局。[第 27 期在第 28 期的 41 张图](compass-river/forward/71d3f3cd49dede63a347dbb7fbd9cc6bab49b7b81ae376a2fa906d2cb7506f03/summary.json)未附加新方案，拟合版赢 15 局，冠军 13 局，救回 8 局又丢 6 局，95% 区间 −12.2 至 +22.0 个百分点。进攻频率降低，未通过筛选。两批所用模型不同，不合并为同一个模型的胜率。

[14 个长期未解席位](compass-hard/README.md)新增 43 次尝试，仍有 14 个未解。2-26 第 43 轮改出手顺序后从第 57 轮出局到第 61 轮超时，沿用这段打法再抽人转场，分别第 55、59、56 轮出局。现有集结策略仍缺少对原战区剩余支撑和同轮到位人数的可靠评估。

## 复核与接续

在仓库根目录执行。复验读取已经封存的数据，不需要重新训练。浏览器验收用本机 Chromium。实际重跑命令不加载加速器。

```powershell
node --test "tests/mistvale-evolution-compass*.test.mjs"
node scripts/mistvale-evolution-compass-cycle.mjs --through 13 --verify
node scripts/mistvale-evolution-compass-repertoire.mjs --through 11 --verify
node scripts/mistvale-evolution-compass-pilot.mjs --index 11 --repeat --compare
node scripts/mistvale-evolution-compass-arena.mjs --verify
node scripts/mistvale-evolution-compass-shift.mjs --verify
node scripts/mistvale-evolution-compass-zones.mjs --verify
node scripts/mistvale-evolution-compass-muster-series.mjs --count 2 --verify
node scripts/mistvale-evolution-compass-options.mjs --count 2 --verify
node scripts/mistvale-evolution-compass-hard-archive.mjs --verify
node scripts/mistvale-evolution-compass-separate.mjs --start 22 --through 27 --verify
node scripts/mistvale-evolution-compass-follow.mjs --lane river --first 28 --last 28 --verify
node scripts/mistvale-evolution-compass-browser.mjs --verify
```

[运行日志](compass/logs/)对应六个有界的后台任务。以下命令供同一任务退出后接续使用。每项在已完成批次校验既有结果。等待上游的任务设有 24 小时时限。各路线只写训练和诊断目录，正式晋级仍由原有独立验证决定。

```powershell
node --import ./scripts/mistvale-v13-fast.mjs scripts/mistvale-evolution-compass-cycle.mjs --through 13 --collect --threads 3
node --import ./scripts/mistvale-v13-fast.mjs scripts/mistvale-evolution-compass-follow.mjs --lane search --first 12 --last 13 --threads 2
node scripts/mistvale-evolution-compass-muster-series.mjs --count 6 --threads 2
node --import ./scripts/mistvale-v13-fast.mjs scripts/mistvale-evolution-compass-options.mjs --count 6 --follow
node scripts/mistvale-evolution-compass-separate.mjs --start 28 --through 32
node --import ./scripts/mistvale-v13-fast.mjs scripts/mistvale-evolution-compass-follow.mjs --lane river --first 28 --last 32 --threads 1
```
