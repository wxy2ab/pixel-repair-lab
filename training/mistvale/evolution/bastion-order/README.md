# 首次未胜后的训练重试

[第 39–40 批时间回测](reports/be2e2f32d7c9ee8a2c0b0c1c9d6a24b36147065e5d35e52e5cf45b0d334fa864/README.md)衡量离线搜索。第 39 批作为冷启动，第 40 批仅使用前一批标签。第 41 批另保留了[方向备选对局生成前的预测清单](ahead/a569e5b8400336b9ea4caf1540f9498068ec4381cd7fc39e6d4035184d3bc179/predictions.json)和[提交摘要](ahead/a569e5b8400336b9ea4caf1540f9498068ec4381cd7fc39e6d4035184d3bc179/commit.json)。

## 复核

在仓库根目录执行。脚本重放旧指令来核对原局可观察的方向切换窗口，所有重试结果取自已有训练档案。

```powershell
node --test tests/mistvale-evolution-bastion-order.test.mjs
node scripts/mistvale-evolution-bastion-order-report.mjs --through 40 --verify
node scripts/mistvale-evolution-bastion-order-ahead.mjs --index 41 --verify
```

## 延续

第 41 批方向对局完成封存后，先执行下面三条，第二条要求预先封存的所有席位次序与回测次序完全一致。

```powershell
node scripts/mistvale-evolution-bastion-order.mjs --through 41
node scripts/mistvale-evolution-bastion-order-ahead.mjs --index 41 --compare
node scripts/mistvale-evolution-bastion-order-report.mjs --through 41
```

后续批次把 41 替换为新批号。若该批只有原局，之前的方向批均已复核，可先运行 `node scripts/mistvale-evolution-bastion-order-ahead.mjs --index 42`。已产生重试结果的批次不能追称为事前预测。

## 接口

`scripts/mistvale-evolution-bastion-order-policy.mjs` 的 `rank(model, scene)` 返回候选次序 `order` 和各步历史支持情况 `details`。空模型为数组 `[]`。首局获胜直接停止。每个未胜席位只传自己的原局信息，`scene` 在 `observations/<摘要>/rows.json`。训练调用 `update(model, completedRows)` 返回新模型，只在同批所有地图和席位封存后调用。输入行格式见主脚本中按键合并的原局行与 `labels.json`。

`batches/<摘要>/next.json` 是该批更新后的模型。历史权重按有失败席位的地图归一，动作和胜负对照仍按实际席位统计。后验最优次序只供比较，未用于选取当批动作。
