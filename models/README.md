# Sculta 本地建模手册

项目把 [Sculta](https://github.com/wrong-nebula/sculta) 作为开发工具，使用 `package-lock.json` 锁定的 `sculta-3d@0.4.6`。建模、导出、转换和校验都在本机完成。浏览器只加载已生成的网格，游戏不需要 Sculta 服务、账号、Rust、Blender 或联网。当前版本的完整语言参考在 `node_modules/sculta-3d/docs/`。

## 第一次使用

在项目根目录运行。使用 Node.js 22.12 或以上版本。新检出的仓库先运行一次 `npm ci`，已有依赖时可直接从第二行开始。

```sh
npm ci
npm run models:spec
npm run models:preview
```

用浏览器打开 [本地模型浏览器](../test-results-models/index.html)。拖动旋转，滚轮或双指缩放。可切换中英文、俯视、正面、线框，按复位恢复构图。选择器显示相对路径，可复制带有 `#station/cargo` 的地址再次打开该模型。每个模型同时导出 GLB、等轴图和四视图，放在 `test-results-models/<目录>/`。预览目录被 Git 忽略，可随时重新生成。

| 目标 | 根目录命令 | 结果 |
| --- | --- | --- |
| 只看一个模型 | `npm run models:preview -- station/cargo` | 打开 `test-results-models/selection.html` |
| 只看一类模型 | `npm run models:preview -- cinderwatch` | 同上，保留全库的 index.html |
| 全库预览 | `npm run models:preview` | 重建 index.html 及全部 GLB、PNG |
| 更新游戏 | `npm run models:build` | 严格编译全部源文件，写入各游戏的网格 |
| 检查是否漏生成 | `npm run models:check` | 在内存中重新编译，逐字对比已提交的网格 |
| 查看本地语法 | `npm run models:spec` | 输出当前锁定版本的指令和参数 |

**预览、编译与游戏发布分开。** 修改源文件后运行 `models:build`，再刷新游戏。项目的常规构建直接使用已生成的网格。提交时包含 `.sculta`、生成文件、渲染调用和测试。更新工具版本时也走同一流程，并对比模型颜色、坐标和三角面数量。

## 从一个新道具开始

例如给仓库加一盏地灯。创建 `models/station/guide-light.sculta`，第一行的双语标题在模型浏览器中显示。此示例相对格子中心左右各占 0.24，底部是 0，最高处是 0.13。

```text
# title 引导灯 / Guide light
def trim(m) = m | mat("trim", color=(.22,.36,.44), metallic=.6, roughness=.45)
root__base = trim(box(.48,.34,.08) | bevel(vertical,.038) | move(0,0,.04))
root__lens = cyl(.115,.05,segs=8,at=(0,0,.105))
  | mat("mint", color=(.47,1,.86), emissive=(.4,.85,.66))
```

1. 在源文件目录选好名字。文件名以小写英文字母开头，可含小写字母、数字和短横线。脚本自动发现文件，无需登记清单。相同文件名对应同一个模型，先搜已有名称。
2. 运行 `npm run models:preview -- station/guide-light`。检查顶视和侧视，确认底面没有悬空。也可以直接用本地 CLI 试算，例如 `node node_modules/sculta-3d/bin/sculta.mjs eval --strict --scene --out test-results-models/lamp.glb models/station/lamp.sculta`。直接调用 CLI 时加 `--scene` 才会输出完整装配。
3. 运行 `npm run models:build`。在目标场景中用下面的接口加入模型，例如 `addStationSculpt(parts, 'guide-light')`。新文件只会生成资源，还要在正确的场景构建函数里调用。
4. 在游戏默认镜头、俯视、窄屏和实际交互中复核。轮廓、阵营、通行状态、碰撞边界优先于装饰。最后执行下方回归检查。

## 源文件约定

- **坐标**　Sculta 默认单位为米，Z 轴向上，角色正面朝负 Y。GLB 自动转成 Y 向上，坐标对应 `(x, z, -y)`。项目用一米对应一个场景单位。例外是俯视飞行和部分以像素为单位的玩法，镜头转换和缩放由接入处处理。
- **变换**　`box(w,d,h)`、`cyl(r,h,segs=8)` 均以中心定位。用 `move(x,y,z)` 平移，`rot(rx,ry,rz)` 接收度数。转进 Three.js 后旋转参数使用弧度。`extrude2d([(x,y),...],z0,z1)` 适合翅片、徽记、切角外壳。要做左右对称的实体可用 `mirror(x)`，单侧部件应离开镜像面，避免贴面重叠。函数形参避免用 x、y、z 覆盖轴名。
- **旋转体**　`revolve` 的轮廓没有碰到中心轴时，两端会各封上一整片圆盘，从上面看就像盖了盖子。要做圆环或中空的筒，把第一个点在末尾再写一遍，让轮廓闭合。
- **分组**　每个可见部件按 `关节__部件` 命名，如 `head__visor`。静态模型用 `root__`。组名以英文字母开头，可含字母、数字、下划线。运行时按组取用，组内材质可以不同。辅助几何用 `def` 定义函数，或用 `preview__` 指定仅导出到预览的补件。统计的是编译后每组一份的三角面数，实例化肢体和副本另计。
- **外观**　颜色以 0 到 1 的 sRGB 输入，工具读 GLB 后统一转换。使用不透明、低面数、平面着色。优先用几何和颜色变化表达细节。管线保留位置、三角形、底色、粗糙度、金属标记和发光强度。贴图、透明、平滑法线、蒙皮和 GLB 动画不会进入游戏。预览使用 GLB 材质，最终颜色需在真实光照下确认。
- **精度与负载**　编译器把坐标保留到 0.0001 米，并去掉重复顶点。极小的倒角可能使三角形坍缩。重复地板参考 64 面的 `paver`，经常出现的单位可参考 200 面的 `crawler`，少量大型地标可参考 1228 面的 `reactor`。每帧只更新已有实例和关节变换，避免在循环里创建几何和材质。
- **严格校验**　遇到 `line N` 先核对指令和变量，再检查闭合、交叉面、退化面和布尔运算的共面接触。布尔切割用的几何应穿过被切物体。多件组装可以分别命名。保持严格模式，检查模型内不同零件的穿插和悬空还需要看四视图。

## 四类接入方式

### 维修站、教学房间、仓库和网格

源文件在 [station](station/)，输出到 [sculpts.generated.json](../src/web/station3d/sculpts.generated.json)。[addStationSculpt](../src/web/station3d/sculpt.ts) 支持 `ModelParts` 和 `Kit`，会合并到原来的实色和发光两批。发光分量非零时整件使用亮面，若只让灯芯亮，应将灯芯单独命名。

```ts
import { addStationSculpt } from './sculpt'

addStationSculpt(parts, 'cargo', 'frame')
addStationSculpt(parts, 'cargo', 'paint', [0,0,0], [0,0,0], 1, '#539de1')
```

参数依次是容器、文件名、组名、位移、旋转、等比缩放、可选整组颜色。后三种变换从缩放开始，最后平移。地板和墙体通过 [boardScenery.ts](../src/web/station3d/boardScenery.ts) 合批，`userData.cells` 的顺序要与实例索引一致。灯光交互、上下起伏、机关开闭由调用方控制。

### 跑酷、飞行、塔防、机潮生存

源文件在 [arcade](arcade/)，输出到 [arcade-sculpts.generated.json](../src/web/arcade-sculpts.generated.json)。[sculptGeometry](../src/web/sculptGeometry.ts) 返回带位置、顶点颜色、平面法线的非索引几何。材质启用 `vertexColors: true`，可再乘实例颜色表达阵营和受击。场景销毁时释放自建的几何、材质和实例。

```ts
const body = sculptGeometry('hoverbot')
const rotor = sculptGeometry('hoverbot', 'rotor').translate(-1.14, 0, 0)
```

可动部件先移回旋转轴，再装回两个挂点。详见 [机潮](../src/web/survival3d.ts) 和 [塔防](../src/web/towerDefense3d.ts)。俯视飞行相机看向 Z 轴，[航线地标](../src/web/flightLandmarks.ts) 将统一的 Y 向上几何旋转回所需方向。

### Cinderwatch

源文件在 [cinderwatch](cinderwatch/)，输出到 [11-sculpts.generated.js](../public/minigames/cinderwatch/game/11-sculpts.generated.js)。游戏使用普通脚本，页面通过本地文件也能打开。[addSculpt](../public/minigames/cinderwatch/game/12-sculpt.js) 把几何写进原生 `Soup`，按三角形重算法线，不消耗游戏随机数。金属度达到 0.4 时用金属层，发光使用 GLB 线性发光色的最大分量乘底色。

```js
addSculpt(soup, 'beacon', 'root', { p: [x, y, z], r: [0, Math.PI/4, 0], s: 1 })
const wing = new PartBatch(S => addSculpt(S, 'frostmoth', 'wing',
  { p: [-.065, -.012, 0] }), 48, { rad: .11 })
```

- [卫兵](cinderwatch/guard.sculta) 以站姿制作。按 [50-rig.js](../public/minigames/cinderwatch/game/50-rig.js) 的 `SPEC.foot` 把关节移到原点，左右肢体用同一份网格。需要镜像时，在烘焙阶段使用 `s: [-1,1,1]` 处理绕序。运行时沿用步态、受击闪白、阴影和碎片。
- 新怪物先看 [51-bestiary.js](../public/minigames/cinderwatch/game/51-bestiary.js) 的 `PartBatch` 和 [61-monsters.js](../public/minigames/cinderwatch/game/61-monsters.js) 的 `MON`、`RIGS`、`EYES`。同步设置眼睛和血条高度。编队在 [62-game.js](../public/minigames/cinderwatch/game/62-game.js)，提示文案要在 [71-zh.js](../public/minigames/cinderwatch/game/71-zh.js) 配齐。纯外观变体复用基础单位数值和编队预算，保留原有随机数调用次数。关节数会影响死亡碎片和随机序列。
- 场景的 `B.topAt` 用于飞行避障。在 [32-props.js](../public/minigames/cinderwatch/game/32-props.js) 添加装饰前记录 `flightVerts = soup.verts` 并随结构传下去。[31-terrain.js](../public/minigames/cinderwatch/game/31-terrain.js) 仅把此前的顶点烘入高度场。新装饰避开道路与飞行路径，镜像地图也要检查。修改后跑全关回放，飞行高度微小变化就可能改变后续战斗。

#### 防御塔与分支模型

新塔可参照 [地震塔](cinderwatch/quake.sculta)、[火箭塔](cinderwatch/rocket.sculta) 和 [飞鹰塔](cinderwatch/eagle.sculta)。每座塔拆成 `base`、`column`、`crown` 三组建造部件，前三次升级依次叠加 `first`、`second`、`third`，两段进化再添加 `ascend`、`master`。预览展示完整模型，游戏只取当前阶段需要的组。

- 在 [58-tower-art.js](../public/minigames/cinderwatch/game/58-tower-art.js) 设置腰线高度、装饰半径、塔顶和局部光源挂点。红晶或蓝翼的专精标志以及提速灯带由 `towerInsignia` 绘制。原四塔在旧蓝图上增加挂件，保留射手、门、晶体等动态挂点。
- [60-towers.js](../public/minigames/cinderwatch/game/60-towers.js) 保存 8 级属性，数组从 0 开始。[60-paths.js](../public/minigames/cinderwatch/game/60-paths.js) 提供分支、进化说明和战斗效果。新增塔时还要补齐像素图标、双语文本和 [AI 选塔权重](../public/minigames/cinderwatch/game/65-commander.js)，验证 [阵容配置](../public/minigames/cinderwatch/game/83-loadout.js) 和 [验关命令](../MINIGAMES.md#自动验关)。

### 英雄塔防

源文件在 [hero-towers](hero-towers/)，输出到 [sculpts.generated.json](../src/web/minigames/hero-towers/sculpts.generated.json)。[render.ts](../src/web/minigames/hero-towers/render.ts) 按关节名取用部件，正面朝 -Y 的模型在场景里朝向 +Z。防御塔分成 `base`、`trim`、`tier2` 至 `tier4` 和 `master`，等级越高显示的关节越多，`trim` 按专精颜色重新着色。会转动的塔另有 `head`，枢轴高度与 [towers.ts](../src/web/minigames/hero-towers/towers.ts) 的 `headHeight` 一致。飞行敌人拆成 `body` 和 `wing`，左翼由右翼镜像，挂点在 `WING_MOUNT`。各类模型的尺寸、调色板和关节表见 [英雄塔防模型约定](hero-towers/README.md)。

### 王国塔防

模型全部由 [art](../src/web/minigames/kingdom-towers/art/) 里的代码生成，不经过本目录，也不用运行 `models:build`。[smith.ts](../src/web/minigames/kingdom-towers/art/smith.ts) 提供基本形体，[families.ts](../src/web/minigames/kingdom-towers/art/families.ts) 是总名单。修改时要守住的规则见[王国塔防的画面与状态](../MINIGAMES.md#王国塔防的画面与状态)。

### 酷跑塔防

源文件在 [horde-rush](horde-rush/)，输出到 [sculpts.generated.json](../src/web/minigames/horde-rush/sculpts.generated.json)。单位成百上千地出现，[models.ts](../src/web/minigames/horde-rush/models.ts) 把一个模型的全部关节并成一份网格，关节的动作写在顶点着色器里，按关节名取用。法线按 62° 夹角平滑，低面数的模型看起来仍是圆的。建筑分成 `base`、`l2` 至 `l4`，第五级按发展方向加上 `a` 或 `b`。画风、面数上限和关节表见 [酷跑塔防模型约定](horde-rush/README.md)。

### 龙爪军团

源文件在 [dragon-claw](dragon-claw/)：核心 `claw`、神龙 `loong`、破城车 `ram`、龙巢岩座 `perch`、军旗 `standard`、环绕核心的漂浮水晶 `shard`、升级后的台基 `terrace`、5 级的圆台、尖塔和水晶冠 `summit`、士兵和建筑的荣誉装饰 `honor`（旗、甲片、翅膀和光环），以及工坊的齿轮 `gear`。其余模型借用英雄塔防的，名单写在 [borrowed.json](dragon-claw/borrowed.json)，`models:build` 会把两者一起写进 [sculpts.generated.json](../src/web/minigames/dragon-claw/sculpts.generated.json)。改动英雄塔防的模型后，两个游戏都要看一遍。[kit.ts](../src/web/minigames/dragon-claw/kit.ts) 把多个模型拼成一座建筑，并按 `dye` 染成蓝方或红方的颜色。网格的相邻面共用顶点，平面法线在像素着色器里计算，要改顶点数据时先调用 `toNonIndexed()`。待机动作按模型名写在同一文件的 `IDLE` 里，也可以在部件上用 `idle` 指定。每座建筑的活动部件写在 [buildings.ts](../src/web/minigames/dragon-claw/buildings.ts) 的 `LIFE` 表里。[sprites.ts](../src/web/minigames/dragon-claw/sprites.ts) 给每种士兵拍五个朝向和四个姿势，另外三个朝向用镜像。升级后的两套外观写在 `VETERANS`，画面大小自动适配，换模型后不会被裁掉。

### 星爪军团

源文件按种族分成五个目录 [star-human](star-human/)、[star-swarm](star-swarm/)、[star-radiant](star-radiant/)、[star-dark](star-dark/)、[star-meteor](star-meteor/)，中立单位、资源点、布景和弹体在 [star-neutral](star-neutral/)。每个目录编译成一个 `<种族>.generated.json`，一局只下载出场的两族和中立目录。文件名就是种族数据里的 `id`，关节、配色、尺寸和看样子的工具 `scripts/star-claw-sheet.mjs` 见 [星爪军团模型约定](star-human/README.md)。士兵由 [sprites.ts](../src/web/minigames/star-claw/sprites.ts) 拍成贴图，巨型单位和观战镜头里的士兵由 [bodies.ts](../src/web/minigames/star-claw/bodies.ts) 直接画 3D 网格，两边用同一份模型。

星际保卫战的建筑、资源点和布景也读这几个 `<种族>.generated.json`，由 [kit.ts](../src/web/minigames/interstellar-defense/scene/kit.ts) 切成会转动、会掉落的小块。它的士兵由 [art](../src/web/minigames/interstellar-defense/art/) 里的代码生成，不用这里的模型。改动建筑或布景后，两款游戏都要看一遍。

### 王国守护

王国守护没有 Sculta 源文件，全部模型由 [art](../src/web/minigames/kingdom-guardian/art/) 里的代码生成：人物、坐骑和巨兽由 `smith.ts` 锻造，穿戴在 `wear.ts`，动作在 `moves.ts`；建筑、城墙、器械、草木和散落的兵器由 `mason.ts` 搭建。底层的 [forge.ts](../src/web/minigames/interstellar-defense/art/forge.ts) 和星际保卫战共用，改动后两款游戏都要看一遍。人物动作先烘焙成一张贴图，由显卡播放，所以改了动作不用另外生成文件，刷新页面就能看到。

### 萤谷小镇

源文件分两处：山谷里一开始就有的，加上海边的港口、沙滩和四神坛，都在 [firefly-glen](firefly-glen/)，关节、换色规则和尺寸见 [萤谷小镇模型约定](firefly-glen/README.md)。小镇长大后才出现的岛屿、装饰和客人在 [firefly-isles](firefly-isles/)，见 [岛屿、装饰和客人](firefly-isles/README.md)，编译成另一个文件单独下载，小镇还小时不用等它。[kit.ts](../src/web/minigames/firefly-glen/view/kit.ts) 把网格变成最终的几何体：切开过长的面、平滑边角，再按周围的遮挡算出屋檐下和墙角的暗处，整座山谷不用一张贴图。材质由粗糙度的末尾两位决定。房子和人物按固定的几种颜色重新上色，所以三种小屋和一个人形就能组成各不相同的邻居。

## 本次场景检查与设计取舍

| 场景 | 新模型与保留项 |
| --- | --- |
| 大厅、课堂和网格 | `sprout`、`battery`、`reactor`、`lamp`。保留战损切换、手势、呼吸灯、导航热区与低性能设备的原有替代画面。 |
| 课程仪器、算法演示、机器人对抗 | 沿用教学台图形、读数、路径、命中区域和敌我配色。用到共享角色及设备的场景随之更新。电子元件、像素阵列和排序卡片与教学数值逐项对应，保留其参数化生成。 |
| 普通推箱子、Boxoban、增强仓库 | `cargo`、`bulkhead`、`paver`、`scanner`、`interlock`。保留货位、叉号、问号、花色、红蓝图案和停妥标记。闸门收起后仍显示花色。冰面、轨道、传送灯、箭头等继续根据关卡实时绘制。 |
| 横版与竖版跑酷 | `freight`、`rotor` 和共享芽芽、电池。固定跑道碰撞范围，保留跳跃、滑行和换道轮廓。 |
| 两条飞行路线 | `lighthouse`、`quarry`、`orbital` 分别对应海岸、峡谷、轨道。保留与 2D 视图共用的机体外形与危险区域提示。 |
| 塔防和机潮 | `core`、`hoverbot`，塔防另有 `cadet`、`crawler`。保留状态光、受击、双旋翼反转和区域提示。 |
| 烽火守望 | `beacon`、`rift`、`guard`、`vanguard`、`emberkin`、`frostmoth`、`queen`、`quake`、`rocket`、`eagle`。烬角骷髅与霜灯蛾分别使用骷髅与蝙蝠的战斗参数。巨人有独立冠饰，蛛后复用八足步态。 |

## 提交前验证

```sh
npm run models:build
npm run models:check
node --import tsx --test tests/sculta.test.ts tests/enhanced-warehouse-models.test.ts tests/robot-activity.test.ts tests/hero-towers.test.ts tests/horde-rush.test.ts tests/dragon-claw.test.ts tests/star-claw.test.ts tests/star-claw-looks.test.ts tests/firefly-glen.test.ts
npm run test:browser -- cinderwatch-models.browser enhanced-warehouse-walk.browser challenge-scenery.browser
node scripts/test-cinderwatch.mjs
npm run build
npm run build:standalone
```

浏览器测试使用仓库的 Playwright 配置。如仅安装了 Chrome，可在 PowerShell 先执行 `$env:PLAYWRIGHT_CHANNEL='chrome'` 用于 Cinderwatch 回放。快速抽查可在脚本最后加 `1 2 3 7 24 46 49 50`。最终检查保持原始关卡编号、地图、种子和参考策略。运行 [tests/sculta.test.ts](../tests/sculta.test.ts) 会再次核对生成文件，同时检查法线、货箱边界和选格。
