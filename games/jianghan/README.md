# 江汉春秋

架空汉末单人经营策略游戏。掌管一至两座城池，按月安排耕作、官职、贸易、外交和行军。在第 25 月起可以通过军事、政治、商贸、民生中的任一目标取胜。全图统一可提前结局。满十年按治绩定胜，尚有领地的一方可继续自由演进。

## 试玩

- 在仓库根目录运行 `node games/jianghan/package.mjs` 生成独立版 `release/江汉春秋.html`。双击即可离线游玩。手机端建议从维修站打开，部分文件预览器不能运行网页游戏。
- 在维修站进入小游戏的棋类目录，选择「江汉春秋」。可直接打开站内地址 `#minigames/jianghan`。全屏模式、语言和音效跟随维修站。
- 初次建议选「江汉初起」和「临川」。点右上角来信，可试排编训和征召各 40 人，核对下月国库。点「结束本月」先查预案，确认后才封令。关掉预案仍可改令。点「天下」进入郡图，选新禾查看铁矿、田庄及相邻路线，向独立城提出通商。进入「霸业」查看四种胜利条件。
- 横向滑动或按住拖动可浏览宽幅城景和地图。键盘 M 切换地图，E 查看核签表，Esc 关闭面板或打开系统菜单。战前可以布阵，战中可以只托管一队或托管余战。自动推进遇到军情、来函、事件、低粮等会暂停。
- 临时进度、月初、上月、战前和十个手动位使用 IndexedDB。手动位可命名，可在战中保存。月报下的年表支持回到月初另作决定，原时间线请先存入手动位。浏览器支持 gzip 压缩流时，年表保留最近 120 个月的月初快照，压缩数据总量上限 10 MiB。跨设备、移动单文件位置或更换浏览器前先导出 JSON。无痕模式退出后可能丢失进度。

## 第十二版政治路线

[实测与全部样本](design/novice-v12-results.md) · [临川的连任逐月记录](design/reelection-linchuan-v12.md) · [安陵和朔原少赢一局的原因](design/reelection-review-v11.md)

进入「军师」，选「九郡共主」。本月先看方略里的下届票数和对手预警，再按顺序核签建议。战争、来函和事件可能改变局面，处置后再问一次。以下例子都选「江汉初起」临川。

- 种子 625467，第 33 月[留马备防](design/screenshots/江汉春秋-战马备防.jpg)。次月[试票有七郡](design/screenshots/江汉春秋-续盟试票.jpg)，按现有盟期推到九月只余三郡。军师会先指出需要续约的盟友。预估假定城池归属和投票资格不变，回函和战事仍可能改变结果。
- 种子 4065814629，第 22 月在新禾[改产商品](design/screenshots/江汉春秋-争取客源.jpg)，争取与临海竞争客源。第 36 月[军师预警](design/screenshots/江汉春秋-临海预警.jpg)临海最快第 40 月商胜。保留对方的支持，争取撑到第 45 月连任。最快获胜月是根据公开战报连续达标的推算。
- 安陵和朔原扩张时，会结合郡治数、票数、主要买家和已停外销数判断哪些商路还能留。只有连续两次当选才算政治胜，等待表决时也要保住至少一座郡治。

### 复查第十二版

从仓库根目录运行。默认逐条执行军师给玩家的建议。`--mode=v11` 切回第十一版军师，逐月详查可用 `ballot-audit.mjs --v11`。下列命令分别复跑默认组合、追踪上版退步、核对临川关键局、从归档重建报告，以及检查离线版操作。

```sh
node games/jianghan/novice.mjs --out=test-results-jianghan/v12/check-default.csv
node games/jianghan/reelection-review.mjs --out=test-results-jianghan/v12/review/events.csv
node games/jianghan/reelection-linchuan.mjs --jobs=3
node games/jianghan/novice-v12-report.mjs
node games/jianghan/package.mjs
node games/jianghan/check-novice.mjs --path=politics --scenario=standard --player=F1 --seed=4065814629
```

用 PowerShell 从独立验收组读取相同种子，分别运行两版。

```powershell
$rows = Import-Csv -Encoding utf8 games/jianghan/design/novice-v12-front-control.csv
$seeds = ($rows.seed | Select-Object -Unique) -join ','
node games/jianghan/novice.mjs --target=politics --seats --player=F2 --scenario=frontier --seeds=$seeds --mode=v11 --out=test-results-jianghan/v12/check-baseline.csv
node games/jianghan/novice.mjs --target=politics --seats --player=F2 --scenario=frontier --seeds=$seeds --out=test-results-jianghan/v12/check-plan.csv
```

