# 潮线训练补搜 · 进攻准备与二击

[三轮总表](c1da43f125a0a9c8c4b3c144cf6345151b3350af592e634e021991b49dc41132/budget-8/summary.json) · [按席选中的胜局](c1da43f125a0a9c8c4b3c144cf6345151b3350af592e634e021991b49dc41132/budget-8/best.csv) · [全部尝试索引](c1da43f125a0a9c8c4b3c144cf6345151b3350af592e634e021991b49dc41132/budget-8/attempts.csv) · [未胜席](c1da43f125a0a9c8c4b3c144cf6345151b3350af592e634e021991b49dc41132/budget-8/pending.json) · [首杀后同局对照](c1da43f125a0a9c8c4b3c144cf6345151b3350af592e634e021991b49dc41132/audit/19e4e2983c57c777e33437d5ff258cd3a2e92da0bf6c5b248e7e4e4fb6a62297/post.csv)

三轮共 486 局，474 条与先前固定执行及历史复搜不同的轨迹，287,442 条命令均经回放，31 个胜局另经独立重跑。**70 个席位中 28 个找到胜法，46 个首次击杀敌将。** 余下 42 席有 18 席击杀后未取胜，24 席未完成击杀。双人、三人、四人分别找到 6/10、11/30、11/30 个席位的胜法。全雾、局部雾、明图分别为 6/30、12/21、10/19。

仅在 Estuary 的训练图上复搜。原 118 个未胜席中，69 席曾攻击敌将但没击杀，1 席从未攻击到敌将。此目录只含这 70 席。另 48 席已击杀过，交由其他实验处理。每次使用完整原图与原始席位，还原同一战斗起点。所有席位均由 `cairn-public.observer` 限制观察，其他玩家与我方基础后备均为 V13.12，记忆各自独立。对局不能读取地图编号、种子、战斗随机流或先前对局。离线调度器允许利用上一轮结果决定要重跑的参数。

**下表只描述特意挑出的未胜席。** 每席试过多条策略后取胜，不能视为新地图胜率。首个阶段公平比较四套完整配置，配置之间存在多个差异，不能据此把所有增益归到其中一项。

## 四路对照

[完整结果](e6ce73ca643b510569c999ced76ee2f92dc571fccceda55ec639ff46442ed188/budget-4/summary.json) · [按席位及走法](e6ce73ca643b510569c999ced76ee2f92dc571fccceda55ec639ff46442ed188/budget-4/attempts.csv) · [首个执行差异](e6ce73ca643b510569c999ced76ee2f92dc571fccceda55ec639ff46442ed188/audit/1a067310377d50949e86b12d7b4687cb7d69cbf46ca1121f8e4ef234a17c62de/differences.csv) · [攻击分布](e6ce73ca643b510569c999ced76ee2f92dc571fccceda55ec639ff46442ed188/audit/1a067310377d50949e86b12d7b4687cb7d69cbf46ca1121f8e4ef234a17c62de/summary.json)

| 每路 70 局 | 首次介入与计划发起回合 | 攻到敌将 | 首攻持号角 | 同射手续攻 | 不同射手集火 | 至少击杀一将 | 获胜 | 独赢席 |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| stock | 第 3 回合准备号角，第 5 回合单路进攻 | 61 | 1 | 21 | 3 | 10 | 5 | 4 |
| bank | 第 5 回合准备号角，第 6 回合两路进攻 | 54 | 41 | 41 | 7 | 21 | 8 | 6 |
| pincer | 第 3 回合补远程，第 5 回合两路进攻 | 57 | 0 | 3 | 28 | 7 | 3 | 2 |
| range | 第 4 回合整队，第 5 回合两路进攻，重视降低反击损失 | 61 | 0 | 3 | 23 | 12 | 2 | 1 |

