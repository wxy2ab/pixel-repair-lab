// Measures how much room every level leaves a good player, and sets the number of its enemies so that this room shrinks slowly from
// the first level to the last, as hero-towers-headroom.ts says.
//
// The planner of hero-towers-planner.ts holds each level again and again while the health of its enemies goes up or down, until as
// many get through as the castle has lives. The factor he can hold is the headroom of the level: 1.5 means half as much health again.
// Where it is too large or too small, more or fewer enemies march. The first twenty levels have MASS in strength.ts for that. There the
// autopilot plays as well, for those who do not plan ahead: it needs EVERYBODY's room, and the easier of the two results counts.
//
// From level 21 on a battle has acts, each with a host that shrugs off some towers and fears others, and GRIT in acts.ts has a number
// for every act. How hard one is for its size depends on the host, on the road and on what the act before left standing, so nobody
// can tell by looking at its health. There every act has a factor of its own: those that let more through than the others get weaker
// against them, until the castle is about to fall in all acts alike.
//
// Numbers do not count for exactly as much as health, so it takes a few runs until the acts of a level are balanced. The last ones go
// with WHOLE=1: one factor for the whole level is measured more exactly than one for every act, and moves all of them alike. Levels
// that are closer to the aim than one measurement to the next then stay as they are.
//
// The side quests are no steps on that way. They were won by the hero, and since he rests longer the enemies there have less health:
// as much as leaves the autopilot the room it had before, or ROOM where it had more. EASE in quests.ts has the factors.
//
//   node --import tsx scripts/tune-hero-towers-curve.mjs [levels] [difficulty] [file] [player]
//   node --import tsx scripts/tune-hero-towers-curve.mjs quests
//
//   levels      1-80 (default) or a list such as 1-20,33
//   file        levels measured before are read from it, the others are added
//   player      planner (default), or another of hero-towers-planner.ts
//
// Only the planner on normal sets anything. With DRY=1, on another difficulty or with another player the script prints the room that
// is left, with one factor for the whole level. With eight processes all levels take about five minutes. JOBS sets the number of
// processes, SEED the first of ROUNDS battles. RULES=released measures the campaign as it was before heroes had skills of their own.
import { fork } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { actIndex, GRIT } from '../src/web/minigames/hero-towers/acts.ts'
import { Bot } from '../src/web/minigames/hero-towers/bot.ts'
import { Engine, STEP } from '../src/web/minigames/hero-towers/engine.ts'
import { heroXpFor } from '../src/web/minigames/hero-towers/hero.ts'
import { clearLevelCache, getLevel, LEVEL_COUNT } from '../src/web/minigames/hero-towers/levels.ts'
import { EASE, questLevel, QUESTS } from '../src/web/minigames/hero-towers/quests.ts'
import { MASS } from '../src/web/minigames/hero-towers/strength.ts'
import { EVERYBODY, headroomFor, levelsIn } from './hero-towers-headroom.ts'
import * as players from './hero-towers-planner.ts'

const ROUNDS = Number(process.env.ROUNDS) || 10, SEED = Number(process.env.SEED) || 700, RELEASED = process.env.RULES === 'released'
/** Room enough for a side quest. */
const ROOM = 1.6
/** So far apart are two measurements of the same level. */
const NOISE = .06
/** How far an act may be from the mean of its level. Beyond that it would be a formality, or the only one that matters. */
const APART = 1.7

/** What is played, with what a player has by then, and by whom. A quest is played by somebody who only levelled the first hero. */
function stage({ n, difficulty, who, quest, released }) {
  if (quest) {
    const q = QUESTS.find(o => o.id === quest)
    return {
      level: released ? questLevel(q, false, true, true, true, true, true, true, false) : questLevel(q),
      save: { hero: { id: 'knight', xp: heroXpFor(Math.min(12, 1 + Math.floor(q.unlock / 4))) } }, player: e => new Bot(e),
    }
  }
  return {
    level: RELEASED ? getLevel(n, difficulty, false, true, true, true, true, true, true, false) : getLevel(n, difficulty),
    save: players.seasoned(n, difficulty), player: who === 'autopilot' ? e => new Bot(e) : who.startsWith('devoted:') ? players.devoted(who.slice(8)) : players[who],
  }
}
/** One battle with the enemies of every act so many times as tough. Returns what each act cost, and all of them, in castles full of
 * lives. An enemy that gets through counts for the act it set out in. Nobody needs to see the end of a rout. */
