import { bigTwoPattern } from './bigTwo'
import guandan, { declaredCards, type GuandanState } from './guandan'
import tractor, { tractorShape, tractorTrump, type TractorState } from './tractor'
import { rankName, words, type Card, type TableState, type Words } from './table'

export type LayoutGame = 'doudizhu' | 'guandan' | 'shuangkou' | 'big-two' | 'tractor'
export const layoutNames = {
  smart: words('智能', 'Smart'), rank: words('点数', 'Rank'), suit: words('花色', 'Suit'), trump: words('主牌', 'Trumps'),
  pairs: words('对子', 'Pairs'), triples: words('三张', 'Triples'), straight: words('顺子', 'Straights'),
  flush: words('同花', 'Flushes'), bombs: words('炸弹', 'Bombs'), tractor: words('拖拉机', 'Tractors'),
}
export type LayoutMode = keyof typeof layoutNames
export type LayoutGroup = { label: Words; ids: number[] }
export type HandLayout = { cards: Card[]; groups: LayoutGroup[] }
const modes: Record<LayoutGame, readonly LayoutMode[]> = {
  doudizhu: ['smart', 'pairs', 'triples', 'straight', 'bombs'],
  shuangkou: ['smart', 'pairs', 'triples', 'straight', 'bombs'],
  guandan: ['smart', 'pairs', 'triples', 'straight', 'flush', 'bombs'],
  'big-two': ['smart', 'pairs', 'triples', 'straight', 'flush'],
  tractor: ['trump', 'tractor', 'pairs'],
}
export const layoutModes = (game: LayoutGame) => modes[game]

const suitOrder = { J: 4, S: 3, H: 2, C: 1, D: 0 }
const natural = (card: Card) => card.rank === 15 ? 2 : card.rank
/** Keep the main part ahead of kickers and identical ranks next to each other on the table. */
export function visibleLead(game: LayoutGame, state: TableState) {
  const cards = state.target?.cards ?? []
  if (game === 'guandan') return declaredCards(state as GuandanState, cards)
  if (game === 'tractor') {
    const value = (card: Card) => tractor.cardOrder!(state as TractorState, card)
    return [...cards].sort((a, b) => value(b) - value(a) || suitOrder[b.suit] - suitOrder[a.suit])
  }
  const counts = buckets(cards)
  const straight = game === 'big-two' && bigTwoPattern(cards)?.kind.startsWith('straight')
  const printed = (c: Card) => !straight ? c.rank : counts[5].length && c.rank === 14 ? 1 : natural(c)
  return [...cards].sort((a,b) => counts[natural(b)].length - counts[natural(a)].length ||
    printed(b) - printed(a) || suitOrder[b.suit] - suitOrder[a.suit])
}
const pair = words('对子', 'Pair'), triple = words('三张', 'Triple'), straight = words('顺子', 'Straight')
const straightFlush = words('同花顺', 'Straight flush')
type Group = { label: Words; cards: Card[] }
function named(label: Words, detail: string): Words {
  return words(label.zh + ' · ' + detail, label.en + ' · ' + detail)
}
function without(hand: Card[], groups: Group[]) {
  const used = new Set(groups.flatMap(g => g.cards.map(card => card.id)))
  return hand.filter(card => !used.has(card.id))
}
function buckets(cards: Card[], key = natural) {
  const bins: Card[][] = Array.from({ length: 18 }, () => [])
  for (const c of cards) bins[key(c)].push(c)
  return bins
}

