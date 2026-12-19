# 多人歼灭战开局迁移试验

## 已核验的同图差异

旧 SEARCH 图 432575 的第 2 席（从 0 起算）在 patience-loop 的 through-8 封存 16 次尝试、15 条不同轨迹、2 条胜法。第 4、8 批每批仅切换采购方案。两批的组内首次指令分歧都在偏移 205。核验程序从首回合独立决策重算两条胜局，完整轨迹、观测、指令和回执与旧记录一致，另逐条回放下表四局的原生指令，核对金币变化与最终结算。

| 开局 | 7 单实付金 | 卖料得金 | 采购程序净支出 | 放行或接管 | 第 10 回合领主 4 格内 / 总数 | 终局 | 损失 |
| --- | ---: | ---: | ---: | --- | --- | --- | ---: |
| guild-picket | 139 | 100 | 44 | 12 放行 | 16 / 16 | 31 胜 | 74 |
| line-picket | 122 | 90 | 32 | 9 敌近接管 | 10 / 13 | 26 败 | 51 |
| line-release | 122 | 90 | 32 | 7 放行 | 8 / 16 | 26 胜 | 60 |
| guild-release | 137 | 100 | 42 | 7 放行 | 7 / 16 | 22 败 | 42 |

两种英雄开局都买了 feye、velan、toru、tess、ryn、corven、lotu，另买一颗宝石花 5 金，建大厅未扣金币。常规兵都买了 3 名 reefbow、2 名 turtle、1 名 siren 和 1 名 foamrider。采购顺序随局势变化。表中净支出只统计采购程序，未计材料机会成本、原 AI 的额外买卖与回合收入。两类开局第 7 回合末均有 13 人，第 8 回合均首次攻击。

英雄配合近城拦截时实际下达 6 条侦察拦截指令，到第 10 回合全军仍在领主周围。常规兵趁早放行的胜局比这条路线少花 17 金招募、早 5 回合结束、少损失 14，终局多 4 座建筑、少 3 名生还者。交换采购方式后两局均败。单图开发结果支持保留这两种搭配及反向对照，无法推断其他地图上的因果优势。

原始核验快照位于 `295c9cf6e6aee9d648a96a07cce6a93861382bdff7500d1d0747b63b77700506`。执行下列命令可重算。

```powershell
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-ground-transfer-verify.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-ground-transfer-costs.mjs --verify
```

## 48 张新增 SEARCH 图

固定索引来自 advance-bank 的 groups，按人数、开放或限次、大小和迷雾组成 24 个分层。先按原顺序各取第一张，再同序各取第二张。每张只用指派席位，原版 V13.12 和 4 个开局共享初始战斗随机状态，其余席位逐步响应。全程使用公开视野与原生命令核验。超时记未胜。

- 开放图用原 driver，第 4 至 7 回合每轮最多 2 单、8 步采购操作。release 在第 7 回合放行，picket 在半径 4 内集结并试探落单敌军，最晚第 12 回合放行。
- 限次图使用 dispatch 的 guild 或 line 配 cover，第 5 至 12 回合按补给、接战和招募空间动态结束采购。限次规则仍生效。release 第 10 回合放行，picket 最迟第 16 回合放行。两类地图的集结均在可见近敌达到 3 人时提前交回原 AI。
- 每图第一条本方命令前封存公开特征与选择。模型按城镇规则分开，在同类历史图上按人数、地形、补给和兵力相似度加权。每图仅一条训练样本，同轨迹保留别名。胜图权重优先，同分比较胜局耗时及损失，再看两次尝试是否走出不同路线。
- 实时单选 live 在基线和 4 种方案间挑一个，与原版对照。两次搜索 search 在 4 种新方案的 6 对组合间排序，按任一获胜算一图。固定两次对照 fixed 为 guild-picket 加 line-release，crossed 为另外两种。两次均不额外计入原版胜局。每图的 5 局全量数据只在该图结束后用于学习。全部尝试中的最佳结果仅用于识别仍无解的图。

## 读取与续跑

本轮目录为 `series/fee779ed84c66bb7543b36bc1ad719ca04cb05eaa6eea2d4ce9462ed9471f19d`。plan 是完整预登记，pick-N 记录该图预测和历史模型摘要，trial-N-方案 引用 games 内的原始压缩回执。每条独立胜利轨迹重算后才封存。sealed-N 含该图 5 局和累计统计，model-N 为下张图可用模型。只应消费已有 sealed-N 对应的模型，日志仅供观察。

初版 `series/ea6841d62c340da047e8d11c7636716c7828a9e2b9b113bfe45a9a44512485d3` 在第一图的第三条路线遇到非法指令，已保留错误日志、原始学习脚本和前两条回执。修订版在公开原始状态下复查指令点数及实际可受令者，无法兑现时交回基础 AI 重新决策并记录 reservation。原生外层检查不变。按原计划从首图重算，旧目录不入训练集。

```powershell
$script='scripts/mistvale-evolution-inlet-ground-transfer-play.mjs'
node --import ./scripts/mistvale-evolution-input-cache.mjs $script --audit
node --import ./scripts/mistvale-evolution-input-cache.mjs $script --verify 1
node --import ./scripts/mistvale-evolution-input-cache.mjs --test --test-isolation=none tests/mistvale-evolution-inlet-ground-transfer.test.mjs tests/mistvale-evolution-inlet-ground-transfer-learn.test.mjs
```

默认 audit 只读核验已封前缀及下一图已有的单局回执。verify 后接完整图数，逐动作原生回放。rerun 另从头重新决策，耗时较长。只在已有任务退出后用同一脚本的 `--run` 接续。trainer.pid 排斥重复进程，创建同目录 STOP 文件可在当前试验结束后暂停。恢复前移除 STOP。重新启动会校验预登记及已完成回执，复用原始存档，拒绝覆盖不一致的数据。

脚本 ground-transfer-play 的 `run('--audit')` 返回 pages、model 和 summary。ground-transfer-learn 的 `opening(model)` 直接作为 runOne 的 driver 参数使用。当前图选择需取上一张图的模型，第一张图传空数组。此处均为训练探索，不用于独立评测，也未替换游戏默认策略。

首图 432901 第 0 席的 5 条轨迹都不同，原版第 25 回合败、guild-picket 第 18 回合胜、line-picket 第 24 回合胜、line-release 第 26 回合败、guild-release 第 17 回合胜。line-picket 在第 9、11 回合发现行军令无合法受令者，改由基础 AI 选择合法移动。外层检查没有修补指令。首图开始时没有历史样本，实时选用原版，因此实时结果仍记一败。固定和自适应两次搜索均命中一张。第二图才首次使用上一张图学到的选择，预选 guild-release。查看实际选择请读 `pick-N.json` 的 `pick.live`，日志汇总中的 `live` 表示累计获胜图数。
