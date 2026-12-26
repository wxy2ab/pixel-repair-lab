// A battle that is looked at and not fought: the front page, two aides against each other, a replay, the laboratory. It draws a session,
// moves the camera with mouse, fingers and keys, and lets whoever uses it make the steps.
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { STEP } from './engine'
import type { Quality } from './scene/stage'
import { BattleView, type Dress } from './scene/view'
import { gateOf } from './shell/progress'
import { tensionOf } from './music'
import type { Session } from './session'
import { placeAround, placeOn, Soundscape } from './sound'
import { FINALE } from './tasks'
import { hush, lean, useAir } from './tunes'

export interface PictureProps {
  /** Another session gets another picture. */
  session: Session
  quality: Quality
  calm?: boolean
  moving: boolean
  speed?: number
  /** Makes one step and says whether there will be another one. */
  step: () => boolean
  /** Whether mouse and fingers move the camera. */
  hands?: boolean
  /** Whether the battle is heard. */
  sound?: boolean
  /** The session is being taken to another moment, as in a replay. Nothing of what happens on the way is heard. */
  leaping?: boolean
  /** The seat beside which it is watched: it lies at the bottom of an upright screen. */
  side?: 0 | 1
  /** Parts of the picture that something else lies over, in pixels. */
  insets?: { top: number; right: number; bottom: number; left: number }
  /** What is worn into this battle. A change opens the picture anew over the same battle. */
  dress?: Dress
  className?: string
  label?: string
  /** The picture is there. Whatever is returned is called when it goes. */
  onOpen?: (view: BattleView) => (() => void) | void
  /** About eight times a second, for whatever lies over it. */
  onTick?: (view: BattleView) => void
  onBroken?: () => void
  onTap?: (x: number, y: number, view: BattleView) => void
  children?: ReactNode
}
const NONE = { top: 0, right: 0, bottom: 0, left: 0 }
let opened = 0
/** Whether such a picture is open right now. A finished battle that lies under a replay need not be drawn. */
export const pictured = () => opened > 0
/** Every session gets a canvas of its own: one that has shown a battle before cannot be used again. */
const numbers = new WeakMap<Session, number>()
let count = 0
const numberOf = (session: Session) => { let n = numbers.get(session); if (!n) numbers.set(session, n = ++count); return n }