将文件名中的 `front` 换为 `world` 并去掉剧本和势力限制，可复跑全部 1,800 局。换为 `lin` 并指定 `--player=F1 --scenario=standard` 可复跑追加的 260 局。换为 `north` 并只指定 `--player=F2,F3` 可复跑追加的 912 局。原临川 160 局种子见 `novice-v11-lin-plan.csv`，沿用临川限制。

## 第十一版政治路线

[军师实测与逐局数据](design/novice-v11-results.md) · [临海少赢三局和五场旧胜局的逐令复盘](design/decline-review-v10.md)

选「江汉初起」临川，在军师处选择「九郡共主」。每月先看方略，再核签政令。出访有新事件时再问军师，战斗可以托管。军师用当月可见的城市、条约、兵力和成交来判断，玩家仍可更改或撤回建议。

- [临川首月](design/screenshots/江汉春秋-临川守郡.jpg)先争取与江陵通商。边邻的回函还没到时，唯一郡治要留 180 名正兵，开局只有 100 人就暂缓从这里出征。[商约生效](design/screenshots/江汉春秋-临川商约.jpg)后再利用安全期扩张。旧版会失守的种子 3514401038 在本版守住了郡治，第 45 月连任。
- [临海调兵](design/screenshots/江汉春秋-广泽调防.jpg)可用「江汉初起」种子 1527790360 重现。广泽拥挤时，军师查明邻城有余粮和住房，才建议分兵。保住有效城票，才能与同郡另一城合为一张郡票。
- [临海九月表决](design/screenshots/江汉春秋-临海表决.jpg)可用「百舸争流」种子 2720565598 重现。拥立回函将至时，先看计票再决定下月使节去处。停销下月才生效，军师会在商贸胜利临近时说明近期成交与建议停销的条数，为连任留出时间。

### 复查第十一版

从仓库根目录运行。模拟逐条执行界面上的政令，不使用自动代管玩家势力的 AI。复现第十一版加 `--mode=v11`，第十版加 `--mode=v10`。省略时用当前方略。`--seats` 额外记录开局郡治的失守、收复、无郡治月数和出征留守人数。报告脚本读取 design 下的已归档结果并核验配对关系。

```sh
node games/jianghan/novice.mjs --mode=v11 --out=test-results-jianghan/v11/default.csv
node games/jianghan/novice.mjs --target=politics --scenario=standard --player=F1 --seats --seeds=3514401038,3359311144 --mode=v11 --out=test-results-jianghan/v11/seats.csv
node games/jianghan/decline-review.mjs --jobs=3 --out=test-results-jianghan/v11/review.csv
node games/jianghan/ballot-audit.mjs --player=F5 --scenario=standard --seeds=2068206768,4044957245 --v11 --out=test-results-jianghan/v11/port-detail.json
node games/jianghan/ballot-audit.mjs --player=F5 --scenario=standard --seeds=2068206768,4044957245 --v10 --out=test-results-jianghan/v11/port-detail-v10.json
node games/jianghan/novice-v11-report.mjs
node games/jianghan/package.mjs
node games/jianghan/check-novice.mjs --path=politics --scenario=standard --player=F1 --seed=3514401038
node games/jianghan/check-novice.mjs --path=politics --scenario=standard --player=F5 --seed=1527790360
node games/jianghan/check-novice.mjs --path=politics --scenario=delta --player=F5 --seed=2720565598
```

以下 PowerShell 示例重跑临海最后 192 个独立种子。换成 `novice-v11-verify-control.csv` 可重跑第二批。换成 `novice-v11-world-control.csv` 并去掉两处 `--player=F5` 可重跑全势力组。临川专项用 `novice-v11-lin-control.csv`，把两处 `--player=F5` 都换成 `--scenario=standard --player=F1 --seats`。

```powershell
$rows = Import-Csv -Encoding utf8 games/jianghan/design/novice-v11-final-control.csv
$seeds = ($rows.seed | Select-Object -Unique) -join ','
node games/jianghan/novice.mjs --target=politics --player=F5 --seeds=$seeds --mode=v10 --out=test-results-jianghan/v11/check-control.csv
node games/jianghan/novice.mjs --target=politics --player=F5 --seeds=$seeds --out=test-results-jianghan/v11/check-plan.csv
```

