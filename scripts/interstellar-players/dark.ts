// Players of the tasks of the Dark Machines.
import { LIVING, RAID } from '../../src/web/minigames/interstellar-defense/crowd'
import type { Session } from '../../src/web/minigames/interstellar-defense/session'
import { camps, helped, once, type Players } from './player'

const ALL = { base: true, sites: true, tactics: true, crews: true }
/** Whether a raiding party for a place is already gathering or on its way. */
const called = (session: Session, site: number) => session.battle.contest.raids.some(raid => raid.side === 0 && raid.site === site)
/** Keeps sending troops to a place until it is ours, and again whenever it is lost. */
const claim = (session: Session, site: number, force: number) => once(session, session.battle.contest.sites[site].owner === 0 || called(session, site), () => ({ k: 'send', site, force }))
/** Whether anybody of the other side is on his way to a place and has come closer than so many metres. */
const visitors = (session: Session, site: number, metres = 50) => { const { crowd, contest } = session.battle, { x, y } = contest.sites[site]; for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === LIVING && crowd.side[i] === 1 && crowd.duty[i] === RAID && crowd.post[i] === site && Math.hypot(crowd.x[i] - x, crowd.y[i] - y) < metres) return true; return false }
/** Changes the first camp of a role over to another of its squads and keeps it there. */
const set = (session: Session, role: 'vehicles' | 'giants', crew: string) => {
  const camp = camps(session, role)[0], k = camp?.def!.crews!.findIndex(o => o.id === crew) ?? -1
  once(session, !camp || (camp.retool?.crew ?? camp.crew) === k, () => ({ k: 'retool', s: camp.id, crew: k }))
}
/** Has a kind of unit drilled up to a rank, one after the other, as soon as there are crystals for it. */
const drill = (session: Session, role: 'vehicles' | 'giants', unit: string, rank: number) => {
  const camp = camps(session, role)[0], { done } = session.battle.sides[0], next = Array.from({ length: rank }, (_, k) => `drill-${unit}-${k + 1}`).find(id => !done.has(id))
  if (camp && next) once(session, !!camp.project, () => ({ k: 'research', s: camp.id, id: next }))
}

export const DARK: Players = {
  62: {
    /** Sees to the salvage yard first and strengthens it as soon as it can, sends help when somebody comes for it, and leaves the order of the repairs as it is. */
    mechanic: helped(ALL, session => {
      const { battle } = session, [yard] = battle.contest.sites
      if (battle.time < 8) return
      // The carrier is called as soon as nobody is near.
      if (session.mission!.choices().some(choice => choice.act === 'call' && choice.ready)) once(session, visitors(session, 0, 30), () => ({ k: 'mission', act: 'call' }))
      claim(session, 0, 100)
      if (yard.owner !== 0) return
      once(session, yard.level > 1, () => ({ k: 'fortify', site: 0 }))
      once(session, called(session, 0) || !visitors(session, 0), () => ({ k: 'send', site: 0, force: 50 }))
    }),
  },
  63: {
    /** Builds a listening node as soon as the first camps stand and studies whatever it offers, one after the other. */
    inspector: helped(ALL, session => {
      const { battle } = session, [radar] = camps(session, 'radar')
      if (battle.time < 20) return
      once(session, !!radar, () => ({ k: 'build', id: 'eavesdrop' }))
      const next = ['d-forecast', 'd-sweep'].find(id => !battle.sides[0].done.has(id))
      if (radar && next) once(session, !!radar.project, () => ({ k: 'research', s: radar.id, id: next }))
    }),
  },
  72: {
    /** Changes the night garage over to hijackers with the first order, keeps it that way and has them drilled until they get chariots as well. */
    borrower: helped({ base: true, sites: true, tactics: true }, session => { set(session, 'vehicles', 'hackers'); drill(session, 'vehicles', 'hacker', 2) }),
  },
  73: {
    /** Puts up a breaker forge for stasis engines before anything else that costs as much. */
    lifter: helped({ base: true, sites: true, tactics: true }, session => {
      once(session, camps(session, 'giants').length > 0, () => ({ k: 'build', id: 'breakerforge' }))
      set(session, 'giants', 'stases')
    }),
  },
}
