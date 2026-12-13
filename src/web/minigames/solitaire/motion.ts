import { useLayoutEffect, useRef, useState } from 'react'
import { motionEnabled, subscribeCardMotion } from '../cardMotion'
import { gameRect } from '../gameGeometry'
import { play, type Board, type Collection, type Move } from './rules'
import type { Session } from './session'

type Box = { x: number; y: number; width: number; height: number; down?: boolean; element?: HTMLElement }
type Kind = 'deal' | 'move' | 'return' | 'flip' | 'collect'
type Flight = {
  card: number; kind: Kind; start: Box; end: Box; via?: Box & { travel: number; delay: number }
  delay: number; duration: number; order?: number
}
export type Drop = { from: number; count: number; x: number; y: number }

function measure(felt: HTMLElement, board: Board, drop?: Drop) {
  const layer = felt.querySelector<HTMLElement>('.sol-air')!
  const bounds = gameRect(layer)
  function box(element: HTMLElement): Box {
    const { x, y, width, height } = gameRect(element)
    return { x: x - bounds.x, y: y - bounds.y, width, height, element }
  }
  const cards = new Map<number, Box>()
  const empty = new Map<number, Box>()
  const gap = gameRect(layer.querySelector('i')!).height
  const home = Array.from(felt.querySelectorAll<HTMLElement>('.sol-completed, .sol-home'), node => {
    const spot = box(node)
    spot.element = node.querySelector<HTMLElement>('.sol-face') ?? undefined
    return spot
  })
  const stock = felt.querySelector<HTMLElement>('.sol-stock .sol-back:last-of-type')
  const source = stock ? box(stock) : undefined
  for (const column of felt.querySelectorAll<HTMLElement>('.sol-pile')) {
    const i = Number(column.dataset.solPile)
    if (!board.piles[i].length) empty.set(i, box(column.firstElementChild as HTMLElement))
    board.piles[i].forEach((card, j) => {
      const face = column.children[j].querySelector<HTMLElement>('.sol-face, .sol-back')!
      const spot = box(face)
      spot.down = j < board.down[i]
      cards.set(card, spot)
    })
  }
  if (drop) {
    board.piles[drop.from].slice(-drop.count).forEach((id, i) => {
      const spot = cards.get(id)!
      spot.x = drop.x - bounds.x
      spot.y = drop.y - bounds.y + gap * i
    })
  }
  return { cards, empty, home, source, gap, width: bounds.width }
}
type Layout = ReturnType<typeof measure>

function deal(layout: Layout, board: Board) {
  const flights: Flight[] = []
  for (const [i, pile] of board.piles.entries()) pile.forEach((card, row) => {
    const end = layout.cards.get(card)!
    const start = { ...end, x: (layout.width - end.width) / 2, y: 0, ...layout.source, down: true }
    flights.push({ card, start, end, kind: 'deal', duration: 255, delay: (row * (board.game === 'spider' ? 10 : 8) + i) * 7 })
  })
  return flights
}

// The model commits immediately. Build a reversible animation from the two
// actual layouts, including cards collected before React could draw them.
function transition(board: Board, action: Move, from: Layout, to: Layout, reverse: boolean, dragged: boolean) {
  const flights: Flight[] = []
  const collections: Collection[] = []
  play(board, action, collections)
  const row = action.from === -1
  const ids = row ? board.stock.slice(0, 10) : action.from >= 0 ? board.piles[action.from].slice(-action.count) : []
  const travel = dragged ? 145 : row ? 255 : 238
  const step = row ? 32 : 0
  const arrival = travel + step * (ids.length - 1)
  const via = new Map<number, NonNullable<Flight['via']>>()
  const origin = (id: number) => from.cards.get(id) ?? { ...from.source!, down: true }
  for (const [index, card] of ids.entries()) {
    const start = origin(card)
    const end = to.cards.get(card)
    if (end) flights.push({ card, start, end, kind: row ? 'deal' : 'move', duration: travel, delay: step * index })
    else if (action.to < 12) {
      // A finishing card lands in the column first, then joins its suit.
      const dest = row ? index : action.to
      const base = from.cards.get(board.piles[dest].at(-1)!)
      const spot = base ? { ...base, y: base.y + from.gap * (row ? 1 : index + 1) } : from.empty.get(dest)
      if (spot) via.set(card, { ...spot, travel, delay: step * index })
    }
  }
  for (const [card, end] of to.cards) {
    const start = from.cards.get(card)
    if (start?.down && !end.down) flights.unshift({ card, start, end, kind: 'flip', duration: 216, delay: dragged ? 35 : 112 })
  }
  let order = 0
  const pace = Math.min(32, 540 / Math.max(1, collections.reduce((n, group) => n + group.cards.length, 0)))
  for (const group of collections) {
    // Bottom to top in Spider so the ace leaves first and the king lands last.
    for (const card of group.cards.slice().reverse()) {
      const mid = via.get(card)
      const wait = (action.to >= 12 || action.from === -2 ? 0 : arrival + 45) + order * pace
      flights.push({ card, start: origin(card), end: to.home[group.slot], via: mid,
        kind: 'collect', duration: mid ? wait - mid.delay + 270 : 270, delay: mid ? mid.delay : wait, order: order++ })
    }
  }
  if (reverse) {
    const finish = Math.max(...flights.map(f => f.delay + f.duration))
    for (const f of flights) {
      const start = f.start
      f.start = f.end
      f.end = start
      f.kind = 'return'
      f.delay = finish - f.delay - f.duration
    }
  }
  return flights
}

