# 远程与机动队抢先集火

从限次领主战 SEARCH 旧策略未胜的席位中选取两张最早落败的图。保持原始起始棋盘、战斗随机状态和 V13.12 对手，每个候选从头重打，所有新胜再次从头重算。游戏决策只使用受保护的公开观察、合法指令与本方资源。全部 38 个尝试和失败轨迹均保存。按同图同席的 `y.hash` 去重得到 37 局，其中 6 局获胜。两图经过专门调参，结果不能用于估算独立地图胜率。

| 训练席位 | 同席原版 | 尝试数 / 独立轨迹 / 胜 | 最好记录 |
|---|---|---|---|
| 7296 席 1 | 第 9 回合败 | 8 / 8 / 5 | [wait](./e26cbb2e6bb66a867e8da1183aba2afc97d9cc5a7045b58419818e90feab70be/case-7.json) 和 [reserve](./e26cbb2e6bb66a867e8da1183aba2afc97d9cc5a7045b58419818e90feab70be/case-15.json) 第 7 回合胜，零损失 |
| 7254 席 1 | 第 10 回合败 | 30 / 29 / 1 | [late8](./4d50e9c02a19c26ec70f2edbed38ae0ab3975fc6b5e9465c29b0aaaeb3ddaeee/case-6.json) 第 8 回合胜，损失 3 |

7296 原局中，敌军第 9 回合使用三份风行香，五次攻击我方主将。我方第 8 回合转向拦截一名骑兵，三份风行香尚未动用。wait 从第 6 回合改为推进，第 7 回合使用两份风行香，骑兵和两名弓手集火获胜。提前一轮全军推进的 [column](./e26cbb2e6bb66a867e8da1183aba2afc97d9cc5a7045b58419818e90feab70be/case-1.json) 落败，同轮让远程和高速兵先走的 [wing](./e26cbb2e6bb66a867e8da1183aba2afc97d9cc5a7045b58419818e90feab70be/case-3.json) 却能以损失 1 获胜。

7254 的 [column](./e26cbb2e6bb66a867e8da1183aba2afc97d9cc5a7045b58419818e90feab70be/case-2.json) 和 [late8](./4d50e9c02a19c26ec70f2edbed38ae0ab3975fc6b5e9465c29b0aaaeb3ddaeee/case-6.json) 从第 5 回合推进，到第 7 回合首次用香之前指令完全相同。前者立即用两份风行香，仅骑兵赶到攻击主将，第 12 回合败。后者先结束回合，次轮实际制作第三份香，骑兵先突进，两名弓手随后抵达并击杀。风行香恢复尚未攻击的部队移动力，已攻击单位不能靠风行香再次攻击。这两场胜利没有使用逆流沙漏或云海号角。单纯延后出击、增加高速兵和 [绕行](./6920bf2a178f7af2f804a355647991492085a7cb61ef33ca8e98ce047220ff91/summary.json) 也有大量失败。后续可把不同兵种到达同一目标所需的真实路径成本与剩余加速次数一起作为放行条件。

## 策略与复核

调用 `raid(variants.find(t=>t.name==='wait'))` 或 `horse(attempts.find(t=>t.name==='late8'))`，分别从 `mistvale-evolution-inlet-ferry-raid.mjs` 和 `mistvale-evolution-inlet-ferry-raid-horse.mjs` 导入。均为 `(M,ctx,base,record)=>view=>turn`，不依赖地图号、种子或敌方背包。控制器沿用 V13.12 的经济起手，重新核对可见主将、实际射程、落点与合法补给。出击回合是实验参数。late8 使用额外的风行香储备逻辑，因此不能将跨局差异全部归因于回合数。

在仓库根目录依次复核。测试重验计划、回执、指令、终局和两张图的关键分歧，三条 `--verify` 命令可逐批重复原生实战。每批的 `case-N.json` 由 `key` 和 `link` 关联到同目录 `<地图号>/games/` 中的完整原始轨迹。

```powershell
node --v8-pool-size=1 --import ./scripts/mistvale-evolution-input-cache.mjs --test --test-isolation=none tests/mistvale-evolution-inlet-ferry-raid.test.mjs
node --v8-pool-size=1 --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-ferry-raid-trial.mjs 16 --verify
node --v8-pool-size=1 --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-ferry-raid-flank-trial.mjs 12 --verify
node --v8-pool-size=1 --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-ferry-raid-horse-trial.mjs 10 --verify
```
