import { deck, evaluate } from './hands'

export type Street = 'preflop' | 'flop' | 'turn' | 'river'
export type Move = { type: 'fold' } | { type: 'call' } | { type: 'raise'; to: number }
type EventType = 'small' | 'big' | 'fold' | 'call' | 'check' | 'bet' | 'raise' | 'allin' | 'refund'
export type Entry = { seat: number; street: Street; type: EventType; amount: number }
export type Opening = { seed: number; dealer: number; stacks: number[]; hand: number; level?: number }
export interface Player {
  chips: number
  hole: number[]
  folded: boolean
  wager: number
  paid: number
  actedAt: number | null
}
export interface Pot {
  amount: number
  eligible: number[]
  awards: { seat: number; chips: number }[]
}
export interface Table {
  opening: Opening
  phase: Street | 'finished'
  turn: number
  small: number
  big: number
  blind: number
  players: Player[]
  board: number[]
  runout: number[]
  bet: number
  increment: number
  log: Entry[]
  moves: Move[]
  pots: Pot[]
}

export function randomStream(seed: number) {
  let n = seed
  return () => {
    n = (n + 0x6d2b79f5) | 0
    let z = Math.imul(n ^ (n >>> 15), 1 | n)
    z = (z + Math.imul(z ^ (z >>> 7), 61 | z)) ^ z
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296
  }
}

const seats = [0, 1, 2, 3]
function nextSeat(after: number, eligible: (seat: number) => boolean) {
  for (let i = 1; i <= seats.length; i++) {
    const seat = (after + i) % seats.length
    if (eligible(seat)) return seat
  }
  return -1
}
export function alive(s: Table) { return seats.filter(i => !s.players[i].folded) }
export function totalPot(s: Table) { return s.players.reduce((sum, p) => sum + p.paid, 0) }
export function profit(s: Table) { return s.players[0].chips - s.opening.stacks[0] }
export function won(s: Table) { return s.phase === 'finished' && profit(s) > 0 }

/** Separate the contributions at each all-in threshold. Folded chips remain in the pot. */
export function potsFor(players: Pick<Player, 'paid' | 'folded'>[]): Pot[] {
  const caps = [...new Set(players.map(p => p.paid))].filter(n => n > 0).sort((a, b) => a - b)
  const pots: Pot[] = []
  let previous = 0
  for (const cap of caps) {
    const contributors = seats.filter(i => players[i].paid >= cap)
    const eligible = contributors.filter(i => !players[i].folded)
    const amount = (cap - previous) * contributors.length
    const last = pots.at(-1)
    if (last && last.eligible.length === eligible.length) last.amount += amount
    else pots.push({ amount, eligible, awards: [] })
    previous = cap
  }
  return pots
}

/** Odd chips go clockwise from the dealer's left, independently for each pot. */
export function distribute(pots: Pot[], scores: number[], dealer: number) {
  return pots.map(pot => {
    const best = Math.max(...pot.eligible.map(i => scores[i]))
    const winners = pot.eligible.filter(i => scores[i] === best)
      .sort((a, b) => (a + 3 - dealer) % 4 - (b + 3 - dealer) % 4)
    const awards = winners.map((seat, index) => ({
      seat, chips: Math.floor(pot.amount / winners.length) + Number(index < pot.amount % winners.length),
    }))
    return { ...pot, awards }
  })
}

function record(s: Table, seat: number, type: EventType, amount = 0) {
  if (s.phase !== 'finished') s.log.push({ seat, street: s.phase, type, amount })
}

function pay(p: Player, amount: number) {
  p.chips -= amount
  p.wager += amount
  p.paid += amount
}

function closeStreet(s: Table) {
  // An uncalled excess is a refund, never a side pot or a win.
  const [first, second] = [...seats].sort((a, b) => s.players[b].wager - s.players[a].wager)
  const excess = s.players[first].wager - s.players[second].wager
  if (excess > 0) {
    pay(s.players[first], -excess)
    record(s, first, 'refund', excess)
  }
  s.bet = 0
  s.increment = s.blind
  for (const p of s.players) {
    p.wager = 0
    p.actedAt = null
  }
}

function finish(s: Table) {
  const showdown = alive(s).length > 1
  if (showdown) s.board = [...s.runout]
  const scores = s.players.map(p => p.folded || !showdown ? 0 : evaluate([...p.hole, ...s.board]).score)
  s.pots = distribute(potsFor(s.players), scores, s.opening.dealer)
  for (const pot of s.pots) {
    for (const share of pot.awards) s.players[share.seat].chips += share.chips
  }
  s.phase = 'finished'
  s.turn = -1
}

