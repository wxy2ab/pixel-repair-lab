// Fixed-partner Wenzhou Shuangkou with natural ranks (GameTea's classic table).
// https://wap.gametea.com/ask/201804/6440.html
import { makeDeck, shuffled, stageDeal, words, type Card, type CardEngine, type TableState } from './table'

type Shape = 'single' | 'pair' | 'triple' | 'straight' | 'pairs' | 'triples' | 'bomb' | 'crown'
export type ShuangkouPattern = { kind: Shape; high: number; count: number }
const labels = {
  single: words('单张', 'Single'), pair: words('对子', 'Pair'), triple: words('三同张', 'Triple'),
  straight: words('顺子', 'Straight'), pairs: words('连对', 'Pair run'), triples: words('连三同张', 'Triple run'),
  bomb: words('炸弹', 'Bomb'), crown: words('天王炸', 'Four jokers'),
}
function rankGroups(cards: Card[]) {
  const groups: Card[][] = Array.from({ length: 18 }, () => [])
  for (const card of cards) groups[card.rank].push(card)
  return groups
}
export function shuangkouPattern(cards: Card[]): ShuangkouPattern | undefined {
  if (!cards.length || new Set(cards.map(card => card.id)).size !== cards.length) return
  const groups = rankGroups(cards).filter(group => group.length)
  const count = cards.length, high = groups[groups.length - 1][0].rank
  if (groups.length === 2 && groups[0][0].rank === 16 && high === 17 && groups.every(g => g.length === 2)) {
    return { kind: 'crown', high, count }
  }
  if (groups.length === 1) {
    if (count > (high >= 16 ? 2 : 8)) return
    return { kind: count === 1 ? 'single' : count === 2 ? 'pair' : count === 3 ? 'triple' : 'bomb', high, count }
  }
  if (high > 14 || high - groups[0][0].rank + 1 !== groups.length) return
  const width = groups[0].length
  if (width > 3 || !groups.every(group => group.length === width) || groups.length < (width === 1 ? 5 : 3)) return
  return { kind: width === 1 ? 'straight' : width === 2 ? 'pairs' : 'triples', high, count }
}

export function beatsShuangkou(candidate: ShuangkouPattern, table: ShuangkouPattern): boolean {
  if (table.kind === 'crown') return false
  if (candidate.kind === 'crown') return true
  if (candidate.kind === 'bomb') {
    return table.kind !== 'bomb' || candidate.count > table.count || (candidate.count === table.count && candidate.high > table.high)
  }
  return candidate.kind === table.kind && candidate.count === table.count && candidate.high > table.high
}

function bonusFor(play: ShuangkouPattern) {
  if (play.kind === 'crown') return 5
  return play.kind === 'bomb' ? play.count - 3 : 1
}

export type ShuangkouState = TableState & {
  passed: number[]; teamBonus: [number, number]; result?: 'double' | 'single' | 'tie'
}
const partner = (seat: number) => (seat + 2) % 4
const teams = [words('南北队', 'South–North'), words('东西队', 'East–West')]
const seats = [words('南家', 'South'), words('东家', 'East'), words('北家', 'North'), words('西家', 'West')]
const places = [words('头游', '1st'), words('二游', '2nd'), words('三游', '3rd'), words('末游', '4th')]

