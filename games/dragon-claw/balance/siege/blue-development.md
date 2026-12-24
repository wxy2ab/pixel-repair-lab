# 蓝方运营开局试验

[逐战记录](blue-development.jsonl)按打法分组。每组独立从种子 2026、普通难度、随机双路的第 1 战出发，胜后走驿道运晶。试验用脚本通过游戏接口下单。核心先升到 2 级，依次使用龙晶空投、断粮计、巨像压阵、封营令。按从零编号的地块 2、0、1、3、4、5 的顺序建设，各营都走第 2 路。开局后每隔约 2 秒尝试续建或补建，阵容齐备后优先把核心升至 4 级。完成升级或到 135 秒时交给游戏托管。

| 方案 | 开局建筑顺序 | 胜／战 | 时长 ≥165 秒 | 蓝方攻坚局数 | 蓝方下令次数 | 红方攻坚局数 |
|---|---|---:|---:|---:|---:|---:|
| `pure` | 攻城坊、龙爪兵营、风弩营、龙爪兵营、风弩营 ×2 | 100／100 | 9 | 8 | 11 | 5 |
| `settle` | 龙爪兵营、风弩营、龙爪兵营、风弩营 ×2 | 65／66 | 58 | 50 | 78 | 33 |
| `delayed` | 龙爪兵营、风弩营 ×2、苍狼骑营、攻城坊 | 3／4 | 2 | 2 | 3 | 1 |

单攻城坊组平均用时 111.10 秒，23 战完成过研究。去掉开局攻城坊后平均用时 232.78 秒，66 战完成过研究，第 40 战同时在场人数最高，达到 1627。这里的阵容只指交接前的建造顺序。托管仍会补兵、研究和下令，第二组有 10 战在交接后补建攻城坊。

`settle` 在第 66 战遇到丰年和红方指挥官金穗。蓝方三次攻坚都因主攻营被毁而中断，金穗第四次攻坚于 399.33 秒推进，400.60 秒攻破蓝方核心。终局蓝方核心 4 级、红方 6 级，蓝方损失 24 座建筑。`delayed` 第 4 战遇到荒年和红方指挥官金穗，损失 16 座建筑，337.67 秒核心被攻破。每组首败即停，胜场单独统计。

蓝方攻坚统计取自生效的 `besiege` 操作，红方取自 `shifts` 中的 `siege` 阶段。

在仓库根目录用 PowerShell 执行下列命令可逐战复核。每局只重放交接前的操作，之后由托管和敌将现场决策，并逐项比对战报。

```powershell
@'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { simulate } from './scripts/bench-dragon-claw.mjs'
import { startExpedition, advance, expeditionLevel } from './src/web/minigames/dragon-claw/expedition.ts'

const rows = readFileSync('games/dragon-claw/balance/siege/blue-development.jsonl', 'utf8').trim().split('\n').map(JSON.parse)
let run, name
for (const row of rows) {
  if (row.strategy !== name) {
    name = row.strategy
    run = startExpedition({seed:2026, side:0, band:'medium', terrain:'random', lanes:2})
  }
  assert.ok(run)
  const playback = (_, b, spec, aide) => {
    let i = 0
    return {lanes:[], handoff:null, update() {
      if (this.handoff !== null) return aide.update()
      while (i < row.manual && row.orders[i][0] === b.ticks) {
        const [, action, id, kind] = row.orders[i++]
        if (action === 'upgrade' && id === -1) assert.equal(b.upgrade(b.sides[0].core), null)
        else if (action === 'summon') assert.equal(b.summon(0, id), null)
        else if (action === 'build') {
          assert.equal(b.build(0, id, kind), null)
          b.slots[0][id].struct.lane = 1
          this.lanes.push([b.ticks,id,1])
        } else assert.fail(action)
      }
      if (row.handoff === b.ticks) {
        this.handoff = b.ticks
        aide.update()
      }
    }}
  }
  const result = simulate(expeditionLevel(run), name, null, playback, true)
  assert.deepEqual(JSON.parse(JSON.stringify({...result, supply:run.supply, route:0, runSeed:run.seed})), row)
  console.log(name, run.round, result.won, result.time)
  run = result.won ? advance(run, 0) : null
}
'@ | node --import tsx --input-type=module
```