## 第十版政治路线

[实测报告与逐局数据](design/novice-v10-results.md) · [旧版 37 局的失利与提前商胜](design/ballot-review-v9.md) · [临川表决记录](design/linchuan-ballots-v10.csv)

以下为第十版的历史结果。当时选「江汉初起」临川，在军师处把「九郡共主」设为志向，战斗托管。每月打开「本月方略」，核对后拟令，出访回来再问处置。默认种子 2 在第 33 月以八票当选，第 45 月以九票连任。在第十版的种子 3359311144 中可见[失守后如何夺回临川](design/screenshots/江汉春秋-临川失守.jpg)，第 39 月收复，至第 57 月[连任](design/screenshots/江汉春秋-临川连任.jpg)。

- 临川单城起家，先守郡治，争同郡第二城，并拉拢能带来多郡支持的诸侯。即使票数已够，任何一个月丢掉全部郡治都会使连任中断。军师会避免签下妨碍收复的条约。
- 月度建议会点出哪座城能补上第二张城票、哪份条约先到期。每年九月表决，八月是新函赶上本届的最后机会。盟约和拥立都要有效，城内还得有人、无缺粮、民心至少 55、治安至少 50。
- 若想坚持政治路线，商胜开放前两个月起就会评估是否提前收缩出口。留意方略中的停销警告，核签时可撤回。选择其他志向不会启用这项调整。

第九版与第十版在相同开局各走一遍。默认 72 组全部按志向获胜。新种子首轮用于进一步排查，最后独立验收中，江汉初起临川从 32/64 提高到 46/64，全势力政治从 352/432 提高到 367/432。随机开局仍可能输给对手或先达成其他胜利。

### 复查第十版

在仓库根目录运行。报告默认读取留存的 CSV，加 `--audit` 会重放临川的 13 组新旧开局并核对正式表决。分别指定 `--mode=v9` 和 `--mode=v10` 重现当时的方略。下列网页演示使用当前版本。

```sh
node games/jianghan/novice.mjs --mode=v10 --out=test-results-jianghan/v10/default.csv
node games/jianghan/ballot-review.mjs --jobs=3 --out=test-results-jianghan/v10/review.csv
node games/jianghan/novice-v10-report.mjs --audit
node games/jianghan/package.mjs
node games/jianghan/check-novice.mjs --path=politics --scenario=standard --player=F1 --seed=3359311144
```

以下 PowerShell 示例从留存表读取完整的种子，重放最后独立验收的全势力组。换用 `novice-v10-final-lin-v9.csv` 并在两条模拟命令上加 `--scenario=standard --player=F1` 可重放临川追加的 40 局。首轮两组分别用 `novice-v10-control.csv` 和 `novice-v10-linchuan-v9.csv`。复跑旧样本的 216 局用 `novice-v9-retest-plan.csv`。

```powershell
$rows = Import-Csv -Encoding utf8 games/jianghan/design/novice-v10-final-v9.csv
$seeds = ($rows.seed | Select-Object -Unique) -join ','
node games/jianghan/novice.mjs --mode=v9 --target=politics --seeds=$seeds --out=test-results-jianghan/v10/control.csv
node games/jianghan/novice.mjs --mode=v10 --target=politics --seeds=$seeds --out=test-results-jianghan/v10/plan.csv
```

## 第九版政治路线

[完整测试报告](design/novice-v9-results.md) · [巴山原七局复盘](design/ballot-audit.md) · [开局方略](design/screenshots/江汉春秋-巴山开局.jpg) · [第二次表决](design/screenshots/江汉春秋-巴山连任.jpg) · [胜局](design/screenshots/江汉春秋-巴山政治胜局.jpg)

初次尝试政治路线，可选「江汉初起」巴山，保留世界种子 2。打开军师，选「九郡共主」并设为志向，托管战斗，每月采纳方略。第一年先看陇西、栈亭能否带来陇山郡票，第三年九月检查能否凑齐六郡。第四年九月才有机会连续两届当选。月初试票会受当月战果和粮食交割影响。