function start(previous?: ShuangkouState): ShuangkouState {
  const deck = shuffled(makeDeck(2)), turn = previous?.result && previous.result !== 'double'
    ? previous.order[0] : Math.floor(Math.random() * 4)
  return { hands: Array.from({ length: 4 }, (_, i) => deck.slice(i * 27, (i + 1) * 27).sort((a, b) => a.rank - b.rank || a.id - b.id)),
    turn, phase: 'play', target: null, scores: previous ? [...previous.scores] : [0, 0, 0, 0], round: (previous?.round ?? 0) + 1,
    order: [], passed: [], teamBonus: [1, 1], badges: [null, null, null, null],
    message: words(seats[turn].zh + '先出。', seats[turn].en + ' leads.') }
}
function nextSeat(state: ShuangkouState) {
  for (let offset = 1; offset <= 4; offset++) {
    const seat = (state.turn + offset) % 4
    if (state.hands[seat].length) return seat
  }
  return state.turn
}
function finish(state: ShuangkouState, result: 'double' | 'single' | 'tie'): ShuangkouState {
  const team = state.order[0] % 2, multiplier = state.teamBonus[team]
  const base = result === 'double' ? 4 : result === 'single' ? 2 : 0
  const name = result === 'double' ? words('双扣', 'Double win') : result === 'single' ? words('单扣', 'Single win') : words('平扣', 'Draw')
  const order = [...state.order]
  if (order.length === 3) order.push([0, 1, 2, 3].find(seat => !order.includes(seat))!)
  const message = result === 'tie' ? words('平扣：头游与末游同队，双方各得 0 分。', 'Draw. Partners placed first and fourth. Both teams score zero.')
    : words(teams[team].zh + name.zh + '，每人 +' + base + ' × ' + multiplier + ' 分。', teams[team].en + ': ' + name.en + '. Each winner gains ' + base + ' × ' + multiplier + ' points.')
  return { ...state, phase: 'finished', result, order, message,
    badges: state.hands.map((_, seat) => places[order.indexOf(seat)] ?? null),
    scores: state.scores.map((n, seat) => n + (seat % 2 === team ? 1 : -1) * base * multiplier) }
}
function pass(state: ShuangkouState): ShuangkouState | undefined {
  if (!state.target || state.turn === state.target.seat) return
  const passed = [...state.passed, state.turn]
  const leader = state.target.seat
  if (state.hands.some((hand, seat) => hand.length && seat !== leader && !passed.includes(seat))) {
    return { ...state, turn: nextSeat(state), passed, message: words(seats[state.turn].zh + '过牌。', seats[state.turn].en + ' passes.') }
  }
  const turn = state.hands[leader].length ? leader : partner(leader)
  const receiving = leader !== turn
  return { ...state, turn, passed: [], target: null,
    message: words(seats[turn].zh + (receiving ? '接风，重新领出。' : '获得牌权。'),
      seats[turn].en + (receiving ? ' takes the lead for their finished partner.' : ' keeps the lead.')) }
}
function act(state: ShuangkouState, action: string, ids: number[]): ShuangkouState | undefined {
  if (state.phase !== 'play') return
  if (action === 'pass') return pass(state)
  if (action !== 'play' || !ids.length) return
  const chosen = new Set(ids), hand = state.hands[state.turn], cards = hand.filter(card => chosen.has(card.id))
  if (cards.length !== ids.length) return
  const pattern = shuangkouPattern(cards)
  if (!pattern || (state.target && !beatsShuangkou(pattern, shuangkouPattern(state.target.cards)!))) return
  const hands = state.hands.slice(), order = [...state.order], teamBonus: [number, number] = [...state.teamBonus]
  hands[state.turn] = hand.filter(card => !chosen.has(card.id))
  if (!hands[state.turn].length) order.push(state.turn)
  const team = state.turn % 2, label = labels[pattern.kind]
  teamBonus[team] = Math.max(teamBonus[team], bonusFor(pattern))
  const next: ShuangkouState = { ...state, hands, order, passed: [], teamBonus, target: { seat: state.turn, cards, label },
    badges: hands.map((_, seat) => places[order.indexOf(seat)] ?? null),
    message: words(seats[state.turn].zh + '打出' + label.zh + '。', seats[state.turn].en + ' plays ' + label.en.toLowerCase() + '.') }
  if (order.length >= 2 && partner(order[0]) === order[1]) return finish(next, 'double')
  if (order.length === 3) return finish(next, partner(order[0]) === order[2] ? 'single' : 'tie')
  return { ...next, turn: nextSeat(next) }
}

// Suits have no effect here. One physical-card realization per rank pattern suffices for a hint.
function candidates(groups: Card[][]) {
  const result: Card[][] = []
  for (const group of groups) for (let length = 1; length <= group.length; length++) result.push(group.slice(0, length))
  for (const width of [1, 2, 3]) {
    for (let low = 3; low <= 14; low++) {
      const run: Card[] = []
      for (let rank = low; rank <= 14 && groups[rank].length >= width; rank++) {
        run.push(...groups[rank].slice(0, width))
        if (rank - low + 1 >= (width === 1 ? 5 : 3)) result.push([...run])
      }
    }
  }
  if (groups[16].length === 2 && groups[17].length === 2) result.push([...groups[16], ...groups[17]])
  return result
}
function hint(state: ShuangkouState): number[] {
  if (state.phase !== 'play') return []
  const hand = state.hands[state.turn], groups = rankGroups(hand)
  const target = state.target && shuangkouPattern(state.target.cards)
  const allyLeads = state.target?.seat === partner(state.turn)
  const threat = state.hands.some((h, seat) => seat % 2 !== state.turn % 2 && h.length > 0 && h.length <= 3)
  let best: Card[] = [], high = -Infinity
  for (const cards of candidates(groups)) {
    const play = shuangkouPattern(cards)!
    if (target && !beatsShuangkou(play, target)) continue
    if (cards.length === hand.length) return cards.map(card => card.id)
    if (allyLeads) continue
    const used = new Map<number, number>()
    for (const card of cards) used.set(card.rank, (used.get(card.rank) ?? 0) + 1)
    let split = 0
    for (const [rank, count] of used) if (count < groups[rank].length) split += groups[rank].length >= 4 ? 24 : 3
    const bomb = play.kind === 'bomb' || play.kind === 'crown'
    const score = (target ? 0 : cards.length * 4) - split - play.high * .22
      - (bomb ? 28 + bonusFor(play) * 2 : 0)
    if (target && bomb && !threat && hand.length - cards.length > 7) continue
    if (score > high) { high = score; best = cards }
  }
  return best.map(c => c.id)
}

