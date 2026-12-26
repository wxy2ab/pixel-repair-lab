// How far scripted players get in the endless watch of Interstellar Defense, and one watch past the twentieth wave that anybody can fight again.
// They look at what the screen shows and give orders that the screen offers. Nothing is injected: a proof is a list of orders.
//   node --import tsx scripts/interstellar-endless.ts table [--player helper+plan] [--band soldier+captain] [--seeds 1-3] [--waves 40]   one line for each watch
//   node --import tsx scripts/interstellar-endless.ts try [--player plan] [--band captain] [--seeds 1]                                   one line for each wave
//   node --import tsx scripts/interstellar-endless.ts prove [--seeds 1-9]                                                               looks for a watch past wave 20 and stores it
//   node --import tsx scripts/interstellar-endless.ts check [--waves 5]                                                                 fights the stored one again
// Everywhere: --race human+swarm --map causeway --layout 0, and --set more=100,pace=.3 to try other numbers.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import type { Duties } from '../src/web/minigames/interstellar-defense/commander'
import { outputOf } from '../src/web/minigames/interstellar-defense/content'
import { nameOf, TUNE, type Chapter, type Endless } from '../src/web/minigames/interstellar-defense/endless'
import type { Given } from '../src/web/minigames/interstellar-defense/orders'
import { planOfEndless, POST, WATCHES, type EndlessRules } from '../src/web/minigames/interstellar-defense/plan'
import { Session, type End } from '../src/web/minigames/interstellar-defense/session'
import { aide, helped, nobody, type Player } from './interstellar-players/player'

export const RECORD = join(dirname(fileURLToPath(import.meta.url)), '../games/interstellar-defense/records/endless.json')
export interface Proof { player: string; rules: EndlessRules; session: number; given: Given[]; held: number; seconds: number; log: Chapter[]; end: End | null }
export const watchOn = (session: Session) => session.mission as Endless

// ---- the players ------------------------------------------------------------------------------
/** In every rest takes what the screen marks as the most fitting of the three, after a look at it. */
const choosing: Player = session => { const watch = watchOn(session); if (watch.phase === 'rest' && watch.chosen < 0 && session.battle.ticks % 30 === 0 && watch.due - session.battle.time < watch.coming.rest - 3) session.give({ k: 'mission', act: 'take', a: watch.fitting.k }) }
/** Hands duties to the aide or takes them back, if anything changes by it. */
const duty = (session: Session, part: Partial<Duties>) => { const { duties } = session.aide; if (Object.entries(part).some(([key, on]) => duties[key as keyof Duties] !== on)) session.give({ k: 'duty', duties: { ...duties, ...part } }) }
/** Lets the aide do everything as long as somebody is fighting, and in a rest sets the camps to whatever answers the forecast. */
const answering: Player = session => {
  const { battle } = session, watch = watchOn(session), fighting = watch.phase === 'attack'
  choosing(session)
  duty(session, { crews: fighting })
  if (fighting || battle.ticks % 30 !== 15) return
  for (const o of watch.answers()) {
    if (o.k === 'crew') session.give({ k: 'retool', s: o.struct, crew: o.crew }, 'advice')
    else if (o.gain > .1) session.give({ k: 'build', id: o.def.id, crew: Math.max(0, o.crew) }, 'advice')
  }
}
/** Puts the core first from the fifth wave on, because it feeds and staffs all camps: after a wave that has left enough men standing nothing else is bought until it is paid for. After a bad one, as soon as the front gives way, and while the camps cannot use all the hands there are, the aide spends the crystals on camps and drills again. */
const saving: Player = session => {
  const { battle } = session, { core, gold } = battle.sides[0], watch = watchOn(session), price = battle.upgradePrice(core), spend = (on: boolean) => duty(session, { base: on, sites: on })
  if (battle.ticks % 15) return
  const fed = battle.mouths(0) / battle.rations(0), { wanted, there } = watch.hands
  if (price === null || watch.held < 5 || wanted < there || watch.phase === 'attack' && fed < .25) return spend(true)
  if (watch.phase === 'rest' && watch.due - battle.time > watch.coming.rest - 1) spend(fed < .3)
  if (!session.aide.duties.base && gold >= price && session.give({ k: 'upgrade', s: core.id }) === null) spend(true)
}
/** What a beginner puts up, one after the other. */
const HABIT = ['line', 'assault', 'line', 'radar', 'assault', 'vehicles', 'line', 'wings'] as const
/** Somebody who has just finished the lessons: one order every eight seconds and no helper, camps first, then higher levels, never another squad, no tactics, and the first of the three offers. */
const beginner: Player = session => {
  const { battle } = session, { structs, sides: [{ core, race }] } = battle, watch = watchOn(session)
  if (battle.ticks % 240 !== 60) return
  if (watch.phase === 'rest' && watch.chosen < 0) session.give({ k: 'mission', act: 'take', a: 0 })
  const own = structs.filter(s => s.side === 0 && s.def), role = HABIT.find((o, k) => own.filter(s => s.def!.role === o).length < HABIT.slice(0, k + 1).filter(p => p === o).length)
  // He saves for the next building and does nothing else meanwhile.
  if (role) { const refused = session.give({ k: 'build', id: race.builds.find(b => b.role === role)!.id }); if (refused === null || refused === 'gold') return }
  for (const s of own.filter(s => s.def!.crews).sort((a, b) => a.level - b.level || a.id - b.id)) if (session.give({ k: 'upgrade', s: s.id }) === null) return
  session.give({ k: 'upgrade', s: core.id })
}
const most = { base: true, sites: true, tactics: true }
export const PLAYERS: Record<string, Player> = {
  nobody, beginner,
  /** Hands everything over and only chooses in the rests. */
  helper: session => { aide(session); choosing(session) },
  /** The same, but nobody ever changes the squads of a camp. */
  stubborn: helped(most, choosing),
  /** Everything but the squads is left to the aide, and they are set in every rest to whatever answers the forecast. */
  answer: helped(most, answering),
  /** Looks after the core, and leaves the squads to the aide. */
  save: session => { aide(session); choosing(session); saving(session) },
  /** Both together. */
  plan: helped(most, session => { answering(session); saving(session) }),
}

