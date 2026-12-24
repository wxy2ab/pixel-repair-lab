# 英雄塔防：需要在其他机器上修复的素材

这些问题出在插画和音乐文件本身，改代码解决不了。做好的文件按下面的文件名放进 [art](art) 目录就会生效，不用改代码。新增的四个文件由 [art.ts](art.ts) 自动识别，没有时游戏沿用现在的画面和音乐。

| 优先级 | 文件 | 要做的事 | 现在的问题 |
| --- | --- | --- | --- |
| 高 | `keyart-portrait.webp` | 新画一张竖版主视觉 | 手机竖屏只能裁横版的中段，标题盖住女骑士的下巴，弓箭手被切掉一半 |
| 高 | `siege.mp3` | 加长并补上自然的尾音 | 只有 64 秒，后期一场战斗要重复十几遍。结尾没有尾音，音量还很满就断掉，现在靠程序交叠淡化遮掩 |
| 中 | `logo-en.webp` | 新做英文标题 | 英文版只有一行普通文字，和中文标题的金色立体字不是一个水准 |
| 中 | `keyart.webp` | 放大，构图不变 | 现有 1672×941，低于当初要求的 2048×1152。2K 屏上要放大 1.5 倍，Retina 屏上超过两倍，线条发虚 |
| 中 | `oath.mp3` | 补上自然的尾音 | 53 秒，结尾同样没有尾音 |
| 低 | `atlas.webp` | 放大，构图不变 | 现有 1536×1024，高分屏上山川细节偏软 |
| 可选 | `siege-late.mp3` | 新作一首后期战斗曲 | 80 关共用一首战斗曲 |
| 可选 | `finale.mp3` | 新作一首终局曲 | 关底首领出场时音乐没有变化 |

## 插画

### 1. `keyart-portrait.webp`（新增）

- 尺寸 1290×2796，WebP，质量 85 左右，不超过 900 KB，不透明。
- 宽高比不超过 2:3 的竖屏会用它，平板和电脑仍用横版。画面铺满屏幕，屏幕较矮时主要裁掉底部，左右可能各裁掉一成。
- 从上往下 0% 到 8% 放天空，右上角有四个圆按钮。8% 到 33% 放女骑士的脸和头发，眼睛落在 18% 到 24%，脸在中间 70% 的宽度里。35% 到 95% 压暗，不放人脸和亮光，标题和菜单在这里。
- 人物、盔甲、红围巾、太阳纹盾牌和蓝顶白塔要与横版一致。画面里不要出现文字和图标。

```text
Use case: illustration-story. Tall 9:19.5 portrait full bleed original video game title screen key art for phones, NO TEXT OR UI. Same world, same characters and same hand-painted cel shaded style as the attached landscape key art: confident ink shapes, richly colored edges, golden late afternoon rim light. UPPER THIRD: the adult female knight with fierce bright blue eyes and tousled golden hair streaming back, silver plate armor with gilded star accents, cobalt tabard, long scarlet scarf; her whole face, chin included, sits between 8% and 33% of the height, eyes at about 21%, inside the central 70% of the width, white blue-roofed castle towers with red pennants and a glowing sky behind her. MIDDLE AND LOWER TWO THIRDS: her armored body, the scarf and the top edge of her sapphire sun-star shield fade into deep indigo and teal shadow, smoke and a few tiny orange sparks, low contrast, no faces, no bright shapes, quiet and dark for a title and menu buttons. At the very bottom a faint distant battle glow. No lettering, no logo, no border. 1290x2796.
```

验收：把文件放进 `art/`，用 390×844 和 360×640 两种竖屏打开开始页，标题不碰到下巴，菜单文字清楚。

### 2. `keyart.webp`（替换）

- 尺寸 2560×1440 或 3200×1800，WebP，质量 82 左右，不超过 1.2 MB。
- 用超分辨率工具把现有文件放大两倍，再缩到目标尺寸，不要重新生成。人物位置变了，标题会压到脸上。
- 如果只能重画，用 [README](README.md) 里「开场插画」的提示词。女骑士的头部中心要落在宽 70%、高 31% 处，左侧 40% 保持暗而安静。

验收：和旧图叠在一起，人物轮廓对齐，睫毛、弓弦和城墙砖缝没有锯齿或油画状涂抹。

### 3. `logo-en.webp`（新增）

