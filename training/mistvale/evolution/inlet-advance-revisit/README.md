# 对已封存的 Advance 胜局连续改进

只处理 advance-flow 的 SEARCH 图。每 8 图封一批，共 6 批。上游先封存模型、选择、逐图摘要和批次统计，随后本任务验证链条及每种实际轨迹。任何改进都保存在本目录，不回写上游，也不参与已完成的前瞻比较。

## 查看和续跑

当前[计划](a6b99110beb23ae559379dc9e6d51e7ab27218fb419b4ba0a804dca311ba2c8f/plan.json)与[首批封存](a6b99110beb23ae559379dc9e6d51e7ab27218fb419b4ba0a804dca311ba2c8f/closed-1.json)均为只读。原始前缀、分叉和完整操作位于 `block-B/route-N/games/` 的分叉档案，来源胜局仍存放在 advance-flow。每轮的 `try-N.json` 关联原档和新档，`done.json` 汇总同一胜局的多轮尝试。进度读取器校验已完成页、摘要链和接受条件，忽略正在写的一局。

```powershell
node scripts/mistvale-evolution-inlet-advance-revisit-status.mjs
Get-Content training/mistvale/evolution/inlet-advance-revisit/follow-*.log -Tail 3
Get-Content training/mistvale/evolution/inlet-advance-revisit/follow-*.err -Tail 10
node --test tests/mistvale-evolution-inlet-advance-revisit.test.mjs
```

`scheduled` 是已经读到的各批独立胜迹数，`processed` 是已处理完的独立胜迹数，`duplicates` 是上游合并的重复胜迹数。before 和 after 顺序均为回合数、损失数。attempts 统计实际重打，wins 统计仍胜，accepted 统计严格改进次数，changed 和 multiple 分别统计至少一次和至少两次获改进的原轨迹数。lastHit 是最近一次有严格改进的来源。运行期间优先看 active、next 和 totals。因一图可有多个不同胜迹，不能把这些计数当成地图胜率。

只在未运行时启动或断点续跑。已有进度会重验封存页、分叉回执、操作前缀和模型更新，再补未封部分。上游尚未封存时，跟随模式只在其仍运行时等待。上游停止则退出，上游重启后按同一命令续跑。版本目录的 STOP 可在当前胜迹处理完成后使任务退出。完成第 6 批自动写出 summary.json 并退出。

```powershell
$dir = Join-Path $PWD 'training/mistvale/evolution/inlet-advance-revisit'
$stamp = Get-Date -Format 'yyyyMMddHHmmssfff'
$job = Start-Process -FilePath (Get-Command node).Source -ArgumentList @('--import','./scripts/mistvale-evolution-input-cache.mjs','scripts/mistvale-evolution-inlet-advance-revisit.mjs','6','--follow') -WorkingDirectory $PWD -WindowStyle Hidden -RedirectStandardOutput (Join-Path $dir "follow-$stamp.log") -RedirectStandardError (Join-Path $dir "follow-$stamp.err") -PassThru
$job.PriorityClass = 'BelowNormal'
```

首个参数是最后一批的编号。`--run` 只跑已闭合批。`--verify` 对指定范围整批从头重打，需要相应范围已封存，成本较高。只查看结果时使用 status。

## 选局和接受标准

- 同图同席按完整动作序列摘要去重，保留所有别名和链接。胜负、回合数、伤亡完全相同但行动不同的胜法各自尝试。
- base 使用原基础策略。previous 使用封存的 launch(heads)。together、sprint 和对应的 later 版本使用 pursue(heads, () => arm)。每种方法按当前回放的真实观察重新执行。后续局势若已改变，预警与支援时机会同步变化。
- 从 polish 第 530 条封存的排序统计开始。对第 5 轮起有接触机会的回合尝试补刀、掩护、推进和换位。每条原轨迹初始最多尝试 3 次。相同父局、偏移和首条动作只试一次。无可用动作则记 0 次。每次尝试后更新排序统计，失败仍归档。
- 仅接受仍获胜且回合数与损失均不增加、至少一项严格减少的结果。每个接受结果先重新独立执行并核对链接，再标记 confirmed。接受后保留已采用的调整，从新胜局重新查找机会，补足至少 2 次尝试。后续失败不覆盖先前最优结果。
- 核对真实分叉前的操作、观测、策略指令及战斗初始状态，要求新首令与提案一致、轨迹无修复。首批 19 个来源胜局合并为 13 条独立胜迹，其中 4 条有可试动作。11 条分叉逐档核验，10 条仍胜，未见严格改进。第一条分叉在 432903 的 1 号席，13 轮损失从 2 上升至 3，原档保留。

## 首两次确认的改进

| 图和席位 | 调整 | 原胜局 | 经重算的新胜局 |
| --- | --- | --- | --- |
| [432933 / 1](a6b99110beb23ae559379dc9e6d51e7ab27218fb419b4ba0a804dca311ba2c8f/block-2/route-8/done.json) | 第 10 轮补刀 | 10 轮损 4 | 10 轮损 3 |
| [432942 / 0](a6b99110beb23ae559379dc9e6d51e7ab27218fb419b4ba0a804dca311ba2c8f/block-2/route-16/done.json) | 第 16 轮掩护 | 21 轮损 18 | 18 轮损 14 |

两条均来自原版获胜的训练轨迹。432942 的后两次尝试确实以改进后的新胜迹作为起点，均未再刷新，因此保留第一次改进。两个案例不能证明跨图泛化。
