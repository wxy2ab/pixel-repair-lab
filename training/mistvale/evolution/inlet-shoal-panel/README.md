# Shoal 独立 DEV 图库

只预留地图和换席协议，不产生任何对局。使用 rank-dev-1 的 15081–15090 共十个完整批次，按原采样顺序保留所有规则、阵营和地形，未替换任何批次。360 张地图，双人、三人、四人各 120 张，合计 1,080 席。领主和歼灭各 180 张，战争和城市各 180 张。迷雾三档各 120 张。不限城镇操作 120 张，限 1 次 150 张，限 2、3、4 次各 30 张。

排除范围由旧 Advance 协议所列历史图库、Supply 原预留图、后续 Corridor 96 张搜索图和 Advance 的完整 64 个批次组成。旧 Advance 使用了 256 张双人图，连同其余 2,048 张未选地图一起排除。共核对 39,319 份历史地形指纹和 30,811 个可枚举的旧种子。部分早期地图库仅有指纹；SEARCH 另由种子命名空间隔离。新图内地形和种子分别唯一，与已知集合无冲突。全程只读旧采样和图库元数据。

```js
import {queue} from './scripts/mistvale-evolution-inlet-shoal-panel.mjs'
const {maps,key}=queue()
```

每张图有 `index,i,config,terrain,players,seats`。清单 key 为 `0a8f527560654ef47209479912f8e001dae261a445e4c9ed7332f20472e29b16`。使用同图同席原始开局、相同的初始战斗随机流和公开观察边界，其他席由 V13.12 执行。开赛前冻结候选及分析方法，分人数统计，所有计划席位都计入分母，超时算未胜。同一图不同席的结果有关联，做配对区间时整图抽样。保留此批 DEV 的独立性，不把结果反馈训练。

```powershell
node scripts/mistvale-evolution-inlet-shoal-panel.mjs --status
node scripts/mistvale-evolution-inlet-shoal-panel.mjs --verify
node --test --test-isolation=none tests/mistvale-evolution-inlet-shoal-panel.test.mjs
```

`--status` 只读核对封存文件。`--verify` 重新生成旧 64 批及新 10 批的地图，不执行 AI 指令。初始 `--reserve` 在生成候选批次前先封存采样协议，同一引用下的文件只允许内容完全一致。
