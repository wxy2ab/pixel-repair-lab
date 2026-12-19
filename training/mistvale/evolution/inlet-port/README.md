# Inlet 离线实验包

**仅供实验，正式游戏和默认 AI 均未替换。** 下载并用浏览器直接打开 [Mistvale-Inlet.html](8a04b2b6bb580d14cee6a41c3af8e4f07e4f1aaa9a052202de85e15bb8e71dff/Mistvale-Inlet.html)，在游戏中选择“击破后调度实验”。页面内含游戏、V13.12 和截至第 174 批的决策模型，不需要安装 Node 或启动服务器。完整页面 50,502,469 字节，其中 [策略脚本](8a04b2b6bb580d14cee6a41c3af8e4f07e4f1aaa9a052202de85e15bb8e71dff/inlet.js) 99,044 字节。单独嵌入脚本仍需游戏提供引擎接口。

## 决策范围

- 限次或全歼局沿用 V13.12。不限次领主双人局沿用 Estuary 开局和后续控制。
- 不限次领主三、四人局从 Estuary 开始。己方攻击可见敌将后，在下一次决策确认该主将离场时，用最新可见局面选一次后续路线。若已经终局或没有后续决策，则不触发。
- [模型](../inlet/fit/3defc827413211e1d283cfc90f33ac5f4945f9b2edb4792d376d0e378bc6ece2/model.json) 只包含决策树、候选名称与切换阈值。离线调用不访问训练结果，也不试跑未来对局。支持 `prior`、`chase`、`wheel`、`rampart`、`cache` 五种路线。前者维持原策略。
- 在[第 151–162 批](../inlet/panel/341c049b7c83f2c574e831cace630700ec433fe560e05f263ba0c6a11e299a7b/summary.json)的 216 席中，85 席记录了可用的击杀后快照。第 174 批模型对这 85 个快照选原策略 48 次、`chase` 31 次、`wheel` 6 次。另两条路线在这些快照内没有被选用。

## 离线一致性

从上述训练归档按人数、雾型、是否触发和可达路线取各类首个样本，去除重复席位。选样不读取胜负。逐条核对候选席从开局到终局或出局的指令、投票、特征和路线。其余席按归档重放。两份 Chromium 页面在断网状态下分别使用原始地形配合可见性屏蔽、预先遮蔽未知地形的输入。两份页面核对同一组指令，数量只计一次。

| 样本与报告 | 独立地图 | 席位 | 触发 | 动作相同 | 含概率字段完全相同 | 外网请求 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [第 174 批模型](8a04b2b6bb580d14cee6a41c3af8e4f07e4f1aaa9a052202de85e15bb8e71dff/browser-859774246152b91b2ead03bd568fb97c4be6bf6fc56025c07aa7b65ea853248a.json) | 11 | 16 | 7 | 2,856 / 2,856 | 2,848 / 2,856 | 0 |
| [第 162 批模型](dfba8220487ab0e4d59de51260e425b1a5ac87e11858d61080e69ccdd4d06a2b/browser-a1ca5295f4440f452b5a10fd7d6b5da9a918d8d2e588b598c8ddc6a21d644ef9.json) | 12 | 19 | 10 | 3,640 / 3,640 | 3,631 / 3,640 | 0 |
| [固定 wheel](c483743f3172a2060a25b5bdff02d03e723125b82084d6bd19f1e6b118cb8a2d/browser-187657c5d9529fb155a05c84b8c32d515f96eac4b917426eee7fec7ce8e37939.json) | 1 | 1 | 1 | 129 / 129 | 128 / 129 | 0 |

第 174 批的样本中有 9 席未触发，7 席分别选择 `prior` 3 次、`chase` 3 次和 `wheel` 1 次。两种地形输入下各有 8 条仅防护概率 `hit` 或 `dead` 在浮点末位有差异，绝对差值不超过 `Number.EPSILON`。原值保留在报告的 `rounding` 数组中。独立脚本在 Node 虚拟机中逐条精确匹配。第 162 批的浏览器样本覆盖全部五条路线。[单线程回归测试](../../../../tests/mistvale-evolution-inlet-port.test.mjs) 另用第 151 批 5443 图的 0 号席，固定五条路线分别核对整局，确认共享前缀至第 7 回合第 287 条指令执行完毕。

这些核验用于检查执行是否一致。样本来自训练归档，两版样本还有部分重合，不能据此计算独立胜率或推断对其他玩法的提升。未使用开发或最终留出对局。

## 复核

在仓库根目录运行以下命令。第一行重新构造文件并核对[封存清单](8a04b2b6bb580d14cee6a41c3af8e4f07e4f1aaa9a052202de85e15bb8e71dff/manifest.json)，第二行需要可用的 Chromium。控制器另支持用 `--arm wheel` 等固定分支替代 `--model`。

```powershell
node scripts/mistvale-evolution-inlet-port-core.mjs --verify --model training/mistvale/evolution/inlet/fit/3defc827413211e1d283cfc90f33ac5f4945f9b2edb4792d376d0e378bc6ece2/model.json
node scripts/mistvale-evolution-inlet-port-browser.mjs --verify --model training/mistvale/evolution/inlet/fit/3defc827413211e1d283cfc90f33ac5f4945f9b2edb4792d376d0e378bc6ece2/model.json
node --test --test-concurrency=1 tests/mistvale-evolution-inlet-port.test.mjs
```