续攻与集火均指同回合再次攻击同一敌将，两个指标可能重叠。记录按实际攻击动作统计，包含未命中。若已看见敌将且有能接战的远程，允许早于计划出击。发起后按射位、攻击顺序和剩余物资重算命中、反击、复活、连击的概率。药剂、号角与升级逐次询价，补给或移动后重新检查当前局势。表中独赢席只与同批四路比较。

- 旧局按敌将最低剩余 HP、首次攻击时间、存活时间选每席最接近击杀的一局。69 次最近攻击有 24 次将敌将打到个位数 HP，69 次开火时均无号角，55 次未达制作所需的圣所条件，57 次可变现资金低于 50，23 次射手没能活过反击。该口径取每局敌将 HP 最低的一击，与上表取首次攻击不同。
- 四路 280 局均有此前未见的行动轨迹。51 席压低了敌将的最低剩余 HP 或第一次打到敌将，34 席首次击杀敌将，15 席找到胜法。2、3、4 人分别恢复 4/10、4/30、7/30。全雾、局部雾、明图分别恢复 4/30、4/21、7/19。
- [3647 图 2 号席](e6ce73ca643b510569c999ced76ee2f92dc571fccceda55ec639ff46442ed188/games/3647-2-bank.json.gz) 用同一射手在第 6、7 回合将两名敌将分别从 56 HP 压至 3、10 HP，均用号角二击取胜，零战损。[4590 图 1 号席](e6ce73ca643b510569c999ced76ee2f92dc571fccceda55ec639ff46442ed188/games/4590-1-stock.json.gz) 是此前从未打到敌将的席位，第 6 回合首次攻击敌将并最终获胜。

四路胜局中，13 局有同一射手同回合续攻，5 局有不同单位集火，二者重叠 2 局，合计覆盖 16/18 胜局。因果效果还需相同准备、仅禁用补击的独立对照检验。

## 继续试探出击时点

[累计结果](31d8f5b92b8a5878b918e482b8224fdacf973e0675ab5917827a6ca4ab711da2/budget-7/summary.json) · [全部尝试](31d8f5b92b8a5878b918e482b8224fdacf973e0675ab5917827a6ca4ab711da2/budget-7/attempts.csv) · [选中胜局](31d8f5b92b8a5878b918e482b8224fdacf973e0675ab5917827a6ca4ab711da2/budget-7/best.csv) · [余下席位](31d8f5b92b8a5878b918e482b8224fdacf973e0675ab5917827a6ca4ab711da2/budget-7/pending.json)

只有前四路都未赢的 55 席继续。固定 bank 的备货和护卫方式，swift 将准备、出击提前至第 4、5 回合，patient 改为第 5、7 回合。若依然未胜但曾击杀敌将，再选击杀数最多、存活最久、战损最少的前序走法，按顺序打破并列，重试一次首杀后立即转火。额外走法只在前面试过的走法全败时启用。各批独胜席只针对同席已试走法，未执行的走法没有推算结果。

swift 55 局攻到敌将 50 局、击杀 13 局、获胜 3 局。patient 55 局攻到 26 局、击杀 10 局、获胜 4 局。直接重启攻击的 redirect 在 20 局中改变了 15 条轨迹，却没有增加击杀数，也没能取胜。两阶段累计 410 局、398 条此前未见的轨迹，救回 22/70 席，42 席完成首杀。

同图不同席的例子见 4069。1 号席用 [swift](31d8f5b92b8a5878b918e482b8224fdacf973e0675ab5917827a6ca4ab711da2/games/4069-1-swift.json.gz) 第 8 回合获胜，用 [patient](31d8f5b92b8a5878b918e482b8224fdacf973e0675ab5917827a6ca4ab711da2/games/4069-1-patient.json.gz) 第 9 回合落败。2 号席用 [swift](31d8f5b92b8a5878b918e482b8224fdacf973e0675ab5917827a6ca4ab711da2/games/4069-2-swift.json.gz) 第 8 回合落败，用 [patient](31d8f5b92b8a5878b918e482b8224fdacf973e0675ab5917827a6ca4ab711da2/games/4069-2-patient.json.gz) 第 7 回合打掉敌将 33 HP 后使用号角补击，第 8 回合零战损获胜。

