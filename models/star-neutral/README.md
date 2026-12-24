# 中立单位、资源点、布景与弹体模型

约定、关节表和看图工具见 [星爪军团模型约定](../star-human/README.md)。

- **中立单位**：哨卫 `sentry`、重卫 `warder`、佣兵 `merc` 与 `raider`、远古巨械 `ancient`、遗迹无人机 `drone`，按兵种的关节做。
- **资源点**：十二种，按建筑的关节做，级别就是占领后的等级。落地部分半径不超过 2.4 米，四周要留给炮塔和部队。中立时也显示 1 级的样子。天穹巨炮 `skygun` 会转向目标：`a1` 是跟着转的炮架，`*_turret` 是炮塔，`*_barrel` 是后坐的炮管，每级一个炮口标记。
- **资源点炮塔** `outpost`：半径 0.95 米，四级，有 `turret` 和炮口。
- **布景**：只用 `body` 和 `sway`、`blink`、`bob`。成片摆放，每个不超过 320 面。哪张地图用哪几种，写在 [ground.ts](../../src/web/minigames/star-claw/ground.ts) 的 `LANDS`。
  - 通用：`spire`、`boulder`、`ridge`、`crystal`、`crystals`、`ribs`、`wreckage`、`crater`、`lantern`、`coral`。
  - 极光冰原：矮墙 `icewall`、冰锥 `icicle`、浮冰 `glacier`、冻住的旧机甲 `frozen`。
  - 荧菇林海：树根墙 `roots`、巨菇 `shroom`、小菇丛 `shrooms`、蕨叶 `fern`。巨菇的菌盖有自己的枢轴，摆幅要小，太阳的影子不会跟着动。
  - 断环空港：舱壁 `bulkhead`、天线桅杆 `mast`、货箱 `crates`、断梁 `girder`。
  - 路边的矮墙 `ridge`、`icewall`、`roots`、`bulkhead` 每 2.5 米放一段，会随机转 180°，两头要一样低才接得上。
- **弹体**：`missile`、`warhead`、`shellshot`、`sporeball`、`egg`、`droppod`，弹头朝 -Y，中心在原点附近。
- **补给舱** `capsule`：空投航线里从天而降，底部朝下，落地后立在原地等人打开。
