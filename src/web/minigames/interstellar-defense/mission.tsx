// What the task asks for, on the screen: the one thing that matters now with its count and its clock, the places it is about, and the
// orders only this task takes.
import { Fragment, useState } from 'react'
import type { Locale } from '../../../shared/types'
import { hush, say, Sheet } from './desk'
import { Glyph, type GlyphName } from './glyphs'
import { getLevel, LEVEL_COUNT, WHOLE } from './levels'
import type { Choice, Goal, Spot } from './missions/kit'
import type { Session } from './session'
import { THINGS } from './things'
import { clock, folds } from './text'
import { t, type Text } from './types'

/** The list of the task. The 55 old battles have no mission of their own; what they ask for stands in their plan. */
export function goalsOf({ mission, battle, plan: { task, purpose } }: Session): Goal[] {
  // Once it is over nothing is open any more: either it has been done, or it has not.
  if (mission) return mission.state === 'running' ? mission.goals() : mission.goals().map(goal => goal.state === 'open' || goal.state === 'paused' ? { ...goal, state: mission.state === 'achieved' && (!goal.extra || mission.third) ? 'done' : 'lost' } : goal)
  const { sides: [own, foe], time, config: { hold } } = battle, whole = own.core.hp >= own.core.max * WHOLE
  const core: Goal = hold ? { text: t('守到星门充满', 'Hold until the gate is charged'), state: time >= hold ? 'done' : 'open', share: Math.min(1, time / hold), left: Math.max(0, hold - time) }
    : { text: t('攻下敌方核心', 'Take the enemy core'), state: foe.core.hp > 0 ? 'open' : 'done', share: 1 - Math.max(0, foe.core.hp / foe.core.max) }
  if (!task || task > LEVEL_COUNT || purpose !== 'task') return [core]
  const { par } = getLevel(task), { ruined } = own.stats
  return [core, { text: t(`核心保住 ${WHOLE * 100}%`, `Keep ${WHOLE * 100}% of your core`), state: whole ? 'open' : 'paused', share: Math.max(0, own.core.hp / own.core.max), extra: true },
    hold ? { text: t(`被拆的建筑不超过 ${par} 座`, `Lose no more than ${par} buildings`), state: ruined <= par ? 'open' : 'lost', done: ruined, of: par, extra: true } : { text: t(`${clock(par)} 内打完`, `Finish within ${clock(par)}`), state: time <= par ? 'open' : 'lost', left: Math.max(0, par - time), extra: true }]
}
const STATE_GLYPH: Record<Goal['state'], GlyphName> = { open: 'flag', done: 'star', lost: 'cancel', paused: 'hourglass' }
export function Aim({ goal, locale, onLook }: { goal: Goal; locale: Locale; onLook?: () => void }) {
  const { text, state, done, of, share, left, extra } = goal, count = of !== undefined ? `${Math.floor(done ?? 0)} / ${of}` : '', inner = <><Glyph name={extra && state !== 'lost' ? 'star' : STATE_GLYPH[state]} size={17} /><span>{folds(text[locale])}</span>{count && <b>{count}</b>}{left !== undefined && state !== 'done' && state !== 'lost' && <time>{clock(Math.ceil(left))}</time>}
    {share !== undefined && <i style={hush({ '--share': Math.max(0, Math.min(1, share)) })} aria-hidden="true" />}</>
  return onLook ? <button type="button" className="df-aim-row" data-state={state} data-extra={extra} onClick={onLook} title={locale === 'zh' ? '看看在哪里' : 'Show me where'}>{inner}</button> : <p className="df-aim-row" data-state={state} data-extra={extra}>{inner}</p>
}
/** Only what matters most right now is on the screen all the time; the rest unfolds. */
export function Aims({ session, locale, there, onLook }: { session: Session; locale: Locale; /** Whether the place a goal speaks of is on the field right now. */ there: (spot: string) => boolean; onLook: (spot: string) => void }) {
  const s = say(locale), [open, setOpen] = useState(false), goals = goalsOf(session), of = (state: Goal['state'], extra: boolean) => goals.find(goal => goal.state === state && !!goal.extra === extra), main = goals.find(goal => goal.now && goal.state === 'open') ?? of('open', false) ?? of('paused', false) ?? of('open', true) ?? goals[0]
  if (!main) return null
  const row = (goal: Goal, k: number) => <Aim key={k} goal={goal} locale={locale} onLook={goal.spot && there(goal.spot) ? () => onLook(goal.spot!) : undefined} />, rest = goals.filter(goal => goal !== main)
  return <section className="df-aims" data-open={open || undefined} aria-label={s('任务', 'Task')}>{!session.counts && <p className="df-aims-trial">{s('练习 · 不计成绩', 'Practice: does not count')}</p>}{row(main, -1)}
    {rest.length > 0 && <button type="button" className="df-aims-more" aria-expanded={open} onClick={() => setOpen(!open)}>{rest.map((goal, k) => <i key={k} data-state={goal.state} data-extra={goal.extra} />)}<span>{open ? s('收起', 'Less') : s('全部目标', 'All goals')}</span></button>}
    {open && rest.map(row)}</section>
}

