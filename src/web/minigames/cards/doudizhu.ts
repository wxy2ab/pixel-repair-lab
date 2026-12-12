import { makeDeck, shuffled, stageDeal, words, type Card, type CardEngine, type TableAction, type TableState } from './table'

const names = {
  single: words('单张', 'Single'), pair: words('对子', 'Pair'), triple: words('三张', 'Triple'),
  tripleSingle: words('三带一', 'Triple with a single'), triplePair: words('三带一对', 'Triple with a pair'),
  straight: words('顺子', 'Straight'), pairRun: words('连对', 'Pair run'), plane: words('飞机', 'Airplane'),
  planeSingles: words('飞机带单', 'Airplane with singles'), planePairs: words('飞机带对', 'Airplane with pairs'),
  quadSingles: words('四带两单', 'Four with two singles'), quadPairs: words('四带两对', 'Four with two pairs'),
  bomb: words('炸弹', 'Bomb'), rocket: words('火箭', 'Rocket'),
}
type PatternKind = keyof typeof names
export type LandlordPattern = { kind: PatternKind; rank: number; length: number }

function histogram(ranks: readonly number[]) {
  const counts = new Map<number, number>()
  for (const rank of ranks) counts.set(rank, (counts.get(rank) ?? 0) + 1)
  return counts
}

export function landlordPattern(ranks: readonly number[]): LandlordPattern | undefined {
  const counts = histogram(ranks)
  const groups = [...counts].sort(([a], [b]) => a - b)
  if (!groups.length || groups.some(([rank, count]) => !Number.isInteger(rank) || rank < 3 || rank > 17 || count > (rank >= 16 ? 1 : 4))) return
  const pattern = (kind: PatternKind, rank: number) => ({ kind, rank, length: ranks.length })
  const highest = groups.at(-1)![0]
  const bothJokers = counts.has(16) && counts.has(17)
  if (ranks.length === 2 && bothJokers) return pattern('rocket', 17)
  if (groups.length === 1) {
    const kinds = ['single', 'pair', 'triple', 'bomb'] as const
    return pattern(kinds[ranks.length - 1], highest)
  }
  if (highest <= 14 && highest - groups[0][0] + 1 === groups.length && groups.every(([, n]) => n === groups[0][1])) {
    const copies = groups[0][1]
    if (copies === 1 && groups.length >= 5) return pattern('straight', highest)
    if (copies === 2 && groups.length >= 3) return pattern('pairRun', highest)
    if (copies === 3 && groups.length >= 2) return pattern('plane', highest)
  }
  const triple = groups.find(([, n]) => n === 3)
  if (triple && groups.length === 2) {
    if (ranks.length === 4) return pattern('tripleSingle', triple[0])
    if (ranks.length === 5) return pattern('triplePair', triple[0])
  }
  const quad = groups.find(([, n]) => n === 4)
  if (quad && groups.length === 3 && !bothJokers) {
    if (ranks.length === 6) return pattern('quadSingles', quad[0])
    if (groups.every(([rank, n]) => rank === quad[0] || n === 2)) return pattern('quadPairs', quad[0])
  }
  if (bothJokers) return
  const body = groups.filter(([, n]) => n === 3)
  if (body.length < 2 || body.at(-1)![0] > 14 || body.at(-1)![0] - body[0][0] + 1 !== body.length) return
  const wings = groups.filter(([, n]) => n !== 3)
  if (ranks.length === body.length * 4 && wings.every(([, n]) => n <= 2)) return pattern('planeSingles', body.at(-1)![0])
  if (wings.length === body.length && wings.every(([, n]) => n === 2)) return pattern('planePairs', body.at(-1)![0])
}

export function beatsLandlordPattern(play: LandlordPattern, target: LandlordPattern) {
  if (target.kind === 'rocket') return false
  if (play.kind === 'rocket') return true
  if (play.kind === 'bomb' && target.kind !== 'bomb') return true
  return play.kind === target.kind && play.length === target.length && play.rank > target.rank
}

