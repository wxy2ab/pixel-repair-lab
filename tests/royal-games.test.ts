import assert from 'node:assert/strict'
import test from 'node:test'
import { computerMove, RoyalMatch, type Side } from '../src/web/minigames/royalRules'

function east(pieces: Record<string, string>, side: Side = 'w') {
  const rows = Array.from({ length: 10 }, () => Array<string>(9).fill('1'))
  for (const [square, piece] of Object.entries(pieces)) rows[9 - Number(square[1])][square.charCodeAt(0) - 97] = piece
  return new RoyalMatch('xiangqi', rows.map(row => row.join('').replace(/1+/g, run => String(run.length))).join('/') + ' ' + side + ' - - 0 1')
}
const destinations = (game: RoyalMatch, from: string) => game.legal().filter(m => m.from === from).map(m => m.to)
function cycle(game: RoyalMatch, moves: string[], times: number) {
  for (let i = 0; i < times; i++) for (const move of moves) game.play(move.slice(0, 2), move.slice(2))
}

test('western chess supports castling restrictions, en passant, four promotions, and undo', () => {
  const rooks = new RoyalMatch('chess', 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1')
  assert.ok(destinations(rooks, 'e1').includes('g1'))
  assert.ok(destinations(rooks, 'e1').includes('c1'))
  const start = rooks.engine.fen()
  rooks.play('e1', 'g1')
  assert.equal(rooks.engine.board().flat().find(p => p?.square === 'f1')?.type, 'r')
  rooks.undo()
  assert.equal(rooks.engine.fen(), start)
  const watched = new RoyalMatch('chess', '4kr2/8/8/8/8/8/8/4K2R w K - 0 1')
  assert.ok(!destinations(watched, 'e1').includes('g1'))
  const ep = new RoyalMatch('chess')
  cycle(ep, ['e2e4', 'a7a6', 'e4e5', 'd7d5', 'e5d6'], 1)
  assert.ok(!ep.engine.board().flat().some(p => p?.square === 'd5'))
  const promotion = new RoyalMatch('chess', '7k/P7/8/8/8/8/8/4K3 w - - 0 1')
  assert.equal(destinations(promotion, 'a7').filter(square => square === 'a8').length, 4)
  promotion.play('a7', 'a8', 'n')
  assert.equal(promotion.engine.board()[0][0]?.type, 'n')
})

test('western checkmate, stalemate and claimable versus automatic draws are distinct', () => {
  const fool = new RoyalMatch('chess')
  cycle(fool, ['f2f3', 'e7e5', 'g2g4', 'd8h4'], 1)
  assert.deepEqual(fool.result(), { winner: 'b', reason: 'mate' })
  assert.deepEqual(new RoyalMatch('chess', '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1').result(), { reason: 'stalemate' })
  const rep = new RoyalMatch('chess')
  const knights = ['g1f3', 'g8f6', 'f3g1', 'f6g8']
  cycle(rep, knights, 1)
  cycle(rep, knights.slice(0, 3), 1)
  assert.equal(rep.claimable(), undefined)
  assert.equal(rep.claimWith(rep.legal().find(m => m.from === 'f6' && m.to === 'g8')!), 'repetition')
  rep.play('f6', 'g8')
  assert.equal(rep.claimable(), 'repetition')
  assert.equal(rep.result(), undefined)
  cycle(rep, knights, 2)
  assert.deepEqual(rep.result(), { reason: 'repetition' })
  rep.undo()
  assert.equal(rep.result(), undefined)
  assert.equal(new RoyalMatch('chess', '7k/8/8/8/8/8/R7/K7 w - - 100 1').claimable(), 'quiet')
  assert.deepEqual(new RoyalMatch('chess', '7k/8/8/8/8/8/R7/K7 w - - 150 1').result(), { reason: 'quiet' })
  const almost = new RoyalMatch('chess', '7k/8/8/8/8/8/R7/K7 w - - 99 1')
  assert.equal(almost.claimable(), undefined)
  assert.equal(almost.claimWith(almost.legal()[0]), 'quiet')
})

test('xiangqi enforces horse and elephant blocks, cannon screens, river, palace and flying generals', () => {
  const kings = { d0: 'K', e9: 'k' }
  const horse = east({ ...kings, b0: 'N', b1: 'P' })
  assert.ok(!destinations(horse, 'b0').includes('c2'))
  assert.ok(destinations(east({ ...kings, b0: 'N' }), 'b0').includes('c2'))
  assert.ok(!destinations(east({ ...kings, c0: 'B', d1: 'P' }), 'c0').includes('e2'))
  assert.ok(!destinations(east({ ...kings, c4: 'B' }), 'c4').includes('e6'))
  const screen = { ...kings, b2: 'C', b4: 'P', b7: 'n' }
  assert.ok(destinations(east(screen), 'b2').includes('b7'))
  assert.ok(!destinations(east({ ...screen, b5: 'p' }), 'b2').includes('b7'))
  assert.ok(!destinations(east({ ...kings, b2: 'C', b7: 'n' }), 'b2').includes('b7'))
  assert.deepEqual(destinations(east({ ...kings, a4: 'P' }), 'a4'), ['a5'])
  assert.ok(destinations(east({ ...kings, a5: 'P' }), 'a5').includes('b5'))
  assert.ok(!destinations(east(kings), 'd0').includes('c0'))
  assert.ok(!destinations(east({ e0: 'K', e9: 'k', e4: 'R' }), 'e4').includes('f4'))
})

test('xiangqi stalemate loses; unilateral perpetual check and chase lose; a neutral cycle draws', () => {
  assert.deepEqual(east({ e0: 'K', e9: 'k', e5: 'P', d8: 'R', f8: 'R' }, 'b').result(), { winner: 'w', reason: 'trapped' })
  const checks = east({ e0: 'K', e9: 'k', e4: 'P', f8: 'R' })
  cycle(checks, ['f8e8', 'e9f9', 'e8f8', 'f9e9'], 2)
  assert.deepEqual(checks.result(), { winner: 'b', reason: 'longCheck' })
  const chase = east({ d0: 'K', e9: 'k', b5: 'R', a7: 'n' })
  cycle(chase, ['b5a5', 'a7b9', 'a5b5', 'b9a7'], 2)
  assert.deepEqual(chase.result(), { winner: 'b', reason: 'longChase' })
  const guarded = east({ d0: 'K', e9: 'k', b5: 'R', a7: 'n', c7: 'r', c9: 'r' })
  cycle(guarded, ['b5a5', 'a7b9', 'a5b5', 'b9a7'], 2)
  assert.deepEqual(guarded.result(), { reason: 'repetition' })
  const peace = new RoyalMatch('xiangqi')
  cycle(peace, ['b0c2', 'b9c7', 'c2b0', 'c7b9'], 2)
  assert.deepEqual(peace.result(), { reason: 'repetition' })
})

test('both computer opponents use legal replies, search without mutating the match and permit undo', () => {
  for (const kind of ['chess', 'xiangqi'] as const) {
    const match = new RoyalMatch(kind)
    const initial = match.engine.fen()
    const opening = kind === 'chess' ? 'e2e4' : 'h2e2'
    cycle(match, [opening], 1)
    const position = match.engine.fen(), reply = computerMove(match)!
    assert.equal(match.engine.fen(), position)
    assert.equal(match.moves.length, 1)
    assert.ok(match.legal().some(m => m.from === reply.from && m.to === reply.to))
    match.play(reply.from, reply.to)
    assert.equal(match.engine.turn(), 'w')
    match.undo(); match.undo()
    assert.equal(match.engine.fen(), initial)
  }
  const mate = new RoyalMatch('chess', '7k/8/5KQ1/8/8/8/8/8 w - - 0 1')
  const best = computerMove(mate)!
  mate.play(best.from, best.to)
  assert.deepEqual(mate.result(), { reason: 'mate', winner: 'w' })
})
