import { makeDeck, rankName, shuffled, stageDeal, words, type Card, type CardEngine, type Suit, type TableAction, type TableState, type Words } from './table'

const seats = [0, 1, 2, 3]
const partner = (seat: number) => (seat + 2) % 4
const place = [words('你', 'You'), words('右家', 'Right'), words('搭档', 'Partner'), words('左家', 'Left')]
const natural = (card: Card) => card.rank === 15 ? 2 : card.rank
const power = (rank: number, level: number) => rank === level ? 15 : rank
const wild = (card: Card, level: number) => card.suit === 'H' && natural(card) === level
const ranks = Array.from({ length: 13 }, (_, i) => i + 2)
const suits = ['S', 'H', 'C', 'D'] as const
const names = {
  single: words('单张', 'Single'), pair: words('对子', 'Pair'), triple: words('三张', 'Triple'),
  house: words('三带对', 'Full house'), straight: words('顺子', 'Straight'),
  tube: words('三连对（木板）', 'Three consecutive pairs'), plate: words('钢板', 'Two consecutive triples'),
  bomb: words('炸弹', 'Bomb'), flush: words('同花顺', 'Straight flush'), jokers: words('四大天王', 'Four jokers'),
}
export type GuanPlay = { kind: keyof typeof names; rank: number; count: number }
type Pattern = GuanPlay & { needs: [number, number][]; suit?: Suit }
const patterns: Pattern[] = []
function pattern(kind: GuanPlay['kind'], rank: number, needs: [number, number][], suit?: Suit) {
  patterns.push({ kind, rank, needs, suit, count: needs.reduce((total, [, size]) => total + size, 0) })
}
for (const rank of [...ranks, 16, 17]) {
  pattern('single', rank, [[rank, 1]])
  pattern('pair', rank, [[rank, 2]])
  if (rank > 14) continue
  pattern('triple', rank, [[rank, 3]])
  for (const pair of [...ranks, 16, 17]) if (rank !== pair) pattern('house', rank, [[rank, 3], [pair, 2]])
  for (let size = 4; size <= 10; size++) pattern('bomb', rank, [[rank, size]])
}
// Ace may be low or high. No run wraps from a high ace through two.
const runRanks = [14, ...ranks]
for (const [kind, length, copies] of [['straight', 5, 1], ['tube', 3, 2], ['plate', 2, 3]] as const) {
  for (let i = 0; i + length <= runRanks.length; i++) {
    const run = runRanks.slice(i, i + length)
    const needs: [number, number][] = run.map(rank => [rank, copies])
    pattern(kind, run.at(-1)!, needs)
    if (kind === 'straight') for (const suit of suits) pattern('flush', run.at(-1)!, needs, suit)
  }
}
pattern('jokers', 17, [[16, 2], [17, 2]])

const tier = (p: GuanPlay) => p.kind === 'jokers' ? 12 : p.kind === 'flush' ? 5.5 : p.kind === 'bomb' ? p.count : 0
const mainRank = (p: GuanPlay, level: number) =>
  ['straight', 'tube', 'plate', 'flush'].includes(p.kind) ? p.rank : power(p.rank, level)

export function guanBeats(play: GuanPlay, last: GuanPlay, level: number) {
  const strength = tier(play), previous = tier(last)
  if (strength !== previous) return strength > previous
  return play.kind === last.kind && mainRank(play, level) > mainRank(last, level)
}

