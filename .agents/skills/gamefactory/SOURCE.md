# GameFactory-3A

[OpenDCAI/GameFactory-3A · a2eb3cc](https://github.com/OpenDCAI/GameFactory-3A/tree/a2eb3cc465876e9669945d22fee979a9aadac293/agent_skills) · [Apache-2.0](LICENSE)

这里的 13 个技能来自同一版本的 `agent_skills/`。本地版增加了 Codex 名称、中文说明和启动指引，调整了相对链接、目录名及行尾。上游的 `vfx` 对应 `gamefactory-vfx-tree`，供 Godot、UE5 和 Unity 使用。Three.js 实时特效沿用独立的 [gamefactory-vfx](../gamefactory-vfx/SKILL.md)。

| 用途 | 技能 |
| --- | --- |
| 玩法、数值、关卡与镜头 | [Game Design](../gamefactory-game-design/SKILL.md) · [Game Feel](../gamefactory-game-feel/SKILL.md) |
| 图像、物件与环境 | [Image](../gamefactory-image/SKILL.md) · [3D Object](../gamefactory-3d-object/SKILL.md) · [3D Scene](../gamefactory-3d-scene/SKILL.md) |
| 绑定、动作与视频场景重建 | [Motion](../gamefactory-motion/SKILL.md) · [Real2Sim](../gamefactory-real2sim/SKILL.md) |
| 特效树与编辑器预制体 | [VFX](../gamefactory-vfx-tree/SKILL.md) · [Create VFX Effects](../gamefactory-create-vfx-effects/SKILL.md) |
| 分镜、过场与音频 | [Game CG Director](../gamefactory-game-cg-director/SKILL.md) · [CG Video](../gamefactory-cg-video/SKILL.md) · [Audio](../gamefactory-audio/SKILL.md) |
| 自有或获授权游戏的行为验证 | [Exe2Code](../gamefactory-exe2code/SKILL.md) |

## 在这台电脑上运行

在 PowerShell 7 中，从项目根目录运行下列命令。其他项目把第一行改为 `$run = "$HOME/.codex/skills/gamefactory/run.ps1"`。启动器在子进程中设定路径，命令完成后原来的 Python 和工作目录保持不变。

```powershell
$run = ".agents/skills/gamefactory/run.ps1"
$repo = & $run root
& $run motion-check
& $run -m unittest test.test_vibe_rigging test.test_vibe_motion
& $run test/harness/smoke.py
```

`motion-check` 在新的临时目录中构造天线网格，拟合骨骼，生成蒙皮、动画 GLB 和 BVH，校验权重、关节、帧数与旋转变化。可在命令后指定单独的输出目录。最后一行运行上游的离线模拟检查，不调用生成服务。

用本地 `vibe` 命令直接传入动作 JSON。路径相对于当前工作目录，输出目录须新建或为空。以下示例先生成官方测试动作，再用自检的配置和网格生成一份带蒙皮的 GLB。

```powershell
$work = Join-Path $env:TEMP ("motion-" + [guid]::NewGuid())
& $run vibe "$repo/test/vibe_motion_examples/synthetic_chain.json" "$work/chain"
& $run motion-check "$work/input"
& $run vibe "$work/input/antenna.json" "$work/clip" --mesh "$work/input/antenna.obj"
```

重定向时，启动器会将 `A3GF_RETARGET_BPY_PYTHON` 指向同一环境。上游自动映射按人形髋关节寻找骨骼，机械结构等非人形模型可用 `--mapping` 指定源骨骼和目标骨骼的对应关系。接上例，用天线的三关节映射表导出带模型和仅含动作的两份 FBX。

```powershell
& $run pipeline/assets_gen/gen_motion/run.py --task-type retarget --source-motion "$work/input/sway_motion.bvh" --target-mesh "$work/input/sway_animated.glb" --target-rig "$work/input/sway_rig.txt" --mapping "$work/input/mapping.json" --fps 24 --task-id antenna --run-id auto
```

官方示例中的 `<REPO_PATH>` 是上面的 `$repo`。把示例开头的 `python` 换成 `& $run`，例如 `& $run pipeline/assets_gen/gen_motion/run.py --help`。相对路径从上游根目录解析，工程资源和输出目录请传绝对路径。其余的引擎、玩法和界面文档在 `$repo/agent_skills/` 下。

## 运行环境

两处技能共用 `$HOME/.codex/gamefactory`，也可用 `GAMEFACTORY_HOME` 指向同样的目录结构。此目录独立于游戏的构建和发布。移到其他机器时需要准备以下资源。

- 将上述提交的仓库放到以完整提交号命名的子目录。用 Miniconda 在 `cpython311` 创建 Python 3.11 环境，按 [requirements.txt](requirements.txt) 安装依赖。Windows 的官方 bpy 4.2.0 cp311 包内部可能误标 cp39，需核对实际二进制依赖。
- 在 `bin` 放入 FFmpeg、FFprobe。Real2Sim 需要 PATH 里的 Node.js 22 或更高版本，在上游的 `extensions/real2sim` 使用 Playwright 1.65.1 和 Three.js 0.182.0，可用 `CHROMIUM_EXECUTABLE` 指定浏览器。上游的 `engine_adapters/three_js/plugin/A3GamePlayable` 用自己的锁文件运行 `npm ci` 和 `npm test`。
- Motion 的本地参数化生成使用 `vibe`，已有动作重定向使用 `retarget`。Linux GPU 推理、云端生成和各编辑器的集成需要按所选后端单独准备模型、凭据或编辑器。相关说明在 `$repo/scripts/asset_env_setup/README.md` 和 `$repo/scripts/engine_install/README.md`。
