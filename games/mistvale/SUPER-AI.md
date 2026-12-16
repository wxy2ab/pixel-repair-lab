# 雾河战记 · 超级托管和搜索训练

### V13 持续自训 / Continuous self-play

[自动训练说明](../../training/mistvale/q-v13-auto/README.md) · [本地训练进度](../../training/mistvale/q-v13-auto/main/index.html)

自训版在单独导出的离线游戏中提供。开启超级托管的大地图指挥后，选择带有训练阶段号的版本。第 0 阶段沿用 V13.12。日常游戏和旧版控制器继续保留。

Self-trained models are available in separately exported offline copies. Enable Large map command in Super Autoplay and choose the training stage. Stage zero runs the V13.12 policy. Existing controllers remain available.

### V13.12 进攻协同版 / V13.12 Offensive Support

在己方回合点村庄计数 12 次，再点金币 2 次。打开超级托管，开启「大地图指挥」，选择「V13.12 进攻协同版」。这个选项默认关闭，适用于大型和超大型战争或经营地图。请使用均衡策略、辅助培养和自动选择对手。

开局沿用 V13.10 的配合。当队友准备攻击时，模型会比较直接出击与先施加增益或减益再进攻的收益。支援者消耗一次行动及相应技能值，每个己方回合最多追加一组。切换版本会清除当前指挥记忆，重新加载游戏后需重新选择。

施加增益前，模型会检查支援者能否移动后攻击、治疗或晋升回血，以及其他队友能否接手。它还会估算本回合的进攻收益和反复失分的风险。减益沿用 V13.11 的判断。

命令行使用 `--super --v1312`。加上 `--json` 后，`qPlans` 统计开局方案，`qAssists` 记录追加支援的技能和后续出手次数。完成出手仍可能未命中。详见[训练与独立评测](../../training/mistvale/q-v1312/README.md)。

On your turn, tap the village counter twelve times, then gold twice. Open Super Autoplay, enable Large map command and select V13.12 Offensive Support. This option starts off and applies to large and huge war or city maps. Use balanced orders, assisted hero growth and automatic opponent selection.

The V13.10 opening stays in place. When an ally is ready to attack, the model compares a direct strike with boosting the ally or weakening the enemy first. Support costs one action and the skill’s SP. At most one extra assist can be added per friendly turn. Switching versions clears command memory. Reloading resets the selection.

Before a buff, the model checks the caster’s mobile attacks, healing options, possible promotion recovery and available teammates. It estimates offensive gains and the risk of repeated losses within this turn. Debuffs retain the V13.11 valuation.

Use `--super --v1312` in the CLI. With `--json`, `qPlans` counts openings and `qAssists` records extra casts and follow-up orders. Completed strikes can still miss. See the [training and evaluation notes](../../training/mistvale/q-v1312/README.md).

### V13.11 单回合协同版 / V13.11 Turn Synergy

在己方回合点村庄计数 12 次，再点金币 2 次，打开超级托管。开启「大地图指挥」，选择「V13.11 单回合协同版」。保留均衡、辅助培养和自动选择对手。适用于大型、超大型战争或经营地图，默认关闭。命令行用 `--super --v1311`。

本版保留 V13.10 的开局配合。轮到其他单位进攻时，还会比较直接出击和先施加增益或减益再进攻的收益。每个己方回合最多额外安排一组。命令行加 `--json` 时，`qPlans` 统计开局方案，`qAssists` 单独列出新增施法的类型、技能和后续指令完成次数。完成指令不保证命中。见[训练与独立测试](../../training/mistvale/q-v1311/README.md)。

On your turn, tap the village counter twelve times, then gold twice. Open Super Autoplay, enable Large map command and select V13.11 Turn Synergy. Keep balanced orders, assisted growth and automatic opponent selection. This offline option supports large and huge war or city maps and is off by default. Use `--super --v1311` in the CLI.

