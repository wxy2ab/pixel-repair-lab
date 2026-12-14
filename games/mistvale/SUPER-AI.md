# 雾河战记 · 超级托管和搜索训练

### V11 主力与 V12.1 挑战者

在单层 33×25 或 41×31 的随机战略或经营图中，己方回合连续点村庄计数 12 次，再点金币 2 次，解锁超级托管。打开托管面板，启用「大地图指挥」，选择「V12.1 挑战者」。设置为「均衡」「辅助培养」，优先对手选「自动」，再点「托管一回合」或「连续托管」。大地图指挥默认关闭，换图或刷新后需要重新启用。

- **V11 主力**仍是打开大地图指挥时的默认选择，保留低损耗搜索和手动重试方案。
- **V12.1 挑战者**支持两到四方。两方战略图击败领主的任务中，无配额时沿用 V12 的攻势模型。有配额时会根据可用操作、资源丰度、地图距离和兵种选择补给方案，决定何时转向锻造、守城或集中推进。
- 在三四方混战、经营和全歼任务中，V12.1 会结合城镇建设目标、兵种和迷雾选择方案，接敌后重新检查守城、补给和追击的时机。推理在本地完成，内部估值不在界面显示。剧情关和单步建议维持原有处理方式。

命令行模拟时搭配 `--super` 使用 `--v11` 或 `--v12`，后者调用 V12.1。参阅 [V12.1 训练与分组实测](../../training/mistvale/q-v12x/README.md)、[历史 V12 双人对战](../../training/mistvale/q-v12/README.md) 和 [V11 主力](../../training/mistvale/q-v11/README.md)。

On a 33×25 or 41×31 single-layer random war or city map, tap the village count 12 times and gold twice during your turn. In Super Autoplay, enable **Large map command** and select **V12.1 Challenger**. Choose Balanced, Assist and Auto focus, then One round or Continuous. The switch starts off and resets on reload or map change. V11 Main remains the initial choice. V12.1 learns supply plans for restricted duels, keeps the V12 offensive model in open duels and uses a separate model for three or four armies, city missions and elimination. Inference runs offline. Campaign scripts and single-step suggestions keep their existing controllers.

### 第十版 · 历史设置

在随机战役选择「巨型 33×25」或「超巨型 41×31」的单层战略或经营地图。己方回合连续点村庄计数 12 次，再点金币 2 次，解锁超级托管。在托管面板打开「大地图指挥」，选择「均衡」「辅助培养」，优先对手选「自动」，再点「托管一回合」或「连续托管」。开关默认关闭，切换地图或刷新页面后需重新启用。单步建议保持原样，选其他风格或手动指定集火时尊重玩家设置。

V10 支持从控制台手动启用。全迷雾四方混战时，AI 会根据守军和周围的可见威胁估算下一轮阵亡风险。深入敌阵时，它会比较附近落点，尽量保留射击机会，并在交回合前安排治疗、结阵或撤离。城镇操作受限时，它会比较七套通用经营方案和两种海族接敌方案，考虑守城、直接生产缺料、升级圣堂和集中使用云海号角的时机。每回合最多三次城镇操作的全雾四方图若托管失败，主动「重试本章」并重新开启大地图指挥即可换用新方案。关闭页面或切换地图会清除本次重试记录。其他大地图沿用 V9 的指令。内部估值不在游戏界面显示。

控制台可临时设置 `MV.qTrial=10`，用 `MV.qTrial=9` 切回上版。V10 不适用时依次尝试第九版、第八版、第七版、第五版、第三版和原超级托管。六族故事战役没有换用大地图模型。详见[第十版全迷雾四方、限额经营和独立首测](../../training/mistvale/q-v10/README.md)、[第九版训练、阵亡复盘和全迷雾四方对照](../../training/mistvale/q-v9/README.md)、[第八版训练、超时复盘和独立测试](../../training/mistvale/q-v8/README.md)及[第七版训练记录](../../training/mistvale/q-v7/README.md)。

