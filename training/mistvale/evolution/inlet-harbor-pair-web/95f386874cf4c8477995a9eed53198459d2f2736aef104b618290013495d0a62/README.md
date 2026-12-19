# 港湾开局研究版 · Rolling

[离线试用页](./Mistvale-Harbor-Pair-Local.html)使用 [360 张 DEV 地图的 rolling 候选](./candidate.json)。此模型仍在开发评测阶段，未替换正式 AI。导出过程读取冻结的 SEARCH 训练状态，不读取 DEV 对局或成绩。

直接用浏览器打开 HTML。在普通单图远征第一轮打开托管，启用大地图模型，手动选「港湾开局研究版」。保持「均衡」「辅助培养」和自动选择对手，再点「托管一回合」。托管会保存游戏。研究版只在开局判断是否换用另一条路线。

该目录的 live.json 保留 464 个公开输入对应的模型参数。只发布 rolling 实战头和已有执行器，评分采用面板的固定 neutral 规则。没有嵌入回放搜索头和分组 auto 选择器。源模型按 live、arms 的顺序序列化，打包时按 arms、live 排序。打包时逐字段比对了两者。

- [原生与隔离 VM 对照](./vm-2baf1e92f31b243b64d61aeca50a3ec059dce7a4c07a6f96bcd606ff147a8913.json)覆盖已封存的 648 个 SEARCH 席位和 3,780 个候选评分，全部与原生结果一致。按人数各取一局自然换策样例，全局受控方共 265 条指令逐条一致。
- [真实 Chromium 断网记录](./browser-8a7f224788fae7aeb861d8e6c37f4eb6cf2e103255609340a238e6f3f2591cf4.json)覆盖双人、三人、四人各一局普通远征首轮，共 69 条指令。四人局将 prior 换成 selector。三局均进入第 2 轮且局面合法，无外部请求。

上述测试验证推理和执行一致性，不估算胜率。复验时在项目根目录运行以下 PowerShell 命令。

    node scripts/mistvale-evolution-inlet-harbor-pair-web-rolling.mjs --verify
    $env:HARBOR_BROWSER_KEY='95f386874cf4c8477995a9eed53198459d2f2736aef104b618290013495d0a62'
    node tests/mistvale-evolution-inlet-harbor-pair-browser.test.mjs
