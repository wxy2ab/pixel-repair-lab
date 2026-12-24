// Plays Star Claw Legion against itself on all processor cores and says how fair and how lively it is.
//
//   node --import tsx scripts/tune-star-claw.mjs race [battles]     every race against every other, sides swapped; so many battles per pair
//   node --import tsx scripts/tune-star-claw.mjs diary [battles]    two races, with what each of them owns along the way
//   node --import tsx scripts/tune-star-claw.mjs sites [battles]    a general who fights for the places against one who does not
//   node --import tsx scripts/tune-star-claw.mjs worth [battles]    what each kind of place is worth to a side that owns one from the start
//   node --import tsx scripts/tune-star-claw.mjs style [battles]    every style of play against the plain one; `style 24 1 sky steel` looks at these two only
//   node --import tsx scripts/tune-star-claw.mjs bands [battles]    the five difficulties against a novice and a sharp player
//   node --import tsx scripts/tune-star-claw.mjs mash [battles]     camp after camp and never an upgrade: against the five difficulties, against an equal general, and against one who upgrades before all else
//   node --import tsx scripts/tune-star-claw.mjs levels [battles]   finds the income of every opponent of the campaign and the time for the third star, and writes both into levels.ts
//   node --import tsx scripts/tune-star-claw.mjs check [battles]    plays the campaign as it is and sets what comes out against the goal of every battle; with PLAYERS=1 it lets somebody who only puts up camps, a beginner, an average and a sharp player try them all, and with PARS=1 it sets the times for the third star anew
//   node --import tsx scripts/tune-star-claw.mjs duel [strength]    every unit of one race against every unit of another at equal strength
//   node --import tsx scripts/tune-star-claw.mjs tiers              what real camps send, race against race, and how well each race storms a place
//   node --import tsx scripts/tune-star-claw.mjs match [rounds]     camp against camp of the same kind, and the factors that make the races equals in each
//   node --import tsx scripts/tune-star-claw.mjs gifts [battles]   how much the gift of each race is worth to it, at several strengths of the gift
//   node --import tsx scripts/tune-star-claw.mjs fair [rounds]      what each unit adds to an army that meets the other race, and the damage that makes it worth its strength
//
// It takes up to six cores; WORKERS=3 leaves more of them to others. With PLAIN=1 the races fight without their gifts. Every kind of check uses its own seeds. Add a number after the battles to look at another set of seeds, and after that names of
// races to look at these only: `race 8 1 dark` plays all pairs with the dark machines, `duel 90 1 dark meteor` those two, and
// `match 6 1 dark` changes the dark machines until they are equals of the others. `bands 30 1 admiral legend` plays these difficulties only.
// `levels 44 1 16 17` and `check 20 2 16 17` look at these battles only.
import { readFileSync, writeFileSync } from 'node:fs'
import { cpus } from 'node:os'
import { isMainThread, parentPort, Worker } from 'node:worker_threads'
import { Commander, DOCTRINES, idle, playOut } from '../src/web/minigames/star-claw/commander.ts'
import { buildById, RACES, UNITS, unitById } from '../src/web/minigames/star-claw/content.ts'
import { BANDS, Masher, Novice } from '../src/web/minigames/star-claw/bands.ts'
import { RAID } from '../src/web/minigames/star-claw/crowd.ts'
import { Battle, STEP } from '../src/web/minigames/star-claw/engine.ts'
import { prepareLesson } from '../src/web/minigames/star-claw/lessons.ts'
import { getLevel, LESSONS, LEVEL_COUNT, WHOLE } from '../src/web/minigames/star-claw/levels.ts'
import { MAPS as PLACES } from '../src/web/minigames/star-claw/maps.ts'
import { siteById, SITES } from '../src/web/minigames/star-claw/sites.ts'
import { Pupil } from './star-claw-pupil.ts'

const MAPS = PLACES.map(map => map.id), mapOf = n => MAPS[n % MAPS.length]
/** Who stands in for the player in the battles of a grade, and how often it should win from the first to the last of them. */
const GOALS = { easy: ['novice', .95, .85], medium: [.55, .8, .7], hard: [.85, .7, .6], expert: [1, .55, .45] }
function goalOf({ n, race, grade }) {
  const alike = Array.from({ length: LEVEL_COUNT }, (_, k) => getLevel(k + 1)).filter(level => level.race === race && level.grade === grade), [who, from, to] = GOALS[grade]
  return { who, goal: from + (to - from) * (alike.length > 1 ? alike.findIndex(level => level.n === n) / (alike.length - 1) : .5) }
}
/** Time for the third star. Good but not perfect: a little more than the usual win takes. */
const parOf = times => Math.max(150, Math.min(540, Math.round(([...times].sort((a, b) => a - b)[times.length >> 1] ?? 400) * 1.08 / 10) * 10))
/** Writes incomes and pars into levels.ts; the battles that are not in the list keep theirs. */
function keepLevels(found) {
  const file = new URL('../src/web/minigames/star-claw/levels.ts', import.meta.url), text = readFileSync(file, 'utf8'), [, now] = text.match(/\/\/ tune:begin\n([\s\S]*?)\/\/ tune:end/)
  const all = new Map([...now.matchAll(/(\d+): \[([\d.]+), (\d+)\]/g)].map(([, n, eco, par]) => [+n, [+eco, +par]]))
  for (const [n, value] of found) all.set(n, value)
  const lines = [...all].sort((a, b) => a[0] - b[0]).map(([n, [eco, par]]) => `${n}: [${eco}, ${par}]`), block = Array.from({ length: Math.ceil(lines.length / 10) }, (_, k) => '  ' + lines.slice(k * 10, k * 10 + 10).join(', ') + ',\n').join('')
  writeFileSync(file, text.replace(/(\/\/ tune:begin\n)[\s\S]*?(\/\/ tune:end)/, (_, a, b) => a + block + b))
}
/** Equal strength of two kinds, shoulder to shoulder in the middle of a real map, until one of them is gone. */
function duel(a, b, strength, seed) {
  const battle = new Battle({ map: 'rift', sides: [{ race: 'human', gold: 0, eco: 0 }, { race: 'swarm', gold: 0, eco: 0 }] }, seed)
  for (const own of battle.sides) own.gifted = false
  // Nobody else around: the guards of the places only cost time.
  for (let i = 0; i < battle.crowd.top; i++) if (battle.crowd.alive[i]) battle.crowd.remove(i)
  const line = (unit, side) => {
    const def = unitById.get(unit), n = Math.max(1, Math.round(strength / def.power)), rows = Math.max(1, Math.ceil(Math.sqrt(n / 3))), files = Math.ceil(n / rows)
    for (let k = 0; k < n; k++) battle.crowd.spawn(unit, side, ...onRoad(battle, (side ? 1 : -1) * (15 + Math.floor(k / files) * def.r * 2.6), (k % files - (files - 1) / 2) * Math.min(def.r * 2.6, 34 / files)))
    return n
  }
  const start = [line(a, 0), line(b, 1)]
  while (battle.winner === null && battle.time < 50 && battle.sides[0].count && battle.sides[1].count) battle.step()
  const left = battle.sides.map((own, i) => Math.min(1, own.power / (start[i] * unitById.get([a, b][i]).power)))
  return left[0] - left[1]
}

