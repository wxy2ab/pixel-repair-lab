// Players for the first night shift. The aide looks after the base, the places, the tactics and the camps; these do what the shift itself
// asks for, and they know nothing but what stands on the screen: the marks on the field, their notes and the buttons.
import type { Spot } from '../../src/web/minigames/interstellar-defense/missions/kit'
import type { Session } from '../../src/web/minigames/interstellar-defense/session'
import { helped, type Players } from './player'

const ALL = { base: true, sites: true, tactics: true, crews: true }
const spots = (session: Session, key: string) => session.mission!.spots().filter(spot => spot.key.startsWith(key))
const order = (session: Session, act: string, a?: number) => session.give({ k: 'mission', act, a })
/** Nobody presses a button more often than this many times a second. */
const every = (session: Session, seconds: number) => session.battle.ticks % Math.round(seconds * 30) === 0

/** What the radar hears on board, and which light that means. */
const HEARD = ['敲', '借条', '呼噜']
/** Waits until the radar has heard who is on board, and lights the right lamp two seconds later. With the line right at our door he waits for it to move, as long as the ship does. */
const harbourmaster = helped(ALL, session => {
  if (!every(session, 2)) return
  for (const ship of spots(session, 'ship')) {
    const who = HEARD.findIndex(word => ship.note?.zh.includes(word)), left = session.mission!.goals().find(goal => goal.spot === ship.key)?.left ?? 0
    if (who >= 0 && (session.battle.front > .3 || left < 20)) order(session, 'light', who)
  }
})
/** Lights a lamp without waiting for the radar, and corrects himself once it has spoken. */
const guesser = helped(ALL, session => {
  if (!every(session, 2)) return
  for (const ship of spots(session, 'ship')) {
    const who = HEARD.findIndex(word => ship.note?.zh.includes(word))
    if (who >= 0) order(session, 'light', who)
    else if (ship.note?.zh.includes('还不知道')) order(session, 'light', 0)
  }
})

/** Presses the shape that is lit, about a second after it has lit up. */
const singer = helped(ALL, session => {
  if (!every(session, .9)) return
  const lit = spots(session, 'tower').find(tower => tower.state === 'active' && tower.act?.ready)
  if (lit) order(session, 'sing', lit.act!.a)
})
/** Is busy elsewhere during the first bar of every phrase and makes up for it in the second. */
const latecomer = helped(ALL, session => {
  if (!every(session, .9) || !session.mission!.goals().some(goal => goal.extra && goal.state === 'lost') && session.battle.time < 50) return
  const lit = spots(session, 'tower').find(tower => tower.state === 'active' && tower.act?.ready)
  if (lit) order(session, 'sing', lit.act!.a)
})

/** Sends the two beams to the farthest wicks nobody is standing at. */
const beamkeeper = helped(ALL, session => {
  if (!every(session, 1)) return
  const wicks = spots(session, 'wick').filter(wick => wick.act), { crowd } = session.battle
  const dark = (wick: Spot) => { for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === 1 && crowd.side[i] === 1 && Math.hypot(crowd.x[i] - wick.x, crowd.y[i] - wick.y) < 12) return true; return false }
  const linked = session.mission!.choices().filter(choice => choice.chosen).map(choice => choice.a), best = [...wicks].sort((a, b) => Number(dark(a)) - Number(dark(b)) || b.act!.a! - a.act!.a!).slice(0, 2).map(wick => wick.act!.a!)
  const missing = best.find(k => !linked.includes(k))
  if (missing !== undefined) order(session, 'link', missing)
})

/** Puts most hands to the bench that is behind, so both are done at about the same time. */
const foreman = helped(ALL, session => {
  if (!every(session, 1) || !session.mission!.choices().length) return
  // Roughly how much there is left to do: calibrating, wiring and testing take a different time.
  const parts = [42, 56, 18], [a, b] = session.mission!.goals().map(goal => { const stage = ['校准', '接线', '试灯'].findIndex(word => goal.text.zh.includes(word)); return parts.slice(stage).reduce((n, part) => n + part, 0) - parts[stage] * (goal.share ?? 0) })
  order(session, 'first', Math.abs(a - b) < 4 ? -1 : a > b ? 0 : 1)
})

/** Does whatever the shift that is on asks for, about a second after it can be done, and calls everybody who has caught their breath. */
const shiftwork = (session: Session) => {
  if (!every(session, 1)) return
  const { battle } = session, choices = session.mission!.choices().filter(choice => choice.ready), of = (act: string) => choices.filter(choice => choice.act === act), note = (key: string) => spots(session, key)[0]?.note?.zh ?? ''
  const mast = of('real').find(({ tip }) => tip.zh.includes('先开口')), sign = /在敲 (\S)/.exec(note('nest'))?.[1], knock = of('answer').find(({ tip }) => sign && tip.zh.includes(sign)), code = /代码 (\d)/.exec(note('desk'))?.[1], cure = of('work').find(({ tip }) => code && tip.zh.includes(code))
  if (mast) order(session, 'real', mast.a)
  if (knock) order(session, 'answer', knock.a)
  if (cure) order(session, 'work', cure.a)
  // The beam stays where it is as long as nobody stands in its light.
  const wicks = spots(session, 'lamp'), lit = session.mission!.choices().find(choice => choice.act === 'link' && choice.chosen), free = wicks.filter(wick => wick.act?.ready && !wick.note!.zh.includes('挡'))
  if (free.length && (!lit || wicks[lit.a!].note!.zh.includes('挡'))) order(session, 'link', free[0].act!.a)
  for (const foot of of('stomp')) if (Number(/线后 (\d+)/.exec(note('rail' + foot.a))?.[1]) > 3) order(session, 'stomp', foot.a)
  if (every(session, 3) && battle.fight.busy > 20) { const [who] = of('ally'); if (who) order(session, 'ally', who.a) }
}
const nightshift = helped(ALL, shiftwork)
/** Sleeps through the first shift and has to make up for it later. */
const sleepyhead = helped(ALL, session => { if (session.battle.time > 62) shiftwork(session) })

export const FINALE: Players = { 76: { harbourmaster, guesser }, 77: { singer, latecomer }, 78: { beamkeeper }, 79: { foreman }, 80: { nightshift, sleepyhead } }