export interface DoudizhuState extends TableState {
  bottom: Card[]
  firstBidder: number
  highBid: number
  bidder: number
  bidsMade: number
  landlord: number
  multiplier: number
  plays: number[]
  roundDelta: number[]
  spring: 'spring' | 'antiSpring' | null
}

function nextSeat(seat: number) { return (seat + 1) % 3 }

function deal(round: number, scores: number[], firstBidder: number): DoudizhuState {
  const deck = shuffled(makeDeck(1))
  return {
    hands: [deck.slice(0, 17), deck.slice(17, 34), deck.slice(34, 51)], bottom: deck.slice(51),
    exposed: [], badges: [null, null, null], highBid: 0, bidder: -1, bidsMade: 0, landlord: -1,
    firstBidder, turn: firstBidder, phase: 'bid', target: null, round, scores: [...scores], order: [],
    multiplier: 1, plays: [0, 0, 0], roundDelta: [0, 0, 0], spring: null,
    message: words('叫分决定地主，最高可叫 3 分。', 'Bid up to 3 to become landlord.'),
  }
}

function bidChoices(s: DoudizhuState): TableAction[] {
  if (s.phase !== 'bid') return []
  return [0, 1, 2, 3].filter(n => n === 0 || n > s.highBid).map(n => ({
    id: `bid-${n}`, label: n ? words(`叫 ${n} 分`, `Bid ${n}`) : words('不叫', 'No bid'),
  }))
}

function bid(s: DoudizhuState, action: string): DoudizhuState | undefined {
  if (!bidChoices(s).some(choice => choice.id === action)) return
  const n = Number(action.slice(4))
  const bidder = n ? s.turn : s.bidder
  const highBid = n || s.highBid
  const bidsMade = s.bidsMade + 1
  if (bidsMade < 3 && n < 3) return {
    ...s, turn: nextSeat(s.turn), highBid, bidder, bidsMade,
    message: n ? words(`已叫 ${n} 分，可加叫或不叫。`, `The bid is ${n}. Raise or pass.`) : words('不叫，轮到下一家。', 'No bid. The next seat may bid.'),
  }
  if (bidder < 0) {
    const fresh = deal(s.round, s.scores, nextSeat(s.firstBidder))
    fresh.message = words('三家都不叫，已重新发牌。', 'All three passed. The cards have been redealt.')
    return fresh
  }
  return {
    ...s, phase: 'play', bidder, highBid, bidsMade, landlord: bidder, turn: bidder,
    hands: s.hands.map((hand, seat) => seat === bidder ? [...hand, ...s.bottom] : hand),
    badges: s.hands.map((_, seat) => seat === bidder ? words('地主', 'Landlord') : words('农民', 'Farmer')),
    exposed: [...s.bottom], message: words(`地主取得三张底牌，底分 ${highBid}。`, `The landlord takes the kitty. The base stake is ${highBid}.`),
  }
}

function settle(s: DoudizhuState, winner: number): DoudizhuState {
  const landlordWon = winner === s.landlord
  const spring = landlordWon && s.plays.every((count, seat) => seat === s.landlord || count === 0) ? 'spring'
    : !landlordWon && s.plays[s.landlord] === 1 ? 'antiSpring' : null
  const multiplier = s.multiplier * (spring ? 2 : 1)
  const unit = s.highBid * multiplier * (landlordWon ? 1 : -1)
  const roundDelta = s.hands.map((_, seat) => seat === s.landlord ? 2 * unit : -unit)
  const bonus = spring === 'spring' ? words('春天', 'spring') : spring === 'antiSpring' ? words('反春', 'anti-spring') : null
  const signed = (n: number) => n > 0 ? '+' + n : String(n)
  const message = words(
    `${landlordWon ? '地主' : '农民'}胜${bonus ? ' · ' + bonus.zh : ''}。地主 ${signed(2 * unit)} 分，农民各 ${signed(-unit)} 分。`,
    `${landlordWon ? 'Landlord wins' : 'Farmers win'}${bonus ? ' · ' + bonus.en : ''}. Landlord ${signed(2 * unit)}, each farmer ${signed(-unit)}.`,
  )
  return { ...s, phase: 'finished', turn: winner, order: [winner], spring, multiplier, roundDelta, message,
    scores: s.scores.map((score, seat) => score + roundDelta[seat]) }
}