export function Picture({ session, quality, calm = false, moving, speed = 1, step, hands = false, sound = false, leaping = false, side = 0, insets = NONE, dress, className, label, onOpen, onTick, onBroken, onTap, children }: PictureProps) {
  const canvas = useRef<HTMLCanvasElement>(null), view = useRef<BattleView | null>(null), [ready, setReady] = useState(false)
  const live = useRef({ moving, speed, step, sound, leaping, insets, onOpen, onTick, onBroken })
  useEffect(() => { live.current = { moving, speed, step, sound, leaping, insets, onOpen, onTick, onBroken } })
  useEffect(() => { const v = view.current; if (v) v.calm = v.pilot.calm = calm }, [calm])
  const { top, right, bottom, left } = insets
  useEffect(() => { const node = canvas.current; if (node && view.current) view.current.resize(node.clientWidth, node.clientHeight, { top, right, bottom, left }) }, [top, right, bottom, left])
  const looks = JSON.stringify(dress ?? {}), { task } = session.plan
  useAir(task && task >= FINALE ? 'finale' : session.battle.sides[side].race.id, !moving, sound)
  useEffect(() => {
    const node = canvas.current!, { battle } = session
    let gone = false, stop = () => {}
    // A moment later, so that a canvas which is taken away at once never gets two pictures.
    const opening = setTimeout(() => { BattleView.open(node, battle, side, quality, calm, undefined, dress, () => gone).then(made => { if (gone) made.dispose(); else stop = run(made) }, error => { if (gone) return; console.error(error); live.current.onBroken?.() }) })
    function run(made: BattleView) {
      view.current = made; opened++
      made.resize(node.clientWidth, node.clientHeight, live.current.insets)
      const size = new ResizeObserver(() => made.resize(node.clientWidth, node.clientHeight, live.current.insets)); size.observe(node)
      let ear: Soundscape | null = null
      const hearing = () => {
        if (ear) return ear
        ear = new Soundscape(battle, side, (x, y) => { const { course } = made; if (course.deep) return placeAround(x - course.x, y - course.y, course.yaw); const [sx, sy] = made.project(x, y); return placeOn(sx, sy, node.clientWidth || 1, node.clientHeight || 1) })
        ear.attend(session); ear.stun = () => hush('blast')
        return ear
      }
      gateOf(made)
      const closing = live.current.onOpen?.(made)
      setReady(true)
      let raf = 0, last = performance.now(), acc = 0, told = 0, more = true, leapt = false
      const frame = (now: number) => {
        raf = requestAnimationFrame(frame)
        const real = Math.max(0, (now - last) / 1000), dt = Math.min(.4, real) * made.tempo, at = live.current, going = at.moving && more && !document.hidden
        last = now
        if (going) {
          acc += dt * at.speed
          let steps = 0
          // Faster than three times nobody looks at single blows, so more steps may go into one picture.
          for (const most = at.speed > 3 ? 14 : 6; acc >= STEP && more; steps++) {
            if (steps >= most) { acc = 0; break }
            more = at.step(); if (at.sound) hearing().hear(battle.fx, at.speed, ...session.span); made.stepped(); acc -= STEP
          }
          if (steps) made.settle()
        }
        if (at.sound && (at.leaping || leapt)) hearing().attend(session)
        leapt = at.leaping
        if (at.sound) hearing().tick(dt, going); else if (ear) { ear.dispose(); ear = null }
        made.frame(going ? dt * at.speed : 0, real, going ? Math.min(1, acc / STEP) : 1)
        if (now - told > 120) { told = now; if (session.mission) made.show(session.mission.spots()); if (ear) lean(going ? tensionOf(battle, side, ear.din) : 0); at.onTick?.(made) }
      }
      raf = requestAnimationFrame(frame)
      return () => { cancelAnimationFrame(raf); size.disconnect(); closing?.(); ear?.dispose(); made.dispose(); view.current = null; opened--; setReady(false) }
    }
    return () => { gone = true; clearTimeout(opening); stop() }
  }, [session, quality, side, looks]) // eslint-disable-line react-hooks/exhaustive-deps

  // ---- hands on the camera
  const pointers = useRef(new Map<number, { x: number; y: number }>()), drag = useRef({ moved: false, turning: false, pinch: 0, angle: 0, mid: [0, 0] })
  useEffect(() => {
    const node = canvas.current!
    if (!hands) return
    const wheel = (event: WheelEvent) => { event.preventDefault(); view.current?.zoomBy(Math.exp(-event.deltaY * (event.deltaMode === 1 ? .05 : .0016)), event.offsetX, event.offsetY) }, menuless = (event: Event) => event.preventDefault()
    node.addEventListener('wheel', wheel, { passive: false }); node.addEventListener('contextmenu', menuless)
    return () => { node.removeEventListener('wheel', wheel); node.removeEventListener('contextmenu', menuless) }
  }, [hands])
  const pair = () => { const [a, b] = [...pointers.current.values()]; return { pinch: Math.hypot(a.x - b.x, a.y - b.y) || 1, angle: Math.atan2(b.y - a.y, b.x - a.x), mid: [(a.x + b.x) / 2, (a.y + b.y) / 2] } }
  function down(event: PointerEvent<HTMLCanvasElement>) {
    if (!hands) return
    event.currentTarget.setPointerCapture(event.pointerId)
    pointers.current.set(event.pointerId, { x: event.nativeEvent.offsetX, y: event.nativeEvent.offsetY })
    drag.current = pointers.current.size === 1 ? { ...drag.current, moved: false, turning: event.button === 2 || event.shiftKey } : { moved: true, turning: false, ...pair() }
  }
  function move(event: PointerEvent<HTMLCanvasElement>) {
    const at = pointers.current.get(event.pointerId), v = view.current, d = drag.current
    if (!at || !v) return
    const { offsetX: x, offsetY: y } = event.nativeEvent, tall = event.currentTarget.clientHeight || 1
    if (pointers.current.size > 1) {
      at.x = x; at.y = y
      const next = pair(), turn = next.angle - d.angle
      if (v.pilot.deep) { v.zoomBy(next.pinch / d.pinch); v.swing(-(turn - Math.round(turn / (Math.PI * 2)) * Math.PI * 2), (next.mid[1] - d.mid[1]) / tall * 1.6) } else { v.pan(next.mid[0] - d.mid[0], next.mid[1] - d.mid[1]); v.zoomBy(next.pinch / d.pinch, next.mid[0], next.mid[1]) }
      Object.assign(d, next); return
    }
    if (!d.moved && Math.hypot(x - at.x, y - at.y) < (event.pointerType === 'mouse' ? 5 : 10)) return
    d.moved = true
    if (d.turning && v.pilot.deep) v.swing((x - at.x) / tall * 2.6, (y - at.y) / tall * 1.6); else v.pan(x - at.x, y - at.y)
    at.x = x; at.y = y
  }
  function up(event: PointerEvent<HTMLCanvasElement>) {
    const had = pointers.current.delete(event.pointerId)
    if (!pointers.current.size) view.current?.pilot.release()
    if (had && !drag.current.moved && !pointers.current.size && view.current) onTap?.(...view.current.unproject(event.nativeEvent.offsetX, event.nativeEvent.offsetY), view.current)
    if (pointers.current.size === 1) drag.current = { ...drag.current, moved: true }
  }
  return <div className={'df-picture' + (className ? ' ' + className : '')} data-ready={ready || undefined}>
    <canvas key={quality + ':' + side + ':' + numberOf(session) + looks} ref={canvas} className="df-canvas" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={event => { pointers.current.delete(event.pointerId) }} />
    {children}
  </div>
}
