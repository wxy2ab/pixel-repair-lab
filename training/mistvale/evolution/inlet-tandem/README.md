# #112 三方明图 4045/2 的跨回合接应

原对手为两席 V13.12。基线为 inlet-march/02fa2e7a8ae4b5eb701ba61b87681b3e626232ad39785e023b392977bcc1c06c 的 plan-1-solo，地图、战斗条件和引擎未变。训练席位仅增加一个解。此前 inlet-finish-next 的未解结论保留，当前目录另存前移搜索的证据。

[汇总索引](index.json) 含 34 次实战、32 条不同轨迹、18,146 条原生回放命令。24 次完成至少一次击杀，3 种收尾在第 8 回合获胜，均损失 3 个单位。没有访问独立开发集，没有使用后续结果、隐藏敌情或随机流选动作。这些为同图同席结果，不能估计新图胜率。

| 批次 | 候选数 | 结果 |
|---|---:|---|
| [stage](cc87475b35da63bb4276a9bd25932468a0744e9a06c0cfb5797f7728e097c43f/rows.json) | 12 | 首攻和后续接应分队，2 次取得首杀，未胜 |
| [pair](24b6c76b576a1e2adc663df8f8ab67aa976501c63d7b63364c442dcd095fa025/rows.json) | 12 | 保留骑兵原有路线，接应队延后分流，12 次首杀，未胜 |
| [chase](bbaf1379cabcc86ed0767cc9f2155d6fc0bc61cc52ba7224f7fff39e9b298316/rows.json) | 10 | 10 次首杀，pass、forward、screen 获胜 |
| [旧观察器独立复验](e5f327cecf88e169beeec23bd9d8a3d873ff60391dcfc63fbb9ea7594af9b7c5/rows.json) | 3 场复核 | 1,260 条动作及完整 one 摘要全部一致 |

三种胜法与基线前 163 条动作相同。第 3 回合开始将有法术输出的远程单位和伴随单位引向第二名敌将的预计接战区。第 6 回合骑兵首杀，第 7 回合骑兵靠号角二击，保留军令给下一轮。第 8 回合法师冲锋，普通攻击预览 17×4，单次击杀率约 19.39%，被反杀概率约 62.55%。实战敌将 53→1，法师阵亡。祭司在同回合补刀，敌将未获得升级回血机会。

| 路线 | 接应安排 | 祭司行军药 | 射击时余资 | 最后一击的条件击杀率 | 总动作 |
|---|---|---:|---:|---:|---:|
| later | 祭司按原速度追赶 | 3 | 余 9，未入射程 | 无 | 见索引 |
| pass | 法师换用火晶石后，祭司穿上靴再补移动 | 3 | 9 | 98.37% | 422 |
| forward | 第 7 回合先前移，无需转交靴 | 3 | 9 | 96.77% | 423 |
| screen | 提前前移并转交靴 | 2 | 24 | 98.37% | 415 |

条件击杀率按末将已剩 1 点生命的公开局面在出手前计算，不代表全局胜率。取消校准的 frugal 虽多留 13 资源，法师出手后的剩余敌将生命反而是 10，祭司打至 3，仍败。单看命中率不能评价校准的全部作用。

候选接口为 scripts/mistvale-evolution-inlet-tandem-handoff.mjs 的 handoff(M,ctx,base,create,q)。create 接受新的通知上下文并返回原有回合控制器。先按机动、火力和射程分首攻及接应角色，再按公开目标、资源和合法动作选择接战点、补给和应战。此版沿用开局的职责分配，接战位置和用药随局变化，尚未在其他地图证实效果。

台账建议只收入旧观察器的 screen。通过 cairn-arena.get(dir,'rows') 读取数组，取相应的 arm，查 verified(dir,r.key,get(dir,'plan').map,r.seat,r.arm)。其 link 应等于 r.link，prior 是修正视野归档对应的 link。首次实战均用 protectedView 保护所有席位。三场获胜都重新从头决策，另按原 observer 复核，并独立封存原 observer 的实际轨迹。

```powershell
node scripts/mistvale-evolution-inlet-tandem-stage.mjs --verify
node scripts/mistvale-evolution-inlet-tandem-pair.mjs --verify
node scripts/mistvale-evolution-inlet-tandem-chase.mjs --verify
node scripts/mistvale-evolution-inlet-tandem-legacy.mjs --verify
node scripts/mistvale-evolution-inlet-tandem-audit.mjs --verify
```
