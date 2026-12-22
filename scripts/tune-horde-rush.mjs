// Sets how many runners each Horde Rush level sends (FORCE in levels.ts), so that the campaign climbs steadily.
//
// Three automatic players take every level from the eleventh on. They follow the same plain plan but like different
// buildings and callings, because one player's lucky or unlucky choice says little about a level: a change of one per cent
// can turn a single battle round. What counts is how much of the core they keep on average, and that nobody falls.
// A level that is too easy gets a bigger horde and one that is too hard a smaller one; the factor is bracketed between the
// strongest setting found too easy and the weakest found too hard. A bigger horde pays less a head, so gold stays the same.
// More runners than the field has room for wait at the gates, which drags a battle out, so a level that lasts more than a
// tenth longer than its tier promises gets a smaller horde as well.
// The ten lessons are written by hand and only checked: even a careless player must get through them, and through the
// easy levels as well. Last of all, three strangers with habits the tuning never saw take the levels: a factor that suits
// the usual three may still leave a level at the edge, and then it is lost here.
//
//   node --import tsx scripts/tune-horde-rush.mjs [rounds] [levels, such as 11-50 or 22 30 42]     0 rounds only reports
//   node --import tsx scripts/tune-horde-rush.mjs auto [levels]     changes nothing, and shows how the player's stand-in does beside the plain player
//   node --import tsx scripts/tune-horde-rush.mjs free [fields, such as 1-10 or 3 7]     changes nothing, and shows in which wave of the free mode the core falls
import { fork } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { fileURLToPath } from 'node:url'
import { Autopilot } from '../src/web/minigames/horde-rush/autopilot.ts'
import { Bot } from '../src/web/minigames/horde-rush/bot.ts'
import { Battle, DT } from '../src/web/minigames/horde-rush/engine.ts'
import { endlessDef, FIELDS, FORCE, headcount, LEVEL_COUNT, levelDef, PER_TIER, TIERS } from '../src/web/minigames/horde-rush/levels.ts'

const PLAYERS = [{ taste: 0 }, { taste: 1 }, { taste: 2 }]
/** They take no part in the tuning, only in the last check. */
const STRANGERS = [{ taste: 3 }, { taste: 4 }, { taste: 5 }]
/** Looks at the battle every five seconds, leaves the walls alone and studies nothing. */
const CARELESS = { skill: .1, walls: false, labs: false }
/** Share of the core the players should keep on average, at the first and last level of each tier. */
const KEEP = [null, [.97, .9], [.9, .8], [.82, .7], [.72, .55]]
const BAND = .09, MIN = .7, MAX = 1.8

/** Plays one level, or a field of the free mode, to the end and tells how it went. The stand-in plays alone, or leads the hero while a plain player builds. */
function play(id, force, { auto, free, ...player }) {
  const b = new Battle(free ? endlessDef(id) : levelDef(id, force)), pilot = auto ? new Autopilot(b, player) : null, bot = !auto ? new Bot(b, player) : auto === 'hero' ? new Bot(b, { ...player, walls: false }) : null
  pilot?.lead(auto)
  b.start()
  while (b.phase === 'playing' && b.clock < (free ? 6000 : 4000)) { pilot?.step(DT); bot?.step(DT); b.step(); b.fx.length = 0 }
  return { won: b.phase === 'won', core: b.phase === 'won' ? b.core.hp / b.core.max : 0, minutes: b.clock / 60, wave: b.wave, most: b.tally.most, share: b.tally.byTroops / Math.max(1, b.tally.slain) }
}