Turn Synergy keeps the V13.10 opening. Before other attacks, it compares a direct strike with boosting an ally or weakening the target first. It can add one such assist per friendly turn. With `--json`, `qPlans` counts openings and `qAssists` lists the extra casts by type and skill, plus the number of follow-up commands completed. A completed sequence can still miss.

### V13.10 合击版 / V13.10 Coordination

己方回合点村庄计数 12 次，再点金币 2 次，打开超级托管，在「大地图指挥」里选择「V13.10 合击版」。大型和超大型战争或经营地图可用，保留均衡、辅助培养和自动对手选择。默认关闭。命令行用 `--super --v1310`。

合击版只在当前回合安排一组联动。它评估施法后接进攻、站位支援、齐射和两人集火，学习比较收益与失手损失。后续指令会复核目标、位置和消耗条件。详见[训练与独立测试](../../training/mistvale/q-v1310/README.md)。

On your turn tap the village counter twelve times and gold twice. Choose V13.10 Coordination in the large-map menu. Keep balanced orders, assisted growth and automatic opponent selection. This offline option supports large and huge war or city maps and is off by default. Use `--super --v1310` in the CLI.

Coordination selects up to one team sequence in the current turn. It weighs expected gains against bad outcomes and checks each follow-up command against the live position.

### V13.9 协同版 / V13.9 Teamwork

己方回合点村庄计数 12 次、金币 2 次，打开超级托管，在「大地图指挥」选择「V13.9 协同版」。保留均衡、辅助培养和自动选择对手。大型、超大型战争或经营地图可用，默认关闭。命令行使用 `--super --v139`。

协同版沿用潮变版的五回合计划，每回合开始时评估一次小队配合。它比较增益、减益、治疗接进攻，以及夹击、光环、掩护、交叉火力和齐射。获益不够时继续执行原计划。实战只计算可见局面，训练分支在 Node.js 中运行。见[训练与对照结果](../../training/mistvale/q-v139/README.md)。

On your turn tap the village counter twelve times and gold twice, then choose V13.9 Teamwork in the large-map menu. Use balanced orders, assisted growth and automatic opponent selection. This offline option is off by default and supports large and huge war or city maps. Use `--super --v139` on the command line.

Teamwork keeps the five-turn plan from Tides. At the start of a turn it can arrange support before an attack, a pincer, an aura, a screen, crossfire or a volley. It follows the original plan when the predicted gain is too small. Training and branch simulation run separately in Node.js.

### V13.8 潮变版 / V13.8 Tides

己方回合点村庄 12 次，再点金币 2 次，在超级托管的「大地图指挥」里选择「V13.8 潮变版」。用均衡、辅助培养和自动选择对手。适用于大型和超大型的战争或经营地图，默认关闭。命令行使用 `--super --v138`。

开局先观察，随后根据最近五回合的可见变化决定继续招募、组建远程队、护主、拦截、远征或集火。主堡突然遇险时允许提前改令。选择保留在内存中，不写入存档。训练和探索分支在本地 Node.js 完成，游戏内只执行离线推断和战术计算。详见[实测与限制](../../training/mistvale/q-v138/README.md)。

On your turn, tap the village counter twelve times and the gold counter twice. Select V13.8 Tides in the super pilot's large-map menu. Keep balanced orders, assisted growth and automatic opponent selection. This opt-in controller supports large and huge war or city expeditions. The CLI flags are `--super --v138`.

The controller uses recent visible changes to decide when to recruit, field ranged troops, defend, intercept, march or focus fire. New threats can interrupt a plan. Plans live in memory and do not modify saves. Training runs in Node.js. The game runs the learned policy and tactics entirely offline.

### V13.7b 接力版 / V13.7b Relay

