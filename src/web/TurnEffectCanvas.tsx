import { useLayoutEffect, useRef, type RefObject } from 'react'
import { flatCellStride } from './flatBoardGeometry'

type Timeline<Frame, Sample> = {
  prepare(frame: Frame, now: number): void
  sample(now: number): Sample
  clear(): void
}

export function TurnEffectCanvas<Frame, Sample extends { moving: boolean }>({ board, frame, create, paint, className }: {
  board: RefObject<HTMLDivElement | null>; frame: Frame; className: string
  create: (travelMs: number) => Timeline<Frame, Sample>
  paint: (p: CanvasRenderingContext2D, sample: Sample) => void
}) {
  const layer = useRef<HTMLCanvasElement>(null)
  const play = useRef<(frame: Frame) => void>(undefined)
  useLayoutEffect(() => {
    const canvas = layer.current!, p = canvas.getContext('2d')
    if (!p) return
    // A child's layout effect can run before React attaches the tilemap ref.
    const map = board.current ?? canvas.parentElement!
    const timeline = create(Number(getComputedStyle(map).getPropertyValue('--grid-step-ms')))
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let current: Frame, visible = true, pending = 0
    const erase = () => {
      p.save(); p.resetTransform(); p.clearRect(0, 0, canvas.width, canvas.height); p.restore()
    }
    const draw = (now: number) => {
      erase()
      const sample = timeline.sample(now)
      paint(p, sample)
      pending = sample.moving ? requestAnimationFrame(draw) : 0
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
        (stride.left + (stride.width - gap) / 2) * ratio, (stride.top + (stride.height - gap) / 2) * ratio)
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
  }, [board, create, paint])
  useLayoutEffect(() => play.current?.(frame), [frame])
  return <canvas ref={layer} className={className} width={1} height={1} aria-hidden="true"
    style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 0 }} />
}
