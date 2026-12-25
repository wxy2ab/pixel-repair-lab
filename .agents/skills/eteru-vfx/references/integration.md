# 把一个 Eteru 预设交给现有场景管理

导出的模块使用 ESM 和裸导入 `three`。复用宿主的打包器或 import map，避免同时加载两套 Three.js。浏览器里使用 WebGL 2。部分特效依赖 Canvas 或纹理，放在客户端初始化。按需加载体积大的模块，频繁使用的效果可在关卡加载期间预热。

## 触发、更新与释放

下面的 TypeScript 示例把局部坐标传给挂点。示例使用绝对游戏时间，暂停时这个时钟也应停止。回放跳转时从事件时间重算年龄。

```ts
import type { Object3D, Vector3 } from 'three'
import { createEffect } from './eteru/tide.mjs'

export function spawnTide(parent: Object3D, localPoint: Vector3, startSeconds: number) {
  const fx = createEffect({ repeat: false })
  fx.group.position.copy(localPoint)
  parent.add(fx.group)
  let closed = false

  function dispose() {
    if (closed) return
    closed = true
    fx.dispose()
  }

  function tick(gameSeconds: number) {
    if (closed) return false
    const age = gameSeconds - startSeconds
    if (age >= fx.duration) {
      dispose()
      return false
    }
    fx.group.visible = age >= 0
    if (age >= 0) fx.update(age)
    return true
  }
  tick(startSeconds)
  return { tick, dispose }
}
```

- 每次命中、释放或拾取事件只创建一个实例。渲染前对每个活跃实例调用 `tick`，返回 `false` 就移出列表。退出、重置、撤销、跳过回放时释放剩余实例。需要倒放到已释放时段时重新按事件创建。
- 若拿到的是世界坐标，传入 `parent.worldToLocal(worldPoint.clone())`。跟随角色的护盾挂在角色节点，留在地面的冲击波挂在独立世界节点。上游通常以 Y 为上，注意俯视、正交相机和像素单位。实际范围判定和伤害时刻继续由游戏决定。
- 持续效果用 `repeat: true`，去掉到期分支，状态退出时显式释放。优先选择标为 `loop` 的预设。部分 `still` 护盾也会持续播放，实际是否循环读 `fx.repeat`。使用 `fx.duration` 读取单轮秒数，原始 `preset.duration` 尚未计入速度和能量倍率。更新时传累计秒数，传单帧间隔会让动作停在开头。
- 用 `fx.setLOD(0..3)` 手动从高到低调节细节，或在适用的世界比例下用 `fx.setDistance(distance)` 自动切换。切换可能构建第二套资源。大量同屏小型命中优先复用已有粒子池，限制重型实例的并发，不影响玩家已有的低画质和减弱动态选项。

## 验收

用项目已有的类型检查和打包命令检查 `.mjs`、`.d.mts` 和 `three` 解析。发布流程需保留 `ETERU-NOTICES.txt`，避免压缩时丢失授权。编辑器 JSON 可与源文件一起保留，无需作为运行时依赖导入。

`preview.mjs` 从当前项目解析 Playwright 和 Three.js，使用临时无头浏览器，在时长的 15%、48%、77% 取样。默认依次尝试 Chromium、Chrome 和 Edge，可用环境变量 `PLAYWRIGHT_CHANNEL` 指定 `chrome` 或 `msedge`。输出 PNG 需使用新文件名。脚本报告各帧非背景像素 `pixels` 和 `afterDispose` 资源计数。全空、脚本或着色器报错时先查输出与 WebGL 支持。非零残留需在目标场景重复创建和销毁，观察资源是否持续增长。

最后在实际机位检查起点、峰值和消退，确认特效不会遮住预警或 UI。验证暂停、恢复、重开与多次触发，区分导出成功、浏览器抽帧和真机性能的验证范围。
