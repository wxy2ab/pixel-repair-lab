// Players for what the stone people look after: each of them leaves the housekeeping to the aide and does what the task itself asks for.
import type { Session } from '../../src/web/minigames/interstellar-defense/session'
import { zoneOf } from '../../src/web/minigames/interstellar-defense/placement'
import { camps, helped, once, type Players } from './player'

const targets = (session: Session) => session.mission!.spots().filter(spot => spot.kind === 'target' && spot.struct !== undefined)
/** Drops every rain of stones on a machine, the one that has the least left first. */
const stonebreaker = helped({ base: true, crews: true }, session => {
  const { battle } = session, [mark] = targets(session).sort((a, b) => (a.share ?? 1) - (b.share ?? 1))
  if (battle.ticks % 15) return
  const ready = (id: string) => battle.sides[0].tactics.find(o => o.def.id === id)!.charge >= 1
  if (mark && ready('meteorrain')) session.give({ k: 'cast', id: 'meteorrain', x: mark.x, y: mark.y })
  if (ready('shootingstars') && battle.fight.busy > 16) session.give({ k: 'cast', id: 'shootingstars' })
  if (ready('blazeup') && battle.fight.busy > 24) session.give({ k: 'cast', id: 'blazeup' })
  if (ready('gravitywell') && battle.fight.busy > 24) session.give({ k: 'cast', id: 'gravitywell' })
})

/** Sends a party to the place next to a small star as soon as it glows in the sky, and another one if the first gets nowhere. */
const lamplighter = helped({ base: true, tactics: true, crews: true }, session => {
  const { battle } = session, { contest } = battle
  if (battle.ticks % 15) return
  for (const spot of session.mission!.spots()) {
    if (spot.kind !== 'take') continue
    const [site] = [...contest.sites].sort((a, b) => Math.hypot(a.x - spot.x, a.y - spot.y) - Math.hypot(b.x - spot.x, b.y - spot.y))
    if (site.owner !== 0 && !contest.raids.some(raid => raid.side === 0 && raid.site === site.index)) session.give({ k: 'send', site: site.index, force: site.dear ? 100 : 50 })
  }
})

/** Puts towers on the rim of the base, two on each wing: whoever drops from the sky stays outside to fight them, and never gets into the circle. */
const nightwatch = helped({ sites: true, tactics: true, crews: true }, session => {
  const { battle } = session, { core, gold } = battle.sides[0], towers = camps(session, 'rapid'), wing = towers.length % 2, [x, y] = battle.field.at(.2, towers.length < 2 ? 0 : 9, wing), d = Math.hypot(x - core.x, y - core.y), far = zoneOf(battle, 0) - .2
  if (battle.time > 60 && !session.aide.duties.base) session.give({ k: 'duty', duties: { base: true, sites: true, tactics: true, crews: true } })
  if (battle.time < 60 && camps(session, 'assault').length === 0) return once(session, false, () => ({ k: 'build', id: 'geode' }))
  if (towers.length < 4 && gold > 90) once(session, false, () => ({ k: 'build', id: 'shower', x: core.x + (x - core.x) / d * far, y: core.y + (y - core.y) / d * far }))
})

export const METEOR: Players = { 64: { stonebreaker }, 65: { lamplighter }, 75: { nightwatch } }
