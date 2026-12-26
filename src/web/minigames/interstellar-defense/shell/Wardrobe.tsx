// The wardrobe: a post that is really built and manned, with a radar and soldiers coming out of its camps, wears whatever is held up against
// it. Beside it hangs everything there is to put on, also what has not been earned yet: that can only be tried.
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { RACES } from '../content'
import { hush, say } from '../desk'
import { Glyph, raceGlyph } from '../glyphs'
import { has, isVeiled, regaliaOf, sourceOf, takeOff, wear, worn, type Laurels } from '../honours/laurels'
import { honourById } from '../honours/list'
import { REWARDS, rewardById } from '../honours/rewards'
import type { Reward, Slot } from '../honours/types'
import type { Film } from '../lens'
import { Picture } from '../picture'
import { ALL, planOfWatch, type Plan } from '../plan'
import type { Dress } from '../scene/view'
import { Session } from '../session'
import type { RaceId } from '../types'
import type { Desk } from './App'
import { Emblem } from './emblems'
import { SLOT_NAMES } from './fresh'
import { homeOf, Shift } from './Honours'
import { RACE_TONE } from './parts'
import { progress } from './progress'

const IN_BATTLE: readonly Slot[] = ['banner', 'halo', 'lamp', 'sweep', 'paint'], ON_CARD: readonly Slot[] = ['title', 'badge']
/** When the post is worth looking at, in seconds of its battle, and when it is time to begin anew. */
const READY = 62, OVER = 240
function postOf(race: RaceId): Plan {
  const plan = planOfWatch({ race, foe: race === 'human' ? 'dark' : 'human', map: 'causeway', layout: 0, band: 'captain', sky: 'none', doctrine: 'any', seed: 11 }, 11)
  return { ...plan, purpose: 'demo', aide: { ...plan.aide, duties: ALL } }
}
/** Builds it a little at a time, so that the page never stops. */
async function build(race: RaceId, wanted: () => boolean): Promise<Session | null> {
  const session = new Session(postOf(race), 'post-' + race)
  while (session.battle.time < READY && wanted()) { const until = performance.now() + 7; while (session.battle.time < READY && performance.now() < until) session.step(); await new Promise(next => setTimeout(next, 6)) }
  return wanted() ? session : null
}

