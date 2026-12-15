# V13 训练模拟器 / V13 training simulator

仅在 Node 训练进程中先导入 `scripts/mistvale-v13-fast.mjs`。已发布的浏览器引擎和 V12.4 源码都保持原样。设置环境变量 `MISTVALE_V13_FAST=0` 可逐局复验原引擎。使用支持同步 `node:module.registerHooks` 的 Node，实测版本为 24.14.1。

在项目根目录运行以下命令。

```sh
node --test tests/mistvale-v13-fast.test.mjs
node scripts/benchmark-mistvale-v13.mjs --verify
```

- 静态地表使用整数格索引和移动消耗桶，按原邻格顺序和首次发现顺序生成路径。每次重新读取占位、村庄、守卫和要塞。复杂地形、传送、载具、领域及改变行军代价的英雄继续走原路径算法。
- 普通兵种的属性按晋升、装备和训练状态缓存。战斗仍由游戏引擎裁定。只在 AI 评分无需路径详情时省略路径数组里的步骤，正式移动和迷雾探索保留完整路径。
- 对照组和加速组各启动独立工作线程，同步回放 `q-v12d/test-duel.jsonl` 与 `q-v12d/test-multi.jsonl` 中保留的 V12.4 对 V11 实战。每组每个模式先验证一局热身局，计时不含热身。每局检查全部指令组成的 SHA-256、胜负和终局数据。
- `benchmark.json` 留存 14 场、15,706 条指令的结果。对照组共用时 55.78 秒，加速组 31.63 秒，约 1.76 倍。计时受负载影响，仅代表此批回放。该批数据用于引擎一致性验证，不能衡量 V13 实力。
- `--verify` 比较代码摘要、样本和动作记录。独立重测并覆盖本机耗时记录时，使用 `--write`。

Import the overlay before loading the game in each Node training worker. Use `MISTVALE_V13_FAST=0` for the unchanged runtime. The benchmark ran on Node 24.14.1 with synchronous module hooks. It uses saved V12.4 versus V11 commands and full terminal results as regression checks. One warmup for each adapter precedes the 14 timed games. The paired workers took 55.78 and 31.63 seconds for 15,706 commands, a 1.76× throughput ratio for this workload. Timing varies with system load. These results measure simulator speed only. Verification checks deterministic data and the source digest, while `--write` replaces the timing snapshot.