- 尺寸 2172×724，WebP，透明背景，紧贴字形裁切。它和中文标题占同一个位置，宽高比要保持 3:1 左右。
- 文字只有「HERO TOWERS」，一行，字形和装饰沿用 [logo.webp](art/logo.webp)。

```text
A finished spectacular English fantasy game logo alone on a truly transparent background, a sister piece to the attached Chinese logo. Typography reads EXACTLY "HERO TOWERS" in ONE SINGLE horizontal line, nothing else. Extremely bold, slightly rising, forward-slanting, chunky custom hand lettered capitals like an action fantasy game title, beveled brilliant warm creamy yellow at top down to saturated orange gold at bottom, glinting bright gold edges, heavy dimensional indigo navy extrusion with dark outline. Behind the lettering: pointy golden wing tips on both ends, a small symmetrical gold and blue shield with an eight-point gold star at bottom center, a little rich red flowing banner below the letters. Compact silhouette about 3:1, lettering fills 90 percent of the width. Super clean sharp cel-shaded vector style. No Chinese, no other text, no floating particles, no background. 2172x724.
```

验收：拼写正确，放在深蓝和亮黄两种底色上边缘都没有白边。切到英文后，开始页会用它代替文字标题。

### 4. `atlas.webp`（替换）

- 尺寸 3072×2048，WebP，质量 80 左右，不超过 2.5 MB。
- 只能放大现有文件，不能重新生成。20 座城堡按现有的山、湖和海岸摆放，地形挪动后城堡会落到海里。

验收：在 1920×1080 和 Retina 屏上打开大地图，每座城堡仍在原来的地形上。

## 音乐

现有音乐都是 48 kHz 立体声 MP3，约 190 kbps。新文件沿用这个格式，单个不超过 3.5 MB，离线版会把它们全部装进一个 HTML。

游戏循环播放时，会让一首曲子的最后 2.4 秒和它的开头 2.4 秒交叠淡化。因此：

- 开头不留静音，从弱起或轻的一拍进入，不要做淡入。
- 结尾落回主和弦，让鼓和铜管自然衰减至少 2.4 秒，不要在满音量处截断，衰减完也不要再留空白。
- 开头和结尾的调性、速度一致，直接首尾相接时听不出换段。

| 文件 | 时长 | 响度 | 内容 |
| --- | --- | --- | --- |
| `siege.mp3` 替换 | 120 到 180 秒 | −20 LUFS，真峰值不超过 −1 dBTP | 沿用现有旋律和编制，至少三个段落，中段收一次，避免一直很满。现有文件是 −23 LUFS，比菜单曲轻 4.5 LU |
| `oath.mp3` 替换 | 80 到 120 秒 | −18.5 LUFS，与现有文件一致 | 沿用现有旋律，只需加长并补尾音 |
| `siege-late.mp3` 新增 | 120 到 180 秒 | −20 LUFS | 第 41 到 80 关使用。同一主题的暗色变奏，低音弦乐、男声合唱和铁砧声，比前半程更紧 |
| `finale.mp3` 新增 | 60 到 90 秒 | −19 LUFS | 最后一波发兵时响起，会盖在 2.6 秒的号角之后。密集战鼓加铜管，速度比战斗曲快一成左右 |

```text
siege-late: Orchestral fantasy battle loop, darker second-half variation of the attached battle theme, same key and motif, 120 bpm, low string ostinato, male choir pads, war drums, anvil hits, sparse brass; three sections with one quieter breath in the middle; starts on a soft pickup without silence, ends on the tonic with drums and brass ringing out naturally for three seconds. Instrumental, no vocals with words.
finale: Orchestral last stand loop, same motif as the attached battle theme, 132 bpm, relentless taiko and snare, heroic brass, high string runs, full choir accents; starts at once at full energy, ends on the tonic with a natural three second ring out. Instrumental, no vocals with words.
```

验收：在游戏里打完两个循环，听不到断点和静音。首领号角和塔的音效仍能听清。

## 放好之后

```sh
npm run dev
```

打开 `/games/hero-towers/index.html`，切换中英文、横竖屏，各开一场第 1 关和第 41 关以后的战斗。确认后生成离线版：

```sh
npm run build:hero-towers
```

替换插画或音乐后，把实际使用的提示词更新到 [README](README.md) 的「视听素材」。
