// Replay the exact deployment, seed, mission goals and commanders used by the game.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { writeFile } from 'node:fs/promises'
import { campaignLevel, campaignInfo, objectiveState } from '../src/web/minigames/flying-dragon-legion/campaign.ts'
import { generalFor } from '../src/web/minigames/flying-dragon-legion/generals.ts'
import { Battle, STEP } from '../src/web/minigames/flying-dragon-legion/engine.ts'
import { prepareLesson } from '../src/web/minigames/flying-dragon-legion/lessons.ts'
import { Commander } from '../src/web/minigames/flying-dragon-legion/commander.ts'
import { controls, opening, openings, preferred } from './flying-dragon-tactics.mjs'

function fight(n, plan) {
  const spec = campaignLevel(n), { side, seed } = spec
  const b = new Battle(spec.config, seed)
  prepareLesson(n, b)
  const enemy = new Commander(b, 1-side, { seed, wit:spec.wit, doctrine:spec.doctrine,
    general: n <= 5 ? undefined : generalFor(spec).id, grand:campaignInfo(n).finale })
  const pilot = new Commander(b, side, { seed:seed+17, wit:1, steward:true })
  const manual = []
  const commander = (plan === 'dispatch' ? opening(openings[n], manual) : controls)(plan, b, spec, pilot)
  let peak = 0
  while (b.winner === null && b.ticks < 940 / STEP) {
    enemy.update()
    commander.update()
    b.step()
    peak = Math.max(peak, b.sides[0].count + b.sides[1].count)
    if (n >= 56 && objectiveState(spec, b).failed) { b.winner = 1-side; break }
  }
  return {n, plan, seed, map:b.config.map, side, won:b.winner===side, ticks:b.ticks, peak,
    goal:objectiveState(spec,b).progress.zh, core:b.sides.map(s=>Math.ceil(s.core.hp)), manual}
}
if (isMainThread) {
  const list = process.argv.length > 2 ? process.argv.slice(2).map(Number) : preferred.map((_,i)=>i+1)
  const rows = (await Promise.all(Array.from({length: Math.min(5,list.length)}, (_, i) =>
    new Promise((resolve,reject) => {
      const worker = new Worker(new URL(import.meta.url),{workerData:list.filter((_,j)=>j%5===i)})
      worker.on('message',resolve).on('error',reject)
    })))).flat().sort((a,b)=>a.n-b.n)
  if (list.length === 75) await writeFile(new URL('../games/flying-dragon-legion/replay.jsonl',import.meta.url),rows.map(r=>JSON.stringify(r)).join('\n')+'\n')
  const lost = list.filter(n=>!rows.some(r=>r.n===n && r.won))
  console.log('Cleared',list.length-lost.length,'of',list.length,'unresolved',lost,'peak',Math.max(...rows.map(r=>r.peak)))
  if (lost.length) process.exitCode=1
} else {
  const rows = []
  for (const n of workerData) {
    for(const plan of new Set([preferred[n-1], 'pilot','mixed','raid','reserve','flank','handoff',...(n>30?['watch','drought','bastions']:[])])) {
      const row=fight(n,plan)
      rows.push(row)
      console.log(n,plan,row.won,row.ticks,row.peak)
      if(row.won) break
    }
  }
  parentPort.postMessage(rows)
}