- 军师根据势力风格和北境战况决定主动扩张到六城或八城。偏重守备和外交的势力优先争取大国拥立，降低同郡第三城的优先级。其他势力会预留争夺商埠或北方要地的机会。既有盟约仍受保护。
- 一家盟友可能影响多个郡。政令会说明潜在票数，盟约只剩两三个月时，优先为关系已达标、可能影响至少两郡的盟友续约，避免待答的拥立函占掉机会。
- 非收获月如存粮不够本月口粮，先查有没有已安排的粮运。能安全调粮时，军师会从己方城市按实际运力发货，给调出城留三个月口粮，给国库留两个月俸饷。调粮仍需按月末的交割结果查收。
- 原本六组未按指定路线获胜的默认开局，都通过了浏览器逐月回放。江汉初起为临川、朔原、江陵、巴山，北关争马为安陵，百舸争流为巴山。回放逐月核对画面上的政令、撤回、存读档和最后胜法。

### 复现第九版对照

以下命令在仓库根目录运行。每组对照只改军师，种子、玩家身份和结算规则相同。保留 `--mode=v8` 可复测四城旧策略。若只重建报告，直接执行最后一条统计命令并去掉 `--audit`，它会使用仓库内的逐届记录。

```sh
node games/jianghan/novice.mjs --mode=v9 --out=games/jianghan/design/novice-v9-default.csv
node games/jianghan/novice.mjs --mode=v9 --target=politics --seeds=3049500302,396733842,709939492,2687479394,1249592732,4228234545 --out=games/jianghan/design/novice-v9-known.csv
node games/jianghan/novice.mjs --mode=v8 --seeds=2159975948,342530677,2231507231,2884633053,2003130561,3126524899,3802426439,4192667208,4158379086,3386588728,4210088597,84032472 --out=games/jianghan/design/novice-v9-control.csv
node games/jianghan/novice.mjs --mode=v9 --seeds=2159975948,342530677,2231507231,2884633053,2003130561,3126524899,3802426439,4192667208,4158379086,3386588728,4210088597,84032472 --out=games/jianghan/design/novice-v9-holdout.csv
node games/jianghan/novice.mjs --mode=v8 --target=politics --scenario=standard --player=F6 --seeds=3641704886,2549031506,331340624,1259027295,3739511368,3795925026,2672709532,2884517512,3726746793,1971698005,4004088312,1133528831,1623874796,2882059947,3697590292,1116754347,1615855273,2273647953,3257366778,361619658 --out=games/jianghan/design/novice-v9-bashan-v8.csv
node games/jianghan/novice.mjs --mode=v9 --target=politics --scenario=standard --player=F6 --seeds=3641704886,2549031506,331340624,1259027295,3739511368,3795925026,2672709532,2884517512,3726746793,1971698005,4004088312,1133528831,1623874796,2882059947,3697590292,1116754347,1615855273,2273647953,3257366778,361619658 --out=games/jianghan/design/novice-v9-bashan-plan.csv
node games/jianghan/novice.mjs --mode=v8 --target=politics --seeds=2720565598,2684850214,2389224061,4256477491,742153660,1283677668,1118577113,6675838,3514401038,2423615936,946513929,3359311144 --out=games/jianghan/design/novice-v9-retest-v8.csv
node games/jianghan/novice.mjs --mode=v9 --target=politics --seeds=2720565598,2684850214,2389224061,4256477491,742153660,1283677668,1118577113,6675838,3514401038,2423615936,946513929,3359311144 --out=games/jianghan/design/novice-v9-retest-plan.csv
node games/jianghan/ballot-audit.mjs --v8 --verify-v8 --out=test-results-jianghan/v9/ballot-old.json
node games/jianghan/ballot-audit.mjs --v9 --out=test-results-jianghan/v9/ballot-new.json
node games/jianghan/novice-v9-report.mjs --audit
```

### 在浏览器中逐月核对

```sh
node games/jianghan/package.mjs
node games/jianghan/check-novice.mjs --path=politics --scenario=standard --player=F6
```

## 新手跟随推演

第一次上手可以在「江汉初起」选朔原，按 A 打开军师问策，选择「怎么选战略 → 山河一统」。若要换路线，选中后点「设为志向」。选好的路线一直保留，除非你亲自更改。

