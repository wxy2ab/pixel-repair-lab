// Players of the tasks of the Radiants.
import type { Session } from '../../src/web/minigames/interstellar-defense/session'
import { helped, once, type Players } from './player'

/** Whether a raiding party for a place is already gathering or on its way. */
const called = (session: Session, site: number) => session.battle.contest.raids.some(raid => raid.side === 0 && raid.site === site)
/** Keeps sending troops to a place until it is ours, and again whenever it is lost. */
const claim = (session: Session, site: number, force: number) => once(session, session.battle.contest.sites[site].owner === 0 || called(session, site), () => ({ k: 'send', site, force }))

export const RADIANT: Players = {
  60: {
    /** Lets the aide do what it always does, but sees to the switchboards of the two buoys first, the closer one before the other. For the second one nobody
     * is sent away while the enemy stands before the own base. */
    pilot: helped({ base: true, sites: true, tactics: true, crews: true }, session => {
      const { battle } = session, { sites } = battle.contest
      if (battle.time < 8) return
      claim(session, 2, 100)
      if (sites[2].owner === 0 && battle.front > .34) claim(session, 5, 100)
    }),
  },
  61: {
    /** Goes for the well, and gives every load of light to the darkest shelter at the front, or to whichever is left. */
    lender: helped({ base: true, sites: true, tactics: true, crews: true }, session => {
      if (session.battle.time > 8) claim(session, 1, 100)
      const next = session.mission!.choices().filter(choice => choice.ready)
      if (next.length && session.battle.ticks % 15 === 0) session.give({ k: 'mission', act: 'light', a: next[0].a })
    }),
  },
  70: {
    /** Keeps the sunstorm for the brink of the bridge and lets it fall there in the moment the shades land. In between, everything is for wherever the crowd is. */
    watchman: helped({ base: true, sites: true, crews: true }, session => {
      const { battle } = session, { fight, crowd, field } = battle, flank = session.mission!.spots().find(spot => spot.key === 'flank'), ready = (id: string) => battle.sides[0].tactics.some(({ def, charge }) => def.id === id && charge >= 1)
      if (flank && flank.share! > .97 && ready('sunstorm')) session.give({ k: 'cast', id: 'sunstorm', x: flank.x, y: flank.y })
      if (battle.ticks % 15) return
      // It takes 46 seconds to charge, and the next shades come a minute after the last ones.
      const [x, y] = field.at(battle.front, 0), crowded = crowd.densest(0, x, y, 40), soon = [50, 110, 170].some(at => at > battle.time && at - battle.time < 47)
      if (!soon && crowded && crowded[2] > 12 && ready('sunstorm')) session.give({ k: 'cast', id: 'sunstorm', x: crowded[0], y: crowded[1] })
      // The morning dew mends the lighthouse as well, and the bridge of light brings help to wherever the front is.
      if (session.mission!.goals()[0].share! < .7 && ready('morningdew')) session.give({ k: 'cast', id: 'morningdew' })
      if (fight.busy > 9) for (const id of ['lightbridge', 'sanctuary']) if (ready(id)) session.give({ k: 'cast', id })
    }),
  },
  71: {
    /** Drops every sunstorm on a marked rack, and has the ships cast off once both racks are gone and the army is halfway down the road, one shortly after the other.
     * With one of them home and the enemy on the doorstep it leaves it at that. */
    harbourmaster: helped({ base: true, sites: true, tactics: true, crews: true }, session => {
      const { battle } = session, racks = session.mission!.spots().filter(spot => spot.key.startsWith('rack')), standing = racks.find(spot => spot.struct !== undefined)
      if (battle.ticks % 15) return
      if (standing && battle.sides[0].tactics.some(({ def, charge }) => def.id === 'sunstorm' && charge >= 1)) session.give({ k: 'cast', id: 'sunstorm', x: standing.x, y: standing.y })
      const choices = session.mission!.choices(), next = choices.find(choice => choice.act === 'launch' && choice.ready), leave = choices.find(choice => choice.act === 'leave' && choice.ready), { core } = battle.sides[0]
      if (next && !racks.length && battle.front > .5) session.give({ k: 'mission', act: 'launch', a: next.a })
      if (leave && (battle.front < .22 || core.hp < core.max * .85)) session.give({ k: 'mission', act: 'leave' })
    }),
  },
}
