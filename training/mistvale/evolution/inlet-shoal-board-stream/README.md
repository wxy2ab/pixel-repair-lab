# 连续批次的开局公开棋盘

与[历史提取器](../inlet-shoal-board/README.md)使用同一 `first()` 和同一组 188 个字段。仅处理 shoal-series 已生成 `closed-b.json` 的 SEARCH 批次。按 ticket-b 的 maps 顺序逐图读取，使用每张图已验证的基线回放，只重放取得首令前局面所需的前缀。每批保留全部 36 图、108 席，首轮无动作时 x 为 null。整队列共 30 批，3,240 席。

```js
import {read,root,status} from './scripts/mistvale-evolution-inlet-shoal-board-stream.mjs'
const rows = read(1) // [{i,seat,x}]
```

有效[配套计划](a82b049c8803fcd666d02cd15a00e512c447fc844152ff4bd1f94478ba3631a8/plan.json)下，先写 `b.json` 再封 `page-b.json`。后者记录前页、原封存批、队列票据、字段顺序、行内容及动作前缀摘要。每次续跑只校验已封页，不重复重放。缺少上游封存时仅轮询收据，满 30 批后写 summary 并退出。前瞻检验应在读取本批任何结果前锁定预测模型，完成时间以双方的独立收据为准。

```powershell
node scripts/mistvale-evolution-inlet-shoal-board-stream.mjs --status
node scripts/mistvale-evolution-inlet-shoal-board-stream.mjs --read 1
node scripts/mistvale-evolution-inlet-shoal-board-stream.mjs --verify 1
node scripts/mistvale-evolution-inlet-shoal-board-stream.mjs --follow
```

最后一条仅供跟随进程已停时恢复。把 STOP 文件放在当前计划目录可请求结束。日志在 `log/20261218-233941.out.log` 和同名 err.log。较早的 233921 日志及 64dafc0f 开头的目录记录了首次启动时的变量重名错误，未产出任何样本。