1. 点「看本月完整方略」，也可以从月报进入。想复现推演，选「改为托管」。托管只负责战斗。
2. 对照目标、上月进展、现钱和俸饷，查看军师列出的各道命令。宣战、出征、盟约、停销、消耗宝物和接委托等会另作提示。右边的金额表示本次下令时国库的实际变化。税收、交割和战果等月末结算。
3. 点「按方略拟令」。如果出访遇到事件，先读结果，再选「采纳这次处置」。想自己办时，可撤回整套方略或在「核签政令」逐条撤回。若一项政令已有后续依赖，先撤回后续那条。
4. 核签后确认结束本月。遇到让城庇护的请求，军师会建议谢绝。下月看月报，再打开方略。已拟整套方略时，不需要重复执行「单项建议」。没有追加政令时，先核查粮食和俸饷，再沿用原安排。

### 军师按什么安排本月

- 军事从可通行的邻城中选目标，按侦察结果编队，确保有破门兵和足够火力。郡治保留实兵，新占的郡治优先修墙、补兵，达标后守住连续月份。
- 政治优先拿到本郡的两城支持，再争取能影响多个郡的盟友。军师区分第一次九月表决和次年连任，提醒续盟、援助和信誉。商贸进展较快时可能建议暂停部分出口，让政治路线有时间完成。这样做有丢掉本可取得的商贸胜利的风险。若只求尽快取胜，可在核签时撤回停销令。已经生效的停销可在集市恢复。
- 商贸先补产地、税源和货源，再补不足的伙伴、郡和交易额。订单会考虑资金、库存与运输风险。临近达标时检查哪些成交即将移出十二个月的计算窗口。
- 民生优先扩大到四城，安排安置、住房、粮食和民心。争取和平归附，必要时也会提议出兵。持续安居要求同一批城市保持达标，临时换城会影响进度。
- 每条路线都能利用探索、装备和委托。探索事件揭晓后才选处置。推演使用均衡长局，不调整敌军、资源、表决或胜利门槛。没有为剧本、势力或种子预置过关脚本。

[第八版逐局统计和结局](design/novice-results.md) · [桌面版](design/screenshots/江汉春秋-本月方略.jpg) · [手机布局](design/screenshots/江汉春秋-新手方略手机版.jpg) · [实机结局](design/screenshots/江汉春秋-新手军事胜局.jpg)

### 在仓库根目录复现第八版数据及测试当前界面

```sh
node games/jianghan/novice.mjs --mode=v7 --out=games/jianghan/design/novice-v7.csv
node games/jianghan/novice.mjs --mode=v8 --out=games/jianghan/design/novice-default.csv
node games/jianghan/novice.mjs --mode=v8 --seeds=3049500302,396733842,709939492 --out=games/jianghan/design/novice-validation.csv
node games/jianghan/novice.mjs --mode=v8 --seeds=2687479394,1249592732,4228234545 --out=games/jianghan/design/novice-holdout.csv
node games/jianghan/novice-report.mjs
node games/jianghan/novice.mjs --scenario=standard --player=F3 --target=military --trace
node games/jianghan/package.mjs
node games/jianghan/check-novice.mjs --campaign
node games/jianghan/check-novice.mjs --path=politics
node games/jianghan/check-novice.mjs --path=economy
node games/jianghan/check-novice.mjs --path=welfare
```

推演按输入顺序写入 CSV，可用 `--jobs=4` 调低并行度。旧版对照只跟随给出明确命令或做法的建议。新手不会自行决定宣战对象、队伍搭配和发兵时机。旧版的对照成绩只适用于这一假设。

## 军师问策

在城里点右上角「军师问策」，或从天下地图的缩放键旁点「军师」。键盘按 A 也能打开。月报和核签表会主动显示一条建议，右上角「主动进言」可以单独关闭。

1. **先选方向。** 点「怎么选战略」比较四种胜法。点某条路线可先看三个阶段、胜利差距和风险。「设为志向」才会更改追踪目标。
2. **再排本月。** 点「本月先做什么」，或输入“柳溪缺粮怎么办”“怎么拿郡票”“怎么守城”。中英文关键词在本地匹配。遇到不认识的问题，军师会说明并回到本月重点。
3. **去办一件事。** 「前往」会打开相应城池的操作页。看顶部做法，办完点「再问军师」。部分建议能直接列入本月政令，可在核签前撤回。单项建议中，宣战、出兵、缔盟和交付物资等由你亲自决定。
4. **月末回看。** 查看月报的实际变化，打开「下一步看什么」对应的页面，核对上月的选择是否生效。遇到拿不准的方向，还可以从军师页进入该路线的胜局复盘。