进入下方同一菜单，选择「V13.7b 接力版」。命令行使用 `--super --v137b`。接力版以第 16 回合启动的英雄援军为基础，先判断要不要提前组队。选择等待时，会在会馆发展五个回合后按实际兵力决定继续招募、补回远程兵，或组织后续进攻。战报末尾提供[另一批新地图的复测](../../training/mistvale/q-v137/relay/README.md)。

Use the same menu as below and choose V13.7b Relay, or pass `--super --v137b`. Relay weighs an early start against mobilizing on turn 16. If it waits, it reassesses the army five turns later to continue recruiting, restore ranged troops or press the attack. A fresh set of maps compares these decisions against a fixed plan.

### V13.7 连携版 / V13.7 Campaigner

己方回合点村庄 12 次，再点金币 2 次，打开超级托管中的「大地图指挥」，选择「V13.7 连携版」。使用均衡、辅助培养和自动选择对手。适用范围与 V13.6 相同。命令行使用 `--super --v137`，离线运行，默认关闭。

模型比较连续多回合的计划，利用近期侦察、战损、收入和剩余回合，判断是否需要改动 V13.5 的指挥。例如先建英雄会馆，再招募英雄并搭配队内兵种。计划进行中仍会根据领主危险程度暂缓执行。切换模型、手动操作和刷新会清除当前计划。详见[训练、旧图复测和新图实战](../../training/mistvale/q-v137/README.md)。

On your turn, tap villages 12 times, then gold twice. In Super Pilot, enable Large Map Command and choose V13.7 Campaigner. Use balanced play, assisted growth and automatic opponent selection on the same maps as V13.6. The offline model is opt-in. The CLI flags are `--super --v137`.

Campaigner weighs multi-turn plans against continuing V13.5. It can build a Heroes’ Hall, recruit heroes and pair them with troops. It can pause a plan when the lord is in danger. Changing models, issuing manual orders or reloading clears the plan.

### V13.6b 收尾版 / V13.6b Finisher

解锁和地图范围与下方 V13.6 相同，命令行使用 `--super --v136b`。收尾版平时沿用 V13.5。最后 11 回合内会检查超时风险、当前胜算、领主安危和建设进度，再决定是否改用后续训练筛选的战术。V13.6 复盘版保留了较早介入的策略。两者均需手动选择，实战成绩与多次尝试同一局的搜索成绩分别记录在[实战与复盘报告](../../training/mistvale/q-v136/README.md)中。

Finisher uses the same unlock and map settings as Replay below. Use `--super --v136b` on the command line. It follows V13.5 until at most eleven rounds remain. It then checks timeout risk, win prospects, lord safety and city progress before changing tactics. Both versions are opt-in. The report separates one-shot matches from repeated offline search.

### V13.6 复盘版 / V13.6 Replay

己方回合连续点村庄计数 12 次，再点金币 2 次。在超级托管中开启「大地图指挥」，选择「V13.6 复盘版」。使用均衡、辅助培养和自动选择对手。支持 2 至 4 方、尺寸 3 或 4 的单层地表战略和经营地图。刷新后默认关闭，可以随时选回 V13.5。命令行使用 `--super --v136`。

离线训练会回到旧对局的某个回合，替换一段行动，让其他各方重新应对。下一轮从得分更高的走法继续搜索。实战时浏览器只加载训练得到的权重，根据可见战况判断是否需要改变原方案。每局照常进行一次。查阅[训练数据、续训命令和独立评测](../../training/mistvale/q-v136/README.md)。

During your turn, tap the village count twelve times, then gold twice. Enable Large map command in Super Autoplay and select V13.6 Replay with Balanced, Assist and Auto focus. It runs offline on single-layer war and city maps of sizes 3 and 4 with two to four sides. Reloading disables large map command. V13.5 remains available. Use `--super --v136` on the command line.

Offline training changes a span of decisions in a recorded match, lets opponents react, then continues searching from the best line found. During play the browser uses learned weights and the current observation to decide when to switch tactics. A live game has one attempt.

### V13.5 围城版 / V13.5 Siegecraft