On a 33×25 or 41×31 single-layer random war or city map, tap the village count 12 times and then gold twice during your turn. Open Super Autoplay and enable **Large map command**. Choose Balanced, Assist and Auto focus, then One round or Continuous. This switch resets on map change or reload. V10 runs offline. In four-army battles under full fog it assesses next-round losses and plans city and trading actions around scarce production slots. It checks overlapping attack ranges, rotates wounded troops and reserves supplies for front-line equipment and healing. After a defeat on a town-limited four-army map under full fog, choose Retry chapter and re-enable Large map command to try another plan. Step suggestions use the original policy. Use `MV.qTrial=9` in the console to compare the previous version.

[第五版与第六版的训练、战役测试和复现说明](../../training/mistvale/q-v5/README.md) 收录六族独立首战和老兵继承两种成绩。开发者控制台设置 `MV.qTrial=6` 可试用第六版，`MV.qTrial=5` 可切回第五版。己方回合连续点村庄计数 12 次，再点金币 2 次，进入超级托管。使用均衡风格、英雄辅助、不指定集火，选择托管本回合或连续托管。实验开关只在当前页面有效，刷新或执行 `MV.qTrial=false` 即可退出。

第五版学习驻军、拦截、补员和解围，沿用第四版的基础阵形。第六版使用相同权重，增加交回合前的反击推演和冰裂任务的跨层补位。两个版本均默认关闭，仅对现行六族战役生效。符合第三版规则的随机远征回退到第三版。单步建议沿用原逻辑。在训练包中分别执行 `node scripts/audit-mistvale-v5.mjs --verify` 和 `node scripts/audit-mistvale-v5.mjs --v6 --verify` 可核验两组报告。

第四版新增[战役托管与迷雾模型](../../training/mistvale/q-v4/README.md)。在独立游戏开发者控制台设置 `MV.qTrial=4`，切换到超级托管，使用均衡风格、英雄辅助、不指定集火目标，选择托管本回合或连续托管。默认关闭，刷新页面或设置 `MV.qTrial=false` 即可退出实验。手动建议和单步维持原来的策略。当前地图集的六族战役使用第四版，适用的随机远征使用第三版，其他场景保留原有托管。游戏中所有推演均在本地完成。

在训练包中运行 `node scripts/audit-mistvale-v4.mjs --verify` 检查结果。用 `node scripts/simulate-mistvale.mjs --super --v4 --suite classic --chapters 1 --seed 9142026 --verify` 重放一次独立首战。

第三版增加同图重试与大胜搜索。详见训练包的 [训练方法与陌生图首战结果](../../training/mistvale/q-v3/README.md)。`node scripts/inspect-mistvale-company.mjs 11000 --retries` 复盘训练图，`node scripts/inspect-mistvale-company.mjs 77000` 查看一次独立首战。设置 `MV.qTrial=3` 可以在符合下述条件时试用，新版同样默认关闭。

完整托管的回合 Q 实验默认关闭。离线训练包中的 [训练记录和复现说明](../../training/mistvale/q-v2/README.md) 包含两组实验、分组成绩和地图范围。用 `node scripts/inspect-mistvale-q.mjs 72000 --full` 查看一次选择。用 `node scripts/simulate-mistvale.mjs --suite random --mode war,city --size 2 --sides 3 --super --q --verify` 在本地跑实际对局。

独立游戏开发者控制台的 `MV.qTrial=true` 只在本次打开游戏期间生效。切到超级托管，按均衡风格、英雄辅助、无指定集火目标托管时，符合条件的地表战争和城市随机地图可以试用。刷新或设为 `false` 即可关闭。战役、迷雾、跨层、解谜与不适用的场景保留原策略。默认游戏界面没有调试估值。

新增内部有效生命评估。离线训练包的 `training/mistvale/ehp-v1/README.md` 记录六个战斗量、全部动作样例覆盖和配对实战。用 `node scripts/inspect-mistvale-ehp.mjs 331110000` 查看一项决策前后双方的生命、当前威胁和潜在威胁。搜索实验开关为 `--super --six` 和 `--super --ehp`。默认托管保留现有路线，施法会考虑命中、闪避与击杀概率。

