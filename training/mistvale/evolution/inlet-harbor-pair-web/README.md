# 港湾开局研究版

使用 [Mistvale-Harbor-Pair-Local.html](./0c554c85e2fa3fd2e387ca731c1ecbebd76a017a7c66432a97ab9e43a711bcb5/Mistvale-Harbor-Pair-Local.html)。这是独立的试用页面，不修改正式 AI。页面包含完整游戏，使用浏览器打开即可离线运行。

在普通单图远征的第一轮打开托管，打开大地图模型开关，手动选择「港湾开局研究版」。保持「均衡」「辅助培养」和自动选择对手，再点「托管一回合」或「连续托管」。首次决策按局面选取路线，后续执行所选方案。开启托管会保存当前游戏。

## 适用范围

原始研究包 9d4bbf7c 的席位适配只对带物理编号的对局有效。普通单图远征没有这个编号，原包在菜单选中后实际执行原版。当前 0c554c85 包只在普通己方远征缺少编号时使用第 0 席。保留 FFA 物理席位和原有视野保护，不为多阶段和非首轮的开局补造信息。

模型来自已冻结的 SEARCH 研究模型。输入由 27 个规则字段、188 个局面字段、249 个角色矩阵字段组成。live.json 只含字段名、原版胜负与超时率预测、四组行动选项及实战预测头。对每个方案按胜率减 0.4 倍超时率打分。只有超过原 Shoal 方案 0.015 才换策。原有 Shoal 评估器和执行器一并放在独立 JS 和 HTML 中。搜索调度器、已完成场次的标签和回放均不打包。

## 浏览器实测

使用临时无界面 Chromium 158.0.8127.108，禁用网络和服务工作线程。只载入本地文件。用游戏引擎创建远征并在临时浏览器载入，点击实际托管菜单，旁听模型输出并核对进入第 2 轮后的状态。未强制指定路线。

|样例|双人|三人|四人|
|---|---|---|---|
|[原包复现](./9d4bbf7cdd785cc56c20a76385c7755df8f4a85518bba9bce3d877ed38c73163/browser-fb9e577ffcdafde7b93bf74a4e2d35343e72d3e026166481ca4ff17d95495702.json)|未选策|未选策|未选策|
|[适配后同三局](./0c554c85e2fa3fd2e387ca731c1ecbebd76a017a7c66432a97ab9e43a711bcb5/browser-33d87c8eed8ae6678115c4d226d400037d3fcfd733123268d77828320924865e.json)|base，9 条|selector，26 条|prior，34 条|
|[另三局](./0c554c85e2fa3fd2e387ca731c1ecbebd76a017a7c66432a97ab9e43a711bcb5/browser-d2b759db565b98e148ade4146a7c5eec25b3c2e0a6488720a25fbb5386da8d35.json)|base → caravan，11 条|base → caravan，10 条|guild → caravan，10 条|

六次菜单托管共 100 条指令，包括结束回合。后三局使用历史上有换策的场景配置，逐局把浏览器的 464 个输入值交给原生推理函数，核对每个方案的概率和选择。冒烟测试只覆盖首轮，不能据此推断胜率。

[另行复核 FFA 回放](./0c554c85e2fa3fd2e387ca731c1ecbebd76a017a7c66432a97ab9e43a711bcb5/vm-9c2d9f59c1c08df96ac1859280b24990627ff1a68847af3a591f5afdbc8bd885.json)。在隔离 VM 中重算第 205 至 210 批的 648 个席位、3,780 条候选结果，均与原生推理相同。三局带物理席位的原始记录共 298 条受控方指令逐条一致。

## 复验与新模型

在仓库根目录执行以下命令。浏览器测试使用临时上下文。设置 HARBOR_RECORD=1 可额外写入按内容摘要命名的收据。

    node scripts/mistvale-evolution-inlet-harbor-pair-web-local.mjs --verify
    node tests/mistvale-evolution-inlet-harbor-pair-browser-local.test.mjs
    node tests/mistvale-evolution-inlet-harbor-pair-browser-ffa.mjs --verify

用 PowerShell 复验适配前后的同三局。

    node tests/mistvale-evolution-inlet-harbor-pair-browser.test.mjs
    $env:HARBOR_BROWSER_KEY='0c554c85e2fa3fd2e387ca731c1ecbebd76a017a7c66432a97ab9e43a711bcb5'
    node tests/mistvale-evolution-inlet-harbor-pair-browser.test.mjs

新发布时从 scripts/mistvale-evolution-inlet-harbor-pair-web-local.mjs 导入 pack，调用 pack(live) 创建独立内容寻址目录，pack(live,true) 重新构建并核对输出字节。允许同结构模型改变字段顺序、树数量、切点和叶值，支持传入完整的 matrix.value 并去掉搜索头。调用方应先验证上游训练收据。新权重需要重新进行验收。