己方回合连续点村庄计数 12 次，再点金币 2 次。打开超级托管，启用「大地图指挥」，选择「V13.5 围城版」。使用均衡、辅助培养和自动选择对手。大地图指挥默认关闭，刷新后需要重新开启。原来的 V11 至 V13.4 仍可选。可在浏览器离线运行，命令行使用 `--super --v135`。

支持 2 至 4 方、尺寸 3 或 4 的单层地表战略与经营地图。指挥官会比较夺取集市、圣堂和资源点的收益与放弃本轮进攻的损失。能直接击败领主时优先集中火力，主城遇险时暂停分兵。城镇操作受限时会按训练结果选择集结、断供和重铠补员的组合。亡灵双人局调整了前 13 回合的部署。模型分数不会显示在战斗界面。详见[实战结果与重放方法](../../training/mistvale/q-v135/README.md)。

During your turn, tap the village count twelve times, then gold twice. Enable Large map command in Super Autoplay and choose V13.5 Siegecraft with Balanced, Assist and Auto focus. It runs offline on single-layer war and city maps of sizes 3 and 4 with two to four armies. Reloading disables large map command. Previous releases remain available.

The commander weighs disrupting enemy income and healing against lost attacks. It can assemble a second wave, reissue recovered gear, and equip Drakeplate when finances and town limits permit. Undead duels use a different opening for thirteen turns. The CLI flags are `--super --v135`.

### V13.4 攻坚版 / V13.4 Siege

己方回合连续点村庄计数 12 次，接着点金币 2 次。在超级托管中启用「大地图指挥」，选择「V13.4 攻坚版」。保持均衡、辅助培养和自动选择对手。刷新后大地图指挥关闭，再次开启时默认选 V11。支持 2–4 方、尺寸 3 或 4、单层地表的普通战略与经营地图。剧情战役、解谜和其他不支持的场景继续使用原来的调度。命令行使用 `--super --v134`。

攻城前先估计各部队本轮能站到哪些位置、能否合力击败敌军领主。一个位置只分给一支部队，移动和出手后重新评估。模型根据视野内的兵力、城镇条件和可用增援判断何时集结。从第 14 回合起，条件允许时升级锻坊、打造赤焰徽印，优先分配给能攻击敌方领主的部队。海族和亡灵双人局以 V13.1 的部署为基础，混战保留 V13.3 的部署。可在本地离线运行，战斗界面不显示内部评分。详见 [训练、复盘与对战结果](../../training/mistvale/q-v134/README.md)。

During your turn, tap the village count twelve times, then gold twice. Enable Large map command under Super Autoplay and choose V13.4 Siege with Balanced, Assist and Auto focus. It works offline on large, single-layer war and city maps with two to four armies. Reloading disables the option. V11 remains the initial selection. The controller checks unique firing positions, nearby defenders and reinforcements before committing to a siege. Tidekin and undead duels use the V13.1 opening policy. Multiplayer games retain the V13.3 base.

### V13.3 研判版 / V13.3 Adaptive

己方回合连续点村庄计数 12 次，再点金币 2 次。打开超级托管的「大地图指挥」，选择「V13.3 研判版」，使用均衡、辅助培养和自动选择对手。刷新会关闭大地图指挥，下次开启默认选 V11。V13.3 支持 2–4 方、尺寸 3 或 4、单层地表的普通战略和经营地图。剧情战役、解谜等其他地图沿用原调度和回退规则。

模型按可见接敌情况，比较原定射击点与邻近位置。它会估计敌军下一次行动是否继续追击、能否转攻另一支部队，并用实战中两轮的承伤、输出和阵亡情况判断站位收益。预先布阵要有友军接应，且不占用已经可以发动的攻击。资源强化优先给已确定要出手的单位。设备可完全离线推理，内部评分不会出现在战斗界面。命令行使用 `--super --v133`。详见 [实战训练与对照](../../training/mistvale/q-v133/README.md)。

