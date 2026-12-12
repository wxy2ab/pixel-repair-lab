import { useLayoutEffect, useRef } from 'react'
import { motionEnabled } from '../cardMotion'
import { cardBox, useFlights } from '../bridge/flight'
import { type Table } from './table'

// Only rendered faces can be turned up. Folded and unrevealed pockets never
// provide any hidden information to the presentation layer.
function visibleFace(card: HTMLElement) {
  const rank = card.querySelector('b')?.textContent, suit = card.querySelector('span')?.textContent
  return rank && suit ? { rank, suit } : undefined
}

export function useHoldemFlights(table: Table, fast: boolean) {
  const { felt, flights } = useFlights()
  const previous = useRef<Table | undefined>(undefined)
  useLayoutEffect(() => {
    const node = felt.current, before = previous.current
    previous.current = table
    if (!node || !motionEnabled() || before === table) return
    const time = (ms: number) => fast ? ms / 3 : ms
    const at = (element: Element) => cardBox(node, element)
    const deck = at(node.querySelector('.he-stock')!)
    const hole = (seat: number) => node.querySelectorAll<HTMLElement>('[data-seat="' + seat + '"] .he-hole .he-card')
    const stack = (seat: number) => {
      const box = at(node.querySelector('[data-seat="' + seat + '"] .he-stack')!)
      return { x: box.x - box.width / 2 + 6, y: box.y }
    }
    const pot = at(node.querySelector('.he-pot strong')!)
    function transfer(seat: number, award: boolean, delay: number) {
      const player = stack(seat)
      const [a, b] = award ? [pot, player] : [player, pot]
      for (let i = 0; i < (award ? 4 : 2); i++) {
        const chip = document.createElement('i')
        chip.className = 'he-chip'
        chip.dataset.motion = award ? 'collect' : 'bet'
        chip.setAttribute('aria-hidden', 'true')
        node!.append(chip)
        const transform = (x: number, y: number, angle: number) => 'translate(' + x + 'px,' + y + 'px) rotate(' + angle + 'deg)'
        flights.animate(chip, [
          { transform: transform(a.x, a.y, 0), opacity: 0 },
          { transform: transform((a.x + b.x) / 2 + i * 3, (a.y + b.y) / 2 - 10, 95), opacity: 1 },
          { transform: transform(b.x, b.y, 190), opacity: .25 },
        ], time(award ? 350 : 260), time(delay + i * 37), true)
      }
    }
    if (!table.moves.length) {
      flights.clear()
      let order = 0
      for (let round = 0; round < 2; round++) {
        for (let n = 1; n <= 4; n++) {
          const seat = (table.opening.dealer + n) % 4
          const target = hole(seat)[round]
          if (!target) continue
          flights.card(node, { kind: 'deal', from: deck, to: at(target), face: visibleFace(target), target,
            flip: seat === 0, delay: time(order++ * 42), duration: time(260) })
        }
      }
      return
    }
    if (!before || before.opening !== table.opening) return
    const seat = before.turn
    if (table.players[seat].paid > before.players[seat].paid) transfer(seat, false, 0)
    if (table.players[seat].folded && !before.players[seat].folded) {
      hole(seat).forEach((card, i) => flights.card(node, { kind: 'fold', from: at(card), to: deck,
        take: true, face: visibleFace(card), duration: time(265), delay: time(i * 38) }))
    }

    let elapsed = 0
    const board = node.querySelectorAll<HTMLElement>('.he-board .he-card')
    for (let i = before.board.length; i < board.length; i++) {
      const target = board[i]
      flights.card(node, { kind: 'board', from: deck, to: at(target), target, face: visibleFace(target),
        flip: true, duration: time(310), delay: time(elapsed) })
      elapsed += i < 2 ? 88 : 215
    }
    if (table.phase !== 'finished') return
    elapsed += 135
    for (const seat of [1, 2, 3]) {
      const cards = hole(seat)
      if (!cards[0]?.hasAttribute('data-card')) continue
      cards.forEach((target, i) => {
        const box = at(target)
        flights.card(node, { kind: 'showdown', from: box, to: box, target, face: visibleFace(target),
          flip: true, duration: time(270), delay: time(elapsed + i * 47) })
      })
      elapsed += 150
    }
    const winners = new Set(table.pots.flatMap(pot => pot.awards.map(a => a.seat)))
    for (const winner of winners) transfer(winner, true, elapsed + 130)
  }, [table, felt, flights, fast])
  return felt
}
