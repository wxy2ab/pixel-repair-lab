// Four-player Chinese climbing rules: https://www.pagat.com/climbing/bigtwo.html
import { arcadeRandom } from '../arcadeRandom'
import { makeDeck, shuffled, words, type Card, type CardEngine, type Lead, type TableState } from './table'

const labels = {
  single: words('单张', 'Single'), pair: words('对子', 'Pair'), triple: words('三张', 'Triple'),
  straight: words('顺子', 'Straight'), flush: words('同花', 'Flush'), house: words('葫芦', 'Full house'),
  quads: words('四条带一张', 'Four of a kind'), straightFlush: words('同花顺', 'Straight flush'),
}
type Shape = keyof typeof labels
export type BigTwoPattern = { kind: Shape; count: number; strength: number }
const category: Record<Shape, number> = { single: 0, pair: 0, triple: 0, straight: 0, flush: 1, house: 2, quads: 3, straightFlush: 4 }
const suit = { D: 0, C: 1, H: 2, S: 3, J: -1 }
const power = (card: Card) => card.rank * 4 + suit[card.suit]
const diamondThree = (card: Card) => card.rank === 3 && card.suit === 'D'
const seats = [words('你', 'You'), words('右家', 'Right'), words('对座', 'Opposite'), words('左家', 'Left')]

function straightHigh(cards: Card[]) {
  const normalized = cards.map(card => card.rank === 15 ? 2 : card.rank).sort((a, b) => a - b)
  // A-2-3-4-5 is the only straight with a low ace.
  if (normalized.join(',') === '2,3,4,5,14') return cards.find(card => card.rank === 5)
  if (normalized.some((rank, i) => i > 0 && rank !== normalized[i - 1] + 1)) return
  return cards.find(card => card.rank === normalized[4])
}

export function bigTwoPattern(cards: Card[]): BigTwoPattern | undefined {
  const count = cards.length
  if (![1, 2, 3, 5].includes(count) || cards.some(card => card.suit === 'J' || card.rank < 3 || card.rank > 15)
    || new Set(cards.map(card => card.id)).size !== count) return
  const high = Math.max(...cards.map(power))
  if (count < 5) {
    if (cards.some(card => card.rank !== cards[0].rank)) return
    return { kind: count === 1 ? 'single' : count === 2 ? 'pair' : 'triple', count, strength: high }
  }
  const flush = cards.every(card => card.suit === cards[0].suit)
  const top = straightHigh(cards)
  if (top) return { kind: flush ? 'straightFlush' : 'straight', count, strength: power(top) }
  if (flush) return { kind: 'flush', count, strength: suit[cards[0].suit] * 64 + high }
  const counts = new Map<number, number>()
  for (const card of cards) counts.set(card.rank, (counts.get(card.rank) ?? 0) + 1)
  if (counts.size === 2) for (const [rank, copies] of counts) {
    if (copies >= 3) return { kind: copies === 3 ? 'house' : 'quads', count, strength: rank }
  }
}

function compare(a: BigTwoPattern, b: BigTwoPattern) {
  return category[a.kind] - category[b.kind] || a.strength - b.strength
}
export function beatsBigTwo(a: BigTwoPattern, b: BigTwoPattern) {
  return a.count === b.count && compare(a, b) > 0
}
type Play = { cards: Card[]; pattern: BigTwoPattern }
export type BigTwoState = TableState & {
  opening: boolean; passes: number; target: (Lead & { pattern: BigTwoPattern }) | null
}

function deal(size: number, random: () => number, previous?: BigTwoState): BigTwoState {
  const deck = shuffled(makeDeck(1).filter(card => card.suit !== 'J'), random)
  // Short practice deals still include the compulsory opening card.
  const first = deck.findIndex(diamondThree)
  if (first >= size * 4) {
    const pick = Math.floor(random() * size * 4)
    ;[deck[first], deck[pick]] = [deck[pick], deck[first]]
  }
  const hands = seats.map((_, i) => deck.slice(i * size, (i + 1) * size))
  const turn = hands.findIndex(hand => hand.some(diamondThree))
  return { hands, turn, scores: previous ? [...previous.scores] : [0, 0, 0, 0], round: (previous?.round ?? 0) + 1,
    phase: 'play', opening: true, passes: 0, order: [], target: null,
    message: words(seats[turn].zh + '首出，牌中须有方块 3。', seats[turn].en + ' to open with the three of diamonds.') }
}

function settle(state: BigTwoState): BigTwoState {
  const winner = state.target!.seat
  const losses = state.hands.map(({ length }) => length * (length === 13 ? 3 : length >= 10 ? 2 : 1))
  const award = losses.reduce((sum, loss) => sum + loss, 0)
  return { ...state, phase: 'finished', order: [winner], turn: winner,
    scores: state.scores.map((score, i) => score + (i === winner ? award : -losses[i])),
    message: words(seats[winner].zh + '率先出完，获得 ' + award + ' 分。', seats[winner].en + ' went out first and gained ' + award + ' points.') }
}