/** Camps the way generals really mix them, and which of their squads are out by then. */
const TIERS = { early: { camps: { infantry: 3, veterans: 2 }, both: false }, middle: { camps: { infantry: 3, veterans: 2, vehicles: 2, wings: 1 }, both: false }, late: { camps: { infantry: 3, veterans: 2, vehicles: 2, wings: 1.5 }, both: true }, full: { camps: { infantry: 3, veterans: 2, vehicles: 2, wings: 1.5, giants: 1, fleet: .6 }, both: true } }
const ROLES = ['infantry', 'veterans', 'vehicles', 'wings', 'giants', 'fleet']
for (const role of ROLES) for (const both of [false, true]) TIERS[role + (both ? ' 3' : ' 1')] = { camps: { infantry: 2, veterans: 1.5, [role]: 4 }, both }
function army(race, tier, strength) {
  const { camps, both } = TIERS[tier], list = []
  const share = RACES.find(r => r.id === race).builds.filter(b => camps[b.role]).flatMap(b => { const giant = b.role === 'giants' || b.role === 'fleet', w = camps[b.role] / b.period; return both ? [[b.troops[0], w * (giant ? 2 / 3 : .5)], [b.troops[1], w * (giant ? 1 / 3 : .5)]] : [[b.troops[0], w]] })
  const all = share.reduce((sum, [squad, w]) => sum + squad.count * w * unitById.get(squad.unit).power, 0)
  for (const [squad, w] of share) for (let k = 0; k < Math.round(squad.count * w * strength / all); k++) list.push(squad.unit)
  return list
}
function shuffled(list, seed) {
  for (let k = list.length - 1, a = seed * 9301 + 7; k > 0; k--) { a = (a * 1103515245 + 12345) & 0x7fffffff; const j = a % (k + 1); [list[k], list[j]] = [list[j], list[k]] }
  return list
}
/** Two races with armies out of real camps; above zero when the first one is ahead. */
const clash = (a, b, tier, seed) => meet([a, b], [army(a, tier, 400), army(b, tier, 400)], seed, 60)
/** Two races whose camps keep sending troops at each other for two minutes, with nobody in command and no gifts: how much more of its
 * strength the second one loses, from -1 to 1. This is what a battle is made of, small troops that arrive one after the other. */
