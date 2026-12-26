// A battle that is over, fought once more from its tape: any moment of it can be asked for, from any seat and at any speed, and whoever wants
// to do it differently goes on from there himself, for practice. It lies over whatever has opened it. Nothing of it is written down or counted.
import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode, type SyntheticEvent } from 'react'
import { createPortal } from 'react-dom'
import type { Locale } from '../../../../shared/types'
import { Icon } from '../../../icons'
import { say } from '../desk'
import { Glyph } from '../glyphs'
import { regaliaOf } from '../honours/laurels'
import { laurels } from '../honours/shelf'
import type { Eye, View } from '../lens'
import { VIEWS } from '../lens'
import { Aim, goalsOf } from '../mission'
import { Flying, Score, Star, viewName } from '../panels'
import { Picture } from '../picture'
import { portraits, type Portraits } from '../portraits'
import { Projector } from '../projector'
import { momentsOf, SECOND, titleOfEnd, weighty, type Moment } from '../report'
import type { Quality } from '../scene/stage'
import type { BattleView, Dress } from '../scene/view'
import type { Session } from '../session'
import { restore } from '../snapshot'
import type { Tape } from '../tape'
import { taskOf } from '../tasks'
import { clock, folds } from '../text'
import type { Side } from '../types'
import { useMedia } from './hooks'
import { LEAD, momentGlyph, MomentRow, sideName } from './Report'
import { Party } from './Watch'
import './replay.css'

export const battleName = ({ task, purpose }: { task?: number; purpose: string }, locale: Locale) => { const s = say(locale); return task ? taskOf(task).name[locale] : purpose === 'endless' ? s('无尽守门', 'Endless watch') : purpose === 'drill' ? s('练习', 'Practice') : purpose === 'watch' || purpose === 'demo' ? s('观战', 'Watched battle') : s('自由对战', 'Free battle') }

const SPEEDS = [.5, 1, 2, 4, 8] as const, HOP = 10 * SECOND, at = (step: number) => clock(Math.floor(step / SECOND))
/** Milliseconds of winding between two pictures of the page. */
const SLICE = 14
/** The least weight of a moment that gets a subtitle. */
const TOLD = 18
/** Where the camera was, for the next picture of the same battle. */
interface Seat { view: View; side: Side; eye: Eye | null; x: number; y: number; zoom: number }
const names = new WeakMap<Session, number>()
let count = 0
const nameOf = (session: Session) => { let n = names.get(session); if (!n) names.set(session, n = ++count); return n }

