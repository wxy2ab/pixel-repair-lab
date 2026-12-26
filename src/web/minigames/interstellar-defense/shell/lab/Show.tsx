// The two trials as they go on, one after the other, over the whole screen. The picture shows the very battle the books are kept of, so what
// comes out here is what comes out without looking.
import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { Icon } from '../../../../icons'
import { say, hush } from '../../desk'
import { Glyph } from '../../glyphs'
import { LIVING } from '../../crowd'
import { GROUNDS, PRESETS, codeOf, Trial, type Setup, type Who } from '../../lab'
import { VIEWS, type View } from '../../lens'
import { viewName } from '../../panels'
import { Picture } from '../../picture'
import type { BattleView } from '../../scene/view'
import { part } from '../../store'
import type { Desk } from '../App'
import { useMedia } from '../hooks'
import { Letter } from './bits'
import { keep, recall } from './outcomes'
import { endOf, LOOK, nameOf, otherOf, seconds, shortOf } from './words'

const SPEEDS = [1, 2, 4] as const
/** Whether somebody has read what to look out for. */
const lesson = part<{ v: 1; read: boolean }>('lab', () => ({ v: 1, read: false }), raw => ({ v: 1, read: raw.read === true }), false)
/** What one question is about, if it is one from the list. */
export const lookOf = (setup: Setup) => { const now = codeOf(setup); return PRESETS.find(({ setup: one }) => codeOf({ ...one, seed: setup.seed }) === now)?.look }

/** Keeps both sides in the picture, as large as they fit, until somebody takes the camera himself. */
function cameraman(view: BattleView, trial: Trial, free: () => readonly [wide: number, high: number], still: boolean) {
  const { crowd } = trial.session.battle, at = { x: 0, y: 0, wide: 0, high: 0 }, to = { ...at }
  /** The room everybody takes on the screen, in metres of the spot that is looked at. The last few are not followed into every wrinkle. */
  const survey = () => {
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity
    for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === LIVING && crowd.side[i] < 2) { const [x, y] = view.project(crowd.x[i], crowd.y[i]); left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x); bottom = Math.max(bottom, y) }
    if (left > right) return
    [to.x, to.y] = view.unproject((left + right) / 2, (top + bottom) / 2); to.wide = Math.max(34, (right - left) / view.metre + 10); to.high = Math.max(24, (bottom - top) / view.metre + 9)
  }
  const aim = () => { const [wide, high] = free(); view.lookAt(at.x, at.y, view.zoomed * Math.min(wide / at.wide, high / at.high) / view.metre) }
  /** At once, without gliding there. After each step closer everybody is measured once more. */
  const frame = () => { for (let k = 0; k < 3; k++) { survey(); Object.assign(at, to); aim() } }
  view.lookAt(...trial.session.battle.field.at(GROUNDS[trial.setup.place].mid), 1); frame()
  let raf = 0, last = performance.now(), told = last, taken = false
  /** The way back from another view takes a second and a half. Whoever points the camera somewhere before that has the free view instead. */
  const home = () => view.pilot.view === 'chief' && !view.pilot.deep
  const follow = (now: number) => {
    raf = requestAnimationFrame(follow)
    const dt = Math.min(.1, (now - last) / 1000); last = now
    if (!home()) { told = 0; return }
    if (now - told > 250) { told = now; survey() }
    const k = 1 - Math.exp(-dt * .9), moved = Math.abs(to.x - at.x) + Math.abs(to.y - at.y) + Math.abs(to.wide - at.wide) + Math.abs(to.high - at.high)
    if (moved < .3) return
    at.x += (to.x - at.x) * k; at.y += (to.y - at.y) * k; at.wide += (to.wide - at.wide) * k; at.high += (to.high - at.high) * k; aim()
  }
  const go = () => { if (!raf && !still) { last = performance.now(); raf = requestAnimationFrame(follow) } }
  go()
  return {
    stop: () => { cancelAnimationFrame(raf); raf = 0; taken = true },
    /** Back to where the fighting is. */
    again: () => { taken = false; if (home()) { view.lookAt(at.x, at.y); frame() } go() },
    /** Something has come over the picture, or has gone from it. */
    fit: () => { if (!taken && home()) frame() },
  }
}