首次进入默认使用普通托管。己方回合收起弹窗，连续点击或轻触顶部村庄计数 12 次，再点金币 2 次。切换后不会自动行动。打开托管面板看建议，选择执行一步、托管本回合或连续托管。按 Esc 或点「接管部队」停下。可以再输入一次手势，或点「恢复普通AI托管」。偏好只保存在本机。

- 用 **Mistvale.html** 玩完整游戏。训练语料不随单文件加载，浏览器只做本地推理。
- 用 **Mistvale-Lab.html** 查看 24 个验证集局面，比较自己的选择、搜索结果和神经网络的推荐。完整语料另存于训练包。
- 用 **Mistvale-Arena.html** 参加六道指挥试炼。你和超级托管分别指挥蓝方，面对相同的普通 AI 对手。每题结束后才公布对照成绩。详见 [试炼规则和匿名导出](ARENA.md)。

## 内部战略搜索

新搜索器同时估算当前战力和截止前能兑现的战力。引擎模拟招募、作战、占领、升级、打造、道具和交易的真实效果，用 Alpha-Beta 剪枝比较不同部署及反制。普通界面、存档和战报不展示内部数值。

独立 600 场完整部署对照中，新模型在战争图多赢 39 场，经营图少赢 7 场。另 240 场与原超级托管混用的对照少赢了 8 场，因此保留原有默认托管。用训练包中的 `node scripts/inspect-mistvale-strategy.mjs 331010000` 离线查看具体分支。完整实验和局限见 `training/mistvale/strategy-v1/README.md`。

## 中图军团试炼

在主游戏菜单进入「军团试炼 · 中图 AI 对战」，也可以直接打开 **Mistvale-Front.html**。在「更换战场」输入种子 `201641945`，红方选均衡推进，点「超级 AI 示范」观看五回合争村战。可随时暂停、单步或接手。详见 [军团试炼说明](FRONT.md)。

六族在 11×8 到 17×12 的战场上练习斩首、守城、抢占烽火与争夺村庄。训练保存了 10,000 个搜索局面，包含 8,000 个训练局面和各 1,000 个验证与测试局面。另从训练局面打完 40,000 场终局。新模型每轮选择一套全队部署，每个单位再按即时战况行动。只在试炼中使用，保留主战役的托管和存档机制。

同一批 1,000 张新图和相同红方策略下，普通 AI 胜 197 局，上一版超级托管胜 230 局，固定均衡推进胜 324 局，新模型胜 485 局。旧版小图斩首策略在中图不启用。测试没有真人、建设或招募。完整说明和复现命令在训练包的 `training/mistvale/front-v1/README.md`。

## 原有战役和小图实测

用 2,400 个先前未参与训练、调参或挑选模型的新种子，分别让普通托管和发布版超级托管打到终局。双方共用初始状态、兵种、阵营、地形、战斗种子和敌方策略，按指令分别重放。走法会改变后续的随机数消耗。普通托管赢 1,433 局，超级托管赢 2,015 局。621 局由负转胜，39 局由胜转负。领主阵亡由 774 次降至 355 次，超时由 193 次降至 30 次。

| 己方阵营 | 局数 | 普通胜率 | 超级胜率 |
| --- | ---: | ---: | ---: |
| 人族 | 420 | 48.33% | 80.95% |
| 亡灵 | 377 | 56.76% | 81.70% |
| 精灵 | 418 | 70.57% | 91.15% |
| 矮人 | 404 | 67.08% | 90.84% |
| 海族 | 426 | 52.11% | 74.88% |
| 云翼 | 355 | 64.23% | 84.51% |
| 合计 | 2,400 | 59.71% | 83.96% |

这些小图要求击败敌方领主。双方各有 1 至 3 人，有些局面只剩最后一手。样本包含随机兵力差、伤势和末轮残局，不能直接用来衡量玩家水平。还没有真人数据。要比较人类水平，需要事先约定参与者和评分方法，收集多位独立玩家的首次挑战记录。六道试炼只能评估这类小队战。

