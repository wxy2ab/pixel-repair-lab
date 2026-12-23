// Sets the opponent's economy and the par time of the 50 campaign battles of Dragon Claw Legion.
//
// Two headless generals fight every level: the opponent as the level describes it, and a stand-in for the player whose
// skill grows with the difficulty band. On easy that is a real novice: one order every three seconds, a few kinds of
// camps, no research, no skills, no summons, and a win counts only before the cores start to burn. On expert it is the
// sharpest general there is. A richer opponent wins more
// often, so the tuner looks for the economy at which the stand-in wins the wanted share of battles: 95% on the first
// easy level, falling to 35% on the last expert one. Single battles are decided by small things, so it never trusts one
// result: it fits a logistic curve through all battles played on a level and moves to where that curve meets the target.
//
//   node --import tsx scripts/tune-dragon-claw.mjs [rounds] [first level] [last level]
//   node --import tsx scripts/tune-dragon-claw.mjs check [battles] [first level] [last level]
//
// `check` changes nothing. It replays the levels on seeds the tuner never uses and prints how often the stand-in and the
// sharpest general win.
import { readFileSync, writeFileSync } from 'node:fs'
import { cpus } from 'node:os'
import { isMainThread, parentPort, Worker } from 'node:worker_threads'
import { Commander, playOut } from '../src/web/minigames/dragon-claw/commander.ts'
import { Battle, BURNING } from '../src/web/minigames/dragon-claw/engine.ts'
import { pathsOf } from '../src/web/minigames/dragon-claw/paths.ts'
import { getLevel, LESSONS, LEVEL_COUNT, LEVEL_TUNE } from '../src/web/minigames/dragon-claw/levels.ts'

const PLAYER = { lesson: 0, easy: 0, medium: .6, hard: .85, expert: 1 }
const NOVICE = [['talons', 'galers', 'talons', 'wolves', 'wyverns'], ['wardens', 'gunners', 'wardens', 'flames', 'bombers']]
/** Fills the sites from a fixed list, then upgrades whatever is lowest. */
class Novice {
  next = 0; built = 0
  constructor(battle, side) { this.battle = battle; this.side = side }
  update() {
    const { battle, side } = this
    if (battle.time < this.next) return
    this.next = battle.time + 3
    const free = battle.slots[side].find(slot => !slot.struct), plan = NOVICE[side]
    if (free) {
      const why = battle.build(side, free.index, plan[this.built % plan.length])
      if (why && why !== 'gold') battle.build(side, free.index, plan[0])
      if (why !== 'gold') this.built++
      return
    }
    const low = battle.structs.filter(s => s.side === side && s.kind !== 'core' && battle.upgradePrice(s) !== null).sort((a, b) => a.level - b.level)[0]
    // The last level takes a direction: a novice simply takes the first one.
    if (!low || battle.upgrade(low, pathsOf(low.def.id)[0]?.id) === 'core') battle.upgrade(battle.sides[side].core)
  }
}
const GOAL = { easy: [.95, .85], medium: [.8, .7], hard: [.66, .55], expert: [.5, .35] }
/** A richer opponent than this only makes a battle long, not interesting. */
const RICHEST = { easy: .95, medium: 1.25, hard: 1.6, expert: 2.2 }
const SPAN = { easy: 5, medium: 5, hard: 5, expert: 10 }, START = { easy: 1, medium: 6, hard: 11, expert: 16 }

