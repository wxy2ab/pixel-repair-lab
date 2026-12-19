# 2-52 的主攻方向与分兵时机

三方歼灭任务 2-52，我方席位 2。第 7 回合开始，优先绕向较远的主堡，每轮派出约一半可用部队，其余沿用既有指挥。第 27 回合获胜，余 27 人、1074 生命，领主生命 56，累计战损 30。[完整指令及干预日志](a604ffd68049d95b23793d910e5ffebc3ef52f6347632db3d5ba706fc8967aae/half/2-52.json.gz) · [禁用排序缓存的原生复跑证明](a604ffd68049d95b23793d910e5ffebc3ef52f6347632db3d5ba706fc8967aae/proof-half-2-52.json) · [逐轮复盘](replay/d09834469ad03aaaeeefd677beeec2ce26f4cace9e0f8403a1a339cd6f4b4265/2-52-raid-half.json)

[新固定训练索引](../duties/d63582cdde3fa4be85b468d848d332d676b9b21248b40faaecdcfd77b21a73e4/recovery/de8dd967a7767334eecdb67a3688aca4ca79d66151a29ee8092fd2b93b7cf7a4/summary.json) 从 [原索引](../duties/d63582cdde3fa4be85b468d848d332d676b9b21248b40faaecdcfd77b21a73e4/recovery/c335d181c0cc48cf22a903667e2d59e51ce4903063296688970afd7e37191c21/summary.json) 新增 2-52，已找到胜局的训练席从 1013 增至 1014，共 1024 席。仍未解的 10 席为 1-20、1-53、1-74、1-119、1-125、2-103、4-65、5-50、6-39、7-26。[合档回执](recovery/de8dd967a7767334eecdb67a3688aca4ca79d66151a29ee8092fd2b93b7cf7a4/receipt.json) 保留三席的全部 22 次尝试、亲本、原始地图与战斗标识、证明和优选 [胜局档案](wins/d18ad2da1755423917bcdd344e27596a2940b84cee3a5aa118e4fd7dde75dd8d.json.gz)。

## 领主阵亡与阵营出局

2-52 是三方城建歼灭任务，配置为 `mode=city`、`victory=eliminate`。击杀领主后，对方余部仍能行动。第 21、24 回合记录的是领主阵亡，第 25、27 回合记录的是相应阵营最终出局。

|阵营|领主阵亡|最后一击|余部行动次数|阵营出局|
|---|---|---|---:|---|
|席位 0|第 21 回合，指令 1449|席位 2 的 85 击杀领主 1|6|第 27 回合|
|席位 1|第 24 回合，指令 1668|席位 0 的余部 53 击杀领主 7|2|第 25 回合|

两组时间来自同一条胜局。轨迹哈希为 `d55cf46b1d352be81e451d7c45512f846ce6ec0c6a4136f77d918bda92e67944`，原档、逐轮回放与合档见证来源一致。全局指令下标从 0 起算，终局按席位编号保存 `outAt=[27,25,null]` 和 `remnantTurns=[6,2,0]`。

## 原策略为什么守不住

[原轨迹](replay/d09834469ad03aaaeeefd677beeec2ce26f4cace9e0f8403a1a339cd6f4b4265/2-52-parent.json) 第 12 回合领主 8 格内有 19 名友军，第 14 回合只剩 3 名。第 18 回合，我方击杀近方席位 1 的领主。这时席位 1 只剩 6 人，席位 0 可见 20 人，我方 15 人。[赛后全场计数](../detach-hard/transfer-replay/3a1d38487f696d7a5a5e8783803d42ce40c1a52ac05bb3be81e70762f719e1bd/2-52-parent.json) 中席位 0 实有 24 人。策略只能使用当时可见的信息。第 20 回合，席位 0 击杀我方领主。第 23 回合我方淘汰。

[领主转移组](acdb6da6a85e0fff3ad20eb22a49b93119cd7f7cb398a0a457a05da6ab7bfc2f/rows.json) 让领主在当轮完成招募后，向己方已经压近的敌堡移动。规则要求领主站在主堡才能继续招募。四条线路均未及时接管敌堡，第 21 或 22 回合出局。[临时拦截组](6f908cae054c91b40221e1f401dc3911a22641ccc0aa823198e74de53c48c9da/rows.json) 根据可见血量和武器总伤害估计另一家的威胁，调动暂无攻击机会的部队增援。最长一条守到第 30 回合，战损 53，仍然失败。

## 胜局如何形成

[远征策略](a604ffd68049d95b23793d910e5ffebc3ef52f6347632db3d5ba706fc8967aae/plan.json) 沿用既有销售、雇佣、升级和其余单位指挥。先按当前可见的敌军选目标。该变体用 50 乘以敌我领主距离，再加这一方可见单位的生命总和，选分高者。目标消失后不读取其新位置。回合窗口和兵力比例由训练搜索给出。每轮按距离、地形通行代价、机动、血量和上次入选情况重选部队，最多 12 人。接近敌堡后用合法攻击预览、两层移动投影和射击格匹配来排出手顺序。这里的 50 是启发式权重，尚未经过独立地图校准。

