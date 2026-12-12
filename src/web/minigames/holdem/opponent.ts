import { deck, evaluate } from './hands'
import { alive, choices, randomStream, totalPot, type Move, type Table } from './table'

// Only the acting player's two cards and the exposed board enter this simulation.
// Unseen cards are sampled afresh, never read from the actual deal.
function equity(hole: number[], board: number[], opponents: number, random: () => number) {
  const pool = deck.filter(c => !hole.includes(c) && !board.includes(c))
  let wins = 0
  const trials = 64
  for (let n = 0; n < trials; n++) {
    let left = pool.length
    function draw() {
      const j = Math.floor(random() * left)
      const value = pool[j]
      pool[j] = pool[--left]
      pool[left] = value
      return value
    }
    const community = [...board]
    while (community.length < 5) community.push(draw())
    const score = evaluate([...hole, ...community]).score
    let tied = 1
    for (let i = 0; i < opponents; i++) {
      const rival = evaluate([draw(), draw(), ...community]).score
      if (rival > score) { tied = 0; break }
      if (rival === score) tied++
    }
    if (tied) wins += 1 / tied
  }
  return wins / trials
}

export function bot(s: Table): Move {
  const { turn, board, bet } = s
  const player = s.players[turn]
  const allowed = choices(s)!
  const count = alive(s).length
  const visible = [...player.hole, ...board].reduce((n, c) => Math.imul(n ^ c, 16777619), 2166136261)
  const random = randomStream(visible ^ (turn * 3191 + s.moves.length * 929 + bet))
  const chance = equity(player.hole, board, count - 1, random)
  const pot = totalPot(s) + allowed.call
  const price = allowed.call / pot
  const style = [0, .06, -.035, .025][turn]
  const strong = chance > Math.max(.48, 1 / count + .18) - style
  const bluff = allowed.call <= s.blind && random() < .055 + style / 2
  if (allowed.raise && (strong || bluff) && (player.actedAt === null || chance > .8) &&
    random() < .78 + style) {
    const target = bet + Math.round(pot * (.42 + random() * .43))
    return { type: 'raise', to: Math.min(allowed.max, Math.max(allowed.min, target)) }
  }
  if (allowed.call && chance + style + .035 < price && chance < .5) return { type: 'fold' }
  return { type: 'call' }
}