function tractorGroups(state: TractorState, hand: Card[], mode: LayoutMode) {
  const pairs = new Map<string, Card[]>()
  for (const card of hand) {
    const key = card.suit + card.rank
    if (!pairs.has(key)) pairs.set(key, [])
    pairs.get(key)!.push(card)
  }
  const remaining = new Set([...pairs.values()].filter(cards => cards.length === 2))
  const groups: Group[] = []
  for (const first of remaining) {
    remaining.delete(first)
    const cards = [...first]
    if (mode === 'tractor') for (const next of remaining) {
      // The engine handles missing level ranks, tied off-suit levels and joker pairs.
      if (tractorShape(state, [...cards, ...next])?.kind === 'tractor') {
        cards.push(...next)
        remaining.delete(next)
      }
    }
    groups.push({ cards, label: cards.length === 2 ? pair : layoutNames.tractor })
  }
  return groups.sort((a, b) => b.cards.length - a.cards.length)
}

/** Big Two is limited to 13 cards. Check each physical combination once; flushes and kickers depend on suits. */
function bigTwoGroups(hand: Card[], mode: LayoutMode) {
  const labels = { pair, triple, straight, straightFlush, flush: words('同花', 'Flush'), house: words('葫芦', 'Full house'),
    quads: words('四条带一张', 'Four of a kind') }
  type Option = { mask: number; group: Group; score: number }
  const choices: Option[][] = hand.map(() => [])
  const subset: Card[] = []
  function visit(from: number, mask: number) {
    const n = subset.length
    if (n === 2 || n === 3 || n === 5) {
      const shape = bigTwoPattern(subset)
      const kind = shape?.kind
      if (kind && kind !== 'single' && (mode === 'smart' || (mode === 'pairs' && kind === 'pair') ||
        (mode === 'triples' && kind === 'triple') || (mode === 'straight' && (kind === 'straight' || kind === 'straightFlush')) ||
        (mode === 'flush' && (kind === 'flush' || kind === 'straightFlush')))) {
        const cards = [...subset]
        if (kind === 'straight' || kind === 'straightFlush') {
          const lowAce = cards.some(c => c.rank === 5)
          const rank = (card: Card) => card.rank === 14 && lowAce ? 1 : natural(card)
          cards.sort((a, b) => rank(b) - rank(a))
        } else if (kind === 'house' || kind === 'quads') {
          cards.sort((a, b) => Number(b.rank === shape.strength) - Number(a.rank === shape.strength))
        }
        const bonus = kind === 'straightFlush' ? 4 : kind === 'quads' ? 3 : kind === 'house' ? 2 : kind === 'flush' ? 1 : 0
        const first = 31 - Math.clz32(mask & -mask)
        choices[first].push({ mask, group: { cards, label: labels[kind] }, score: 100 * n - 10 + bonus })
      }
    }
    if (n === (mode === 'pairs' ? 2 : mode === 'triples' ? 3 : 5)) return
    for (let i = from; i < hand.length; i++) {
      subset.push(hand[i])
      visit(i + 1, mask | (1 << i))
      subset.pop()
    }
  }
  visit(0, 0)
  const memo = new Map<number, Plan>()
  function solve(mask: number): Plan {
    if (!mask) return empty
    const old = memo.get(mask)
    if (old) return old
    let best = solve(mask & (mask - 1))
    for (const choice of choices[31 - Math.clz32(mask & -mask)]) {
      if ((mask & choice.mask) !== choice.mask) continue
      const tail = solve(mask ^ choice.mask)
      const score = tail.score + choice.score
      if (score > best.score) best = { score, groups: [choice.group, ...tail.groups] }
    }
    memo.set(mask, best)
    return best
  }
  return solve((1 << hand.length) - 1).groups
}

