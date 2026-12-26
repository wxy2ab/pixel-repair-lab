// Plays whole expeditions without a picture and says how each step of difficulty feels.
//
//   node --import tsx scripts/star-claw-expedition.ts runs 0 novice 4 [seed]     so many voyages of step 0 (0 to 4), with a beginner or `sharp`, on four processes; every voyage goes on to the end even after a lost battle, so late stops are measured too
//   node --import tsx scripts/star-claw-expedition.ts boost 2 6 [seed] [ids]     each boost alone, three times over (COPIES=1 for once), against the same battles without it
//   node --import tsx scripts/star-claw-expedition.ts table <file>               sums up what earlier calls have written (they print one JSON line per battle)
import { fork } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { Novice } from '../src/web/minigames/star-claw/bands'
import { Commander, DOCTRINES } from '../src/web/minigames/star-claw/commander'
import { Battle } from '../src/web/minigames/star-claw/engine'
import type { RaceId } from '../src/web/minigames/star-claw/types'
import { seeded } from '../src/web/minigames/star-claw/dice'
import { bondsOf, boostById, BOOSTS, schoolsOf } from '../games/star-claw/expedition/boosts'
import { eventById } from '../games/star-claw/expedition/events'
import { battleAt, doctrineById, STEPS } from '../games/star-claw/expedition/foes'
import { nextStops, stopById } from '../games/star-claw/expedition/route'
import { affordable, decide, goalOf, makeRun, orderOf, proceed, settle, take, travelTo, type Run } from '../games/star-claw/expedition/run'
import { Chronicle, reportOf } from '../games/star-claw/chronicle'

