# 萤谷小镇的岛屿、装饰和客人

小镇长大以后才用到的模型都在这里：五座岛上的建筑、加盖的楼层、矮房子的小景、大树的枝条、祥瑞、小装饰、云船、岁月塔和远方来的客人。`npm run models:build` 把它们编译到 [isles.generated.json](../../src/web/minigames/firefly-glen/isles.generated.json)。这个文件比较大，所以单独下载：小镇还小时，画面不等它就能开始；已经长大的小镇会等它到齐再显示。

画风、材质和换色规则与 [萤谷小镇模型约定](../firefly-glen/README.md) 相同，两个目录里的模型不能重名。预览：

```sh
npm run models:preview -- firefly-isles/shrine
```

## 主要建筑

每座岛有一座，用萤光一级级点亮，最高七级。前四级雕在自己的模型里，从第五级起往上加楼层，见下面的「加高」。

| 模型 | 建筑 | 特有的关节 |
| --- | --- | --- |
| `shrine` | 祈愿所 | |
| `healtree` | 健康树 | |
| `temple` | 四季神庙 | `shut0` 到 `shut3`、`open0` 到 `open3`：四扇季节之门，当季的那扇打开 |
| `beacon` | 云海灯塔 | `beam`：转动的灯光 |
| `dome` | 星穹台 | `scope`、`rings`：望远镜和星环 |

共有的关节是 `root`、`glow`、`roof` 和 `l2`、`l3`、`l4`。每升一级都要从远处看得出来，单座控制在 8000 面以内。

## 作坊

二十一座，关节是 `root`、`glow`、`roof`、`l2`、`l3`，尺寸写在 [isles.ts](../../src/web/minigames/firefly-glen/isles.ts) 的 `ISLE_PLOTS`。`clock` 另有 `long` 和 `short` 两根指针，四面钟共用一套，位置写在 [paints.ts](../../src/web/minigames/firefly-glen/view/paints.ts) 的 `TURNS`。

## 加高

少数房子能一直往上盖。做法是把模型在墙顶切开：墙留在原地，中间放进新的楼层，屋顶抬上去，横跨切口的烟囱和楼梯塔跟着拉长。代码在 [lofts.ts](../../src/web/minigames/firefly-glen/view/lofts.ts)。

| 模型 | 用在哪里 |
| --- | --- |
| `loft-room`、`loft-garden`、`loft-books`、`loft-terrace`、`loft-craft`、`loft-music`、`loft-nursery`、`loft-stars` | 作坊和住宅的八种楼层。关节 `square` 给方房子，占地 4 × 3.6 米；`round` 给圆房子，直径 4 米。底面在 Z=0，高度写在 [lofts.ts](../../src/web/minigames/firefly-glen/lofts.ts) 的 `LOFT_HIGH` |
| `main-pagoda` | 祈愿所和四季神庙的楼阁 |
| `main-shaft` | 灯塔的塔身 |
| `main-drum` | 星穹台的圆楼 |

三种主建筑的楼层各有 `a`、`b`、`c` 三种样子，轮着用。健康树没有楼层，由代码把树干拉高、树冠撑宽。

- 楼层按每座房子的墙缩放，所以尺寸要雕准，屋檐可以稍稍伸出去。
- 切口的高度、墙的中心和宽度写在 `SEATS`，主建筑的写在 `RISES`。改动这些房子的墙顶或屋顶后，要一起核对。`ride` 是挂得低、却该跟着屋顶上去的部件，例如挑出来的小塔楼；`stay` 是伸得高、却该留在原地的部件，例如门廊。

## 矮房子的小景

`yard-pond` 锦鲤池、`yard-arbor` 葡萄架和 `yard-doves` 鸽舍摆在院子的角落里。前两种占半径 1.35 米，鸽舍占 0.72 米；房子挨得近的地方，前两种会自动缩小一点。角落由 [graces.ts](../../src/web/minigames/firefly-glen/view/graces.ts) 挑选，同一座岛的矮房子一起分，不会占同一处。花藤、花海和灯串也由它生成，没有模型文件：花藤自己找路爬上屋顶，避开门窗。