/** The whole battle as one line, with the moments that mattered on it. */
function TimeBar({ ticks, tick, moments, locale, onSeek }: { ticks: number; tick: number; moments: readonly Moment[]; locale: Locale; onSeek: (tick: number) => void }) {
  const s = say(locale), [spot, setSpot] = useState<{ tick: number; moment: Moment | null; held: boolean } | null>(null), share = (t: number) => Math.max(0, Math.min(1, t / Math.max(1, ticks))) * 100 + '%'
  const look = (event: PointerEvent<HTMLElement>, held: boolean) => {
    const { left, width } = event.currentTarget.getBoundingClientRect(), t = Math.max(0, Math.min(1, (event.clientX - left) / width)) * ticks, near = (o: Moment) => Math.abs(o.t - t) / ticks * width, moment = moments.reduce<Moment | null>((best, o) => near(o) < Math.min(9, best ? near(best) : 9) ? o : best, null)
    setSpot({ tick: moment ? Math.max(0, moment.t - LEAD) : Math.round(t), moment, held })
  }
  const press = (event: KeyboardEvent) => {
    const to = { ArrowLeft: tick - 5 * SECOND, ArrowRight: tick + 5 * SECOND, PageUp: (moments.findLast(o => o.t - LEAD < tick - SECOND * 2)?.t ?? LEAD) - LEAD, PageDown: (moments.find(o => o.t - LEAD > tick + 1)?.t ?? ticks + LEAD) - LEAD, Home: 0, End: ticks }[event.key]
    if (to === undefined) return
    event.preventDefault(); event.stopPropagation(); onSeek(to)
  }
  return <div className="rp-time"><time>{at(tick)}</time>
    <div className="rp-bar" role="slider" tabIndex={0} aria-label={s('回放进度，左右键走 5 秒，翻页键跳到上一件或下一件事', 'Time of the replay. Arrow keys go five seconds, page keys go from one event to the next')} aria-valuemin={0} aria-valuemax={Math.floor(ticks / SECOND)} aria-valuenow={Math.floor(tick / SECOND)} aria-valuetext={s(`${at(tick)}，共 ${at(ticks)}`, `${at(tick)} of ${at(ticks)}`)} onKeyDown={press}
      onPointerDown={event => { if (event.button) return; event.currentTarget.setPointerCapture(event.pointerId); look(event, true) }} onPointerMove={event => { if (spot?.held) look(event, true); else if (event.pointerType === 'mouse') look(event, false) }}
      onPointerUp={() => { if (spot?.held) { onSeek(spot.tick); setSpot(null) } }} onPointerCancel={() => setSpot(null)} onPointerLeave={() => { if (!spot?.held) setSpot(null) }}>
      <i className="rp-track"><i style={{ width: share(spot?.held ? spot.tick : tick) }} /></i>
      {moments.map(({ t, mood }, k) => <i key={k} className="rp-dot" data-mood={mood} style={{ left: share(t) }} />)}
      <i className="rp-knob" style={{ left: share(spot?.held ? spot.tick : tick) }} />
      {spot && <span className="rp-tip" style={{ left: `clamp(var(--half), ${share(spot.moment?.t ?? spot.tick)}, 100% - var(--half))` }}><b>{at(spot.moment?.t ?? spot.tick)}</b>{spot.moment?.text[locale]}</span>}
    </div><time>{at(ticks)}</time></div>
}
/** What is happening, and what the player has ordered: a line or two, as long as anybody needs to read them. Whatever sums up a while is told
    at the end of it, and what comes of an order is left out: nobody knew it then. */
