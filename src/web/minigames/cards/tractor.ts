// Four-player, double-pack Sheng Ji. Rules reference: https://www.pagat.com/kt5/tractor.html
import { arcadeRandom } from '../arcadeRandom'
import { makeDeck, rankName, shuffled, words, type Card, type CardEngine, type Lead, type Suit, type TableState } from './table'

type Color = Exclude<Suit, 'J'>
type Trump = Color | null
type Contract = { level: number; trump: Trump }
type Shape = { kind: 'single' | 'pair' | 'tractor' | 'throw'; pairs: number; high: number }
type Declaration = { seat: number; strength: number; cards: Card[] }
export type TractorState = TableState & Contract & {
  dealer: number; freeDealer: boolean; kitty: Card[]; buried: Card[]; declaration: Declaration | null; passes: number
  trick: Lead[]; lastTrick: Lead[]; attackPoints: number; bottomBonus: number
  winningTeam?: number; champion?: number
}

const seats = [words('你', 'You'), words('右家', 'Right'), words('搭档', 'Partner'), words('左家', 'Left')]
const suits: Color[] = ['D', 'C', 'H', 'S']
const symbols = { D: '♦', C: '♣', H: '♥', S: '♠', J: '★' }
const names = { single: words('单张', 'Single'), pair: words('对子', 'Pair'), tractor: words('拖拉机', 'Tractor'), throw: words('甩牌', 'Throw') }
const natural = (c: Card) => c.rank === 15 ? 2 : c.rank
const points = (c: Card) => c.rank === 5 ? 5 : c.rank === 10 || c.rank === 13 ? 10 : 0
const tally = (cards: Card[]) => cards.reduce((sum, card) => sum + points(card), 0)
const face = (c: Card) => c.suit + c.rank
export const tractorTrump = (s: Contract, c: Card) => c.suit === 'J' || c.suit === s.trump || natural(c) === s.level
const color = (s: Contract, c: Card) => tractorTrump(s, c) ? 'T' : c.suit