function act(s: DoudizhuState, action: string, ids: number[]): DoudizhuState | undefined {
  if (s.phase === 'bid') return bid(s, action)
  if (s.phase !== 'play') return
  const next = nextSeat(s.turn)
  if (action === 'pass' && s.target) {
    const leadAgain = next === s.target.seat
    return { ...s, turn: next, target: leadAgain ? null : s.target,
      message: leadAgain ? words('两家都过，上手重新领出。', 'Two passes. The last player leads again.') : words('过牌。', 'Pass.') }
  }
  if (action !== 'play' || !ids.length) return
  const selected = new Set(ids)
  const hand = s.hands[s.turn]
  const cards = hand.filter(card => selected.has(card.id))
  if (ids.length !== cards.length) return
  const play = landlordPattern(cards.map(card => card.rank))
  if (!play) return
  if (s.target) {
    const previous = landlordPattern(s.target.cards.map(card => card.rank))
    if (!previous || !beatsLandlordPattern(play, previous)) return
  }
  const hands = s.hands.map((original, seat) => seat === s.turn ? original.filter(card => !selected.has(card.id)) : original)
  const label = names[play.kind]
  const moved = {
    ...s, hands, turn: next, target: { seat: s.turn, cards, label },
    plays: s.plays.map((count, seat) => seat === s.turn ? count + 1 : count),
    multiplier: s.multiplier * (play.kind === 'bomb' || play.kind === 'rocket' ? 2 : 1), message: label,
  }
  return hands[s.turn].length ? moved : settle(moved, s.turn)
}

type Option = { cards: Card[]; pattern: LandlordPattern; splitCost: number }

/** Try one inexpensive set of kickers per body. Suits and wing ranks never decide which play wins. */
function wingCards(available: Card[][], count: number, pairs: boolean, allowRepeatedSingles: boolean) {
  const copies = pairs ? 2 : 1
  const groups = available.filter(group => group.length >= copies)
    .sort((a, b) => a.length - b.length || a[0].rank - b[0].rank)
  const choices: Card[] = []
  const selectedRanks = new Set<number>()
  let usedJoker = false
  for (const group of groups) {
    const rank = group[0].rank
    if (rank >= 16 && usedJoker) continue
    choices.push(...group.slice(0, copies))
    selectedRanks.add(rank)
    if (rank >= 16) usedJoker = true
    if (choices.length === count * copies) return choices
  }
  if (allowRepeatedSingles) {
    for (const group of groups) {
      if (group.length < 2 || !selectedRanks.has(group[0].rank)) continue
      choices.push(group[1])
      if (choices.length === count) return choices
    }
  }
}

