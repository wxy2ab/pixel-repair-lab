import { useLayoutEffect, useRef, type PointerEvent } from 'react'
import { RUNNER_TICK_MS, type RunnerInput } from '../shared/runner'
import { paintRunner, type RunnerPicture } from './runnerArt'

export function RunnerScene({ picture, playing, swipe, onAction, label }: {
  picture: RunnerPicture; playing: boolean; swipe: boolean; label: string
  onAction: (action: RunnerInput['action']) => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const animator = useRef<() => void>(undefined)
  const scene = useRef({ picture, playing, start: 0 })
  const pointer = useRef<{ id: number; x: number; y: number }>(undefined)

  useLayoutEffect(() => {
    const old = scene.current
    const start = old.picture.state !== picture.state || !old.playing ? performance.now() : old.start
    scene.current = { picture, playing, start }
    animator.current?.()
  }, [picture, playing])

  useLayoutEffect(() => {
    const surface = canvas.current!
    const p = surface.getContext('2d')
    if (!p) return
    let width = 1, height = 1, ratio = 1, frame = 0
    function paint() {
      cancelAnimationFrame(frame)
      const { picture, playing, start } = scene.current
      const smooth = playing && !picture.rays && picture.previous
      const amount = smooth ? Math.max(0, Math.min(1, (performance.now() - start) / RUNNER_TICK_MS)) : 1
      p!.setTransform(ratio, 0, 0, ratio, 0, 0)
      paintRunner(p!, width, height, picture, amount)
      if (amount < 1) frame = requestAnimationFrame(paint)
    }
    function resize() {
      const bounds = surface.getBoundingClientRect()
      width = Math.max(1, bounds.width)
      height = Math.max(1, bounds.height)
      ratio = Math.min(2, window.devicePixelRatio || 1)
      surface.width = Math.round(width * ratio)
      surface.height = Math.round(height * ratio)
      paint()
    }
    animator.current = paint
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(surface)
    return () => { animator.current = undefined; observer.disconnect(); cancelAnimationFrame(frame) }
  }, [])

  function down(event: PointerEvent<HTMLCanvasElement>) {
    if (!swipe || !event.isPrimary || event.button !== 0) return
    pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  function move(event: PointerEvent<HTMLCanvasElement>) {
    const anchor = pointer.current
    if (!anchor || !swipe || anchor.id !== event.pointerId) return
    const dx = event.clientX - anchor.x, dy = event.clientY - anchor.y
    if (Math.abs(dy) >= 17 && Math.abs(dy) > Math.abs(dx)) {
      pointer.current = undefined
      onAction(dy < 0 ? 'jump' : 'slide')
    }
  }
  return <canvas data-testid="runner-scene" ref={canvas} className="runner-scene" aria-label={label} role="img"
    data-swipe={swipe} onPointerDown={down} onPointerMove={move}
    onPointerUp={event => { move(event); pointer.current = undefined }}
    onPointerCancel={() => { pointer.current = undefined }} onLostPointerCapture={() => { pointer.current = undefined }} />
}
