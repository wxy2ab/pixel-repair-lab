import { useEffect, useRef, useState } from 'react'
import { STAGES } from '../../src/web/minigames/firefly-glen/works'
import { plotById } from '../../src/web/minigames/firefly-glen/world'
import { ends } from './Shell'
import { CHAPTERS } from '../../src/web/minigames/firefly-glen/chapters'
import { createGlen, step } from '../../src/web/minigames/firefly-glen/glen'
import type { Locale } from '../../src/web/minigames/firefly-glen/words'
import { guessQuality, openStage, type Stage } from '../../src/web/minigames/firefly-glen/view/stage'
import type { Shapes } from '../../src/web/minigames/firefly-glen/view/kit'
import type { Finish } from '../../src/web/minigames/firefly-glen/save'
import shapes from '../../src/web/minigames/firefly-glen/sculpts.generated.json'

/** The cover is a separate, short evening. Never advance a player's save to paint it. */
export function Dusk({ calm, finish, locale, still, page }: { calm: boolean; finish: Finish; locale: Locale; still: boolean; page?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null), live = useRef<Stage | null>(null), held = useRef(still)
  const [progress, set] = useState(0)
  useEffect(() => { held.current = still }, [still])
  useEffect(() => {
    const node = canvas.current!, guess = guessQuality()
    let disposed = false, raf = 0, last = 0, elapsed = 0
    const preview = page !== undefined
    const town = createGlen(preview ? { ...CHAPTERS[ends[page] - 1].setup, hour: [14,15,11,14,17,18][page], season: [3,0,1,2,1,3][page], plan: [] }
      : { ...CHAPTERS[11].setup, season: 0, day: 1, hour: 17, gate: false, guests: undefined, plan: [] })
    for (let i = 0; i < (calm ? 126 : 68); i++) step(town)
    town.events = []
    set(0)
    const scene = openStage(node, town, shapes as unknown as Shapes, preview ? import('../../src/web/minigames/firefly-glen/isles.generated.json').then(m=>m.default as unknown as Shapes) : Promise.resolve({} as Shapes), {
      quality: finish === 'auto' ? guess.quality : finish, soft: guess.soft, calm,
      stopped: () => disposed, progress: n => { if (!disposed) set(Math.min(.98, n)) }
    })
    function size() {
      const stage = live.current
      if (!stage) return
      const w = node.clientWidth, h = node.clientHeight, wide = w > h * 1.05
      stage.resize(w, h, { left: 0, right: 0, top: 0, bottom: 0 })
      if (preview) {
        const p = plotById.get(STAGES[page].main)
        stage.returnTo({ x:p?.x ?? 0,y:4,z:p?.z ?? -6,d:54,tilt:34,az:-14 },true)
        return
      }
      stage.returnTo({ x: wide ? -12 : -4, y: 2.8, z: wide ? -4 : -6, d: wide ? 48 : 52, tilt: 25, az: -9 }, true)
    }
    void scene.then(s => {
      if (!s || disposed) { s?.dispose(); return }
      live.current = s; size(); window.addEventListener('resize', size)
      let minute = 0
      const frame = (now: number) => {
        if (disposed) return
        raf = requestAnimationFrame(frame)
        if (document.hidden || now - last < (guess.soft ? 150 : calm ? 80 : 33)) return
        const dt = Math.min(.24, (now - last) / 1000); last = now
        if (!held.current && !calm) {
          elapsed += dt
          const target = Math.min(68, Math.floor(elapsed * 5.5))
          while (minute < target) { s.before(town); step(town); minute++; town.events.length = 0 }
          s.turn(Math.cos(elapsed * .083) * dt * .68, 0)
        }
        s.frame(town, dt, 0, true)
      }
      frame(performance.now()); set(1)
    }).catch(() => { if (!disposed) set(-1) })
    return () => { disposed = true; window.removeEventListener('resize', size); cancelAnimationFrame(raf); live.current?.dispose(); live.current = null }
  }, [calm, finish, page])
  return <>
    <canvas aria-hidden className="wind-valley" ref={canvas} key={finish + Number(calm)} data-ready={progress === 1}
      onPointerMove={e => { if (!calm) live.current?.trail(e.clientX, e.clientY) }} />
    {progress !== 1 && <span className="wind-progress" role="status">{progress < 0
      ? locale === 'zh' ? '无法绘制山谷。请开启硬件加速并重试。' : 'WebGL unavailable. Enable hardware acceleration and retry.'
      : (locale === 'zh' ? '窗前点灯' : 'Lighting the windows') + ' · ' + Math.round(100 * progress) + '%'}</span>}
  </>
}
