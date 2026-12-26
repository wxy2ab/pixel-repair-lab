// Plays Interstellar Defense against itself on several processor cores: who beats whom, how fair the races are, and
// whether it pays to answer what the enemy sends.
//
//   node --import tsx scripts/tune-interstellar-defense.mjs web [battles] [rounds]  makes the web of counters in klass.ts come true in whole battles; writes how hard each kind hits each other one into klass.ts
//   node --import tsx scripts/tune-interstellar-defense.mjs counters [battles]       who takes how much of whose strength in whole battles; writes counters.ts and checks what the game says about them and whether it foretells who wins
//   node --import tsx scripts/tune-interstellar-defense.mjs race [battles]           every race against every other, sides swapped; so many battles per pair
//   node --import tsx scripts/tune-interstellar-defense.mjs vigor [battles]          the same with a little strength added or taken by chance, and one fit over all of it: writes how strong each race has to be into content.ts
//   node --import tsx scripts/tune-interstellar-defense.mjs levers [battles]        what whole battles hinge on: strength, damage to buildings and the gift of each race are all changed by chance, and one fit tells what each of them is worth
//   node --import tsx scripts/tune-interstellar-defense.mjs answer [battles]         a general who answers the enemy with the right troops against one who never changes a camp over
//   node --import tsx scripts/tune-interstellar-defense.mjs crews [battles]          every race against every other with all camps set to one of their squads by chance: neither squad may be the better one on the whole; writes content.ts
//   node --import tsx scripts/tune-interstellar-defense.mjs levels [battles] [from] [level …]   finds what the opponent has to earn for every battle to be as hard as it is meant to be, and writes how far that is from levels.ts into TRIM in plan.ts. The table in levels.ts itself is locked by a test
//   node --import tsx scripts/tune-interstellar-defense.mjs check [battles] [from] [level …]    plays them with fresh seeds and somebody of the right skill; PLAYERS=1 lets all kinds of players try
//   node --import tsx scripts/tune-interstellar-defense.mjs bands [battles]          the five difficulties of a free battle against all kinds of players: does a radar pay, and does putting up camps and nothing else?
//
// It takes up to six cores; WORKERS=3 leaves more of them to others. DRY=1 writes nothing. Add a number after the others to
// look at another set of seeds, and after that names of races, pairs of them (swarm:radiant) or units to look at these only.
import { readFileSync, writeFileSync } from 'node:fs'
import { cpus } from 'node:os'
import { isMainThread, parentPort, Worker } from 'node:worker_threads'
import { BANDS, Masher, FIRST_TIME, Novice, PRACTISED, STARTING_GOLD } from '../src/web/minigames/interstellar-defense/bands.ts'
import { Commander, DOCTRINES, idle, playOut } from '../src/web/minigames/interstellar-defense/commander.ts'
import { ARMS, FIRST_ARM, LEANS, MAIN_ARM, RACES, SKILL_ARM, UNITS, unitById, unitIndex, VIGOR, WORTH } from '../src/web/minigames/interstellar-defense/content.ts'
import { LIVING } from '../src/web/minigames/interstellar-defense/crowd.ts'
import { edge } from '../src/web/minigames/interstellar-defense/counters.ts'
import { Battle } from '../src/web/minigames/interstellar-defense/engine.ts'
import { KLASSES, LEAN, WEB, WHY } from '../src/web/minigames/interstellar-defense/klass.ts'
import { prepareLesson } from '../src/web/minigames/interstellar-defense/lessons.ts'
import { getLevel, LESSONS, LEVEL_COUNT, WHOLE as KEPT } from '../src/web/minigames/interstellar-defense/levels.ts'
import { MAPS as PLACES } from '../src/web/minigames/interstellar-defense/maps.ts'
import { configOfLevel, TRIM } from '../src/web/minigames/interstellar-defense/plan.ts'
import { Pupil } from './interstellar-pupil.ts'

const FOLDER = new URL('../src/web/minigames/interstellar-defense/', import.meta.url), MAPS = PLACES.map(map => map.id), mapOf = n => MAPS[n % MAPS.length]
/** Everybody who comes out of a camp. */
const DRILLED = UNITS.filter(unit => unit.race !== 'neutral' && !unit.minor)
/** Strength of the kind in question on each side, and of a whole side with the plain company that goes along. */
const SCALE = Number(process.env.SCALE) || 1, TESTED = 108 * SCALE, WHOLE = 204 * SCALE
/** Rank everybody has been drilled to in these fights. */
const RANK = 1

/** Two armies in the middle of a wide map, nobody else around. Above zero when the first one has more of itself left. */
function duel(a, b, seed, { alone = false, rank = RANK, limit = 70, gifts = false } = {}) {
  const swap = seed % 2, kinds = swap ? [b, a] : [a, b], drills = [a, b].map(unit => ({ unit, rank })), side = unit => ({ race: gifts ? unitById.get(unit).race : 'human', gold: 0, eco: 0 })
  const battle = new Battle({ map: 'glacier', layout: seed >> 1, sides: [{ ...side(kinds[0]), drills: [drills[swap]] }, { ...side(kinds[1]), drills: [drills[1 - swap]] }], calm: true }, seed), { crowd, field, fight } = battle
  for (const own of battle.sides) own.gifted = gifts
  for (let i = 0; i < crowd.top; i++) if (crowd.alive[i]) crowd.remove(i)
  const start = kinds.map((unit, k) => {
    const def = unitById.get(unit), n = Math.max(1, Math.round((alone ? WHOLE : TESTED) / def.power)), squads = [[], [], []]
    for (let i = 0; i < n; i++) squads[n < 3 ? i * 2 : i % 3].push(unit)
    let left = alone ? 0 : WHOLE - n * def.power
    for (const [other, count] of alone ? [] : [['warder', 3], ['raider', 3], ['merc', 99]]) for (let i = 0; i < count && left > unitById.get(other).power * .5; i++) { squads[i % 3].push(other); left -= unitById.get(other).power }
    const dir = k ? 1 : -1, before = battle.sides[k].power
    squads.forEach((list, s) => {
      const [x, y] = field.at(.5 + dir * 20 / 160, (s - 1) * 9), wide = Math.ceil(Math.sqrt(list.length))
      const ids = list.map((kind, i) => { const [px, py] = field.at(.5 + dir * (20 + Math.floor(i / wide) * 1.5) / 160, (s - 1) * 9 + (i % wide - (wide - 1) / 2) * 1.5); return crowd.spawn(kind, k, px, py) })
      fight.form(ids, x, y)
    })
    return battle.sides[k].power - before
  })
  // Whoever has been talked over still counts for those he belongs to.
  const left = () => { const sum = [0, 0]; for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === LIVING && crowd.home[i] < 2) sum[crowd.home[i]] += UNITS[crowd.type[i]].power * (.4 + .6 * crowd.hp[i] / crowd.max[i]); return sum }
  while (battle.winner === null && battle.time < limit && battle.sides[0].power > start[0] * .02 && battle.sides[1].power > start[1] * .02) battle.step()
  const rest = left(), edge = Math.min(1, rest[0] / start[0]) - Math.min(1, rest[1] / start[1])
  return { edge: swap ? -edge : edge, time: battle.time }
}
/** Changes what kinds of units are worth, without touching the files. */
const PLAIN = new Map(UNITS.map(unit => [unit.id, { hp: unit.hp, guard: unit.guard?.points, arms: unit.arms.map(arm => arm.damage), skill: ['damage', ...unit.skill.kind === 'mend' ? ['amount'] : []].flatMap(key => unit.skill[key] ? [[unit.skill[key], [...unit.skill[key]]]] : []), all: [...new Set([...MAIN_ARM[unitIndex.get(unit.id)], ...unit.skill.kind === 'vortex' ? [] : SKILL_ARM[unitIndex.get(unit.id)].filter(n => n >= 0), ...unit.arms.map((_, k) => FIRST_ARM[unitIndex.get(unit.id)] + k)])].map(n => [ARMS[n], ARMS[n].damage]) }]))
/** What a race is born with, as it stands in the files, and which of its numbers makes more or less of it. */
const BORN = new Map(RACES.map(race => [race.id, { ...race.gift }])), MORE = { volley: 'every', clutch: 'share', fall: 'damage', halo: 'share', reap: 'share' }
function endow(races, gifts) {
  RACES.forEach(({ id, gift }) => { const plain = BORN.get(id), key = MORE[plain.kind], g = gifts?.[races.indexOf(id)] ?? 1; gift[key] = plain.kind === 'volley' ? plain[key] / g : plain[key] * g })
}
function weigh(factors) {
  for (const [id, [hp, damage]] of Object.entries(factors ?? {})) {
    const unit = unitById.get(id), plain = PLAIN.get(id)
    unit.hp = plain.hp * hp
    if (unit.guard) unit.guard.points = plain.guard * hp
    for (const [arm, value] of plain.all) arm.damage = value * damage
    for (const [now, was] of plain.skill) was.forEach((v, k) => { now[k] = v * damage })
  }
}