function Caption({ moments, tick, speed, locale }: { moments: readonly Moment[]; tick: number; speed: number; locale: Locale }) {
  const hold = 4.5 * SECOND * Math.max(1, speed), now = moments.filter(({ till, k, weight }) => k !== 'end' && weight >= TOLD && till <= tick && tick - till < hold).slice(-2)
  return <div className="rp-caption" aria-live="polite">{now.map(moment => <p key={moment.t + moment.text.en} data-mood={moment.mood}><Glyph name={momentGlyph(moment)} size={18} /><span>{folds(moment.text[locale])}</span></p>)}</div>
}
export interface ReplayProps {
  tape: Tape
  locale: Locale
  quality: Quality
  calm?: boolean
  /** The step it begins with. */
  from?: number
  onLeave: () => void
  /** Goes on from the step that is shown, for practice. The replay does not notice what becomes of it. */
  onTakeOver?: (session: Session) => void
}
export function Replay(props: ReplayProps) { return createPortal(<Projection {...props} />, document.body) }
function Projection({ tape, locale, quality, calm = false, from = 0, onLeave, onTakeOver }: ReplayProps) {
  const s = say(locale), { plan } = tape, own = plan.purpose !== 'watch' && plan.purpose !== 'demo', narrow = useMedia('(max-width: 1023px)'), low = useMedia('(max-height: 560px)'), small = narrow || low
  const [projector] = useState(() => { const made = new Projector(tape); made.jump(from); return made }), [stages, setStages] = useState<readonly Session[]>([]), [, again] = useReducer((n: number) => n + 1, 0)
  const [playing, setPlaying] = useState(true), [busy, setBusy] = useState(true), [speed, setSpeed] = useState<number>(1), [bare, setBare] = useState(false),
    [panel, setPanel] = useState<'line' | 'both' | null>(small ? null : 'line'), [side, setSide] = useState<Side>(0), [sheet, setSheet] = useState<Portraits | null>(null),
    [broken, setBroken] = useState(false), [word, setWord] = useState(false), [every, setEvery] = useState(false)
  const root = useRef<HTMLDivElement>(null), dock = useRef<HTMLElement>(null), rows = useRef<HTMLDivElement>(null), view = useRef<BattleView | null>(null), shown = useRef<Session | null>(null), seat = useRef<Seat | null>(null), timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  // The last snapshot holds the books of the whole battle, so everything that will happen is known from the start.
  const { moments, top, end } = useMemo(() => { const last = restore(tape.keys[tape.keys.length - 1]), list = momentsOf(last); return { moments: list, top: weighty(list, 18), end: titleOfEnd(last) } }, [tape])
  // The player's army looks as it does in battle; what marches along in the finale are pictures of old orders. Only looked up: `readLaurels` would enter what is missing.
  const [dress] = useState((): Dress | undefined => own ? { regalia: regaliaOf(laurels.read(), plan.config.sides[0].race), projected: !!plan.task && taskOf(plan.task).kind === 'finale' } : undefined)
  const { session } = projector, scene = stages[0] ?? session, { battle } = scene, { tick } = projector, [mine, theirs] = battle.sides.map(o => o.race.id), pilot = view.current?.pilot, flight = pilot?.flight ?? null, watched: View = pilot?.view ?? 'chief', over = !busy && projector.over, torn = projector.broken, live = playing && !busy && !over && torn < 0

  // ---- to another moment
  /** Winds in slices until the wanted step is there. The picture of before stays until the new one can be seen. */
  const wind = () => {
    const { session: next } = projector, same = next === shown.current, eye = view.current
    if (same) next.battle.drawing = false
    const there = projector.wind(SLICE, same ? () => eye?.stepped() : undefined)
    if (same) next.battle.drawing = true
    if (!there) timer.current = setTimeout(wind, 0)
    else if (same) { eye?.settle(); setBusy(false) } else { leave(); setStages(list => [...shown.current ? list.slice(0, 1) : [], next]) }
    again()
  }
  /** Remembers where the camera is. */
  const leave = () => { const v = view.current; if (!v) return; const [w, h] = v.size, [x, y] = v.unproject(w / 2, h / 2); seat.current = { view: v.pilot.view, side: v.pilot.beside, eye: v.pilot.now, x, y, zoom: v.zoomed } }
  const jump = (to: number, play = playing) => { clearTimeout(timer.current); projector.jump(to); setBusy(true); setPlaying(play); timer.current = setTimeout(wind, 0); again() }
  useEffect(() => { timer.current = setTimeout(wind, 0); return () => clearTimeout(timer.current) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const open = (made: BattleView) => {
    const last = seat.current
    if (last) { made.pilot.join(last.side); if (last.view === 'chief') made.lookAt(last.x, last.y, last.zoom); else if (last.view === 'free' && last.eye) made.glimpse(last.eye, .01); else made.look(last.view) } else if (!small) made.showAll()
    return () => { if (view.current === made) view.current = null }
  }
  /** The first picture has been drawn, so whatever was there before can go. */
  const drawn = (made: BattleView, of: Session) => {
    if (shown.current !== of) { shown.current = of; view.current = made; Object.assign(root.current!, { session: of, battle: of.battle, view: made, projector }); setStages([of]); setBusy(false) }
    if (view.current === made) made.bare = bare
    again()
  }

  // ---- the camera
  const look = (next: View) => { const v = view.current; if (!v) return; if (v.pilot.flight) v.land(); v.look(next); again() }
  const fly = () => { const v = view.current; if (!v) return; if (v.pilot.flight) v.land(); else v.survey(); again() }
  /** From the other side of the field. Where the commander sits there is only one side, so the camera goes to the front. */
  const change = () => { const v = view.current, next = (1 - side) as Side; setSide(next); if (!v) return; if (v.pilot.flight) v.land(); v.pilot.join(next); if (v.pilot.view === 'chief' || v.pilot.view === 'free') v.look('front'); again() }
  const follow = (next: Side) => { const v = view.current; if (!v) return; setSide(next); if (v.pilot.flight) v.land(); v.pilot.join(next); v.look('follow'); again() }

  // ---- hands and keys
  const faster = () => setSpeed(SPEEDS[(SPEEDS.indexOf(speed as 1) + 1) % SPEEDS.length]), turn = (next: 'line' | 'both') => setPanel(panel === next ? null : next)
  const play = () => { if (over) jump(0, true); else setPlaying(!playing) }
  const press = (event: KeyboardEvent) => {
    // Whatever lies below has keys of its own.
    event.stopPropagation()
    const key = event.key.toLowerCase(), v = view.current, there = event.target instanceof HTMLElement && event.target.closest('button, input, summary')
    if (event.ctrlKey || event.metaKey || event.altKey) return
    if (key === 'escape') { if (bare) setBare(false); else if (flight) fly(); else if (small && panel) setPanel(null); else onLeave() }
    else if (key === ' ' && !there) play()
    else if (key === 'f') faster()
    else if (key === 'j') jump(tick - HOP); else if (key === 'l') jump(tick + HOP)
    else if (key === 'h') setBare(!bare)
    else if (key === 'o') fly()
    else if (key === 'v') look(VIEWS[(VIEWS.indexOf(watched) + 1) % VIEWS.length])
    else if (key === '+' || key === '=') v?.zoomBy(1.2); else if (key === '-') v?.zoomBy(1 / 1.2)
    else if ((key === 'q' || key === 'e') && v?.pilot.deep) v.swing(key === 'q' ? -.14 : .14, 0)
    else if (key.startsWith('arrow') && v) { if (flight) { v.pilot.steer(key === 'arrowleft' ? -1 : key === 'arrowright' ? 1 : 0, key === 'arrowup' ? 1 : key === 'arrowdown' ? -1 : 0) } else v.pan(...({ arrowleft: [70, 0], arrowright: [-70, 0], arrowup: [0, 70], arrowdown: [0, -70] } as Record<string, [number, number]>)[key]) }
    else return
    event.preventDefault()
  }
  const mute = (event: SyntheticEvent) => event.stopPropagation()
  // After a click the keys belong to the battle again: space stops it and does not press the same button once more. The time bar keeps them.
  const release = (event: MouseEvent) => { mute(event); if (event.detail && !(event.target as Element).closest('.rp-bar')) root.current?.focus({ preventScroll: true }) }

  // ---- around the picture
  /** In a mission and at the gate soldiers of all five peoples may come. */
  const guests = !!scene.mission
  useEffect(() => { let gone = false; void portraits([mine, theirs], guests).then(made => { if (!gone) setSheet(made) }); return () => { gone = true } }, [mine, theirs, guests])
  // This one comes first: it has to see who had the focus before the replay takes it, and gives it back at the end.
  useEffect(() => { const before = document.activeElement, { style } = document.documentElement, was = style.overflow; style.overflow = 'hidden'; return () => { style.overflow = was; if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true }) } }, [])
  useEffect(() => { root.current?.focus({ preventScroll: true }) }, [bare])
  // Whoever has clicked into the picture has the focus there. It goes with the picture when a jump brings another one, and the keys would be dead.
  useEffect(() => { if (!root.current?.contains(document.activeElement)) root.current?.focus({ preventScroll: true }) }, [stages])
  useEffect(() => { if (!bare) return; setWord(true); const id = setTimeout(() => setWord(false), 2800); return () => clearTimeout(id) }, [bare])
  // Everything that floats keeps above the controls, however many rows they need.
  useLayoutEffect(() => { const node = dock.current; if (!node) return; const tell = () => root.current?.style.setProperty('--df-under', node.offsetHeight + (low ? 6 : 12) + 'px'), size = new ResizeObserver(tell); tell(); size.observe(node); return () => size.disconnect() }, [bare, low])
  const wide = !bare && !small && panel, insets = useMemo(() => bare ? { top: 0, right: 0, bottom: 0, left: 0 } : small ? { top: low ? 46 : 92, right: 4, bottom: low ? 86 : 158, left: 4 } : { top: 74, right: wide === 'both' ? 316 : 10, bottom: 126, left: wide ? 316 : 10 }, [bare, small, low, wide])
  const list = every ? moments : top, now = list.findLastIndex(o => o.t <= tick)
  // The list goes along with the battle, unless somebody is just reading it.
  useEffect(() => { const box = rows.current, row = box?.querySelector<HTMLElement>('[data-on]'); if (box && row && !box.matches(':hover, :focus-within')) box.scrollTo({ top: row.offsetTop - box.clientHeight * .45, behavior: calm ? 'auto' : 'smooth' }) }, [now, panel, bare, every, calm])
  const next = torn >= 0 ? tape.keys.find(key => key.t > torn) : undefined, name = battleName(plan, locale)
  const party = (who: Side) => <Party key={who} session={scene} side={who} who={sideName(who, !own, locale)} locale={locale} sheet={sheet} followed={watched === 'follow' && !flight && pilot?.beside === who} onFollow={() => follow(who)} />
  const tool = (glyph: ReactNode, label: string, tip: string, onClick: () => void, on?: boolean) => <button type="button" onClick={onClick} aria-pressed={on} title={tip} aria-label={label}>{glyph}<span>{label}</span></button>
  const goals = own ? goalsOf(scene).filter(goal => !goal.extra) : []
  const line = <section className="rp-line" aria-label={s('时间轴', 'Time line')}><header><div><b>{s('回放', 'Replay')} · {name}</b><small>{battle.sides[0].race.name[locale]}{s(' 对 ', ' against ')}{battle.sides[1].race.name[locale]}</small></div>{small && <button type="button" onClick={() => setPanel(null)} aria-label={s('收起', 'Close')}><Icon name="close" size={18} /></button>}</header>
    {goals.length > 0 && <div className="rp-goals">{goals.map((goal, k) => { const place = goal.spot && scene.mission?.spots().find(o => o.key === goal.spot); return <Aim key={k} goal={goal} locale={locale} onLook={place ? () => view.current?.lookAt(place.x, place.y) : undefined} /> })}</div>}
    <div className="rp-rows" ref={rows}><ol className="br-moments">{list.map((moment, k) => <MomentRow key={k + ':' + moment.t} moment={moment} locale={locale} on={k === now} onJump={to => { jump(to, true); if (small) setPanel(null) }} />)}</ol>
      {moments.length > top.length && <button type="button" className="br-more" aria-expanded={every} onClick={() => setEvery(!every)}>{every ? s('只看要紧的', 'Only what mattered most') : s(`看全部 ${moments.length} 件事`, `Show all ${moments.length} entries`)}</button>}</div></section>

  return <div ref={root} tabIndex={-1} className="interstellar fl-watch rp" role="dialog" aria-modal="true" aria-label={s('回放', 'Replay')} data-testid="interstellar-replay" data-bare={bare || undefined} data-small={small || undefined} data-low={low || undefined}
    onKeyDown={press} onKeyUp={event => { mute(event); if (event.key.startsWith('Arrow')) view.current?.pilot.steer(0, 0) }} onClick={release} onPointerDown={mute} onPointerUp={mute} onFocus={mute} onBlur={mute}>
    {stages.map((one, k) => <div key={nameOf(one)} className="rp-stage" data-coming={stages.length > 1 && k > 0 || undefined}><Picture session={one} quality={quality} calm={calm} moving={live && one === scene} speed={speed} hands sound={one === scene} leaping={busy} insets={insets} dress={dress} label={s('这一局的回放', 'Replay of the battle')}
      step={() => { if (projector.session !== one) return true; const more = projector.step(); if (!more) again(); return more }} onOpen={open} onTick={made => drawn(made, one)} onBroken={() => setBroken(true)} onTap={() => bare && setBare(false)} /></div>)}
    {broken && <p className="df-broken" role="alert">{s('这台设备画不出战场。换一个浏览器，或者打开硬件加速再试', 'This device cannot draw the battlefield. Try another browser, or switch on hardware acceleration')}</p>}
    {busy && !broken && <p className="rp-wait" role="status"><Glyph name="hourglass" size={18} />{projector.goal >= 0 ? s(`正在赶到 ${at(projector.goal)}`, `On the way to ${at(projector.goal)}`) : s('正在布置战场', 'Setting up the battlefield')}</p>}
    {bare ? word && <p className="fl-watch-word" role="status">{s('点一下画面或按 Esc，界面就回来', 'Tap the picture or press Esc to bring everything back')}</p> : <>
      <div className="fl-watch-top"><Score battle={battle} side={0} locale={locale} sheet={sheet} watched={!own} /></div>
      {small ? panel && <div className="rp-sheet">{panel === 'line' ? line : <><div className="fl-tabs" role="tablist">
        {([0, 1] as const).map(who => <button type="button" role="tab" key={who} aria-selected={side === who} aria-pressed={side === who} data-side={who} onClick={() => setSide(who)}>{battle.sides[who].race.name[locale]}</button>)}
        <button type="button" onClick={() => setPanel(null)} aria-label={s('收起', 'Close')}><Icon name="close" size={18} /></button></div>{party(side)}</>}</div>
        : panel === 'both' ? ([0, 1] as const).map(party) : panel === 'line' && line}
      {!(small && panel) && !flight && !over && torn < 0 && <Caption moments={moments} tick={tick} speed={speed} locale={locale} />}
      {watched === 'follow' && !flight && pilot && !over && !(small && panel) && <Star battle={battle} index={pilot.following ? pilot.star : -1} locale={locale} onNext={() => look('follow')} />}
      {flight && pilot && <Flying battle={battle} side={0} locale={locale} watched={!own} sight={pilot.sight} done={pilot.done} sights={flight.round.sights.map(o => ({ at: o.at / (flight.round.x.length - 1), what: o.what }))} swift={flight.swift} onLand={fly} onSwift={factor => { pilot.hurry(factor); again() }} />}
      <nav className="rp-dock" ref={dock} aria-label={s('回放控制', 'Replay controls')}>
        <TimeBar ticks={tape.ticks} tick={busy && projector.goal >= 0 ? projector.goal : tick} moments={top} locale={locale} onSeek={to => jump(to)} />
        <div className="rp-tools"><div className="rp-run">
          {tool(<Icon name="previous" size={20} />, s('返回', 'Back'), s('返回（Esc）', 'Back (Esc)'), onLeave)}
          <button type="button" onClick={() => jump(tick - HOP)} aria-label={s('后退 10 秒', 'Back ten seconds')} title={s('后退 10 秒（J）', 'Back ten seconds (J)')}>−10</button>
          <button type="button" className="rp-play" onClick={play} aria-label={over ? s('从头再看', 'From the beginning') : live ? s('暂停', 'Pause') : s('继续', 'Resume')} title={over ? s('从头再看（空格）', 'From the beginning (space)') : s('暂停（空格）', 'Pause (space)')}>{over ? <Icon name="refresh" size={21} /> : <Glyph name={playing ? 'pause' : 'play'} size={22} />}</button>
          <button type="button" onClick={() => jump(tick + HOP)} aria-label={s('前进 10 秒', 'Forward ten seconds')} title={s('前进 10 秒（L）', 'Forward ten seconds (L)')}>+10</button>
          <button type="button" onClick={faster} title={s('速度（F）', 'Speed (F)')} aria-label={s('速度 ', 'Speed ') + speed + '×'}>{speed === .5 ? '½' : speed}×</button></div>
          <div className="rp-views" role="group" aria-label={s('视角', 'Views')}>{VIEWS.map(id => <button type="button" key={id} aria-pressed={!flight && watched === id} onClick={() => look(id)} title={viewName(id, locale)} aria-label={viewName(id, locale)}><Glyph name={id === 'chief' ? 'eye' : id} size={19} /><span>{viewName(id, locale)}</span></button>)}
            {tool(<Glyph name="drone" size={19} />, s('侦察机', 'Drone'), s('侦察机（O）', 'Drone (O)'), fly, !!flight)}
            {tool(<Glyph name="swap" size={19} />, own ? s('敌方一侧', 'Their side') : s('红方一侧', 'Red side'), own ? s('从敌军那边看：前线、跟随、侦察机', 'Look at the front, the troops and the field from the other side') : s('从红方那边看：前线、跟随、侦察机', 'Look at the front, the troops and the field from Red’s side'), change, side === 1)}</div>
          <div className="rp-more">{tool(<Glyph name="clock" size={19} />, s('时间轴', 'Time line'), s('发生过什么', 'What has happened'), () => turn('line'), panel === 'line')}
            {tool(<Glyph name="radar" size={19} />, s('双方情报', 'Both sides'), s('双方当时各自知道什么', 'What both of them knew'), () => turn('both'), panel === 'both')}
            {tool(<Icon name="collapse" size={19} />, s('隐藏界面', 'Hide'), s('隐藏界面（H）', 'Hide everything (H)'), () => setBare(true))}
            {onTakeOver && <button type="button" className="rp-take" disabled={busy || over || torn >= 0} onClick={() => onTakeOver(projector.session)}
              title={own ? s('从这一步起由你接着打。这是练习，不计成绩，也不会改动原来的战报', 'You go on from this step. It is practice: it does not count, and the report stays as it is')
                : s('从这一步起由你带蓝方接着打。这是练习，不计成绩，也不会改动原来的战报', 'You lead Blue from this step on. It is practice: it does not count, and the report stays as it is')}>
              <Glyph name="swords" size={19} /><span>{small ? s('接手', 'Take over') : s('从这里接手练习', 'Practise from here')}</span></button>}</div></div>
      </nav>
      {torn >= 0 && !busy && <section className="fl-watch-end" role="alert"><h1>{s('回放停在这里', 'The replay stops here')}</h1><p>{folds(s(`到 ${at(torn)}，重演出来的战局和当时的对不上了，再放下去就不是那一局了。战报里的数字是当时记下的，不受影响`, `At ${at(torn)} what is played back no longer matches the battle as it was, so anything further would be another battle. The figures of the report were written down back then and still hold`))}</p>
        <div><button type="button" className="df-go" onClick={onLeave}>{s('返回', 'Back')}</button>{next && <button type="button" className="df-plain" onClick={() => jump(next.t, true)}>{s(`从 ${at(next.t)} 接着看`, `Go on from ${at(next.t)}`)}</button>}</div></section>}
      {over && torn < 0 && !(small && panel) && <section className="fl-watch-end rp-end" role="status"><small>{at(tape.ticks)}{tape.end && ' · ' + (own ? tape.end.won ? s('胜利', 'Victory') : s('战败', 'Defeat') : s('结束', 'Over'))}</small><h1>{folds(end[locale])}</h1>
        <div><button type="button" className="df-go" onClick={onLeave}>{s('返回', 'Back')}</button><button type="button" className="df-plain" onClick={() => jump(0, true)}><Icon name="refresh" size={18} />{s('从头再看', 'From the beginning')}</button></div></section>}
    </>}
  </div>
}