function stock(cards: Card[], level: number) {
  const groups: Card[][] = Array.from({ length: 18 }, () => [])
  const wilds: Card[] = []
  for (const card of cards) {
    if (wild(card, level)) wilds.push(card)
    else groups[natural(card)].push(card)
  }
  return { groups, wilds }
}
function fill(p: Pattern, hand: ReturnType<typeof stock>, level: number): Card[] | undefined {
  const selected: Card[] = []
  let missing = 0
  for (const [rank, need] of p.needs) {
    const available = p.suit ? hand.groups[rank].filter(c => c.suit === p.suit) : hand.groups[rank]
    const take = Math.min(need, available.length)
    if (take < need) {
      if (rank >= 16) return
      missing += need - take
      if (missing > hand.wilds.length) return
    }
    for (let i = 0; i < take; i++) selected.push(available[i])
  }
  if (!selected.length && p.rank !== level) return
  return selected.concat(hand.wilds.slice(0, missing))
}
const actionId = (play: GuanPlay) => `play-${play.kind}-${play.rank}-${play.count}`
function describe(p: GuanPlay): Words {
  if (p.kind === 'jokers') return names.jokers
  const rank = p.rank === 16 ? words('小王', 'low joker') : p.rank === 17 ? words('大王', 'high joker') : words(rankName(p.rank), rankName(p.rank))
  if (p.kind === 'bomb') return words(`${p.count} 张 ${rank.zh} 炸弹`, `${p.count}-card bomb · ${rank.en}`)
  if (['straight', 'flush', 'tube', 'plate'].includes(p.kind)) return words(`${names[p.kind].zh} · 到 ${rank.zh}`, `${names[p.kind].en} · through ${rank.en}`)
  return words(`${names[p.kind].zh} · ${rank.zh}`, `${names[p.kind].en} · ${rank.en}`)
}

export function guanInterpret(cards: Card[], level: number, last: GuanPlay | null = null): GuanPlay[] {
  if (!cards.length || cards.length > 10 || new Set(cards.map(c => c.id)).size !== cards.length) return []
  const hand = stock(cards, level), choices = new Map<string, GuanPlay>()
  for (const p of patterns) {
    if (p.count !== cards.length || (last && !guanBeats(p, last, level)) || !fill(p, hand, level)) continue
    choices.set(actionId(p), { kind: p.kind, rank: p.rank, count: p.count })
  }
  return [...choices.values()].sort((a, b) => tier(a) - tier(b) || mainRank(a, level) - mainRank(b, level))
}

type Tribute = { from: number; card: Card }
type Exchange = { givers: number[]; recipients: number[]; gifts: Tribute[]; returned: number }
export type GuandanState = TableState & {
  level: number; banker: number; topPlay: GuanPlay | null; passes: number; champion?: number; exchange?: Exchange
}

/** Display a declared run in rank order, including the position filled by a wild heart. */
export function declaredCards(s: GuandanState, cards: Card[]) {
  if (!cards.length) return cards
  const hand = stock(cards, s.level)
  const play = s.topPlay
  const shape = play && patterns.find(p => p.kind === play.kind && p.count === play.count && p.rank === play.rank && fill(p, hand, s.level))
  if (!shape) return cards
  return shape.needs.flatMap(([rank, count]) => {
    const matched = hand.groups[rank].slice(0, count)
    while (matched.length < count) matched.push(hand.wilds.shift()!)
    return matched
  })
}

const ranksFinished = [words('上游', 'First'), words('二游', 'Second'), words('三游', 'Third'), words('下游', 'Last')]
function badges(order: number[]) {
  const double = order.length >= 2 && order[1] === partner(order[0])
  return seats.map(s => {
    const i = order.indexOf(s)
    if (i < 0) return s % 2 === 0 ? words('我方', 'Your team') : words('对方', 'Opponents')
    return double && i >= 2 ? words('双下', 'Double down') : ranksFinished[i]
  })
}
function nextPlayer(hands: Card[][], seat: number) {
  for (let i = 1; i <= 4; i++) if (hands[(seat + i) % 4].length) return (seat + i) % 4
  return seat
}
function finish(state: GuandanState): GuandanState {
  const order = [...state.order, ...seats.filter(s => !state.order.includes(s))]
  const first = order[0], team = first % 2, standing = order.indexOf(partner(first)), gain = 4 - standing
  const passedAce = state.banker === team && state.level === 14 && standing <= 2
  const score = Math.min(14, state.scores[first] + gain)
  const scores = state.scores.map((old, seat) => seat % 2 === team ? score : old)
  const group = team === 0 ? words('我方', 'Your team') : words('对方', 'Opponents')
  const message = passedAce ? words(`${group.zh}过 A，赢得整场比赛。`, `${group.en} passed aces and won the match.`)
    : words(`${place[first].zh}上游，${group.zh}下一副打 ${rankName(score)}。`, `${place[first].en} finished first. ${group.en} play ${rankName(score)} next.`)
  return { ...state, phase: 'finished', order, scores, badges: badges(order), champion: passedAce ? team : undefined, message }
}