## 首杀后的协同与前期护将

20 个曾首杀却未胜的席位，均回放原方案、立即重启进攻 redirect 和协同转火 wings。三条路线从开局到首杀的完整动作前缀逐一核对相同。[首杀复盘摘要](c1da43f125a0a9c8c4b3c144cf6345151b3350af592e634e021991b49dc41132/audit/19e4e2983c57c777e33437d5ff258cd3a2e92da0bf6c5b248e7e4e4fb6a62297/summary.json)与[逐局记录](c1da43f125a0a9c8c4b3c144cf6345151b3350af592e634e021991b49dc41132/audit/19e4e2983c57c777e33437d5ff258cd3a2e92da0bf6c5b248e7e4e4fb6a62297/rows.json)列出首杀后的资源、剩余射手与后续战果。

- 首杀时可变现资金中位数为 6，只有 1 席库存有号角，0 席能直接制作。16 席有未行动的其他远程单位，7 席有可见敌将，但没有任何一席能用这些单位的当前移动力与射程够到下一名可见敌将。
- 原方案、redirect、wings 在首杀后分别有 10、8、14 席再次攻击敌将，分别有 1、1、7 席击杀更多敌将。三者均未能在首杀同回合攻击下一名敌将。wings 的改善出现在后续回合。相对原方案，wings 增加 3 个胜席，但 8 席更早出局。
- 对未完成击杀的 28 席，保留 bank 进攻准备，加入隐蔽迁将 rove 或横移护将 shift，首杀后也切入 wings。两者分别从第 1、4 回合开始干预 3 回合，各 28 局均实际执行了主将移动，独立找回 2 席、1 席。这两种配置同时改变了护具、移动与首杀后的协同，不能单独归因给迁将动作。

## 复搜与复核

由 `scripts/mistvale-evolution-tideline-hit-policy.mjs` 导出 `strategy(M,ctx,base,record,risk,q)`。参数与 `estuary-force.field` 相同，`risk=model(63).m`，选项由 `methods.find(t=>t.name==='bank')` 等读取。转火候选为 `scripts/mistvale-evolution-tideline-hit-redirect.mjs` 的 `redirect`，签名相同。转火只在本方攻击可见敌将后，下一动作再看不到该目标时触发。若以后重新看到该将，以当前观察为准。

第三阶段使用 `scripts/mistvale-evolution-tideline-hold-live.mjs` 的 `afterKill(M,ctx,base,record,risk,opening,'wings')`，`opening` 为上面的策略函数创建的本席回合控制器。最后阶段的 CSV 中，`key` 和 `file` 与本目录下的 `<key>/games/<file>` 一一对应。两个第 7、8 次走法因是否完成击杀而不同，请按 `arm` 区分。累计 `rows.json` 的 `idx` 对应首轮 70 席的顺序，后续计划仅含当时未胜的席位。

保留各阶段各自不可覆盖的计划、每局压缩档、重放凭据和索引。每次从头执行无修复指令回放，获胜局还从头重新决策，并要求完整记录哈希相同。转火对照另核对直到首杀的全部指令前缀。以下命令从仓库根目录依次运行，`--verify` 只读校验，`--rerun` 可让所有败局也重新决策。

```powershell
node --test --test-concurrency=1 tests/mistvale-evolution-tideline-hit-policy.test.mjs tests/mistvale-evolution-tideline-hit-follow.test.mjs tests/mistvale-evolution-tideline-hit-late.test.mjs
node scripts/mistvale-evolution-tideline-hit.mjs --verify
node scripts/mistvale-evolution-tideline-hit-audit.mjs --verify
node scripts/mistvale-evolution-tideline-hit-follow.mjs --verify
node scripts/mistvale-evolution-tideline-hit-late.mjs --verify
node scripts/mistvale-evolution-tideline-hit-post.mjs --verify
```