function legalOptions(hand: Card[], target: LandlordPattern | undefined) {
  const ranks = new Map<number, Card[]>()
  for (const card of hand) {
    const pile = ranks.get(card.rank)
    if (pile) pile.push(card)
    else ranks.set(card.rank, [card])
  }
  const groups = [...ranks.values()].sort((a, b) => a[0].rank - b[0].rank)
  const options: Option[] = []
  function add(cards: Card[]) {
    const pattern = landlordPattern(cards.map(card => card.rank))
    if (!pattern || (target && !beatsLandlordPattern(pattern, target))) return
    let splitCost = 0
    for (const [rank, used] of histogram(cards.map(card => card.rank))) {
      const available = ranks.get(rank)!.length
      if (used < available) splitCost += available === 4 ? 15 : available
      if (rank >= 16 && ranks.has(16) && ranks.has(17) && pattern.kind !== 'rocket') splitCost += 10
    }
    options.push({ cards, pattern, splitCost })
  }
  function addWings(body: Card[], count: number, repeated: boolean) {
    const outside = groups.filter(group => !body.some(card => card.rank === group[0].rank))
    for (const pairs of [false, true]) {
      const wings = wingCards(outside, count, pairs, !pairs && repeated)
      if (wings) add([...body, ...wings])
    }
  }
  for (const group of groups) {
    for (let copies = 1; copies <= group.length; copies++) {
      const body = group.slice(0, copies)
      add(body)
      if (copies === 3) addWings(body, 1, false)
      if (copies === 4) addWings(body, 2, false)
    }
    for (const copies of [1, 2, 3]) {
      const required = copies === 1 ? 5 : copies === 2 ? 3 : 2
      let body: Card[] = []
      for (let rank = group[0].rank; rank <= 14; rank++) {
        const pile = ranks.get(rank)
        if (!pile || pile.length < copies) break
        body = [...body, ...pile.slice(0, copies)]
        const span = rank - group[0].rank + 1
        if (span < required) continue
        add(body)
        if (copies === 3) addWings(body, span, true)
      }
    }
  }
  if (ranks.has(16) && ranks.has(17)) add([ranks.get(16)![0], ranks.get(17)![0]])
  return options
}

function choosePlay(s: DoudizhuState, cooperate: boolean) {
  const hand = s.hands[s.turn]
  const target = s.target && landlordPattern(s.target.cards.map(card => card.rank))
  const options = legalOptions(hand, target ?? undefined)
  const finishing = options.find(option => option.cards.length === hand.length)
  if (finishing) return finishing.cards
  if (cooperate && s.target && s.turn !== s.landlord && s.target.seat !== s.landlord && s.hands[s.landlord].length > 1) return []
  function cost(option: Option) {
    const { pattern, splitCost } = option
    const reserve = pattern.kind === 'rocket' ? 110 : pattern.kind === 'bomb' ? 80 : 0
    return reserve + splitCost + (target ? 0 : -4 * pattern.length) + pattern.rank
  }
  options.sort((a, b) => cost(a) - cost(b))
  return options[0]?.cards ?? []
}

function desiredBid(hand: Card[]) {
  let strength = 0
  for (const [rank, count] of histogram(hand.map(card => card.rank))) {
    if (rank >= 16) strength += rank === 17 ? 4 : 3
    if (rank === 15) strength += 2 * count
    if (rank === 14) strength += .6 * count
    if (count === 4) strength += 3
  }
  return strength >= 10 ? 3 : strength >= 7 ? 2 : strength >= 4.5 ? 1 : 0
}