if (process.send) {
  process.on('message', ({ job, id, force, player }) => process.send({ job, result: play(id, force, player) }))
} else {
  const compare = process.argv[2] === 'auto', free = process.argv[2] === 'free', top = free ? FIELDS.length : LEVEL_COUNT
  const rounds = compare || free ? 0 : Number(process.argv[2] ?? 6), asked = process.argv.slice(3)
  const levels = [...new Set((asked.length ? asked : [`1-${top}`]).flatMap(a => { const [from, to = from] = a.split('-').map(Number); return Array.from({ length: to - from + 1 }, (_, i) => from + i) }))]
  if (!Number.isInteger(rounds) || !levels.length || levels.some(id => !(id >= 1 && id <= top))) throw new Error(`Give the number of rounds and then levels, such as 11-50 or 22 30 42, or free and then fields from 1 to ${FIELDS.length}.`)
  const tierOf = id => Math.floor((id - 1) / PER_TIER)
  const target = id => { const [a, z] = KEEP[tierOf(id)]; return a + (z - a) * ((id - 1) % PER_TIER) / (PER_TIER - 1) }
  const waiting = [], jobs = new Map()
  let seq = 0
  const crew = Array.from({ length: Math.max(1, availableParallelism() - 2) }, () => {
    const child = fork(fileURLToPath(import.meta.url), [], { execArgv: process.execArgv })
    const next = () => { const j = waiting.shift(); child.busy = !!j; if (j) { jobs.set(j.job, j); child.send(j.ask) } }
    child.on('message', ({ job, result }) => { jobs.get(job).done(result); jobs.delete(job); next() })
    child.next = next
    return child
  })
  const run = (id, force, player) => new Promise(done => { const job = ++seq; waiting.push({ job, done, ask: { job, id, force, player } }); crew.find(c => !c.busy)?.next() })
  const pct = v => `${Math.round(v * 100)}%`
  if (compare) {
    const ways = ['', 'all', 'build', 'hero'].map(auto => ({ auto, name: auto || 'plain player', won: 0, kept: 0, battles: 0 }))
    await Promise.all(levels.map(async id => {
      const rows = await Promise.all(ways.map(async w => {
        const all = await Promise.all(PLAYERS.map(p => run(id, undefined, { ...p, auto: w.auto })))
        for (const r of all) { w.battles++; w.kept += r.core; if (r.won) w.won++ }
        return `${w.name} ${all.map(r => (r.won ? pct(r.core) : `lost at ${r.wave}`)).join(' / ')}`
      }))
      console.log(`level ${id} ${levelDef(id).title.en}: ${rows.join(' | ')}`)
    }))
    for (const w of ways) console.log(`${w.name}: won ${w.won} of ${w.battles}, keeps ${pct(w.kept / w.battles)}`)
    for (const c of crew) c.disconnect()
    process.exit()
  }

  if (free) {
    const ways = [{ name: 'stand-in', auto: 'all' }, { name: 'plain player' }, { name: 'careless player', ...CARELESS }].map(({ name, ...player }) => ({ name, player, falls: [] }))
    await Promise.all(levels.map(async id => {
      const rows = await Promise.all(ways.map(async w => {
        const all = await Promise.all(PLAYERS.map(p => run(id, undefined, { ...p, ...w.player, free })))
        w.falls.push(...all.map(r => (r.won ? Infinity : r.wave)))
        return `${w.name} ${all.map(r => (r.won ? 'never' : r.wave)).join(' / ')}`
      }))
      console.log(`field ${id} ${FIELDS[id - 1].en}: the core falls in wave: ${rows.join(' | ')}`)
    }))
    for (const { name, falls } of ways) { falls.sort((a, c) => a - c); console.log(`${name}: earliest ${falls[0]}, middle ${falls[falls.length >> 1]}, latest ${falls.at(-1)}`) }
    for (const c of crew) c.disconnect()
    process.exit()
  }

  const table = [...FORCE], low = {}, high = {}
  let open = levels.filter(id => id > PER_TIER)
  for (let round = 0; round <= rounds && open.length; round++) {
    const again = []
    await Promise.all(open.map(async id => {
      const k = id - PER_TIER - 1, force = table[k], all = await Promise.all(PLAYERS.map(p => run(id, force, p)))
      const mean = all.reduce((s, r) => s + r.core, 0) / all.length, lost = all.filter(r => !r.won).length, want = target(id)
      const minutes = all.reduce((s, r) => s + r.minutes, 0) / all.length
      const verdict = lost || mean < want - BAND ? 'too hard' : minutes > TIERS[tierOf(id)].minutes * 1.1 ? 'too long' : mean > want + BAND && force < MAX ? 'too easy' : ''
      console.log(`${round} level ${id} ${levelDef(id).title.en} ×${force}: keeps ${all.map(r => (r.won ? pct(r.core) : `lost at ${r.wave}`)).join(' / ')}, wants ${pct(want)} ${verdict}| ${minutes.toFixed(1)} min, ${headcount(levelDef(id, force))} foes, at most ${Math.max(...all.map(r => r.most))} in the field, ${pct(all[0].share)} stopped by troops`)
      if (!verdict || round === rounds) return
      if (verdict === 'too easy') low[id] = Math.max(low[id] ?? 0, force)
      else high[id] = Math.min(high[id] ?? Infinity, force)
      const step = verdict === 'too easy' ? 1.12 + Math.max(0, mean - want) * .3 : lost ? .9 : .94
      const next = low[id] && high[id] && high[id] > low[id] ? (low[id] + high[id]) / 2 : force * step
      table[k] = Math.round(Math.min(MAX, Math.max(MIN, next)) * 100) / 100
      if (table[k] !== force) again.push(id)
    }))
    open = again
    if (!rounds) break
    const file = new URL('../src/web/minigames/horde-rush/levels.ts', import.meta.url), rows = []
    for (let i = 0; i < table.length; i += PER_TIER) rows.push('  ' + table.slice(i, i + PER_TIER).join(', ') + ',')
    writeFileSync(file, readFileSync(file, 'utf8').replace(/(export const FORCE = \[\n)[^\]]*(\])/, `$1${rows.join('\n')}\n$2`))
  }
  await Promise.all(levels.filter(id => id <= PER_TIER * 2).map(async id => {
    const r = await run(id, id > PER_TIER ? table[id - PER_TIER - 1] : undefined, CARELESS)
    console.log(`careless player, level ${id} ${levelDef(id).title.en}: ${r.won ? `keeps ${pct(r.core)}` : `lost at wave ${r.wave}`}`)
  }))
  await Promise.all(levels.filter(id => id > PER_TIER).map(async id => {
    const all = await Promise.all(STRANGERS.map(p => run(id, table[id - PER_TIER - 1], p)))
    console.log(`strangers, level ${id} ${levelDef(id).title.en}: ${all.map(r => (r.won ? pct(r.core) : `lost at ${r.wave}`)).join(' / ')}`)
  }))
  for (const c of crew) c.disconnect()
}
