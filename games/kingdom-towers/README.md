# 王国塔防 · 众塔长明

![高塔与炮火下的城堡](cover.webp)

用 Babylon.js 重新做的英雄塔防。规则、80 个关卡、英雄、塔和操作界面沿用[英雄塔防](../hero-towers/README.md)，战场上能看到的一切都换成了新的：地形、天气、塔、士兵、敌人、首领、招式和它们的动作。

## 试玩

在仓库根目录运行 `npm run dev`，打开小游戏大厅的「动作」或「完整游戏」，选择王国塔防。也可以直接进入 `/#minigames/kingdom-towers/1`，或打开完整页面 `/games/kingdom-towers/index.html`。

要一份能带走的单文件，运行 `npm run build:kingdom-towers`，双击生成的 `release/kingdom-towers/index.html` 就能离线玩。浏览器须支持 WebGL 2，请用 Chrome。

玩法、按键、存档规则和难度见[英雄塔防的说明](../hero-towers/README.md#玩法)。两个游戏的进度、奖励和存档各记各的，互不影响。

## 首页

首页没有画，是一场正在打的仗：高塔不停开火，敌军一排排被掀上天，镜头绕着战场慢慢走。点「故事模式」等按钮不用等它打完。系统开了「减少动态效果」，或者浏览器没有 WebGL 时，改用一张实景截图。

## 在战场上能看懂什么

状态画在人和塔的身上，不靠头顶的一排图标。同一个人身上可以叠好几种，各占各的位置：冰霜和藤蔓在脚下，火和毒在身上，星星和记号在头顶。

### 塔遇到的事

![八座塔，八种状态](art/states.webp)

上排从左到右：冰封、封印、碎石掩埋、施咒停摆。下排：声音被压住、被雾遮住、收到战令、正在施工。

| 塔怎么了 | 看得到什么 | 怎么办 |
| --- | --- | --- |
| 被冰封 | 冰晶顺着塔身长上去，屋檐挂冰柱，塔手冻成蓝色不动 | 反复点它，每点一下崩掉几根冰晶 |
| 被贴封印 | 铁链一圈圈缠住塔身，正面挂一把会睁眼的锁，地上爬着符文 | 付金币解除 |
| 被碎石掩埋 | 巨石靠在塔基上，还剩几下就剩几块 | 反复点它清走 |
| 被施咒停摆 | 紫烟和符圈，塔手抱着头发晕，塔身颜色发暗 | 等它过去，或打断施法的敌人 |
| 被压住声音 | 整座塔罩在一个灰罩子里，音符往下掉 | 开火变慢，先打掉施法者 |
| 被雾遮住 | 塔顶绕着一圈灰雾 | 射程变短，换近处的塔补上 |
| 收到战令 | 塔顶升起小旗，接缝冒热气，塔手欢呼着加快装填 | 这几秒里开火更快 |
| 正在施工 | 脚手架一层层搭起来，落灰，敲打出火星 | 建好后才开火 |
| 升级、专精 | 塔变高变宽，换上新的屋顶、武器和旗帜，专精练得越深，装饰越多 | |

### 人遇到的事

- **灼烧、中毒、冻伤**：火苗舔着身体；冒泡滴落；从脚往上结霜。每秒伤害越高，火烧得越旺、毒滴得越密；减速越狠，冰结得越高。
- **定身**：藤蔓、铁链、蛛网或流沙缠在脚下，看得出是谁干的。
- **眩晕**：头顶转星星，身体摇晃。破甲后甲片掉落，被标记的人身上有准星。
- **加速、狂暴、护盾、治疗**：身后的风痕、身上的火星和红光、护体的光壳、往上飘的十字。
- **中箭**：箭会插在身上几秒，跟着人一起跑。
- **倒下**：马上变灰，怎么倒看是谁打的。被炮弹掀飞，被箭射得仰倒，骷髅散架，冰冻的碎成冰块，烧死的化成灰。原地留一处贴着地面的残迹，几秒后沉下去。

### 招式

劈砍有刀光和火星，重击会震出裂纹和石块，九位英雄和十八种塔的每条专精各有自己的弹道、命中和残留。首领蓄力时地上先画出真实的落点，再出招。

系统开了「减少动态效果」时，震屏、闪光和拖尾会关掉或减弱。

## 画质

默认按显卡自动选一档画质，决定草木、特效和分辨率；打起来帧数跟不上，会再把分辨率降下来。

想自己选，点主菜单右上角的画质按钮，从「省电」「标准」「精细」「极致」里挑一档。首页马上换新画质，战场从下一次出征起生效。自动最高选到「精细」，独立显卡可以试试「极致」：草更密，火花和碎片更多，边缘更干净。

浏览器没有开硬件加速时，一秒只有几帧，也不显示画质按钮，请先在 Chrome 设置里打开「使用图形加速功能」。

地址后加 `?quality=0` 到 `?quality=3` 可以固定一档，优先于上面的选择，方便对比。

## 配乐

七首曲子跟着战局走：

| 曲子 | 什么时候响 |
| --- | --- |
| 晨钟与白鹿 | 标题页、成就殿、首领图鉴、存档页、序章和终章 |
| 羊皮纸上的群山 | 大地图、无尽设置、第一波之前的布防、战斗结算 |
| 橡木门外 | 第 1–56 关和无尽模式，从开战到第一个首领 |
| 石垒上的长影 | 首领倒下以后的路上，第 57 关起也是开场 |
| 外城的第七面旗 | 第 21 关起的后段 |
| 铁冠出阵 | 从首领波的号角到首领倒下 |
| 王冠下的最后一座桥 | 最后一波。无尽模式没有最后一波，它在后段轮流出现 |

支线按它所在的关卡算。战斗暂停时音量降低。切到别的标签页就停，回来从原处接着放。想关掉，点主菜单右上角或暂停卡片上的音符按钮，浏览器会记住。

网站版用到哪首才下载哪首，每首 1–2 MB，关着配乐就不下载。离线单文件把七首都装在里面，约 25 MB。

配乐由 AI 生成（Mureka），来源和编号见 [music/CREDITS.md](music/CREDITS.md)。

## 源码

规则都在 [hero-towers](../../src/web/minigames/hero-towers/) 目录，两个游戏共用，改动前先跑 `tests/hero-towers*.test.ts`。王国塔防自己的代码在 [src/web/minigames/kingdom-towers](../../src/web/minigames/kingdom-towers/)：

| 目录 | 内容 |
| --- | --- |
| [scene](../../src/web/minigames/kingdom-towers/scene/) | 画面底层：光照与天气、地面与水、草木、骨骼动画、粒子、光带、地面印记、镜头 |
| [kingdom-kit](../../src/web/minigames/kingdom-kit/) | 和王国守护共用的绘制底座：光照、火花、光迹、舞台和造型工具。从星际保卫战分出来，那边怎么改都不影响这里 |
| [art](../../src/web/minigames/kingdom-towers/art/) | 所有模型和动作，都用代码写成。[families.ts](../../src/web/minigames/kingdom-towers/art/families.ts) 是总名单，每种模型有远、中、近三档细节 |
| [battle](../../src/web/minigames/kingdom-towers/battle/) | 把规则引擎的状态画出来：塔、敌人、守军、弹道、招式、状态、残迹、首领对决和本图新意 |
| [showroom](../../src/web/minigames/kingdom-towers/showroom/) | 首领图鉴、奖励试衣间和头像拍摄 |
| [title](../../src/web/minigames/kingdom-towers/title/) | 首页的实景战斗 |

页面外壳（大地图、成就殿、图鉴、存档）和英雄塔防是同一份，在 [games/hero-towers/Game.tsx](../hero-towers/Game.tsx)。两个版本不一样的部分列在 [edition.ts](../hero-towers/edition.ts)，由[王国塔防](edition.tsx)和[英雄塔防](../hero-towers/main.tsx)各自填上。画质按钮只有王国塔防有，在 [PictureButton.tsx](PictureButton.tsx)，选择由 [picture.ts](../../src/web/minigames/kingdom-towers/picture.ts) 保存。战斗界面 [BattleScreen.tsx](../../src/web/minigames/hero-towers/BattleScreen.tsx) 通过 [battleView.ts](../../src/web/minigames/hero-towers/battleView.ts) 的接口接上任意一种画面。

- 哪一刻放哪首、怎么换，写在 [score.ts](../../src/web/minigames/kingdom-towers/score.ts)；播放器是 [band.ts](../../src/web/minigames/kingdom-towers/band.ts)；[music.ts](music.ts) 把它们接到页面和战斗上。
- 循环从[曲库](../../music-library/README.md)的录音里剪出来。要换曲子、循环点或响度，改 `scripts/build-kingdom-towers-music.mjs` 里的表再运行它，需要带 libopus 的 ffmpeg。加 `check` 会量出每首的响度和接缝。
- 王国塔防的代码不能引入 `three`，否则单文件会多带一套 3D 引擎。`npm run build:kingdom-towers` 会检查。
- 改了英雄、敌人或奖励的外形后，运行 `node scripts/build-kingdom-towers-faces.mjs` 重拍头像。后面可以只写其中几项：`heroes rivals tricks troops rewards`，依次是英雄、克星、第 24 关起的新兵、前几章的老兵和奖励。
- 改首页构图后，运行 `node scripts/build-kingdom-towers-faces.mjs title`。它把横竖各 12 张候选和裁好的封面放进 `release/kingdom-towers/title/`，挑好后换掉 [art/still.webp](art/still.webp)、[art/still-tall.webp](art/still-tall.webp) 和 [cover.webp](cover.webp)。
