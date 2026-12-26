// Players for what the swarm has to settle. The aide looks after the base; whatever a task itself is about is done here.
import type { Session } from '../../src/web/minigames/interstellar-defense/session'
import { camps, helped, once, type Players } from './player'

const called = (session: Session, site: number) => session.battle.contest.raids.some(raid => raid.side === 0 && raid.site === site)

export const SWARM: Players = {
  59: {
    /** Follows the song: the next party sets out for the tower whose turn it is, and for no other one. */
    choir: helped({ base: true, tactics: true, crews: true }, session => {
      const { battle: { contest }, mission } = session, [next] = mission!.choices().filter(choice => !choice.done)
      if (!next) return
      const site = [2, 3, 4][next.a!]
      once(session, contest.sites[site].owner === 0 || called(session, site), () => ({ k: 'send', site, force: contest.sites[site].dear ? 75 : 50 }))
      if (next.ready) session.give({ k: 'mission', act: 'ring', a: next.a })
    }),
  },
  68: {
    /** Lets it rain on one gun after the other. */
    rainmaker: helped({ base: true, sites: true, crews: true }, session => {
      const { battle, mission } = session, gun = mission!.spots().find(spot => spot.key.startsWith('gun') && spot.state === 'active')
      if (battle.ticks % 15 || !gun) return
      session.give({ k: 'cast', id: 'acidrain', x: gun.x, y: gun.y })
      if (battle.front > .45) for (const id of ['frenzy', 'erupt', 'regrow']) session.give({ k: 'cast', id })
    }),
  },
  69: {
    /** One lesson after the other in both camps. While one is due, nothing else is bought. */
    teacher: helped({ base: true, sites: true, tactics: true, crews: true }, session => {
      const { battle } = session, { done } = battle.sides[0]
      if (battle.ticks % 15) return
      const due = ([['line', 'stinger'], ['assault', 'rhino']] as const).flatMap(([role, unit]) => {
        const rank = [1, 2, 3].find(n => !done.has(`drill-${unit}-${n}`)), [camp] = camps(session, role).filter(s => !s.project), busy = battle.structs.some(s => s.side === 0 && s.project?.id === `drill-${unit}-${rank}`)
        return rank && camp && !busy ? [{ k: 'research' as const, s: camp.id, id: `drill-${unit}-${rank}` }] : []
      })
      for (const order of due) session.give(order)
      const waits = due.some(({ id }) => !battle.structs.some(s => s.side === 0 && s.project?.id === id)), { duties } = session.aide
      if (duties.base === waits) session.give({ k: 'duty', duties: { ...duties, base: !waits } })
    }),
  },
}
