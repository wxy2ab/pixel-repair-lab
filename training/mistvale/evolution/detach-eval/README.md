# 集火与射位分配 · 开发评测

## 评测口径

固定第 49、50 两批开发图。先从第 47、48 批的清单重建 11,796 个旧地形和预留地形，逐组比对签名。包括旧开发图、搜索第 0 至 32 批、river 第 1 至 40 期和原训练批。再核对新图不重叠。没有使用正式验收图。

共 72 张图，双人、三方、四方各 24 张。每种人数各有 12 张领主战和 12 张歼灭战。每批每种人数的无雾、部分雾和全雾各占 4 张。地图与各席顺序在收集基线前冻结。

对照方、其他玩家均为分阶段布阵和近战策略（staged-both），普通指令交回 Shared。每图全员对照只打一次。固定地图、阵营、随机流和落座顺序，仅把当席换为 detach。各分支从初始状态重算，重新建立每个控制器和记忆。执行时使用公开视野、已知堡垒和相同的军令合法性检查。

**主要指标**为领主战 36 图 108 席的配对胜率差，按人数分层，整图重采样 10,000 次。歼灭战使用同一策略，另外 108 席的结果按原局复用。附报的 216 席总体效果会被这组零差异稀释。轮换席位共享地图，不能当成 216 张独立地图。开发结果仅供实验比较，不自动晋级。

## 执行与复核

当前计划已冻结。控制与候选分别使用两个 worker，按较大地图优先运行。两者分开上锁，互不读取对方的未完成成绩。候选实战完成后等待对照的 verified.json，再逐图检查相同随机流、前缀与首个分歧，复演全部实战指令。胜方变化、超时状态变化、异常军令修复和每批每种人数首张领主图触发原生控制器从头复算。

从仓库根目录查询，未封存时只看进度。已在运行时无需再次启动。

    node scripts/mistvale-evolution-detach-eval-status.mjs
    node --test --test-concurrency=1 tests/mistvale-evolution-detach-eval-trial.test.mjs

- [地图清单](manifest.json)与[排除名单](excluded.json)锁定开发地图。基准计划在 [control](control/a6ced93130d2e16a4d1e5bd5873dbacf652228cfb5777005094c6c9e0a6fa9d2/plan.json)。
- [候选声明](candidate.json)固定模块、依赖、模型和 108 个席位。每席只运行一条策略。候选签名为 `bb1a92ea8c7b9b776fdd5543a55091da23c20299d750a318f5485d35623afbc1`。
- 进度见 control.log、trial.log，异常见 control.err、trial.err。两把锁分别是 control/基准签名/trainer.pid 和 trial/trainer.pid。程序结束后正常释放。
- [配对结果目录](trial/bb1a92ea8c7b9b776fdd5543a55091da23c20299d750a318f5485d35623afbc1/)含 games 的逐场指令、audit 的重算凭证。只有 verified.json 已写出并通过复核后才使用 rows.json 与 summary.json。

封存后可用以下命令重建排重清单、回放控制和复核候选。中断后对相应的控制或候选命令去掉 `--verify` 即可续跑。候选传入 `--repeat` 可再做一次指定范围的原生重算。

    node scripts/mistvale-evolution-detach-eval-maps.mjs --verify
    node scripts/mistvale-evolution-detach-eval-control.mjs --verify
    node scripts/mistvale-evolution-detach-eval-trial.mjs --key bb1a92ea8c7b9b776fdd5543a55091da23c20299d750a318f5485d35623afbc1 --verify

## 选用对手的证据

上一轮第 43 至 46 批，两次评测使用相同 144 张图、432 个轮换席位，只有对手版本不同。Beacon 相对分阶段策略的增益未稳定复现。以下为历史开发结果，可以运行 `node scripts/mistvale-evolution-detach-eval-status.mjs --league` 复核。

对手 | 分阶段胜席 | Beacon 胜席 | 翻胜 / 丢胜 | 配对胜率差和 95% 区间（百分点）
---|---:|---:|---:|---:
[Shared](../beacon-retest/281b060b4cbd6570d70f4a95fd55ac0cbb8e62374d28d4a5cbb03e9455a3497e/summary.json) | 149 | 150 | 11 / 10 | +0.23 [−2.31, +2.78]
[分阶段](../sentry/league/6ad05d72fbb10df7e7f6aa5bde0cacb5f20ba45cebf43ba15cd5ef1c7d69ab7f/summary.json) | 137 | 131 | 8 / 14 | −1.39 [−3.24, +0.46]

在分阶段对手下，双人 48 对 48，三方 46 对 43，四方 43 对 40。第 47、48 批同样使用分阶段对手，[护卫方案](../relief-eval/6dbc8f0e85c696bd43c1dca375d27999844c82245f7cdc24be5cdc5d118e8288/summary.json)为 67 对 67，[集结与选向](../relief/clean-trial/a97c8f543dbd05ae5665c48637d7a70b7e0628d6667b1c9b867598ada8fabcaf/summary.json)为 67 对 44。于是本次保留分阶段基准，仅改变领主战当前回合能否集中火力。现有比较不支持宣称任何策略已全面最强或达到人类高手水平。
