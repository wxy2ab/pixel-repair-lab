# 第一轮己方首令前的公开棋盘

[数据清单](4e7c974ffae47e748c4478b6d9d51aad067fc6ffeb157ade778b8ccb75992bb0/summary.json)覆盖 SEARCH 第 184–210 批，每批 36 图、108 席。共 972 张图、2,916 席，其中双人 648、三方 972、四方 1,296 席。本次没有首轮缺席。保留开放城镇及限次城镇，训练 184–200、校准 201–204、回顾 205–210 可分开读取。

提取时按每图已封存的 V13.12 基线指令重放第一轮。达到某席首令前立即取受保护视图，最后一席采样后停止。没有重新开打。后手可能看到先手已造成的公开变化。首轮没有命令的席位仍有记录，x 为 null。每批 `page-N.json` 的 refs 按行保留对局链接、命令偏移和此前指令摘要，均不用于推断。

## 读取

```js
import {read,root} from './scripts/mistvale-evolution-inlet-shoal-board.mjs'
import {board} from './scripts/mistvale-evolution-inlet-shoal-board-view.mjs'
const rows = read(184) // [{i,seat,x}]，与 grid.plan.tasks 一一对齐
```

实战时只给 `board(M,v)` 传当前玩家首令前的受保护视图。棋盘表示是 188 个固定键的扁平数值对象，[字段顺序](4e7c974ffae47e748c4478b6d9d51aad067fc6ffeb157ade778b8ccb75992bb0/features.json)可直接用于训练。Python 可读 root 下的 `N.json`，校验文件去除尾部换行后的 SHA-256 与 `page-N.json` 中 hash 一致。

- army 和 enemy 概括地面可见主将、部队重心、阵型疏密、前排受治疗覆盖与后排被保护的数量、射程、装备、攻防、正负增益。matrix 和 terrain 复用角色矩阵和已知地形关系。输出为汇总量，不能还原逐格原图。
- 路线按公开地形估计，平地耗 1，森林和山丘耗 2，山峰和水域阻挡，未知格暂计 1.5。未发现对手时只以公开出生点推测路线。未知格不计入已知据点或掩护。此估算未考虑飞行等特殊地形能力。
- 首位威胁按当前距离减射程后除以移动力排序。看不到敌军时 noticed 为 0，distance 为 100，eta 为 25，敌方当下威胁量为零。2,916 席中有 1,944 席存在迷雾，978 席开局看不到敌军。
- shop 描述己方库存、产量、交易价、城建限额、可买兵种及英雄报价。屏蔽英雄随机变体，不把尚未招募的英雄视作场上单位。此批第一轮没有观察到非主将英雄，不能据此训练已雇英雄的实战强弱。

## 核验

运行 `node --test --test-isolation=none tests/mistvale-evolution-inlet-shoal-board.test.mjs`，检查历史快照、无指令保留、不可见信息与连续页对齐。运行 `node scripts/mistvale-evolution-inlet-shoal-board.mjs --verify` 从首轮前缀重建原页。后续批次见[跟随队列](../inlet-shoal-board-stream/README.md)。
