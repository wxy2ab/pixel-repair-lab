# 已绑定模型的离线双人控制器

[浏览器脚本](1c214263b51339ce8b396c6f1836ba1ed333f88d48fef1c5b53e8b60af30f145/controller.js) 38,370 字节。仅需载入该文件。脚本的 SHA-256 即目录名。[参数来源](1c214263b51339ce8b396c6f1836ba1ed333f88d48fef1c5b53e8b60af30f145/manifest.json) 锁定了 SEARCH 拟合封存记录及控制器。只内嵌 hazard、player 和提前行动选择模型。hazard.old 仅保留 weights 与 intercept。未打包对局、优化器或训练过程。

新入口供手动试用。advance-fit 的跨批筛选在第二批 48 个机会中，上一版 35 胜，新模型 31 胜，挽回 1 席、丢失 5 席，未通过筛选。当前脚本绑定的是随后用全部 91 个训练机会拟合的模型，两者不能混为同一份成绩。未改变默认 AI。

## 接入

普通 script 标签加载后使用 `globalThis.MistvaleAdvanceFrozen`。每局每席新建一次，不跨局共享记忆。launch 保留上一版的预警处理，player 会考虑一次提前行动。choose(x) 可单独检查提前行动选项，不能代替完整的时机判断。

```js
const {launch, player} = globalThis.MistvaleAdvanceFrozen
const policy = tryAdvance ? player : launch
const begin = protectedView.wrap(checked(M, ctx, policy(M, ctx, base, record), reportInvalid))
const turn = begin(firstPublicView)
const action = turn.next(firstPublicView)
```

宿主应提供与原生等价的公开规则 M、已知堡垒处理、受保护视图、合法性校验、基础策略 base 和日志 record。ctx.fallback 使用同一 base，ctx.notify 接收实际战术指令。宿主遮蔽种子并验证、执行动作，更新公开局面后继续 turn.next(freshView)。每轮用 begin 重新建立 turn。脚本支持现代浏览器的 structuredClone，没有附带整套游戏引擎。

## 验证口径

[重放回执](1c214263b51339ce8b396c6f1836ba1ed333f88d48fef1c5b53e8b60af30f145/replay.json) 覆盖 advance-pilot 中全部选中非基础路径的案例。使用未经调整的封存参数，从第一轮恢复受控席的真实基础策略记忆。对手按训练档案重放。分别调用原生控制器和无网络 API 的 VM 控制器，核对受控席每条动作及事件，再交给原生引擎执行。检查截止最后一条干预指令，无干预则截止选择时的首令。

| 入口 | 选中 | 实际下令 | 战术指令 | 含基础行动的校验指令 |
| --- | ---: | ---: | ---: | ---: |
| launch | 9 | 7 | 198 | 681 |
| player | 11 | 5 | 80 | 1,146 |

共 1,827 条校验一致。新策略 80 条中含移动 55、攻击 11、道具 6、命令 4、经济 4。两入口分别在各自选中案例上校验，不能用行动次数比较优劣。

[断网 Chromium 回执](1c214263b51339ce8b396c6f1836ba1ed333f88d48fef1c5b53e8b60af30f145/browser.json) 显示网络请求为 0，91 个公开输入的 choose 结果均与原生相同。12 个实际出手的首帧通过 next() 生成 9 条冲锋、3 条移动，均匹配归档。浏览器试验由宿主预先投影单帧合法移动、可见射击的交换预测、资源可购步骤等公开规则表，未向页面发送目标动作。此项覆盖首帧，不代表整套浏览器引擎接线或完整对局。重放与浏览器试验只复核一致性，均未估计独立胜率。

从仓库根目录复核，训练回执与浏览器回执可分别重建。

```sh
node --import ./scripts/mistvale-evolution-input-cache.mjs --test tests/mistvale-evolution-inlet-advance-web-frozen.test.mjs
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-advance-web-replay.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-advance-web-browser.mjs --verify
```