export function Show({ desk, setup, first, onDone, onClose }: { desk: Desk; setup: Setup; first: Who; /** On to the comparison. */ onDone: () => void; onClose: () => void }) {
  const { locale, quality, still } = desk, s = say(locale), narrow = useMedia('(max-width: 1023px)'), low = useMedia('(max-height: 560px) and (orientation: landscape)'), small = narrow || low
  const [, again] = useReducer((n: number) => n + 1, 0), [who, setWho] = useState(first), [round, setRound] = useState(0), [trial, setTrial] = useState<Trial | null>(null), [speed, setSpeed] = useState(1), [moving, setMoving] = useState(true), [broken, setBroken] = useState(false), [over, setOver] = useState(false)
  const [reading, setReading] = useState(() => !lesson.read().read), [asked, setAsked] = useState(reading)
  const root = useRef<HTMLDialogElement>(null), view = useRef<BattleView | null>(null), camera = useRef<ReturnType<typeof cameraman> | null>(null), closing = useRef(false), code = codeOf(setup)
  const close = () => { if (closing.current) return; closing.current = true; onClose() }, done = () => { if (closing.current) return; closing.current = true; onDone() }
  useEffect(() => { const node = root.current; if (node && !node.open) node.showModal(); node?.focus({ preventScroll: true }) }, [])
  // Setting the two squads down takes a moment the first time somebody comes to a ground, so the words for it are on the screen by then.
  useEffect(() => {
    setTrial(null); setOver(false)
    const id = setTimeout(() => { try { setTrial(new Trial(setup, who)) } catch (error) { console.error(error); setBroken(true) } }, 60)
    return () => clearTimeout(id)
  }, [code, who, round]) // eslint-disable-line react-hooks/exhaustive-deps
  // On a phone the hints lie over a good part of the field. Both sides stand in what is left of it, as long as that is worth looking at. They have no size before the dialog has been opened, further up.
  const sheet = useRef<HTMLElement>(null), [cover, setCover] = useState<readonly [number, number]>([0, 0])
  useEffect(() => { const node = sheet.current, all = root.current; setCover(node && all && small ? [all.clientWidth - node.offsetWidth > 270 ? node.offsetWidth + 14 : 0, all.clientHeight - node.offsetHeight > 400 ? node.offsetHeight + 8 : 0] : [0, 0]) }, [reading, small, low])
  const insets = useMemo(() => low ? { top: 58, right: 4, bottom: 60, left: 4 + cover[0] } : small ? { top: 112, right: 4, bottom: 118 + cover[1], left: 4 } : { top: 96, right: 8, bottom: 84, left: reading ? 332 : 8 }, [small, low, reading, cover])
  const room = useRef(insets); useEffect(() => { room.current = insets; camera.current?.fit() }, [insets])
  const read = () => { setReading(false); setAsked(false); lesson.write({ read: true }); root.current?.focus({ preventScroll: true }) }
  const turn = (next: Who) => { if (next !== who) setWho(next); else setRound(round + 1); setMoving(true); root.current?.focus({ preventScroll: true }) }
  const look = (next: View) => { const v = view.current; if (!v) return; v.look(next); if (next === 'chief') camera.current?.again(); again() }
  const faster = () => setSpeed(SPEEDS[(SPEEDS.indexOf(speed as 1) + 1) % SPEEDS.length])
  const watched: View = view.current?.pilot.view ?? 'chief', outcome = trial?.outcome ?? null, rest = otherOf(who), seen = !!recall({ setup, who: rest }), running = moving && !(asked && reading)
  const press = (event: React.KeyboardEvent) => {
    const key = event.key.toLowerCase(), v = view.current, there = event.target instanceof HTMLElement && event.target.closest('button')
    if (event.ctrlKey || event.metaKey || event.altKey) return
    if (key === ' ' && !there) { if (asked && reading) read(); else setMoving(!moving) }
    else if (key === 'f') faster()
    else if (key === 'r') turn(who)
    else if (key === 'a' || key === 'b') { if (key !== who) turn(key) }
    else if (key === 'v') look(VIEWS[(VIEWS.indexOf(watched) + 1) % VIEWS.length])
    else if (key === '+' || key === '=') { camera.current?.stop(); v?.zoomBy(1.2) } else if (key === '-') { camera.current?.stop(); v?.zoomBy(1 / 1.2) }
    else if (key.startsWith('arrow') && v) { camera.current?.stop(); v.pan(...({ arrowleft: [70, 0], arrowright: [-70, 0], arrowup: [0, 70], arrowdown: [0, -70] } as Record<string, [number, number]>)[key]) }
    else return
    event.preventDefault()
  }
  const step = () => { const more = trial!.step(); if (trial!.outcome && !over) { keep({ setup, who }, trial!.outcome); setOver(true) } return more }
  const [own, foe, ownFirst, foeFirst] = trial?.standing ?? [1, 1, 1, 1], [men, foes] = trial?.men ?? [0, 0], hint = lookOf(setup), end = outcome && endOf(outcome), mine = nameOf(setup, who)[locale], theirs = nameOf(setup, 'foe')[locale]
  return <dialog ref={root} tabIndex={-1} className="lb-show" data-testid="interstellar-lab-show" data-small={small || undefined} data-low={low || undefined} data-reading={reading || undefined} aria-label={s(`${mine}对${theirs}`, `${mine} against ${theirs}`)}
    onCancel={event => { event.preventDefault(); close() }} onClose={close} onKeyDown={press} onWheelCapture={() => camera.current?.stop()}>
    <div className="lb-field" onPointerDownCapture={() => camera.current?.stop()}>{trial && !broken && <Picture session={trial.session} quality={quality} calm={still} moving={running} speed={speed} step={step} hands sound insets={insets} label={s(`${mine}和${theirs}正在交战`, `${mine} fighting ${theirs}`)}
      onOpen={made => {
        view.current = made
        const eye = camera.current = cameraman(made, trial, () => { const [w, h] = made.size, { top, right, bottom, left } = room.current; return [Math.max(80, w - left - right), Math.max(80, h - top - bottom)] }, still)
        Object.assign(root.current!, { trial, view: made }); again()
        return () => { eye.stop(); view.current = null; camera.current = null }
      }} onTick={again} onBroken={() => setBroken(true)} />}</div>
    {broken ? <div className="df-broken" role="alert"><div><p>{s('这台设备画不出战场。结果照样能算出来，和看着打的一样', 'This device cannot draw the battlefield. The result can still be worked out, and it is the same as with a picture')}</p><p><button type="button" className="df-go" onClick={done}>{s('直接算', 'Work it out')}</button><button type="button" className="df-plain" onClick={close}>{s('返回', 'Back')}</button></p></div></div> : <>
      {!trial && <p className="lb-wait" role="status">{s('正在布阵……', 'Taking their places ...')}</p>}
      <header className="lb-hud">
        <div className="lb-turns" role="group" aria-label={s('看哪一场', 'Which fight')}>{(['a', 'b'] as const).map(one => <button type="button" key={one} aria-pressed={one === who} onClick={() => { if (one !== who) turn(one) }} title={nameOf(setup, one)[locale]}><Letter post={one} locale={locale} /><span>{one === 'a' ? s('第一场', 'First') : s('第二场', 'Second')}</span></button>)}</div>
        <div className="lb-duel"><p data-side="0"><b title={mine}>{shortOf(setup, who)[locale]}</b><i style={hush({ '--share': own / ownFirst })} /><span>{s(`${men} 人`, `${men} left`)}</span></p><time>{outcome ? seconds(outcome.seconds) : Math.floor(trial?.session.battle.time ?? 0)}<small>{s(' 秒', ' s')}</small></time><p data-side="1"><b title={theirs}>{theirs}</b><i style={hush({ '--share': foe / foeFirst })} /><span>{s(`${foes} 人`, `${foes} left`)}</span></p></div></header>
      {reading && <aside ref={sheet} className="lb-look" aria-label={s('看什么', 'What to watch')}><h2><Glyph name="eye" size={18} />{s('看什么', 'What to watch')}</h2>{hint && <p className="lb-look-ask">{hint[locale]}</p>}<ul>{LOOK.map(line => <li key={line.en}>{line[locale]}</li>)}</ul><button type="button" className={asked ? 'df-go' : 'df-plain'} onClick={read}>{asked ? s('知道了，开打', 'Got it, fight') : s('收起', 'Close')}</button></aside>}
      {over && end && <section className="lb-end" role="status" data-tone={end.tone}><p><Letter post={who} locale={locale} /><b>{end.word[locale]}</b><span>{end.line[locale]}</span></p>
        <div>{seen ? <button type="button" className="df-go" onClick={done}><Glyph name="scale" size={20} />{s('看比较', 'Compare the two')}</button> : <button type="button" className="df-go" onClick={() => turn(rest)}><Glyph name="swords" size={20} />{s(`换 ${rest.toUpperCase()} 上：${shortOf(setup, rest).zh}`, `Now ${rest.toUpperCase()}: ${shortOf(setup, rest).en}`)}</button>}
          <button type="button" className="df-plain" onClick={() => turn(who)}><Icon name="refresh" size={17} />{s('再看一遍', 'Once more')}</button></div></section>}
      <nav className="lb-bar" aria-label={s('观战', 'Watching')}>
        <button type="button" onClick={close} aria-label={s('返回', 'Back')} title={s('返回（Esc）', 'Back (Esc)')}><Icon name="previous" size={20} /></button>
        <button type="button" onClick={() => { if (asked && reading) read(); else setMoving(!moving) }} aria-pressed={!running} title={s('暂停（空格）', 'Pause (space)')}><Glyph name={running ? 'pause' : 'play'} size={20} /><span>{running ? s('暂停', 'Pause') : s('继续', 'Resume')}</span></button>
        <button type="button" onClick={faster} title={s('速度（F）', 'Speed (F)')} aria-label={s('速度 ', 'Speed ') + speed + '×'}>{speed}×</button>
        <button type="button" onClick={() => turn(who)} title={s('从头再打（R）', 'From the start (R)')} aria-label={s('从头再打', 'From the start')}><Icon name="refresh" size={19} /></button>
        <span className="lb-views" role="group" aria-label={s('视角', 'Views')}>{VIEWS.map(id => <button type="button" key={id} aria-pressed={watched === id} onClick={() => look(id)} title={s(`${viewName(id, 'zh')}（V 切换）`, `${viewName(id, 'en')} (V for the next)`)}><Glyph name={id === 'chief' ? 'eye' : id} size={19} /><span>{viewName(id, locale)}</span></button>)}</span>
        <button type="button" aria-pressed={reading} onClick={() => { if (reading) read(); else setReading(true) }} title={s('看什么', 'What to watch')}><Glyph name="book" size={19} /><span>{s('看什么', 'Hints')}</span></button>
        <button type="button" className="lb-skip" onClick={done} title={s('两场都直接算出来', 'Work both fights out at once')}><Glyph name="scale" size={19} /><span>{small ? s('结果', 'Result') : s('直接看结果', 'To the result')}</span></button></nav></>}
  </dialog>
}
