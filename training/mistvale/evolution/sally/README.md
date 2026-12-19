# 领主突袭的行军和二次射击

**建议独立测试 `confirmed`。** 同一组 378 个训练席位，见到敌方主将后接管赢 136 席，原版 125 席。相对原版翻转 25 席，丢掉 14 席，净增 11 席，提升 2.91 个百分点。按对局人数分层、整图重抽 10,000 次，95% 区间为 0 到 5.82 个百分点。这个训练内差异尚不能证明可迁移。总计 1,350 局候选实战，无指令修复。

[完整同席比较](report/9ca5e623828b6d4c3a6adc343d73f5dc18156ebb79d339da5d47bf6c2a614afa/summary.json) · [逐席胜负与来源](report/9ca5e623828b6d4c3a6adc343d73f5dc18156ebb79d339da5d47bf6c2a614afa/paired.csv) · [动作、收据索引与哈希](report/9ca5e623828b6d4c3a6adc343d73f5dc18156ebb79d339da5d47bf6c2a614afa/rows.json)

| 分组 | 席位 | 原版胜 | reserve | raider | confirmed | confirmed 翻转 / 丢失 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 双人 | 84 | 42 | 43 | 45 | 46 | 4 / 0 |
| 三方 | 126 | 41 | 38 | 38 | 43 | 7 / 5 |
| 四方 | 168 | 42 | 43 | 44 | 47 | 14 / 9 |
| 无雾 | 111 | 37 | 36 | 44 | 44 | 13 / 6 |
| 部分雾 | 116 | 38 | 42 | 41 | 43 | 11 / 6 |
| 全雾 | 151 | 50 | 46 | 42 | 49 | 1 / 2 |
| 全部 | 378 | 125 | 124 | 127 | 136 | 25 / 14 |

按人数和按视野是同一批席位的两种拆分，不能相加。超时均计未胜，四个方案依次有 3、5、9、4 次超时。

仅使用不限城镇操作次数的第 43 至 63 批领主训练图。每图每席分别由候选接手，其他席继续从头实时执行 `truce(base)`，保留地图、种族、物理席位和战斗随机流。对照使用同一档案中全席原生 `truce(base)` 的结果。所有尝试都有独立压缩包、指令串和逐令原生复放收据。实验不读取开发或留出图。训练图上的胜率和事后选分支的覆盖均不能外推为随机新图胜率。

## 三轮设计

| 版本 | 首 54 席胜局 | 干预 |
| --- | ---: | --- |
| 原版 | 18 | 不增加突袭 |
| `bolt` | 14 | 从第 2 回合双人前推，预判二次射击采用近似值 |
| `brace` | 18 | 从第 3 回合三人集结，看到主将才买行军补给 |
| `dash` | 13 | 第 4 回合整备射手，第 5 回合早发，按交战分布估算二次攻击 |
| `siege` | 15 | 先给主将防护，第 6 回合发动有号角预算的长途突入 |
| `reserve` | 17 | 第 6 回合起，已见目标要求击杀估计至少 65%，单回合最多两次盲行补给 |
| `raider` | 20 | 第 5 回合起，已见目标要求击杀估计至少 48%，单回合最多四次盲行补给 |

前三批每版都跑同样 54 席。探索阶段观察到第二版更频繁打到敌将，胜局反而变少。第三版取消了开局固定派射手前压的安排，两个分支在 21 批上按同一参数完整轮转。表内盲行补给上限按每个己方回合计，出手前每次重新检查行动。48% 或 65% 是首击接管门槛，依据选定武器和同格再次射击的累计击杀概率。首次交火后重新按受损血量调整追击门槛，仍然可能被反击打断、变更装备或因未命中而失手。

## 实时控制

1. 从 `v4Visible` 和 `v7Context` 取当前可见敌军与公开出生据点。未知区域只给行军方向，目标不可见时不调用交战预测。每一步都用己方合法移动菜单复核，视线和预测路线只穿过已经探索的格子。
2. 通过原生路线成本按当前剩余移动点分段搜索，后续假设补满移动力。每个深度保留四个前进落点，遇村落、敌方机关或受阻视线时保守截断。该剪枝可能错失绕路。盲行按直线剩余距离和一份额外疾风露估价，无法预知真正的绕路成本。
3. 一次汇总疾风露、锐眼药剂、装备、训练和云海号角的需求，扣除背包现货，按当前市场价格买入缺口。只出售多余材料，每条实际交易都由原生报价确认，攻击前再核对血量、反击和消耗，只有首击未解决目标才考虑号角。
4. 同格伤害分布用 `cairn-damage.mjs` 的 `barrage`。它对当前装备和武器枚举命中、暴击、先手、反击、补血和复活，禁止读取随机流。命中分布是局部预测，阵形在接战过程仍会变化。没有合格方案、失去目标或已停止攻击时交还原版。

## 剩余问题

首三批之后的第 46 至 63 批共有 324 席，对照、`reserve` 和 `raider` 都是 107 胜。第三版的前两席净收益没有延续。`raider` 盲行时额外用了 553 份疾风露，其中 500 份所在回合没有产生目标可见的后续接管指令。这个计数不能证明这 500 份全部浪费，原版后续仍可能接手并获益。

为分清是观察、补给还是攻击本身的问题，第四版 `confirmed` 固定第三版 `raider` 的时间、阈值、预算和装备逻辑，把主将未出现时的额外接管关掉。侦察与尚未接战的局面继续由原版处理。每席从头实际打完后，对 111 个无雾席位逐一核对两种策略的整局指令哈希及胜负。第四版是看过第三版对照后设计的诊断，尚未做独立评估。

