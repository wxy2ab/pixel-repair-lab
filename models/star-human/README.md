# 星爪军团模型约定

六个目录共用这一份约定：

| 目录 | 内容 |
| --- | --- |
| `models/star-human/` | 星际人族 |
| `models/star-swarm/` | 不灭虫族 |
| `models/star-radiant/` | 光辉星族 |
| `models/star-dark/` | 机械暗族 |
| `models/star-meteor/` | 流星光族 |
| `models/star-neutral/` | 中立单位、资源点、布景、弹体 |

`npm run models:build` 把每个目录编译成 `src/web/minigames/star-claw/<名字>.generated.json`，一局只加载出场的种族。通用语法和校验流程见 [Sculta 本地建模手册](../README.md)。

文件名就是 [种族数据](../../src/web/minigames/star-claw/races/) 里兵种和建筑的 `id`，核心叫 `core-<种族>`，资源点用 [sites.ts](../../src/web/minigames/star-claw/sites.ts) 的 `id`。六个目录里不能重名。

## 看样子

```sh
node scripts/star-claw-sheet.mjs star-human/rifle star-human/barracks   # 一个或几个
node scripts/star-claw-sheet.mjs star-swarm                             # 整个目录
```

图存到 `test-results-models/star-claw/<名字>.png`，用的是游戏自己的镜头、材质和阵营色。

- 兵种图每个级别一行。前两格是低角度的正面和背面，中间四格是游戏镜头，最右边是游戏里的实际大小。
- 建筑图从左到右是 1 到 4 级，第一行是游戏镜头，第二行是低角度，最下面是实际大小。

**先看实际大小那几排**：二十几个像素高时，还要能认出是什么、是哪一方、是几级。

## 通用规则

- 单位为米，Z 轴向上，正面朝 **-Y**，最低点落在 Z=0。飞行单位也贴地建模，高度由游戏决定。
- 第一行写双语标题 `# title 中文 / English`，下面用两三行英文说明轮廓和各级变化。
- 不透明、低面数。同屏有几千个兵，**先做大轮廓和大色块**，再加两三处细节。武器和标志性部位要夸张。
- 观战镜头会飞到敌我两边和很低的角度，**背面、侧面也要好看**，不能只做正面和屋顶。
- 相邻两个面的夹角超过下表的度数就保持硬边，否则平滑成圆面。圆柱用 `segs=6` 到 `12`，球用 `segs=6` 或 `8`，不要用默认分段。

| 人族、中立 | 虫族 | 光辉 | 暗族 | 流星 |
| --- | --- | --- | --- | --- |
| 32° | 64° | 46° | 20° | 26° |

- 发光的零件用 `emissive=`，整件都会亮。灯要少而亮：眼睛、能量槽、炮口、窗。
- **阵营色用纯品红**：`mat("team", color=(1,0,1))`，暗一点写 `(.5,0,.5)`，发光写 `color=(1,0,1), emissive=(1,0,1)`。游戏里换成蓝方或红方的颜色。俯视时，阵营色要占可见面积的两成到三成，放在肩、背、机翼、屋顶边这些从上方看得见的地方。
- **转轴用纯绿小方块**：`gun__pivot = box(.02,.02,.02) | mat("pivot", color=(0,1,0)) | move(...)`。它不会被画出来。
- **炮口用纯蓝小方块**：`gun__muzzle = box(.02,.02,.02) | mat("muzzle", color=(0,0,1)) | move(...)`，放在子弹离开的位置，多管就放多个。它也不会被画出来，每个会射击的兵种和炮塔都要有。炮塔的炮口放在它所在的 `turret` 或 `barrel` 关节里。
- 别用纯品红、纯绿、纯蓝和纯黑做别的东西。

## 兵种的关节

| 关节 | 动作 | 说明 |
| --- | --- | --- |
| `body` | 随步子起伏 | 不动的部分全放这里 |
| `legl`、`legr` | 前后迈步 | 直立行走的两条腿，转轴在髋部 |
| `crawla`、`crawlb` | 绕身体中轴交替划动 | 多足虫。左一右二左三归一组，其余归另一组 |
| `wingl`、`wingr` | 扇动 | 会扑翼的飞虫。转轴在翅根，`wingl` 在 +X 一侧 |
| `rotor` | 飞速旋转 | 旋翼、涡轮 |
| `gun` | 行走时枪口压低，开火时端平并后坐 | 双臂和武器一起放进来，转轴在肩。按**端平瞄准**的样子建模 |
| `strike` | 行走时抬起，出手时猛地砸下 | 近战的镰爪、角、前肢，转轴在根部 |
| `tail` | 左右摆 | 尾巴、触手、旗 |