[桌面问策](design/screenshots/江汉春秋-军师问策.jpg) · [三步方略](design/screenshots/江汉春秋-军师方略.jpg) · [手机问策](design/screenshots/江汉春秋-军师手机版.jpg) · [规则与验证](design/15-军师问策.md)

## 第六版调整

- **均衡长局**　守住十城，其中三座郡治稳固，连续三个月可获军事胜利。民生路线要求同四城连续安居九个月。原案快局仍为四座稳固郡治、安居六个月。
- **北关争马与百舸争流**　北方开战后，交战各方会提早尝试停战。水网剧本中，商队会减少向即将取得商贸胜利的对手补货，危急粮食、盟友和手动商单照常处理。
- **新禾与白沙**　新禾枪兵可在移动至少两格后沿直线刺出两格，守军也能从完好的己方城门后出枪。白沙枪兵须贴近友军盾兵，或在邻接友军时主动防御，才能减免远射伤害。
- [调整说明](design/14-四路胜负与战阵.md) · [1,800 个配对开局](design/balance-v6.md) · [新禾变招](design/screenshots/江汉春秋-新禾直刺.jpg) · [白沙掩护](design/screenshots/江汉春秋-白沙掩护.jpg)

## 开局与复盘

- **重玩上次开局**　世界种子可以填写 0 到 4294967295，也可以随机生成。有自动进度时，「沿用上局设置」会填入同一剧本、势力、种子、规则和引导偏好。点「执掌印绶」并确认才会替换进度。
- **复盘安陵与江陵**　从「霸业 → 胜局复盘」选政治或民生，分别查看安陵如何守住郡治拿下六票，以及江陵如何在扩张后保持四城安居。两局均来自「江汉初起」。
- **查看城防战法**　南桥、石津、新禾、白沙、珠湾和渔阳有了新的出手机会。「九郡风物 → 实战例证」同时展示上阵局数、实际生效局数和单次损失差异。战报区分主战法、变招和掩护。
- [调整与诊断](design/13-九郡博弈与地方兵.md) · [840 个开局对照](design/balance-v5.md) · [南桥架桥营](design/screenshots/江汉春秋-南桥架桥营.jpg) · [江陵民生复盘](design/screenshots/江汉春秋-江陵民生复盘.jpg) · [安陵政治复盘](design/screenshots/江汉春秋-安陵政治复盘.jpg)

## 第四版新增玩法

- **重开同一世界**　选择剧本后填写 0 至 4294967295 的种子，或点随机按钮。相同剧本、规则、种子与决策可以复现相同的天气和战局。观察其他势力不会改变全自动对局结果。
- **检验地方战法**　「九郡风物」中选任一城，展开「实战例证」，可以对照同一击有无本城战法时的损失。门上攻具、林中弓手、半血骑兵的条件各不相同。例子来自完整的全自动对局。
- **指挥乡兵**　地方兵优先编训。电脑会安排水路拦截、抢占射击位置，在攻门时给骑兵留出冲锋距离。南方城关有林地，西部城关有高地，手动布阵也能利用。
- [规则与旧版十城诊断](design/12-世界种子与地方战法.md) · [胜率、路线和逐城实测](design/balance-v4.md) · [战法实录](design/screenshots/江汉春秋-战法实录.jpg) · [自选种子](design/screenshots/江汉春秋-世界种子.jpg)

## 第三版新增玩法

- **观察诸侯**　「霸业」可以查看六家的探索、委托和宝物使用情况。五个对手会按本方粮饷和人手决定去哪里、接哪些委托、把宝物交给谁。自动模拟时玩家席也遵循同一套决策。四份胜局复盘能按月查看这些行动，以及战法和克制触发次数。
- **挑选乡兵**　进入「九郡风物」查看 27 城的专属战法、优势与弱点。临川弓手在高地或齐射令下增伤，新禾长枪擅长反击，巴山藤盾可抵挡近战。出阵时可看敌我双方的地方兵。布阵、伤害预览、托管和实战遵循相同的战法规则。
- **查看城池变迁**　点「营造」预览升级后的建筑。开工后有脚手架，竣工后新屋出现在城内。在月报或营造页进入「城池变迁」，对比初建与今日的城貌。受损和修复也会改变外观。
- [规则、战法和调平记录](design/11-诸侯行动与城池变迁.md) · [临川四个时期](design/screenshots/江汉春秋-城池变迁.jpg) · [四城建设实景](design/screenshots/江汉春秋-建设实景.jpg) · [布阵示例](design/screenshots/江汉春秋-地方战法.jpg)