/** Consecutive strength indices skip the level in ordinary suits. Off-suit level cards tie. */
function strength(s: Contract, card: Card) {
  if (card.suit === 'J') return (s.trump ? 14 : 13) + card.rank - 16
  const rank = natural(card)
  if (rank === s.level) return card.suit === s.trump ? 13 : 12
  return rank - 2 - Number(rank > s.level)
}
function pairs(cards: Card[]) {
  const first = new Map<string, Card>(), result: Card[][] = []
  for (const card of cards) {
    const key = face(card), other = first.get(key)
    if (other) result.push([other, card])
    else first.set(key, card)
  }
  return result
}
function runs(s: Contract, groups: Card[][], size: number) {
  const byStrength = new Map(groups.map(pair => [strength(s, pair[0]), pair]))
  const result: Card[][] = []
  for (const low of byStrength.keys()) {
    const cards: Card[] = []
    for (let i = 0; i < size && byStrength.has(low + i); i++) cards.push(...byStrength.get(low + i)!)
    if (cards.length === 2 * size) result.push(cards)
  }
  return result
}
export function tractorShape(s: Contract, cards: Card[]): Shape | undefined {
  if (!cards.length || !cards.every(c => color(s, c) === color(s, cards[0]))) return
  const groups = pairs(cards), high = Math.max(...cards.map(c => strength(s, c)))
  if (cards.length === 1) return { kind: 'single', pairs: 0, high }
  if (cards.length === 2 && groups.length === 1) return { kind: 'pair', pairs: 1, high }
  if (groups.length * 2 === cards.length && runs(s, groups, groups.length).length) return { kind: 'tractor', pairs: groups.length, high }
  return { kind: 'throw', pairs: groups.length, high }
}
function without(cards: Card[], used: Card[]) {
  const ids = new Set(used.map(c => c.id))
  return cards.filter(c => !ids.has(c.id))
}
/** Resolve mixed leads into longest tractors first, then pairs, then single cards. */
function components(s: Contract, cards: Card[]) {
  let remaining = cards
  const parts: Card[][] = []
  for (let count = Math.floor(cards.length/2); count >= 2; count--) {
    let sequence: Card[] | undefined
    while ((sequence = runs(s,pairs(remaining),count).sort((a,b) => strength(s,a[0]) - strength(s,b[0]))[0])) {
      parts.push(sequence)
      remaining = without(remaining,sequence)
    }
  }
  const doubles = pairs(remaining)
  return [...parts, ...doubles, ...without(remaining,doubles.flat()).map(c => [c])]
}
function tractorLengths(s: Contract, lead: Card[], shape: Shape) {
  if (shape.kind === 'tractor') return [shape.pairs]
  return shape.kind === 'throw' ? components(s,lead).filter(part => part.length >= 4).map(part => part.length/2) : []
}
/** When several runs overlap, satisfy longer requested runs first without spending pairs twice. */
function matchRuns(s: Contract, groups: Card[][], lengths: number[], highest = false): { mask: number; cards: Card[][] } {
  if (!lengths.length) return { mask: 0, cards: [] }
  const [length, ...rest] = lengths
  const options = runs(s,groups,length).sort((a,b) => (highest ? -1 : 1) * (strength(s,a[0]) - strength(s,b[0])))
  if (!options.length) return matchRuns(s,groups,rest,highest)
  let best: { mask: number; cards: Card[][] } | undefined
  for (const sequence of options) {
    const tail = matchRuns(s,groups.filter(pair => !sequence.includes(pair[0])),rest,highest)
    const mask = (1 << rest.length) | tail.mask
    if (!best || mask > best.mask) best = { mask, cards: [sequence,...tail.cards] }
  }
  return best!
}
function challengedThrow(s: TractorState, cards: Card[]) {
  const parts = components(s,cards)
    .sort((a, b) => a.length - b.length || strength(s, a[0]) - strength(s, b[0]))
  const others = s.hands.filter((_, seat) => seat !== s.turn).map(hand => hand.filter(c => color(s, c) === color(s, cards[0])))
  return parts.find(part => others.some(hand => {
    const rivals = part.length === 1 ? hand : part.length === 2 ? pairs(hand).map(pair => pair[0])
      : runs(s,pairs(hand),part.length/2).map(run => run[0])
    return rivals.some(c => strength(s,c) > strength(s,part[0]))
  }))
}
export function followsTractor(s: Contract, lead: Card[], hand: Card[], cards: Card[]) {
  if (cards.length !== lead.length || !cards.length) return false
  const suit = color(s, lead[0]), same = hand.filter(c => color(s, c) === suit), given = cards.filter(c => color(s, c) === suit)
  if (given.length !== Math.min(same.length, lead.length)) return false
  const demand = tractorShape(s, lead)!
  if (!demand.pairs || given.length === same.length) return true
  const available = pairs(same)
  if (pairs(given).length < Math.min(available.length, demand.pairs)) return false
  const lengths = tractorLengths(s,lead,demand)
  return matchRuns(s,pairs(given),lengths).mask === matchRuns(s,available,lengths).mask
}
/** Negative scores cannot win. A valid trump play outranks every play in the led side suit. */
function trickStrength(s: Contract, lead: Card[], cards: Card[]) {
  const shape = tractorShape(s, cards), demand = tractorShape(s, lead)!
  if (!shape) return -1
  const suit = color(s, cards[0])
  if (suit !== 'T' && suit !== color(s, lead[0])) return -1
  if (demand.kind === 'throw') {
    if (shape.pairs < demand.pairs) return -1
    // A successful top-card throw can only be overtrumped.
    if (suit === color(s, lead[0]) && cards !== lead) return -1
    const lengths = tractorLengths(s,lead,demand)
    if (lengths.length) {
      const matches = matchRuns(s,pairs(cards),lengths,true)
      if (matches.cards.length !== lengths.length) return -1
      return (suit === 'T' ? 100 : 0) + strength(s,matches.cards[0][0])
    }
    if (demand.pairs) return (suit === 'T' ? 100 : 0) + Math.max(...pairs(cards).map(p => strength(s, p[0])))
  } else if (shape.kind !== demand.kind) return -1
  return (suit === 'T' ? 100 : 0) + shape.high
}
function winningPlay(s: Contract, trick: Lead[]) {
  return trick.reduce((best, play) => trickStrength(s, trick[0].cards, play.cards) > trickStrength(s, trick[0].cards, best.cards) ? play : best)
}

