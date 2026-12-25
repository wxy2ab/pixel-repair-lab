---
name: eteru-vfx
description: "搜索、预览、定制和导出 SunneV 的 Eteru-ThreeJS-VFX 预设，接入 Three.js WebGL 2 场景。适用于 Eteru 特效库、按编号或关键词选法术、传送门、护盾、天气等程序化特效，以及 Eteru Studio 或 MCP 工作流。Use for Eteru preset search, Three.js module export and integration."
---

# Eteru Three.js VFX

随技能附带 [SunneV / Eteru-ThreeJS-VFX](https://github.com/SunneV/Eteru-ThreeJS-VFX/tree/a97ab4e24a1271d50e88bcffe0e766b4805c3331) 2026.12.24 版的 5,016 个公开预设和按需导出模板。搜索、查看和导出只需 Node.js 20+，可以离线运行。无需启动编辑器、配置 MCP 或安装 npm 包。

## 选特效

只需推荐时，给出编号、名称、播放方式、时长和匹配理由。需要实际接入时，先查目标项目使用的 Three.js、渲染器、坐标系、游戏时钟和现有特效层。保留项目的特效约定和已有游戏逻辑。

以下 `<skill>` 指本文件所在的绝对目录。从目标项目根目录运行，按任务替换示例中的关键词、编号和文件名。

```sh
node "<skill>/scripts/eteru.mjs" search "闪电" --mode once --limit 6
node "<skill>/scripts/eteru.mjs" search "frost nova"
node "<skill>/scripts/eteru.mjs" show 4767
```

搜索匹配中文描述、英文名、标签和类型，多个词须全部命中。可按 `once`、`loop`、`still` 筛选。长句无结果时提取一两个要点，尝试 `portal`、`barrier`、`heal`、`shockwave` 等上游术语。`show` 和 `export` 接受编号、`fx:4767` 或查询到的稳定键。用 `show` 核对配色、时长和描述。其在线链接打开上游当前版本，可能与快照有差异。

## 导出与接入

```sh
node "<skill>/scripts/eteru.mjs" export 4767 src/fx/eteru/tide.mjs --seed 42 --style stylized
node "<skill>/scripts/preview.mjs" src/fx/eteru/tide.mjs previews/tide.png
```

- 省略参数时保留预设。可指定 `--style cinematic|natural|stylized|ink|cartoon|toon`、`--seed 0..4294967295`、`--seconds 0.1..120`。用 `--colors "#16305c,#22b8e6,#efffff"` 依次设置暗部、主体和高光。部分效果有独立配色或固定动作，换色、换种子后要看实图。
- 输出路径在当前项目内，文件名用英文、数字、连字符或下划线。导出单个预设的 `.mjs`、同名编辑器项目 `.json`、常用接口声明 `.d.mts` 和同目录共用的 `ETERU-NOTICES.txt`。相同文件跳过，内容冲突时整组停止。试不同参数时换文件名。发布时保留声明与授权。
- 预览需项目中有 `three`、`playwright` 和可用的 Chromium、Chrome 或 Edge。只对可信的自包含导出运行。查看三帧 PNG、控制台错误、非背景像素和释放后资源数。固定视角可能错过远处的弹道，按实际机位复验。
- 接入时读 [播放与验证](references/integration.md)。上游基于 Three.js r187，复用项目提供的 `three`，在目标版本验证。按触发后的累计秒数调用 `fx.update`，退出或到期调用 `fx.dispose()`。
- 需要多层编排、编辑器联动、动图或跨引擎图集时，读 [Studio 与 MCP](references/studio.md)。技能没有捆绑编辑器、游戏、字体或录音。

## 来源与维护

快照保留上游 [Apache-2.0 许可](assets/LICENSE)、[NOTICE](assets/NOTICE) 及 [Three.js](assets/three.LICENSE.txt)、[NixieFX](assets/nixie-fx.LICENSE.txt)、[Watercolor Plants](assets/watercolor-plants.LICENSE.txt) 的声明。两个 Brotli 压缩的 JSON 文件分别保存预设及其风格差异、按渲染种类去重的上游模块源码。导出时按原顺序拼回源码并填入设置。

仅重建快照时，在锁定提交的干净源码中准备 `three@0.187.0` 和 `esbuild@0.28.2`，使用 LF 行尾，运行 `node "<skill>/scripts/build.mjs" "<Eteru 源码目录>"`。它会校对提交、预设数和上游模块输出，然后更新本技能的素材。一般使用无需重建。
