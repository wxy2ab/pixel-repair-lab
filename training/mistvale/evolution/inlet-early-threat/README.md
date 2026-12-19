# 限次领主局的下一轮风险

仅使用第 184–210 批搜索训练图的 V13.12 基准回放。全部地图按批次隔离，184–200 批拟合，201–204 批按报警预算确定阈值，205–210 批做训练内部检查。三方和四方合用一个模型，地图数为 136 / 32 / 48。双人另训，地图数为 68 / 16 / 24。共 324 张不同地形，未接触独立评测。

每个前 14 回合内实际提交过结束指令的目标席取两个公开观测，分别为当轮开始和提交结束前。下一次己方行动前，分别记录是否遭直接攻击、是否在其他席非结束指令期间扣血、是否出局。中途阵亡未提交结束指令的己方回合不进入分母。出局可发生在下一游戏回合，数据中的 round 是观察时刻。

用普通步数、最大射程、近卫、人数、当前血量、闪避、可见敌人距离和增程可能性等公开信息拟合带正则化的逻辑回归。每个目标与观察时机单独训练。阈值取校准局面得分前 2%，边界同分不拆分。得分用于排序，高风险时值得另做防守搜索。它未验证主动干预能增加胜率。

## 训练内部检查

| 人数与时点 | 出局分阈值约值 | 轮次数 | 报警 | 命中 / 出局 | 误报 | 普通射程报警 / 命中 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 三、四方轮首 | 0.007646 | 2,348 | 41 | 4 / 4 | 37 | 111 / 4 |
| 三、四方轮末 | 0.006553 | 2,348 | 33 | 4 / 4 | 29 | 49 / 4 |
| 双人轮首 | 0.125573 | 579 | 9 | 1 / 9 | 8 | 44 / 2 |
| 双人轮末 | 0.097150 | 579 | 18 | 2 / 9 | 16 | 28 / 2 |

普通射程指至少一个可见敌人到主将的距离不超过其基础移动力加最大射程。多人轮末误报中三方 7 次、四方 22 次。双人轮末误报中，8 次确实遭直接攻击。多人只观察到 4 次出局，样本过少。直接攻击检测在多人轮末报 40 次，命中 7/8，在双人轮末报 6 次，命中 4/21。[按回合、人数和视野统计](c09b14819a17de5add8edacfbbcfd5bd451408beacf488946f0ef3e5a7a6df32/duel/4bb66f97d035f8694f34e5fb27c16ffcd5598dc98ddf934c95e4b18dc473f05d/e35b16039a7646232ccc01cb66e654761155893bb77c5ffde2da9b959d611911/summary.json)的 falseByVisibility 中 partial 合并有雾且有可见敌人的情形，none 为未见任何敌方地面作战单位。详见[全部 57 条出局记录](c09b14819a17de5add8edacfbbcfd5bd451408beacf488946f0ef3e5a7a6df32/duel/4bb66f97d035f8694f34e5fb27c16ffcd5598dc98ddf934c95e4b18dc473f05d/e35b16039a7646232ccc01cb66e654761155893bb77c5ffde2da9b959d611911/losses.json)与[两张示例图逐回合观测](c09b14819a17de5add8edacfbbcfd5bd451408beacf488946f0ef3e5a7a6df32/duel/4bb66f97d035f8694f34e5fb27c16ffcd5598dc98ddf934c95e4b18dc473f05d/e35b16039a7646232ccc01cb66e654761155893bb77c5ffde2da9b959d611911/examples.json)。

- 6948 图席 0 属拟合集。第 10 回合最近敌人距离从 34 变为 7，普通可达单位从 0 增到 3，出局分从 0.0125 升到 0.4038。主将有 48 血，直到轮末才报警。
- 7254 图席 1 属校准集。第 9 回合最近敌人距离从 7 变为 9，普通可达单位从 2 降到 1，未见相邻前排。出局分从 0.0600 升至 0.1175，轮末报警，次轮主将阵亡。

## 风行香和奋进

双人内部检查的 9 次出局中，7 次在轮末普通可达人数为零。如下表，7 次都发生在第 7–9 回合的观测之后。其余两局 7410 与 7527 有普通可达敌人，均未用风行香。双人轮末模型只抓到这七局中的 7464，说明额外移动与军令结合的风险未被充分识别。该关联来自回放后的诊断，尚不能证明提前撤离一定能赢。

| 图 / 席 | 观察回合 | 轮末最近可见敌人格距 | 风行香次数 | 奋进次数 | 直接攻击主将的单位编号 |
| --- | ---: | ---: | ---: | ---: | --- |
| 7407 / 1 | 7 | 25 | 2 | 1 | 4、16、6 |
| 7413 / 0 | 9 | 25 | 3 | 1 | 8、11、12、9 |
| 7425 / 1 | 8 | 17 | 2 | 1 | 6、5、16 |
| 7464 / 1 | 8 | 14 | 2 | 1 | 6、13、5 |
| 7503 / 1 | 8 | 17 | 3 | 1 | 5、13、6、16 |
| 7515 / 1 | 7 | 20 | 2 | 1 | 2、13、4 |
| 7524 / 1 | 9 | 20 | 3 | 1 | 4、6 |

核验时先从冻结格局归档按原请求和哈希取得相同地图的基准对局，核对目标席结束指令在轨迹中的位置。双人领主阵亡即终局，验证后续指令全部来自对手，逐条统计 use 中 item 为 tailwind、order 中 order 为 charge、attack 中 target 为主将编号的动作。统计的是该敌方回合所有实际使用次数，不假定所有风行香都给了表内攻击者。[原始逐局用物、军令、攻击者和回放链接摘要](c09b14819a17de5add8edacfbbcfd5bd451408beacf488946f0ef3e5a7a6df32/duel/4bb66f97d035f8694f34e5fb27c16ffcd5598dc98ddf934c95e4b18dc473f05d/e35b16039a7646232ccc01cb66e654761155893bb77c5ffde2da9b959d611911/bursts-4b68e6406d8bd9dee9e0003451e1d21568af3667e8dfc871acd75c3c05333dd3.json)仅供离线复盘。

## 接口与复核

读取[模型](c09b14819a17de5add8edacfbbcfd5bd451408beacf488946f0ef3e5a7a6df32/duel/4bb66f97d035f8694f34e5fb27c16ffcd5598dc98ddf934c95e4b18dc473f05d/e35b16039a7646232ccc01cb66e654761155893bb77c5ffde2da9b959d611911/model.json)，在与训练相同的受保护公开视图中调用 [alertFor](../../../../scripts/mistvale-evolution-inlet-early-threat-alert.mjs) 的 alertFor(M, live, models, 'start') 或 'end'。适用时返回 attacked、damaged、lost 三项的 score 和 alert。规则不符合或主将不可用时返回 null。

在仓库根目录运行以下命令。前两条重放基准到第 14 回合观察窗结束，后续命令只读复算训练统计与用物分布。

```powershell
node scripts/mistvale-evolution-inlet-early-threat-data.mjs 210 --verify
node scripts/mistvale-evolution-inlet-early-threat-duel.mjs --verify
node scripts/mistvale-evolution-inlet-early-threat-fit.mjs --verify
node scripts/mistvale-evolution-inlet-early-threat-report.mjs --verify
node scripts/mistvale-evolution-inlet-early-threat-burst.mjs --verify
node --test tests/mistvale-evolution-inlet-early-threat.test.mjs
```
