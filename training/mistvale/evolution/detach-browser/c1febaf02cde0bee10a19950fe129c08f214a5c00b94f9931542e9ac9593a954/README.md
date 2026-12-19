# 协同集火实验

双击 Mistvale-Detach.html 即可离线试用。进入大地图托管设置，开启「大地图指挥」，选择「协同集火实验」，使用均衡、辅助培养和自动优先对手，再托管一回合。托管会自动存档。按 Esc 或点「接管部队」可停止。默认 AI 和其他离线页均未修改。

## 何时接管

沿用分阶段布阵和近战控制器。领主战在己方回合开始和部分补给使用后，尝试给不同攻击者分配互不冲突的射位。先检查公开可见的敌方领主，再评估攻击收益、反击风险与第一人让位后的协同空间。实际行军后重新检查能否出手。歼灭战继续使用原分阶段控制器。

原生与浏览器使用同一份部署代码、意图参数和 Shared 回退。已对照预先登记的候选摘要 bb1a92ea8c7b9b776fdd5543a55091da23c20299d750a318f5485d35623afbc1。训练局、敌方指令与胜负没有写入试用页面。

## 断网执行复核

在 3 个会触发集火的双人领主战训练样本上，分别从开局用原生引擎对 V13.12 运行。Node 推进各方轨迹，断网 Chromium 逐步接收当时的公开观察。总计 190 条己方命令和 9 次集火决策一致，核对内容包括目标、射位、攻击者、预期伤害和分配数。

图 / 席位 | 视野 | 截至回合 | 核对指令 | 集火决策 | 军令 / 移动 / 攻击
---|---|---:|---:|---:|---:
456/0 | 无雾 | 7 | 89 | 4 | 0 / 4 / 4
420/0 | 无雾 | 9 | 89 | 2 | 0 / 2 / 2
315/1 | 部分雾 | 10 | 12 | 3 | 1 / 2 / 2

图号和席位从零起算。无雾样本核对到所列回合的全部己方命令。雾中样本按轮核对首次交回 Shared 前的自定义命令，保留未知地形遮罩。未验证雾中 Shared 后续行动，也不能据这三局估计胜率或断言多方对局表现。

## 复核

    node scripts/mistvale-evolution-detach-port.mjs --verify
    node scripts/mistvale-evolution-detach-port-fixtures.mjs --verify
    node scripts/mistvale-evolution-detach-port-browser.mjs --verify
    node --test tests/mistvale-evolution-detach-port.test.mjs

页面及源码摘要见 detach-portable.json。训练轨迹保存在 training 子目录，浏览器验证记录见 browser-c6f44080b49b301746e58690804a7c7bb0e19745dffdf208856551b9e8c5b105.json。