const RACES: readonly RaceId[] = ['human', 'swarm', 'radiant', 'dark', 'meteor']
type Who = 'novice' | 'sharp' | 'middling'
/** Somebody who builds what the boosts are good for. */
const TASTE: Record<string, string> = { host: 'flood', wall: 'guns', wing: 'sky', iron: 'steel', land: 'reach' }
function player(who: Who, battle: Battle, boosts: readonly string[], seed: number) {
  if (who === 'novice') return new Novice(battle, 0)
  const lead = schoolsOf(boosts).find(o => TASTE[o.school] && o.n >= 3)
  return new Commander(battle, 0, { wit: who === 'sharp' ? 1 : .6, seed: seed + 17, doctrine: DOCTRINES.find(d => d.id === (lead ? TASTE[lead.school] : 'even')) })
}
function fight(run: Run, who: Who) {
  const order = orderOf(run)!
  if (order.kind !== 'expedition') throw Error('No battle')
  const battle = new Battle(order.config, order.seed), foe = new Commander(battle, 1, { wit: order.wit, doctrine: doctrineById(order.doctrine), seed: order.seed }), own = player(who, battle, run.boosts, order.seed), chronicle = new Chronicle(battle)
  while (battle.winner === null && battle.time < 900) { own.update(); foe.update(); battle.step(); chronicle.stepped() }
  return reportOf(battle, chronicle, order)
}
/** A sensible traveller: mends when the core is worn, otherwise takes what comes and prefers boosts that fit together. */
function voyage(race: RaceId, step: number, seed: number, who: Who) {
  const random = seeded(seed * 7 + step), pick = <T,>(all: readonly T[]) => all[Math.floor(random() * all.length)], out: object[] = []
  let run = makeRun(race, step, seed, seed), alive = true
  for (let turns = 0; run.phase !== 'over' && turns < 80; turns++) {
    if (run.phase === 'map') {
      const stops = nextStops(run.route, run.at).filter(id => stopById(run.route, run.at)?.leap !== id).map(id => stopById(run.route, id)!), dock = stops.find(o => o.kind === 'repair')
      run = travelTo(run, (run.wear < .6 && dock ? dock : pick(stops)).id)
    } else if (run.phase === 'event') {
      if (run.choice) { run = proceed(run); continue }
      const { options } = eventById.get(goalOf(run)!.what!)!, able = options.map((o, k) => ({ o, k })).filter(({ o }) => affordable(run, o.deal)), mend = able.find(({ o }) => (o.deal?.wear ?? 0) > .2)
      run = decide(run, (run.wear < .6 && mend ? mend : pick(able)).k)
    } else if (run.phase === 'boost') {
      const best = [...run.offer].sort((a, b) => worth(b, run) - worth(a, run) || random() - .5)[0]
      run = take(run, best)
    } else {
      const stop = goalOf(run)!, before = run, t0 = Date.now(), report = fight(run, who)
      out.push({ k: 'battle', who, step, race, foe: report.sides[1].race, seed, col: stop.col, kind: stop.kind, what: stop.what, sky: stop.sky, won: report.won, alive, time: Math.round(report.time), cause: report.cause, wear: run.wear, core: +report.sides[0].core.toFixed(2), foeCore: +report.sides[1].core.toFixed(2), boosts: run.boosts, ms: Date.now() - t0 })
      const spare = run.spare
      run = settle(run, report)
      if (run === before) throw Error('Not settled')
      if (!report.won && (run.phase === 'over' || run.news === 'spare')) {
        if (spare <= 0) alive = false
        // Go on as if it had been won, so what lies further on gets measured too.
        const after = settle({ ...before, spare: Math.max(0, spare - 1) }, { ...report, won: true }); run = { ...after, wear: .6 }
      }
    }
  }
  out.push({ k: 'voyage', who, step, race, seed, alive, finale: run.route.finale, boosts: run.boosts, wear: run.wear })
  return out
}
const worth = (id: string, run: Run) => bondsOf(id, run.boosts).filter(o => o.ready).length + (boostById.get(id)!.rare ? 1 : 0)
/** The same battles with one boost three times over, or without any. */
function trial(id: string, step: number, seed: number) {
  const boost = boostById.get(id), race = boost?.race ?? RACES[seed % 5], route = makeRun(race, step, seed, seed).route, stop = route.stops.find(o => o.kind === 'battle' && !o.sky && o.col > 1) ?? route.stops[0]
  const boosts = boost ? Array(+(process.env.COPIES ?? 3)).fill(id) : [], lead = boost && TASTE[boost.school]
  const field = battleAt({ race, step, boosts, perks: [], cargo: 0, hull: 0, wear: 1, tries: 0 }, { ...stop, col: 3 }), battle = new Battle(field.config, field.seed)
  const own = new Commander(battle, 0, { wit: field.wit, seed: seed + 17, doctrine: DOCTRINES.find(d => d.id === (lead || 'even')) }), foe = new Commander(battle, 1, { wit: field.wit, doctrine: doctrineById(field.doctrine), seed })
  while (battle.winner === null && battle.time < 900) { own.update(); foe.update(); battle.step() }
  return [{ k: 'boost', id, race, seed, won: battle.winner === 0, time: Math.round(battle.time) }]
}
type Row = Record<string, never> & { k: string; who: Who; step: number; race: RaceId; foe: RaceId; col: number; kind: string; what: string; sky: string; won: boolean; alive: boolean; time: number; core: number; wear: number; cause: string; boosts: string[]; id: string }
function table(rows: readonly Row[]) {
  const group = (title: string, list: readonly Row[], key: (r: Row) => string) => {
    const all = new Map<string, Row[]>(); for (const r of list) { const k = key(r); (all.get(k) ?? all.set(k, []).get(k)!).push(r) }
    console.log('\n' + title); for (const [k, l] of [...all].sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true }))) { const time = l.map(r => r.time).sort((a, b) => a - b); console.log(`  ${k.padEnd(26)} ${String(l.length).padStart(4)}  won ${String(Math.round(l.filter(r => r.won).length / l.length * 100)).padStart(3)}%   ${Math.round(time[time.length >> 1])} s (${time[Math.floor(time.length * .1)]}-${time[Math.floor(time.length * .9)]})  core left ${(l.filter(r => r.won).reduce((s, r) => s + (r.core ?? 0), 0) / Math.max(1, l.filter(r => r.won).length)).toFixed(2)}`) }
  }
  const battles = rows.filter(r => r.k === 'battle'), trips = rows.filter(r => r.k === 'voyage'), name = (r: Row) => `${STEPS[r.step].id} ${r.who}`
  if (battles.length) {
    group('step and player', battles, name); group('along the way', battles, r => `${name(r)} ${['early', 'middle', 'late'][Math.min(2, Math.floor(r.col / (STEPS[r.step].columns - 1) * 3))]}`); group('kind', battles, r => `${name(r)} ${r.kind}`)
    group('formation', battles.filter(r => r.kind === 'elite' || r.kind === 'finale'), r => `${r.kind} ${r.what}`); group('own race', battles, r => `${name(r)} ${r.race}`); group('other race', battles, r => r.foe)
    console.log('\nvoyages that got to the end with the cores they had'); const all = new Map<string, Row[]>(); for (const r of trips) (all.get(name(r)) ?? all.set(name(r), []).get(name(r))!).push(r); for (const [k, l] of all) console.log(`  ${k.padEnd(26)} ${l.filter(r => r.alive).length} of ${l.length}`)
    const tally = new Map<string, [number, number]>(); for (const r of battles) for (const id of new Set(r.boosts)) { const o = tally.get(id) ?? [0, 0]; o[0]++; o[1] += Number(r.won); tally.set(id, o) }
    console.log('\nboosts owned'); console.log([...tally].filter(([, o]) => o[0] >= 12).sort((a, b) => b[1][1] / b[1][0] - a[1][1] / a[1][0]).map(([id, [n, w]]) => `${id} ${Math.round(w / n * 100)}%/${n}`).join('  '))
  }
  const single = rows.filter(r => r.k === 'boost'); if (single.length) group('one boost alone', single, r => r.id)
}

const [mode, a, b, c, d] = process.argv.slice(2)
if (mode === 'table') table(readFileSync(a, 'utf8').split('\n').filter(l => l.startsWith('{')).map(l => JSON.parse(l) as Row))
else if (mode === 'job') process.on('message', (m: string[]) => { for (const row of m[0] === 'runs' ? voyage(m[1] as RaceId, +m[2], +m[3], m[4] as Who) : trial(m[1], +m[2], +m[3])) console.log(JSON.stringify(row)); process.send!('done') })
else {
  const jobs: string[][] = []
  if (mode === 'runs') for (let k = 0; k < +c; k++) { const seed = +(d ?? 1) + k; jobs.push(['runs', RACES[seed % 5], a, String(seed), b]) }
  else { const ids = d ? d.split(',') : ['none', ...BOOSTS.map(o => o.id)]; for (const id of ids) for (let k = 0; k < +b; k++) jobs.push(['boost', id, a, String(+(c ?? 1) + k)]) }
  for (let n = 0; n < Math.min(+(process.env.WORKERS ?? 4), jobs.length); n++) { const child = fork(new URL(import.meta.url), ['job'], { execArgv: ['--import', 'tsx'] }), next = () => { const job = jobs.shift(); if (job) child.send(job); else child.kill() }; child.on('message', next); next() }
}