- 第 7 回合的首次变化位于全局指令下标 147，从 0 起算。我方有领主与 11 名部队，5 名先向远方领主 1 行动，其他人交给原指挥。此时两敌领主都可见。
- 第 14 回合，领主 8 格内仍有 9 名友军。第 18 回合两敌分别可见 11、9 人，我方有 15 人，领主生命 56。原轨迹同期两敌可见 20、6 人。后续兵力变化来自整局互动，不能归因于单次动作。
- 第 21 回合，63、85 两名单位先后把席位 0 的领主从 56 打至 8、0。第 23 回合，93、102、15 将席位 1 的领主从 78 打至 42、17、9。第 24 回合击杀它的是席位 0 的余部 53。席位 1 和 0 的余部分别在第 25、27 回合淘汰。

## 五个相邻对照

下列各组保持其余决策逻辑不变，运行到真实终局。最初 5 人远征不等于始终是这 5 人。更换时间会改变当时兵力与实际派出人数。

|单项变化|首轮实际派出人数|我方领主阵亡回合|我方出局回合|
|---|---:|---:|---:|
|[原参数，第 7 回合、50%、优先远方](replay/d09834469ad03aaaeeefd677beeec2ce26f4cace9e0f8403a1a339cd6f4b4265/2-52-raid-half.json)|5|存活|27 回合胜|
|[优先近方](replay/d09834469ad03aaaeeefd677beeec2ce26f4cace9e0f8403a1a339cd6f4b4265/2-52-compare-near.json)|5|17|19|
|[提前到第 6 回合](replay/d09834469ad03aaaeeefd677beeec2ce26f4cace9e0f8403a1a339cd6f4b4265/2-52-compare-before.json)|5|15|19|
|[推迟到第 8 回合](replay/d09834469ad03aaaeeefd677beeec2ce26f4cace9e0f8403a1a339cd6f4b4265/2-52-compare-after.json)|6|17|19|
|[减少到 30%](replay/d09834469ad03aaaeeefd677beeec2ce26f4cace9e0f8403a1a339cd6f4b4265/2-52-compare-small.json)|3|18|22|
|[增至 70%](replay/d09834469ad03aaaeeefd677beeec2ce26f4cace9e0f8403a1a339cd6f4b4265/2-52-compare-large.json)|7|14|19|

[相邻对照参数](eb24866d8cdad67664aa78aebe252ba6be705494dc90910811eca104ab2a39d3/plan.json) 与 [结果](eb24866d8cdad67664aa78aebe252ba6be705494dc90910811eca104ab2a39d3/rows.json) 可核对控制条件。优先近方和远方的前 147 条指令完全一致。两组选择的目标不同，后续各自按实际局面行动。

[另外两席的 5 次尝试](d649abfde29345b4df2a4d69ecfc0fc32f968693d1a42bf8dc793c8e0f3d251d/rows.json) 均未翻胜。1-74 原局存活到第 59 回合仍未获胜，直接复制第 7 回合半数远征在第 24 回合出局。1-53 从原局第 27 回合出局变为第 22 回合。这说明远征值得保留给搜索器挑选，尚不足以作为固定的开局规则。改动也没有部署到正式 AI。

## 独立复核

[完整复盘索引](replay/d09834469ad03aaaeeefd677beeec2ce26f4cace9e0f8403a1a339cd6f4b4265/rows.json) 和 [复盘摘要](replay/d09834469ad03aaaeeefd677beeec2ce26f4cace9e0f8403a1a339cd6f4b4265/summary.json) 包括 3 个亲本与 22 个分支。frames 中的 armies 是己方回合开始的公开观察，友方 near 计入领主自己，正文已扣除。reach 只检查基础移动与射程，无法保证实际攻击。attacks、out、deaths 根据逐条执行后的实际结果记载。

在项目根目录使用 Node.js 24。第一条重新运行胜局，从开局重新决策，核对关闭排序缓存后的完整指令、战果与事件日志。第二条用真实引擎回放 25 条轨迹。第三条核验原始训练条件、未干预前缀、旧索引继承、完整增量和优选证明。

```powershell
node scripts/mistvale-evolution-pivot-hard-raid.mjs --repeat
node scripts/mistvale-evolution-pivot-hard-replay.mjs --verify
node scripts/mistvale-evolution-pivot-hard-archive.mjs --verify
node --test --test-concurrency=1 tests/mistvale-evolution-pivot-hard*.test.mjs
```

旧记录与正式 AI 未变。所有胜败都在同一个训练池选出的特定席位上产生，覆盖数与独立胜率应分别解读。