function legal(state: BigTwoState, cards: Card[], pattern: BigTwoPattern) {
  if (state.opening && !cards.some(diamondThree)) return false
  return !state.target || beatsBigTwo(pattern, state.target.pattern)
}
function act(state: BigTwoState, action: string, ids: number[]): BigTwoState | undefined {
  if (state.phase !== 'play') return
  const seat = state.turn, turn = (seat + 1) % 4
  if (action === 'pass') {
    if (!state.target) return
    if (state.passes === 2) {
      const lead = state.target.seat
      return { ...state, target: null, passes: 0, turn: lead,
        message: words('三家过牌，' + seats[lead].zh + '重新领出。', 'Three passes. ' + seats[lead].en + ' leads a new trick.') }
    }
    return { ...state, passes: state.passes + 1, turn,
      message: words(seats[seat].zh + '过牌。', seats[seat].en + ' passed.') }
  }
  if (action !== 'play') return
  const hand = state.hands[seat], cards = hand.filter(card => ids.includes(card.id))
  const pattern = bigTwoPattern(cards)
  if (cards.length !== ids.length || !pattern || !legal(state, cards, pattern)) return
  const hands = state.hands.map((old, i) => i === seat ? old.filter(card => !ids.includes(card.id)) : old)
  const next: BigTwoState = { ...state, hands, turn, opening: false, passes: 0,
    target: { seat, cards, pattern, label: labels[pattern.kind] },
    message: words(seats[seat].zh + '出了' + labels[pattern.kind].zh + '。', seats[seat].en + ' played a ' + labels[pattern.kind].en.toLowerCase() + '.') }
  return hands[seat].length ? next : settle(next)
}

const cachedPlays = new WeakMap<Card[], Play[]>()
function availablePlays(hand: Card[]) {
  const cached = cachedPlays.get(hand)
  if (cached) return cached
  const result: Play[] = [], selected: Card[] = []
  function visit(size: number, from: number) {
    if (selected.length === size) {
      const pattern = bigTwoPattern(selected)
      if (pattern) result.push({ pattern, cards: [...selected] })
      return
    }
    for (let i = from; i <= hand.length - (size - selected.length); i++) {
      selected.push(hand[i])
      visit(size, i + 1)
      selected.pop()
    }
  }
  for (const size of [1, 2, 3, 5]) visit(size, 0)
  result.sort((a, b) => b.cards.length - a.cards.length || compare(a.pattern, b.pattern))
  cachedPlays.set(hand, result)
  return result
}
function hint(state: BigTwoState) {
  if (state.phase !== 'play') return []
  const options = availablePlays(state.hands[state.turn]).filter(play => legal(state, play.cards, play.pattern))
  let choice = options[0]
  if (choice?.cards.length === 1 && state.hands[(state.turn + 1) % 4].length === 1) choice = options[options.length - 1]
  return choice?.cards.map(card => card.id) ?? []
}

export const bigTwo: CardEngine<BigTwoState> = {
  goal: s => s.opening ? words('第一手必须带 ♦3，先出完手牌就赢。', 'Open with ♦3. Empty your hand first to win.')
    : words('同张数才能压过上家。同点比花色，♦ < ♣ < ♥ < ♠。', 'Match the card count. For equal ranks, ♦ < ♣ < ♥ < ♠.'),
  rules: [
    words('四人各自为战。自由局用一副去掉大小王的牌，每人 13 张。拿到方块 3 的人先出，第一手必须包含它。', 'Four players compete individually. Free play deals 13 cards each from a 52-card deck. The opening play must include the three of diamonds.'),
    words('可出单张、对子、三张或五张组合。每次跟牌都须张数相同且更大。普通点数从 3 升到 A，2 最大；同点花色依次为方块、梅花、红桃、黑桃。', 'Play singles, pairs, triples or five-card hands. Match the previous card count and beat it. Ranks rise from 3 through ace to 2. Tied ranks use diamonds, clubs, hearts, spades in ascending order.'),
    words('五张组合从小到大为顺子、同花、葫芦、四条带一张、同花顺。顺子按末张比较，同点比末张花色。A2345 最小，23456 次之，10JQKA 最大。', 'Five-card hands rank as straight, flush, full house, quads with a kicker, and straight flush. Compare straights by their ending card and its suit. A2345 ranks lowest, then 23456, up through 10JQKA.'),
    words('同花先比花色，再比最大单牌。葫芦比三张的点数，四条比四张的点数。', 'Compare flushes by suit first, then by their best card. Full houses use the triplet rank. Quads use the four matching cards.'),
    words('可以过牌，轮回来仍可跟。连续三家过牌后，由最后出牌者重新领出。先出完手牌即胜。', 'You may pass and rejoin on your next turn. After three consecutive passes the last player to lay cards leads again. Empty your hand first to win.'),
    words('输家剩 1–9 张每张扣 1 分，10–12 张每张扣 2 分，13 张每张扣 3 分。胜家获得这些分数。自由对局连续记分。', 'With up to nine cards left, lose one point per card. With 10–12, lose two per card. With 13, lose three per card. The winner collects these points. Free-play scores carry over.'),
  ],
  start: previous => deal(13, Math.random, previous),
  stage: (number, seed) => deal(4 + Math.floor((number - 1) * 9 / 49), arcadeRandom(seed)),
  won: state => state.phase === 'finished' && state.order[0] === 0,
  actions: () => [], act, hint,
  bot(state) {
    const ids = hint(state)
    return act(state, ids.length ? 'play' : 'pass', ids) ?? state
  },
  cardOrder: (_, card) => power(card),
  cardMark: (s, c) => s.opening && diamondThree(c) ? words('首出', 'First') : undefined,
  handGuide(s) {
    if (s.opening && s.turn === 0) return { badge: words('必带 ♦3', 'Lead with ♦3'), red: true,
      required: s.hands[0].filter(diamondThree).map(c => c.id) }
    if (s.target?.cards.length === 5) return { message: words('顺子 < 同花 < 葫芦 < 四条带一 < 同花顺',
      'Straight < Flush < Full house < Quads + 1 < Straight flush') }
  },
  detail: () => words('四人单打 · 2 最大', 'Individual play · Twos high'),
}

export default bigTwo