/** Who stands in for the player in the battles of a grade, and how often it should win from the first to the last of them. */
const GOALS = { easy: ['slow', .95, .85], medium: ['keen', .85, .7], hard: [.55, .75, .6], expert: [.85, .6, .45] }
function goalOf({ n, race, grade }) {
  const alike = Array.from({ length: LEVEL_COUNT }, (_, k) => getLevel(k + 1)).filter(level => level.race === race && level.grade === grade), [who, from, to] = GOALS[grade]
  return { who, goal: from + (to - from) * (alike.length > 1 ? alike.findIndex(level => level.n === n) / (alike.length - 1) : .5) }
}
/** Good but not perfect: a little more time than the usual win takes, or a building more than it usually loses. */
const targetOf = (hold, wins) => { const middle = key => wins.map(r => r[key]).sort((a, b) => a - b)[wins.length >> 1]; return hold ? Math.max(2, Math.min(14, (middle('ruined') ?? 5) + 1)) : Math.max(150, Math.min(660, Math.round((middle('time') ?? 400) * 1.08 / 10) * 10)) }
/** Writes incomes and targets into levels.ts; the battles that are not in the list keep theirs. */
/** Keeps what `levels` has found: how much richer or poorer than in the table of `levels.ts` the opponents have to be. A few percent are not worth a line. */
function keepTrims(found) {
  const file = new URL('plan.ts', FOLDER), all = new Map(Object.entries(TRIM).map(([n, by]) => [+n, by]))
  for (const [n, eco] of found) { const by = +(eco / getLevel(n).config.sides[1].eco).toFixed(2); if (Math.abs(Math.log(by)) < .06) all.delete(n); else all.set(n, by) }
  const lines = [...all].sort((a, b) => a[0] - b[0]).map(([n, by]) => `${n}: ${by}`), rows = Array.from({ length: Math.ceil(lines.length / 14) }, (_, k) => '  ' + lines.slice(k * 14, k * 14 + 14).join(', ') + ',\n').join('')
  writeFileSync(file, readFileSync(file, 'utf8').replace(/(\/\/ trim:begin\n)[\s\S]*?(\/\/ trim:end)/, (_, a, b) => a + rows + b))
}
/** What the opponent of a level earns, all told. */
const incomeOf = n => configOfLevel(n).sides[1].eco
/** Somebody to play a side: one who only puts up camps, a beginner who listens to the radar or does not, one who is here for the first time and takes his time, one who does what the lesson says, or a general of so much wit. */
const playerOf = (who, battle, side, seed, n) => who === 'masher' ? new Masher(battle, side) : who === 'novice' ? new Novice(battle, side, { heeds: 2 }) : who === 'deaf' ? new Novice(battle, side) : who === 'slow' ? new Novice(battle, side, FIRST_TIME) : who === 'keen' ? new Novice(battle, side, PRACTISED) : who === 'pupil' ? new Pupil(battle, side, n) : new Commander(battle, side, { wit: who, seed })
/** One battle of the campaign, or a free one against one of the five difficulties. */
function campaign({ n, eco, band, races, map, seed, who }) {
  const spec = band === undefined ? getLevel(n) : { config: { map, layout: seed, sides: [{ race: races[0], gold: STARTING_GOLD, eco: 1 }, { race: races[1], gold: BANDS[band].gold, eco: BANDS[band].eco }] }, wit: BANDS[band].wit, doctrine: DOCTRINES[seed % DOCTRINES.length] }, config = band === undefined ? configOfLevel(n) : spec.config
  const battle = new Battle({ ...config, sides: [config.sides[0], { ...config.sides[1], eco: eco ?? config.sides[1].eco }] }, seed)
  if (n <= LESSONS) prepareLesson(n, battle, 0)
  return { ...playOut(battle, [playerOf(who, battle, 0, seed + 5, n), new Commander(battle, 1, { wit: spec.wit, doctrine: spec.doctrine, fond: spec.fond, seed: seed + 17 })]), ruined: battle.sides[0].stats.ruined }
}

const KINDS = Object.keys(KLASSES)
const bend = leans => { if (leans) KINDS.forEach((a, i) => KINDS.forEach((b, k) => { LEANS[i * KINDS.length + k] = leans[a]?.[b] ?? 1 })) }

// SHARP=1.3 lets everybody hit those he is meant to beat so much harder, and be hit so much less by them, on top of what the game does.
if (process.env.SHARP) KINDS.forEach((a, i) => KINDS.forEach((b, k) => { LEANS[i * KINDS.length + k] *= WEB[a]?.includes(b) ? +process.env.SHARP : WEB[b]?.includes(a) ? 1 / process.env.SHARP : 1 }))