面数：普通兵种 1 级不超过 850，4 级不超过 1400。巨型单位（每族最大的地面兵和主力舰，以及 `ancient`）1 级不超过 2200，4 级不超过 2800，它们直接以 3D 出现。

### 兵种也有级别

兵营升到几级，新出的兵就穿几级的装备。写法和建筑一样，在关节名前加 `a2_`、`a3_`、`a4_`：`a2__shoulders` 从 2 级起出现，`a3_gun__scope` 从 3 级起并且跟着枪动，`u2_gun__barrel` 到 2 级为止。没有前缀的零件一直都在。

- 每座兵营的第一种兵做 2、3、4 级三次升级。第二种兵从 3 级才出现，只做一次 4 级升级。
- **每一级都要换轮廓**：2 级变宽（肩甲、侧舱、副翼），3 级变高（背包、旗翼、天线、背后的光盘），4 级加标志性的冠冕，武器明显变大、开始发光，再镶细金边。只换颜色不算。
- **阵营色每一级都要占俯视面积的两到三成**，新装备不能把它盖住。金边和发光条只做细边。
- `a2_gun` 和 `gun` 是两个关节，转轴不共用：每个带级别的 `gun`、`legl`、`strike`、`rotor` 等关节都要在同样的位置再放一个自己的 `__pivot`。
- 炮口位置变了，就用 `u2_gun__muzzle_mark` 和 `a3_gun__muzzle_mark` 换掉旧的。
- 参考 [rifle](rifle.sculta)。

## 建筑的关节

名字写成 **出现的级别** 加 **动作**：`a1__hall` 从 1 级起一直在，`a3__deck` 从 3 级起，`u2__roof` 到 2 级为止，`a2u3__crane` 只在 2、3 级，`a4_spin__ring` 从 4 级起并且会转。

| 动作 | 说明 |
| --- | --- |
| `turret` | 绕建筑中轴（X=0、Y=0）转向目标，按朝 -Y 建模 |
| `barrel` | 跟着 `turret` 转，开火时向后坐 |
| `spin`、`gear` | 绕自己的竖轴、绕前后方向的轴慢慢转。每个零件绕自己的中心转，同一套转盘的零件要共用中心 |
| `bob`、`pulse`、`pump` | 上下漂浮、呼吸般胀缩、活塞起落 |
| `scan`、`sway` | 左右来回转（雷达）、越高摆得越大（触须、天线、旗） |
| `door` | 部队出门的一刻向上滑开，后面放一块发光面 |
| `blink` | 灯一闪一闪 |

**每一级都要换轮廓，实际大小下一眼分得出级别。** 1 级低矮紧凑；2 级在两侧加侧翼和管线；3 级换掉屋顶，用更亮更贵重的材料，多一条产线或一根炮管；4 级长出标志性的塔顶，并有持续转动或漂浮的部分。只多一条腰线不算升级。

- 占地圆的半径是种族数据里的 `r`，落地部分不能超出，1 米以上可以探出不超过 0.35 米。
- **底座不用画**：[plinth.ts](../../src/web/minigames/star-claw/plinth.ts) 给每座建筑配一个随级别长大的底座，伸到占地圆外 0.9 米。游戏还会按级别把模型放大到 1、1.04、1.08、1.12 倍。
- 高度：兵营四级约 2、2.8、3.6、5 米，炮塔约 2.6、3.2、3.8、4.8 米，研发建筑比兵营略矮。核心一到六级从 5 米长到 10 米。
- 正门、招牌放在 -Y 一侧，对着镜头。镜头从 54° 高处往下看，**屋顶是最大的一块画面**，要在屋顶做文章。
- 四级叠满不超过 2500 面，核心六级叠满不超过 3800 面。
- 研发建筑也有四个样子：完成 1、2、4 个项目时各换一次。
- 同一族的建筑，兵营、炮塔、研发三类要一眼分得开；六座兵营的屋顶特征要各不相同，能看出里面出的是什么兵。
- 每族另有一件废墟，人族是 [rubble](rubble.sculta)，虫族是 [carcass](../star-swarm/carcass.sculta)，光辉是 `shards`，暗族是 `scrap`，流星是 `embers`。约 3.6 米宽、膝盖高，只用 `body`。建筑被毁后留在原地，新建筑盖上去才消失，所以别抢眼。
- 终极炮塔射出的弹体也是模型，长约 2.4 米，头朝 **-Y**，只用 `body`：人族 `warhead`、虫族 `sporeball` 在中立目录，光辉 `newborn`、暗族 `voidcore`、流星 `asteroid` 在各自目录。

