# 雾河战记 · 围绕接战区的出手顺序

[历史统计和逐轮重评](ADAPT.md) · [同图胜局清单](sequence/bank/83bb4905a1035fa3af26925491bbb29bc96bf1f02c731e2d9817b8eeb1c89f78/wins.csv) · [每席完整索引](sequence/bank/83bb4905a1035fa3af26925491bbb29bc96bf1f02c731e2d9817b8eeb1c89f78/rows.json) · [固定难局新胜法](sequence-hard/README.md)

## 能否提高搜索上限

本快照合并了小队协同第 33–38 批、追击与补位至第 39 批。[累计索引](sequence/bank/83bb4905a1035fa3af26925491bbb29bc96bf1f02c731e2d9817b8eeb1c89f78/summary.json) 在 180 张训练图、540 个轮转席上收录 1,410 条不同胜局。373 席有胜法增加到 377 席，所有图至少有一席能赢，57 图全部席位有解。283 席各有多条胜法，132 席在原胜局上减少了轮数或战损且另一项未变差。每次插入检查地图、指令摘要与终局，相同轨迹只留一条。此处允许重试，不能作为单局胜率。

四个新增胜席中，1388/2 来自追击，1403/2 来自延后补位，另外两个来自小队协同只接管第一击。席位和指令偏移从零起算。

| 图 / 席 | 原局 | 同一时点改动 | 只接管一击 | 连续接管 |
| --- | --- | --- | --- | --- |
| 1194/1 | 第 14 轮负 | 第 11 轮，偏移 178，12 号移到 (19,14) 攻击 5 号 | [第 28 轮胜](sequence/games/36c1261896ea162acd5c55b3c35483721512ae0d49ded29080c8d6228c3eb485/solo/1194-1.json.gz) | [22、15 号继续攻击 5 号，第 15 轮负](sequence/games/36c1261896ea162acd5c55b3c35483721512ae0d49ded29080c8d6228c3eb485/team/1194-1.json.gz) |
| 1270/2 | 第 26 轮负 | 第 15 轮，偏移 310，42 号移到 (30,5) 攻击 26 号 | [第 30 轮胜](sequence/games/5278cc0dafacd39fb27ddce840f387116b1364c412be9731e920ce2f080de0df/solo/1270-2.json.gz) | [32 号继续攻击 26 号，第 25 轮负](sequence/games/5278cc0dafacd39fb27ddce840f387116b1364c412be9731e920ce2f080de0df/team/1270-2.json.gz) |

两条续局都从开局重新决策，首个差异之前的真实指令相同。案例说明需要把交还指挥权作为候选。在 1223 的 3 号席有反例，连续协同赢在第 38 轮，而只接管一击在第 28 轮失败。

## 实现与局限

沿用分阶段的四轮压力方向及职责判断。己方单位真正在接战区发起攻击后，才在公开状态上比较攻击位和目标，最多考虑 7 名后续行动者、5 个目标。首层留 6 个候选，后两层最多留 3、2 个。考虑地形、状态与装备效果、射线遮挡、反击、阵亡、复活和阵营溃败。每次移动后更新占位。用代表分支计算敌方最强普通反击及第二个威胁的部分价值，实战每击后读新局面。

这是同一回合内的三次友军行动。存活血量用条件均值，低于 3.5% 的分支不继续扩展，水陆特殊动作、技能连锁及完整多方反击尚未覆盖。单局第一次符合条件的提案会消耗本次介入机会，最迟第 35 轮。这个局限促成了[逐轮重评实验](ADAPT.md)。移动和攻击与原指挥一致时保留原指令队列。未执行的规划和被取消的攻击不算实发。

## 模型和实际对照

[前六批训练对局](sequence/report/6b6496fac6d0d5f85b9db3641da4eb1b7aa05aa236d94a71a378a0383e96b01c/summary.json) 共 108 张领主图。324 席中原部署、固定协同一击、固定连续协同各赢 128 席，固定延迟补位 130 胜。首击前选择器仅 116 胜。[首击后根据实际局面决定是否继续](sequence/stop-summary/766f396071005691f9a131a8b23237fa3c9750e6e592a586e7d06e51b5ece232/summary.json) 得到 130 胜。去掉首批后，原部署 108/270，连续协同 106/270，首击后选择 107/270。两种学习策略均无稳定增益。首击后方案早期为回溯实验，前两批抽取 11 个分歧样例重新决策，均与所选分支相同。

第 33 批作为冷启动，此后先写下实战和重搜选择再开新局。实战头只读 31 个当前提案特征。重搜可使用已完成原局的胜负，在一次重试后区分是否改进，再选下一条路线。第 39–42 批只在对应追击与补位都已归档时接续。历史统计按完整批次冻结，后续结果单独写入新目录。

[另 36 张已用开发图](sequence-eval/README.md) 轮换 108 席对 V13.12，固定连续协同从 37 胜增至 39 胜。翻胜 9，丢胜 7。按整图重采样，胜率差 95% 区间为 −3.70 至 +7.41 个百分点。旧追击在同一批有 42 胜。另有[独立经济策略复测](sequence-river/README.md)，与本控制器分开记录。正式盲测与默认 AI 未动。

[离线实验页](sequence/browser/59dc22b24c5cac821f6d11d4ffc97fd9af9cae6439644880db86617e05a46962/Mistvale-Sequence.html) 的大地图指挥菜单可选小队协同实验。仅包含第 33 批后首击前选择器、旧意图和部署模型。真实 Chromium 离线[桌面](sequence/browser/59dc22b24c5cac821f6d11d4ffc97fd9af9cae6439644880db86617e05a46962/offline-desktop-9635f2ddaea8f2e2e7f1d11ae12b1c8a0f587e027f6acabe736fd6135bf30f3d.json)和[触摸模拟](sequence/browser/59dc22b24c5cac821f6d11d4ffc97fd9af9cae6439644880db86617e05a46962/offline-mobile-9635f2ddaea8f2e2e7f1d11ae12b1c8a0f587e027f6acabe736fd6135bf30f3d.json)各重放第 34 批四个无雾样本，1,831 条己方指令分别与训练轨迹一致。尚未导入逐回合防守模型或任何训练局专用解法。

```powershell
node scripts/mistvale-evolution-sequence-bank.mjs 38 39 --verify
node scripts/mistvale-evolution-sequence-report.mjs 38 --verify
node scripts/mistvale-evolution-sequence-stop-fit.mjs 38 --verify
node scripts/mistvale-evolution-sequence-eval-run.mjs --repeat
node scripts/mistvale-evolution-sequence-port.mjs --verify
```
