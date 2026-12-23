// node --import tsx scripts/test-horde-rush-story.mjs [id ...]
// Real-time rules including cooldowns, crowd movement, gold, research and casualties.
// Run one worker per available CPU up to six. No windfall, forced kills, skips or core repairs.
import { fork } from 'node:child_process'
import { availableParallelism } from 'node:os'
import { fileURLToPath } from 'node:url'
import { writeFileSync } from 'node:fs'
import { storyDef, missions, mission } from '../games/horde-rush/campaign.ts'
import { Battle, DT } from '../src/web/minigames/horde-rush/engine.ts'
import { Bot } from '../src/web/minigames/horde-rush/bot.ts'

function attempt(id, taste) {
  const level = storyDef(id), battle = new Battle(level), bot = new Bot(battle, { taste })
  battle.start()
  while (battle.phase === 'playing' && battle.clock < 1600) {
    bot.step(DT)
    battle.step()
    battle.fx.length = 0
  }
  return {
    taste, result: battle.phase, seconds: Math.round(battle.clock),
    hp: Math.round(100 * battle.core.hp / battle.core.max), slain: battle.tally.slain,
    wave: battle.cleared, peak: battle.tally.most, chief: battle.tally.major,
  }
}

if (process.send) {
  process.on('message', id => {
    const runs = [0, 2].map(taste => attempt(id, taste))
    if (!runs.some(r => r.result === 'won')) runs.push(attempt(id, 4))
    process.send({ id, runs })
  })
} else {
  const requested = process.argv.slice(2).map(Number)
  const queue = requested.length ? [...requested] : missions.map(m => m.id)
    .sort((a, b) => storyDef(b).waves.length - storyDef(a).waves.length)
  const results = []
  const file = fileURLToPath(import.meta.url)
  const workers = Math.min(6, Math.max(1, availableParallelism() - 2), queue.length)
  await Promise.all(Array.from({ length: workers }, () => new Promise((resolve, reject) => {
    const worker = fork(file, [], { execArgv: ['--import', 'tsx'] })
    const next = () => { if (queue.length) worker.send(queue.shift()); else worker.disconnect() }
    worker.on('error', reject)
    worker.on('exit', code => { if (code) reject(new Error('Worker failed: ' + code)); else resolve() })
    worker.on('message', row => {
      results.push(row)
      console.log(row.id, ...row.runs.map(r => r.result + ' ' + r.hp + '% ' + r.seconds + 's ' + r.chief + ' bosses'))
      next()
    })
    next()
  })))
  const runs = results.sort((a, b) => a.id - b.id)
  const failures = runs.filter(({runs}) => !runs.some(r => r.result === 'won'))
  if (failures.length) { console.error('No win:', failures.map(row => row.id)); process.exitCode = 1 }
  const chapters = [1,2,3,4,5].map(c => runs.filter(({id}) => id <= 30 && mission(id).chapter === c)
    .reduce((s, row) => s + (row.runs.find(r => r.result === 'won')?.seconds ?? 0), 0))
  console.log('Chapter seconds', chapters, 'Total main path minutes', chapters.reduce((a,b) => a+b,0) / 60)
  if (!requested.length && !failures.length) {
    const data = ['id,taste,result,seconds,core_percent,slain,waves,peak_units,chief_kills']
    for (const { id, runs } of results) for (const r of runs) data.push([id, r.taste, r.result, r.seconds, r.hp, r.slain, r.wave, r.peak, r.chief].join(','))
    writeFileSync(new URL('../games/horde-rush/replays.csv', import.meta.url), data.join('\n') + '\n')
  }
}
