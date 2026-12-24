# 飞龙军团建模与动画

源文件与生成物应一并保留。游戏模型分两类。

1. 离线制作的独立物件使用 Sculta 的 GLB。先按[本地建模手册](../README.md)编辑 `sky-sigil.sculta`，运行以下命令查看、导出和核对。预览只检查形体、颜色和朝向，最终效果在游戏内检查。
2. 会换装、变形、随地形拼接或需要多个精度层级的角色与建筑在 [游戏源码](../../src/web/minigames/flying-dragon-legion) 中构造三维网格。源代码就是这部分的模型源文件。

```sh
npm run models:preview -- flying-dragon-legion/sky-sigil
npm run models:build -- flying-dragon-legion
npm run models:check -- flying-dragon-legion
```

`scripts/sculta.mjs` 将本目录中的 GLB 二进制直接写入游戏的 `assets/`，跳过旧游戏的几何合并。新增带贴图、平滑法线、蒙皮、动画的独立 GLB 时，把纹理和缓冲区打包进单个文件，用 `?url` 引用并交给 `models.ts` 中的 `loadModel`。它返回 Babylon AssetContainer，允许通过 `instantiateModelsToScene` 为角色创建各自的骨架和 AnimationGroup。静态城徽示例使用 `addAllToScene`，按节点名定位中心晶石。模型资源使用右手坐标系，Y 向上，X/Z 为地面。不要让美术网格改写寻路数据。

- 士兵的局部关节、双臂与双腿反向运动学和步态在 `armyRig.ts`。近景使用 40 个关节，劈砍时后脚撑地、前脚跨步，在接触帧短暂停顿再回收。骑兵枪翼和坐骑额甲跟随头颈和武器骨骼。冲撞后四足重新落地，回收时不可再次腾空。骑兵的压枪、坐骑伸展和枪旗摆动读取冲锋强度，弓弦与箭矢用同一齐射时钟。坐骑有四个独立足关节，冲锋触敌时骑手收枪、躯干后坐。中远景每帧每顶点用一个 RGBA32F 纹素存位置与编码法线。装备网格在 `armyFigures.ts`。共用角色的静止空间，骨骼索引要与对应关节一致。修改动作后要一并验证近景和 `armyVat.ts` 离线姿态采样的结果，特别是箭离弦、剑过中心和脚掌接地。
- 巨龙在 `dragonsSkin.ts` 中按种类、晋级、冠饰共享几何。七种龙各用 40 个关节。西方龙的颊鳍和喉部随蓄力张开，翼指与颈尾跟随俯冲和拉升。神龙沿脊柱逐节传递转向。翼脉和鳞片由 `dragonsPaint.ts` 生成共用的 512 × 512 图集。检查翼膜跨关节权重、开合下颚、颈部及尾巴的渐变。吐息发射点按上下颌的骨骼变换取样。翼尖气流沿实际翼指轨迹绘制，展开和收翼时都应检查拖尾位置。蓄力、下压、喷吐和后坐都按伤害时钟对齐。最高画质启用几何缓冲时，近景士兵与龙使用骨骼纹理。中远景士兵的动画由自定义着色器读取，通用几何缓冲无法还原这些姿势。`army.ts` 按顶点属性 `column` 将其排除，保留脚下接触阴影。调整姿态图集属性名后须同步修改筛选条件，复查三千人长桥交锋时的明暗。检查升级途中姿态连续，以及巢穴被毁后的跌落。
![爪兵与赤盾卫的盾甲、武器和阵营配色](../../games/flying-dragon-legion/infantry.jpg)

![红龙俯冲时的翼尖轨迹和吐息](../../games/flying-dragon-legion/dive.png)

![蓝龙的翼膜和鳞片](../../games/flying-dragon-legion/royal.png)

- 战场分为 `landscapeRelief.ts`、`landscapeRiver.ts`、`landscapeFlora.ts` 和 `landscapeFort.ts`。桥面、士兵、城堡和底座都通过同一个地表高度查询对齐。用全局查看地貌和实际通路，再用交锋视角检查桥头、城门和掩体附近。

- 城门、城墙和建筑在剩余耐久 82%、58%、32% 附近逐级破损。验收时依次查看开裂、缺损、烟火、分块坍塌、修复与重建。残骸不能堵塞通道。城堡被摧毁后，规则停在结算步，画面继续播放约 1.65 秒。开启减少动态效果时直接显示废墟。
