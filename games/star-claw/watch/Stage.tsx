// A battle to look at: the field, a slim board at the top, the cameras at the bottom, and the report once it is over.
import { useCallback, useEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore, type PointerEvent, type ReactNode } from 'react'
import type { Locale } from '../../../src/shared/types'
import { gameSoundEnabled, subscribeChallengeSound, toggleChallengeSound } from '../../../src/web/challengeSound'
import { Icon } from '../../../src/web/icons'
import { useAwake } from '../../../src/web/minigames/star-claw/awake'
import { UNITS } from '../../../src/web/minigames/star-claw/content'
import { Glyph, skyGlyph, type GlyphName } from '../../../src/web/minigames/star-claw/glyphs'
import { clock, count } from '../../../src/web/minigames/star-claw/text'
import type { Side } from '../../../src/web/minigames/star-claw/types'
import { roll, useWhole } from '../../../src/web/minigames/star-claw/whole'
import type { Report } from '../chronicle'
import { fineScreen, qualityOf, useOptions } from '../options'
import { words } from '../route'
import { RaceMark } from '../ui'
import { useDeeper } from '../wayback'
import { drawn, type Bout, type Fight } from './bout'
import { habits, keepHabits } from './book'
import { CAMS, Theatre, type Cam } from './theatre'
import { callsOf, cornerLine, groundName, NEWS, newsText, racesOf } from './words'

const CAM_LOOKS: Record<Cam, readonly [GlyphName, zh: string, en: string, zhTip: string, enTip: string]> = {
  auto: ['eye', '精彩', 'Highlights', '镜头自己去找打得最好看的地方', 'The camera finds the best of the fighting by itself'], whole: ['chief', '全场', 'Field', '俯瞰整个战场，滚轮或双指放大', 'The whole field from above; zoom with the wheel or two fingers'],
  front: ['front', '前线', 'Front', '停在打得最凶的地方', 'Stays where the fighting is fiercest'], follow: ['follow', '跟随', 'Follow', '跟着一个主力走，点画面里的兵可以换人', 'Behind one of the strongest; tap a soldier to change'],
  drone: ['drone', '巡航', 'Drone', '侦察机一圈圈飞过两座基地和前线', 'A drone flies round after round over both bases and the front'], free: ['free', '自由', 'Free', '拖动移动，右键或双指转动，滚轮或双指缩放', 'Drag to move, turn with the right button or two fingers, zoom with the wheel or two fingers'],
}
const SPEEDS = [1, 2, 4] as const
/** Seconds a line of news stays. */
const FRESH = 13

/** Also wakes the sound with the next press, so whoever leads to a stage calls it early. */
export const useEar = () => useSyncExternalStore(subscribeChallengeSound, gameSoundEnabled)

