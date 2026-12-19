# 第 184–193 批训练停滞审计

仅统计 `split=search` 的 360 张训练图、1,080 个轮换席位。每席按地图号和从零开始的席号配对。所有数字来自已有记录，未使用独立评测。席位覆盖数衡量在这批图上能找到多少胜法，不能推算新图胜率。

## 现有候选的上限

| 规则 | 席位 | 单局胜 | 含参考与两次试探后有胜局 | 全菜单有胜局 | 漏选 | 全菜单未胜 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 全歼不限次 | 180 | 74 | 127 | 134 | 7 | 46 |
| 全歼限次 | 360 | 118 | 208 | 223 | 15 | 137 |
| 领主不限次 | 180 | 86 | 129 | 139 | 10 | 41 |
| 领主限次 | 360 | 107 | 207 | 231 | 24 | 129 |
| 合计 | 1,080 | 385 | 671 | 727 | 56 | 353 |

Confluence 的 `won` 计单局胜，`kept` 加上已有的 `base` 和可用的 `prior` 后覆盖 473 席。两次试探新增 198 席得到 `solved`。全菜单按 Grid 同席 `Object.values(results).some(r => r.win)` 计算，减去 `solved` 得漏选。353 席需扩展现有候选。

## 三个决策点

**限次局第 10–13 回合备战。** 266 个全菜单未胜席中，204 席的当前玩家首攻在第 12 回合之后，另有 6 席从未攻击。现有经济路线最晚第 11 回合结束，招募路线最晚第 12 回合结束。可尝试在接战前为小队预留军令和城镇行动，接战时按可见目标重算集火与护将收益。

| 扣除残军后仍可接管 | 第 13 回合 | 第 16 回合 | 第 20 回合 | 第 25 回合 |
| --- | ---: | ---: | ---: | ---: |
| 全歼限次 137 席 | 137 | 129 | 95 | 59 |
| 领主限次 129 席 | 120 | 115 | 91 | 63 |

取 Confluence 的 `played` 路线，令 `f = film.rows[j].arms[played]`，最后可控回合保守估为 `f.active - one.data.result.remnantTurns[seat]`，大于等于目标回合即计入。[原生对战](../../../scripts/mistvale-v138-ffa.mjs)在主将阵亡后切换到自动残军，回合中途换手也会计一次，故扣掉整轮可能少计部分行动。全歼限次有 124 席发生换手。只看 `active` 会把两类合计第 20 回合可控数从 186 高估到 214。

**限次局末段突破。** 当前玩家 75 次超时全部出现在限次局，22 席已经出局。其余 53 席主将均在且未切换残军，31 席另有候选能赢，22 席全菜单未胜。取 `one.data.trace` 中己方且 `round > f.active - 8` 的指令。50 席连续 8 轮攻击，3 席攻击 7 轮。2,046 次攻击中，1,065 次属于同轮同目标至少两次攻击的组。380 次军令含结阵 232、急行 133、奋进 15。6665/1 与 6768/1 分别打出 66、46 次攻击，均连续 8 次结阵后超时。

可测试提前攒点后在关键集火轮改用奋进。按[军令规则](../../../games/mistvale/tactics.js)，结阵需 2 点，奋进需 3 点，每轮最多一令，只覆盖发令时中心格和邻格。先核对点数、预计击杀增益与主将危险，以上记录不能证明换令必胜。

**不限次全歼第 7 回合停追或续追。** `raid` 与 `needle` 在第 5–6 回合共用控制器，前者第 7 回合交回基准，后者可追至第 12 回合。比较全部 180 席的 `results.raid.win` 和 `results.needle.win`，含未触发窗口的席位。仅停追胜 36 席，仅续追胜 26 席，两者都胜 36 席，都未胜 82 席。按二、三、四方划分，仅停追胜与仅续追胜分别为 5/8、11/12、20/6。6624/0 仅续追胜，6629/1 仅停追胜。可增加最多续追两轮、确认击杀或目标不可达就交回的第三种执行。

## 复核入口

下列目录均位于 [inlet](./inlet/) 下。逐批读取 `batch-<批号>.json`，同批第 `j` 行核对 `i, seat, group`，只用 `184 ≤ 批号 ≤ 193`。

- Grid `grid/16b94b6b769269c156ca6c7008a7355114702db885c569a9b41642aa581ef2da`。按索引的 `grid` 字段进入 `<批号>/<grid>/`，读取 `plan.json` 与 `rows.json`。用 [grid-snap.artifact](../../../scripts/mistvale-evolution-inlet-grid-snap.mjs) 的 `artifact({dir,plan,grid},j,played)` 解析原始链接，核对 `link === rows[j].links[played]`。
- Film `film/239aea185e03330bb47ae35c75b237985fed9396b8a85bf398d1c085479204ba`。批文件含 [signals](../../../scripts/mistvale-evolution-inlet-film.mjs) 生成的己方指令摘要，`first=0` 表示没有攻击，`fallen=0` 表示未出局。
- Horizon `horizon/3c193cfda1f19d39451ad0c06acdd36becf59ccc8fe099b12ae88b5f0aa3964c`。[panel(index)](../../../scripts/mistvale-evolution-inlet-horizon.mjs) 拼接 Grid、Film 和已核验的 `windows.pursue`。该窗口取自 `raid` 第 7 回合首令前，`grid-snap.extract` 检查两路线在 `offset` 前的指令哈希相同，无窗口则核对整局哈希相同。
- Confluence `confluence/e7bef0bc3fc033dac5122ad987964572b5dd088be47ad6f43583c6d2661a881c`。按索引的 `key` 进入 `<批号>/<key>/rows.json`，取 [evaluate](../../../scripts/mistvale-evolution-inlet-tandem-learn.mjs) 的 `played, won, kept, solved, timeout`。终局和未试候选只作回顾统计，实时选择仅使用当前公开观测。