## 两个容易踩的坑

- **孪生零件会被并成一件。** 两个零件形状相同时（只差大小、位置也算），导出器会合并它们，放在不同关节里的那一件就跟错了动作。要让其中一件的轮廓真的不同，例如换一个尖角的位置，或改成另一种截面。
- **带动作的关节要给转轴。** 没有纯绿小方块时，零件会绕自己的中心转。几个零件要绕同一点转，就在同一个关节里放一个转轴；几个零件各自漂浮，才省略它。

做完先看样图，再运行 `node --import tsx --test tests/star-claw-looks.test.ts`。它会查出某一级没有新零件的建筑和兵种。

## 六套画风

**星际人族：星舰队。** 白瓷甲板、浅蓝灰装甲、深枪灰骨架、少量金色镶边和琥珀色警示灯，窗和能量槽是冷青色。造型干净、有斜切面，像太空港里保养得很好的军舰。不要锈迹和破布。参考 [rifle](rifle.sculta) 和 [barracks](barracks.sculta)，配色直接沿用它们的材质函数。

**不灭虫族：会走路的深海。** 灵感来自水母、鹦鹉螺、海葵、珊瑚、砗磲、蝠鲼和甲虫。配色走低饱和：暗紫的甲壳 `(.37,.3,.4)`、青灰的背脊 `(.23,.3,.34)`、骨白的刺与牙 `(.92,.88,.78)`、陶土色的膜 `(.68,.57,.5)`、沙色的囊泡 `(.58,.51,.39)` 和伞盖 `(.72,.65,.5)`，灯是很淡的苔米色 `(.73,.73,.56)`，电浆是灰紫 `(.55,.48,.74)`，3 级起用骨金 `(.87,.72,.41)` 镶边。绿色只留在弹道的光里，饱和度不过半；囊泡挨着阵营红，用绿色就成了红配绿，也不要用艳粉。发光的面在游戏里会亮约四成，颜色要先压暗。配色直接沿用 [shell](../star-swarm/shell.sculta) 的材质函数。建筑是长出来的：没有直线和螺栓，用扭转的螺壳、花瓣、囊泡和触须。不要做成别家游戏里的虫子和血肉。

**光辉星族：会走路的天文台。** 灵感来自日晷、灯塔、彩窗、星盘和瓷器。象牙白瓷的身体，暖金的边，蜂蜜色的发光玻璃，深褐的底座。造型全是圆：圆盘、花瓣、透镜、镜片、背后的光轮，对称而轻盈，走起来像一队提灯的瓷偶。不要蓝色水晶、浮空金字塔和灵能剑，那是别家游戏的东西。材质函数直接照抄：

```python
def ivory(m) = m | mat("ivory", color=(.93,.89,.8), metallic=.2, roughness=.35)
def gold(m) = m | mat("gold", color=(.96,.71,.27), metallic=.75, roughness=.3)
def umber(m) = m | mat("umber", color=(.33,.23,.2), metallic=.3, roughness=.55)
def silver(m) = m | mat("mirror", color=(.8,.88,.95), metallic=.9, roughness=.12)
def honey(m) = m | mat("honey", color=(1,.76,.28), emissive=(1,.72,.24))
def sunlit(m) = m | mat("sunlit", color=(1,.95,.74), emissive=(1,.94,.7))
def team(m) = m | mat("team", color=(1,0,1), metallic=.35, roughness=.45)
def teamdark(m) = m | mat("teamdark", color=(.55,0,.55), roughness=.6)
def teamlamp(m) = m | mat("team lamp", color=(1,0,1), emissive=(1,0,1))
def pivot() = box(.02,.02,.02) | mat("pivot", color=(0,1,0))
def muzzle() = box(.02,.02,.02) | mat("muzzle", color=(0,0,1))
```

