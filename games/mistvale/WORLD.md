# 战场地标 · 雾河战记

[可导入的「铜钟山」](examples/frontier.json) · [技能点与恢复](README.md#战场地标与技能点) · [English](#field-guide)

## 如何使用

在「随机战役」选择「战场地标」，可整条战役设置，也可单独设置一章。战略、经营与混合模式都能用全部地标。纯解谜没有产业和敌堡，坞点只收金币，随机事件只有小屋。地标、乘载状态、已触发的事件只在本章有效，领主和老兵进入下一章时回满 SP。

**船坞**　选中尚未行动、至少有 1 点移动的部队，在坞点或邻格造折舟。默认耗 8 金币、3 木材、1 金属。折舟随该部队携行，入水自动登船，每格消耗 1 点移动，可停深水。上岸收舟，恢复陆地规则。船不能渡熔岩。弓手在船上普攻 +16%，命中 −6 个百分点，骑兵则普攻 −18%。要冲锋，先上岸。

**飞行坞**　风翼兽默认耗 28 金币、2 宝石、2 水晶，购买后立即浮空。悬停水面或飞越山峰和熔岩，每格耗 1 移动。不能在山峰或熔岩落脚。可在有落点的格子降落，也可再次起飞。浮空弓手普攻 +22%，命中 +10 个百分点。敌方弓击对飞骑额外 +12%，墨羽的「坠羽矢」也能克制浮空目标。

造船、购骑、再次起飞和降落各耗 1 移动，每队折舟和飞骑各限一件。敌军站在坞点上会封锁交易。舟上及浮空时，当前载具的攻防代替部队原本的地形攻防。买前选中不同兵种可以比较实际数值。

## 领地与进化

部队停在建筑上即占领，耗尽剩余移动。留一队友军在建筑或邻格，即可打开「地标 → 领地」升级。一级覆盖同层 4 格，二级选择分支并扩大到 5 格，三级扩大到 6 格。同一属性取最强值，同一个产地或村庄只计算一次。每次升级计入地图设置的建设上限。敌人夺取后从一级重新选分支。

| 建筑 | 一级收益 | 第一条路线满级收益 | 第二条路线满级收益 |
| --- | --- | --- | --- |
| 丰饶灵树 | 每轮 +1 木材，领域内每座己方村庄 +1 金币 | 森林与山丘耗 1 移动，命中 +8 个百分点 | 每个己方产地增产 1，有防御工事时增产 2 |
| 守望烽塔 | 普攻减伤 8% | 发挥兵种克制时伤害 +20%，命中 +6 个百分点 | 普攻减伤提高到 20%，反击伤害 +12% |
| 星泉 | 偶数轮己方回合开始额外恢复 1 SP | 技能威力 +4 | 每轮 +2 水晶，命中 +8 个百分点 |

## 地图作者

用「读配置」载入[示例](examples/frontier.json)。`frontier` 可选 `off`、`all`、`passages`、`sanctums`、`events`，分别关掉随机地标、开启全部、仅提供两种坞点、仅放中立建筑、仅放地貌事件。`world` 可写在通用配置、单章 `stages` 或 AI 编剧的单章中。显式提供的数组会覆盖对应种类的随机生成，空数组也算显式提供。

- 坐标从 0 起算，界面坐标从 1 起算。`z` 省略时为地表，1 地下，2 天空。小屋、坞点与建筑必须放在开放层的平地、道路、山丘、森林或桥上，避开部队、援军、随行位、任务点、通道与宝物。每种数组最多 16 项。
- `docks` 的 `kind` 为 `ship` 或 `air`。`cost` 以正整数指定完整价格，资源名为 `gold wood stone metal gem crystal`。纯解谜仅允许 `gold`，折舟和飞骑默认分别收 18、48 金币。
- `buffs` 按字段覆盖默认值。先用 `base`，再用定位 `lord line armor blade rider wing bow spell mend`，最后是具体兵种，如 `archer`。`damage` 和 `guard` 为伤害与减伤百分比，`accuracy` 和 `evade` 为命中与闪避百分点，均为 −50 到 50 的整数。`power` 为 −5 到 5 的技能威力修正。例子见示例的前两处坞点。
- `sanctums` 的 `kind` 为 `harvest`、`bastion` 或 `spring`。每项写坐标和种类即可。
- `events` 每项包含 `name`、可选的 `message` 和 1–48 个 `changes`。文本可以用字符串或 `{"zh":"中文","en":"English"}`，每种语言最多 120 字，使用纯文本。触发条件二选一。`round` 指第几轮玩家回合开始，最早第 2 轮。`enter` 是小屋坐标，指定我方部队必须停在该格，`by` 默认为 `lord`，也支持 `hero`（含领主）或 `ally`。
- 每个变化项写坐标和目标 `tile`。`.` 平地、`r` 道路、`f` 森林、`h` 山丘、`m` 岩壁、`w` 水域（地下为熔岩）、`c` 城墙、`b` 桥梁。村庄与固定任务点受保护。每个事件只触发一次。要将有驻军的格子变成水或岩壁时，会等该格腾空。撤销进入小屋的移动也会撤销本次变化。

改种子、地形大小或故事分支后，要检查每一层和每条分支。引擎会检查字段、越界与受保护的落点。自定义塌方可能封死路线，仍需试玩确认胜利条件可以完成。

## Field guide

Open **Random expedition → Import** and select [Bellpeak](examples/frontier.json). Each army can claim sites. Visit or stand next to an unblocked dock with an unused action and 1 MP. A skiff costs 8 gold, 3 wood and 1 metal. It deploys on water and packs up on land. A windsteed costs 28 gold, 2 gems and 2 crystals. It takes off immediately. Travel costs 1 MP per hex. Flying mounts can hover over water and cross peaks or lava without stopping. Each purchase, takeoff or landing costs 1 MP. Compare the selected unit’s modifiers under **Sites**. Enemy bows deal 12% extra damage to mounted flyers.

Occupy a neutral site to claim it. Keep a friendly unit within one hex to upgrade, choose a path at tier II and reach a radius of 6 at tier III. Capture resets the site to tier I. Trees aid villages and either forest travel or production. Watchfires favor matchups or defensive counters. Springs restore SP on even rounds and improve skill power or supply crystals. Matching bonuses use the strongest value. Sites, transport and events reset between chapters.

Set `frontier` to `off`, `all`, `passages`, `sanctums` or `events`. Use `world` for custom arrays of up to 16 docks, sanctums or events per type. Each supplied array replaces its preset. Coordinates are zero-based, with `z` set to 0 for surface, 1 for depths or 2 for sky. Configure dock `cost` and `buffs` for `base`, formation or unit type in that order. Values for damage, guard, accuracy and evade are integers from −50 to 50. Power ranges from −5 to 5. Puzzle maps use gold only and have no domains.

Each event runs once, either at the start of a `round` from 2 onward or when a unit stops on `enter`. Choose `lord`, `hero` or `ally` in `by`. Each of up to 48 changes sets a tile to plain `.`, road `r`, forest `f`, hill `h`, peak `m`, water or lava `w`, rampart `c` or bridge `b`. Peaks and floods wait for the occupant to depart. Undoing the triggering move restores the terrain. Play through both routes after changing a seed or a chapter to check that the goals remain reachable.