type Plan = { score: number; groups: Group[] }
const empty: Plan = { score: 0, groups: [] }
const ranks = Array.from({ length: 13 }, (_, i) => 14 - i)
const aceLow = [...ranks, 14]
type Pattern = { ranks: number[]; width: number; label: Words }
function patterns(game: LayoutGame, mode: LayoutMode) {
  const list: Pattern[] = []
  const guan = game === 'guandan'
  const run = guan ? aceLow : ranks.slice(0, -1)
  function sequences(width: number, minimum: number, label: Words) {
    for (let n = guan ? minimum : run.length; n >= minimum; n--) {
      for (let start = 0; start + n <= run.length; start++) list.push({ ranks: run.slice(start, start + n), width, label })
    }
  }
  if (mode === 'smart' || mode === 'straight') sequences(1, 5, straight)
  if (mode === 'smart' || mode === 'pairs') {
    sequences(2, 3, guan ? words('木板', 'Three pairs') : words('连对', 'Pair run'))
    for (const rank of ranks) list.push({ ranks: [rank], width: 2, label: pair })
  }
  if (mode === 'smart' || mode === 'triples') {
    if (guan) sequences(3, 2, words('钢板', 'Two triples'))
    else if (game === 'doudizhu') sequences(3, 2, words('飞机', 'Airplane'))
    else sequences(3, 3, words('连三同张', 'Triple run'))
    for (const rank of ranks) list.push({ ranks: [rank], width: 3, label: triple })
  }
  return list
}

/** After whole bombs are set aside, only 0–3 cards per rank remain. Equivalent copies share a search state. */
function rankGroups(game: LayoutGame, mode: LayoutMode, hand: Card[], wild: Card[]) {
  const bins = buckets(hand)
  const candidates = patterns(game, mode)
  const byRank = bins.map((_, rank) => candidates.filter(p => p.ranks.includes(rank)))
  const memo = new Map<string, Plan>()
  function solve(counts: number[], free: number): Plan {
    const pivot = ranks.find(rank => counts[rank])
    if (pivot === undefined) {
      return free === 2 && (mode === 'pairs' || mode === 'smart')
        ? { score: 190, groups: [{ cards: wild, label: pair }] } : empty
    }
    const key = counts.join('') + free
    const old = memo.get(key)
    if (old) return old
    const skip = counts.slice()
    skip[pivot] = 0
    let best = solve(skip, free)
    for (const p of byRank[pivot]) {
      const next = counts.slice()
      let left = free
      for (const rank of p.ranks) {
        left -= Math.max(0, p.width - counts[rank])
        if (left < 0) break
        next[rank] = Math.max(0, counts[rank] - p.width)
      }
      if (left < 0) continue
      const tail = solve(next, left)
      // Cover the most cards, then prefer fewer plays. Never give a wild a joker's rank.
      const score = tail.score + p.ranks.length * p.width * 100 - 10
      if (score <= best.score) continue
      let unused = free
      const cards = p.ranks.flatMap(rank => {
        const copy = bins[rank].slice(next[rank], counts[rank])
        while (copy.length < p.width) copy.push(wild[--unused])
        return copy
      })
      const detail = p.ranks.length === 1 ? rankName(p.ranks[0]) : rankName(p.ranks.at(-1)!) + '–' + rankName(p.ranks[0])
      best = { score, groups: [{ cards, label: named(p.label, detail) }, ...tail.groups] }
    }
    memo.set(key, best)
    return best
  }
  return solve(bins.map(bin => bin.length), wild.length).groups
}

/** Use printed ranks for runs, including an ace below two. Prefer a natural straight flush to spending a wild. */
function guanFlushes(cards: Card[], wild: Card[]) {
  const groups: Group[] = []
  for (let cost = 0; cost <= 2; cost++) {
    for (const suit of ['S', 'H', 'C', 'D']) {
      const bins = buckets(cards.filter(c => c.suit === suit))
      for (let start = 0; start + 5 <= aceLow.length; start++) {
        const row = aceLow.slice(start, start + 5)
        while (cost <= wild.length && row.filter(rank => !bins[rank].length).length === cost) {
          groups.push({ cards: row.map(rank => bins[rank].pop() ?? wild.pop()!),
            label: named(straightFlush, rankName(row[4]) + '–' + rankName(row[0])) })
        }
      }
    }
    cards = without(cards, groups)
  }
  return groups
}