export default function Stage({ bout, locale, label, note, onOver, onLeave, children }: {
  bout: Bout; locale: Locale; /** What this battle belongs to. */ label: string; /** What leaving early means. */ note?: string
  onOver: (report: Report) => void; onLeave: () => void; /** What is laid beside the field once the battle is over. */ children?: ReactNode
}) {
  const s = words(locale), options = useOptions(), quality = useMemo(() => qualityOf(options), [options]), sound = useEar(), [, refresh] = useReducer((n: number) => n + 1, 0)
  const box = useRef<HTMLDivElement>(null), root = useRef<HTMLElement>(null), theatre = useRef<Theatre | null>(null), [bare, setBare] = useState(false), [broken, setBroken] = useState(false), [speed, setSpeed] = useState(() => habits().speed)
  useDeeper(); useDeeper(bare)
  const told = useRef(onOver); useEffect(() => { told.current = onOver })
  const first = useRef({ quality, calm: options.calm, speed })
  useEffect(() => {
    const { quality, calm, speed } = first.current, made = theatre.current = new Theatre(box.current!, quality, fineScreen(), calm)
    made.speed = speed; made.cam = calm ? 'whole' : 'auto'; made.onTick = refresh; made.onOver = report => told.current(report); made.onError = () => setBroken(true)
    return () => { made.dispose(); theatre.current = null }
  }, [])
  const measure = useCallback(() => {
    const made = theatre.current, node = root.current
    if (!made || !node) return
    const tall = (name: string) => node.querySelector<HTMLElement>(name)?.offsetHeight ?? 0
    // Hidden or not, the field keeps its place: nothing should jump.
    made.insets = { top: tall('.sw-board') + 2, right: 4, bottom: tall('.sw-deck') + 2, left: 4 }; made.fit()
  }, [])
  useEffect(() => { setBroken(false); measure(); void theatre.current?.open(bout) }, [bout, measure])
  useEffect(() => { const watcher = new ResizeObserver(measure); for (const node of root.current!.querySelectorAll('.sw-board, .sw-deck')) watcher.observe(node); return () => watcher.disconnect() }, [measure])
  useEffect(() => { theatre.current?.tune(quality, options.calm) }, [quality, options.calm])

  const made = theatre.current, fight = made?.fight ?? null, over = !!children, cam = made?.cam ?? 'auto', paused = !!made?.paused
  useAwake(!paused && !over); useWhole()
  const pace = (next: typeof SPEEDS[number]) => { setSpeed(next); keepHabits({ speed: next }); if (made) made.speed = next }
  const pause = () => { if (made && fight && !fight.over) { made.paused = !made.paused; refresh() } }
  const show = () => { setBare(false); root.current?.focus({ preventScroll: true }) }
  const keys = useRef((_: KeyboardEvent) => {})
  useEffect(() => { keys.current = event => {
    if (event.altKey || event.ctrlKey || event.metaKey || document.querySelector('dialog[open]')) return
    const key = event.key.toLowerCase(), target = event.target as HTMLElement, press = ['BUTTON', 'A', 'INPUT'].includes(target.tagName), arrow = { arrowleft: [1, 0], arrowright: [-1, 0], arrowup: [0, 1], arrowdown: [0, -1] }[key]
    let used = true
    if (key === 'escape') { if (bare) show(); else onLeave() }
    else if (over || !made) used = false
    else if (key === ' ' && !press) pause()
    else if (arrow && made.cam === 'drone') made.view?.pilot.steer(-arrow[0], arrow[1])
    else if (arrow && !target.closest('.sw-side')) made.pan(arrow[0] * 60, arrow[1] * 60)
    else if (key === '+' || key === '=') made.zoom(1.25)
    else if (key === '-') made.zoom(.8)
    else if (key === 'q' || key === 'e') made.swing(key === 'q' ? -.14 : .14, 0)
    else if (event.repeat) used = false
    else if (/^[1-6]$/.test(key)) made.aim(CAMS[Number(key) - 1])
    else if (key === 'v') made.aim(CAMS[(CAMS.indexOf(made.cam) + 1) % CAMS.length])
    else if (key === 'n') made.another()
    else if (key === 'f') pace(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length])
    else if (key === 'h') { if (bare) show(); else setBare(true) }
    else used = false
    if (used) event.preventDefault()
  } })
  useEffect(() => {
    // Before the house gets it: there Escape would leave the whole page.
    const down = (event: KeyboardEvent) => keys.current(event), up = (event: KeyboardEvent) => { if (event.key.startsWith('Arrow')) theatre.current?.view?.pilot.steer(0, 0) }
    addEventListener('keydown', down, true); addEventListener('keyup', up); root.current?.focus({ preventScroll: true })
    return () => { removeEventListener('keydown', down, true); removeEventListener('keyup', up) }
  }, [])
  useEffect(() => { if (over) setBare(false) }, [over])

  // ---- hands on the picture
  const fingers = useRef(new Map<number, { x: number; y: number }>()), drag = useRef({ moved: false, turning: false, wide: 0, angle: 0, mid: [0, 0] })
  const spread = () => { const [a, b] = [...fingers.current.values()]; return { wide: Math.hypot(a.x - b.x, a.y - b.y), angle: Math.atan2(b.y - a.y, b.x - a.x), mid: [(a.x + b.x) / 2, (a.y + b.y) / 2] } }
  const place = (event: PointerEvent<HTMLElement>) => { const { left, top } = box.current!.getBoundingClientRect(); return { x: event.clientX - left, y: event.clientY - top } }
  function down(event: PointerEvent<HTMLDivElement>) {
    event.currentTarget.setPointerCapture(event.pointerId); fingers.current.set(event.pointerId, place(event))
    if (fingers.current.size === 1) drag.current = { ...drag.current, moved: false, turning: event.button === 2 || event.shiftKey, wide: 0 }
    else drag.current = { moved: true, turning: false, ...spread() }
  }
  function move(event: PointerEvent<HTMLDivElement>) {
    const at = fingers.current.get(event.pointerId), d = drag.current, high = event.currentTarget.clientHeight
    if (!at || !made?.view) return
    const { x, y } = place(event)
    if (fingers.current.size > 1 && d.wide) {
      at.x = x; at.y = y
      const now = spread(), turn = now.angle - d.angle
      made.zoom(now.wide / d.wide, ...now.mid as [number, number])
      if (made.view.pilot.deep) made.swing(-(turn - Math.round(turn / (Math.PI * 2)) * Math.PI * 2), (now.mid[1] - d.mid[1]) / high * 1.6); else if (made.view.zoomed > 1.01) made.pan(now.mid[0] - d.mid[0], now.mid[1] - d.mid[1])
      Object.assign(d, now); return
    }
    if (!d.moved && Math.hypot(x - at.x, y - at.y) < (event.pointerType === 'mouse' ? 5 : 10)) return
    d.moved = true
    if (d.turning) made.swing((x - at.x) / high * 2.6, (y - at.y) / high * 1.6); else made.pan(x - at.x, y - at.y)
    at.x = x; at.y = y
  }
  function up(event: PointerEvent<HTMLDivElement>) {
    const had = fingers.current.delete(event.pointerId), d = drag.current
    if (fingers.current.size < 2) d.wide = 0
    if (!fingers.current.size) made?.release()
    if (event.type === 'pointerup' && had && !d.moved && !d.turning && !fingers.current.size) { if (bare) show(); else if (!over) { const { x, y } = place(event); made?.tap(x, y) } }
  }
  useEffect(() => { const node = box.current!, wheel = (event: WheelEvent) => { const by = roll(event), { left, top } = node.getBoundingClientRect(); if (by !== 1) theatre.current?.zoom(by, event.clientX - left, event.clientY - top) }; node.addEventListener('wheel', wheel, { passive: false }); return () => node.removeEventListener('wheel', wheel) }, [])

  const settled = useMemo(() => drawn(bout), [bout])
  return <section ref={root} className="sw-stage" tabIndex={-1} data-bare={bare || undefined} data-over={over || undefined} aria-label={s('观战', 'Watching a battle')}>
    <div ref={box} className="sw-field" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onContextMenu={event => event.preventDefault()} />
    {!fight && <p className="sw-wait" role={broken ? 'alert' : 'status'}>{broken ? s('3D 画面没能启动。请刷新页面，或换一台设备试试。', 'The 3D picture could not start. Reload the page or try another device.') : s('正在布置战场', 'Setting up the field')}</p>}
    <Board bout={settled} fight={fight} locale={locale} label={label} />
    {fight && !over && <News fight={fight} locale={locale} />}
    {cam === 'follow' && fight && !over && <Star fight={fight} star={made!.shadow!.alive ? made!.shadow!.star : -1} locale={locale} onNext={() => made!.another()} />}
    <div className="sw-deck" onClick={event => { if (event.detail) root.current?.focus({ preventScroll: true }) }}>
      <button type="button" className="sw-leave" onClick={onLeave} title={note}><Icon name="previous" size={18} /><span>{s('离开', 'Leave')}</span></button>
      <div className="sw-cams" role="group" aria-label={s('镜头', 'Cameras')}>{CAMS.map((id, n) => { const [glyph, zh, en, zhTip, enTip] = CAM_LOOKS[id]; return <button type="button" key={id} aria-pressed={id === cam} disabled={!fight} onClick={() => { made?.aim(id) }} title={`${s(zhTip, enTip)} (${n + 1})`}><Glyph name={glyph} size={20} /><span>{s(zh, en)}</span></button> })}</div>
      <div className="sw-tools">
        <button type="button" onClick={pause} disabled={!fight || fight.over} aria-pressed={paused} title={s('暂停（空格）', 'Pause (space)')} aria-label={paused ? s('继续', 'Resume') : s('暂停', 'Pause')}><Glyph name={paused ? 'play' : 'pause'} size={20} /></button>
        <div role="group" aria-label={s('速度（F）', 'Speed (F)')}>{SPEEDS.map(n => <button type="button" key={n} aria-pressed={n === speed} onClick={() => pace(n)}>{n}×</button>)}</div>
        <button type="button" onClick={toggleChallengeSound} aria-pressed={sound} aria-label={s('声音', 'Sound')} title={sound ? s('关闭声音', 'Mute') : s('打开声音', 'Sound on')}><Icon name={sound ? 'sound' : 'mute'} size={20} /></button>
        <button type="button" onClick={() => setBare(true)} title={s('隐藏界面（H），点一下画面或按 Esc 恢复', 'Hide everything (H). Tap or Escape brings it back')}><Icon name="fullscreen" size={18} /><span>{s('只看画面', 'Picture only')}</span></button>
      </div>
    </div>
    {bare && <p className="sw-hint" role="status">{s('点一下画面或按 Esc，界面就回来', 'Tap the picture or press Escape to bring everything back')}</p>}
    {children && <aside className="sw-side">{children}</aside>}
  </section>
}