if (!isMainThread) {
  parentPort.on('message', ({ n, seed, eco, wit }) => {
    const level = getLevel(n), foe = 1 - level.side
    const sides = level.config.sides.map((side, i) => i === foe && eco ? { ...side, eco } : side)
    const battle = new Battle({ ...level.config, sides }, seed)
    const result = playOut(battle, [wit ? new Commander(battle, level.side, { wit, seed: seed + 17 }) : new Novice(battle, level.side),
      // A novice who has not won by then has lost, so the rest need not be played.
      new Commander(battle, foe, { wit: level.wit, doctrine: level.doctrine, seed })], wit ? undefined : BURNING)
    parentPort.postMessage({ n, seed, eco, won: result.winner === level.side && (wit > 0 || result.time < BURNING), time: result.time, core: result.core[level.side], peak: result.peak })
  })
  parentPort.postMessage(null)
} else {
  const queue = [], waiting = []
  for (let i = 0; i < Math.max(1, Math.min(10, cpus().length - 1)); i++) {
    const worker = new Worker(new URL(import.meta.url), { execArgv: ['--import', 'tsx'] })
    let current = null
    const feed = () => { current = queue.shift() ?? null; if (current) worker.postMessage(current.job); else waiting.push(feed) }
    worker.on('message', result => { if (result) current.done(result); feed() })
    worker.on('error', error => { throw error })
    worker.unref()
  }
  const play = job => new Promise(done => { queue.push({ job, done }); waiting.shift()?.() })
  const alive = setInterval(() => {}, 1000)

  const goal = level => {
    const [from, to] = GOAL[level.band]
    return from + (to - from) * (level.index - START[level.band]) / (SPAN[level.band] - 1)
  }
  /** Most likely curve through the battles so far, with a mild prior on how steep such curves are. */
  function fit(runs, guess) {
    let best = [Infinity, 0, 9]
    for (let slope = 4; slope <= 18; slope += 1) for (let mid = Math.log(.2); mid <= Math.log(3); mid += .02) {
      let loss = (slope - 9) ** 2 / 40 + (mid - Math.log(guess)) ** 2 / .5
      for (const run of runs) {
        const p = 1 / (1 + Math.exp(-slope * (mid - Math.log(run.eco))))
        loss -= Math.log(Math.max(1e-9, run.won ? p : 1 - p))
      }
      if (loss < best[0]) best = [loss, mid, slope]
    }
    return best
  }
  const args = process.argv.slice(2)
  if (args[0] === 'check') {
    const [battles = 10, from = 1, to = LEVEL_COUNT] = args.slice(1).map(Number)
    const rows = await Promise.all(Array.from({ length: to - from + 1 }, async (_, i) => {
      const level = getLevel(from + i)
      const run = wit => Promise.all(Array.from({ length: battles }, (_, k) => play({ n: level.n, seed: 90001 + k * 37 + level.n, wit })))
      // On expert the stand-in is the sharpest general, and the same seeds give the same battles.
      const skill = PLAYER[level.band], [own, sharp] = await Promise.all([run(skill), skill < 1 && run(1)]).then(([a, b]) => [a, b || a])
      const wins = list => list.filter(r => r.won).length
      const times = [...own, ...sharp].map(r => r.time).sort((a, b) => a - b)
      return { level, own: wins(own), sharp: wins(sharp), time: times[times.length >> 1], peak: Math.max(...own.map(r => r.peak), ...sharp.map(r => r.peak)) }
    }))
    for (const { level, own, sharp, time, peak } of rows) {
      console.log(`${String(level.n).padStart(2)} ${level.side ? 'red ' : 'blue'} ${level.band.padEnd(6)} stand-in ${own}/${battles}  sharp ${sharp}/${battles}  median ${time.toFixed(0)} s  peak ${peak}  ${level.name.zh}`)
    }
  } else {
    const [rounds = 7, from = LESSONS + 1, to = LEVEL_COUNT] = args.map(Number)
    const table = { ...LEVEL_TUNE }
    const file = new URL('../src/web/minigames/dragon-claw/levels.ts', import.meta.url)
    const save = () => {
      const rows = Object.entries(table).map(([n, [eco, par]]) => `  ${n}: [${eco}, ${par}],`).join('\n')
      const source = readFileSync(file, 'utf8')
      writeFileSync(file, source.replace(/(LEVEL_TUNE: [^\n]+ = \{\n)[^}]*(\}\n\/\/ tune:end)/, (_, head, tail) => head + rows + '\n' + tail))
    }
    await Promise.all(Array.from({ length: to - from + 1 }, async (_, i) => {
      const level = getLevel(from + i), want = goal(level), runs = []
      const start = table[level.n]?.[0] ?? { easy: .8, medium: .95, hard: 1.05, expert: 1.1 }[level.band]
      let eco = start
      for (let round = 0; round < rounds; round++) {
        // Spread each round a little so the curve can be told from noise.
        const batch = await Promise.all(Array.from({ length: 10 }, (_, k) => play({ n: level.n, seed: round * 100 + k * 7 + 1,
          eco: eco * [.88, .94, 1, 1.06, 1.12][k % 5], wit: PLAYER[level.band] })))
        runs.push(...batch)
        const [, mid, slope] = fit(runs, start)
        eco = Math.min(RICHEST[level.band], Math.max(.25, Math.exp(mid - Math.log(want / (1 - want)) / slope)))
      }
      const times = runs.filter(r => r.won).map(r => r.time).sort((a, b) => a - b)
      const par = Math.round(Math.min(480, Math.max(200, (times[times.length >> 1] ?? 380) * 1.15)) / 10) * 10
      table[level.n] = [Math.round(eco * 100) / 100, par]
      console.log(`${level.n} ${level.name.zh}: economy ${eco.toFixed(2)}, par ${par} s, ${runs.filter(r => r.won).length}/${runs.length} won while searching`)
      save()
    }))
  }
  clearInterval(alive)
  process.exit(0)
}