function advance(s: Table, after: number) {
  const playing = alive(s)
  const canBet = playing.filter(i => s.players[i].chips > 0)
  // With only one player holding chips, match real wagers, even for a short big blind.
  if (canBet.length < 2) s.bet = Math.max(...s.players.map(p => p.wager))
  s.turn = nextSeat(after, i => canBet.includes(i) && (s.players[i].wager < s.bet ||
    (canBet.length > 1 && s.players[i].actedAt === null)))
  if (playing.length > 1 && s.turn !== -1) return
  closeStreet(s)
  if (playing.length === 1 || canBet.length < 2 || s.phase === 'river') return finish(s)
  s.phase = s.phase === 'preflop' ? 'flop' : s.phase === 'flop' ? 'turn' : 'river'
  s.board = s.runout.slice(0, s.phase === 'flop' ? 3 : s.phase === 'turn' ? 4 : 5)
  s.turn = nextSeat(s.opening.dealer, i => canBet.includes(i))
}

export function opening(seed: number, level?: number): Opening {
  const series = [
    [500, 500, 500, 500], [350, 600, 400, 650], [260, 175, 700, 865],
    [710, 190, 460, 640], [180, 620, 350, 850],
  ]
  return { seed, hand: 1, dealer: (level ?? 1) % 4, ...(level && { level }), stacks: series[Math.floor(((level ?? 1) - 1) / 10)] }
}

export function deal(start: Opening): Table {
  const { seed, dealer, stacks } = start
  const random = randomStream(seed)
  const pack = [...deck]
  for (let i = 51; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[pack[i], pack[j]] = [pack[j], pack[i]]
  }
  const playing = seats.filter(i => stacks[i] > 0)
  const players: Player[] = stacks.map(chips => ({
    chips, hole: [], folded: chips === 0, paid: 0, wager: 0, actedAt: null,
  }))
  const small = playing.length === 2 ? dealer : nextSeat(dealer, i => stacks[i] > 0)
  const big = nextSeat(small, i => stacks[i] > 0)
  const blind = Math.min(200, 10 * 2 ** Math.floor((start.hand - 1) / 6))
  let seat = dealer
  for (let i = 0; i < playing.length * 2; i++) {
    seat = nextSeat(seat, i => stacks[i] > 0)
    players[seat].hole.push(pack.pop()!)
  }
  const s: Table = {
    opening: start, phase: 'preflop', small, big, blind, players, turn: -1, board: [],
    runout: [pack[1], pack[2], pack[3], pack[5], pack[7]], bet: blind, increment: blind,
    log: [], moves: [], pots: [],
  }
  for (const i of [small, big]) {
    const p = players[i]
    pay(p, Math.min(p.chips, i === small ? blind / 2 : blind))
    record(s, i, i === small ? 'small' : 'big', p.wager)
  }
  advance(s, big)
  return s
}

/** A full raise reopens action. Several short all-ins may cumulatively do the same. */
export function choices(s: Table) {
  const p = s.players[s.turn]
  if (!p) return
  const call = Math.min(p.chips, s.bet - p.wager)
  const max = p.chips + p.wager
  const min = Math.min(max, s.bet + s.increment)
  const reopened = p.actedAt === null || s.bet - p.actedAt >= s.increment
  const raise = max > s.bet && reopened && s.players.some(q => q !== p && !q.folded && q.chips > 0)
  return { call, min, max, raise, reopened }
}

/** Invalid and stale actions leave the current hand unchanged. */
export function play(before: Table, action: Move): Table {
  const allowed = choices(before)
  if (!allowed || !action) return before
  if (action.type === 'raise') {
    if (!allowed.raise || !Number.isInteger(action.to) || action.to < allowed.min || action.to > allowed.max) return before
  } else if (action.type !== 'call' && action.type !== 'fold') return before
  const s = { ...before, players: before.players.map(p => ({ ...p })), moves: [...before.moves, action], log: [...before.log] }
  const seat = s.turn, p = s.players[seat]
  if (action.type === 'fold') {
    p.folded = true
    record(s, seat, 'fold')
  } else if (action.type === 'call') {
    pay(p, allowed.call)
    record(s, seat, !p.chips ? 'allin' : allowed.call ? 'call' : 'check', p.chips ? allowed.call : p.wager)
  } else {
    pay(p, action.to - p.wager)
    record(s, seat, !p.chips ? 'allin' : s.bet ? 'raise' : 'bet', action.to)
    s.increment = Math.max(s.increment, action.to - s.bet)
    s.bet = action.to
  }
  p.actedAt = s.bet
  advance(s, seat)
  return s
}

export function nextHand(s: Table, seed: number) {
  const stacks = s.players.map(p => p.chips)
  const live = seats.filter(i => stacks[i] > 0)
  if (s.phase !== 'finished' || s.opening.level || !stacks[0] || live.length <= 1) return s
  const nextBig = nextSeat(s.big, i => stacks[i] > 0)
  const dealer = live.length === 2 ? live.find(i => i !== nextBig)! : nextSeat(s.opening.dealer, i => stacks[i] > 0)
  return deal({ seed, stacks, dealer, hand: s.opening.hand + 1 })
}
