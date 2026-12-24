// Fingers and the mouse on the picture: moving, zooming and turning the view, sweeping, drawing and tapping.
// Bubbles lie over the picture. A finger that lands on one still moves the view; only a tap belongs to the bubble.
import type { Stage } from './view/stage'

/** What one finger does when it moves: move the view, gather fireflies or draw a breeze. */
export type Grip = 'look' | 'sweep' | 'draw'
export type Calls = { stage(): Stage | null; grip(x: number, y: number): Grip; tap(x: number, y: number, touch: boolean): void; hover(x: number, y: number): void; leave(): void; sweep(x0: number, y0: number, x1: number, y1: number, touch: boolean): void; draw(x0: number, y0: number, x1: number, y1: number, done: boolean): void; grab(): void }
type Point = { x: number; y: number; x0: number; y0: number }

export class Hands {
  private readonly points = new Map<number, Point>(); private moved = false; private turning = false; private grip: Grip = 'look'; private touch = false; private trail: { x: number; y: number; t: number }[] = []; private pair: 'tilt' | 'free' | '' = ''; private readonly off: (() => void)[] = []
  /** The gesture began on a bubble; after a drag the bubble must not take it for a tap. */
  private onMark = false; private swallow = false; private box = { at: -1e9, r: new DOMRect(), turned: false }
  constructor(private readonly node: HTMLElement, private readonly calls: Calls) {
    const on = <K extends keyof HTMLElementEventMap>(name: K, f: (e: HTMLElementEventMap[K]) => void, options?: AddEventListenerOptions) => { node.addEventListener(name, f, options); this.off.push(() => node.removeEventListener(name, f, options)) }
    on('pointerdown', e => this.down(e)); on('pointermove', e => this.move(e)); on('pointerup', e => this.up(e, false)); on('pointercancel', e => this.up(e, true)); on('pointerleave', e => { if (e.pointerType === 'mouse' && !this.points.size) calls.leave() })
    on('contextmenu', e => e.preventDefault()); on('wheel', e => { e.preventDefault(); const at = this.at(e); calls.grab(); calls.stage()?.zoom(Math.exp(Math.max(-120, Math.min(120, e.deltaY * (e.deltaMode === 1 ? 28 : 1))) * (e.ctrlKey ? .01 : .0016)), at.x, at.y) }, { passive: false })
    on('click', e => { if (this.swallow) { this.swallow = false; e.stopPropagation(); e.preventDefault() } }, { capture: true })
  }
  /** Where on the picture something happened; the frame is measured again now and then. */
  private at(e: MouseEvent) { const now = performance.now(); if (now - this.box.at > 400) this.box = { at: now, ...frameOf(this.node) }; return spotIn(this.node, this.box, e.clientX, e.clientY) }
  get busy() { return this.points.size > 0 }
  private down(e: PointerEvent) {
    if (!this.calls.stage()) return; const mark = !!(e.target as Element).closest?.('button'), { x, y } = this.at(e); if (!mark) this.hold(e)
    this.touch = e.pointerType !== 'mouse'; this.points.set(e.pointerId, { x, y, x0: x, y0: y })
    if (this.points.size === 1) { this.moved = this.swallow = false; this.onMark = mark; this.turning = !this.touch && (e.button === 2 || e.button === 1 || e.shiftKey); this.grip = this.calls.grip(x, y); this.trail = []; if (this.grip === 'draw' && !this.turning) this.calls.draw(x, y, x, y, false) }
    else { if (this.grip === 'draw') this.calls.leave(); this.grip = 'look'; this.moved = true; this.pair = ''; for (const p of this.points.values()) { p.x0 = p.x; p.y0 = p.y } }
  }
  private hold(e: PointerEvent) { try { this.node.setPointerCapture(e.pointerId) } catch { /* The finger has already gone. */ } }
  private move(e: PointerEvent) {
    const p = this.points.get(e.pointerId), stage = this.calls.stage(); if (!stage) return; const { x, y } = this.at(e)
    if (!p) { if (e.pointerType === 'mouse' && !(e.target as Element).closest?.('button')) this.calls.hover(x, y); return }
    if (this.points.size > 1) {
      const [a, b] = [...this.points.values()], cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2, d = Math.hypot(a.x - b.x, a.y - b.y), turn = Math.atan2(b.y - a.y, b.x - a.x); p.x = x; p.y = y; if (p !== a && p !== b) return
      const nx = (a.x + b.x) / 2, ny = (a.y + b.y) / 2, nd = Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)); let da = (Math.atan2(b.y - a.y, b.x - a.x) - turn) * 180 / Math.PI; if (da > 180) da -= 360; if (da < -180) da += 360
      if (!this.pair) {
        const ay = a.y - a.y0, by = b.y - b.y0, ax = a.x - a.x0, bx = b.x - b.x0; if (Math.max(Math.abs(ay), Math.abs(by), Math.abs(ax), Math.abs(bx)) < 12) return
        // Two fingers gliding up or down side by side tip the view; everything else moves, zooms and turns it.
        this.pair = this.grip === 'look' && ay * by > 0 && Math.min(Math.abs(ay), Math.abs(by)) > 6 && Math.abs(ax) + Math.abs(bx) < Math.abs(ay + by) * .4 ? 'tilt' : 'free'; this.calls.grab()
      }
      if (this.pair === 'tilt') stage.turn(0, (ny - cy) * .24); else { stage.pan(nx - cx, ny - cy); stage.zoom(d / nd, nx, ny); stage.turn(da, 0) } return
    }
    const dx = x - p.x, dy = y - p.y; if (!this.moved) { if (Math.hypot(x - p.x0, y - p.y0) < (this.touch ? 9 : 4)) return; this.moved = true; if (this.onMark) this.hold(e); this.calls.grab() }
    if (this.turning) stage.turn(-dx * .3, dy * .22); else if (this.grip === 'sweep') this.calls.sweep(p.x, p.y, x, y, this.touch); else if (this.grip === 'draw') this.calls.draw(p.x0, p.y0, x, y, false); else { stage.pan(dx, dy); this.trail.push({ x, y, t: e.timeStamp }); if (this.trail.length > 8) this.trail.shift() }
    p.x = x; p.y = y
  }
  private up(e: PointerEvent, lost: boolean) {
    const p = this.points.get(e.pointerId), stage = this.calls.stage(); if (!p) return; this.points.delete(e.pointerId); if (!stage) return
    if (this.points.size) { stage.release(0, 0); return } if (this.onMark) { this.swallow = this.moved || lost; if (!this.moved) { this.pair = ''; this.turning = false; return } }
    if (this.grip === 'draw' && !this.turning && !lost) { if (this.moved && this.pair === '') this.calls.draw(p.x0, p.y0, p.x, p.y, true); else if (!this.moved) this.calls.tap(p.x0, p.y0, this.touch) } else if (!this.moved && !lost && !this.turning) this.calls.tap(p.x0, p.y0, this.touch)
    else { const from = this.trail.find(q => e.timeStamp - q.t < 90), to = this.trail[this.trail.length - 1], t = from && to ? (to.t - from.t) / 1000 : 0; if (t > .012 && this.grip === 'look' && !this.turning) stage.release((to.x - from!.x) / t, (to.y - from!.y) / t); else stage.release(0, 0) }
    this.pair = ''; this.turning = false
  }
  /** Near the edge a sweeping finger takes the view along. */
  tick(dt: number) {
    const stage = this.calls.stage(); if (!stage || this.points.size !== 1 || !this.moved || this.grip !== 'sweep' || this.turning) return
    const [p] = this.points.values(), { w, h } = stage.size, x = p.x < 34 ? 1 : p.x > w - 34 ? -1 : 0, y = p.y < 60 ? 1 : p.y > h - 90 ? -1 : 0; if (x || y) stage.pan(x * dt * 240, y * dt * 240, false)
  }
  dispose() { for (const f of this.off) f(); this.points.clear() }
}
type Frame = { r: DOMRect; turned: boolean }
function frameOf(node: HTMLElement): Frame { const r = node.getBoundingClientRect(), w = node.clientWidth, h = node.clientHeight; return { r, turned: Math.abs(r.width - h) < Math.abs(r.width - w) } }
/** From a point of the page to one of the picture, also when the whole game has been turned on its side. */
export const within = (node: HTMLElement, px: number, py: number) => spotIn(node, frameOf(node), px, py)
function spotIn(node: HTMLElement, { r, turned }: Frame, px: number, py: number): { x: number; y: number; on: boolean } {
  const w = node.clientWidth, h = node.clientHeight, x = turned ? (py - r.top) / r.height * w : (px - r.left) / r.width * w, y = turned ? (r.right - px) / r.width * h : (py - r.top) / r.height * h
  return { x, y, on: x >= 0 && y >= 0 && x <= w && y <= h }
}