**机械暗族：夜里开工的机器。** 灵感来自隐形战机、手术刀、螳螂和折纸。黑色与枪灰的切面装甲，暗红的眼缝和能量槽，铜红的细线。造型全是三角、楔形和刀片，压得低，前倾，像随时要扑出去。战场本身很暗，所以朝上的切面要用浅一档的灰，棱边用银灰挑亮，阵营色做成整块的背板，占到三成。材质函数：

```python
def black(m) = m | mat("black", color=(.13,.13,.17), metallic=.7, roughness=.35)
def gun(m) = m | mat("gunmetal", color=(.27,.28,.35), metallic=.65, roughness=.4)
def edge(m) = m | mat("edge", color=(.56,.58,.66), metallic=.7, roughness=.3)
def copper(m) = m | mat("copper", color=(.62,.27,.18), metallic=.7, roughness=.4)
def eye(m) = m | mat("eye", color=(1,.2,.12), emissive=(1,.18,.1))
def ember(m) = m | mat("ember", color=(1,.48,.3), emissive=(1,.42,.24))
def team(m) = m | mat("team", color=(1,0,1), metallic=.5, roughness=.4)
def teamdark(m) = m | mat("teamdark", color=(.55,0,.55), metallic=.4, roughness=.5)
def teamlamp(m) = m | mat("team lamp", color=(1,0,1), emissive=(1,0,1))
def pivot() = box(.02,.02,.02) | mat("pivot", color=(0,1,0))
def muzzle() = box(.02,.02,.02) | mat("muzzle", color=(0,0,1))
```

朝上的大面用浅一档的石板灰 `slate`：`mat("slate", color=(.4,.42,.5), metallic=.65, roughness=.38)`。

（函数名 `gun` 只在材质里用，关节 `gun__...` 照常写。）

**流星光族：从天上掉下来的石头和光。** 灵感来自晶洞、彗星、萤火、陨铁和童话里的石头精灵。靛蓝岩石裂开，露出青色晶体和粉色光核，碎晶绕着身体漂浮，背后拖着彗尾一样的晶片。造型圆钝又带尖晶，活泼灵动。能漂的零件用 `bob` 或 `spin`（兵种身上改用 `tail`、`rotor`）。材质函数：

```python
def rock(m) = m | mat("rock", color=(.27,.27,.52), metallic=.1, roughness=.8)
def crust(m) = m | mat("crust", color=(.4,.38,.68), metallic=.15, roughness=.7)
def pale(m) = m | mat("pale", color=(.74,.76,.95), metallic=.3, roughness=.45)
def crystal(m) = m | mat("crystal", color=(.42,.9,1), emissive=(.3,.75,.9))
def star(m) = m | mat("star", color=(.88,1,1), emissive=(.85,1,1))
def rose(m) = m | mat("rose", color=(1,.5,.86), emissive=(1,.42,.8))
def team(m) = m | mat("team", color=(1,0,1), metallic=.3, roughness=.45)
def teamdark(m) = m | mat("teamdark", color=(.55,0,.55), roughness=.6)
def teamlamp(m) = m | mat("team lamp", color=(1,0,1), emissive=(1,0,1))
def pivot() = box(.02,.02,.02) | mat("pivot", color=(0,1,0))
def muzzle() = box(.02,.02,.02) | mat("muzzle", color=(0,0,1))
```

**中立：旧日文明。** 砂岩与古铜的石构 `(.66,.58,.44)`、`(.36,.27,.18)`，刻痕和核心发出绿松石光 `(.35,1,.88)`。佣兵是拼装货：橄榄绿、铁锈橙、不成对的护甲板。资源点要远远就看得出给什么：晶矿是一丛大水晶加钻机，星能井喷光，军械库插满炮管，传送门是立着的大圆环，脉冲星塔套着转环，纳米云托着一团云，佣兵哨站有帐篷和停机坪，巨械坟场半埋着一台巨大的残骸。
