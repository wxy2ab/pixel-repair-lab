// The card of the altar on the headland: whose flame is burning, what each of the four gods likes to find there, and what
// they have already left with the town.
import { useState } from 'react'
import { awaited, burning, canPray, FLAME, gifted, giftOpen, giftStage, giftSum, glowCap, HOUR, nearby, offeringFor, offers, seasonOf, type Glen } from './glen'
import { GIFTS, GODS } from './gods'
import { Icon, SEASON_ICONS } from './icons'
import { Bar, Cost, Pic, picOf, Pips, Sheet, words, type Desk } from './panels'
import { SEASONS, UI, WORK_WORDS } from './words'

/** The sign of a god on a seal of its colour. */
export const Emblem = ({ god, size = 42 }: { god: number; size?: number }) => <span className="fg-emblem" data-season={god} style={{ width: size, height: size }}><Icon name={SEASON_ICONS[god]} size={size * .66} /></span>
export function Likeness({ desk, god }: { desk: Desk; god: number }) {
  const src = desk.picture(`god:${god}`)
  return src ? <img className="fg-emblem" src={src} alt="" draggable={false} /> : <Emblem god={god} size={52} />
}
/** Whom one would think of first: somebody who can leave a gift, who is close by, and who asks for what the town has. */
const worth = (g: Glen, god: number) => (giftOpen(g, god) ? 4 : 0) + (nearby(g, god) ? 3 : 0) + (offers(g, god) ? 2 : 0) + (seasonOf(g) === god ? 1 : 0)
const likeliest = (g: Glen) => GODS.map((_, god) => god).reduce((best, god) => worth(g, god) > worth(g, best) ? god : best, 0)

export function AltarCard({ desk }: { desk: Desk }) {
  const { g, locale } = desk, say = words(locale), [god, pick] = useState(() => likeliest(g)), left = burning(g), coming = awaited(g), q = GODS[god], next = giftOpen(g, god) ? q.gifts[g.gods.gifts[god]] : undefined, cost = offeringFor(g, god), sum = giftSum(g), ready = canPray(g, god) && offers(g, god), short = cost.glow > glowCap(g), nameOf = (i: number) => say(GODS[i].name)
  return <Sheet kind="house" desk={desk} title={say(WORK_WORDS.altar.name)} lead={<Pic desk={desk} name={picOf(g, 'altar')} icon="flame" size={72} />} sub={say(WORK_WORDS.altar.use)}>
    {(coming || left > 0) && <div className="fg-flame" data-season={coming ? coming.god : g.gods.asked}><Icon name="flame" size={26} /><p>{coming ? say(UI.altarComing, { n: nameOf(coming.god) }) : say(UI.altarFire, { n: nameOf(g.gods.asked) })}{left > 0 && <><small>{say(UI.altarLeft, { n: Math.ceil(left / HOUR) })}</small><Bar share={left / FLAME} label={say(UI.altarLeft, { n: Math.ceil(left / HOUR) })} /></>}</p></div>}
    <ul className="fg-gods">{GODS.map((q, i) => <li key={q.id} data-season={i}><button type="button" aria-pressed={god === i} onClick={() => pick(i)}><Likeness desk={desk} god={i} /><b>{say(q.name)}</b><Pips n={g.gods.gifts[i]} of={q.gifts.length} label={`${g.gods.gifts[i]} / ${q.gifts.length}`} />{nearby(g, i) && <em>½</em>}</button></li>)}</ul>
    <div className="fg-chosen fg-god" data-season={god}>
      {next ? <p className="fg-gift"><Icon name="gift" size={20} /><span><b>{say(next.name)}</b>{say(next.boon)}<small>{say(next.sign)}</small></span></p> : <p className="fg-quiet">{g.gods.gifts[god] < q.gifts.length ? say(UI.altarStage, { n: giftStage(g.gods.gifts[god] + 1), m: say(q.brings) }) : say(UI.altarAll, { m: say(q.brings) })}</p>}
      <button type="button" className="fg-deal" data-glow={ready && next ? true : undefined} disabled={!ready} onClick={() => desk.ask({ type: 'pray', god })}><Emblem god={god} size={40} /><span><b>{say(UI.altarCall, { n: nameOf(god) })}</b></span><Cost desk={desk} cost={cost} /></button>
      {short && <p className="fg-quiet">{say(UI.altarJar, { n: cost.glow, m: glowCap(g) })}</p>}
      <p className="fg-quiet">{say(q.why)}{locale === 'en' && ' '}{nearby(g, god) ? !left && !coming && say(UI.altarNear) : say(UI.altarOwn, { who: nameOf(god), s: say(SEASONS[god]).toLowerCase() })}</p>
    </div>
    {sum > 0 && <><h4>{say(UI.altarGifts)} · {sum} / {GIFTS.length}</h4><ul className="fg-boons fg-stay">{GIFTS.filter(q => gifted(g, q.id)).map(q => <li key={q.id} data-on data-season={q.god}><Icon name={SEASON_ICONS[q.god]} size={19} /><span><b>{say(q.name)}</b>{say(q.boon)}</span></li>)}</ul></>}
    <p className="fg-quiet">{sum < 12 ? say([UI.altarGrow1, UI.altarGrow2, UI.altarGrow3][Math.floor(sum / 4)], { n: 4 - sum % 4 }) : say(UI.altarGrow4)}</p>
  </Sheet>
}
