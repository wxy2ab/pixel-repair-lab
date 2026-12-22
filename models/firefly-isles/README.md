# 萤谷小镇的岛屿、装饰和客人

小镇长大以后才用到的模型都在这里：五座岛上的建筑、大树的枝条、小装饰、云船、岁月塔和远方来的客人。`npm run models:build` 把它们编译到 [isles.generated.json](../../src/web/minigames/firefly-glen/isles.generated.json)。这个文件比较大，所以单独下载：小镇还小时，画面不等它就能开始；已经长大的小镇会等它到齐再显示。

画风、材质和换色规则与 [萤谷小镇模型约定](../firefly-glen/README.md) 相同，两个目录里的模型不能重名。预览：

```sh
npm run models:preview -- firefly-isles/shrine
```

## 主要建筑

每座岛有一座，用萤光一级级点亮，最高四级。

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
- `toy-paving`、`toy-avenue`、`toy-plaza` 只用来在手册里画石板路、林荫道和大广场的小图，不会出现在镇上。

## 客人和船

`bear`、`turtle`、`whale`、`rabbit`、`spirit`、`nova` 是会来做客的几位，肢体关节各不相同，动作写在 [critters.ts](../../src/web/minigames/firefly-glen/view/critters.ts)。`skyboat` 是云船，`hull` 随风起伏，`prop` 是螺旋桨。