export const shuangkou: CardEngine<ShuangkouState> = {
  start, act, hint, actions: () => [],
  goal(s) {
    if (!s.order.length) return words('与搭档拿第一、第二名可得双扣，第一、第三名得单扣。', 'Place first and second with your partner for a double win, or first and third for a single.')
    return s.order[0] % 2 === 0 ? words('我方拿到头游，再拿第二或第三名就赢。', 'Your team took first. Secure second or third to win.')
      : words('对方拿到头游，我方包揽第二、第三名可追平。', 'A rival took first. Take second and third for a draw.')
  },
  stage(number, seed) {
    const { hands } = stageDeal(2, 4, number, seed)
    return { hands, turn: (number - 1) % 4, phase: 'play', target: null, scores: [0, 0, 0, 0], round: 1,
      order: [], passed: [], teamBonus: [1, 1], badges: [null, null, null, null],
      message: words('与对家取得单扣或双扣。', 'Win a single or double victory with your partner.') }
  },
  won: state => state.phase === 'finished' && state.result !== 'tie' && state.order[0] % 2 === 0,
  handGuide(s, selected) {
    const play = shuangkouPattern(selected)
    if (play && bonusFor(play) > s.teamBonus[0]) return {
      message: words('打出后我方胜局 ×' + bonusFor(play), 'If played, team win ×' + bonusFor(play)) }
    if (s.target?.seat === 2 && s.turn === 0) return {
      message: s.hands[2].length ? words('搭档最大，过牌可让牌', 'Partner leads. Pass to let it stand.')
        : words('搭档已出完，其他人都过就由你接风', 'Partner is out. You lead if all pass.') }
  },
  bot(state) {
    if (state.phase !== 'play') return state
    const ids = hint(state)
    return act(state, ids.length ? 'play' : 'pass', ids) ?? state
  },
  detail(state) {
    return words('对家：北家 · 南北 ×' + state.teamBonus[0] + ' / 东西 ×' + state.teamBonus[1],
      'Partner: North · S/N ×' + state.teamBonus[0] + ' / E/W ×' + state.teamBonus[1])
  },
  rules: [
    words('经典温州双扣。你坐南，与北家搭档。两副牌共 108 张，每人 27 张，轮流出牌，尽早让两位队员走完。', 'Classic Wenzhou Shuangkou. You sit South and partner North. Everyone gets 27 cards from two packs. Help both partners finish early.'),
    words('点数从小到大为 3 至 A、2、小王、大王。可出单张、同点对子、三同张；大小王各自成对。', 'Ranks rise from 3 through ace, then 2, small joker and big joker. Play singles, pairs or triples of one rank. A joker pair needs matching jokers.'),
    words('顺子至少五张，连对和连三同张至少三个连续点数。连续牌从 3 到 A，花色不限。', 'A straight needs at least five ranks. Runs of pairs or triples need at least three ranks. All runs use consecutive ranks from 3 through ace, in any suits.'),
    words('跟牌须同型、同张数且点数更大，也可过牌。四至八张同点为炸弹，先比张数，再比点数。四王合出为最大的天王炸。此桌王用本点，不带牌、不连炸。', 'Follow with a higher play of the same shape and length, bomb, or pass. A bomb uses four to eight equal ranks. More cards win, then the higher rank. All four jokers beat everything. Jokers keep their own ranks; this table uses no kickers or bomb runs.'),
    words('其余有牌者全过，最后出牌者重新领出。若该人刚走完，则由其对家接风领出。', 'When everyone else passes, the last player to play leads again. If they went out, their partner takes the lead.'),
    words('头游和对家占前两名为双扣，每位赢家得 4 分；占一、三名为单扣，得 2 分；占一、四名为平扣，得 0 分。输家扣同样分数。', 'First and second on one team is a double win worth 4 points each. First and third is a single win worth 2. First and fourth is a draw for 0. Each opponent loses the same amount.'),
    words('胜队打出的五至八张炸依次乘 2、3、4、5，天王炸乘 5，只取最高倍。积分跨局累计，首局和双扣后随机先出，单扣或平扣后由头游先出。', 'The winning team’s largest bonus applies once. Bombs of five to eight multiply the score by 2, 3, 4 or 5. Four jokers give ×5. Points carry over. The lead is random at first and after a double win; otherwise the previous first finisher leads.'),
  ],
}

export default shuangkou
