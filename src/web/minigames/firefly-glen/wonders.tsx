// Cards about what a town grows into beyond bricks: the four sizes of the great tree, the eight good omens, and what the
// people of a house dream of putting on top of it or in front of it.
import { useState } from 'react'
import { boughSum, canCall, canForm, canRaise, mostTier, omenCalls, pays, raisePrice, type Glen } from './glen'
import { Icon, type IconName } from './icons'
import { extraById, extraRoom, growsUp, ideas, someday, type ExtraId } from './lofts'
import { callOf, FORMS, omenById, omenLevel, omenLight, OMENS, TOP_OMEN, type OmenId } from './omens'
import { Badge, Bar, Cost, Pic, picOf, Pips, Sheet, words, type Desk } from './panels'
import { UI } from './words'

/** A jar that is being filled, with a button that pours in what there is. */
export function Pour({ desk, given, need, label, onPour }: { desk: Desk; given: number; need: number; label: string; onPour: () => void }) {
  const { g, locale } = desk, say = words(locale), n = Math.max(0, Math.min(Math.floor(g.glow), need - given))
  return <><p className="fg-joy" data-kind="glow"><Icon name="glow" size={18} /><Bar share={given / need} label={`${given} / ${need}`} /><b>{given}/{need}</b></p><button type="button" className="fg-main" data-glow={g.glow >= need - given || undefined} disabled={n < 1} onClick={onPour} aria-label={`${label}: ${say(UI.offer, { n })}`}><Icon name="glow" size={22} />{say(UI.offer, { n })}</button></>
}

// ---- The great tree --------------------------------------------------------------------------------------------------
/** Height and half the width of the four sizes, beside the same little house every time. */
const SIZES = [[17, 9.5], [31, 16], [45, 22], [60, 28]] as const
const Outline = ({ n }: { n: number }) => {
  const [h, w] = SIZES[n], top = 64 - h, at = (x: number, y: number, rx: number, ry: number) => <ellipse cx={34 + x * w} cy={top + y * h} rx={rx * w} ry={ry * h} />
  return <svg viewBox="0 0 68 68" aria-hidden="true"><path className="fg-stem" d={`M${34 - h * .09} 64C${34 - h * .035} ${64 - h * .2} ${34 - h * .05} ${64 - h * .4} ${34 - w * .4} ${top + h * .42}H${34 + w * .4}C${34 + h * .05} ${64 - h * .4} ${34 + h * .035} ${64 - h * .2} ${34 + h * .09} 64z`} />
    <g className="fg-crown">{at(-.55, .38, .45, .15)}{at(.55, .36, .45, .16)}{at(0, .26, .8, .2)}{at(-.2, .15, .5, .15)}{at(.3, .17, .42, .14)}</g>
    {n > 2 && <path className="fg-cloud" d="M4 41h15M47 37h17M9 45h6M54 33h5" />}<path className="fg-hut" d="M5 64v-5l4-4 4 4v5z" /></svg>
}
/** How big the tree has grown, how big it can still get, and what it asks for. */
export function FormPart({ desk }: { desk: Desk }) {
  const { g, locale } = desk, say = words(locale), next = FORMS[g.form + 1], have = boughSum(g), now = FORMS[g.form]
  return <section className="fg-improve">
    <ol className="fg-forms">{FORMS.map(f => <li key={f.n} data-on={f.n <= g.form || undefined} data-now={f.n === g.form || undefined} data-next={f === next || undefined}><Outline n={f.n} />{say(f.name)}</li>)}</ol>
    {next ? <div className="fg-chosen"><p><b>{say(UI.formNext, { n: say(next.name) })}</b> {say(next.boon)}</p>
      {canForm(g) ? <Pour desk={desk} given={g.given.form ?? 0} need={next.light} label={say(next.name)} onPour={() => desk.ask({ type: 'form' })} />
        : <ul className="fg-needs"><Need ok={g.level > 4} text={say(UI.formLevel)} /><Need ok={g.stage >= next.stage} text={say(UI.formStage, { n: next.stage })} /><Need ok={have >= next.boughs} text={say(UI.formBoughs, { n: next.boughs })} count={`${Math.min(have, next.boughs)}/${next.boughs}`} /></ul>}</div>
      : <p className="fg-quiet">{say(UI.formTop)}</p>}
    {g.form > 0 && <p className="fg-say">{say(now.say)}</p>}
  </section>
}
const Need = ({ ok, text, count }: { ok: boolean; text: string; count?: string }) => <li data-on={ok || undefined}><Icon name={ok ? 'check' : 'goal'} size={18} /><span>{text}</span>{count && !ok && <b>{count}</b>}</li>

