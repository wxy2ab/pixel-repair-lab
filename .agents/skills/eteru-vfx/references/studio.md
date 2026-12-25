# 编辑器与可选 MCP

内置命令覆盖公开预设的查找、调参、单个 Three.js 模块和项目 JSON。遇到复杂编排或其他格式时使用 [Studio](https://sunnev.github.io/Eteru-ThreeJS-VFX/) 或已配置的上游服务。

## 编辑器

打开 `show` 给出的链接查看原始预设和默认种子。使用 **Load JSON project** 加载导出的 JSON 才能带入自定义参数。用时间线确定命中帧，检查机位、背景、透明度与循环接缝。保存可再编辑的项目及用户指定的交付物。模块保留实时 3D，图集会固定视角。来自其他版本的编号和预设可能有差异。

## 上游 MCP

若已有可用工具，先查看实际工具列表与参数定义。需要本地服务时，在已准备好的可信上游源码根目录按 [官方 MCP 文档](https://github.com/SunneV/Eteru-ThreeJS-VFX/blob/a97ab4e24a1271d50e88bcffe0e766b4805c3331/docs/MCP.md) 使用 Node.js 20+ 和 `npm ci`。stdio 的命令是 `node`，参数是上游 `mcp/server.mjs` 的绝对路径。默认工作区在上游的 `.vfx-workspace/`，可设置 `VFX_WORKSPACE`。预览和烘焙还需 Node.js 22+ 与 Chrome 或 Edge，可用 `VFX_BROWSER` 指向浏览器。按任务选用，无需为单次导出改写全局配置。

1. 用 `vfx_search` 找候选，`vfx_get` 读取如 `{"ref":"fx:4767","settings":true}` 的文档。用 `vfx_schema` 确认字段。
2. 用 `vfx_edit` 的 `patch` 和新 `save_as` 写入草稿，修改颜色用 `palette`。多层效果可用 `vfx_compose`。等待写入成功后，后续引用 `draft:<slug>`。用 `vfx_validate` 检查文档，`vfx_preview` 抽帧。
3. 用 `vfx_engines` 核对目标，通过 `vfx_export` 指定 `ref`、`target` 和独立 `folder`。检查返回的文件路径和错误。模块与工程使用 `threejs-module`、`json-project`。带透明度的单帧可用 `png-alpha`，多帧可用 `spritesheet`、`gif`。Unity、Godot、Unreal 等图集需要渲染器。WebM 在浏览器编辑器中录制。

仅在用户希望操作当前编辑项目时使用 Live。让本地 `npm run dev` 与 MCP 使用同一工作区，使用本地地址加 `?live=1` 并在编辑器内启用 **Share project**。先用 `vfx_editor` 确认项目和 revision，再按服务端要求更新 `editor:active`。静态托管页面不提供此联动。
