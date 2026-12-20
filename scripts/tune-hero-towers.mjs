// Sets the Hero Towers tuning tables so the campaign climbs steadily from easy to hard on every difficulty.
//
// Normal (LEVEL_TUNE): the autopilot plays each level with a fresh hero and no star upgrades, once for each of three seeds.
// Hard and expert (DIFFICULTY_TUNE): it plays as two players who grew on the way, each with the experience, skill ranks
// and workshop their campaign brings: one who reached the level on normal, and one who played this difficulty from the
// first level and earned its extra stars. Those settings then stay hard as the player grows, whichever way they came.
//
// A level the autopilot loses or nearly loses on any seed, or wins with too few lives left on average, gets easier; one
// it wins too easily gets harder. With two players, either one struggling makes the level easier, and it gets harder
// only when both win too easily. Hard and expert must then hold on seven seeds, not three (see the last check below). The share of lives it should keep falls from the first level to the last: 95% to 40% on normal,
// 85% to 45% on hard and 75% to 35% on expert. Each level's factor is bracketed between the strongest setting found too
// easy and the weakest found too hard, and a level whose results land in the band keeps its factor. Only the levels in
// the given range are rewritten, so several ranges can be tuned at once in separate processes.
//
// Hard never outdoes expert: its factor stays under expert's times the ratio of their enemy health settings, so from the
// ninth wave on expert sends at least as many enemies, each at least as tough, and bosses at least as strong. Tuning
// expert pulls down any hard factor in its range that its new values leave above that ceiling.
//
//   node --import tsx scripts/tune-hero-towers.mjs [rounds] [first level] [last level] [normal|hard|expert]
import { readFileSync, writeFileSync } from 'node:fs'
import { runLevel } from '../src/web/minigames/hero-towers/bot.ts'
import { clearLevelCache, DIFFICULTIES, DIFFICULTY_TUNE, LEVEL_COUNT, LEVEL_TUNE } from '../src/web/minigames/hero-towers/levels.ts'
import { TECH_COSTS, TECH_ORDER, techRank } from '../src/web/minigames/hero-towers/tech.ts'

const [rounds = 10, from = 1, to = LEVEL_COUNT] = process.argv.slice(2, 5).map(Number)
const difficulty = process.argv[5] ?? 'normal'
const table = difficulty === 'normal' ? LEVEL_TUNE : DIFFICULTY_TUNE[difficulty]
if (!table) throw new Error(`no tuning table for ${difficulty}`)
const SEEDS = [1, 2, 3]
const lives = DIFFICULTIES[difficulty].lives
const KEEP = { normal: [.95, .4], hard: [.85, .45], expert: [.75, .35] }[difficulty]
/** Lives the autopilot should keep on average on level n. */
const target = n => lives * (KEEP[0] - (KEEP[0] - KEEP[1]) * (n - 1) / (LEVEL_COUNT - 1))
// The band and the near-loss line scale with the lives the difficulty starts with: on normal, four lives below the
// target to three above, and fewer than three left on any seed counts as a near loss.
const LOW = 4 * lives / 20, HIGH = 3 * lives / 20, NEAR = Math.ceil(.15 * lives)
// Hard and expert never send fewer or weaker enemies than their own settings.
const [MIN, MAX] = difficulty === 'normal' ? [.3, 2.5] : [1, 6]
const hardCeiling = expert => Math.min(MAX, Math.floor(expert * DIFFICULTIES.expert.hp / DIFFICULTIES.hard.hp * 100 + 1e-9) / 100)
const ceiling = n => (difficulty === 'hard' ? hardCeiling(DIFFICULTY_TUNE.expert[n - 1]) : MAX)
const round2 = (v, n) => Math.round(Math.min(ceiling(n), Math.max(MIN, v)) * 100) / 100

/** The player at the start of each level of a campaign played on one difficulty: a knight's experience and skill ranks,
 * and the workshop the stars earned so far buy, the cheapest next rank first and the tracks in turn. A hard clear earns
 * one extra star and an expert clear two, as in the game. */