/** How both armies stand. */
function Board({ bout, fight, locale, label }: { bout: Bout; fight: Fight | null; locale: Locale; label: string }) {
  const s = words(locale), battle = fight?.battle, names = callsOf(racesOf(bout), locale), power = battle ? battle.sides[0].power + battle.sides[1].power : 0, share = power ? battle!.sides[0].power / power * 100 : 50, sky = battle?.sky
  const heads = (side: Side) => {
    if (!battle) return []
    const all = new Map<number, number>(), { crowd } = battle
    for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] && crowd.side[i] === side) all.set(crowd.type[i], (all.get(crowd.type[i]) ?? 0) + 1)
    // The strongest part of the army first, not merely the largest crowd.
    return [...all].sort((a, b) => UNITS[b[0]].power * b[1] - UNITS[a[0]].power * a[1]).slice(0, 4)
  }
  const army = (side: Side) => {
    const own = battle?.sides[side], core = own ? Math.max(0, own.core.hp / own.core.max) : 1, held = battle ? battle.contest.held(side).length : 0, corner = bout.corners[side]
    return <div className="sw-army" data-side={side}>
      <p><RaceMark race={corner.race} size={26} /><b>{names[side]}</b><small>{cornerLine(corner.doctrine, locale)}</small><strong>{count(own?.count ?? 0)}</strong></p>
      <div className="sw-core" role="meter" aria-label={names[side] + s('核心', ' core')} aria-valuenow={Math.round(core * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: core * 100 + '%' }} /></div>
      <ul><li>{s('核心 ', 'Core ')}<b>{Math.ceil(core * 100)}%</b></li><li>{s('晶矿 ', 'Crystals ')}<b>+{(battle?.income(side) ?? 0).toFixed(1)}</b>{s('/秒', '/s')}</li><li>{s('资源点 ', 'Places ')}<b>{held}</b></li></ul>
      <ol>{heads(side).map(([type, n]) => <li key={type}>{UNITS[type].name[locale]} <b>{n}</b></li>)}</ol>
    </div>
  }
  const stage = battle && sky ? battle.time > sky.burning ? s('核心灼烧', 'Cores burning') : battle.time > sky.storm ? s('恒星风暴', 'Star storm') : '' : ''
  return <header className="sw-board">{army(0)}
    <div className="sw-middle"><time>{clock(battle?.time ?? 0)}</time><div className="sw-tug" title={s('场上战力对比', 'Strength on the field')} style={{ '--share': share + '%' } as React.CSSProperties}><b>{Math.round(share)}%</b><b>{100 - Math.round(share)}%</b></div>
      <p>{stage ? <em>{stage}</em> : sky?.def ? <em data-on={sky.on || undefined}><Glyph name={skyGlyph(sky.def.id)} size={14} />{sky.def.name[locale]}</em> : null}<span>{label}</span><span className="sw-ground">{groundName({ ...bout.ground, sky: 'none' }, locale)}</span></p></div>
    {army(1)}</header>
}
/** The last few things that mattered. */
function News({ fight, locale }: { fight: Fight; locale: Locale }) {
  const { battle: { time }, chronicle: { state: { moments } }, bout } = fight, lines: { n: number; m: (typeof moments)[number] }[] = []
  for (let n = moments.length - 1; n >= 0 && lines.length < 3 && moments[n].t > time - FRESH; n--) if (NEWS[moments[n].k]) lines.unshift({ n, m: moments[n] })
  return <ol className="sw-news" role="log" aria-live="off">{lines.map(({ n, m }) => <li key={n} data-side={m.side} data-old={m.t < time - FRESH * .7 || undefined}><Glyph name={NEWS[m.k]!} size={16} />{newsText(m, racesOf(bout), locale)}</li>)}</ol>
}
function Star({ fight, star, locale, onNext }: { fight: Fight; star: number; locale: Locale; onNext: () => void }) {
  const s = words(locale), { crowd } = fight.battle, unit = star < 0 ? null : UNITS[crowd.type[star]], side = star < 0 ? 0 : crowd.side[star]
  return <div className="sw-star" data-side={side}><p>{unit ? <><b>{unit.name[locale]}</b><span>{callsOf(racesOf(fight.bout), locale)[side]}{s('，生命 ', ', health ')}{Math.max(1, Math.round(crowd.hp[star] / crowd.max[star] * 100))}%</span></> : <span>{s('它倒下了，换下一个', 'It has fallen, on to the next')}</span>}</p><button type="button" onClick={onNext} title={s('跟另一方的主力（N）', 'Follow one of the other army (N)')}>{s('换一个', 'Another')}</button></div>
}
