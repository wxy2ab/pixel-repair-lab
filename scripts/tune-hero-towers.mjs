// Measures how strong the enemies of a campaign level may get, and sets VIGOR in strength.ts from it.
//
// Two players who came all the way (see seasoned() in hero-towers-planner.ts) hold each level while its enemies grow
// tougher step by step: the autopilot, which builds the same rotation of towers everywhere, and the planner, which buys
// for the waves ahead. Where the castle would fall is the limit of each. VIGOR is a share of the mean of both, and that
// share rises from level to level: early levels leave plenty of room, the last ones little. LEAD caps the first levels,
// where nobody is that good yet.
//
// Easy, hard and expert follow normal's table: easy takes half of what normal adds, and the enemies of the other two have
// more health and heads by HEADCOUNT and TOUGHNESS. For these the script changes nothing. It prints which share of the
// limit a level asks for, next to the one it should.
//
// Battles have gone by other numbers since, and tune-hero-towers-curve.mjs measures those. This script plays these levels as
// they were before, because battles saved then go on under their old rules.
//
//   node --import tsx scripts/tune-hero-towers.mjs [normal|hard|expert] [levels] [file]
//
//   levels      1-80 (default) or a list such as 10,20,40-44
//   file        limits measured before are read from it and new ones added to it, so SHARE can change without measuring
//               again. Limits of normal in it also tell the script where to start looking on hard and expert
//
// Measuring takes about half an hour for all levels of a difficulty. JOBS sets the number of processes.
import { fork } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { Bot } from '../src/web/minigames/hero-towers/bot.ts'
import { Engine, STEP } from '../src/web/minigames/hero-towers/engine.ts'
import { getLevel, LEVEL_COUNT } from '../src/web/minigames/hero-towers/levels.ts'
import { climb, vigorOf } from '../src/web/minigames/hero-towers/strength.ts'
import { planner, seasoned } from './hero-towers-planner.ts'

/** Share of the limit a level asks for: [level, share], straight lines between. */
const SHARE = {
  normal: [[1, .2], [8, .36], [20, .6], [40, .78], [60, .87], [80, .92]],
  hard: [[1, .3], [8, .5], [20, .72], [40, .87], [60, .95], [80, 1]],
  expert: [[1, .35], [8, .6], [20, .82], [40, .96], [60, 1.04], [80, 1.1]],
}
/** No level of normal asks for more than this, whatever the limit: 1 up to level 4, then a little more every level. */
const LEAD = .12
const SEEDS = [1, 2]
const along = (points, n) => {
  const i = Math.max(1, points.findIndex(p => p[0] >= n))
  const [[a, u], [b, v]] = [points[i - 1], points[i]]
  return u + (v - u) * (n - a) / (b - a)
}

/** Lives lost against lives there are, once every enemy of the level has come; stops when the castle has long fallen. */
function strain(difficulty, n, who, factor, seed) {
  const level = getLevel(n, difficulty, false, true, true, true, true, true, true, false)
  const waves = level.waves.map((w, i) => ({ ...w, vigor: climb(factor, i + 1, level.waves.length) }))
  const e = new Engine({ ...level, waves, lives: 1e6 }, seed, seasoned(n, difficulty))
  const bot = who === 'planner' ? planner(e) : new Bot(e)
  while (e.phase !== 'won' && e.time < 2400 && e.stats.leaked < level.lives * 1.6) {
    bot.think(STEP)
    e.step()
    e.events.length = 0
  }
  return e.phase === 'won' ? e.stats.leaked / level.lives : 1.6
}
/** The factor at which as many enemies get through as the castle has lives. */
function limit(difficulty, n, who, guess) {
  const tried = []
  const probe = f => {
    const v = SEEDS.reduce((t, seed) => t + strain(difficulty, n, who, f, seed), 0) / SEEDS.length
    tried.push([f, v])
    tried.sort((a, b) => a[0] - b[0])
    return v
  }
  let f = guess
  const holds = probe(f) < 1
  for (let i = 0; i < 9; i++) {
    f = holds ? f * 1.4 : f / 1.4
    if (f < .3 || f > 40 || (probe(f) < 1) !== holds) break
  }
  const gap = () => { const i = tried.findIndex(t => t[1] >= 1); return i > 0 ? [tried[i - 1], tried[i]] : null }
  if (!gap()) return f
  probe(Math.sqrt(gap()[0][0] * gap()[1][0]))
  const [[a, u], [b, v]] = gap()
  return a * (b / a) ** ((1 - u) / Math.max(.05, v - u))
}

if (process.send) {
  process.on('message', job => process.send({ ...job, at: limit(job.difficulty, job.n, job.who, job.guess) }))
  process.send('ready')
} else {
  const [difficulty = 'normal', range = '1-' + LEVEL_COUNT, file] = process.argv.slice(2)
  if (!SHARE[difficulty]) throw new Error('Tune normal, hard or expert')
  const levels = range.split(',').flatMap(part => {
    const [from, to = from] = part.split('-').map(Number)
    return Array.from({ length: to - from + 1 }, (_, i) => from + i)
  })
  const known = file && existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}
  const row = known[difficulty] ??= {}
  const jobs = []
  for (const n of levels) for (const who of ['autopilot', 'planner']) if (!row[n]?.[who]) jobs.push({ difficulty, n, who })
  const measured = () => { if (file) writeFileSync(file, JSON.stringify(known)) }
  await Promise.all(Array.from({ length: Math.min(jobs.length, Number(process.env.JOBS) || Math.ceil(availableParallelism() / 2)) }, () => new Promise((done, fail) => {
    const child = fork(new URL(import.meta.url), [], { execArgv: process.execArgv })
    const next = () => {
      const job = jobs.shift()
      if (!job) { child.kill(); done(); return }
      // The other player's limit, or the last level's, is a good place to start looking. So is what normal can take.
      const near = row[job.n] ?? row[job.n - 1] ?? known.normal?.[job.n] ?? {}
      child.send({ ...job, guess: near.autopilot ?? near.planner ?? 5 })
    }
    child.on('error', fail)
    child.on('message', m => {
      if (m !== 'ready') {
        ;(row[m.n] ??= {})[m.who] = Math.round(m.at * 100) / 100
        measured()
        console.log(`level ${m.n} ${m.who} ${m.at.toFixed(2)}`)
      }
      next()
    })
  })))
  const most = n => Math.sqrt(row[n].autopilot * row[n].planner)
  if (difficulty !== 'normal') {
    for (const n of levels) console.log(`level ${n}: ${Math.round(100 * vigorOf(n, difficulty) / most(n))}% of the limit, ${Math.round(100 * along(SHARE[difficulty], n))}% wanted`)
  } else {
    const path = new URL('../src/web/minigames/hero-towers/strength.ts', import.meta.url)
    const source = readFileSync(path, 'utf8')
    const at = /(VIGOR: number\[\] = \[\n)([^\]]*)(\])/
    const table = source.match(at)[2].split(',').map(Number).filter(v => v)
    for (const n of levels) table[n - 1] = Math.round(Math.max(1, Math.min(1 + LEAD * Math.max(0, n - 4), along(SHARE.normal, n) * most(n))) * 100) / 100
    const lines = []
    for (let i = 0; i < LEVEL_COUNT; i += 20) lines.push('  ' + table.slice(i, i + 20).join(', ') + ',\n')
    writeFileSync(path, source.replace(at, `$1${lines.join('')}$3`))
    console.log(table.join(' '))
  }
}
