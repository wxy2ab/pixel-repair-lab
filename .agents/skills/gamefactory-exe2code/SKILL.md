---
name: gamefactory-exe2code
description: "GameFactory Exe2Code，在自有或获授权的离线游戏样例中核对玩法规则、帧率或运动参数，独立实现并验证行为。"
license: Apache-2.0
---

> [本地运行环境与来源](../gamefactory/SOURCE.md) · [上游原文](https://github.com/OpenDCAI/GameFactory-3A/blob/a2eb3cc465876e9669945d22fee979a9aadac293/agent_skills/extensions/exe2code/SKILL.md)
> 文中的仓库根目录和 `<REPO_PATH>` 均指 GameFactory-3A。用相邻目录的 [run.ps1](../gamefactory/run.ps1) 代替示例中的 python，输入和输出路径用绝对路径。

# exe2code

`extensions/exe2code/` collects executable-to-code supplements: pinned analysis
tools, a reference procedure, and one runnable demo per engine. This skill is
the entry point. The module adds no rule and is never imported by the pipeline.

## Workflow

1. **Confirm authorization.** Analyze only software you own or are authorized to
   inspect. Never bypass DRM, licenses, authentication or anti-cheat.
2. **Inventory first.** Open the artifact and list its containers before
   decompiling. Confirm the packaged scripts match the source you plan to edit.
3. **Find the smallest owner.** Locate the one function, symbol or handler that
   implements the rule. Read the summary, then that function, then assembly only
   if needed.
4. **Separate evidence levels.** Keep observed bytes, derived rules, inferred
   intent and unknown coverage distinct, and bind each conclusion to the
   artifact digest and provider version.
5. **Probe when it runs.** Sample live state (for example with
   `probe_speed.mjs`) instead of inferring behavior from code shape.
6. **Re-implement independently.** Write the rule in this repository's code; do
   not copy the original's code, strings, art or data.
7. **Validate in the target engine.** A static reconstruction is not a play
   test. Record what ran, on which build, and what stayed unverified.

## Module map

| Path | Purpose | Entry points |
|---|---|---|
| [`assets/`](https://github.com/OpenDCAI/GameFactory-3A/blob/a2eb3cc465876e9669945d22fee979a9aadac293/extensions/exe2code/assets/README.md) | Pins and installs REA's Android/native backends. | `manifest.json`; `download.sh --list`, `--dry-run`, `--only`, `--check` |
| [`operators/rea_reference/`](https://github.com/OpenDCAI/GameFactory-3A/blob/a2eb3cc465876e9669945d22fee979a9aadac293/extensions/exe2code/operators/rea_reference/README.md) | Records the REA procedure and this branch's conclusions. | `README.md`, `NOTES.md` |
| [`engine_examples/`](https://github.com/OpenDCAI/GameFactory-3A/blob/a2eb3cc465876e9669945d22fee979a9aadac293/extensions/exe2code/engine_examples/README.md) | One runnable demo per engine. | See the engine table |

Prompt examples live at [`EXAMPLES/prompts/exe2code/`](https://github.com/OpenDCAI/GameFactory-3A/tree/a2eb3cc465876e9669945d22fee979a9aadac293/EXAMPLES/prompts/exe2code).

## Engines covered

| Target | Artifact | What it recovers | Demo |
|---|---|---|---|
| Godot 4 | Exported `.zip` / `.pck` | Script layout, input map, planar collision, vertical state | [`godot/`](https://github.com/OpenDCAI/GameFactory-3A/blob/a2eb3cc465876e9669945d22fee979a9aadac293/extensions/exe2code/engine_examples/godot/README.md) |
| Browser | Minified JS bundle | Update order, speed rule, event flow; CDP probe | [`browser/`](https://github.com/OpenDCAI/GameFactory-3A/blob/a2eb3cc465876e9669945d22fee979a9aadac293/extensions/exe2code/engine_examples/browser/README.md) |
| Native C/C++ | PE / ELF symbols | Angle and velocity tables, pattern dispatch, call chains | [`native_cpp/`](https://github.com/OpenDCAI/GameFactory-3A/blob/a2eb3cc465876e9669945d22fee979a9aadac293/extensions/exe2code/engine_examples/native_cpp/README.md) |
| Android | APK, DEX, JNI `.so` | Manifest, resources, JNI boundary, native audio chain | [`04-android-jni-audio.md`](https://github.com/OpenDCAI/GameFactory-3A/blob/a2eb3cc465876e9669945d22fee979a9aadac293/EXAMPLES/prompts/exe2code/04-android-jni-audio.md) plus `assets/` |
| Electron / .NET | ASAR, managed assemblies | Renderer/preload split, IPC, managed members | REA surface; no demo here yet |

## Key functions

| Call | Purpose |
|---|---|
| `download.sh --only apktool,jadx-headless-mcp` | Install the Android backends with checksum verification. |
| `download.sh --check` | Verify an existing install, offline. |
| `probe_speed.mjs` with `PAGE_MATCH`, `SAMPLE_EXPR`, `OUT` | Sample one live page expression into CSV. |
| `VerticalJump.try_jump(power)`, `step(delta)`, `is_airborne()` | Height-only jump with a landing frame and an air state. |
| `ring_danmaku::ring_member_angle(i, n)`, `angle_to`, `polar` | Ring spacing, aim and velocity on the 256-step circle. |

## Use the prompts

The prompts under `EXAMPLES/prompts/exe2code/` are written to be
pasted into an agent with REA attached. They show the tool order (`open_binary`
→ `inspect_artifact` → `extract_artifact` → `analyze_function` /
`procedure_pseudo_code` → probe) and what a defensible answer must contain.

## Boundaries

- Read-only analysis: the module does not run the target's gameplay for you.
- No upstream code, assets or data are redistributed.
- A probe covers one build on one machine; it is not a general claim.
- The module is documentation and small demos, not a pipeline dependency.