// ---- playing ----------------------------------------------------------------------------------
export const begin = (rules: EndlessRules, session = 1) => new Session(planOfEndless(rules, session), 'proof')
export function play(rules: EndlessRules, player: Player, waves: number, told?: (session: Session, watch: Endless) => void): Session {
  const session = begin(rules), watch = watchOn(session)
  for (let held = 0; !session.over && watch.held < waves;) { player(session); session.step(); if (watch.held > held) { held = watch.held; told?.(session, watch) } }
  return session
}
export function replay({ rules, session, given }: Pick<Proof, 'rules' | 'session' | 'given'>, waves: number): Session {
  const battle = begin(rules, session), watch = watchOn(battle)
  let next = 0
  while (!battle.over && watch.held < waves) {
    for (; next < given.length && given[next].t <= battle.battle.ticks; next++) battle.give(given[next].o, given[next].by)
    battle.step()
  }
  return battle
}
export const stored = (): Proof | null => existsSync(RECORD) ? JSON.parse(readFileSync(RECORD, 'utf8')) as Proof : null
/** How a watch went, wave by wave, in whole numbers, to compare two of them. */
export const traceOf = (log: readonly Chapter[]) => log.map(o => [o.wave, Math.round(o.seconds * 30), Math.round(o.core * 1e4), o.beaten ? 1 : 0].join(' '))

