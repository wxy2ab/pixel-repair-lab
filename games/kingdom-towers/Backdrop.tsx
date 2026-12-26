import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { cardless } from '../../src/web/minigames/interstellar-defense/quality'
import { listen, picture } from '../../src/web/minigames/kingdom-towers/picture'
import { Title } from '../../src/web/minigames/kingdom-towers/title/title'
import type { Page } from '../hero-towers/edition'
import still from './art/still.webp'
import tall from './art/still-tall.webp'

/** Seconds of stuttering at the lowest resolution after which the picture stands still again. */
const PATIENCE = 4

/** The title page shows a battle that is really being fought. A still of it fills the page until the first frame is ready, and stays
 *  where motion is not wanted or the machine cannot keep up. On all other pages the battle halts behind them. */
export function Backdrop({ page }: { page: Page }) {
  const canvas = useRef<HTMLCanvasElement>(null), running = useRef(false), [live, setLive] = useState(false), quality = useSyncExternalStore(listen, picture)
  running.current = page === 'home'
  useEffect(() => {
    const surface = canvas.current!, frameOf = surface.parentElement!; if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let title: Title | null = null, request = 0, last = 0, ready = 0, late = 0
    const stop = () => { cancelAnimationFrame(request); title?.dispose(); title = null }; setLive(false)
    const size = () => { if (!title) return; title.resize(frameOf.clientWidth, frameOf.clientHeight); if (!running.current && ready > 2) title.frame(0) }
    const loop = (now: number) => {
      request = requestAnimationFrame(loop); if (!title) return
      if (ready < 3) { title.frame(0); ready = title.view.stage.scene.isReady() ? ready + 1 : 0; if (ready === 3) setLive(true); last = now; return }
      if (!running.current) { last = 0; return }
      const passed = last ? (now - last) / 1000 : 0; last = now; title.frame(Math.min(.05, passed))
      // A picture that only jerks along is worse than one that stands still.
      if (passed < 1) late = title.view.state.down >= 3 && passed > .055 ? late + passed : Math.max(0, late - passed); if (late > PATIENCE) { setLive(false); cancelAnimationFrame(request); setTimeout(stop, 1200) }
    }
    const start = setTimeout(() => {
      try { if (cardless()) return; title = new Title(surface, { quality }); size(); request = requestAnimationFrame(loop) }
      catch (error) { console.warn('The title stays a still picture:', error); stop() }
    }, 250)
    const point = (e: PointerEvent) => title?.point(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1), watch = new ResizeObserver(size)
    watch.observe(frameOf); addEventListener('pointermove', point, { passive: true })
    return () => { clearTimeout(start); watch.disconnect(); removeEventListener('pointermove', point); stop() }
  }, [quality])
  return <div className="painting" aria-hidden="true" data-live={live || undefined}>
    <picture><source media="(max-aspect-ratio: 4/5)" srcSet={tall}/><img src={still} alt="" draggable="false"/></picture><canvas key={quality} ref={canvas}/>
  </div>
}
