// Scripted players for the proofs: each of them gives nothing but orders that somebody at the screen could give, through the same door.
import type { Order } from '../../src/web/minigames/interstellar-defense/orders'
import type { Session } from '../../src/web/minigames/interstellar-defense/session'
import type { Role } from '../../src/web/minigames/interstellar-defense/types'

/** Called before every step, 30 times a second. Whoever wants to do something once looks at the state of the battle, not at a memory of his own. */
export type Player = (session: Session) => void
/** Players of single tasks, by the number of the task and a name of their own. */
export type Players = Record<number, Record<string, Player>>

const ALL = { base: true, sites: true, tactics: true, crews: true }, NONE = { base: false, sites: false, tactics: false, crews: false }
/** Hands everything over to the aide with the first step and looks on. */
export const aide: Player = session => { if (!session.battle.ticks) session.give({ k: 'duty', duties: { ...ALL } }) }
/** Does nothing at all. */
export const nobody: Player = () => {}
/** Tears down every building of its own, for the few early levels that win themselves. */
export const wrecker: Player = session => { if (!(session.battle.ticks % 15)) for (const s of session.battle.structs) if (s.side === 0 && s.def && s.alive) session.give({ k: 'sell', s: s.id }) }
/** Those who play in order to lose. */
export const LOSERS: ReadonlySet<Player> = new Set([nobody, wrecker])
/** Hands over some of the duties and leaves the rest to somebody else. */
export const helped = (duties: Partial<typeof NONE>, player: Player): Player => session => { if (!session.battle.ticks) session.give({ k: 'duty', duties: { ...NONE, ...duties } }); player(session) }

// ---- small helpers for whoever writes a player ------------------------------------------------------
/** Own buildings of a role, the oldest first. */
export const camps = (session: Session, role: Role) => session.battle.structs.filter(s => s.side === 0 && s.def?.role === role)
export const siteOf = (session: Session, kind: string, nth = 0) => session.battle.contest.sites.filter(site => site.def.id === kind)[nth]
/** Gives an order every half second until it is accepted, which `done` can tell. */
export const once = (session: Session, done: boolean, order: () => Order | null | undefined) => { if (done || session.battle.ticks % 15) return; const o = order(); if (o) session.give(o) }
