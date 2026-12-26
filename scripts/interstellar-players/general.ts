// Generals of another mind than the aide, for old levels whose third star asks for more than he manages: a quick win, or hardly a building lost.
// They see what the aide sees, and every single one of their orders is given by the hand of the player.
import { Novice, PRACTISED } from '../../src/web/minigames/interstellar-defense/bands'
import { Commander, DOCTRINES } from '../../src/web/minigames/interstellar-defense/commander'
import type { Battle } from '../../src/web/minigames/interstellar-defense/engine'
import type { Order } from '../../src/web/minigames/interstellar-defense/orders'
import type { Session } from '../../src/web/minigames/interstellar-defense/session'
import type { Player } from './player'

type Doors = Record<string, (...args: never[]) => unknown>
/** The same thing to look at, but whoever wants to change something with it has to ask at the door. */
function behind<T extends object>(thing: T, doors: Doors, parts: Partial<T> = {}): T {
  const known = new Map<PropertyKey, unknown>()
  return new Proxy(thing, { get(target, key) {
    if (typeof key === 'string' && doors[key]) return doors[key]
    if (key in parts) return parts[key as keyof T]
    if (known.has(key)) return known.get(key)
    const value = Reflect.get(target, key, target) as unknown
    if (typeof value !== 'function') return value
    const bound = (value as (...args: unknown[]) => unknown).bind(target); known.set(key, bound); return bound
  } })
}
function door(session: Session): Battle {
  const { battle } = session, give = (o: Order) => session.give(o)
  const contest = behind(battle.contest, {
    send: (_: number, site: number, force: number) => give({ k: 'send', site, force }), hunt: (_: number, site: number) => give({ k: 'hunt', site }), fortify: (_: number, site: number) => give({ k: 'fortify', site }),
    launch: (raid: { id: number }) => give({ k: 'launch', raid: raid.id }), recall: (raid: { id: number }) => give({ k: 'recall', raid: raid.id }), setKeep: (_: number, site: number, on: boolean) => give({ k: 'keep', site, on }),
  } as Doors)
  const orders: Doors = {
    build: (_: number, id: string, x?: number, y?: number, crew = 0) => give({ k: 'build', id, crew, ...x !== undefined && { x, y } }), upgrade: (s: { id: number }) => give({ k: 'upgrade', s: s.id }), sell: (s: { id: number }) => give({ k: 'sell', s: s.id }),
    dedicate: (s: { id: number }, on: boolean) => give({ k: 'dedicate', s: s.id, on }), retool: (s: { id: number }, crew: number) => give({ k: 'retool', s: s.id, crew }), research: (s: { id: number }, id: string) => give({ k: 'research', s: s.id, id }),
    cast: (_: number, id: string, x?: number, y?: number) => give({ k: 'cast', id, ...x !== undefined && { x, y } }),
  }
  return behind(battle, orders, { contest })
}
type Mind = { update(): void }
/** One mind for each battle, made when the battle begins. */
const player = (make: (battle: Battle, session: number) => Mind): Player => {
  const minds = new WeakMap<Session, Mind>()
  return session => { let mind = minds.get(session); if (!mind) minds.set(session, mind = make(door(session), session.plan.session)); mind.update() }
}
export const general = (doctrine: string, wit = 1): Player => player((battle, session) => new Commander(battle, 0, { wit, doctrine: DOCTRINES.find(o => o.id === doctrine), seed: session * 13 + 5 }))
/** Somebody who has played a dozen battles: does what the radar says, and casts whatever is ready. */
export const practised: Player = player(battle => new Novice(battle, 0, PRACTISED))
export const GENERALS: Record<string, Player> = { practised, ...Object.fromEntries(['steel', 'sky', 'flood', 'guns', 'drill', 'reach'].map(id => [id, general(id)])) }
