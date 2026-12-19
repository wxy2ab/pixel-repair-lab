# Shoal 逐席对照

本面板只作开发评估，禁止用它训练、生成标签或按结果更换地图。首次评估后在相同面板调参的结果属于探索，最终验收需另用未接触的留出集。地图指纹为 `d67041e277465b6e4fa3e616529291425809b6ce13890f6498a384672c424ad3`。

## 固定输入

- 依顺序使用 `rank-dev-1` 第 15101 至 15110 批。双人、三人、四人各 120 张，全部轮席共 1,080 个比较。每批按人数校验阵营、战争与城镇、斩首与歼灭、尺寸、迷雾、资源和经营限制。
- 种子位于 `[0x80000000,0xc0000000)`。初次生成对照 32,143 个已知种子、40,651 个历史地形，覆盖之前已登记的排重摘要、Harbor Pair 面板、River 至第 63 阶段和自对弈第 0 页。启动与封存时核对新增自对弈页和 River 阶段。相撞即停止，未按结果补图。
- 每图先由全部实体席位各自运行冻结的浏览器 Shoal。每席再从同一开局和战斗随机流重开，仅将该席替换为候选。控制器各有独立记忆，同一公开视野、隐藏地图种子与军令约束。原生回放逐令重验，禁止修补。首次分歧必须是被替换席的命令。
- 共 360 场自战、1,080 场替换。超时计未胜，保持原走法的席位也计入。报告列出各人数的胜率、同席得失、超时、实际改变和胜率差的 95% 区间。按人数分层、整图成组重抽 10,000 次。合计按席位加权。配对统计中的 `a` 是候选，`b` 是 Shoal。旧版对战 V13.12 的结果使用其他对手，须单独看待。

## 复核

在项目根目录执行以下命令。它们只重建初始地图、校验 SEARCH 记录和合成统计。

```powershell
node --import ./scripts/mistvale-evolution-input-cache.mjs ./scripts/mistvale-evolution-inlet-ladder-arena-panel.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs ./tests/mistvale-evolution-inlet-ladder-arena.test.mjs
```

唯一的实测训练图为三方部分迷雾 SEARCH 8278。全席自战和逐席关闭干预共 4 场，开局均为 `selector / prior / prior`，每场 466 条命令完全相同，0 修补。另用正截距测试真实的 Ladder 入口，前 310 条命令一致，第 9 回合第 0 席的单位 6 从攻击 7 改为攻击 8，原生回放 423 条命令，0 修补。两项只验证接线与对称性。记录见同级 `inlet-ladder-arena-smoke` 和 `inlet-ladder-arena-probe`。

## 评估接口

预跑全席自战无需选择候选。以下命令只输出计数与校验信息。重复执行可复用缓存。子进程并行数由 `--workers` 指定。

```powershell
node --import ./scripts/mistvale-evolution-input-cache.mjs ./scripts/mistvale-evolution-inlet-ladder-arena.mjs --control --workers 1
node --import ./scripts/mistvale-evolution-input-cache.mjs ./scripts/mistvale-evolution-inlet-ladder-arena.mjs --status
```

候选只来自已封存 SEARCH 模型。先冻结再运行，避免与尚未结束的控制任务抢锁。默认入口是 `mistvale-evolution-inlet-ladder-policy.mjs` 的 `player(build,model)`，只保留 `live,margin,team,threshold`。自定义适配器可显式传入同目录的 `entry` 和导出名 `symbol`。

```js
import {freeze,run,status} from './scripts/mistvale-evolution-inlet-ladder-arena.mjs'
const key=await freeze({model})
console.log(status(key))
const report=await run(key,{workers:1})
```

命令行用 `--key <冻结键>` 替换 `--control`，可加 `--status`。用 `--until N` 处理前 N 图，用 `--verify` 只复验，`--rerun` 进一步重走并比较轨迹。完成全部地图并验收后才发布候选成绩。运行数据按键存放在同级 `inlet-ladder-arena` 目录。