const percent = (share: number) => Math.round(share * 100) + '%'
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`
function main([what, ...rest]: string[]) {
  const option = (name: string, or: string) => { const k = rest.indexOf('--' + name); return k < 0 ? or : rest.splice(k, 2)[1] }
  for (const set of option('set', '').match(/(\[[^\]]*\]|[^,])+/g) ?? []) { const [key, value] = set.split('='), table = key in POST ? POST : TUNE; if (!(key in table)) throw new Error(key); Object.assign(table, { [key]: JSON.parse(value.replace(/^\./, '0.')) }) }
  const [from, to = from] = option('seeds', what === 'prove' ? '1-9' : '1-3').split('-').map(Number), only = option('player', ''), band = option('band', ''), races = option('race', 'human').split('+') as EndlessRules['race'][], map = option('map', 'causeway'), layout = +option('layout', '0'), waves = +option('waves', what === 'check' ? '0' : what === 'prove' ? '23' : '60')
  if (what === 'check') {
    const proof = stored()
    if (!proof) { console.log('no proof'); process.exitCode = 1; return }
    const upto = waves || proof.held, again = watchOn(replay(proof, upto)), a = traceOf(again.log).slice(0, upto), b = traceOf(proof.log).slice(0, upto), at = b.findIndex((line, k) => line !== a[k])
    console.log(`${proof.player} on ${proof.rules.band}, seed ${proof.rules.seed}: ${at < 0 && a.length === b.length ? `the same up to wave ${upto}` : `DIFFERENT from wave ${at + 1}`}`)
    process.exitCode = at < 0 && a.length === b.length ? 0 : 1
    return
  }
  const table = what === 'table', bands = band ? band.split('+') : table ? WATCHES.map(o => o.id) : ['captain'], names = only ? only.split('+') : table ? Object.keys(PLAYERS) : ['plan']
  for (const race of races) for (const id of bands) for (const name of names) for (let seed = from; seed <= to; seed++) {
    const t0 = performance.now(), rules: EndlessRules = { race, map, layout, band: id, seed }, most = [0, 0], peak = [0, 0]
    // The cost of a step without what the player thinks.
    let at = 0, spent = 0, ticks = 0, dearest = 0
    const timed: Player = session => {
      if (at) { spent += performance.now() - at; ticks++ }
      for (const k of [0, 1] as const) { const { count } = session.battle.sides[k]; most[k] = Math.max(most[k], count); peak[k] = Math.max(peak[k], count) }
      PLAYERS[name](session)
      at = performance.now()
    }
    const session = play(rules, timed, waves, ({ battle }, { log, boons, coming }) => {
      const [own, foe] = battle.sides, o = log[log.length - 1], cost = spent / ticks, out = battle.structs.reduce((sum, s) => sum + (s.side === 0 && s.def?.crews ? outputOf(s.def, s.level) * own.pace : 0), 0)
      dearest = Math.max(dearest, cost); spent = ticks = 0
      if (!table) console.log([`${String(o.wave).padStart(3)}${o.elite ? '*' : ' '}`, clock(battle.time), `${o.seconds.toFixed(0).padStart(3)} s`, o.beaten ? 'beaten' : 'time  ', `core -${percent(o.core)} ${percent(own.core.hp / own.core.max)} L${own.core.level}`, `gold ${Math.round(own.gold)} +${battle.income(0).toFixed(1)}`,
        `camps ${out.toFixed(0)}/s`, `own ${own.count}/${Math.round(battle.mouths(0))} of ${battle.rations(0)}`, `foe ${foe.count}/${Math.round(battle.mouths(1))}`, `most ${most.join('/')}`, `${cost.toFixed(2)} ms`, `${o.name.zh}  ${boons.map(b => b.id).join()}  next: ${nameOf(coming).zh}`].join('  '))
      most[0] = most[1] = 0
    }), { battle } = session, end = watchOn(session), { held, log } = end, mean = log.reduce((sum, o) => sum + o.seconds, 0) / Math.max(1, held)
    console.log([`${id} ${name} ${race} ${map} #${seed}`.padEnd(38), `held ${held}`, session.over ? `${end.why} in wave ${end.wave}, ${percent(end.left)} left` : 'still standing', clock(battle.time), `a wave ${mean.toFixed(0)} s, with its rest ${held ? Math.round((battle.time - TUNE.start) / held) : 0} s`, `core ${log.map(o => Math.round(o.core * 100)).join(' ')}`,
      `most ${peak.join('/')}`, `dearest wave ${dearest.toFixed(2)} ms a step`, `${((performance.now() - t0) / 1000).toFixed(0)} s of work`].join('  '))
    if (!table) { const { lines, advice } = end.summary(); console.log('   ' + [...lines, ...advice].map(o => o.zh).join('\n   ')) }
    if (what === 'prove' && held >= 21) {
      mkdirSync(dirname(RECORD), { recursive: true })
      writeFileSync(RECORD, JSON.stringify({ player: name, rules, session: 1, given: session.given, held, seconds: Math.round(battle.time), log, end: session.end() } satisfies Proof) + '\n')
      console.log('stored'); return
    }
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2))
