import { arcadeRandom } from '../arcadeRandom'

export const tactics = {
  recruit: ['招贤', 'Recruit', '本城声望 +4。', 'Gain 4 influence here.'],
  rally: ['会盟', 'Rally', '本城已有你的声望时 +6，否则 +2。', 'Gain 6 here if you have influence here, otherwise 2.'],
  scout: ['探报', 'Scout', '本城 +3，查明盟友。已知盟友则 +4。', 'Gain 3 here and identify your ally, or 4 if already known.'],
  network: ['通商', 'Trade', '本城 +2，其余两城各 +1。', 'Gain 2 here and 1 in each other city.'],
  rumor: ['离间', 'Rumor', '本城 +2，另外三人中声望最高者失去最多 2 点，可能误伤盟友。', 'Gain 2 here. The strongest other seat loses up to 2, even if allied.'],
  reverse: ['奇计', 'Feint', '在本城落后于他人时 +5，否则 +2。', 'Gain 5 here when behind another player, otherwise 2.'],
} as const
export type Tactic = keyof typeof tactics
export const heroes = [
  ['曹操', 'Cao Cao', '号令', 'Edict', '本城额外 +3。', 'Gain 3 more here.'],
  ['刘备', 'Liu Bei', '仁望', 'Goodwill', '其余两城各 +2。', 'Gain 2 in each other city.'],
  ['孙权', 'Sun Quan', '固守', 'Anchor', '一印或二印城额外 +5，其他城 +2。', 'Gain 5 more in a city worth 1 or 2 seals, otherwise 2.'],
  ['诸葛亮', 'Zhuge Liang', '观星', 'Stargaze', '查明盟友。出牌前本城落后时额外 +4，否则 +2。', 'Identify your ally. Gain 4 more here if trailing before the play, otherwise 2.'],
  ['周瑜', 'Zhou Yu', '风起', 'Gale', '本城其余三人各失去最多 2 点声望。', 'All three other players lose up to 2 here.'],
  ['鲁肃', 'Lu Su', '结契', 'Accord', '查明盟友，为盟友在本城增加 4 点声望。', 'Identify your ally and give them 4 influence here.'],
  ['黄月英', 'Huang Yueying', '巧思', 'Ingenuity', '本城额外 +2，其余两城各 +1。', 'Gain 2 more here and 1 in each other city.'],
  ['张辽', 'Zhang Liao', '先登', 'Vanguard', '出牌前无人进驻的城额外 +5，否则 +2。', 'Gain 5 more if this city was empty before the play, otherwise 2.'],
] as const
export const regions = [
  ['中原', 'Central Plains', '各城值一至三枚印，印数每轮重排。', 'The cities exchange values of 1, 2 and 3 seals each round.', ['洛阳', 'Luoyang'], ['许昌', 'Xuchang'], ['陈留', 'Chenliu']],
  ['江东', 'Jiangdong', '对空城直接出牌时，本城额外 +1。', 'Play directly on an empty city for 1 extra influence there.', ['建业', 'Jianye'], ['吴郡', 'Wujun'], ['会稽', 'Kuaiji']],
  ['荆楚', 'Jingchu', '若你在另外两城都有声望，本城额外 +2。', 'Gain 2 more here if you already have influence in both other cities.', ['襄阳', 'Xiangyang'], ['江陵', 'Jiangling'], ['长沙', 'Changsha']],
  ['巴蜀', 'Bashu', '若你出牌前在本城落后至少 3 点，本城额外 +2。', 'Gain 2 more if trailing by at least 3 here before the play.', ['成都', 'Chengdu'], ['江州', 'Jiangzhou'], ['白帝', 'Baidi']],
  ['河北', 'Hebei', '每轮有一座四印城，另外两城各二印。', 'One city is worth 4 seals and the other two are worth 2 each round.', ['邺城', 'Ye'], ['南皮', 'Nanpi'], ['北平', 'Beiping']],
] as const
export const rounds = 4
export const seats = [0, 1, 2, 3]
export type Move = { index: number; city: number; skill: boolean }
export type City = { seals: number; points: number[]; arrival: number[] }
export type Play = { actor: number; card: Tactic; city: number; skill: boolean; gain: number }
export type Result = { winners: number[]; values: number[] }
export type Council = {
  seed: number; region: number; heroes: number[]; round: number; turn: number; first: number
  ally: number[]; rival: number[]; revealed: boolean[]; spent: boolean[]; scores: number[]
  phase: 'play' | 'tally' | 'finished'; cities: City[]; hands: Tactic[][]; plays: Play[]; results: Result[]
}
function shuffled<T>(items: readonly T[], rng: () => number) {
  const list = [...items]
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[list[i], list[j]] = [list[j], list[i]]
  }
  return list
}
function beginRound(state: Council): Council {
  const rng = arcadeRandom((state.seed ^ Math.imul(state.round, 0x9e3779b9)) >>> 0)
  const keys = Object.keys(tactics) as Tactic[]
  const deck = shuffled(Array.from({ length: 24 }, (_, i) => keys[i % keys.length]), rng)
  const values = shuffled(state.region === 4 ? [2, 2, 4] : [1, 2, 3], rng)
  return { ...state, phase: 'play', turn: 0,
    cities: values.map(seals => ({ seals, points: [0, 0, 0, 0], arrival: [0, 0, 0, 0] })),
    hands: seats.map(i => deck.slice(i * 5, i * 5 + 5)),
    revealed: state.round >= 3 ? seats.map(() => true) : state.revealed,
  }
}

