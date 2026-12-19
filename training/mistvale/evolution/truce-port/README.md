# 双头决策器的离线候选

固定 [truce-cycle](../../../../scripts/mistvale-evolution-truce-cycle.mjs) 第 35 批完成后的 `book(35).player`。导出时校验它与原模型的 `portable(model)` 逐个参数相同。只含 shield、wait 两组各 29 个线性系数和公共特征、分数、选择函数。没有接入现有网页、默认 AI 或发布版。

[直接使用 truce.js](candidate/584a04c344c21aa0325d94f0265144f16f56667f02790c937e0cb0b6ba6ca0fc/truce.js) 为 3,376 字节，内嵌全部权重，不需下载依赖或加载其他数据。另存的 [weights.json](candidate/584a04c344c21aa0325d94f0265144f16f56667f02790c937e0cb0b6ba6ca0fc/weights.json) 为 1,241 字节。[导出清单](candidate/584a04c344c21aa0325d94f0265144f16f56667f02790c937e0cb0b6ba6ca0fc/manifest.json) 单列文件哈希与模型来源。样本编号、地图标识、实际战斗结果、重搜参数、优化器状态和训练记录均未写入可执行文件。

## 调用

将 `truce.js` 作为普通脚本引入本地页面。模型接收 [truce-play.point](../../../../scripts/mistvale-evolution-truce-play.mjs) 定义的当前公开提案。调用方负责判断时机并执行返回的策略。这个文件只做选择，不包含局面侦测、行动执行器或游戏引擎。

```html
<script src="./truce.js"></script>
<script>
  function chooseTruce(publicProposal) {
    return MistvaleTruce.select(publicProposal)
  }
</script>
```

- `MistvaleTruce.select(p)` 返回 `base`、`shield` 或 `wait`。无触发点传 `null` 返回 `base`。分数必须严格大于 0.025 才替换基础策略，两头达到相同的更高分时优先 shield。
- `MistvaleTruce.features(p)` 给出 29 维特征。`MistvaleTruce.inspect(p)` 返回 `{x, shield, wait, choice}`。这两种调用都要求存在提案。
- 输入仅取 `cap, players, others, cover, round, visible, support, army, ready, evade, ratio, threat, attackers, kill, loss, gold, points, away` 的有限数值，布尔字段 `fog, spent` 与 `stored` 内的 `elixir, tailwind, skyhorn, potion`。其中 kill 和 loss 是当前交战预测概率。缺失、非法数值会报错。原提案中的具体指令、目标 ID 和其他多余字段无需传入。

## 对拍

[第 33–42 批全量复验](checks/6c70b530ae2c65c02b1f30977575756152ff3cf2c06f55fcff40e198c4108b42/summary.json)覆盖 420 席，264 个触发点全部与原函数一致，断网 Chromium 没有发起网络请求。冻结模型分别选择原策略 148 次、补防 89 次、暂停推进 27 次。以下保留分批验收过程。

[第 33–37 批记录](checks/239ecb5f753a437a5ae564c1779e8033b85f7db61cbe4be51c362861d9b2d3dd/summary.json)覆盖 210 席的全部 129 次公开决策机会。没有机会的席位未进入策略对拍。传给浏览器的只有当前公开输入字段。原函数、禁用 Node 接口的独立 JavaScript 环境及 Chromium 158.0.8127.108 输出全部相同。每次逐项比对特征、两个原始分数与选择，不做近似舍入。浏览器离线、禁用服务工作线程、限制脚本哈希并阻止联网，观察到 0 个网络请求。

| 训练批 | 机会数 | base | shield | wait |
|---|---:|---:|---:|---:|
| 33 | 29 | 14 | 9 | 6 |
| 34 | 22 | 10 | 8 | 4 |
| 35 | 22 | 11 | 7 | 4 |
| 36 | 27 | 12 | 13 | 2 |
| 37 | 29 | 18 | 9 | 2 |
| 合计 | 129 | 65 | 46 | 18 |

第 33–35 批参与过拟合；这里将同一冻结模型应用于每一批，检验部署计算的一致性。该结果不能证明策略提高胜率，也没有复核完整浏览器对局。另保留[第 33–36 批初验](checks/f31b027f1141c9f6f07be97e1687ef09da2090b81a117af4b2b4e132b1c20c2a/summary.json)。

## 复验

```powershell
node --test --test-concurrency=1 tests/mistvale-evolution-truce-port.test.mjs
node scripts/mistvale-evolution-truce-port-bundle.mjs --verify
node scripts/mistvale-evolution-truce-port-check.mjs --verify --through 42
```

不指定 `--through` 时检查当前所有已封存的 truce 训练批。新增批次或更换浏览器版本后，先不带 `--verify` 保存新的内容寻址记录，再加 `--verify` 重复核对。可执行候选始终锁定第 35 批权重。
