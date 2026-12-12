import { useCallback, useLayoutEffect, useRef } from 'react'
import { motionEnabled, subscribeCardMotion } from '../cardMotion'
import type { Card, TableState } from './table'

type Point = { x: number; y: number }
type Play = { next: TableState; seat: number; origins: Map<number, Point> }

function center(element: Element, frame: DOMRect): Point {
  const r = element.getBoundingClientRect()
  return { x: r.left + r.width / 2 - frame.left, y: r.top + r.height / 2 - frame.top }
}

function stop(root: Element) {
  for (const a of root.getAnimations?.({ subtree: true }) ?? []) {
    if (a.id.startsWith('ct-')) a.cancel()
  }
}

/** Only a committed play supplies origins. Restoring a save or rewinding the replay never fires a play. */
export function useTableMotion(state: TableState, speed: number, reviewing: boolean, dealNumber: number) {
  const table = useRef<HTMLDivElement>(null)
  const pending = useRef<Play | null>(null)
  const capturePlay = useCallback((next: TableState, seat: number, cards: Card[]) => {
    const root = table.current
    if (!root || document.hidden || !motionEnabled()) return
    const frame = root.getBoundingClientRect()
    const robot = root.querySelector('[data-seat="' + seat + '"] .ct-robot')
    const origins = new Map<number, Point>()
    for (const c of cards) {
      const face = seat === 0 && root.querySelector('[data-card-id="' + c.id + '"] .ct-card-face')
      const source = face || robot
      if (source) origins.set(c.id, center(source, frame))
    }
    pending.current = { next, seat, origins }
  }, [])

  useLayoutEffect(() => {
    const root = table.current!
    const reset = () => {
      pending.current = null
      stop(root)
      root.dataset.motion = String(motionEnabled())
    }
    reset()
    const unsubscribe = subscribeCardMotion(reset)
    document.addEventListener('visibilitychange', reset)
    window.addEventListener('resize', reset)
    return () => {
      unsubscribe()
      document.removeEventListener('visibilitychange', reset)
      window.removeEventListener('resize', reset)
      stop(root)
    }
  }, [])

  // Only a new deal or explicit restart fans out the hand. Replaying a turn
  // and restoring a saved table both preserve the existing arrangement.
  useLayoutEffect(() => {
    const root = table.current!
    if (!dealNumber || document.hidden || !motionEnabled()) return
    const hand = root.querySelector('.ct-hand')
    if (!hand) return
    stop(hand)
    const frame = hand.getBoundingClientRect()
    const cards = Array.from(hand.querySelectorAll<HTMLElement>('.ct-card-face'), face =>
      ({ face, ...center(face, frame) }))
    const pace = Math.min(1, 1 / speed)
    const actions = cards.map(({ face, x, y }, i) => {
      const dx = frame.width / 2 - x
      return face.animate([
        { transform: `translate(${dx}px,${-y}px) scale(.62) rotate(-7deg)`, opacity: 0 },
        { transform: `translate(${dx * .17}px,${-y * .23}px) scale(1.04) rotate(2deg)`, opacity: 1, offset: .58 },
        { transform: 'none' },
      ], { id: 'ct-deal', delay: pace * i * Math.min(24, 275 / cards.length),
        duration: pace * 255, easing: 'ease-out', fill: 'backwards' })
    })
    const settle = () => { for (const a of actions) a.cancel() }
    root.addEventListener('pointerdown', settle, { once: true, capture: true })
    root.addEventListener('keydown', settle, { once: true, capture: true })
    return () => {
      root.removeEventListener('pointerdown', settle, true)
      root.removeEventListener('keydown', settle, true)
      settle()
    }
  }, [dealNumber])

  useLayoutEffect(() => {
    const root = table.current!
    const play = pending.current
    pending.current = null
    if (reviewing) return stop(root)
    if (!play || play.next !== state || !motionEnabled() || document.hidden) return

    // Keep the play and trick collection inside one bot turn, including at 4×.
    const pace = Math.min(1, 1 / speed)
    const frame = root.getBoundingClientRect()
    const won = !state.trick?.length && state.lastTrick?.length === 4
    const winner = won && root.querySelector('[data-seat="' + state.turn + '"] .ct-robot')
    const goal = winner && center(winner, frame)
    const cards = root.querySelectorAll<HTMLElement>('.ct-lead [data-open-id], .ct-trick [data-open-id]')
    const positions = Array.from(cards, card => ({ card, to: center(card, frame) }))
    let index = 0
    for (const { card, to } of positions) {
      const from = play.origins.get(Number(card.dataset.openId))
      if (from) {
        const dx = from.x - to.x, dy = from.y - to.y
        const angle = dx > 0 ? 12 : -12
        card.animate([
          { transform: `translate(${dx}px,${dy}px) rotate(${angle}deg) scale(${play.seat === 0 ? 1.5 : .46})`, opacity: .76, zIndex: 3 },
          { transform: `translate(${dx * .46}px,${dy * .46 - 19}px) rotate(${angle * .55}deg) scale(1.22)`, opacity: 1, offset: .5 },
          { transform: 'translate(0,0) rotate(0deg) scale(1)', zIndex: 3 },
        ], { id: 'ct-flight', duration: 290 * pace, delay: Math.min(52, 15 * index++) * pace,
          easing: 'cubic-bezier(.22,.48,.26,1)', fill: 'backwards' })
      }
      // Restore the last trick as a readable recap without delaying the next lead.
      if (goal) card.animate([
        { transform: 'none', opacity: 1 },
        { transform: `translate(${goal.x - to.x}px,${goal.y - to.y}px) rotate(9deg) scale(.38)`, opacity: .64, offset: .65 },
        { transform: 'none', opacity: 0, offset: .66 },
        { transform: 'none', opacity: 1 },
      ], { id: 'ct-collect', delay: 410 * pace, duration: 285 * pace, easing: 'ease-in-out' })
    }
    if (winner) winner.animate([{ transform: 'none' }, { transform: 'scale(1.18)' }, { transform: 'none' }],
      { id: 'ct-winner', delay: 515 * pace, duration: 180 * pace })
  }, [state, reviewing, speed])
  return { table, capturePlay }
}

