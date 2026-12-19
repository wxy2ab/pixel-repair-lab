# Outlook 离线策略建议

仅供手动研究。将 [outlook-web.js](outlook-web.js) 放在本地试验页面同一目录。脚本只创建全局对象 MistvaleOutlook，不联网、不执行游戏命令，也不切换默认 AI。适用双人、限行动次数的领主战第 1 至 14 回合，每席在该回合首条指令前观察一次。

```html
<script src="./outlook-web.js"></script>
<script>
  const outlook = globalThis.MistvaleOutlook
  // 每局每席各创建一次，整个对局保持同一实例
  const nextTurn = outlook.session()
  function suggest(x) {
    const { risk, selected, arm } = nextTurn(x)
    return { alert: risk?.alert ?? false, scores: risk?.scores, selected, arm }
  }
  // 已有公开特征时调用 suggest(x)
  // 游戏提供受保护接口时调用 suggest(outlook.scan(M, v))
</script>
```

- 输入 x 可用 `MistvaleOutlook.schema` 查询全部 80 个字段，均为有限数值。直接传入时由调用方保证局面类型和可见性。缺项、无效值、重复回合或混用席位会抛错。
- `scan(M,v)` 依赖现有游戏的受保护 FFA 观察接口，要求当前己方 side 为 0，seat 为原席位，配置 seed 已清零。须由宿主先应用已知堡垒、视野和迷雾保护。脚本本身无法证明视图已脱敏，禁止传入原始全图状态。不适用的局面返回 null。
- `advice(x)` 返回 scores 和 alert。预警使用 balanced 综合分，阈值 0.26248206926973827。分数反映相对危险，不能当作精确败率。
- `decide(x)` 对应原始 player 排名函数，单独调用会在无预警时也给出候选。实际建议读 `session()` 返回函数的 arm。首次预警选定 selected，包括选定 base，后续每轮重算危险。未预警或无输入时返回 base。base 表示沿用原策略，together 表示集结推进，sprint 表示快速突进。另两种策略 sortie 和 escort 的已知成功地图数不足，本次封存模型会跳过。

## 复核范围

使用 outlook-flow 的 block-1 预封存权重，只导出 hazard 与 player 推理参数。搜索排序、对局记录、标签和指令执行器都未打包。11,993 字节的脚本经断网 Chromium 验证，请求数和 Node 全局对象数均为零。

封存 SEARCH 201–210 的 40 图 80 席共 1005 个公开输入，17 次预警，12 席出现首次预警，其中 6 席选 base，6 席选 together。预警、候选和回合建议完全一致。七项分值最大绝对误差为 1.11 × 10⁻¹⁶。另取批次 205 已存的三种迷雾回放，按原指令还原 70 个观察点。原生受保护接口在隔离 JS 环境执行 scan，浏览器使用对应公开投影和查表接口执行 scan，两者都与存档逐字段相同。这里验证推理移植，未验证默认游戏集成或独立胜率。

详见 [校验记录](outlook-web-verification.json)。在仓库根目录运行以下命令。第一行检查边界，第二行重建并逐项验证现有文件，需要本机 Chromium。

```powershell
node tests/mistvale-evolution-inlet-outlook-web.test.mjs
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-inlet-outlook-web-check.mjs --verify
```