export function dealGuandan(previous?: GuandanState, random = Math.random): GuandanState {
  const old = previous?.phase === 'finished' && previous.champion === undefined ? previous : undefined
  const deck = shuffled(makeDeck(2), random)
  const hands = seats.map(seat => deck.filter((_, index) => index % 4 === seat))
  const banker = old ? old.order[0] % 2 : 0
  const scores = old ? [...old.scores] : [2, 2, 2, 2], level = scores[banker]
  const first = old?.order[0] ?? Math.floor(random() * 4)
  const state: GuandanState = { hands, scores, level, banker, turn: first, round: old ? old.round + 1 : 1,
    phase: 'play', order: [], target: null, topPlay: null, passes: 0, badges: badges([]),
    message: words(`本副打 ${rankName(level)}，${place[first].zh}领出。`, `Level ${rankName(level)}. ${place[first].en} lead.`) }
  if (!old) return state
  const double = old.order[1] === partner(first)
  const givers = double ? [(first + 1) % 4, (first + 3) % 4] : [old.order[3]]
  if (givers.flatMap(s => hands[s]).filter(c => c.rank === 17).length === 2) {
    state.message = words(`两张大王抗贡，${place[first].zh}领出。`, `Both high jokers cancel tribute. ${place[first].en} lead.`)
    state.exposed = givers.flatMap(s => hands[s].filter(c => c.rank === 17))
    return state
  }
  return { ...state, phase: 'exchange', turn: givers[0],
    exchange: { givers, recipients: double ? [first, partner(first)] : [first], gifts: [], returned: 0 },
    message: words('从手中选择最大的牌进贡，红桃级牌免贡。', 'Give a highest card as tribute. The wild hearts are exempt.') }
}

function exchangeOptions(s: GuandanState) {
  const x = s.exchange!, hand = s.hands[s.turn], strength = (c: Card) => power(natural(c), s.level)
  if (x.gifts.length < x.givers.length) {
    const allowed = hand.filter(c => !wild(c, s.level))
    const max = Math.max(...allowed.map(strength))
    return allowed.filter(c => strength(c) === max)
  }
  const small = hand.filter(c => strength(c) <= 10)
  const min = Math.min(...hand.map(strength))
  return small.length ? small : hand.filter(c => strength(c) === min)
}
function exchangeAction(s: GuandanState) {
  return s.exchange!.gifts.length < s.exchange!.givers.length ? 'tribute' : 'return'
}
function transfer(hands: Card[][], from: number, to: number, card: Card) {
  hands[from] = hands[from].filter(c => c.id !== card.id)
  hands[to] = [...hands[to], card]
}
function exchangeCard(s: GuandanState, action: string, ids: number[]): GuandanState | undefined {
  if (action !== exchangeAction(s) || ids.length !== 1) return
  const card = exchangeOptions(s).find(c => c.id === ids[0])
  if (!card) return
  const x = s.exchange!, hands = [...s.hands]
  const exposed = [...(s.exposed ?? []).filter(known => known.id !== card.id), card]
  if (action === 'tribute') {
    const gifts = [...x.gifts, { from: s.turn, card }]
    if (gifts.length < x.givers.length) return { ...s, exposed, turn: x.givers[gifts.length], exchange: { ...x, gifts } }
    // Givers are listed in anticlockwise playing order after first: a tie goes to first's next seat.
    gifts.sort((a, b) => power(natural(b.card), s.level) - power(natural(a.card), s.level))
    gifts.forEach((gift, i) => transfer(hands, gift.from, x.recipients[i], gift.card))
    return { ...s, hands, exposed, turn: x.recipients[0], exchange: { ...x, gifts },
      message: words('还一张不超过 10 的牌；如果没有，还手中最小牌。', 'Return a card of 10 or below, or your lowest card if none qualifies.') }
  }
  transfer(hands, s.turn, x.gifts[x.returned].from, card)
  const returned = x.returned + 1
  if (returned < x.gifts.length) return { ...s, hands, exposed, turn: x.recipients[returned], exchange: { ...x, returned } }
  const turn = x.gifts[0].from
  return { ...s, hands, exposed, exchange: undefined, turn, phase: 'play',
    message: words(`进还贡完成，${place[turn].zh}领出。`, `Tribute complete. ${place[turn].en} lead.`) }
}

