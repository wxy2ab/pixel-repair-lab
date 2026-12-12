import { bid, bidLevel, canCall, DOUBLE, legalCards, NT, partner, PASS, points, rank, REDOUBLE, suit,
  vulnerable, winningPlay, type BridgeState } from './bridge'

const strains = [3, 2, 1, 0]
const length = (cards: number[], strain: number) => cards.filter(c => suit(c) === strain).length

function suggestCall(state: BridgeState) {
  const { hands, turn, calls, contract, dealer } = state
  const hand = hands[turn], hcp = points(hand)
  const order = [...strains].sort((a, b) => length(hand, b) - length(hand, a))
  const longest = order[0], size = length(hand, longest)
  const balanced = size <= 5 && length(hand, order[3]) >= 2 && length(hand, order[2]) >= 3
  const vul = vulnerable(state.board, turn)
  const pass = { action: PASS, zh: '暂不抬高定约，保留防守机会。', en: 'Avoid raising the target on this hand.' }
  if (!contract) {
    if (balanced && (hcp >= 20 || (hcp >= 15 && hcp <= 17))) {
      return { action: bid(hcp >= 20 ? 2 : 1, NT), zh: '牌型均衡，大牌集中，适合开叫无将。', en: 'Open notrump with a balanced, strong hand.' }
    }
    if (hcp >= 12 || (hcp >= 10 && size >= 6)) {
      const strain = size >= 5 ? longest : (length(hand, 1) >= 4 ? 1 : 0)
      return { action: bid(1, strain), zh: '有开叫实力，先在一阶报出花色。', en: 'Show opening strength with a one-level suit bid.' }
    }
    if (size >= 6 && hcp >= (vul ? 8 : 6) && points(hand.filter(c => suit(c) === longest)) >= 4) {
      return { action: bid(size >= 7 ? 3 : 2, longest), zh: '长套有大牌保护，抢先占住叫牌空间。', en: 'Preempt with a long suit headed by honors.' }
    }
    return pass
  }

  const own = calls.filter((b, i) => b >= 0 && (dealer + i) % 4 === turn)
  const ally = calls.filter((b, i) => b >= 0 && (dealer + i) % 4 === partner(turn))
  const last = ally.at(-1)
  if (canCall(state, REDOUBLE) && hcp >= 14 && last !== undefined) {
    return { action: REDOUBLE, zh: '搭档已示强，可考虑再加倍争取额外得分。', en: 'Partner has shown strength. Redouble for a higher reward.' }
  }
  if (canCall(state, DOUBLE) && (hcp >= 18 || (contract.level >= 4 && hcp >= 13 && length(hand, contract.strain) >= 4))) {
    return { action: DOUBLE, zh: '有足够防守实力，可加倍惩罚对方的冒险叫牌。', en: 'Strong defensive values make a penalty double attractive.' }
  }
  if (last !== undefined && !own.length) {
    const strain = last % 5, level = bidLevel(last)
    const fit = strain !== NT && length(hand, strain) >= (strain >= 2 ? 3 : 4)
    const estimate = strain === NT ? (level === 1 ? 16 : 20) : (level === 1 ? 13 : 8)
    const total = estimate + hcp
    const target = (s: number) => s === NT ? 3 : s >= 2 ? 4 : 5
    const name = fit ? strain : NT
    const combined = total + (fit ? Math.max(0, 2 - length(hand, order[3])) : 0)
    const game = combined >= (name < 2 ? 28 : 25)
    const raise = bid(combined >= 33 ? 6 : game ? target(name) : combined >= 22 ? target(name) - 1 : name === NT ? 1 : 2, name)
    if ((fit || strain === NT || balanced || game) && hcp >= 6 && canCall(state, raise)) {
      return fit
        ? { action: raise, zh: '有足够将牌支持搭档，可以加叫。', en: 'Support partner with a good trump fit.' }
        : { action: raise, zh: '结合搭档的叫牌，按双方大牌点估算无将阶数。', en: 'Use partner’s bid to estimate your combined strength for notrump.' }
    }
    const response = [1, 2].map(l => bid(l, longest)).find(b => canCall(state, b))
    if (!fit && strain !== NT && response !== undefined && size >= 4 && hcp >= (response < 5 ? 6 : 10)) {
      return { action: response, zh: '配合不足，向搭档介绍自己的长套。', en: 'With no clear fit, show your own long suit.' }
    }
  } else if (!own.length && last === undefined) {
    const overcall = [1, 2].map(l => bid(l, longest)).find(b => canCall(state, b))
    if (size >= 5 && longest !== contract.strain && overcall !== undefined && hcp >= (overcall < 5 ? 9 : 12) + Number(vul)) {
      return { action: overcall, zh: '长套和点力足以争叫，提示搭档首攻方向。', en: 'Compete with a long suit and suggest a lead to partner.' }
    }
  } else if (own.length === 1 && last !== undefined && contract.declarer % 2 === turn % 2) {
    const s = last % 5
    const fit = s !== NT && length(hand, s) >= (s === own[0] % 5 ? 3 : 4)
    const target = fit ? bid(s >= 2 ? 4 : 5, s) : bid(3, NT)
    if (hcp >= (fit && s < 2 ? 20 : 17) && canCall(state, target)) {
      return { action: target, zh: '你的牌比最低开叫更强，可争取成局奖励。', en: 'Extra opening strength makes a game bid worth trying.' }
    }
  }
  return pass
}

