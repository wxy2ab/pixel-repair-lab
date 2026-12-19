# 4340/2 确认首杀再接管

[6 场实战](7cdc68d2cb920534a5100f17fc3558005429c446767b3c8a54443cc56412647f/rows.json) 沿用 inlet-tandem-migration 的前六项配置，唯一策略开关变化为 confirm=true，对应 3965 的 v2-3 确认首杀设置。6 场均与 plan-6-screen 保持前 527 令相同，第 8 回合完成首杀，6 场都实际发出 command/surge 指令。共 6 条不同轨迹，4,002 令通过原生回放，无胜局。

invest、pair、support 在第 9 至 10 回合能攻击下一名敌将，最低余 29 血。六局进入调度后均未使出号角。原 plan-6-screen 第 10 回合一度将该敌将打至 12 血。此次控制解决提前接管问题，收尾仍需改进。逐局可查 firstKill、intact、scheduled、changes、actions 和 report，指令序号从 1 开始。单线程复核可运行 `node scripts/mistvale-evolution-inlet-tandem-confirm.mjs --verify`。
