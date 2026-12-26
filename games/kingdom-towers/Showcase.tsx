import { type RefObject, useEffect, useRef, useState } from 'react'
import { BOSSES } from '../../src/web/minigames/hero-towers/bosses'
import type { Reward } from '../../src/web/minigames/hero-towers/rewards'
import { picture } from '../../src/web/minigames/kingdom-towers/picture'
import { type BossShow, Showroom } from '../../src/web/minigames/kingdom-towers/showroom/showroom'
import type { BossPreviewProps } from '../hero-towers/edition'

/** Seconds the showroom stays up after the last page that used it was closed. */
const LINGERS = 25
let kept: { room: Showroom; canvas: HTMLCanvasElement } | null = null, farewell = 0
/** The showroom is built once and lent to whichever page wants to show something. */
function lend() {
  clearTimeout(farewell); if (kept) return kept
  const canvas = document.createElement('canvas'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches; canvas.className = 'kt-surface'
  return kept = { canvas, room: new Showroom(canvas, { quality: Math.min(2, picture()) as 0 | 1 | 2, calm }) }
}
function giveBack() { if (!kept) return; kept.canvas.remove(); delete kept.canvas.dataset.live; farewell = window.setTimeout(() => { kept?.room.dispose(); kept = null }, LINGERS * 1000) }

/** Puts the showroom into an element of the page and lets the player walk around what is shown there. */
function useRoom(host: RefObject<HTMLElement | null>, paused: boolean) {
  const [room, setRoom] = useState<Showroom | null>(null), [failed, setFailed] = useState(false), halted = useRef(paused); halted.current = paused
  useEffect(() => {
    const frame = host.current!; let lent: ReturnType<typeof lend>
    try { lent = lend() } catch (error) { console.warn('Nothing can be shown here:', error); setFailed(true); return }
    const { room, canvas } = lent, touches = new Map<number, { x: number; y: number }>(); let request = 0, last = 0, ready = 0, seen = false; frame.prepend(canvas); setRoom(room)
    const size = () => { const { clientWidth: w, clientHeight: h } = frame; seen = w > 0 && h > 0; if (seen) room.resize(w, h) }
    const loop = (now: number) => {
      request = requestAnimationFrame(loop); if (!seen) { last = 0; return }
      const passed = last ? Math.min(.06, (now - last) / 1000) : 0; last = now; room.frame(ready < 3 || halted.current ? 0 : passed)
      if (ready < 3) { ready = room.view.stage.scene.isReady() ? ready + 1 : 0; if (ready === 3) canvas.dataset.live = 'true' }
    }
    const down = (e: PointerEvent) => { canvas.setPointerCapture(e.pointerId); touches.set(e.pointerId, { x: e.clientX, y: e.clientY }) }, up = (e: PointerEvent) => { touches.delete(e.pointerId) }
    const move = (e: PointerEvent) => {
      const before = touches.get(e.pointerId); if (!before) return; const other = [...touches].find(([id]) => id !== e.pointerId)?.[1]
      if (other) { const gap = (x: number, y: number) => Math.max(5, Math.hypot(other.x - x, other.y - y)); room.eye.zoomBy(gap(e.clientX, e.clientY) / gap(before.x, before.y)) } else room.eye.turn(e.clientX - before.x, e.clientY - before.y)
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
    }
    const wheel = (e: WheelEvent) => { e.preventDefault(); room.eye.zoomBy(Math.exp(-e.deltaY * .001)) }, reset = () => room.eye.rest(), watch = new ResizeObserver(size)
    watch.observe(frame); size(); request = requestAnimationFrame(loop)
    canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); canvas.addEventListener('lostpointercapture', up); canvas.addEventListener('wheel', wheel, { passive: false }); canvas.addEventListener('dblclick', reset)
    return () => {
      cancelAnimationFrame(request); watch.disconnect(); giveBack()
      canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move); canvas.removeEventListener('lostpointercapture', up); canvas.removeEventListener('wheel', wheel); canvas.removeEventListener('dblclick', reset)
    }
  }, [host])
  return { room, failed }
}
const Sorry = ({ zh }: { zh: boolean }) => <span className="kt-sorry">{zh ? '设备暂不支持 3D 预览' : '3D preview unavailable'}</span>

/** The codex: the boss marches round a clearing, fights the soldiers in his way, really casts his spells and really changes his shape. */
export function BossPreview({ kind, phase, action, paused, overhead, locale, onPhase }: BossPreviewProps) {
  const host = useRef<HTMLDivElement>(null), show = useRef<BossShow | null>(null), told = useRef(onPhase); told.current = onPhase
  const { room, failed } = useRoom(host, paused)
  useEffect(() => { if (!room) return; const boss = show.current = room.boss(kind); boss.onPhase = p => told.current?.(p); return () => { show.current = null } }, [room, kind])
  useEffect(() => { show.current?.set(phase, action) }, [room, kind, phase, action])
  useEffect(() => { if (room) room.eye.rest(-.38, overhead ? 1.02 : .16) }, [room, kind, overhead])
  return <div className="kt-room" ref={host} role="img" aria-label={BOSSES[kind].name[locale]}>{failed && <Sorry zh={locale === 'zh'}/>}</div>
}

/** The fitting room: heroes and towers fight in what they try on. */
export function RewardPreview({ item, zh }: { item: Reward; zh: boolean }) {
  const host = useRef<HTMLDivElement>(null), [plain, setPlain] = useState(false), { room, failed } = useRoom(host, false), armed = !!(item.hero || item.tower), worn = armed || item.kind === 'castle'
  useEffect(() => { room?.reward(item, plain) }, [room, item, plain])
  return <div className="reward-stage">
    <div className="kt-room" ref={host} role="img" aria-label={item.name[zh ? 'zh' : 'en']}>{failed && <Sorry zh={zh}/>}</div>
    {!failed && <span className="reward-drag">{zh ? '拖动旋转' : 'Drag to rotate'}</span>}
    {worn && !failed && <div className="reward-controls">
      <div className="reward-compare"><button type="button" aria-pressed={plain} onClick={() => setPlain(!plain)}>{plain ? (zh ? '查看皮肤' : 'Show skin') : (zh ? '对比原装' : 'Compare original')}</button></div>
      {armed && <div className="reward-demo">
        <button type="button" onClick={() => room?.act('attack')}>{zh ? '攻击' : 'Attack'}</button>
        <button type="button" onClick={() => room?.act('cast')}>{zh ? '施法' : 'Cast'}</button>
      </div>}
    </div>}
  </div>
}
