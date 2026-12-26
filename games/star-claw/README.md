# 星爪军团 · 独立版

![首页背后正在打的「最初的灯」](screens/title.jpg)

`npm run build:star-claw` 生成 `release/star-claw/index.html`，单个文件，可离线打开。网站从「完整游戏」进入同一份源码，地址是 `/games/star-claw/index.html`。原来的小游戏仍在 `/#minigames/star-claw`，两边的战役星数互通。

## 玩什么

| 入口 | 内容 |
| --- | --- |
| 五族战役 | 55 关的星图。点星球看战前简报，打赢得一到三颗星，星数和用时与小游戏共用 |
| 星际远征 | 选种族和五档难度之一，沿分岔航线走 8 到 13 站。核心的损伤带到下一站，打赢一场从三件强化里挑一件，终点有一场特殊决战。一次远征有自己的种子、进度和总结，途中可以随时离开 |
| 自由对战 | 自选双方种族、六张地图、布局、种子、难度、打法、天象、开局资源、资源点和恒星风暴。改过规则的局不计最快纪录 |
| AI 观战 | 看两个 AI 对打，六种镜头。另有五族联赛和八强杯赛。都不计入玩家战绩 |
| 军团图鉴 | 188 个条目的 3D 模型、动作、弹道和真实数值，可以两两对比 |
| 成就档案 | 十二类勋章。奖励只改外观 |

战斗中的按键：`空格` 暂停、`B` 建造、`1`–`4` 战术、`Z` 绝境反击、`G` 全部托管、`F` 倍速、`V` 切视角、`O` 飞行观察。首页点「欣赏战斗」可以只看画面，按 `Esc` 恢复菜单。

手机和平板上，单指拖动战场，双指缩放，自由视角里双指还能转动方向。点战场空地关掉面板，按住战术拖到战场上可以自己选落点。按住按钮不放，会弹出它的说明。系统的返回手势一次退一步，在战斗里打开暂停菜单，不会直接退出游戏。战斗和观战进行时屏幕保持常亮，暂停后照常熄屏。

## 实机画面

都是从离线文件里直接截的，没有修图。

| 页面 | 画面 | 怎么来的 |
| --- | --- | --- |
| 首页 | [光辉星族的阵线](screens/title.jpg) · [两军全景](screens/title-field.jpg) · [雷暴冰原](screens/title-ice.jpg) · [手机竖屏](screens/title-phone.jpg) | 打开首页后等到相应的秒数 |
| 战役 | [星图](screens/star-map.jpg) · [任务简报](screens/brief.jpg) · [手机星图](screens/phone-map.jpg) | 72 颗星是为拍摄预置的进度 |
| 战斗 | [指挥视角](screens/battle-command.jpg) · [前线](screens/battle-front.jpg) · [恒星风暴](screens/battle-radiant.jpg) · [手机竖屏](screens/phone-battle.jpg) · [手机横屏](screens/phone-wide.jpg) | 第 24、35 关由 AI 托管打到三分多钟，存档后导入 |
| 结算 | [战报](screens/report.jpg) | 第 35 关那份存档由 AI 托管打赢 |
| 远征 | [航图与途中事件](screens/expedition-map.jpg) · [三选一强化](screens/expedition-boost.jpg) · [抵达终点](screens/expedition-ending.jpg) | 光辉星族近航，种子 31，AI 托管走完 8 站 |
| 图鉴 | [擎天机甲开火](screens/codex.jpg) | |
| 观战 | [精彩镜头](screens/watch.jpg) · [八强杯赛](screens/cup.jpg) | 杯赛由 AI 逐场打完 |
| 成就 | [勋章](screens/honours.jpg) | 上面那趟远征挣来的 |

## 结构

战斗引擎、AI、模型、特效和规则都在 `src/web/minigames/star-claw/`，小游戏和独立版共用。这里只有外壳：

| 文件 | 内容 |
| --- | --- |
| `main.tsx`、`route.ts` | 页面切换。每个页面收到 `PageProps`（`locale`、`go`、`back`、`start`、`load`） |
| `wayback.ts` | 返回手势和浏览器的后退键。页面离首页几步，历史里就有几条记录 |
| `ui.tsx`、`theme.css`、`Title.tsx` | 通用控件、配色变量和标题字形，样式前缀 `sl-`。`useTurns` 在手机转向后把选中的项目滚回视野 |
| `Home.tsx`、`showreel.ts`、`director.ts`、`scenes/` | 首页。`showreel` 从快照接着打真实战局，`director` 自动运镜 |
| `war.ts` | `Order`（打什么）、`planOf`（换算成引擎配置）、`Front`（一局战斗、双方 AI 和记录员） |
| `Arena.tsx`、`Saves.tsx`、`unfinished.ts` | 用 `Match` 的 `link` 接上战斗界面、暂停菜单和自动存档。存档列表与「接着打」 |
| `chronicle.ts`、`Review.tsx`、`Chart.tsx` | 记录战斗、生成战报、画走势 |
| `afterwards.ts` | 一局结束后的唯一结算处。其他模块用 `attend(witness)` 登记 |
| `store.ts` | `part(name, blank)` 存小数据（localStorage，带版本前缀），战局和战报存 IndexedDB，另有校验、导出和导入 |
| `options.ts` | 语言、画质、声音、动态，另有判断横排还是竖排的 `sideways()` |
| `Campaign.tsx`、`Brief.tsx`、`campaign/` | 星图、简报、55 段剧情和篇章终章 |
| `Expedition.tsx`、`expedition/` | 远征的路线、事件、增益、对手和进度。三种精锐编队的出兵配比在 `foes.ts` 的 `FORMATIONS`，不要并进共用的 `DOCTRINES`，关卡和自由对战会从那张表里抽打法 |
| `Watch.tsx`、`watch/` | 观战、镜头、联赛和杯赛 |
| `Codex.tsx`、`codex/` | 图鉴条目、3D 展台和收集进度 |
| `Honours.tsx`、`honours/`、`laurels.ts`、`regalia.ts` | 成就判定、奖励和战场装扮 |

