---
name: gamefactory-real2sim
description: "GameFactory Real2Sim，从参考视频构建可编辑的 Three.js 场景，处理深度和点云，回放镜头、渲染并逐帧对照。"
license: Apache-2.0
---

> [本地运行环境与来源](../gamefactory/SOURCE.md) · [上游原文](https://github.com/OpenDCAI/GameFactory-3A/blob/a2eb3cc465876e9669945d22fee979a9aadac293/agent_skills/extensions/real2sim/SKILL.md)
> 文中的仓库根目录和 `<REPO_PATH>` 均指 GameFactory-3A。用相邻目录的 [run.ps1](../gamefactory/run.ps1) 代替示例中的 python，输入和输出路径用绝对路径。

# Real2Sim

Turn a reference video into an editable scene and rendered reconstruction.
Install dependencies using the [extension README](https://github.com/OpenDCAI/GameFactory-3A/blob/a2eb3cc465876e9669945d22fee979a9aadac293/extensions/real2sim/README.md).
Run repo-relative commands from the repository root.

| Method | Spatial evidence | Engine |
|---|---|---|
| `procedural` | Video observations and measurements | Three.js |
| `depth-assisted` | Depth and camera predictions | Three.js |
| `multiview-assisted` | Cross-view geometry and camera predictions | Three.js |

Follow the requested method. Predictions support the agent's construction:
retain useful surfaces, replace regions or rebuild all geometry from their
measurements. Record what informed layout, scale, support and camera decisions;
distinguish predicted surfaces, authored geometry and inferred completion.

## Workflow

1. Prepare a new workspace with `run.py prepare`; read `AGENT_TASK.md` and
   `task.json`. Inspect the video and sample more frames as needed to establish
   shots, camera movement, structure, subjects, actions and effects.
2. For assisted methods, use `predict.py` or a source-hash-matched cache.
   Check preprocessing, camera conventions, confidence and alignment before
   using the [spatial evidence](references/spatial-construction.md).
3. Author the scene and full camera trajectory, then objects,
   [appearance](references/appearance.md), lighting and effects. For animated
   subjects, follow [characters and motion](references/characters-motion.md),
   which connects to the repository's motion and rigging tools.
4. Snapshot, render and inspect matched source/result frames. Fix geometry,
   framing, occlusion and action timing; complete missing surfaces rather than
   hiding them by reducing the requested camera movement.
5. Capture the full sequence, finalize file consistency, encode and compare.
   Inspect decoded output, including times not used for revisions. Deliver
   editable sources/assets, the result video and a synchronized comparison.

## Tools and scene interface

See [tools.md](references/tools.md) for commands, key functions and evidence
formats. Copyable tasks are in
[EXAMPLES/prompts/real2sim](https://github.com/OpenDCAI/GameFactory-3A/tree/a2eb3cc465876e9669945d22fee979a9aadac293/EXAMPLES/prompts/real2sim).

Export `createScene()` from `scene/scene.js`, returning `{scene, camera, update(t)}`
and optionally `configureRenderer(renderer)` and `prepareRender(renderer)`.
Import Three.js from `./vendor/three.module.js`. Set complete animated state from
absolute seconds so repeated and out-of-order seeks produce the same frame.

Use fresh capture/snapshot labels. Runtime checks establish loading, seek and
file consistency; compare actual output with the source to assess fidelity.
Register external assets with their license, coordinates, scale and companion
files. Keep projected source colour distinct from independent materials.

Keep API credentials and records in the agent client. For GPU prediction use
one idle UUID, verify one visible device and run models sequentially. Keep
diagnostics in the workspace; after verified encoding remove bulk PNG sequences
while retaining code, videos, provenance and representative evidence.
