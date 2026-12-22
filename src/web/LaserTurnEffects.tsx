import { useLayoutEffect, useRef, type RefObject } from 'react'
import { flatCellStride } from './flatBoardGeometry'
import { createLaserTimeline, laserPulse, type LaserBurst, type LaserPath } from './laserFx'
import type { StationFrame } from './station3d/types'

type Pen = CanvasRenderingContext2D

function star(p: Pen, x: number, y: number, r: number) {
  const d = r * .2
  p.beginPath()
  p.moveTo(x - r, y); p.lineTo(x - d, y - d)
  p.lineTo(x, y - r); p.lineTo(x + d, y - d)
  p.lineTo(x + r, y); p.lineTo(x + d, y + d)
  p.lineTo(x, y + r); p.lineTo(x - d, y + d)
  p.fill()
}

function beam(p: Pen, path: LaserPath, seconds: number) {
  const { points } = path, pulse = laserPulse(seconds, path)
  p.beginPath()
  p.moveTo(points[0].x, points[0].y)
  for (let i = 1; i < points.length; i++) p.lineTo(points[i].x, points[i].y)
  p.strokeStyle = '#ff287b39'; p.lineWidth = .21; p.stroke()
  p.strokeStyle = '#ff4797ac'; p.lineWidth = .092; p.stroke()
  p.strokeStyle = '#ffdbf2'; p.lineWidth = .032; p.stroke()

  // One streak follows the whole reflected path, including when its head and tail straddle a mirror.
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i]
    const start = Math.max(a.distance, pulse - .78), end = Math.min(b.distance, pulse + .1)
    if (end <= start) continue
    const dx = Math.sign(b.x - a.x), dy = Math.sign(b.y - a.y)
    const x = a.x + (pulse - a.distance) * dx, y = a.y + (pulse - a.distance) * dy
    const light = p.createLinearGradient(x - dx * .78, y - dy * .78, x + dx * .1, y + dy * .1)
    light.addColorStop(0, '#ffafdf00'); light.addColorStop(.88, '#fff'); light.addColorStop(1, '#fff0')
    p.beginPath()
    p.moveTo(x + (start - pulse) * dx, y + (start - pulse) * dy)
    p.lineTo(x + (end - pulse) * dx, y + (end - pulse) * dy)
    p.strokeStyle = light; p.lineWidth = .086; p.stroke()
    if (pulse >= a.distance && pulse < b.distance) {
      p.fillStyle = '#fff'
      star(p, x, y, .097)
    }
  }

  for (const { x, y, distance } of points) {
    const flare = Math.max(0, 1 - Math.abs(pulse - distance) * 2)
    const r = (distance === path.length ? .18 : .26) + .13 * flare
    const glow = p.createRadialGradient(x, y, .01, x, y, r)
    glow.addColorStop(0, '#fff'); glow.addColorStop(.24, '#ff81c4cc'); glow.addColorStop(1, '#ff168000')
    p.fillStyle = glow; p.fillRect(x - r, y - r, r * 2, r * 2)
    p.fillStyle = '#fff'
    star(p, x, y, r * .57)
  }
}