function suggestCard(state: BridgeState) {
  const { turn, trick, contract, history } = state
  const cards = [...legalCards(state)].sort((a, b) => rank(a) - rank(b))
  const trump = contract!.strain
  const declaring = turn % 2 === contract!.declarer % 2
  if (!trick.length) {
    // Only infer outstanding cards from the current hand and public tricks.
    const seen = new Set(history.flatMap(t => t.plays.map(p => p.card)))
    const high = cards.filter(c => {
      for (let n = c + 1; n < (suit(c) + 1) * 13; n++) if (!seen.has(n)) return false
      return true
    })
    const draw = high.find(c => suit(c) === trump)
    if (declaring && draw !== undefined && length(cards, trump) > 1 && length([...seen], trump) < 8) {
      return { action: draw, zh: '先用大将牌吊将，减少边花被将吃的风险。', en: 'Draw trumps to protect your side-suit winners.' }
    }
    if (high.length) return { action: high[0], zh: '这张牌已是该花色最大，争取先兑现一墩。', en: 'Cash a top card while you have the lead.' }
    const sequence = cards.findLast(c => rank(c) >= 11 && cards.includes(c - 1))
    if (sequence !== undefined) return { action: sequence, zh: '从相连大牌的顶张攻出。', en: 'Lead the top of touching honors.' }
    const long = [...strains].sort((a, b) => length(cards, b) - length(cards, a)).find(s => length(cards, s) && s !== trump)
    return { action: cards.find(c => suit(c) === long) ?? cards[0], zh: '从长套小牌出手，为后续建立赢墩。', en: 'Lead low from length to develop future winners.' }
  }
  const best = winningPlay(trick, trump)
  const win = cards.filter(card => winningPlay([...trick, { seat: turn, card }], trump).seat === turn)
  if (best.seat !== partner(turn) && win.length) {
    if (trick.length === 2 && suit(win[0]) === suit(trick[0].card)) {
      return { action: win.at(-1)!, zh: '第三家出大牌，争取压住尾家的牌。', en: 'Play high in third seat to challenge the last hand.' }
    }
    if (trick.length > 1 || rank(best.card) >= 10 || suit(win[0]) === trump) {
      return { action: win[0], zh: '用能压过当前最大牌的最小一张。', en: 'Take the lead with the cheapest winning card.' }
    }
  }
  const action = cards.find(c => suit(c) !== trump) ?? cards[0]
  if (best.seat === partner(turn)) return { action, zh: '搭档暂时领先，尽量保留大牌。', en: 'Partner is ahead. Save your higher cards.' }
  return { action, zh: '先出小牌，保留大牌和将牌。', en: 'Play low and preserve honors and trumps.' }
}

export function advice(state: BridgeState) {
  if (state.phase === 'finished') return undefined
  return state.phase === 'auction' ? suggestCall(state) : suggestCard(state)
}