## 探索与经营

- 点城名下方的地标进入「九郡风物」。27 城各有城景和建筑布局，可跨城查看乡兵、主业、营造、生产与书院专学。城池特性直接进入编训、建造和月结。
- 开局先看「委托」。在临川可接「明镜高悬」，再给沈砚配好山河图，派他去「探索 → 听讼亭」。也可到驿道剿匪、客舍访贤、遗址寻宝。每月可出访一次，花费 50 文和本城 20 粮。
- 每季可选两项委托，最多同时接三项。可免费婉拒。逾期或失守会受罚。宝库有 12 件装备和 4 类可消耗的城策。每人可穿戴武备、信物、行装各一，使用城策会永久改变所选城。
- 「人才」可看 135 人的生平和履历。22 位重点人物合计有 44 章事件。来信三个月内答复，首封答复影响下一封。旧版 81 人存档会保留原任职，补入 54 位在野人才。
- 「霸业 → 胜局复盘」可对照四场胜局，拖动月轴查看各月战果、核心指标和连续达标次数。复盘不会覆盖本局。
- [系统数值、开局步骤和验证方法](design/10-九郡风物与胜局复盘.md) · [二十七城图册](design/screenshots/江汉春秋-九郡风物.jpg) · [城市配置](design/data/city-traits.csv)

## 平衡与测试

第六版每版使用 600 个种子、三个剧本，共 1,800 局。军事独胜从 13.2% 提高到 25.5%，民生从 34.4% 降到 27.0%，政治与商贸分别为 23.7%、23.3%。末批 360 局未参与调参。巴山在北关争马仍有 30.2% 胜率，临海在百舸争流为 18.3%。朔原总体升至 26.5%，安陵降至 10.2%。[第六版对照报告](design/balance-v6.md)列出全部分组、胜率和战法次数。

第五版比较 280 个种子在三个剧本中的表现。每版 840 局，其中 480 局来自新抽取的种子。朔原胜率由 28.2% 降到 20.0%，安陵由 6.1% 升到 13.2%，江陵由 9.4% 升到 15.2%。三个剧本均有六家获胜记录。北关争马仍偏向巴山，百舸争流仍偏向临海，单独军事胜率降到 13.6%。[各剧本数据和战法次数](design/balance-v5.md)可逐项核查。

第四版用 120 个种子在三个剧本中对照新旧规则，各跑 360 局。巴山从 99 胜降至 69 胜，江陵从 10 胜升至 41 胜。军事、政治、商贸、民生各自单独获胜 80、84、105、89 局，另 2 局同时达成商贸和民生。江陵在「江汉初起」仍未胜出，朔原总体偏强，安陵偏弱。详见[各剧本对照和逐城实测](design/balance-v4.md)。

[设计基线](design/README.md)保留快局规则。[均衡长局表](design/data/victory-balanced.csv)覆盖军事、商贸和民生三项，默认使用长局。两种模式的资源、交战和结局时限一致。局长取决于选择与对手。

|商贸条件|原案快局|均衡长局|
|---|---:|---:|
|近 12 月有效成交|6,000|10,000|
|其中出口|1,800|4,000|
|伙伴政体|3|5|
|覆盖郡数|5|6|
|国库|18,000|42,000|
|连续达标|3 月|6 月|

[第一版的长局](design/balance-playtest.csv)未出现军事和政治胜利。[第二版](design/archive-v2/balance.csv)调整了围城、留守、后勤与跨郡外交。第三版在相同开局中加入各家自主探索、委托、装备、城策和乡兵战法。

两档军事胜利都需直辖至少 10 城，连续 3 个月。原案快局需 4 座稳固郡治，均衡长局需 3 座。每座稳固郡治需治安 50、城防 30、实兵 60。开局物资未改。

|均衡长局|军事|政治|商贸|民生|
|---|---:|---:|---:|---:|
|第三版调参前|2|10|4|11|
|第三版最终|6|8|6|7|

27 个开局分别轮换六个观察席位，162 次运行逐月一致，平均 57.9 个月结束。三个剧本均出现军事胜利。临川、安陵、朔原、江陵、临海、巴山分别取得 3、5、5、2、4、8 胜。固定开局参与过调参，仍有势力和剧本偏向，不能推算真人胜率。