function selectedCards(s: GuandanState, ids: number[]) {
  if (!ids.length || ids.length > 10 || new Set(ids).size !== ids.length) return []
  const cards = s.hands[s.turn].filter(card => ids.includes(card.id))
  return cards.length === ids.length ? cards : []
}
function playTurn(s: GuandanState, action: string, ids: number[]): GuandanState | undefined {
  if (s.phase === 'exchange') return exchangeCard(s, action, ids)
  if (s.phase !== 'play') return
  if (action === 'pass') {
    if (!s.target) return
    const leader = s.target.seat
    const toPass = seats.filter(seat => seat !== leader && s.hands[seat].length > 0).length
    if (s.passes + 1 < toPass) return { ...s, turn: nextPlayer(s.hands, s.turn), passes: s.passes + 1,
      message: words(`${place[s.turn].zh}过牌。`, `${place[s.turn].en} passed.`) }
    const catches = !s.hands[leader].length
    const turn = catches ? partner(leader) : leader
    return { ...s, turn, target: null, topPlay: null, passes: 0,
      message: catches ? words(`${place[turn].zh}接风，重新领出。`, `${place[turn].en} catch their partner's lead.`)
        : words(`${place[turn].zh}赢下这一圈，重新领出。`, `${place[turn].en} won the trick and lead again.`) }
  }
  const cards = selectedCards(s, ids), options = guanInterpret(cards, s.level, s.topPlay)
  const play = action === 'play' ? options[0] : options.find(p => actionId(p) === action)
  if (!play) return
  const hands = [...s.hands]
  hands[s.turn] = hands[s.turn].filter(card => !ids.includes(card.id))
  const out = !hands[s.turn].length, order = out ? [...s.order, s.turn] : s.order
  const label = describe(play)
  const next = { ...s, hands, order, passes: 0, target: { cards, seat: s.turn, label }, topPlay: play,
    badges: out ? badges(order) : s.badges, turn: nextPlayer(hands, s.turn),
    message: out ? words(`${place[s.turn].zh}出完，获得${ranksFinished[order.length - 1].zh}。`, `${place[s.turn].en} went out: ${ranksFinished[order.length - 1].en}.`)
      : words(`${place[s.turn].zh}打出${label.zh}。`, `${place[s.turn].en} played ${label.en}.`) }
  if (order.length >= 3 || (order.length === 2 && order[1] === partner(order[0]))) return finish(next)
  return next
}