## 岁月塔

`tower` 不是一座完整的房子，而是一套积木，由 [tower.ts](../../src/web/minigames/firefly-glen/view/tower.ts) 按砌的顺序叠起来，越往上越小，所以能一直加高。

| 关节 | 作用 |
| --- | --- |
| `foot` | 底层和门 |
| `spring`、`summer`、`autumn`、`winter` | 一圈砖，在哪个季节砌就用哪一种 |
| `spring2` 到 `winter2` | 那一圈上刻的字和小物件，砖圈缩小到看不清时省去 |
| `deck` | 每四圈一道的回廊 |
| `gala` | 一层里四季齐全时挂在回廊上的彩灯 |
| `cap` | 塔顶的灯室，总在最上面 |
| `props` | 塔脚的石料和工具 |

砌塔之前，原地是一圈老石头，模型是 [oldring](../firefly-glen/oldring.sculta)。

## 岛的样子

岛身和草木由代码生成，没有模型文件。草色、沙地和夜里发光的小花写在 [isle.ts](../../src/web/minigames/firefly-glen/view/isle.ts) 的 `THEMES`；每座岛种什么树写在 [flora.ts](../../src/web/minigames/firefly-glen/view/flora.ts)，各季的叶色写在 [daylight.ts](../../src/web/minigames/firefly-glen/view/daylight.ts) 的 `SEASONS`。紫花树 `violet` 只长在星屿：春天开紫花，夏天转灰蓝，秋天变成梅子色。

## 装饰和树枝

- 小装饰的文件名就是它在 [works.ts](../../src/web/minigames/firefly-glen/works.ts) `DECOS` 里的 `id`，只有「拼布气球」用 `patchwork`。会动的部件单独成一个关节，例如 `spin`、`sway`，怎么动登记在 [paints.ts](../../src/web/minigames/firefly-glen/view/paints.ts) 的 `MOVES`。小的不超过半径 1 米，`big` 的不超过半径 2 米。
- 大树的八种枝条叫 `bough-<id>`，`root` 是第一级，`more` 是第二级加上的部分。
- 大树长成参天树以后，树干、树根和树冠改由 [worldtree.ts](../../src/web/minigames/firefly-glen/view/worldtree.ts) 生成，再配上 `tree-door`（树根上的门）、`tree-step`（绕树的木阶）和 `tree-deck`（树上小屋）。
- `toy-paving`、`toy-avenue`、`toy-plaza`、`toy-river`、`toy-woods` 只用来在手册里画石板路、林荫道、大广场、星河和萤林的小图，不会出现在镇上。

## 祥瑞

八种祥瑞的位置和路线写在 [omens.ts](../../src/web/minigames/firefly-glen/view/omens.ts)。空中金鱼、千纸鹤、莲灯和凤凰由薄片弯成，没有模型文件，画法分别在 `goldfish.ts`、`cranes.ts` 和 `phoenix.ts`。其余的用下面这些模型：

| 模型 | 关节 |
| --- | --- |
| `omen-dragon` | `head`、`jaw`、`paw`、`foot`、`tuft`（尾巴尖）、`pearl`（龙珠）。身体是沿飞行路线生成的长管，见 `dragon.ts` |
| `omen-turtle` | `body`、`head`、`glow`，四只鳍 `finFL`、`finFR`、`finBL`、`finBR`。背上的树第一级是 `leafy`，第二级起换成开花的 `bloom`，第三级多一座小屋 `hut` |
| `omen-cat` | `body`、`paw`（招手的爪子）、`rig`（绳子和吊篮）、`glow` |
| `omen-islet-a`、`omen-islet-b`、`omen-islet-c` | `rock`、`top`、`glow`。瀑布由代码加上 |
| `omen-nest` | `nest`、`glow`。凤凰升到第三级才有巢 |

## 客人和船

`bear`、`turtle`、`whale`、`rabbit`、`spirit`、`nova` 是会来做客的几位，肢体关节各不相同，动作写在 [critters.ts](../../src/web/minigames/firefly-glen/view/critters.ts)。`skyboat` 是云船，`hull` 随风起伏，`prop` 是螺旋桨。
