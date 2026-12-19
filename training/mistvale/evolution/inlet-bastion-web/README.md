# 第四轮布防试用控制器

[第二批后生成的独立脚本](through-2/95f8ae0414628c4142b2bf0b420f0e344482bb1e2bea212cfbfdc2fa4752eeac/controller.js) 为 16,810 字节，可用普通 script 标签载入。[参数](through-2/95f8ae0414628c4142b2bf0b420f0e344482bb1e2bea212cfbfdc2fa4752eeac/parameters.json) 已嵌入脚本，也可单独注入。[第一批快照](through-1/4436836c79138dfb95ee889ebfd7f48860cf0a6c0646307ed075f28c46f0fed6/controller.js) 保留。仅供局部试用，默认 AI 未改变。

## 接入

```js
const api = globalThis.MistvaleBastion
const local = parameters ? api.bind(parameters) : api
const begin = protection.wrap(local.actor(M, ctx, base, record))
const turn = begin(firstPublicView)
const action = turn.next(firstPublicView)
```

parameters 为可选的新版本本地参数对象，不更新时直接使用 api。每局每席独立创建 begin，保留跨轮状态。每轮重建 turn，宿主验证并执行一条指令后，用最新的同席公开视图再次调用 turn.next。宿主提供与原生等价的 Mistvale 规则 M、已知堡垒和视野保护、合法指令校验、基础 AI base、ctx.notify、ctx.fallback 和日志函数 record。视图的地图种子须遮蔽。

仅双人、限次城镇、领主目标在第四轮有一次选策机会。local.policy(x) 仅用于已计算的第四轮公开输入，返回 base 或一个布防方案。实际对局通过 actor 驱动。guard 留守，evade 允许主将先避险再排护卫。小图从第 5 轮、大图从第 6 轮开始，late 再延后两轮，持续五个己方回合。每次移动后重新分配站位。

## 模型边界

只读 advance-cover-run 已闭合的 SEARCH 批。核对源计划、批次链、模型和四种候选的已存轨迹。每批先复原此前批次训练出的实际选策，再从完整已封存前缀训练供后续使用的试用模型。未读取独立比赛，未运行新对局。

原策略需要按邻近局面加权。浏览器只保存必要的 23 维第四轮公开特征和每个中心的 4 个收益系数。两个不同地图均有救回证据才启用相应候选。编译时提前合并胜负变化与超时惩罚，剔除禁用项、零贡献中心以及地图编号、地形、种子、对局结果、动作序列和训练接口。非零的特征中心仍来自公开训练局面，收益系数反映学习到的倾向。该参数压缩不能提供差分隐私保证。暂停状态下无中心并直接回退基础策略。

## 核验

第二批快照有 20 个中心。[模型清单](through-2/95f8ae0414628c4142b2bf0b420f0e344482bb1e2bea212cfbfdc2fa4752eeac/manifest.json)、[逐帧回执](through-2/95f8ae0414628c4142b2bf0b420f0e344482bb1e2bea212cfbfdc2fa4752eeac/checked.json) 和 [断网回执](through-2/95f8ae0414628c4142b2bf0b420f0e344482bb1e2bea212cfbfdc2fa4752eeac/browser.json) 分开保留。逐帧检查用原生规则、同一受保护视图与基础 AI 恢复受控席记忆。对手使用归档指令。原生和不提供网络 API 的 VM 从第一轮重放至最后一条布防指令，核对动作、观测、通知并由引擎执行。未出手时检查到第四轮首令。

| 参数来源 | 选择情况 | 抽查 | 含基础行动 | 布防指令 |
| --- | --- | ---: | ---: | ---: |
| 第一批冷启动 | 16 席全部回退 | 1 席 | 17 | 0 |
| 第一批训练，第二批实际选择 | 15 席 guard-late，1 席回退 | 432924 双席 | 166 | 13 |
| 两批重新拟合后回代 | 26 席 guard-late，6 席回退 | 3 席 | 97 | 14 |
| 单个合成中心强制覆盖 | guard-early、evade-late、evade-early | 各 1 席 | 144 | 24 |

表内动作全部匹配。强制案例只用于检查实现。前瞻检查只抽查一张图的两个席位。第二批历史上实际选择的模型相对原版 9 胜对 8 胜，超时 1 对 0，样本过少，不能据此决定默认策略。重新拟合后的选择来自样本内回代。

断网 Chromium 对 32 个公开输入分别检查其历史模型和当前模型，再用 4 个第四轮真实公开投影视图核对 actor 的扫描和选择，零网络请求。浏览器未重建整套游戏引擎，后续战术动作由隔离 VM 校验。

## 重建

只检查并打包已闭合的第 1 至第 N 批。check 和 browser 后的数字对应同一批次上限，省略数字时各自取最近已封批。若上游正在写入，建议显式指定同一上限。源计划和封存摘要不一致时中止。相同参数文件在后续批次下也有独立目录，原文件不覆盖。

```powershell
node --test tests/mistvale-evolution-inlet-bastion-web.test.mjs
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-bastion-web-check.mjs 2
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-bastion-web-browser.mjs 2
```

check 会先生成包并执行逐帧检查。browser 需要已安装的 Chromium 或本地 Chrome、Edge。两条命令在批次编号后加 `--verify` 可只读复核。仅打包时可用同目录的 `mistvale-evolution-inlet-bastion-web-pack.mjs`。
