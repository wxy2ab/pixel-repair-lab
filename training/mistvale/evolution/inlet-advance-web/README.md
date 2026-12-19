# 双人限次领主战的离线控制器

[controller.js](74451561317ddd067ba9472583a01af4564acf443b1b24672fb2dfcb2f2beae4/controller.js) 是可直接以普通 script 标签载入的 32,671 字节浏览器库。文件名所在目录为文件的 SHA-256。库内没有训练数据、模型参数、对局记录、网络请求或 Node 导入。需要现代浏览器的 `structuredClone`。本次没有替换默认 AI。

## 宿主接入

每局每席构造一个独立控制器，跨回合保留。宿主提供与原生等价的公开规则对象 M、带 notify 的 ctx、原回合生成器 base 和日志函数 record。使用真实视野限制、已知堡垒规则、战斗和射程检查。heads 需含 hazard 与 player，选择回调只接收该轮公开特征 x，返回 `base`、`together` 或 `sprint`。可以在宿主自己的本地脚本中嵌入模型和选择函数。不要把整份对局记录传入。

```js
const api = globalThis.MistvaleAdvance
const factory = useAdvance ? api.player(heads, choose) : api.launch(heads)
const begin = protection.wrap(factory(M, ctx, base, record))
function startTurn(publicView) {
  const turn = begin(publicView)
  return freshPublicView => turn.next(freshPublicView)
}
```

每个回合以当前席的受保护视图调用 startTurn 一次。每次从返回的函数取一个指令，由宿主验证和执行，再传入更新后的视图。实际地图种子须遮蔽，上一轮视图不能复用。宿主负责无效指令、回合结束和关闭视野保护。脱离宿主不能独立运行或验证行动。

构建器只保留 estuary-hard-wings 的战术函数及所需导入和 harbor-retain 的 duty、restrict，去掉了两个文件的批处理入口。其余来源按白名单构建。任何保留下来的外部导入都会导致构建失败。

## 复核

[动作回执](74451561317ddd067ba9472583a01af4564acf443b1b24672fb2dfcb2f2beae4/commands.json) 与控制器分开保存，运行时无需加载。在无网络 API、禁用动态代码生成的 VM 中，加载打包产物，对照原生控制器的每条动作、事件和选择输入。复用 SEARCH 205 批 Grid 基线的四段前缀，地图和偏移分别为 7407/57、7413/101、7404/170、7410/94。每段测试 9 个条件，最多执行 16 条非回退指令。回退用结束回合占位，不执行该占位。

原版冻结头在这四帧均回退。为核验实际动作链，另外调整测试用阈值和选择头，强制覆盖 sortie、escort、together、sprint 和主动回退。36 次检查中离线和原生输出一致，137 次指令均获引擎接受，含移动 91、下令 14、使用道具 16、经济 8、攻击 8。同一帧不同路径的重复指令按调用次数计。没有运行完整对局，没有检验浏览器宿主的实际接线或推断胜率。

```sh
node scripts/mistvale-evolution-inlet-advance-web-bundle.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs --test tests/mistvale-evolution-inlet-advance-web.test.mjs
```
