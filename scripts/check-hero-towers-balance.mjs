// Lets stand-ins for a player hold campaign levels and optional battles, and prints how each battle ends.
//
//   node --import tsx scripts/check-hero-towers-balance.mjs [player] [battles] [difficulty] [seeds] [rules]
//
//   player      fresh     the autopilot with a hero who never fought and an empty workshop
//               seasoned  the autopilot with the hero and workshop of a player who came this far (default)
//               planner   the same save in the hands of someone who buys towers for the waves ahead and minds the
//                         companies and the strategist
//               flak      the planner with far more respect for flyers
//               settled   the planner who builds for every host of the battle but never refits a tower
//               slow      the planner with slow hands: two refits for each new host and six war orders a minute
//               stubborn  the planner who takes no notice of companies or hosts and stacks up one kind of tower
//               devoted:<kind>  the planner who puts three fifths of the gold into one kind, such as devoted:ballista
//               towers    the same save, towers only: the hero never gets an order
//               hero      the same save, hero abilities and walls only: no tower is built
//   battles     all (default), quests, 1,2,3 or 1-20, or the name of a quest such as apple-cart
//   difficulty  easy, normal (default), hard or expert; quests keep their own
//   seeds       1 (default) or several: 8,9. The tuner uses 1 and 2, so check its work with others
//   rules       veterans  the campaign before every wave paid about the same: less gold up to level 50 and fewer enemies
//               noacts    the one before heroes had skills of their own, and its battles acts with a host each
//               norivals  the one before the companies trained against towers and the wonders on its maps
//               before    the rules and waves of battles saved before the campaign was paced
//               legacy    those of the first release
//
// "towers" and "hero" send a wave as soon as the road is clear. JOBS sets the number of processes.
import { fork } from 'node:child_process'
import { availableParallelism } from 'node:os'
import { Bot } from '../src/web/minigames/hero-towers/bot.ts'
import { Engine, STEP } from '../src/web/minigames/hero-towers/engine.ts'
import { heroXpFor } from '../src/web/minigames/hero-towers/hero.ts'
import { DIFFICULTIES, getLevel, LEVEL_COUNT } from '../src/web/minigames/hero-towers/levels.ts'
import { QUESTS, questLevel } from '../src/web/minigames/hero-towers/quests.ts'
import { TOWER_ORDER } from '../src/web/minigames/hero-towers/towers.ts'
import { devoted, flak, planner, seasoned, settled, slow, stubborn } from './hero-towers-planner.ts'

const PLANNERS = { planner, flak, settled, slow, stubborn, ...Object.fromEntries(TOWER_ORDER.map(kind => ['devoted:' + kind, devoted(kind)])) }
const PLAYERS = ['fresh', 'seasoned', ...Object.keys(PLANNERS), 'towers', 'hero']
/** The latest first: whoever plays by one of them goes without those before it. */
const RULES = ['', 'veterans', 'noacts', 'norivals', 'before', 'legacy']

function levelOf({ battle, difficulty, rules }) {
  const quest = QUESTS.find(q => q.id === battle), age = RULES.indexOf(rules ?? '')
  const paced = age < RULES.indexOf('before'), rivals = age < RULES.indexOf('norivals'), veterans = age < RULES.indexOf('noacts'), brisk = age < RULES.indexOf('veterans')
  if (quest) return rules === 'legacy' ? questLevel(quest, true) : questLevel(quest, false, true, true, true, true, true, paced, veterans)
  return rules === 'legacy' ? getLevel(battle, difficulty, true) : getLevel(battle, difficulty, false, true, true, true, true, paced, rivals, veterans, brisk)
}
function play(job) {
  const level = levelOf(job)
  // Optional battles leave the workshop at home and take the hero as the campaign made them.
  const save = level.questId ? { hero: { id: 'knight', xp: heroXpFor(Math.min(12, 1 + Math.floor(level.number / 4))) } }
    : job.player === 'fresh' ? { hero: { id: 'knight', xp: 0 } } : seasoned(level.number, job.difficulty)
  const e = new Engine(level, job.seed, save)
  const alone = job.player === 'towers' || job.player === 'hero'
  const bot = PLANNERS[job.player]?.(e) ?? new Bot(e, alone ? job.player : 'all')
  const history = []
  let left = 0, burst = 0, peak = 0, bossCame = 0, bossFell = 0, orders = 0
  while (e.time < 2400 && e.phase !== 'won' && e.phase !== 'lost') {
    bot.think(STEP)
    if (alone && e.canCallWave() && !e.enemies.length) e.callWave()
    e.step()
    peak = Math.max(peak, e.enemies.length)
    for (const ev of e.events) {
      if (ev.t === 'kill') {
        history.push(e.time)
        while (history[left] <= e.time - 3) left++
        burst = Math.max(burst, history.length - left)
        if (ev.boss === 3) bossFell = e.time
      } else if (ev.t === 'boss' && ev.tier === 3) bossCame = e.time
      else if (ev.t === 'order') orders++
    }
    e.events.length = 0
  }
  return {
    battle: job.battle, seed: job.seed, phase: e.phase, lives: Math.max(0, e.lives), of: level.lives, wave: e.wave, waves: level.waves.length,
    kills: history.length, burst, peak, minutes: Math.round(e.time / 6) / 10, duel: bossFell ? Math.round(bossFell - bossCame) : '',
    towers: e.towers.filter(Boolean).length, refits: e.refits, orders,
    // Who took the most lives, as the defeat report tells the player.
    through: [...e.leaks].sort((a, b) => b[1].lives - a[1].lives).slice(0, 3).map(([kind, row]) => row.count + ' ' + kind).join(' '),
  }
}

