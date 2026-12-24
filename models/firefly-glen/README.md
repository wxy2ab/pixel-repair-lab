# 萤谷小镇模型约定

本目录放山谷和海岸上从第一天就看得到的东西，以及海角上的四神坛，由 `npm run models:build` 编译到 [sculpts.generated.json](../../src/web/minigames/firefly-glen/sculpts.generated.json)。后来才出现的岛屿建筑、小装饰和客人放在 [firefly-isles](../firefly-isles/README.md)，编译成另一个文件，用到时才下载。两个目录里的模型不能重名，本文的画风和规则对两边都适用。通用语法、预览和校验流程见 [Sculta 本地建模手册](../README.md)。

## 画风

整座山谷是一件摆在桌上的微缩模型：木头、茅草、石头和布，边角都稍稍磨圆。镜头能一直推进到窗前，所以每栋房子从屋顶到屋里的茶杯都要经得起近看。

- 房子胖而矮，屋檐厚、门窗大。人物身高约 1 米，屋门高约 1.4 米。
- 不用贴图。材质的纹理、屋檐下和墙角的暗处都由程序根据形状生成。
- 春夏秋冬共用一套模型。积雪、落叶和窗里的灯光由着色器加上去，模型里不要画。
- 树冠和草由 [flora.ts](../../src/web/minigames/firefly-glen/view/flora.ts) 生成。`greattree` 只包含树干、树根和灯，`l2` 到 `l5` 随大树的等级依次出现。

## 通用规则

- 单位为米，Z 轴向上，正面朝 **-Y**，底面落在 Z=0。
- 第一行写双语标题 `# title 中文 / English`。
- 可见部件命名为 `关节__部件`，关节名只能用下面几张表里的。
- 粗糙度的末尾两位表示材质，写进 `roughness`，程序据此选纹理：

| 粗糙度末尾 | 材质 | 粗糙度末尾 | 材质 |
| --- | --- | --- | --- |
| `.91` | 茅草 | `.51` | 灰泥 |
| `.81` | 瓦 | `.41` | 布 |
| `.71` | 木头 | `.31` | 玻璃 |
| `.61` | 石头 | `.21` | 树皮 |

其他数值按素面处理。对应关系写在 [kit.ts](../../src/web/minigames/firefly-glen/view/kit.ts) 的 `STUFFS`。

会发光的部件，白天看上去像没点的灯。`color=(1,.9,.55)` 和 `color=(.8,.9,1)` 留给月亮、星星和龙珠，它们白天也是亮的，见同一个文件的 `PALE`。

- 下面这几种颜色会按房子或人物重新上色，要换色的部件必须一字不差地用它们。换色表是 [paints.ts](../../src/web/minigames/firefly-glen/view/paints.ts) 的 `PAINTS` 和 [people.ts](../../src/web/minigames/firefly-glen/people.ts) 的 `looksOf`。玩家重新粉刷时用的八种颜色写在 [works.ts](../../src/web/minigames/firefly-glen/works.ts) 的 `COATS`。没有瓦和灰泥的房子（集市、大市集、蜂房、花房）刷哪些部件，写在 `paints.ts` 的 `TAKES`。

| 用途 | 颜色 | 用途 | 颜色 |
| --- | --- | --- | --- |
| 屋顶 | `bd5c40` | 皮肤 | `f2c9a0` |
| 门窗木作、衣服镶边 | `4f8f8b` | 头发 | `6b4630` |
| 衣服 | `f2e9e4` | 帽带（随镶边换色） | `c9544a` |

- 法线在 52° 以内自动平滑，长于 0.85 米的面会自动切开，低面数的圆柱和球看起来是圆的。需要硬边的地方，夹角做到 52° 以上。
- 用 `npm run models:preview -- firefly-glen/cottage-a` 预览。

## 房屋的关节

| 关节 | 作用 |
| --- | --- |
| `root` | 墙、地基、门。始终显示 |
| `glow` | 窗玻璃和灯，家里有人醒着时亮起 |
| `roof` | 屋顶。掀开屋顶看屋里时抬起并淡出 |
| `inside` | 地板和家具，掀开屋顶时才显示。座位和床位写在 [places.ts](../../src/web/minigames/firefly-glen/places.ts) 的 `INDOORS`，挪动家具后要一起改 |
| `l2`、`l3` | 翻修到第二、第三级后加上的部件，例如老虎窗、花藤、塔楼、门灯和彩旗。加上之后，房子的轮廓要明显变样 |
| `grown` | 只用于三种小屋：门廊和花箱，一家人的平均暖意到 70 后出现 |

占地尺寸写在 [world.ts](../../src/web/minigames/firefly-glen/world.ts) 的 `PLOTS`。会转的部件和它们的转轴写在 [paints.ts](../../src/web/minigames/firefly-glen/view/paints.ts) 的 `TURNS`：磨坊的 `sails`、锯木坊的 `wheel`、小学堂的 `bell` 和书楼的 `scope`。移动这些部件或烟囱后，同时改 `TURNS` 或 `CHIMNEYS`。每栋房子连同两次翻修控制在 7000 面以内。