const KIND_GLYPH: Record<Spot['kind'], GlyphName> = { guard: 'shield', target: 'aim', take: 'flag', way: 'march', danger: 'warning', lamp: 'star' }
/** A place of the task on the field: its name, how it stands, and what can be done there right away. */
export function SpotMark({ spot, open, low, quiet, nudge, doubled, locale, onOpen, onAct }: { spot: Spot; open: boolean; low: boolean; /** Another name stands in the way. */ quiet: boolean; /** Pixels it has to move down, so that it does not cover the strength of a place. */ nudge: number; /** The same order stands in the row at the bottom already. */ doubled: boolean; locale: Locale; onOpen: () => void; onAct: (act: NonNullable<Spot['act']>) => void }) {
  return <div className="df-mark df-spot" data-x={spot.x} data-y={spot.y} data-low={spot.r + 1.2} data-nudge={nudge} data-kind={spot.kind} data-state={spot.state} data-open={open || undefined} data-quiet={quiet || undefined}>
    <button type="button" onClick={onOpen} aria-label={`${spot.name[locale]}${spot.note ? (locale === 'zh' ? '，' : ', ') + spot.note[locale] : ''}`}><Glyph name={KIND_GLYPH[spot.kind]} size={14} /><b>{spot.name[locale]}</b>
      {spot.share !== undefined && spot.state !== 'done' && spot.state !== 'lost' && <i style={hush({ '--share': Math.max(0, Math.min(1, spot.share)) })} aria-hidden="true" />}</button>
    {spot.act?.ready && !doubled && <button type="button" className="df-spot-act" data-above={low || undefined} onClick={() => onAct(spot.act!)}>{spot.act.name[locale]}</button>}
  </div>
}
export function SpotSheet({ spot, site, away, locale, onAct, onSite, onClose }: { spot: Spot; /** The resource place it hangs on. */ site?: { name: Text; ours: boolean; force: number }; away: boolean; locale: Locale; onAct: (act: NonNullable<Spot['act']>) => void; onSite: () => void; onClose: () => void }) {
  const s = say(locale), about = spot.look && THINGS[spot.look]
  return <Sheet locale={locale} away={away} kind="spot" onClose={onClose} title={spot.name[locale]} pic={<i className="df-pic df-spot-pic" data-kind={spot.kind}><Glyph name={KIND_GLYPH[spot.kind]} size={34} /></i>} sub={about && <span>{about.about[locale]}</span>}>
    {spot.share !== undefined && <div className="df-hp" data-low={spot.kind === 'guard' && spot.share < .35 || undefined}><i style={{ width: Math.max(0, Math.min(1, spot.share)) * 100 + '%' }} /><span>{Math.round(Math.max(0, spot.share) * 100)}%</span></div>}
    {spot.note && <p>{folds(spot.note[locale])}</p>}
    {spot.act && <div className="df-tools"><button type="button" className="df-main" disabled={!spot.act.ready} onClick={() => onAct(spot.act!)}><Glyph name={KIND_GLYPH[spot.kind]} /><span><b>{spot.act.name[locale]}</b>{!spot.act.ready && <small>{s('现在还不行', 'Not possible right now')}</small>}</span></button></div>}
    {site && <div className="df-tools"><button type="button" className={site.ours || spot.state === 'done' ? '' : 'df-main'} onClick={onSite}><Glyph name={site.ours ? 'shield' : 'flag'} /><span><b>{site.ours ? s(`看看${site.name.zh}`, `Look after the ${site.name.en.toLowerCase()}`) : s(`派兵去${site.name.zh}`, `Send troops to the ${site.name.en.toLowerCase()}`)}</b>
      <small>{site.ours ? s(`驻军 ${site.force} 兵力`, `Garrison: strength ${site.force}`) : s(`那里有 ${site.force} 兵力守着`, `Held by a strength of ${site.force}`)}</small></span></button></div>}
  </Sheet>
}
/** What the task has to do with a resource place or a building, on the sheet of that place or building. */
export const Needed = ({ spots, name, locale }: { spots: readonly Spot[]; name: Text; locale: Locale }) => <>{spots.map(o => <p key={o.key} className="df-wanted"><Glyph name="star" size={17} /><span><b>{o.name[locale] === name[locale] ? locale === 'zh' ? '任务要用到它' : 'The task needs it' : o.name[locale]}</b>{o.note && <small>{folds(o.note[locale])}</small>}</span></p>)}</>
/** Shapes for orders that have to be told apart without colours or sounds. */
const SHAPES: Record<string, string> = { circle: 'M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17Z', triangle: 'M12 3.500 21 19.500H3Z', square: 'M4.500 4.500h15v15h-15Z', diamond: 'M12 3 21 12l-9 9-9-9Z', cross: 'M9 3.500h6V9h5.500v6H15v5.500H9V15H3.500V9H9Z' }
export const Shape = ({ name, size = 26 }: { name: string; size?: number }) => <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" fillOpacity=".25" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><path d={SHAPES[name] ?? SHAPES.circle} /></svg>
/** Orders the task takes at this moment. What an earlier part has left over stands in a row of its own above the others. */
export function Choices({ choices, locale, onChoose }: { choices: readonly Choice[]; locale: Locale; onChoose: (choice: Choice) => void }) {
  if (!choices.length) return null
  return <div className="df-choices" data-idle={!choices.some(choice => choice.ready) || undefined} role="group" aria-label={locale === 'zh' ? '这一关的命令' : 'Orders of this task'}>{[true, false].map(late => {
    const row = choices.filter(choice => !!choice.late === late), open = row.filter(choice => choice.ready)
    if (!row.length) return null
    // What goes for every one of them is said once, above the row.
    const about = row[0].about, tip = !about && open.length > 1 && open.every(choice => choice.tip[locale] === open[0].tip[locale]) ? folds(open[0].tip[locale]) : ''
    return <Fragment key={String(late)}>{(about || tip) && <p data-late={late || undefined}>{about ? folds(about[locale]) : tip}</p>}<div data-late={late || undefined}>{row.map(choice => <button type="button" key={choice.act + ':' + choice.a + ':' + choice.b} aria-pressed={choice.chosen} data-done={choice.done || undefined} disabled={!choice.ready} title={folds(choice.tip[locale])} onClick={() => onChoose(choice)}>
      {choice.glyph && <Shape name={choice.glyph} />}{choice.done && <Glyph name="check" size={16} />}<span><b>{choice.name[locale]}</b>{!tip && <small>{folds(choice.tip[locale])}</small>}</span></button>)}</div></Fragment>
  })}</div>
}
