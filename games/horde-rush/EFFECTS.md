# 军团塔防 · 六塔试射与性能复核

## 查看攻击效果

从仓库根目录运行以下命令。使用 Playwright 自带的 Chromium 时，可略去设置 Chrome 通道的一行。

```powershell
$env:PLAYWRIGHT_CHANNEL = "chrome"
node scripts/show-horde-rush.mjs --clip
node scripts/show-horde-rush.mjs --low --calm --mask
```

脚本使用战斗中的模型、投射物、命中事件和 Three.js 渲染器。生成的文件放在仓库根目录下的 `test-results-horde-rush`。

- 打开 [常规画质对照图](../../test-results-horde-rush/volley-now-normal.png)，从左到右查看 1 至 4 级、5 级的两种专精。每张截取一次攻击中的代表画面，飞行武器取弹道的 71% 处。
- 双击 [六塔试射动画](../../test-results-horde-rush/volley-now-normal.html) 可离线循环查看 1 级、4 级及两种 5 级专精。六塔同屏，96 帧放慢播放，便于比较发射、飞行和命中。短片无声音。
- 打开 [低画质辨识图](../../test-results-horde-rush/volley-now-low-calm-masked.png)，减弱动态效果、遮住塔身和等级名称后，比较同一行各列的轮廓、宽度和轨迹。

| 行 | 1 至 4 级的变化 | 第 5 列 | 第 6 列 |
| --- | --- | --- | --- |
| A 箭塔 | 箭列逐渐加密，箭尾变长 | 连弩塔的密集青色箭列 | 神射塔的金色重箭 |
| B 火焰塔 | 喷焰逐级扩大，火芯变亮 | 龙息塔的蓝色扇形喷焰 | 熔火塔抛射燃烧的油罐 |
| C 魔法塔 | 跳跃电弧变粗，命中点增亮 | 雷链塔的青色分叉闪电 | 寒霜塔的扩散冰环 |
| D 炮塔 | 炮口火花、弹丸与震波增强 | 攻城炮的单发重弹 | 霰弹炮的扇形散射 |
| E 炸弹塔 | 炸弹增大，烟迹和落点震波增强 | 集束弹落地分裂 | 地震弹产生多重冲击波 |
| F 圣光塔 | 光束由细到粗，命中脉冲加强 | 审判塔的垂直落光 | 圣所的环形光晕 |

## 密集交火的 60 秒对照

同一设备自动化 Chrome，WebGL 2 渲染器为 ANGLE、AMD Radeon(TM) Graphics、Direct3D 11。固定 960 × 540 视口、镜头、画质档位和随机种子。场上有 1,200 个静止高血量目标、1 位英雄和 17 座塔，峰值可见单位 999。每组预热 30 帧，再用 `requestAnimationFrame` 采样 60 秒，每组取得 1,920 帧。

| 画质与实际像素 | 武器版本 | P50 帧间隔 | P95 | P99 | 峰值特效实例数 | 峰值绘制调用 |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 常规 960 × 540 | 原版 | 31.2 ms | 31.6 ms | 31.8 ms | 729 | 76 |
| 常规 960 × 540 | 新版 | 31.2 ms | 31.6 ms | 32.1 ms | 695 | 77 |
| 低画质 768 × 432 | 原版 | 31.2 ms | 31.7 ms | 32.3 ms | 273 | 75 |
| 低画质 768 × 432 | 新版 | 31.2 ms | 32.0 ms | 33.1 ms | 275 | 76 |

常规画质 P95 持平，低画质增加 0.3 ms，约 0.95%。两档都在 10% 目标内。数据包括浏览器帧调度时间，只反映该设备上固定战场的密集交火。未计入完整关卡的寻路、音频、自动存档和菜单，也不能据此预测手机帧率。

原版从提交 `f8fee914` 读取武器和特效相关模块，两组共用当前引擎、模型和固定布阵。独立版放宽了炮击远离核心的零散目标时的选敌限制。以这套密集布阵另做 2,200 步对照，新旧选敌条件均产生 2,251 条事件，位置、时序和内容逐条相同。经典版保留原有选敌规则。

### 复测

在同一设备上依次执行，避免多个窗口同时压测。场景结果分别写入 `test-results-horde-rush/stress-{before,now}-{normal,low}.json`。

```powershell
$env:PLAYWRIGHT_CHANNEL = "chrome"
node scripts/show-horde-rush.mjs --stress=60 --base=f8fee914
node scripts/show-horde-rush.mjs --stress=60
node scripts/show-horde-rush.mjs --stress=60 --base=f8fee914 --low
node scripts/show-horde-rush.mjs --stress=60 --low
```

以下测试覆盖等级与专精快照、升级和卖塔后的命中、击杀来源、特效池上限、暂停、减弱动态效果、音频限流和后台音效生成失败时的回退。成就测试逐项验证达标与未达标两种情况，设置环境变量后重建 [100 项成就验证表](medals.csv)。

```powershell
node .agents/skills/gamefactory-vfx/scripts/smoke.mjs .agents/skills/gamefactory-vfx/assets/runtime
$env:HR_MEDAL_REPORT = "1"
node --import tsx --test tests/horde-rush-effects.test.ts tests/horde-rush-achievements.test.ts
```
