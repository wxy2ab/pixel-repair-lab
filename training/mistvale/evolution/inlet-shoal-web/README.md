# 浅滩开局研究版

[本地离线 HTML](./70347c186d1f9dc0ae23efdb01301eb1805a6d9f7c2e889151f83d4ede362428/Mistvale-Inlet-Shoal.html) 可直接打开。对局设置中手动选择「浅滩开局研究版」，默认入口未变。文件 50,625,027 字节，无需另装权重。实验不代表胜率提升。

## 开局与可见信息

在双人、三方或四方单图领主战和歼灭战中，首回合行动前按已公布设置和本席阵营一次选择策略。使用旋转前的本人席号与旋转后的本人阵营，绝不读另一席的阵营数组。开放图按场景选模型，限次图用 Purse 加超时风险筛选。base 保留 V13.12 行为，其他走法由同一份 grid.actor 执行。在无首回合记忆的中途接入、远征或缺失必要输入时使用 V13.12。部署参数摘要为 `99ccf152686fc270eb065b700f37089951b6df1429c86105719cb82d62b766ba`。

## 回放核验

[浏览器回执](./70347c186d1f9dc0ae23efdb01301eb1805a6d9f7c2e889151f83d4ede362428/browser-9694b1584b6579d273fb45fec6f7cea469df6e950574164401e328bdc88635cb.json) 来自已封存的 SEARCH 第 205 至 210 批。断网浏览器一次核对全部 648 席的开局输入，全部吻合。按 4 类场景与走法覆盖 30 个组合，逐令回放到终局，0 外部请求。

| 检查 | 回放数 | 受控指令完全相同 |
|---|---:|---:|
| 原模型自然选择 | 13 | 2,920 |
| 仅测试时强制第一选择 | 17 | 2,124 |
| 合计 | 30 | 5,044 |

测试权重只在浏览器内临时替换第一选择，随后恢复并重新核对模型摘要。未修改战术头。对手动作及领主阵亡后的 50 条残军指令从档案复用。回放检查的是选招与执行一致性，不是 30 场新比赛。

[击杀后切换补测](./switch/8e3463a9e1b9647bd7661c64a9ef8734c38b0a5525426ab4bac6722a49f87162/receipt.json) 使用相同成品脚本的独立 VM。选用有实际分歧的 7477 席 0 与 7555 席 1，分别在第 6、7 回合进入后续决策。selector 选择了 chase，另外逐一验证 wheel、chase、rampart、cache。五条额外回放的 782 条指令全部复现，回执保留与 prior 首次实际不同的指令。额外回放未与上表合并。

## 复查

在项目根目录执行以下命令。去掉打包命令的 `--verify` 可按内容寻址生成独立成品，已存在文件只比对。

```powershell
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-shoal-web.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-shoal-web-check.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-shoal-web-switch.mjs --verify
node --import ./scripts/mistvale-evolution-input-cache.mjs --test tests/mistvale-evolution-inlet-shoal-web.test.mjs
```
