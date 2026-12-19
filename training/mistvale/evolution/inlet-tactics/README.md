# Inlet Tactics 离线实验

[下载单图版](6b3c8dccad4822b0141380eb74be9b5d1d69503458bb8dc1bd7d124b39613fd4/Mistvale-Inlet-Tactics.html)后可直接用浏览器打开。整个游戏和策略都在该文件里，页面为 50,509,833 字节，其中策略脚本 106,384 字节。正式游戏和上一版 [Inlet](../inlet-port/README.md) 保持原样。

自定义远征如果有逐章覆盖人数或胜利规则，请选[多章节兼容版](ae771da67102d7c4c56cf3b3d9efb7be084c056edffa760c3d571edca03b14f2/Mistvale-Inlet-Tactics.html)。单图版按整场配置选择路线，兼容版的两处突袭条件会读取当前章节配置。两份页面使用同一套参数。

## 如何体验

1. 开始一场游戏支持的单层大地图战争或城建远征。要体验新增走法，请选 **四方、全歼、城镇操作不限次**。
2. 在本方回合关闭弹窗。如果尚未开启超级 AI 托管，连续点村庄数 12 次，再点金币数 2 次。
3. 打开“超级AI托管”，启用“大地图指挥”，选择“四方突袭与击破调度实验”。选择“均衡”“辅助培养”，优先对手设为“自动”。可先试“托管一回合”，或选“连续托管”。切图或刷新后需要重新开启大地图指挥。

新增的 `raid` 仅在上述四方全歼条件下执行。前四回合沿用 V13.12，第 5、6 回合按当前视野安排至多两名射手推进，接战时从可出手的单位中择优攻击敌将。条件不合适时交回 V13.12，第 7 回合起恢复原控制器。其余规则沿用第 174 批 Inlet，包括多人不限次领主的击杀后调度。

## 执行验证

以下数字均对应[单图版封存清单](6b3c8dccad4822b0141380eb74be9b5d1d69503458bb8dc1bd7d124b39613fd4/manifest.json)。只用训练档核对指令，未读取独立复验结果或调整参数。样本之间有重叠，不能相加为新的独立对局。

| 运行方式 | 样本 | 核对的候选指令 | 结果 |
| --- | --- | ---: | --- |
| [离线脚本独立运行](6b3c8dccad4822b0141380eb74be9b5d1d69503458bb8dc1bd7d124b39613fd4/standalone-34c213537490c9c573694bc342a5cbca38e666a30f99c6372c5f1ebff0263cc1.json) | 第 139–144 批全部 12 张四方不限次全歼训练图，48 席 | 51,644 | 全部一致，含 2,144 条突袭干预 |
| 同一脚本的原路线检查 | 双人、三方全歼各一席，领主规则 3 席 | 2,427 | 全部一致 |
| [断网 Chromium 双视野](6b3c8dccad4822b0141380eb74be9b5d1d69503458bb8dc1bd7d124b39613fd4/browser-4a42edb5cb0c2d717e842521632611835570b69f3498001f62256756b678c502.json) | 上述样本中抽取 8 席，突袭覆盖无雾、局部迷雾、全雾各一席 | 5,283 | 动作全部一致，无外网请求。突袭 2,856 条连同评分记录均精确一致 |

独立脚本合计 53 席、54,071 条候选指令。对手行动与失去主将后由引擎接管的残军指令按档回放，校验了每局终局。四方样本中本方残军的 722 条指令未计入候选指令。两份断网页面分别使用原始地形加视野屏蔽和预先遮蔽未知地形的输入，表中数量只计一次。原领主路线有一条防护概率在浮点末位不同，未改变动作。

[手机界面测试](../../../../tests/mistvale-evolution-inlet-tactics-ui.test.mjs)在独立断网环境中使用第 139 批的训练种子和规则，远征自行分配敌方阵营。实际选择实验模型后完成首回合 31 条决策并进入第 2 回合，存档状态有效。该项仅检查操作和托管流程。

多章节兼容版另做了[断网章节边界测试](../../../../tests/mistvale-evolution-inlet-tactics-chapters.test.mjs)，核对常规配置、逐章启用四方全歼、减至三方、改为领主和改为限次五种情况。测试使用构造的第 5 回合边界，兼容版未单独复跑上述 53 席。

## 仓库内复核

```powershell
node scripts/mistvale-evolution-inlet-tactics.mjs --verify
node scripts/mistvale-evolution-inlet-tactics-standalone.mjs --verify
node scripts/mistvale-evolution-inlet-tactics-browser.mjs --verify
node scripts/mistvale-evolution-inlet-tactics-chapters.mjs --verify
node --test --test-concurrency=1 tests/mistvale-evolution-inlet-tactics.test.mjs tests/mistvale-evolution-inlet-tactics-ui.test.mjs tests/mistvale-evolution-inlet-tactics-chapters.test.mjs
```