// ---- Good omens ------------------------------------------------------------------------------------------------------
export const omensHere = (g: Glen) => OMENS.filter(o => omenLevel(g, o.id) > 0).length
/** All eight of them, the ones that are still on their way included. */
export function Omens({ desk }: { desk: Desk }) {
  const { g, locale } = desk, say = words(locale); if (!g.can.includes('omen')) return null
  return <><h4>{say(UI.omens)} · {omensHere(g)}/{OMENS.length}</h4>
    <ul className="fg-tiles fg-omens">{OMENS.map(o => { const n = omenLevel(g, o.id), can = canCall(g, o.id); return <li key={o.id}><button type="button" data-on={n > 0 || undefined} data-can={can || undefined} onClick={() => desk.open({ kind: 'omen', id: o.id })}><Badge name={o.id} tone={o.id} /><b>{say(o.name)}</b><Pips n={n} of={TOP_OMEN} label={`${n} / ${TOP_OMEN}`} />{can && <em><Icon name="glow" size={15} /></em>}</button></li> })}</ul>
    {omensHere(g) < 1 && <p className="fg-quiet">{say(UI.omenHow)}</p>}</>
}
export function OmenCard({ desk, id }: { desk: Desk; id: OmenId }) {
  const { g, locale } = desk, say = words(locale), o = omenById.get(id)!, level = omenLevel(g, id), calls = omenCalls(g, id), ready = canCall(g, id), counted = !Array.isArray(o.calls)
  return <Sheet kind="omen" desk={desk} title={say(o.name)} lead={<Badge name={id} tone={id} />} sub={<>{say(o.motto)} <Pips n={level} of={TOP_OMEN} label={`${level} / ${TOP_OMEN}`} /></>}>
    <p className="fg-say">{say(o.why)}</p>
    {calls && <div className="fg-chosen"><p><b>{say(level ? UI.omenNext : UI.omenCome)}</b> {say(o.boons[level])}</p>
      {ready ? <Pour desk={desk} given={g.given['omen' + id] ?? 0} need={omenLight(id, level + 1)} label={say(o.name)} onPour={() => desk.ask({ type: 'call', id })} />
        : <ul className="fg-needs"><Need ok={calls.have >= calls.need} text={say(callOf(o, level + 1), { n: calls.need })} count={counted ? `${calls.have}/${calls.need}` : undefined} /><Need ok={g.stage >= calls.stage} text={say(UI.formStage, { n: calls.stage })} /></ul>}</div>}
    {level > 0 && <ol className="fg-boons"><li data-on><Icon name="check" size={17} /><span>{say(o.boons[level - 1])}</span></li></ol>}
    {level > 0 && <button type="button" className="fg-soft" onClick={() => desk.see(id)}><Icon name="watch" size={19} />{say(UI.omenSee)}</button>}
    {level >= TOP_OMEN && <p className="fg-quiet">{say(UI.omenFull)}</p>}
  </Sheet>
}

// ---- Floors and gardens ----------------------------------------------------------------------------------------------
const EXTRA_ICONS: Readonly<Record<ExtraId, IconName>> = { room: 'home', garden: 'leaf', books: 'book', terrace: 'feast', craft: 'crafts', music: 'song', nursery: 'joy', stars: 'star', roses: 'bloom', meadow: 'bloom', lamps: 'lamp', pond: 'goldfish', arbor: 'food', doves: 'guest' }
/** What has been added to a house so far, the newest at the end. */
export function Extras({ desk, id }: { desk: Desk; id: string }) {
  const { g, locale } = desk, say = words(locale), list = g.lofts[id] ?? []; if (!list.length) return null
  return <ul className="fg-extras">{list.map((e, i) => { const def = extraById.get(e)!; return <li key={i} title={say(def.boon)}><Icon name={EXTRA_ICONS[e]} size={17} />{say(def.name)}</li> })}</ul>
}
/** What a house can become later on. The few that grow tall show it, so that everybody can choose early which roof to look forward to. */
export function Someday({ desk, id }: { desk: Desk; id: string }) {
  const { g, locale } = desk, say = words(locale), n = extraRoom(id); if (!n) return null
  return <p className="fg-soon"><Pic desk={desk} name={picOf(g, id, mostTier(id), undefined, someday(g, id))} icon={growsUp(id) ? 'loft' : 'bloom'} size={76} /><span>{say(growsUp(id) ? UI.loftSoon : UI.graceSoon, { n })}</span></p>
}
/** Three ideas for a house that is as good as it gets. One tap looks closer, a second one begins. */
export function Ideas({ desk, id, late, full }: { desk: Desk; id: string; late: string; full: boolean }) {
  const { g, locale } = desk, say = words(locale), list = ideas(g, id), [pick, setPick] = useState<ExtraId | ''>(''), cost = raisePrice(g, id), can = canRaise(g, id) && !full && pays(g, cost), chosen = list.includes(pick as ExtraId) ? extraById.get(pick)! : undefined
  return <><p className="fg-quiet">{say(growsUp(id) ? UI.loftAsk : UI.graceAsk)}</p>
    <ul className="fg-tiles fg-ideas">{list.map(e => { const def = extraById.get(e)!; return <li key={e}><button type="button" aria-pressed={chosen?.id === e} data-can={can || undefined} onClick={() => setPick(e)}><Pic desk={desk} name={'extra:' + e} icon={EXTRA_ICONS[e]} size={72} /><b>{say(def.name)}</b><small>{say(def.boon)}</small></button></li> })}</ul>
    {chosen && <p className="fg-say">“{say(chosen.say)}”</p>}
    <button type="button" className="fg-deal fg-idea" data-glow={can && !!chosen || undefined} disabled={!can || !chosen} onClick={() => { if (chosen) desk.ask({ type: 'raise', id, extra: chosen.id }); setPick('') }}><Icon name={growsUp(id) ? 'loft' : 'bloom'} size={26} /><span><b>{chosen ? say(growsUp(id) ? UI.loftDo : UI.graceDo, { n: say(chosen.name) }) : say(UI.pickIdea)}</b>{late || full ? <small>{late || say(UI.raiseFull)}</small> : null}</span><Cost desk={desk} cost={cost} /></button></>
}