export function startCouncil(seed: number, region = 0, hero = 0): Council {
  const rng = arcadeRandom(seed)
  const pairs = shuffled(seats, rng)
  const ally = seats.map(i => pairs[pairs.indexOf(i) ^ 1])
  const rival = seats.map(i => shuffled(seats.filter(n => n !== i && n !== ally[i]), rng)[0])
  const others = shuffled(heroes.map((_, i) => i).filter(i => i !== hero), rng)
  return beginRound({
    seed, region, heroes: [hero, ...others.slice(0, 3)], round: 1, turn: 0, first: 0,
    ally, rival, revealed: seats.map(() => false), spent: seats.map(() => false), scores: seats.map(() => 0),
    phase: 'play', cities: [], hands: [], plays: [], results: [],
  })
}
export function campaignSetup(level: number) {
  return { region: Math.floor((level - 1) / 10) % regions.length, hero: (level - 1) % heroes.length }
}
export function nextRound(s: Council) {
  if (s.phase !== 'tally') return s
  return beginRound({ ...s, round: s.round + 1, first: (s.first + 1) % 4 })
}
export const actor = (s: Council) => (s.first + s.turn) % 4
export function relation(s: Council, seat: number, viewer = 0) {
  if (seat === viewer) return 'self'
  if (seat === s.rival[viewer]) return 'rival'
  if (!s.revealed[viewer]) return 'unknown'
  return seat === s.ally[viewer] ? 'ally' : 'rival'
}
export function leader(city: City, exclude = -1) {
  let top = -1
  for (const seat of seats) {
    if (seat === exclude || city.points[seat] <= 0) continue
    if (top < 0 || city.points[seat] > city.points[top] ||
      (city.points[seat] === city.points[top] && city.arrival[seat] < city.arrival[top])) top = seat
  }
  return top
}
export function teamScore(s: Council, seat: number) {
  return s.scores[seat] + s.scores[s.ally[seat]]
}
export function verdict(s: Council) {
  const rival = s.rival[0]
  const diff = teamScore(s, 0) - teamScore(s, rival)
  return diff > 0 ? 'won' : diff < 0 ? 'lost' : 'draw'
}