During your turn, tap the village count twelve times and gold twice. Enable Large map command in Super Autoplay, then select V13.3 Adaptive with Balanced, Assist and Auto focus. The model compares two cycles of potential gains and losses under different enemy responses. Inference runs offline on large single-layer war and city maps. Reloading disables this option. V11 remains the initial selection.

### V13.2 预判版 / V13.2 lookahead

己方回合连续点村庄计数 12 次、金币 2 次，启用超级托管的「大地图指挥」，选「V13.2 预判版」。选择均衡、辅助培养，优先对手设为自动。刷新后大地图指挥仍关闭。V13.1 和更早版本保留原有选项。

V13.2 在小规模无雾接敌时预测敌军一到两回合的进路，推演敌人回击，比较提前布阵与原地等待。迷雾图和原定射击点沿用 V13.1 的决策。评分只供程序内部使用。离线命令行参数为 `--super --v132`。见 [训练记录与复现](../../training/mistvale/q-v132/README.md)。

During your turn, tap the village counter twelve times and gold twice. Enable Large map command under Super Autoplay and choose V13.2 Lookahead with Balanced, Assist and Auto focus. V13.2 evaluates future firing positions and enemy replies. Some situations retain V13.1. The same map restrictions apply. Reloading disables this option.

### V13.1 联合作战 / V13.1 combined arms

己方回合连续点村庄计数 12 次，再点金币 2 次。打开超级托管中的「大地图指挥」，选「V13.1」。保持均衡、辅助培养和自动集火。限次地图会依据公开的战场规则选择经营、集结或要塞防御方案。海族和云翼族还会比较弓兵与法师、护卫的组合。不限制城镇操作时沿用首版 V13。原有 V11、V12.4 和 V13 都可以单独选择。刷新后大地图指挥关闭，重新开启时默认选择 V11。

V13.1 与 V13 的地图范围相同，所有权重都随游戏离线加载。训练与独立换位对战的命令见 [训练记录](../../training/mistvale/q-v131/README.md)。命令行模拟用 `--super --v131`。

During your turn, tap the village counter twelve times and gold twice. Open Super Autoplay, enable Large map command and select V13.1 with Balanced, Assist and Auto focus. The same single-layer war and city maps supported by V13 are available. The model runs entirely offline. It keeps the original V13 on unrestricted maps. Switching back to V13, V12.4 or V11 is supported. Reloading disables Large map command.

### V13 离线试验版 / V13 offline preview

在己方回合连续点村庄计数 12 次，再点金币 2 次。打开超级托管的「大地图指挥」，选「V13 试验版」。保持「均衡」「辅助培养」和「自动」集火，选择「托管一回合」或「连续托管」。适用 33×25 和 41×31 单层随机战略及经营图。默认关闭，原有的 V11 和 V12.4 仍可独立选择。

V13 在局中评估兵力、威胁、工程和补给。攻击候选会考虑第二个友军能否接续出手。全歼战会留兵保护领主并在合适的时候补兵。模型与游戏一起离线运行，不会上传对局，也不会在浏览器内训练。模拟器可用 `--super --v13`。参阅 [训练和评测记录](../../training/mistvale/q-v13/README.md)。

During your turn on a single-layer 33×25 or 41×31 random war or city map, tap the village counter 12 times, then gold twice. In Super Autoplay turn on **Large map command** and select **V13 Preview**, Balanced, Assist and Auto focus. Choose One round or Continuous. V13 runs locally with embedded weights. It starts disabled. V11 and V12.4 remain available.

### V11 主力与 V12.4 挑战者

在 33×25 或 41×31 的单层随机战略或经营地图中，己方回合连续点击村庄计数 12 次，再点击金币 2 次。开启超级托管中的「大地图指挥」，选择「V12.4 挑战者」。保持「均衡」「辅助培养」和「自动」集火，再选择「托管一回合」或「连续托管」。大地图指挥默认关闭，开启后默认选择 V11。切换地图或刷新会清除这次选择。