function battle(job, by, seed) {
  const { level, save, player } = stage(job), e = new Engine(level, seed, save), bot = player(e), { leak, spawnEnemy, healthOf } = e
  const act = () => (by.length > 1 ? actIndex(level.acts, Math.max(0, e.wave - 1)) : 0), born = new Map(), cost = by.map(() => 0)
  let total = 0
  e.lives = 1e6
  e.healthOf = (...args) => Math.max(1, Math.round(healthOf.apply(e, args) * by[act()]))
  e.spawnEnemy = (...args) => {
    const enemy = spawnEnemy.apply(e, args)
    if (enemy) born.set(enemy.id, act())
    return enemy
  }
  e.leak = enemy => {
    const lives = enemy.def.lives / level.lives
    cost[born.get(enemy.id) ?? 0] += lives
    total += lives
    leak.call(e, enemy)
  }
  while (e.phase !== 'won' && e.time < 2400 && total < 2.5) {
    bot.think(STEP)
    e.step()
    e.events.length = 0
  }
  return { cost, total, seen: act() }
}
/** Goes up and down in smaller and smaller steps; the mean of the later ones is the answer. One factor, or one for every act. */
function headroom(job) {
  const acts = job.each ? GRIT[job.n].length : 1, share = 1 / acts, past = [], far = Math.log(APART)
  let whole = Math.log(job.quest ? 1.1 : headroomFor(job.n)), each = Array.from({ length: acts }, () => 0)
  for (let r = 0; r < ROUNDS; r++) {
    const { cost, total, seen } = battle(job, each.map(v => Math.exp(v + whole)), SEED + r), step = 1 / (1 + r * .4)
    whole += Math.max(-1, 1 - total) * .5 * step
    if (acts > 1) {
      // An act nobody came to see stays as it is.
      each = each.map((v, i) => v + (i > seen ? 0 : Math.max(-1, Math.min(1, (share - cost[i]) * 2)) * .3 * step))
      const mean = each.reduce((a, b) => a + b, 0) / acts
      each = each.map(v => Math.max(-far, Math.min(far, v - mean)))
    }
    past.push(each.map(v => v + whole))
  }
  const late = past.slice(Math.floor(ROUNDS * .4))
  return each.map((_, i) => Math.round(Math.exp(late.reduce((t, at) => t + at[i], 0) / late.length) * 1000) / 1000)
}

/** Hands the jobs to as many processes as there may be, the longest battles first, so that no process is left with one at the end. */
async function spread(jobs, take) {
  await Promise.all(Array.from({ length: Math.min(jobs.length, Number(process.env.JOBS) || Math.ceil(availableParallelism() / 2)) }, () => new Promise((done, fail) => {
    const child = fork(new URL(import.meta.url), [], { execArgv: process.execArgv })
    child.on('error', fail)
    child.on('message', m => {
      if (m !== 'ready') take(m.job, m.at)
      const job = jobs.shift()
      if (job) child.send(job)
      else { child.kill(); done() }
    })
  })))
}
const round = v => Math.round(v * 100) / 100, mean = at => Math.exp(at.reduce((t, v) => t + Math.log(v), 0) / at.length)
/** Health of everybody in an act, with GRIT as it stands. */
function crowd(n, act) {
  clearLevelCache()
  const e = new Engine(getLevel(n), 1)
  return e.level.waves.reduce((t, w, i) => (actIndex(e.level.acts, i) === act ? w.groups.reduce((s, g) => s + g.count * e.healthIn(i, g.kind), t) : t), 0)
}
/** A wave holds only so many men, and never fewer than a few. A number far beyond what its waves can take would do nothing at all,
 * and would have to come all the way back before the act got any easier. So it stops where they still feel it. */
