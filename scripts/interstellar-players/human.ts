// Players for what the keepers of the gate have to settle. The aide looks after the base; whatever a task itself is about is done here.
import { camps, helped, once, type Players } from './player'

/** Where the two silent masts of the blind spot stand, in their order. */
const MASTS = [3, 2]

export const HUMAN: Players = {
  57: {
    /** One party after the other to the masts, and a second one to whichever has a gang at its feet. The first mast gets a garrison as soon as it answers. */
    linesmen: helped({ base: true, tactics: true, crews: true }, session => {
      const { contest, ticks } = session.battle, answers = session.mission!.goals()[0].state === 'done'
      if (ticks % 15) return
      MASTS.forEach((site, k) => {
        const { owner, press, level, force } = contest.sites[site], busy = contest.raids.some(raid => raid.side === 0 && raid.site === site)
        if (!k && owner === 0 && answers && level < 2) session.give({ k: 'fortify', site })
        if (busy || k && contest.sites[MASTS[0]].owner !== 0 && owner !== 0) return
        if (owner !== 0) session.give({ k: 'send', site, force: k ? 80 : 65 }); else if (press[1] > 0 || !k && answers && force < 60) session.give({ k: 'send', site, force: 40 })
      })
    }),
  },
  66: {
    /** Asks the radar first, then changes the hammers over in time and keeps that camp the strongest. */
    rockets: helped({ base: true, sites: true, tactics: true }, session => {
      const { battle } = session, [camp] = camps(session, 'assault'), [radar] = camps(session, 'radar')
      once(session, !!radar, () => battle.time > 12 ? { k: 'build', id: 'radar' } : null)
      if (camp) once(session, camp.crew === 1 || !!camp.retool, () => battle.time > 70 ? { k: 'retool', s: camp.id, crew: 1 } : null)
    }),
  },
  67: {
    /** Keeps the dome for the rain, and calls for everything else as soon as it is ready. */
    umbrella: helped({ base: true, sites: true, crews: true }, session => {
      const { battle, mission } = session, rain = mission!.goals().find(goal => goal.spot === 'shower')
      if (battle.ticks % 15) return
      if (rain && rain.left! < 2.5) session.give({ k: 'cast', id: 'bastion' })
      if (battle.crowd.densest(0, 30, 60, 90)?.[2]! > 5) session.give({ k: 'cast', id: 'orbital' })
      if (battle.front < .5) { session.give({ k: 'cast', id: 'droppods' }); session.give({ k: 'cast', id: 'stims' }) }
    }),
  },
}