另一组测试固定六张镜像小图，每图换 100 个战斗种子。每格是对相同普通 AI 对手的胜局数。旧版指增强前的超级托管。

| 地图 | 普通 | 旧版 | 发布版 |
| --- | ---: | ---: | ---: |
| 青石浅滩 | 83 | 59 | 83 |
| 林间伏线 | 92 | 12 | 100 |
| 赤岩隘口 | 1 | 0 | 48 |
| 双桥夜渡 | 28 | 7 | 99 |
| 风啸山脊 | 37 | 60 | 91 |
| 王冠之门 | 55 | 47 | 92 |
| 总计 | 296 | 185 | 513 |

无招募的小队战允许领主主动离堡参战。托管会比较移动后交战、被多方反攻、让队友补刀、前线治疗和地形掩护。残局只剩一人可出手时，优先比较击败领主的机会。赤岩隘口仍然只赢 48 局，近战队伍突破狭窄地形时还容易被逐个击破。

## 如何训练

**A 生成局面**。5×4 至 7×6 的六边形地图覆盖六族的 30 种不同攻守组合。六类地形包括平原、林地、山脊、遗迹、山口和河道。七类局面包括解围、掩护、集火、抢高地、过桥、决斗和末轮终结。每张至少有两种可行的进攻位置或进攻者。固定种子可以重建局面。

**B 搜索行动**。在 18,000 张地图上枚举 988,827 个首击候选，累计评估 3,409,101 个节点。首击范围是原地普通攻击，或移动到可停留位置后普通攻击。4,582 张末轮图按真实交战顺序、命中、会心、暴击和反击概率求当次击杀率最优解。其余 13,418 张图保留有限的队友续攻和一次敌方回应，按概率和剩余兵力评估。宽度最小时只保留一条续攻路线，可能漏掉更好组合。教师没有穷举技能、等待、纯移动或多回合整局胜负。

**C 学习排序**。每个候选记录行动者、落点、目标、攻击编号、搜索分、单步分和 56 个数值特征。用 14,000 张训练图做成对排序学习，16 个隐藏神经元，采用 tanh 和 Adam。2,000 张验证图决定轮次和修正幅度，最后 2,000 张测试图只用于评估。模型看不到地图编号、随机种子和搜索答案。

| 2,000 张留出图 | 选中搜索最高分行动 | 与最高分的平均差距 |
| --- | ---: | ---: |
| 单步评分 | 1,048 | 28.32 |
| 神经网络独立排序 | 1,274 | 6.46 |
| 在单步评分上加有限修正 | 1,068 | 26.90 |

并列最高分都算选中。分数差距使用搜索估值，不能解释成概率。单看 483 张末轮题，模型选中最高分 367 次，单步法为 407 次。实际托管在这种残局直接比较击杀机会。

**实战决定是否启用**。另取 1,200 个新种子，普通托管赢 704 局，关闭神经网络加权的新版赢 995 局，开启后赢 991 局。仅有 89 局首个指令改变，8 局转胜、12 局转败。再用独立的 600 张开发图对照，关闭、普通加权、强化加权分别赢 495、490、465 局。搜索蒸馏模型随包提供，可在实验室查看或用实验参数评测，默认托管不使用该项加分。

## 其他训练和大图

