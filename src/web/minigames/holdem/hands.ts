// A card is a suit-major index in a single 52-card deck. Aces are high except in a wheel.
export const suits = ['♠', '♥', '♣', '♦']
export const rank = (card: number) => card % 13 + 2
export const suit = (card: number) => Math.floor(card / 13)
export const face = (value: number) => ['', '', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'][value]
export const deck = Array.from({ length: 52 }, (_, i) => i)

export interface Hand {
  category: number
  cards: number[]
  score: number
}

function hand(category: number, cards: number[]): Hand {
  // Place made groups first, then every kicker. Suits never break ties.
  return { category, cards, score: cards.reduce((n, c) => n * 15 + rank(c), category) }
}

function straight(cards: number[]) {
  const sequence: number[] = []
  for (const card of cards) {
    const last = sequence.at(-1)
    if (last !== undefined && rank(last) === rank(card)) continue
    if (last !== undefined && rank(last) !== rank(card) + 1) sequence.length = 0
    sequence.push(card)
    if (sequence.length === 5) return sequence
  }
  if (sequence.length === 4 && rank(sequence[3]) === 2 && rank(cards[0]) === 14) return [...sequence, cards[0]]
}

/** The strongest five cards, whether both, one or neither hole card is used. */
export function evaluate(cards: number[]): Hand {
  if (cards.length < 5 || cards.length > 7) throw Error('Expected five to seven cards')
  const sorted = [...cards].sort((a, b) => rank(b) - rank(a))
  const groups: number[][] = [], colors: number[][] = [[], [], [], []]
  for (const card of sorted) {
    const group = groups.at(-1)
    if (group && rank(group[0]) === rank(card)) group.push(card)
    else groups.push([card])
    colors[suit(card)].push(card)
  }
  const flush = colors.find(color => color.length >= 5)
  if (flush) {
    const run = straight(flush)
    return run ? hand(8, run) : hand(5, flush.slice(0, 5))
  }
  const four = groups.find(g => g.length === 4)
  if (four) return hand(7, [...four, groups.find(g => g !== four)![0]])
  const three = groups.find(g => g.length === 3)
  const pairs = groups.filter(g => g !== three && g.length >= 2)
  if (three && pairs.length) return hand(6, [...three, ...pairs[0].slice(0, 2)])
  const run = straight(sorted)
  if (run) return hand(4, run)
  if (three) return hand(3, [...three, ...sorted.filter(c => !three.includes(c)).slice(0, 2)])
  if (pairs.length >= 2) {
    const made = [...pairs[0], ...pairs[1]]
    return hand(2, [...made, sorted.find(c => !made.includes(c))!])
  }
  if (pairs.length) return hand(1, [...pairs[0], ...sorted.filter(c => !pairs[0].includes(c)).slice(0, 3)])
  return hand(0, sorted.slice(0, 5))
}

export function handName(h: Hand, zh: boolean) {
  const high = face(rank(h.cards[0]))
  if (h.category === 8 && high === 'A') return zh ? '皇家同花顺' : 'Royal flush'
  const name = (zh
    ? ['高牌', '一对', '两对', '三条', '顺子', '同花', '葫芦', '四条', '同花顺']
    : ['High card', 'Pair', 'Two pair', 'Three of a kind', 'Straight', 'Flush', 'Full house', 'Four of a kind', 'Straight flush'])[h.category]
  return name + ' · ' + high + (h.category === 6 || h.category === 2 ? '/' + face(rank(h.cards[3])) : '')
}