export function Wardrobe({ desk, laurels, change, asked }: { desk: Desk; laurels: Laurels; change: (work: (old: Laurels) => Laurels) => void; asked?: string }) {
  const { locale, still, quality, go, swap } = desk, s = say(locale), { won } = progress(), wanted = asked ? rewardById.get(asked) : undefined
  const [race, setRace] = useState<RaceId>(() => wanted?.race ?? homeOf(won)), trying = wanted && (!wanted.race || wanted.race === race) ? wanted : undefined
  const [session, setSession] = useState<Session | null>(null), [broken, setBroken] = useState(false), turn = useRef({ yaw: 1, at: 0, held: false, x: 0 })
  const raise = useCallback(() => { let gone = false; void build(race, () => !gone).then(made => { if (!gone && made) setSession(made) }); return () => { gone = true } }, [race])
  useEffect(() => { setSession(null); return raise() }, [raise])
  const look = JSON.stringify(regaliaOf(laurels, race, trying?.id)), dress = useMemo((): Dress => ({ regalia: JSON.parse(look) }), [look])
  const film = useCallback((session: Session): Film => { const { core } = session.battle.sides[0]; return aspect => {
    const now = performance.now(), t = turn.current, past = Math.min(100, now - (t.at || now)); t.at = now
    if (!t.held && !still) t.yaw += past * .00011
    return { x: core.x, y: core.y, high: 2.6, span: aspect < 1 ? 27 : 19.5, pitch: .33, yaw: t.yaw, roll: 0, fov: .72 }
  } }, [still])
  const down = (event: PointerEvent<HTMLDivElement>) => { turn.current.held = true; turn.current.x = event.clientX; event.currentTarget.setPointerCapture(event.pointerId) }
  const move = (event: PointerEvent<HTMLDivElement>) => { const t = turn.current; if (!t.held) return; t.yaw -= (event.clientX - t.x) * .008; t.x = event.clientX }
  const tryOn = (reward?: Reward) => { swap({ at: 'archive', shelf: 'honours', id: 'wear' + (reward ? '.' + reward.id : '') }) }
  const put = (reward: Reward, on: boolean) => { change(old => on ? wear(old, reward.id) : takeOff(old, reward.id)) }
  const pick = (id: RaceId) => { setRace(id); if (trying?.race && trying.race !== id) tryOn() }

  const wornNow = (reward: Reward) => has(laurels, reward.id) && worn(laurels, reward.slot, reward.race ?? race)?.id === reward.id
  const group = (slot: Slot) => { const list = REWARDS.filter(o => o.slot === slot && (!o.race || o.race === race)), mine = list.filter(o => has(laurels, o.id)).length
    return <section key={slot}><h3>{SLOT_NAMES[slot][locale === 'zh' ? 0 : 1]}<small>{mine} / {list.length}</small></h3>
      <div>{list.map(o => <button type="button" key={o.id} className="fl-hanger" title={o.name[locale]} aria-label={o.name[locale]} aria-pressed={o === trying} data-worn={wornNow(o) || undefined} data-mine={has(laurels, o.id) || undefined} onClick={() => tryOn(o === trying ? undefined : o)}><Emblem reward={o} size={50} dim={!has(laurels, o.id)} />{slot === 'title' && <span>{o.name[locale]}</span>}</button>)}</div></section> }
  const source = trying && sourceOf.get(trying.id), honour = source ? honourById.get(source) : undefined
  return <div className="fl-wardrobe" style={hush({ '--race': RACE_TONE[race] })}>
    <section className="fl-post"><div className="fl-post-races" role="group" aria-label={s('穿在哪一族身上', 'Whose post it is')}>{RACES.map(({ id, name }) => <button type="button" key={id} aria-pressed={id === race} title={name[locale]} onClick={() => pick(id)}><Glyph name={raceGlyph(id)} size={24} /><span>{name[locale]}</span></button>)}</div>
      <div className="fl-post-view" onPointerDown={down} onPointerMove={move} onPointerUp={() => { turn.current.held = false }} onPointerCancel={() => { turn.current.held = false }}>
        {session && !broken && <Picture session={session} quality={quality} calm={still} moving={!still} dress={dress} label={s('你的营地，拖动可以转一圈', 'Your post. Drag to walk around it')} onOpen={view => { view.bare = true; view.pilot.film = film(session) }} onBroken={() => setBroken(true)}
          step={() => { if (session.battle.time > OVER) { raise(); return false } session.step(); return !session.over }} />}
        {broken ? <p className="df-note">{s('这台设备打不开 3D 画面，奖励照样能佩戴', 'This device cannot show 3D pictures. Rewards can be worn all the same')}</p> : !session && <p className="df-note">{s('营地正在搭起来', 'The post is being set up')}</p>}
      </div>
      <Shift laurels={laurels} won={won} locale={locale} trying={trying} /></section>
    <div className="fl-hangers">
      {trying && <div className="fl-trying"><Emblem reward={trying} size={76} /><div><b>{trying.name[locale]}</b><p>{trying.about[locale]}</p>{!has(laurels, trying.id) && <small>{s('还没到手，先试给你看', 'Not yours yet. This is only a look')}</small>}</div>
        <div className="df-ways">{has(laurels, trying.id) ? wornNow(trying) ? <button type="button" className="df-plain" data-sign="off" onClick={() => put(trying, false)}>{s('摘下', 'Take off')}</button> : <button type="button" className="df-go" data-sign="on" onClick={() => put(trying, true)}>{s('佩戴', 'Put on')}</button>
          : source && <button type="button" className="df-plain" onClick={() => go({ at: 'archive', shelf: 'honours', id: source })}><Glyph name="flag" size={18} />{honour && isVeiled(laurels, won, source) ? s('怎么得到', 'How to earn it') : s(`来自「${honour?.name.zh}」`, `From “${honour?.name.en}”`)}</button>}</div></div>}
      <h2>{s('战场上看得见', 'Seen in battle')}</h2>{IN_BATTLE.map(group)}
      <h2>{s('值班卡上', 'On the shift card')}</h2>{ON_CARD.map(group)}
    </div>
  </div>
}
