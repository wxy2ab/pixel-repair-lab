import { useCallback, useLayoutEffect, useRef } from 'react'
import { motionEnabled } from '../cardMotion'
import { face, suit, suits, type BridgeState } from './bridge'
import { cardBox, useFlights } from './flight'

const front = (card: number) => ({ rank: face(card), suit: suits[suit(card)] })

// The fourth play replaces all four slots in one render. Capture the actual
// origins just before that render, including the last trick before settlement.
function capture(felt: HTMLElement, before: BridgeState, card: number) {
  const at = (node: Element) => cardBox(felt, node)
  const seats = [...felt.querySelectorAll<HTMLElement>('.bridge-position')]
  if (seats.length !== 4) return
  const targets = seats.map((node, s) => at(felt.querySelector('.bridge-hand[data-seat="' + s + '"] header strong')
    ?? node.querySelector('.bridge-pocket') ?? node))
  const source = felt.querySelector('.bridge-cards [data-card="' + card + '"]')
  return {
    card, seat: before.turn, flip: !source,
    from: source ? at(source) : targets[before.turn], targets,
    slots: seats.map(node => at(node.querySelector('.bridge-playing-card, .bridge-slot')!)),
    covered: [...felt.querySelectorAll('.bridge-covered i')].map(at),
  }
}

export function useBridgeFlights(state: BridgeState, speed: number) {
  const { felt, flights } = useFlights()
  const source = useRef<ReturnType<typeof capture>>(undefined)
  const beforePlay = useCallback((before: BridgeState, move: number) => {
    source.current = felt.current && before.phase === 'play' && motionEnabled() ? capture(felt.current, before, move) : undefined
  }, [felt])

  useLayoutEffect(() => {
    const node = felt.current, start = source.current
    source.current = undefined
    if (!node || !motionEnabled()) return
    const at = (element: Element) => cardBox(node, element)
    if (state.phase === 'auction' && !state.calls.length) {
      flights.clear()
      const stock = node.querySelector('.bridge-stock')!
      const from = at(stock.clientWidth ? stock : node.querySelectorAll('.bridge-auction-seats strong')[state.dealer])
      node.querySelectorAll<HTMLElement>('.bridge-cards [data-card]').forEach((target, i) => {
        flights.card(node, { kind: 'deal', from, to: at(target), target, face: front(Number(target.dataset.card)),
          flip: true, duration: 330 / speed, delay: i * 29 / speed })
      })
      return
    }
    if (!start) return
    const { seat, card, from, slots, targets, covered, flip } = start
    const target = node.querySelector<HTMLElement>('.bridge-position[data-position="' + seat + '"] .bridge-playing-card')
    const duration = 265 / speed
    flights.card(node, { kind: 'play', from, to: target ? at(target) : slots[seat],
      face: front(card), flip, duration, target: target ?? undefined })
    if (covered.length) {
      node.querySelectorAll<HTMLElement>('.bridge-hand:first-child [data-card]').forEach((card, i) => {
        flights.card(node, { kind: 'dummy', from: covered[i], to: at(card), target: card,
          face: front(Number(card.dataset.card)), flip: true, duration: 260 / speed, delay: (120 + i * 14) / speed })
      })
    }
    const trick = !state.trick.length && state.history.at(-1)
    if (trick) {
      const to = targets[trick.winner]
      trick.plays.forEach((p, i) => flights.card(node, { kind: 'take', from: slots[p.seat],
        to, face: front(p.card), take: true, winner: p.seat === trick.winner,
        duration: 335 / speed, delay: (515 + i * 27) / speed, revealAfter: p.seat === seat ? duration : undefined }))
      const result = node.querySelector<HTMLElement>('.bridge-result')
      if (result) flights.animate(result, [{ opacity: 0 }, { opacity: 1 }], 300 / speed, 550 / speed)
    }
  }, [state, speed, flights, felt])

  return { felt, beforePlay }
}