- 小队战另外使用 59 维蒙特卡洛模型。六个阶段累计打了 42,000 局，记录 87,718 对分支，战斗修正最多 ±5 分。在 5,600 个战术试局里，无战斗模型、旧模型和新模型分别赢 3,242、3,301、3,316 局。单换模型的净收益很小。整套新控制器的变化还包括领主参战、合击、治疗和走位。
- 经营训练跑了 6,600 张图，得到 5,553 组不同决策。86 维新模型在留出集上没有稳定胜过即时投入和两步规划。远征继续用先前的 40 维预算模型在两条路线间选择，保留任务开支、余款补兵和末轮停建的限制。
- 战役用 72 关、两档难度、每档 4 个新种子和 3 种打法共跑 1,728 局。与标准战术相比，两档都不退步且合计至少多赢 2 局才切换。在均衡风格且未指定集火阵营时，人族第 7、9 关更强调按任务路线推进，矮人第 7 关优先救援与拦截。其它关卡保留原有选择，不读取未来随机数。
- 大图继续使用原有战斗权重。试验配置在 288 个战役单关上赢 188 局，旧版赢 191 局。在 24 局随机远征上试验配置仅赢 14 局，旧版赢 21 局。发布版回退后重跑如下。这个对照用于选择版本，不能视为第二份独立验证集。

| 独立开局 | 局数 | 普通胜局 | 旧版胜局 | 发布版胜局 |
| --- | ---: | ---: | ---: | ---: |
| 标准战役 | 144 | 104 | 113 | 113 |
| 困难战役 | 144 | 69 | 78 | 79 |
| 标准随机远征 | 12 | 10 | 10 | 10 |
| 困难随机远征 | 12 | 10 | 11 | 11 |

每关独立开局，不带上关老兵。均衡风格、辅助培养。标准、困难分别用 682171–682172、817731–817732，覆盖每族 12 关。随机图包含战争、经营和混合，分别为三方标准和四方困难，开启部分迷雾和边境事件。每步检查命令和存档合法性。

## 复现

从 **Mistvale-Training.zip** 解压后的根目录或项目根目录运行。使用 Node.js 24 验证。无需联网或安装第三方训练框架。先查看一道题，再从存好的数据复训、校验权重和成绩。

```sh
node scripts/inspect-mistvale-search.mjs 25200000
node scripts/train-mistvale-search.mjs --refit --verify
node scripts/train-mistvale-duel.mjs --verify
node scripts/train-mistvale-budget.mjs --refit --verify
node scripts/train-mistvale-campaign.mjs --verify
node scripts/benchmark-mistvale-search.mjs --confirm --verify
```

完整重跑使用以下命令，会覆盖对应语料和生成文件。可在独立解压目录操作。搜索生成器支持 `--generate` 只生成数据和 `--resume` 跳过已完成的数据分片。修改生成规则或特征后需重新生成整批数据。

```sh
node scripts/train-mistvale-search.mjs --workers 4 --write
node scripts/train-mistvale-duel.mjs --jobs=4 --write
node scripts/train-mistvale-budget.mjs 6600 4 --write
node scripts/train-mistvale-campaign.mjs --workers 4 --write
node scripts/calibrate-mistvale-search.mjs
node scripts/benchmark-mistvale-search.mjs
node scripts/benchmark-mistvale-search.mjs --confirm
node scripts/benchmark-mistvale-skirmish.mjs
node scripts/benchmark-mistvale-campaign.mjs
node scripts/package-mistvale-lab.mjs
node scripts/package-mistvale-arena.mjs
```

单关对比可运行 `node scripts/simulate-mistvale.mjs --suite classic --chapters 7 --seed 2026 --super --verify`。另加 `--experimental` 查看未采用的组合，去掉 `--super` 可跑普通托管。

训练包的 `training/mistvale/` 下，`search-v1/` 存放压缩棋盘、所有普通攻击候选、搜索结果、模型输入和数据校验值。`duel-v2/` 存放战术分支和留出记录，`budget-v2/` 存放预算对照，`campaign-v2/` 保存逐局指令和策略选择。`evaluation/` 收录各基准的逐局结果，`candidate-*` 是未采用的试验配置。`v1/` 保留旧控制器、引擎及原训练脚本。

## Super autoplay

On your turn, tap the village counter twelve times and gold twice. Open the panel to review a suggestion before acting. Repeat the gesture to revert. The local controller uses the trained small-team combat evaluator in commander skirmishes and retains the previous combat and budget models on larger maps. Search distillation is available for offline analysis. Its extra score remains disabled by default after paired game tests. No human performance claim has been established.
