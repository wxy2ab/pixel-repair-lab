# 第二轮重搜的胜局增量

范围固定为 search 的 216 张训练图、648 席，全部对手为 v1312。按地图与席位分别保留最佳轨迹。这里允许事后挑选方案，数字衡量胜局库覆盖率，不能用来推算单个控制器的在线胜率。

从 [第 300 次的旧索引](../../tempo/index/087d711685ab109c36d74d970079ffd9d41c706873ade3afbb1afc49c2ce0018/summary.json) 接续。先执行原索引验证，再按原始 253 席顺序还原第一轮及剩余 235 席的第二轮。每一步重新核对对手、地图、席位、候选选择、请求、指令哈希和结果，核对发布的检查点。对第 300 次之后的每份胜局，按原生引擎重放完整指令到终局，核对初始战斗随机数及胜方。新轨迹不能让旧胜局降级，按回合数更少、同回合损失更少的顺序替换，完全相同则留旧档。

| 统计时点 | 有胜局的席位 | 全席均有胜局的图 | 未解席位 |
|---|---:|---:|---:|
| 旧索引 300 | 425 | 68 | 223 |
| [检查点 400](88b2292b77977f0392b1d88385398c6a2d59874871180c3e4b50357c1b92a18d/summary.json) | 432 | 70 | 216 |

检查点 400 前新增 8 条可重放的胜轨。其中 7 个席位首次翻胜。图 385 席 1 的原 joint 方案 39 回合、损失 46，新 deploy 方案 33 回合、损失 22，计为改善。按人数，双人 110 / 144、三人 148 / 216、四人 174 / 288 席已有胜局。

[检查点 420](742efb68ce309463556cd1b1ada8816b71e20a8f83d1796d2413636ee9dbb24c/summary.json) 已累计复放 9 条新胜轨，仍保留 432 席胜局。第 404 次尝试的图 470 席 2 用 deploy 48 回合、损失 69，原 joint 33 回合、损失 29，故沿用旧胜。后续检查点按同样标准独立生成。

每个哈希目录包含 plan.json、attempts.json、rows.json 与 summary.json。plan 固定原始版本、父档与检查点，attempts 保存包括失败在内的完整尝试索引。rows 每席一条，胜局的 witnessed.path、proof、link 绑定原始命令文件和来源。summary 的 fresh、refinements、kept 相对第 300 次的旧索引，additional 与 refined 仍沿用旧索引最初的 beacon 基准。原始失败对局仍在来源库。

在仓库根目录从单一进程执行核验。最后一条命令等源目录发布 pass-2.json 且追踪器完成后再用。

```powershell
node --test --test-isolation=none --test-concurrency=1 tests/mistvale-evolution-relief-ledger.test.mjs
node scripts/mistvale-evolution-relief-ledger.mjs --through 400 --verify
node scripts/mistvale-evolution-relief-ledger.mjs --through pass-2 --verify
```

`--follow` 使用单进程锁，每隔 15 秒只查看已发布的检查点和 pass-2.json。收到最终文件并校验后退出，连续 90 分钟无新检查点或任何校验失败时停下并报错。重新启动会复核已写入的哈希目录。只做归档，不重启搜索、不自动部署。