if (!isMainThread) {
  parentPort.on('message', job => {
    if (job.kind === 'duel') { weigh(job.factors); bend(job.leans); const runs = job.seeds.map(seed => duel(job.a, job.b, seed, job)); parentPort.postMessage({ ...job, edge: runs.reduce((sum, r) => sum + r.edge, 0) / runs.length, time: runs.reduce((sum, r) => sum + r.time, 0) / runs.length }); return }
    if (job.kind === 'level') { parentPort.postMessage({ ...job, ...campaign(job) }); return }
    weigh(job.factors); bend(job.leans)
    const { map, races, seed, wits = [1, 1], eco = [1, 1], gold = [260, 260], styles = ['even', 'even'], duties = [], limit = 900 } = job
    endow(races, job.gifts)
    const battle = new Battle({ map, layout: job.layout ?? seed, sky: job.sky, closed: job.closed, sides: races.map((race, i) => ({ race, gold: gold[i], eco: eco[i] })) }, seed)
    if (job.raze) battle.sides.forEach((own, i) => { own.mods.raze *= job.raze[i] })
    if (job.plain) for (const own of battle.sides) own.gifted = false
    let stuck = 0, busy = 0, looks = 0, lead = 0, leads = 0, front = 0, wounds = null
    if (job.trace) {
      // Who wounds whom: the strength each kind of unit takes from each other kind, in riflemen.
      const { crowd } = battle, { harm, wear } = crowd, n = UNITS.length, book = (j, by, before) => { if (by >= 0 && crowd.side[j] < 2 && crowd.side[by] === 1 - crowd.side[j]) wounds[crowd.type[by] * n + crowd.type[j]] += Math.max(0, Math.min(before, before - crowd.hp[j])) / crowd.max[j] * UNITS[crowd.type[j]].power }
      wounds = new Float64Array(n * n)
      crowd.harm = (j, amount, weapon, side, by, ...rest) => { const before = crowd.hp[j], met = harm.call(crowd, j, amount, weapon, side, by, ...rest); book(j, by, before); return met }
      crowd.wear = (j, amount, side) => { const before = crowd.hp[j], by = crowd.by[j]; wear.call(crowd, j, amount, side); book(j, by, before) }
    }
    const generals = [0, 1].map(side => new Commander(battle, side, { wit: wits[side], seed: seed + side * 17, doctrine: (style => job.taste ? { ...style, taste: { ...style.taste, ...job.taste[side] } } : style)(DOCTRINES.find(d => d.id === styles[side])), ...duties[side] ? { duties: duties[side] } : {} }))
    if (job.lean) generals.forEach((general, side) => { general.lean = job.lean[side] })
    const watch = { update() {
      // Camps whose squad has been settled keep it and are not asked to change over.
      if (job.crews) for (const s of battle.structs) { const crew = job.crews[s.side]?.[s.def?.role]; if (crew !== undefined && s.def.crews?.[crew]) { s.crew = crew; s.retoolAt = battle.time } }
      if (battle.ticks % 75) return
      const [mine, theirs] = battle.sides.map(own => own.power)
      if (battle.time > 45 && mine + theirs) { lead += (mine - theirs) / (mine + theirs); front += (battle.front - .5) * 2; leads++ }
      const all = battle.sides[0].count + battle.sides[1].count
      if (all > 200) { looks++; stuck += idle(battle) / all; busy += battle.fight.busy / all }
    } }
    const result = playOut(battle, [...generals, watch], limit)
    parentPort.postMessage({ ...job, ...result, lead: lead / (leads || 1), front: front / (leads || 1), stuck: stuck / (looks || 1), busy: busy / (looks || 1), feats: battle.crowd.feats, ledger: battle.ledger.map(list => [...list]), wounds: wounds && [...wounds], own: battle.sides.map(own => ({ razed: own.stats.razed, earned: own.stats.earned, bled: own.stats.bled, taken: own.stats.taken, retools: own.stats.retools, drills: own.stats.drills, done: own.done.size, radar: battle.structs.some(s => s.side === own.side && s.def?.role === 'radar'), camps: own.stats.camps, raised: own.stats.raised, tactics: own.stats.tactics })) })
  })
  parentPort.postMessage(null)
} else {
  const queue = [], waiting = []
  for (let i = 0; i < Math.max(1, Math.min(Number(process.env.WORKERS) || 6, cpus().length - 3)); i++) {
    const worker = new Worker(new URL(import.meta.url), { execArgv: ['--import', 'tsx'] })
    let current = null
    const feed = () => { current = queue.shift() ?? null; if (current) worker.postMessage(current.job); else waiting.push(feed) }
    worker.on('message', result => { if (result) current.done(result); feed() })
    worker.on('error', error => { throw error })
    worker.unref()
  }
  const play = job => new Promise(done => { queue.push({ job, done }); waiting.shift()?.() }), alive = setInterval(() => {}, 1000)
  const [mode = 'race', ...rest] = process.argv.slice(2), numbers = rest.filter(arg => /^\d+$/.test(arg)).map(Number), only = rest.filter(arg => !/^\d+$/.test(arg)), ids = RACES.map(race => race.id)
  const mean = (list, read = value => value) => list.reduce((sum, item) => sum + read(item), 0) / (list.length || 1), median = list => [...list].sort((a, b) => a - b)[list.length >> 1] ?? 0
  const pc = value => `${Math.round(value * 100)}%`, sign = value => (value >= 0 ? '+' : '') + value.toFixed(2)
  const pairs = ids.flatMap((a, i) => ids.slice(i + 1).map(b => [a, b])).filter(pair => !only.length || only.some(id => id.includes(':') ? pair.every(race => id.split(':').includes(race)) : pair.includes(id)))
  const life = runs => `median ${median(runs.map(r => r.time)).toFixed(0)} s (${Math.min(...runs.map(r => r.time)).toFixed(0)}–${Math.max(...runs.map(r => r.time)).toFixed(0)})  peak ${Math.max(...runs.map(r => r.peak))}  fighting ${pc(mean(runs, r => r.busy))}  standing ${(mean(runs, r => r.stuck) * 100).toFixed(1)}%`
  const list = DRILLED.map(unit => unit.id)
  /** Everybody against everybody; `table[a][b]` is what `a` has left over. */
  async function everybody(seeds, factors, leans, { few, gifts } = {}) {
    const table = Object.fromEntries(list.map(id => [id, {}])), met = list.flatMap((a, i) => list.slice(i + 1).map((b, k) => [a, b, i * 50 + k])).filter(([a, b, n]) => !few || n % few === 0 || only.includes(a) || only.includes(b))
    await Promise.all(met.map(async ([a, b]) => { const { edge } = await play({ kind: 'duel', a, b, seeds, factors, leans, gifts }); table[a][b] = edge; table[b][a] = -edge }))
    return table
  }
  const block = (name, text, lines) => text.replace(new RegExp(`(// ${name}:begin\\n)[\\s\\S]*?(// ${name}:end)`), (_, a, b) => a + lines + b)

  /** Fits y = 1 / (1 + exp(-x · theta)) by Newton's method; `firm` is how strongly each number is held near zero. */
  function fitted(rows, firm) {
    const size = rows[0].x.length, theta = Array(size).fill(0); let spread = []
    for (let step = 0; step < 25; step++) {
      const g = theta.map((v, i) => -firm(i) * v), h = Array.from({ length: size }, (_, i) => Array.from({ length: size }, (_, j) => i === j ? firm(i) : 0))
      for (const { x, y } of rows) { const p = 1 / (1 + Math.exp(-x.reduce((sum, v, i) => sum + v * theta[i], 0))); for (let i = 0; i < size; i++) if (x[i]) { g[i] += (y - p) * x[i]; for (let j = 0; j < size; j++) h[i][j] += p * (1 - p) * x[i] * x[j] } }
      const m = h.map((line, i) => [...line, ...line.map((_, j) => Number(i === j))])
      for (let i = 0; i < size; i++) { const d = m[i][i]; for (let j = 0; j < size * 2; j++) m[i][j] /= d; for (let k = 0; k < size; k++) if (k !== i) { const f = m[k][i]; for (let j = 0; j < size * 2; j++) m[k][j] -= f * m[i][j] } }
      const inverse = m.map(line => line.slice(size)); inverse.forEach((line, i) => { theta[i] += line.reduce((sum, v, j) => sum + v * g[j], 0) }); spread = inverse.map((line, i) => Math.sqrt(line[i]))
    }
    return { theta, spread }
  }

  const klassOf = id => unitById.get(id).klass, klasses = KINDS.filter(k => list.some(id => klassOf(id) === k)), of = Object.fromEntries(klasses.map(k => [k, list.filter(id => klassOf(id) === k)]))
  const between = (table, a, b) => { const all = of[a].flatMap(x => of[b].filter(y => y !== x).map(y => table[x][y])); return all.length ? mean(all) : 0 }
  /** How far ahead a kind should be against another one in whole battles: so many times (as a logarithm) as much of the other's strength
   * falls to it than the other way round, compared with what both usually do. There are only a few who hunt the big ones, so that has to be worth more. */
  const wish = (a, b) => WEB[a]?.includes(b) ? a === 'hunter' ? 2.2 : 1.9 : WEB[b]?.includes(a) ? -wish(b, a) : 0
  const at = id => unitIndex.get(id), roles = ['line', 'assault', 'vehicles', 'giants', 'wings'], total = own => own.reduce((sum, v) => sum + v, 0)
  /** Whole battles with all squads by chance and nobody's weak points laid bare, and all wounds written down. OUT=file keeps them, SEEN=file,file reads them again instead of fighting: `web`, `counters` and `crews` can all learn from the same battles. */
  const mixed = async (battles, from, more = {}) => process.env.SEEN ? process.env.SEEN.split(',').flatMap(file => JSON.parse(readFileSync(file, 'utf8'))) : Promise.all(pairs.flatMap(([a, b], p) => Array.from({ length: battles }, (_, k) => { const races = k % 2 ? [b, a] : [a, b], seed = from * 1000 + p * 97 + k; return play({ ...more, closed: ['radar'], trace: true, map: mapOf(p + (k >> 1)), layout: ((k >> 1) + p * 2 + from) * 2 + k % 2, races, seed, crews: races.map((_, side) => Object.fromEntries(roles.map((role, c) => [role, Math.floor(Math.abs(Math.sin(seed * 7.7 + side * 31.3 + c * 91.1)) * 1e4) % 2]))) }) })))
    .then(all => { const runs = all.map(({ races, crews, winner, map, time, peak, busy, stuck, ledger, wounds }) => ({ races, crews, winner, map, time, peak, busy, stuck, made: ledger.map(own => list.map(id => own[at(id) * 3] * unitById.get(id).power)), wounds: list.map(a => list.map(b => +wounds[at(a) * UNITS.length + at(b)].toFixed(1))) })); if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify(runs)); return runs })
  /** Takes out how strong everybody is in general, so what is left says whom he suits: `v[i][j]` is `r[i] - r[j]` and something particular to the two. */
  function particular(v, w) {
    const r = v.map(() => 0)
    for (let round = 0; round < 200; round++) v.forEach((row, i) => { let sum = 0, all = 0; row.forEach((value, j) => { if (i !== j) { sum += w[i][j] * (value + r[j]); all += w[i][j] } }); if (all) r[i] = sum / all })
    return v.map((row, i) => row.map((value, j) => i === j ? 0 : value - r[i] + r[j]))
  }
  /** Who suits whom in these battles: how much of each other's strength two kinds take, for as much as there was of either, as the
   * logarithm of the one over the other. Units that have hardly met lean on what their kinds do. */
  function suited(runs) {
    const took = list.map((_, i) => list.map((_, j) => runs.reduce((sum, r) => sum + r.wounds[i][j], 0))), met = list.map(() => list.map(() => 0))
    for (const { made } of runs) for (const side of [0, 1]) { const all = total(made[1 - side]); made[side].forEach((v, i) => { if (v) made[1 - side].forEach((o, j) => { met[i][j] += v * o / all }) }) }
    const sure = list.map((_, i) => list.map((_, j) => i !== j && met[i][j] && met[j][i] ? 1 / (1 + 40 / (took[i][j] + took[j][i] + 1e-9)) : 0))
    // Whoever cannot reach somebody at all would trade endlessly well with him, so everybody is taken to have done a little.
    const units = particular(list.map((_, i) => list.map((_, j) => sure[i][j] ? Math.max(-4, Math.min(4, Math.log((took[i][j] + 4) / met[i][j] / ((took[j][i] + 4) / met[j][i])))) : 0)), sure)
    const members = klasses.map(k => list.flatMap((id, i) => klassOf(id) === k ? [i] : [])), kinds = members.map(a => members.map(b => { let sum = 0, all = 1e-9; for (const i of a) for (const j of b) { sum += sure[i][j] * units[i][j]; all += sure[i][j] } return a === b ? 0 : sum / all }))
    const kind = list.map(id => klasses.indexOf(klassOf(id))), firm = (i, j) => sure[i][j] ? 1 / (1 + 300 / (took[i][j] + took[j][i])) : 0
    return { kinds, units: list.map((_, i) => list.map((_, j) => i === j ? 0 : firm(i, j) * units[i][j] + (1 - firm(i, j)) * kinds[kind[i]][kind[j]])) }
  }
  /** From logarithms to the numbers in the table, between -1 and 1. */
  const squeeze = v => Math.tanh(v / 2.5)
  const favour = (r, table) => { let sum = 0; r.made[0].forEach((v, i) => { if (v) r.made[1].forEach((o, j) => { sum += v * o * table[i][j] }) }); return sum / total(r.made[0]) / total(r.made[1]) }
  /** Does the army that the table favours win? One fit over all battles tells how much an advantage is worth; `v` is how much each battle's first army is favoured. */
  function foretold(runs, v) {
    const { theta, spread } = fitted(runs.map((r, k) => { const x = Array(ids.length + 1).fill(0); r.races.forEach((id, i) => { x[ids.indexOf(id)] += i ? -1 : 1 }); x[ids.length] = v[k] * 10; return { x, y: Number(r.winner === 0) } }), i => i < ids.length ? 1 : .002), k = ids.length, wide = Math.sqrt(mean(v, o => o * o))
    return `the favoured army wins ${pc(mean(runs.map((r, k) => Number((v[k] > 0) === (r.winner === 0)))))}, a tenth is worth ${sign(theta[k])} ± ${spread[k].toFixed(2)}, two armies are ${wide.toFixed(3)} apart, so the better mix wins ${pc(1 / (1 + Math.exp(-theta[k] * wide * 10)))}`
  }
  /** How much the first army of each battle is favoured, by a table that is made from the other battles. */
  function apart(runs) { const v = Array(runs.length); for (let f = 0; f < 6; f++) { const table = suited(runs.filter((_, k) => k % 6 !== f)).units.map(row => row.map(squeeze)); runs.forEach((r, k) => { if (k % 6 === f) v[k] = favour(r, table) }) } return v }
  const matrix = (kinds, show = sign) => { console.log(' '.repeat(10) + klasses.map(k => k.slice(0, 6).padStart(7)).join('')); klasses.forEach((a, i) => console.log(a.padEnd(10) + kinds[i].map((v, j) => (i === j ? '.' : show(v)).padStart(7)).join(''))) }
  function kept(kinds) {
    const promised = klasses.flatMap((a, i) => (WEB[a] ?? []).map(b => [a, b, squeeze(kinds[i][klasses.indexOf(b)])])), wrong = promised.filter(([, , v]) => v < .1)
    console.log(`promised ${promised.length}, true ${promised.length - wrong.length}, on average ${sign(mean(promised, o => o[2]))}\nnot true: ${wrong.map(([a, b, v]) => `${a}>${b} ${sign(v)}`).join('  ') || 'none'}`)
    console.log('not promised: ' + klasses.flatMap((a, i) => klasses.flatMap((b, j) => a !== b && !WEB[a]?.includes(b) && squeeze(kinds[i][j]) > .15 ? [`${a}>${b} ${sign(squeeze(kinds[i][j]))}`] : [])).join('  '))
  }

  if (mode === 'web') {
    // What the web asks for is reached by who hits whom how hard: so many times as hard, so many times as much of him falls. Where
    // it asks for nothing, only the worst is evened out.
    const [battles = 24, rounds = 2, from = 1] = numbers, leans = Object.fromEntries(klasses.map(a => [a, Object.fromEntries(klasses.map(b => [b, LEAN[a]?.[b] ?? 1]))]))
    for (let round = 0; round < rounds; round++) {
      const runs = await mixed(battles, from + round, { leans }), { kinds } = suited(runs), wanted = particular(klasses.map(a => klasses.map(b => wish(a, b))), klasses.map(() => klasses.map(() => 1)))
      console.log(`\nround ${round + 1}: ${runs.length} battles  ${life(runs)}\n${foretold(runs, apart(runs))}`); kept(kinds)
      klasses.forEach((a, i) => klasses.forEach((b, j) => {
        if (j <= i) return
        // More than was asked for does no harm: rockets may be as deadly to fliers as they like.
        const w = wish(a, b), low = wanted[i][j] - (w > 0 ? .2 : w < 0 ? 1.2 : .6), high = wanted[i][j] + (w < 0 ? .2 : w > 0 ? 1.2 : .6), seen = kinds[i][j], by = Math.exp((Math.max(low, Math.min(high, seen)) - seen) * .45), keep = v => Math.max(.3, Math.min(3.3, v))
        leans[a][b] = keep(leans[a][b] * by); leans[b][a] = keep(leans[b][a] / by)
      }))
    }
    if (!process.env.DRY) { const book = new URL('klass.ts', FOLDER); writeFileSync(book, block('lean', readFileSync(book, 'utf8'), klasses.map(a => `  ${a}: { ${klasses.filter(b => a !== b && Math.abs(leans[a][b] - 1) > .03).map(b => `${b}: ${+leans[a][b].toFixed(2)}`).join(', ')} },\n`).join(''))) }
  } else if (mode === 'counters') {
    const named = only.filter(id => unitById.has(id))
    // With units named, everybody meets them in duels, and nothing is written.
    if (named.length) {
      const [count = 4, from = 1] = numbers, duels = await everybody(Array.from({ length: count }, (_, k) => from * 1000 + 500 + k), undefined, undefined, { few: Infinity, gifts: !process.env.PLAIN })
      for (const foe of named) { console.log(`\n${foe} (${klassOf(foe)}): how everybody does against it`); for (const r of ids) console.log('  ' + r.padEnd(8) + list.filter(id => unitById.get(id).race === r && id !== foe).map(id => [id, duels[id][foe]]).sort((x, y) => y[1] - x[1]).map(([id, v]) => `${id} ${sign(v)}`).join('  ')) }
      process.exit(0)
    }
    const [battles = 48, from = 1] = numbers, runs = await mixed(battles, from), { kinds, units } = suited(runs), table = units.map(row => row.map(squeeze)), so = (a, b) => table[list.indexOf(a)][list.indexOf(b)]
    console.log(`${runs.length} battles  ${life(runs)}\nthe table so far: ${foretold(runs, runs.map(r => favour(r, list.map(a => list.map(b => a === b ? 0 : edge(at(a), at(b)))))))}\nthe new one, on other battles than its own: ${foretold(runs, apart(runs))}`)
    matrix(kinds.map(row => row.map(squeeze))); kept(kinds)
    console.log('beats without a word why: ' + [...new Set(list.flatMap(a => list.filter(b => a !== b && so(a, b) >= .15 && !WHY[klassOf(a)]?.[klassOf(b)] && klassOf(a) !== klassOf(b)).map(b => `${klassOf(a)}>${klassOf(b)}`)))].join('  '))
    for (const r of ids) console.log(`${r.padEnd(8)} has nobody against: ` + (list.filter(foe => !list.some(id => id !== foe && unitById.get(id).race === r && so(id, foe) >= .15)).join('  ') || 'nobody'))
    if (!process.env.DRY) {
      const file = new URL('counters.ts', FOLDER), letter = v => String.fromCharCode(109 + Math.max(-12, Math.min(12, Math.round(v * 10))))
      let text = block('order', readFileSync(file, 'utf8'), ids.map(r => '  ' + list.filter(id => unitById.get(id).race === r).map(id => `'${id}'`).join(', ') + ',\n').join(''))
      text = block('table', text, list.map(a => `  '${list.map(b => a === b ? 'm' : letter(so(a, b))).join('')}', // ${a}\n`).join(''))
      writeFileSync(file, text)
    }
  } else if (mode === 'race') {
    const [battles = 12, from = 1] = numbers, runs = await Promise.all(pairs.flatMap(([a, b], n) => Array.from({ length: battles }, (_, k) => play({ map: mapOf(n + (k >> 1)), layout: ((k >> 1) + n * 2 + from) * 2 + k % 2, races: k % 2 ? [b, a] : [a, b], seed: from * 1000 + n * 50 + k, plain: !!process.env.PLAIN }))))
    const between = (a, b) => runs.filter(r => r.races.includes(a) && r.races.includes(b)), share = (all, race) => all.length ? pc(mean(all, r => Number(r.races[r.winner] === race))) : '·', ahead = (all, race, key = 'lead') => mean(all, r => r.races[0] === race ? r[key] : -r[key]).toFixed(2), per = (all, race, key) => { const own = mean(all, r => r.own[r.races.indexOf(race)][key]), other = mean(all, r => r.own[1 - r.races.indexOf(race)][key]); return (own / (other || 1)).toFixed(2) }
    for (const map of MAPS) { const own = runs.filter(r => r.map === map); if (own.length) console.log(`${map.padEnd(9)} left side ${own.filter(r => r.winner === 0).length}/${own.length}  ${life(own)}`) }
    for (const [name, read] of [['wins', share], ['lead in troops', ahead], ['front, 1 at the enemy’s core', (all, race) => ahead(all, race, 'front')], ['buildings torn down, compared with the other side', (all, race) => per(all, race, 'razed')], ['gold earned', (all, race) => per(all, race, 'earned')], ['troops lost', (all, race) => per(all, race, 'bled')], ['places taken', (all, race) => per(all, race, 'taken')]]) {
      console.log(`\n${name}\n` + ' '.repeat(9) + ids.map(id => id.padStart(9)).join('') + '      all')
      for (const a of ids) console.log(a.padEnd(9) + ids.map(b => (a === b ? '–' : read(between(a, b), a)).padStart(9)).join('') + read(runs.filter(r => r.races.includes(a)), a).padStart(9))
    }
    const places = [...new Set(runs.map(r => r.map))]
    console.log('\nwins by map\n' + ' '.repeat(9) + places.map(map => map.padStart(9)).join(''))
    for (const id of ids) console.log(id.padEnd(9) + places.map(map => share(runs.filter(r => r.map === map && r.races.includes(id)), id).padStart(9)).join(''))
    // What a point of strength of every kind has done: enemies felled, and buildings broken, against the average of all.
    const sums = UNITS.map((unit, type) => { let made = 0, felled = 0, broken = 0; for (const r of runs) for (const list of r.ledger) { made += list[type * 3] * unit.power; felled += list[type * 3 + 1]; broken += list[type * 3 + 2] } return { unit, made, felled, broken } }).filter(o => o.made > 0 && o.unit.race !== 'neutral')
    const total = key => sums.reduce((sum, o) => sum + o[key], 0), all = { felled: total('felled') / total('made'), broken: total('broken') / total('made') }
    console.log('\nper point of strength, 1 is the average: enemies felled / buildings broken / share of the own troops')
    for (const id of ids) { const own = sums.filter(o => o.unit.race === id), sum = key => own.reduce((n, o) => n + o[key], 0); console.log(`${id.padEnd(8)} ${(sum('felled') / sum('made') / all.felled).toFixed(2)} / ${(sum('broken') / sum('made') / all.broken).toFixed(2)}   ` + own.map(o => `${o.unit.id} ${(o.felled / o.made / all.felled).toFixed(1)}/${(o.broken / o.made / all.broken).toFixed(1)}/${pc(o.made / sum('made'))}`).join('  ')) }
    const own = runs.flatMap(r => r.own)
    console.log(`\nper side: changed over ${mean(own, o => o.retools).toFixed(1)}  drills ${mean(own, o => o.drills).toFixed(1)}  research and drills ${mean(own, o => o.done).toFixed(1)}  camps ${mean(own, o => o.camps.length).toFixed(1)}  upgrades ${mean(own, o => o.raised).toFixed(1)}  tactics ${mean(own, o => o.tactics).toFixed(1)}  with a radar ${pc(mean(own, o => Number(o.radar)))}`)
    console.log('feats per battle: ' + Object.keys(runs[0].feats).map(k => `${k} ${mean(runs, r => r.feats[k]).toFixed(0)}`).join('  '))
  } else if (mode === 'vigor') {
    // Whole battles between all races, sides swapped, and in each of them both sides are made a little stronger or weaker by
    // chance. One fit over all battles then tells how strong every race is and how much a little strength is worth.
    const [battles = 30, from = 1] = numbers, dice = n => { const x = Math.sin(n * 127.1 + from * 311.7) * 43758.5453; return x - Math.floor(x) }
    const runs = await Promise.all(pairs.flatMap(([a, b], n) => Array.from({ length: battles }, (_, k) => {
      const races = k % 2 ? [b, a] : [a, b], seed = from * 1000 + n * 97 + (k >> 1), extra = races.map((_, i) => (dice(seed * 2 + i + k * 7919) * 2 - 1) * .16), byRace = Object.fromEntries(races.map((id, i) => [id, Math.exp(extra[i])]))
      const factors = Object.fromEntries(list.filter(id => byRace[unitById.get(id).race]).map(id => [id, [byRace[unitById.get(id).race], byRace[unitById.get(id).race]]]))
      return play({ factors, extra, map: mapOf(n + (k >> 1)), layout: ((k >> 1) + n * 2 + from) * 2 + k % 2, races, seed })
    })))
    // Chance that the left side wins = 1 / (1 + exp(-(race - race + worth * (extra - extra) + left))).
    const { theta, spread } = fitted(runs.map(r => { const x = Array(ids.length + 2).fill(0); x[ids.indexOf(r.races[0])]++; x[ids.indexOf(r.races[1])]--; x[ids.length] = r.extra[0] - r.extra[1]; x[ids.length + 1] = 1; return { x, y: Number(r.winner === 0) } }), i => i < ids.length ? 1.2 : .002)
    const worth = theta[ids.length], middle = mean(ids.map((_, k) => k), k => theta[k])
    console.log(`${runs.length} battles, 10% more strength changes the chance to win by ${pc(1 / (1 + Math.exp(-worth * .1)) - .5)}, left side ${sign(theta[ids.length + 1])}  ${life(runs)}`)
    console.log(ids.map((id, k) => { const own = runs.filter(r => r.races.includes(id)); return `${id.padEnd(8)} wins ${pc(mean(own, r => Number(r.races[r.winner] === id)))}  strength ${sign(theta[k] - middle)} ± ${spread[k].toFixed(2)}  vigor ${VIGOR[id]} -> ${(VIGOR[id] * Math.exp(-(theta[k] - middle) / worth)).toFixed(3)} ± ${(spread[k] / worth).toFixed(3)}` }).join('\n'))
    // What is left when all races are equally strong belongs to the pair: some meet their nemesis on the other side.
    const own = ([a, b]) => {
      let gap = 0
      const all = runs.filter(r => r.races.includes(a) && r.races.includes(b)).map(r => { const side = r.races[0] === a ? 1 : -1; return { won: Number(r.races[r.winner] === a), at: theta[ids.indexOf(a)] - theta[ids.indexOf(b)] + side * (worth * (r.extra[0] - r.extra[1]) + theta[ids.length + 1]) } })
      for (let round = 0; round < 20; round++) { let up = -gap, down = 1; for (const { won, at } of all) { const p = 1 / (1 + Math.exp(-at - gap)); up += won - p; down += p * (1 - p) } gap += up / down }
      return 1 / (1 + Math.exp(-gap))
    }
    console.log('pairs between equals: ' + pairs.map(pair => `${pair.join(':')} ${pc(own(pair))}`).join('  '))
    if (!process.env.DRY) { const next = ids.map((id, k) => VIGOR[id] * Math.exp(-(theta[k] - middle) / worth)), all = Math.exp(mean(next, v => Math.log(v))), file = new URL('content.ts', FOLDER); writeFileSync(file, block('vigor', readFileSync(file, 'utf8'), '  ' + ids.map((id, k) => `${id}: ${+(next[k] / all).toFixed(3)}`).join(', ') + ',\n')) }
  } else if (mode === 'levers') {
    const [battles = 40, from = 1] = numbers, dice = n => { const x = Math.sin(n * 127.1 + from * 311.7) * 43758.5453; return x - Math.floor(x) }
    const runs = await Promise.all(pairs.flatMap(([a, b], n) => Array.from({ length: battles }, (_, k) => {
      const races = k % 2 ? [b, a] : [a, b], seed = from * 1000 + n * 97 + (k >> 1), draw = (salt, wide) => races.map((_, i) => (dice(seed * 2 + i + k * 7919 + salt * 1013) * 2 - 1) * wide), extra = draw(1, .12), walls = draw(2, .4), gifts = draw(3, .7).map(v => 1 + v)
      const factors = Object.fromEntries(list.flatMap(id => { const i = races.indexOf(unitById.get(id).race); return i < 0 ? [] : [[id, [Math.exp(extra[i]), Math.exp(extra[i])]]] }))
      return play({ factors, extra, walls, raze: walls.map(Math.exp), gifts, map: mapOf(n + (k >> 1)), layout: ((k >> 1) + n * 2 + from) * 2 + k % 2, races, seed })
    })))
    const names = [...ids, 'strength', 'buildings', ...ids.map(id => `gift of ${id}`), 'left side']
    const { theta, spread } = fitted(runs.map(r => { const x = Array(names.length).fill(0); r.races.forEach((id, i) => { const s = i ? -1 : 1, k = ids.indexOf(id); x[k] += s; x[5] += s * r.extra[i]; x[6] += s * r.walls[i]; x[7 + k] += s * (r.gifts[i] - 1) }); x[12] = 1; return { x, y: Number(r.winner === 0) } }), i => i < 5 ? .3 : .002)
    console.log(`${runs.length} battles  ${life(runs)}\n` + names.map((name, k) => `${name.padEnd(16)} ${sign(theta[k])} ± ${spread[k].toFixed(2)}${k > 6 && k < 12 ? `   the whole gift is worth ${pc(theta[k] / theta[5])} more strength` : k === 6 ? `   breaking walls twice as fast is worth ${pc(theta[6] * Math.log(2) / theta[5])} more strength` : k < 5 ? `   wins ${pc(mean(runs.filter(r => r.races.includes(name)), r => Number(r.races[r.winner] === name)))}   as strong as ${pc(Math.exp((theta[k] - mean(theta.slice(0, 5))) / theta[5]))}` : ''}`).join('\n'))
    const all = [1, 2].map(o => runs.reduce((sum, r) => sum + r.ledger.reduce((n, own) => n + UNITS.reduce((m, _, t) => m + own[t * 3 + o], 0), 0), 0) / runs.reduce((sum, r) => sum + r.ledger.reduce((n, own) => n + UNITS.reduce((m, unit, t) => m + own[t * 3] * unit.power, 0), 0), 0))
    for (const id of ids) { const own = runs.flatMap(r => r.races.includes(id) ? [r.ledger[r.races.indexOf(id)]] : []), sum = o => own.reduce((n, l) => n + UNITS.reduce((m, unit, t) => m + l[t * 3 + o] * (o ? 1 : unit.power), 0), 0); console.log(`${id.padEnd(8)} per point of strength: enemies felled ${(sum(1) / sum(0) / all[0]).toFixed(2)}, buildings broken ${(sum(2) / sum(0) / all[1]).toFixed(2)}`) }
  } else if (mode === 'answer') {
    // Two generals of the same wit, and one of them does without something: every battle is fought twice, with the sides changed.
    const [battles = 40, from = 1] = numbers, all = { base: true, sites: true, tactics: true, crews: true }, blind = Object.fromEntries(['line', 'assault', 'vehicles', 'giants', 'wings'].map(role => [role, 0]))
    const WITHOUT = {
      'looks at the enemy, against squads picked by chance': (at, k) => ({ crews: [0, 1].map(side => side === at ? {} : Object.fromEntries(Object.keys(blind).map((role, c) => [role, Math.floor(Math.abs(Math.sin((k >> 1) * 37.7 + c * 91.3 + from) * 1e4)) % 2]))) }),
      'changes camps over, against one who only chooses when he builds': at => ({ duties: [0, 1].map(side => ({ ...all, crews: side === at })) }),
      'has a radar, against hearsay': at => ({ taste: [0, 1].map(side => side === at ? {} : { radar: 0 }) }),
      'changes camps over only for a good reason, against one who does it for any': at => ({ lean: [0, 1].map(side => side === at ? .15 : .05) }),
    }
    for (const [name, without] of Object.entries(WITHOUT)) {
      if (only.length && !only.some(word => name.includes(word))) continue
      const runs = await Promise.all(Array.from({ length: battles }, (_, k) => { const at = k % 2, a = ids[(k >> 1) % 5], b = ids[((k >> 1) + 1 + Math.floor((k >> 1) / 5) % 4) % 5]; return play({ map: mapOf(k >> 1), layout: (k >> 1) * 2 + from * 7, races: at ? [b, a] : [a, b], seed: from * 1000 + 300 + (k >> 1), at, ...without(at, k) }) }))
      console.log(`whoever ${name}, wins ${pc(mean(runs, r => Number(r.winner === r.at)))} of ${runs.length}, lead in troops ${sign(mean(runs, r => r.at ? -r.lead : r.lead))}, camps changed over ${mean(runs, r => r.own[r.at].retools).toFixed(1)} times  ${life(runs)}`)
    }
  } else if (mode === 'crews') {
    // Everybody against everybody, and every camp of both sides is set to one of its squads by chance and stays there. One fit
    // over all battles tells what the second squad of each camp is worth compared with the first, and how strong the races are.
    const [battles = 40, from = 1] = numbers, camps = RACES.flatMap(race => race.builds.filter(def => def.crews?.length > 1).map(def => ({ race: race.id, def }))), runs = await mixed(battles, from)
    // Whom the counters favour is known, and taken into account: what is left is how good a squad is in general.
    const lucky = apart(runs), at = race => camps.length + ids.indexOf(race), rowOf = (r, k) => { const x = Array(camps.length + ids.length + 2).fill(0); r.races.forEach((race, side) => { const sign = side ? -1 : 1; x[at(race)] += sign; camps.forEach((camp, c) => { if (camp.race === race) x[c] += sign * (r.crews[side][camp.def.role] - .5) }) }); x[x.length - 2] = lucky[k] * 10; x[x.length - 1] = 1; return { x, y: Number(r.winner === 0) } }
    const factors = new Map(), power = (r, side, id) => r.made[side][list.indexOf(id)], all = (r, side) => total(r.made[side])
    // Only whoever serves in no other squad of his race can be made better or worse. Changing the others would change those
    // squads too, and with the mirrors and archers of a race its whole strength.
    const own = camps.map(({ race, def }) => runs.flatMap(r => r.races.flatMap((id, side) => id === race ? [{ r, side, crew: r.crews[side][def.role] }] : []))), alone = camps.map(({ race, def }) => def.crews.map(crew => crew.troops.map(({ unit }) => unit).filter(id => camps.filter(camp => camp.race === race).flatMap(camp => camp.def.crews).filter(crew => crew.troops.some(({ unit }) => unit === id)).length === 1)))
    const shares = camps.map((_, c) => alone[c].map((some, k) => mean(own[c].filter(o => o.crew === k), ({ r, side }) => some.reduce((sum, id) => sum + power(r, side, id), 0) / all(r, side)) || 0)), weight = shares.map(([a, b]) => Math.max(.02, a + b))
    // A unit is hardly ever off by more than some 8%, so what a camp with a few soldiers seems to decide is mostly luck.
    const { theta, spread } = fitted(runs.map(rowOf), i => i < camps.length ? (19.9 * weight[i] * .08) ** -2 : i < camps.length + ids.length ? 1.2 : .002)
    console.log(`${runs.length} battles  ${life(runs)}\n${foretold(runs, lucky)}`)
    camps.forEach(({ race, def }, c) => {
      const won = crew => mean(own[c].filter(o => o.crew === crew), ({ r, side }) => Number(r.winner === side)), by = theta[c] / (19.9 * weight[c])
      alone[c].forEach((some, k) => some.forEach(id => factors.set(id, Math.exp(k ? -by : by))))
      console.log(`${race.padEnd(8)} ${def.id.padEnd(13)} ${def.crews.map(crew => crew.id).join(' / ').padEnd(24)} wins ${pc(won(0))} / ${pc(won(1))}   second against first ${sign(theta[c])} ± ${spread[c].toFixed(2)}, ${shares[c].map(pc).join(' / ')} of the troops → ${alone[c].map((some, k) => some.map(id => `${id} ${sign(k ? -by : by)}`).join(' ') || '·').join(' / ')}`)
    })
    const middle = mean(ids, id => theta[at(id)]), next = ids.map(id => VIGOR[id] * Math.exp(-(theta[at(id)] - middle) / 19.9)), whole = Math.exp(mean(next, v => Math.log(v)))
    console.log(ids.map((id, k) => { const own = runs.filter(r => r.races.includes(id)); return `${id.padEnd(8)} wins ${pc(mean(own, r => Number(r.races[r.winner] === id)))} of ${own.length}  strength ${sign(theta[at(id)] - middle)} ± ${spread[at(id)].toFixed(2)}  vigor ${VIGOR[id]} -> ${(next[k] / whole).toFixed(3)}` }).join('\n'))
    if (!process.env.DRY) {
      const file = new URL('content.ts', FOLDER)
      let text = block('worth', readFileSync(file, 'utf8'), ids.map(r => '  ' + list.filter(id => unitById.get(id).race === r).map(id => `${id}: [${(WORTH[id] ?? [1, 1]).map(v => +(v * (factors.get(id) ?? 1)).toFixed(3)).join(', ')}]`).join(', ') + ',\n').join(''))
      text = block('vigor', text, '  ' + ids.map((id, k) => `${id}: ${+(next[k] / whole).toFixed(3)}`).join(', ') + ',\n'); writeFileSync(file, text)
    }
  } else if (mode === 'levels') {
    const [battles = 24, from = 1, ...some] = numbers, base = from * 1000
    const rows = Array.from({ length: LEVEL_COUNT - LESSONS }, (_, k) => getLevel(k + LESSONS + 1)).filter(({ n }) => !some.length || some.includes(n)).map(level => ({ ...level, ...goalOf(level), at: Math.log(incomeOf(level.n)), runs: [] }))
    const lean = value => 1 / (1 + Math.exp(-value)), odds = share => Math.log(share / (1 - share))
    // One slope for all of them, an own middle for each: what is known about few battles of one level leans on all the others.
    let slope = -6
    const fit = () => {
      for (let round = 0; round < 60; round++) {
        let up = 0, down = 0
        for (const row of rows) {
          for (let k = 0; k < 4; k++) { let g = -(row.mid - row.start) * .5, h = .5; for (const { x, won } of row.runs) { const p = lean(slope * (x - row.mid)); g += -slope * (won - p); h += slope * slope * p * (1 - p) } row.mid += Math.max(-.3, Math.min(.3, g / h)) }
          for (const { x, won } of row.runs) { const p = lean(slope * (x - row.mid)), d = x - row.mid; up += d * (won - p); down += d * d * p * (1 - p) }
        }
        slope = Math.max(-22, Math.min(-2.5, slope + Math.max(-1, Math.min(1, up / (down + .4)))))
      }
      // An easy opponent waits for a slow player, so no purse alone makes it win; it never gets a fuller one than the player.
      for (const row of rows) row.at = Math.max(Math.log(.22), Math.min(Math.log(row.grade === 'easy' ? 1 : 2.4), row.mid + odds(row.goal) / slope))
    }
    for (const row of rows) row.start = row.mid = row.at - odds(row.goal) / slope
    // Wide steps first, then closer and closer around the goal.
    for (const [k, [share, wide]] of [[.34, .3], [.3, .12], [.36, .05]].entries()) {
      await Promise.all(rows.flatMap(row => Array.from({ length: Math.round(battles * share) }, async (_, i) => {
        const x = row.at + (i % 3 - 1) * wide, { winner, time, ruined } = await play({ kind: 'level', n: row.n, eco: Math.exp(x), who: row.who, seed: base + row.n * 200 + k * 60 + i })
        row.runs.push({ x, won: Number(winner === 0), time, ruined })
      })))
      fit(); console.log(`round ${k + 1}: slope ${slope.toFixed(1)}  ` + rows.map(row => `${row.n}: ${Math.exp(row.at).toFixed(2)}`).join('  '))
    }
    const found = rows.map(row => {
      // Only wins against an opponent as rich as the final one: a poorer one falls sooner.
      const last = Math.round(battles * .36), won = row.runs.filter(r => r.won && Math.abs(r.x - row.at) < .13), par = targetOf(row.config.hold, won)
      console.log(`${String(row.n).padStart(2)} ${row.grade.padEnd(6)} income ${Math.exp(row.at).toFixed(2)}  goal ${pc(row.goal)}  seen ${pc(mean(row.runs.slice(-last), r => r.won))} of ${last}  ${row.config.hold ? `${median(won.map(r => r.ruined))} buildings lost` : `wins after ${median(won.map(r => r.time)).toFixed(0)} s`} → ${par}`)
      return [row.n, Math.exp(row.at)]
    })
    if (!process.env.DRY) keepTrims(found)
  } else if (mode === 'check') {
    const [battles = 20, from = 1, ...some] = numbers, base = from * 1000, won = runs => runs.filter(r => r.winner === 0), all = !!process.env.PLAYERS
    const players = n => n <= LESSONS ? ['pupil', 'novice'] : all ? ['masher', 'slow', 'keen', .55, .85] : [goalOf(getLevel(n)).who]
    const rows = await Promise.all(Array.from({ length: LEVEL_COUNT }, (_, k) => k + 1).filter(n => !some.length || some.includes(n)).map(async n => [getLevel(n), await Promise.all(players(n).map(who => Promise.all(Array.from({ length: battles }, (_, k) => play({ kind: 'level', n, who, seed: base + 500000 + n * 200 + k })))))]))
    const names = level => level.n <= LESSONS ? ['pupil', 'novice'] : ['camps only', 'first time', 'practised', 'average', 'sharp']
    for (const [level, tries] of rows) {
      const best = tries.map(won).filter(list => list.length).at(-1) ?? [], seen = tries.map(runs => won(runs).length / runs.length), single = level.n > LESSONS && !all, { goal } = single ? goalOf(level) : {}, { hold } = level.config
      // A mark stands behind whatever luck alone hardly explains.
      const tale = single ? `goal ${pc(goal)}  seen ${pc(seen[0]).padStart(4)} ${Math.abs(seen[0] - goal) > 2 * Math.sqrt(goal * (1 - goal) / battles) ? '!' : ' '}` : seen.map((share, k) => `${names(level)[k]} ${pc(share).padStart(4)}`).join('  ')
      console.log(`${String(level.n).padStart(2)} ${level.grade.padEnd(6)} ${tale}`.padEnd(38) + `   ${hold ? `${median(best.map(r => r.ruined))} buildings lost` : `wins after ${median(best.map(r => r.time)).toFixed(0).padStart(3)} s`}, target ${level.par}: ${pc(mean(best, r => Number((hold ? r.ruined : r.time) <= level.par)))} reach it, ${pc(mean(best, r => Number(r.core[0] >= KEPT)))} with their core whole`)
    }
    for (const grade of ['lesson', 'easy', 'medium', 'hard', 'expert']) { const own = rows.filter(([level]) => level.grade === grade); if (own.length) console.log(`${grade.padEnd(6)} ` + own[0][1].map((_, k) => `${own[0][1].length > 1 ? names(own[0][0])[k] : 'seen'} ${pc(mean(own, ([, tries]) => won(tries[k]).length / tries[k].length))}`).join('  ')) }
  } else if (mode === 'bands') {
    // Names of difficulties or of players restrict the table: `bands 40 7 admiral legend average sharp`.
    const [battles = 20, from = 1] = numbers, cast = [['camps only', 'masher'], ['first time', 'slow'], ['novice', 'deaf'], ['with radar', 'novice'], ['practised', 'keen'], ['average', .55], ['sharp', 1]], some = (list, name) => list.some(o => only.includes(name(o))) ? list.filter(o => only.includes(name(o))) : list
    const players = some(cast, o => o[0]).map(o => o[1]), chosen = some(BANDS.map((band, b) => ({ band, b })), o => o.band.id)
    console.log(' '.repeat(9) + some(cast, o => o[0]).map(([name]) => name.padStart(12)).join(''))
    const rows = await Promise.all(chosen.map(async ({ band, b }) => [band, await Promise.all(players.map(who => Promise.all(Array.from({ length: battles }, (_, k) => play({ kind: 'level', band: b, who, map: mapOf(k), races: [ids[k % 5], ids[(k * 2 + 1 + (k / 5 | 0)) % 5]], seed: from * 1000 + 400 + k })))))]))
    for (const [band, tries] of rows) console.log(band.id.padEnd(9) + tries.map(runs => pc(mean(runs, r => Number(r.winner === 0))).padStart(12)).join(''))
  }
  clearInterval(alive)
  process.exit(0)
}
