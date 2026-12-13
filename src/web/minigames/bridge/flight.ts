import { useLayoutEffect, useRef, useState } from 'react'
import { subscribeCardMotion } from '../cardMotion'
import { gameRect } from '../gameGeometry'
import './flight.css'

export type Box = { x: number; y: number; width: number; height: number }

// Coordinates live inside the felt, so a scroll moves the flight and its target together.
export function cardBox(felt: HTMLElement, element: Element): Box {
  const base = gameRect(felt), rect = gameRect(element)
  return { x: rect.left + rect.width / 2 - base.left - felt.clientLeft,
    y: rect.top + rect.height / 2 - base.top - felt.clientTop, width: rect.width, height: rect.height }
}

type Face = { rank: string; suit: string }
type Flight = {
  kind: string; from: Box; to: Box; duration: number; delay?: number; face?: Face
  flip?: boolean; take?: boolean; winner?: boolean; target?: HTMLElement; revealAfter?: number
}

// Only a non-interactive copy travels. The live controls retain their geometry,
// keyboard focus and hit areas throughout, even at high autoplay speeds.
class Flights {
  private active = new Map<Animation, () => void>()

  clear = () => {
    for (const [animation, cleanup] of this.active) {
      animation.cancel()
      cleanup()
    }
  }

  animate(node: HTMLElement, frames: Keyframe[], duration: number, delay = 0, transient = false) {
    const animation = node.animate(frames, { duration, delay, fill: 'backwards', easing: 'ease-in-out' })
    const cleanup = () => {
      this.active.delete(animation)
      if (transient) node.remove()
    }
    this.active.set(animation, cleanup)
    animation.onfinish = animation.oncancel = cleanup
  }

  card(felt: HTMLElement, { kind, from, to, duration, delay = 0, face, flip, take, winner, target, revealAfter }: Flight) {
    const card = document.createElement('span')
    card.className = 'deal-flight'
    card.dataset.motion = kind
    card.setAttribute('aria-hidden', 'true')
    const { width, height } = take ? from : to
    if (!width || !height) return
    Object.assign(card.style, { width: width + 'px', height: height + 'px', fontSize: Math.min(width * .51, height * .39) + 'px' })
    const back = document.createElement('span')
    back.className = 'deal-back'
    if (face) {
      const front = document.createElement('span')
      front.className = 'deal-front'
      front.dataset.red = String(face.suit === '♥' || face.suit === '♦')
      if (winner) front.dataset.winner = 'true'
      const mark = document.createElement('b')
      mark.textContent = face.suit
      front.append(face.rank, mark)
      card.append(front)
      if (flip || take) {
        const backFirst = !!flip
        const turn = (show: boolean) => [
          { transform: 'perspective(360px) rotateY(' + (show ? '180' : '0') + 'deg)' },
          { transform: 'perspective(360px) rotateY(' + (show ? '0' : '-180') + 'deg)' },
        ]
        this.animate(front, turn(backFirst), duration, delay)
        this.animate(back, turn(!backFirst), duration, delay)
      }
    }
    if (!face || flip || take) card.append(back)
    felt.append(card)
    const dx = to.x - from.x, dy = to.y - from.y
    const arc = Math.min(28, Math.hypot(dx, dy) * .12)
    const start = take ? 1 : Math.min(1.45, from.width / width)
    const end = take ? .42 : 1
    const rotate = dx < 0 ? -1 : 1
    function frame(progress: number, size: number, angle: number, lift = 0) {
      const x = from.x + dx * progress - width / 2, y = from.y + dy * progress - height / 2 - lift
      return { transform: 'translate3d(' + x + 'px,' + y + 'px,0) rotate(' + angle * rotate + 'deg) scale(' + size + ')' }
    }
    const visible = take || kind === 'showdown' || kind === 'dummy'
    this.animate(card, [
      { ...frame(0, start, visible ? 0 : -8), opacity: visible ? 1 : 0 },
      { ...frame(.1, start + .1, -4, arc / 3), offset: .13, opacity: 1 },
      { ...frame(.59, 1.07, 5, arc), offset: .54, opacity: 1 },
      { ...frame(.93, (end + 1) / 2, 2, arc / 4), offset: .86, opacity: 1 },
      { ...frame(1, end, 0), opacity: take ? 0 : 1 },
    ], duration, delay, true)
    if (revealAfter) this.animate(card, [{ opacity: 0 }, { opacity: 0 }], revealAfter)
    if (target) this.animate(target, [{ opacity: 0 }, { opacity: 0 }], duration + delay)
  }
}

export function useFlights() {
  const felt = useRef<HTMLDivElement>(null)
  const [flights] = useState(() => new Flights())
  useLayoutEffect(() => {
    const stop = subscribeCardMotion(flights.clear)
    window.addEventListener('resize', flights.clear)
    document.addEventListener('fullscreenchange', flights.clear)
    return () => {
      stop()
      window.removeEventListener('resize', flights.clear)
      document.removeEventListener('fullscreenchange', flights.clear)
      flights.clear()
    }
  }, [flights])
  return { felt, flights }
}
