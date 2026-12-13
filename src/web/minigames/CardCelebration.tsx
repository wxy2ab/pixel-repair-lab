import { useLayoutEffect, useRef, useState } from 'react'
import { motionEnabled, subscribeCardMotion } from './cardMotion'
import { gameRect } from './gameGeometry'

// Two small fountains leave the middle of the table clear for the result and
// next-level controls. Sample a ballistic arc relative to the visible table.
export function CardCelebration() {
  const layer = useRef<HTMLDivElement>(null)
  const [done, finish] = useState(() => !motionEnabled())
  useLayoutEffect(() => {
    const el = layer.current
    if (!el || done || !motionEnabled()) return
    const table = el.parentElement!.querySelector('.mini-play-content')!
    // Collecting a long run can shrink the board and scroll the document
    // without user input. Keep the celebration anchored through that change.
    function position() {
      const area = gameRect(table)
      const top = Math.max(0, area.top)
      const height = table.closest('[data-landscape]') ? area.height : Math.max(0, Math.min(area.bottom, window.innerHeight) - top)
      Object.assign(el!.style, { left: area.left + 'px', top: top + 'px', width: area.width + 'px', height: height + 'px' })
    }
    position()
    const sol = !!table.querySelector('.solitaire-game')
    const pact = !!table.querySelector('.sg-game')
    const animations: Animation[] = []
    const end = () => finish(true)
    for (const side of [-1, 1]) {
      for (let i = 0; i < 23; i++) {
        const card = i % 4 === 0
        const bit = document.createElement('span')
        if (card) {
          bit.textContent = pact ? '印' : ['♠','♥','♣','♦'][(i / 4 + (side > 0 ? 1 : 0)) % 4]
          bit.className = 'victory-card'
          bit.style.color = pact || ['♥','♦'].includes(bit.textContent) ? '#c03e39' : '#192a43'
        } else {
          bit.className = 'victory-spark'
          bit.style.backgroundColor = ['#ffda78','#7effd6','#ff9579','#fff1cd'][i % 4]
        }
        el.appendChild(bit)
        const phase = (i * .618 + (side > 0 ? .14 : 0)) % 1
        const arc = 38 + phase * 46
        const span = 4.5 + (i * .31 % 1) * (card ? 24 : 39)
        const frames: Keyframe[] = []
        for (let n = 0; n <= 24; n++) {
          const t = n / 24
          const x = 50 + side * 44 - side * span * t
          const y = 85 + t * 25 - 4 * arc * t * (1 - t)
          const spin = side * (i % 2 ? -1 : 1) * (160 + 320 * phase) * t
          frames.push({ opacity: Math.min(1, t * 10, (1-t) * 5),
            transform: 'translate(' + x + 'cqw,' + y + 'cqh) translate(-50%,-50%) rotate(' + spin + 'deg) scaleX(' + Math.cos((phase + t * 2) * Math.PI) + ')' })
        }
        animations.push(bit.animate(frames, { delay: (sol ? 900 : pact ? 315 : 580) + i * 17, duration: 790 + 410 * phase, fill: 'both' }))
      }
    }
    const unsubscribe = subscribeCardMotion(end)
    const observer = new ResizeObserver(position)
    observer.observe(table)
    window.addEventListener('resize', position)
    document.addEventListener('pointerdown', end, true)
    document.addEventListener('keydown', end)
    document.addEventListener('scroll', position, true)
    Promise.all(animations.map(a => a.finished)).then(end, () => {})
    return () => {
      unsubscribe()
      observer.disconnect()
      window.removeEventListener('resize', position)
      document.removeEventListener('pointerdown', end, true)
      document.removeEventListener('keydown', end)
      document.removeEventListener('scroll', position, true)
      for (const a of animations) a.cancel()
      el.replaceChildren()
    }
  }, [done])
  return done ? null : <div ref={layer} className="card-celebration" aria-hidden="true" />
}
