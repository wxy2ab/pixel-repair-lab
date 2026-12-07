import { forwardRef, memo, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react'
import type { SurvivalConfig, SurvivalState } from '../shared/survival'
import type { Locale, Position } from '../shared/types'
import { preloadPixelEffects } from './pixelEffectSprites'
import type { BoardView } from './boardViewPreference'
import { createSurvivalPainter, drawSpatialEffects, survivalGroundPoint, survivalRadar, type SurvivalView } from './survivalSceneArt'
import type { createSurvival3D } from './survival3d'
import './survival-scene.css'

export type SurvivalSceneHandle = {
  draw: (state: SurvivalState) => void
  worldPoint: (clientX: number, clientY: number) => Position | undefined
  showPlacement: (position?: Position) => void
}
type Props = { config: SurvivalConfig; locale: Locale; view: BoardView; onFallback: () => void }

const robotAtlasUrl = new URL('./station3d/arena-robot-states.webp', import.meta.url).href
const deckUrl = new URL('./assets/survival/maintenance-deck.webp', import.meta.url).href

export const SurvivalScene = memo(forwardRef<SurvivalSceneHandle, Props>(function SurvivalScene({ config, locale, view, onFallback }, ref) {
  const surface = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [ready, setReady] = useState<SurvivalConfig>()
  const fallback = useRef(onFallback)
  useLayoutEffect(() => { fallback.current = onFallback }, [onFallback])
  const latest = useRef<SurvivalState | undefined>(undefined)
  const cameraView = useRef<SurvivalView>(undefined)
  const paint = useRef<(() => void) | undefined>(undefined)
  const marker = useRef<HTMLSpanElement>(null)
  const site = useRef<Position>(undefined)
  function positionMarker() {
    const node = marker.current, frame = cameraView.current, point = site.current
    if (!node) return
    node.hidden = !frame || !point
    if (!frame || !point) return
    node.style.left = (point.x - frame.x) * frame.scale + 'px'
    node.style.top = (point.y - frame.y) * frame.verticalScale + 'px'
  }
  useImperativeHandle(ref, () => ({
    draw(state) {
      latest.current = state
      paint.current?.()
    },
    worldPoint(clientX, clientY) {
      const frame = cameraView.current, box = surface.current?.getBoundingClientRect()
      if (!frame || !box?.width || !box.height) return
      return survivalGroundPoint(config, frame, {
        x: (clientX - box.left) * frame.width * frame.scale / box.width,
        y: (clientY - box.top) * frame.height * frame.verticalScale / box.height,
      })
    },
    showPlacement(position) {
      site.current = position
      positionMarker()
    },
  }), [config])

  useLayoutEffect(() => {
    const area = surface.current!, overlay = canvas.current!
    const pen = overlay.getContext('2d')
    if (!pen) return
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    preloadPixelEffects('impact', 'spark', 'pickup')
    const atlas = new Image()
    const deck = new Image()
    const render = createSurvivalPainter(pen, config, atlas, deck, locale)
    let spatial: ReturnType<typeof createSurvival3D> | undefined
    let active = true
    let failed = false
    const webgl = view === '3d' ? document.createElement('canvas') : undefined
    if (webgl) {
      webgl.dataset.testid = 'survival-3d-canvas'
      webgl.setAttribute('aria-hidden','true')
      area.insertBefore(webgl,overlay)
    }
    let width = 1, height = 1, ratio = 1
    function unavailable() {
      if (!active || failed) return
      failed = true
      setReady(undefined)
      draw()
      fallback.current?.()
    }
    function lost(event: Event) { event.preventDefault(); unavailable() }
    function draw() {
      if (!active) return
      pen!.setTransform(ratio,0,0,ratio,0,0)
      const state = latest.current
      if (spatial && !failed) {
        try {
          const camera = spatial.paint(state,motion.matches)
          cameraView.current = camera
          pen!.clearRect(0,0,width,height)
          if (state) drawSpatialEffects(pen!,state,camera,motion.matches)
          survivalRadar(pen!,config,state,camera,width,height,locale)
        } catch { unavailable() }
      } else cameraView.current = render(state,width,height,motion.matches)
      if (site.current) positionMarker()
    }
    function resize() {
      width = Math.max(1, area.clientWidth)
      height = Math.max(1, area.clientHeight)
      ratio = Math.min(2, window.devicePixelRatio || 1)
      overlay.width = Math.round(width * ratio)
      overlay.height = Math.round(height * ratio)
      spatial?.resize(width,height,ratio)
      draw()
    }
    paint.current = draw
    atlas.onload = draw
    deck.onload = () => { spatial?.texture(); draw() }
    atlas.src = robotAtlasUrl
    deck.src = deckUrl
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(area)
    motion.addEventListener('change',draw)
    if (webgl) {
      webgl.addEventListener('webglcontextlost',lost)
      void import('./survival3d').then(({createSurvival3D}) => {
        if (!active || failed) return
        spatial = createSurvival3D(webgl,config,deck)
        resize()
        if (!failed) setReady(config)
      }).catch(unavailable)
    }
    return () => {
      active = false
      cameraView.current = undefined
      paint.current = undefined
      setReady(undefined)
      atlas.onload = null
      deck.onload = null
      observer.disconnect()
      motion.removeEventListener('change',draw)
      webgl?.removeEventListener('webglcontextlost',lost)
      spatial?.dispose()
      webgl?.remove()
    }
  }, [config,view,locale])

  return <div ref={surface} className="survival-scene" data-testid="survival-scene" role="img"
    data-view={view === '3d' && ready === config ? '3d' : '2d'}
    aria-label={locale === 'zh' ? '生存战场。小地图绿点是芽芽，绿方块是友军塔，红色炮台图标是可攻击全图的敌炮。三角是远程敌机，红圈是超级哨兵，菱形是任务信标。'
      : 'Survival field. The minimap shows Sprout as a green dot, friendly turrets as green squares and map-wide enemy artillery as red gun icons. Triangles mark ranged drones, red rings mark sentinels and diamonds mark beacons.'}>
    <canvas aria-hidden="true" ref={canvas} />
    <span ref={marker} className="survival-placement-marker" hidden aria-hidden="true"><i /></span>
  </div>
}))