function keyframes(f: Flight): Keyframe[] {
  const { start, end, via, kind } = f
  const pose = (p: Box, turn: number, tilt = 0, lift = 0, zoom = 1) =>
    'translate3d(' + (p.x - start.x + (p.width - start.width) / 2) + 'px,' +
    (p.y - start.y + (p.height - start.height) / 2 - lift) + 'px,0) perspective(700px) ' +
    'rotate(' + tilt + 'deg) rotateY(' + turn + 'deg) scale(' +
    zoom * p.width / start.width + ',' + zoom * p.height / start.height + ')'
  const a = start.down ? 180 : 0, b = end.down ? 180 : 0
  const arc = Math.min(24, Math.hypot(end.x - start.x, end.y - start.y) * .09)
  const tilt = Math.sign(end.x - start.x) * (kind === 'deal' ? 5 : 2)
  const mid = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2,
    width: (start.width + end.width) / 2, height: (start.height + end.height) / 2 }
  const frames: Keyframe[] = [{ transform: pose(start, a), offset: 0 }]
  if (via) {
    const back = kind === 'return'
    // Keep a moved run together on its way to the column. The stagger only
    // starts on the second leg, as each card peels off toward its foundation.
    frames[0].easing = 'ease-out'
    frames.push({ transform: pose(via, 0), offset: (back ? 270 : via.travel) / f.duration },
      { transform: pose(via, 0), offset: 1 - (back ? via.travel : 270) / f.duration, easing: 'ease-in-out' })
  } else {
    frames.push({ transform: pose(mid, (a + b) / 2, tilt, arc, 1.045), offset: .5 })
  }
  frames.push({ transform: pose(end, b), offset: 1 })
  if (f.order !== undefined) {
    const stack = 110 - f.order, collected = 120 + f.order
    for (const frame of frames) frame.zIndex = stack
    frames[kind === 'return' ? 0 : frames.length - 1].zIndex = collected
  }
  return frames
}

export function useSolitaireMotion(session: Session) {
  const felt = useRef<HTMLDivElement>(null)
  const pending = useRef<{ previous: Session; layout: Layout; drag: boolean; reset: boolean } | undefined>(undefined)
  const [flights, setFlights] = useState<Flight[]>([])
  const cancel = useRef<() => void>(() => {})
  const stop = () => cancel.current()

  function prepare(reset = false, drop?: Drop) {
    stop()
    if (!felt.current || !motionEnabled()) return
    pending.current = { previous: session, layout: measure(felt.current, session.boards[session.index], drop), drag: !!drop, reset }
  }
  function snapBack(drop: Drop) {
    if (!felt.current || !motionEnabled()) return
    const board = session.boards[session.index]
    const from = measure(felt.current, board, drop), to = measure(felt.current, board)
    setFlights(board.piles[drop.from].slice(-drop.count).map(card => ({
      card, start: from.cards.get(card)!, end: to.cards.get(card)!, kind: 'return', duration: 158, delay: 0,
    })))
  }
  useLayoutEffect(() => {
    const before = pending.current
    pending.current = undefined
    if (!felt.current || !motionEnabled()) return
    const board = session.boards[session.index]
    if (!before && session.history.length) return
    const after = measure(felt.current, board)
    if (!before || before.reset) setFlights(deal(after, board))
    else {
      const old = before.previous, undo = old.index > session.index
      setFlights(undo
        ? transition(board, old.history[session.index], after, before.layout, true, false)
        : transition(old.boards[old.index], session.history[old.index], before.layout, after, false, before.drag))
    }
  }, [session])

  useLayoutEffect(() => {
    const area = felt.current
    if (!flights.length || !area) return
    const targets = area.querySelectorAll<HTMLElement>('.sol-flight')
    const covered = new Map<HTMLElement, number>()
    const animations: Animation[] = []
    let remaining = flights.length
    function uncover(element?: HTMLElement) {
      if (!element) return
      const n = (covered.get(element) ?? 1) - 1
      if (n) covered.set(element, n)
      else { element.style.opacity = ''; covered.delete(element) }
    }
    flights.forEach((f, i) => {
      const target = f.end.element
      if (target) {
        target.style.opacity = '0'
        covered.set(target, (covered.get(target) ?? 0) + 1)
      }
      const node = targets[i]
      node.hidden = false
      const animation = node.animate(keyframes(f), {
        duration: f.duration, delay: f.delay, easing: f.via ? 'linear' : 'cubic-bezier(.32,.04,.28,1)', fill: 'both',
      })
      animations.push(animation)
      animation.onfinish = () => {
        if (f.kind !== 'collect') node.hidden = true
        uncover(target)
        if (!--remaining) setFlights([])
      }
    })
    const release = () => {
      for (const animation of animations) { animation.onfinish = null; animation.cancel() }
      for (const node of targets) node.hidden = true
      for (const el of covered.keys()) el.style.opacity = ''
      cancel.current = () => {}
    }
    cancel.current = () => { release(); setFlights([]) }
    const unsubscribe = subscribeCardMotion(stop)
    window.addEventListener('resize', stop)
    document.addEventListener('visibilitychange', stop)
    return () => {
      unsubscribe()
      window.removeEventListener('resize', stop)
      document.removeEventListener('visibilitychange', stop)
      release()
    }
  }, [flights])

  // A completed run disappears from the board immediately. Reserve enough
  // room for the entire run until the last card has left the column.
  const space = flights.reduce((height, { start, via }) =>
    Math.max(height, start.y + start.height, via ? via.y + via.height : 0), 0)
  return { felt, prepare, flights, snapBack, stop, space }
}