function newDeal(levels: number[], dealer: number, round: number, freeDealer: boolean, random: () => number): TractorState {
  const deck = shuffled(makeDeck(2), random)
  return { hands: seats.map((_, i) => deck.slice(25 * i, 25 * (i + 1))), kitty: deck.slice(100), buried: [],
    level: levels[dealer], trump: null, scores: levels, dealer, freeDealer, round,
    trick: [], lastTrick: [], declaration: null, passes: 0, attackPoints: 0, bottomBonus: 0, order: [],
    phase: 'bid', turn: dealer, target: null, message: words('亮级牌定主，对子可反主，或选择不亮。', 'Declare a level card, overcall with a pair, or pass.') }
}
function declarations(s: TractorState) {
  const result: { id: string; label: Lead['label']; value: Declaration }[] = []
  if (s.declaration?.seat === s.turn) return result
  const current = s.declaration?.strength ?? 0
  const add = (cards: Card[], power: number) => {
    if (power <= current) return
    const first = cards[0], name = first.suit === 'J' ? rankName(first.rank) : symbols[first.suit] + rankName(first.rank)
    result.push({ id: 'declare-' + first.suit + '-' + first.rank + '-' + power,
      label: words((current ? '反主 ' : '亮主 ') + name + (cards.length === 2 ? ' ×2' : ''), (current ? 'Overcall ' : 'Declare ') + name + (cards.length === 2 ? ' ×2' : '')),
      value: { seat: s.turn, cards, strength: power } })
  }
  const hand = s.hands[s.turn]
  for (const suit of suits) {
    const matches = hand.filter(c => c.suit === suit && natural(c) === s.level)
    if (matches.length) add([matches[0]], 1)
    if (matches.length === 2) add(matches, 2)
  }
  for (const pair of pairs(hand.filter(c => c.suit === 'J'))) add(pair, pair[0].rank === 17 ? 4 : 3)
  return result
}
function closeAuction(s: TractorState): TractorState {
  const first = s.declaration?.cards[0] ?? s.kitty.find(c => natural(c) === s.level)
    ?? [...s.kitty].filter(c => c.suit !== 'J').sort((a,b) => natural(b) - natural(a))[0]
  const trump = first.suit === 'J' ? null : first.suit
  const dealer = s.freeDealer ? s.declaration?.seat ?? s.dealer : s.dealer
  const badges = seats.map((_, i) => i === dealer ? words('庄家', 'Dealer')
    : i % 2 === dealer % 2 ? words('守庄', 'Defending') : words('抓分', 'Attacking'))
  return { ...s, trump, dealer, badges, phase: 'exchange', turn: dealer,
    hands: s.hands.map((hand,i) => i === dealer ? [...hand, ...s.kitty] : hand), kitty: [], exposed: [],
    message: words('庄家从手中选八张扣底。', 'The dealer must bury eight cards.') }
}
function settle(s: TractorState, winner: number, last: Lead[]): TractorState {
  const bonus = winner % 2 !== s.dealer % 2 ? 2 * last[0].cards.length * tally(s.buried) : 0
  const attackPoints = s.attackPoints + bonus
  const team = attackPoints >= 80 ? 1 - s.dealer % 2 : s.dealer % 2
  const gain = attackPoints >= 80 ? Math.floor((attackPoints - 80) / 40) : attackPoints === 0 ? 3 : attackPoints < 40 ? 2 : 1
  const scores = s.scores.map((rank,i) => i % 2 === team ? Math.min(14, rank + gain) : rank)
  const champion = s.scores[team] === 14 && gain > 0 ? team : undefined
  const side = team === 0 ? words('我方', 'Your team') : words('对方', 'Opponents')
  return { ...s, phase: 'finished', winningTeam: team, champion, scores, exposed: s.buried, attackPoints, bottomBonus: bonus,
    message: words(`抓分方共 ${attackPoints} 分（抠底 +${bonus}），${side.zh}获胜${champion !== undefined ? '并打过 A' : '，升 ' + gain + ' 级'}。`,
      `Attackers scored ${attackPoints} (kitty +${bonus}). ${side.en} won${champion !== undefined ? ' the match on aces' : ' and advanced ' + gain + ' levels'}.`) }
}
function play(s: TractorState, selected: Card[]): TractorState | undefined {
  if (!selected.length) return
  let cards = selected
  let label: Lead['label'], shortened = false
  if (!s.trick.length) {
    const shape = tractorShape(s, cards)
    if (!shape) return
    if (shape.kind === 'throw') {
      const challenged = challengedThrow(s, cards)
      if (challenged) { cards = challenged; shortened = true }
    }
    label = shortened ? words('甩牌被挡', 'Challenged throw') : names[tractorShape(s, cards)!.kind]
  } else {
    if (!followsTractor(s, s.trick[0].cards, s.hands[s.turn], cards)) return
    label = words('跟牌', 'Follow')
  }
  const lead: Lead = { seat: s.turn, cards, label }
  const trick = [...s.trick, lead], hands = s.hands.map((hand,i) => i === s.turn ? without(hand,cards) : hand)
  if (trick.length < 4) return { ...s, trick, hands, turn: (s.turn + 1) % 4, target: trick[0],
    message: shortened ? words('甩牌被挡，改出其中可被压过的一组。', 'The throw was challenged. Its vulnerable component leads.')
      : words('依首引的门类、张数与牌型跟牌。', 'Follow the suit, card count and structure of the lead.') }
  const winner = winningPlay(s, trick).seat, score = tally(trick.flatMap(p => p.cards))
  const attackPoints = s.attackPoints + (winner % 2 !== s.dealer % 2 ? score : 0)
  const next = { ...s, trick: [], lastTrick: trick, hands, turn: winner, target: null, attackPoints,
    message: words(`${seats[winner].zh}赢下这墩（${score} 分），继续领出。`, `${seats[winner].en} won the trick (${score} points) and leads.`) }
  return hands[winner].length ? next : settle(next, winner, trick)
}
function act(s: TractorState, action: string, ids: number[]): TractorState | undefined {
  if (s.phase === 'bid') {
    const bid = declarations(s).find(item => item.id === action)
    if (!bid && action !== 'decline') return
    const declaration = bid?.value ?? s.declaration, passes = bid ? 0 : s.passes + 1
    const next = { ...s, declaration, passes, exposed: declaration?.cards, turn: (s.turn + 1) % 4,
      message: bid?.label ?? words('不亮，轮到下家。', 'Passed. Next seat to declare.') }
    return passes >= (declaration ? 3 : 4) ? closeAuction(next) : next
  }
  const wanted = new Set(ids), cards = s.hands[s.turn].filter(c => wanted.has(c.id))
  if (cards.length !== ids.length) return
  if (s.phase === 'exchange' && action === 'bury' && cards.length === 8) {
    return { ...s, buried: cards, hands: s.hands.map((h,i) => i === s.turn ? without(h,cards) : h), phase: 'play',
      message: words('庄家领出，开始抓分。', 'The dealer leads the first trick.') }
  }
  if (s.phase === 'play' && action === 'play') return play(s, cards)
}

