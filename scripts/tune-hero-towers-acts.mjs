// Measures how strong every act of a battle may get, and sets GRIT in acts.ts from it.
//
// From level 21 on a battle has acts, each with a host that shrugs off some towers and fears others. How hard an act is for
// its size depends on the host, on the road and on what the act before left standing, so nobody can tell by looking at its
// health. The planner of hero-towers-planner.ts, who refits towers for every host, plays each level again and again with
// lives to spare. After every battle the acts that let more than LIMIT through get weaker and the others stronger, in
// smaller and smaller steps, until it is about to fall in all of them alike. GRIT is a share of that.
//
// The other difficulties follow normal's table by FORCE in acts.ts. So that nobody meets a wall there, every level is then
// played on expert as it is, with the lives of that difficulty. As long as the planners do not win PROOF.wins of the battles,
// the act that cost most lives in each lost one gets a little weaker. check-hero-towers-balance.mjs tells who wins in the end.
//
//   node --import tsx scripts/tune-hero-towers-acts.mjs [levels] [file]
//
//   levels      21-80 (default) or a list such as 30,40,57-60
//   file        limits measured before are read from it and the new ones added, so SHARE can change without measuring again
//
// With eight processes all levels take about 25 minutes to measure and 15 to prove. JOBS sets the number of processes.
import { fork } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { ACT_START, actIndex, GRIT } from '../src/web/minigames/hero-towers/acts.ts'
import { Engine, STEP } from '../src/web/minigames/hero-towers/engine.ts'
import { clearLevelCache, getLevel, LEVEL_COUNT } from '../src/web/minigames/hero-towers/levels.ts'
import { flak, planner, seasoned } from './hero-towers-planner.ts'

/** Share of what this player can just hold that a level asks for: [level, share], straight lines between. */
const SHARE = [[21, .55], [29, .8], [56, .82], [57, .75], [80, .75]]
/** Lives an act may cost before it counts as lost. */
const LIMIT = 5
const ROUNDS = 10, SEED = 100, LEAST = 3, MOST = 60
/** The battles on expert that show a level can be won there, and how much weaker an act gets that stands in the way. */
const PROOF = { players: [planner, flak], seeds: [110, 111, 112, 113], wins: 6, ease: .95, rounds: 10 }
const along = (points, n) => {
  const i = Math.max(1, points.findIndex(p => p[0] >= n))
  const [[a, u], [b, v]] = [points[i - 1], points[i]]
  return u + (v - u) * (n - a) / (b - a)
}

/** Plays one battle with acts of this strength, and counts the lives each of them cost. An enemy that gets through counts for the
 * act it set out in. */
function battle(n, grit, seed, difficulty, player, endless) {
  GRIT[n] = grit
  clearLevelCache()
  const level = getLevel(n, difficulty), lost = grit.map(() => 0), born = new Map()
  const e = new Engine(level, seed, seasoned(n, difficulty)), bot = player(e), { spawnEnemy, leak } = e
  if (endless) e.lives = 1e6
  e.spawnEnemy = (...args) => {
    const enemy = spawnEnemy.apply(e, args)
    if (enemy) born.set(enemy.id, actIndex(level.acts, Math.max(0, e.wave - 1)))
    return enemy
  }
  e.leak = enemy => { lost[born.get(enemy.id) ?? 0] += enemy.def.lives; leak.call(e, enemy) }
  while (e.phase !== 'won' && e.phase !== 'lost' && e.time < 2400) {
    bot.think(STEP)
    e.step()
    e.events.length = 0
  }
  return { won: e.phase === 'won', lost }
}
/** Strengths at which all acts are about to fall: the mean over the later half of the battles. */
function limits(n) {
  const seen = []
  let grit = [...GRIT[n]]
  for (let r = 0; r < ROUNDS; r++) {
    const { lost } = battle(n, grit, SEED + r, 'normal', planner, true), step = 1 + .4 / (1 + r * .7)
    grit = grit.map((v, act) => Math.max(LEAST, Math.min(MOST, v * (lost[act] > LIMIT ? step ** -1.5 : step))))
    seen.push(grit)
  }
  const late = seen.slice(ROUNDS / 2)
  return grit.map((_, act) => Math.round(Math.exp(late.reduce((t, g) => t + Math.log(g[act]), 0) / late.length) * 100) / 100)
}

const tenth = v => Math.round(v * 10) / 10
/** The table's entry for a level: its share of the limits, or less where expert would be a wall. */
function settle(n, at) {
  let grit = at.map(v => tenth(v * along(SHARE, n)))
  const spare = PROOF.players.length * PROOF.seeds.length - PROOF.wins
  for (let r = 0; r < PROOF.rounds; r++) {
    const fell = []
    for (const seed of PROOF.seeds) for (const player of PROOF.players) {
      if (fell.length > spare) continue
      const { won, lost } = battle(n, grit, seed, 'expert', player, false)
      if (!won) fell.push(lost.indexOf(Math.max(...lost)))
    }
    if (fell.length <= spare) return { grit, eased: r }
    grit = grit.map((v, act) => tenth(v * PROOF.ease ** fell.filter(a => a === act).length))
  }
  return { grit, eased: PROOF.rounds }
}

if (process.send) {
  process.on('message', ({ n, known }) => { const at = known ?? limits(n); process.send({ n, at, ...settle(n, at) }) })
  process.send('ready')
} else {
  const [range = ACT_START + '-' + LEVEL_COUNT, file] = process.argv.slice(2)
  const levels = range.split(',').flatMap(part => {
    const [from, to = from] = part.split('-').map(Number)
    return Array.from({ length: to - from + 1 }, (_, i) => from + i)
  })
  if (levels.some(n => !GRIT[n])) throw new Error(`Only levels ${ACT_START} to ${LEVEL_COUNT} have acts`)
  const known = file && existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}
  // The long battles go first, so that no process is left with one at the end.
  const jobs = [...levels].sort((a, b) => b - a), table = {}
  await Promise.all(Array.from({ length: Math.min(jobs.length, Number(process.env.JOBS) || Math.ceil(availableParallelism() / 2)) }, () => new Promise((done, fail) => {
    const child = fork(new URL(import.meta.url), [], { execArgv: process.execArgv })
    child.on('error', fail)
    child.on('message', m => {
      if (m !== 'ready') {
        known[m.n] = m.at
        table[m.n] = m.grit
        if (file) writeFileSync(file, JSON.stringify(known))
        console.log(`level ${m.n}: falls at ${m.at.join(' ')}, gets ${m.grit.join(' ')}${m.eased ? `, eased ${m.eased} times` : ''}`)
      }
      const n = jobs.shift()
      if (n) child.send({ n, known: known[n] })
      else { child.kill(); done() }
    })
  })))
  Object.assign(GRIT, table)
  const path = new URL('../src/web/minigames/hero-towers/acts.ts', import.meta.url), source = readFileSync(path, 'utf8')
  const rows = Object.entries(GRIT).map(([n, grit]) => `  ${n}: [${grit.join(', ')}],\n`).join('')
  writeFileSync(path, source.replace(/(GRIT: Record<number, number\[\]> = \{\n)[^}]*(\})/, `$1${rows}$2`))
}