if (process.send) {
  process.on('message', job => process.send(play(job)))
  process.send('ready')
} else {
  const [player = 'seasoned', range = 'all', difficulty = 'normal', seeds = '1', rules = ''] = process.argv.slice(2)
  if (!PLAYERS.includes(player)) throw new Error('Choose a player: ' + PLAYERS.join(', '))
  if (!DIFFICULTIES[difficulty]) throw new Error('Choose a difficulty: ' + Object.keys(DIFFICULTIES).join(', '))
  if (!RULES.includes(rules)) throw new Error('Choose rules: ' + RULES.slice(1).join(', ') + ' or none')
  const quests = QUESTS.map(q => q.id), campaign = Array.from({ length: LEVEL_COUNT }, (_, i) => i + 1)
  const battles = range.split(',').flatMap(part => {
    if (part === 'all') return [...campaign, ...quests]
    if (part === 'quests') return quests
    if (quests.includes(part)) return [part]
    const [a, b = a] = part.split('-').map(Number)
    if (!campaign[a - 1] || !campaign[b - 1]) throw new Error('Unknown battle ' + part)
    return campaign.slice(a - 1, b)
  })
  const jobs = battles.flatMap(battle => seeds.split(',').map(seed => ({ player, battle, difficulty, seed: Number(seed), rules })))
  const results = [], total = jobs.length
  const columns = ['battle', 'seed', 'phase', 'lives', 'of', 'wave', 'waves', 'kills', 'burst', 'peak', 'minutes', 'duel', 'towers', 'refits', 'orders', 'through']
  console.log(columns.join(','))
  await Promise.all(Array.from({ length: Math.min(total, Number(process.env.JOBS) || Math.ceil(availableParallelism() / 2)) }, () => new Promise((done, fail) => {
    const child = fork(new URL(import.meta.url), [], { execArgv: process.execArgv })
    child.on('error', fail)
    child.on('message', m => {
      if (m !== 'ready') { results.push(m); console.log(columns.map(c => m[c]).join(',')) }
      const job = jobs.shift()
      if (job) child.send(job)
      else { child.kill(); done() }
    })
  })))
  // The curve: battles won and lives kept, before the first host, while hosts are introduced, in the middle and late in the campaign.
  const groups = [[1, 20], [21, 28], [29, 56], [57, 80]].map(([a, b]) => ['levels ' + a + '-' + b, r => r.battle >= a && r.battle <= b])
  for (const [name, belongs] of [...groups, ['quests', r => quests.includes(r.battle)]]) {
    const row = results.filter(belongs), won = row.filter(r => r.phase === 'won')
    if (!row.length) continue
    const kept = won.reduce((t, r) => t + r.lives / r.of, 0) / Math.max(1, won.length)
    const lost = [...new Set(row.filter(r => r.phase !== 'won').map(r => r.battle))]
    console.log(`# ${name}: won ${won.length} of ${row.length}, ${Math.round(kept * 100)}% of the lives left${lost.length ? '; lost ' + lost.join(' ') : ''}`)
  }
}
