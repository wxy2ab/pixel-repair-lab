# 对手模式的权重

网页游戏的「对手模式」使用第六、七轮验证过的玩家。它在开局前用合法信息把一批打法各推演 16 回合，由价值网络估计胜算，再选一种打完整局。第六轮确认了这种玩法，第七轮把「深度推演」的盘数减到约三分之二，强度没有变。规则和验收标准见[第六轮](../evolution/INLET-RL-LEAGUE-ROUND6.md)和[第七轮运行单](../evolution/INLET-RL-LEAGUE-ROUND7.md)。

| 文件 | 内容 | 来源 |
| --- | --- | --- |
| `shoal.json` | Shoal 的权重。打法菜单和默认打法由它给出 | 已登记的正式版本，`JSON.stringify` 后的 SHA-256 为 `99ccf152686fc270eb065b700f37089951b6df1429c86105719cb82d62b766ba` |
| `value.json` | 估计胜算的价值网络，5 个线性模型取平均 | 第六轮回传包里的 `networks/all.json`，文件 SHA-256 为 `1433ebbd8d3b992c501660908d01a167dca7a6aa09a7eb85edf5d40cc986567c` |

## 实测强度

两轮各在没有用于训练的新图上打，第六轮 360 个座位，第七轮 540 个，每个座位 8 局，其余座位都由 v13.12 控制。下表是该座位的胜率。

| 玩家 | 平均推演盘数 | 第六轮 | 第七轮 | 对手模式里的等级 |
| --- | --- | --- | --- | --- |
| v13.12 | 0 | 34.2% | 32.0% | 常规 |
| Shoal | 0 | 37.8% | 没有测 | 未单独提供 |
| 推演归档打法 | 约 40 | 45.6% | 没有测 | 推演 |
| 推演扩充后的打法，原来的分法 | 86 | 48.9% | 49.4% | 2026 年 12 月 25 日以前的深度推演 |
| 推演扩充后的打法，省盘的分法 | 55 | 没有测 | 49.2% | 深度推演 |

这些对局的对手都是 v13.12。对手换成别的打法时还剩多少优势，由[第八轮](../evolution/INLET-RL-LEAGUE-ROUND8.md)来量。与真人对下的强度还没有测过。提前点「不等了，直接开战」时，推演不完整，强度低于表中数字。

## 修改与重新打包

`games/mistvale/rival.js` 是生成文件，不要手改。入口在 [scripts/mistvale-rival.mjs](../../../scripts/mistvale-rival.mjs)，推演回合数 `LOOK` 和每一步给几种打法打几盘的 `STEPS` 也在那里。改动入口、权重或它引用的播放器后，重新生成并核对：

```
node scripts/build-mistvale-rival.mjs
node --import tsx --test tests/mistvale-rival.test.mjs
```

测试会重放训练机记录的六盘推演和一局实战，走法必须逐条相同。浏览器里的后台线程、续局和结算由 `tests/mistvale-rival-ui.test.mjs` 检查。设置环境变量 `MISTVALE_BUNDLE=1` 后，同一组测试改用 `node scripts/package-mistvale.mjs` 生成的单文件版。

同一盘推演在 Node 和 Chrome 里偶尔会有一步不同，因为两者的 `exp`、`log` 最后一位可能不一样。比较浏览器版本时看胜率，不要比较指纹。