function burst(p: Pen, { x, y, age, kind, color }: LaserBurst) {
  const fade = 1 - age, spread = 1 - fade * fade
  const hit = kind === 'hit', off = kind === 'off', mirror = kind === 'mirror'
  p.save()
  p.translate(x, y)
  p.strokeStyle = color
  // Start the ring around an occupied tile so the robot stays fully legible.
  const r = off ? .55 - .42 * spread : mirror || kind === 'door' ? .28 + .3 * spread : .59 + (hit ? .29 : .18) * spread
  p.beginPath()
  if (mirror) {
    const a = spread * 3
    p.arc(0, 0, r, a, a + 2.2)
    p.moveTo(-r * Math.cos(a), -r * Math.sin(a))
    p.arc(0, 0, r, a + Math.PI, a + Math.PI + 2.2)
  } else p.arc(0, 0, r, 0, 2 * Math.PI)
  p.globalAlpha = .18 * fade; p.lineWidth = .13 * fade; p.stroke()
  p.globalAlpha = Math.sqrt(fade); p.lineWidth = (hit ? .062 : .042) * fade; p.stroke()
  const count = hit ? 16 : 9
  for (let i = 0; i < count; i++) {
    const angle = (i + .5) * Math.PI * 2 / count + (mirror ? spread : 0)
    const radius = r + .06 + (i * 3 % 7) * .055 * (off ? fade : spread)
    const u = Math.cos(angle), v = Math.sin(angle)
    const tint = i % 3 ? color : '#fff8e5'
    if (hit || mirror || off) {
      p.strokeStyle = tint; p.lineWidth = .047 * Math.sqrt(fade)
      p.beginPath(); p.moveTo(radius * u, radius * v)
      const tip = radius + (hit ? .31 : .16) * fade
      p.lineTo(tip * u, tip * v); p.stroke()
    } else {
      p.fillStyle = tint
      star(p, radius * u, radius * v - .2 * spread, (.095 + .04 * Math.sin(i + age * 11)) * Math.sqrt(fade))
    }
  }
  p.restore()
}

export function LaserTurnEffects({ board, frame }: { board: RefObject<HTMLDivElement | null>; frame: StationFrame }) {
  const layer = useRef<HTMLCanvasElement>(null)
  const play = useRef<(frame: StationFrame) => void>(undefined)
  useLayoutEffect(() => {
    const canvas = layer.current!, p = canvas.getContext('2d')
    if (!p) return
    // A child's layout effect can run before React attaches the tilemap ref.
    const map = board.current ?? canvas.parentElement!
    const timeline = createLaserTimeline(Number(getComputedStyle(map).getPropertyValue('--grid-step-ms')))
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let current: StationFrame, visible = true, pending = 0
    const erase = () => {
      p.save(); p.resetTransform(); p.clearRect(0, 0, canvas.width, canvas.height); p.restore()
    }
    const draw = (now: number) => {
      erase()
      const { paths, bursts, seconds, moving } = timeline.sample(now)
      for (const path of paths) beam(p, path, seconds)
      for (const event of bursts) burst(p, event)
      pending = moving ? requestAnimationFrame(draw) : 0
    }
    const refresh = () => {
      cancelAnimationFrame(pending)
      if (!visible || reduced.matches || document.hidden || !map.clientWidth || !map.clientHeight) {
        timeline.clear()
        erase()
        return
      }
      const stride = flatCellStride(map), gap = parseFloat(stride.gap)
      const ratio = Math.min(devicePixelRatio, 2, 1920 / Math.max(map.clientWidth, map.clientHeight))
      const width = Math.round(map.clientWidth * ratio), height = Math.round(map.clientHeight * ratio)
      if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height }
      p.setTransform(stride.width * ratio, 0, 0, stride.height * ratio,
        (stride.width - gap) * ratio / 2, (stride.height - gap) * ratio / 2)
      p.lineCap = p.lineJoin = 'round'
      const now = performance.now()
      timeline.prepare(current, now)
      draw(now)
    }
    play.current = next => { current = next; refresh() }
    const bounds = new ResizeObserver(refresh)
    const viewport = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; refresh() })
    bounds.observe(map)
    viewport.observe(map)
    reduced.addEventListener('change', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      cancelAnimationFrame(pending)
      timeline.clear()
      bounds.disconnect()
      viewport.disconnect()
      reduced.removeEventListener('change', refresh)
      document.removeEventListener('visibilitychange', refresh)
      play.current = undefined
    }
  }, [board])
  useLayoutEffect(() => play.current?.(frame), [frame])
  return <canvas ref={layer} className="laser-turn-effects" width={1} height={1} aria-hidden="true"
    style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 0 }} />
}