function legal(s: Council, m: Move) {
  const who = actor(s)
  return s.phase === 'play' && Number.isInteger(m.city) && !!s.cities[m.city] &&
    Number.isInteger(m.index) && !!s.hands[who][m.index] && typeof m.skill === 'boolean' && !(m.skill && s.spent[who])
}
export function preview(s: Council, m: Move) {
  const who = actor(s), card = s.hands[who][m.index], here = s.cities[m.city]
  const skill = m.skill ? s.heroes[who] : -1
  const mine = here.points[who], high = Math.max(...here.points)
  const change = s.cities.map(() => seats.map(() => 0))
  let gain = 0
  switch (card) {
    case 'recruit': gain = 4; break
    case 'rally': gain = mine ? 6 : 2; break
    case 'scout': gain = s.revealed[who] ? 4 : 3; break
    case 'network': gain = 2; break
    case 'reverse': gain = high > mine ? 5 : 2; break
    case 'rumor': {
      const target = leader(here, who)
      if (target >= 0) change[m.city][target] -= 2
      gain = 2
      break
    }
  }
  if (s.region === 1 && high === 0) gain++
  if (s.region === 2 && s.cities.every((c, i) => i === m.city || c.points[who] > 0)) gain += 2
  if (s.region === 3 && high - mine >= 3) gain += 2
  if (skill === 0) gain += 3
  if (skill === 2) gain += here.seals <= 2 ? 5 : 2
  if (skill === 3) gain += high > mine ? 4 : 2
  if (skill === 4) for (const n of seats) if (n !== who) change[m.city][n] -= 2
  if (skill === 5) change[m.city][s.ally[who]] += 4
  if (skill === 6) gain += 2
  if (skill === 7) gain += high === 0 ? 5 : 2
  change[m.city][who] += gain
  for (const [i, delta] of change.entries()) {
    if (i !== m.city) delta[who] += Number(card === 'network') + (skill === 1 ? 2 : skill === 6 ? 1 : 0)
  }
  return { gain, reveal: card === 'scout' || skill === 3 || skill === 5,
    cities: s.cities.map((city, i) => ({
      seals: city.seals,
      points: city.points.map((v, seat) => Math.max(0, v + change[i][seat])),
      arrival: city.arrival.map((t, seat) => change[i][seat] ? s.turn + 1 : t),
    })),
  }
}

// No preview, including a hint, may identify the secret recipient of Accord.
export function visiblePreview(s: Council, m: Move) {
  const who = actor(s)
  return preview(s, m.skill && s.heroes[who] === 5 && !s.revealed[who] ? { ...m, skill: false } : m)
}

export function play(s: Council, m: Move): Council {
  if (!legal(s, m)) return s
  const who = actor(s), card = s.hands[who][m.index]
  const { gain, cities, reveal } = preview(s, m)
  const next: Council = { ...s, turn: s.turn + 1, cities,
    hands: s.hands.map((h, seat) => who === seat ? h.filter((_, i) => i !== m.index) : h),
    revealed: s.revealed.map((v, seat) => v || (who === seat && reveal)),
    spent: s.spent.map((v, seat) => v || (who === seat && m.skill)),
    plays: [...s.plays, { actor: who, card, city: m.city, skill: m.skill, gain }],
  }
  if (next.turn === 8) {
    const scores = [...s.scores], winners = cities.map(c => leader(c))
    for (const [i, seat] of winners.entries()) if (seat >= 0) scores[seat] += cities[i].seals
    const results = [...s.results, { winners, values: cities.map(c => c.seals) }]
    return { ...next, scores, results, phase: s.round === rounds ? 'finished' : 'tally' }
  }
  return next
}

// A player can only reason from their own hand and known alliances. Lu Su's
// bonus can identify his ally, so the bot values it without inspecting the recipient.
export function advise(s: Council): Move {
  const who = actor(s), myHand = s.hands[who]
  let best = -Infinity, move: Move = { index: 0, city: 0, skill: false }
  const worth = (seat: number) => seat < 0 ? 0 : ({ self: 1, ally: 1, rival: -1, unknown: 0 })[relation(s, seat, who)]
  for (let index = 0; index < myHand.length; index++) for (let city = 0; city < 3; city++) {
    for (const skill of s.spent[who] ? [false] : [false, true]) {
      const m = { index, city, skill }
      const secret = skill && s.heroes[who] === 5 && !s.revealed[who]
      const result = visiblePreview(s, m)
      let score = (result.reveal && !s.revealed[who] ? 1.4 : 0) + (secret ? 2.1 : 0)
      for (const [i, c] of result.cities.entries()) {
        const before = s.cities[i], old = leader(before), top = leader(c)
        const lead = c.points[who] - Math.max(...c.points.filter((_, n) => n !== who))
        score += (worth(top) - worth(old)) * c.seals * (s.turn >= 4 ? 2 : 1.25)
        if (c.points[who] > before.points[who] && worth(old) !== 1) {
          score += Math.min(4, lead) * .16 * c.seals + (c.points[who] - before.points[who]) * .1
        }
      }
      if (skill) score -= s.round === rounds ? (s.turn >= 4 ? -.1 : .65) : 2.7
      if (score > best) { best = score; move = m }
    }
  }
  return move
}
