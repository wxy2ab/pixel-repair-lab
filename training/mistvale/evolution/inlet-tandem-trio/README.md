# #100 三人明图 3625/2

本席沿用旧版 inlet-march 的 plan-1-solo，保留原图、原战斗初始条件和两席 V13.12 对手。所有席位的策略以 protectedView 遮挡，重放仍走原生引擎。只访问训练资料，未改变正式 AI。胜法仅对同一训练席有效，尚无独立图泛化证明。

[20 次实战索引](index.json) 含 18 条不同轨迹，8,302 条原生回放命令，11 次完成首杀，2 次获胜。台账只新增 1 个已解席位。

- [open](26817ffe04e37acac3d0b195e3aa650eed0087634f485fba88d560776dae7edf/rows.json) 的 flurry 第 2 回合把法师转向第二目标，避免接应队在首杀前全部阵亡。第 4 回合优先升学院和训练骑兵连击。第 5 回合骑兵冲锋并用号角二击，第一将生命 56→34→0。第 6 回合第二将 56→27，第 7 回合回血至 50，法师再次攻击后仍剩 18。
- [main](9fec9abd31fd50a62bdac85d02203c3a8556dd21c2af130c78a284259b0a927f/rows.json) 的 thrust 与 assault 从第 131 令开始偏离原局，共用上述首杀策略。thrust 让骑兵选第一个晋升分支，在第 6 回合赶赴末将，保留号角费用，先冲锋再用号角，末将 56→17→0。共 336 令、损失 2。assault 第 6 回合先集结并安排主将避险，第 7 回合骑兵冲锋、二次出击，末将 56→14→0。共 365 令、损失 2。最后的伤害均来自骑兵，接应分队存在不代表其直接贡献了最后一击。
- [原 observer 验证](4391450b8cec6a9539fcd2707376cf6cc2bd2d43fce9cd9d51baf42afda2b660/rows.json) 两个胜局重新从头决策与原生回放，701 条指令、内部决策记录与保护视野实测全部一致。台账建议取 thrust。用 get(dir,'rows') 的 r.key、r.arm、r.seat 和 get(dir,'plan').map 调用 cairn-arena.verified(dir,r.key,map,r.seat,r.arm)，检验 r.link，r.prior 对应修正版视野的主记录。

策略由 scripts/mistvale-evolution-inlet-tandem-trio-launch.mjs 的 trio(M,ctx,base,create,q) 实现。候选只根据当前可见目标和选项分配角色与资源，不引用未来动作、存档指令或战斗随机流。

```powershell
node scripts/mistvale-evolution-inlet-tandem-trio-open.mjs --verify
node scripts/mistvale-evolution-inlet-tandem-trio-main.mjs --verify
node scripts/mistvale-evolution-inlet-tandem-trio-legacy.mjs --verify
node scripts/mistvale-evolution-inlet-tandem-trio-audit.mjs --verify
```