[第三版逐局统计](design/archive-v3/balance.csv) · [第四版六席复核](design/archive-v4/balance.csv) · [第五版六席复核](design/archive-v5/balance.csv) · [第六版六席复核](design/proofs/balance.csv) · [第五版新种子战法](design/v5-random/regiments.csv) · [玩家指令回归](design/proofs/player-check.csv)

[游戏内查看诸侯行动](design/screenshots/江汉春秋-诸侯行动.jpg) · [胜局复盘示例](design/screenshots/江汉春秋-胜局复盘.jpg)

## 开发与复验

从仓库根目录运行。项目已使用 esbuild 和 Playwright。

|命令|用途|
|---|---|
|`node games/jianghan/compile-data.mjs`|将设计表编译为 data.js，表变更后执行|
|`node --test "tests/jianghan*.test.mjs"`|规则和集成测试，包括三条路线全年 144 个值逐一对账|
|`node games/jianghan/simulate.mjs --all --jobs=6 --proof`|27 组全局模拟，各跑六个观察视角，写出统计表和四份胜局记录。只需复核时去掉 --proof|
|`node games/jianghan/simulate.mjs --panel=prior --jobs=6 --proof=games/jianghan/design/v6-prior`|重跑原有 840 个开局，生成第六版战例|
|`node games/jianghan/simulate.mjs --panel=wide --jobs=6 --proof=games/jianghan/design/v6-wide`|重跑新增 600 个开局|
|`node games/jianghan/simulate.mjs --panel=verify --jobs=6 --proof=games/jianghan/design/v6-verify`|重跑独立验证的 360 局|
|`node games/jianghan/balance-v6.mjs`|用三组新数据与归档对照生成报告、图鉴统计和安陵与江陵复盘，再执行打包命令|
|`node games/jianghan/simulate.mjs --start=12000 --count=40 --jobs=6`|从指定种子开始另跑 40 组，不改动既有对照文件|
|`node games/jianghan/simulate.mjs --replay=games/jianghan/design/proofs/politics.json`|从原始开局重演一局并逐月验证|
|`node games/jianghan/simulate.mjs --player-check --jobs=6 --proof`|轮换六家和三剧本，按玩家权限实际下令，每月重新读档，另存 18 局结果|
|`node games/jianghan/check-towns.mjs --all`|从实际开局拍摄四个时期和四座城市，另做 27 城高密度建造检查|
|`node games/jianghan/encode-art.mjs`|更新 PNG 后生成同尺寸 WebP，需要本地 Chromium|
|`node games/jianghan/check-cities.mjs`|校验 27 城在两种语言、7 种屏幕尺寸下的交互位置，并输出城景图册|
|`node games/jianghan/package.mjs`|生成不依赖网络或本地服务器的单文件|
|`node games/jianghan/check-browser.mjs`|在 1366×768、390×844、844×390、320×660 运行离线版。可用环境变量 JIANGHAN_URL 指定站点入口，JIANGHAN_BROWSER 指定浏览器通道|
|`node games/jianghan/check-advisor.mjs`|在四种尺寸验证问策、路线切换、操作页预选、政令撤回、存档与月报|
|`node games/jianghan/check-advisor-campaigns.mjs`|轮换三剧本六家，比较逐月问策与未问策的终局数据|
|`node games/jianghan/check-growth.mjs`|在四种尺寸购买郡府、验收施工与完工、切换今昔并读档|
|`npm run build`|类型检查，打包维修站，包括游戏入口、样式与画面|

核心规则入口为 [engine.js](engine.js)，表和世界初态在 [core.js](core.js)。[game.js](game.js)处理画面、预案副本及存档。城市、贸易、官员、战斗、气候、胜利按模块分开。内置 GPT Image 原始提示词与用途见[首批资源](art/README.md)、[扩展图集](art/EXPANSION.md)和[营造图集](art/BUILDINGS.md)。

## 当前边界

- 27 城以各自的二维插画为底，叠加建筑和施工状态。独立城沿用地方政体规则，列传来信留给玩家。旧存档不追算对手过去的探索记录。
- 外来户按城记录已计入的数量，普通迁移会扣减重复计数。跨城军户混编和伤亡未逐户保留原始批号，极端复员迁徙下的民生统计仍有偏差风险。
- 当前验证覆盖本机 Chromium 的桌面与手机尺寸。尚未在实体 iOS、Android、鸿蒙设备或应用商店安装包中逐端验收。内置存档没有云同步。
