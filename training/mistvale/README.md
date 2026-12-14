# 训练数据索引

[V12.1 限额对战与多方指挥](q-v12x/README.md) 保存 768 场限额双人训练和 504 场多方及任务训练，附旧图回归、新图换边对战与经营和全歼实测。原 V11、V12 权重可独立复验。

[第十二版双人对战模型](q-v12/README.md) 保存对 V11 的 864 场选项训练、两组模型参数、留出图的双向对战指令和评测报告。通过 `scripts/duel-mistvale-v12.mjs` 可复播实际对局。

[第十一版大地图主力](q-v11/README.md) 保存 144 场全雾四方训练、532 张去重历史开发图回归和 72 张原版电脑新图首测。

[第十版全迷雾四方与限额经营](q-v10/README.md) 保存 664 局限额经营方案对照、108 局阵亡风险样本，以及权重和评测数据。包括 352 张历史图、37 张限额专项图和两批各 72 张的新图。第一批保留首测和补训后的复测。

[第九版低损耗指挥与资源调度](q-v9/README.md) 保存 144 张训练图、24 张开发图的全部尝试及 V8 阵亡诊断。包含历史 112 图回归、三批各 72 图的对照，以及城镇行动与交易受限时的专项复盘。前两批新图保留初次结果和复测，第三批作为独立测试。

[第八版大地图指挥](q-v8/README.md) 保存 120 张训练图和 24 张开发图的 836 局尝试。包含第七版 13 场超时的逐局复盘、16 张选型图、48 张原图回归测试和 48 张新图独立首战。

[第七版大地图指挥](q-v7/README.md) 保存 96 张困难训练图、16 张开发图的全部 500 局尝试，以及 16 张选型图和 48 张独立测试图的四组对照结果。支持 33×25 和 41×31、二至四方、迷雾、经营和战略目标。

[第五版和第六版的战役守城、补给和反击推演](q-v5/README.md) 保存 192 张训练图和 32 张开发图的全部尝试，另含 32 张选型图和六族标准难度独立首战、继承连战与多种子复测。两版共享训练权重。

[第四版战役托管、迷雾专项训练与六族盲测](q-v4/README.md) 保存 492 张训练图的全部尝试、80 张开发图、80 张选型图和 72 关独立首战对照。包含两套浏览器权重、推演器、继承连战记录和复现命令。

[第三版同图重试、大胜搜索和首战测试](q-v3/README.md) 记录不同开局和中段换阵的完整回报、伤亡和最佳路线，包含可在浏览器运行的集成模型。用 `node scripts/inspect-mistvale-company.mjs 11000 --retries` 可重放旧胜局的优化过程。

[完整托管回合 Q 学习](q-v2/README.md) 与 [阵形执行器对照](q-v1/README.md) 收录两组复杂随机地图的行动转移、开发与独立评测记录、模型和复现方法。用 `node scripts/inspect-mistvale-q.mjs 72000 --full` 在本机查看选项。

[有效生命和双方威胁](ehp-v1/README.md) 收录技能命中修正后的 9,300 局、六项动作折算、浏览器模型、500 张独立地图的配对搜索，以及重建和验证命令。

[战略估值和对抗搜索](strategy-v1/README.md) 包含经济与战力换算、搜索树、训练样本、两组完整对局对照与复现命令。可用 `node scripts/inspect-mistvale-strategy.mjs 331010000` 在本地查看方案和反制。

[中图军团试炼](front-v1/README.md) 收录小图学习曲线、10,000 个搜索局面、40,000 场终局对照、模型和完整对战结果。可用 `node scripts/inspect-mistvale-front.mjs 201641945 --all` 复盘一场争村战。

详细用法、局限与实测见 [超级托管说明](../../games/mistvale/SUPER-AI.md)。从仓库或解压目录根部运行以下命令，可核对已有样本，无需重新打比赛。

```sh
node scripts/inspect-mistvale-search.mjs 25200000
node scripts/train-mistvale-search.mjs --refit --verify
node scripts/train-mistvale-budget.mjs --refit --verify
node scripts/train-mistvale-duel.mjs --verify
node scripts/train-mistvale-campaign.mjs --verify
```

## 数据和复验

- `search-v1/` 有 72 个 gzip 压缩的 JSON Lines 文件，每份 250 张小图。各自用于训练、模型选择或测试。每行包含种子、场景元数据、棋盘和行动列表。生成规则见 [A](search-v1/MAPS.md)，搜索范围见 [B](search-v1/TEACHER.md)。`metrics.json` 列出种子范围、拆分、解压后按序拼接的 SHA-256 和按场景分类的指标。更改特征时须同步更新训练器和浏览器的 `super-search.js`。
- 行动列表每项形如 `[[单位编号,目标列,目标行,敌军编号,攻击序号],搜索分,单步分,输入向量]`。位置及攻击序号从 0 开始。搜索分保留 4 位小数，并列最高都算正确。输入向量不含两项分数。学生输出用于排序，不能与搜索分或单步分直接比较量值。局面小队的生命、种族和地形不能随意独立改动后沿用旧标签。
- `duel-v2/` 收录[战术模型](duel-v2/README.md)的配对训练与留出日志。模型与搜索学生单独训练。小队战默认用战术模型，候选搜索加分通过 `experimental` 开关试验。
- `budget-v2/` 的 `episodes.jsonl.gz` 保留全部经营场景，包括缺少可比较行动的 1,047 条记录。特征名见 `observations.json`，划分和验收记录在 `metrics.json`。同一场景的两种路线始终同组。
- `campaign-v2/paired.json.gz` 是 JSON 数组，每个开局保存三条完整指令序列。训练时固定使用 `v1/` 的战斗、经济和引擎。策略由逐关净胜规则选择，发布文件也从归档读取大地图继续使用的两组系数。
- `v1/` 保留先前控制器、规则、训练程序和当时已有的预算记录。旧版战术数据未逐行动留存，可按原始训练代码的固定种子重新生成。

## 结果口径

`evaluation/search.json` 为 1,200 张对照图。键 `withoutSearch` 指不加搜索分的超级托管，`search` 指试验配置。单独的 `search-v1/calibration.json` 使用 600 张不同的开发图。选定配置后，用 `evaluation/confirmation.json` 的 2,400 张新图对比发布版和普通托管。运行 `node scripts/benchmark-mistvale-search.mjs --confirm --verify` 可逐局核验。

`evaluation/skirmish.json` 记录六张镜像图各 100 个种子的结果。重复布局上的战斗结果只衡量这些布局。战役和随机远征单独存放在 `evaluation/campaign.json`。两份 `candidate-*.json` 记录此前试验版的实际结果。里面没有玩家数据。