function stream(a, b, tier, seed, gifted = false) {
  const races = seed % 2 ? [b, a] : [a, b], battle = new Battle({ map: mapOf(seed), layout: seed >> 1, sides: races.map(race => ({ race, gold: 1e6, eco: 0, core: 6 })) }, seed), lost = [0, 0], fell = battle.fell.bind(battle)
  // With `gifted` the first one has its gift and the second one goes without.
  for (const own of battle.sides) own.gifted = gifted && own.side === seed % 2
  battle.fell = (i, def) => { if (battle.time > 20 && battle.crowd.side[i] < 2) lost[battle.crowd.side[i]] += def.power; fell(i, def) }
  const { camps, both } = TIERS[tier]
  for (const side of [0, 1]) for (const role of ROLES) for (let k = 0; k < Math.round((camps[role] ?? 0) * .8); k++) {
    const def = RACES.find(r => r.id === races[side]).builds.find(o => o.role === role)
    if (battle.build(side, def.id)) continue
    const camp = battle.structs.at(-1)
    while (both && camp.level < 3) battle.upgrade(camp)
  }
  while (battle.winner === null && battle.time < 120) battle.step()
  const edge = (lost[1] - lost[0]) / (lost[0] + lost[1] || 1)
  return seed % 2 ? -edge : edge
}
/** What the strength of a gift hangs on, and values to try. */
const GIFTS = { human: ['every', [10, 8, 6]], swarm: ['share', [.06, .1, .14]], radiant: ['step', [.03, .02, .014]], dark: ['first', [2, 2.5, 3]], meteor: ['damage', [9, 6, 4]] }
/** Share of a troop that is left after it has stormed a place, or below zero when it fails. */
function storm(race, tier, dear, strength, seed) {
  const battle = new Battle({ map: mapOf(seed), layout: seed, sides: [{ race, gold: 0, eco: 0 }, { race, gold: 0, eco: 0 }] }, seed), { contest, crowd, field } = battle
  const site = contest.sites.filter(o => o.dear === dear).sort((a, b) => field.far(0, a.index) - field.far(0, b.index))[0]
  // They come from where troops gather for it, as in a battle.
  const [x, y] = field.rallyAt(0, site.index)
  shuffled(army(race, tier, strength), seed).forEach((unit, n) => crowd.spawn(unit, 0, x + Math.cos(n * 2.399) * Math.sqrt(n) * .55, y + Math.sin(n * 2.399) * Math.sqrt(n) * .55, RAID, site.index))
  battle.step()
  while (site.owner !== 0 && battle.time < 80 && battle.sides[0].count) battle.step()
  let left = 0
  for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] && crowd.side[i] === 0) left += UNITS[crowd.type[i]].power
  return site.owner === 0 ? (left + site.force) / strength : -.2
}
/** A spot on the road, so many metres from its middle and so many to the side. */
const onRoad = ({ field }, along, off) => field.at(.5 + along / 160, off)
/** Nobody around but the two armies: no gifts, no guards. */
function bare(races, seed) {
  const battle = new Battle({ map: 'rift', layout: seed, sides: races.map(race => ({ race, gold: 0, eco: 0 })) }, seed)
  for (const own of battle.sides) own.gifted = false
  for (let i = 0; i < battle.crowd.top; i++) if (battle.crowd.alive[i]) battle.crowd.remove(i)
  return battle
}
/** Lets two armies meet; above zero when the first one has more of itself left. The first one changes sides with the seed.
 * A third stands ready, the others come in over the next three quarters of a minute the way camps send them, so the fast ones do not always arrive alone. */
function meet(races, lists, seed, limit) {
  const swap = seed % 4 > 1, battle = bare(swap ? [races[1], races[0]] : races, seed), start = [0, 0], rows = (swap ? [lists[1], lists[0]] : lists).map(list => shuffled(list, seed)), next = [0, 0]
  const enter = (side, until) => { for (; next[side] < until; next[side]++) { const n = next[side], unit = rows[side][n]; battle.crowd.spawn(unit, side, ...onRoad(battle, (side ? 1 : -1) * (n < rows[side].length / 3 ? 17 + Math.floor(n / 26) * 1.7 : 42), (n % 26 - 12.5) * 1.5)); start[side] += unitById.get(unit).power } }
  while (battle.winner === null && battle.time < limit) {
    for (const side of [0, 1]) enter(side, Math.min(rows[side].length, rows[side].length * (1 / 3 + battle.time / 45 * 2 / 3)))
    battle.step()
    if (battle.time > 46 && !(battle.sides[0].count && battle.sides[1].count)) break
  }
  const left = battle.sides.map((own, i) => Math.min(1, own.power / start[i]))
  return (left[0] - left[1]) * (swap ? -1 : 1)
}
/** A kind that is off gets a little of both: harder blows and a thicker skin. */
const adjust = factors => { for (const [unit, factor] of Object.entries(factors)) { const def = unitById.get(unit); def.hp = HP.get(unit) * factor ** .4; def.guns.forEach((gun, k) => { gun.damage = BASE.get(unit)[k] * factor ** .6 }) } }
/** An army with a good third of one kind in it against the other race; `unit` may be a race for its plain mix. */
function fair(unit, seed, factors) {
  adjust(factors)
  // The neutral ones take turns in both armies.
  const ids = RACES.map(r => r.id), def = unitById.get(unit), race = !def ? unit : def.race !== 'neutral' ? def.race : ids[(seed >> 2) % ids.length], others = ids.filter(id => id !== race), other = others[seed % others.length]
  // Kinds that come from level 3 on are judged among grown armies.
  const second = def && RACES.find(r => r.id === race).builds.some(b => b.troops?.[1].unit === unit), tier = !def || second ? 'full' : 'middle', extra = def ? Array(Math.max(1, Math.round(160 / def.power))).fill(unit) : army(race, tier, 160)
  return meet([race, other], [[...army(race, tier, 320), ...extra], army(other, tier, 480)], seed, 75)
}
/** The battle as a general sees it who has a habit: `camps` never thinks of anything but more camps, `tall` puts up few of them and upgrades first. */
function habit(battle, kind) {
  if (!kind) return battle
  const camp = id => buildById.get(id).kind === 'camp', many = side => battle.structs.filter(s => s.side === side && s.kind === 'camp').length
  const blind = kind === 'camps' ? { upgradePrice: () => null, projects: () => [], unlocked: (side, id) => camp(id) ? battle.unlocked(side, id) : 'closed' }
    : { unlocked: (side, id) => camp(id) && many(side) >= 2 + battle.sides[side].core.level ? 'full' : battle.unlocked(side, id) }
  return new Proxy(battle, { get: (it, key) => key in blind ? blind[key] : typeof it[key] === 'function' ? it[key].bind(it) : it[key] })
}
/** One battle of the campaign. `who` plays it: somebody who only puts up camps, a novice, somebody who follows the lesson, or a general of so much wit. */
function campaign({ n, eco, seed, who }) {
  const { config, wit, doctrine } = getLevel(n), battle = new Battle({ ...config, sides: [config.sides[0], { ...config.sides[1], eco: eco ?? config.sides[1].eco }] }, seed)
  prepareLesson(n, battle, 0)
  const me = who === 'masher' ? new Masher(battle, 0) : who === 'novice' ? new Novice(battle, 0) : who === 'pupil' ? new Pupil(battle, 0, n) : new Commander(battle, 0, { wit: who, seed: seed + 5 })
  return playOut(battle, [me, new Commander(battle, 1, { wit, doctrine, seed: seed + 17 })])
}
const BASE = new Map(UNITS.map(unit => [unit.id, unit.guns.map(gun => gun.damage)])), HP = new Map(UNITS.map(unit => [unit.id, unit.hp]))