战役星数、最快纪录和偏好仍写在 `pixel-repair-lab:star-claw`，与小游戏共用。独立版的其余数据都在 `star-claw:standalone:v1:` 下。

## 画面规则

改动镜头、弹道或模型大小后，留意这几条：

- 首页和观战的「精彩」镜头前若有部队挡路，镜头会抬高，让近处的兵最多遮住画面宽度的三分之一（`director.ts` 的 `throng`）。`tests/star-claw-standalone.test.ts` 会把首页四幕完整跑一遍，主体被挡的时间超过 12% 就算失败。
- 近景视角里，贴着镜头经过的单位会淡出，光束、弹头和爆点按十来米外的大小画。这两项由 `render.ts` 的 `soar` 打开，`alight` 关掉，小游戏的近景视角也一样。
- 光晕叠加有上限（`bloom.ts` 的 `HAZE`），几千发弹药同屏时不会一片惨白。
- 「减弱动态效果」会关掉所有动画，`animationend` 也就不会来。会自己消失的东西由时钟收走，战场上飘起的奖励数字就是这样；飞行观察时它们和其他标记一起隐藏。

## 慢机器

手机的处理器比电脑慢几倍，几千兵同场时先撑不住的往往是它。这几条都在 `src/web/minigames/star-claw/`，小游戏也用：

- 一帧里算不完该打的步数时，战斗慢下来，画面继续动（`StarClaw.tsx` 主循环里的 `work`）。观战页在 `watch/theatre.ts` 有自己的一份。
- 持续掉帧时，`render.ts` 的 `relax` 逐级减少特效和地面细节。只有显卡是瓶颈才降清晰度，处理器忙不过来时降了也不会更快。
- 灯光要同时放在普通图层和发光图层。少了这一步，three.js 每帧要把受光材质的着色器重查两遍（`bloom.ts` 的 `draw`）。
- 所有模型都由 `kit.ts` 的 `Kit.build` 拼成网格，它占开战和读档时间的大头。合并顶点用整数查表，换回字符串键会慢将近五倍。

量的时候用 Chrome 开发者协议的 `Emulation.setCPUThrottlingRate` 把处理器放慢 4 倍和 6 倍，存档取后期的关卡。

## 屏幕与触控

菜单页面按窗口大小排版，宽大于高且至少 460 像素宽时横排，其余竖排。CSS 里的写法是 `(min-aspect-ratio: 1001/1000) and (min-width: 460px)`，脚本里用 `sideways()`，两处要一起改。

战斗界面按 `.star-claw` 自己的大小排版（容器查询，写在 `star-claw.css`），小游戏和独立版共用：

| 窗口 | 排法 |
| --- | --- |
| 高 520 以内且宽 440 以上，或高 360 以内 | 横放的手机和上下分屏。晶矿、建造和战术竖排在左边 |
| 除此之外，宽 439 以内，或宽 620 以内且高 521 以上 | 竖放的手机。晶矿、建造和战术在底部 |
| 上一行里高 620 以内的 | 建造菜单盖住比分，让出战场 |
| 其他 | 平板和桌面 |

改动界面时留意这几条：

