# 连续协同离线试用版

直接打开[单文件游戏](./f48f7058c842d6931976ccc5915b30abca32c958b50d4ac548ac5b0a7ef9b648/Mistvale-Inlet-Team.html)。只需复制这一份 HTML，约 50 MB，无需联网或安装运行环境。正式游戏和默认 AI 保持原样。

进入支持大地图指挥的远征对局，在「超级 AI 托管」中开启「大地图指挥」。使用均衡风格、英雄协助和默认目标，选择下列任意一项，再让 AI 走一回合。同一个菜单可以切回 V13.12。方案只在当前会话中生效。

| 菜单项 | 执行方式 | 每回合依次尝试 |
| --- | --- | --- |
| 协同 · 集火突击 | focus | 抓住击倒敌将的机会，再集中火力 |
| 协同 · 轮换齐射 | paired | 突击敌将，检查军令覆盖，调整射手出手顺序 |
| 协同 · 齐射前压 | lead | 谨慎齐射，再移到更有利的攻击位置 |
| 协同 · 护卫集火 | guard | 为己方主将布置护卫，再突击和集火 |
| 协同 · 掩护推进 | support | 给伤兵找掩护，齐射后前压 |
| 协同 · 追击收尾 | clear | 优先击倒威胁，再向目标推进 |

六套方案共用 V13.12 的基础指挥和各自的对局记忆。每回合从当前可见棋盘重新判断，按[训练时冻结的顺序](../inlet/uncovered-team/7587c10f6cb445de47ff04c68794e9be5a2fcf42ea4d2c4a0f94311db3a208b0/plan.json)依次尝试。一个环节找不到可行行动就交给下一环，最后由 V13.12 接手。专门安排军令和三次以内集火的环节只在城镇行动受限且达到第 14 回合后启用。用户手动选择执行方式，页面没有根据地图预先挑选胜法。复杂局面的计算在浏览器主线程上进行，决策可能需要等待。

## 断网核验

[逐条核验结果](./f48f7058c842d6931976ccc5915b30abca32c958b50d4ac548ac5b0a7ef9b648/browser-86ba66effa61785f88bc5df1de56d881beb48f7cf24f9c99295e6f9077805513.json)覆盖图 6661 两条完整训练胜局。对手都由 V13.12 指挥，两局分别更换一个目标席位。

| 原生训练记录 | 首次分歧前相同指令 | 全场指令 | 本席决策 | 协同干预 | 终局 |
| --- | ---: | ---: | ---: | ---: | --- |
| [席 2 集火突击](../inlet/uncovered-team/7587c10f6cb445de47ff04c68794e9be5a2fcf42ea4d2c4a0f94311db3a208b0/6661/team1.json) | 326 | 1,547 | 649 | 23 | 第 30 回合胜，损失 37 |
| [席 1 轮换齐射](../inlet/uncovered-team/7587c10f6cb445de47ff04c68794e9be5a2fcf42ea4d2c4a0f94311db3a208b0/6661/team12.json) | 694 | 1,621 | 710 | 11 | 第 31 回合胜，损失 31 |

用原生引擎重放全部 3,168 条指令。每次只将当前观测与合法行动传给策略。本席 1,359 次决策由独立脚本和断网 Chromium 的原始布局、未知区域中性化布局分别重算，动作、计划与干预记录精确相同，没有外部请求。图 6661 是明图，两种布局在此不能验证战争迷雾下的行为。对手使用档案指令，这项验证只反映同一输入下的执行一致性，不能估计新地图上的胜率。

[其余四种方案的独立脚本测试](../../../../tests/mistvale-evolution-inlet-team-web-controllers.test.mjs)各取一条完整的失败或超时轨迹，齐射前压、护卫集火、掩护推进、追击收尾分别匹配 453、441、622、591 次本席决策，共 2,107 次。另在[手机尺寸界面测试](../../../../tests/mistvale-evolution-inlet-team-web.test.mjs)中，依次选择六种方案、切回原版，再分两回合实际运行集火突击和轮换齐射。两回合分别执行 9 和 5 次决策，结束时棋盘都能通过游戏校验。

## 复核

在仓库根目录执行。前两条命令只读核验封存文件及回放。未加 `--verify` 时按内容摘要另行生成并核对。

```powershell
node scripts/mistvale-evolution-inlet-team-web.mjs --verify
node scripts/mistvale-evolution-inlet-team-web-check.mjs --verify
node --test --test-concurrency=1 tests/mistvale-evolution-inlet-team-web.test.mjs tests/mistvale-evolution-inlet-team-web-controllers.test.mjs
```