function climbingGroups(game: LayoutGame, mode: LayoutMode, hand: Card[], level: number) {
  const bombs: Group[] = []
  const jokers = hand.filter(card => card.suit === 'J')
  if (game === 'doudizhu' && jokers.length === 2) bombs.push({ cards: jokers, label: words('火箭', 'Rocket') })
  if (jokers.length === 4) bombs.push({ cards: jokers,
    label: game === 'guandan' ? words('四大天王', 'Four jokers') : words('天王炸', 'Four jokers') })
  const bomb = (row: Card[]) => ({ cards: row, label: named(words('炸弹', 'Bomb'), rankName(row[0].rank)) })
  const byRank = buckets(hand)
  for (const rank of ranks) if (byRank[rank].length >= 4) bombs.push(bomb(byRank[rank]))
  const rest = without(hand, bombs)
  const isWild = (card: Card) => game === 'guandan' && card.suit === 'H' && natural(card) === level
  const wild = rest.filter(isWild)
  let plain = rest.filter(c => !isWild(c))
  const flushes: Group[] = []
  if (game === 'guandan' && mode !== 'pairs' && mode !== 'triples') {
    flushes.push(...guanFlushes(plain, wild))
    plain = without(plain, flushes)
  }
  if (game === 'guandan' && (mode === 'smart' || mode === 'bombs')) {
    const remaining = buckets(plain)
    for (const count of [3, 2]) for (const rank of ranks) {
      const row = remaining[rank]
      if (row.length === count && wild.length >= 4 - count) {
        bombs.push(bomb([...row, ...wild.splice(0, 4 - count)]))
      }
    }
    plain = without(plain, bombs)
    if (mode === 'bombs' && wild.length) {
      const largest = bombs.filter(g => g.cards[0].suit !== 'J').sort((a, b) => b.cards.length - a.cards.length)[0]
      if (largest) largest.cards.push(...wild.splice(0))
    }
  }
  if (mode === 'bombs') return [...bombs, ...flushes]
  if (mode === 'flush') return [...flushes, ...bombs]
  const groups = [...rankGroups(game, mode, plain, wild)]
  if (mode === 'smart' || mode === 'pairs') {
    for (const rank of [17, 16]) {
      const cards = plain.filter(c => c.rank === rank)
      if (cards.length === 2) groups.push({ cards, label: pair })
    }
  }
  groups.sort((a, b) => b.cards.length - a.cards.length)
  return mode === 'smart' ? [...bombs, ...flushes, ...groups] : [...flushes, ...groups, ...bombs]
}

/** Group possible leads, independent of whose turn it is and of the current target. Unused cards stay in table order. */
export function layoutHand(game: LayoutGame, state: TableState, mode: LayoutMode): HandLayout {
  const contract = state as TractorState
  const byTrump = game === 'tractor' && mode !== 'rank' && mode !== 'suit'
  const order = (c: Card) => game === 'guandan' ? guandan.cardOrder!(state as GuandanState, c)
    : byTrump ? tractor.cardOrder!(contract, c) : game === 'tractor' ? natural(c) : c.rank
  const hand = state.hands[0].slice().sort((a, b) => {
    const suit = suitOrder[b.suit] - suitOrder[a.suit]
    if (byTrump) {
      const main = Number(tractorTrump(contract, b)) - Number(tractorTrump(contract, a))
      if (main) return main
      if (!tractorTrump(contract, a) && suit) return suit
    }
    if (mode === 'suit' && suit) return suit
    return order(b) - order(a) || suit || a.id - b.id
  })
  if (mode === 'rank' || mode === 'suit' || mode === 'trump') return { cards: hand, groups: [] }
  const groups = game === 'tractor' ? tractorGroups(contract, hand, mode)
    : game === 'big-two' ? bigTwoGroups(hand, mode)
    : climbingGroups(game, mode, hand, (state as GuandanState).level)
  return {
    cards: [...groups.flatMap(g => g.cards), ...without(hand, groups)],
    groups: groups.map(g => ({ label: g.label, ids: g.cards.map(c => c.id) })),
  }
}
