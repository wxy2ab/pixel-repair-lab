import { useLayoutEffect, useRef, type PointerEvent, type RefObject } from 'react'
import type { Position } from '../shared/types'
import type { SurvivalSceneHandle } from './SurvivalScene'

export function SurvivalPlacementSurface({ scene, selected, onSelect, onDeploy }: {
  scene: RefObject<SurvivalSceneHandle | null>; selected?: Position
  onSelect: (site: Position) => void; onDeploy: (site: Position) => void
}) {
  const surface = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: number; previous?: Position }>(undefined)

  function cancel() {
    const active = drag.current
    if (!active) return
    drag.current = undefined
    scene.current?.showPlacement(active.previous)
    if (surface.current?.hasPointerCapture(active.id)) surface.current.releasePointerCapture(active.id)
  }
  useLayoutEffect(() => {
    function hide() { if (document.hidden) cancel() }
    window.addEventListener('blur', cancel)
    window.addEventListener('resize', cancel)
    document.addEventListener('visibilitychange', hide)
    return () => {
      window.removeEventListener('blur', cancel)
      window.removeEventListener('resize', cancel)
      document.removeEventListener('visibilitychange', hide)
      cancel()
      scene.current?.showPlacement()
    }
  }, [scene])

  function begin(e: PointerEvent<HTMLDivElement>) {
    e.stopPropagation()
    if (drag.current || !e.isPrimary || e.button !== 0) return
    const point = scene.current?.worldPoint(e.clientX, e.clientY)
    if (!point) return
    e.preventDefault()
    drag.current = { id: e.pointerId, previous: selected }
    e.currentTarget.setPointerCapture(e.pointerId)
    scene.current?.showPlacement(point)
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    if (drag.current?.id !== e.pointerId) return
    scene.current?.showPlacement(scene.current.worldPoint(e.clientX, e.clientY))
  }
  function finish(e: PointerEvent<HTMLDivElement>) {
    if (drag.current?.id !== e.pointerId) return
    const point = scene.current?.worldPoint(e.clientX, e.clientY)
    if (!point) { cancel(); return }
    drag.current = undefined
    scene.current?.showPlacement(point)
    if (e.pointerType === 'mouse') onDeploy(point)
    else onSelect(point)
  }
  return <div ref={surface} className="survival-placement-surface" aria-hidden="true"
    onPointerDown={begin} onPointerMove={move} onPointerUp={finish}
    onPointerCancel={e => { if (drag.current?.id === e.pointerId) cancel() }}
    onLostPointerCapture={e => { if (drag.current?.id === e.pointerId) cancel() }}
    onContextMenu={e => e.preventDefault()} />
}
