import { arcadeRandom } from '../arcadeRandom'

// Seats run clockwise from North. Even seats are the player's partnership.
export const NORTH = 0, EAST = 1, SOUTH = 2, WEST = 3
export const PASS = -1, DOUBLE = -2, REDOUBLE = -3, NT = 4
export const suits = ['♣', '♦', '♥', '♠', 'NT']
export const suit = (card: number) => Math.floor(card / 13)
export const rank = (card: number) => card % 13 + 2
export const face = (card: number) => ['J', 'Q', 'K', 'A'][rank(card) - 11] ?? String(rank(card))
export const points = (cards: number[]) => cards.reduce((sum, c) => sum + Math.max(0, rank(c) - 10), 0)
export const bid = (level: number, strain: number) => (level - 1) * 5 + strain
export const bidLevel = (call: number) => 1 + Math.floor(call / 5)
export const partner = (seat: number) => (seat + 2) % 4
const next = (seat: number) => (seat + 1) % 4

export type Contract = { level: number; strain: number; declarer: number; multiplier: 1 | 2 | 4 }
export type Play = { seat: number; card: number }
export type Trick = { plays: Play[]; winner: number }
export type BridgeState = {
  board: number; seed: number; dealer: number; hands: number[][]; turn: number
  phase: 'auction' | 'play' | 'finished'; calls: number[]; contract?: Contract
  trick: Play[]; history: Trick[]; nsTricks: number
}

export function dealBridge(seed: number, board = 1): BridgeState {
  const rng = arcadeRandom(seed)
  const deck = Array.from({ length: 52 }, (_, i) => i)
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
  }
  const dealer = (board - 1) % 4
  const hands = [NORTH, EAST, SOUTH, WEST].map(seat =>
    deck.filter((_, i) => (dealer + i + 1) % 4 === seat).sort((a, b) => b - a))
  return { seed, board, dealer, turn: dealer, hands, phase: 'auction', calls: [], trick: [], history: [], nsTricks: 0 }
}

export function vulnerable(board: number, seat: number) {
  // The standard sixteen-board rotation starts none, N/S, E/W, both.
  const index = (board - 1) % 16
  const code = (index + Math.floor(index / 4)) % 4
  return code === 3 || code === 1 + seat % 2
}

export function canCall(state: BridgeState, call: number) {
  if (state.phase !== 'auction' || !Number.isInteger(call)) return false
  if (call === PASS) return true
  const { contract: c, turn } = state
  if (call >= 0) return call < 35 && (!c || call > bid(c.level, c.strain))
  if (!c) return false
  const ours = c.declarer % 2 === turn % 2
  return (call === DOUBLE && !ours && c.multiplier === 1) || (call === REDOUBLE && ours && c.multiplier === 2)
}

export function makeCall(state: BridgeState, call: number): BridgeState {
  if (!canCall(state, call)) return state
  const calls = [...state.calls, call]
  let contract = state.contract
  if (call >= 0) {
    const strain = call % 5
    const first = calls.findIndex((b, i) => b >= 0 && b % 5 === strain && (state.dealer + i) % 2 === state.turn % 2)
    contract = { strain, level: bidLevel(call), multiplier: 1, declarer: (state.dealer + first) % 4 }
  } else if (contract && call !== PASS) {
    contract = { ...contract, multiplier: call === DOUBLE ? 2 : 4 }
  }
  const passed = calls.length >= 4 && calls.slice(-3).every(b => b === PASS)
  return { ...state, calls, contract, phase: passed ? (contract ? 'play' : 'finished') : 'auction',
    turn: passed && contract ? next(contract.declarer) : next(state.turn) }
}

export function legalCards(state: BridgeState) {
  if (state.phase !== 'play') return []
  const cards = state.hands[state.turn]
  if (!state.trick.length) return cards
  const following = cards.filter(c => suit(c) === suit(state.trick[0].card))
  return following.length ? following : cards
}

export function winningPlay(plays: Play[], trump: number) {
  return plays.reduce((best, p) => {
    if (suit(best.card) === suit(p.card)) return rank(p.card) > rank(best.card) ? p : best
    return suit(p.card) === trump ? p : best
  })
}

export function playCard(state: BridgeState, card: number): BridgeState {
  if (!legalCards(state).includes(card)) return state
  const hands = state.hands.slice()
  hands[state.turn] = hands[state.turn].filter(c => c !== card)
  const trick = [...state.trick, { seat: state.turn, card }]
  if (trick.length < 4) return { ...state, turn: next(state.turn), hands, trick }
  const winner = winningPlay(trick, state.contract!.strain).seat
  const history = [...state.history, { plays: trick, winner }]
  return { ...state, hands, history, turn: winner, trick: [], nsTricks: state.nsTricks + (winner % 2 === 0 ? 1 : 0),
    phase: history.length === 13 ? 'finished' : 'play' }
}

export function isPlayerTurn(state: BridgeState) {
  if (state.phase === 'auction') return state.turn === SOUTH
  // If South is dummy, the player takes over North as declarer after the auction.
  return state.phase === 'play' && (state.turn === SOUTH || (state.turn === NORTH && state.contract!.declarer % 2 === 0))
}

export const bridgeMove = (state: BridgeState, action: number) =>
  state.phase === 'auction' ? makeCall(state, action) : playCard(state, action)

// Duplicate bridge, from the declaring side's perspective. A doubled part-score
// can count as game. Overtricks never affect the game threshold.
export function scoreContract(c: Contract, tricks: number, vul: boolean) {
  const delta = tricks - c.level - 6
  const factor = c.multiplier
  let penalty = 0, contract = 0, bonus = 0, slam = 0, insult = 0, over = 0
  if (delta < 0) {
    const down = -delta
    if (factor === 1) penalty = down * (vul ? 100 : 50)
    else {
      const doubled = vul ? 200 + (down - 1) * 300 : 100 + Math.min(down - 1, 2) * 200 + Math.max(0, down - 3) * 300
      penalty = doubled * factor / 2
    }
  } else {
    const value = c.strain < 2 ? 20 : 30
    contract = (value * c.level + (c.strain === NT ? 10 : 0)) * factor
    bonus = contract >= 100 ? (vul ? 500 : 300) : 50
    if (c.level >= 6) slam = (vul ? 750 : 500) * (c.level - 5)
    insult = factor === 1 ? 0 : factor * 25
    over = delta * (factor === 1 ? value : factor * (vul ? 100 : 50))
  }
  return { delta, contract, over, bonus, slam, insult, penalty, total: contract + over + bonus + slam + insult - penalty }
}

export function result(state: BridgeState) {
  const c = state.contract
  if (state.phase !== 'finished' || !c) return undefined
  const ns = c.declarer % 2 === 0
  const score = scoreContract(c, ns ? state.nsTricks : 13 - state.nsTricks, vulnerable(state.board, c.declarer))
  return { ...score, nsScore: ns ? score.total : -score.total }
}