- 战术、建造和视角按钮不能互相遮挡，也不能伸出窗口。`tests/star-claw-full.browser.spec.ts` 用 17 种窗口大小试，从 280×653 的折叠外屏、371×280 的分屏到 2560×1080 的宽屏，建造菜单开着和关着各一遍。
- 选好建筑等待摆放时，`render.ts` 的 `seek` 会移动镜头，必要时拉近或拉远，让基地从面板下面露出来。
- 「看整张星图」在任何窗口里都要装下整张图，六个战役都有名字。转屏或拉窗口时，星球在屏幕上的大小不变（`campaign/sight.ts`）。
- 英文比中文长得多。窄窗口里让它换行，或收起旁边的图标。加了文字就把两种语言都看一遍。
- 带 `title` 的元素按住 0.42 秒就弹出说明（`hold.ts`），新按钮写好 `title` 就行。
- 刘海和系统手势条用 `env(safe-area-inset-*)` 让开。
- 常亮由 `awake.ts` 负责。https 和离线文件里用浏览器的亮屏锁，局域网的 http 页面拿不到锁，改放一段看不见的画面。
- 页面不能比窗口宽。手机上的 Chrome 遇到更宽的内容会把整页缩小。最窄按折叠手机的外屏算，280 像素，规则写在 `@media (max-width: 319px)` 里。
- 菜单可以双指放大，方便看小字。换页时 `whole.ts` 把页面恢复原大小。战斗、观战和星图里双指归镜头管，放大着进去就缩不回来了。
- 手指点过的按钮会一直算作悬停。开关类按钮的悬停样式写进 `@media (hover: hover)`，不然关掉以后看着还像选中。
- 手机可能在后台收走显卡，回来时发 `webglcontextrestored`。只画一次就留在显卡里的画面都要重画：战斗的地表和士兵在 `render.ts`，星图在 `campaign/scenery.ts`，图鉴在 `Codex.tsx`。旗帜和徽记存成像素（`honours/ornaments.ts` 的 `kept`），因为普通画布这时也会变空白。

## 存档

战役、自由对战和远征各有一个自动存档，另有四个手动格。没打完的战役关和自由对战，在简报页和配置页会出现「接着打」。

- 读出来只看一眼的存档不会顶掉自动存档，接着打才会。会顶掉另一局时先提示。
- 分出胜负的那一步就结算并记录，胜利画面没放完就离开也不丢成绩。
- 早先航程留下的战局仍能打，但不自动保存，也不计入现在的远征。
- 设备存不下时会直说，并请玩家打完再走。

快照保存引擎的完整状态，包括随机数、飞行中的弹药和双方 AI。读档后的每一步与没存过档完全一致，见 `tests/star-claw-snapshot.test.ts`。兵种、武器或快照结构变动后，旧战局会标为「来自其他版本」，首页场景要用 `node --import tsx scripts/star-claw-scenes.mjs` 重新生成。

## 测试

```bash
node --import tsx --test "tests/star-claw*.test.ts"
npm run test:browser -- tests/star-claw
npm run build:star-claw
```

`tests/star-claw-full.browser.spec.ts` 走完大厅入口、存档续战、星图开战、远征、观战和手机页面。改动战斗引擎后，还要按 [MINIGAMES.md](../../MINIGAMES.md) 的「星爪军团的关卡与平衡」重测平衡。

改动远征的强化、对手或航线后，用 `scripts/star-claw-expedition.ts` 让 AI 替身走几趟：

```bash
node --import tsx scripts/star-claw-expedition.ts runs 2 middling 4
```

三个参数依次是难度（0 到 4）、替身水平（`novice`、`middling`、`sharp`）和趟数。脚本开头还写了单项强化的测法。胜率只来自替身，没有真人数据。

## 进度与缺口

2026-12-26：首页、战役、自由对战、远征、观战、图鉴、成就、存档、复盘和设置都已完成，自动测试和离线实机检查通过。触控、返回手势、转屏和各种窗口大小在这一天逐页核对过，中英文都看了。继续迭代前要知道的事：

- 没有真人玩过。远征难度只用 AI 替身量过，`遮天机群` 和 `雷云伏击` 对没有强化的替身几乎必输，要靠途中攒下的强化。
- 音量是按输出电平调的，没有人听过。首页的战斗声比正式战斗低一半。
- 只针对 Chrome 开发和测试。触控、返回手势、刘海和常亮都在模拟的手机上试过，没有用真手机和弱显卡试过。
- 战斗中按浏览器的后退键，第一下会打开暂停菜单并存档。菜单打开后不碰页面又按一下，Chrome 就会直接离开游戏，这是它防止网页拦住人的规则。战局已经存好，回来后点「继续游戏」就能接着打。Playwright 的 `page.goBack()` 不受这条规则限制，测不出这种情况。
- 帧率在一台 Mac 的 Chrome 上量过，用的是第 55 关约 3,700 兵同场的存档。读档约 1 秒，四种视角在桌面和模拟手机上都是 60 帧。
- 同一份存档，把处理器放慢后在模拟手机上量，读档后的头十秒是这样：

  | 处理器 | 读档 | 1 倍速 | 2 倍速 | 3 倍速 |
  | --- | --- | --- | --- | --- |
  | 慢 4 倍 | 2.5 秒 | 55 帧 | 34 帧 | 20 帧，战斗 2.5 倍快 |
  | 慢 6 倍 | 4 秒多 | 24 帧 | 13 帧，战斗只有 1.4 倍快 | 14 帧，战斗只有 1.4 倍快 |

- 首页换一场战斗时会在黑场里停顿半秒到一秒，用来准备下一场的模型和着色器。
- 图鉴里的「纸面对比」只算伤害、护甲和血量，不算射程、速度和溅射，页面上也这样写明。