| 接管行为 | reserve | raider | confirmed |
| --- | ---: | ---: | ---: |
| 发出至少一条新指令的对局 | 202 | 264 | 118 |
| 发出攻将指令的对局 | 73 | 133 | 104 |
| 攻将次数 | 151 | 294 | 224 |
| 疾风露用量 | 443 | 921 | 324 |
| 当回合没有新攻将指令的疾风露用量 | 251 | 533 | 30 |
| 锐眼药剂用量 | 55 | 136 | 105 |
| 云海号角用量 | 63 | 122 | 92 |

这里仅计突袭控制器自己的指令。第四版少打了 70 次攻将，却比第三版 `raider` 多赢 9 席。全雾只翻转原版 1 席，同时丢了 2 席。结合前三批观察，**减少看不到目标时的额外补给和盲目接管，比增加射击次数更值得继续验证**。这次关掉的是整段盲行接管，未单独区分行军路径与支出的效果。

下一步应优先测试两类动作。第一类针对视野边缘发起短距离侦察，比较由快兵花剩余移动点开视野与让主射手用一份疾风露前探。第二类对已经有两次射击机会的主射手，比较队友协同补刀和购买号角两条路线。将指令前缀相同的情况配对记录，分别统计当回合能否开火、是否击杀和终局胜负。

## 复验和接入

[初版对照](report/ab17c70508fb842abed959aba92f2dfc78eaf2e291d45e7d3ec3036e0401ef58/summary.json) · [第二版对照](report/e4312b84383b9596ba3065f138a2ba5e3afd50979d36b293b13dedfdc6d960c6/summary.json) · [第三版对照](report/9400762673f859fe5c5187c501987e393b6236e12f094d7c36d9c27702d496b3/summary.json) · [第三版逐席动作](report/9400762673f859fe5c5187c501987e393b6236e12f094d7c36d9c27702d496b3/actions.csv)

每个版本按控制器内容、引擎和脚本单独封存。原生压缩证据路径为 `<版本>/batch-<批次>/games/<地图>-<席位>-<方案>.json.gz`，文件内含完整动作、记录、胜负、逐令核验凭据与内容摘要。版本号见各对照目录的 `plan.json`。重复执行不会覆盖归档，封存目录缺文件时验收会失败。

部署候选入口为 [confirmed](../../../../scripts/mistvale-evolution-sally-confirmed.mjs) 和 [raider](../../../../scripts/mistvale-evolution-sally-raider.mjs) 各自导出的 `sally(M,ctx,spec,record)`。原版 `truce(base)` 保留在每席独立的闭包中。离线封装调用 [kernel](../../../../scripts/mistvale-evolution-sally-pack.mjs) 并指定 `'confirmed'` 或 `'raider'`，将返回表达式嵌入现有打包器，传入原版 `truce`，外层沿用已知据点遮罩和命令检查。工厂不含训练图、权重和 Node 依赖。

[confirmed 工厂](bundle/9ee3b7896d9259cdff22a386e11efdec6615a297d9231d25cd39cb8956048d35/make-sally.js) · [复验记录](bundle/9ee3b7896d9259cdff22a386e11efdec6615a297d9231d25cd39cb8956048d35/result.json) · [raider 工厂](bundle/9d47b08e06da178b62050321debc0e9c40f51034a923444fdc525ef23d5e41eb/make-sally.js) · [复验记录](bundle/9d47b08e06da178b62050321debc0e9c40f51034a923444fdc525ef23d5e41eb/result.json)

每个工厂分别选取按雾和对局人数分层后攻将指令最多的一席，覆盖九种组合。在 Node 独立 JavaScript 上下文中重决策时，使用原生观察接口的 18 条轨迹全部一致。对包括原版后备逻辑在内的整局额外安装 `installDelta` 公开遮罩时，`confirmed` 一致 8/9，`raider` 一致 7/9。检查器为未揭示的宝箱补了地图外的固定占位，以兼容旧版拾取函数。

三处分歧全部在全雾图第 10 回合的原版后备移动。第 1772 图 1 号席的 `confirmed` 在偏移 835 的原版移动已经不同，首次突袭接管在偏移 859。`raider` 的第 1696 图 0 号席和第 1901 图 0 号席分别在偏移 478 和 575 出现后备移动差异。收据中保留了首个差异位置和两种落点。这是封装复验，未直接运行浏览器。独立评估时建议双方统一采用公开遮罩，并把全雾结果单独列出。

在项目根目录运行下列命令。原生对局脚本省略 `--verify` 时支持从上次完成的单局续跑。加上该开关会逐局重决策，计算量较大。日常只需跑单元测试、索引校验和样例复验。

```powershell
node --test --test-concurrency=1 tests/mistvale-evolution-sally-policy.test.mjs
node scripts/mistvale-evolution-sally-games.mjs 43 45 --verify
node --import ./scripts/mistvale-evolution-sally-worker.mjs scripts/mistvale-evolution-sally-match.mjs 43 45 strike --verify
node --import ./scripts/mistvale-evolution-sally-worker.mjs scripts/mistvale-evolution-sally-match.mjs 43 63 chance --verify
node --import ./scripts/mistvale-evolution-sally-worker.mjs scripts/mistvale-evolution-sally-match.mjs 43 63 confirmed --verify
node scripts/mistvale-evolution-sally-index.mjs --verify
node scripts/mistvale-evolution-sally-compare.mjs --verify
node scripts/mistvale-evolution-sally-verify.mjs --verify
node scripts/mistvale-evolution-sally-verify.mjs --confirmed --verify
```
