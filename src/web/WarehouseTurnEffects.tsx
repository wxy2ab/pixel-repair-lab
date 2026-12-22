import { useLayoutEffect, useRef, type RefObject } from 'react'
import { flatCellStride } from './flatBoardGeometry'
import type { StationFrame } from './station3d/types'
import { warehouseDocked, warehouseTransition, type WarehouseCue } from './warehouseFx'

type Burst = { cue: WarehouseCue; start: number; duration: number; travel: number }

// Draw in cell units. Trails run along the two skids, leaving the crate mark and the robot visible.
function draw(p: CanvasRenderingContext2D, { cue, duration, travel }: Burst, age: number) {
  const { kind, color, x, y, from } = cue
  const t = age / duration, fade = 1 - t, spread = 1 - fade * fade
  const dx = from ? x - from.x : 0, dy = from ? y - from.y : 0
  p.translate(x, y)
  p.fillStyle = p.strokeStyle = color
  p.lineCap = 'round'
  if (kind === 'step') {
    p.translate(-dx * .84, .24 - dy * .84)
    p.globalAlpha = .45 * fade
    for (let i = -1; i <= 1; i++) {
      const r = (.046 + .035 * spread) * (i ? .8 : 1)
      p.beginPath(); p.arc(i * (.09 + .14 * spread), -.12 * spread + i * .035, r, 0, Math.PI * 2); p.fill()
    }
    return
  }
  if (kind === 'push' && from) {
    const s = Math.min(1, age / travel)
    const progress = s * s * (3 - 2 * s)
    p.rotate(Math.atan2(dy, dx))
    p.translate((progress - 1) * Math.hypot(dx, dy) - .24, 0)
    const streak = p.createLinearGradient(-.65, 0, 0, 0)
    streak.addColorStop(0, color + '00'); streak.addColorStop(.76, color); streak.addColorStop(1, '#fffbd9')
    p.strokeStyle = streak
    for (const side of [-1, 1]) {
      p.beginPath(); p.moveTo(-Math.min(.65, progress + .08), .3 * side); p.lineTo(0, .3 * side)
      p.globalAlpha = fade * .34; p.lineWidth = .105; p.stroke()
      p.globalAlpha = fade; p.lineWidth = .032; p.stroke()
      for (let i = 0; i < 4; i++) {
        const flight = (t * 1.8 + i * .25) % 1
        p.fillStyle = i % 2 ? color : '#fff6ad'
        p.globalAlpha = fade * (1 - flight)
        p.fillRect(-flight * .44, side * (.29 + flight * (.12 + .08 * i)), .054, .045)
      }
    }
    return
  }

  const parked = kind === 'park', portal = kind === 'portal'
  if (kind === 'impact') p.translate(-dx * .38, -dy * .38)
  p.globalAlpha = fade
  if (parked || portal) {
    // Keep the center clear for the delivery seal or the portal's terrain symbol.
    const tint = parked ? '#66ffcf' : color
    const halo = p.createRadialGradient(0, 0, .32, 0, 0, .76)
    halo.addColorStop(0, tint + '00'); halo.addColorStop(.38, tint + '84'); halo.addColorStop(1, tint + '00')
    p.fillStyle = halo; p.fillRect(-.76, -.76, 1.52, 1.52)
  }
  if (portal) {
    for (const side of [0, Math.PI]) {
      const angle = side + spread * 5
      p.beginPath(); p.arc(0, 0, .33 + .23 * spread, angle, angle + 2.4)
      p.lineWidth = .055 * fade; p.stroke()
    }
  }
  const count = parked ? 12 : 9
  for (let i = 0; i < count; i++) {
    const angle = (i + .5) * Math.PI * 2 / count + (portal ? spread * 3 : 0)
    const r = (parked ? .4 : portal ? .31 : .06) + (.26 + (i * 7 % 5) * .062) * spread
    const px = r * Math.cos(angle), py = r * Math.sin(angle)
    if (parked) {
      const size = (.075 + .046 * Math.sin(i + t * 12)) * Math.sqrt(fade)
      p.fillStyle = i % 2 ? '#8fffd9' : '#ffe285'
      p.beginPath()
      p.moveTo(px, py - size); p.lineTo(px + size * .46, py)
      p.lineTo(px, py + size); p.lineTo(px - size * .46, py); p.fill()
    } else {
      p.strokeStyle = i % 3 ? color : '#fff7de'
      p.lineWidth = .045 * Math.sqrt(fade)
      p.beginPath(); p.moveTo(px, py); p.lineTo(px * (1 + .46 * fade), py * (1 + .46 * fade)); p.stroke()
    }
  }
}

export function WarehouseTurnEffects({ board, frame }: { board: RefObject<HTMLDivElement | null>; frame: StationFrame }) {
  const layer = useRef<HTMLCanvasElement>(null)
  const previous = useRef(frame)
  const play = useRef<(before: StationFrame, next: StationFrame) => void>(undefined)
  useLayoutEffect(() => {
    const canvas = layer.current!, p = canvas.getContext('2d')
    if (!p) return
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let pending = 0, queue: Burst[] = []
    const clear = () => {
      cancelAnimationFrame(pending)
      pending = 0
      queue.length = 0
      p.clearRect(0, 0, canvas.width, canvas.height)
    }
    play.current = (before, next) => {
      const { clear: reset, cues } = warehouseTransition(before, next)
      if (reset) clear()
      if (queue.length) queue = queue.filter(({ cue }) => cue.kind !== 'park' || warehouseDocked(next, cue))
      const map = board.current
      if (!map || !cues.length || reduced.matches || document.hidden || !map.clientWidth || !map.clientHeight) return
      const now = performance.now(), travel = Number(getComputedStyle(map).getPropertyValue('--grid-step-ms'))
      for (const cue of cues) {
        const start = now + (cue.kind === 'park' && cue.from ? travel : 0)
        const duration = cue.kind === 'step' ? 260 : cue.kind === 'push' ? travel + 150 : cue.kind === 'park' ? 600 : 400
        queue.push({ cue, start, duration, travel })
      }
      queue = queue.slice(-16)
      if (pending) return
      const stride = flatCellStride(map), gap = parseFloat(stride.gap)
      const ratio = Math.min(devicePixelRatio, 2, 1920 / Math.max(map.clientWidth, map.clientHeight))
      const width = Math.round(map.clientWidth * ratio), height = Math.round(map.clientHeight * ratio)
      if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height }
      const tick = (time: number) => {
        p.clearRect(0, 0, width, height)
        queue = queue.filter(b => time < b.start + b.duration)
        for (const b of queue) if (time >= b.start) {
          p.save()
          p.setTransform(stride.width * ratio, 0, 0, stride.height * ratio,
            (stride.width - gap) * ratio / 2, (stride.height - gap) * ratio / 2)
          draw(p, b, time - b.start)
          p.restore()
        }
        pending = queue.length ? requestAnimationFrame(tick) : 0
      }
      pending = requestAnimationFrame(tick)
    }
    reduced.addEventListener('change', clear)
    document.addEventListener('visibilitychange', clear)
    return () => {
      clear()
      reduced.removeEventListener('change', clear)
      document.removeEventListener('visibilitychange', clear)
      play.current = undefined
    }
  }, [board])
  useLayoutEffect(() => {
    if (frame !== previous.current) play.current?.(previous.current, frame)
    previous.current = frame
  }, [frame])
  return <canvas ref={layer} className="warehouse-turn-effects" width={1} height={1} aria-hidden="true"
    style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 2 }} />
}