type Slot = Point & { lift: number }
function measureHand(root: Element, mode: string) {
  if (!motionEnabled() || document.hidden) return null
  const frame = root.getBoundingClientRect()
  const slots = new Map<string, Slot>()
  for (const button of root.querySelectorAll<HTMLElement>('[data-card-id]')) {
    slots.set(button.dataset.cardId!, { ...center(button, frame), lift: button.getAttribute('aria-pressed') === 'true' ? -5 : 0 })
  }
  return { mode, width: frame.width, slots }
}

/** Measure fixed buttons, animate only their faces. Swipe hit testing keeps using the final layout. */
export function useHandMotion(mode: string) {
  const hand = useRef<HTMLDivElement>(null)
  const previous = useRef<ReturnType<typeof measureHand>>(null)
  useLayoutEffect(() => {
    // The host can change width on entering full screen even when the window does not.
    const refresh = () => { previous.current = measureHand(hand.current!, mode) }
    const observer = new ResizeObserver(refresh)
    observer.observe(hand.current!)
    const unsubscribe = subscribeCardMotion(refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      observer.disconnect()
      unsubscribe()
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [mode])
  useLayoutEffect(() => {
    const root = hand.current!
    const before = previous.current
    const current = measureHand(root, mode)
    previous.current = current
    if (!current || !before || before.width !== current.width) return
    const buttons = root.querySelectorAll<HTMLElement>('[data-card-id]')
    for (const button of buttons) {
      const id = button.dataset.cardId!
      const old = before.slots.get(id), slot = current.slots.get(id)!
      const dx = old ? old.x - slot.x : 0, dy = old ? old.y - slot.y : -18
      const moving = dx !== 0 || dy !== 0
      if (!moving && old?.lift === slot.lift) continue
      const face = button.querySelector<HTMLElement>('.ct-card-face')!
      stop(face)
      const tilt = moving ? Math.sign(dx) * 4 : 0
      face.animate([
        { transform: `translate(${dx}px,${dy + (old?.lift ?? 0)}px) rotate(${tilt}deg)`, opacity: old ? 1 : 0 },
        { transform: `translate(${dx * .33}px,${dy * .33 + slot.lift - (moving ? 8 : slot.lift ? 3 : -1)}px) scale(1.035)`, offset: .67 },
        { transform: `translateY(${slot.lift}px)` },
      ], { id: !moving ? 'ct-select' : before.mode === mode ? 'ct-reflow' : 'ct-sort',
        duration: moving ? 215 : 155, easing: 'ease-out' })
    }
  })
  return hand
}