function campaignPlayers(played) {
  const players = []
  const bonus = { hard: 1, expert: 2 }[played] ?? 0
  let xp = 0, ranks = {}, bank = 0
  const tech = {}
  for (let n = 1; n <= LEVEL_COUNT; n++) {
    players.push({ hero: { id: 'knight', xp, ranks: { ...ranks } }, tech: { ...tech } })
    const r = runLevel(n, { difficulty: played, hero: { id: 'knight', xp, ranks }, tech })
    if (r.won) bank += r.stars + bonus
    xp = r.heroXp
    ranks = r.heroRanks
    for (;;) {
      const next = TECH_ORDER.filter(id => techRank(tech, id) < 5).sort((a, b) => techRank(tech, a) - techRank(tech, b))[0]
      if (!next || bank < TECH_COSTS[techRank(tech, next)]) break
      bank -= TECH_COSTS[techRank(tech, next)]
      tech[next] = techRank(tech, next) + 1
    }
  }
  return players
}
// The second player's campaign uses this difficulty's table as it stands when the run starts.
const players = difficulty === 'normal' ? [null] : [campaignPlayers('normal'), campaignPlayers(difficulty)]

/** verdict -1 too hard, 0 in the band, 1 too easy; mean lives kept, on how many seeds the castle fell, and whether
 * one seed came close. With two players: the lower mean, the more losses and either one's close call. */
function judge(n) {
  const all = players.map(p => {
    const runs = SEEDS.map(seed => runLevel(n, { seed, difficulty, ...(p ? p[n - 1] : {}) }))
    const mean = runs.reduce((t, r) => t + (r.won ? r.lives : 0), 0) / runs.length
    const lost = runs.filter(r => !r.won).length
    const near = runs.some(r => r.won && r.lives < NEAR)
    const t = target(n)
    return { verdict: lost || near || mean < t - LOW ? -1 : mean > t + HIGH ? 1 : 0, mean, lost, near }
  })
  return {
    verdict: all.some(j => j.verdict < 0) ? -1 : all.every(j => j.verdict > 0) ? 1 : 0,
    mean: Math.min(...all.map(j => j.mean)),
    lost: Math.max(...all.map(j => j.lost)),
    near: all.some(j => j.near),
  }
}