const doudizhu: CardEngine<DoudizhuState> = {
  goal(s) {
    if (s.phase === 'bid') return words('叫最高分可拿底牌，独自对战两位农民。', 'Bid highest to take the kitty and play against both farmers.')
    return s.landlord === 0 ? words('你是地主，抢在两位农民之前出完。', 'As landlord, go out before either farmer.')
      : words('你是农民，你或另一位农民先出完就赢。', 'As a farmer, help either farmer go out first.')
  },
  rules: [
    words('三人各拿 17 张。依次不叫或叫 1–3 分，后叫须更高。3 分立即定地主，无人叫则重发。地主公开三张底牌，收入手中并先出。', 'Three players get 17 cards each. Pass or raise the bid to 1, 2 or 3. A bid of 3 ends the auction. Three passes redeal. The landlord reveals the three-card kitty, takes it and leads.'),
    words('点数从 3 到 A，再到 2、小王、大王。可出单张、对子、三张、三带一或三带一对。顺子至少五张，连对至少三对，飞机至少两组连续三张。顺子、连对和飞机的主体最高到 A。', 'Ranks ascend from 3 to ace, then 2 and the two jokers (small before big). Play singles, pairs, triples, triples with a single or pair, straights of 5+, runs of 3+ pairs, or airplanes of 2+ consecutive triples. Runs end at ace.'),
    words('飞机可每组三张带一张或一对。单翅可凑成对子，成对的翅膀须点数不同。四张也可带两张不同点数的单牌或两组不同点数的对子。带牌不能与主体同点或同时使用双王。', 'An airplane may take one single per triple or one distinct pair per triple. Two single wings may share a rank. A four may take two distinct singles or two distinct pairs. Attachments must differ from the body and cannot contain both jokers.'),
    words('跟牌须同型、同张数且主体更大。炸弹为四张同点牌，能压过普通牌和点数较小的炸弹。双王火箭最大。两家连续不出，由上次出牌者重新领出。', 'Follow with a higher play of the same type and length, or pass. A four-card bomb beats an ordinary play or a lower bomb. The two-joker rocket beats everything. After two passes the last player leads afresh.'),
    words('先出完的一方胜。每个炸弹或火箭翻倍。地主胜且农民都没出过牌为春天，农民胜且地主仅出过首手为反春，均再翻倍。每位农民输赢底分乘倍数，地主合计两份。', 'The first empty hand wins for its side. Each bomb or rocket doubles the stake. Double again for a landlord win before either farmer plays, or a farmer win after only the landlord’s opening play. Each farmer pays or receives the final stake. The landlord settles both shares.'),
  ],
  stage(number, seed) {
    const landlord = (number - 1) % 3
    const { hands, kitty } = stageDeal(1, 3, number, seed)
    hands[landlord].push(...kitty)
    return {
      hands, bottom: kitty, exposed: kitty, phase: 'play', firstBidder: landlord, bidder: landlord,
      landlord, turn: landlord, highBid: 1, bidsMade: 3, round: 1, multiplier: 1, plays: [0, 0, 0],
      scores: [0, 0, 0], roundDelta: [0, 0, 0], spring: null, order: [], target: null,
      badges: hands.map((_, seat) => seat === landlord ? words('地主', 'Landlord') : words('农民', 'Farmer')),
      message: landlord === 0 ? words('你是地主，先出完手牌。', 'You are the landlord. Go out first.')
        : words('你是农民，帮助农民一方先出完。', 'You are a farmer. Help either farmer go out first.'),
    }
  },
  won: state => state.phase === 'finished' && state.roundDelta[0] > 0,
  start(previous) {
    const starter = previous ? nextSeat(previous.firstBidder) : Math.floor(Math.random() * 3)
    return deal((previous?.round ?? 0) + 1, previous?.scores ?? [0, 0, 0], starter)
  },
  actions: bidChoices,
  act,
  hint: s => s.phase === 'play' ? choosePlay(s, false).map(card => card.id) : [],
  bot(s) {
    if (s.phase === 'bid') {
      const wanted = desiredBid(s.hands[s.turn])
      return bid(s, `bid-${wanted > s.highBid ? wanted : 0}`)!
    }
    if (s.phase !== 'play') return s
    const ids = choosePlay(s, true).map(card => card.id)
    return act(s, ids.length ? 'play' : 'pass', ids)!
  },
  detail: s => words(`底分 ${s.highBid} · 倍数 ×${s.multiplier}`, `Base ${s.highBid} · Multiplier ×${s.multiplier}`),
  cardMark: (s, c) => s.exposed?.some(card => card.id === c.id) ? words('底牌', 'Kitty') : undefined,
  handGuide(s, selected) {
    if (s.phase !== 'play' || s.turn !== 0) return
    const play = landlordPattern(selected.map(c => c.rank))
    if (play?.kind === 'bomb' || play?.kind === 'rocket') return {
      message: words('打出后倍数 ×' + s.multiplier * 2, 'After play ×' + s.multiplier * 2) }
    if (s.landlord !== 0 && s.target && s.target.seat !== s.landlord) return {
      message: words('农民搭档最大，过牌可让牌', 'Your fellow farmer leads. Pass to let it stand.') }
  },
}
export default doudizhu