function botLead(s: TractorState, hand: Card[]) {
  const choices: Card[][] = hand.map(card => [card])
  for (const suit of ['T', ...suits]) {
    const groups = pairs(hand.filter(c => color(s,c) === suit))
    choices.push(...groups)
    for (let size = 2; size <= groups.length; size++) {
      const sequences = runs(s,groups,size)
      if (!sequences.length) break
      choices.push(...sequences)
    }
  }
  const value = (cards: Card[]) => cards.length * 12 + strength(s,cards[0]) - (color(s,cards[0]) === 'T' ? 8 : 0) - tally(cards) * .65
  return choices.reduce((a,b) => value(a) >= value(b) ? a : b)
}
function botFollow(s: TractorState, hand: Card[]) {
  const lead = s.trick[0].cards, count = lead.length, demand = tractorShape(s, lead)!
  const suit = color(s,lead[0]), same = hand.filter(c => color(s,c) === suit)
  const candidates: Card[][] = []
  const cost = (c: Card) => strength(s,c) + (tractorTrump(s,c) ? 18 : 0)
  // Consider cheap discards, winners, feeding points to our partner, and holding points back.
  for (const weight of [cost, (c: Card) => -cost(c), (c: Card) => -4 * points(c) + cost(c), (c: Card) => 4 * points(c) + cost(c)]) {
    const order = (a: Card,b: Card) => weight(a) - weight(b) || a.id - b.id
    const pool = same.length ? same : hand.filter(c => tractorTrump(s,c))
    let prefix: Card[] = []
    if (demand.pairs && pool.length) {
      const groups = pairs(pool).sort((a,b) => order(a[0],b[0]))
      const { cards: sequences } = matchRuns(s,groups,tractorLengths(s,lead,demand),weight === cost ? false : true)
      prefix = sequences.flat()
      const otherPairs = groups.filter(pair => !prefix.includes(pair[0]))
      prefix.push(...otherPairs.slice(0,demand.pairs - prefix.length/2).flat())
    }
    const preferred = [...prefix, ...without(pool,prefix).sort(order)]
    const cards = [...preferred, ...without(hand,preferred).sort(order)].slice(0,count)
    candidates.push(cards)
    if (!same.length) candidates.push([...hand].sort(order).slice(0,count))
  }
  // Singles and pairs are cheap enough to consider every possible winning rank.
  const eligible = same.length ? same : hand
  if (count === 1) candidates.push(...eligible.map(c => [c]))
  if (demand.kind === 'pair') candidates.push(...pairs(eligible))
  const tablePoints = tally(s.trick.flatMap(p => p.cards))
  const bestOnTable = winningPlay(s,s.trick), bestStrength = trickStrength(s,lead,bestOnTable.cards)
  const value = (cards: Card[]) => {
    const wins = trickStrength(s,lead,cards) > bestStrength
    const ourTrick = wins || bestOnTable.seat % 2 === s.turn % 2
    return (ourTrick ? tablePoints + tally(cards) + 5 : -tally(cards)) - cards.reduce((a,c) => a + cost(c) * .16,0)
  }
  return candidates.reduce((a,b) => value(a) >= value(b) ? a : b)
}
function hint(s: TractorState) {
  const hand = s.hands[s.turn]
  if (s.phase === 'exchange') {
    const groups = new Set(pairs(hand).flat().map(c => c.id))
    const value = (c: Card) => 4 * points(c) + strength(s,c) + Number(tractorTrump(s,c)) * 40 + Number(groups.has(c.id)) * 12
    return [...hand].sort((a,b) => value(a) - value(b)).slice(0,8).map(c => c.id)
  }
  if (s.phase !== 'play') return []
  return (s.trick.length ? botFollow(s,hand) : botLead(s,hand)).map(c => c.id)
}
function bot(s: TractorState) {
  if (s.phase === 'finished') return s
  if (s.phase === 'bid') {
    const hand = s.hands[s.turn], bids = declarations(s)
    const value = (bid: typeof bids[number]) => bid.value.strength * 6 + hand.filter(c => c.suit === bid.value.cards[0].suit).length
    const best = bids.sort((a,b) => value(b) - value(a))[0]
    return act(s, best?.id ?? 'decline',[])!
  }
  return act(s,s.phase === 'exchange' ? 'bury' : 'play',hint(s))!
}
function stage(number: number, seed: number) {
  const dealer = (number - 1) % 4, level = 2 + (number - 1) % 13
  let s = newDeal([level,level,level,level],dealer,1,false,arcadeRandom(seed))
  // The opening chapters resume authentic deals at a trick boundary, with the score and buried kitty intact.
  if (number <= 40) {
    const remaining = 4 + Math.floor((number - 1) / 2)
    while (s.phase !== 'play') s = bot(s)
    let lastLead = s
    while (s.trick.length || s.hands[0].length > remaining) {
      if (!s.trick.length) lastLead = s
      s = bot(s)
      if (s.phase === 'finished') return lastLead
    }
  }
  return s
}
export const tractor: CardEngine<TractorState> = {
  goal(s) {
    if (s.phase === 'bid') return words('亮级牌选主花色，也可以不亮。', 'Show a level card to pick the trump suit, or pass.')
    if (s.phase === 'exchange') return words('庄家扣 8 张底牌。5、10、K 都有分，留意末墩抠底。', 'Bury eight cards. Fives, tens and kings can score a kitty bonus on the last trick.')
    return s.dealer % 2 === 0
      ? words('守住分牌，让对手拿不到 80 分。5 计 5 分，10 和 K 各计 10 分。', 'Keep attackers below 80. Fives score 5, tens and kings score 10.')
      : words('抢到 80 分就赢。5 计 5 分，10 和 K 各计 10 分。', 'Take 80 points to win. Fives score 5, tens and kings score 10.')
  },
  preview(s, cards) {
    const lead = s.trick[0]
    if (lead) return followsTractor(s, lead.cards, s.hands[s.turn], cards) ? words('跟牌', 'Follow') : undefined
    // A mixed throw may be challenged. Only resolve that after the player commits.
    const shape = tractorShape(s, cards)
    return shape && names[shape.kind]
  },
  start(previous) {
    if (previous?.phase === 'finished' && previous.champion === undefined) {
      const dealer = (previous.dealer + (previous.winningTeam === previous.dealer % 2 ? 2 : 1)) % 4
      return newDeal([...previous.scores],dealer,previous.round+1,false,Math.random)
    }
    return newDeal([2,2,2,2],0,1,true,Math.random)
  },
  stage, act, bot, hint,
  won: s => s.phase === 'finished' && s.winningTeam === 0,
  actions: s => s.phase === 'bid' ? [...declarations(s).map(({id,label}) => ({id,label})), { id: 'decline', label: words('不亮', 'Pass declaration') }]
    : s.phase === 'exchange' ? [{id:'bury', label: words('扣底（8张）', 'Bury 8 cards'),cardCount:8}] : [],
  trump: tractorTrump,
  cardOrder: (s,c) => Number(tractorTrump(s,c))*20 + strength(s,c),
  cardMark: (s,c) => {
    const level = natural(c) === s.level
    const mark = level ? words('级', 'Lv') : tractorTrump(s,c) ? words('主', 'T') : undefined
    return points(c) ? words((mark?.zh ?? '') + points(c) + '分', (mark?.en ?? '') + points(c) + 'pt') : mark
  },
  handGuide(s, selected) {
    const bid = s.phase === 'bid', declared = s.declaration?.cards[0].suit
    const suit = bid ? declared === 'J' ? null : declared : s.trump
    const symbol = suit ? symbols[suit] : ''
    const name = suit ? { S: '黑桃', H: '红桃', C: '梅花', D: '方块' }[suit] : ''
    const level = rankName(s.level)
    const contract = {
      badge: words((suit === undefined ? '待亮主' : (bid ? '暂定' : suit ? '主牌 ' : '') + (symbol + name || '无主')) + ' · 打 ' + level,
        (suit === undefined ? 'Declaring' : (bid ? 'Bid ' : '') + (symbol ? 'Trump ' + symbol : 'No trump suit')) + ' · Lv ' + level),
      red: suit === 'D' || suit === 'H',
    }
    if (s.phase === 'exchange' && s.turn === 0) return { ...contract,
      message: words('底分 ' + tally(selected) + ' · 主牌 ' + selected.filter(c => tractorTrump(s,c)).length + ' 张',
        'Kitty ' + tally(selected) + ' pts · ' + selected.filter(c => tractorTrump(s,c)).length + ' trumps') }
    const lead = s.trick[0]?.cards
    if (s.phase !== 'play' || !lead || s.turn !== 0) return contract
    const led = color(s, lead[0])
    const inSuit = (card: Card) => color(s, card) === led
    const hand = s.hands[0], same = hand.filter(inSuit)
    const count = lead.length, missing = count - same.length
    const follow = led === 'T' ? words('主牌', 'trumps') : words(symbols[led], symbols[led])
    const demand = tractorShape(s, lead)!
    const matchingPairs = pairs(same)
    const lengths = tractorLengths(s,lead,demand)
    const pairsHeld = Math.min(demand.pairs, matchingPairs.length)
    const run = lengths.some(n => runs(s,matchingPairs,n).length)
    const shape = run ? words(' · 跟拖拉机', ' · Match tractor') : pairsHeld
      ? words(' · 跟 ' + pairsHeld + ' 对', ' · ' + pairsHeld + ' pair(s)') : words('', '')
    const trumps = hand.filter(c => tractorTrump(s,c)), trumpPairs = pairs(trumps)
    const canRuff = !same.length && led !== 'T' && trumps.length >= count &&
      trumpPairs.length >= demand.pairs && matchRuns(s,trumpPairs,lengths).cards.length === lengths.length
    const current = winningPlay(s,s.trick).seat
    const pointsOnTable = tally(s.trick.flatMap(play => play.cards))
    const trick = words(`${seats[current].zh}暂大 · ${pointsOnTable} 分`, `${seats[current].en} ahead · ${pointsOnTable} pts`)
    const instruction = !same.length ? words('缺门，垫 ' + count + ' 张' + (canRuff ? '或用同型主牌毙' : ''),
      'Void. Discard ' + count + (canRuff ? ' or trump in shape' : ''))
      : missing > 0 ? words('跟完 ' + follow.zh + '，再垫 ' + missing + ' 张', 'All ' + follow.en + ' + ' + missing + ' discards')
      : words('跟 ' + follow.zh + ' ' + count + ' 张' + shape.zh, 'Follow ' + count + ' ' + follow.en + shape.en)
    return { ...contract,
      unavailable: missing <= 0 ? hand.filter(c => !inSuit(c)).map(c => c.id) : [],
      required: missing >= 0 ? same.map(c => c.id) : [],
      message: words(instruction.zh + ' · ' + trick.zh, instruction.en + ' · ' + trick.en) }
  },
  detail(s) {
    const suit = s.phase === 'bid' ? words('亮主中','declaring') : s.trump ? words(symbols[s.trump],symbols[s.trump]) : words('无主','no suit')
    const goal = s.phase === 'bid' && s.freeDealer ? words('亮主者坐庄','Declarer becomes dealer')
      : s.dealer % 2 === 0 ? words('我方守庄','Your team defends') : words('我方抓分','Your team attacks')
    return words(`打 ${rankName(s.level)} · ${suit.zh} · ${goal.zh} · 抓分 ${s.attackPoints}/80`,
      `Rank ${rankName(s.level)} · ${suit.en} · ${goal.en} · Attack ${s.attackPoints}/80`)
  },
  rules: [
    words('四人对家搭档，两副牌，每人25张，底牌8张。5值5分，10和K各值10分。抓分方争取80分上台，庄家与搭档守庄。', 'Opposite seats are partners. Two packs deal 25 cards each and an eight-card kitty. Fives score 5, tens and kings 10. The opponents need 80 to take the deal.'),
    words('发完牌后轮流亮主。单张级牌亮主，同花级牌对子可反单张，对小王、对大王依次可反无主。无人亮主时以底牌中首张级牌或最高普通牌花色定主。', 'Declare after the deal. Show a level card for its suit, an identical level pair to overcall a single, or matching jokers for no trump suit. High jokers beat low jokers. All passes turn up the kitty for a suit.'),
    words('庄家拿底后扣回8张并领出。主牌从大到小为大王、小王、正级、副级、主花色A至2；无主时只有王和级牌是主。等级从2升至A。', 'The dealer picks up the kitty, buries eight and leads. Trumps descend from big jokers to small jokers, suited level, other level cards, then the trump suit from ace down. With no trump suit, only jokers and level cards are trump.'),
    words('可领单张、同花同点对子或同门连续对子。级牌从原花色抽走，邻接牌可以跨过它。必须跟足首引门类和张数，能跟同长度拖拉机须跟，否则尽量跟足对子。缺门可用同型全主毙牌。', 'Lead a single, an identical pair, or consecutive pairs of one effective suit. Sequences skip the level rank. Follow as much of the suit as possible, matching a full tractor if held or supplying as many pairs as possible. A matching trump play can ruff when void.'),
    words('同门甩牌按长拖拉机、对子、单张分组。若一组能被别人同门同型压住，就只出最小的可压组。跟甩先配拖拉机，再配对子；全主毙甩也须配齐。', 'Throws group the longest tractors first, then pairs and singles. A failed throw leads only its weakest vulnerable group. Follow the tractors and pairs where possible. Trumping a throw must match all its components.'),
    words('赢墩者继续领出。抓分方赢末墩时，底分乘以末墩首引张数的两倍。抓0分守庄方升3级，5–35分升2级，40–75分升1级。抓到80分换庄，超过80后每多40分升1级。', 'The trick winner leads next. If the attackers take the last trick, kitty points score twice the length of its lead. At 0, 5–35 or 40–75 points the defenders gain 3, 2 or 1 levels. At 80 the attackers take over, gaining a level per further 40.'),
    words('守庄成功由对家接庄，换庄时轮到庄家下家。升至A后，须再赢得一级才能过A结束比赛。', 'On a successful defense the dealer’s partner deals next. A takeover passes the deal to the next seat. After reaching ace, a further level wins the match.'),
  ],
}
export default tractor
