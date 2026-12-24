---
name: gamefactory-vfx
description: "为 Three.js / ThreeJS WebGL 游戏开发、接入、调优实时特效与战斗反馈。适用于 GameFactory VFX、粒子、命中火花、爆炸、炮口闪光、弹道拖尾、光束、魔法、烟火和拾取反馈。Use for Three.js gameplay VFX, particles, hit effects, projectile trails and beams."
---

# GameFactory VFX

使用随技能提供的 [Three.js 适配器](assets/runtime/vfx-kit.js) 或复用项目已有实现。它提供 19 个预设、粒子池、光束和连续拖尾。本文只涉及实时 WebGL 特效。文字或视频生成特效树需要单独的流程。

## 找到接入点

- 先读目标项目的开发约定。定位命中、发射、拾取等事件的唯一来源，确认坐标轴、世界单位、相机、暂停、帧更新和销毁位置。检查已有 FX 层、低画质和减弱动态选项。
- 如果现有系统已经能实现要求，优先直接复用它的资源管理。若用户指定 GameFactory 或需要新能力，按需接入独立模块。仅做评估时不写入项目。
- 本模块使用 `ShaderMaterial` 和 ESM `import ... from 'three'`。复用项目的 Three.js 实例和打包流程。纯脚本页面先确认模块解析方案，WebGPU 专用项目先核对着色器兼容性。

## 在项目里使用

本仓库直接引用本技能的 `assets/runtime/vfx-kit.js`，无需再次安装。

- 飞行射击和雷霆飞机大战共用 [flightVfx.ts](../../../src/web/flightVfx.ts)，可参考导弹拖尾和引擎喷焰的接入方式。
- 机潮生存的 [survivalVfx.ts](../../../src/web/survivalVfx.ts) 让大量敌机共享粒子池，并将地面预警和雷达保留在上层 Canvas。
- 机器人对抗的 [arenaVfx.ts](../../../src/web/station3d/arenaVfx.ts) 让粒子和脉冲共用回合时钟。回放时从出手位置沿真实弹道采样，按每次命中的时间播放反馈。
- 机器人跑酷的 [runnerVfx.ts](../../../src/web/runnerVfx.ts) 从实际跑过的固定步采样跳跃、滑铲和换道轨迹。粒子随赛道时钟暂停，开启探头或复盘时隐藏。
- 塔防的 [towerDefenseVfx.ts](../../../src/web/towerDefenseVfx.ts) 与 2D 画面共用 [弹道和命中时刻](../../../src/web/towerDefenseVolley.ts)。连锁塔逐段接力，溅射从主弹落点扩散，兵营在士兵接触敌人时触发。
- 熔金拔针的 [pinRescueVfx.ts](../../../src/web/pinRescueVfx.ts) 在透明正交视图中叠加火花、蒸汽和星芒，与 [Canvas 拖尾](../../../src/web/pinRescueFx.ts) 共用液流模拟的固定步和接触点。无 WebGL 时保留 Canvas 反馈。
- 英雄塔防的 [vfx.ts](../../../src/web/minigames/hero-towers/vfx.ts) 用十一个粒子批次承担全场的爆炸、烟火、碎石和法术，池子快满时自动减量。草地很亮，火焰和烟用普通混合，只有闪光和拖尾用叠加。
- 推箱子的 [warehouseVfx.ts](../../../src/web/station3d/warehouseVfx.ts) 和 [2D 画布](../../../src/web/WarehouseTurnEffects.tsx) 根据[相邻画面的变化](../../../src/web/warehouseFx.ts)播放推箱火星和入位星光。增强型传送只在出入口发光，撤销、重置和查看地面时清除余效。
- 激光短挑战的 [laserVfx.ts](../../../src/web/station3d/laserVfx.ts) 和 [2D 画布](../../../src/web/LaserTurnEffects.tsx) 按引擎记录的危险格生成[反射光路](../../../src/web/laserFx.ts)。流光沿镜面转弯，断电立即清除光束。摆镜竞赛按各自的命中回合触发火花。
- 龙爪军团的 [vfx.ts](../../../src/web/minigames/dragon-claw/vfx.ts) 按火、雷、霜、暗、魂、金六种元素配色，用六组共享粒子池覆盖龙息、命中、技能和倒塌，拖尾带循环使用。上千小兵的阵亡、箭矢和地面标记留在 [fx.ts](../../../src/web/minigames/dragon-claw/fx.ts) 的显卡环形缓冲里。
- 星爪军团的 [vfx.ts](../../../src/web/minigames/star-claw/vfx.ts) 只管爆炸、烟尘和火星，全场共用六组粒子池。每秒上千发弹药由 [shots.ts](../../../src/web/minigames/star-claw/shots.ts) 按开火记录在显卡上算出弹道、拖尾和命中。[bloom.ts](../../../src/web/minigames/star-claw/bloom.ts) 把发光的部分另画成小图，模糊后叠回画面。机器变慢时先把地面换成烘焙好的一张图，再关辉光，最后减烟雾和分辨率。
- 酷跑塔防的 [vfx.ts](../../../src/web/minigames/horde-rush/vfx.ts) 适合明亮的地图和成群的单位。火焰和烟雾用遮挡混合，不会叠成一片白。首帧先隐形播放每种粒子，免得第一次爆炸时编译着色器而卡顿。
- 渡口短挑战的 [ferryVfx.ts](../../../src/web/station3d/ferryVfx.ts) 和 [2D 画布](../../../src/web/ferryCanvas.ts) 共用[回合时间线](../../../src/web/ferryFx.ts)。过桥时按实际危险格播放炮击，双路线竞赛按各自的剩余电池和到达回合播放拾取、登船或误船效果。回退和跳转时清空瞬时效果。

在项目根目录运行 `node .agents/skills/gamefactory-vfx/scripts/smoke.mjs .agents/skills/gamefactory-vfx/assets/runtime` 即可离线自检。发布构建由 Vite 同步复制许可证和来源。

### 其他项目

以下 `<skill>` 代表本文件所在的绝对目录。在目标项目根目录运行，按项目结构替换示例子目录。

```sh
node "<skill>/scripts/install.mjs" src/fx/gamefactory
```

脚本离线复制 JS、TypeScript 声明、许可证和来源，已相同则跳过，遇到冲突会停止。复用已接入的副本，避免多份代码。游戏从项目内相对路径导入，发布包按项目的第三方声明流程保留 [许可证和来源](assets/runtime/SOURCE.md)。

按需求查阅 [接入示例](references/integration.md) 和 [参数类型](assets/runtime/vfx-kit.d.ts)。

- 一次性效果在游戏事件发生时调用 `play`。显式注册用到的预设，名称写错会静默返回 0。持续效果和拖尾按对象生命周期启停。
- 通常每个场景共享一个 director。使用现有游戏时钟，传入秒和相机，在渲染前更新一次。特效不参与碰撞、伤害、输入或游戏随机数。退出时释放 director 和独立拖尾。
- 先让玩家看清触发位置、方向和时机，再调整烟雾、光晕和余波。保留危险区域、阵营颜色和拾取提示。沿用项目的减少动态与性能降级策略。

## 验证

在能用 Node 加载 ESM 且已安装 `three` 的项目里，可先运行下列模拟检查。

```sh
node "<skill>/scripts/smoke.mjs" src/fx/gamefactory
```

它验证发射、容量、跟随、拖尾、过期和清理。另跑相关类型检查、构建和游戏测试。在实际视角检查单次触发、密集同屏、暂停与重开，核对贴合位置、遮挡、消退和帧开销。报告实际验证范围，区分模拟、WebGL 出画和真机性能。
