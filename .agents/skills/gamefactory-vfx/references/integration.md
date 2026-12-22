# 在 Three.js 场景中接入

下例假设 `src/fx/combat.ts` 与安装后的 `gamefactory/` 同级，场景根节点未变换，Y 轴朝上。数值以一个角色约 1 到 2 个世界单位高为起点。在像素坐标、Z 轴朝上或斜投影视角下，沿用现有投射物的坐标变换，重新校准大小、方向和重力。

## 命中、爆炸和曳光

```ts
import type { Camera, Scene, Vector3 } from 'three'
import { A3GameVfxPreset as P, createVfxDirector } from './gamefactory/vfx-kit.js'

export function makeCombatFx(scene: Scene) {
  const fx = createVfxDirector({ presets: {
    hit: { ...P.BULLET_IMPACT, maxParticles: 96 },
    flash: P.EXPLOSION,
    ring: P.SHOCK_RING,
    dust: P.IMPACT_DUST,
  } })
  fx.registerBeam('shot', { count: 8, lifetime: 0.08, color: '#ffd987' })
  scene.add(fx.container)

  return {
    shot(from: Vector3, to: Vector3) {
      fx.fireBeam('shot', from, to)
    },
    impact(position: Vector3, normal: Vector3, heavy: boolean, reduced: boolean) {
      fx.play('hit', { position, direction: normal, spread: 0.8, count: reduced ? 3 : 10 })
      if (!heavy || reduced) return
      fx.play('flash', { position, count: 14, scale: 0.45 })
      fx.play('ring', { position, count: 1 })
      fx.play('dust', { position, count: 5, scale: 0.7 })
    },
    update(dtSeconds: number, camera: Camera) {
      fx.update(dtSeconds, camera)
    },
    dispose() { fx.dispose() },
  }
}
```

- 按事件 ID 或消费队列去重，避免重复绘制同一模拟帧时再次触发。传入真实撞击点和朝外的世界法线。在相机矩阵更新后推进粒子，暂停时冻结，回放跳转时重置旧特效。
- `presets` 会替换默认注册表。默认仅注册 8 种效果。可用 `fx.register('name', P.PICKUP_SPARKLE)` 增加预设，重名注册返回原系统。用 `fx.getState()` 排查漏播或重播。
- `scale` 同步影响粒子初始大小、散布半径与速度，不改生命周期或重力。定向喷射时将 `direction` 和 `spread` 一起传给 `play`。当前版本会将 `spread: 0` 回退到 0.45。严格平行的粒子可在注册时配置固定三轴方向，调用时省略 `direction`。
- `SHOCK_RING` 面向相机。地面伤害范围应继续使用原有贴地指示器。`fireBeam` 适合短时细线，传入有 x、y、z 的对象。粗激光可以复用项目的宽线、圆柱或带状网格。
- 使用框架自带的帧回调，例如 R3F 的 `useFrame`。若已有自动驱动更新的 GameFactory host，避免再手动更新。

## 连续拖尾

下例为一个可复用的投射物槽。将尾迹挂在世界空间，起飞、瞬移或复用时重置历史。池化时隐藏网格，下一次 `push` 写入新几何后再显示。

```ts
import { Camera, type Scene, type Vector3 } from 'three'
import { A3GameTrailRibbon } from './gamefactory/vfx-kit.js'

export function makeTrail(scene: Scene) {
  // push() 读取 camera.position。相机有父节点时，提供世界坐标。
  const worldCamera = new Camera()
  const trail = new A3GameTrailRibbon({
    segments: 16, width: 0.09, color: '#d5f6ff', endColor: '#366bde',
  })
  scene.add(trail.object3D)
  trail.object3D.visible = false
  return {
    launch(worldPoint: Vector3) {
      trail.object3D.visible = false
      trail.reset(worldPoint)
    },
    sample(worldPoint: Vector3, camera: Camera) {
      if (camera.parent) camera.getWorldPosition(worldCamera.position)
      trail.push(worldPoint, camera.parent ? worldCamera : camera)
      trail.object3D.visible = true
    },
    hide() { trail.object3D.visible = false },
    dispose() { trail.dispose() },
  }
}
```

在运动更新后取尾喷口的世界坐标，可复用 `Vector3` 接收 `getWorldPosition`。多条拖尾共享相机时，每帧只需计算一次相机世界位置。拖尾按采样点数截断，固定模拟步或按行进距离采样可减少帧率差异。每条带都是独立网格。密集弹幕优先给关键弹体分配拖尾，其余共用短寿命粒子。

## 烟柱、火焰和跟随

- 固定发射器可用 `const smoke = fx.register('smoke', P.SMOKE_PLUME)`，然后 `smoke.emitterPosition.copy(point)` 和 `smoke.start()`。停止用 `smoke.stop()`，需要立即清空旧粒子再调用 `smoke.clear()`。
- 单个移动物体可用 `fx.register('engine', P.BOOST_FLAME)`，再调用 `const exhaust = fx.follow('engine', nozzle, { rate: 48 })`。喷口应已经加入场景。若其父节点在当帧移动，在 `fx.update` 前更新父链，例如 `nozzle.updateWorldMatrix(true, false)`。回收、隐藏或停机时调用 `exhaust?.stop()`。跟随只改变世界发射点，朝向随物体变化的尾焰应按世界方向手动发射。
- 一个注册名只有一个连续发射点。多个并发弹体可共用一个系统，每个弹体按 `rate * dtSeconds` 累积发射额度，取整数部分调用 `fx.play('engine', { position, direction, count })`，保留各自的小数余量。此时不要同时启动该系统的自动发射。

## 重开与回收

每次发射使用独立标识，命中回调只处理仍在飞行且标识吻合的弹体。旧回调可能落在已复用的槽位上。重开时让旧标识失效，停止跟随并隐藏尾迹。需要完整重置光束、统计和随机序列时，销毁并重建 director。若只复用粒子池，可遍历 `fx.systems.values()` 调用 `system.stop().clear()`。独立尾迹在下次发射时调用 `reset`，离开场景时单独销毁。

## 预设选择与开销

| 用途 | `A3GameVfxPreset` 的键 |
| --- | --- |
| 射击和命中 | `MUZZLE_FLASH`、`BULLET_IMPACT`、`IMPACT_DUST`、`BLOOD_HIT` |
| 近战和防御 | `MELEE_IMPACT`、`BLADE_SLASH`、`BLOCK_SPARK`、`SHOCK_RING` |
| 魔法弹 | `LIGHT_ARROW_CORE`、`LIGHT_ARROW_MOTES`、`LIGHT_ARROW_IMPACT` |
| 爆炸和环境 | `EXPLOSION`、`FIRE_PLUME`、`SMOKE_PLUME` |
| 移动和拾取 | `FOOT_DUST`、`PICKUP_SPARKLE`、`TYRE_SMOKE`、`SCRAPE_SPARK`、`BOOST_FLAME` |

以每秒发射量乘寿命估算并发粒子，再给短时爆发留余量。粒子按系统实例化，每帧模拟仍会扫描容量。实测忙场景的帧耗时、`renderer.info.render.calls` 和透明区域重叠。低画质优先降低烟雾面积、发射率和尾迹数量。传入自定义网格时，系统销毁会释放几何与材质，避免交给它仍被其他对象共享的资源。自定义贴图由资源所有者单独释放。