## 四神坛

`altar` 立在西北海角上，正面朝向小镇，直径 8 米，高 5.6 米，加上坛顶的琉璃花 7.6 米。火由 [altar.ts](../../src/web/minigames/firefly-glen/view/altar.ts) 画，模型里只有火盆，盆口的高度是那里的 `COALS`。

| 关节 | 显示时机 |
| --- | --- |
| `root`、`glow`、`roof` | 始终显示。`roof` 中间留空，光柱从这里升上去 |
| `g01` 到 `g33` | 十二颗宝石，第一位数字是哪位神（春 0、夏 1、秋 2、冬 3），第二位是第几份祝福。得到那份祝福才亮。四种颜色登记在 `kit.ts` 的 `PALE`，白天也是亮的 |
| `l2`、`l3`、`l4` | 满 4、8、12 份祝福后加上：彩幡和莲灯，四根高柱，托住琉璃花的铜环 |
| `crown` | 琉璃花，满 12 份后浮在坛顶，慢慢旋转 |

## 海边的东西

除了海鸥，都只有 `root`，会亮灯的另有 `glow`。摆在哪里、小镇到哪个阶段才出现，写在 [shore.ts](../../src/web/minigames/firefly-glen/view/shore.ts) 的 `PROPS`；屋顶、木作和布的颜色由那里的 `DYES` 决定，要换色的部件照用上面的换色表。

| 地方 | 模型 |
| --- | --- |
| 港口 | `quaywall`（一段 2 米长的石岸）、`bollard`、`pier`（一段 4 米长的栈桥，底面是水面，桥面高 1.3 米）、`pierlight`、`crane`、`fishhall`、`nets` |
| 沙滩 | `beachhut`、`parasol`、`sandcastle` |
| 海上和山上 | `buoy`、`fishboat`、`sailboat`、`seastack`（礁石）、`lookout`（山顶小亭，两座山上各一个） |
| 天上 | `gull`，关节是 `body`、`wingL`、`wingR` |

船和浮标的 Z=0 是水线，水下的部分做到 Z 轴以下。

## 人物的关节

人物由身体、头发、帽子和手里的东西拼成，动作写在 [folk.ts](../../src/web/minigames/firefly-glen/view/folk.ts)。

| 模型 | 关节 |
| --- | --- |
| `folk` | `torso`、`head`、`armL`、`armR`、`legL`、`legR` |
| `folk-dress`、`folk-coat` | 只有 `torso`，替换 `folk` 的身体 |
| `hair-*`、`hat-*` | 只有 `head`，和 `folk` 的头共用一个原点 |
| `wear-scarf` | 只有 `torso`，冬天戴上 |
| `held-*` | `root`，握把放在原点，向 -Y 伸出 |

身体控制在 1000 面以内，发型和帽子各在 450 面以内（只有卷发到 840 面），手里的东西不超过 220 面。

## 动物、访客和其他会动的东西

| 模型 | 关节 |
| --- | --- |
| 走兽和飞鸟 | `body`、`head`、`tail`，会飞的另有 `wingL`、`wingR` |
| `stag`、`koi` | 分别是 `front`、`back` 和 `front`、`middle`、`tail`，由前往后依次摆动 |
| `chimes`、`laundry` | `bells`、`cloths` 随风摆动 |
| `greens` | 冬天田里的菜。雪在它上面只积薄薄一层，叶子保持绿色 |
| `rowboat`、`redsail` | `hull` 随水面起伏 |

`feast` 是丰收宴的长桌，三张连着摆在广场边。`a`、`b`、`c` 是三套吃的，每张桌子用一套。桌子和座位的位置写在 [places.ts](../../src/web/minigames/firefly-glen/places.ts) 的 `TABLES` 和 `SEATS`。

`paperboat` 只在有孩子许下「纸船」心愿时出现。清风吹过后，它沿 [air.ts](../../src/web/minigames/firefly-glen/view/air.ts) 的 `VOYAGE` 绕过山谷西角，驶向云海深处。

## 地下大厅

`hall-*` 直接嵌在山谷正面的剖面里，深度约 2 米，只从 -Y 一侧看得到。

| 关节 | 显示时机 |
| --- | --- |
| `root` | 始终显示，点亮之前只看得到一点轮廓 |
| `woken` | 用对了奇迹、大厅醒来之后 |
| `prize` | 点亮之后，到居民把旧物带回地面为止 |

大厅的位置和净空写在 [world.ts](../../src/web/minigames/firefly-glen/world.ts) 的 `ROOMS`。

## 街角故事

- `held-orange` 和其他手持物一样，跟随居民手部。第二次相约听水长椅时，两人各拿半个橘子。
- `honeybee` 的 `body`、`wingL`、`wingR` 由 `view/air.ts` 分批绘制，沿河飞向七株向日葵。苗的位置和 `sunring` 的花茎一一对应。
- `sky-chart` 是挂在河边公共画架上的夜空图。`windowcup` 是终章后留在窗边的杯子，杯柄朝外。这两件和各地的街角布景一起由 `view/yards.ts` 合批。