function settle(n, act) {
  const at = v => { GRIT[n][act] = v; return crowd(n, act) }, start = GRIT[n][act], now = at(start), same = v => Math.abs(at(v) / now - 1) < .015
  for (const by of [.9, 1 / .9]) {
    // Only the way that leads out of the limit.
    if (!same(start * by) || same(start * by ** 30)) continue
    let v = start
    while (same(v * by)) v *= by
    GRIT[n][act] = round(v)
    return
  }
  GRIT[n][act] = round(start)
}
function write(name, from, to) {
  const path = new URL('../src/web/minigames/hero-towers/' + name, import.meta.url), source = readFileSync(path, 'utf8')
  if (!from.test(source)) throw new Error('No table in ' + name)
  writeFileSync(path, source.replace(from, to))
}

if (process.send) {
  process.on('message', job => process.send({ job, at: headroom(job) }))
  process.send('ready')
} else if (process.argv[2] === 'quests') {
  const room = Object.fromEntries(QUESTS.map(q => [q.id, {}]))
  await spread([...QUESTS].reverse().flatMap(q => [true, false].map(released => ({ quest: q.id, released }))), (job, [at]) => { room[job.quest][job.released ? 'then' : 'now'] = at })
  for (const [id, { then, now }] of Object.entries(room)) console.log(`${id.padEnd(16)} headroom ${then.toFixed(2)} then, ${now.toFixed(2)} now`)
  if (!process.env.DRY) {
    // Nobody asked for quests to become harder where the new skills help.
    for (const [id, { then, now }] of Object.entries(room)) EASE[id] = Math.min(1, round((EASE[id] ?? 1) * now / Math.min(then, ROOM)))
    write('quests.ts', /(EASE: Record<string, number> = \{\n)[^}]*(\})/, `$1${Object.entries(EASE).map(([id, by]) => `  '${id}': ${by},\n`).join('')}$2`)
    console.log('EASE is set.')
  }
} else {
  const [range = '1-' + LEVEL_COUNT, difficulty = 'normal', file, who = 'planner'] = process.argv.slice(2), levels = levelsIn(range)
  const sets = difficulty === 'normal' && who === 'planner' && !RELEASED && !process.env.DRY, whole = !sets || !!process.env.WHOLE
  const known = file && existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}, row = known[difficulty + ':' + who + (whole ? '' : ':acts')] ??= {}
  const plain = sets ? known[difficulty + ':autopilot'] ??= {} : {}, jobs = levels.filter(n => !row[n]).sort((a, b) => b - a).map(n => ({ n, difficulty, who, each: !whole && !!GRIT[n] }))
  if (sets) jobs.push(...levels.filter(n => !GRIT[n] && !plain[n]).map(n => ({ n, difficulty, who: 'autopilot' })))
  await spread(jobs, (job, at) => {
    (job.who === who ? row : plain)[job.n] = at
    if (file) writeFileSync(file, JSON.stringify(known))
  })
  console.log(`${who} on ${difficulty}, headroom by level:`)
  for (let i = 0; i < levels.length; i += 10) console.log('  ' + levels.slice(i, i + 10).map(n => `${n}: ${mean(row[n]).toFixed(2)}`).join('  '))
  if (sets) {
    const everybody = levels.filter(n => plain[n])
    if (everybody.length) console.log('autopilot: ' + everybody.map(n => `${n}: ${plain[n][0].toFixed(2)}`).join('  '))
    for (const n of levels) {
      const off = Math.min(mean(row[n]) / headroomFor(n), plain[n] ? plain[n][0] / EVERYBODY : Infinity)
      if (whole && Math.abs(Math.log(off)) < NOISE) continue
      if (GRIT[n]) {
        GRIT[n] = GRIT[n].map((v, act) => v * (row[n][act] ?? row[n][0]) / headroomFor(n))
        GRIT[n].forEach((_, act) => settle(n, act))
      } else MASS[n - 1] = round(MASS[n - 1] * off)
    }
    write('strength.ts', /(MASS: number\[\] = \[\n)[^\]]*(\])/, `$1  ${MASS.join(', ')},\n$2`)
    write('acts.ts', /(GRIT: Record<number, number\[\]> = \{\n)[^}]*(\})/, `$1${Object.entries(GRIT).map(([n, grit]) => `  ${n}: [${grit.join(', ')}],\n`).join('')}$2`)
    console.log('MASS and GRIT are set. Take another file to measure again.')
  }
}
