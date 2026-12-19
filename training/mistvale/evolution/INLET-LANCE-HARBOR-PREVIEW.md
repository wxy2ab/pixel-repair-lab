# R5 三方案公开视野预览

[预览模块](../../../scripts/mistvale-evolution-inlet-lance-harbor-preview.mjs) 对同一席位比较 `base`、`guild`、`line` 三种选择。只在城镇限次、本席原开局属于三者、主将尚在且第 5 回合首条指令尚未发出时使用。政策选择、正式指令及归档读取均留在模块之外。

## 接口与时序

```js
// 每局每席独立创建。在已套用视野保护的本席回合入口各调用一次。
const memory = {}
function observeOpening(M, v) {
  if (v.round < 5) {
    remember(M, v, memory)
    return
  }
  if (v.round === 5) {
    const arms = preview(M, v, memory)
    return {arms, inputs: features(arms)}
  }
}
```

- `v` 是已有遮蔽、已知城堡及本席方向转换的视图。本模块不建立第二层观察器。调用者要按局和席隔离记忆，重复使用同一章同一席的旧记忆无法仅靠编号判别。
- `remember` 仅更新传入的独立记忆并返回它。前三种方案在 R1–4 都使用 V13.12。其跨回合记忆由 V13.8 在构造回合时写入。这里只构造该层，避免发出操作。
- `preview` 要求 R4 连续记忆，每个方案有自己的视图副本、局部通知和独立 V13.12 底座。每臂返回 `{orders, applied, stop, fallback, metrics}`。最多考虑 6 条指令，`fallback` 为首次委托底座之前的指令数，未委托为 `null`。不使用外部控制器、通知或记录器。
- `features` 返回 104 个有限数字。每臂 28 项，涵盖首步、截断、现金及物资折价、城镇操作数、招募位、补员、前排、治疗、远程及相邻配合。另有两臂各 10 项相对 base 的比较值。键如 `guild/deltaPaid`、`line/sameFirst`。只给学习器传数字特征。原始命令包含单位编号和格子坐标，仅供审计。

## 可推演的边界

在读取保护视图后，以属性描述符移除配置中的种子，使用 `strategyFork(view,0)` 隔离棋盘及随机流。虚拟配置与实战配置分离，不调用原局的移动覆盖层。只推演路径已探明的招募位腾让、普通招募、公开报价允许的建造、升级、交易及制作。雇佣英雄只扣除报价、计入位置与公开基础兵种，随即停止，不产生角色特性，不把英雄计入相邻配合。

`orders` 保留最后一个意图。只有前 `applied` 条对经济和兵种统计有影响。攻击、技能、战术命令、常规移动、训练、无法确认的腾位等均不执行。训练等不支持的经济操作记为 `unavailable`，这不表示实战规则禁止此操作。抵达步数上限记为 `limit`。不预测新视野、未探索地形、敌方移动或伤害。移动后新信息和实战阻挡可能使后续指令不同。折价以预览开始时的材料卖价统一计算，不能代表作战收益。

原版 `release` 和 `enlist` 模块递归引入 Node 训练代码。浏览器版仅摘录它们及必要纯函数，复用 `publicField`。测试从 toll-position、harbor-shield、delta-cover、tideline-draft 和 tideline-gate 提取原段，除导出标记与换行外逐字比较，防止源代码演进后悄然分叉。

## 核验

```
node --import ./scripts/mistvale-evolution-input-cache.mjs --test tests/mistvale-evolution-inlet-lance-harbor-preview.test.mjs
```

[两个测试](../../../tests/mistvale-evolution-inlet-lance-harbor-preview.test.mjs) 均通过。预先选取 9 张封存 SEARCH 地图，按上面的条件有 7 张贡献 18 个席位。R1–4 共 72 次记忆与完整 V13.12 构造结果一致，三臂 54 条首令与原控制器一致。原方案预览的 49 条指令含停止意图，与归档同回合前缀逐条一致。其他方案只核对首令。此次检验不涉及独立对战或胜率。

468030 第 1 号席的代表性预览如下。支出指金币净额，折价包含材料。

| 方案 | 预览顺序 | 支出 | 折价 | 终止原因 |
| --- | --- | ---: | ---: | --- |
| base | 建 hall，拟下达 ward | 0 | 4 | 战术命令 |
| guild | 腾位，建 hall，报价雇佣 redon | 14 | 21 | 英雄报价 |
| line | 同一腾位，招募 windward，建 hall，拟下达 ward | 18 | 22 | 战术命令 |

在该席上，浏览器目标打包得到 4 个纯模块、10,743 字节的压缩脚本。将脚本置于独立 JS 上下文，注入会抛错的随机流与种子访问器、攻击及英雄执行入口，输出仍与原生预览一致。另检查重复调用结果和前后棋盘、记忆摘要，强制构造攻击意图时已应用步数为零。这是浏览器代码隔离验证，未启动 Chromium 全局对战。