function suggestedPlay(s: GuandanState): { ids: number[]; action: string } {
  const cards = s.hands[s.turn], hand = stock(cards, s.level)
  const allyLeads = s.target?.seat === partner(s.turn)
  const opponentNearlyOut = seats.some(seat => seat % 2 !== s.turn % 2 && s.hands[seat].length > 0 && s.hands[seat].length <= 5)
  let best = -Infinity, result = { ids: [] as number[], action: 'pass' }
  for (const p of patterns) {
    if (p.count > cards.length || (s.topPlay && !guanBeats(p, s.topPlay, s.level))) continue
    const finishNow = p.count === cards.length
    if (allyLeads && !finishNow) continue
    const used = fill(p, hand, s.level)
    if (!used) continue
    // Prefer coherent groups, preserve natural bombs and spend wilds late.
    // Respond with the cheapest winning play unless another seat is close to going out.
    const wildCost = used.filter(c => wild(c, s.level)).length * 7
    const bomb = tier(p) > 0
    const splitBomb = p.needs.some(([rank, n]) => hand.groups[rank].length >= 4 && n < hand.groups[rank].length)
    const rank = mainRank(p, s.level)
    let quality = p.count * 6 - rank * .55 - wildCost - (splitBomb ? 16 : 0)
    if (bomb) quality -= (s.topPlay && opponentNearlyOut ? 10 : 45) + tier(p)
    if (s.topPlay && opponentNearlyOut && !bomb) quality += rank * .9
    if (finishNow) quality += 1000
    if (quality <= best) continue
    result = { ids: used.map(c => c.id), action: actionId(p) }
    best = quality
  }
  return result
}

