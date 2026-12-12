import { useLayoutEffect, useRef } from 'react'
import { motionEnabled, subscribeCardMotion } from '../cardMotion'
import type { Council, Move } from './council'

const hand = (table: HTMLElement) => Array.from(table.querySelectorAll<HTMLElement>('.sg-hand [data-card]'))
const cx = (r: DOMRect) => r.x + r.width / 2
const cy = (r: DOMRect) => r.y + r.height / 2

export function useCouncilMotion(state: Council, speed: number, restored?: Council) {
  const table = useRef<HTMLDivElement>(null)
  const pending = useRef<{ origin: DOMRect; card: DOMRect; remaining: DOMRect[] } | undefined>(undefined)
  const cancel = useRef(() => {})

  function prepare(move: Move, actor: number) {
    cancel.current()
    const root = table.current
    if (!root || !motionEnabled()) return
    const cards = hand(root).map(node => node.getBoundingClientRect())
    const card = actor === 0 ? cards.splice(move.index, 1)[0] : cards[0]
    // Only public information goes into the flight. Opponents play from their
    // seat and the face is rendered from the committed log entry.
    const origin = actor === 0 ? card : root.querySelectorAll('.sg-seat')[actor].getBoundingClientRect()
    pending.current = { origin, card, remaining: actor === 0 ? cards : [] }
  }

  useLayoutEffect(() => {
    const before = pending.current, root = table.current
    pending.current = undefined
    if (!root || !motionEnabled() || state === restored) return
    const actions: Animation[] = []
    const duration = Math.min(465, 880 / speed)
    const cards = hand(root)
    const last = state.plays.at(-1)
    if (!state.turn) {
      const center = cx(root.getBoundingClientRect())
      for (const [i, node] of cards.entries()) {
        const dx = center - cx(node.getBoundingClientRect())
        actions.push(node.animate([
          { transform: 'translate(' + dx + 'px,-65%) rotate(-12deg) scale(.52)', opacity: 0 },
          { opacity: 1, offset: .55 },
          { transform: getComputedStyle(node).transform },
        ], { duration: duration * .65, delay: duration * .085 * i, easing: 'ease-out', fill: 'backwards' }))
      }
    } else if (before && last) {
      const { origin, card, remaining } = before
      const flyer = root.querySelector<HTMLElement>('.sg-flight')!
      const area = flyer.parentElement!.getBoundingClientRect()
      const city = root.querySelectorAll('.sg-city')[last.city]
      const target = city.querySelector('.sg-town')!.getBoundingClientRect()
      const dx = cx(target) - cx(origin), dy = cy(target) - cy(origin)
      const tilt = Math.sign(dx) * 8
      Object.assign(flyer.style, {
        left: cx(origin) - area.x - card.width / 2 + 'px', top: cy(origin) - area.y - card.height / 2 + 'px',
        width: card.width + 'px', height: card.height + 'px',
      })
      const pose = (p: number, angle: number, size: number, lift = 0) =>
        'translate(' + p * dx + 'px,' + (p * dy - lift) + 'px) rotate(' + angle + 'deg) scale(' + size + ')'
      actions.push(flyer.animate([
        { transform: pose(0, 0, last.actor ? .45 : 1), opacity: last.actor ? .35 : 1 },
        { transform: pose(.45, tilt, 1.05, 16), opacity: 1, offset: .34 },
        { transform: pose(1, 0, .87), opacity: 1, offset: .72 },
        { transform: pose(1, -tilt, .35), opacity: 0 },
      ], { duration, easing: 'ease-in-out' }))
      const score = city.querySelectorAll('.sg-influence > span')[last.actor]
      actions.push(score.animate([
        { transform: 'scale(1)' },
        { transform: 'scale(1.18)', backgroundColor: last.skill ? '#b5462e' : '#926520', offset: .38 },
        { transform: 'scale(1)' },
      ], { delay: duration * .55, duration: duration * .6 }))
      for (const [i, prev] of remaining.entries()) {
        const node = cards[i]
        if (!node) continue
        const offset = cx(prev) - cx(node.getBoundingClientRect())
        actions.push(node.animate([{ transform: 'translateX(' + offset + 'px)' }, { transform: 'none' }],
          { duration: duration * .52, easing: 'ease-out' }))
      }
    }
    const stop = () => { for (const action of actions) action.cancel() }
    cancel.current = stop
    const unsubscribe = subscribeCardMotion(stop)
    window.addEventListener('resize', stop)
    return () => {
      unsubscribe()
      window.removeEventListener('resize', stop)
      stop()
    }
  }, [state])

  return { table, prepare }
}