V12.4 分开训练海族三方全歼、海族四方和亡灵四方。海族在城边集结远程兵力，评估何时转向外圈截击。亡灵可以收拢近卫或集中飞行部队推进。各组以训练对局的结果决定是否启用新战术。其他多人组合保留 V12.3。

双人仅在海族全雾领主战且每回合限 1–2 次城镇操作时使用补给纵队。不限次地图上可以连续交易和建设，沿用 V12.2 的出击时机。其余双人场景也使用 V12.2。兵种数值沿用 V12.3，所有阵营的规则一致。模拟器选项仍为 `--super --v12`。详见 [V12.4 分组训练与实战评测](../../training/mistvale/q-v12d/README.md)。

During your turn on a single-layer 33×25 or 41×31 random war or city map, tap the village count 12 times and gold twice. In Super Autoplay, enable **Large map command** and select **V12.4 Challenger**. Keep Balanced, Assist and Auto focus. The feature starts off and defaults to V11 Main. Reloading or switching maps clears the selection.

V12.4 trains separate policies for three-way Tidekin elimination, four-way Tidekin and four-way Duskborn. Other multiplayer armies retain V12.3. In duels, only full-fog Tidekin leader matches with one or two town actions per round use the supply column. All other duels use V12.2 under the same V12.3 unit balance. See [V12.4 training and evaluation](../../training/mistvale/q-v12d/README.md).

### V12.3 历史版本 / Historical release

- 海族珊瑚弩手的招募费为 15 金，基础攻击为 8×3，物防为 5%。晋升潮线狙手后射程为 4。另一分支雾港游哨依旧保留近战。两栖、水面加成和陆地移动代价保持不变。该调整对玩家、电脑和各版本托管一同生效。
- 双方以击败领主为目标时，海族在全迷雾下优先积攒云海号角、集结远程兵力，遭到威胁时回防。部分迷雾或无雾时沿用 V12.2 的策略。其他种族按城镇限额选择方案。交易也会消耗一次城镇操作。
- 三方全歼按资源丰度选方案。低、中产量开局会根据城堡间距安排近城防守，后期分区搜索残军。高产量开局先强化据点。其他三四方任务另行拟合。其余双方任务沿用旧版指挥。原版电脑和玩家的单步建议不使用新模型。推理在浏览器离线完成。
- 模拟器参数为 `--super --v12`。可以搭配 `--town-actions 1 --town-trade 1`。模拟器默认与游戏原版电脑对抗。要用独立的 V11 对手复现实验，请查看 [V12.3 训练与评测](../../training/mistvale/q-v12c/README.md)。

On a single-layer 33×25 or 41×31 random war or city map, tap the village count 12 times and gold twice during your turn. Enable **Large map command** in Super Autoplay and select **V12.3 Challenger**. Keep Balanced, Assist and Auto focus, then choose One round or Continuous. Large map command starts off and defaults to V11 Main when enabled. A reload or map change resets the selection.

Reef Archers now cost 15 gold, have an 8×3 attack and 5% physical defense. Tidewatch promotion grants range 4. These rules apply to human and computer armies alike. V12.3 fits separate opening plans for Tidekin duels, other leader duels, three-way elimination and other multiplayer scenarios. Inference is offline. The simulator uses standard game enemies. The [league scripts](../../training/mistvale/q-v12c/README.md) run an independent V11 commander on each opposing seat.

历史版本资料包括 [V12.2 直接对战](../../training/mistvale/q-v12b/README.md)、[V12.1 限额与多方训练](../../training/mistvale/q-v12x/README.md)、[V12 双人对战](../../training/mistvale/q-v12/README.md) 和 [V11 主力](../../training/mistvale/q-v11/README.md)。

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