const engine: CardEngine<GuandanState> = {
  goal(s) {
    if (s.phase === 'exchange') return exchangeAction(s) === 'tribute'
      ? words('进贡最大牌，红桃级牌免贡。', 'Give a highest card. Wild hearts are exempt.')
      : words('还一张不超过 10 的牌，没有就还最小牌。', 'Return a card up to 10 or your lowest if none qualifies.')
    if (!s.order.length) return words('你和搭档中有一人先出完就赢，包揽前两名可升三级。', 'Either partner can win by going out first. Take both top spots to gain three levels.')
    return s.order[0] % 2 === 0 ? words('我方已拿上游，另一人越早出完，升级越多。', 'Your side took first. Finish early for more levels.')
      : words('对方已拿上游，抢在另一位对手前出完。', 'A rival took first. Finish ahead of the other rival.')
  },
  rules: [
    words('两副牌共 108 张，每人 27 张。你和对面是搭档，逆时针出牌。首副随机定领出者，从 2 开始打。', 'Two decks give four players 27 cards each. Partner with the opposite seat and play anticlockwise. A random seat leads the first hand at level 2.'),
    words('可出单张、对子、三张、三带对、五张顺子、三连对（木板）和两连三（钢板）。同型才比大小，三带对比三张的点数。', 'Play singles, pairs, triples, a triple with a pair, a five-card straight, three consecutive pairs, or two consecutive triples. Match the pattern to beat it. A full house compares its triple.'),
    words('大王高于小王，小王高于级牌，接下来从 A 排到 2。顺子、木板、钢板里的级牌恢复原点数。A 可接在 2 前或 K 后，不能绕圈。', 'High joker beats low joker, then level cards, then ace down to two. Runs use printed ranks. Aces may be low or high, never wraparound.'),
    words('两张红桃级牌可配任意花色和点数，不能代王。单出或两张单独成对时按级牌算。选牌后如有多种合法解释，可以声明牌型和点数。', 'The two level hearts are wild for any suited rank, never jokers. Played alone or together as a pair, they retain their level. Choose an interpretation when your selected cards fit more than one play.'),
    words('四张、五张炸弹依次增大；同花顺压五张炸，六至十张炸压同花顺，四王最大。同张数炸弹比点数。', 'Four- and five-card bombs beat normal plays. A straight flush beats both. Six- through ten-card bombs beat a straight flush, and all four jokers beat everything. Equal-sized bombs compare rank.'),
    words('可过牌后再跟。无人压牌，由最后出牌的人领出；若他已经出完，搭档接风领出。搭档包揽前两名时本副立即双下结算。', 'Passing does not prevent a later response. When everyone passes, the last player leads again. If already out, their partner takes the lead. Partners finishing first and second end the hand immediately.'),
    words('上游与搭档分别得第一第二、第一第三、第一第四时，升 3、2、1 级。升到 A 必须另打 A，本方打 A 时拿到第一且搭档非末位才算过 A。', 'The first finisher’s team advances three, two or one level if their partner comes second, third or fourth. Stop at ace and play it. Win that ace hand with a partner above last place to win the match.'),
    words('下一副末游贡最大牌（红桃级牌免贡），上游还不超过 10 的牌，没有则还最小牌。双下时各贡一张，大贡给上游，等大时上游下家先贡先出。大贡者领出；进贡方合有两张大王即抗贡，由上游领出。', 'Next hand, last place gives their highest non-wild card to first place, who returns a card of 10 or less, or their lowest. With a double down both give tribute. The higher tribute goes to first and its giver leads. A tie favors the seat after first. Both high jokers among the givers cancel tribute and first leads.'),
  ],
  start: dealGuandan,
  stage(number, seed) {
    const { hands } = stageDeal(2, 4, number, seed)
    const level = 2 + (number - 1) % 13
    const turn = (number - 1) % 4
    return { hands, level, turn, banker: 0, phase: 'play', scores: [level, level, level, level],
      round: 1, topPlay: null, passes: 0, target: null, order: [], badges: badges([]),
      message: words(`本关打 ${rankName(level)}，你或搭档先走完即获胜。`, `Level rank ${rankName(level)}. Have either partner finish first.`) }
  },
  won: state => state.phase === 'finished' && state.order[0] % 2 === 0,
  actions(s) {
    if (s.phase !== 'exchange') return []
    const id = exchangeAction(s)
    return [{ id, cardCount: 1, label: id === 'tribute' ? words('进贡', 'Give tribute') : words('还贡', 'Return tribute') }]
  },
  moves(s, ids): TableAction[] {
    if (s.phase !== 'play') return []
    const choices = guanInterpret(selectedCards(s, ids), s.level, s.topPlay)
    return choices.length < 2 ? [] : choices.map(p => ({ id: actionId(p), label: describe(p) }))
  },
  act: playTurn,
  hint(s) {
    if (s.phase === 'play') return suggestedPlay(s).ids
    if (s.phase === 'exchange') return exchangeOptions(s).sort((a, b) => power(natural(a), s.level) - power(natural(b), s.level)).slice(0, 1).map(c => c.id)
    return []
  },
  bot(s) {
    if (s.phase === 'play') {
      const move = suggestedPlay(s)
      return playTurn(s, move.action, move.ids) ?? s
    }
    if (s.phase === 'exchange') return exchangeCard(s, exchangeAction(s), engine.hint(s)) ?? s
    return s
  },
  cardOrder: (s, c) => power(natural(c), s.level) * 10 + (wild(c, s.level) ? 1 : 0),
  cardMark: (s, c) => wild(c, s.level) ? words('逢人配', 'Wild') : natural(c) === s.level ? words('级牌', 'Level') : undefined,
  handGuide(s) {
    const level = rankName(s.level)
    const guide = { badge: words('♥' + level + ' 逢人配', '♥' + level + ' Wild'), red: true }
    if (s.phase !== 'exchange' || s.turn !== 0) return guide
    const allowed = exchangeOptions(s)
    return { ...guide, unavailable: s.hands[0].filter(c => !allowed.includes(c)).map(c => c.id),
      message: exchangeAction(s) === 'tribute' ? words('选最大牌，逢人配免贡', 'Highest non-wild card')
        : words('选 10 及以下，无则还最小牌', 'Return 10 or below, otherwise your lowest') }
  },
  detail: s => words(`本副打 ${rankName(s.level)} · ♥${rankName(s.level)} 逢人配`, `Level ${rankName(s.level)} · ♥${rankName(s.level)} wild`),
}
export default engine