const levels = []
for (let n = from; n <= to; n++) {
  table[n - 1] = Math.min(table[n - 1], ceiling(n))
  levels.push({ n, easy: 0, hard: Infinity, done: false })
}
clearLevelCache()
for (let round = 1; round <= rounds; round++) {
  const changed = []
  for (const l of levels) {
    if (l.done) continue
    const f = table[l.n - 1]
    const { verdict, mean, lost } = judge(l.n)
    if (verdict === 0) { l.done = true; continue }
    if (verdict > 0) l.easy = Math.max(l.easy, f)
    else l.hard = Math.min(l.hard, f)
    // Two settings a hundredth apart, one too easy and one too hard: keep the one the autopilot wins.
    if (l.hard - l.easy <= .011) { table[l.n - 1] = l.easy; l.done = true; continue }
    const want = verdict > 0
      ? (l.hard < Infinity ? (f + l.hard) / 2 : f * (1 + Math.min(.25, .025 * (mean - target(l.n)) * 20 / lives)))
      : (l.easy > 0 ? (f + l.easy) / 2 : f * (lost ? .85 : .93))
    const next = round2(want, l.n)
    if (next === f) {
      // At a bound with nowhere left to go.
      if (verdict < 0) console.log(`level ${l.n} is still too hard at ${f}`)
      l.done = true
      continue
    }
    table[l.n - 1] = next
    changed.push(`${l.n}:${lost ? `lost${lost}` : mean.toFixed(1)}→${next}`)
  }
  clearLevelCache()
  console.log(`round ${round}: ${changed.length} changed ${changed.join(' ')}`)
  if (!changed.length) break
}
// On normal, a level still unsettled when the rounds run out keeps its last setting only if the autopilot wins it on
// every seed with lives to spare. Hard and expert are held to more seeds, settled or not: their players already carry
// what growing brings, so real players have no further cushion, and a level whose results jump from comfortable wins to
// a fallen castle would otherwise sit right at the jump. Each level drops a tenth at a time until both players win it
// with lives to spare on all seven seeds. Rounds of 0 run only this check.
const WIDE = [1, 2, 3, 4, 5, 6, 7]
const holds = (n, seeds) => players.every(p => seeds.every(seed => {
  const r = runLevel(n, { seed, difficulty, ...(p ? p[n - 1] : {}) })
  return r.won && r.lives >= NEAR
}))
const dropped = []
for (const l of levels) {
  if (difficulty === 'normal' && l.done) continue
  const seeds = difficulty === 'normal' ? SEEDS : WIDE, before = table[l.n - 1]
  let tries = 0
  for (; tries < 8 && !holds(l.n, seeds); tries++) {
    const next = difficulty === 'normal' && l.easy > 0 && tries === 0 ? l.easy : round2(table[l.n - 1] * .9, l.n)
    if (next === table[l.n - 1]) { console.log(`level ${l.n} still falls at ${next}`); break }
    table[l.n - 1] = next
    clearLevelCache()
  }
  if (table[l.n - 1] !== before) dropped.push(`${l.n}:${before}→${table[l.n - 1]}`)
}
if (dropped.length) console.log(`held to ${difficulty === 'normal' ? 'every seed' : 'seven seeds'}: ${dropped.join(' ')}`)

// Rewrite only this run's levels, reading the file again just before writing so that runs over other ranges keep theirs.
const file = new URL('../src/web/minigames/hero-towers/levels.ts', import.meta.url)
const patternFor = name => name === 'normal'
  ? /(export const LEVEL_TUNE: number\[\] = \[)([^\]]*)(\])/
  : new RegExp(`(\\n  ${name}: \\[)([^\\]]*)(\\])`)
function readRow(source, name) {
  const match = source.match(patternFor(name))
  if (!match) throw new Error(`${name} table not found`)
  return match[2].split(/[\s,]+/).filter(Boolean).map(Number)
}
function writeRow(source, name, values) {
  const indent = name === 'normal' ? '  ' : '    '
  const rows = []
  for (let i = 0; i < values.length; i += 20) rows.push(indent + values.slice(i, i + 20).join(', ') + ',')
  const body = `\n${rows.join('\n')}\n${name === 'normal' ? '' : '  '}`
  return source.replace(patternFor(name), (_, open, _old, close) => open + body + close)
}
let source = readFileSync(file, 'utf8')
const values = readRow(source, difficulty)
// A hard run checks its ceilings against expert's values as they stand now, in case expert was tuned meanwhile.
const expertNow = difficulty === 'normal' ? null : readRow(source, 'expert')
for (let n = from; n <= to; n++) {
  values[n - 1] = difficulty === 'hard' ? Math.min(table[n - 1], hardCeiling(expertNow[n - 1])) : table[n - 1]
}
source = writeRow(source, difficulty, values)
if (difficulty === 'expert') {
  const hard = readRow(source, 'hard'), lowered = []
  for (let n = from; n <= to; n++) {
    const cap = hardCeiling(values[n - 1])
    if (hard[n - 1] > cap) { lowered.push(`${n}:${hard[n - 1]}→${cap}`); hard[n - 1] = cap }
  }
  if (lowered.length) {
    source = writeRow(source, 'hard', hard)
    console.log(`hard lowered to stay under expert: ${lowered.join(' ')}`)
  }
}
writeFileSync(file, source)
console.log(`${difficulty} levels ${from}–${to}: ${values.slice(from - 1, to).join(', ')}`)
