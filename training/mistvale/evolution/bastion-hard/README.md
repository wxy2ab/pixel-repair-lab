# 两条只改一次建造顺序的歼灭战胜局

固定训练池原有 1014 / 1024 席找到过胜局，本轮新增 1-74 和 7-26，达到 1016 / 1024。两席都是三方城建歼灭战。[本轮索引](../duties/d63582cdde3fa4be85b468d848d332d676b9b21248b40faaecdcfd77b21a73e4/recovery/1a54d4084df66ab54a535a252c22a79fd29d01f5f0835928ce6501969a693a14/summary.json) · [上一版](../duties/d63582cdde3fa4be85b468d848d332d676b9b21248b40faaecdcfd77b21a73e4/recovery/de8dd967a7767334eecdb67a3688aca4ca79d66151a29ee8092fd2b93b7cf7a4/summary.json) · [合档回执](recovery/1a54d4084df66ab54a535a252c22a79fd29d01f5f0835928ce6501969a693a14/receipt.json) · [逐回合观察与领主受击索引](replay/759f860c3f2793e789e12fadaeead3d30c2950156eedfa8ad50117f827aec570/rows.json)

本轮 23 次完整尝试，全部保留，全部在原轨迹上产生分叉。3 次获胜来自 2 条不同的胜局轨迹。两张图都只把一次圣堂建造放到当轮开头。执行前先查当前真实报价，若只能交易、升级或不能建造就不干预。之后由原控制器按新局面发令。搜索选择的回合时间属于训练结果，不能直接作为固定开局部署。

## 1-74 · 第 2 回合

[原局](replay/759f860c3f2793e789e12fadaeead3d30c2950156eedfa8ad50117f827aec570/1-74-parent.json)在第 59 回合超时，己方还有 17 人，最后对手 14 人。尝试复用 2-52 胜局中的[五条远征组合](665e02594b45d656b28db0dd3337d661932b9266cafad50558ef3a246ee24055/rows.json)，改动起始回合、比例和急行，均在第 33 至 46 回合之间出局。其中 [shift](replay/759f860c3f2793e789e12fadaeead3d30c2950156eedfa8ad50117f827aec570/1-74-split-shift.json) 在第 19、20 回合合计打了远方领主 7 次，仍未击杀。全局折损不能通过局部攻击次数评定。

[补给试验](e5760daf75bf47e9dbfb90bcadfabc409960cded559154e2793f340acc0edc93/rows.json)原计划提前解锁风行香，实际首条胜局只接管了第 2 回合建造圣堂。原指挥自行升到英灵殿，后续风行香投资条件未满足，全局没有使用风行香。于是另外实现了只改一条命令的[独立对照](bfb6f6e6219fc18fb326b9245013b790f11fcf653b34673b9854b85d0e8623b9/rows.json)。两条胜局的所有指令和终局完全相同。原轨迹前 34 条指令不变，之后第 2 回合的优先建造从市场换到圣堂，随后升级英灵殿、建采石场，第 3 回合补市场。

| 实际首个干预 | 结局 |
| --- | --- |
| 第 1 回合建圣堂 | 第 41 回合出局 |
| 第 2 回合建圣堂 | 第 52 回合获胜 |
| 第 3 回合建圣堂 | 第 59 回合超时 |
| 第 2 回合建mill 或 forge | 第 35 或 37 回合出局 |

第 17 回合两条轨迹的己方收入都是 33、兵力都是 29。第 30 回合胜局收入 51，原局 41，但胜局己方只有 9 人，对手 27 人。到第 45 回合胜局兵力变为 23 对 13，原局为 10 对 27。[胜局回放](replay/759f860c3f2793e789e12fadaeead3d30c2950156eedfa8ad50117f827aec570/1-74-build-single.json)中，己方席 2 在第 23 和 51 回合击杀两个领主，对手分别于第 29 和 52 回合出局。最终己方剩 29 人、957 生命，领主 70 生命，累计战损 110。

[初始胜局](e5760daf75bf47e9dbfb90bcadfabc409960cded559154e2793f340acc0edc93/path/1-74.json.gz) · [初始复算](e5760daf75bf47e9dbfb90bcadfabc409960cded559154e2793f340acc0edc93/proof-path-1-74.json) · [单动作胜局](bfb6f6e6219fc18fb326b9245013b790f11fcf653b34673b9854b85d0e8623b9/single/1-74.json.gz) · [单动作复算](bfb6f6e6219fc18fb326b9245013b790f11fcf653b34673b9854b85d0e8623b9/proof-single-1-74.json)

## 7-26 · 第 6 回合

[原局](replay/759f860c3f2793e789e12fadaeead3d30c2950156eedfa8ad50117f827aec570/7-26-parent.json)己方席 1 在第 28 回合失去领主，第 32 回合出局。[8 个完整分支](0f4a8c9eceab5574c2408febbb870c603dfd28c6b234bb3f2d947c5a8f621918/rows.json)中，照搬第 2 回合建圣堂在第 23 回合出局，第 1、3、5 回合建也依次在第 20、27、21 回合出局。第 2 回合改建其他三种建筑均失败。

[唯一胜局](replay/759f860c3f2793e789e12fadaeead3d30c2950156eedfa8ad50117f827aec570/7-26-transfer-final.json)保留前 98 条指令，第 6 回合先建圣堂，把原来的 hall 升级推到第 7 回合。对手席 0 于第 22 回合击杀席 2 领主，席 2 在第 23 回合出局。己方第 28 回合击杀席 0 领主，第 30 回合消灭其余部，第 35 回合用贸易工程完成城建目标，终局剩 30 人、1318 生命，领主 78 生命，累计战损 51。胜局没有用风行香。此图有迷雾，复盘中的对手兵力只统计当时看得见的单位。

[完整指令](0f4a8c9eceab5574c2408febbb870c603dfd28c6b234bb3f2d947c5a8f621918/final/7-26.json.gz) · [原生复算](0f4a8c9eceab5574c2408febbb870c603dfd28c6b234bb3f2d947c5a8f621918/proof-final-7-26.json)

## 可复核的范围

这两例支持把负担得起的早期建设和时机放进候选菜单。第一条命令会连带改变其后的经济、作战、敌方响应和战斗随机流，不能把胜因唯一归结为某类建筑的属性。两例是多次搜索后选出的固定席胜局，不能估计独立地图胜率。正式 AI 未修改。

每组保留 plan、rows、summary 和逐局压缩原档。胜局自动禁用排序缓存，从开局重新决策后比较完整轨迹、终局和干预日志的哈希。以下命令在仓库根目录运行，前三条从头复算所有获胜分支，第四条只核验五条远征失败档。复盘覆盖原局、胜局和正文列出的部分对照。最后两条核查合档、相同轨迹去重和无可用报价的回退。

```powershell
node scripts/mistvale-evolution-bastion-hard-stock.mjs --repeat
node scripts/mistvale-evolution-bastion-hard-build.mjs --repeat
node scripts/mistvale-evolution-bastion-hard-transfer.mjs --repeat
node scripts/mistvale-evolution-bastion-hard-split.mjs --verify
node scripts/mistvale-evolution-bastion-hard-replay.mjs --verify
node scripts/mistvale-evolution-bastion-hard-archive.mjs --verify
node --test tests/mistvale-evolution-bastion-hard.test.mjs
```