if (!isMainThread) {
  parentPort.on('message', job => {
    if (job.kind === 'duel') { const { a, b, strength, seeds } = job; parentPort.postMessage({ ...job, edge: seeds.reduce((sum, seed) => sum + duel(a, b, strength, seed), 0) / seeds.length }); return }
    if (job.kind === 'fair') { parentPort.postMessage({ ...job, edge: job.seeds.reduce((sum, seed) => sum + fair(job.unit, seed, job.factors), 0) / job.seeds.length }); return }
    if (job.kind === 'clash') { adjust(job.factors ?? {}); parentPort.postMessage({ ...job, edge: job.seeds.reduce((sum, seed) => sum + (job.flow ? stream : clash)(...job.pair, job.tier, seed), 0) / job.seeds.length }); return }
    if (job.kind === 'gift') {
      const { gift } = RACES.find(r => r.id === job.race), [key] = GIFTS[job.race], held = key === 'damage' ? gift.gun : gift, usual = held[key]
      held[key] = job.value
      const edge = job.seeds.reduce((sum, seed) => sum + stream(job.race, job.race, job.tier, seed, true), 0) / job.seeds.length
      held[key] = usual; parentPort.postMessage({ ...job, edge }); return
    }
    if (job.kind === 'level') { const { winner, time, core, taken } = campaign(job); parentPort.postMessage({ ...job, winner, time, core: core[0], taken }); return }
    if (job.kind === 'storm') { parentPort.postMessage({ ...job, left: job.seeds.reduce((sum, seed) => sum + storm(job.race, job.tier, job.dear, job.strength, seed), 0) / job.seeds.length }); return }
    const { map, races, seed, wits = [1, 1], eco = [1, 1], gold = [320, 320], styles = ['even', 'even'], duties = [], habits = [], limit = 900, novice = -1, masher = -1 } = job
    const setup = holds => new Battle({ map, layout: job.layout ?? seed, sky: job.sky, sides: races.map((race, i) => ({ race, gold: gold[i], eco: eco[i], ...holds?.[i] ? { holds: holds[i] } : {} })) }, seed)
    let battle = setup()
    if (job.owns) {
      // The place next door is of the kind in question and has an owner.
      const { side, kind, level } = job.owns, { contest, field } = battle, [near] = [...contest.sites].sort((p, q) => field.far(side, p.index) - field.far(side, q.index))
      battle = setup([0, 1].map(k => k === side ? [{ kind: near.def.id, level }] : null))
      battle.contest.sites[near.index].def = siteById.get(kind)
    }
    if (job.plain) for (const own of battle.sides) own.gifted = false
    let stuck = 0, busy = 0, shots = 0, looks = 0, before = 0, lead = 0, leads = 0
    const diary = []
    const generals = [0, 1].map(side => side === masher ? new Masher(battle, side) : side === novice ? new Novice(battle, side, job.lazy) : new Commander(habit(battle, habits[side]), side, { wit: wits[side], seed: seed + side * 17, doctrine: DOCTRINES.find(d => d.id === styles[side]), ...duties[side] ? { duties: duties[side] } : {} }))
    const watch = { update() {
      if (job.diary && battle.ticks % 450 === 0) diary.push(battle.sides.map(own => { const mine = battle.structs.filter(s => s.side === own.side && s.def); return [own.power, battle.income(own.side), mine.filter(s => s.kind === 'camp').reduce((n, s) => n + s.level, 0), mine.filter(s => s.kind === 'tower').reduce((n, s) => n + s.level, 0), own.done.size, battle.contest.sites.filter(site => site.owner === own.side).length, own.stats.made, own.stats.lost, own.core.level] }))
      if (battle.ticks % 75) return
      // How far the left one is ahead in troops; tells sooner than who wins which race is the stronger one.
      const [mine, theirs] = battle.sides.map(own => own.power)
      if (battle.time > 45 && mine + theirs) { lead += (mine - theirs) / (mine + theirs); leads++ }
      const all = battle.sides[0].count + battle.sides[1].count
      if (all > 600) { looks++; stuck += idle(battle) / all; busy += battle.crowd.firing / all; shots += (battle.crowd.shots - before) / 5 }
      before = battle.crowd.shots
    } }
    const result = playOut(battle, [...generals, watch], limit), kinds = battle.sides.map(own => { const n = {}; for (const s of battle.structs) if (s.side === own.side && s.def) n[s.def.id] = (n[s.def.id] ?? 0) + s.level; return n })
    parentPort.postMessage({ ...job, ...result, diary, kinds, lead: lead / (leads || 1), stuck: stuck / (looks || 1), busy: busy / (looks || 1), shots: shots / (looks || 1), flips: battle.contest.sites.reduce((n, site) => n + site.flips, 0), tactics: battle.sides.map(own => own.stats.tactics), resorts: battle.sides.map(own => own.spent) })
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
  const play = job => new Promise(done => { queue.push({ job, done }); waiting.shift()?.() })
  const alive = setInterval(() => {}, 1000)
  const [mode = 'race', count = '10', from = '1', ...only] = process.argv.slice(2), battles = +count, base = +from * 1000, ids = RACES.map(race => race.id), [one = 'human', two = one === 'swarm' ? 'human' : 'swarm'] = only
  /** All pairs of races, or those with one of the named races in them. */
  const pairs = ids.flatMap((a, i) => ids.slice(i + 1).map(b => [a, b])).filter(pair => !only.length || pair.some(id => only.includes(id)))
  const mean = (list, read = value => value) => list.reduce((sum, item) => sum + read(item), 0) / (list.length || 1), median = list => [...list].sort((a, b) => a - b)[list.length >> 1] ?? 0
  const pc = value => `${Math.round(value * 100)}%`
  const life = runs => `median ${median(runs.map(r => r.time)).toFixed(0)} s (${Math.min(...runs.map(r => r.time)).toFixed(0)}–${Math.max(...runs.map(r => r.time)).toFixed(0)})  peak ${Math.max(...runs.map(r => r.peak))}  firing ${pc(mean(runs, r => r.busy))}  shots/s ${mean(runs, r => r.shots).toFixed(0)}  standing ${(mean(runs, r => r.stuck) * 100).toFixed(1)}%  captures ${mean(runs, r => r.flips).toFixed(1)}  last resorts ${mean(runs, r => r.resorts.filter(Boolean).length).toFixed(1)}`
  if (mode === 'race') {
    // Both ways round on the same ground, and in the end every map in all its layouts.
    const runs = await Promise.all(pairs.flatMap(([a, b], n) => Array.from({ length: battles }, (_, k) => play({ map: mapOf(n + (k >> 1)), layout: ((k >> 1) + n * 2 + +from) * 2 + k % 2, races: k % 2 ? [b, a] : [a, b], seed: base + n * 50 + k, plain: !!process.env.PLAIN }))))
    const between = (a, b) => runs.filter(r => r.races.includes(a) && r.races.includes(b)), share = (list, race) => list.length ? pc(mean(list, r => Number(r.races[r.winner] === race))) : '·'
    for (const map of MAPS) { const own = runs.filter(r => r.map === map); if (own.length) console.log(`${map}: left side ${own.filter(r => r.winner === 0).length}/${own.length}  ${life(own)}`) }
    console.log(' '.repeat(9) + ids.map(id => id.padStart(9)).join('') + '      all')
    for (const a of ids) console.log(a.padEnd(9) + ids.map(b => (a === b ? '–' : share(between(a, b), a)).padStart(9)).join('') + share(runs.filter(r => r.races.includes(a)), a).padStart(9))
    const ahead = (list, race) => mean(list, r => r.races[0] === race ? r.lead : -r.lead).toFixed(2)
    console.log('\nlead in troops, on average')
    for (const a of ids) console.log(a.padEnd(9) + ids.map(b => (a === b ? '–' : ahead(between(a, b), a)).padStart(9)).join('') + ahead(runs.filter(r => r.races.includes(a)), a).padStart(9))
  } else if (mode === 'diary') {
    const runs = await Promise.all(Array.from({ length: battles }, (_, k) => play({ map: mapOf(k >> 2), races: k % 4 < 2 ? [one, two] : [two, one], seed: base + k, diary: true })))
    const names = ['power', 'income', 'camps', 'towers', 'research', 'places', 'made', 'lost', 'core']
    console.log('seconds ' + names.map(n => n.padStart(16)).join(''))
    for (let at = 0; at < 24; at++) {
      const seen = runs.filter(r => r.diary[at]).map(r => r.races[0] === one ? r.diary[at] : [r.diary[at][1], r.diary[at][0]])
      if (seen.length < runs.length / 2) break
      console.log(String(at * 30).padStart(7) + ' ' + names.map((_, k) => `${mean(seen, d => d[0][k]).toFixed(k === 1 || k === 8 ? 1 : 0)} : ${mean(seen, d => d[1][k]).toFixed(k === 1 || k === 8 ? 1 : 0)}`.padStart(16)).join(''))
    }
    for (const race of [one, two]) { const sum = {}; for (const r of runs) for (const [id, n] of Object.entries(r.kinds[r.races.indexOf(race)])) sum[id] = (sum[id] ?? 0) + n / runs.length; console.log(race, Object.entries(sum).sort((a, b) => b[1] - a[1]).map(([id, n]) => `${id} ${n.toFixed(1)}`).join('  ')) }
    console.log(`${one} wins ${pc(mean(runs, r => Number(r.races[r.winner] === one)))} of ${runs.length}`)
  } else if (mode === 'sites') {
    const lazy = { base: true, sites: false, tactics: true }
    const runs = await Promise.all(Array.from({ length: battles }, (_, k) => { const race = ids[(k >> 1) % ids.length], keen = k % 2; return play({ map: mapOf(k >> 2), races: [race, race], seed: base + 200 + k, keen, duties: keen ? [lazy, undefined] : [undefined, lazy] }) }))
    console.log(`whoever fights for the places wins ${pc(mean(runs, r => Number(r.winner === r.keen)))} of ${runs.length}  ${life(runs)}`)
  } else if (mode === 'worth') {
    // Nobody fights for places here, so whoever owns one keeps it.
    const idle = { base: true, sites: false, tactics: true }, kinds = SITES.map(site => site.id).filter(id => !only.length || only.includes(id))
    const rows = await Promise.all(['none', ...kinds].map(async kind => [kind, await Promise.all(Array.from({ length: battles }, (_, k) => { const race = ids[(k >> 1) % ids.length], side = k % 2; return play({ map: mapOf(k >> 1), races: [race, race], seed: base + 800 + (k >> 1), side, duties: [idle, idle], limit: 260, ...kind === 'none' ? {} : { owns: { side, kind, level: 2 } } }) }))]))
    for (const [kind, runs] of rows) console.log(`${kind.padEnd(8)} lead in troops ${mean(runs, r => r.side ? -r.lead : r.lead).toFixed(3).padStart(6)}  in battles of ${mean(runs, r => r.time).toFixed(0)} s`)
  } else if (mode === 'style') {
    const rows = await Promise.all(DOCTRINES.slice(1).filter(({ id }) => !only.length || only.includes(id)).map(async ({ id }) => [id, await Promise.all(Array.from({ length: battles }, (_, k) => { const race = ids[(k >> 1) % ids.length], at = k % 2; return play({ map: mapOf(k >> 2), races: [race, race], seed: base + 400 + k, at, styles: at ? ['even', id] : [id, 'even'] }) }))]))
    for (const [id, runs] of rows) console.log(`${id.padEnd(6)} wins ${pc(mean(runs, r => Number(r.winner === r.at)))} of ${runs.length}  ${life(runs)}`)
  } else if (mode === 'bands') {
    const rows = await Promise.all(BANDS.filter(({ id }) => !only.length || only.includes(id)).map(async band => {
      const run = extra => Promise.all(Array.from({ length: battles }, (_, k) => play({ map: mapOf(k >> 2), races: [ids[k % ids.length], ids[(k * 2 + 1) % ids.length]], seed: base + 600 + k, wits: [1, band.wit], eco: [1, band.eco], gold: [320, band.gold], styles: ['even', DOCTRINES[k % DOCTRINES.length].id], ...extra })))
      const [lazy, novice, sharp] = await Promise.all([run({ novice: 0, lazy: true, limit: 660 }), run({ novice: 0, limit: 660 }), run({})])
      return { band, lazy, novice, sharp }
    }))
    const wins = runs => pc(mean(runs, r => Number(r.winner === 0)))
    for (const { band, lazy, novice, sharp } of rows) console.log(`${band.id.padEnd(8)} builder only ${wins(lazy).padStart(4)}  novice ${wins(novice).padStart(4)}  sharp ${wins(sharp).padStart(4)}   sharp: ${life(sharp)}`)
  } else if (mode === 'mash') {
    const wins = runs => pc(mean(runs, r => Number(r.winner === 0))).padStart(4), set = (extra, seed) => Promise.all(Array.from({ length: battles }, (_, k) => play({ map: mapOf(k >> 2), races: [ids[k % ids.length], ids[(k * 2 + 1) % ids.length]], seed: base + seed + k, ...extra })))
    const rows = await Promise.all(BANDS.filter(({ id }) => !only.length || only.includes(id)).map(async ({ id, wit, eco, gold }) => {
      const foe = { wits: [.55, wit], eco: [1, eco], gold: [320, gold], limit: 660 }
      return [id, await Promise.all([set({ ...foe, masher: 0 }, 900), set({ ...foe, habits: ['camps'] }, 900), set({ ...foe, novice: 0 }, 900)])]
    }))
    for (const [id, [plain, busy, novice]] of rows) console.log(`${id.padEnd(8)} camps and nothing else ${wins(plain)}  camps, places and tactics ${wins(busy)}  a novice who upgrades ${wins(novice)}`)
    // The same race on both sides, the same income and the same sharp general: only the habit differs.
    const equal = other => Promise.all(Array.from({ length: battles }, (_, k) => { const race = ids[(k >> 1) % ids.length], at = k % 2; return play({ map: mapOf(k >> 2), races: [race, race], seed: base + 950 + k, at, habits: at ? [other, 'camps'] : ['camps', other] }) }))
    const [usual, tall] = (await Promise.all([undefined, 'tall'].map(equal))).map(runs => pc(mean(runs, r => Number(r.winner === r.at))))
    console.log(`camps only against the same general without that habit wins ${usual}, against one with few camps who upgrades first ${tall}`)
  } else if (mode === 'levels') {
    const rows = Array.from({ length: LEVEL_COUNT - LESSONS }, (_, k) => getLevel(k + LESSONS + 1)).filter(({ n }) => !only.length || only.includes(String(n))).map(level => ({ ...level, ...goalOf(level), at: Math.log(level.config.sides[1].eco), runs: [] }))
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
      for (const row of rows) row.at = Math.max(Math.log(.22), Math.min(Math.log(2.4), row.mid + odds(row.goal) / slope))
    }
    for (const row of rows) row.start = row.mid = row.at - odds(row.goal) / slope
    // Wide steps first, then closer and closer around the goal.
    const rounds = [[.34, .3], [.3, .12], [.36, .05]]
    for (const [k, [share, wide]] of rounds.entries()) {
      await Promise.all(rows.flatMap(row => Array.from({ length: Math.round(battles * share) }, async (_, i) => {
        const x = row.at + (i % 3 - 1) * wide, { winner, time, core } = await play({ kind: 'level', n: row.n, eco: Math.exp(x), who: row.who, seed: base + row.n * 200 + k * 60 + i })
        row.runs.push({ x, won: Number(winner === 0), time, core })
      })))
      fit(); console.log(`round ${k + 1}: slope ${slope.toFixed(1)}  ` + rows.map(row => `${row.n}: ${Math.exp(row.at).toFixed(2)}`).join('  '))
    }
    keepLevels(rows.map(row => {
      // Only wins against an opponent as rich as the final one: a poorer one falls sooner.
      const wins = row.runs.filter(r => r.won && Math.abs(r.x - row.at) < .13), par = parOf(wins.map(r => r.time))
      console.log(`${String(row.n).padStart(2)} ${row.grade.padEnd(6)} income ${Math.exp(row.at).toFixed(2)}  goal ${pc(row.goal)}  seen ${pc(mean(row.runs.slice(-Math.round(battles * .36)), r => r.won))} of ${Math.round(battles * .36)}  wins after ${median(wins.map(r => r.time)).toFixed(0)} s → par ${par}`)
      return [row.n, [+Math.exp(row.at).toFixed(2), par]]
    }))
  } else if (mode === 'check') {
    const numbers = Array.from({ length: LEVEL_COUNT }, (_, k) => k + 1).filter(n => !only.length || only.includes(String(n))), wins = runs => runs.filter(r => r.winner === 0)
    const all = !!process.env.PLAYERS, players = n => n <= LESSONS ? ['pupil', 'novice'] : all ? ['masher', 'novice', .55, 1] : [goalOf(getLevel(n)).who]
    const rows = await Promise.all(numbers.map(async n => [getLevel(n), await Promise.all(players(n).map(who => Promise.all(Array.from({ length: battles }, (_, k) => play({ kind: 'level', n, who, seed: base + 500000 + n * 200 + k })))))]))
    for (const [level, tries] of rows) {
      const best = tries.map(wins).filter(list => list.length).at(-1) ?? [], seen = tries.map(runs => wins(runs).length / runs.length), single = level.n > LESSONS && !all
      // A mark stands behind whatever luck alone hardly explains.
      const { goal } = single ? goalOf(level) : {}, tale = single ? `goal ${pc(goal)}  seen ${pc(seen[0]).padStart(4)} ${Math.abs(seen[0] - goal) > 2 * Math.sqrt(goal * (1 - goal) / battles) ? '!' : ' '}` : seen.map((share, k) => `${(level.n > LESSONS ? ['masher', 'novice', 'average', 'sharp'] : ['pupil', 'novice'])[k]} ${pc(share).padStart(4)}`).join('  ')
      console.log(`${String(level.n).padStart(2)} ${level.grade.padEnd(6)} ${tale}`.padEnd(38) + `   wins after ${median(best.map(r => r.time)).toFixed(0).padStart(3)} s, par ${level.par}: ${pc(mean(best, r => Number(r.time <= level.par)))} in time, ${pc(mean(best, r => Number(r.core >= WHOLE)))} with their core whole`)
    }
    for (const grade of ['easy', 'medium', 'hard', 'expert']) { const own = rows.filter(([level]) => level.grade === grade); if (own.length) console.log(`${grade.padEnd(6)} ` + (all ? ['masher', 'novice', 'average', 'sharp'] : ['seen']).map((who, k) => `${who} ${pc(mean(own, ([, tries]) => wins(tries[k]).length / tries[k].length))}`).join('  ') + (all ? '' : `  goal ${pc(mean(own, ([level]) => goalOf(level).goal))}`)) }
    if (process.env.PARS && !all) keepLevels(rows.flatMap(([level, [runs]]) => { const times = wins(runs).map(r => r.time); return level.n > LESSONS && times.length > 5 ? [[level.n, [level.config.sides[1].eco, parOf(times)]]] : [] }))
  } else if (mode === 'duel') {
    const pick = race => UNITS.filter(unit => unit.race === race), humans = pick(one), bugs = pick(two), strength = +process.argv[3] || 90
    const table = await Promise.all(humans.map(a => Promise.all(bugs.map(b => play({ kind: 'duel', a: a.id, b: b.id, strength, seeds: [base + 1, base + 2, base + 3] }).then(r => r.edge)))))
    console.log(' '.repeat(11) + bugs.map(b => b.id.slice(0, 6).padStart(7)).join('') + '   mean')
    humans.forEach((a, i) => console.log(a.id.padEnd(11) + table[i].map(v => (v > 0 ? '+' : '') + v.toFixed(2)).map(v => v.padStart(7)).join('') + `  ${mean(table[i], v => v).toFixed(2).padStart(5)}`))
    console.log('mean'.padEnd(11) + bugs.map((_, j) => mean(table, row => row[j]).toFixed(2).padStart(7)).join(''))
  } else if (mode === 'tiers') {
    const seeds = Array.from({ length: 6 }, (_, k) => base + k)
    const fights = await Promise.all(Object.keys(TIERS).flatMap(tier => [0, 1, 2].map(k => play({ kind: 'clash', pair: [one, two], tier, seeds: seeds.map(seed => seed + k * 6) }))))
    for (const tier of Object.keys(TIERS)) console.log(`${tier.padEnd(7)} ${one} against ${two} ${mean(fights.filter(f => f.tier === tier), f => f.edge).toFixed(2)}`)
    const jobs = await Promise.all(['early', 'late'].flatMap(tier => [[0, 50], [1, 100], [2, 200]].flatMap(([dear, strength]) => ids.map(race => play({ kind: 'storm', race, tier, dear, strength, seeds })))))
    for (const tier of ['early', 'late']) console.log(`${tier.padEnd(7)} left after storming  ` + [[0, 50], [1, 100], [2, 200]].map(([dear, strength]) => `dear ${dear} with ${strength}: ${ids.map(race => { const { left } = jobs.find(j => j.tier === tier && j.dear === dear && j.race === race); return race + ' ' + pc(left) }).join(', ')}`).join('   '))
  } else if (mode === 'gifts') {
    const rows = await Promise.all(ids.filter(id => !only.length || only.includes(id)).flatMap(race => GIFTS[race][1].flatMap(value => ['middle', 'full'].map(async tier => ({ race, value, tier, edge: mean(await Promise.all(Array.from({ length: Math.ceil(battles / 2) }, (_, n) => play({ kind: 'gift', race, value, tier, seeds: [base + n * 2, base + n * 2 + 1] }))), r => r.edge) })))))
    for (const { race, value, tier, edge } of rows) console.log(`${race.padEnd(8)} ${GIFTS[race][0]} ${String(value).padEnd(5)} ${tier.padEnd(7)} ahead by ${edge.toFixed(2)}`)
  } else if (mode === 'match') {
    const units = UNITS.filter(unit => unit.race !== 'neutral').map(unit => unit.id), factors = Object.fromEntries(units.map(id => [id, 1])), rounds = +process.argv[3] || 1
    const sign = value => (value > 0 ? '+' : '') + value.toFixed(2), troop = (race, role, k) => RACES.find(o => o.id === race).builds.find(o => o.role === role).troops[k].unit
    for (let round = 0; round < rounds; round++) {
      const many = pairs.length > 2 ? 6 : 12, seeds = Array.from({ length: many }, (_, n) => base + round * 50 + n), cool = 1 - round / rounds * .6
      const table = await Promise.all(pairs.flatMap(pair => ROLES.flatMap(role => [0, 1].map(async k => ({ pair, role, k, edge: mean(await Promise.all(Array.from({ length: many / 3 }, (_, n) => play({ kind: 'clash', flow: true, pair, tier: `${role} ${k ? 3 : 1}`, seeds: seeds.slice(n * 3, n * 3 + 3), factors }))), r => r.edge) })))))
      console.log(`round ${round + 1}: off by ${mean(table, o => Math.abs(o.edge)).toFixed(2)}`)
      for (const pair of pairs) console.log(`  ${pair.join(' against ').padEnd(26)}` + table.filter(o => o.pair === pair).map(o => `${o.role} ${o.k ? 3 : 1} ${sign(o.edge)}`).join('  '))
      if (round + 1 === rounds) break
      // Whoever comes out ahead with a kind of camp gives a little there, its opponent gains a little.
      const push = {}
      const moves = race => !only.length || only.includes(race), met = race => pairs.filter(pair => pair.includes(race)).length
      for (const { pair, role, k, edge } of table) pair.forEach((race, n) => { if (!moves(race)) return; const id = troop(race, role, k); push[id] = (push[id] ?? 0) + (n ? 1 : -1) * edge * (only.length ? .8 : .6) * cool / met(race) })
      for (const [id, by] of Object.entries(push)) factors[id] *= Math.exp(by)
      const all = only.length ? 0 : mean(units, id => Math.log(factors[id]))
      for (const id of units) factors[id] = Math.max(.25, Math.min(4, factors[id] * Math.exp(-all)))
    }
    for (const race of ids) if (!only.length || only.includes(race)) console.log(race + '  ' + UNITS.filter(unit => unit.race === race).map(unit => `${unit.id} x${factors[unit.id].toFixed(2)} → ${+(HP.get(unit.id) * factors[unit.id] ** .4).toPrecision(2)}, ${unit.guns.map((gun, k) => +(BASE.get(unit.id)[k] * factors[unit.id] ** .6).toPrecision(3)).join('/')}`).join('   '))
  } else if (mode === 'fair') {
    const units = UNITS.map(unit => unit.id), factors = Object.fromEntries(units.map(id => [id, 1])), rounds = +process.argv[3] || 1
    const sign = value => (value > 0 ? '+' : '') + value.toFixed(2)
    let edges = []
    for (let round = 0; round < rounds; round++) {
      const seeds = k => Array.from({ length: 4 }, (_, n) => base + round * 40 + k * 4 + n), ask = unit => Promise.all([0, 1].map(k => play({ kind: 'fair', unit, seeds: seeds(k), factors }))).then(list => mean(list, r => r.edge))
      const list = await Promise.all(units.map(ask))
      edges = list
      console.log(`round ${round + 1}: kinds off by ${mean(edges, Math.abs).toFixed(2)}   ${units.map((id, k) => id + ' ' + sign(edges[k])).join('  ')}`)
      if (round + 1 < rounds) {
        // A kind is judged against its own race, and the two races move towards each other in small steps: both at once would swing back and forth.
        const cool = 1 - round / rounds * .5, own = { neutral: 0 }; for (const race of ids) own[race] = mean(edges.filter((_, k) => unitById.get(units[k]).race === race))
        units.forEach((id, k) => { const { race } = unitById.get(id); factors[id] *= Math.exp(-.85 * cool * (edges[k] - own[race]) - (race === 'neutral' ? 0 : .2 * own[race])) })
        // Fights should last as long as before.
        const all = mean(units.filter(id => unitById.get(id).race !== 'neutral'), id => Math.log(factors[id]))
        for (const id of units) factors[id] = Math.max(.3, Math.min(3.2, factors[id] * Math.exp(-all)))
      }
    }
    for (const race of [...ids, 'neutral']) console.log(race + '  ' + UNITS.filter(unit => unit.race === race).map(unit => `${unit.id} x${factors[unit.id].toFixed(2)} → ${+(HP.get(unit.id) * factors[unit.id] ** .4).toPrecision(2)}, ${unit.guns.map((gun, k) => +(BASE.get(unit.id)[k] * factors[unit.id] ** .6).toPrecision(3)).join('/')}`).join('   '))
  }
  clearInterval(alive)
  process.exit(0)
}
void STEP
