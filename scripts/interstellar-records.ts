// Proofs that the tasks of Interstellar Defense can be won, lost and won with three stars, with orders that anybody could give.
// Nothing is injected: every proof is the list of orders of one battle, and fighting it once more gives the same end.
//   node --import tsx scripts/interstellar-records.ts try 56 [--seeds 1-4] [--player aide]   plays and prints, writes nothing
//   node --import tsx scripts/interstellar-records.ts prove 56 57 [--seeds 1-12]              looks for proofs and stores them
//   node --import tsx scripts/interstellar-records.ts more 20 [--player sky] [--seeds 9-20]  looks for what is still missing and keeps the rest
//   node --import tsx scripts/interstellar-records.ts check [56 …]                            fights the stored ones once more
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import type { Given } from '../src/web/minigames/interstellar-defense/orders'
import { Session, type End } from '../src/web/minigames/interstellar-defense/session'
import { planOf } from '../src/web/minigames/interstellar-defense/tasks'
import { playersOf } from './interstellar-players'
import { LOSERS, type Player } from './interstellar-players/player'

export const RECORDS = join(dirname(fileURLToPath(import.meta.url)), '../games/interstellar-defense/records')
/** What a proof shows: a victory, a defeat, a victory with the third star, and one with all three at once. */
export const SHOWN = ['win', 'lose', 'third', 'full'] as const
export type Shown = (typeof SHOWN)[number]
export interface Proof { player: string; session: number; given: Given[]; end: End }
export type Proofs = Partial<Record<Shown, Proof>>
/** Nobody waits longer than this for the end of a battle. */
const PATIENCE = 900

export function play(n: number, session: number, player: Player, patience = PATIENCE): Session {
  const battle = new Session(planOf(n, session), 'proof')
  while (!battle.over && battle.battle.time < patience) { player(battle); battle.step() }
  return battle
}
export function replay(n: number, { session, given }: Pick<Proof, 'session' | 'given'>): Session {
  const battle = new Session(planOf(n, session), 'proof')
  let next = 0
  while (!battle.over && battle.battle.time < PATIENCE) {
    for (; next < given.length && given[next].t <= battle.battle.ticks; next++) battle.give(given[next].o, given[next].by)
    battle.step()
  }
  return battle
}
export const shows = (end: End): Shown[] => end.won ? ['win', ...end.third ? ['third' as const] : [], ...end.stars === 3 ? ['full' as const] : []] : ['lose']
export const stored = (n: number): Proofs => { const file = join(RECORDS, n + '.json'); return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) as Proofs : {} }
export const proven = () => existsSync(RECORDS) ? readdirSync(RECORDS).filter(name => /^\d+\.json$/.test(name)).map(name => parseInt(name)).sort((a, b) => a - b) : []

function tell(n: number, player: string, session: number, battle: Session, ms: number) {
  const end = battle.end(), { sides: [own], time } = battle.battle, events = battle.ledger.marks.filter(m => m.k === 'task').map(m => `${Math.round(m.t / 30)}:${m.id}${m.n && m.n > 1 ? m.n : ''}`)
  console.log([n, player.padEnd(8), '#' + String(session).padEnd(3), end ? (end.won ? 'WON ' + '*'.repeat(end.stars).padEnd(3) : 'LOST   ') : 'OPEN   ', (end?.why ?? '').padEnd(9), Math.round(time) + ' s', 'core ' + Math.round(own.core.hp / own.core.max * 100) + ' %', end?.third ? 'third' : '     ', `(${(ms / 1000).toFixed(0)} s)`, events.join(' ')].join('  '))
}
function main([what, ...rest]: string[]) {
  const option = (name: string) => { const k = rest.indexOf('--' + name); return k < 0 ? undefined : rest.splice(k, 2)[1] }
  const [from, to = from] = (option('seeds') ?? (what === 'try' ? '1-3' : '1-8')).split('-').map(Number), only = option('player'), tasks = rest.map(Number)
  if (what === 'check') {
    let wrong = 0
    for (const n of tasks.length ? tasks : proven()) for (const shown of SHOWN) {
      const proof = stored(n)[shown]
      if (!proof) { console.log(`${n}  ${shown}: no proof`); wrong++; continue }
      const same = JSON.stringify(replay(n, proof).end()) === JSON.stringify(proof.end)
      console.log(`${n}  ${shown}: ${same ? 'the same' : 'DIFFERENT'}`)
      if (!same) wrong++
    }
    process.exitCode = wrong ? 1 : 0
    return
  }
  for (const n of tasks) {
    const proofs: Proofs = what === 'more' ? stored(n) : {}, players = Object.entries(playersOf(n)).filter(([name]) => !only || name === only).sort(([, a], [, b]) => Number(LOSERS.has(a)) - Number(LOSERS.has(b)))
    for (let session = from; session <= to; session++) for (const [name, player] of players) {
      if (what !== 'try' && (LOSERS.has(player) ? proofs.lose : proofs.full && proofs.win)) continue
      const t0 = performance.now(), battle = play(n, session, player), end = battle.end()
      tell(n, name, session, battle, performance.now() - t0)
      if (end) for (const shown of shows(end)) proofs[shown] ??= { player: name, session, given: battle.given, end }
    }
    if (what !== 'try') {
      mkdirSync(RECORDS, { recursive: true })
      writeFileSync(join(RECORDS, n + '.json'), JSON.stringify(proofs) + '\n')
      console.log(`${n}: ${SHOWN.map(shown => shown + (proofs[shown] ? ' yes' : ' MISSING')).join(', ')}`)
    }
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2))
