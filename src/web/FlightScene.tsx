import { forwardRef, memo, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react'
import {
  createFlightState,
  FLIGHT_HEIGHT,
  FLIGHT_WIDTH,
  type FlightConfig,
  type FlightState,
} from '../shared/flight'
import type { Locale, Position } from '../shared/types'
import { flightFrame, paintFlightFloor, paintFlightObjects, type FlightFrame } from './flightArt'
import { createFlightBackdrop } from './flightBackdrop'
import type { createFlight3D } from './flight3d'
import './flight-scene.css'

export type FlightSceneHandle = {
  draw(state: FlightState): void
  worldScale(): number
  worldPoint(clientX: number, clientY: number): Position | undefined
}
type Props = { config: FlightConfig; locale: Locale; view: '2d' | '3d'; onFallback: () => void }

export const FlightScene = memo(
  forwardRef<FlightSceneHandle, Props>(function FlightScene({ config, locale, view, onFallback }, ref) {
    const surface = useRef<HTMLDivElement>(null)
    const floor = useRef<HTMLCanvasElement>(null)
    const objects = useRef<HTMLCanvasElement>(null)
    const latest = useRef<FlightState | undefined>(undefined)
    const frame = useRef<FlightFrame | undefined>(undefined)
    const paint = useRef<(() => void) | undefined>(undefined)
    const [spatialConfig, setSpatialConfig] = useState<FlightConfig>()

    useImperativeHandle(
      ref,
      () => ({
        draw(state) {
          latest.current = state
          paint.current?.()
        },
        worldScale() {
          const f = frame.current,
            element = surface.current
          return f && element ? (f.scale * element.getBoundingClientRect().width) / f.width : 1
        },
        worldPoint(clientX, clientY) {
          const f = frame.current,
            bounds = surface.current?.getBoundingClientRect()
          if (!f || !bounds?.width || !bounds.height) return
          const x = (((clientX - bounds.left) * f.width) / bounds.width - f.x) / f.scale
          const y = (((clientY - bounds.top) * f.height) / bounds.height - f.y) / f.scale
          if (x >= 0 && x <= FLIGHT_WIDTH && y >= 0 && y <= FLIGHT_HEIGHT) return { x, y }
        },
      }),
      [],
    )

    useLayoutEffect(() => {
      const host = surface.current!,
        base = floor.current!,
        top = objects.current!
      const basePen = base.getContext('2d', { alpha: false }),
        topPen = top.getContext('2d')
      if (!basePen || !topPen) return
      const initial = createFlightState(config)
      const tile = createFlightBackdrop(config)
      const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
      const meshCanvas = view === '3d' ? document.createElement('canvas') : undefined
      let renderer: ReturnType<typeof createFlight3D> | undefined
      let active = true,
        failed = false

      function draw() {
        const f = frame.current
        if (!active || !f) return
        const state = latest.current?.config === config ? latest.current : initial
        paintFlightFloor(basePen!, f, tile, state, motion.matches)
        if (renderer && !failed) {
          try {
            renderer.paint(state, motion.matches)
          } catch {
            fallback()
          }
        }
        paintFlightObjects(topPen!, f, state, Boolean(renderer && !failed), motion.matches)
      }
      function fallback() {
        if (!active || failed) return
        failed = true
        if (meshCanvas) meshCanvas.hidden = true
        setSpatialConfig(undefined)
        onFallback()
        draw()
      }
      function resize() {
        const width = Math.max(host.clientWidth, 1),
          height = Math.max(host.clientHeight, 1)
        const ratio = Math.min(window.devicePixelRatio || 1, 2)
        const f = flightFrame(width, height, ratio)
        frame.current = f
        for (const canvas of [base, top]) {
          const w = Math.round(width * ratio),
            h = Math.round(height * ratio)
          if (canvas.width !== w) canvas.width = w
          if (canvas.height !== h) canvas.height = h
        }
        if (meshCanvas) {
          const w = f.scale * FLIGHT_WIDTH,
            h = f.scale * FLIGHT_HEIGHT
          Object.assign(meshCanvas.style, { left: f.x + 'px', top: f.y + 'px', width: w + 'px', height: h + 'px' })
          if (renderer && !failed) {
            try {
              renderer.resize(w, h, ratio)
            } catch {
              fallback()
            }
          }
        }
        draw()
      }
      if (meshCanvas) {
        meshCanvas.className = 'flight-meshes'
        meshCanvas.setAttribute('data-testid', 'flight-3d-canvas')
        host.insertBefore(meshCanvas, top)
        meshCanvas.addEventListener('webglcontextlost', fallback)
        void import('./flight3d')
          .then(({ createFlight3D }) => {
            if (!active) return
            renderer = createFlight3D(meshCanvas, config.variant === 'plane-fight-arcade' ? 'orbit' : config.setting)
            resize()
            if (!failed) setSpatialConfig(config)
          })
          .catch(fallback)
      }
      paint.current = draw
      const observer = new ResizeObserver(resize)
      observer.observe(host)
      motion.addEventListener('change', draw)
      resize()
      return () => {
        active = false
        observer.disconnect()
        motion.removeEventListener('change', draw)
        meshCanvas?.removeEventListener('webglcontextlost', fallback)
        renderer?.dispose()
        meshCanvas?.remove()
        frame.current = undefined
        paint.current = undefined
        setSpatialConfig(undefined)
      }
    }, [config, view, onFallback])

    return (
      <div
        ref={surface}
        className="flight-scene"
        role="img"
        data-testid="flight-scene"
        aria-label={locale === 'zh' ? '芽芽的飞行战场' : 'Sprout’s flight sector'}
        data-view={view === '3d' && spatialConfig === config ? '3d' : '2d'}
      >
        <canvas ref={floor} aria-hidden="true" />
        <canvas ref={objects} aria-hidden="true" />
      </div>
    )
  }),
)
